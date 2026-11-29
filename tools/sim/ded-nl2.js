/* Nord Lead 1 / 2 수치 검사 */
module.exports=T=>{const{render,note,stats,spectrum,selfOsc,pitch,base,SR,CHECK}=T;
CHECK.nl2=()=>{const bad=[];const B=(o,id)=>base('nl2',id||'nord2',Object.assign({cut:127,res:0,fenv:0,kt:0,mix:0,ft:0},o));
 let sp=pitch('nl2',B({o1w:1}),57,'osc1 saw');if(Math.abs(T.cents(sp.peak,220))>3)bad.push('nl2 pitch');
 pitch('nl2',B({o1w:0,pw:0}),57,'osc1 pulse pw 0 = square');pitch('nl2',B({o1w:3}),57,'osc1 sine');
 sp=pitch('nl2',B({o2w:1,o2s:12,mix:127,o2f:0}),57,'osc2 +12 (440 기대)');if(Math.abs(T.cents(sp.peak,440))>3)bad.push('nl2 osc2 semis');
 sp=pitch('nl2',B({o2w:1,o2s:0,o2kt:0,mix:127,o2f:0}),45,'osc2 kbd track off (c4 고정)');
 /* FM: 사인 캐리어 + 삼각 모듈레이터 1:1 → 배음 생김 */
 for(const fm of [0,40,90]){const R=render('nl2',B({o1w:3,o2w:2,o2s:0,fm}),note(57,0,1),1);const s=spectrum(R.l,SR*.3|0,16384,220);console.log(`  fm ${fm}: sine carrier 배음 ${s.harm.slice(0,6).join(' ')}`);}
 /* 링: OSC1 × OSC2(사인 × 삼각 +7). 링 켜면 FM 노브 = 튠(64 = 0) */
 {const R=render('nl2',B({o1w:3,o2w:2,o2s:12,sr:2,fm:64,mix:127}),note(57,0,1),1);const s=spectrum(R.l,SR*.3|0,16384,220);console.log(`  ring sine 220 × tri 440: 기본음 기준 배음 ${s.harm.slice(0,4).join(' ')} (220 성분 사라지고 홀수 차 성분)`);}
 /* 싱크: OSC2 +19, 기본음은 OSC1 */
 {const R=render('nl2',B({o1w:1,o2w:1,o2s:19,sr:1,mix:127}),note(45,0,1),1);const s=spectrum(R.l,SR*.3|0,16384,110,60);console.log(`  sync +19: 봉우리 ${s.peak.toFixed(0)}Hz 배음 ${s.harm.join(' ')}`);}
 /* 키 트랙 1/3, 2/3, full: 24dB 자기 발진 주파수 비 */
 const so=[];for(const kt of [1,2,3]){const f=[45,57].map(n=>{const R=render('nl2',B({ft:1,res:127,cut:60,kt,_mute:1}),note(n,0,1.6),1.8);return spectrum(R.l,SR|0,16384).peak;});so.push(f);console.log(`  kbd track ${['','1/3','2/3','full'][kt]}: 24dB 자기 발진 ${f[0].toFixed(0)}→${f[1].toFixed(0)}Hz = ${(1200*Math.log2(f[1]/f[0])).toFixed(0)}c/옥타브 (기대 ${[0,400,800,1200][kt]})`);}
 /* 필터 종류: 톱니 110Hz, cut 60 */
 for(const ft of [0,1,2,3,4]){const R=render('nl2',B({o1w:1,ft,cut:60,res:30}),note(45,0,1),1);const s=spectrum(R.l,SR*.3|0,16384,110);console.log(`  filter ${['lp12','lp24','hp','bp','notch+lp'][ft].padEnd(9)} 배음 ${s.harm.join(' ')}`);}
 /* MOD ENV → OSC2 피치(싱크 스윕): 시간에 따라 무게중심 내려감 */
 {const R=render('nl2',B({o1w:1,o2w:1,o2s:12,sr:1,mix:127,mdst:3,mamt:50,md:70}),note(45,0,2),2);console.log('  mod env → osc2 sync sweep: 가장 큰 봉우리 0/.05/.15/.3/1s (내려가야 함)',[0,.05,.15,.3,1].map(t=>spectrum(R.l,t*SR|0,2048,0,150).peak.toFixed(0)).join(' '));}
 /* 레가토: 겹친 음에서 엔벨로프 다시 시작 안 함 */
 for(const mode of [1,2]){const ev=[{k:'on',n:57,v:.8,at:0},{k:'on',n:60,v:.8,at:.5},{k:'off',n:57,at:.7},{k:'off',n:60,at:1}];const R=render('nl2',B({mode,o1w:1,ad:70,as:20}),ev,1.2);
  console.log(`  ${mode===1?'mono':'legato'}: rms .45/.52s ${stats(R.l,.45*SR|0,.47*SR|0).rms.toFixed(3)} ${stats(R.l,.52*SR|0,.54*SR|0).rms.toFixed(3)} (mono는 다시 어택)`);}
 /* 유니슨 */
 {const R=render('nl2',B({uni:1,udt:100}),note(57,0,1),1);console.log('  unison: rms',stats(R.l,SR*.3|0,SR*.9|0).rms.toFixed(3));}
 return bad;};};
