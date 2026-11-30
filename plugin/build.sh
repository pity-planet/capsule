#!/bin/bash
# capsule 빌드: render/crender(검증 도구), auhost(검사 호스트), capsule.component(AUv2 + JSC 도우미), capsule.app(단독 앱)
#   ./build.sh            빌드하고 AU를 ~/Library/Audio/Plug-Ins/Components/에 설치, auval, auhost
#   ./build.sh noinstall  빌드만
# 필요한 것: Xcode Command Line Tools의 clang++ (Xcode, cmake 없이). node가 있으면 res/models.json, res/prelude.js를 defs.js에서 다시 만든다
set -euo pipefail
cd "$(dirname "$0")"
OUT=build
mkdir -p "$OUT"
ARCH="-arch arm64 -arch x86_64"
CXX="clang++ -std=c++17 -O2 -ffp-contract=off -Wall -Wextra -Wno-unused-parameter -mmacosx-version-min=11.0"
DSP="dsp/synth.cpp"
CORE="dsp/synth.cpp dsp/catalog.cpp dsp/jsengine.cpp dsp/core.cpp"
JIT=app/jit.entitlements   # JavaScriptCore가 JIT를 쓰려면 프로세스에 이 권한이 있어야 한다
WORKLET=../worklet.js      # 웹 앱 빌드 결과(python3 build.py). 고치지 않고 그대로 번들에 넣는다

echo "== models.json, prelude.js"
if command -v node >/dev/null 2>&1; then node tools/export_models.js; else echo "node 없음: 저장소의 res/models.json, res/prelude.js를 그대로 쓴다"; fi
for f in res/models.json res/prelude.js "$WORKLET"; do [ -s "$f" ] || { echo "missing $f"; exit 1; }; done

echo "== render (네이티브 6종), crender (모든 모델: 네이티브 + JSC)"
$CXX -o "$OUT/render" tools/render.cpp $DSP
$CXX -o "$OUT/crender" tools/crender.cpp $CORE dsp/remote.cpp -framework JavaScriptCore
codesign -s - --force --entitlements $JIT "$OUT/crender"

echo "== auhost (설치된 AU를 열어 보는 검사 호스트)"
$CXX -o "$OUT/auhost" tools/auhost.cpp -framework AudioToolbox -framework CoreFoundation

res() { # 번들 Resources에 자원 복사
  mkdir -p "$1/Contents/Resources"
  cp res/models.json res/prelude.js "$1/Contents/Resources/"
  cp "$WORKLET" "$1/Contents/Resources/worklet.js"
}

echo "== capsule.component (+ capsule-js 도우미)"
C="$OUT/capsule.component"
rm -rf "$C"; mkdir -p "$C/Contents/MacOS"
cp au/Info.plist "$C/Contents/Info.plist"
printf 'BNDL????' > "$C/Contents/PkgInfo"
res "$C"
$CXX $ARCH -bundle -fvisibility=hidden -o "$C/Contents/MacOS/capsule" au/capsule_au.cpp $CORE dsp/remote.cpp \
  -framework AudioToolbox -framework AudioUnit -framework CoreAudio -framework CoreFoundation -framework JavaScriptCore
$CXX $ARCH -o "$C/Contents/MacOS/capsule-js" helper/main.cpp $CORE dsp/remote.cpp -framework JavaScriptCore
# 도우미만 JIT 권한으로 서명하고, 번들은 --deep 없이 서명한다(--deep은 도우미의 권한을 지운다)
codesign -s - --force --entitlements $JIT "$C/Contents/MacOS/capsule-js"
codesign -s - --force "$C"

echo "== capsule.app"
A="$OUT/capsule.app"
rm -rf "$A"; mkdir -p "$A/Contents/MacOS"
cp app/Info.plist "$A/Contents/Info.plist"
printf 'APPL????' > "$A/Contents/PkgInfo"
res "$A"
$CXX $ARCH -fobjc-arc -o "$A/Contents/MacOS/capsule" app/main.mm $CORE \
  -framework AppKit -framework AudioToolbox -framework AudioUnit -framework CoreAudio -framework CoreMIDI -framework CoreFoundation -framework JavaScriptCore
codesign -s - --force --entitlements $JIT "$A"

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
"$OUT/auhost" | tee "$OUT/auhost.txt" | tail -3
