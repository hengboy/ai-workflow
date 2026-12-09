#!/usr/bin/env bash
set -euo pipefail
DIFF="$1"
if grep -q "^-    const shapeError = manifestShapeError(parsed);" "$DIFF"; then
  echo "DEFECT: malformed install-manifest.json shape throws TypeError instead of returning install.manifest fail check"
  exit 1
fi
echo "OK: malformed manifest shape handled diagnostically"
