#!/bin/sh
# Builds a byte-for-byte reproducible release ZIP from .output/chrome-mv3.
# Usage: scripts/release-zip.sh [YYYYMMDD]   (date stamped on every entry; defaults to today)
set -eu
cd "$(dirname "$0")/.."
version=$(node -p "require('./package.json').version")
stamp="${1:-$(date +%Y%m%d)}0000"
name="markotter-$version-release-candidate.zip"
build=.output/chrome-mv3
[ -f "$build/manifest.json" ] || { echo "Run the production build first." >&2; exit 1; }

tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
cp -R "$build" "$tmp/pkg"
find "$tmp/pkg" -type f -exec chmod 644 {} + -exec touch -t "$stamp" {} +
(cd "$tmp/pkg" && find . -type f | sed 's|^\./||' | LC_ALL=C sort | TZ=UTC zip -X -D -q -@ "$tmp/$name")

mkdir -p outputs
mv "$tmp/$name" "outputs/$name"
(cd outputs && shasum -a 256 "$name" > "$name.sha256")
(cd "$build" && find . -type f | sed 's|^\./||' | LC_ALL=C sort | while read -r f; do
  printf '%s\t%s\n' "$f" "$(shasum -a 256 "$f" | cut -d' ' -f1)"
done) | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const o={};for(const l of s.trim().split("\n")){const[f,h]=l.split("\t");o[f]=h}process.stdout.write(JSON.stringify(o,null,2)+"\n")})' > "outputs/markotter-$version-release-files.json"
cat "outputs/$name.sha256"
