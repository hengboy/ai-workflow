#!/usr/bin/env bash
set -euo pipefail
DIFF="$1"
if grep -q "^-  return source.replace(/\^name:" "$DIFF" && ! grep -q "^+  return source.replace(/\^name:" "$DIFF"; then
  echo "DEFECT: OpenCode frontmatter emits unsupported name: field instead of deriving agent id from filename"
  exit 1
fi
echo "OK: OpenCode frontmatter omits name:"
