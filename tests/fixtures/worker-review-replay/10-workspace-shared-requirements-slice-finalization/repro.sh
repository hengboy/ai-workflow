#!/usr/bin/env bash
set -euo pipefail
DIFF="$1"
if grep -q "finalization.requirements.includes(id)" "$DIFF"; then
  echo "DEFECT: slice manifest sharing business REQ with workspace_finalization wrongly fails with Slice manifest must not carry workspace_finalization criteria"
  exit 1
fi
echo "OK: shared requirements allowed when criteria stay disjoint"
