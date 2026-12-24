#!/bin/bash
# Runs every calculation test and every browser test. A test fails if it exits non-zero, prints FAIL,
# or prints nothing that says OK (four older tests print failures without an exit code).
# Needs: node, Chrome (CHROME=path), python3 with openpyxl, numpy and scipy, and a server on :8766 in the repo root.
cd "$(dirname "$0")/.." || exit 1
bad=0; ran=0
for t in tests/*.test.js tests/qc.sim.js tests/*.e2e.js; do
  [ "$t" = tests/cross.e2e.js ] && [ -z "$CROSS" ] && { echo "left out  $t (needs the Materials Atlas repo; set CROSS=1)"; continue; }
  out=$(timeout 240 node "$t" 2>&1); r=$?; ran=$((ran+1))
  if [ $r -ne 0 ] || echo "$out" | grep -qE '\bFAIL(ED)?\b' || ! echo "$out" | grep -qiE '\bOK\b|passed|0 failed|fails 0'; then
    bad=$((bad+1)); echo "FAILED    $t (exit $r)"; echo "$out" | tail -25; echo "::error::$t failed"
  else echo "ok        $t"; fi
done
echo "$ran test files run, $bad failed"; [ $bad -eq 0 ]
