#!/usr/bin/env bash
# Runs every reference solution (Java and Python) through the app's own IDE engines on an iOS simulator:
# the bundled Java engine and CPython (Pyodide) inside WKWebView. Fails unless all of them pass.
set -euo pipefail
APP=simbuild/Build/Products/Debug-iphonesimulator/ComputerCyantist.app
BUNDLE=com.computercyantist.app
UDID=$(xcrun simctl list devices available -j | python3 -c "
import json, sys
d = json.load(sys.stdin)['devices']
c = [x for k, v in d.items() if 'iOS' in k for x in v if x['name'].startswith('iPhone')]
pref = [x for x in c if x['name'].endswith('Pro')] or c
print(pref[-1]['udid'])")
echo "Using simulator $UDID"
xcrun simctl boot "$UDID" || true
xcrun simctl bootstatus "$UDID" -b
xcrun simctl install "$UDID" "$APP"
DATA=$(xcrun simctl get_app_container "$UDID" "$BUNDLE" data)
RESULT="$DATA/Documents/selftest.json"
rm -f "$RESULT"
xcrun simctl launch "$UDID" "$BUNDLE" -uiScreen selftest >/dev/null
for _ in $(seq 1 300); do
  [ -f "$RESULT" ] && break
  sleep 2
done
mkdir -p shots
xcrun simctl io "$UDID" screenshot --type=png shots/00-selftest.png >/dev/null 2>&1 || true
xcrun simctl terminate "$UDID" "$BUNDLE" >/dev/null 2>&1 || true
if [ ! -f "$RESULT" ]; then echo "self-test did not finish in time"; exit 1; fi
cp "$RESULT" shots/selftest.json
python3 - "$RESULT" <<'PY'
import json, sys
r = json.load(open(sys.argv[1]))
print(f"iOS self-test: pass={r.get('pass')} fail={r.get('fail')} engine={r.get('mode')} in {r.get('wallSeconds')} s")
for f in r.get("failures", [])[:25]:
    print("  ", f)
if "error" in r:
    print("error:", r["error"])
sys.exit(0 if r.get("fail") == 0 and r.get("pass", 0) >= 400 else 1)
PY
