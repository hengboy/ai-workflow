#!/usr/bin/env bash
set -euo pipefail
DIFF="$1"
if grep -q "+const defaultGitRunner: GitRunner" "$DIFF" && ! grep -q "+.*timeout" "$DIFF"; then
  echo "DEFECT: git clone runs without timeout bound and fails to classify TemplateSourceTimeoutError as proceed=false"
  exit 1
fi
echo "OK: clone timeout bounded"
