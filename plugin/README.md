# capsule (AU 악기 + 단독 앱)

웹 신스 or–4의 모델을 macOS에서 연주하는 AUv2 악기(`aumu Caps Yhk_`, 제조사 `@yhk`)와 단독 앱이다.
웹 앱의 모델 100개 중 99개를 연주한다(라인 입력 전용 `amp (line in)`만 뺐다. 악기 플러그인에는 입력 버스가 없다).

- 전용 엔진 6종(tb-303, minimoog, juno-106, sh-101, ms-20, dx7)은 예전처럼 C++로 옮긴 네이티브 엔진(`dsp/synth.cpp`, 웹 앱과 표본 단위로 같음)
- 나머지 93개 모델은 웹 앱의 AudioWorklet 코드(`worklet.js` = `wk.js` + `eng/*.js`)를 고치지 않고 JavaScriptCore(시스템 프레임워크)로 돌린다

## 구조

```
                     ┌──────────── capsule.component (AU, 호스트 프로세스 안) ────────────┐
 MIDI, 파라미터 ───▶ │ 명령 큐 ─▶ 렌더 스레드 ─┬─ 네이티브 모델: Core(synth.cpp) ─▶ 지연 L ─▶ 출력
                     │                         └─ JSC 모델: RemoteCore ──┐                 │
                     └───────────────────────────────────────────────────│─────────────────┘
                                         공유 메모리(요청 칸 4개, 오디오 고리) + 파이프 두 개
                     ┌──────────── capsule-js (도우미, allow-jit 권한) ───│─────────────────┐
                     │  실시간 스레드: Core ─▶ JSEngine(JSC 문맥 + prelude.js + worklet.js)   │
                     └──────────────────────────────────────────────────────────────────────┘
```

- `dsp/core.h` `Core`: AU, 앱, 검사 도구가 같이 쓰는 엔진 하나. 모델에 따라 네이티브 `Synth` 또는 `JSEngine`. MIDI 처리(노트, 벤드, CC1, CC64 서스테인, CC120/121/123)도 여기
- `dsp/jsengine.h` `JSEngine`: AudioWorkletGlobalScope 흉내(`sampleRate`, 블록마다 바뀌는 `currentTime`, `AudioWorkletProcessor`와 `port.postMessage`(버림), `registerProcessor`, `console`, `performance`). `'synth'` 프로세서(SynthP) 하나를 만들고 128 프레임 블록마다 `process(inputs, outputs)`를 부른다
  - 출력 Float32Array는 C++ 버퍼를 복사 없이 감싼다(`JSObjectMakeTypedArrayWithBytesNoCopy`). `inputs`/`outputs` 배열, 키 문자열은 한 번 만들어 다시 쓴다. 블록마다 JS 호출은 한 번
  - 이벤트 시각은 JS 시계로 바꿔 보낸다: 블록 b, 블록 안 i → `b*128/SR + i*(1/SR)` (SynthP.process의 `ti`와 같은 연산이라 그 표본에서 처리된다)
  - 모델을 실을 때 `{t:'eng'}`, 샘플러는 `{t:'reg'}`(app.js의 기본 샘플/드럼 킷), 트래커는 `{t:'song'}`(데모 MOD), 파라미터는 `{t:'p'}`, 노트는 `{t:'ev'}`, 벤드 `{t:'bend'}`, 휠 `{t:'mw'}`, `{t:'panic'}`, `{t:'soft'}`
- `dsp/catalog.h`: 모델 목록(`res/models.json`)과 패치(지금 모델 + 키별 값). 매크로 p1..p32
- `dsp/remote.h`: AU와 도우미의 연결(아래)

### 왜 JSC를 따로 프로세스에서 돌리나

macOS(arm64)의 JavaScriptCore는 프로세스에 `com.apple.security.cs.allow-jit` 권한이 있어야 JIT를 쓴다(하드닝 여부와 상관없음, 환경 변수로도 못 켠다). Logic Pro에는 이 권한이 없다. 권한 없이 AU 안에서 돌리면 인터프리터만 돌아 약 10배 느리다(아래 CPU 표). 그래서

- 번들 안에 권한을 붙여 서명한 도우미 `Contents/MacOS/capsule-js`를 AU의 Initialize에서 띄운다(약 0.25초, AU 인스턴스마다 하나)
- 렌더 스레드는 버퍼마다 명령(파라미터, MIDI, 모델 JSON)을 공유 메모리의 요청 칸에 쓰고 파이프로 깨운 뒤, L 프레임 전의 오디오를 고리에서 읽는다. 도우미는 같은 `Core`로 렌더해 고리에 이어 쓴다
- **고정 지연 L = 256 프레임**(48 kHz 이하, 96 kHz는 512): 도우미가 L만큼 앞서 일할 여유라 JS 엔진의 노트 온, JIT 컴파일, GC 같은 순간 부하를 흡수한다. `kAudioUnitProperty_Latency`로 알리므로 Logic이 재생 때 보정한다. 모델을 바꿔도 지연이 같도록 네이티브 모델도 같은 지연을 둔다
- 필요한 오디오가 실시간이면 버퍼 길이의 75% 안에, 오프라인 렌더(바운스)면 2초 안에 오지 않으면 그 부분만 무음으로 내고 위치는 그대로 간다(지연이 밀리지 않는다)
- 도우미의 렌더 스레드는 time constraint(실시간) 우선순위. AU가 사라지면 파이프가 닫혀 도우미도 끝난다. 도우미가 죽어도 호스트는 SIGPIPE로 죽지 않는다(`F_SETNOSIGPIPE`)
- 도우미를 띄우지 못하면(샌드박스 호스트 등) AU 안의 JSC로 돈다(인터프리터, 느림)
- 단독 앱과 검사 도구는 자기 프로세스에 권한을 붙여 서명했으므로 JSC를 오디오 스레드에서 직접 돌린다(지연 없음)

## 구성

```
plugin/
  dsp/
    synth.h/.cpp    네이티브 엔진 6종 (예전 그대로)
    defs_gen.h      export_defs.js가 만든 네이티브 엔진 파라미터 표
    tables_gen.h    export_defs.js가 만든 DX7 표 등
    json.h          작은 JSON 읽기/쓰기
    catalog.h/.cpp  모델 목록, 패치, 매크로
    jsengine.h/.cpp JavaScriptCore로 worklet.js 돌리기
    core.h/.cpp     엔진 하나 (네이티브 또는 JSC, MIDI)
    remote.h/.cpp   AU ↔ 도우미 연결 (공유 메모리, 파이프, 지연 고리)
  res/              export_models.js가 만든다 (저장소에 넣어 둠)
    models.json     모델 99개: id, code, name, 분류, 엔진, 키, 키별 spec, 쪽(4칸), 프리셋(0번 = init = 기본값), 기본 이펙트, rom 레시피
    prelude.js      JSC에서 worklet.js 앞에 실행: app.js의 기본 샘플·드럼 킷·데모 MOD 함수, 비교용 __seed
  au/               AUv2 악기 (AudioComponentPlugInInterface C API 직접 구현)
  helper/main.cpp   capsule-js 도우미
  app/              단독 앱 (AppKit, CoreAudio 기본 출력, CoreMIDI), jit.entitlements
  tools/
    export_models.js  res/models.json, res/prelude.js 다시 만들기 (node, defs.js + eng/*.defs.js를 vm 문맥에서 평가)
    export_defs.js    네이티브 엔진 헤더 다시 만들기 (예전 그대로)
    crender.cpp       모든 모델을 AU와 같은 Core로 렌더 (수치, CPU, 모델 바꾸기, 도우미 경로)
    compare_all.js    crender와 node(tools/sim/ded.js 방식)의 모든 프리셋 비교
    render.cpp, compare.js  네이티브 엔진만 (예전 그대로)
    auhost.cpp        설치된 AU를 열어 보는 검사 호스트
  build.sh
```

웹 앱 파일(wk.js, eng, defs.js, worklet.js)은 고치지 않는다. 모델이나 프리셋이 바뀌면 `python3 build.py`(worklet.js)와 `node plugin/tools/export_models.js`(res/)를 다시 돌린다. build.sh는 node가 있으면 res/를 자동으로 다시 만든다.

## 빌드와 설치

Xcode 없이 Command Line Tools의 clang++만 쓴다. 시스템 프레임워크(JavaScriptCore 포함) 외의 의존성은 없다.

```sh
plugin/build.sh            # render, crender, auhost, capsule.component(+capsule-js), capsule.app → AU 설치 → auval → auhost
plugin/build.sh noinstall  # 빌드만
```

- 결과물: `plugin/build/capsule.component`, `plugin/build/capsule.app` (arm64 + x86_64 유니버설, ad-hoc 서명)
- 번들 Resources에 `models.json`, `prelude.js`, `worklet.js`(저장소 루트의 것)를 넣는다
- 서명: `capsule-js`와 앱은 `app/jit.entitlements`(allow-jit)로, 컴포넌트 번들은 `--deep` 없이(도우미의 권한을 지우지 않게)
- AU는 `~/Library/Audio/Plug-Ins/Components/capsule.component`에 복사되고, `AudioComponentRegistrar`를 다시 띄워 목록을 새로 읽게 한다
- auval 결과 전체는 `plugin/build/auval.txt`, auhost 결과는 `plugin/build/auhost.txt`

## Logic에서 쓰기

1. `plugin/build.sh`로 설치한 뒤 Logic을 다시 연다. 설정 > 플러그인 관리자에서 `@yhk: capsule`이 통과로 보여야 한다
2. 소프트웨어 악기 트랙 > 악기 슬롯 > AU 악기 > @yhk > capsule
3. 플러그인 창은 Logic 기본(일반) 화면이다
   - 맨 위 `model`: 분류별로 묶은 모델 목록(값 이름 `분류 / 모델`, 네이티브는 끝에 `(c++)`)
   - 그 아래 `p1`..`p32`: 지금 모델의 쪽 노브. 이름은 `쪽 · 노브`(예: `vcf · vcf freq`), 쪽마다 묶음(clump)
   - 프리셋 메뉴의 공장 프리셋 579개: `모델 이름: 프리셋 이름`. 모델과 모든 파라미터를 함께 바꾼다
4. 프로젝트를 저장하면 모델 id와 그 모델의 전체 파라미터 객체가 JSON으로 저장된다(ClassInfo). 다시 열면 그대로 돌아온다

### 파라미터 방식

- `model`(id 0): indexed, 99개. 바꾸면 그 모델의 init으로 시작한다(웹 앱과 같음). `IsGlobalMeta` 표시
- `p1..p32`(id 1..32): 지금 모델의 쪽을 순서대로 8쪽 × 4칸. 값은 웹 앱 패널 단위 그대로
  - `sel`은 indexed + 선택지 이름, `int`는 indexed, `exp`는 로그 표시(DisplayLogarithmic), `pow`는 제곱 표시(DisplaySquared)
  - 쪽이 8개보다 적거나 칸이 빈 곳은 `pN (empty)`(소리에 영향 없음)
  - dx7처럼 오퍼레이터를 고르는 쪽(`op # osc`)은 op 1..6 쪽으로 펼치고, 드럼 기계의 패드 쪽은 pad 1..16 쪽으로 펼친 뒤 순서대로 센다
- 모델이 바뀌면 이름, 범위, 단위, 선택지, clump가 바뀌고 `ParameterList`, `ParameterInfo`, `ParameterValueStrings` 변경을 알린다
- 전용 엔진 6종도 같은 방식이다. 예전 판의 모델별 고정 파라미터 286개는 없앴다(두 방식이 섞이면 자동화와 상태 저장이 엇갈리므로 하나로 정했다). 예전 판의 상태(`capsule 1` 텍스트)는 읽을 수 있다
- 9쪽부터(d-50, dx7, sq-80, wavestation처럼 쪽이 많은 모델)는 AU 화면에 없다. 프리셋과 저장 상태에는 전부 들어 있고, 단독 앱에서는 모든 쪽을 조절할 수 있다
- 자동화는 파라미터 번호에 붙는다. 모델을 바꾸면 같은 p 번호가 다른 노브가 되므로 모델을 바꾼 뒤에는 자동화를 다시 잡는다

### MIDI

- 노트 온/오프. 벨로시티 100 이상은 액센트(웹 앱에서는 시퀀서 스텝에만 있는 액센트를 MIDI용으로 정한 규칙. tb-303, 드럼 기계 등 액센트를 쓰는 엔진)
- 피치 벤드 ±2반음(`{t:'bend'}`), 모듈레이션 휠 CC1(`{t:'mw'}`), 서스테인 페달 CC64(페달을 밟는 동안 노트 오프를 미뤘다가 떼면 보낸다), CC120 소리 끄기(panic), CC121 벤드·휠 초기화, CC123 모든 노트 끄기
- tb-303 슬라이드: `voice`를 `legato`로 두고 겹쳐 친다(예전과 같음)
- 호스트 템포는 `bpm`으로, 재생/정지는 트래커 모델의 MOD 재생(`tplay`/`tstop`)으로 보낸다

## 단독 앱

`plugin/build/capsule.app`을 연다.
- 위: 모델(분류 머리글이 있는 메뉴, 네이티브는 `· c++`), 프리셋, 볼륨(앱 전체), 표본율과 오디오 스레드 CPU
- 가운데: 쪽마다 회전 노브 4개(쪽 이름 머리글, 처음 8쪽은 AU의 p 번호도 표시). 노브는 위아래로 끌기(shift = 미세), 더블클릭 = 기본값, 스크롤 휠. 선택 파라미터는 메뉴. 쪽 묶음은 창 폭에 맞춰 줄을 바꾸고, 창 안에 들어가도록 노브 크기를 고른다(쪽이 아주 많은 모델만 스크롤)
- 아래: 엔진 경로(네이티브/JSC와 엔진 이름), 근사 설명, 웹 앱 기본 이펙트 중 빠진 것, 마우스 건반. 컴퓨터 자판 `a w s e d f t g y h u j k o l p ; '` = 도부터 반음씩, `z` `x` = 옥타브, shift = 액센트
- MIDI: 연결된 모든 입력(AU와 같은 처리)
- 검사용: `capsule.app/Contents/MacOS/capsule --snapshot out.png [--model id] [--preset n] [--note n]`

## 무엇을 확인했나

수치로 확인한 것(소리를 들은 것이 아님):

1. **플러그인 엔진 경로와 node가 표본 단위로 같다**: `node plugin/tools/compare_all.js`
   - 모든 모델, 모든 프리셋 579개를 ded.js와 같은 악구(36, 48, 43 액센트, 55, 벨로시티 0.85) 4초와 57번 음 1.2초로 렌더해 비교. 두 쪽 모두 Math.random(JS)과 Rng(C++)를 같은 xorshift32 시드로 둔다
   - 결과(48 kHz, 버퍼 128): 579개 중 557개는 표본까지 같음, 22개는 최대 차 1e-7 이하(되먹임이 있는 엔진에서 JSC와 V8의 Math.sin, exp 같은 함수의 마지막 자리 차이), peak, rms 차 0.00 dB, 음정 차 0.3센트 이하(JSON 반올림), NaN과 JS 예외 없음
   - rom 모델(sound canvas, m1)은 웹 앱 applyRom처럼 프로그램 레시피를, 샘플러는 기본 샘플/드럼 킷을, 트래커는 데모 MOD를 양쪽에 같게 보낸다
2. **모델 바꾸기**: `crender --chain all`은 AU처럼 한 엔진에서 99개 모델을 차례로 싣고 연주한다(모델 사이 상태 누수 검사). 이 검사로 네이티브 모델을 쓰다 JSC 모델로 돌아올 때 JS 시계가 멈춰 있어 이벤트가 미래로 밀리던 문제를 찾아 고쳤다
3. **도우미 경로(실시간 속도)**: `crender --remote build/capsule.component/Contents/MacOS/capsule-js --chain all --bs 128`은 버퍼마다 시계를 기다리며 도우미로 렌더하고 늦은 버퍼를 센다. 99개 모델 모두 연주 중 늦은 버퍼 0. 모델을 실은 직후 0.25초 안에만 8개 모델(digital, ssampler, dsampler, mwxt, wavestation, sq80, s1000, serum)에서 1–21개(처음 JIT, 표·샘플 만들기)
4. **AU**: `auval -v aumu Caps Yhk_` 통과(경고 0. 기본 형식, 필수·권장 속성, 프리셋 579개, ClassInfo, 파라미터 33개, 11.025k–192k 렌더, 64 프레임 쪼개기, 파라미터 예약, MIDI)
   - `auhost`: model 파라미터로 엔진이 모두 다른 12개 모델(tr-808, concert grand, Mokpo, prophet-5, d-50, jp-8000, tb-303, dx7, sound canvas, tracker, serum, opl3)을 골라 렌더, 모두 소리가 남. 모델마다 ParameterList 변경 알림과 p1 이름이 바뀌는지, 서스테인 페달, ClassInfo 왕복(모델, 고친 파라미터, 저장 데이터가 같음)
   - `auhost --all`: 공장 프리셋 579개를 모두 렌더(오프라인 렌더), NaN과 무음 없음
   - `auhost --rt`: 실시간 속도로 버퍼 128
5. **앱**: 실행해 창이 뜨고 CoreAudio 출력이 돌며 노트를 넣으면 출력 레벨이 올라감(`--snapshot`, sh101, dx7, grand, Mokpo, tr-808 화면 그림 확인)

## CPU

Apple M1, 48 kHz, 한 코어 대비. `crender --cpu`(JIT, init 프리셋, 두 번째 렌더): 악구 4초(한 음씩)와 6음 화음 3초.

| | 악구 | 6음 화음 |
|---|---|---|
| 네이티브 6종 | 0.2–0.5% | 0.4–2.5% (dx7) |
| JSC 93개 중앙값 | 1.3% | 3.7% |
| JSC 무거운 모델 | cs80 7.3%, opl3 7.7%, sylenth 5.8% | cs80 36%, matrix 36%, mwxt 35%, microq 32%, opl3 25%, d50 24%, virus ti 21% |

JIT 없이(같은 바이너리를 권한 없이 서명, AU 안에서 도우미 없이 돌 때와 같음):

| 모델 | 악구 (JIT / 인터프리터) | 6음 화음 (JIT / 인터프리터) |
|---|---|---|
| jp-8000 | 0.8% / 12% | 4.3% / 90% |
| prophet-5 | 1.1% / 18% | 5.0% / 94% |
| d-50 | 4.7% / 38% | 24% / 147% |
| b-3 | 3.1% / 79% | 4.4% / 137% |
| serum | 3.6% / 43% | 14% / 172% |
| Mokpo | 2.5% / 48% | 6.6% / 108% |

- 블록 하나(128 프레임 = 2.67 ms)의 최악 시간: 데운 뒤에는 대부분 1 ms 아래, 피아노·cs80·microq는 노트 온에서 3–4 ms. 모델을 처음 실은 뒤 첫 블록은 JIT와 표 만들기로 수십 ms까지(wavestation 약 60 ms, mwxt 12 ms). 도우미 경로의 지연 256 프레임이 앞의 것을 흡수하고, 모델을 바꾼 직후의 긴 것은 잠깐 무음이 된다
- AU 경로에서 호스트 렌더 스레드가 기다리는 시간은 실시간 버퍼 128에서 버퍼 시간의 1% 안팎(도우미가 앞서 일하므로)
- 도우미 프로세스 메모리 약 70 MB(AU 인스턴스마다 하나)
- 기계에 다른 작업이 돌고 있을 때 잰 값이라 ±30% 정도 흔들린다

## 귀로 확인해야 하는 것

- Logic 안에서 실제 연주감: 버퍼 128과 256에서 노트를 빠르게 칠 때 끊김, 모델·프리셋을 바꿀 때 끊김(바꾼 직후 잠깐 무음이 정상)
- JSC 모델이 웹 앱과 같은 소리인지(수치로는 같다). 특히 기본 이펙트가 있는 모델은 이펙트가 빠져 웹 앱보다 마르게 들린다(아래 한계)
- 서스테인 페달, 벤드, 모듈레이션 휠이 모델마다 웹 앱과 같은 반응인지
- 네이티브 6종은 예전 확인 항목 그대로(303 액센트 스윕, 미니무그 믹서 포화와 EXT 루프, 주노 코러스 깊이, MS-20 필터 포화)
- 앱의 MIDI 입력은 실제 장치로 시험하지 않았다(코드 경로만 있음)

## 한계

- **이펙트 없음**: 웹 앱 모델의 기본 이펙트 체인(model.fx: chor, jchor, cverb, sverb, stdel, tdel, ens, phase, dist2, echo, vocod, amp)은 옮기지 않았다. 웹 앱의 이펙트는 Web Audio 노드 그래프와 워크릿 이펙트(`fxp`)가 섞여 있고 파라미터 연결이 fx.js(메인 스레드)에 있어서, 워크릿 쪽만으로는 같은 소리가 나지 않는다. 앱 아래 줄에 모델마다 빠진 이펙트를 적었다. Logic의 이펙트로 대신한다
- AU 화면에는 쪽 8개(32칸)까지만. 쪽이 더 많은 모델의 나머지 노브는 프리셋, 저장 상태, 단독 앱으로만 바꿀 수 있다
- 빠진 모델: `amp (line in)`(입력 버스 없음). `vocoder`는 마이크 입력과 vocod 이펙트가 없어 캐리어 신스 소리만 난다
- 샘플러(synth sampler, drum sampler, s1000)는 웹 앱의 기본 샘플/드럼 킷만, 트래커는 데모 MOD만(사용자 샘플·MOD 불러오기 없음)
- 웹 앱의 모듈레이터(값 모듈레이션), 시퀀서, MIDI 이펙트(지역 모델의 note repeat 등)는 옮기지 않았다
- JSC 모델 경로는 고정 지연 256 프레임(5.3 ms)이 있다(Logic이 재생 때 보정, 실시간 연주 때는 그만큼 늦게 들림). 네이티브 모델도 같은 지연을 둔다
- AU 인스턴스마다 도우미 프로세스 하나(약 70 MB). 트랙이 많으면 메모리가 늘어난다
- 도우미를 띄울 수 없는 호스트(샌드박스)에서는 AU 안의 JSC 인터프리터로 돌아 무거운 모델은 실시간이 안 될 수 있다
- 모델을 바꾸면 보이스가 비워지고, JSC 모델은 처음 실은 직후 JIT와 표 만들기로 잠깐 무음이 될 수 있다
- 사용자 화면은 Logic 기본 화면이다(전용 Cocoa 화면 없음)
- 정식 서명(Developer ID)과 공증은 하지 않았다. 다른 Mac에 옮기면 Gatekeeper가 막을 수 있다
- AUv3(App Extension)이 아니라 AUv2라 iPad나 샌드박스 전용 호스트에서는 쓸 수 없다
