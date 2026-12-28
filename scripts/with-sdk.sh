#!/usr/bin/env bash
# Runs a command with the Vega SDK that vega-sdk-requirements.json asks for, whichever SDK is active.
# The Vega CLI reads that file itself, but an SDK's own bin folder earlier in PATH hides the CLI.
#
# Usage: scripts/with-sdk.sh <command> [args...]

set -euo pipefail

WANTED=$(node -p 'require(process.argv[1]).vegaSdkVersion' "$(cd "$(dirname "$0")/.." && pwd)/vega-sdk-requirements.json")

# File descriptor 3, so the command keeps its own input.
while IFS= read -r cli <&3; do
  "$cli" --version 2>/dev/null | grep -qwF "$WANTED" || continue
  PATH="$(dirname "$cli"):$PATH"
  export PATH
  # A login shell may have set it for another SDK.
  unset KEPLER_SDK_PATH
  exec "$@"
done 3< <(which -a vega 2>/dev/null)

echo "with-sdk: no Vega SDK $WANTED here. Install it: vega sdk install $WANTED" >&2
exit 1
