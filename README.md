# capsule

**브라우저 하나로 도는 테이프 작업대. 악기 100대(그중 44대는 실제 기기의 공개 사양을 따라 만든 전용 엔진), 8트랙 테이프, 시퀀서, 이펙트.**
made by @yhk · 아이패드 미니 가로 화면에 맞춰 설계

<p align="center"><img src="docs/img/mokpo.png" width="49%"> <img src="docs/img/dx7.png" width="49%"></p>

## 바로 해 보기

**▶ https://yellroe-rgb.github.io/or4/** (저장소 소유자가 GitHub Pages를 켜면 열립니다)

- 설치는 필요 없습니다. 사파리나 크롬에서 열고 화면을 한 번 누르면 소리가 켜집니다.
- 아이패드 미니 가로 화면이 기준이고, 노트북이나 데스크톱에서도 됩니다.
- 화면 건반, 컴퓨터 키보드, MIDI 건반(크롬)으로 연주할 수 있습니다.
- 처음이라면 `rack`에서 악기를 고르고, 아래 `keys`로 쳐 보세요. 노브를 돌리면 화면의 그림도 같이 움직입니다.

## 무엇이 다른가

### 이름만 붙인 소리가 아니라 사양을 따라 만든 악기

실제 기기를 본뜬 44대는 공개된 서비스 매뉴얼, 회로 해석, 측정 자료, 참고 구현을 찾아 그 구조대로 따로 만들었습니다. 회로를 부품 단위로 시뮬레이션한 것은 아니고, 맞춘 정도는 엔진마다 다릅니다. 자료가 없어 짐작한 곳은 모델 목록에 **근사** 표시를 붙였습니다. 검증은 수치(음정, 키 트래킹, 엔벨로프 시간, 레벨)로 했고, 소리는 들어 보고 판단해야 합니다.

나머지는 전남광주 27대(창작 악기), 그리고 아직 범용 엔진인 29대(테이프 신스, 웨이브테이블, 샘플러, ROM 계열)입니다.

- **TB-303:** open303의 실측 계수를 쓴 다이오드 래더, 액센트 스윕, 60ms 슬라이드
- **Minimoog Model D:** 래더 필터 자기 발진이 옥타브당 1201센트로 키를 따라갑니다. 믹서 포화, 낮은 음 우선 연주
- **Juno-106:** MN3009 BBD 두 줄로 만든 코러스 I, II, I+II
- **DX7:** MSFA·Dexed와 같은 엔벨로프·스케일링 계산, 알고리즘 32개, 원본 32음색 syx 파일 불러오기
- **Jupiter-8, Prophet-5, OB-Xa, CS-80, ARP Odyssey, Polysix, Mono/Poly, Alpha Juno-2, minilogue, Matrix-1000, Sub 37, Bass Station II, Solina, MS-20, SH-101:** 기기마다 따로 만든 엔진
- **JP-8000(Szabo 슈퍼소 실측식), Virus, Nord Lead, microKORG, microQ, Wavestation:** 디지털 가상 아날로그도 각 기기의 DSP 구조대로
- **D-50, SQ-80, OPL3, SID 6581/8580, AY-3-8910:** 칩과 디지털 신스를 데이터시트와 측정값 기준으로
- **Hammond B-3 + Leslie 122, Rhodes, Wurlitzer:** 톤휠 91개, 키 클릭, 레슬리 로터 가감속, 픽업 물리 모델
- **피아노 4종:** 그랜드, 업라이트, 펠트, CP-70. 디지털 도파관 현 물리 모델(인하모닉, 해머, 유니즌, 댐퍼)
- **드럼 머신:** TR-808(브리지드-T 공진기), TR-909, CR-78, Simmons SDS-V

<p align="center"><img src="docs/img/juno.png" width="49%"> <img src="docs/img/tr808.png" width="49%"></p>

### 전남광주 27

광주 5개 구와 전남 22개 시·군마다 악기를 하나씩 만들었습니다. 모두 그 고장의 소리 재료를 현대적으로 다시 디자인한 어쿠스틱 악기입니다(담양 대나무, 강진 청자, 보성 찻잔, 진도 아쟁 등). 화면에는 그 지역의 풍경이 그려지고, 노브를 돌리면 풍경 속 요소(목포라면 배와 대교)가 움직입니다.

### 작업 흐름

- **8트랙 오픈 릴 테이프:** 녹음, 덧녹음, 루프, 역재생, 테이프 속도
- **시퀀서:** 스텝마다 확률, 래칫, 마이크로 타이밍, 조건(1:2, fill, first 등), 파라미터 락. 패턴 속도·방향·체인, 유클리드 리듬, 실시간 녹음(세기와 길이)
- **코드 제안:** 지금 조의 다음 화음을 이유와 함께 제안하고, 한 번에 패턴으로 넣습니다
- **장치 체인:** 미디 이펙트 → 악기 → 오디오 이펙트를 가로로 이어 붙입니다
- **이펙트 125종:** 대부분 워크릿 DSP로 다시 만들었습니다(EQ와 컨볼루션처럼 원래 방식이 맞는 것은 그대로). Dattorro 플레이트, FDN 홀, 스프링, 테이프 에코, BBD, 컴프레서 8종, TS808·RAT·Big Muff 등 페달 회로 모델
- **입력:** keys, pad, audio(입력 레벨, 튜너, 샘플링, 보코더), fun(유클리드, 폴리리듬, 톤네츠 같은 생성 도구, 텍스트·사진을 멜로디로)

<p align="center"><img src="docs/img/seq.png" width="49%"> <img src="docs/img/tape.png" width="49%"></p>
<p align="center"><img src="docs/img/chain.png" width="49%"></p>

## Logic Pro 플러그인과 단독 앱

`plugin/` 폴더에 macOS용 AU 악기 플러그인(`capsule.component`)과 단독 실행 앱(`capsule.app`)이 있습니다. Xcode 없이 기본 명령줄 도구로 빌드하며, `auval` 검사를 통과했습니다. 자세한 내용은 [plugin/README.md](plugin/README.md)에 있습니다.

```
plugin/build.sh     # 빌드, 서명, ~/Library/Audio/Plug-Ins/Components 설치, auval
```

## 직접 실행하기

```
python3 build.py              # 소스를 index.html과 worklet.js로 묶음
python3 -m http.server 8765   # http://localhost:8765/index.html
```

`index.html`(앱 전체)과 `worklet.js`(오디오 엔진)만 있으면 어느 정적 웹 서버에서나 돕니다. 소스를 고친 뒤에는 다시 빌드하고 두 파일을 함께 커밋합니다.

## 구조

| 파일 | 역할 |
|---|---|
| `wk.js` | 오디오 워클릿 코어: 보이스 할당, 공용 부품, 처음 만든 엔진들, 이펙트 처리기 |
| `eng/*.js`, `eng/*.defs.js` | 엔진·이펙트 확장(워크릿 쪽)과 그 파라미터·모델·프리셋(화면 쪽). 빌드가 이어 붙임 |
| `defs.js` | 파라미터 사양, 모델, 프리셋, 패널 정의 |
| `app.js`, `seq.js` | 머신, 테이프, 체인, 스케줄러, 시퀀서 |
| `ui.js`, `ui2.js`, `ui3.js`, `workflow.js` | 화면, 입력, 퍼포먼스 탭 |
| `panels.js`, `regions.js`, `wxscene.js`, `pianoscene.js`, `fxchar.js` | 악기·이펙트 화면 |
| `fx.js`, `pedals.js` | 이펙트 목록과 페달보드 |
| `syx.js` | DX7·Juno-106 syx 불러오기 |
| `plugin/` | AU 플러그인과 단독 앱(C++/Objective-C++) |
| `tools/sim/` | Node로 엔진을 오프라인 렌더링하는 검사 도구(`ded.js <엔진>`, `fx-check.js`) |
| `tests/` | Playwright 브라우저 회귀 검사(`t3n.py` 등) |
| `docs/` | 개발 기록, 다음 작업 |

## 검사

```
node tools/sim/ded.js tb3      # 엔진 하나: 레벨, NaN, 음정, 자기 발진, 엔벨로프 시간
node tools/sim/fx-check.js     # 이펙트: 잔향 시간, 지연 정확도, 컴프 곡선
python3 tests/t3n.py           # 모든 모델과 이펙트가 소리를 내는지 (서버 8765)
python3 tests/t_seq.py         # 시퀀서 기능
```

검사는 수치만 봅니다. 소리가 좋은지는 사람이 들어 보고 정합니다.

## 참고한 자료와 구현

open303(Robin Schmidt, MIT), Music Synthesizer for Android(Google, Apache 2.0)와 Dexed, ymfm(Aaron Giles, BSD-3), ayumi(MIT), Adam Szabo의 JP-8000 슈퍼소 분석, Will Pirkle의 Korg35 VA 필터, Välimäki·Bank·Smith 등의 피아노와 현 물리 모델 논문, Dattorro의 리버브 논문, ElectroSmash의 페달 회로 분석, 각 기기의 서비스 매뉴얼과 사용 설명서. 출처는 해당 엔진 소스 주석에 적었습니다. 코드는 옮기지 않고 식과 측정값을 따라 새로 썼습니다.
