/* microQ / Microwave XT 수치 검사 */
module.exports=T=>{const{render,note,stats,spectrum,selfOsc,pitch,base,SR,CHECK}=T;
CHECK.wld=()=>{const bad=[];const B=(o,id)=>base('wld',id||'microq',Object.assign({cut1:127,res1:0,fe1:0,kt1:0,f2t:11,m2:0,wenv:0,wlfo:0,qual:0,o2d:0},o));
 /* 위 4개 고정 웨이브: 60 삼각, 61 펄스, 62 사각, 63 톱니 */
 for(const [w,nm] of [[60,'triangle'],[61,'pulse 25%'],[62,'square'],[63,'saw']]){const sp=pitch('wld',B({wt1:0,sw1:w}),57,'wave '+w+' '+nm);if(Math.abs(T.cents(sp.peak,220))>3)bad.push('wld pitch '+w);}
 for(const t of [0,5,7])pitch('wld',B({wt1:t,sw1:30}),57,'table '+t+' wave 30');
 /* 계단 전환: 웨이브 엔벨로프로 0→63을 훑으면 무게중심이 계단으로 바뀐다(이웃 창이 같은 값인 비율) */
 {const R=render('wld',B({wt1:0,sw1:0,wenv:63,we1:127,wl1:127}),note(45,0,3),3);const c=[];for(let i=0;i<60;i++)c.push(Math.round(spectrum(R.l,(.05+i*.045)*SR|0,2048).cen));
  let tot=0,jmp=0;for(let i=1;i<c.length;i++){const d=Math.abs(c[i]-c[i-1]);tot+=d;if(d>45)jmp+=d;}console.log('  wave env sweep 무게중심(45ms마다):',c.slice(0,30).join(' '));console.log('  변화량 중 45Hz 넘는 도약이 차지하는 비율',(jmp/tot).toFixed(2),'(계단 전환이면 높음, 웨이브 하나 약 0.3초)');}
 /* Quality: 12비트 / 8비트는 양자화 잡음 */
 for(const q of [0,1,2]){const R=render('wld',B({w1:4,qual:q,m1:60}),note(57,0,1),1);const s=spectrum(R.l,SR*.3|0,16384,220);console.log(`  quality ${['clean','12 bit','8 bit'][q]}: 사인 배음 ${s.harm.slice(1,6).join(' ')}`);}
 /* 필터: lp24 자기 발진과 키 트랙, 콤 봉우리 */
 const fs=[];for(const n of [45,57,69]){const r=selfOsc('wld',B({_mute:1,res1:127,cut1:60,kt1:63}),n,'lp24 note '+n);fs.push(r.f);if(r.rms<.005)bad.push('wld no self-osc');}
 console.log(`  self-osc keytrack ${(1200*Math.log2(fs[1]/fs[0])).toFixed(0)}c ${(1200*Math.log2(fs[2]/fs[1])).toFixed(0)}c`);
 for(const t of [8,9]){const R=render('wld',B({f1t:t,cut1:60,res1:120,m1:0,nz:127}),note(45,0,1),1);const s=spectrum(R.l,SR*.3|0,16384);console.log(`  ${t===8?'comb + (공진 = fc의 정수배)':'comb - (공진 = fc의 반정수배)'} fc ${(20*Math.pow(2,60/127*10)).toFixed(0)}Hz: 봉우리 ${s.peak.toFixed(0)}Hz = fc×${(s.peak/(20*Math.pow(2,60/127*10))).toFixed(2)}`);}
 for(const t of [0,1,2,3,4,5,6,7]){const R=render('wld',B({f1t:t,cut1:60,res1:30,w1:2}),note(45,0,1),1);const s=spectrum(R.l,SR*.3|0,16384,110);console.log(`  filter ${['lp24','lp12','bp24','bp12','hp24','hp12','notch24','notch12'][t]}: 배음 ${s.harm.join(' ')}`);}
 /* 싱크(OSC2 ← OSC3, microQ) */
 {const R=render('wld',B({w2:2,o2s:7,sync:1,ssrc:1,m1:0,m2:127,m3:0,w3:1,o3s:0}),note(45,0,1),1);const s=spectrum(R.l,SR*.3|0,16384,110);console.log(`  sync osc2←osc3: 봉우리 ${s.peak.toFixed(0)}Hz 배음 ${s.harm.slice(0,5).join(' ')}`);}
 /* 웨이브 엔벨로프 루프 */
 {const R=render('wld',B({wt1:0,sw1:0,wenv:63,we1:20,wl1:127,we2:50,wl2:0,we3:50,wl3:127,wlp:1}),note(45,0,3),3);console.log('  wave env loop 무게중심',[.2,.5,.8,1.1,1.4,1.7,2].map(t=>spectrum(R.l,t*SR|0,2048).cen.toFixed(0)).join(' '));}
 return bad;};};
