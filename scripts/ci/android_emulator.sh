#!/usr/bin/env bash
# Runs on an Android emulator (see .github/workflows/android.yml).
# Installs the "staging" APK (the release code: R8-minified and resource-shrunk, signed with the debug key), then
#   1. with "true": runs the IDE self-test, every reference solution (Java and Python) through the app's own
#      engines in the WebView, and fails unless all of them pass;
#   2. opens the main screens one by one, saves a screenshot of each and fails if the app crashed.
set -uo pipefail
SELFTEST=${1:-true}
PKG=com.computercyantist.app.staging
ACT=com.computercyantist.app.MainActivity
OUT=android-shots
mkdir -p "$OUT"
APK=$(ls apk/*staging*.apk | head -1)
echo "Installing $APK"
adb install -r -g "$APK" || { echo "install failed"; exit 1; }
SDK=$(adb shell getprop ro.build.version.sdk | tr -d '\r')
echo "Android API $SDK"
adb shell dumpsys webviewupdate 2>/dev/null | grep -iE "current webview package|versionName" | head -3 || true
adb shell settings put global window_animation_scale 0 >/dev/null 2>&1 || true
adb logcat -G 16M >/dev/null 2>&1 || true
adb logcat -b all -c >/dev/null 2>&1 || true
STATUS=0

launch() { adb shell am force-stop "$PKG" </dev/null; adb shell am start -W -n "$PKG/$ACT" "$@" >/dev/null </dev/null; }

if [ "$SELFTEST" = "true" ]; then
  adb logcat -c
  launch --es uiScreen selftest
  done=""
  for _ in $(seq 1 240); do
    if adb logcat -d -s CC-SELFTEST:I | grep -q "CC-SELFTEST: done"; then done=1; break; fi
    if adb logcat -d -b crash 2>/dev/null | grep -q "Process: $PKG"; then echo "the app crashed during the self-test"; break; fi
    sleep 5
  done
  adb exec-out screencap -p > "$OUT/00-selftest.png" || true
  adb logcat -d -s CC-SELFTEST:I CC-IDE:* chromium:* > "$OUT/selftest.log" 2>/dev/null || true
  if [ -z "$done" ]; then echo "self-test did not finish in time"; tail -40 "$OUT/selftest.log"; STATUS=1
  else
    python3 - "$OUT/selftest.log" <<'PY' || STATUS=1
import re, sys
log = open(sys.argv[1], errors="replace").read()
m = re.search(r"summary pass=(\d+) fail=(-?\d+) mode=(\S+) ms=(\S+) wall=(\S+) webview=(\S+)", log)
if not m:
    print("no summary line"); sys.exit(1)
p, f = int(m.group(1)), int(m.group(2))
print(f"Android self-test: pass={p} fail={f} engine={m.group(3)} wall={m.group(5)} s webview={m.group(6)}")
for line in log.splitlines():
    if "CC-SELFTEST: failure" in line or "error=" in line and "error=null" not in line:
        print("  ", line.split("CC-SELFTEST: ", 1)[-1])
sys.exit(0 if f == 0 and p >= 400 else 1)
PY
  fi
fi

# a clean status bar for the store screenshots (SystemUI demo mode: fixed clock, full battery and signal)
adb shell settings put global sysui_demo_allowed 1 </dev/null >/dev/null 2>&1 || true
demo() { adb shell am broadcast -a com.android.systemui.demo -e command "$@" </dev/null >/dev/null 2>&1 || true; }
demo enter
demo clock -e hhmm 0941
demo battery -e level 100 -e plugged false
demo network -e wifi show -e level 4
demo network -e mobile show -e datatype none -e level 4
demo notifications -e visible false

adb logcat -c
WAIT=5
# the list is read on descriptor 3: adb reads standard input and would swallow the rest of it
while read -r name args <&3; do
  case "$name" in ''|'#'*) continue ;; esac
  if [ "$name" = "wait" ]; then WAIT=$args; continue; fi
  if [ "$name" = "dark" ]; then adb shell cmd uimode night yes >/dev/null 2>&1 || true; continue; fi
  # shellcheck disable=SC2086
  launch $args
  sleep "$WAIT"
  adb exec-out screencap -p > "$OUT/$name.png"
  if ! adb shell ps 2>/dev/null | grep -q "$PKG"; then
    if ! adb shell ps -A 2>/dev/null | grep -q "$PKG"; then echo "app not running after $name"; STATUS=1; fi
  fi
  echo "shot $name"
done 3< scripts/ci/android_screens.txt
adb shell cmd uimode night no >/dev/null 2>&1 || true
demo exit

adb logcat -d > "$OUT/logcat.txt" 2>/dev/null || true
adb logcat -d -b crash > "$OUT/crash.txt" 2>/dev/null || true
if grep -A 3 "FATAL EXCEPTION" "$OUT/logcat.txt" "$OUT/crash.txt" | grep -q "Process: $PKG"; then
  echo "The app crashed:"; grep -h -A 30 "FATAL EXCEPTION" "$OUT/crash.txt" "$OUT/logcat.txt" | head -80
  STATUS=1
fi
exit $STATUS
