/* ===================== 롬플러 공용 부품: scv(GM/GS 사운드 모듈), km1(M1 워크스테이션) =====================
   두 기기 모두 ROM의 PCM 멀티샘플을 재생하고 필터·엔벨로프를 거는 구조다. ROM 데이터는 쓸 수 없어서 소스를 합성한다(근사).
   - 'l' 루프 소스: 배음 목록 × 고정 주파수 포먼트로 한 주기 파형표를 만든다. 옥타브(멀티샘플 구역)마다 따로 만들어서
     구역 안에서는 포먼트가 음높이를 따라 움직이고 구역 경계에서 바뀐다(샘플을 옮겨 재생하는 롬플러의 성격). 배음은 구역 맨 위 음 기준으로 나이퀴스트 아래만
   - 'm' 모달 소스: 부분음(비, 진폭, 감쇠초) 합. 샘플 자체에 들어 있는 자연 감쇠(피아노, 말렛, 뜯는 현)를 흉내 낸다. B는 현의 비배음성
   - 어택 잡음(an), 피치 엔벨로프(pe), 고정 주파수(fix, 타악기)
   파셜 = 소스 → TVF(2극 저역, 키 팔로, 엔벨로프) → TVA(ADSR). 악기 = 파셜 1–2개 + 비브라토 */
const ROMT=new Map();
/* 포먼트: [[중심Hz, 폭(옥타브), 이득dB]...], tl: 1kHz 위 옥타브당 감쇠 dB */
function romF(f,fm,tl){let g=0;if(fm)for(const[c,b,d]of fm){const x=Math.log2(f/c)/b;g+=d*Math.exp(-x*x);}if(tl&&f>1000)g-=tl*Math.log2(f/1000);return Math.pow(10,g/20);}
/* 구역 z(옥타브)의 파형표: 1024점 + 끝 복사 */
function romTbl(P,z){const key=P.id+'|'+z;let t=ROMT.get(key);if(t)return t;const N=1024;t=new Float32Array(N+1);
 const ftop=mtof(12*z+14),fc=mtof(12*z+6);const H=Math.min(160,Math.max(1,Math.floor(SR*.45/ftop)));let mx=0;const amp=[];
 for(let h=1;h<=H;h++){let a=P.hs(h);if(!a)continue;a*=romF(h*fc,P.fm,P.tl);amp.push([h,a,(P.ph?h*h*.37:0)]);}
 for(let i=0;i<N;i++){const x=2*Math.PI*i/N;let s=0;for(const[h,a,o]of amp)s+=a*Math.sin(h*x+o);t[i]=s;mx=Math.max(mx,Math.abs(s));}
 for(let i=0;i<N;i++)t[i]/=mx||1;t[N]=t[0];if(ROMT.size>600)ROMT.clear();ROMT.set(key,t);return t;}
let ROMID=0;
/* 파셜 만들기. o: a,d,s,r(초, 0–1) fc(C4에서 Hz) q kf fe(옥타브) fd lv det(센트) oct an:[크기,감쇠,Hz,Q] pe:[반음,초] tr:[Hz,깊이] fix(Hz) dr(드라이브) */
const romL=(hs,fm,o)=>Object.assign({t:'l',hs,fm,id:++ROMID,a:.005,d:1,s:1,r:.3,fc:18000,q:.7,kf:0,fe:0,fd:.5,lv:1},o);
const romM=(md,o)=>Object.assign({t:'m',md,a:.001,d:30,s:1,r:.3,fc:18000,q:.7,kf:0,fe:0,fd:.5,lv:1,ks:.5},o);
const romN=(o)=>Object.assign({t:'n',a:.001,d:30,s:1,r:.2,fc:18000,q:.7,kf:0,fe:0,fd:.5,lv:1},o);/* 잡음만(타악기·효과음) */
/* 배음 모양 */
const RH={saw:h=>1/h,sq:h=>h&1?1/h:0,tri:h=>h&1?1/(h*h):0,sin:h=>h===1?1:0,pl:h=>Math.abs(Math.sin(Math.PI*h*.2))/h,
 sat:h=>1/Math.pow(h,.75),rd:h=>(h&1?1:.25)/h,dark:h=>1/(h*h),org:(D)=>{const F=[.5,1.5,1,2,3,4,5,6,8];const m={};D.forEach((d,i)=>{if(d>0){const hh=F[i]*2;m[hh]=(m[hh]||0)+Math.pow(10,(d-8)*3/20);}});return h=>m[h]||0;}};
/* 포먼트 묶음 */
const RF={str:[[450,1.2,6],[1200,1,3],[2900,.9,5]],vla:[[350,1.2,7],[1000,1,3],[2400,1,4]],vc:[[250,1.2,8],[800,1,3],[2000,1,3]],
 brs:[[1100,1.3,8]],tpt:[[1300,1,9],[2700,.8,4]],tbn:[[550,1,8],[1200,1,4]],hrn:[[400,1,8],[900,1,2]],
 aah:[[730,.45,12],[1090,.45,9],[2440,.45,6]],ooh:[[320,.45,12],[870,.45,6],[2240,.45,3]],sax:[[650,1,8],[1800,1,6]],
 obo:[[1100,.6,12],[2800,.7,6]],bsn:[[480,.7,10],[1200,.8,4]],cla:[[1500,1,4]],fl:[[800,1.5,3]],acc:[[1300,1,6],[3000,.8,4]],nas:[[1800,.6,10]]};
/* 보이스 시작: 악기 I = {p:[파셜...], vb:[Hz, 반음, 지연초]} */
function romVI(v,I,o){/* o: n(노트), cut(옥타브 오프셋), ta, td, tr(시간 배율), vsf(벨로시티→TVF), fixN */v.ps=[];const n=v.n;
 for(const P of I.p){const q={P,t:0,ph:Math.random(),ev:0,es:1,fe:0,lp:new SVF(),nz:new SVF(),na:0,lv:P.lv,h:[]};
  const tm=x=>Math.max(.0005,x);q.aI=1/Math.max(1,tm(P.a*o.ta)*SR);q.dc=Math.exp(-6.9078/Math.max(1,tm(P.d*o.td)*SR));q.rc=Math.exp(-6.9078/Math.max(1,tm(P.r*o.tr)*SR));q.fdc=Math.exp(-1/Math.max(1,P.fd*SR));
  const f0=P.fix||mtof(n+(P.oct||0)*12);
  if(P.t==='l'){q.tb=romTbl(P,Math.max(0,Math.min(10,Math.floor((n+(P.oct||0)*12)/12))));}
  if(P.t==='m'){const kd=Math.pow(2,-(n-60)/12*P.ks);for(const[r,a,d]of P.md){const rr=P.B?r*Math.sqrt(1+P.B*r*r):r;if(f0*rr>SR*.45)continue;q.h.push({r:rr,a,ph:Math.random(),c:Math.exp(-1/Math.max(1,d*kd*SR))});}}
  if(P.an){q.na=P.an[0];q.nc=Math.exp(-1/Math.max(1,P.an[1]*SR));q.ng=gtan(P.an[2]*(P.anK?f0/261.6:1));q.nk=1/(P.an[3]||1);}
  q.cut=P.fc*Math.pow(2,P.kf*(n-60)/12+(o.cut||0)+(o.vsf||0)*(v.vel-.75));v.ps.push(q);}}
function romVR(v,k,bend,pm,S){let out=0,alive=false;const rel=v.rel;
 for(const q of v.ps){const P=q.P;q.t++;
  /* TVA */if(rel){q.ev*=q.rc;}else if(q.es===1){q.ev+=q.aI;if(q.ev>=1){q.ev=1;q.es=2;}}else{q.ev=P.s+(q.ev-P.s)*q.dc;}
  if(q.ev<1e-4&&(rel||q.es===2&&P.s<=0&&q.t>SR*.05)){continue;}alive=true;
  q.fe=q.es===1?Math.min(1,q.fe+q.aI*2):q.fe*q.fdc;
  let pe=0;if(P.pe)pe=P.pe[0]*Math.exp(-q.t*ISR/P.pe[1]);
  const f=P.fix?P.fix*Math.pow(2,(pe+bend*.5+pm)/12):mtof(v.cn+(P.oct||0)*12+(P.det||0)/100+pe+bend+pm);
  let x=0;
  if(P.t==='l'){q.ph+=f*ISR;q.ph-=Math.floor(q.ph);const u=q.ph*1024,i=u|0,t=q.tb;x=t[i]+(t[i+1]-t[i])*(u-i);}
  else if(P.t==='m'){for(const h of q.h){h.ph+=f*h.r*ISR;if(h.ph>=1)h.ph-=Math.floor(h.ph);x+=h.a*sn(h.ph);h.a*=h.c;}x*=.45;}
  if(q.na>1e-5){q.nz.run(Math.random()*2-1,q.ng,q.nk);x+=(P.nt===1?q.nz.hp:P.nt===2?q.nz.lp:q.nz.bp)*q.na;q.na*=q.nc;}
  if(P.dr)x=th(x*P.dr)/Math.min(P.dr,2);
  if(P.tr)x*=1-P.tr[1]*.5*(1+Math.sin(2*Math.PI*P.tr[0]*q.t*ISR));
  /* TVF: 2극 저역 */const fc=q.cut*Math.pow(2,P.fe*q.fe);if(fc<SR*.42){q.lp.run(x,gtan(fc),1/P.q);x=q.lp.lp;}
  out+=x*q.ev*q.lv;}
 if(!alive)v.dead=true;return out;}

/* ---------- 효과: 리버브(4선 FDN), 코러스·플랜저(변조 지연), 딜레이 ---------- */
class RomRev{constructor(){const sc=SR/44100;this.L=[1557,1617,1491,1422].map(x=>Math.round(x*sc));this.b=this.L.map(n=>new Float32Array(Math.ceil(n*1.6)+4));this.w=[0,0,0,0];this.lp=[0,0,0,0];
  this.pd=new Float32Array(Math.ceil(SR*.12));this.pw=0;this.ap=[new Float32Array(Math.round(142*sc)),new Float32Array(Math.round(379*sc))];this.aw=[0,0];this.set(1,2,6000,10);}
 set(size,t60,damp,pre){this.n=this.L.map(x=>Math.min(Math.floor(x*size),Math.floor(x*1.6)));this.g=this.n.map(n=>Math.pow(10,-3*n/(Math.max(.05,t60)*SR)));this.da=1-Math.exp(-2*Math.PI*damp*ISR);this.pre=Math.min(this.pd.length-1,Math.round(pre*.001*SR));}
 run(x){const pd=this.pd;pd[this.pw]=x;let i=this.pw-this.pre;if(i<0)i+=pd.length;x=pd[i];this.pw=(this.pw+1)%pd.length;
  for(let j=0;j<2;j++){const a=this.ap[j],w=this.aw[j];const d=a[w];const y=-.6*x+d;a[w]=x+.6*y;this.aw[j]=(w+1)%a.length;x=y;}
  const o=[0,0,0,0];for(let j=0;j<4;j++){const b=this.b[j];let r=this.w[j]-this.n[j];if(r<0)r+=b.length;this.lp[j]+=(b[r]-this.lp[j])*this.da;o[j]=this.lp[j]*this.g[j];}
  const h0=o[0]+o[1],h1=o[0]-o[1],h2=o[2]+o[3],h3=o[2]-o[3];const m=[h0+h2,h1+h3,h0-h2,h1-h3];
  for(let j=0;j<4;j++){const b=this.b[j];b[this.w[j]]=x+m[j]*.5;this.w[j]=(this.w[j]+1)%b.length;}
  return[o[0]+o[2],o[1]+o[3]];}}
class RomCho{constructor(){this.N=1<<Math.ceil(Math.log2(SR*.2));this.bl=new Float32Array(this.N);this.br=new Float32Array(this.N);this.w=0;this.ph=0;this.fl=0;this.fr=0;this.set(8,.4,2,0);}
 set(dms,rate,depth,fb,pan){this.d=dms*.001*SR;this.r=rate;this.dp=depth*.001*SR;this.fb=fb;this.pan=pan||0;}
 rd(b,d){let r=this.w-d;while(r<0)r+=this.N;const i=r|0,f=r-i;return b[i&(this.N-1)]+(b[(i+1)&(this.N-1)]-b[i&(this.N-1)])*f;}
 run(x){this.ph+=this.r*ISR;if(this.ph>=1)this.ph-=1;const m=Math.sin(2*Math.PI*this.ph),m2=Math.sin(2*Math.PI*(this.ph+.25));
  const dl=Math.max(2,this.d+this.dp*m),dr=Math.max(2,this.d+this.dp*m2);const yl=this.rd(this.bl,dl),yr=this.rd(this.br,dr);
  if(this.pan){this.bl[this.w]=x+yr*this.fb;this.br[this.w]=yl*this.fb;}else{this.bl[this.w]=x+yl*this.fb;this.br[this.w]=x+yr*this.fb;}this.w=(this.w+1)&(this.N-1);return[yl,yr];}}
/* 효과 한 대: kind 0 리버브, 1 코러스형, 2 딜레이, 3 익사이터, 4 오버드라이브 */
class RomFx{constructor(){this.rv=new RomRev();this.ch=new RomCho();this.hp=new SVF();this.lpL=new SVF();this.lpR=new SVF();this.kind=-1;this.key='';}
 run(l,r){switch(this.kind){case 0:return this.rv.run((l+r)*.5);case 1:case 2:return this.ch.run((l+r)*.5);
  case 3:{this.hp.run((l+r)*.5,gtan(3000),1.2);const e=th(this.hp.hp*4)*.35;return[e,e];}
  case 4:{const a=th((l+r)*2.5),b=a;this.lpL.run(a,gtan(4500),1);return[this.lpL.lp*.5,this.lpL.lp*.5];}}return[0,0];}}
