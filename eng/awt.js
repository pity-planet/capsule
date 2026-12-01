/* ---------------- Ableton Wavetable 스타일 (awt) ----------------
   기준: Ableton Live 사용 설명서 "Live Instrument Reference: Wavetable" 절
   - 웨이브테이블 발진기 2개: 표, POSITION, 효과 모드(None, FM: Tune·Amount, Classic: PW·Sync, Modern: Warp·Fold), GAIN, SEMI, DETUNE
   - SUB 발진기: GAIN, TONE(사인에 배음을 더함), OCTAVE
   - 필터 2개: 종류 Lowpass, Highpass, Bandpass, Notch, Morph. 회로 Clean, OSR, MS2, SMP, PRD(LP·HP), BP·Notch·Morph는 Clean·OSR. 기울기 12/24dB, DRIVE, MORPH
     라우팅 Serial(필터 1 → 필터 2), Parallel, Split(발진기 1 → 필터 1, 발진기 2 → 필터 2, 서브는 둘 다)
   - 유니슨(두 발진기 함께): Classic, Shimmer(보이스마다 무작위로 떨리는 피치), Noise(더 빠르고 센 떨림), Phase Sync(같은 위상에서 시작),
     Position Spread(보이스마다 표 위치를 퍼뜨림), Random Note(누를 때마다 무작위 디튠). VOICES 2–8, AMOUNT
   - 엔벨로프 3개(진폭, 2, 3), LFO 2개는 변조 행렬. 여기서는 엔벨로프 2·LFO 1·LFO 2의 목적지를 고정 노브로 둔다
   근사
   - 원래 웨이브테이블 대신 앱 표 18종, PW·Warp·Fold 곡선, FM Tune 범위(0.5–8배), 회로별 포화 모양(OSR은 강한 상태 제한, MS2는 tanh, SMP는 중간, PRD는 영지연 래더)
   - 엔벨로프 3 없음, 엔벨로프 곡선(slope) 없음, 스테레오 옆 성분 필터는 1극 근사 */
function awMul(m,a,b){return m===1?1+b*4:m===2?(1+b*7)/(1-a*.9):m===3?1+a*3:1;}
function awOsc(P,W,n,f,T,m,e1,e2,mo,R,G,Pn,U,ps,pos,Q){const d=f*ISR;let M=0,Sd=0;const w=.5-e1*.45,sr=1+e2*7,fg=1+e2*5;
 for(let j=0;j<n;j++){let ph=P[j]+d*R[j];ph-=Math.floor(ph);P[j]=ph;const Wj=W[ps>0?j:0];if(j===0||ps>0)wtcPos(Wj,pos+ps*Pn[j]*.5);let q=ph,y;
  if(m===1){q=ph+e2*1.5*mo;}/* FM: 사인 모듈레이터로 위상 변조 */
  else if(m===2){if(e2>0){q=ph*sr;q-=Math.floor(q);}if(e1>0)q=q<w?q*.5/w:.5+(q-w)*.5/(1-w);}/* Classic: Sync 뒤 PW */
  else if(m===3&&e1>0)q=Math.pow(ph,1+3*e1);/* Modern: Warp */
  y=wtcRd(T,Wj,q);if(m===3&&e2>0)y=Math.sin(cl(y*fg,-6,6)*Math.PI/2);/* Modern: Fold */
  y*=G[j];M+=y;Sd+=y*U[j];}
 Q.s=Sd;return M;}
/* 필터: t 0 LP 1 HP 2 BP 3 Notch 4 Morph, c 0 Clean 1 OSR 2 MS2 3 SMP 4 PRD, s 0 12dB 1 24dB */
const AWSAT=[0,1.6,.8,.5,0];
function awF(F,x,t,c,s,fc,r,drv,mo){if(t>=2&&c>1)c=1;const sat=c===0?0:AWSAT[c]+drv*4;
 if(c===4&&t<2)return s?F.run(x,8,fc,r,t?1:0,1+drv*4):(t?F.run(x,8,fc,r*.85,1,1+drv*4):F.run(x,7,fc,r,2,1+drv*4));
 switch(t){case 0:return F.run(x,s?2:1,fc,r,0,sat);case 1:return F.run(x,s?2:1,fc,r,1,sat);case 2:return F.run(x,s?2:1,fc,r,.5,sat);case 3:return F.run(x,s?18:3,fc,r,0,sat);default:return F.run(x,19,fc,r,mo,sat);}}
function awW(){return Array.from({length:8},()=>({o0:0,o1:0,u:0}));}
function awI(v,p,S){v.S=S;const um=p.umo??1;const sync=um===4;v.A=wtcU(8,sync?0:null);v.B=wtcU(8,sync?0:null);v.WA=awW();v.WB=awW();v.Q={s:0};v.ps=0;v.ma=0;v.mb=0;
 v.jt=new Float64Array(8);v.jg=new Float64Array(8);v.rn=new Float64Array(8);for(let j=0;j<8;j++)v.rn[j]=Math.random()*2-1;v.jc=0;
 v.R=new Float64Array(8);v.F1=new WtcF();v.F2=new WtcF();v.sl=0;v.e1=new WEnv();v.e2=new WEnv();v.e1.on(1);v.e2.on(1);}
function awRT(v){v.e1.on(0);v.e2.on(0);}
function awRel(v){v.e1.off();v.e2.off();}
function awR(v,p,k,S){glide(v,p,k);
 const ae=v.e1.tick(k.awE1);if(v.e1.st===0){v.dead=true;return 0;}const e2=v.e2.tick(k.awE2);
 const L1=S.lfo,L2=S.awl2;const nb=v.cn+(p.tune||0)+S.bend+L1*(p.vib||0)*2;
 /* 유니슨: 보이스별 비율. Shimmer·Noise는 매끄럽게 움직이는 무작위 디튠, Random Note는 누를 때 정한 무작위 디튠 */
 const n=k.awN,um=k.awU,am=k.awAm,R=v.R;
 if(um===2||um===3){if(--v.jc<=0){v.jc=um===2?SR/12|0:SR/80|0;for(let j=0;j<n;j++)v.jg[j]=Math.random()*2-1;}const c=um===2?k.awJs:k.awJn;
  for(let j=0;j<n;j++){v.jt[j]+=(v.jg[j]-v.jt[j])*c;R[j]=k.awR[j]*(1+v.jt[j]*am*(um===2?.012:.03));}}
 else if(um===6){for(let j=0;j<n;j++)R[j]=k.awR[j]*(1+v.rn[j]*am*.03);}
 else for(let j=0;j<n;j++)R[j]=k.awR[j];
 const ps=um===5?am:0,Q=v.Q;let x1=0,x2=0,s1=0,s2=0;
 const ea=cl((p.wwa||0)+L2*(p.l2e||0),0,1),eb=cl((p.wwb||0)+L2*(p.l2e||0),0,1);
 if((p.lva??.8)>0){const f=mtof(nb+(p.oca||0)+(p.fia||0)/100),m=p.wma|0;let mo=0;if(m===1){v.ma+=f*Math.pow(2,ea*4-1)*ISR;v.ma-=Math.floor(v.ma);mo=sn(v.ma);}
  const T=wtcT(p.wa)[wtcL(f*k.awX,awMul(m,ea,p.wxa||0))];x1=awOsc(v.A,v.WA,n,f,T,m,ea,p.wxa||0,mo,R,k.awG,k.awP,k.awP,ps,(p.pa??.35)+e2*(p.pea||0)+L1*(p.lpa||0),Q)*(p.lva??.8);s1=Q.s*(p.lva??.8);}
 if((p.lvb||0)>0){const f=mtof(nb+(p.ocb||0)+(p.fib||0)/100),m=p.wmb|0;let mo=0;if(m===1){v.mb+=f*Math.pow(2,eb*4-1)*ISR;v.mb-=Math.floor(v.mb);mo=sn(v.mb);}
  const T=wtcT(p.wb)[wtcL(f*k.awX,awMul(m,eb,p.wxb||0))];x2=awOsc(v.B,v.WB,n,f,T,m,eb,p.wxb||0,mo,R,k.awG,k.awP,k.awP,ps,(p.pb??.6)+e2*(p.peb||0)+L1*(p.lpb||0),Q)*p.lvb;s2=Q.s*p.lvb;}
 let sub=0;if((p.sub||0)>0){v.ps+=mtof(nb-12*(p.sbo??1))*ISR;v.ps-=Math.floor(v.ps);const t=p.sbt||0,g=1+t*6;sub=th(sn(v.ps)*g)/th(g)*p.sub;}
 /* 필터 라우팅: 0 serial, 1 parallel, 2 split */
 const rt=p.frt|0,on1=(p.f1o??1)>0,on2=(p.f2o|0)>0;
 const kt=(p.kt??.3)*(v.cn-60)/12,vc=(v.vel-.7)*(p.vc||0)*4;
 const c1=(p.cut??4000)*Math.pow(2,e2*(p.fe||0)*7+kt+L1*(p.lcut||0)*3+vc+S.mw*2),c2=(p.cut2??2000)*Math.pow(2,kt+L2*(p.l2c||0)*3+vc);
 const A=rt===2?x1+sub*.5:x1+x2+sub,B=rt===2?x2+sub*.5:A;
 const y1=on1?awF(v.F1,A+tiny(),p.f1t|0,p.f1c|0,p.f1s|0,c1,p.res??.25,p.drv||0,p.f1m||0):A;let y;
 if(rt===0)y=on2?awF(v.F2,y1+tiny(),p.f2t|0,p.f2c|0,p.f2s|0,c2,p.res2??.2,p.dr2||0,p.f2m||0):y1;
 else y=y1+(on2?awF(v.F2,B+tiny(),p.f2t|0,p.f2c|0,p.f2s|0,c2,p.res2??.2,p.dr2||0,p.f2m||0):(rt===2?B:0));
 const a=1-Math.exp(-2*Math.PI*Math.min(on1?c1:SR*.45,SR*.45)*ISR);v.sl+=(s1+s2-v.sl)*a;
 const g=ae*(.4+.6*v.vel)*.34;v.sd=(v.sd||0)+v.sl*(p.wid??.8)*g;return y*g;}
Object.assign(ENG,{awt:[awI,awR,awRel,awRT]});POLY.awt=8;
HOOK.awt={prep(S,p,k){wtcNeed(p.wa,p.wb);
  k.awE1=wtcEK(k.awE1,p.a??.005,0,p.d??.6,p.s??.7,p.r??.4);k.awE2=wtcEK(k.awE2,p.fa??.005,0,p.fd??.5,p.fs??.3,p.fr??.4);
  if(!k.awR){k.awR=new Float64Array(8);k.awG=new Float64Array(8);k.awP=new Float64Array(8);}
  const um=p.umo??1,n=um===0?1:cl(p.uva|0||2,1,8),am=p.uda??.2;k.awN=n;k.awU=um;k.awAm=am;
  /* Classic·Phase Sync·Position Spread: 고르게 퍼진 디튠(AMOUNT 1 = ±50센트). Shimmer·Noise·Random Note는 가운데에 무작위가 더해짐 */
  const dt=um===1||um===4||um===5?am*.5:am*.1;for(let j=0;j<n;j++){const u=n>1?(j/(n-1))*2-1:0;k.awR[j]=Math.pow(2,u*dt/12);k.awG[j]=1/Math.sqrt(n);k.awP[j]=u;}
  k.awX=Math.pow(2,(dt+am*.5)/12);k.awJs=1-Math.exp(-2*Math.PI*6*ISR);k.awJn=1-Math.exp(-2*Math.PI*60*ISR);k.awL2=p.l2r??1;},
 lfo(S,p,k){if(!S.awB)S.awB={ph:0};S.awl2=wtcLfo(S.awB,k.awL2||1,p.l2w|0);},
 post(S,p,k,L,R,n){dDC(S,L,R,n);}};
