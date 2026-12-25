#!/bin/bash
# usage, from web/: counter-proof.sh <patch> <command...>: a clean copy, one patch, the tests. Prints how it ended.
p=$1; shift
git checkout -q -- . && (cd .. && git apply ".github/workflows/$p.patch") || { echo "@@ $p: PATCH DOES NOT APPLY"; exit 3; }
echo "@@ $p: start"; git -C .. diff --stat | cat
"$@"; code=$?
echo "@@ $p: ended with $code (a number other than 0 is the good result)"
git checkout -q -- .
exit $code
