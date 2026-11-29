/* Juno-106 수치 검사 */
module.exports=T=>{const{render,note,stats,spectrum,selfOsc,pitch,base,SR,CHECK}=T;
CHECK.jn6=()=>{const bad=[];const B=o=>base('jn6','juno',Object.assign({cho:0},o));
 const sp=pitch('jn6',B({cut:10,env:0}),57,'saw 8\'');if(Math.abs(T.cents(sp.peak,220))>3)bad.push('jn6 pitch');
 pitch('jn6',B({cut:10,env:0,sw:0,sub:10}),57,'sub only (기대 110Hz)');
 pitch('jn6',B({cut:10,env:0,sw:0,sq:1,pw:0,pwm:1}),57,'pulse 50%');
 const fs=[];for(const n of [45,57,69]){const r=selfOsc('jn6',B({sw:0,res:10,kyb:10,cut:6,env:0}),n,'note '+n+' kybd 10');fs.push(r.f);if(r.rms<.005)bad.push('jn6 no self-osc');}
 console.log(`  self-osc key tracking ${(1200*Math.log2(fs[1]/fs[0])).toFixed(0)}c ${(1200*Math.log2(fs[2]/fs[1])).toFixed(0)}c`);
 /* 공진을 올리면 저역이 빠지는지: 톱니 110Hz 기본음 레벨 */
 for(const r of [0,5,9]){const R=render('jn6',B({cut:5,res:r,env:0}),note(45,0,1),1);const s=spectrum(R.l,SR*.3|0,16384,110);console.log(`  res ${r}: rms ${stats(R.l,SR*.3|0,SR*.9|0).rms.toFixed(3)} 2·3배음 ${s.harm.slice(1,3).join(' ')}`);}
 /* 코러스: 좌우 상관. 끄면 1, I/II는 낮아지고, I+II는 같은 위상이라 높다 */
 for(const c of [0,1,2,3]){const R=render('jn6',B({cho:c,cut:8,env:0,s:10}),note(57,0,2),2);let sl=0,sr=0,lr=0;for(let i=SR*.5|0;i<SR*1.9;i++){sl+=R.l[i]*R.l[i];sr+=R.r[i]*R.r[i];lr+=R.l[i]*R.r[i];}console.log(`  chorus ${['off','i','ii','i+ii'][c]}: L/R 상관 ${(lr/Math.sqrt(sl*sr)).toFixed(3)} rms ${stats(R.l).rms.toFixed(3)}`);}
 /* HPF: 0 부스트, 2·3 하이패스. 톱니 55Hz 기본음 레벨 */
 for(const h of [0,1,2,3]){const R=render('jn6',B({hpf:h,cut:10,env:0}),note(33,0,1),1);const s=spectrum(R.l,SR*.3|0,16384,55);const m=spectrum(R.l,SR*.3|0,16384);console.log(`  hpf ${h}: 기본음 대비 4배음 ${s.harm[3]}dB, 8배음 ${s.harm[7]}dB`);}
 /* LFO 딜레이 3s: 처음 1.5s는 비브라토 없음 */
 const R=render('jn6',B({dlfo:10,jlr:6,jld:10,cut:10,env:0,s:10}),note(57,0,3.5),3.5);const fr=[.5,1,2,3].map(t=>{const a=[];for(let j=0;j<6;j++)a.push(spectrum(R.l,(t+j*.04)*SR|0,2048).peak);return (Math.max(...a)-Math.min(...a)).toFixed(0);});console.log('  lfo delay: 피치 흔들림 폭 Hz at .5/1/2/3s:',fr.join(' '));
 /* 엔벨로프 시간: 어택 노브 10 = 3s */
 const A=render('jn6',B({a:10,s:10,cut:10,env:0}),note(57,0,4),4);console.log('  attack 10: rms at 1/2/3/3.5s',[1,2,3,3.5].map(t=>stats(A.l,t*SR|0,(t+.05)*SR|0).rms.toFixed(3)).join(' '));
 return bad;};};
