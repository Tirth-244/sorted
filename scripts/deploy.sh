#!/usr/bin/env bash

set -euo pipefail

NEW_TAG="${1:?Please provide a release commit SHA}"

if [[ ! "$NEW_TAG" =~ ^[0-9a-f]{40}$ ]]; then
    echo "Invalid release commit SHA"
    exit 1
fi

APP_DIR="$HOME/sorted"

cd "$APP_DIR"

echo "Starting deployment"
echo "New release: $NEW_TAG"

PREVIOUS_TAG=$(sed -n 's/^IMAGE_TAG=//p' .env)

if [[ ! "$PREVIOUS_TAG" =~ ^[0-9a-f]{40}$ ]]; then
    echo "Previous release tag is missing or invalid"
    exit 1
fi

echo "Previous release: $PREVIOUS_TAG"

BACKEND_IMAGE="ghcr.io/tirth-244/sorted-backend"
FRONTEND_IMAGE="ghcr.io/tirth-244/sorted-frontend"

CURRENT_BACKEND=$(docker inspect \
    --format '{{.Config.Image}}' sorted_backend)

CURRENT_FRONTEND=$(docker inspect \
    --format '{{.Config.Image}}' sorted_frontend)

if [[ "$CURRENT_BACKEND" != "$BACKEND_IMAGE:$PREVIOUS_TAG" ]] ||
   [[ "$CURRENT_FRONTEND" != "$FRONTEND_IMAGE:$PREVIOUS_TAG" ]]; then

    echo "ERROR: Running images do not match the configured release"
    exit 1
fi

echo "Current release verified successfully"

echo "Pulling new backend image..."

docker pull "$BACKEND_IMAGE:$NEW_TAG"

echo "Pulling new frontend image..."

docker pull "$FRONTEND_IMAGE:$NEW_TAG"

echo "Both images downloaded successfully"

deploy_release() {
    local release_tag="$1"

    echo "Deploying release: $release_tag"

    IMAGE_TAG="$release_tag" docker compose \
        -p sorted \
        -f docker-compose.yml \
        -f docker-compose.prod.yml \
        up -d \
        --no-build \
        --pull never \
        --no-deps \
        --wait \
        --wait-timeout 120 \
        backend frontend
}

reload_nginx() {
    echo "Validating Nginx configuration..."

    docker exec sorted_nginx nginx -t || return 1

    echo "Reloading Nginx..."

    docker exec sorted_nginx nginx -s reload || return 1
}


verify_health() {
    local base_url="https://sorted-t1rth.duckdns.org"

    echo "Checking application health..."

    curl -fsS \
        --retry 5 \
        --retry-delay 3 \
        --retry-connrefused \
        --max-time 10 \
        "$base_url/health" || return 1

    echo
    echo "Checking frontend availability..."

    curl -fsS \
        --retry 5 \
        --retry-delay 3 \
        --retry-connrefused \
        --max-time 10 \
        "$base_url/" \
        -o /dev/null || return 1

    echo "Health verification successful"
}

echo "Checking rollback images..."

docker image inspect \
    "$BACKEND_IMAGE:$PREVIOUS_TAG" > /dev/null

docker image inspect \
    "$FRONTEND_IMAGE:$PREVIOUS_TAG" > /dev/null

echo "Previous release images are available"

rollback() {
    echo "Deployment failed. Starting rollback..."

    if deploy_release "$PREVIOUS_TAG" &&
       reload_nginx &&
       verify_health; then

        echo "Rollback successful"
        echo "Restored release: $PREVIOUS_TAG"

    else
        echo "CRITICAL: Rollback failed"
        echo "Manual intervention required"
        return 1
    fi
}

save_release() {
    local release_tag="$1"

    echo "Saving successful release..."

    sed -i "s/^IMAGE_TAG=.*/IMAGE_TAG=$release_tag/" .env || return 1

    echo "Release saved: $release_tag"
}

echo "Starting production deployment..."

if deploy_release "$NEW_TAG" &&
   reload_nginx &&
   verify_health &&
   save_release "$NEW_TAG"; then

    echo "================================"
    echo "Deployment successful"
    echo "Active release: $NEW_TAG"
    echo "================================"

    exit 0

else
    if rollback && save_release "$PREVIOUS_TAG"; then
        echo "Previous release restored successfully"
    else
        echo "CRITICAL: Recovery incomplete"
        echo "Manual intervention required"
    fi

    exit 1
fi