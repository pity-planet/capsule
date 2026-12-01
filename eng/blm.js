/* ---------------- bloom (blm): capsule 오리지널, 실제 기기를 본뜨지 않음 ----------------
   소리를 심어 키운다. 음 하나 = 배음 12개짜리 꽃.
   - 자람(grow): 누르는 순간에는 기본음만 있고, 배음이 아래에서 위로 차례로 피어난다. k번째 배음이 피는 시각 = grow·((k-1)/11)^1.3
   - 수명(life): 핀 배음은 높을수록 빨리 진다(시간 상수 life/(1+0.18k)). 끝까지 올리면 지지 않는다
   - 기울기(tilt): 배음 크기 1/k^(2·tilt). 세게 누를수록 위 배음이 더 열린다
   - 굽힘(bend): 굳은 줄처럼 배음이 k·√(1+B·k²)로 벌어져, 줄 → 유리 → 종으로 바뀐다
   - 꽃잎(petal): 짝수 배음을 줄이면 속이 빈(클라리넷 같은) 소리
   - 바람(wind): 배음마다 따로 느리게 흔들리는 음높이(센트)와 크기. 모드 휠(정원 화면에서 손가락 높이)이 더해진다
   - 꽃가루(pollen): 누르고 있는 동안 배음 하나가 이따금 짧은 알갱이로 튀고, 손을 떼면 한꺼번에 흩날린다
   - 떨어짐(fall): 알갱이가 떨어지며 내려가는 음높이(반음)
   - 뿌리(root): 한 옥타브 아래 사인, 퍼짐(spread): 홀수 배음 왼쪽, 짝수 배음 오른쪽
   발진기는 복소수 회전(사인 호출 없이 곱셈 4번)이고 32표본마다 주파수와 크기를 다시 계산해 그 사이는 직선으로 잇는다 */
const BLM_N=12,BLM_C=32;
function blmI(v,p){const N=BLM_N;v.re=new Float64Array(N);v.im=new Float64Array(N);v.cs=new Float64Array(N);v.sn=new Float64Array(N);v.a0=new Float64Array(N);v.a1=new Float64Array(N);
 v.wf=new Float64Array(N);v.wa=new Float64Array(N);v.wt=new Float64Array(N*2);
 for(let k=0;k<N;k++){const ph=Math.random()*2*Math.PI;v.re[k]=Math.cos(ph);v.im[k]=Math.sin(ph);}
 v.t=0;v.cc=0;v.sp=0;v.gr=[];v.pk=0;v.rs=(Math.random()*4294967295)|0;v.fall=false;v.rl=.9+.2*Math.random();}
function blmRnd(v){let x=v.rs|0||0x9e3779b9;x^=x<<13;x^=x>>>17;x^=x<<5;v.rs=x;return(x>>>0)/4294967296;}
/* 꽃가루 알갱이: 배음 하나의 주파수에서 시작해 떨어지며 사라지는 짧은 사인 */
function blmGrain(v,p,f,amp){if(v.gr.length>=8)return;const k=2+Math.floor(blmRnd(v)*(BLM_N-2));const B=(p.bnd??.15)**2*.02;const fr=f*(k+1)*Math.sqrt(1+B*(k+1)*(k+1))*(blmRnd(v)<.3?2:1);
 if(fr>SR*.42)return;const dur=.04+blmRnd(v)*.22;v.gr.push({ph:blmRnd(v),f:fr,df:Math.pow(2,-(p.fal??.3)*24/12/(dur*SR)),a:amp*(.5+.5*blmRnd(v))/(1+k*.12),d:Math.exp(-6.9/(dur*SR)),pan:blmRnd(v)*2-1,t:0});}
function blmRel(v,p){if(v.fall)return;v.fall=true;const n=Math.round((p.pol??.3)*7);const f=mtof(v.cn+v.ofs+(p.tune||0));for(let i=0;i<n;i++)blmGrain(v,p,f,.5*v.vel);}
function blmR(v,p,k,S){const e=tpA(v,k);if(e<0)return 0;const N=BLM_N;
 if(v.cc--<=0){v.cc=BLM_C-1;const nt=tpN(v,p,k,S);const f0=mtof(nt);
  const grow=.02*Math.pow(2,(p.grw??.3)*8.6),lif=p.lif??.6,life=lif>=.99?1e9:.15*Math.pow(2,lif*6);
  const tilt=(p.tlt??.45)*2-(v.vel-.6)*.6,B=(p.bnd??.15)**2*.02,odd=1-(p.shp??0)*.92;
  const wnd=Math.min(1,(p.wnd??.25)+(S.mw||0)*.6),ws=wnd*wnd;
  const t=v.t;const smooth=Math.min(1,BLM_C/(SR*.35));
  for(let j=0;j<N;j++){const kk=j+1;const r=kk*Math.sqrt(1+B*kk*kk);
   /* 바람: 배음마다 목표값을 이따금 새로 뽑고 천천히 따라간다 */
   if(blmRnd(v)<BLM_C/SR*(1.5+kk*.4)){v.wt[j*2]=(blmRnd(v)*2-1);v.wt[j*2+1]=(blmRnd(v)*2-1);}
   v.wf[j]+=(v.wt[j*2]-v.wf[j])*smooth;v.wa[j]+=(v.wt[j*2+1]-v.wa[j])*smooth;
   const fk=f0*r*Math.pow(2,v.wf[j]*ws*18*(1+kk*.08)/1200);
   const w=2*Math.PI*fk*ISR;v.cs[j]=Math.cos(w);v.sn[j]=Math.sin(w);
   const born=grow*Math.pow(j/(N-1),1.3),rise=grow*.25+.004;let a=0;
   if(fk<SR*.45&&t>born){const u=t-born;a=Math.min(1,u/rise);a*=Math.exp(-u/(life/(1+.18*kk)));a*=Math.pow(kk,-tilt*2.2)*(kk%2===0?odd:1);a*=1+v.wa[j]*ws*.7;}
   v.a0[j]=v.a1[j];v.a1[j]=a;}
  v.f0=f0;
  /* 누르고 있는 동안 꽃가루가 튄다 */if(!v.fall&&blmRnd(v)<(p.pol??.3)**2*BLM_C/SR*14)blmGrain(v,p,f0,.35*v.vel);
  /* 뿌리: 한 옥타브 아래 사인의 회전값 */v.sw=2*Math.PI*f0*.5*ISR;
  /* 매번 회전 오차를 바로잡는다 */for(let j=0;j<N;j++){const m=1/Math.hypot(v.re[j],v.im[j]);v.re[j]*=m;v.im[j]*=m;}
  v.ci=0;}
 const fr=(++v.ci)/BLM_C;let mid=0,side=0;const re=v.re,im=v.im,cs=v.cs,sn=v.sn;
 for(let j=0;j<N;j++){const x=re[j]*cs[j]-im[j]*sn[j];const y=re[j]*sn[j]+im[j]*cs[j];re[j]=x;im[j]=y;const a=v.a0[j]+(v.a1[j]-v.a0[j])*fr;const s=y*a;mid+=s;side+=(j&1?-s:s);}
 const sub=p.sub??.2;if(sub>0){v.sp+=v.sw;if(v.sp>6.283185307)v.sp-=6.283185307;mid+=Math.sin(v.sp)*sub*.8*Math.min(1,v.t*40);}
 /* 알갱이 */let gl=0,gr=0;for(let i=v.gr.length-1;i>=0;i--){const q=v.gr[i];q.ph+=q.f*ISR;if(q.ph>=1)q.ph-=1;q.f*=q.df;q.a*=q.d;const s=sn1(q.ph)*q.a;gl+=s*(1-q.pan)*.5;gr+=s*(1+q.pan)*.5;if(q.a<1e-4)v.gr.splice(i,1);}
 v.t+=ISR;const g=e*tpVel(v)*v.rl*.32;const spr=p.spr??.5;
 v.sd=(side*spr*.5*g+(gl-gr)*.5*g*1.6);
 const out=mid*g+(gl+gr)*.5*g*1.6;
 const ao=Math.abs(out);v.pk=ao>v.pk?ao:v.pk*.9995;
 /* 손을 뗀 뒤 배음이 다 지고 알갱이도 없으면(-90dB 아래) 보이스를 지운다 */if(v.fall&&!v.gr.length&&v.pk<3e-5)v.dead=true;
 return out;}
const sn1=ph=>Math.sin(2*Math.PI*ph);
Object.assign(ENG,{blm:[blmI,blmR,blmRel]});POLY.blm=10;
