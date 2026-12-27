#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
export CAPTURE="${CAPTURE:-preview}"
mkdir -p "$CAPTURE"
node cli.mjs
node cli.mjs --json >"$CAPTURE/demo.json"
node cli.mjs --verify "$CAPTURE/demo.json"
node cli.mjs --svg >"$CAPTURE/demo.svg"
node tests/check.mjs "$CAPTURE/timing.json"
node tests/compare.mjs >"$CAPTURE/results.json"
cmp results.json "$CAPTURE/results.json"
if [ "${FULL:-0}" = 1 ];then
  "${PYTHON:-python3}" -B tests/reference.py >"$CAPTURE/reference.json"
  cmp reference.json "$CAPTURE/reference.json"
  "${PYTHON:-python3}" -B tests/export.py
  node tests/ephem.cjs >"$CAPTURE/ephem.json"
  cmp ephem.json "$CAPTURE/ephem.json"
fi
if [ "${BROWSER_TESTS:-0}" = 1 ];then node tests/browser.cjs;fi
echo 'All selected checks passed.'
