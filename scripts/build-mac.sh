#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
app="$PWD/dist/BP Gap.app"
resources="$app/Contents/Resources"
mkdir -p "$resources" "$app/Contents/MacOS" web/icons .build
if [[ ! -f mac/riot.pem ]]; then
  curl -fsSL --retry 2 https://static.developer.riotgames.com/docs/lol/riotgames.pem -o .build/riot.pem
  pem=.build/riot.pem
else
  pem=mac/riot.pem
fi
openssl x509 -in "$pem" -outform der -out "$resources/riot.der"
python3 scripts/icons.py
python3 scripts/preview.py "$resources/index.html"
cat > "$app/Contents/Info.plist" <<'PLIST'
<?xml version="1.0" encoding="UTF-8"?>
<plist version="1.0"><dict>
<key>CFBundleExecutable</key><string>BPGap</string>
<key>CFBundleName</key><string>BP Gap</string>
<key>CFBundleIdentifier</key><string>io.github.clf899.bpgap</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleShortVersionString</key><string>0.1.0</string>
<key>CFBundleVersion</key><string>1</string>
<key>LSMinimumSystemVersion</key><string>13.0</string>
<key>NSAppTransportSecurity</key><dict><key>NSAllowsLocalNetworking</key><true/></dict>
</dict></plist>
PLIST
export MACOSX_DEPLOYMENT_TARGET=13.0
xcrun swiftc -swift-version 5 -parse-as-library -O mac/BPGap.swift -o "$app/Contents/MacOS/BPGap"
codesign --force --sign - "$app"
echo "$app"
