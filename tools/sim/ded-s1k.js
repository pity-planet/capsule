/* Akai S1000 수치 검사: 음정(보간), 재생 모드, 벨로시티 구역·크로스페이드, 루프 크로스페이드, 필터 기울기 */
module.exports=T=>{const F=require('./smpx-fix.js')(T,'synth');const{render,stats,spectrum,base,SR,CHECK,P}=T;
 const rr=(p,reg,evs,dur)=>{const S=new P.synth();S.msg({t:'eng',e:'s1k',p:Object.assign({bpm:120},p)});S.reg=reg;for(const ev of evs)S.msg(Object.assign({t:'ev'},ev));
  const nb=Math.ceil(dur*SR/128),L=new Float32Array(128),R=new Float32Array(128),l=new Float32Array(nb*128);let nan=false;for(let b=0;b<nb;b++){global.currentTime=b*128/SR;S.process([[]],[[L,R]]);for(let i=0;i<128;i++){if(!Number.isFinite(L[i]))nan=true;l[b*128+i]=L[i];}}global.currentTime=0;return{l,nan,vs:S.vs.length};};
 CHECK.s1k=()=>{const bad=[];const B=o=>base('s1k','s1000',o);
  for(const n of [48,60,72,84]){const R=render('s1k',B({}),[{k:'on',n,v:.8,at:0},{k:'off',n,at:.9}],1);const f=261.63*Math.pow(2,(n-60)/12);const sp=spectrum(R.l,SR*.1|0,16384,0,f*.9,f*1.1);
   const c=T.cents(sp.peak,f);console.log(`  pitch note ${n}: ${sp.peak.toFixed(2)}Hz (${c}c)`);if(Math.abs(c)>5)bad.push('s1k pitch '+n);}
  /* 올려 읽을 때 데시메이션: 3옥타브 위에서 나이퀴스트 근처 접힘 에너지 */
  {const R=render('s1k',B({}),[{k:'on',n:96,v:.8,at:0}],.5);const s=spectrum(R.l,SR*.05|0,8192);console.log(`  note 96 무게중심 ${s.cen.toFixed(0)}Hz`);}
  const md=(lm,off)=>{const R=render('s1k',B({lm,r:.05}),[{k:'on',n:60,v:.8,at:0},{k:'off',n:60,at:off}],1.6);return[stats(R.l,SR*.6|0,SR*.8|0).rms,R.vs];};
  const to=md(4,.1),no=md(3,.1);console.log(`  play to end(떼도 계속) rms@.6s ${to[0].toFixed(4)}, no loop(떼면 끝) ${no[0].toFixed(5)}`);if(!(to[0]>no[0]*10))bad.push('s1k to-end');
  const M=F.regs.multi();
  const lp=rr(B({lm:0}),M,[{k:'on',n:48,v:.3,at:0},{k:'off',n:48,at:3}],3);console.log(`  as sample 루프(벨로시티 낮은 구역) rms 2.5s ${stats(lp.l,SR*2.4|0,SR*2.6|0).rms.toFixed(4)}`);if(stats(lp.l,SR*2.4|0,SR*2.6|0).rms<.01)bad.push('s1k loop');
  const hi=rr(B({lm:0}),M,[{k:'on',n:48,v:.9,at:0},{k:'off',n:48,at:3}],3);console.log(`  높은 구역(루프 없음) rms 2.5s ${stats(hi.l,SR*2.4|0,SR*2.6|0).rms.toFixed(5)}`);
  const xa=rr(B({lm:0,vxf:0}),M,[{k:'on',n:48,v:.45,at:0}],.5),xb=rr(B({lm:0,vxf:1}),M,[{k:'on',n:48,v:.45,at:0}],.5);
  const ha=spectrum(xa.l,SR*.2|0,8192,130.81).harm,hb=spectrum(xb.l,SR*.2|0,8192,130.81).harm;console.log(`  vel xfade off 배음 ${ha.slice(0,5).join(' ')} / on ${hb.slice(0,5).join(' ')}`);
  /* 루프 크로스페이드: 루프 경계의 튐 */
  {const n=SR,d=new Float32Array(n);for(let i=0;i<n;i++)d[i]=Math.sin(2*Math.PI*200.7*i/SR)*.8;const reg=[{d,sr:SR,root:60,lo:0,hi:127,ls:SR*.3|0,le:SR*.9|0,lm:1}];
   const jump=R=>{let m=0;for(let i=SR*.5|0;i<R.l.length-1;i++)m=Math.max(m,Math.abs(R.l[i+1]-R.l[i]));return m;};
   const a=rr(B({lm:1,lxf:0}),reg.concat([reg[0]]),[{k:'on',n:60,v:.8,at:0}],2.5),b=rr(B({lm:1,lxf:.6}),reg.concat([reg[0]]),[{k:'on',n:60,v:.8,at:0}],2.5);
   console.log(`  루프 경계 최대 표본 차 xfade 0: ${jump(a).toFixed(4)}, 0.6: ${jump(b).toFixed(4)}`);}
  /* 필터 기울기: s1000 18dB, s3000 12dB */
  for(const fty of [0,1]){const n=SR,d=new Float32Array(n);for(let i=0;i<n;i++)d[i]=Math.random()*2-1;const reg=[{d,sr:SR,root:60,lo:0,hi:127,ls:-1,le:-1},{d,sr:SR,root:60,lo:0,hi:127,ls:-1,le:-1}];
   const R=rr(B({cut:1000,fty,kt:0,vc:0,res:0}),reg,[{k:'on',n:60,v:1,at:0}],.8);const re=new Float64Array(16384),im=new Float64Array(16384);for(let i=0;i<16384;i++)re[i]=R.l[(SR*.1|0)+i]||0;
   const lv=f=>{const N=4096;let s=0;const k0=Math.round(f*.9*N/SR),k1=Math.round(f*1.1*N/SR);for(let k=k0;k<=k1;k++){let a=0,b=0;for(let i=0;i<N;i++){const w=2*Math.PI*k*i/N,hw=.5-.5*Math.cos(2*Math.PI*i/N);a+=re[i]*hw*Math.cos(w);b-=re[i]*hw*Math.sin(w);}s+=a*a+b*b;}return 10*Math.log10(s/(k1-k0+1));};
   const d1=lv(4000)-lv(8000);console.log(`  filter ${fty?'s3000':'s1000'} 4k→8k 감쇠 ${d1.toFixed(1)}dB/oct (기대 ${fty?12:18})`);}
  return bad;};};
