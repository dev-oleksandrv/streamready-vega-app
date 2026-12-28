#!/usr/bin/env bash
# Checks what kind of package a VPKG is, by its JavaScript: one for the store must hold no test build code
# and no placeholder in the Privacy Policy; one from `pnpm run build:test` must be marked as such.
#
# Usage: scripts/check-package.sh store|test <file.vpkg>...

set -euo pipefail

cd "$(dirname "$0")/.."

KIND=${1:-}
[[ "$KIND" = store || "$KIND" = test ]] && [ $# -ge 2 ] || {
  sed -n '2,5p' "$0" | sed 's/^# \{0,1\}//' >&2
  exit 1
}
shift

die() {
  echo "check-package: $*" >&2
  exit 1
}

MARK=$(sed -n "s/^const MARK = '\(.*\)';$/\1/p" src/modules/report/counts/packageKind.testbuild.ts)
[ -n "$MARK" ] || die "no MARK in packageKind.testbuild.ts"

UNPACKED=$(mktemp -d)
trap 'rm -rf "$UNPACKED"' EXIT

INDEX=0
for vpkg in "$@"; do
  INDEX=$((INDEX + 1))
  mkdir "$UNPACKED/$INDEX"
  vega exec vpt unpack "$vpkg" -d "$UNPACKED/$INDEX" >/dev/null
  BUNDLES=()
  while IFS= read -r bundle; do BUNDLES+=("$bundle"); done < <(find "$UNPACKED/$INDEX" -type f -name '*.bundle')
  [ ${#BUNDLES[@]} -gt 0 ] || die "$vpkg has no bundle"
  # Every copy of the code: the plain and the compiled one.
  for bundle in "${BUNDLES[@]}"; do
    # Proves that this file is the app and that grep can read it.
    grep -aqF 'report_interested' "$bundle" || die "$vpkg: $(basename "$bundle") is not the app"
    if [ "$KIND" = test ]; then
      grep -aqF "$MARK" "$bundle" || die "$vpkg is not a test build"
    else
      ! grep -aqF "$MARK" "$bundle" || die "$vpkg is a test build"
      ! grep -aqF '[release date]' "$bundle" || die "$vpkg: the Privacy Policy has no release date yet"
    fi
  done
  echo "    ok  $KIND  $vpkg"
done
