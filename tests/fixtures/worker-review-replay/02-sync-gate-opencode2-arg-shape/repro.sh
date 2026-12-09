#!/usr/bin/env bash
set -euo pipefail
DIFF="$1"
if grep -q "+    const path = args.filePath ?? args.file_path;" "$DIFF"; then
  echo "DEFECT: gate ignores OpenCode 2.x args.path and shell tool name, causing authority_read to return deny instead of allow"
  exit 1
fi
echo "OK: OpenCode 2.x argument shape supported"
