#!/usr/bin/env bash
# Builds the complete public website as plain files in web/dist-static.
# Needs Node 22 and an empty PostgreSQL database in DATABASE_URL. Used by .github/workflows/pages.yml.
set -euo pipefail; cd "$(dirname "$0")/.."
: "${DATABASE_URL:?set DATABASE_URL, for example postgres://icpm:icpm@localhost:5432/icpm}"
[ -d server/node_modules ] || npm ci --prefix server
[ -d web/node_modules ] || npm ci --prefix web
node shared/i18n/build.mjs
(cd web && npx vite build --mode static)
(cd server && node src/cli.js export ../web/dist-static "$@")
du -sh web/dist-static
