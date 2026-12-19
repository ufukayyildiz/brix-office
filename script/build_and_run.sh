#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
mode=${1:---verify}
app="$PWD/.build-target/debug/bundle/macos/Brix Office.app"
# Only stop the debug app built by this project; no installed or production instance.
if [ -d "$app" ]; then
    pids=$(pgrep -f "^$app/Contents/MacOS/brix-office$" || true)
    if [ -n "$pids" ]; then kill $pids; fi
fi
npm run app:build -- --debug --bundles app -- --locked
open -n -F "$app"
case "$mode" in
 --verify) sleep 2; pgrep -f "^$app/Contents/MacOS/brix-office$" >/dev/null ;;
 --logs|--telemetry) /usr/bin/log stream --info --style compact --predicate 'process == "brix-office"' ;;
 --debug) lldb -- "$app/Contents/MacOS/brix-office" ;;
 run) ;;
 *) echo 'usage: build_and_run.sh [run|--verify|--logs|--telemetry|--debug]' >&2; exit 2 ;;
esac
