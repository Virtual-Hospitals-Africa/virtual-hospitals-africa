#!/usr/bin/env bash
#
# Build the migrator image (Dockerfile.migrator) from this checkout and push it to ECR, tagged
# <commit>-migrator. Then open a shell in it on the prod box with scripts/deploy/migrator_shell.sh.
#
# Usage: bash scripts/deploy/push_migrator.sh
#
#   ALLOW_DIRTY=1  build despite uncommitted changes; the tag becomes <commit>-dirty-<time>-migrator
#
# Needs Docker running, AWS CLI credentials for the VHA account, and the real SNOMED dump
# (git lfs pull) rather than its LFS pointer.
#
set -euo pipefail

REGION="af-south-1"
ECR_REGISTRY="${ECR_REGISTRY:-150810357387.dkr.ecr.af-south-1.amazonaws.com}"
ECR_REPOSITORY="${ECR_REPOSITORY:-virtual-hospitals-africa/virtual-hospitals-africa}"

cd "$(dirname "$0")/../.."

die() {
  echo "ERROR: $*" >&2
  exit 1
}

COMMIT=$(git rev-parse HEAD)
if [[ -z "$(git status --porcelain)" ]]; then
  GIT_COMMIT="$COMMIT"
  TAG="$COMMIT-migrator"
elif [[ -n "${ALLOW_DIRTY:-}" ]]; then
  GIT_COMMIT="$COMMIT-dirty"
  TAG="$COMMIT-dirty-$(date -u +%Y%m%d%H%M%S)-migrator"
else
  git status --short >&2
  die "Uncommitted changes would go into the image. Commit them, or rerun with ALLOW_DIRTY=1."
fi

if head -c 200 db/dumps/snomed | grep -q 'git-lfs'; then
  die "db/dumps/snomed is a Git LFS pointer. Run: git lfs pull --include db/dumps/snomed"
fi

docker info >/dev/null 2>&1 || die "Docker isn't running."

IMAGE="$ECR_REGISTRY/$ECR_REPOSITORY:$TAG"

# Tags are immutable in this repository, so a commit's image is pushed once
if aws ecr describe-images --region "$REGION" --repository-name "$ECR_REPOSITORY" \
  --image-ids "imageTag=$TAG" >/dev/null 2>&1; then
  echo "==> $TAG is already in ECR; nothing to push."
else
  echo "==> Logging in to ECR"
  aws ecr get-login-password --region "$REGION" |
    docker login --username AWS --password-stdin "$ECR_REGISTRY"

  echo "==> Building and pushing $IMAGE"
  docker buildx build \
    -f Dockerfile.migrator \
    --platform linux/arm64 \
    --build-arg "GIT_COMMIT=$GIT_COMMIT" \
    -t "$IMAGE" \
    --push \
    .
fi

echo
echo "Pushed $TAG"
echo "Open a shell in it on the prod box with:"
echo "  bash scripts/deploy/migrator_shell.sh $TAG"
