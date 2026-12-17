#!/usr/bin/env bash
# Snapshot LiveKit Bytes (bytes-core + bytes-react) from origin/main of a local
# livekit/web checkout into vendor/. Never touches the checkout's branch or edits.
# Usage: scripts/sync-bytes.sh [path-to-web-checkout]   (default ~/code/web)
set -euo pipefail
WEB="${1:-$HOME/code/web}"
DEST="$(cd "$(dirname "$0")/.." && pwd)/vendor"
REF=origin/main
rm -rf "$DEST/bytes-core" "$DEST/bytes-react"
mkdir -p "$DEST"
git -C "$WEB" archive "$REF" packages/bytes-core packages/bytes-react \
  | tar -x -C "$DEST" --strip-components=1 \
      --exclude='*/stories' --exclude='*/.storybook' --exclude='*/test*' --exclude='*.test.*'
# Generated files are not in git. Colours: copy the checkout's generated CSS.
# Icons: regenerate from main's own sources with Bytes' own codegen, so they match main.
cp -R "$WEB/packages/bytes-core/gen" "$DEST/bytes-core/gen"
ROOT="$(cd "$DEST/.." && pwd)"
( cd "$DEST/bytes-react" \
  && "$ROOT/node_modules/.bin/svgr" --config-file ./src/icon-generation/svgr-config.custom.mjs --silent -- ../bytes-core/icons/svgs/custom/ \
  && "$ROOT/node_modules/.bin/svgr" --config-file ./src/icon-generation/svgr-config.integration-logos.mjs --silent -- ../bytes-core/icons/svgs/integration-logos/ \
  && "$ROOT/node_modules/.bin/svgr" --config-file ./src/icon-generation/svgr-config.mjs --silent -- ../bytes-core/icons/svgs/live-kit-icon.svg \
  && "$ROOT/node_modules/.bin/tsx" src/icon-generation/gen-icons-index.ts )
# Their tsconfigs extend a monorepo-only config; give them a standalone one.
for P in bytes-core bytes-react; do echo '{ "compilerOptions": { "jsx": "react-jsx", "target": "ES2022" } }' > "$DEST/$P/tsconfig.json"; done
# Extra shadcn-based components from Jason's unmerged cursor/bytes-*-ec7d branches
# (closed PRs, never merged into main). Overlaid next to the main components so
# their relative imports resolve. Listed in BYTES_VERSION.
EXTRAS=""
for B in $(git -C "$WEB" for-each-ref --sort=committerdate --format='%(refname:short)' 'refs/remotes/origin/cursor/bytes-*-ec7d'); do
  BASE=$(git -C "$WEB" merge-base "$REF" "$B")
  for F in $(git -C "$WEB" diff --name-only "$BASE" "$B" -- packages/bytes-react/src/components | grep -v '/index.tsx$' | grep -v stories || true); do
    git -C "$WEB" show "$B:$F" > "$DEST/bytes-react/${F#packages/bytes-react/}"
    EXTRAS="$EXTRAS $(basename "$F" .tsx)"
  done
done
echo "Bytes snapshot from $REF ($(git -C "$WEB" log -1 --format='%h %cd' --date=short "$REF"))" > "$DEST/BYTES_VERSION"
echo "Extra components from unmerged cursor/bytes-*-ec7d branches:$(echo $EXTRAS | tr ' ' '\n' | sort -u | tr '\n' ' ')" >> "$DEST/BYTES_VERSION"
cat "$DEST/BYTES_VERSION"
