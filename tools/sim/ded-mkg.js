/* microKORG 수치 검사 */
module.exports=T=>{const{render,note,stats,spectrum,selfOsc,pitch,base,SR,CHECK}=T;
CHECK.mkg=()=>{const bad=[];const B=o=>base('mkg','microkorg',Object.assign({cut:127,res:0,feg:0,fkt:0,vib:0,m2:0},o));
 let sp=pitch('mkg',B({o1w:0,c1:0}),57,'saw ctrl1 0');if(Math.abs(T.cents(sp.peak,220))>3)bad.push('mkg pitch');
 sp=pitch('mkg',B({o1w:0,c1:127}),57,'saw ctrl1 127 (440Hz 기대)');if(Math.abs(T.cents(sp.peak,440))>3)bad.push('mkg saw octave');
 pitch('mkg',B({o1w:1,c1:0}),57,'square ctrl1 0 = 50%');
 {const R=render('mkg',B({o1w:1,c1:127}),note(57,0,1),1);console.log('  square ctrl1 127 (0%, 무음 기대) rms',stats(R.l,SR*.3|0,SR*.9|0).rms.toFixed(4));if(stats(R.l,SR*.3|0,SR*.9|0).rms>.002)bad.push('mkg pw 0 not silent');}
 sp=pitch('mkg',B({o1w:2,c1:127}),57,'triangle ctrl1 127 (660Hz 기대)');if(Math.abs(T.cents(sp.peak,660))>3)bad.push('mkg tri fold');
 pitch('mkg',B({o1w:2,c1:60}),57,'triangle ctrl1 60');
 for(const c1 of [0,60,120]){const R=render('mkg',B({o1w:3,c1,o2w:0,o2s:7}),note(57,0,1),1);const s=spectrum(R.l,SR*.3|0,16384,220);console.log(`  sine x-mod ${c1}: 무게중심 ${s.cen.toFixed(0)}Hz`);}
 for(const c1 of [0,64,127]){const a=spectrum(render('mkg',B({o1w:4,c1}),note(45,0,1),1).l,SR*.3|0,16384,110),b=spectrum(render('mkg',B({o1w:4,c1}),note(69,0,1),1).l,SR*.3|0,16384,440);console.log(`  vox ctrl1 ${c1}: a2 배음 ${a.harm.slice(0,6).join(' ')} / a4 ${b.harm.slice(0,6).join(' ')}`);}
 for(const d of [0,7,35,39,56,60])pitch('mkg',B({o1w:5,dwg:d}),57,'dwgs '+(d+1));
 /* Endless: 한 옥타브 차이 건반의 스펙트럼이 같다(가장 큰 봉우리 같은 곳) */
 {const a=spectrum(render('mkg',B({o1w:5,dwg:34}),note(57,0,1),1).l,SR*.3|0,16384),b=spectrum(render('mkg',B({o1w:5,dwg:34}),note(69,0,1),1).l,SR*.3|0,16384);console.log(`  endless: a3 무게중심 ${a.cen.toFixed(0)} / a4 ${b.cen.toFixed(0)} (비슷해야 함)`);}
 /* 노이즈 발진기: CONTROL 1 = 24, 공진 최대 → 건반 음 높이 */
 for(const n of [45,57,69]){const R=render('mkg',B({o1w:6,c1:24,c2:127}),note(n,0,2),2);const s=spectrum(R.l,SR*.3|0,65536);console.log(`  noise osc ctrl1 24 reso 127 note ${n}: peak ${s.peak.toFixed(0)}Hz (기대 ${(440*Math.pow(2,(n-69)/12)).toFixed(0)})`);if(Math.abs(T.cents(s.peak,440*Math.pow(2,(n-69)/12)))>30)bad.push('mkg noise pitch '+n);}
 /* OSC2 TUNE: 48 = 1옥타브, 63 = 2옥타브 */
 for(const t of [48,63]){const R=render('mkg',B({m1:0,m2:127,o2w:0,o2t:t}),note(45,0,1),1);const s=spectrum(R.l,SR*.3|0,16384);console.log(`  osc2 tune ${t}: peak ${s.peak.toFixed(1)}Hz (기대 ${t===48?220:440})`);if(Math.abs(T.cents(s.peak,t===48?220:440))>5)bad.push('mkg o2 tune '+t);}
 /* 링, 싱크 */
 for(const om of [1,2,3]){const R=render('mkg',B({m1:0,m2:127,o2w:0,omod:om,o2s:7}),note(45,0,1),1);const s=spectrum(R.l,SR*.3|0,16384,110);console.log(`  osc mod ${['','ring','sync','ringsync'][om]}: 봉우리 ${s.peak.toFixed(0)}Hz 배음 ${s.harm.slice(0,5).join(' ')}`);}
 /* 필터: 자기 발진 여부(-24dB, 공진 127, 입력 없음) */
 {const R=render('mkg',B({m1:0,res:127,cut:64}),note(57,0,1.6),1.8);console.log('  -24db res 127 입력 없음: rms',stats(R.l,SR|0,SR*1.3|0).rms.toFixed(4));}
 for(const ft of [0,1,2,3]){const R=render('mkg',B({o1w:0,ft,cut:60,res:40}),note(45,0,1),1);const s=spectrum(R.l,SR*.3|0,16384,110);console.log(`  filter ${['-24 lpf','-12 lpf','-12 bpf','-12 hpf'][ft]}: 배음 ${s.harm.join(' ')}`);}
 /* 키 트랙 ±63 */
 for(const kt of [0,63]){const c=[45,69].map(n=>spectrum(render('mkg',B({ft:0,cut:50,fkt:kt}),note(n,0,1),1).l,SR*.3|0,16384).cen);console.log(`  key track ${kt}: 무게중심 ${c[0].toFixed(0)} → ${c[1].toFixed(0)}`);}
 /* 유니슨: 4보이스, 모노. 화음을 쳐도 보이스 1개 */
 {const R=render('mkg',B({uni:1,udt:30}),[...note(48,0,.5),...note(52,.05,.5),...note(55,.1,.5)],.3);console.log('  unison 화음 → 보이스',R.S.vs.length);if(R.S.vs.length>1)bad.push('mkg unison not mono');}
 {const R=render('mkg',B({}),[...note(48,0,.5),...note(52,.01,.5),...note(55,.02,.5),...note(59,.03,.5),...note(62,.04,.5)],.3);console.log('  poly 5음 → 보이스',R.S.vs.filter(v=>!v.kill).length,'(최대 4)');}
 /* 가상 패치: LFO2 → cutoff */
 {const R=render('mkg',B({ft:0,cut:50,res:50,ps2:3,pd2:4,pi2:63,l2f:70}),note(45,0,2),2);console.log('  patch lfo2→cutoff 무게중심',[.2,.4,.6,.8,1].map(t=>spectrum(R.l,t*SR|0,2048).cen.toFixed(0)).join(' '));}
 /* 엔벨로프 시간 */
 {const R=render('mkg',B({aa:64}),note(57,0,1),1);console.log('  eg2 attack 64: rms .02/.1/.3s',[.02,.1,.3].map(t=>stats(R.l,t*SR|0,(t+.02)*SR|0).rms.toFixed(3)).join(' '));}
 return bad;};};
