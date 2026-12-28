#!/usr/bin/env bash
#
# Open an interactive bash in the vha-migrator container on the prod box, connected to the prod
# database. If vha-migrator is already running the chosen image there, opens another shell in it; if
# it's running a different one, says so and stops.
#
# Usage: bash scripts/deploy/migrator_shell.sh [tag]
#
#   tag  a <commit>-migrator image tag; without one, lists those in ECR to pick from.
#        Push one with scripts/deploy/push_migrator.sh.
#
# Needs VHA_AWS_IP, ~/.ssh/vha.pem, AWS CLI credentials for the VHA account, and .env.prod in the
# repo root. Only the variables migrations read are sent to the box, in a file that is deleted as
# soon as the container has been created.
#
set -euo pipefail

REGION="af-south-1"
ECR_REGISTRY="${ECR_REGISTRY:-150810357387.dkr.ecr.af-south-1.amazonaws.com}"
ECR_REPOSITORY="${ECR_REPOSITORY:-virtual-hospitals-africa/virtual-hospitals-africa}"
SSH_KEY="$HOME/.ssh/vha.pem"
CONTAINER="vha-migrator"
REMOTE_ENV_FILE=".vha-migrator.env"

# The box shares its RAM with the app. Uncapped, seeding grows to ~360 MB; capped, it runs in ~170 MB
# (31_rules needs the most), and if it needs more, the migrator is killed rather than the app.
MEMORY_LIMIT="256m"

# Read by the migrations, seeds and the code they import
REQUIRED_VARS=(DATABASE_URL GOOGLE_MAPS_API_KEY)
OPTIONAL_VARS=(NO_DATABASE_SSL SERVER_COUNTRY SERVER_TIMEZONE SLOW_QUERY_THRESHOLD_MS LOG_ALL_QUERIES LOG_POOL_EVENTS)

cd "$(dirname "$0")/../.."

die() {
  echo "ERROR: $*" >&2
  exit 1
}

[[ -n "${VHA_AWS_IP:-}" ]] || die "Set VHA_AWS_IP to the prod box's address."
[[ -f "$SSH_KEY" ]] || die "$SSH_KEY not found."
[[ -f .env.prod ]] || die ".env.prod not found in the repo root."

missing=()
for var in "${REQUIRED_VARS[@]}"; do
  grep -qE "^${var}=.+" .env.prod || missing+=("$var")
done
((${#missing[@]} == 0)) || die ".env.prod is missing ${missing[*]}"

env_pattern="^($(
  IFS='|'
  echo "${REQUIRED_VARS[*]}|${OPTIONAL_VARS[*]}"
))="
migrator_env=$(grep -E "$env_pattern" .env.prod)

remote() {
  ssh -i "$SSH_KEY" "ec2-user@$VHA_AWS_IP" "$@"
}

# Lists the migrator images in ECR, newest first, and sets TAG to the one picked
select_tag() {
  local images head pushed_at tag commit subject notes choice
  local tags=() any_from_head=""

  # The CLI applies --query to each page of results, so sort across pages here
  images=$(aws ecr describe-images --region "$REGION" --repository-name "$ECR_REPOSITORY" \
    --filter tagStatus=TAGGED \
    --query 'imageDetails[].[imagePushedAt, imageTags[0]]' \
    --output text |
    awk -F'\t' '$2 ~ /-migrator$/ && $2 !~ /^pr-/' |
    sort -r)
  [[ -n "$images" ]] || die "No migrator image in ECR. Push one with scripts/deploy/push_migrator.sh"

  head=$(git rev-parse HEAD)
  echo "Migrator images, most recently pushed first:"
  while IFS=$'\t' read -r pushed_at tag; do
    tags+=("$tag")
    # <commit>-migrator or <commit>-dirty-<time>-migrator
    commit="${tag%%-*}"
    subject=$(git log -1 --format=%s "$commit" -- 2>/dev/null) || subject="(commit not in your local git; try git fetch)"
    notes=""
    [[ "$tag" != *-dirty-* ]] || notes+=" [uncommitted changes]"
    if [[ "$commit" == "$head" ]]; then
      notes+=" [your HEAD]"
      any_from_head=1
    fi
    [[ "$tag" != "$RUNNING_TAG" ]] || notes+=" [running on the box]"
    printf '%3d) %s  pushed %s  %s%s\n' \
      "${#tags[@]}" "${commit:0:9}" "${pushed_at:0:10} ${pushed_at:11:5}" "$subject" "$notes"
  done <<<"$images"
  [[ -n "$any_from_head" ]] ||
    echo "None is built from your HEAD. Push one with scripts/deploy/push_migrator.sh"

  while true; do
    read -rp "Which one? [1] " choice || die "Nothing selected."
    choice="${choice:-1}"
    if [[ "$choice" =~ ^[1-9][0-9]{0,3}$ ]] && ((choice <= ${#tags[@]})); then
      TAG="${tags[choice - 1]}"
      return
    fi
    echo "Enter a number from 1 to ${#tags[@]}."
  done
}

# Empty when no migrator is running. ssh gets no stdin, so it can't swallow the answer to the prompt.
running_image=$(remote "docker ps -q --filter name=^${CONTAINER}\$ | xargs -r docker inspect --format '{{.Config.Image}}'" </dev/null)
RUNNING_TAG="${running_image##*:}"

TAG="${1:-}"
[[ -n "$TAG" ]] || select_tag
IMAGE="$ECR_REGISTRY/$ECR_REPOSITORY:$TAG"

if [[ "$RUNNING_TAG" == "$TAG" ]]; then
  echo "==> $CONTAINER is already running $TAG; opening another shell in it"
  exec ssh -t -i "$SSH_KEY" "ec2-user@$VHA_AWS_IP" "docker exec -it $CONTAINER bash"
elif [[ -n "$RUNNING_TAG" ]]; then
  # Not removed automatically: a migration or seed could be running in it
  cat >&2 <<EOF
ERROR: $CONTAINER is already running a different image on the box.
  running:  $RUNNING_TAG
  selected: $TAG

See what's running in it:
  ssh -i $SSH_KEY ec2-user@$VHA_AWS_IP docker top $CONTAINER
If that's only idle shells, remove it and rerun this script:
  ssh -i $SSH_KEY ec2-user@$VHA_AWS_IP docker rm -f $CONTAINER
Or open another shell in it as it is:
  bash scripts/deploy/migrator_shell.sh $RUNNING_TAG
EOF
  exit 1
fi

echo "==> Sending $(cut -d= -f1 <<<"$migrator_env" | paste -sd' ' -) from .env.prod to the box"
remote "umask 077 && cat > $REMOTE_ENV_FILE" <<<"$migrator_env"

echo "==> Starting $CONTAINER from $TAG on $VHA_AWS_IP"
exec ssh -t -i "$SSH_KEY" "ec2-user@$VHA_AWS_IP" "
  set -euo pipefail
  trap 'rm -f $REMOTE_ENV_FILE' EXIT
  aws ecr get-login-password --region $REGION | docker login --username AWS --password-stdin $ECR_REGISTRY >/dev/null
  docker pull $IMAGE
  # Keep only this migrator image on the box (docker rmi leaves any image a container still uses)
  docker images --format '{{.Repository}}:{{.Tag}}' | grep -- '-migrator\$' | grep -vxF $IMAGE | xargs -r docker rmi >/dev/null 2>&1 || true
  docker rm $CONTAINER >/dev/null 2>&1 || true
  docker create -it --rm --name $CONTAINER --memory $MEMORY_LIMIT --env-file $REMOTE_ENV_FILE $IMAGE bash >/dev/null
  rm -f $REMOTE_ENV_FILE
  cat <<'EOF'

  You are in $CONTAINER, connected to the PROD database.

    deno task db:migrate latest      run pending migrations
    deno task db:seed load           load seeds, each in its own process
    deno task db:seed load <seed>    load one seed, e.g. 31_rules
    psql \"\$DATABASE_URL\"

EOF
  docker start -ai $CONTAINER
"
