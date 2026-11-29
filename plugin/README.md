# capsule (AU 악기 + 단독 앱)

웹 신스 or–4의 전용 엔진 6종을 macOS 네이티브로 옮긴 것이다. 제조사 이름은 `@yhk`, 플러그인 이름은 `capsule`.

| 모델 | 엔진 | 기준 |
|---|---|---|
| tb-303 | tb3 | open303(실측값), 다이오드 래더 4배 오버샘플 |
| minimoog model d | mgd | 서비스 매뉴얼 사양, 비선형 래더, 믹서 포화, EXT 루프 |
| juno-106 | jn6 | 서비스 노트, IR3109 래더, HPF, BBD 코러스 I / II / I+II |
| sh-101 | sh1 | 서비스 노트, IR3109 래더, LFO 트리거, 포르타멘토 auto |
| ms-20 | ms2 | Korg35 HPF → LPF, EG1 딜레이, 링 모듈레이터 |
| dx7 | dx7 | MSFA / Dexed 엔벨로프, 알고리즘 32개, 피치 EG, LFO |

각 엔진의 근사 부분은 `dsp/synth.cpp` 주석과 앱 화면 아래 줄(`circuit model · 근사: ...`)에 적혀 있다.

## 구성

```
plugin/
  dsp/            C++17 DSP (wk.js 전용 엔진 + SynthP의 보이스 할당, 모노/폴리 규칙, LFO, 주노 HPF·코러스, DX7 직류 차단)
    synth.h/.cpp  엔진 본체
    params.h      파라미터 구조체
    defs_gen.h    defs.js에서 자동 생성 (파라미터 이름, 범위, 기본값, 선택지, 프리셋)
    tables_gen.h  wk.js에서 자동 생성 (DX7 표, 래더 보정표, 알고리즘)
  au/             AUv2 악기 (aumu Caps Yhk_), AudioComponentPlugInInterface C API 직접 구현
  app/            단독 앱 (AppKit, CoreAudio 기본 출력, CoreMIDI)
  tools/
    export_defs.js  defs_gen.h, tables_gen.h 다시 만들기 (node)
    render.cpp      오프라인 렌더 CLI (WAV, peak/rms, 음정)
    compare.js      JS(wk.js)와 C++ 비교 표
    auhost.cpp      설치된 AU를 열어 프리셋마다 MIDI 악구를 렌더해 보는 검사 호스트
  build.sh        빌드, 서명, 설치, auval
```

웹 앱 파일(wk.js, defs.js 등)은 고치지 않는다. defs.js나 wk.js의 표가 바뀌면 `node plugin/tools/export_defs.js`로 헤더를 다시 만든다.

## 빌드와 설치

Xcode 없이 Command Line Tools의 clang++만 쓴다. 시스템 프레임워크 외의 의존성은 없다.

```sh
plugin/build.sh            # render, auhost, capsule.component, capsule.app 빌드 → AU 설치 → auval → auhost
plugin/build.sh noinstall  # 빌드만
```

- 결과물: `plugin/build/capsule.component`, `plugin/build/capsule.app` (arm64 + x86_64 유니버설, ad-hoc 서명)
- AU는 `~/Library/Audio/Plug-Ins/Components/capsule.component`에 복사되고, `AudioComponentRegistrar`를 다시 띄워 목록을 새로 읽게 한다
- auval 결과 전체는 `plugin/build/auval.txt`

## Logic에서 쓰기

1. `plugin/build.sh`로 설치한 뒤 Logic을 다시 연다. 처음이면 Logic이 플러그인을 검사한다(설정 > 플러그인 관리자에서 `@yhk: capsule`이 통과로 보여야 함)
2. 소프트웨어 악기 트랙 > 악기 슬롯 > AU 악기 > @yhk > capsule
3. 플러그인 창은 Logic 기본(일반) 화면이다. 맨 위 `model`로 모델을 고르고, 프리셋 메뉴(창 위 왼쪽)의 공장 프리셋은 `모델 이름: 프리셋 이름`으로 모델과 파라미터를 함께 바꾼다
4. 파라미터는 모델별로 묶여 있다(clump). 이름 앞의 `303`, `mini`, `juno`, `101`, `ms20`, `dx7`이 모델이다. 지금 고른 모델의 파라미터만 소리에 영향을 준다. 값은 웹 앱 패널 단위 그대로(아날로그 노브 0–10, DX7 0–99)
5. 프로젝트를 저장하면 모든 모델의 파라미터와 고른 모델이 함께 저장된다(ClassInfo)

MIDI:
- 노트 온/오프. 벨로시티 100 이상은 액센트(tb-303만 씀). 웹 앱에서는 시퀀서 스텝에만 액센트가 있어서 MIDI용으로 정한 규칙이다
- 피치 벤드 ±2반음(웹 앱과 같음. minimoog는 웹 앱처럼 5배), 모듈레이션 휠 CC1(minimoog MOD, dx7 PMD), CC120 소리 끄기, CC121 벤드·휠 초기화, CC123 모든 노트 끄기
- tb-303 슬라이드: `voice`를 `legato`로 두고 건반을 겹쳐 치면 슬라이드한다. `mono`는 겹쳐 쳐도 다시 시작한다(웹 앱과 같음)

## 단독 앱

`plugin/build/capsule.app`을 연다.
- 위: 모델, 프리셋, 볼륨(앱 전체 출력). 가운데: 지금 모델의 파라미터(막대 슬라이더는 끌기·휠, 더블클릭은 기본값, 선택 칸은 클릭하면 메뉴)
- 아래: 마우스 건반과 근사 표시. 컴퓨터 자판 `a w s e d f t g y h u j k o l p ; '` = 도부터 반음씩, `z` `x` = 옥타브, shift를 누른 채 치면 액센트
- MIDI: 연결된 모든 입력을 받는다(장치를 꽂으면 다시 연결)
- 검사용: `capsule.app/Contents/MacOS/capsule --snapshot out.png [--model n] [--note n]`은 창을 그림으로 저장하고 출력 레벨을 찍은 뒤 끝낸다

## 무엇을 확인했나

수치로 확인한 것(소리를 들은 것이 아님):

1. **JS와 C++가 표본 단위로 같다**: `node plugin/tools/compare.js [--sr 48000|44100|96000]`
   - JS의 Math.random을 C++와 같은 xorshift32로 바꿔 같은 난수 열로 돌린다. 모든 모델의 모든 프리셋(56개)을 ded.js와 같은 악구(36, 48, 43 액센트, 55)로 4초 렌더
   - 48k, 44.1k, 96k 모두 peak, rms 차 0.00dB, 57번 음의 가장 큰 봉우리 주파수 0센트 차, 왼쪽 채널 최대 표본 차 2.3e-10 이하(float 반올림), NaN 없음, 끝에 남은 보이스 수 같음
   - 끝에 보이스가 남는 프리셋(minimoog noise wind, dx7 tubular bell, dx7 strings)은 JS도 같고, 끝 레벨이 들리는 크기라 긴 릴리스다(멈춘 보이스 아님)
   - `--random`을 주면 JS는 원래 Math.random을 쓴다. 이때는 초기 위상과 잡음이 달라 peak가 1~2dB 다를 수 있다
2. **AU 경로**: `plugin/build/auhost`가 설치된 AU를 AudioComponent API로 열어 56개 공장 프리셋을 고르고 같은 악구를 MIDI(512 프레임 버퍼, 샘플 오프셋)로 보내 렌더한다. dx7을 뺀 46개는 render 도구(곧 JS)와 같은 peak/rms가 나온다. dx7은 MIDI 벨로시티(96/127)가 render(0.85)와 달라 조금 다르다. ClassInfo 저장 → 다른 프리셋 → 복원 왕복도 확인
3. **auval**: `auval -v aumu Caps Yhk_` 통과 (기본 형식, 필수·권장 속성, 프리셋, ClassInfo, 파라미터 286개, 11.025k–192k 렌더, 64 프레임 쪼개기, 파라미터 예약, MIDI)
4. **앱**: 실행해 창이 뜨고 CoreAudio 출력이 돌아가며 노트를 넣으면 출력 레벨이 올라감(`--snapshot`). 화면 그림 확인

귀로 확인해야 하는 것:
- Logic 안에서 실제 연주감, 모델 전환과 프리셋 전환 때 끊김
- 각 엔진의 음색 판단(웹 앱 `docs/다음작업-전용엔진.md`의 "귀로 확인" 항목 그대로: 303 액센트 스윕, 미니무그 믹서 포화와 EXT 루프, 주노 코러스 깊이, MS-20 필터 포화)
- 앱의 MIDI 입력은 실제 장치로 시험하지 않았다(코드 경로만 있음)

## 한계

- 사용자 화면은 Logic 기본 화면이다. 파라미터가 6개 모델 합쳐 286개라 길다. 전용 Cocoa 화면은 아직 없다
- 모델 6개의 파라미터가 한꺼번에 보인다. 지금 고른 모델이 아닌 것은 소리에 영향이 없다
- 웹 앱의 모듈레이터(값 모듈레이션), 시퀀서, 이펙트 체인은 옮기지 않았다. 슬라이드는 legato 모드로, 액센트는 벨로시티로 대신한다
- 단독 앱은 MIDI 이벤트를 다음 오디오 버퍼 처음에 처리한다(버퍼 안 시각 보정 없음). AU는 호스트가 준 샘플 오프셋을 따른다
- 블록 단위 계산(엔벨로프 계수, DX7 LFO)은 JS처럼 128샘플마다라서 호스트 버퍼 크기와 상관없이 같은 소리가 난다. 대신 파라미터 변화는 최대 128샘플 늦게 반영된다
- AU 상태 저장 형식은 `모델id.키=값` 텍스트다. 파라미터 이름이 바뀌면 그 값만 기본값으로 돌아간다
- 정식 서명(Developer ID)과 공증은 하지 않았다. 다른 Mac에 옮기면 Gatekeeper가 막을 수 있다
- AUv3(App Extension)이 아니라 AUv2라 iPad나 샌드박스 전용 호스트에서는 쓸 수 없다
