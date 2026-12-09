#!/usr/bin/env bash
set -euo pipefail
DIFF="$1"
if grep -q "^-    if (isAbsolute(repository.path) || !isStrictlyInside(root, repositoryPath))" "$DIFF"; then
  echo "DEFECT: workspace audit allows ../sibling path escape outside workspace root without blocker"
  exit 1
fi
echo "OK: path containment enforced"
