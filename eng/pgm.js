/* ---------------- Pigments 스타일 (pgm) ----------------
   기준: Arturia Pigments 사용 설명서(Engines, Wavetable engine, Analog engine, Filters, Routing 장)
   - 엔진 두 개를 섞는다. 여기서 엔진 1 = Wavetable, 엔진 2 = Analog(설명서의 두 가지 기본 엔진 종류)
   - Wavetable 엔진: 위치(POSITION), 모듈레이터 발진기(COARSE, 사인)로 FM(선형·지수), 위상 변조, 링 모듈레이션, 위상 왜곡(PD), 웨이브폴딩, 유니슨(Classic, Super, Chord)
   - Analog 엔진: 발진기 3개(톱니, 사각(PW), 삼각, 사인), OSC2를 OSC1에 하드 싱크, OSC3 → OSC1·2 FM, 노이즈, 엔진 볼륨
   - 엔진마다 FILTER MIX(필터 1 ↔ 필터 2로 보내는 비율), 필터 라우팅 병렬/직렬(직렬이면 필터 1 출력이 필터 2로)
   - 필터 종류: Multimode, SEM, Mini, Jup-8, Comb, Phaser, Formant
   근사
   - 원래 웨이브테이블 대신 앱 표 18종, PD·웨이브폴드 곡선, 모듈레이터는 보이스마다 사인 하나(유니슨 보이스마다가 아님)
   - Analog 엔진 유니슨 없음, OSC3 싱크 없음(OSC3은 FM 소스로 먼저 돈다), Sample·Harmonic 엔진과 Utility 엔진 없음, 필터 모델은 공용 SVF·래더·콤·페이저·포먼트로 근사
   - 변조 행렬 대신 고정 목적지(ENV2 → 컷오프·위치, LFO1 → 위치·컷오프·피치, LFO2 → 변조 양·컷오프 2), 엔벨로프 곡선 */
function pgPD(a,ph){const d=.5-a*.48;return ph<d?ph*.5/d:.5+(ph-d)*.5/(1-d);}
/* 필터 종류 → 공용 필터: m(0–1) = 모드/모프 노브 */
function pgF(F,x,t,fc,r,m,drv){switch(t){
 case 0:return F.run(x,2,fc,r,m,drv*3);/* multimode 24dB, LP→BP→HP */
 case 1:return F.run(x,1,fc,r,m,drv*3+.2);/* SEM 12dB 모프 */
 case 2:return F.run(x,7,fc,r,4,1+drv*3);/* mini 래더 */
 case 3:return F.run(x,7,fc,r,m<.5?2:4,.5+drv*3);/* jup-8: 12/24dB */
 case 4:return F.run(x,m<.5?9:10,fc,r,0,0);
 case 5:return F.run(x,12,fc,r,0,0);
 case 6:return F.run(x,11,fc,r,m,drv*2);
 default:return x;}}
function pgI(v,p,S){v.S=S;v.P=wtcU(8,null);v.W={o0:0,o1:0,u:0};v.mp=0;v.o1=new AnaOsc();v.o2=new AnaOsc();v.o3=new AnaOsc();v.o3y=0;v.nz=0;
 v.F1=new WtcF();v.F2=new WtcF();v.sl=0;v.e1=new WEnv();v.e2=new WEnv();v.e1.on(1);v.e2.on(1);}
function pgRT(v){v.e1.on(0);v.e2.on(0);}
function pgRel(v){v.e1.off();v.e2.off();}
function pgR(v,p,k,S){glide(v,p,k);
 const ae=v.e1.tick(k.pgE1);if(v.e1.st===0){v.dead=true;return 0;}const e2=v.e2.tick(k.pgE2);
 const L1=S.lfo,L2=S.pgl2;const nb=v.cn+(p.tune||0)+S.bend+L1*(p.vib||0)*2;
 /* ---- 엔진 1: 웨이브테이블 ---- */
 let y1=0,s1=0;const lva=p.lva??.8;
 if(lva>0){const f=mtof(nb+(p.oca||0)),mt=p.wma|0,ma=cl((p.wwa||0)+L2*(p.l2a||0),0,1),pd=cl(p.pda||0,0,1),wf=p.wfa||0;
  v.mp+=f*k.pgMr*ISR;if(v.mp>=1)v.mp-=1;const mo=sn(v.mp);
  const fm=mt===0?1+ma*4*k.pgMr*mo:mt===1?Math.pow(2,ma*2*mo):1;const pm=mt===2?ma*mo:0;
  const T=wtcT(p.wa)[wtcL(f*k.pgXr*(fm>1?fm:1),pd>0?1/(1-pd*.96):1)];wtcPos(v.W,(p.pa??.3)+e2*(p.pea||0)+L1*(p.lpa||0));
  const d=f*fm*ISR,n=k.pgN;let M=0,Sd=0;
  for(let j=0;j<n;j++){let ph=v.P[j]+d*k.pgR[j];ph-=Math.floor(ph);v.P[j]=ph;let q=ph+pm;q-=Math.floor(q);if(pd>0)q=pgPD(pd,q);let y=wtcRd(T,v.W,q);
   if(wf>0)y=Math.sin(y*(1+wf*4)*Math.PI/2);if(mt===3)y*=1-ma+ma*mo;y*=k.pgG[j];M+=y;Sd+=y*k.pgP[j];}
  y1=M*lva;s1=Sd*lva;}
 /* ---- 엔진 2: 아날로그 발진기 3개 ---- */
 let y2=0;const lvb=p.lvb||0;
 if(lvb>0){const b=nb+(p.ocb||0),f1=mtof(b),f2=mtof(b+(p.a2s||0)+(p.a2d||0)/100),f3=mtof(b+(p.a3s??-12)),pw=cl(p.apw??.5,.05,.95),fm=(p.afm||0)*v.o3y;
  const o3=v.o3.run(f3*ISR,p.a3w??0,pw,-1);v.o3y=o3;
  const o1=v.o1.run(Math.max(0,f1*(1+fm*2))*ISR,p.a1w|0,pw,-1),sd=(p.asy|0)?v.o1.wd:-1;
  const o2=v.o2.run(Math.max(0,f2*(1+fm*2))*ISR,p.a2w|0,pw,sd);
  let nz=0;if((p.anz||0)>0){v.nz+=(Math.random()*2-1-v.nz)*.6;nz=v.nz*p.anz;}
  y2=(o1*(p.a1v??.8)+o2*(p.a2v||0)+o3*(p.a3v||0)+nz)*.9*lvb;}
 /* ---- 필터 라우팅 ---- */
 const m1=p.e1f||0,m2=p.e2f??0;const in1=y1*(1-m1)+y2*(1-m2),in2=y1*m1+y2*m2;
 const kt=(p.kt??.3)*(v.cn-60)/12,vc=(v.vel-.7)*(p.vc||0)*4;
 const c1=(p.cut??6000)*Math.pow(2,e2*(p.fe||0)*7+kt+L1*(p.lcut||0)*3+vc+S.mw*2),c2=(p.cut2??2000)*Math.pow(2,e2*(p.fe2||0)*7+kt+L2*(p.l2c||0)*3+vc);
 const f1=pgF(v.F1,in1+tiny(),p.f1t|0,c1,p.res??.2,p.f1m||0,p.drv||0);const ser=(p.frt|0)===1;
 const f2=pgF(v.F2,in2+(ser?f1:0)+tiny(),p.f2t??0,c2,p.res2??.2,p.f2m||0,0);
 const y=(ser?0:f1)+f2;
 const a=1-Math.exp(-2*Math.PI*Math.min(c1,SR*.45)*ISR);v.sl+=(s1-v.sl)*a;
 const g=ae*(.4+.6*v.vel)*.34;v.sd=(v.sd||0)+v.sl*(p.wid??.7)*g;return y*g;}
Object.assign(ENG,{pgm:[pgI,pgR,pgRel,pgRT]});POLY.pgm=8;
const PGCH=[0,4,7,12,16,19,24,28];
HOOK.pgm={prep(S,p,k){wtcNeed(p.wa);
  k.pgE1=wtcEK(k.pgE1,p.a??.02,0,p.d??.6,p.s??.7,p.r??1.2);k.pgE2=wtcEK(k.pgE2,p.fa??.005,0,p.fd??.8,p.fs??.3,p.fr??.5);
  if(!k.pgR){k.pgR=new Float64Array(8);k.pgG=new Float64Array(8);k.pgP=new Float64Array(8);}
  const n=cl(p.uva|0||1,1,8),det=p.uda??.1,um=p.umo|0;k.pgN=n;let mx=1,pw=0;
  for(let j=0;j<n;j++){const u=n>1?(j/(n-1))*2-1:0;let s;
   if(um===1){s=wtcUP(n,j,1)*det*1.2;}/* super: JP-8000식 불규칙 간격, 바깥 보이스가 조금 더 큼 */
   else if(um===2){s=PGCH[j]+u*det*.15;}/* chord: 장3화음을 쌓음 */
   else s=u*det*.75;
   k.pgR[j]=Math.pow(2,s/12);if(k.pgR[j]>mx)mx=k.pgR[j];k.pgG[j]=um===1&&n>1&&Math.abs(u)>.01?1.15:1;pw+=k.pgG[j]*k.pgG[j];k.pgP[j]=u;}
  const g=1/Math.sqrt(pw);for(let j=0;j<n;j++)k.pgG[j]*=g;k.pgXr=mx;k.pgMr=Math.pow(2,(p.mdc||0)/12);k.pgL2=p.l2r??1;},
 lfo(S,p,k){if(!S.pgB)S.pgB={ph:0};S.pgl2=wtcLfo(S.pgB,k.pgL2||1,p.l2w|0);},
 post(S,p,k,L,R,n){dDC(S,L,R,n);}};
