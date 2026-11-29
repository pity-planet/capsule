/* ===================== 피아노 (물리 모델): pno =====================
   기준: J. Bank, V. Välimäki 외 "Physics-based sound synthesis of the piano"(Helsinki Univ. of Technology, 2000),
   J. Rauhala, V. Välimäki "Tunable dispersion filter design for piano synthesis"(IEEE SPL 2006),
   V. Välimäki 외 "Physical modeling of plucked string instruments..."(손실 필터), A. Chaigne, A. Askenfelt(해머 접촉 시간)
   - 현: 단일 지연 고리(지연선 + Thiran 분수 지연 + 1차 올패스 M단 분산 필터 + 1극 손실 필터)
   - 인하모닉: f_k = k·f0·√(1 + B·k²). 올패스 계수는 노트를 처음 칠 때 앞 10개 배음이 목표에 맞도록 수치로 찾고 저장해 둔다
   - 유니즌: 저음 1현, 중저음 2현, 그 위 3현. 디튠으로 맥놀이와 두 단계 감쇠(현 사이 결합은 근사: 브리지에서 합치기만 함)
   - 해머: 접촉 시간 0.5–4ms(세기가 세고 해머가 단단할수록 짧음, 저음일수록 길다), 펠트 경도는 세기에 따라 단단해지는 저역 통과로 근사
   - 타현 위치 β: 들뜬 신호를 βN 표본 뒤의 반전 신호와 합쳐 빗살 모양 스펙트럼(1/β 배음이 비는 효과)
   - 댐퍼: 건반을 떼면 약 20ms에 걸쳐 손실을 키운다. 맨 위 1.5옥타브(90번 노트 이상)는 댐퍼 없음
   - 사운드보드: 기기 하나에 짧은 4선 FDN과 몸통 공진(근사). CP-70은 사운드보드 대신 피에조 픽업(고역 강조, 약한 비선형)
   근사: 현 사이 결합, 사운드보드 실측 임펄스 응답 대신 FDN, 해머의 비선형 압축 모델 대신 접촉 시간 펄스 */
const PNO_AP=new Map();
/* 1차 올패스 위상 지연(라디안): θ(ω) = ω - 2·atan(a·sinω / (1 + a·cosω)) */
function pnoTh(a,w){return w-2*Math.atan(a*Math.sin(w)/(1+a*Math.cos(w)));}
function pnoDesign(f0,B,M){const key=f0.toFixed(2)+'|'+B.toExponential(3)+'|'+M;if(PNO_AP.has(key))return PNO_AP.get(key);
 const w0=2*Math.PI*f0*ISR;const K=Math.min(10,Math.floor(SR*.4/f0));
 const err=a=>{const Nt=(2*Math.PI-M*pnoTh(a,w0))/w0;let e=0;for(let k=2;k<=K;k++){const wt=w0*k*Math.sqrt(1+B*k*k);if(wt>Math.PI*.9)break;let w=wt;
   for(let it=0;it<8;it++){const g=w*Nt+M*pnoTh(a,w)-2*Math.PI*k;const h=1e-5;const d=Nt+M*(pnoTh(a,w+h)-pnoTh(a,w))/h;w-=g/d;}e+=Math.pow(Math.log(w/wt),2);}return e;};
 let lo=-.95,hi=0;for(let it=0;it<40;it++){const m1=lo+(hi-lo)*.382,m2=lo+(hi-lo)*.618;if(err(m1)<err(m2))hi=m2;else lo=m1;}
 const a=(lo+hi)/2;const r={a,Nt:(2*Math.PI-M*pnoTh(a,w0))/w0};PNO_AP.set(key,r);return r;}
/* 손실 필터 H(z)=(1-b)/(1-b·z⁻¹): 고역이 저역보다 R배 빨리 줄도록 b를 찾는다 */
const pnoH=(b,w)=>(1-b)/Math.sqrt(1-2*b*Math.cos(w)+b*b);
/* b: 고역(wh)이 기본음(w0)보다 R배 빨리 줄도록. 비율은 기본음 기준 */
function pnoLoss(g0ln,R,w0,wh){if(R<=1||wh<=w0)return 0;const want=g0ln*(R-1);
 /* 직류 이득이 1을 넘지 않도록: 기본음에서 필터 혼자 줄이는 양이 전체 목표 손실보다 작아야 한다 */
 let bm=0,bh=.95;for(let i=0;i<30;i++){const b=(bm+bh)/2;if(Math.log(pnoH(b,w0))>g0ln)bm=b;else bh=b;}let lo=0,hi=bm*.98;for(let i=0;i<40;i++){const b=(lo+hi)/2;if(Math.log(pnoH(b,wh)/pnoH(b,w0))>want)lo=b;else hi=b;}return (lo+hi)/2;}
class PStr{constructor(f0,B,T60,Rh,M,det){this.M=M;const f=f0*Math.pow(2,det/1200);const d=pnoDesign(f,B,M);this.a=d.a;
  const g0ln=-6.9078/(T60*f);const w0=2*Math.PI*f*ISR,wh=2*Math.PI*Math.min(Math.max(3000,f*3),SR*.4)*ISR;const b=pnoLoss(g0ln,Rh,w0,wh);this.b=b;this.g=Math.min(.99999,Math.exp(g0ln)/pnoH(b,w0));this.gd=this.g;/* 기본음에서 T60, 직류 이득은 1 미만 */
  let Nt=d.Nt-b/(1-b);/* 손실 필터의 저역 지연을 뺀다 */let Ni=Math.floor(Nt-.5);const fr=Nt-Ni;this.c=(1-fr)/(1+fr);/* Thiran 1차 */
  this.N=Math.max(2,Ni);this.buf=new Float32Array(this.N+2);this.w=0;this.ap=new Float64Array(M*2);this.tx=0;this.ty=0;this.ly=0;}
 tick(x){const N=this.N;let y=this.buf[this.w];/* N표본 전 */
  const t=this.c*y+this.tx-this.c*this.ty;this.tx=y;this.ty=t;y=t;/* 분수 지연 */
  const a=this.a,A=this.ap;for(let m=0;m<this.M;m++){const x1=A[2*m],y1=A[2*m+1];const o=a*y+x1-a*y1;A[2*m]=y;A[2*m+1]=o;y=o;}/* 분산 */
  this.ly=(1-this.b)*y+this.b*this.ly;y=this.ly*this.g;/* 손실 */
  this.buf[this.w]=y+x;this.w=(this.w+1)%N;return y;}}
const PNT=[{sb:1,body:.22,B:1,dec:1,ham:1},{sb:.8,body:.32,B:1.8,dec:.6,ham:1.1},{sb:.9,body:.18,B:.9,dec:.85,ham:3.2},{sb:0,body:0,B:2.2,dec:.45,ham:.8}];/* grand, upright, felt, cp-70 */
function pnoI(v,p,S){const ty=p.typ|0,T=PNT[ty]||PNT[0];const n=Math.max(21,Math.min(108,v.n+(p.tune||0)));const f0=mtof(n);v.f0=f0;const vel=v.vel;
 const hard=cl((p.hard??.5)*(.35+.75*vel),0,1);
 /* B: 저음 약 2e-4, 고음 쪽으로 커진다(실측 경향). inh 노브가 배율 */
 const B=T.B*(.3+(p.inh??.5)*1.4)*(.9e-4*Math.pow(2,(n-21)/12*.8)+1.5e-4*Math.pow(2,-(n-21)/12));/* A0 약 2.4e-4, C4 약 5e-4, C7 약 3e-3 (Fletcher·Conklin 측정 경향) */
 const T60=Math.max(.4,(p.dec??1)*T.dec*28*Math.pow(2,-(n-21)/12*.62));const Rh=1+5*Math.pow(2,(n-21)/12*.25)*(1-(p.tone??.6)*.6);
 const M=n<45?8:n<70?5:3;const ns=n<32?1:n<48?2:3;const dt=(p.det??1)*(n<60?1:.8);
 v.st=[];for(let i=0;i<ns;i++){const c=ns===1?0:ns===2?(i?dt:-dt)*.5:[-dt,0,dt*.8][i];v.st.push(new PStr(f0,B,T60*(i===0?1:1.15),Rh,M,c*(.7+.3*Math.random())));}
 /* 해머 접촉 시간과 펠트 */
 const tc=Math.min(.012,(.0006+.0034*Math.pow(1-hard,1.5))*(1+Math.max(0,60-n)/60*.9)*T.ham);v.hn=Math.max(4,Math.round(tc*SR));v.hi=0;v.hamp=(.25+.75*vel)*1.4;
 v.hlp=1-Math.exp(-2*Math.PI*Math.min(SR*.45,(700+9000*hard*hard)*(ty===2?.35:1))*ISR);v.hl=0;v.hl2=0;
 const N0=v.st[0].N;v.bd=Math.max(1,Math.round((p.pos??.12)*N0));v.eb=new Float32Array(v.bd+1);v.ew=0;
 /* 들뜸 보정: 해머 펄스·펠트 저역 통과·타현 빗살이 기본음에서 얼마나 깎이는지 계산해 저·중·고음의 현 레벨을 고르게(고음으로 갈수록 약간 작게, 실기 경향) */
 {const w0=2*Math.PI*f0*ISR;let re=0,im=0,dc=0;for(let i=0;i<v.hn;i++){const x=.5-.5*Math.cos(2*Math.PI*i/v.hn);re+=x*Math.cos(w0*i);im-=x*Math.sin(w0*i);dc+=x;}
  const P=Math.hypot(re,im)/dc,C=Math.abs(2*Math.sin(w0*v.bd/2)),fc=(700+9000*hard*hard)*(ty===2?.35:1),Lh=1/(1+Math.pow(f0/fc,2));v.hamp*=Math.pow(cl(.35/Math.max(.02,P*C*Lh),.5,40),.7)*Math.pow(2,-(n-60)/12*.35)*(ty===2?.55:1);}
 v.damp=n<90;v.dg=1;v.rel2=0;v.t=0;v.q=0;v.ty=ty;v.thump=(p.nz??.3)*(.3+.7*vel)*(ty===2?1.8:1);
 const pan=cl((n-64)/36,-1,1)*(p.spr??.5);v.pl=Math.cos((pan+1)*Math.PI/4);v.pr=Math.sin((pan+1)*Math.PI/4);v.g=.3/Math.sqrt(ns);}
function pnoRT(v){}
function pnoRel(v,p){if(!v.damp)return;v.rel2=1;v.gR=Math.exp(-6.9078/(Math.max(.05,p.r??.3)*v.f0));v.dk=1-Math.exp(-1/(.02*SR));v.dthud=1;}/* 댐퍼: 고리 이득을 20ms에 걸쳐 r초 감쇠 쪽으로 */
function pnoR(v,p,k,S){const t=v.t++;let x=0;
 if(v.hi<v.hn){const ph=v.hi/v.hn;x=.5-.5*Math.cos(2*Math.PI*ph);v.hi++;x*=v.hamp;}/* 해머 힘 펄스(올린 코사인) */
 v.hl+=(x-v.hl)*v.hlp;v.hl2+=(v.hl-v.hl2)*v.hlp;x=v.hl2;
 const e=x-v.eb[v.ew];v.eb[v.ew]=x;v.ew=(v.ew+1)%v.eb.length;/* 타현 위치 빗살 */
 let y=0;const st=v.st;for(let i=0;i<st.length;i++)y+=st[i].tick(e*.5);
 if(v.rel2){for(const s of st)s.g+=(v.gR-s.g)*v.dk;}
 /* 기계 소음: 해머가 칠 때 낮은 쿵, 댐퍼가 닿을 때 작은 소리 */
 if(t<SR*.04)y+=Math.sin(t*ISR*2*Math.PI*(v.ty===2?55:85))*Math.exp(-t*ISR*70)*v.thump*.3;
 if(v.dthud){v.dthud+=1;if(v.dthud<SR*.03)y+=(Math.random()*2-1)*Math.exp(-v.dthud*ISR*120)*v.thump*.02;else v.dthud=0;}
 y*=v.g;const a=Math.abs(y);v.pk=Math.max(v.pk||0,a);if(a<v.pk*1e-4&&t>SR*.2){if(++v.q>SR*.08)v.dead=true;}else v.q=0;return y;}/* 처음 크기보다 80dB 작아지면 끝 */
Object.assign(ENG,{pno:[pnoI,pnoR,pnoRel,pnoRT]});POLY.pno=14;
/* 사운드보드(근사): 짧은 4선 FDN + 몸통 공진. CP-70: 피에조 픽업 */
HOOK.pno={post(S,p,k,L,R,n){const ty=p.typ|0,T=PNT[ty]||PNT[0];
 if(!S.pnb){S.pnb={d:[443,557,661,797].map(l=>({b:new Float32Array(Math.ceil(l*SR/44100)+2),w:0,lp:0})),bq:new BQ2(),hp:0,hx:0,pz:new BQ2()};}
 const P=S.pnb;if(P.ty!==ty){P.ty=ty;const f=ty===1?180:ty===2?140:110;const w=2*Math.PI*f/SR,q=1.2,al=Math.sin(w)/(2*q),A=Math.pow(10,(ty===1?4:3)/40);const a0=1+al/A;
  Object.assign(P.bq,{b0:(1+al*A)/a0,b1:-2*Math.cos(w)/a0,b2:(1-al*A)/a0,a1:-2*Math.cos(w)/a0,a2:(1-al/A)/a0});P.pz.lp(7000,.6,SR);}
 const fb=ty===1?.62:.7,mix=T.sb*(.18+(p.bod??.5)*.25),dmp=ty===1?.45:.35;
 for(let i=0;i<n;i++){let x=(L[i]+R[i])*.5;
  if(ty===3){/* CP-70: 피에조는 고역을 살리고 약하게 찌그러진다 */const hp=x-P.hx+.995*P.hp;P.hx=x;P.hp=hp;const y=th(hp*1.6)/1.6+(hp-P.pz.run(hp))*.35;L[i]+=y-x;R[i]+=y-x;continue;}
  const o=P.d.map(d=>d.b[d.w]);const s=(o[0]+o[1]+o[2]+o[3])*.5;
  for(let j=0;j<4;j++){const d=P.d[j];d.lp+=((o[j]-s)*fb-d.lp)*(1-dmp);d.b[d.w]=x+d.lp;d.w=(d.w+1)%d.b.length;}
  const body=P.bq.run(x)-x;const l=(o[0]+o[2])*mix+body*T.body,r=(o[1]+o[3])*mix+body*T.body;L[i]+=l;R[i]+=r;}}};
