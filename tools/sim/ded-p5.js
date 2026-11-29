/* Prophet-5 Rev3 수치 검사 */
module.exports=T=>{const{render,note,stats,spectrum,selfOsc,pitch,base,SR,CHECK}=T;
CHECK.p5=()=>{const bad=[];const B=o=>base('p5','prophet',Object.assign({tol:0,mb:0,bfi:0,fenv:0,cut:10,res:0},o));
 let sp=pitch('p5',B({}),57,'osc a saw');if(Math.abs(T.cents(sp.peak,220))>3)bad.push('p5 pitch a');
 sp=pitch('p5',B({ma:0,mb:10,bsw:0,btr:1,bfr:12}),57,'osc b tri +12 (440)');if(Math.abs(T.cents(sp.peak,440))>3)bad.push('p5 pitch b');
 pitch('p5',B({ma:0,mb:10,bfi:10}),57,'osc b fine 10 (거의 반음 위)');
 /* 자기 발진과 건반 추적(full) */
 const fs=[];for(const n of [45,57,69]){const r=selfOsc('p5',B({ma:0,res:10,kbd:2,cut:4.5}),n,'note '+n+' kbd full');fs.push(r.f);if(r.rms<.005)bad.push('p5 no self-osc');}
 console.log(`  self-osc key tracking ${(1200*Math.log2(fs[1]/fs[0])).toFixed(0)}c ${(1200*Math.log2(fs[2]/fs[1])).toFixed(0)}c (full = 1200)`);
 const h=[];for(const n of [45,57]){h.push(selfOsc('p5',B({ma:0,res:10,kbd:1,cut:4.5}),n,'note '+n+' kbd half').f);}console.log(`  half tracking ${(1200*Math.log2(h[1]/h[0])).toFixed(0)}c (600)`);
 /* 동기: A가 B에 동기되면 기본음은 B를 따른다 */
 sp=pitch('p5',B({sync:1,afr:7,bfr:0}),45,'sync a(+7) to b: 기본음 110Hz');if(Math.abs(T.cents(sp.peak,110))>5)bad.push('p5 sync');
 /* 폴리모드: 필터 엔벨로프 → FREQ A, 시간에 따라 무게 중심이 내려간다 */
 {const R=render('p5',B({sync:1,pmf:6,pda:1,fd:7,fs:0,cut:10}),note(45,0,1.5),1.5);const c=[.02,.2,.6,1.2].map(t=>spectrum(R.l,t*SR|0,4096).cen.toFixed(0));console.log('  poly-mod sync sweep centroid Hz at .02/.2/.6/1.2s:',c.join(' '));}
 /* 폴리모드 OSC B → FREQ A: 측파대가 생긴다 */
 {const R=render('p5',B({pmo:4,pda:1,bfr:7}),note(57,0,1),1);const s=spectrum(R.l,SR*.3|0,16384,220);console.log('  pm osc b→freq a: 220Hz 기준 배음',s.harm.join(' '));}
 /* 엔벨로프: 어택 10 ≈ 10초, 디케이 */
 {const R=render('p5',B({aa:10,as:10}),note(57,0,11),11);console.log('  amp attack 10: rms at 2/5/9.5/10.5s',[2,5,9.5,10.5].map(t=>stats(R.l,t*SR|0,(t+.05)*SR|0).rms.toFixed(3)).join(' '));}
 {const R=render('p5',B({ad:5,as:0}),note(57,0,2),2);const r0=stats(R.l,0,SR*.02|0).rms;console.log('  amp decay 5 (약 245ms에 99%): rms ratio at .1/.25s',[.1,.25].map(t=>(stats(R.l,t*SR|0,(t+.02)*SR|0).rms/r0).toFixed(3)).join(' '));}
 /* 유니즌: 보이스 5개가 서로 다른 허용 오차로 겹쳐 맥놀이 */
 {const R=render('p5',B({uni:1,tol:5}),note(45,0,2),2);const st=[.3,.8,1.3,1.8].map(t=>stats(R.l,t*SR|0,(t+.1)*SR|0).rms.toFixed(3));console.log('  unison tol 5 rms over time (맥놀이):',st.join(' '));}
 /* 보이스 허용 오차: 같은 음을 다섯 번 치면 슬롯마다 음정이 다르다 */
 {const ev=[];for(let i=0;i<5;i++)ev.push(...note(57,i*.6,.5));const R=render('p5',B({tol:10,ar:0}),ev,3);const f=[0,1,2,3,4].map(i=>T.cents(spectrum(R.l,(i*.6+.1)*SR|0,16384).peak,220));console.log('  voice slots tol 10, cents:',f.join(' '));}
 /* LFO 삼각 → FREQ A, 모드 휠 0, INITIAL AMOUNT 3 */
 {const R=render('p5',B({lfr:6,lia:3,wfa:1}),note(57,0,2),2);const a=[];for(let j=0;j<20;j++)a.push(spectrum(R.l,(.3+j*.08)*SR|0,2048).peak);console.log('  lfo vibrato pitch range Hz',Math.min(...a).toFixed(0),Math.max(...a).toFixed(0));}
 return bad;};};
