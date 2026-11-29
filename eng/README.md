# eng/ : 엔진·이펙트 확장 파일

- `이름.js`: 워크릿 쪽. 빌드 때 `wk.js` 뒤에 붙는다. `Object.assign(ENG,{엔진:[init,render,release,retrigger]})`, `POLY.엔진=n`, `HOOK.엔진={prep,lfo,post}`, 이펙트는 `Object.assign(FXM,{...})`로 등록
- `이름.defs.js`: 화면 쪽. 빌드 때 `defs.js` 뒤에 붙는다. `dedSP`, `EK`, `dedModel`, `PANEL` 등으로 파라미터·모델·프리셋을 정의
- 검증: `tools/sim/ded.js <엔진>`이 이 폴더를 함께 읽는다. 엔진별 수치 검사는 `tools/sim/ded-<엔진>.js`
