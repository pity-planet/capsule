/* Alpha Juno-2 수치 검사: 파형 번호, 서브, 엔벨로프 4단, 코러스, HPF */
module.exports=T=>{const{render,note,stats,spectrum,selfOsc,pitch,base,SR,CHECK}=T;
CHECK.aj2=()=>{const bad=[];const B=o=>base('aj2','alphajuno',Object.assign({cut:127,res:0,fenv:0,cho:0,t1:0,l1:127,t2:0,l2:127,t3:0,l3:127,pls:0,saw:1,sub:0,subl:0},o));
 const sp=pitch('aj2',B(),57,'saw 1 8\'');if(Math.abs(T.cents(sp.peak,220))>3)bad.push('aj2 pitch');
 pitch('aj2',B({rng:2}),57,"16' (기대 110)");
 for(const s of [2,3,4,5]){const R=render('aj2',B({saw:s,pw:64,pwr:0}),note(57,0,1.2),1.3);const h=spectrum(R.l,SR*.5|0,32768,220).harm;console.log(`  saw ${s}: 배음 ${h.join(' ')} rms ${stats(R.l,SR*.5|0,SR|0).rms.toFixed(3)}`);if(R.nan)bad.push('aj2 nan saw '+s);}
 for(const s of [1,2,3]){const R=render('aj2',B({saw:0,pls:s,pw:64}),note(57,0,1.2),1.3);console.log(`  pulse ${s}: 배음 ${spectrum(R.l,SR*.5|0,32768,220).harm.join(' ')}`);}
 for(const s of [0,1,2,3,4,5]){const R=render('aj2',B({saw:0,sub:s,subl:3}),note(57,0,1.2),1.3);const f0=s>=4?55:110;const sp=spectrum(R.l,SR*.5|0,32768,f0);console.log(`  sub ${s}: 기본 ${f0}Hz 기준 배음 ${sp.harm.join(' ')}`);}
 /* PWM: 같은 펄스 2, LFO(pwr>0)로 움직이면 배음 레벨이 흔들린다 */
 {const R=render('aj2',B({saw:0,pls:2,pw:100,pwr:50}),note(57,0,2),2);const h=[];for(let t=.2;t<1.8;t+=.2)h.push(spectrum(R.l,t*SR|0,4096,220).harm[1]);console.log('  pwm lfo: 2배음 레벨 변화',h.join(' '));}
 /* 자기 발진, 키 팔로 15 */
 const fs=[];for(const n of [45,57,69]){const r=selfOsc('aj2',B({_mute:1,res:127,cut:60,fkf:15}),n,'note '+n+' kf 15');fs.push(r.f);if(r.rms<.005||r.nan)bad.push('aj2 no self-osc');}
 console.log(`  key follow 15: ${(1200*Math.log2(fs[1]/fs[0])).toFixed(0)}c ${(1200*Math.log2(fs[2]/fs[1])).toFixed(0)}c`);
 /* 엔벨로프 4단: T1 60 L1 127, T2 60 L2 30, T3 60 L3 90, T4 60 */
 {const R=render('aj2',B({t1:60,l1:127,t2:60,l2:30,t3:60,l3:90,t4:60}),note(57,0,3),5);const g=[0,.05,.1,.15,.2,.25,.3,.4,.6,1,2,2.9,3.05,3.2,3.4].map(t=>stats(R.l,t*SR|0,(t+.02)*SR|0).rms.toFixed(3));console.log('  env t1-t4 (T 약 0.11s, rms at 0 .05 .1 .15 .2 .25 .3 .4 .6 1 2 2.9 / 뗀 뒤 3.05 3.2 3.4s):',g.join(' '),' 남은 보이스',R.vs);if(R.vs)bad.push('aj2 voice left');}
 /* 다이내믹스: VCA 모드 2, 세기 1 vs .3 */
 {const a=render('aj2',B({aem:2}),[{k:'on',n:57,v:1,at:0},{k:'off',n:57,at:.5}],.6),b=render('aj2',B({aem:2}),[{k:'on',n:57,v:.3,at:0},{k:'off',n:57,at:.5}],.6);console.log(`  vca dyn: 세기 1 vs .3 = ${(20*Math.log10(stats(a.l).pk/stats(b.l).pk)).toFixed(1)}dB`);}
 /* 코러스: L/R 상관, 끄면 1 */
 for(const c of [0,1])for(const r of c?[20,100]:[0]){const R=render('aj2',B({cho:c,chr:r,cut:100}),note(57,0,2),2);let sl=0,sr=0,lr=0;for(let i=SR*.5|0;i<SR*1.9;i++){sl+=R.l[i]*R.l[i];sr+=R.r[i]*R.r[i];lr+=R.l[i]*R.r[i];}console.log(`  chorus ${c} rate ${r}: L/R 상관 ${(lr/Math.sqrt(sl*sr)).toFixed(3)}`);}
 /* HPF 0–3: 55Hz 톱니 기본음 대비 8배음 */
 for(const h of [0,1,2,3]){const R=render('aj2',B({hpf:h}),note(33,0,1),1);const s=spectrum(R.l,SR*.3|0,16384,55);console.log(`  hpf ${h}: 기본음 대비 4배음 ${s.harm[3]} 8배음 ${s.harm[7]}dB rms ${stats(R.l,SR*.3|0,SR*.9|0).rms.toFixed(3)}`);}
 const P=render('aj2',B({cho:1}),[...note(48,0,.3),...note(52,0,.3),...note(55,0,.3),...note(60,0,.3),...note(64,0,.3),...note(67,0,.3)],2);console.log(`  6음 화음: pk ${stats(P.l).pk.toFixed(3)} 남은 보이스 ${P.vs}`);if(P.vs)bad.push('aj2 voice left');
 return bad;};};
