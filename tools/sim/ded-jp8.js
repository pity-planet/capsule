/* Jupiter-8 수치 검사 */
module.exports=T=>{const{render,note,stats,spectrum,selfOsc,pitch,base,SR,CHECK}=T;
const t40=(x,from)=>{const q=stats(x,from||0,(from||0)+480).pk;for(let i=from||0;i<x.length;i+=480)if(stats(x,i,i+480).pk<q*.01)return (i-(from||0))/SR;return -1;};
T.t40=t40;
CHECK.jp8=()=>{const bad=[];const B=o=>base('jp8','jupiter',Object.assign({cut:10,env:0,s2:10,a2:0,mix:0,res:0},o));
 const sp=pitch('jp8',B(),57,'vco-1 saw 8\'');if(Math.abs(T.cents(sp.peak,220))>3)bad.push('jp8 pitch');
 const s2=pitch('jp8',B({mix:10,rg2:2,f2:0}),57,'vco-2 saw 4\' (기대 440)');if(Math.abs(T.cents(s2.peak,440))>3)bad.push('jp8 vco2 pitch');
 pitch('jp8',B({w1:3}),57,'vco-1 square (짝수 배음 없음)');pitch('jp8',B({w1:0}),57,'vco-1 tri');
 /* 자기 발진과 키 팔로 */
 const fs=[];for(const n of [45,57,69]){const r=selfOsc('jp8',B({_mute:1,res:10,kyb:10,cut:5}),n,'note '+n+' key 10');fs.push(r.f);if(r.rms<.005||r.nan)bad.push('jp8 no self-osc '+n);}
 console.log(`  self-osc key follow ${(1200*Math.log2(fs[1]/fs[0])).toFixed(0)}c ${(1200*Math.log2(fs[2]/fs[1])).toFixed(0)}c (기대 1200)`);
 for(const c of [3,5,7])selfOsc('jp8',B({_mute:1,res:10,kyb:0,cut:c}),57,'cut '+c+' (기대 '+(10*Math.pow(2,c*1.0966)).toFixed(0)+')');
 selfOsc('jp8',B({_mute:1,res:10,kyb:0,cut:5,slp:0}),57,'-12db cut 5');
 /* 기울기: 톱니 110Hz, 컷오프 약 440Hz. -24dB는 2옥타브 위 배음(8배)이 더 깎인다 */
 for(const s of [0,1]){const R=render('jp8',B({cut:4.98,slp:s}),note(45,0,1),1);const h=spectrum(R.l,SR*.3|0,16384,110).harm;console.log(`  slope ${['-12','-24'][s]}dB: 4배음 ${h[3]} 8배음 ${h[7]} (dB, 기본음 기준)`);}
 /* 공진을 올리면 저역이 빠지는지(IR3109, 보상 없음) */
 for(const r of [0,5,9]){const R=render('jp8',B({cut:5,res:r}),note(45,0,1),1);console.log(`  res ${r}: rms ${stats(R.l,SR*.3|0,SR*.9|0).rms.toFixed(3)}`);}
 /* 싱크: VCO-2 4'+, VCO-1 8'에 리셋. 주기는 VCO-1(220Hz)에 고정 */
 const sy=render('jp8',B({mix:10,syn:1,rg2:2,f2:37}),note(57,0,1),1);const ss=spectrum(sy.l,SR*.3|0,32768,220);console.log(`  sync on: 배음(220Hz 기준) ${ss.harm.join(' ')}`);
 const ns=render('jp8',B({mix:10,syn:0,rg2:2,f2:37}),note(57,0,1),1);const nn=spectrum(ns.l,SR*.3|0,32768,220);console.log(`  sync off: 배음(220Hz 기준) ${nn.harm.join(' ')} (220Hz 성분이 없어야 함)`);
 /* 크로스 모드: VCO-2(8', 사인) → VCO-1. 무게 중심이 올라간다 */
 for(const x of [0,3,6]){const R=render('jp8',B({xm:x,w2:0,rg2:1}),note(57,0,1),1);console.log(`  cross mod ${x}: centroid ${spectrum(R.l,SR*.3|0,16384).cen.toFixed(0)}Hz nan ${R.nan}`);if(R.nan)bad.push('jp8 xmod nan');}
 /* 엔벨로프: 어택 10 = 5s, ENV-2 */
 const A=render('jp8',B({a2:10}),note(57,0,6),6);console.log('  env-2 attack 10: rms at 1/2.5/4/5.5s',[1,2.5,4,5.5].map(t=>stats(A.l,t*SR|0,(t+.05)*SR|0).rms.toFixed(3)).join(' '));
 for(const d of [0,5,10]){const D=render('jp8',B({d2:d,s2:0}),note(57,0,11),11);console.log(`  env-2 decay ${d}: -40dB까지 ${t40(D.l).toFixed(3)}s (노브 시간 ${(.001*Math.pow(1e4,d/10)).toFixed(3)}s)`);}
 /* 키 팔로: 높은 음에서 감쇠가 빨라진다 */
 for(const n of [45,81]){const R=render('jp8',B({d2:6,s2:0,kf2:1}),note(n,0,3),3);console.log(`  env key follow note ${n}: -40dB ${t40(R.l).toFixed(3)}s`);}
 /* LFO 딜레이 4s */
 const L=render('jp8',B({lfd:10,lfr:6,vml:5}),note(57,0,4.5),4.5);console.log('  lfo delay 10: 피치 흔들림 폭 Hz at .5/1.5/2.5/3.5/4.3s',[.5,1.5,2.5,3.5,4.3].map(t=>{const a=[];for(let j=0;j<6;j++)a.push(spectrum(L.l,(t+j*.03)*SR|0,2048).peak);return (Math.max(...a)-Math.min(...a)).toFixed(0);}).join(' '));
 /* 유니즌: 보이스 하나에 16발진기, 레벨 */
 const U=render('jp8',B({asg:2,cut:6}),note(45,0,.5),1.5);console.log(`  unison: pk ${stats(U.l).pk.toFixed(3)} 남은 보이스 ${U.vs}`);if(U.vs)bad.push('jp8 unison voice left');
 const P=render('jp8',B({}),[...note(48,0,.3),...note(52,0,.3),...note(55,0,.3),...note(60,0,.3)],2);console.log(`  4음 화음: pk ${stats(P.l).pk.toFixed(3)} 남은 보이스 ${P.vs}`);if(P.vs)bad.push('jp8 voice left');
 return bad;};};
