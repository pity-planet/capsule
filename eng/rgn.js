/* ===================== 전남광주 27 지역 악기: rgn =====================
   광주 5개 구 + 전남 22개 시·군. 지역마다 그 고장과 이어진 실제 어쿠스틱 악기(또는 소리 나는 물건)를
   물리 모델로 만들고, 현대적인 공간감과 다듬은 소리로 다시 설계했다. 엔진 이름은 'rg_<모델id>' 27개이고
   모두 이 파일의 같은 부품을 쓴다(파라미터 이름표를 지역마다 다르게 붙이려고 엔진을 나눴다).
   부품
   - RgMB 모달 공진기 묶음: 2극 공진기(감쇠 진동) 합. 모드 비율은 아래 표마다 출처를 적었다
   - RgStr 현 도파관: 지연선 + Thiran 분수 지연 + 1차 올패스 분산 + 1극 손실. 손실·분산 필터의 위상 지연을
     기본음에서 계산해서 빼므로 음정이 정확하다(pno 엔진과 같은 방식)
   - RgBow 활 현: STK Bowed(Smith 1986, McIntyre·Schumacher·Woodhouse 마찰 곡선) 구조, 반사 필터 위상 보정
   - 자려 공명(헬름홀츠): 공명기 출력을 포화 비선형으로 되먹여 스스로 울리는 관악기(병, 증기 기적)
   - 리드 흐름: 리드 변위(사인)에서 열린 틈으로 흐르는 공기량(반파 정류 지수)을 구해 펄스 모양 파형을 만들고
     리드 방·몸통 포먼트를 통과(아코디언, 피리, 나각)
   - 공용 후처리: 지역마다 크기·잔향·밝기가 다른 4선 FDN 공간, 광주 5개 구는 프리즘(대역을 나눠 시간·좌우로 펼침)
   근사: 공진기 사이 결합, 비선형 접촉 시간, 몸통 실측 임펄스 응답 대신 소수의 공진 필터 */
const RG2PI=2*Math.PI;
/* 위상 지연: 1차 올패스 (a+z⁻¹)/(1+a·z⁻¹)의 위상(라디안), 1극 저역 통과 (1-b)/(1-b·z⁻¹)의 위상 지연 */
const rgApTh=(a,w)=>w-2*Math.atan(a*Math.sin(w)/(1+a*Math.cos(w)));
const rgLpTh=(b,w)=>Math.atan2(b*Math.sin(w),1-b*Math.cos(w));
const rgLpM=(b,w)=>(1-b)/Math.sqrt(1-2*b*Math.cos(w)+b*b);
function rgThiran(d,w){/* 위상 지연이 d(0.5–1.5표본)가 되는 1차 올패스 계수 */let lo=-.999,hi=.999;for(let i=0;i<40;i++){const c=(lo+hi)/2;if(rgApTh(c,w)/w>d)lo=c;else hi=c;}return(lo+hi)/2;}
/* ---- 모달 공진기 묶음 ---- */
class RgMB{constructor(n,nm){this.nm=nm;this.n=0;this.a1=new Float64Array(n);this.a2=new Float64Array(n);this.g=new Float64Array(n);this.y1=new Float64Array(n);this.y2=new Float64Array(n);this.w=new Float64Array(n);this.t=new Float64Array(n);this.cap=n;}
 add(f,amp,t60){if(this.n>=this.cap||f<20||f>SR*.46||!(amp>0))return -1;const i=this.n++;const w=RG2PI*f*ISR;this.w[i]=w;this.t[i]=t60;const r=Math.exp(-6.9078/(Math.max(.005,t60)*SR));
  /* nm: 공진 필터로 쓸 때(다른 소리를 받아 울림) 공진점 이득을 amp로. 아니면 충격 하나에 진폭 amp */this.g[i]=this.nm?amp*2*(1-r)*Math.sin(w):amp*Math.sin(w);this.set(i,t60);return i;}
 set(i,t60){const r=Math.exp(-6.9078/(Math.max(.005,t60)*SR));this.a1[i]=2*r*Math.cos(this.w[i]);this.a2[i]=-r*r;}
 damp(T){for(let i=0;i<this.n;i++)if(this.t[i]>T){this.t[i]=T;this.set(i,T);}}
 tick(x){let y=0;const a1=this.a1,a2=this.a2,y1=this.y1,y2=this.y2,g=this.g;for(let i=0;i<this.n;i++){const v=a1[i]*y1[i]+a2[i]*y2[i]+x;y2[i]=y1[i];y1[i]=v;y+=v*g[i];}return y;}}
/* 모드 표 [비율, 크기, t60 배율, 맥놀이 Hz]. 맥놀이가 있으면 두 공진기로 나눈다(비대칭으로 갈라진 짝 모드) */
function rgModes(mb,f,tab,t60,tilt,extra){let s=0;for(const m of tab){const fr=f*m[0];if(fr>SR*.46)continue;const a=m[1]*Math.pow(m[0],-(tilt||0));const T=t60*m[2]*(extra?extra(m,fr):1);
  if(m[3]){mb.add(fr-m[3]*.5,a*.5,T);mb.add(fr+m[3]*.5,a*.5,T);}else mb.add(fr,a,T);s+=a;}return s;}
/* ---- 말렛(올린 사인 힘 펄스). 기본음에서 받는 크기가 1이 되도록 맞춘다 ---- */
function rgHit(v,T,f0,nz){const N=Math.max(2,Math.round(T*SR));v.hN=N;v.hI=0;v.hNz=nz||0;let re=0,im=0;const w=RG2PI*f0*ISR;
 let dc=0;for(let i=0;i<N;i++){const x=Math.sin(Math.PI*(i+.5)/N);re+=x*Math.cos(w*i);im+=x*Math.sin(w*i);dc+=x;}/* 부드러운 말렛은 최대 4배까지만 보정(그보다 길면 실제로 작아진다) */v.hG=1/Math.max(Math.hypot(re,im),dc*.25);}
function rgHx(v){if(v.hI>=v.hN)return 0;const i=v.hI++;let x=Math.sin(Math.PI*(i+.5)/v.hN)*v.hG;if(v.hNz)x+=(Math.random()*2-1)*v.hNz*(1-i/v.hN);return x;}
/* ---- 현 도파관 ---- */
class RgStr{constructor(f,t60,b,M,a){M=M||0;a=a||0;this.M=M;this.a=a;this.b=b;const w0=RG2PI*f*ISR;
  this.g=Math.min(.99995,Math.exp(-6.9078/(t60*f))/rgLpM(b,w0));let Dr=SR/f-rgLpTh(b,w0)/w0-(M?M*rgApTh(a,w0)/w0:0);
  const N=Math.max(2,Math.floor(Dr-.5));this.c=rgThiran(Dr-N,w0);this.N=N;this.B=N+Math.ceil(N*.12)+4;this.buf=new Float32Array(this.B);this.w=0;this.ap=new Float64Array(M*2);this.tx=0;this.ty=0;this.ly=0;this.f=f;this.md=0;}
 /* md: 고리 길이를 표본 단위로 늘이거나 줄인다(줄을 누르거나 흔드는 농현). 0이면 정수 읽기 + Thiran으로 정확한 음 */
 tick(x){let r=this.w-this.N;let y;if(this.md){let q=r-this.md;while(q<0)q+=this.B;const i=q|0,fr=q-i;y=this.buf[i%this.B]*(1-fr)+this.buf[(i+1)%this.B]*fr;}else{if(r<0)r+=this.B;y=this.buf[r];}
  const t=this.c*y+this.tx-this.c*this.ty;this.tx=y;this.ty=t;y=t;
  if(this.M){const a=this.a,A=this.ap;for(let m=0;m<this.M;m++){const x1=A[2*m],y1=A[2*m+1];const o=a*y+x1-a*y1;A[2*m]=y;A[2*m+1]=o;y=o;}}
  this.ly=(1-this.b)*y+this.b*this.ly;y=this.ly*this.g;this.buf[this.w]=y+x;this.w++;if(this.w>=this.B)this.w=0;return y;}
 setT60(t60){const w0=RG2PI*this.f*ISR;this.g=Math.min(this.g,Math.exp(-6.9078/(t60*this.f))/rgLpM(this.b,w0));}}
/* ---- 활 현(STK Bowed 구조). 줄을 활 위치에서 목 쪽·브리지 쪽 두 지연으로 나눈다 ---- */
class RgBow{constructor(f,beta,t60,b){const w0=RG2PI*f*ISR;this.b=b;this.g=Math.min(.9995,Math.exp(-6.9078/(t60*f))/rgLpM(b,w0));
  const tot=SR/f-rgLpTh(b,w0)/w0;const nb=Math.max(2,Math.floor(tot*beta));let rest=tot-nb;const nn=Math.max(2,Math.floor(rest-.5));this.c=rgThiran(rest-nn,w0);
  this.nb=nb;this.nn=nn;this.B=new Float32Array(nb);this.Nk=new Float32Array(nn);this.wb=0;this.wn=0;this.lp=0;this.tx=0;this.ty=0;}
 tick(bv,slope){const bo=this.B[this.wb];let no=this.Nk[this.wn];const t=this.c*no+this.tx-this.c*this.ty;this.tx=no;this.ty=t;no=t;
  this.lp=(1-this.b)*bo+this.b*this.lp;const br=-this.lp*this.g,nr=-no;const dv=bv-(br+nr);const tb=Math.min(1,Math.pow(Math.abs(dv*slope)+.75,-4));const nv=dv*tb;
  this.Nk[this.wn]=br+nv;this.B[this.wb]=nr+nv;if(++this.wb>=this.nb)this.wb=0;if(++this.wn>=this.nn)this.wn=0;return bo;}}
/* ---- 포먼트(공진 대역) 필터 묶음 ---- */
function rgForm(list){return list.map(([f,q,g])=>({s:new SVF(),g:gtan(f),k:1/q,a:g}));}
function rgFormRun(F,x){let y=0;for(const o of F){o.s.run(x,o.g,o.k);y+=o.s.bp*o.a;}return y;}
/* ---- 공용 보이스 처리 ---- */
const rgF=(v,p,tr)=>mtof(v.n+(p.tune||0)+(tr||0)+(v.ofs||0));
function rgPan(v,p,f){const pan=cl(Math.log2(f/260)/3,-1,1)*(p.wid??.5);v.pl=Math.cos((pan+1)*Math.PI/4);v.pr=Math.sin((pan+1)*Math.PI/4);}
/* 처음 최대 크기보다 80dB 작아진 채로 80ms가 지나면 끝 */
function rgDone(v,y,minT){const a=Math.abs(y);if(a>v.pk)v.pk=a;if(v.t>SR*(minT||.12)&&a<Math.max(2e-6,v.pk*1e-4)){if(++v.q>SR*.08)v.dead=true;}else v.q=0;}
/* 지속음 엔벨로프: 차오름 a초(1극), 떼면 p.r초 */
function rgEnvI(v,a){v.ev=0;v.ka=1-Math.exp(-1/(Math.max(.002,a)*SR*.3));}
function rgEnv(v,p,keep){if(!v.rel){v.ev+=(1.0001-v.ev)*v.ka;if(v.ev>1)v.ev=1;}else{if(!v.kr)v.kr=Math.exp(-6.9078/(Math.max(.02,p.r??.5)*SR));v.ev*=v.kr;if(v.ev<1e-4){v.ev=0;if(!keep)v.dead=true;}}return v.ev;}
function rgVib(v,rate,depth,delay){v.vph=(v.vph||Math.random())+rate*ISR;const d=depth*Math.min(1,Math.max(0,(v.t*ISR-(delay||0))/.5));return Math.pow(2,Math.sin(v.vph*RG2PI)*d/1200);}
const rgN=()=>Math.random()*2-1;

/* =========================== 지역 정의 ===========================
   각 지역: I(v,p) 초기화, T(v,p,S) 표본 하나, L(v,p) 건반 뗌. room=[크기, 잔향 초, 고역 감쇠, 기본 섞임], g=출력 보정 */
const RGN={};
/* --- 모드 비율표 (출처) ---
   SHELL: 얇은 반구 껍질 굽힘 모드 f_n ∝ n(n²-1)/√(n²+1) (Rayleigh, 찻잔·사발·와인잔의 (n,0) 모드)
   BELL_K: 성덕대왕신종 실측 64, 168, 360, 477Hz(168Hz가 타음). 맥놀이 주기 약 3초·9초(한국음향학회 논문들)
   BAR_TUNED: 조율한 나무 건반(마림바) 1 : 3.9 : 9.2, 알루미늄 비브라폰 1 : 4 : 10 (Rossing, The Science of Percussion Instruments)
   BAR_FREE: 양끝 자유 막대 1 : 2.756 : 5.404 : 8.933 : 13.34 (Euler–Bernoulli), 튜블러 벨은 4·5·6번 모드가 2:3:4라서 타음이 4번 모드의 절반
   TINE: 한끝 고정 막대(오르골 빗살) 1 : 6.267 : 17.55
   PAN: 스틸팬 음 영역 1 : 2 : 3 (조율사가 옥타브와 12도로 맞춘다, Rossing)
   PLATE: 가장자리 자유 원판 (2,0)1 : (0,1)1.73 : (3,0)2.33 : (1,1)3.91 : (4,0)4.11 (징·운판 근사)
   STONE: 두꺼운 돌판(편경류) 1 : 2.09 : 2.79 : 4.0 : 5.3 (두께 보정으로 위 모드가 낮아진 판 근사) */
const RG_SHELL=(()=>{const r=[];const b=2*3/Math.sqrt(5);for(let n=2;n<=7;n++)r.push(n*(n*n-1)/Math.sqrt(n*n+1)/b);return r;})();
const RG_FREE=[1,2.756,5.404,8.933,13.34,18.64];

/* ===== 광주 동구: 유리 하모니카(회전하는 유리 사발을 젖은 손가락으로 문지름). 5·18민주광장 분수와 시계탑, 국립아시아문화전당 =====
   q1 누르는 힘, q2 축 회전, q3 유리 밝기, q4 손톱 톡, q5 프리즘, q6 짝 모드 맥놀이, q7 마찰 잡음, q8 차오름 */
RGN.gj_dong={pz:1,room:[.8,2.6,.35,.32],g:0.13,poly:10,
 I(v,p){const f=rgF(v,p);v.f=f;v.mb=new RgMB(12);const tilt=1.6-p.q3*1.4;rgModes(v.mb,f,[[1,1,1,.35+p.q6*2],[2.32,.42,.55,.8+p.q6*3],[4.25,.2,.35,1.5],[6.63,.09,.25,0]],3.2,tilt);
  v.ph=Math.random();v.sp=Math.random();rgEnvI(v,.04+p.q8*1.6);v.tap=p.q4;rgHit(v,.0012,f,.02);rgPan(v,p,f);v.ns=new SVF();},
 T(v,p,S){const e=rgEnv(v,p,1);const f=v.f*Math.pow(2,S.bend/12);v.ph+=f*ISR;if(v.ph>=1)v.ph-=1;
  /* 붙었다 미끄러짐(stick-slip): 주기마다 미끄럼 펄스. 누르는 힘이 세면 펄스가 날카로워져 위 모드가 깨어난다 */
  const pr=.25+p.q1*.75;const sh=8+pr*30;const x=Math.exp(-sh*v.ph)-1/sh;v.sp+=(.4+p.q2*5)*ISR;
  const rot=1-p.q2*.3*(.5+.5*Math.sin(v.sp*RG2PI));v.ns.run(rgN(),gtan(Math.min(SR*.4,v.f*3.1)),1.2);
  const drv=(x*pr*.04+v.ns.bp*p.q7*.012)*e*rot;let y=v.mb.tick(drv+rgHx(v)*v.tap*.6);y+=v.ns.bp*p.q7*.03*e;
  v.t++;if(v.rel)rgDone(v,y);return y*.7;},
 L(v,p){v.mb.damp(Math.max(.1,p.r));}};
/* ===== 광주 서구: 크리스탈 바셰(젖은 손가락으로 유리 막대를 문지르면 금속 막대와 원뿔이 울린다). 상무지구 유리 빌딩, 김대중컨벤션센터 =====
   q1 문지르는 힘, q2 막대 길이(울림), q3 원뿔 밝기, q4 손 놀림(차오름), q5 프리즘, q6 원뿔 떨림, q7 젖은 손 잡음, q8 놓은 뒤 금속 울림 */
RGN.gj_seo={pz:1,room:[.65,2.2,.25,.3],g:0.55,poly:8,
 I(v,p){const f=rgF(v,p);v.f=f;v.bw=new RgBow(f,.15,1.2+p.q2*3,.12-p.q2*.08);v.F=rgForm([[1150,3,.7],[2600,4,.9*p.q3+.2],[4300,5,.6*p.q3]]);
  /* 놓은 뒤 계속 우는 금속 막대(양끝 자유 막대 모드) */v.mb=new RgMB(6,1);rgModes(v.mb,f,[[1,1,1,.6],[RG_FREE[1],.35,.6,0],[RG_FREE[2],.15,.4,0]],2+p.q8*5,.3);
  rgEnvI(v,.03+p.q4*.9);v.cp=Math.random();v.ns=new SVF();rgPan(v,p,f);},
 T(v,p,S){const e=rgEnv(v,p,1);const bv=(.05+p.q1*.2)*e*(v.rel?0:1);let s=v.bw.tick(bv,2.5+p.q1*1.5);v.cp+=(.4+p.q6*5)*ISR;
  v.ns.run(rgN(),gtan(5200),.8);s+=v.ns.bp*p.q7*.05*e;let y=s*.35+rgFormRun(v.F,s)*.9;const ring=v.mb.tick(y);y=y+ring*(.4+p.q8*.8);
  /* 원뿔의 떨림: 반사판 진동을 진폭 흔들림으로 근사 */y*=1+p.q6*.25*Math.sin(v.cp*RG2PI);v.t++;if(v.rel)rgDone(v,y);return y;},
 L(v,p){}};
/* ===== 광주 남구: 옛 시계 종(튜블러 차임 모드). 양림동 펭귄마을 골목의 옛 물건들, 선교사 사택 =====
   q1 해머 단단함, q2 울림 길이, q3 시계 수(어긋난 둘째 막대), q4 양철 달그락, q5 프리즘, q6 맥놀이, q7 추 흔들림, q8 놋쇠 밝기 */
RGN.gj_nam={pz:1,room:[.5,1.6,.45,.26],g:0.58,poly:10,ref:2,
 I(v,p){const f=rgF(v,p);v.f=f;v.mb=new RgMB(14);/* 타음 = 4번 모드의 절반 */const m4=2*f/RG_FREE[3];
  const tab=RG_FREE.map((r,i)=>[r*m4/f,[.12,.3,.55,1,.75,.45][i],[2.2,1.6,1.3,1,.75,.55][i],i===3?.2+p.q6*1.5:0]);rgModes(v.mb,f,tab,1.2+p.q2*6,.2-p.q8*.6);
  v.cl=p.q3;if(p.q3>.05){v.mb2=new RgMB(6);rgModes(v.mb2,f*Math.pow(2,(8+p.q3*14)/1200),tab.slice(2,5),1+p.q2*5,.2);}
  rgHit(v,.0007+(1-p.q1)*.004,f,.05+p.q4*.3);v.sw=Math.random();rgPan(v,p,f);},
 T(v,p,S){const x=rgHx(v);let y=v.mb.tick(x);if(v.mb2)y+=v.mb2.tick(x)*v.cl*.8;v.sw+=(.5+p.q7*2.5)*ISR;y*=1-p.q7*.35*(.5+.5*Math.sin(v.sw*RG2PI));
  if(v.t<SR*.02)y+=rgN()*p.q4*.2*(1-v.t/(SR*.02));v.t++;rgDone(v,y);return y*.5;},
 L(v,p){v.mb.damp(Math.max(.05,p.r));if(v.mb2)v.mb2.damp(Math.max(.05,p.r));}};
/* ===== 광주 북구: 비브라폰(알루미늄 건반 1:4:10, 모터로 도는 공명관 덮개, 활로 켜기). 광주비엔날레 전시관, 무등산 =====
   q1 말렛, q2 건반 울림, q3 모터 깊이, q4 활, q5 프리즘, q6 모터 빠르기, q7 페달, q8 공명관 */
RGN.gj_buk={pz:1,room:[.7,2,.4,.28],g:1.1,poly:12,
 I(v,p){const f=rgF(v,p);v.f=f;v.mb=new RgMB(6);rgModes(v.mb,f,[[1,1,1,0],[4,.3,.32,0],[10,.1,.15,0]],2.5+p.q2*5,.4-p.q1*.6);
  /* 공명관: 기본음에 맞춘 관이 건반 소리를 받아 길게 울린다. 모터 덮개가 관을 열고 닫는다 */v.tb=new RgMB(1,1);v.tb.add(f,1,1.1+p.q2*2);v.T=2.5+p.q2*5;
  rgHit(v,.0009+(1-p.q1)*.0045,f,.01);v.bw=p.q4;v.bph=Math.random();rgPan(v,p,f);},
 T(v,p,S){let x=rgHx(v);/* 활: 기본음 주기의 마찰 펄스로 건반을 계속 몬다 */if(v.bw>.02&&!v.rel){v.bph+=v.f*ISR;if(v.bph>=1)v.bph-=1;const ramp=Math.min(1,v.t/(SR*(.15+p.q4*.6)));x+=(Math.exp(-14*v.bph)-1/14)*v.bw*.0012/v.T*ramp;}
  const bar=v.mb.tick(x);const tube=v.tb.tick(bar);const open=1-p.q3*(.5+.5*Math.sin((S.rgMot||0)*RG2PI));let y=bar*.55+tube*(.25+p.q8*1.1)*open;v.t++;rgDone(v,y,.3);return y*.6;},
 L(v,p){if(p.q7<.5){const T=Math.max(.06,p.r);v.mb.damp(T);v.tb.damp(T);}v.bw=0;}};
/* ===== 광주 광산구: 불어서 우는 유리병(헬름홀츠 공명기 자려 진동). 광주송정역, 광주공항 =====
   q1 입김, q2 분사 이득(가장자리 소리), q3 바람 잡음, q4 떨림, q5 프리즘, q6 유리 두께(공명 Q), q7 펄럭임, q8 옥타브 병 */
RGN.gj_gwangsan={pz:1,room:[.6,1.8,.4,.3],g:1.2,poly:8,
 I(v,p){const f=rgF(v,p);v.f=f;v.res=new SVF();v.nz=new SVF();v.y=0;rgEnvI(v,.03+(1-p.q1)*.35);v.wob=Math.random();v.r3=new SVF();rgPan(v,p,f);},
 T(v,p,S){const e=rgEnv(v,p);const f=v.f*Math.pow(2,S.bend/12)*rgVib(v,4.5+p.q4*2,p.q4*12,.3);v.wob+=ISR*(.3+p.q7*2);
  /* 입김(공기 분사)이 병목의 출렁임을 비선형으로 되먹인다. 고리 이득이 1을 넘으면 스스로 운다 */
  const br=e*(.55+p.q1*.6)*(1+p.q7*.12*Math.sin(v.wob*RG2PI));v.nz.run(rgN(),gtan(Math.min(SR*.4,f*(2+p.q3*6))),.9);
  const jet=th(v.y*(3.2+p.q2*4))*br+v.nz.bp*br*(.04+p.q3*.3);const k=1/(40+p.q6*120);v.res.run(jet,gtan(f),k);v.y=v.res.bp*k*1.9;
  let y=v.y*.5+v.nz.bp*br*(.02+p.q3*.18);if(p.q8>.02){const k3=1/(20+p.q6*40);v.r3.run(jet,gtan(f*2),k3);y+=v.r3.bp*k3*p.q8*.8;}
  v.t++;return y*.55;},
 L(v,p){}};

/* ===== 목포: 아코디언(프리 리드, 뮤제트 세 줄, 16' 낮은 리드)과 부표 종. 유달산, 목포대교, 해상케이블카 =====
   q1 부표 종, q2 뮤제트 어긋남, q3 리드 밝기, q4 풀무 흔들기, q5 차오름, q6 풀무 압력, q7 바람 잡음, q8 낮은 리드 */
RGN.mokpo={room:[.55,1.4,.5,.22],g:.8,poly:8,
 I(v,p){const f=rgF(v,p);v.f=f;v.ph=[Math.random(),Math.random(),Math.random(),Math.random()];const c=p.q2*28;v.dt=[0,c,-c];v.F=rgForm([[620,1.6,.9],[1350,2.2,.6],[2900,3,.35*p.q3+.1]]);
  v.lp=new SVF();rgEnvI(v,.015+p.q5*.4);v.bs=Math.random();v.ns=new SVF();
  /* 부표 종(종 부분음: hum .5, prime 1, tierce 1.2, quint 1.5, nominal 2) */v.bell=p.q1;if(p.q1>.02){v.mb=new RgMB(10);rgModes(v.mb,f*2,[[.5,.5,1.6,.3],[1,.8,1,.5],[1.2,.6,.8,0],[1.5,.35,.6,0],[2,.55,.45,0],[2.5,.2,.3,0]],2.5+p.q1*2,0);rgHit(v,.0016,f*2,.01);}
  rgPan(v,p,f);},
 T(v,p,S){const e=rgEnv(v,p,!!v.mb);v.bs+=(1.5+p.q4*5)*ISR;const shake=1+p.q4*.45*Math.sin(v.bs*RG2PI);/* 벨로즈 셰이크 */
  const pr=e*shake*(.6+p.q6*.6);const fb=v.f*Math.pow(2,S.bend/12);let s=0;const op=.25+.25*(1-p.q6);
  for(let i=0;i<4;i++){if(i===1&&p.q2<.01)i=3;if(i===3&&p.q8<.01)break;const f=i===3?fb*.5:fb*Math.pow(2,v.dt[i]/1200);v.ph[i]+=f*ISR;if(v.ph[i]>=1)v.ph[i]-=1;const z=Math.sin(v.ph[i]*RG2PI)+.18*Math.sin(v.ph[i]*2*RG2PI+.4);
   /* 리드가 틈을 열면 공기가 흐른다: 열린 넓이의 1.5제곱(베르누이) */const u=Math.max(0,z-op*(1-pr));s+=u*Math.sqrt(u)*(i===3?p.q8*.9:i?.7:1);}
  s-=.3;v.lp.run(s,gtan(Math.min(SR*.42,fb*(3+p.q3*14)*(.5+pr))),.8);let y=v.lp.lp*.5+rgFormRun(v.F,v.lp.lp)*.6;v.ns.run(rgN(),gtan(1800),.7);y+=v.ns.bp*p.q7*.25;y*=pr;
  if(v.mb){y+=v.mb.tick(rgHx(v))*v.bell*.55;}v.t++;if(v.rel&&v.mb&&v.ev<1e-3)rgDone(v,y);return y*.6;},
 L(v,p){if(v.mb)v.mb.damp(Math.max(.3,p.r*3));}};
/* ===== 여수: 스틸팬(음 영역 1:2:3 조율, 이웃 음 영역의 공명). 밤바다, 돌산대교, 오동도, 엑스포 빅오 =====
   q1 채 단단함, q2 울림 길이, q3 옥타브·12도 배음, q4 눌림(피치 흔들), q5 밝기, q6 맥놀이, q7 이웃 음 공명, q8 반짝임 */
RGN.yeosu={room:[.75,2.2,.3,.3],g:1.05,poly:12,
 I(v,p){const f=rgF(v,p);v.f=f;v.mb=new RgMB(10);rgModes(v.mb,f,[[1,1,1,0],[2,.55+p.q3*.4,.7,.6+p.q6*3],[3,.25+p.q3*.3,.45,0],[4,.08,.3,0]],.9+p.q2*3.5,.3-p.q5*.5);
  if(p.q7>.05)v.mb.add(f*Math.pow(2,7/12),.08*p.q7,1);rgHit(v,.0006+(1-p.q1)*.0028,f,.02*p.q1);v.dip=p.q4*30;rgPan(v,p,f);v.sh=0;},
 T(v,p,S){const x=rgHx(v);let y=v.mb.tick(x);/* 맞은 순간 음 영역이 눌렸다 돌아옴: 짧은 링 변조로 근사 */
  if(v.dip>0&&v.t<SR*.06){const k=1-v.t/(SR*.06);y*=1-k*k*v.dip*.004*Math.sin(v.t*ISR*RG2PI*v.f*.5);}
  v.sh+=ISR*(.8+p.q8*5);y*=1+p.q8*.2*Math.sin(v.sh*RG2PI);v.t++;rgDone(v,y);return y*.55;},
 L(v,p){v.mb.damp(Math.max(.06,p.r));}};
/* ===== 순천: 피리(갈대로 만든 겹서, 원통관, 시김새). 순천만 갈대밭, 흑두루미 =====
   q1 숨 압력, q2 밝기, q3 서 잡음, q4 농음(떨림), q5 차오름, q6 서 떨림(버즈), q7 시김새(밀어 올림), q8 두 대 */
RGN.suncheon={room:[.45,1.3,.5,.2],g:1.0,poly:6,
 I(v,p){const f=rgF(v,p);v.f=f;v.ph=Math.random();v.ph2=Math.random();v.F=rgForm([[900,2.2,1],[1850,3,.9],[3200,4,.5*p.q3+.25]]);v.lp=new SVF();v.nz=new SVF();rgEnvI(v,.02+p.q5*.4);
  v.sc=-(p.q7*90);rgPan(v,p,f);},
 T(v,p,S){const e=rgEnv(v,p);const tt=v.t*ISR;const scoop=v.sc*Math.exp(-tt/(.08+p.q7*.15));const vib=rgVib(v,5.2+p.q4*1.5,p.q4*45,.25);
  const f=v.f*Math.pow(2,(scoop/100+S.bend)/12)*vib;v.ph+=f*ISR;if(v.ph>=1)v.ph-=1;const pr=e*(.55+p.q1*.65);
  /* 겹서: 압력이 셀수록 서가 오래 닫혀 펄스가 좁아지고 밝아진다 */
  const z=Math.sin(v.ph*RG2PI)+.25*Math.sin(v.ph*2*RG2PI);const open=Math.max(0,z+.9-pr*1.1);let s=open*open-.35;
  if(p.q8>.02){v.ph2+=f*1.0045*ISR;if(v.ph2>=1)v.ph2-=1;const z2=Math.sin(v.ph2*RG2PI)+.25*Math.sin(v.ph2*2*RG2PI);const o2=Math.max(0,z2+.9-pr*1.1);s+=(o2*o2-.35)*p.q8*.55;}
  v.lp.run(s,gtan(Math.min(SR*.42,f*(3+p.q2*12)*(.4+pr))),1);v.nz.run(rgN(),gtan(2500),.8);
  let y=v.lp.lp*.2+rgFormRun(v.F,v.lp.lp)*1.3+v.nz.bp*p.q3*.12*pr;if(p.q6>.02)y+=p.q6*.25*th(v.lp.lp*6)*pr;
  v.t++;return y*pr*.55;},
 L(v,p){}};
/* ===== 나주: 에올리언 하프(바람이 줄을 스쳐 생기는 소용돌이가 배음을 고른다). 빛가람 송전선, 배 과수원 =====
   q1 풍속(고르는 배음), q2 줄 울림, q3 소용돌이 고르기(Q), q4 돌풍, q5 차오름, q6 울림통, q7 줄 수, q8 바닥 울림(기본음) */
RGN.naju={room:[.85,3,.3,.34],g:1.3,poly:8,
 I(v,p){const f=rgF(v,p);v.f=f;v.s=new RgStr(f,2.5+p.q2*4,.08,0,0);if(p.q7>.03)v.s2=new RgStr(f*1.0018,2+p.q2*4,.05,0,0);v.bp=new SVF();v.bp2=new SVF();rgEnvI(v,.12+p.q5*1.6);v.gs=Math.random()*10;v.F=rgForm([[420,1.5,.5],[980,2,.3]]);v.lf=new SVF();rgPan(v,p,f);},
 T(v,p,S){const e=rgEnv(v,p,1);v.gs+=ISR*(.15+p.q4*1.2);const gust=.6+.4*Math.sin(v.gs*1.7)*Math.sin(v.gs*.63+1);
  /* 소용돌이 주파수 = 스트로할 수 × 풍속 / 굵기. 바람 노브가 고르는 배음(1–9) 근처를 잡음으로 민다 */
  const h=1+p.q1*8+Math.sin(v.gs*.4)*p.q4*1.2;v.bp.run(rgN(),gtan(Math.min(SR*.42,v.f*h)),1/(4+p.q3*30));
  const w=e*gust*(.007+.004*p.q1)*(v.rel?0:1);v.lf.run(rgN(),gtan(v.f),.3);let x=v.bp.bp*w+v.lf.bp*w*(.05+p.q8*.6);if(v.t<40)x+=Math.sin(Math.PI*v.t/40)*v.s.N*.0003*(1-p.q5*.7);/* 첫 바람이 줄을 한 번 밀어 줄의 고유 진동을 세운다 */
  let y=v.s.tick(x);if(v.s2){v.bp2.run(rgN(),gtan(Math.min(SR*.42,v.f*(h*1.5+1))),1/(4+p.q3*30));y+=v.s2.tick(v.bp2.bp*w*p.q7)*.9;}y=y+rgFormRun(v.F,y)*p.q6*1.2;v.t++;if(v.rel)rgDone(v,y);return y*2.2;},
 L(v,p){v.s.setT60(Math.max(.1,p.r*2));if(v.s2)v.s2.setT60(Math.max(.1,p.r*2));}};
/* ===== 광양: 뮤지컬 소(활로 켜는 휘어진 강철 톱). 광양제철소, 매화마을, 이순신대교 =====
   q1 활 압력, q2 휨(둘째 배음), q3 강판 부분음, q4 손 떨림, q5 차오름, gl 미끄러짐, q7 활 잡음, q8 강판 울림 */
RGN.gwangyang={room:[.9,3.2,.35,.32],g:1.4,poly:4,
 I(v,p){const f=rgF(v,p);v.f=f;v.mb=new RgMB(6,1);rgModes(v.mb,f,[[1,1,1,0],[2.03,.3+p.q3,.5,0],[3.1,.1+p.q3*.5,.3,0]],2.5,0);v.ph=Math.random();rgEnvI(v,.08+p.q5*1.2);v.ns=new SVF();rgPan(v,p,f);},
 T(v,p,S){const e=rgEnv(v,p);const vib=rgVib(v,5+p.q4*2.5,8+p.q4*40,.2);const f=v.f*Math.pow(2,(v.cn-v.n)/12+S.bend/12)*vib;
  v.ph+=f*ISR;if(v.ph>=1)v.ph-=1;/* 활이 톱날을 미는 마찰: 톱을 휜 모양이 고른 한 모드만 크게 울려 거의 순수한 소리가 된다 */
  const d=Math.sin(v.ph*RG2PI)+(p.q2*.3)*Math.sin(v.ph*2*RG2PI)+p.q3*.08*Math.sin(v.ph*3*RG2PI);v.ns.run(rgN(),gtan(Math.min(SR*.4,f*4)),1.4);
  const s=d*(.4+p.q1*.6)+v.ns.bp*p.q7*.12;let y=s*e*.32+v.mb.tick(s*e)*(.05+p.q8*.4);v.t++;return y*.9;},
 L(v,p){}};
/* ===== 담양: 대나무 마림바(조율한 대 건반 1:3.9:9.2 + 대통 공명관). 죽녹원 대숲, 메타세쿼이아 길 =====
   q1 말렛, q2 울림 길이, q3 대통 공명, q4 마디 두드림, q5 밝기, q6 쌍대 어긋남, q7 굴림(트레몰로), q8 굵은 대통(옥타브 아래) */
RGN.damyang={room:[.5,1.2,.55,.22],g:1.15,poly:12,
 I(v,p){const f=rgF(v,p);v.f=f;v.mb=new RgMB(8);const t=(.35+p.q2*1.6)*Math.pow(262/f,.35);rgModes(v.mb,f,[[1,1,1,0],[3.92,.42,.35,0],[9.2,.16,.18,0],[2.1,.05+p.q4*.15,.3,0]],t,.5-p.q5*.9);
  v.tb=new RgMB(3,1);v.tb.add(f,1,t*1.6+.2);v.tb.add(f*3.02,.2,t*.6);if(p.q8>.02)v.tb.add(f*.5,p.q8*1.2,t*1.2+.2);rgHit(v,.0012+(1-p.q1)*.004,f,.03+p.q4*.12);v.det=p.q6;
  if(p.q6>.03){v.mb2=new RgMB(3);rgModes(v.mb2,f*Math.pow(2,p.q6*14/1200),[[1,1,1,0],[3.92,.3,.35,0]],t,.4);}v.ri=0;v.rr=SR/(6+p.q7*14);rgPan(v,p,f);},
 T(v,p,S){if(p.q7>.05&&!v.rel&&++v.ri>=v.rr){v.ri=0;rgHit(v,.0012+(1-p.q1)*.004,v.f,.03);v.hG*=.55+.2*Math.random();}
  const x=rgHx(v);let bar=v.mb.tick(x);if(v.mb2)bar+=v.mb2.tick(x)*v.det*.7;const tube=v.tb.tick(bar);let y=bar*.6+tube*(.15+p.q3*1.3);
  if(v.t<SR*.01)y+=rgN()*p.q4*.12*(1-v.t/(SR*.01));v.t++;rgDone(v,y);return y*.6;},
 L(v,p){const T=Math.max(.05,p.r);v.mb.damp(T);v.tb.damp(T);if(v.mb2)v.mb2.damp(T);}};
/* ===== 곡성: 증기 기적과 칼리오페(증기로 부는 관, 여러 관이 함께 우는 화음 기적). 섬진강 기차마을, 장미공원 =====
   q1 증기 압력, q2 관 밝기, q3 증기 잡음, q4 흔들림, q5 차오름, q6 칙(첫소리), q7 화음 관, q8 밸브(밀어 올림) */
RGN.gokseong={room:[.95,2.8,.4,.3],g:0.8,poly:6,
 I(v,p){const f=rgF(v,p);v.f=f;const ch=p.q7>.05?[0,4,7]:[0];v.P=ch.map((st,i)=>({f:f*Math.pow(2,st/12),r:new SVF(),y:0,a:i?p.q7*.55:1}));v.nz=new SVF();v.lp=new SVF();rgEnvI(v,.01+p.q5*.5);rgPan(v,p,f);},
 T(v,p,S){const e=rgEnv(v,p);const tt=v.t*ISR;let y=0;const pr=e*(.6+p.q1*.5);const sc=Math.pow(2,-p.q8*1.2*Math.exp(-tt/.12)/12);const drift=(1+p.q4*.004*Math.sin(tt*5.3+v.f))*sc;
  v.nz.run(rgN(),gtan(3200),.6);const steam=v.nz.bp;
  for(const P of v.P){const f=P.f*drift*Math.pow(2,S.bend/12);const jet=th(P.y*(3+p.q2*5))*pr+steam*pr*(.1+p.q3*.4);const k=1/(30+30*(1-p.q3));P.r.run(jet,gtan(f),k);P.y=P.r.bp*k*1.8;
   /* 관의 날카로운 배음: 분사 신호(비선형이라 정확히 정수배) */y+=(P.y*.5+jet*(.08+p.q2*.25))*P.a;}
  if(tt<.05)y+=steam*(1-tt/.05)*.8*p.q6;y+=steam*pr*p.q3*.12;v.lp.run(y,gtan(Math.min(SR*.42,v.f*(4+p.q2*10))),.7);
  v.t++;return v.lp.lp*.5;},
 L(v,p){}};
/* ===== 구례: 범종(성덕대왕신종 실측 비율, 짝 모드 맥놀이, 처마 풍경). 화엄사, 지리산, 산수유 =====
   q1 당목 무게(부드러움), q2 여운 길이, q3 낮은 울림(hum), q4 쿵(땅 울림), q5 밝기, q6 맥놀이 빠르기, q7 치는 자리, q8 풍경 */
RGN.gurye={room:[1,4,.5,.34],g:0.42,poly:6,
 I(v,p){const f=rgF(v,p);v.f=f;v.mb=new RgMB(16);const T=4+p.q2*12;const bt=.1+p.q6*.9;const up=p.q7;
  rgModes(v.mb,f,[[64/168,.7+p.q3*.6,1.6,.33*bt*3],[1,1,1,.11*bt*3],[360/168,.5+up*.4,.55,.6*bt],[477/168,.38+up*.4,.42,.9*bt],[3.9,.16+up*.2,.25,0],[5.1,.08+up*.15,.18,0]],T,.3-p.q5*.5);
  /* 당목(통나무)이 닿는 시간: 부드럽고 길다 */rgHit(v,.004+p.q1*.012,f,.004);v.th=p.q4;v.pg=[];rgPan(v,p,f);},
 T(v,p,S){let y=v.mb.tick(rgHx(v));if(v.t<SR*.08)y+=Math.sin(v.t*ISR*RG2PI*v.f*64/168*.5)*Math.exp(-v.t*ISR*40)*v.th*.4;
  /* 풍경: 처마 끝 작은 종이 바람에 가끔 운다 */if(p.q8>.02&&Math.random()<p.q8*1.5*ISR){v.pg.push({t:0,f:v.f*(4+Math.floor(Math.random()*3)),ph:0});}
  for(let i=v.pg.length-1;i>=0;i--){const g=v.pg[i];g.ph+=g.f*ISR;y+=Math.sin(g.ph*RG2PI)*Math.exp(-g.t*ISR*3)*.05*p.q8;if(++g.t>SR*2)v.pg.splice(i,1);}
  v.t++;rgDone(v,y,.5);return y*.5;},
 L(v,p){v.mb.damp(Math.max(.2,p.r));}};
/* ===== 고흥: 스프링 드럼(분산이 큰 코일 스프링 도파관 + 북 가죽). 나로우주센터 =====
   q1 치는 힘, q2 울림, q3 코일(분산), q4 밝기, q5 점화 잡음, q6 북 가죽, q7 둘째 스프링, q8 땅 울림 */
RGN.goheung={room:[.9,2.6,.3,.3],g:1.75,poly:6,
 I(v,p){const f=rgF(v,p);v.f=f;const M=6+Math.round(p.q3*10);v.s=new RgStr(f,1.2+p.q2*4,.05+(1-p.q4)*.3,M,-.55-p.q3*.3);if(p.q7>.03)v.s2=new RgStr(f*1.004,1+p.q2*3,.08+(1-p.q4)*.3,M,-.5-p.q3*.3);
  v.mb=new RgMB(4);rgModes(v.mb,f*.5,[[1,1,1,0],[1.59,.6,.7,0],[2.14,.4,.5,0]],.25+p.q6*.6,0);rgHit(v,.0008+(1-p.q1)*.003,f,.05+p.q5*.6);v.dr=p.q6;rgPan(v,p,f);},
 T(v,p,S){const x=rgHx(v);const head=v.mb.tick(x);let y=v.s.tick(x*.6+head*.01);if(v.s2)y+=v.s2.tick(x*.6)*p.q7*.8;y+=head*v.dr*.3;
  if(p.q8>.02&&v.t<SR*.4)y+=Math.sin(v.t*ISR*RG2PI*45)*Math.exp(-v.t*ISR*9)*p.q8*.35;v.t++;rgDone(v,y);return y*.6;},
 L(v,p){v.s.setT60(Math.max(.1,p.r));if(v.s2)v.s2.setT60(Math.max(.1,p.r));}};
/* ===== 보성: 찻잔 종(얇은 도자기 잔의 껍질 모드, 찻물 높이). 녹차밭 계단, 편백 =====
   q1 젓가락 단단함, q2 울림, q3 찻물, q4 김(증기), q5 유약 밝기, q6 맥놀이, q7 잔 수, q8 안개 */
RGN.boseong={room:[.4,1.1,.4,.22],g:1.1,poly:12,tr:12,
 I(v,p){const f=rgF(v,p,12);v.f=f;v.mb=new RgMB(14);const tea=p.q3;/* 찻물: 위 모드가 더 낮아지고 더 빨리 준다 */
  const tab=RG_SHELL.slice(0,5).map((r,i)=>[i?r*(1-tea*.05*i):1,[1,.6,.35,.2,.1][i],[1,.55,.4,.3,.22][i]*(1-tea*.5*(i>0)),i<2?.4+p.q6*3:0]);const T=(.6+p.q2*2.2)*Math.pow(523/f,.3)*(1-tea*.4);
  rgModes(v.mb,f,tab,T,.2-p.q5*.5);if(p.q7>.03)rgModes(v.mb,f*Math.pow(2,(6+p.q7*16)/1200),tab.slice(0,2).map(m=>[m[0],m[1]*p.q7*.8,m[2],0]),T,0);
  rgHit(v,.00035+(1-p.q1)*.0018,f,.06*p.q1+.01);rgPan(v,p,f);v.stm=new SVF();v.mi=new SVF();},
 T(v,p,S){let y=v.mb.tick(rgHx(v));if(p.q4>.02&&!v.rel){v.stm.run(rgN(),gtan(Math.min(SR*.4,v.f*1.5)),.15);y+=v.stm.bp*p.q4*.004*Math.max(0,1-v.t/(SR*1.2));}
  if(p.q8>.02&&v.t<SR*1.5){v.mi.run(rgN(),gtan(900),.5);y+=v.mi.bp*p.q8*.015*Math.sin(Math.PI*v.t/(SR*1.5));}v.t++;rgDone(v,y);return y*.55;},
 L(v,p){v.mb.damp(Math.max(.05,p.r));}};
/* ===== 화순: 고인돌 편경(두꺼운 돌판, 빨리 사라지는 위 모드). 화순 고인돌 유적 =====
   q1 단단함, q2 울림, q3 바위 몸통, q4 돌 가루, q5 밝기, q6 맥놀이, q7 돌 수, q8 낮은 돌 */
RGN.hwasun={room:[.6,1.5,.6,.22],g:0.49,poly:10,
 I(v,p){const f=rgF(v,p);v.f=f;v.mb=new RgMB(14);const T=.6+p.q2*2.4;const tab=[[1,1,1,.2+p.q6],[2.09,.45,.5,0],[2.79,.35,.4,0],[4,.18,.25,0],[5.3,.1,.18,0]];rgModes(v.mb,f,tab,T,.4-p.q5*.7);
  if(p.q7>.03)rgModes(v.mb,f*Math.pow(2,(10+p.q7*25)/1200),tab.slice(0,3).map(m=>[m[0],m[1]*p.q7*.6,m[2],0]),T,.4);if(p.q8>.02)v.mb.add(f*.5,p.q8*.8,T*1.2);
  rgHit(v,.0015+(1-p.q1)*.005,f,.08+p.q4*.25);v.lp=new SVF();rgPan(v,p,f);},
 T(v,p,S){let y=v.mb.tick(rgHx(v));if(v.t<SR*.03){v.lp.run(rgN(),gtan(1800+p.q4*3000),.7);y+=v.lp.bp*p.q4*.18*(1-v.t/(SR*.03));}
  if(p.q3>.02&&v.t<SR*.3)y+=Math.sin(v.t*ISR*RG2PI*v.f*.5)*Math.exp(-v.t*ISR*12)*p.q3*.25;v.t++;rgDone(v,y);return y*.55;},
 L(v,p){v.mb.damp(Math.max(.05,p.r));}};
/* ===== 장흥: 오르골(한끝 고정 강철 빗살 1:6.27:17.55, 핀이 튕김). 정남진 전망대와 나침반 =====
   q1 핀 단단함, q2 울림, q3 상자 울림, q4 핀 똑딱, q5 빗살 배음, q6 짝 빗살, q7 태엽 흔들림, q8 계속 울림 */
RGN.jangheung={room:[.35,1,.35,.2],g:1.1,poly:14,tr:12,
 I(v,p){const f=rgF(v,p,12);v.f=f;v.mb=new RgMB(8);const T=(1+p.q2*3)*Math.pow(523/f,.45);rgModes(v.mb,f,[[1,1,1,0],[6.267,.28+p.q5*.3,.25,0],[17.55,.08+p.q5*.1,.1,0]],T,0);
  if(p.q6>.02)rgModes(v.mb,f*Math.pow(2,(2+p.q6*10)/1200),[[1,p.q6*.8,1,0]],T,0);
  v.box=new RgMB(2,1);v.box.add(420,1,.08);v.box.add(1150,.6,.05);rgHit(v,.0002+(1-p.q1)*.0012,f,.15*p.q4+.02);v.wb=Math.random();rgPan(v,p,f);},
 T(v,p,S){const x=rgHx(v);let y=v.mb.tick(x);y+=v.box.tick(y)*(.2+p.q3*1.2);v.wb+=ISR*(.3+p.q7*.7);y*=1-p.q7*.25*(.5+.5*Math.sin(v.wb*RG2PI));v.t++;rgDone(v,y);return y*.5;},
 L(v,p){if(p.q8<.5)v.mb.damp(Math.max(.05,p.r));}};
/* ===== 강진: 청자 사발(두꺼운 도자기 껍질 모드, 짝 모드 맥놀이, 문지르기). 고려청자 가마, 상감 학 무늬 =====
   q1 말렛, q2 울림, q3 두께, q4 빙렬(금 소리), q5 유약 밝기, q6 맥놀이, q7 문지르기, q8 위 옥타브 사발 */
RGN.gangjin={room:[.7,2.4,.45,.28],g:1,poly:10,
 I(v,p){const f=rgF(v,p);v.f=f;v.mb=new RgMB(16);const thick=p.q3;/* 두꺼울수록 껍질 모드 간격이 좁아진다(판 쪽으로) */
  const tab=RG_SHELL.slice(0,6).map((r,i)=>[i?Math.pow(r,1-thick*.22):1,[1,.7,.45,.3,.18,.1][i],[1,.6,.45,.32,.24,.18][i],[.5,1.1,1.8,2.6,0,0][i]*(.3+p.q6*2)]);
  const T=2+p.q2*6;v.T=T;rgModes(v.mb,f,tab,T,.1-p.q5*.5);if(p.q8>.02)rgModes(v.mb,f*2.003,tab.slice(0,3).map(m=>[m[0],m[1]*p.q8*.6,m[2]*.7,m[3]]),T,.2);
  rgHit(v,.0012+(1-p.q1)*.004,f,.01);v.ck=p.q4;v.rb=Math.random();rgPan(v,p,f);},
 T(v,p,S){let x=rgHx(v);/* 문지르기: 사발 가장자리를 나무 막대로 돌리며 기본 모드를 계속 민다(싱잉볼처럼) */if(p.q7>.02&&!v.rel){v.rb+=v.f*ISR;if(v.rb>=1)v.rb-=1;x+=(Math.exp(-10*v.rb)-.1)*p.q7*.0012/v.T*Math.min(1,v.t/(SR*.8));}
  let y=v.mb.tick(x);if(v.ck>.02&&Math.random()<v.ck*.0008)y+=rgN()*.05*v.ck*Math.exp(-v.t*ISR*.8);v.t++;rgDone(v,y,.3);return y*.5;},
 L(v,p){v.mb.damp(Math.max(.1,p.r));}};
/* ===== 해남: 거문고(술대로 내리치는 줄, 대모 치는 소리, 괘 버즈, 농현·퇴성). 윤선도가 거문고를 노래한 증반금, 땅끝 =====
   q1 술대 세기, q2 울림, q3 치는 자리, q4 대모 소리, q5 농현, q6 괘 버즈, q7 퇴성(흘려 내림), q8 청현(높은 개방현) */
RGN.haenam={room:[.6,1.7,.55,.24],g:.8,poly:6,tr:-12,
 I(v,p){const f=rgF(v,p,-12);v.f=f;v.s=new RgStr(f,2+p.q2*5,.25-p.q1*.15,2,-.2);v.F=rgForm([[180,1.4,.8],[390,2,.5],[820,3,.3]]);
  rgHit(v,.0006+(1-p.q1)*.002,f,.15);v.bz=p.q6;v.daes=p.q4;v.bd=Math.max(1,Math.round(v.s.N*(.08+p.q3*.15)));v.eb=new Float32Array(v.bd+1);v.ew=0;v.nl=new SVF();
  if(p.q8>.03){v.s2=new RgStr(f*4,1.5+p.q2*2,.3,0,0);}rgPan(v,p,f);},
 T(v,p,S){let x=rgHx(v);const tt=v.t*ISR;if(p.q5>.02||p.q7>.02){const c=p.q5*35*Math.sin(tt*RG2PI*4.6)*Math.min(1,Math.max(0,(tt-.2)/.4))-p.q7*150*Math.min(1,Math.max(0,(tt-.15)/.5));v.s.md=v.s.N*(Math.pow(2,-c/1200)-1);}
  const e=x-v.eb[v.ew];v.eb[v.ew]=x;v.ew=(v.ew+1)%v.eb.length;let y=v.s.tick(e*v.s.N*.03);
  if(v.bz>.02)y+=v.bz*.4*(th(y*8)/8-y*.12);y=y*.6+rgFormRun(v.F,y)*.7;if(v.s2)y+=v.s2.tick(e*v.s2.N*.03*p.q8)*.5;
  if(v.t<SR*.03){v.nl.run(rgN(),gtan(900),.9);y+=v.nl.bp*v.daes*.6*(1-v.t/(SR*.03));}v.t++;rgDone(v,y);return y*.7;},
 L(v,p){v.s.setT60(Math.max(.05,p.r));if(v.s2)v.s2.setT60(Math.max(.05,p.r));}};
/* ===== 영암: 가야금(명주실, 오동나무 공명판, 농현·추성, 공명하는 다른 줄). 김창조 가야금산조의 고장, 월출산 구름다리 =====
   q1 손끝 세기, q2 울림, q3 뜯는 자리, q4 공명판, q5 농현, q6 명주실 잡음, q7 추성(밀어 올림), q8 다른 줄 공명 */
RGN.yeongam={room:[.55,1.6,.5,.24],g:4.2,poly:10,
 I(v,p){const f=rgF(v,p);v.f=f;v.s=new RgStr(f,1.6+p.q2*4,.35-p.q1*.2,0,0);v.F=rgForm([[230,1.6,.7],[480,2.2,.4],[1100,3,.2]]);rgHit(v,.0015+(1-p.q1)*.003,f,.02+p.q6*.1);
  v.bd=Math.max(1,Math.round(v.s.N*(.1+p.q3*.25)));v.eb=new Float32Array(v.bd+1);v.ew=0;if(p.q8>.03)v.sy=[new RgStr(f*1.5,2.5,.3,0,0),new RgStr(f*2,2.5,.3,0,0)];rgPan(v,p,f);},
 T(v,p,S){let x=rgHx(v);const e=x-v.eb[v.ew];v.eb[v.ew]=x;v.ew=(v.ew+1)%v.eb.length;const tt=v.t*ISR;
  if(p.q5>.02||p.q7>.02){/* 농현: 친 뒤 흔들기(최대 ±40센트), 추성: 밀어 올리기(최대 +1음) */const c=p.q5*40*Math.sin(tt*RG2PI*5.2)*Math.min(1,Math.max(0,(tt-.15)/.35))+p.q7*200*Math.min(1,Math.max(0,(tt-.1)/.3));v.s.md=v.s.N*(Math.pow(2,-c/1200)-1);}
  let y=v.s.tick(e*v.s.N*.03);if(v.sy){const d=y*.02*p.q8;y+=(v.sy[0].tick(d)+v.sy[1].tick(d))*.8;}y=y*.55+rgFormRun(v.F,y)*(.3+p.q4*1.2);v.t++;rgDone(v,y);return y*.7;},
 L(v,p){v.s.setT60(Math.max(.05,p.r));}};
/* ===== 무안: 물방울(민나르트 거품 공명, 떨어지며 음이 올라가는 처프). 회산 백련지 =====
   q1 떨어지는 높이(처프 폭), q2 연못 깊이(울림), q3 빗방울, q4 처프 빠르기, q5 튀는 소리, q6 연잎 톡, q7 크기 흩어짐, q8 메아리 */
RGN.muan={room:[.75,2.4,.3,.34],g:1.1,poly:14,
 I(v,p){const f=rgF(v,p);v.f=f;v.ph=0;v.tau=.06+p.q2*.5;v.k0=.95-p.q1*.4;v.rise=.012+p.q4*.05;v.drops=[];
  const nd=Math.round(p.q3*4);for(let i=0;i<nd;i++)v.drops.push({t:Math.round(SR*(.06+Math.random()*.35)),f:f*[2,1.5,3,1][i%4]*Math.pow(2,rgN()*p.q7*.5/12),ph:0,a:.35/(1+i*.5)});
  if(p.q8>.03)v.drops.push({t:Math.round(SR*(.11+p.q8*.15)),f:f,ph:0,a:.3*p.q8});v.lf=new SVF();v.hf=new SVF();rgPan(v,p,f);},
 T(v,p,S){const tt=v.t*ISR;const k=1-(1-v.k0)*Math.exp(-tt/v.rise);v.ph+=v.f*k*ISR;if(v.ph>=1)v.ph-=1;let y=Math.sin(v.ph*RG2PI)*Math.exp(-tt/v.tau)*Math.min(1,tt/.0015);
  for(const d of v.drops){if(v.t<d.t)continue;const u=(v.t-d.t)*ISR;const kk=1-(1-v.k0)*Math.exp(-u/v.rise);d.ph+=d.f*kk*ISR;y+=Math.sin(d.ph*RG2PI)*Math.exp(-u/(v.tau*.6))*d.a*Math.min(1,u/.0015);}
  if(tt<.04){if(p.q6>.02){v.lf.run(rgN(),gtan(500),1.2);y+=v.lf.bp*p.q6*(1-tt/.04)*.8;}if(p.q5>.02){v.hf.run(rgN(),gtan(6000),.7);y+=v.hf.bp*p.q5*.5*Math.exp(-tt*120);}}
  v.t++;if(tt>v.tau*8+.6)v.dead=true;return y*.45;},
 L(v,p){}};
/* ===== 함평: 하프(거트 줄, 큰 공명판, 비스비글리안도, 글리산도). 나비축제, 유채꽃 =====
   q1 뜯는 세기, q2 울림, q3 뜯는 자리, q4 반짝임(분산), q5 떨림 뜯기, q6 공명판, q7 글리산도, q8 공명판 가까이(코 소리) */
RGN.hampyeong={room:[.75,2.3,.35,.28],g:5.75,poly:14,
 I(v,p){const f=rgF(v,p);v.f=f;v.s=new RgStr(f,2.5+p.q2*5,.1+(1-p.q1)*.25,1+Math.round(p.q4*3),-.12-p.q4*.25);v.F=rgForm([[160,1.2,.6],[340,1.8,.4],[700,2.5,.25]]);v.F2=rgForm([[1250,3,1]]);
  v.bd=Math.max(1,Math.round(v.s.N*(.08+p.q3*.4)));v.eb=new Float32Array(v.bd+1);v.ew=0;v.pi=0;v.rate=SR/(5+p.q5*12);rgHit(v,.0018+(1-p.q1)*.003,f,.01);rgPan(v,p,f);
  v.gl=[];const ng=Math.round(p.q7*5);for(let i=ng;i>=1;i--)v.gl.push({s:new RgStr(f*Math.pow(2,-[2,4,5,7,9][i-1]/12),1.5,.25,0,0),t:Math.round((ng-i)*SR*.028)});v.gd=Math.round(ng*SR*.028);if(ng)v.hI=-v.gd;},
 T(v,p,S){let x=0;if(v.hI<0){v.hI++;}else x=rgHx(v);if(p.q5>.05&&!v.rel&&v.t>v.gd+SR*.12){if(++v.pi>=v.rate){v.pi=0;rgHit(v,.002,v.f,0);v.hG*=.35*p.q5;}}
  const e=x-v.eb[v.ew];v.eb[v.ew]=x;v.ew=(v.ew+1)%v.eb.length;let y=v.s.tick(e*v.s.N*.03);
  for(const g of v.gl){let gx=0;if(v.t>=g.t&&v.t<g.t+60)gx=Math.sin(Math.PI*(v.t-g.t)/60)*g.s.N*.0005;y+=g.s.tick(gx)*.6;}
  y=y*.6+rgFormRun(v.F,y)*(.3+p.q6*1.2)+rgFormRun(v.F2,y)*p.q8*.8;v.t++;rgDone(v,y,.3);return y*.75;},
 L(v,p){v.s.setT60(Math.max(.08,p.r));}};
/* ===== 영광: 목탁(나무 물고기, 속 빈 공명통 + 나무 껍질 모드). 법성포(백제 불교 최초 도래지), 굴비 =====
   q1 채 단단함, q2 입 울림(공명 Q), q3 껍질 조율, q4 딱 소리, q5 껍질 울림, q6 굴림, q7 큰 목탁(옥타브 아래), q8 손 흔들림(사람 맛) */
RGN.yeonggwang={room:[.55,1.6,.5,.26],g:0.8,poly:10,
 I(v,p){const f=rgF(v,p);v.f=f;v.mb=new RgMB(10);const Q=.12+p.q2*.8;v.mb.add(f,1,Q);
  [[1.63,.35,.07],[2.41,.25,.05],[3.55,.12,.03]].forEach(([r,a,t])=>v.mb.add(f*r*(1+p.q3*.08),a*(.4+p.q5*1.2),t*(1+p.q2*2)));
  if(p.q7>.03){v.mb.add(f*.5,p.q7*.9,Q*1.5);v.mb.add(f*.5*1.63,p.q7*.3,.08);}rgHit(v,.0004+(1-p.q1)*.0015,f,.04+p.q4*.1);v.ri=0;v.rr=SR/(3+p.q6*9);rgPan(v,p,f);},
 T(v,p,S){if(p.q6>.05&&!v.rel&&++v.ri>=v.rr){v.ri=0;v.rr=SR/(3+p.q6*9)*(1+rgN()*p.q8*.25);rgHit(v,.0004+(1-p.q1)*.0015,v.f,.04);v.hG*=.6+rgN()*p.q8*.3;}
  let y=v.mb.tick(rgHx(v));v.t++;rgDone(v,y);return y*.6;},
 L(v,p){}};
/* ===== 장성: 해금(두 줄 찰현, 지판 없이 줄을 눌러 음을 만든다). 장성호 출렁다리, 백양사 단풍 =====
   q1 활 압력, q2 밝기, q3 활 자리, q4 농현, q5 차오름, q6 울림통, q7 송진 잡음, q8 다른 줄 공명 */
RGN.jangseong={room:[.55,1.5,.5,.22],g:0.66,poly:4,
 I(v,p){const f=rgF(v,p);v.f=f;v.bw=new RgBow(f,.09+p.q3*.06,1.2,.25-p.q2*.15);v.F=rgForm([[850,2.5,.8],[1700,3,.6],[3200,4,.35]]);rgEnvI(v,.03+p.q5*.5);if(p.q8>.03)v.sy=new RgStr(f*2/3,3,.2,0,0);rgPan(v,p,f);},
 T(v,p,S){const e=rgEnv(v,p,1);const tt=v.t*ISR;const vib=1+p.q4*.25*Math.sin(tt*RG2PI*5.8)*Math.min(1,tt/.4);
  const bv=(.06+p.q1*.18)*e*vib*(v.rel?0:1);let s=v.bw.tick(bv,3+p.q1*2);let y=s*.3+rgFormRun(v.F,s)*(.6+p.q6*.8);if(v.sy)y+=v.sy.tick(s*.03*p.q8)*.8;
  y+=rgN()*p.q7*.02*e;v.t++;if(v.rel)rgDone(v,y,.05);return y*.9;},
 L(v,p){}};
/* ===== 완도: 나각(소라 껍데기 나팔, 입술 떨림 + 껍데기 공명). 청해진 장보고 선단, 전복 양식장 =====
   q1 숨 압력, q2 밝기, q3 껍데기 공명, q4 떨림, q5 차오름, q6 으르렁, q7 숨 잡음, q8 선단(여러 개) */
RGN.wando={room:[.8,2.5,.45,.3],g:0.55,poly:6,tr:-12,
 I(v,p){const f=rgF(v,p,-12);v.f=f;v.ph=Math.random();v.ph2=Math.random();v.F=rgForm([[360,3,1],[880,4,.5],[2100,5,.25*p.q3+.05]]);v.lp=new SVF();rgEnvI(v,.04+p.q5*.6);v.sub=0;rgPan(v,p,f);},
 T(v,p,S){const e=rgEnv(v,p);const tt=v.t*ISR;const sc=-(1-Math.min(1,tt/(.06+p.q5*.1)))*.8;const f=v.f*Math.pow(2,(sc+S.bend)/12)*rgVib(v,4.5,p.q4*20,.4);v.ph+=f*ISR;if(v.ph>=1)v.ph-=1;
  const pr=e*(.5+p.q1*.7);/* 바깥으로 여는 입술 */const z=Math.sin(v.ph*RG2PI);let u=Math.max(0,z-.2+pr*.4);u=u*u;
  if(p.q8>.02){v.ph2+=f*1.006*ISR;if(v.ph2>=1)v.ph2-=1;const u2=Math.max(0,Math.sin(v.ph2*RG2PI)-.2+pr*.4);u+=u2*u2*p.q8*.5;}
  /* 으르렁: 주기마다 펄스 크기를 번갈아 바꿔 아래 옥타브 성분 */if(p.q6>.02){if(v.ph<f*ISR)v.sub^=1;u*=1-p.q6*.5*v.sub;}
  v.lp.run(u-.2,gtan(Math.min(SR*.42,f*(2+p.q2*8)*(.4+pr))),.9);let y=v.lp.lp*.3+rgFormRun(v.F,v.lp.lp)*1.1;v.nz=v.nz||new SVF();v.nz.run(rgN(),gtan(1400),.8);y+=v.nz.bp*p.q7*.06*pr;v.t++;return y*pr*.5;},
 L(v,p){}};
/* ===== 진도: 아쟁(개나리 활대로 긁는 저음 찰현) + 징. 씻김굿, 신비의 바닷길 =====
   q1 활 압력, q2 밝기, q3 활 자리, q4 농현, q5 차오름, q6 징, q7 송진 거칠기, q8 징 맥놀이·울림 */
RGN.jindo={room:[.7,2.2,.5,.28],g:.75,poly:4,tr:-12,
 I(v,p){const f=rgF(v,p,-12);v.f=f;/* 낮은 줄은 활 마찰 때문에 음이 처진다(Helmholtz 운동의 압력 처짐). 실측한 처짐만큼 미리 올려 조율 */v.bw=new RgBow(f*Math.pow(2,Math.min(8,1.5*Math.pow(130/f,2))/1200),.1+p.q3*.08,1.8,.55-p.q2*.3);v.F=rgForm([[190,3,1.1],[470,4,.9],[1150,5,.5]]);rgEnvI(v,.05+p.q5*.6);
  v.jg=p.q6;if(p.q6>.02){v.mb=new RgMB(10);rgModes(v.mb,f*.5,[[1,1,1,1.8+p.q8*3],[1.73,.35,.6,2.4],[2.33,.3,.5,0],[3.91,.12,.3,0],[4.11,.1,.3,0]],3+p.q8*4,0);rgHit(v,.006,f*.5,.01);}rgPan(v,p,f);},
 T(v,p,S){const e=rgEnv(v,p,1);const tt=v.t*ISR;const bv=(.08+p.q1*.2)*e*(1+p.q4*.18*Math.sin(tt*RG2PI*4.6)*Math.min(1,tt/.5))*(v.rel?0:1);
  /* 개나리 활대(송진 바른 나무 막대): 털 활보다 마찰이 고르지 않아 활 속도가 거칠게 흔들리고, 줄 속도를 따라 긁는 소리가 난다 */
  v.jt=(v.jt||0)+(rgN()-(v.jt||0))*.02;let s=v.bw.tick(bv*(1+v.jt*p.q7*1.2),2.2+p.q1*2.5);v.sc=v.sc||new SVF();v.sc.run(rgN(),gtan(2600),1.2);s+=v.sc.bp*Math.min(1,Math.abs(s)*6)*p.q7*.12*e;let y=s*.35+rgFormRun(v.F,s)*.9;
  if(v.mb)y+=v.mb.tick(rgHx(v))*v.jg*.35;v.t++;if(v.rel)rgDone(v,y,.05);return y;},
 L(v,p){}};
/* ===== 신안: 첼레스타(펠트 해머로 치는 강철판 + 나무 공명통). 1004개의 섬, 천사대교, 증도 염전 =====
   q1 해머, q2 울림, q3 공명통, q4 펠트 쿵, q5 강철 배음, q6 쌍판 어긋남, q7 소금 결정 반짝임, q8 위 옥타브 판 */
RGN.sinan={room:[.7,2.3,.3,.3],g:1.75,poly:14,tr:12,
 I(v,p){const f=rgF(v,p,12);v.f=f;v.mb=new RgMB(12);const T=(.8+p.q2*2.5)*Math.pow(523/f,.4);const tab=[[1,1,1,0],[RG_FREE[1],.16+p.q5*.3,.3,0],[RG_FREE[2],.05+p.q5*.12,.15,0]];rgModes(v.mb,f,tab,T,0);
  if(p.q6>.03)rgModes(v.mb,f*Math.pow(2,(3+p.q6*9)/1200),[[1,p.q6*.7,1,0]],T,0);if(p.q8>.03)rgModes(v.mb,f*2,[[1,p.q8*.5,.6,0],[RG_FREE[1],p.q8*.1,.3,0]],T,0);
  v.bx=new RgMB(1,1);v.bx.add(f,1,T*.6+.1);rgHit(v,.0016+(1-p.q1)*.003,f,.004);v.sp=[];if(p.q7>.03){for(let i=0;i<3;i++)v.sp.push({t:Math.round(SR*(.03+i*.05+Math.random()*.04)),f:f*[2,3,4][i],ph:0});}v.th=p.q4;rgPan(v,p,f);},
 T(v,p,S){const x=rgHx(v);const bar=v.mb.tick(x);let y=bar*.6+v.bx.tick(bar)*(.2+p.q3*1.1);if(v.th>.02&&v.t<SR*.05)y+=Math.sin(v.t*ISR*RG2PI*90)*Math.exp(-v.t*ISR*60)*v.th*.3;
  for(const s of v.sp){if(v.t<s.t)continue;const u=(v.t-s.t)*ISR;s.ph+=s.f*ISR;y+=Math.sin(s.ph*RG2PI)*Math.exp(-u*6)*p.q7*.1*Math.min(1,u*800);}v.t++;rgDone(v,y);return y*.55;},
 L(v,p){const T=Math.max(.05,p.r);v.mb.damp(T);v.bx.damp(T);}};

/* =========================== 공용 엔진 래퍼 =========================== */
function rgMk(id){const R=RGN[id];return[
 (v,p,S)=>{v.t=0;v.pk=0;v.q=0;v.pp=p;R.I(v,p,S);},
 (v,p,k,S)=>{glide(v,p,k);const y=R.T(v,p,S);if(!(y===y)){v.dead=true;return 0;}return y*R.g*vel(v);},
 (v,p)=>{R.L(v,p);},
 (v)=>{const p=v.pp;if(!p)return;v.n=v.tn;v.cn=v.tn;v.t=0;v.pk=0;v.q=0;v.rel=false;v.kr=0;R.I(v,p);}];}
/* 공간: 4선 FDN(하우스홀더). 지역마다 크기·잔향·고역 감쇠가 다르고 spc 노브가 섞임과 크기를 키운다 */
class RgRoom{constructor(){this.L=[1201,1559,1789,2131];this.b=this.L.map(()=>new Float32Array(8192));this.w=0;this.lp=new Float64Array(4);this.pd=new Float32Array(4096);this.pw=0;}
 run(L,R,n,size,t60,damp,mix){const sc=.35+size*1.25,d=this.L.map(l=>Math.min(8000,Math.round(l*sc*SR/48000)));const fb=d.map(l=>Math.pow(10,-3*l/(t60*SR)));const pdl=Math.round((.004+size*.02)*SR);
  for(let i=0;i<n;i++){const x=(L[i]+R[i])*.5;this.pd[this.pw]=x;let rp=this.pw-pdl;if(rp<0)rp+=4096;const xi=this.pd[rp];this.pw=(this.pw+1)&4095;
   const o=[0,0,0,0];for(let j=0;j<4;j++){let r=this.w-d[j];if(r<0)r+=8192;o[j]=this.b[j][r];}const s=(o[0]+o[1]+o[2]+o[3])*.5;
   for(let j=0;j<4;j++){const v=(o[j]-s)*fb[j];this.lp[j]+=(v-this.lp[j])*(1-damp);this.b[j][this.w]=xi+this.lp[j];}this.w=(this.w+1)&8191;
   L[i]=L[i]*(1-mix*.3)+(o[0]+o[2])*mix*.6;R[i]=R[i]*(1-mix*.3)+(o[1]+o[3])*mix*.6;}}}
/* 프리즘(광주 5개 구): 네 대역(빨강 낮은음 → 보라 높은음)으로 나눠 늦춤과 좌우 자리를 다르게. 빛이 프리즘에서 갈라지듯 */
class RgPrism{constructor(){this.f=[new SVF(),new SVF(),new SVF()];this.d=[0,1,2,3].map(()=>new Float32Array(4096));this.w=0;}
 run(L,R,n,amt){if(amt<.01)return;const g1=gtan(380),g2=gtan(1400),g3=gtan(4200);const dl=[0,1,2,3].map(i=>Math.round(i*amt*.009*SR));const pn=[0,1,2,3].map(i=>(i/1.5-1)*amt);
  for(let i=0;i<n;i++){const x=(L[i]+R[i])*.5;this.f[0].run(x,g1,1.4);const lo=this.f[0].lp;const r1=x-lo;this.f[1].run(r1,g2,1.4);const m1=this.f[1].lp;const r2=r1-m1;this.f[2].run(r2,g3,1.4);const m2=this.f[2].lp,hi=r2-m2;
   const B=[lo,m1,m2,hi];let l=0,r=0;for(let j=0;j<4;j++){this.d[j][this.w]=B[j];let rp=this.w-dl[j];if(rp<0)rp+=4096;const y=this.d[j][rp];const a=(pn[j]+1)*Math.PI/4;l+=y*Math.cos(a)*1.4142;r+=y*Math.sin(a)*1.4142;}
   this.w=(this.w+1)&4095;L[i]=L[i]*(1-amt)+l*amt*.5;R[i]=R[i]*(1-amt)+r*amt*.5;}}}
for(const id in RGN){const e='rg_'+id;const R=RGN[id];ENG[e]=rgMk(id);POLY[e]=R.poly||10;
 HOOK[e]={prep(S,p,k,n){if(id==='gj_buk'){S.rgMot=((S.rgMot||0)+p.q6*9*n*ISR)%1;}},
  post(S,p,k,L,R2,n){if(R.pz){if(!S.rgP)S.rgP=new RgPrism();S.rgP.run(L,R2,n,p.q5??0);}
   if(!S.rgR)S.rgR=new RgRoom();const rm=R.room;const sp=p.spc??.5;S.rgR.run(L,R2,n,cl(rm[0]*(.6+sp*.8),0,1),rm[1]*(.5+sp),rm[2],cl(rm[3]*sp*2,0,1));}};}
