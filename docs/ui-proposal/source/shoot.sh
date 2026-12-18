#!/bin/bash
# usage: shoot.sh <scratch-ui-mock-dir> <project-dir>
S="$1"; P="$2"; CH="/c/Program Files/Google/Chrome/Application/chrome.exe"
node "$S/build.cjs" "$P" "$S/out" || exit 1
mkdir -p "$P/docs/ui-proposal"
shot(){ "$CH" --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1 --no-first-run --user-data-dir="$S/chrome-prof" --window-size=$2 --screenshot="$P/docs/ui-proposal/$1.png" "file:///$S/out/$1.html" >/dev/null 2>&1; }
shot 1-wall-dashboard 1920,1080
shot 1b-wall-dashboard-directives 1920,1080
shot 2-admin-desktop 1920,1080
shot 3-encoder-phone 1500,1040
ls -la "$P/docs/ui-proposal/"
