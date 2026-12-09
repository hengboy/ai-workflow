#!/usr/bin/env bash
set -euo pipefail
DIFF="$1"
if grep -q "+  await writeOrdinaryRecord(" "$DIFF" && ! grep -q "+  await updateOrdinaryRecord(" "$DIFF"; then
  echo "DEFECT: partial write replaces implementation.yaml wholesale and drops task_checkpoints, root_tasks_commit, reviewed_commit, execution"
  exit 1
fi
echo "OK: lossless record update preserved"
