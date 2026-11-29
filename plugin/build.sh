#!/bin/bash
# capsule 빌드: render(검증 도구), capsule.component(AUv2), capsule.app(단독 앱)
#   ./build.sh            빌드하고 AU를 ~/Library/Audio/Plug-Ins/Components/에 설치, auval 실행
#   ./build.sh noinstall  빌드만
# 필요한 것: Xcode Command Line Tools의 clang++ (Xcode, cmake 없이)
set -euo pipefail
cd "$(dirname "$0")"
OUT=build
mkdir -p "$OUT"
ARCH="-arch arm64 -arch x86_64"
CXX="clang++ -std=c++17 -O2 -ffp-contract=off -Wall -Wextra -Wno-unused-parameter -mmacosx-version-min=11.0"
DSP="dsp/synth.cpp"

echo "== render"
$CXX -o "$OUT/render" tools/render.cpp $DSP

echo "== auhost (설치된 AU를 열어 보는 검사 호스트)"
$CXX -o "$OUT/auhost" tools/auhost.cpp -framework AudioToolbox -framework CoreFoundation

echo "== capsule.component"
C="$OUT/capsule.component"
rm -rf "$C"; mkdir -p "$C/Contents/MacOS"
cp au/Info.plist "$C/Contents/Info.plist"
printf 'BNDL????' > "$C/Contents/PkgInfo"
$CXX $ARCH -bundle -fvisibility=hidden -o "$C/Contents/MacOS/capsule" au/capsule_au.cpp $DSP \
  -framework AudioToolbox -framework AudioUnit -framework CoreAudio -framework CoreFoundation
codesign -s - --force --deep "$C"

echo "== capsule.app"
A="$OUT/capsule.app"
rm -rf "$A"; mkdir -p "$A/Contents/MacOS" "$A/Contents/Resources"
cp app/Info.plist "$A/Contents/Info.plist"
printf 'APPL????' > "$A/Contents/PkgInfo"
$CXX $ARCH -fobjc-arc -o "$A/Contents/MacOS/capsule" app/main.mm $DSP \
  -framework AppKit -framework AudioToolbox -framework AudioUnit -framework CoreAudio -framework CoreMIDI -framework CoreFoundation
codesign -s - --force --deep "$A"

if [ "${1:-}" = "noinstall" ]; then exit 0; fi

echo "== install"
DEST="$HOME/Library/Audio/Plug-Ins/Components"
mkdir -p "$DEST"
rm -rf "$DEST/capsule.component"
cp -R "$C" "$DEST/"
# 컴포넌트 목록 캐시를 새로 읽게 한다
killall -9 AudioComponentRegistrar 2>/dev/null || true
sleep 2
echo "== auval"
auval -v aumu Caps Yhk_ | tee "$OUT/auval.txt" | tail -4
grep -q "AU VALIDATION SUCCEEDED" "$OUT/auval.txt"
echo "== auhost"
"$OUT/auhost" | tail -2
