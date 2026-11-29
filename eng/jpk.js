/* ---------------- Roland JP-8000 (jpk) ----------------
   기준
   - 슈퍼 톱니: Adam Szabo, "How to Emulate the Super Saw" (KTH 학사 논문, 2010). 실기 JP-8000을 측정해 맞춘 식을 그대로 쓴다
     · 톱니 7개, 위상은 노트마다 무작위이고 계속 돈다(free running)
     · 디튠(CTRL 1) x에 대한 11차 다항식 곡선, 옆 톱니 6개의 상대 오프셋 [-0.11002313, -0.06288439, -0.01952356, +0.01991221, +0.06216538, +0.10745242]
     · 믹스(CTRL 2) y: 가운데 이득 -0.55366·y + 0.99785, 옆 이득 -0.73764·y² + 1.2841·y + 0.044372
     · 음 높이(기본음)에 맞춘 고역 통과 필터: 기본음 아래로 접힌 에일리어싱을 지운다
   - 다른 OSC1 파형의 CTRL 1/2: KVR 포럼 "JP-8000 - extensive oscillator expose"(실기 녹음·오실로스코프 관찰)
     · TRIANGLE MOD: 오프셋(되감기 파형 정형기, 한계를 넘으면 반대편으로 감겨 WMWM 모양) / LFO1 → 오프셋
     · FEEDBACK OSC: 하모닉스 / 피드백 양. 톱니가 되먹임 빗살 필터로 들어가는 구조, 고르면 기기가 모노가 된다
     · NOISE: 발진기 안의 공진 저역 필터 컷오프 / 공진(자기 발진하면 사인이 나온다, 음 높이는 컷오프가 정함)
     · SQUARE: 펄스 폭 / LFO1 PWM. SAW: 기본음 사인의 크기·위상을 바꾸는 모양 / LFO1. TRIANGLE: FM 같은 일그러짐 / LFO1
   - X-MOD: OSC2가 OSC1 주파수를 변조(JP-8080 사용 설명서: 슈퍼 톱니와 노이즈에서는 걸리지 않음). SYNC: OSC2가 OSC1에 맞춰 다시 시작
   - 필터 HPF/BPF/LPF, -12/-24dB, 필터·앰프 ADSR, LFO1(삼각·톱니·사각·S&H, 페이드), LFO2(사인)
   근사
   - 내부 표본율이 공개되지 않아 발진기는 비대역제한 파형(실기의 에일리어싱 성격)을 2배 오버샘플로 돌린다
   - 슈퍼 톱니 고역 통과 필터의 차수(2차로 둠), 필터 구조(TPT SVF, -24는 공진 있는 단 + 버터워스 단), 공진 최대에서 자기 발진하지 않게 둠
   - TRIANGLE·SAW 모양 곡선, FEEDBACK OSC 지연 길이, 노브 값 → 시간·주파수 곡선, 피치 엔벨로프·LFO 깊이 범위 */
const JKO=[-0.11002313,-0.06288439,-0.01952356,0,0.01991221,0.06216538,0.10745242];
function jkDet(x){/* Szabo 디튠 곡선 */return ((((((((((10028.7312891634*x-50818.8652045924)*x+111363.4808729368)*x-138150.6761080548)*x+106649.6679158292)*x-53046.9642751875)*x+17019.951858008)*x-3425.0836591318)*x+404.2703938388)*x-24.1878824391)*x+0.6717417634)*x+0.0030115596;}
function jkI(v,p,S){v.S=S;v.ph=new Float64Array(7);for(let j=0;j<7;j++)v.ph[j]=Math.random();v.p2=Math.random();v.pc=v.tn;v.fe=new DEnv();v.ae=new DEnv();v.fe.on(1);v.ae.on(1);
 v.f1=new SVF();v.f2=new SVF();v.nf=new SVF();v.dec=new Dec2();v.hp=new BQ2();v.hpc=0;v.t=0;v.o2=0;v.fb=new Float32Array(2048);v.fw=0;v.fy=0;}
function jkRT(v){v.fe.on(0);v.ae.on(0);v.t=0;}
function jkRel(v){v.fe.off();v.ae.off();}
/* OSC1 한 표본(2배 표본율). d = 위상 증가량(오버샘플 기준), x = CTRL 1, y = CTRL 2 (0–1) */
function jkO1(v,w,d,x,y,k,f1,nz){const ph=v.ph;
 switch(w){
 case 0:{/* 슈퍼 톱니 */const df=k.jkDf;let c=0,sd=0;for(let j=0;j<7;j++){let q=ph[j]+d*(1+df*JKO[j]);if(q>=1)q-=1;ph[j]=q;if(j===3)c=2*q-1;else sd+=2*q-1;}return c*k.jkCg+sd*k.jkSg;}
 case 1:{/* TRIANGLE MOD: 되감기 정형 */let q=ph[3]+d;if(q>=1)q-=1;ph[3]=q;const t=1-4*Math.abs(q-.5);const g=1+cl(x+k.jkL1*y,0,1)*2;let u=(t*g+1)*.5;u-=Math.floor(u);return 2*u-1;}
 case 2:{/* NOISE → 공진 저역 필터 */const fc=40*Math.pow(2,x*9);v.nf.run(nz,Math.tan(Math.PI*Math.min(fc,SR*.9)/(2*SR)),2-1.995*y);return v.nf.lp*.8;}
 case 3:{/* FEEDBACK OSC: 톱니 → 되먹임 빗살. 지연 = 주기 / 2^(하모닉스·4) */let q=ph[3]+d;if(q>=1)q-=1;ph[3]=q;const s=2*q-1;const N=2048,D=Math.min(N-2,Math.max(1,1/d/Math.pow(2,x*4)));
  let r=v.fw-D;if(r<0)r+=N;const i=r|0,fr=r-i;const dl=v.fb[i]+(v.fb[(i+1)%N]-v.fb[i])*fr;const o=s+y*.97*dl;v.fb[v.fw]=th(o*.7)/.7;v.fw=(v.fw+1)%N;return o*(1-y*.45);}
 case 4:{let q=ph[3]+d;if(q>=1)q-=1;ph[3]=q;const pw=cl(.5-(x+k.jkL1*y*.5)*.48,.02,.98);return q<pw?1:-1;}
 case 5:{let q=ph[3]+d;if(q>=1)q-=1;ph[3]=q;const a=cl(x+k.jkL1*y,0,1);return 2*q-1+a*1.2*Math.cos(2*Math.PI*q);}/* 기본음(사인)을 90도 어긋나게 더해 크기·위상을 바꾼다(근사) */
 default:{let q=ph[3]+d;if(q>=1)q-=1;ph[3]=q;const a=cl(x+k.jkL1*y,0,1);let u=q+a*.18*Math.sin(2*Math.PI*q);u-=Math.floor(u);return 1-4*Math.abs(u-.5);}}}
function jkR(v,p,k,S){
 v.pc=(p.port||0)>0?v.tn+k.jkPo*(v.pc-v.tn):v.tn;v.cn=v.pc;v.t++;
 const fe=v.fe.tick(k.jkFa,k.jkFd,k.jkFs,k.jkFr,0),ae=v.ae.tick(k.jkAa,k.jkAd,k.jkAs,k.jkAr,0);
 if(v.ae.st===0){v.dead=true;return 0;}
 /* 피치 엔벨로프: 어택 동안 0→1, 디케이 동안 1→0 */
 const ta=v.t*ISR;const pe=ta<k.jkPa?ta/k.jkPa:Math.exp(-(ta-k.jkPa)*6.9/k.jkPd);const pd=pe*(p.pdp||0)/63*24;
 const fade=k.jkFade>0?Math.min(1,ta/k.jkFade):1;const l1=S.jkl1*fade,l2=S.jkl2;
 const dst=p.l2dst|0;
 const nb=v.pc+(p.tune||0)+S.bend+l1*(p.l1p||0)/63*12+(dst===0?l2*(p.l2d||0)/63*12:0);
 const f1=mtof(nb+((p.pdst|0)===0?pd:0)),f2=mtof(nb+(p.o2r||0)+(p.o2f||0)/100+pd);
 const w1=p.w1|0,x=(p.c1??64)/127,y=(p.c2??64)/127,d1=f1/(2*SR),d2=f2/(2*SR);
 const xm=(w1===0||w1===2)?0:(p.xm||0)/127*3;/* 슈퍼 톱니·노이즈는 X-MOD 없음 */
 const g1=Math.min(1,1-(p.bal||0)/64),g2=Math.min(1,1+(p.bal||0)/64);const w2=p.w2|0,sync=(p.sync|0)&&w1!==2;
 let o=0;for(let i=0;i<2;i++){const nz=Math.random()*2-1;
  const p3=v.ph[3];const a=jkO1(v,w1,d1*(1+xm*v.o2),x,y,k,f1,nz);const wrap=v.ph[3]<p3;
  let q=v.p2+d2;if(q>=1)q-=1;if(sync&&wrap)q=v.ph[3]*d2/d1;v.p2=q;
  const b=w2===0?2*q-1:w2===1?(q<.5?1:-1):w2===2?1-4*Math.abs(q-.5):nz;v.o2=w2===3?0:b;
  o=v.dec.run(p._mute?0:a*g1+b*g2*.8);}
 /* 슈퍼 톱니 고역 통과: 기본음 주파수(64표본마다 계수 갱신) */
 if(w1===0){if((v.t&63)===1||!v.hpc){bqHP(v.hp,f1,.7071);v.hpc=1;}o=v.hp.run(o);}
 /* 필터 */
 const kt=(v.pc-60)/12*(p.kf||0)/63;
 const fc=20*Math.pow(2,(p.cut??90)/127*10+kt+fe*(p.fenv||0)/63*7+l1*(p.l1f||0)/63*3+(dst===1?l2*(p.l2d||0)/63*3:0));
 const g=gtan(fc),ft=p.ft??2,s24=(p.fsl|0)===1;const r=(p.res||0)/127;
 const kr=s24?.765*(1-.97*r):2*(1-.985*r);let yv;
 v.f1.run(o+tiny(),g,kr);yv=ft===2?v.f1.lp:ft===1?v.f1.bp:v.f1.hp;
 if(s24){v.f2.run(yv,g,1.848);yv=ft===2?v.f2.lp:ft===1?v.f2.bp:v.f2.hp;}
 const am=1+l1*(p.l1a||0)/63*.5+(dst===2?l2*(p.l2d||0)/63*.5:0);
 return yv*ae*am*(p.lvl??100)/127*(.55+.45*v.vel)*.3;}
Object.assign(ENG,{jpk:[jkI,jkR,jkRel,jkRT]});POLY.jpk=8;
HOOK.jpk={prep(S,p,k){
  k.jkFa=dAi(dX(p.fa||0,.001,10)*((p.fa||0)<=0?.001:1));k.jkFd=dEc(dX(p.fd??64,.002,20));k.jkFs=(p.fs??64)/127;k.jkFr=dEc(dX(p.fr??40,.002,20));
  k.jkAa=dAi((p.aa||0)<=0?1e-4:dX(p.aa,.001,10));k.jkAd=dEc(dX(p.ad??64,.002,20));k.jkAs=(p.as??127)/127;k.jkAr=dEc(dX(p.ar??40,.002,20));
  k.jkPa=Math.max(1e-4,(p.pa||0)<=0?0:dX(p.pa,.001,5));k.jkPd=dX(p.pd??40,.005,10);k.jkFade=(p.l1fd||0)>0?dX(p.l1fd,.02,5):0;
  k.jkPo=Math.exp(-1/(dX(p.port||0,.002,3)*SR));
  const x=(p.c1??64)/127,y=(p.c2??64)/127;k.jkDf=jkDet(x);k.jkCg=(-0.55366*y+0.99785)*.5;k.jkSg=(-0.73764*y*y+1.2841*y+0.044372)*.5;
  k.jkL1r=dX(p.l1r??64,.05,30);k.jkL2r=dX(p.l2r??64,.05,30);
  /* FEEDBACK OSC를 고르면 기기가 모노로 바뀐다(실기 동작). 다른 파형으로 돌아가면 원래 모드로 */
  if((p.w1|0)===3){if(S.jkM==null)S.jkM=p.mode|0;if(!(p.mode>0))p.mode=1;}else if(S.jkM!=null){p.mode=S.jkM;S.jkM=null;}},
 lfo(S,p,k){if(!S.jkL){S.jkL={ph:0};S.jkL2={ph:0};}lfoAdv(S.jkL,k.jkL1r);lfoAdv(S.jkL2,k.jkL2r);
  const w=p.l1w|0;S.jkl1=lfoS([1,2,3,4][w]??1,S.jkL);S.jkl2=Math.sin(2*Math.PI*S.jkL2.ph);k.jkL1=S.jkl1;}};
