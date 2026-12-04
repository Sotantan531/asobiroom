#!/bin/sh
set -u

status=0
run() {
  printf '\n> %s\n' "$*"
  "$@" || status=1
}

run node ../crystal-pop/test-engine.cjs
run node ../ops/test-community.mjs
run node --test sector-02-rules.test.mjs sports-rules.test.mjs catalog.test.cjs zero-dive-selection.test.mjs bowling-replay.test.mjs quiz-bank.test.mjs sports-extended.test.mjs crystal-practice.test.cjs bowling-pin-action.test.mjs
run npm test
run npm run audit
exit "$status"
