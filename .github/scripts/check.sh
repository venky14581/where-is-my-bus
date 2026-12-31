#!/usr/bin/env bash
# Preserve the command's status and surface diagnostics on the GitHub check.
set -uo pipefail
log=$(mktemp)
if "$@" 2>&1 | tee "$log"; then
  exit 0
else
  status=$?
fi
python3 - "$log" <<'PY'
import re
import sys

with open(sys.argv[1], errors="replace") as stream:
    text = re.sub(r"\x1b\[[0-9;]*m", "", stream.read())
lines = [line.strip() for line in text.splitlines() if line.strip()]
pattern = re.compile(r" • |\[E\]|Error:|Expected:|Actual:|Exception|FAIL |AssertionError|Unable to|^The following|^> |^Execution failed|^e: |^.*error: |^Could not |^.*requires Android")
errors = [line for line in lines if pattern.search(line)]
errors.sort(key=lambda line: line.startswith("info "))
for line in (errors or lines[-8:])[:8]:
    print("::error::" + line[:450].replace("%", "%25"))
PY
exit "$status"
