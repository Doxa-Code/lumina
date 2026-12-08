#!/bin/sh
set -e

# With PASSRON_TOKEN, the migration and the server run inside the Passron gateway, which delivers
# the secrets of the project (placeholders + proxy). Without it, the app starts with the env of
# Dokploy, as before: removing the token is the rollback.
if [ -n "${PASSRON_TOKEN:-}" ]; then
  exec passron gateway -- "$@"
fi

exec "$@"
