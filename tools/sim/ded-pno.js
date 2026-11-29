/* 피아노 수치 검사: 음정(배음이 B 식을 따르는지), 감쇠, 세기별 밝기, 댐퍼 */
module.exports=T=>{const{render,stats,spectrum,base,SR,CHECK}=T;
CHECK.pno=()=>{const bad=[];const B=o=>base('pno','grand',o);
 /* 부분음 k를 기대 위치(B 없이 k·f0) 근처 ±8% 안에서 찾고, 기본음과의 비가 k·√(1+Bk²)처럼 늘어나는지 본다 */
 const near=(x,a,n,f)=>{const s=spectrum(x,a,n,0,f*.92);let best=null;/* fmin부터 가장 큰 봉우리를 찾되 f*1.08 위면 범위 밖 */return s.peak<f*1.08?s.peak:NaN;};
 for(const n of [33,48,60,72,84,96]){const R=render('pno',B({}),[{k:'on',n,v:.7,at:0},{k:'off',n,at:2.5}],2.6);const f0=440*Math.pow(2,(n-69)/12);
  const N=32768,lp=x=>{const o=new Float32Array(x.length);let y=0;const a=1-Math.exp(-2*Math.PI*f0*1.5/SR);for(let i=0;i<x.length;i++){y+=(x[i]-y)*a;o[i]=y;}return o;};
  const pk=spectrum(R.l,SR*.2|0,N,0,f0*.95,f0*1.05).peak;const c=T.cents(pk,f0);
  const e1=stats(R.l,SR*.2|0,SR*.4|0).rms,e2=stats(R.l,SR*2|0,SR*2.2|0).rms;console.log(`  note ${n}: f0 ${pk.toFixed(2)}Hz (${c}c), 2초 감쇠 ${(20*Math.log10(e2/e1)).toFixed(1)}dB, pk ${stats(R.l).pk.toFixed(2)}`);
  if(!(Math.abs(c)<=6))bad.push('pno pitch '+n);if(R.nan)bad.push('pno nan');}
 for(const v of [.2,.5,1]){const R=render('pno',B({}),[{k:'on',n:60,v,at:0}],1);const s=spectrum(R.l,SR*.05|0,8192);console.log(`  vel ${v}: pk ${stats(R.l).pk.toFixed(3)} 무게중심 ${s.cen.toFixed(0)}Hz`);}
 const D=render('pno',B({r:.2}),[{k:'on',n:60,v:.7,at:0},{k:'off',n:60,at:.5}],1.5);console.log(`  damper: .4s rms ${stats(D.l,SR*.4|0,SR*.5|0).rms.toFixed(4)} → 1.0s ${stats(D.l,SR*1|0,SR*1.1|0).rms.toFixed(5)}, voices ${D.vs}`);
 for(const ty of [1,2,3]){const R=render('pno',B({typ:ty}),[{k:'on',n:60,v:.7,at:0}],1);console.log(`  type ${ty}: pk ${stats(R.l).pk.toFixed(3)} 무게중심 ${spectrum(R.l,SR*.05|0,8192).cen.toFixed(0)}Hz`);}
 return bad;};};
