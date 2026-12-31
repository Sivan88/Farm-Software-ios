#!/bin/bash
# Runs the built app in the iPhone simulator, takes the pictures that iphone-tour.js asks for,
# closes the app, opens it again and looks whether the records are still there.
set -u
APP=build/Build/Products/Debug-iphonesimulator/App.app
ID=$(defaults read "$PWD/$APP/Info.plist" CFBundleIdentifier)
rm -rf pictures; mkdir -p pictures
DEV=$(xcrun simctl list devices available -j | python3 -c "
import json,sys
l=[d for r,v in sorted(json.load(sys.stdin)['devices'].items()) if 'iOS' in r for d in v if d['name'].startswith('iPhone')]
p=[d for d in l if 'Pro' not in d['name'] and 'Plus' not in d['name'] and 'Air' not in d['name']] or l
print(p[-1]['udid'], p[-1]['name'])")
echo "Pretend iPhone: $DEV"; U=${DEV%% *}
xcrun simctl boot "$U"; xcrun simctl bootstatus "$U" -b >/dev/null
xcrun simctl install "$U" "$APP"
run() {
  : > "$1.log"
  xcrun simctl launch --console-pty --terminate-running-process "$U" "$ID" > "$1.log" 2>&1 &
  local seen=0 i=0
  while [ $i -lt 240 ]; do
    n=$(grep -c 'TOUR SHOT' "$1.log")
    if [ "$n" -gt "$seen" ]; then
      name=$(grep 'TOUR SHOT' "$1.log" | tail -1 | sed 's/.*TOUR SHOT \([a-z0-9-]*\).*/\1/'); seen=$n
      sleep 0.7; xcrun simctl io "$U" screenshot --type=png "pictures/$1-$name.png" >/dev/null 2>&1
    fi
    grep -q 'TOUR END' "$1.log" && break
    sleep 0.3; i=$((i+1))
  done
  [ "$seen" -gt 0 ] || xcrun simctl io "$U" screenshot "pictures/$1-no-tour.png"
  xcrun simctl terminate "$U" "$ID"; sleep 2
  grep 'TOUR' "$1.log" || tail -40 "$1.log"
}
run first; run second
xcrun simctl ui "$U" appearance dark; run third
xcrun simctl ui "$U" appearance light
# the update from the last released version, in iPhone Safari
OLD=$(git tag --list 'v*' --sort=-v:refname | grep -vx "v$(node -p "require('./package.json').version")" | head -1)
bash tools/update-test.sh "$U" "$OLD"; UPDATE=$?
# the live install page in iPhone Safari
xcrun simctl openurl "$U" "https://sivan88.github.io/Farm-Software-ios/"; sleep 20
xcrun simctl io "$U" screenshot --type=png pictures/safari-page.png >/dev/null 2>&1
sips -Z 1300 pictures/*.png >/dev/null
cp ./*.log pictures/ 2>/dev/null
if grep -hq 'TOUR FAIL' first.log second.log third.log || ! grep -q 'TOUR END' first.log || ! grep -q 'TOUR END' second.log; then echo "The iPhone test found a fault."; exit 1; fi
[ "$UPDATE" = 0 ] || exit 1
echo "The iPhone test passed."
