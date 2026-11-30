/* 플러그인 엔진 경로(plugin/build/crender = AU와 같은 Core: 네이티브 C++ 또는 JSC + worklet.js)와
   node(tools/sim/ded.js 방식, V8 + wk.js + eng/*.js)를 모든 모델, 모든 프리셋에서 비교한다.
   node plugin/tools/compare_all.js [--sr 48000] [--only id,id] [--bs 128] [--random]
   - 악구: 36, 48, 43(액센트), 55 (벨로시티 0.85) 4초. 음정: 57번 음 1.2초의 가장 큰 봉우리
   - 기본: 두 쪽 모두 Math.random(JS)과 Rng(C++)를 같은 xorshift32 시드로 바꿔 같은 난수 열을 쓴다
     (JSC와 V8은 같은 JS지만 Math.sin, exp, pow 같은 함수의 마지막 자리가 다를 수 있어 되먹임이 큰 엔진은 조금 갈라진다)
   - rom 모델(sc-88, m1)은 웹 앱 applyRom처럼 프로그램 레시피를, 샘플러는 기본 샘플/드럼 킷을, 트래커는 데모 MOD를 보낸다
   - 판정: peak 차 1.5dB, rms 차 1dB, 음정 10센트 안, NaN 없음, JS 예외 없음 */
const path = require('path'), fs = require('fs'), os = require('os'), vm = require('vm'), {execFileSync} = require('child_process');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
if (arg('--sr')) process.env.SR = arg('--sr');
const T = require(path.join(__dirname, '../../tools/sim/ded.js'));
const {note, stats, spectrum, P, SR} = T;
const RES = path.join(__dirname, '../res');
const CAT = JSON.parse(fs.readFileSync(path.join(RES, 'models.json'), 'utf8'));
/* prelude.js(기본 샘플, 드럼 킷, 데모 MOD, __seed)를 node 전역에서 실행 */
vm.runInThisContext(fs.readFileSync(path.join(RES, 'prelude.js'), 'utf8'), {filename: 'prelude.js'});
const SEEDED = !process.argv.includes('--random');
const SEED = 0x2545F491;
const only = arg('--only') ? arg('--only').split(',') : null;
const BS = arg('--bs', '128');
const PH = [...note(36, 0, .35), ...note(48, .5, .35), ...note(43, 1, .35, {ac: 1}), ...note(55, 1.5, .6)];

const BIN = path.join(__dirname, '../build/crender');
const dump = fs.mkdtempSync(path.join(os.tmpdir(), 'capscmp-'));
const cargs = ['--all', '--json', '--sr', String(SR), '--bs', BS, '--dump', dump];
if (SEEDED) cargs.push('--seed');
if (only) cargs.push('--only', only.join(','));
let cpp;
try { cpp = JSON.parse(execFileSync(BIN, cargs, {maxBuffer: 1 << 28}).toString()); }
catch (e) { cpp = JSON.parse(e.stdout.toString()); } /* crender는 조용한 프리셋이 있으면 1로 끝난다 */

function romParams(md, p) {
  const prog = Math.max(0, Math.min(md.rom.recipes.length - 1, Math.round(p.prog ?? 0))), r = md.rom.recipes[prog];
  const ep = Object.assign({}, r.p); const bright = p.bright ?? 0, rel2 = p.rel2 ?? 1;
  if (ep.cut) ep.cut = Math.min(18000, ep.cut * Math.pow(2, bright * 2));
  if (ep.tone) ep.tone = Math.min(16000, ep.tone * Math.pow(2, bright * 1.5));
  ep.r = (ep.r || .3) * rel2; ep.vol = p.vol ?? .8; ep.bpm = 120;
  return {e: r.e, p: ep};
}
function render(md, vec, evs, dur) {
  if (SEEDED) __seed(SEED); else __seed(null);
  const p = {}; md.keys.forEach((k, i) => { if (vec[i] !== null) p[k] = vec[i]; });
  let e = md.e, pp = Object.assign({bpm: 120}, p);
  if (md.rom) ({e, p: pp} = romParams(md, p));
  const S = new P.synth(); S.msg({t: 'eng', e, p: pp});
  if (md.samp) S.msg({t: 'reg', r: md.samp === 'drum' ? defaultDrumKit() : defaultSample()});
  if (md.trk) S.msg({t: 'song', s: demoMod()});
  for (const ev of evs) S.msg(Object.assign({t: 'ev'}, ev));
  const nb = Math.ceil(dur * SR / 128), L = new Float32Array(128), R = new Float32Array(128), l = new Float32Array(nb * 128);
  let nan = false;
  for (let b = 0; b < nb; b++) { global.currentTime = b * 128 / SR; S.process([[]], [[L, R]]); for (let i = 0; i < 128; i++) { if (!Number.isFinite(L[i]) || !Number.isFinite(R[i])) nan = true; l[b * 128 + i] = L[i]; } }
  global.currentTime = 0;
  return {l, nan, vs: S.vs.length};
}
const db = (a, b) => 20 * Math.log10((a + 1e-12) / (b + 1e-12));
const rows = []; let bad = 0;
const order = []; for (const c of CAT.cats) CAT.models.forEach(m => { if (m.cat === c) order.push(m); });
for (const md of order) {
  if (only && !only.includes(md.id)) continue;
  md.pre.forEach(([nm, vec], i) => {
    const c = cpp.find(x => x.id === md.id && x.preset === i);
    if (!c) { rows.push({id: md.id, nm, miss: 1}); bad++; return; }
    const R = render(md, vec, PH, 4); const st = stats(R.l);
    const Q = render(md, vec, note(57, 0, 1.2), 1.3); const f = spectrum(Q.l, SR * .1 | 0, 16384).peak;
    let md2 = NaN; const raw = path.join(dump, md.id + '_' + i + '.f32');
    if (fs.existsSync(raw)) { const b = new Float32Array(fs.readFileSync(raw).buffer.slice(0)); md2 = 0; for (let j = 0; j < Math.min(b.length, R.l.length); j++) md2 = Math.max(md2, Math.abs(b[j] - R.l[j])); }
    const dpk = db(c.pk, st.pk), drms = db(c.rms, st.rms), cents = 1200 * Math.log2((c.f + 1e-9) / (f + 1e-9));
    const quiet = st.pk < .005 && c.pk < .005;
    const okLvl = quiet || (Math.abs(dpk) <= 1.5 && Math.abs(drms) <= 1), okF = quiet || Math.abs(cents) <= 10;
    const flag = (c.nan || R.nan ? ' NaN' : '') + (okLvl ? '' : ' level') + (okF ? '' : ' pitch') + (c.exc ? ' exc:' + c.exc.slice(0, 60) : '') + (st.pk < .005 ? ' quiet' : '');
    if (flag) bad++;
    rows.push({id: md.id, nm, path: c.path, e: md.rom ? romParams(md, {}).e : md.e, pj: st.pk, pc: c.pk, dpk, rj: st.rms, rc: c.rms, drms, fj: f, fc: c.f, cents, vs: R.vs + '/' + c.vs, md2, flag, ms: c.ms});
  });
}
fs.rmSync(dump, {recursive: true, force: true});
const pad = (s, n) => String(s).padEnd(n), fx = (x, d) => (Number.isFinite(x) ? x.toFixed(d) : '-');
console.log(`sr ${SR}  bs ${BS}  ${SEEDED ? '같은 난수 열(xorshift32)' : 'Math.random 그대로'}  (dB = 플러그인 대비 node, 음정 = 57번 음 가장 큰 봉우리)`);
console.log(pad('model / preset', 34) + pad('path', 7) + pad('pk js', 8) + pad('pk plg', 8) + pad('dB', 7) + pad('rms js', 8) + pad('rms plg', 8) + pad('dB', 7) + pad('f js', 9) + pad('f plg', 9) + pad('cent', 6) + pad('vs', 6) + pad('max|d|', 9) + 'flag');
for (const r of rows) {
  if (r.miss) { console.log(pad(r.id + ' / ' + r.nm, 34) + 'missing in crender output'); continue; }
  console.log(pad((r.id + ' / ' + r.nm).slice(0, 33), 34) + pad(r.path, 7) + pad(fx(r.pj, 3), 8) + pad(fx(r.pc, 3), 8) + pad(fx(r.dpk, 2), 7) + pad(fx(r.rj, 4), 8) + pad(fx(r.rc, 4), 8) + pad(fx(r.drms, 2), 7) + pad(fx(r.fj, 1), 9) + pad(fx(r.fc, 1), 9) + pad(fx(r.cents, 0), 6) + pad(r.vs, 6) + pad(Number.isFinite(r.md2) ? r.md2.toExponential(1) : '-', 9) + r.flag);
}
/* 요약 */
const ok = rows.filter(r => !r.miss);
const exact = ok.filter(r => r.md2 === 0).length, tiny = ok.filter(r => r.md2 > 0 && r.md2 < 1e-4).length;
const maxPk = Math.max(...ok.map(r => Math.abs(r.dpk))), maxRms = Math.max(...ok.map(r => Math.abs(r.drms))), maxC = Math.max(...ok.filter(r => r.pj >= .005).map(r => Math.abs(r.cents)));
console.log(`\n${ok.length} presets in ${new Set(ok.map(r => r.id)).size} models: 표본까지 같음 ${exact}, 최대 차 1e-4 미만 ${tiny}, 그 밖 ${ok.length - exact - tiny}`);
console.log(`최대 |peak 차| ${maxPk.toFixed(2)} dB, 최대 |rms 차| ${maxRms.toFixed(2)} dB, 최대 |음정 차| ${maxC.toFixed(1)} cent`);
console.log(bad ? `flagged: ${bad}` : 'all within tolerance');
process.exitCode = bad ? 1 : 0;
