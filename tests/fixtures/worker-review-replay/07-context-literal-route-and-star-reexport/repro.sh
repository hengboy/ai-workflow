#!/usr/bin/env bash
set -euo pipefail
DIFF="$1"
if grep -q "\$<>]" "$DIFF"; then
  echo "DEFECT: isExactPath rejects literal dollar route segment such as \$caseId as wildcard input"
  exit 1
fi
echo "OK: literal dollar segment accepted"
