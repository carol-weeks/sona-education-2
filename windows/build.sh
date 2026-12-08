#!/usr/bin/env bash
# SPDX-License-Identifier: GPL-3.0-or-later
# Build the Windows version on Linux:
#   nix-shell -p curl unzip zip nsis librsvg imagemagick python3 --run windows/build.sh
# Makes windows/build/SonaEducation2-Setup.exe and SonaEducation2-Windows.zip
set -euo pipefail
cd "$(dirname "$0")"
EV=45.4.1   # Electron version
URL=https://github.com/electron/electron/releases/download/v$EV
ZIP=electron-v$EV-win32-x64.zip
VERSION=$(sed -n 's/.*"version": "\([^"]*\)".*/\1/p' app/package.json)
python3 ../tools/export_content.py
mkdir -p cache; rm -rf build; mkdir -p build/SonaEducation2
[ -f cache/$ZIP ] || { curl -fL --retry 3 -o cache/$ZIP.part $URL/$ZIP; mv cache/$ZIP.part cache/$ZIP; }
curl -fsSL -o cache/SHASUMS256.txt $URL/SHASUMS256.txt
(cd cache && grep -F "*$ZIP" SHASUMS256.txt | sha256sum -c -)
D=build/SonaEducation2
unzip -q cache/$ZIP -d $D
mv $D/electron.exe $D/SonaEducation2.exe
mv $D/LICENSE $D/LICENSE.electron.txt
rm -f $D/resources/default_app.asar
cp ../LICENSE $D/LICENSE-SONA-EDUCATION-2.txt
cp -r app $D/resources/app
cp -r ../mobile/www $D/resources/app/www
rsvg-convert -w 256 -h 256 ../data/org.sona.Education2.svg -o build/icon.png
magick build/icon.png -define icon:auto-resize=256,64,48,32,16 $D/resources/app/icon.ico
(cd build && zip -qr9 SonaEducation2-Windows.zip SonaEducation2)
makensis -V2 -DSRC=build/SonaEducation2 -DOUT=build/SonaEducation2-Setup.exe -DVERSION=$VERSION -NOCD installer.nsi
ls -l build
