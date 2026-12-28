#!/usr/bin/env bash
# Checks a release VPKG. Every one must be built with the SDK of vega-sdk-requirements.json, for Vega OS 2.0.
# One for the store must hold no test build code and no placeholder in the Privacy Policy, and needs a build
# number above every released tag (v*+N). One from `pnpm run build:test` must be marked as such.
#
# Usage: scripts/check-package.sh store|test <file.vpkg>...

set -euo pipefail

cd "$(dirname "$0")/.."

KIND=${1:-}
[[ "$KIND" = store || "$KIND" = test ]] && [ $# -ge 2 ] || {
  sed -n '2,6p' "$0" | sed 's/^# \{0,1\}//' >&2
  exit 1
}
shift

die() {
  echo "check-package: $*" >&2
  exit 1
}

TARGET_OS=2.0
SDK=$(node -p 'require("./vega-sdk-requirements.json").vegaSdkVersion')
MARK=$(sed -n "s/^const MARK = '\(.*\)';$/\1/p" src/modules/report/counts/packageKind.testbuild.ts)
[ -n "$MARK" ] || die "no MARK in packageKind.testbuild.ts"

RELEASED=0
if [ "$KIND" = store ]; then
  # From origin too: a tag made on another machine may not be here.
  TAGS=$(git ls-remote --tags origin 'v*+*') || die "can't read the released tags from origin"
  RELEASED=$({ echo "$TAGS"; git tag -l 'v*+*'; } | sed -n 's/^.*v[0-9.]*+\([0-9][0-9]*\).*$/\1/p' | sort -n | tail -1)
  RELEASED=${RELEASED:-0}
fi

UNPACKED=$(mktemp -d)
trap 'rm -rf "$UNPACKED"' EXIT

INDEX=0
for vpkg in "$@"; do
  INDEX=$((INDEX + 1))
  mkdir "$UNPACKED/$INDEX"
  vega exec vpt unpack "$vpkg" -d "$UNPACKED/$INDEX" >/dev/null
  ROOT=$(echo "$UNPACKED/$INDEX"/*)

  BUILT_WITH=$(cat "$ROOT/assets/kepler-sdk-version" 2>/dev/null || true)
  [ "$BUILT_WITH" = "$SDK" ] || die "$vpkg is built with Vega SDK ${BUILT_WITH:-unknown}, not $SDK"
  INFO=$(node -p '
    const info = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8"));
    `${info.data["build-number"]} ${info.os_version_registry.os_versions.join(" ")}`;
  ' "$ROOT/meta-info/build-info.json") || die "$vpkg: can't read build-info.json"
  BUILD=${INFO%% *}
  [[ " ${INFO#* } " = *" $TARGET_OS "* ]] || die "$vpkg is not for Vega OS $TARGET_OS, only for: ${INFO#* }"
  if [ "$KIND" = store ]; then
    [ "$BUILD" -gt 0 ] || die "$vpkg has build number 0"
    [ "$BUILD" -gt "$RELEASED" ] || die "$vpkg has build number $BUILD, but $RELEASED is already released"
  fi

  BUNDLES=()
  while IFS= read -r bundle; do BUNDLES+=("$bundle"); done < <(find "$ROOT" -type f -name '*.bundle')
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
