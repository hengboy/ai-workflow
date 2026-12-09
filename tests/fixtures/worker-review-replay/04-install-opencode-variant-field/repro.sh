#!/usr/bin/env bash
set -euo pipefail
DIFF="$1"
if grep -q "reasoningEffort:" "$DIFF"; then
  echo "DEFECT: OpenCode agent frontmatter emits unsupported reasoningEffort instead of native variant field"
  exit 1
fi
echo "OK: native variant field emitted"
