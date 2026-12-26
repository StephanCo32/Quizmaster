#!/usr/bin/env bash
# Hands the keys of the running local Supabase to the following CI steps.
set -euo pipefail
eval "$(npx supabase status -o env | grep '^[A-Z_0-9]*=')"
{
    echo "NEXT_PUBLIC_SUPABASE_URL=$API_URL"
    echo "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=$PUBLISHABLE_KEY"
    echo "SUPABASE_SERVICE_ROLE_KEY=$SERVICE_ROLE_KEY"
    echo "CONTENT_ADMIN_SECRET=ci-e2e-secret"
    echo "APP_URL=http://localhost:3000"
} >> "$GITHUB_ENV"
