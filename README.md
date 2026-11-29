# capsule

만든 사람 @yhk. (이전 이름 or–4 tape workstation)

아이패드 미니용 테이프 기반 웹 DAW. 8트랙 테이프, 악기 랙, 이펙트 체인, 팩토리 게임, 텍스트·사진 변환을 하나의 HTML 파일로 묶어 실행한다.

## 실행

```
python3 build.py              # 소스를 index.html 한 파일로 묶음
python3 -m http.server 8765   # http://localhost:8765/index.html
```

빌드 결과물 `index.html`은 저장소에 함께 올린다. 소스를 고친 뒤에는 반드시 다시 빌드하고 커밋한다.

## 구조

| 파일 | 역할 |
|---|---|
| `wk.js` | 오디오 워클릿. 모든 악기 엔진과 이펙트 DSP |
| `defs.js` | 파라미터 사양(SP, SPX, EK), 모델(mm), 프리셋, 패널 정의 |
| `app.js` | 머신, 테이프, 체인, 프로젝트 저장 |
| `ui.js` `ui2.js` `ui3.js` `workflow.js` | 화면, 입력, 퍼포먼스 탭, 리셋·링크 |
| `fx.js` `pedals.js` `fxchar.js` | 이펙트 목록, 페달보드, 이펙트 화면 |
| `panels.js` `wxscene.js` `pianoscene.js` `regions.js` | 악기별 화면 |
| `games.js` `games2.js` `convert.js` | 팩토리 게임, 텍스트·사진 변환 |
| `awshim.js` | CSP 환경에서 AudioWorklet 대신 ScriptProcessor로 돌리는 대체 경로 |
| `shell.html` `style.css` | 빌드 틀과 스타일 |
| `wip/` | 아직 연결하지 않은 작업 초안 |
| `tests/` | Playwright 회귀 테스트 |
| `tools/sim/` | Node로 wk.js를 오프라인 렌더링하는 도구 |

## 테스트

```
pip install playwright && playwright install chromium
python3 -m http.server 8765 &
python3 tests/t3n.py    # 모든 모델과 이펙트가 소리를 내는지
python3 tests/t4n.py    # 화면 모드 전환
```

오프라인 엔진 점검: `node tools/sim/engines-smoke.js`

## 문서

- `docs/개발기록.md`: 만든 과정, 구조, 결정 사항, 겪은 문제
- `docs/다음작업-전용엔진.md`: 진행 중인 전용 엔진 재제작 사양과 초안의 알려진 버그
- `docs/이어받기-프롬프트.md`: 다른 계정의 Claude에게 작업을 넘길 때 붙여 넣을 프롬프트

## 진행 중인 작업

- 전용 엔진 재제작: TB-303, 미니무그, 주노-106, SH-101, MS-20, DX7. 초안은 `wip/engines-draft.js`, 아직 `wk.js`에 연결하지 않음
- iOS 앱 전환(Capacitor 예정)
