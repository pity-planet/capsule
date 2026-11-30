/* 웹 앱의 모든 모델(defs.js + eng/*.defs.js)을 플러그인이 읽는 JSON으로 옮긴다.
   node plugin/tools/export_models.js
   만드는 파일 (plugin/res/, build.sh가 번들 Resources에 복사)
   - models.json  모델 목록: id, code, name, cat, e, 기본값, 쪽(4개씩), 프리셋, 키마다 spec
   - prelude.js   JSC에서 worklet.js 앞에 실행하는 보조 코드: app.js의 기본 샘플·드럼 킷·데모 MOD 함수와 C++가 부르는 도우미
   worklet.js(빌드된 워크릿)는 고치지 않고 저장소 루트의 것을 그대로 쓴다.
   - 기본값 = engDefaults(e) + 모델 def (웹 앱 Machine.setModel과 같음)
   - 프리셋 값 = engDefaults(e) + 모델 def + 프리셋 (웹 앱 applyPreset, tools/sim/ded.js와 같은 순서). 맨 앞에 init(= 기본값)
   - 쪽: 키 이름의 '#'(dx7 오퍼레이터)은 op 1..6 쪽 여섯 개로, 패드 쪽(null, 드럼 기계)은 pad 1..16 쪽으로 펼친다. '_'와 null 키는 빈 칸
   - rom 모델(sc-88, m1): 프로그램마다 웹 앱 gmRecipe/m1Recipe 결과(엔진과 파라미터)를 미리 계산해 둔다 */
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '../..');
const ENG = path.join(ROOT, 'eng');
const D = {console, Math}; vm.createContext(D);
const defFiles = [path.join(ROOT, 'defs.js'), ...fs.readdirSync(ENG).filter(f => f.endsWith('.defs.js')).sort().map(f => path.join(ENG, f))];
vm.runInContext(defFiles.map(f => fs.readFileSync(f, 'utf8')).join('\n') +
  ';this.M=M;this.engDefaults=engDefaults;this.spec=spec;this.gmRecipe=gmRecipe;this.m1Recipe=m1Recipe;this.GMN=GMN;this.M1N=M1N;', D);
/* C++로 옮긴 전용 엔진 (plugin/dsp/synth.cpp). 이 모델들은 네이티브로 돈다 */
const NATIVE = {tb303: 'tb3', mini: 'mgd', juno: 'jn6', sh101: 'sh1', ms20: 'ms2', dx7: 'dx7'};
/* 플러그인에서 뺄 모델: 오디오 입력이 있어야만 소리가 나는 것 (AU 악기에는 입력 버스가 없다) */
const SKIP = {ampin: '라인 입력 전용(악기 플러그인에는 입력이 없음)'};
const warn = [];
const num = (x, where) => { if (typeof x === 'boolean') return x ? 1 : 0; if (typeof x !== 'number' || !Number.isFinite(x)) { warn.push('not a number ' + where + ' = ' + JSON.stringify(x)); return null; } return x; };
const r6 = x => (x === null ? null : +(+x).toPrecision(12));

function specOf(m, k) {
  if (m.e === 'rom') {
    if (k === 'prog') { const L = m.rom === 'gm' ? D.GMN : D.M1N; return {k, l: 'program', mn: 0, mx: L.length - 1, d: 0, c: 'sel', o: L}; }
    return D.spec(k, 'va');
  }
  return D.spec(k, m.e);
}
function expandPages(m) {
  const out = [];
  for (const [name, keys] of m.pages) {
    if (!keys) { /* 드럼 기계의 패드 쪽: 화면에서는 고른 패드. 여기서는 패드 16개를 차례로 */
      for (let i = 0; i < 16; i++) out.push(['pad ' + (i + 1), ['t' + i, 'd' + i, 'l' + i, 'n' + i]]);
      continue;
    }
    if (keys.some(k => k && k.includes('#'))) {
      for (let i = 1; i <= 6; i++) out.push([String(name).replace('#', i), keys.map(k => (k ? k.replace('#', i) : k))]);
      continue;
    }
    out.push([String(name), keys.slice()]);
  }
  return out.map(([n, ks]) => {
    const k4 = [0, 1, 2, 3].map(i => {
      const k = ks[i];
      if (!k || k === '_') return null;
      if (!specOf(m, k)) { warn.push(m.id + ': no spec for page key ' + k); return null; }
      return k;
    });
    if (ks.length > 4) warn.push(m.id + ': page ' + n + ' has ' + ks.length + ' keys, only 4 used');
    return [n, k4];
  });
}

const models = [];
const cats = [];
for (const m of D.M) {
  if (SKIP[m.id]) continue;
  const cat = String(m.cat);
  if (!cats.includes(cat)) cats.push(cat);
  let def;
  if (m.e === 'rom') def = Object.assign({prog: 0, bright: 0, rel2: 1, vol: .8}, m.def);
  else def = Object.assign(D.engDefaults(m.e), m.def);
  const pres = [['init', def], ...m.pre.map(([n, pr]) => [String(n), m.e === 'rom' ? Object.assign({}, def, pr) : Object.assign(D.engDefaults(m.e), m.def, pr)])];
  const pages = expandPages(m);
  /* 키 합집합: 기본값 순서, 프리셋에만 있는 키, 쪽에만 있는 키 */
  const keys = [];
  const add = k => { if (!keys.includes(k)) keys.push(k); };
  Object.keys(def).forEach(add);
  pres.forEach(([, p]) => Object.keys(p).forEach(add));
  pages.forEach(([, ks]) => ks.forEach(k => k && add(k)));
  const spec = {};
  for (const k of keys) {
    const s = specOf(m, k);
    if (s) spec[k] = [String(s.l), s.mn, s.mx, s.d, s.c || 'lin', s.o ? s.o.map(String) : null];
  }
  const vec = (p, where) => keys.map(k => (k in p && p[k] !== undefined ? r6(num(p[k], m.id + ' ' + where + ' ' + k)) : null));
  const o = {
    id: m.id, code: String(m.code), name: String(m.name), cat, e: m.e,
    native: NATIVE[m.id] === m.e ? m.e : null,
    keys, spec, pages,
    pre: pres.map(([n, p]) => [n, vec(p, n)]),
    fx: m.fx || [],
    approx: m.approx ? String(m.approx) : ''
  };
  if (m.samp) o.samp = m.samp;
  if (m.trk) o.trk = 1;
  if (m.drum) o.drum = 1;
  if (m.mic) o.mic = 1;
  if (m.midi) o.midifx = m.midi.map(x => x[0]);
  if (m.e === 'rom') {
    const L = m.rom === 'gm' ? D.GMN : D.M1N;
    o.rom = {lib: m.rom, recipes: L.map((_, i) => { const r = m.rom === 'gm' ? D.gmRecipe(i) : D.m1Recipe(i); const p = Object.assign(D.engDefaults(r.e), r.p); for (const k in p) p[k] = r6(num(p[k], m.id + ' rom ' + i + ' ' + k)); return {e: r.e, p}; })};
  }
  models.push(o);
}
const out = {version: 1, cats, skipped: SKIP, models};
const RES = path.join(__dirname, '../res');
fs.mkdirSync(RES, {recursive: true});
fs.writeFileSync(path.join(RES, 'models.json'), JSON.stringify(out));

/* ---- prelude.js: app.js에서 기본 샘플, 드럼 킷, 데모 MOD 함수만 잘라 온다 ---- */
const app = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
function cut(name) {
  const i = app.indexOf('function ' + name + '(');
  if (i < 0) throw new Error('app.js: ' + name + ' not found');
  /* 다음 최상위 줄(공백으로 시작하지 않는 줄)까지 */
  const re = /\n(?=\S)/g; re.lastIndex = i; const m = re.exec(app);
  return app.slice(i, m ? m.index : app.length);
}
const prelude = `/* 자동 생성: plugin/tools/export_models.js. 손으로 고치지 않는다.
   JSC 문맥에서 worklet.js보다 먼저 실행된다(sampleRate, currentTime, AudioWorkletProcessor, registerProcessor는 C++가 먼저 만든다) */
var X = {sampleRate: sampleRate};
var console = globalThis.console || {log() {}, warn() {}, error() {}, info() {}};
globalThis.console = console;
var performance = globalThis.performance || {now() { return Date.now(); }};
globalThis.performance = performance;
/* 비교 도구용: Math.random을 xorshift32(plugin/dsp/synth.h Rng와 같은 정수 연산)로 바꾼다. s = 시드 */
var __rnd0 = Math.random, __rs = 0;
function __seed(s) { if (s == null) { Math.random = __rnd0; return; } __rs = s >>> 0; Math.random = function () { __rs ^= __rs << 13; __rs >>>= 0; __rs ^= __rs >>> 17; __rs ^= __rs << 5; __rs >>>= 0; return __rs / 4294967296; }; }
/* ---- app.js에서 옮긴 함수 ---- */
${cut('defaultSample')}
${cut('defaultDrumKit')}
${cut('demoMod')}
`;
fs.writeFileSync(path.join(RES, 'prelude.js'), prelude);
const nPre = models.reduce((a, m) => a + m.pre.length, 0);
console.log(`ok: ${models.length} models (${Object.keys(NATIVE).length} native), ${nPre} presets incl. init, ${cats.length} categories, models.json ${(fs.statSync(path.join(RES, 'models.json')).size / 1024).toFixed(0)} KB`);
if (warn.length) console.log('warnings:\n  ' + warn.join('\n  '));
