/* ===================== 전남광주 27 지역 악기: rgn =====================
   광주 5개 구 + 전남 22개 시·군. 지역마다 핵심 합성 방식이 모두 다르다. 그 고장의 성격에서 방식을 골랐고,
   앱의 다른 악기(VA 감산, DX7 FM, 웨이브테이블, 드럼, 피아노, 오르간, EP)와 겹치지 않도록 지역마다 비틀었다.
   역할(pad, lead, pluck, keys, bass, fx)을 나눠 27개가 한 벌의 소리 팔레트가 되게 했다(역할 표는 rgn.defs.js).
   엔진 이름은 'rg_<모델id>' 27개. 노브 q1..q8은 지역마다 뜻이 다르고, 장면(regions.js)의 요소 하나씩을 움직인다.

   지역 → 핵심 방식
   광주 동구   pad   가산 합성 "빛 스펙트럼": 부분음 최대 64개, 색온도 스펙트럼 포락선 변형, 수소 발머 선 스펙트럼, 부분음마다 프리즘 좌우
   광주 서구   pad   그래뉼러 구름: 합성한 유리 알갱이(껍질 모드 3개)를 밀도, 크기, 흩뿌림, 음 흩어짐, 얼림으로
   광주 남구   keys  축음기·테이프 웨이브테이블: 8비트 표 6장, 33⅓회전 와우(0.555Hz)·플러터, 바늘 잡음, 나팔 스피커 대역
   광주 북구   pluck 웨스트코스트 복합 발진기: 두 발진기 사이 FM, 사인 접기(wavefolder), 바크트롤 저역 통과 게이트(LPG)
   광주 광산구 fx    도플러 통과음: 움직이는 음원(기적·제트)의 거리, 시선 속도에 따른 음 이동, 좌우, 공기 흡수, 지면 반사 빗살
   목포        lead  아코디언 프리 리드(뮤제트 세 줄, 16' 리드, 리드 흐름 + 포먼트)와 부표 종
   여수        keys  스틸팬 모달 타격 + 음높이를 올리는 되먹임 시머(옥타브·5도 피치 시프터가 들어간 FDN)
   순천        lead  새 울대(syrinx) 휘파람: 자기 위상 변조 음색, 처프 시작, 트릴, 노래 꾸밈, 둘째 울대
   나주        bass  고압선 험: 전파 정류 사인(전원 험), 자기 변형 버즈, 링 변조, 전압 봉우리에 맞춘 코로나 방전, 전선 공진(도파관)
   광양        bass  되먹임 FM(자기 되먹임 변조기 + 금속 비율) + 금속성 왜곡 + 프레스 타격(쿵, 강판 모드)
   담양        pluck 대나무 마림바(조율한 대 건반 모드 + 대통 공명관), 모달
   곡성        fx    증기: 박자에 맞춘 칙칙 소리(잡음 분출, 출발 가속) + 스스로 우는 화음 기적(헬름홀츠 자려)
   구례        pad   끝없는 범종: 성덕대왕신종 실측 부분음의 비조화 가산 합성 + 같은 부분음이 천천히 숨 쉬는 지속음 바닥
   고흥        lead  장난감 로켓 리드: 테레민 같은 사인(헤테로다인 배음), 발사 '퓨' 음높이 올림과 용수철 출렁, 거품 불꽃, 착지 '보잉'
   보성        keys  위상 왜곡(CZ 공명 파형: 창 함수 × 동기 코사인), DCW 포락, 찻김 숨결
   화순        bass  돌: 서브 베이스(사인 + 한 옥타브 아래) 체비셰프 파형 성형 + 무거운 돌 두드림
   장흥        pad   벡터 합성: 동서남북 네 음원을 나침반 바늘(감쇠 진동)로 섞음
   강진        keys  청자 사발 껍질 모드(모달), 짝 모드 맥놀이, 문지르기
   해남        fx    바람과 파도: 잡음을 배음 자리 공진 필터 묶음으로 깎고, 밀물·썰물 파도와 자갈 소리
   영암        pluck 카플러스-스트롱 뜯은 줄 + 음정 맞춘 메아리(옥타브·5도로 다시 울리는 줄) + 농현·추성·퇴성 꾸밈
   무안        pluck 물방울: 민나르트 거품 공명의 처프(van den Doel 2005), 확률로 떨어지는 물방울
   함평        pluck 나비 날갯짓: 날갯짓 진폭 변조 + 날갯짓마다 화음 음을 하나씩(아르페지오) + 반짝임
   영광        lead  배음 창법(흐미·후메이): 로젠버그 성문 펄스 + 날카로운 둘째 포먼트가 배음을 골라 노래, 성대 아래 울림
   장성        pad   낙엽 소리: 확률 임펄스(잎 부딪힘)가 배음에 맞춘 공진기 묶음을 울려 패드가 된다
   완도        fx    물속 소나 핑: 사인 펄스(처프) × 링 변조, 선체 공진, 물속 저역 통과, 해저 메아리(공용 핑퐁 지연)
   진도        pad   운림산방 먹 번짐: 부드러운 DSF(이산 합 공식) 음원이 시간에 따라 계수가 커지는 올패스 확산망을 지나며 번진다
   신안        lead  1004개 사인 떼: 보이스마다 251개(네 음이면 1004개) 사인이 배음 둘레에 흩어져 떠돌고, 소금 결정처럼 반짝임
   공용 후처리: 지역마다 크기·잔향·밝기가 다른 4선 FDN 공간, 광주 5개 구는 프리즘(대역을 나눠 시간·좌우로 펼침) */
const RG2PI=2*Math.PI;
/* 위상 지연: 1차 올패스 (a+z⁻¹)/(1+a·z⁻¹)의 위상(라디안), 1극 저역 통과 (1-b)/(1-b·z⁻¹)의 위상 지연 */
const rgApTh=(a,w)=>w-2*Math.atan(a*Math.sin(w)/(1+a*Math.cos(w)));
const rgLpTh=(b,w)=>Math.atan2(b*Math.sin(w),1-b*Math.cos(w));
const rgLpM=(b,w)=>(1-b)/Math.sqrt(1-2*b*Math.cos(w)+b*b);
function rgThiran(d,w){/* 위상 지연이 d(0.5–1.5표본)가 되는 1차 올패스 계수 */let lo=-.999,hi=.999;for(let i=0;i<40;i++){const c=(lo+hi)/2;if(rgApTh(c,w)/w>d)lo=c;else hi=c;}return(lo+hi)/2;}
/* 표 사인: 위상 q는 0–1 */
const rgS=q=>{const x=q*4096,i=x|0;return SIN[i]+(SIN[i+1]-SIN[i])*(x-i);};
const rgN=()=>Math.random()*2-1;
/* ---- 모달 공진기 묶음(2극 감쇠 진동의 합) ---- */
class RgMB{constructor(n,nm){this.nm=nm;this.n=0;this.a1=new Float64Array(n);this.a2=new Float64Array(n);this.g=new Float64Array(n);this.y1=new Float64Array(n);this.y2=new Float64Array(n);this.w=new Float64Array(n);this.t=new Float64Array(n);this.cap=n;}
 add(f,amp,t60){if(this.n>=this.cap||f<20||f>SR*.46||!(amp>0))return -1;const i=this.n++;const w=RG2PI*f*ISR;this.w[i]=w;this.t[i]=t60;const r=Math.exp(-6.9078/(Math.max(.005,t60)*SR));
  /* nm: 공진 필터로 쓸 때(다른 소리를 받아 울림) 공진점 이득을 amp로. 아니면 충격 하나에 진폭 amp */this.g[i]=this.nm?amp*2*(1-r)*Math.sin(w):amp*Math.sin(w);this.set(i,t60);return i;}
 set(i,t60){const r=Math.exp(-6.9078/(Math.max(.005,t60)*SR));this.a1[i]=2*r*Math.cos(this.w[i]);this.a2[i]=-r*r;}
 damp(T){for(let i=0;i<this.n;i++)if(this.t[i]>T){this.t[i]=T;this.set(i,T);}}
 tick(x){let y=0;const a1=this.a1,a2=this.a2,y1=this.y1,y2=this.y2,g=this.g;for(let i=0;i<this.n;i++){const v=a1[i]*y1[i]+a2[i]*y2[i]+x;y2[i]=y1[i];y1[i]=v;y+=v*g[i];}return y;}}
/* 모드 표 [비율, 크기, t60 배율, 맥놀이 Hz]. 맥놀이가 있으면 두 공진기로 나눈다(비대칭으로 갈라진 짝 모드) */
function rgModes(mb,f,tab,t60,tilt){let s=0;for(const m of tab){const fr=f*m[0];if(fr>SR*.46)continue;const a=m[1]*Math.pow(m[0],-(tilt||0));const T=t60*m[2];
  if(m[3]){mb.add(fr-m[3]*.5,a*.5,T);mb.add(fr+m[3]*.5,a*.5,T);}else mb.add(fr,a,T);s+=a;}return s;}
/* 말렛(올린 사인 힘 펄스). 기본음에서 받는 크기가 1이 되도록 맞춘다 */
function rgHit(v,T,f0,nz){const N=Math.max(2,Math.round(T*SR));v.hN=N;v.hI=0;v.hNz=nz||0;let re=0,im=0;const w=RG2PI*f0*ISR;
 let dc=0;for(let i=0;i<N;i++){const x=Math.sin(Math.PI*(i+.5)/N);re+=x*Math.cos(w*i);im+=x*Math.sin(w*i);dc+=x;}v.hG=1/Math.max(Math.hypot(re,im),dc*.25);}
function rgHx(v){if(v.hI>=v.hN)return 0;const i=v.hI++;let x=Math.sin(Math.PI*(i+.5)/v.hN)*v.hG;if(v.hNz)x+=rgN()*v.hNz*(1-i/v.hN);return x;}
/* ---- 줄 도파관(카플러스-스트롱 고리): 지연선 + Thiran 분수 지연 + 1극 손실. 손실 필터의 위상 지연을 기본음에서 빼서 음정이 정확 ---- */
class RgStr{constructor(f,t60,b){this.b=b;const w0=RG2PI*f*ISR;
  this.g=Math.min(.99995,Math.exp(-6.9078/(t60*f))/rgLpM(b,w0));const Dr=SR/f-rgLpTh(b,w0)/w0;
  const N=Math.max(2,Math.floor(Dr-.5));this.c=rgThiran(Dr-N,w0);this.N=N;this.B=N+Math.ceil(N*.15)+4;this.buf=new Float32Array(this.B);this.w=0;this.tx=0;this.ty=0;this.ly=0;this.f=f;this.md=0;}
 /* md: 고리 길이를 표본 단위로 늘이거나 줄인다(농현, 추성). 0이면 정수 읽기 + Thiran으로 정확한 음 */
 tick(x){let r=this.w-this.N;let y;if(this.md){let q=r-this.md;while(q<0)q+=this.B;const i=q|0,fr=q-i;y=this.buf[i%this.B]*(1-fr)+this.buf[(i+1)%this.B]*fr;}else{if(r<0)r+=this.B;y=this.buf[r];}
  const t=this.c*y+this.tx-this.c*this.ty;this.tx=y;this.ty=t;y=t;
  this.ly=(1-this.b)*y+this.b*this.ly;y=this.ly*this.g;this.buf[this.w]=y+x;this.w++;if(this.w>=this.B)this.w=0;return y;}
 setT60(t60){const w0=RG2PI*this.f*ISR;this.g=Math.min(this.g,Math.exp(-6.9078/(t60*this.f))/rgLpM(this.b,w0));}}
/* ---- 포먼트(공진 대역) 필터 묶음 ---- */
function rgForm(list){return list.map(([f,q,g])=>({s:new SVF(),g:gtan(f),k:1/q,a:g}));}
function rgFormRun(F,x){let y=0;for(const o of F){o.s.run(x,o.g,o.k);y+=o.s.bp*o.a;}return y;}
/* ---- 공용 보이스 처리 ---- */
const rgF=(v,p,tr)=>mtof(v.n+(p.tune||0)+(tr||0)+(v.ofs||0));
function rgPan(v,p,f){const pan=cl(Math.log2(f/260)/3,-1,1)*(p.wid??.5);v.pl=Math.cos((pan+1)*Math.PI/4);v.pr=Math.sin((pan+1)*Math.PI/4);}
/* 처음 최대 크기보다 80dB 작아진 채로 80ms가 지나면 끝 */
function rgDone(v,y,minT){const a=Math.abs(y);if(a>v.pk)v.pk=a;if(v.t>SR*(minT||.12)&&a<Math.max(2e-6,v.pk*1e-4)){if(++v.q>SR*.08)v.dead=true;}else v.q=0;}
/* 지속음 엔벨로프: 차오름 a초(1극), 떼면 p.r초 */
function rgEnvI(v,a){v.ev=0;v.ka=1-Math.exp(-1/(Math.max(.002,a)*SR*.3));v.kr=0;}
function rgEnv(v,p,keep){if(!v.rel){v.ev+=(1.0001-v.ev)*v.ka;if(v.ev>1)v.ev=1;}else{if(!v.kr)v.kr=Math.exp(-6.9078/(Math.max(.02,p.r??.5)*SR));v.ev*=v.kr;if(v.ev<1e-4){v.ev=0;if(!keep)v.dead=true;}}return v.ev;}
function rgVib(v,rate,depth,delay){v.vph=(v.vph||Math.random())+rate*ISR;if(v.vph>1)v.vph-=1;const d=depth*Math.min(1,Math.max(0,(v.t*ISR-(delay||0))/.5));return Math.pow(2,rgS(v.vph)*d/1200);}
/* 직류 막기(약 40Hz 1차 고역 통과) */
function rgDc(v,x){const y=x-(v.dcx||0)+.995*(v.dcy||0);v.dcx=x;v.dcy=y;return y;}
/* 좌우 자리(-1..1) → 두 이득 */
const rgPG=pan=>[Math.cos((cl(pan,-1,1)+1)*Math.PI/4)*1.4142,Math.sin((cl(pan,-1,1)+1)*Math.PI/4)*1.4142];
/* 건반을 누르고 있는 보이스가 있는지(공용 생성기: 곡성 칙칙, 해남 파도, 남구 바늘 잡음) */
function rgAct(S){for(const v of S.vs)if(!v.rel&&!v.dead&&!v.kill)return 1;return 0;}
/* 한 블록 안의 표본 번호: HOOK.lfo가 표본마다 하나씩 올린다. 보이스는 공용 버스 S.rgB[S.rgI]에 보낼 몫을 더한다 */
function rgSend(S,x){const i=S.rgI;if(i>=0&&i<128)S.rgB[i]+=x;}

/* =========================== 지역 정의 ===========================
   각 지역: I(v,p,S) 초기화, T(v,p,S) 표본 하나(반환값 = 가운데 소리, v.sd = 좌우 차이), L(v,p) 건반 뗌,
   post(S,p,L,R,n) 블록 후처리(선택), bus: 공용 버스 사용, room=[크기, 잔향 초, 고역 감쇠, 기본 섞임], g=출력 보정 */
const RGN={};
const RG_SHELL=(()=>{const r=[];const b=2*3/Math.sqrt(5);for(let n=2;n<=7;n++)r.push(n*(n*n-1)/Math.sqrt(n*n+1)/b);return r;})();/* 얇은 반구 껍질 (n,0) 굽힘 모드(Rayleigh) */
const RG_FREE=[1,2.756,5.404,8.933,13.34,18.64];/* 양끝 자유 막대(Euler–Bernoulli) */

/* ===== 광주 동구 (pad): 가산 합성 "빛 스펙트럼". 5·18민주광장 분수와 시계탑, 국립아시아문화전당 =====
   기본음의 정수배 부분음(늘임 B가 있으면 √(1+B·h²)만큼 위로)을 최대 64개 더한다. 부분음 자리를 로그 주파수로 '색'(빨강→보라)에 놓고
   - 색온도(q1): 스펙트럼 포락선의 봉우리와 기울기. 낮으면 따뜻한 흑체(아래 부분음), 높으면 푸른 빛(위 부분음)
   - 변형(q2): 색온도를 천천히 흔들고, 스펙트럼을 따라 흐르는 밝기 물결(무지개가 흐르듯)
   - 선 스펙트럼(q3): 수소 발머 계열 Hα..Hε 선의 주파수 비 1 : 1.35 : 1.512 : 1.6 : 1.653 (1/λ ∝ 1/4 − 1/n², n=3..7) 자리의 부분음만 밝게
   - 반짝임(q4) 위 부분음 하나가 잠깐 밝아짐, 프리즘(q5) 부분음마다 좌우(빨강 왼쪽, 보라 오른쪽), 늘임(q6), 흐림(q7) 부분음마다 느린 음 흔들림(코러스),
   - 새벽(q8): 위 부분음일수록 늦게 차오른다(해가 뜨며 빛이 푸른 쪽으로 번짐)
   진폭과 주파수는 64표본마다 다시 구하고(진폭은 그 사이를 직선으로), 부분음은 복소 회전(재귀 사인 발진기)으로 돈다 */
const RG_BALL=[1,1.35,1.512,1.6,1.653].map(Math.log2);
function rgDongCtl(v,p,S){const t=v.t*ISR;v.mph+=64*ISR*(.02+p.q2*.22);const c=cl(p.q1+p.q2*.3*Math.sin(v.mph*RG2PI),0,1);v.fb=v.f*S.rgBn*ISR;
 const P=.04+c*.72,W=.13+.2*(1-c),tilt=1.6-c*1.05,lb=1.5+c*2.3;const NP=v.NP,tg=v.tg;let s2=0;
 for(let k=0;k<NP;k++){const u=v.u[k],h=k+1;let e=Math.pow(h,-tilt)*.8+Math.exp(-(((u-P)/W)**2))*.45*Math.pow(h,-.4);
  if(p.q3>.01){const lr=v.lr[k]-lb;let ln=0;for(let j=0;j<5;j++){const d=(lr-RG_BALL[j])*16;ln+=Math.exp(-d*d)*(1-j*.13);}e=e*(1-p.q3*.65)+ln*p.q3*.7*Math.pow(h,-.25);}
  if(p.q2>.01)e*=1+p.q2*.55*Math.sin(RG2PI*(v.mph*2.5-u*2.2));
  s2+=e*e;
  if(p.q8>.01&&k){const ta=p.q8*(.03+u*2.4);if(t<ta)e*=t/ta;}
  if(v.tw[k]>.002){e*=1+v.tw[k]*5;v.tw[k]*=.93;}
  const dt=(p.q7>.01&&k)?p.q7*.0035*Math.sin(RG2PI*(v.dr[k]*t+v.dq[k])):0;const w=RG2PI*v.fb*v.r[k]*(1+dt);v.cs[k]=Math.cos(w);v.sn[k]=Math.sin(w);const re=v.re[k],im=v.im[k],m=1.5-.5*(re*re+im*im);v.re[k]=re*m;v.im[k]=im*m;tg[k]=e;}
 if(p.q4>.01&&NP>2&&Math.random()<p.q4*.45){v.tw[1+Math.floor((NP-1)*(.25+.75*Math.random()))]=1;}
 const nm=.45/Math.sqrt(s2+1e-9);for(let k=0;k<NP;k++)v.da[k]=(tg[k]*nm-v.a[k])/64;}
RGN.gj_dong={pz:1,room:[.8,2.6,.35,.32],g:0.92,poly:8,
 I(v,p,S){const f=rgF(v,p);v.f=f;const B=p.q6*p.q6*8e-4;const r=[];for(let h=1;h<=64;h++){const x=h*Math.sqrt((1+B*h*h)/(1+B));if(x*f*1.03>SR*.45)break;r.push(x);}const NP=Math.max(1,r.length);v.NP=NP;
  const A=n=>new Float64Array(n);v.r=Float64Array.from(r.length?r:[1]);v.lr=v.r.map(Math.log2);v.re=A(NP);v.im=A(NP);v.cs=A(NP);v.sn=A(NP);v.a=A(NP);v.da=A(NP);v.tg=A(NP);v.u=A(NP);v.tw=A(NP);v.dr=A(NP);v.dq=A(NP);v.gl=A(NP);v.gr=A(NP);
  for(let k=0;k<NP;k++){const q0=Math.random()*RG2PI;v.re[k]=Math.cos(q0);v.im[k]=Math.sin(q0);v.u[k]=Math.min(1,v.lr[k]/5.5);v.dr[k]=.12+Math.random()*.5;v.dq[k]=Math.random();
   /* 프리즘: 낮은 부분음(빨강)은 왼쪽, 높은 부분음(보라)은 오른쪽. 이웃 부분음을 조금씩 엇갈려 넓게 */const pan=k?(v.u[k]*2-1)*p.q5*1.1+(k%2?.15:-.15)*p.q5:0;const G=rgPG(pan);v.gl[k]=G[0];v.gr[k]=G[1];}
  v.cnt=0;v.mph=Math.random();rgEnvI(v,.03+p.q8*.6);rgPan(v,p,f);},
 T(v,p,S){if(--v.cnt<=0){v.cnt=64;rgDongCtl(v,p,S);}const e=rgEnv(v,p);let L=0,R=0;const NP=v.NP,re=v.re,im=v.im,cs=v.cs,sn=v.sn,a=v.a,da=v.da,gl=v.gl,gr=v.gr;
  for(let k=0;k<NP;k++){const r=re[k],m=im[k],c=cs[k],z=sn[k];re[k]=r*c-m*z;const q=r*z+m*c;im[k]=q;const s=q*a[k];a[k]+=da[k];L+=s*gl[k];R+=s*gr[k];}
  v.t++;v.sd=(L-R)*.5*e;return(L+R)*.5*e;},
 L(v,p){}};

/* ===== 광주 서구 (pad): 유리 알갱이 그래뉼러 구름. 상무지구 유리 빌딩, 김대중컨벤션센터 =====
   녹음한 소리 대신 알갱이 하나하나를 합성한다: 유리 껍질 모드 1 : 2.32 : 4.25 (Rayleigh, 위 표 RG_SHELL) 세 사인에 창 함수.
   알갱이는 보이스의 기준 위상에서 시작해서(위상 맞춤) 겹쳐도 서로 지우지 않고 음정이 정확하다.
   밀도(q1) 초당 알갱이 수, 크기(q2) 알갱이 길이 20–620ms, 유리(q3) 창 모양(부드러운 한 → 땡 치는 유리)과 윗모드, 흩뿌림(q4) 시간·좌우 흩어짐,
   흐름(q6) 알갱이 안에서 음이 미끄러짐(지나가는 차 불빛), 흩어짐(q7) 옥타브·5도로 흩어지는 음, 얼림(q8) 미리 뽑아 둔 8개 알갱이 순서를 되풀이(멈춘 장면) */
const RG_SCAT=[12,7,19,-12,24,5];
RGN.gj_seo={pz:1,room:[.65,2.2,.25,.3],g:0.52,poly:6,
 I(v,p){const f=rgF(v,p);v.f=f;v.G=[];v.nx=0;v.fz=[];v.mp=Math.random();for(let i=0;i<8;i++)v.fz.push([Math.random(),Math.random()*2-1,Math.random(),Math.random()]);v.fi=0;rgEnvI(v,.08+p.q2*.25);rgPan(v,p,f);},
 T(v,p,S){const e=rgEnv(v,p,1);
  if(--v.nx<=0&&v.ev>.01){const dens=3+p.q1*p.q1*60,size=.02+p.q2*p.q2*.6;const fz=v.fz[v.fi++&7];const uf=Math.random()<p.q8;
   const rs=uf?fz[0]:Math.random(),rp=uf?fz[1]:rgN(),rj=uf?fz[2]:Math.random(),rt=uf?fz[3]:Math.random();
   let st=0;if(rs<p.q7*.75)st=RG_SCAT[Math.floor(rs/(p.q7*.75)*6)%6];const gf=v.f*S.rgBn*Math.pow(2,(st+(rj-.5)*p.q7*.25)/12);
   const T=Math.max(64,size*SR*(uf?1:.75+.5*rt));if(gf<SR*.4&&v.G.length<32){const G=rgPG(rp*(.15+p.q4*.85));const nrm=1/Math.sqrt(Math.max(1,dens*size*.6));
    const rr=gf/(v.f*S.rgBn),q0=(v.mp*rr)%1;v.G.push({p1:q0,p2:(q0*2.32)%1,p3:(q0*4.25)%1,i1:gf*ISR,k:Math.pow(2,(rj-.5)*p.q6*1.2/12/T),t:0,T,gl:G[0],gr:G[1],a:nrm*(.6+.4*rt),b2:.12+p.q3*.35,b3:p.q3*.22,at:.5-.44*p.q3});}
   v.nx=SR/dens*(uf?1:Math.max(.1,1+p.q4*.9*rgN()));}
  v.mp+=v.f*S.rgBn*ISR;if(v.mp>=1)v.mp-=1;let L=0,R=0;const G=v.G;for(let i=G.length-1;i>=0;i--){const g=G[i];const x=g.t/g.T;if(x>=1){G.splice(i,1);continue;}g.t++;
   const w=x<g.at?Math.sin(x/g.at*1.5708)**2:((1-x)/(1-g.at))**2;g.i1*=g.k;g.p1+=g.i1;if(g.p1>=1)g.p1-=1;g.p2+=g.i1*2.32;if(g.p2>=1)g.p2-=1;g.p3+=g.i1*4.25;if(g.p3>=1)g.p3-=1;
   const s=(rgS(g.p1)+(rgS(g.p2)*g.b2+rgS(g.p3)*g.b3)*(1-x))*w*g.a;L+=s*g.gl;R+=s*g.gr;}
  v.t++;if(v.rel&&v.ev<.01&&!G.length)v.dead=true;v.sd=(L-R)*.5*e;return(L+R)*.5*e;},
 L(v,p){}};

/* ===== 광주 남구 (keys): 축음기·테이프 웨이브테이블. 양림동 펭귄마을의 옛 물건들, 선교사 사택 =====
   한 주기 표 6장(오르골, 장난감 피아노, 리드 오르간, 옛 노래 목소리 '아', 나팔, 클라리넷)을 배음 조리법으로 만들고 8비트(127단계)로 깎는다.
   표는 음마다 쓸 수 있는 배음 수(48, 32 … 1)에 맞춰 한 번 만들어 두고 함께 쓴다(높은 음에서 접힘 없음).
   표(q1) 자리, 와우(q2): LP 33⅓회전 = 0.555Hz로 도는 판의 편심(진짜 와우 주기) + 느린 흔들림, 비트(q3) 표본 유지와 단계 깎기,
   바늘 잡음(q4) 탁탁 튀는 소리와 한 바퀴마다 한 번 톡, 플러터(q6) 7.5Hz, 바램(q7) 치는 순간 밝은 표에서 어두운 표로 미끄러짐(건반다운 소리),
   나팔(q8) 옛 스피커 대역(고역·저역 자름 + 나팔 공진 900·2300Hz)과 모노로 좁힘. 와우·플러터·잡음·스피커는 판 하나를 같이 쓰므로 공용(블록 단위) */
const RG_NAMT=[h=>h===1?1:h===2?.55:h===4?.3:h===3?.05:h===8?.08:0,
 h=>Math.pow(h,-1.1)*(h===2?1.5:1)*(h%5===0?.3:1),
 h=>h===1?.8:.75/h*(h%2?1:.55),
 h=>{const q=h*220;return Math.exp(-(((q-650)/230)**2))+.55*Math.exp(-(((q-1100)/280)**2))+.25*Math.exp(-(((q-2600)/400)**2))+(h===1?.3:0);},
 h=>Math.pow(h,-.5)*Math.exp(-(((h-5)/4.5)**2))+(h===1?.4:0),
 h=>h%2?1/h:.12/h];
const RG_NAMC={};const RG_NAMH=[48,32,24,16,12,8,6,4,3,2,1];
function rgNamTab(f){const lim=Math.floor(SR*.45/(f*1.03));const H=RG_NAMH.find(x=>x<=lim)||1;if(RG_NAMC[H])return RG_NAMC[H];
 const T=RG_NAMT.map(fn=>{const a=new Float64Array(512);for(let h=1;h<=H;h++){const A=fn(h);if(!(A>1e-4))continue;for(let i=0;i<512;i++)a[i]+=A*SIN[(i*h*8)&4095];}
  let m=0;for(const x of a)m=Math.max(m,Math.abs(x));const o=new Float32Array(513);for(let i=0;i<512;i++)o[i]=Math.round(a[i]/m*127)/127;o[512]=o[0];return o;});return RG_NAMC[H]=T;}
RGN.gj_nam={pz:1,room:[.5,1.6,.45,.26],g:0.77,poly:8,
 prep(S,p,n){S.nw=(S.nw||0)+n*ISR*.555;S.nf=(S.nf||0)+n*ISR*7.5;S.nr=(S.nr||0)*.98+(Math.random()-.5)*.08;
  S.nwk=Math.pow(2,(p.q2*20*Math.sin(S.nw*RG2PI)+p.q2*8*S.nr+p.q6*6*Math.sin(S.nf*RG2PI))/1200);},
 I(v,p){const f=rgF(v,p);v.f=f;v.tb=rgNamTab(f);v.ph=Math.random();v.hc=0;v.hv=0;v.ea=0;rgPan(v,p,f);},
 T(v,p,S){const t=v.t*ISR;/* 건반 포락: 3ms 차오름, 0.35까지 감쇠(1.4초), 떼면 p.r */
  if(!v.rel){v.ea=Math.min(1,t/.003)*(.35+.65*Math.exp(-t/1.4));}else{if(!v.kr)v.kr=Math.exp(-6.9078/(Math.max(.02,p.r??.4)*SR));v.ea*=v.kr;}
  v.ph+=v.f*S.rgBn*(S.nwk||1)*ISR;if(v.ph>=1)v.ph-=1;const pos=cl(p.q1*5-p.q7*2.2*(1-Math.exp(-t/.5)),0,4.999);const i0=pos|0,fr=pos-i0;
  const x=v.ph*512,j=x|0,u=x-j;const A=v.tb[i0],B=v.tb[i0+1];let y=(A[j]+(A[j+1]-A[j])*u)*(1-fr)+(B[j]+(B[j+1]-B[j])*u)*fr;
  if(p.q3>.02){if(++v.hc>=1+Math.floor(p.q3*4)){v.hc=0;const q=Math.pow(2,7-p.q3*4);v.hv=Math.round(y*q)/q;}y=v.hv;}
  y*=v.ea;v.t++;if(v.rel&&v.ea<1e-4)v.dead=true;return y*.5;},
 L(v,p){},
 post(S,p,L,R,n){if(!S.np){S.np={a:0,c:0,h:new SVF(),f:[0,1].map(()=>[new SVF(),new SVF(),new SVF(),new SVF()]),rot:0};}const P=S.np;const act=rgAct(S);
  const g1=gtan(110+p.q8*260),g2=gtan(9500-p.q8*6000),g3=gtan(900),g4=gtan(2300),pk=p.q8*.9,wd=1-p.q8*.75;
  for(let i=0;i<n;i++){P.a+=((act?1:0)-P.a)*.0003;let cr=0;
   /* 바늘 잡음: 포아송 튐 + 한 바퀴(0.555Hz)마다 톡 + 쉬 */if(p.q4>.01&&P.a>.001){if(Math.random()<(2+p.q4*28)*ISR)P.c+=Math.pow(Math.random(),3)*p.q4*.6;P.rot+=.555*ISR;if(P.rot>=1){P.rot-=1;P.c+=p.q4*.25;}
    P.h.run(rgN()*P.c+rgN()*p.q4*.012,gtan(2600),1.1);cr=P.h.bp*P.a;P.c*=.93;}
   const m=(L[i]+R[i])*.5,s=(L[i]-R[i])*.5*wd;const io=[m+s+cr,m-s+cr];
   for(let c=0;c<2;c++){const F=P.f[c];let x=io[c];F[0].run(x,g1,1.3);x=F[0].hp;F[1].run(x,g2,1.3);x=F[1].lp;F[2].run(x,g3,.45);F[3].run(x,g4,.5);io[c]=x+(F[2].bp*.45+F[3].bp*.5)*pk;}
   L[i]=io[0];R[i]=io[1];}}};

/* ===== 광주 북구 (pluck): 웨스트코스트 복합 발진기. 광주비엔날레 전시관, 무등산 서석대 =====
   변조 발진기(사인, 비율 q6)가 주 발진기의 위상을 민다(FM 깊이 q3). 결과를 사인 접기(wavefolder, 접는 양 q2, 대칭 q8)로 접고
   바크트롤 LPG(저역 통과 + 크기 조절이 한 소자)를 지난다. 치면(q1) 바크트롤에 빛이 들어왔다가 천천히 어두워지는데,
   어두울수록 더 느리게 꺼지는 바크트롤의 비선형 감쇠(q7)를 따른다. 누르는 동안 남는 빛(q4)이 있으면 지속음.
   접기 깊이와 FM 깊이도 LPG를 따라 줄어 '봉고' 같은 소리가 된다(Buchla 259 + 292 구성). 접기 단계는 2배 오버샘플 */
const RG_BR=[.5,1,2,3,4,5,7];
RGN.gj_buk={pz:1,room:[.7,2,.4,.28],g:1.36,poly:8,
 I(v,p){const f=rgF(v,p);v.f=f;v.pc=0;v.pm=0;v.k=.3+.7*p.q1;v.c=0;v.lp=new SVF();rgPan(v,p,f);},
 T(v,p,S){const hold=v.rel?0:p.q4*.75;const tau=.03+p.q7*p.q7*1.5;
  if(v.k>hold)v.k-=(v.k-hold)*ISR/(tau*(1+2.5*(1-v.k)));else v.k+=(hold-v.k)*.002;if(v.k>v.c)v.c+=(v.k-v.c)*.02;else v.c=v.k;const c=v.c;
  const fb=v.f*S.rgBn*ISR*.5,ra=RG_BR[Math.min(6,Math.floor(p.q6*7))];const idx=p.q3*3.2*(.25+.75*c),fold=1+p.q2*5*(.35+.65*c),sym=(p.q8-.5)*.8;let acc=0;
  for(let o=0;o<2;o++){v.pm+=fb*ra;if(v.pm>=1)v.pm-=1;v.pc+=fb;if(v.pc>=1)v.pc-=1;const x=sn(v.pc+idx*rgS(v.pm)*.159);acc+=sn((x*fold+sym)*.25);}
  v.lp.run(acc*.5,gtan(40*Math.exp(c*6.2)),1.1);let y=rgDc(v,v.lp.lp)*c*(.4+.6*c);v.t++;if(v.rel&&v.c<1e-4)v.dead=true;return y*.6;},
 L(v,p){}};

/* ===== 광주 광산구 (fx): 도플러 통과음. 광주송정역 KTX, 광주공항 =====
   음원이 듣는 사람 앞을 직선으로 지나간다: x(t) = 속도 × 시간, 가장 가까운 거리 h. 거리 r = √(x²+h²),
   시선 속도 v_r = 속도·x/r, 듣는 음 = f · c/(c + v_r) (c = 343 m/s), 크기 ∝ h/r, 공기 흡수(먼 소리일수록 고역이 깎임), 좌우 = x/r.
   박자에 맞춘 되풀이(q7): 1·2·4·8박 뒤에 가장 가까이 지나가고(라이저), 그 두 배 주기로 다시 온다. 양 끝은 창으로 닫아 끊김 없이 이어짐.
   기적(q6) 배음 6개의 밝기, 두 음 기적(q8) 장3도 위 둘째 음, 제트(q4) 잡음, 모든 소리에 지면 반사 빗살(경로 차가 거리에 따라 변해 쉬익 하고 훑는다),
   공기(q3) 바람 잡음과 흡수 정도 */
RGN.gj_gwangsan={pz:1,room:[.6,1.8,.4,.3],g:1.6,poly:6,
 I(v,p){const f=rgF(v,p);v.f=f;v.p1=0;v.p2=0;v.spd=p.q1*70;v.hh=3+p.q2*p.q2*60;const bt=[1,2,4,8][Math.min(3,Math.floor(p.q7*4))];v.P=2*bt*60/(p.bpm||120);
  v.lp=new SVF();v.wn=new SVF();v.jb=new Float32Array(2048);v.jw=0;v.jl=new SVF();rgEnvI(v,.01);v.xx=0;v.cnt=0;v.jds=0;v.hb=new SVF();v.hg=gtan(750);
  const br=2.2-p.q6*1.7;v.ha=[1,2,3,4,5,6].map(h=>v.f*h<SR*.4?Math.pow(h,-br):0);rgPan(v,p,f);},
 T(v,p,S){const e=rgEnv(v,p);const t=v.t*ISR;
  if(--v.cnt<=0){v.cnt=16;let x=0,w=1;if(v.spd>.5){const X=v.spd*v.P*.5;x=v.spd*(((t%v.P)+v.P)%v.P-v.P*.5);w=Math.sin(Math.PI*(x+X)/(2*X))**2;}
   const r=Math.sqrt(x*x+v.hh*v.hh);const vr=v.spd*x/r;v.dop=343/(343+vr);v.lev=v.hh/r*w;v.pan=x/r;v.fc=Math.min(SR*.45,300+15000*Math.pow(v.hh/r,1+p.q3*1.5));v.jd=Math.min(2000,Math.max(1,3*v.hh/r*SR/343*.5));}
  const fb=v.f*S.rgBn*v.dop*ISR;v.p1+=fb;if(v.p1>=1)v.p1-=1;const ha=v.ha;let s=0;for(let h=0;h<6;h++)if(ha[h])s+=sn(v.p1*(h+1))*ha[h];
  if(p.q8>.02){v.p2+=fb*1.26;if(v.p2>=1)v.p2-=1;let s2=0;for(let h=0;h<4;h++)if(ha[h])s2+=sn(v.p2*(h+1))*ha[h];s+=s2*p.q8*.8;}
  /* 기적 나팔의 벨 공진(750Hz 둘레)이 배음 묶음에 봉우리를 만든다 */v.hb.run(s,v.hg,.6);let y=th((s*.3+v.hb.bp*1.1)*.9);if(p.q4>.01){v.jl.run(rgN(),gtan(6000),.7);y+=v.jl.lp*p.q4*.8;}
  /* 지면 반사: 곧게 오는 소리와 땅에 튀어 오는 소리의 경로 차가 거리에 따라 변해 빗살 필터가 훑는다(지나가는 소리의 쉬익) */
  v.jds+=(v.jd-v.jds)*.002;v.jb[v.jw]=y;let rp=v.jw-v.jds;if(rp<0)rp+=2048;const i0=rp|0,fr=rp-i0;y+=(v.jb[i0&2047]*(1-fr)+v.jb[(i0+1)&2047]*fr)*.75;v.jw=(v.jw+1)&2047;
  v.lp.run(y,gtan(v.fc),.75);y=v.lp.lp*v.lev;if(p.q3>.01){v.wn.run(rgN(),gtan(700),.6);y+=v.wn.bp*p.q3*.15;}
  y*=e;v.t++;v.sd=y*v.pan*.8;return y*.55;},
 L(v,p){}};

/* ===== 목포 (lead): 아코디언(프리 리드, 뮤제트 세 줄, 16' 낮은 리드)과 부표 종. 유달산, 목포대교, 해상케이블카 =====
   리드 변위(사인 + 약한 2배음)가 틈을 열면 공기가 흐른다: 열린 넓이의 1.5제곱(베르누이). 흐름 펄스를 리드 방·몸통 포먼트에 통과.
   뮤제트는 가운데 줄과 위아래로 어긋난 두 줄(맥놀이 트레몰로), 벨로즈 셰이크, 부표 종(hum .5, prime 1, tierce 1.2, quint 1.5, nominal 2) */
RGN.mokpo={room:[.55,1.4,.5,.22],g:0.552,poly:8,
 I(v,p){const f=rgF(v,p);v.f=f;v.ph=[Math.random(),Math.random(),Math.random(),Math.random()];const c=p.q2*28;v.dt=[0,c,-c];v.F=rgForm([[620,1.6,.9],[1350,2.2,.6],[2900,3,.35*p.q3+.1]]);
  v.lp=new SVF();rgEnvI(v,.015+p.q5*.4);v.bs=Math.random();v.ns=new SVF();
  v.bell=p.q1;if(p.q1>.02){v.mb=new RgMB(10);rgModes(v.mb,f*2,[[.5,.5,1.6,.3],[1,.8,1,.5],[1.2,.6,.8,0],[1.5,.35,.6,0],[2,.55,.45,0],[2.5,.2,.3,0]],2.5+p.q1*2,0);rgHit(v,.0016,f*2,.01);}
  rgPan(v,p,f);},
 T(v,p,S){const e=rgEnv(v,p,!!v.mb);v.bs+=(1.5+p.q4*5)*ISR;const shake=1+p.q4*.45*Math.sin(v.bs*RG2PI);
  const pr=e*shake*(.6+p.q6*.6);const fb=v.f*S.rgBn;let s=0;const op=.25+.25*(1-p.q6);
  for(let i=0;i<4;i++){if(i===1&&p.q2<.01)i=3;if(i===3&&p.q8<.01)break;const f=i===3?fb*.5:fb*Math.pow(2,v.dt[i]/1200);v.ph[i]+=f*ISR;if(v.ph[i]>=1)v.ph[i]-=1;const z=rgS(v.ph[i])+.18*sn(v.ph[i]*2+.064);
   const u=Math.max(0,z-op*(1-pr));s+=u*Math.sqrt(u)*(i===3?p.q8*.9:i?.7:1);}
  s-=.3;v.lp.run(s,gtan(Math.min(SR*.42,fb*(3+p.q3*14)*(.5+pr))),.8);let y=v.lp.lp*.5+rgFormRun(v.F,v.lp.lp)*.6;v.ns.run(rgN(),gtan(1800),.7);y+=v.ns.bp*p.q7*.25;y*=pr;
  if(v.mb){y+=v.mb.tick(rgHx(v))*v.bell*.55;}v.t++;if(v.rel&&v.mb&&v.ev<1e-3)rgDone(v,y);return y*.6;},
 L(v,p){if(v.mb)v.mb.damp(Math.max(.3,p.r*3));}};

/* ===== 여수 (keys): 밤바다 시머. 스틸팬 타격 + 음높이를 올리는 되먹임 시머. 돌산대교, 오동도, 엑스포 빅오 =====
   보이스: 스틸팬 음 영역 모드 1 : 2 : 3 : 4(조율사가 옥타브와 12도로 맞춘다, Rossing), 둘째 모드 맥놀이, 말렛 접촉 시간.
   공용 시머: 4선 FDN(하우스홀더) 고리 안에 옥타브 피치 시프터(두 탭 교차, 50ms 창)와 5도 또는 12도 시프터를 넣어
   되먹임이 돌 때마다 음이 한 층씩 위로 쌓인다. 보이스는 맞은 직후가 아니라 부풂(q4) 시간만큼 지난 뒤의 울림을 시머로 보낸다 */
class RgShim{constructor(){this.D=[1931,2477,2953,3541];this.b=this.D.map(()=>new Float32Array(4096));this.w=0;this.z=new Float64Array(4);this.ps=new Float32Array(8192);this.pw=0;this.a=0;this.c=.25;this.tp=0;}
 run(L,R,inb,n,t60,itv,bright,tide,mix){const fg=this.D.map(d=>Math.pow(10,-3*d/(t60*SR)));const W=2400,r2=itv<.5?1.5:3,m2=Math.abs(itv*2-1)*.6,dm=.15+.6*(1-bright),D=this.D,b=this.b,ps=this.ps;
  const rd=d=>{let r=this.pw-d;if(r<0)r+=8192;const i=r|0,f=r-i;return ps[i&8191]+(ps[(i+1)&8191]-ps[i&8191])*f;};
  for(let i=0;i<n;i++){const o=[0,0,0,0];for(let j=0;j<4;j++){let r=this.w-D[j];if(r<0)r+=4096;o[j]=b[j][r];}const s=(o[0]+o[1]+o[2]+o[3])*.5;
   ps[this.pw]=(o[0]+o[1]+o[2]+o[3])*.5;this.a-=1/W;if(this.a<0)this.a+=1;this.c-=(r2-1)/W;if(this.c<0)this.c+=1;
   const a2=(this.a+.5)%1,c2=(this.c+.5)%1;const sh1=rd(this.a*W)*Math.sin(Math.PI*this.a)+rd(a2*W)*Math.sin(Math.PI*a2);const sh2=rd(this.c*W)*Math.sin(Math.PI*this.c)+rd(c2*W)*Math.sin(Math.PI*c2);
   this.pw=(this.pw+1)&8191;const sh=(sh1*(1-m2)+sh2*m2)*.7;const x=inb[i];
   for(let j=0;j<4;j++){const v=x*(j&1?-.5:.5)+((o[j]-s)*.99+sh*(j&1?-.15:.15))*fg[j];this.z[j]+=(v-this.z[j])*(1-dm);b[j][this.w]=this.z[j];}
   this.w=(this.w+1)&4095;this.tp+=ISR*.07;const sw=1-tide*.45*(.5+.5*Math.sin(this.tp*RG2PI));L[i]+=(o[0]+o[2])*mix*sw;R[i]+=(o[1]+o[3])*mix*sw;}}}
RGN.yeosu={room:[.75,2.2,.3,.3],g:0.44,poly:12,bus:1,
 I(v,p){const f=rgF(v,p);v.f=f;v.mb=new RgMB(10);rgModes(v.mb,f,[[1,1,1,0],[2,.55+p.q7*.4,.7,.6+p.q6*3],[3,.25+p.q7*.3,.45,0],[4,.08+p.q7*.1,.3,0]],1.2+p.q4*2.5,.3-p.q5*.5);
  rgHit(v,.0006+(1-p.q1)*.0028,f,.02*p.q1);v.dip=30;v.tau=.01+p.q4*1.1;rgPan(v,p,f);},
 T(v,p,S){const x=rgHx(v);let y=v.mb.tick(x);
  /* 맞은 순간 음 영역이 눌렸다 돌아옴: 짧은 링 변조로 근사 */if(v.t<SR*.06){const k=1-v.t/(SR*.06);y*=1-k*k*v.dip*.004*Math.sin(v.t*ISR*RG2PI*v.f*.5);}
  rgSend(S,y*(1-Math.exp(-v.t*ISR/v.tau))*1.3);v.t++;rgDone(v,y);return y*.55;},
 L(v,p){v.mb.damp(Math.max(.06,p.r));},
 post(S,p,L,R,n){if(!S.ysh)S.ysh=new RgShim();S.ysh.run(L,R,S.rgB,n,1+p.q2*7,p.q3,p.q5,p.q8,.2+p.q2*.7);}};

/* ===== 순천 (lead): 새 울대 휘파람. 순천만 갈대밭, 흑두루미 =====
   명금류의 울대(syrinx)는 좌우 두 음원이 따로 울 수 있다(two-voice phenomenon, Greenewalt 1968).
   한 음원: 사인에 자기 위상 변조(울대 q6가 깊이 → 순수한 휘파람에서 두루미의 거친 소리로), 숨 압력(q1)이 밝기와 크기.
   처프(q2) 칠 때 아래에서 미끄러져 올라옴, 트릴(q4) 빠른 주파수·진폭 떨림, 비브라토(q5), 숨결(q3) 음높이에 맞춘 대역 잡음,
   노래(q7) 누르는 동안 새처럼 짧게 튀어 오르는 꾸밈(위로 2–7반음, 30–70ms)이 확률로 들어옴(q7이 크면 더 자주, 더 크게),
   이중창(q8) 둘째 울대가 5도 위에서 다른 떨림과 다른 꾸밈으로, 반대쪽 자리에서 */
RGN.suncheon={room:[.45,1.3,.5,.2],g:1.25,poly:4,tr:12,
 I(v,p){const f=rgF(v,p,12);v.f=f;v.ph=Math.random();v.ph2=Math.random();v.nz=new SVF();v.o=null;v.o2=null;v.ox=0;v.tp=Math.random();rgEnvI(v,.012+(1-p.q1)*.04);rgPan(v,p,f);},
 T(v,p,S){const e=rgEnv(v,p);const t=v.t*ISR;const ch=-p.q2*9*Math.exp(-t/.035);
  if(p.q7>.01&&!v.rel&&t>.12&&--v.ox<=0){v.ox=SR*(.08+(1-p.q7)*.5)*(.5+Math.random());if(Math.random()<.4+p.q7*.5){const o={t:0,d:SR*(.03+Math.random()*.045),st:(2+Math.floor(Math.random()*3)*2.5)*(Math.random()<.8?1:-1)*(.4+p.q7*.6)};if(p.q8>.02&&Math.random()<.5)v.o2=o;else v.o=o;}}
  let orn=0,orn2=0;if(v.o){const x=v.o.t++/v.o.d;if(x>=1)v.o=null;else orn=Math.sin(Math.PI*x)*v.o.st;}if(v.o2){const x=v.o2.t++/v.o2.d;if(x>=1)v.o2=null;else orn2=Math.sin(Math.PI*x)*v.o2.st;}
  v.tp+=(7+p.q4*22)*ISR;if(v.tp>=1)v.tp-=1;const tr=p.q4*Math.min(1,Math.max(0,(t-.2)/.3));const trl=rgS(v.tp)*tr*.7;
  const vib=rgVib(v,5.4,p.q5*28,.3);const fb=v.f*S.rgBn*vib;const pr=.55+p.q1*.45;
  const f1=fb*Math.pow(2,(ch+orn+trl)/12);v.ph+=f1*ISR;if(v.ph>=1)v.ph-=1;const be=p.q6*1.6*pr;let y=sn(v.ph+be*rgS(v.ph)*.159);
  y*=(1-tr*.35*(.5+.5*rgS(v.tp)));
  if(p.q8>.02){const f2=fb*1.4983*Math.pow(2,(ch*.7+orn2-trl*.8)/12);v.ph2+=f2*ISR;if(v.ph2>=1)v.ph2-=1;const y2=sn(v.ph2+be*.7*rgS(v.ph2)*.159)*p.q8*.6;y+=y2;v.sd=-y2*.5*e;}
  v.nz.run(rgN(),gtan(Math.min(SR*.4,f1*1.1)),.35);y+=v.nz.bp*p.q3*.5+rgN()*p.q3*.02;y*=e*pr;v.t++;if(v.sd)v.sd*=pr;return y*.5;},
 L(v,p){}};

/* ===== 나주 (bass): 고압선 험. 빛가람 송전탑과 전선, 배 과수원 =====
   전원 험의 실제 모양: 변압기 철심은 자기 변형으로 전원 주파수의 두 배에서 운다. 여기서는 그 원리대로
   f/2 사인을 전파 정류한 |sin|(기본음 f, 배음이 1/(4n²−1)로 줄어드는 둥근 험)에서 시작한다.
   부하(q5) 철심 포화(버즈, 칠 때 잠깐 더 거칠어짐), 배음(q6) 깎인 펄스 쪽 섞음, 세 상(q7) 조금씩 어긋난 셋이 맥놀이,
   애자(q3) 원판 애자의 모드 비 2.756으로 링 변조, 흔들림(q4) 바람에 흔들리는 전선의 느린 진폭 흔들림,
   코로나(q1) 전압이 봉우리에 이를 때만 터지는 방전 딱딱이(그래서 음높이에 맞춰 지글거린다), 전선(q2) 전선을 줄 도파관으로 울림, 서브(q8) 순수한 기본음 */
RGN.naju={room:[.5,1.4,.4,.16],g:1.05,poly:4,tr:-12,
 I(v,p){const f=rgF(v,p,-12);v.f=f;v.ph=[Math.random(),Math.random(),Math.random()];v.rp=Math.random();v.gs=Math.random()*9;v.ln=new RgStr(f,.6+p.q2*3,.25);v.cr=new SVF();v.ce=0;v.lp=new SVF();rgEnvI(v,.004);rgPan(v,p,f);},
 T(v,p,S){const e=rgEnv(v,p);const t=v.t*ISR;const fb=v.f*S.rgBn*.5*ISR;let s=0;const n3=p.q7>.02?3:1;
  for(let j=0;j<n3;j++){const d=j?(j===1?1:-1)*p.q7*.003:0;v.ph[j]+=fb*(1+d);if(v.ph[j]>=1)v.ph[j]-=1;s+=(Math.abs(rgS(v.ph[j]))-.6366)*(j?p.q7*.6:1);}
  const ld=p.q5*(1+1.5*Math.exp(-t/.08));let y=th(s*(1+ld*7))/(1+ld*1.5);if(p.q6>.01){const q=s*3;y+=p.q6*.5*(q>.4?.4:q<-.4?-.4:q);}
  y+=p.q8*.7*sn(v.ph[0]*2);
  if(p.q3>.01){v.rp+=fb*2*2.756;if(v.rp>=1)v.rp-=1;y=y*(1-p.q3*.6)+y*rgS(v.rp)*p.q3*1.2;}
  if(p.q4>.01){v.gs+=ISR*(.3+p.q4*1.5);y*=1-p.q4*.5*(.5+.5*Math.sin(v.gs*1.7)*Math.sin(v.gs*.63+1));}
  if(p.q1>.01){const vv=Math.abs(rgS(v.ph[0]));if(vv>.96&&Math.random()<p.q1*.08)v.ce=Math.random()*p.q1;v.cr.run(rgN()*(v.ce+p.q1*.04*vv**12),gtan(4200),.9);v.ce*=.96;y+=v.cr.hp*.6;}
  if(p.q2>.01)y+=v.ln.tick(y*.015)*p.q2*1.2;
  v.lp.run(y,gtan(Math.min(SR*.42,v.f*18)),.8);y=v.lp.lp*e;v.t++;return y*.5;},
 L(v,p){}};

/* ===== 광양 (bass): 되먹임 FM 공장 베이스. 광양제철소 용광로, 쇳물 국자, 이순신대교 =====
   변조기가 자기 출력을 위상에 되먹인다(열기 q1, 두 표본 평균 되먹임). 깊으면 톱니에서 잡음까지 혼돈으로 간다.
   변조기 비율(q3) 1, √2, 2.756(자유 판), 3.5, 5.4 중 하나(쇠판 같은 비조화), 붓기(q2) 변조 깊이가 크게 시작해 식어 가는 시간,
   거침(q5) 비대칭 포화 + 변조기와의 링 변조(쇳소리), 색(q4) 저역 통과, 프레스(q7) 칠 때 쿵(사인 하강) + 강판 모드 쨍 + 변조 깊이 순간 상승,
   다리(q8) 강철 다리 보 모드(1 : 2.756 : 5.404)가 소리를 받아 울림, 미끄러짐(gl) 한 음 이어 치기 */
const RG_MR=[1,1.4142,2.756,3.5,5.4];
RGN.gwangyang={room:[.7,1.8,.35,.2],g:0.6,poly:2,tr:-12,
 I(v,p){const f=rgF(v,p,-12);v.f=f;v.pc=0;v.pm=0;v.y1=0;v.y2=0;v.lp=new SVF();v.mb=new RgMB(4,1);rgModes(v.mb,f*2,[[1,1,1,0],[2.756,.6,.6,0],[5.404,.35,.4,0]],.8+p.q8*1.5,0);
  v.cl=new RgMB(5);[[173,1,.5],[412,.8,.4],[787,.6,.35],[1340,.45,.25],[2210,.3,.18]].forEach(([q,a,T])=>v.cl.add(q,a,T));v.pt=0;v.pp=0;v.gk=1;v.lcn=-99;rgEnvI(v,.003);rgPan(v,p,f);},
 T(v,p,S){const e=rgEnv(v,p);const t=v.t*ISR;if(v.cn!==v.lcn){v.lcn=v.cn;v.gk=Math.pow(2,(v.cn-v.n)/12);}const fb=v.f*v.gk*S.rgBn*ISR;
  const ra=RG_MR[Math.min(4,Math.floor(p.q3*5))];const pt=v.pt*ISR;const kick=p.q7*3*Math.exp(-pt/.05);
  const I=(.4+p.q2*4)*(.25+.75*Math.exp(-t/(.08+p.q2*1.5)))+kick;
  v.pm+=fb*ra;if(v.pm>=1)v.pm-=1;const m=sn(v.pm+p.q1*1.5*(v.y1+v.y2)*.5*.159);v.y2=v.y1;v.y1=m;v.pc+=fb;if(v.pc>=1)v.pc-=1;let c=sn(v.pc+I*m*.159);
  if(p.q5>.01){const g=1+p.q5*7,b=.35*p.q5;c=c*(1-p.q5*.6)+(th(c*g+b)-th(b))*p.q5*.6+c*m*p.q5*.25;}
  v.lp.run(c,gtan(Math.min(SR*.42,90*Math.pow(2,p.q4*7.5))),.9);let y=v.lp.lp;if(p.q8>.01)y+=v.mb.tick(y)*p.q8*.6;
  if(p.q7>.01&&pt<1.2){v.pp+=45*(1+3*Math.exp(-pt/.02))*ISR;y+=Math.sin(v.pp*RG2PI)*Math.exp(-pt/.12)*p.q7*.4;y+=v.cl.tick(pt<.004?rgN()*.5:0)*p.q7*.15;}
  v.pt++;v.t++;return y*e*.5;},
 L(v,p){}};

/* ===== 담양 (pluck): 대나무 마림바(조율한 대 건반 1:3.9:9.2 + 대통 공명관). 죽녹원 대숲, 메타세쿼이아 길 =====
   q1 말렛, q2 울림 길이, q3 대통 공명, q4 마디 두드림, q5 밝기, q6 쌍대 어긋남, q7 굴림(트레몰로), q8 굵은 대통(옥타브 아래) */
RGN.damyang={room:[.5,1.2,.55,.22],g:1.138,poly:12,
 I(v,p){const f=rgF(v,p);v.f=f;v.mb=new RgMB(8);const t=(.35+p.q2*1.6)*Math.pow(262/f,.35);rgModes(v.mb,f,[[1,1,1,0],[3.92,.42,.35,0],[9.2,.16,.18,0],[2.1,.05+p.q4*.15,.3,0]],t,.5-p.q5*.9);
  v.tb=new RgMB(3,1);v.tb.add(f,1,t*1.6+.2);v.tb.add(f*3.02,.2,t*.6);if(p.q8>.02)v.tb.add(f*.5,p.q8*1.2,t*1.2+.2);rgHit(v,.0012+(1-p.q1)*.004,f,.03+p.q4*.12);v.det=p.q6;
  if(p.q6>.03){v.mb2=new RgMB(3);rgModes(v.mb2,f*Math.pow(2,p.q6*14/1200),[[1,1,1,0],[3.92,.3,.35,0]],t,.4);}v.ri=0;v.rr=SR/(6+p.q7*14);rgPan(v,p,f);},
 T(v,p,S){if(p.q7>.05&&!v.rel&&++v.ri>=v.rr){v.ri=0;rgHit(v,.0012+(1-p.q1)*.004,v.f,.03);v.hG*=.55+.2*Math.random();}
  const x=rgHx(v);let bar=v.mb.tick(x);if(v.mb2)bar+=v.mb2.tick(x)*v.det*.7;const tube=v.tb.tick(bar);let y=bar*.6+tube*(.15+p.q3*1.3);
  if(v.t<SR*.01)y+=rgN()*p.q4*.12*(1-v.t/(SR*.01));v.t++;rgDone(v,y);return y*.6;},
 L(v,p){const T=Math.max(.05,p.r);v.mb.damp(T);v.tb.damp(T);if(v.mb2)v.mb2.damp(T);}};

/* ===== 곡성 (fx): 증기 기관차. 섬진강 기차마을, 장미공원 =====
   기적: 증기 분사가 관의 출렁임을 비선형으로 되먹여 스스로 운다(헬름홀츠 자려). 화음 관(q7)은 장3화음(1, 5/4, 3/2에 가까운 평균율).
   칙칙(q4): 공용 생성기. 박자에 맞춰 8분음표마다 증기가 뿜어진다(바퀴 한 바퀴에 네 번, 세기 1, .55, .8, .5).
   출발(q5) 처음엔 4분의 1 빠르기에서 시작해 박자 빠르기까지 가속. 뿜음은 잡음 대역(600Hz 둘레) + 낮은 쿵 + 쉬익 */
RGN.gokseong={room:[.95,2.8,.4,.3],g:0.48,poly:6,
 I(v,p){const f=rgF(v,p);v.f=f;const ch=p.q7>.05?[0,4,7]:[0];v.P=ch.map((st,i)=>({f:f*Math.pow(2,st/12),r:new SVF(),y:0,a:i?p.q7*.55:1}));v.nz=new SVF();v.lp=new SVF();rgEnvI(v,.01+p.q5*.3);rgPan(v,p,f);},
 T(v,p,S){const e=rgEnv(v,p);const tt=v.t*ISR;let y=0;const pr=e*(.6+p.q1*.5);const sc=Math.pow(2,-p.q8*1.2*Math.exp(-tt/.12)/12);const drift=(1+.0015*Math.sin(tt*5.3+v.f))*sc;
  v.nz.run(rgN(),gtan(3200),.6);const steam=v.nz.bp;
  for(const P of v.P){const f=P.f*drift*S.rgBn;const jet=th(P.y*(3+p.q2*5))*pr+steam*pr*(.1+p.q3*.4);const k=1/(30+30*(1-p.q3));P.r.run(jet,gtan(f),k);P.y=P.r.bp*k*1.8;
   y+=(P.y*.5+jet*(.08+p.q2*.25))*P.a;}
  if(tt<.05)y+=steam*(1-tt/.05)*.8*p.q6;y+=steam*pr*p.q3*.12;v.lp.run(y,gtan(Math.min(SR*.42,v.f*(4+p.q2*10))),.7);
  v.t++;return v.lp.lp*.5;},
 L(v,p){},
 post(S,p,L,R,n){if(!S.gk)S.gk={a:0,ph:0,i:0,e:0,age:1e9,t:0,b:new SVF(),l:new SVF(),h:new SVF(),on:0};const G=S.gk;const act=rgAct(S);if(act&&!G.on){G.on=1;G.t=0;G.ph=.999;G.i=0;}if(!act)G.on=0;
  if(p.q4<.01&&G.a<1e-4)return;const tgt=(p.bpm||120)/60*2;const acc=[1,.55,.8,.5];
  for(let i=0;i<n;i++){G.a+=((act?1:0)-G.a)*(act?.002:.00015);G.t+=ISR;const k=p.q5>.01?.25+.75*Math.min(1,Math.pow(G.t/(p.q5*8),1.5)):1;G.ph+=tgt*k*ISR;
   if(G.ph>=1){G.ph-=1;G.e=acc[G.i++&3]*(.85+.3*Math.random());G.age=0;}const ag=G.age++*ISR;const env=G.e*(Math.exp(-ag/.07)-Math.exp(-ag/.004));
   const nz=rgN();G.b.run(nz,gtan(620),1.1);G.h.run(nz,gtan(5200),1);G.l.run(nz,gtan(90),.8);const y=(G.b.bp*.9+G.h.hp*.25*(1+p.q3)+G.l.bp*.9)*env*p.q4*G.a*.55;
   L[i]+=y;R[i]+=y*.9+G.h.hp*env*p.q4*G.a*.05;}}};

/* ===== 구례 (pad): 끝없는 범종. 화엄사, 지리산, 산수유 =====
   성덕대왕신종 실측 부분음 64, 168(타음), 360, 477Hz와 그 위 모드(타음 기준 비 .381, 1, 2.143, 2.84, 3.9, 5.1, 6.37). 짝 모드는 둘로 갈라져 맥놀이(3초·9초 주기).
   비조화 가산 합성: 부분음마다 사인 두 개. 크기 = 타격 성분(지수 감쇠) + 지속음 바닥(같은 부분음이 저마다 다른 느린 주기로 숨 쉼).
   타격(q1) 당목의 세기와 부드러움, 지속음(q2) 바닥의 크기, 맥놀이(q6) 빠르기, 낮은 울림(q3) hum, 쿵(q4), 은은함(q5) 위 부분음,
   부분음(q7) 치는 자리(위 모드 쪽 무게), 풍경(q8) 처마 끝 작은 종 */
const RG_BELLP=[[64/168,1,2,1],[1,1,1,.33],[360/168,.55,.6,.11],[477/168,.42,.45,.2],[3.9,.18,.3,0],[5.1,.1,.22,0],[6.37,.06,.16,0]];
RGN.gurye={room:[1,4,.5,.34],g:0.31,poly:6,
 I(v,p){const f=rgF(v,p);v.f=f;const P=[];const bt=.15+p.q6*1.2;
  for(const [r,a,ts,bh] of RG_BELLP){if(f*r>SR*.44)continue;const up=r>2?1+p.q7*1.2:1;const am=a*(r<.5?.6+p.q3*.9:1)*up;const T=(5+p.q1*6)*ts;
   P.push({r,b:bh*bt*.5,p1:Math.random(),p2:Math.random(),s:am*(.4+p.q1*.6),k:Math.exp(-6.9*32/(T*SR)),d:am*p.q2*(r>2?.25+p.q5*.9:r<.5?1.2:.7),lr:.03+Math.random()*.1,lq:Math.random(),a:0,da:0});}
  v.P=P;v.cnt=0;rgEnvI(v,.9+p.q2*1.2);v.pg=[];v.th=p.q4;rgPan(v,p,f);},
 T(v,p,S){const e=rgEnv(v,p,1);const t=v.t*ISR;if(--v.cnt<=0){v.cnt=32;for(const q of v.P){q.s*=q.k;const tg=q.s+q.d*e*(.35+.65*(.5+.5*Math.sin(RG2PI*(q.lr*t+q.lq))));q.da=(tg-q.a)/32;}}
  const fb=v.f*S.rgBn*ISR;let y=0;for(const q of v.P){const f1=fb*q.r;q.p1+=f1-q.b*ISR;if(q.p1>=1)q.p1-=1;q.p2+=f1+q.b*ISR;if(q.p2>=1)q.p2-=1;y+=(rgS(q.p1)+rgS(q.p2))*q.a;q.a+=q.da;}y*=.3;
  if(v.t<SR*.1)y+=Math.sin(t*RG2PI*v.f*.19)*Math.exp(-t*35)*v.th*.5*(1-t/.1);
  if(p.q8>.02&&!v.rel&&Math.random()<p.q8*1.2*ISR&&v.pg.length<6)v.pg.push({t:0,f:v.f*(4+Math.floor(Math.random()*3)),ph:0});
  for(let i=v.pg.length-1;i>=0;i--){const g=v.pg[i];g.ph+=g.f*ISR;if(g.ph>=1)g.ph-=1;y+=rgS(g.ph)*Math.exp(-g.t*ISR*3)*.06*p.q8;if(++g.t>SR*2)v.pg.splice(i,1);}
  v.t++;if(v.rel)rgDone(v,y,.5);return y;},
 L(v,p){const k=Math.exp(-6.9*32/(Math.max(.3,p.r)*SR));for(const q of v.P)if(q.k>k)q.k=k;}};

/* ===== 고흥 (lead): 장난감 로켓 리드. 나로우주센터 =====
   테레민처럼 매끈한 사인 리드에 헤테로다인 특유의 약한 2·3배음(음색 q3). 음과 음 사이는 늘 미끄러진다(미끄럼 q7, 한 음 이어 치기).
   발사(q1): 치는 순간 아래에서 '퓨' 하고 빠르게 올라오고, 용수철(q6) 목표 음을 살짝 넘었다가 출렁이며 자리 잡는다(보잉).
   카운트다운(q5): 첫소리 앞에 아주 짧은 높은 '삑'. 거품(q4): 로켓 꽁무니에서 보글보글 오르는 작은 처프들(좌우로 흩어짐).
   비브라토(q2) 0.2초 뒤에 들어옴, 착지(q8): 건반을 떼면 음이 톡 떨어지며 통통 튄다 */
RGN.goheung={room:[.6,1.6,.35,.24],g:0.98,poly:2,
 I(v,p){const f=rgF(v,p);v.f=f;v.ph=Math.random();v.lf=Math.log2(f)-p.q1*1.5;v.bb=[];v.bx=0;v.pu=new SVF();v.rt=0;v.dc=0;rgEnvI(v,.006);v.bp=0;v.bt=0;rgPan(v,p,f);},
 T(v,p,S){const e=rgEnv(v,p);const t=v.t*ISR;const tgt=Math.log2(mtof(v.cn+(p.tune||0))*S.rgBn);
  const gk=1-Math.exp(-1/((t<.25?.025:.006+p.q7*p.q7*.35)*SR));v.lf+=(tgt-v.lf)*gk;
  const boing=p.q6*.2*Math.exp(-t/.13)*Math.sin(RG2PI*9*t)*Math.min(1,t/.02);const land=v.rel?-p.q8*(1-Math.exp(-(v.rt++)*ISR/.09))*(1+.35*Math.abs(Math.sin(RG2PI*7*v.rt*ISR))):0;
  const vib=p.q2*.03*Math.sin(RG2PI*5.8*t)*Math.min(1,Math.max(0,(t-.2)/.4));const f=Math.pow(2,v.lf+boing+land+vib);v.ph+=f*ISR;if(v.ph>=1)v.ph-=1;
  let y=rgS(v.ph)+p.q3*(.3*sn(2*v.ph+.1)+.12*sn(3*v.ph));y=th(y*(1+p.q3))*.8;
  if(p.q5>.01&&t<.03){v.bp+=f*2.52*ISR;y+=(v.bp%1<.5?.3:-.3)*p.q5*Math.sin(Math.PI*t/.03);}
  /* 발사 바람: 잡음이 저역 통과를 열며 '쉭' */if(t<.25&&p.q1>.01){v.pu.run(rgN(),gtan(400+t*24000),.8);y+=v.pu.lp*p.q1*.4*(1-t/.25);}
  let sd=0;if(p.q4>.01&&!v.rel&&--v.bx<=0){v.bx=SR/(4+p.q4*26)*(.4+Math.random()*1.2);if(v.bb.length<8)v.bb.push({ph:0,f:f*(2+Math.random()*4),t:0,d:SR*(.02+Math.random()*.03),pn:rgN()*.8});}
  for(let i=v.bb.length-1;i>=0;i--){const b=v.bb[i];const x=b.t++/b.d;if(x>=1){v.bb.splice(i,1);continue;}b.ph+=b.f*(1+x*.7)*ISR;if(b.ph>=1)b.ph-=1;const s=rgS(b.ph)*Math.sin(Math.PI*x)*.12*p.q4;y+=s;sd+=s*b.pn;}
  v.t++;v.sd=sd*e*.5;return y*e*.5;},
 L(v,p){v.rt=0;}};

/* ===== 보성 (keys): 위상 왜곡, CZ 공명 파형. 녹차밭 계단, 편백, 찻김 =====
   CZ-101 공명 파형(톱니·삼각·사다리꼴 공명): 기본 위상 φ가 한 바퀴 도는 동안 공명 위상 R·φ의 코사인을 울리고 창 함수로 감싼다.
   창이 주기 끝에서 0이 되므로 R이 정수가 아니어도 끊김이 없다. y = w(φ)·(1 − cos 2πRφ)/2.
   DCW(q1) 공명 비 R(1–15), 창(q2) 톱니 → 삼각 → 사다리꼴, 감쇠(q3) 친 뒤 R과 크기가 줄어드는 시간(건반다운 따뜻한 감쇠),
   숨결(q4) R 흔들림과 찻김 같은 잡음, 어긋남(q5) 두 줄을 위아래로, 흐름(q6) R의 느린 흔들림, 옥타브(q7) 옥타브 위 줄, 지속(q8) 남는 크기 */
function rgCzw(ph,s){const saw=1-ph,tri=ph<.5?ph*2:2-ph*2,trap=ph<.5?1:2-ph*2;return s<1?saw*(1-s)+tri*s:tri*(2-s)+trap*(s-1);}
RGN.boseong={room:[.45,1.3,.45,.22],g:0.95,poly:8,
 I(v,p){const f=rgF(v,p);v.f=f;v.ph=[Math.random(),Math.random(),Math.random()];v.ns=new SVF();v.lf=Math.random();v.bn=0;v.ea=0;v.lp=new SVF();rgPan(v,p,f);},
 T(v,p,S){const t=v.t*ISR;const tau=.25+p.q3*2.5;const de=Math.exp(-t/tau);
  if(!v.rel)v.ea=Math.min(1,t/.003)*(p.q8+(1-p.q8)*Math.exp(-t/(tau*1.6)));else{if(!v.kr)v.kr=Math.exp(-6.9078/(Math.max(.02,p.r??.5)*SR));v.ea*=v.kr;}
  v.lf+=ISR*.23;v.bn+=(rgN()-v.bn)*.01;let Rr=1+14*p.q1*(.22+.78*de);Rr*=1+p.q6*.2*Math.sin(v.lf*RG2PI)+p.q4*.25*v.bn;const s=p.q2*2;
  const fb=v.f*S.rgBn*ISR,dt=p.q5*.006;let y=0;
  for(let j=0;j<3;j++){if(j===2&&p.q7<.02)break;const k=j===2?2:j?1+dt:1-dt;v.ph[j]+=fb*k;if(v.ph[j]>=1)v.ph[j]-=1;const q=v.ph[j];y+=rgCzw(q,s)*(.5-.5*sn(q*Rr+.25))*(j===2?p.q7*.8:.6);}
  y=rgDc(v,y);if(p.q4>.01){v.ns.run(rgN(),gtan(Math.min(SR*.4,v.f*Rr)),1.2);y+=v.ns.bp*p.q4*(.1+.4*Math.exp(-t/.06));}
  v.lp.run(y,gtan(Math.min(SR*.42,v.f*(6+Rr*3))),.7);y=v.lp.lp*v.ea;v.t++;if(v.rel&&v.ea<1e-4)v.dead=true;return y;},
 L(v,p){}};

/* ===== 화순 (bass): 돌. 화순 고인돌 유적 =====
   서브 베이스: 사인 + 한 옥타브 아래 사인(땅 q3)을 체비셰프 다항식 T2(2x²−1), T3(4x³−3x)과 tanh로 성형(거침 q4).
   돌 두드림(q1): 음이 높은 데서 떨어지는(낙차 q8) 사인 + 짧은 돌 가루 잡음 + 부싯돌 같은 높은 모드 둘. 지속(q2) 누르는 동안 남는 크기,
   색(q5) 저역 통과, 깜박임(q6) 느린 진폭 흔들림(반딧불), 메아리(q7) 4분음표마다 다시 두드림(고인돌 줄, 점점 작게) */
RGN.hwasun={room:[.6,1.5,.6,.18],g:0.82,poly:4,tr:-12,
 I(v,p){const f=rgF(v,p,-12);v.f=f;v.ph=0;v.sp=0;v.pp=0;v.pt=0;v.hn=0;v.hl=1;v.lp=new SVF();v.ns=new SVF();v.fl=new RgMB(2);v.fl.add(1900,1,.05);v.fl.add(3150,.6,.03);v.fx=0;v.fk=Math.random();rgEnvI(v,.004);rgPan(v,p,f);},
 T(v,p,S){const e=rgEnv(v,p);const t=v.t*ISR;
  if(p.q7>.01&&!v.rel&&v.t>0&&v.t%Math.round(SR*60/(p.bpm||120))===0&&v.hn<6){v.hn++;v.pt=0;v.hl=Math.pow(p.q7*.8,v.hn);}
  const pt=v.pt*ISR;let y=0;if(pt<1.5){const fp=v.f*(1+p.q8*3*Math.exp(-pt/.035));v.pp+=fp*ISR;if(v.pp>=1)v.pp-=1;const ke=Math.exp(-pt/(.18+p.q2*.2))*v.hl*p.q1;
   y+=rgS(v.pp)*ke*1.1;if(pt<.03){v.ns.run(rgN(),gtan(900),.7);y+=v.ns.lp*ke*.8*(1-pt/.03);}y+=v.fl.tick(pt<.002?rgN()*.3*ke:0)*.3;}v.pt++;
  const fb=v.f*S.rgBn*ISR;v.ph+=fb;if(v.ph>=1)v.ph-=1;v.sp+=fb*.5;if(v.sp>=1)v.sp-=1;let x=(rgS(v.ph)+p.q3*.8*rgS(v.sp))/(1+p.q3*.6);
  const gr=p.q4;x=x*(1-gr*.5)+gr*(.35*(2*x*x-1)+.25*(4*x*x*x-3*x));x=th(x*(1+gr*2.5))/(1+gr*.6);
  if(p.q6>.01){v.fk+=ISR*(.7+Math.random()*.2);x*=1-p.q6*.4*(.5+.5*Math.sin(v.fk*RG2PI*1.3)*Math.sin(v.fk*RG2PI*.37));}
  const sus=p.q2*(.35+.65*Math.min(1,t/.06));y+=rgDc(v,x)*sus;v.lp.run(y,gtan(Math.min(SR*.42,70*Math.pow(2,p.q5*7))),.75);y=v.lp.lp*e;v.t++;return y*.6;},
 L(v,p){}};

/* ===== 장흥 (pad): 벡터 합성 나침반. 정남진 전망대 =====
   네 음원을 나침반 방위에 둔다. 북 = 북극성(맑은 사인 + 약한 3배음), 동 = 해돋이(반파 정류 사인의 제곱, 나팔처럼 밝은 펄스),
   남 = 바다(음높이에 맞춘 공진 숨결 + 사인), 서 = 노을(전파 정류 사인, 배음이 1/(4n²−1)로 줄어드는 둥근 소리).
   흔한 톱니·사각 대신 정류한 사인들이라 앱의 VA 패드와 결이 다르다. 바늘 각 θ에서 무게 = max(0, cos(θ−방위))², 이웃 둘의 무게 합이 늘 1(힘 보존).
   바늘은 감쇠 진동으로 자리를 찾는다: θ(t) = 방위(q1) + 흔들림(q2)·e^(−t/τ)·cos(ωt), 자리 잡기(q3)가 τ와 ω,
   돌기(q4) 누르는 동안 천천히 돎, 떨림(q7) 작은 흔들림, 쌍바늘(q6) 오른쪽 귀는 다른 바늘(스테레오 벡터), 가운데(q8) 넷을 고르게 섞는 쪽으로, 색(q5) 밝기 */
RGN.jangheung={room:[.6,2,.35,.26],g:0.74,poly:6,
 I(v,p){const f=rgF(v,p);v.f=f;v.ph=Math.random();v.b1=new SVF();v.b2=new SVF();v.lpE=new SVF();v.lpW=new SVF();v.jt=0;v.jv=0;rgEnvI(v,.15+(1-p.q3)*.1);rgPan(v,p,f);},
 T(v,p,S){const e=rgEnv(v,p);const t=v.t*ISR;const fb=v.f*S.rgBn*ISR;v.ph+=fb;if(v.ph>=1)v.ph-=1;const q=v.ph;
  const z=rgS(q);const sN=z+.12*sn(3*q);let sE=(z>0?z*z*2.2:0)-.7;let sW=(Math.abs(rgS(q*.5))-.6366)*2.2;
  const gc=gtan(Math.min(SR*.42,v.f*(2+p.q5*14)));v.lpE.run(sE,gc,.9);sE=v.lpE.lp*.7;v.lpW.run(sW,gc,.9);sW=v.lpW.lp*.55;
  const nz=rgN();v.b1.run(nz,gtan(v.f),.025);v.b2.run(nz,gtan(Math.min(SR*.42,v.f*2)),.04);const sS=v.b1.bp*.18+v.b2.bp*.08+rgS(q)*.35;
  v.jv+=(rgN()-v.jv)*.002;const tau=.25+p.q3*2.5,om=RG2PI*(.5+(1-p.q3)*1.8);
  const th0=p.q1*RG2PI+p.q2*2.8*Math.exp(-t/tau)*Math.cos(om*t)+p.q4*.6*RG2PI*t+p.q7*12*v.jv;
  const W=a=>{const c=Math.cos(a),s=Math.sin(a);return[c>0?c*c:0,s>0?s*s:0,c<0?c*c:0,s<0?s*s:0];};const c8=p.q8*.25,k8=1-p.q8;
  const wl=W(th0),wr=W(th0+p.q6*1.5708);const src=[sN,sE,sS,sW];let L=0,R=0;for(let j=0;j<4;j++){L+=src[j]*(wl[j]*k8+c8);R+=src[j]*(wr[j]*k8+c8);}
  v.t++;v.sd=(L-R)*.5*e*.6;return(L+R)*.5*e*.6;},
 L(v,p){}};

/* ===== 강진 (keys): 청자 사발(두꺼운 도자기 껍질 모드, 짝 모드 맥놀이, 문지르기). 고려청자 가마, 상감 학 무늬 =====
   q1 말렛, q2 울림, q3 두께, q4 빙렬(금 소리), q5 유약 밝기, q6 맥놀이, q7 문지르기, q8 위 옥타브 사발 */
RGN.gangjin={room:[.7,2.4,.45,.28],g:0.68,poly:10,
 I(v,p){const f=rgF(v,p);v.f=f;v.mb=new RgMB(16);const thick=p.q3;
  const tab=RG_SHELL.slice(0,6).map((r,i)=>[i?Math.pow(r,1-thick*.22):1,[1,.7,.45,.3,.18,.1][i],[1,.6,.45,.32,.24,.18][i],[.5,1.1,1.8,2.6,0,0][i]*(.3+p.q6*2)]);
  const T=2+p.q2*6;v.T=T;rgModes(v.mb,f,tab,T,.1-p.q5*.5);if(p.q8>.02)rgModes(v.mb,f*2.003,tab.slice(0,3).map(m=>[m[0],m[1]*p.q8*.6,m[2]*.7,m[3]]),T,.2);
  rgHit(v,.0012+(1-p.q1)*.004,f,.01);v.ck=p.q4;v.rb=Math.random();rgPan(v,p,f);},
 T(v,p,S){let x=rgHx(v);if(p.q7>.02&&!v.rel){v.rb+=v.f*ISR;if(v.rb>=1)v.rb-=1;x+=(Math.exp(-10*v.rb)-.1)*p.q7*.0012/v.T*Math.min(1,v.t/(SR*.8));}
  let y=v.mb.tick(x);if(v.ck>.02&&Math.random()<v.ck*.0008)y+=rgN()*.05*v.ck*Math.exp(-v.t*ISR*.8);v.t++;rgDone(v,y,.3);return y*.5;},
 L(v,p){v.mb.damp(Math.max(.1,p.r));}};

/* ===== 해남 (fx): 땅끝의 바람과 파도 =====
   바람: 흰 잡음을 기본음의 배음 자리(1..8, 배음 q3)에 놓은 공진 대역 필터 묶음으로 깎는다(공진 q2가 Q 5–120, 클수록 음이 또렷).
   대역마다 다른 느린 흔들림이 색을 바꾸고, 돌풍(q7)이 전체를 민다. 등대(q8) 빛줄기처럼 도는 봉우리가 배음을 하나씩 훑는다.
   파도(q1, 공용): 주기(물때 q5) 5–13초, 밀려와(저역 통과가 열림) 부서지고(물보라 q4 고역 쉬익) 쓸려 나가며 자갈(q6)이 자글거린다 */
RGN.haenam={room:[.9,3,.4,.32],g:1.7,poly:6,
 I(v,p){const f=rgF(v,p);v.f=f;const NH=1+Math.round(p.q3*7);v.B=[];for(let h=1;h<=NH;h++){if(f*h>SR*.42)break;v.B.push({s:new SVF(),g:gtan(f*h),a:Math.pow(h,-.8),lq:Math.random(),lr:.05+Math.random()*.2});}
  v.Q=5+p.q2*p.q2*115;v.k=1/v.Q;v.gs=Math.random()*9;v.bm=Math.random();rgEnvI(v,.25);rgPan(v,p,f);},
 T(v,p,S){const e=rgEnv(v,p);const t=v.t*ISR;v.gs+=ISR*.35;const gust=1-p.q7*.6*(.5+.5*Math.sin(v.gs*1.7)*Math.sin(v.gs*.61+2));
  const nz=rgN();let y=0;const nb=v.B.length;v.bm+=ISR*.22;const bp=(v.bm%1)*nb;
  for(let i=0;i<nb;i++){const b=v.B[i];b.s.run(nz,b.g,v.k);let a=b.a*(.6+.4*Math.sin(RG2PI*(b.lr*t+b.lq)));if(p.q8>.01){const d=i-bp;a*=1+p.q8*3*Math.exp(-d*d*2);}y+=b.s.bp*a;}
  y*=Math.pow(v.k,.62)*gust*e;v.t++;return y*1.4;},
 L(v,p){},
 post(S,p,L,R,n){if(!S.hw)S.hw={a:0,ph:Math.random(),lp:[new SVF(),new SVF()],hp:new SVF(),pb:new SVF(),pe:0};const W=S.hw;const act=rgAct(S);if(p.q1<.01&&W.a<1e-4)return;
  const P=5+(1-p.q5)*8;
  for(let i=0;i<n;i++){W.a+=((act?1:0)-W.a)*(act?.00005:.00003);W.ph+=ISR/P;if(W.ph>=1)W.ph-=1;const x=W.ph;const env=x<.6?(x/.6)**2:Math.exp(-(x-.6)*7);
   const g=gtan(150+env*3200);const l=W.lp[0].run(rgN(),g,1.1),r=W.lp[1].run(rgN(),g,1.1);W.hp.run(rgN(),gtan(6000),1);const sp=W.hp.hp*p.q4*env*env*env*.5;
   let pb=0;if(p.q6>.01&&x>.62){if(Math.random()<p.q6*.06*(1-x))W.pe=Math.random();W.pb.run(rgN()*W.pe,gtan(3800),2);W.pe*=.9;pb=W.pb.bp*p.q6*.6;}
   const k=W.a*p.q1*.35;L[i]+=(l*env+sp+pb)*k;R[i]+=(r*env+sp*.8+pb*.7)*k;}}};

/* ===== 영암 (pluck): 카플러스-스트롱 뜯은 줄 + 음정 맞춘 메아리 + 농현. 월출산 구름다리 =====
   고리 한 바퀴 길이만큼 걸러 낸 잡음을 넣고(Karplus & Strong 1983) 줄 도파관(위 RgStr, Thiran 분수 지연으로 정확한 음)에서 울린다.
   뜯는 힘(q1) 잡음 밝기, 울림(q2), 뜯는 소리(q6) 첫 잡음 더함. 꾸밈: 비브라토(q5) 친 뒤 흔들기(농현), 밀어 올림(q7) 친 뒤 한 음까지 올리고(추성)
   떼면 그만큼 흘려 내림(퇴성). 메아리(q3): 월출산 봉우리에서 되돌아오는 메아리가 음정이 맞은 다른 줄을 박자(메아리 시간 q4: 8분, 점8분, 4분)마다
   다시 뜯는다. 음정(q8) 옥타브 → 5도 → 4도 묶음, 좌우로 번갈아 */
const RG_YINT=[[12,19,24],[7,12,19],[5,12,17]];
function rgKs(v,s,br,amp){const N=s.N;const ex=new Float32Array(N);let lp=0;for(let i=0;i<N;i++){lp+=(rgN()-lp)*br;ex[i]=lp*amp;}let m=0;for(const x of ex)m+=x;m/=N;for(let i=0;i<N;i++)ex[i]-=m;return ex;}
RGN.yeongam={room:[.55,1.6,.5,.24],g:1.21,poly:8,
 I(v,p){const f=rgF(v,p);v.f=f;v.s=new RgStr(f,1+p.q2*5,.15);const br=.15+p.q1*.8;v.ex=rgKs(v,v.s,br,1);v.ns=new SVF();
  v.E=[];if(p.q3>.01){const D=60/(p.bpm||120)*[.5,.75,1][Math.min(2,Math.floor(p.q4*3))];const I=RG_YINT[Math.min(2,Math.floor(p.q8*3))];
   for(let k=1;k<=3;k++){const fe=f*Math.pow(2,I[k-1]/12);if(fe>SR*.3)break;const s=new RgStr(fe,.8+p.q2*3,.25);v.E.push({t:Math.round(k*D*SR),s,ex:null,i:0,a:p.q3*Math.pow(.6,k-1)*.8,pn:k%2?.7:-.7,br});}}
  v.cc=0;rgPan(v,p,f);},
 T(v,p,S){const t=v.t*ISR;let x=v.t<v.ex.length?v.ex[v.t]:0;if(v.t<SR*.01&&p.q6>.01){v.ns.run(rgN(),gtan(3000),.8);x+=v.ns.bp*p.q6*.6*(1-v.t/(SR*.01));}
  if(p.q5>.01||p.q7>.01){let c=p.q5*40*Math.sin(t*RG2PI*5.2)*Math.min(1,Math.max(0,(t-.15)/.35))+p.q7*200*Math.min(1,Math.max(0,(t-.1)/.3));if(v.rel)c-=p.q7*200*Math.min(1,(v.cc++)*ISR/.3);v.s.md=v.s.N*(Math.pow(2,-c/1200)-1);}
  let y=v.s.tick(x),sd=0;for(const E of v.E){if(v.t<E.t)continue;if(!E.ex)E.ex=rgKs(v,E.s,E.br*.7,E.a);const ex=E.i<E.ex.length?E.ex[E.i++]:0;const z=E.s.tick(ex);y+=z;sd+=z*E.pn;}
  v.t++;rgDone(v,y,.3);v.sd=sd*.5;return y*.6;},
 L(v,p){v.s.setT60(Math.max(.05,p.r));v.cc=0;}};

/* ===== 무안 (pluck): 물방울. 회산 백련지 =====
   물에 떨어진 방울이 만든 거품은 민나르트 공명(f ≈ 3.26/반지름)으로 울리며, 거품이 수면으로 오르면 음이 올라간다(처프).
   van den Doel(2005, "Physically-based models for liquid sounds")의 감쇠 d = 0.13f + 0.0072f^1.5 와 처프 꼴을 따르되 음악에 맞게 늘였다:
   방울 높이(q1) 처음 음이 얼마나 낮은 데서 시작하는지, 깊이(q2) 울림 길이, 처프(q4) 올라오는 빠르기, 흩어짐(q7) 크기 흩어짐,
   비(q3) 누르는 동안 확률로(포아송) 오음음계 자리의 작은 방울들이 떨어짐, 튐(q5) 물보라, 연잎(q6) 톡, 메아리(q8) 늦게 오는 같은 방울 */
const RG_PENT=[0,2,4,7,9,12,14,16,19];
RGN.muan={room:[.75,2.4,.3,.34],g:1.05,poly:10,
 I(v,p){const f=rgF(v,p);v.f=f;v.ph=0;const dd=.13*f+.0072*Math.pow(f,1.5);v.tau=Math.min(1.2,(1/dd)*(2+p.q2*30));v.k0=.95-p.q1*.4;v.rise=.012+(1-p.q4)*.05;v.D=[];v.nd=SR*(.08+Math.random()*.2);
  if(p.q8>.03)v.D.push({t:Math.round(SR*(.11+p.q8*.15)),f,ph:0,a:.3*p.q8,tau:v.tau});v.lf=new SVF();v.hf=new SVF();rgPan(v,p,f);},
 T(v,p,S){const tt=v.t*ISR;const k=1-(1-v.k0)*Math.exp(-tt/v.rise);v.ph+=v.f*S.rgBn*k*ISR;if(v.ph>=1)v.ph-=1;let y=rgS(v.ph)*Math.exp(-tt/v.tau)*Math.min(1,tt/.0015),sd=0;
  if(p.q3>.01&&!v.rel&&--v.nd<=0){v.nd=SR/(1+p.q3*14)*(-Math.log(Math.random()+1e-9));if(v.D.length<12){const ff=v.f*Math.pow(2,(RG_PENT[Math.floor(Math.random()*9)]+rgN()*p.q7*1.5)/12);if(ff<SR*.3){const dd=.13*ff+.0072*Math.pow(ff,1.5);v.D.push({t:v.t,f:ff,ph:0,a:.2+Math.random()*.25,tau:Math.min(.8,(1/dd)*(2+p.q2*20)),pn:rgN()*.8});}}}
  for(let i=v.D.length-1;i>=0;i--){const d=v.D[i];if(v.t<d.t)continue;const u=(v.t-d.t)*ISR;if(u>d.tau*7){v.D.splice(i,1);continue;}const kk=1-(1-v.k0)*Math.exp(-u/v.rise);d.ph+=d.f*kk*ISR;if(d.ph>=1)d.ph-=1;const s=rgS(d.ph)*Math.exp(-u/d.tau)*d.a*Math.min(1,u/.0015);y+=s;sd+=s*(d.pn||0);}
  if(tt<.04){if(p.q6>.02){v.lf.run(rgN(),gtan(500),1.2);y+=v.lf.bp*p.q6*(1-tt/.04)*.8;}if(p.q5>.02){v.hf.run(rgN(),gtan(6000),.7);y+=v.hf.bp*p.q5*.5*Math.exp(-tt*120);}}
  v.t++;v.sd=sd*.5;if((v.rel||p.q3<.01)&&tt>v.tau*7&&!v.D.length)v.dead=true;return y*.5;},
 L(v,p){}};

/* ===== 함평 (pluck): 나비 날갯짓. 함평 나비축제, 유채꽃 =====
   나비 날개는 내려칠 때 세고 올릴 때 약하다. 날갯짓(q5, 박자 맞춤: 8분, 셋잇단, 16분, 여섯잇단, 32분)마다 그 모양의 진폭 변조가 걸리고,
   날갯짓마다 화음 음(으뜸, 5도, 옥타브, 장3도 위 옥타브, 5도 위 옥타브 …, 범위 q1)을 하나씩 울린다(아르페지오). 각 음은 이슬(q4)만큼 남는다.
   단맛(q8) 바탕 사인(꿀), 날개 깊이(q6) 진폭 변조 깊이, 시머(q2) 각 음의 2·3배음, 반짝임(q3) 아주 높은 짧은 삑, 날기(q7) 좌우로 날아다님 */
const RG_HARP=[0,7,12,16,19,24];
RGN.hampyeong={room:[.75,2.3,.35,.28],g:0.92,poly:6,
 I(v,p){const f=rgF(v,p);v.f=f;v.wp=.999;v.k=0;v.N=[];v.sp=[];v.bph=Math.random();v.fl=Math.random()*9;v.dk=Math.exp(-ISR/(.6+p.q4*2.4));v.ea=1;rgEnvI(v,.003);rgPan(v,p,f);},
 T(v,p,S){const e=rgEnv(v,p);v.ea*=v.dk;const rate=(p.bpm||120)/60*[2,3,4,6,8][Math.min(4,Math.floor(p.q5*5))];const fb=v.f*S.rgBn;
  v.wp+=rate*ISR;if(v.wp>=1){v.wp-=1;if(!v.rel){const n=1+Math.round(p.q1*5);const st=RG_HARP[v.k++%n];const ff=fb*Math.pow(2,st/12);if(ff<SR*.3){v.N.push({ph:0,f:ff,t:0,a:v.ea,k:Math.exp(-ISR/(.03+p.q4*.5))});if(v.N.length>6)v.N.shift();}}}
  const x=v.wp;const w=x<.22?Math.sin(x/.22*1.5708):Math.cos((x-.22)/.78*1.5708)**2;const am=1-p.q6+p.q6*w;
  v.bph+=fb*ISR;if(v.bph>=1)v.bph-=1;let y=(rgS(v.bph)+p.q2*.25*sn(2*v.bph))*p.q8*.5*v.ea*am;
  for(const q of v.N){q.ph+=q.f*ISR;if(q.ph>=1)q.ph-=1;y+=(rgS(q.ph)+p.q2*(.35*sn(2*q.ph)+.15*sn(3*q.ph)))*q.a*.45*(.4+.6*am);q.a*=q.k;}
  if(p.q3>.01&&!v.rel&&Math.random()<p.q3*12*ISR&&v.sp.length<4)v.sp.push({ph:0,f:Math.min(SR*.4,fb*[4,6,8][Math.floor(Math.random()*3)]),t:0});
  for(let i=v.sp.length-1;i>=0;i--){const s=v.sp[i];s.ph+=s.f*ISR;if(s.ph>=1)s.ph-=1;const u=s.t++*ISR;if(u>.06){v.sp.splice(i,1);continue;}y+=rgS(s.ph)*Math.sin(Math.PI*u/.06)*.08*p.q3*v.ea;}
  v.fl+=ISR;const pan=p.q7*Math.sin(v.fl*1.4)*Math.cos(v.fl*.9+1);y*=e;v.t++;v.sd=y*pan*.6;rgDone(v,y,.2);return y*.55;},
 L(v,p){}};

/* ===== 영광 (lead): 배음 창법(흐미, 후메이 시기트). 법성포 =====
   성문 펄스: 로젠버그(1971) 흐름 파형의 미분(열림 구간 사인, 닫힘 구간 짧은 하강). 목소리(q1)가 셀수록 닫힘이 짧아져 밝아진다.
   성도: 첫 포먼트(모음 q5, 300–800Hz) + 날카로운 둘째 포먼트(같은 주파수 공진기 둘을 이어 매우 뾰족하게, 초점 q3)가
   배음(q2, 4–14번째)을 하나 골라 휘파람처럼 크게 들린다. 둘째·셋째 포먼트가 합쳐지는 실제 배음 창법과 같은 원리.
   선율(q4) 누르는 동안 고르는 배음이 반 박자마다 걷고(6, 8, 9, 10, 12 …), 쓸기(q6) 배음 사이를 미끄러지는 시간,
   으르렁(q7) 한 주기 건너 펄스를 작게 해서 한 옥타브 아래 울림(카르기라), 숨(q8) 기식 잡음 */
const RG_OVM=[0,2,3,4,2,0,-1,0];
RGN.yeonggwang={room:[.55,1.6,.5,.26],g:3.0,poly:4,
 I(v,p){const f=rgF(v,p);v.f=f;v.ph=Math.random();v.alt=0;v.F1=new SVF();v.Fa=new SVF();v.Fb=new SVF();v.F3=new SVF();v.ht=4+p.q2*10;v.mi=0;v.mt=0;rgEnvI(v,.04);rgPan(v,p,f);},
 T(v,p,S){const e=rgEnv(v,p);const fb=v.f*S.rgBn*rgVib(v,5,6,.4);v.ph+=fb*ISR;if(v.ph>=1){v.ph-=1;v.alt^=1;}const q=v.ph;
  const Op=.5-p.q1*.12,Cl=.16-p.q1*.1;let g=q<Op?Math.sin(Math.PI*q/Op)*.5*Math.PI/Op:q<Op+Cl?-Math.sin(1.5708*(q-Op)/Cl)*1.5708/Cl:0;g*=Cl*.6;
  if(v.alt)g*=1-p.q7*.65;g+=rgN()*p.q8*.12*(q<Op?1:.3);
  if(p.q4>.01&&!v.rel&&--v.mt<=0){v.mt=SR*30/(p.bpm||120);v.mi++;}const mel=p.q4>.01?RG_OVM[v.mi&7]*p.q4:0;const ht=Math.min(4+p.q2*10+mel,SR*.42/fb);
  v.ht+=(ht-v.ht)*(1-Math.exp(-1/((.01+p.q6*.35)*SR)));const f2=fb*v.ht,k2=1/(6+p.q3*55);
  v.F1.run(g,gtan(300+p.q5*500),.3);v.Fa.run(g,gtan(f2),k2);v.Fb.run(v.Fa.bp*k2,gtan(f2),k2);v.F3.run(g,gtan(2700),.2);
  let y=v.F1.bp*.3*.6+v.Fb.bp*k2*(1.2+p.q3)+v.F3.bp*.2*.1+g*.04;v.t++;return y*e*.9;},
 L(v,p){}};

/* ===== 장성 (pad): 낙엽 소리. 백양사 단풍, 장성호 =====
   잎이 부딪히는 짧은 딱 소리를 포아송 과정으로 낸다(잎 q1이 밀도 15–900/초, 돌풍 q4가 밀도를 출렁이게).
   딱 소리마다 2–9kHz 사이 무작위 대역(바스락 q5가 밝기와 크기)으로 깎는다. 같은 딱 소리가 기본음 배음 1..6에 맞춘 공진기 묶음
   (울림 q6이 길이)을 울려 잎들이 화음을 노래하는 패드가 된다(패드 q2). 반영(q8) 호수에 비친 한 옥타브 아래 공진기,
   바람(q7) 부드러운 바람 잡음, 흐름(q3) 딱 소리마다 좌우 자리가 흩어짐 */
RGN.jangseong={room:[.6,2.2,.45,.3],g:3.6,poly:6,
 I(v,p){const f=rgF(v,p);v.f=f;v.mb=new RgMB(8,1);const T=.4+p.q6*2.6;for(let h=1;h<=6;h++)v.mb.add(f*h,Math.pow(h,-.55),T*Math.pow(h,-.3));if(p.q8>.01)v.mb.add(f*.5,p.q8*1.3,T*1.3);
  v.ce=0;v.cb=new SVF();v.cg=gtan(4000);v.gs=Math.random()*9;v.cp=0;v.wn=new SVF();v.exl=new SVF();rgEnvI(v,.2+(1-p.q1)*.3);rgPan(v,p,f);},
 T(v,p,S){const e=rgEnv(v,p);v.gs+=ISR*.4;const gust=1-p.q4+p.q4*(.5+.5*Math.sin(v.gs*1.3)*Math.sin(v.gs*.47+1))**2;const D=(15+p.q1*p.q1*900)*gust;
  if(!v.rel&&Math.random()<D*ISR){v.ce=.3+Math.random()*.7;v.cg=gtan(Math.min(SR*.42,(2000+Math.random()*7000)*(.5+p.q5*.7)));v.cp=rgN()*p.q3;}
  const x=rgN()*v.ce;v.ce*=.93;v.cb.run(x,v.cg,1.4);const leaf=v.cb.bp*(.18+p.q5*.4);v.exl.run(x,gtan(1500),.9);
  const pad=v.mb.tick(v.exl.lp*3+rgN()*.03*e)*p.q2*.9;let y=leaf*(1-p.q2*.4)+pad;if(p.q7>.01){v.wn.run(rgN(),gtan(500+gust*600),.7);y+=v.wn.lp*p.q7*.12*gust;}
  y*=e;v.t++;v.sd=leaf*v.cp*e*.6;return y;},
 L(v,p){}};

/* ===== 완도 (fx): 물속 소나 핑. 청해진, 전복 양식장 =====
   핑(q1 길이): 사인 펄스. 처프(q4) 펄스 동안 위에서 기본음으로 내려오는 FM 훑기(능동 소나의 LFM 핑), 링 변조(q3) 1.5배 반송파와 곱해 금속 쇳소리,
   선체 공진: 기본음 공진기가 펄스를 받아 길게 '피잉' 운다. 깊이(q2) 물속 저역 통과(깊을수록 어둡게), 거품(q7) 작은 오름 처프,
   함대(q8) 다른 배가 0.4·0.9초 뒤 5도 위·4도 아래에서 대답, 메아리(q5)·거리(q6): 공용 핑퐁 지연(해저에서 돌아오는 메아리, 돌 때마다 더 어둡게) */
RGN.wando={room:[.8,2.5,.45,.3],g:1.3,poly:8,bus:1,
 I(v,p){const f=rgF(v,p);v.f=f;v.Lp=.015+p.q1*p.q1*.5;v.ph=0;v.rph=0;v.mb=new RgMB(2,1);v.mb.add(f,1,.6+p.q1*2);v.mb.add(f*2.01,.25,.4+p.q1);v.lp=new SVF();v.bb=[];
  v.fl=p.q8>.02?[{t:Math.round(SR*.4),r:1.4983,ph:0,pn:.7},{t:Math.round(SR*.9),r:.7492,ph:0,pn:-.7}]:[];rgPan(v,p,f);},
 T(v,p,S){const t=v.t*ISR;const fb=v.f*S.rgBn;let s=0;
  if(t<v.Lp){const pe=Math.min(1,t/.003)*Math.min(1,(v.Lp-t)/.006);const fi=fb*Math.pow(2,p.q4*(1-t/v.Lp));v.ph+=fi*ISR;if(v.ph>=1)v.ph-=1;s=rgS(v.ph)*pe;}
  let sd=0;for(const F of v.fl){const u=v.t-F.t;if(u<0||u>v.Lp*SR)continue;const pe=Math.min(1,u/(.003*SR))*Math.min(1,(v.Lp*SR-u)/(.006*SR));F.ph+=fb*F.r*ISR;if(F.ph>=1)F.ph-=1;const z=rgS(F.ph)*pe*p.q8*.6;s+=z;sd+=z*F.pn;}
  v.rph+=fb*1.5*ISR;if(v.rph>=1)v.rph-=1;s=s*(1-p.q3*.7)+s*rgS(v.rph)*p.q3*1.2;let y=s*.5+v.mb.tick(s)*.9;
  if(p.q7>.01&&Math.random()<p.q7*8*ISR&&v.bb.length<5)v.bb.push({ph:0,f:800+Math.random()*1800,t:0});
  for(let i=v.bb.length-1;i>=0;i--){const b=v.bb[i];const u=b.t++*ISR;if(u>.05){v.bb.splice(i,1);continue;}b.ph+=b.f*(1+u*8)*ISR;if(b.ph>=1)b.ph-=1;y+=rgS(b.ph)*Math.exp(-u/.012)*.12*p.q7;}
  v.lp.run(y,gtan(Math.min(SR*.42,10000*Math.pow(2,-p.q2*4.5))),.8);y=v.lp.lp;rgSend(S,y*p.q5);v.t++;if(t>v.Lp)rgDone(v,y,.2);v.sd=sd*.4;return y*.6;},
 L(v,p){v.mb.damp(Math.max(.1,p.r));},
 post(S,p,L,R,n){if(!S.wd)S.wd={b:[new Float32Array(48000),new Float32Array(48000)],w:0,l:[0,0]};const W=S.wd;const D=Math.min(47000,Math.round((.12+p.q6*.6)*SR));const fb=p.q5*.72;const k=.35+.4*(1-p.q2);
  for(let i=0;i<n;i++){let r=W.w-D;if(r<0)r+=48000;const a=W.b[0][r],b=W.b[1][r];W.l[0]+=(a-W.l[0])*k;W.l[1]+=(b-W.l[1])*k;
   W.b[0][W.w]=S.rgB[i]+W.l[1]*fb;W.b[1][W.w]=W.l[0]*fb;W.w=(W.w+1)%48000;L[i]+=W.l[0]*.8;R[i]+=W.l[1]*.8;}}};

/* ===== 진도 (pad): 운림산방 먹 번짐. 소치 허련의 화실 앞 연못 =====
   음원: DSF(Moorer 1976, 이산 합 공식) Σ a^k·sin((k+1)θ)를 닫힌 꼴로 계산해 배음 수를 나이퀴스트 아래로 정확히 자른 부드러운 톱니.
   먹(q4)이 a(0.3–0.9), 위아래로 아주 조금 어긋난 둘. 번짐: 좌우 귀마다 다른 길이(소수 ms)의 올패스 네 개를 잇고
   계수 g를 첫 0.12초 안에 확산(q3)까지 올린다(계수가 움직이는 동안은 음이 조금 밀리므로 차오르는 동안에 끝낸다).
   올패스는 크기를 바꾸지 않고 시간만 흩으므로 음은 그대로인데 소리의 윤곽이 물에 떨어진 먹처럼 풀린다.
   번짐 시간(q2) 동안 저역 통과가 열리고(물 q5) 좌우 폭이 넓어진다(퍼짐 q1): 먹이 물에 퍼지듯 색과 폭이 천천히 번진다.
   소용돌이(q6) 올패스 길이를 천천히 흔듦, 한지(q7) 붓이 종이를 스치는 아주 작은 잡음, 방울(q8) 첫 순간 먹 방울이 떨어지는 작은 소리 */
const RG_APD=[[211,331,467,619],[241,359,503,683]];
RGN.jindo={room:[.8,2.8,.4,.3],g:0.82,poly:6,
 I(v,p){const f=rgF(v,p);v.f=f;v.ph=[Math.random(),Math.random()];v.Nh=Math.max(1,Math.min(60,Math.floor(SR*.45/(f*1.01))));v.a=.3+p.q4*.6;
  v.ap=RG_APD.map(ch=>ch.map(d=>({b:new Float32Array(1024),d:d*(SR/48000),w:0})));v.lp=[new SVF(),new SVF()];v.sw=Math.random();v.pn=new SVF();v.dr=0;rgEnvI(v,.12+p.q2*.6);rgPan(v,p,f);},
 T(v,p,S){const e=rgEnv(v,p);const t=v.t*ISR;const Tb=.4+p.q2*4;const bl=1-Math.exp(-t/Tb);const fb=v.f*S.rgBn*ISR;const a=v.a,N=v.Nh,aN=Math.pow(a,N);let src=0;
  for(let j=0;j<2;j++){v.ph[j]+=fb*(j?1.0012:.9988);if(v.ph[j]>=1)v.ph[j]-=1;const q=v.ph[j];const c1=rgS((q+.25)%1),s1=rgS(q);const qn=(q*(N+1))%1;const cN=rgS((qn+.25)%1),sN=rgS(qn);
   const den=1-2*a*c1+a*a;src+=((s1-aN*sN)*(1-a*c1)-(c1-aN*cN)*(-a*s1))/den;}src*=(1-a)*.5;
  if(t<.25&&p.q8>.01)src+=Math.sin(RG2PI*v.f*3*t*(1+t*4))*Math.exp(-t/.03)*p.q8*.5;
  if(p.q7>.01){v.pn.run(rgN(),gtan(2500),.8);src+=v.pn.bp*p.q7*.08;}
  const g=p.q3*.75*(1-Math.exp(-t/.12));v.sw+=ISR*.11;const md=p.q6*18*Math.sin(v.sw*RG2PI);const out=[0,0];
  for(let c=0;c<2;c++){let x=src;for(let j=0;j<4;j++){const A=v.ap[c][j];let rp=A.w-A.d-(j&1?md:-md);if(rp<0)rp+=1024;const i0=rp|0,fr=rp-i0;const z=A.b[i0&1023]*(1-fr)+A.b[(i0+1)&1023]*fr;const w=x-g*z;A.b[A.w]=w;A.w=(A.w+1)&1023;x=g*w+z;}
   v.lp[c].run(x,gtan(Math.min(SR*.42,250*Math.pow(2,(1.5+p.q5*5.5)*bl+.5))),.75);out[c]=v.lp[c].lp;}
  const m=(out[0]+out[1])*.5,s=(out[0]-out[1])*.5*(.3+p.q1*2.2)*bl;v.t++;v.sd=s*e*.8;return m*e*.8;},
 L(v,p){}};

/* ===== 신안 (lead): 1004개 사인 떼. 1004개의 섬, 천사대교, 증도 염전 =====
   보이스 하나에 사인 251개, 네 음 화음이면 1004개. 사인마다 배음 h(1..덩이 수 q5)를 정하고 그 둘레에 흩어 둔다(떼 q1: ±0–40센트, 짝을 지어 대칭).
   첫 사인은 기본음 정확한 자리의 '닻'(음정을 잡아 줌). 떠돎(q4) 사인마다 다른 느린 주기로 음이 흔들림, 따뜻함(q2) 배음 기울기,
   옥타브(q6) 일부를 두세 배 위 덩이로, 결정(q7) 일부를 비조화 높은 자리에(소금 결정의 반짝임), 소금(q3) 무작위 사인이 잠깐 반짝,
   숨(q8) 사인마다 느린 크기 숨쉬기. 주파수는 128표본마다 다시 계산하고 그 사이는 복소 회전(재귀 사인 발진기, 크기는 계산할 때마다 바로잡음)으로 돈다 */
RGN.sinan={room:[.7,2.3,.3,.3],g:0.6,poly:4,
 I(v,p){const f=rgF(v,p);v.f=f;const NP=251;v.NP=NP;const A=n=>new Float64Array(n);v.br=A(NP);v.ph=A(NP);v.re=A(NP);v.im=A(NP);v.cs=A(NP);v.sk=A(NP);v.a=A(NP);v.da=A(NP);v.a0=A(NP);v.lr=A(NP);v.lq=A(NP);v.tw=A(NP);
  const nh=1+Math.round(p.q5*7);let s2=0;
  for(let i=0;i<NP;i++){let h=1,d=0;if(i%2){const u=Math.random();h=1+Math.floor(Math.pow(u,1.8)*nh);if(Math.random()<p.q6*.4)h*=Math.random()<.6?2:4;d=p.q1*40*Math.sqrt(Math.random());v.dd=d;v.dh=h;}else if(i){h=v.dh;d=-v.dd;}
   let r=h*Math.pow(2,d/1200);if(i&&Math.random()<p.q7*.3)r=(6+Math.random()*10)*Math.pow(1+Math.random(),.05);
   v.br[i]=r;const ph0=Math.random()*RG2PI;v.re[i]=Math.cos(ph0);v.im[i]=Math.sin(ph0);v.lr[i]=.05+Math.random()*.35;v.lq[i]=Math.random();const a=(i?1:20)*Math.pow(r,-(.4+p.q2*1.4))*(r*f<SR*.44?1:0);v.a0[i]=a;s2+=a*a;}
  const nm=.5/Math.sqrt(s2);for(let i=0;i<NP;i++)v.a0[i]*=nm;v.cnt=0;rgEnvI(v,.04+(1-p.q1)*.05);rgPan(v,p,f);},
 T(v,p,S){if(--v.cnt<=0){v.cnt=128;const t=v.t*ISR,fb=v.f*S.rgBn*ISR,NP=v.NP;if(p.q3>.01&&Math.random()<p.q3*.8)v.tw[1+Math.floor(Math.random()*(NP-1))]=1;
   /* 128표본마다: 떠돎·숨쉬기는 표 사인(sn), 회전 계수도 표 사인으로(크기 오차는 아래에서 바로잡음) */
   for(let i=0;i<NP;i++){const ph=v.lr[i]*t+v.lq[i];const q=fb*v.br[i]*(i?1+p.q4*.006*sn(ph):1);v.cs[i]=sn(q+.25);v.sk[i]=sn(q);const re=v.re[i],im=v.im[i],m=1.5-.5*(re*re+im*im);v.re[i]=re*m;v.im[i]=im*m;let a=v.a0[i]*(1-p.q8*.7*(.5+.5*sn(ph*.7+.25)));if(v.tw[i]>.002){a*=1+v.tw[i]*3;v.tw[i]*=.85;}v.da[i]=(a-v.a[i])/128;}}
  const e=rgEnv(v,p);let y=0;const NP=v.NP,re=v.re,im=v.im,cs=v.cs,sk=v.sk,a=v.a,da=v.da;
  for(let i=0;i<NP;i++){const r=re[i],m=im[i],c=cs[i],s=sk[i];re[i]=r*c-m*s;const q=r*s+m*c;im[i]=q;y+=q*a[i];a[i]+=da[i];}
  v.t++;return y*e;},
 L(v,p){}};

/* =========================== 공용 엔진 래퍼 =========================== */
function rgMk(id){const R=RGN[id];return[
 (v,p,S)=>{v.t=0;v.pk=0;v.q=0;v.pp=p;v.S=S;R.I(v,p,S);},
 (v,p,k,S)=>{glide(v,p,k);v.sd=0;const y=R.T(v,p,S);if(!(y===y)||!(v.sd===v.sd)){v.dead=true;v.sd=0;return 0;}const g=R.g*vel(v);if(v.sd)v.sd*=g*(v.kill?1-v.kill/96:1);return y*g;},
 (v,p)=>{R.L(v,p);},
 (v)=>{const p=v.pp;if(!p)return;v.n=v.tn;v.cn=v.tn;v.t=0;v.pk=0;v.q=0;v.rel=false;v.kr=0;R.I(v,p,v.S);}];}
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
for(const id in RGN){const e='rg_'+id;const R=RGN[id];ENG[e]=rgMk(id);POLY[e]=R.poly||8;
 HOOK[e]={prep(S,p,k,n){S.rgBn=Math.pow(2,(S.bend||0)/12);S.rgI=-1;if(R.bus){if(!S.rgB)S.rgB=new Float32Array(128);S.rgB.fill(0);}if(R.prep)R.prep(S,p,n);},
  lfo(S){S.rgI++;},
  post(S,p,k,L,R2,n){if(R.post)R.post(S,p,L,R2,n);if(R.pz){if(!S.rgP)S.rgP=new RgPrism();S.rgP.run(L,R2,n,p.q5??0);}
   if(!S.rgR)S.rgR=new RgRoom();const rm=R.room;const sp=p.spc??.5;S.rgR.run(L,R2,n,cl(rm[0]*(.6+sp*.8),0,1),rm[1]*(.5+sp),rm[2],cl(rm[3]*sp*2,0,1));}};}
