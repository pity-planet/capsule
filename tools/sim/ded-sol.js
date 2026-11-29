/* Solina String Ensemble 수치 검사 */
module.exports=T=>{const{render,note,stats,spectrum,pitch,base,SR,CHECK}=T;
CHECK.sol=()=>{const bad=[];const B=o=>base('sol','solina',Object.assign({ens:0,vln:0,vla:1,cre:0},o));
 /* 분주비에 따른 음정 편차(평균율 대비, 센트): 12음 */
 const dev=[];for(let n=60;n<72;n++){const sp=spectrum(render('sol',B({}),note(n,0,1),1).l,SR*.3|0,32768,0,200);dev.push(T.cents(sp.peak,440*Math.pow(2,(n-69)/12)));}
 console.log('  tos 분주 편차 c4..b4 (센트):',dev.join(' '));if(dev.some(c=>Math.abs(c)>3))bad.push('sol pitch');
 /* 피트: 바이올린 = 8'+4', 콘트라베이스 = 16' */
 pitch('sol',B({vla:0,vln:1}),57,'violin (8\'+4\')');
 {const sp=pitch('sol',B({vla:0,cbs:1}),45,'contrabass 16\' (55)');if(Math.abs(T.cents(sp.peak,55))>3)bad.push('sol 16');}
 /* 베이스 구간: 첼로는 c4 아래에서만 */
 {const a=stats(render('sol',B({vla:0,cel:1}),note(48,0,1),1).l).rms,b=stats(render('sol',B({vla:0,cel:1}),note(72,0,1),1).l).rms;console.log('  cello rms at c3 / c5:',a.toFixed(4),b.toFixed(4));if(b>1e-4||a<.005)bad.push('sol split');}
 /* 분주식: 옥타브 세 음(a2 a3 a4)이 같은 발진기라 위상이 묶여 맥놀이가 없다(0.1초 rms가 일정) */
 {const R=render('sol',B({}),[...note(45,0,3),...note(57,0,3),...note(69,0,3)],3);const r=[];for(let t=.5;t<2.8;t+=.1)r.push(stats(R.l,t*SR|0,(t+.1)*SR|0).rms);const mx=Math.max(...r),mn=Math.min(...r);
  console.log('  ens off 화음 rms 변동(위상 고정):',((mx-mn)/mx*100).toFixed(2)+'%');if((mx-mn)/mx>.02)bad.push('sol phase lock');}
 /* 앙상블: 같은 화음에서 rms가 흔들리고, 스테레오에서 좌우 상관이 1보다 낮다 */
 for(const out of [0,1]){const R=render('sol',B({ens:1,out}),[...note(45,0,3),...note(57,0,3),...note(64,0,3)],3);const r=[];for(let t=.5;t<2.8;t+=.05)r.push(stats(R.l,t*SR|0,(t+.05)*SR|0).rms);
  let sl=0,sr=0,lr=0;for(let i=SR*.5|0;i<SR*2.8;i++){sl+=R.l[i]*R.l[i];sr+=R.r[i]*R.r[i];lr+=R.l[i]*R.r[i];}
  console.log(`  ensemble ${out?'stereo':'mono'}: rms 변동 ${((Math.max(...r)-Math.min(...r))/Math.max(...r)*100).toFixed(1)}%  L/R 상관 ${(lr/Math.sqrt(sl*sr)).toFixed(3)}`);}
 /* 앙상블 음정 흔들림(설계값): 지연 변화율 = 2π·f·깊이. 느린 0.66Hz ±1.5ms → ±0.62%(±11센트), 빠른 6.25Hz ±0.25ms → ±0.98%(±17센트) */
 console.log('  ensemble 설계 음정 변조: slow ±'+(2*Math.PI*.66*1.5e-3*100).toFixed(2)+'%, fast ±'+(2*Math.PI*6.25*.25e-3*100).toFixed(2)+'%');
 /* 크레센도 10 ≈ 3s */
 {const R=render('sol',B({cre:10}),note(57,0,4),4);console.log('  crescendo 10: rms at .5/1.5/3/3.5s',[.5,1.5,3,3.5].map(t=>stats(R.l,t*SR|0,(t+.05)*SR|0).rms.toFixed(3)).join(' '));}
 /* 폴리: 10음 화음 레벨 */
 {const ev=[];[48,52,55,59,60,64,67,71,72,76].forEach(n=>ev.push(...note(n,0,1.5)));const R=render('sol',base('sol','solina',{cel:1,cbs:1}),ev,2);console.log('  10-note chord full strings pk',stats(R.l).pk.toFixed(3));}
 return bad;};};
