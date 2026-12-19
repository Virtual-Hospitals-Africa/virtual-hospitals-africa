#!/usr/bin/env bash
#
# Open an interactive bash in the vha-migrator container on the prod box, connected to the prod
# database. If vha-migrator is already running there, opens another shell in it.
#
# Usage: bash scripts/deploy/migrator_shell.sh [tag]
#
#   tag  a <commit>-migrator image tag; defaults to the most recently pushed one.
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

if [[ -n "$(remote "docker ps -q --filter name=^${CONTAINER}\$")" ]]; then
  echo "==> $CONTAINER is already running; opening another shell in it"
  exec ssh -t -i "$SSH_KEY" "ec2-user@$VHA_AWS_IP" "docker exec -it $CONTAINER bash"
fi

TAG="${1:-}"
if [[ -z "$TAG" ]]; then
  # The CLI applies --query to each page of results, so sort across pages here
  TAG=$(aws ecr describe-images --region "$REGION" --repository-name "$ECR_REPOSITORY" \
    --filter tagStatus=TAGGED \
    --query 'imageDetails[].[imagePushedAt, imageTags[0]]' \
    --output text |
    awk -F'\t' '$2 ~ /-migrator$/ && $2 !~ /^pr-/' |
    sort | tail -1 | cut -f2)
  [[ -n "$TAG" ]] || die "No migrator image in ECR. Push one with scripts/deploy/push_migrator.sh"
  if [[ "$TAG" != "$(git rev-parse HEAD)"* ]]; then
    echo "==> Note: the latest migrator image, $TAG, isn't built from your HEAD"
  fi
fi
IMAGE="$ECR_REGISTRY/$ECR_REPOSITORY:$TAG"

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
