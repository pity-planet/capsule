/* 전남광주 27 지역 악기(rgn) 수치 검사: node tools/sim/ded.js rgn [--wav]
   - 레벨: 네 음 악구의 최대값이 0.05–0.6 사이
   - NaN, 건반을 뗀 뒤 보이스가 끝나는지
   - 음정: 가운데 도(지역별 옮김 포함)의 기본음(또는 타음 기준 부분음)이 5센트 안
   - 서로 다른지: 멜 대역 켑스트럼(MFCC 비슷한 것) + 무게 중심, 평탄도, 감쇠, 차오름, 스펙트럼 흐름으로 거리표를 만들고
     가장 가까운 이웃과의 거리가 너무 작으면 경고
   --wav: out/ded_rg_<id>.wav (스펙트로그램은 spec_ded.py rg_) */
module.exports=T=>{const{render,stats,spectrum,wav,SR,CHECK,D}=T;
const mtof=n=>440*Math.pow(2,(n-69)/12);
function fft(re,im){const n=re.length;for(let i=1,j=0;i<n;i++){let b=n>>1;for(;j&b;b>>=1)j^=b;j^=b;if(i<j){[re[i],re[j]]=[re[j],re[i]];[im[i],im[j]]=[im[j],im[i]];}}
 for(let len=2;len<=n;len<<=1){const a=-2*Math.PI/len,wr=Math.cos(a),wi=Math.sin(a);for(let i=0;i<n;i+=len){let cr=1,ci=0;for(let j=0;j<len/2;j++){const k=i+j,l=k+len/2;const vr=re[l]*cr-im[l]*ci,vi=re[l]*ci+im[l]*cr;re[l]=re[k]-vr;im[l]=im[k]-vi;re[k]+=vr;im[k]+=vi;const t=cr*wr-ci*wi;ci=cr*wi+ci*wr;cr=t;}}}}
/* 특징: 멜 24대역 로그 에너지(프레임 에너지 가중 평균) → DCT 12개(c0 제외), 무게 중심, 평탄도, 차오름, -30dB 감쇠 시간,
   스펙트럼 흐름(MPEG-7 spectral flux와 같은 생각: 프레임 사이 대역 모양 변화의 평균. 크기 변화는 빼고 모양만, 음이 미끄러지거나 음색이 움직이면 크다) */
function feat(x){const N=2048,H=1024,nb=24;const mel=f=>2595*Math.log10(1+f/700),imel=m=>700*(Math.pow(10,m/2595)-1);const m0=mel(60),m1=mel(12000);const edges=[...Array(nb+2).keys()].map(i=>imel(m0+(m1-m0)*i/(nb+1)));
 const acc=new Float64Array(nb);let wsum=0,cen=0,flat=0,flux=0,fw=0,prev=null;const env=[];
 for(let a=0;a+N<x.length;a+=H){const re=new Float64Array(N),im=new Float64Array(N);let e=0;for(let i=0;i<N;i++){const w=.5-.5*Math.cos(2*Math.PI*i/N);re[i]=x[a+i]*w;e+=x[a+i]*x[a+i];}env.push(Math.sqrt(e/N));if(a>SR*1.6)continue;fft(re,im);
  const P=new Float64Array(N/2);let num=0,den=0,lg=0;for(let i=1;i<N/2;i++){P[i]=re[i]*re[i]+im[i]*im[i];num+=i*SR/N*P[i];den+=P[i];lg+=Math.log(P[i]+1e-20);}
  if(den<1e-12)continue;const ww=Math.sqrt(e);wsum+=ww;cen+=num/den*ww;flat+=(lg/(N/2-1)-Math.log(den/(N/2-1)))*4.343*ww;/* 평탄도(dB): 0이면 잡음, 크게 음수일수록 음이 뚜렷 */
  const cur=new Float64Array(nb);for(let b=0;b<nb;b++){let s=0;const lo=edges[b],md=edges[b+1],hi=edges[b+2];for(let i=Math.floor(lo*N/SR);i<=Math.ceil(hi*N/SR)&&i<N/2;i++){const f=i*SR/N;const t=f<md?(f-lo)/(md-lo):(hi-f)/(hi-md);if(t>0)s+=P[i]*t;}cur[b]=Math.log((s+1e-14)/den);acc[b]+=Math.log(s+1e-14)*ww;}
  if(prev){let d=0;for(let b=0;b<nb;b++)d+=Math.min(9,(cur[b]-prev[b])**2);flux+=Math.sqrt(d/nb)*ww;fw+=ww;}prev=cur;}
 for(let b=0;b<nb;b++)acc[b]/=wsum||1;const mf=[];for(let k=1;k<=12;k++){let s=0;for(let b=0;b<nb;b++)s+=acc[b]*Math.cos(Math.PI*k*(b+.5)/nb);mf.push(s/nb*2);}
 let pk=0,pi=0;env.forEach((v,i)=>{if(v>pk){pk=v;pi=i;}});let di=env.length;for(let i=pi;i<env.length;i++)if(env[i]<pk*.0316){di=i;break;}
 return{mf,cen:cen/(wsum||1),flat:flat/(wsum||1),att:pi*H/SR,dec:(di-pi)*H/SR,flux:flux/(fw||1)};}
/* 기본음 찾기: 짧은 창(Hann)을 0으로 늘린 FFT. 감쇠가 빠른 소리도 첫 부분에서 잰다 */
function peakAt(x,a,W,f0){const N=131072;const re=new Float64Array(N),im=new Float64Array(N);for(let i=0;i<W;i++){re[i]=(x[a+i]||0)*(.5-.5*Math.cos(2*Math.PI*i/W));}fft(re,im);
 const lo=Math.floor(f0*.97*N/SR),hi=Math.ceil(f0*1.03*N/SR);let bi=lo,bm=0;const m=i=>Math.hypot(re[i],im[i]);for(let i=lo;i<=hi;i++){const v=m(i);if(v>bm){bm=v;bi=i;}}
 const y0=m(bi-1),y1=m(bi),y2=m(bi+1);const d=(y0-y2)/(2*(y0-2*y1+y2)||1);return(bi+d)*SR/N;}
/* 잡음을 공진기로 깎아 음을 내는 지역(해남 바람, 장성 낙엽): 한 창의 봉우리는 잡음 때문에 흔들리므로 0.5초 창 여러 개의 크기 스펙트럼을 평균(Welch) */
function peakW(x,a,W,k,f0){const N=65536;const acc=new Float64Array(N/2);for(let w=0;w<k;w++){const re=new Float64Array(N),im=new Float64Array(N);for(let i=0;i<W;i++)re[i]=(x[a+w*W+i]||0)*(.5-.5*Math.cos(2*Math.PI*i/W));fft(re,im);for(let i=0;i<N/2;i++)acc[i]+=Math.hypot(re[i],im[i]);}
 /* 봉우리 하나 대신 ±2% 안의 무게 중심(공진 모양은 대칭이라 잡음에 덜 흔들린다) */const lo=Math.floor(f0*.98*N/SR),hi=Math.ceil(f0*1.02*N/SR);let s=0,w=0;for(let i=lo;i<=hi;i++){const q=acc[i]*acc[i];s+=i*q;w+=q;}return s/w*SR/N;}
const NZ={haenam:1,jangseong:1};
/* 음정을 잴 때 끄는 표현 노브: 일부러 음을 흔들거나 미는 것, 여러 개를 어긋나게 겹치는 것, 진폭을 흔드는 것, 맥놀이 짝 모드(두 봉우리가 짧은 창에서 섞여 한쪽으로 쏠린다) */
const EXPR={yeosu:{q2:0},muan:{q1:0,q4:1,q3:0},gj_dong:{q7:0,q2:0},gj_seo:{q7:0,q6:0},gj_nam:{q2:0,q6:0,q3:0},gj_gwangsan:{q1:0},mokpo:{q4:0,q2:0},suncheon:{q4:0,q5:0,q7:0},naju:{q7:0,q4:0},gwangyang:{q1:0},goheung:{q2:0},boseong:{q6:0,q4:0,q5:0},hwasun:{q6:0},jangheung:{q7:0},haenam:{q7:0,q1:0,q8:0},yeongam:{q5:0,q7:0},sinan:{q4:0,q8:0,q3:0},jindo:{q6:0},wando:{q3:0,q4:0}};
CHECK.rgn=()=>{const bad=[];const only=process.env.RG?process.env.RG.split(','):null;const ms=D.M.filter(m=>m.e&&m.e.startsWith('rg_')&&(!only||only.includes(m.id)));const F={};
 console.log('  지역'.padEnd(16)+'pk     rms    pitch(c)  cen(Hz) flat(dB) att(s) dec(s) flux vs');
 for(const md of ms){const e=md.e;const p0=Object.assign(D.engDefaults(e),md.def);const tr=({suncheon:12,naju:-12,gwangyang:-12,hwasun:-12})[md.id]||0;const ref=1;
  const ph=[[57,0,.5],[60,.6,.5],[64,1.2,.5],[67,1.8,.9]].flatMap(([n,t,d])=>[{k:'on',n,v:.85,at:t},{k:'off',n,at:t+d}]);const lv=[];let nan=false,anyBad='';
  /* 프리셋 전부: 레벨과 NaN */for(const [nm,pr] of [['init',{}],...md.pre]){const R=render(e,Object.assign({},p0,pr),ph,3.4);const s=stats(R.l);lv.push(s.pk);if(R.nan)nan=true;if(!(s.pk>=.05&&s.pk<=.6))anyBad+=` ${nm}:${s.pk.toFixed(3)}`;}
  const R=render(e,p0,ph,3.4);const st=stats(R.l);
  /* 한 음: 음정과 특징 */const one=render(e,p0,[{k:'on',n:60,v:.85,at:0},{k:'off',n:60,at:1.4}],3);const f0=mtof(60+tr)*ref;
  const dry=render(e,Object.assign({},p0,{spc:0},EXPR[md.id]||{}),[{k:'on',n:60,v:.85,at:0},{k:'off',n:60,at:1.4}],1.5);/* 지속음(1초에도 소리가 남아 있음)은 첫소리가 지난 0.4초부터, 때리는 소리는 0.03초부터 잰다 */const sus=stats(dry.l,SR*.95|0,SR*1.05|0).rms>stats(dry.l,0,SR*.3|0).rms*.3;
  let pkf;if(NZ[md.id]){const lg=render(e,Object.assign({},p0,{spc:0},EXPR[md.id]||{}),[{k:"on",n:60,v:.85,at:0},{k:"off",n:60,at:9}],9);pkf=peakW(lg.l,SR*.5|0,SR*.5|0,16,f0);}
  else pkf=peakAt(dry.l,SR*(sus?.4:md.id==='muan'?.12:.03)|0,Math.round(SR*(sus?.6:.4)),f0);const c=Math.round(1200*Math.log2(pkf/f0)*10)/10;const fe=feat(one.l);F[md.id]=fe;
  /* 끝나는지: 뗀 뒤 릴리스 시간의 2배 + 3초 */const rt=12;const end=render(e,p0,[{k:'on',n:60,v:.85,at:0},{k:'off',n:60,at:1}],rt);
  const fl=[];if(nan||st.pk!==st.pk)fl.push('NaN');if(anyBad)fl.push('level'+anyBad);if(!(Math.abs(c)<=5))fl.push('pitch '+c+'c');if(end.vs>0)fl.push('voice left '+end.vs);
  if(fl.length)bad.push(md.id+' '+fl.join(', '));
  console.log(`  ${md.id.padEnd(13)} ${st.pk.toFixed(3)}  ${st.rms.toFixed(3)}  ${String(c).padStart(6)}   ${fe.cen.toFixed(0).padStart(6)}  ${fe.flat.toFixed(1).padStart(6)}  ${fe.att.toFixed(2)}   ${fe.dec.toFixed(2)}  ${fe.flux.toFixed(2)}  ${end.vs}${fl.length?'  <<< '+fl.join(', '):''}  presets ${lv.map(x=>x.toFixed(2)).join(' ')}`);
  if(process.argv.includes('--wav'))wav('ded_rg_'+md.id,R.l,R.r);}
 /* 거리: 켑스트럼 12개 + log 무게 중심, 평탄도, log 감쇠, log 차오름, 스펙트럼 흐름. 열마다 표준편차로 나눠 같은 무게 */
 const ids=Object.keys(F);const V=ids.map(id=>{const f=F[id];return[...f.mf,Math.log(f.cen)*2,f.flat*.1,Math.log(.05+f.dec)*1.5,Math.log(.02+f.att)*1.5,f.flux];});
 const dim=V[0].length;const sd=[...Array(dim).keys()].map(j=>{const m=V.reduce((a,v)=>a+v[j],0)/V.length;return Math.sqrt(V.reduce((a,v)=>a+(v[j]-m)**2,0)/V.length)||1;});
 const dist=(a,b)=>Math.sqrt(a.reduce((s,x,j)=>s+((x-b[j])/sd[j])**2,0)/dim);let mn=1e9,pair='';console.log('  가장 가까운 이웃 (거리, 1 = 지역 사이 평균 퍼짐 정도)');
 ids.forEach((id,i)=>{let b=1e9,bj=-1;ids.forEach((jd,j)=>{if(i===j)return;const d=dist(V[i],V[j]);if(d<b){b=d;bj=j;}});if(b<mn){mn=b;pair=id+' ~ '+ids[bj];}console.log(`    ${id.padEnd(13)} → ${ids[bj].padEnd(13)} ${b.toFixed(2)}${b<.35?'  <<< 너무 비슷':''}`);if(b<.35)bad.push('similar '+id+' ~ '+ids[bj]+' '+b.toFixed(2));});
 console.log('  가장 가까운 쌍: '+pair+' '+mn.toFixed(2));
 /* 앱의 다른 악기와도 비교: 같은 한 음(가운데 도, 1.4초)을 같은 특징으로. 거리 계산의 열 크기는 지역 27개 기준 */
 const OT=D.M.filter(m=>!m.region&&!m.drum&&!m.samp&&!m.trk&&m.e&&!['inp','smp','trk','drum','rom','drm'].includes(m.e)&&!(only));const OF={};
 for(const md of OT){try{const p=Object.assign(D.engDefaults(md.e),md.def);const R=render(md.e,p,[{k:'on',n:60,v:.85,at:0},{k:'off',n:60,at:1.4}],3);if(stats(R.l).pk>.001)OF[md.id]=feat(R.l);}catch(e){}}
 const OV=Object.entries(OF).map(([id,f])=>[id,[...f.mf,Math.log(f.cen)*2,f.flat*.1,Math.log(.05+f.dec)*1.5,Math.log(.02+f.att)*1.5,f.flux]]);
 if(OV.length){console.log(`  다른 악기 ${OV.length}개 중 가장 가까운 것`);let mo=1e9,po='';ids.forEach((id,i)=>{let b=1e9,bj='';OV.forEach(([oid,ov])=>{const d=dist(V[i],ov);if(d<b){b=d;bj=oid;}});if(b<mo){mo=b;po=id+' ~ '+bj;}console.log(`    ${id.padEnd(13)} → ${bj.padEnd(13)} ${b.toFixed(2)}${b<.35?'  <<< 너무 비슷':''}`);if(b<.35)bad.push('similar to other synth '+id+' ~ '+bj+' '+b.toFixed(2));});console.log('  가장 가까운 쌍(다른 악기): '+po+' '+mo.toFixed(2));}
 return bad;};};
