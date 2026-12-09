#!/usr/bin/env bash
set -euo pipefail
DIFF="$1"
if grep -q "+  return { planId: plan.planId, digest: plan.digest, createdAt: attributes.created_at };" "$DIFF"; then
  echo "DEFECT: plan_created_at keeps raw +08:00 offset without UTC normalization and fails to reject unparseable timestamps"
  exit 1
fi
echo "OK: UTC normalization enforced"
