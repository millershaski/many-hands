#!/usr/bin/env bash
# Makes the Android or iOS project folder (they aren't kept in git), then sets the app's name and
# what it's allowed to do. Run from mobile/:  bash tool/prepare.sh android   (or ios)
set -euo pipefail
platform="$1"

flutter create --org io.github.actionapp --project-name action_app --platforms "$platform" .
# flutter create adds a sample counter test that doesn't apply to this app.
rm -f test/widget_test.dart

if [ "$platform" = android ]; then
  manifest=android/app/src/main/AndroidManifest.xml
  # The name under the icon, and internet access (release builds don't get it by default).
  sed -i 's/android:label="[^"]*"/android:label="Action!"/' "$manifest"
  if ! grep -q 'android.permission.INTERNET' "$manifest"; then
    sed -i 's#<application#<uses-permission android:name="android.permission.INTERNET"/>\n    <application#' "$manifest"
  fi
fi

if [ "$platform" = ios ]; then
  plist=ios/Runner/Info.plist
  # The name under the icon.
  /usr/libexec/PlistBuddy -c 'Set :CFBundleDisplayName Action!' "$plist"
  /usr/libexec/PlistBuddy -c 'Set :CFBundleName Action!' "$plist"
fi
