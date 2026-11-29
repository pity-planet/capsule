/* Polysix 수치 검사 */
module.exports=T=>{const{render,note,stats,spectrum,selfOsc,pitch,base,SR,CHECK}=T;
const t40=(x,from)=>{from=from||0;const q=stats(x,from,from+480).pk;for(let i=from;i<x.length;i+=480)if(stats(x,i,i+480).pk<q*.01)return (i-from)/SR;return -1;};
/* 짧은 창 rms의 최대/최소 비(dB): 코러스·페이즈가 만드는 흔들림 */
const wob=(x,a,b,w)=>{let mx=0,mn=1e9;for(let i=a;i<b;i+=w){const r=stats(x,i,i+w).rms;mx=Math.max(mx,r);mn=Math.min(mn,r);}return 20*Math.log10(mx/mn);};
CHECK.ps6=()=>{const bad=[];const B=o=>base('ps6','polysix',Object.assign({cut:10,eg:0,s:10,res:0,fx:0},o));
 const sp=pitch('ps6',B(),57,'saw 8\'');if(Math.abs(T.cents(sp.peak,220))>3)bad.push('ps6 pitch');
 pitch('ps6',B({oct:2}),57,"4' (기대 440)");
 const q=pitch('ps6',B({wav:1,pw:0}),57,'pw 0 = 사각(짝수 배음 없음)');if(q.harm[1]>-30)bad.push('ps6 square even harmonics');
 pitch('ps6',B({wav:1,pw:10}),57,'pw 10 (좁은 펄스)');
 const s1=pitch('ps6',B({sub:1}),57,'saw + sub 1 oct (110Hz 성분)');const s2=pitch('ps6',B({sub:2}),57,'saw + sub 2 oct (55Hz 성분)');
 {const R=render('ps6',B({sub:1}),note(57,0,1.2),1.3);const h=spectrum(R.l,SR*.5|0,32768,110).harm;console.log(`  sub 1 oct: 110Hz 기준 배음 ${h.join(' ')}`);
  const R2=render('ps6',B({sub:2}),note(57,0,1.2),1.3);const h2=spectrum(R2.l,SR*.5|0,32768,55).harm;console.log(`  sub 2 oct: 55Hz 기준 배음 ${h2.join(' ')}`);}
 const fs=[];for(const n of [45,57,69]){const r=selfOsc('ps6',B({_mute:1,res:10,kbd:6.667,cut:5}),n,'note '+n+' kbd 100%');fs.push(r.f);if(r.rms<.005||r.nan)bad.push('ps6 no self-osc');}
 console.log(`  self-osc kbd track 100%: ${(1200*Math.log2(fs[1]/fs[0])).toFixed(0)}c ${(1200*Math.log2(fs[2]/fs[1])).toFixed(0)}c`);
 for(const c of [2,5,8])selfOsc('ps6',B({_mute:1,res:10,kbd:0,cut:c}),60,'cut '+c+' (기대 '+(10*Math.pow(2,c*1.0966)).toFixed(0)+')');
 for(const a of [0,5,10]){const R=render('ps6',B({a}),note(57,0,16),16);let t=0;const pk=stats(R.l,15*SR|0,15.5*SR|0).pk;for(let i=0;i<R.l.length;i+=480)if(stats(R.l,i,i+480).pk>pk*.95){t=i/SR;break;}console.log(`  attack ${a}: 95% 도달 ${t.toFixed(3)}s (노브 시간 ${(.001*Math.pow(15000,a/10)).toFixed(3)}s)`);}
 for(const d of [0,5,10]){const R=render('ps6',B({d,s:0}),note(57,0,16),16);console.log(`  decay ${d}: -40dB ${t40(R.l).toFixed(3)}s (노브 ${(.001*Math.pow(15000,d/10)).toFixed(3)}s)`);}
 /* MG 딜레이 8s: 피치 흔들림 */
 const L=render('ps6',B({mgdl:10,mgf:6,mgl:5,mgd:0}),note(57,0,9),9);console.log('  mg delay 10: 피치 흔들림 폭 Hz at 1/4.5/6/8.5s',[1,4.5,6,8.5].map(t=>{const a=[];for(let j=0;j<8;j++)a.push(spectrum(L.l,(t+j*.03)*SR|0,2048).peak);return (Math.max(...a)-Math.min(...a)).toFixed(0);}).join(' '));
 /* 이펙트: 끔 / 코러스 / 페이즈 / 앙상블. 톱니 110Hz의 짧은 창 rms 흔들림(dB), 4–8배음 대역 */
 for(const fx of [0,1,2,3])for(const s of fx?[2,8]:[5]){const R=render('ps6',B({fx,fxs:s,cut:7}),note(45,0,3),3);console.log(`  fx ${['off','chorus','phase','ensemble'][fx]} ${s}: rms 흔들림 ${wob(R.l,SR*.5|0,SR*2.8|0,2400).toFixed(2)}dB pk ${stats(R.l).pk.toFixed(3)} L=R ${R.l[SR]===R.r[SR]}`);}
 const U=render('ps6',B({asg:1,cut:6}),note(45,0,.5),1.5);console.log(`  unison: pk ${stats(U.l).pk.toFixed(3)} 남은 보이스 ${U.vs}`);if(U.vs)bad.push('ps6 unison voice left');
 const P=render('ps6',B({cut:6,fx:1}),[...note(48,0,.3),...note(52,0,.3),...note(55,0,.3),...note(60,0,.3),...note(64,0,.3),...note(67,0,.3)],2);console.log(`  6음 화음: pk ${stats(P.l).pk.toFixed(3)} 남은 보이스 ${P.vs}`);if(P.vs)bad.push('ps6 voice left');
 return bad;};};
