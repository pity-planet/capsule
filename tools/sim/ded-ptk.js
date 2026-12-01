/* ProTracker 수치 검사: 건반 보이스 주기 음정(C-2 = 주기 428), 곡 재생(틱 타이밍), LED 필터, A500 RC 필터, 하드 팬 */
module.exports=T=>{require('./smpx-fix.js')(T,'mod');const{render,stats,spectrum,base,SR,CHECK}=T;
 CHECK.ptk=()=>{const bad=[];const B=o=>base('ptk','tracker',o);
  /* 표본 1 = 64표본 사각파 루프: C-2(노트 48)에서 3546894.6/428/64 = 129.5Hz */
  for(const n of [48,60]){const per=Math.round(428*Math.pow(2,-(n-48)/12));const f=3546894.6/per/64;const R=render('ptk',B({amg:1,led:0}),[{k:'on',n,v:.8,at:0}],1);const sp=spectrum(R.l,SR*.2|0,32768,0,f*.9,f*1.1);
   const c=T.cents(sp.peak,f);console.log(`  key ${n}: period ${per} → ${f.toFixed(2)}Hz, 측정 ${sp.peak.toFixed(2)}Hz (${c}c)`);if(Math.abs(c)>5)bad.push('ptk pitch '+n);}
  const song=(o)=>render('ptk',B(o),[{k:'tplay',n:0,at:0}],3);
  const a=song({led:0,amg:1}),b=song({led:1,amg:1}),c=song({led:0,amg:0});const ca=spectrum(a.l,SR*.5|0,32768).cen,cb=spectrum(b.l,SR*.5|0,32768).cen,cc=spectrum(c.l,SR*.5|0,32768).cen;
  console.log(`  곡 rms ${stats(a.l).rms.toFixed(3)}, 무게중심 a1200 ${ca.toFixed(0)}Hz, a1200+led ${cb.toFixed(0)}Hz, a500 ${cc.toFixed(0)}Hz`);if(stats(a.l).rms<.005)bad.push('ptk song silent');if(!(cb<ca&&cc<ca))bad.push('ptk filters');
  const m=song({sep:0,amg:1,led:0}),h=song({sep:1,amg:1,led:0});const d=(R)=>{let s=0;for(let i=0;i<R.l.length;i++)s+=Math.abs(R.l[i]-R.r[i]);return s/R.l.length;};
  console.log(`  스테레오 차이 sep 0: ${d(m).toFixed(4)}, sep 1: ${d(h).toFixed(4)}`);
  return bad;};};
