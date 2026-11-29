/* ---------------- Korg minilogue (mlg) ----------------
   기준: Korg minilogue 사용 설명서 E3(15–25쪽 파라미터, 34–37쪽 프로그램 편집. aadl.org/files/catalog_guides/minilogue_OM_E3.pdf)
   - 보이스 4개, 보이스마다 VCO 2개. WAVE 사각·삼각·톱니, OCTAVE 16'–2', PITCH ±1200센트, SHAPE 0–1023(사각은 듀티)
   - VCO 2 MODULATION: CROSS MOD DEPTH(VCO 1이 VCO 2의 음높이를 변조), PITCH EG INT ±4800센트(EG로 VCO 2만), SYNC(VCO 2를 VCO 1에 맞춤), RING(VCO 1이 VCO 2를 링 변조)
   - 믹서 VCO 1, VCO 2, 화이트 노이즈(0–1023)
   - 필터: 2-POLE(12dB/oct) / 4-POLE(24dB/oct), CUTOFF, RESONANCE, EG INT ±100%, KEY TRACK 0/50/100%, VELOCITY 0/50/100%
   - AMP EG, EG: 둘 다 ADSR(0–1023). AMP VELOCITY 0–127
   - LFO: 사각·삼각·톱니, RATE, INT, TARGET(CUTOFF / SHAPE / PITCH), EG MOD(OFF / RATE / INT)
   - 보이스 모드: POLY, DUO(2음 폴리, 음마다 2보이스 유니즌, 디튠 0–50센트), UNISON(4보이스 한 음, 디튠 0–50센트),
     MONO(VOICE MODE DEPTH 앞 절반에서 보이스 2·3이 1옥타브 아래, 뒤 절반에서 보이스 4가 2옥타브 아래로 들어옴), CHORD(14가지 화음)
   - 딜레이: HI PASS CUTOFF, TIME, FEEDBACK, 라우팅 BYPASS / PRE FILTER(하이패스는 딜레이 음에만) / POST FILTER(원음과 딜레이 모두)
   - 근사: 삼각·톱니의 SHAPE 모양(삼각은 웨이브폴더, 톱니는 같은 위상 펄스를 빼서 계단 모양으로 바꾼다고 둠), 사각 SHAPE 폭 범위(50%→5%),
     CROSS MOD를 지수 피치 변조(최대 ±3옥타브)로 둠, 필터를 래더 모델로 대신함(공진 최대에서도 계속 울지 않게 둠. 원본 minilogue 필터는 자기 발진하지 않는다는 사용자 보고를 따름),
     노브 0–1023의 시간·주파수 환산(엔벨로프 1ms–8s/10s, 컷오프 10Hz–20kHz, LFO 0.05–30Hz, 딜레이 10ms–1s), LFO 깊이(피치 ±1옥타브, 컷오프 ±4옥타브),
     VELOCITY 100% = ±2옥타브, 보이스 모드 DELAY·ARP·SIDE CHAIN과 POLY의 INVERT는 없음 */
const MLO=[-12,0,12,24];
const MLCH=[[0,7],[0,2,7],[0,3,7],[0,4,7],[0,5,7],[0,3,7,10],[0,4,7,10],[0,5,7,10],[0,4,7,11],[0,4,8],[0,3,6],[0,3,6,10],[0,3,7,11],[0,4,6,11]];
/* 보이스 모드에 따른 보이스 묶음: [반음 오프셋, 센트 디튠, 레벨 키] */
function mlStack(p){const vm=p.vm|0,d=(p.vmd||0)/1023;
 if(vm===1)return [[0,-d*25,1],[0,d*25,1]];
 if(vm===2)return [[0,-d*50,1],[0,-d*17,1],[0,d*17,1],[0,d*50,1]];
 if(vm===3)return [[0,0,1],[-12,0,cl(d*2,0,1)],[-12,0,cl(d*2,0,1)],[-24,0,cl(d*2-1,0,1)]];
 if(vm===4)return MLCH[Math.min(13,Math.floor(d*14))].map(s=>[s,0,1]);
 return [[0,0,1]];}
function mlI(v,p,S){v.S=S;v.ae=new AEnv();v.fe=new AEnv();v.ae.on();v.fe.on();v.vl=cl(v.vel,0,1);v.lp=(p.lks|0)?0:(S.mlph||0);
 v.u=mlStack(p).map(([s,c,g])=>({s,c,g,o1:new AnaOsc(),o2:new AnaOsc(),f:new AnaLad(),dr:{}}));}
function mlRT(v){v.ae.on();v.fe.on();v.vl=cl(v.vel,0,1);if((v.S.p.lks|0))v.lp=0;}
function mlRel(v){v.ae.off();v.fe.off();}
function mlR(v,p,k,S){glide(v,p,k);const n=v.cn;
 const ae=v.ae.tick(k.mlAa,k.mlAd,(p.as??1023)/1023,k.mlAr),fe=v.fe.tick(k.mlEa,k.mlEd,(p.es??512)/1023,k.mlEr);
 if(v.ae.st===0||(v.rel&&ae<1e-4)){v.dead=true;return 0;}
 /* LFO(보이스마다, EG MOD로 속도 또는 깊이를 EG가 바꾼다) */
 const em=p.lem|0;v.lp=(v.lp+k.mlLr*(em===1?1+fe*3:1)*ISR)%1;const lw=p.lw|0,a=v.lp;
 const lfo=(lw===0?(a<.5?1:-1):lw===1?1-4*Math.abs(a-.5):2*a-1)*(p.li||0)/1023*(em===2?fe:1);const lt=p.lt|0;
 const shp=x=>cl(x/1023+(lt===1?lfo*.5:0),0,1);const s1=shp(p.o1s||0),s2=shp(p.o2s||0);
 const w1=p.o1w|0,w2=p.o2w|0;
 const base=n+(p.tune||0)+S.bend+(lt===2?lfo*12:0);
 const kt=[0,.5,1][p.kt??2],vf=[0,.5,1][p.vf??0];
 const lc=Math.log2(10)+(p.cut??600)/1023*11+fe*(p.eg||0)/100*8+(lt===0?lfo*4:0)+(n-60)/12*kt+(v.vl-.5)*4*vf;
 const fc=Math.pow(2,lc),r=(p.res||0)/1023*.9,tap=(p.ft|0)===1?4:2,xm=(p.xm||0)/1023*3,pe=fe*(p.peg||0)/1200;
 let out=0;const N=v.u.length;
 for(let i=0;i<N;i++){const u=v.u[i];if(u.g<=0)continue;const dr=anaDrift(u.dr,2)+u.c;
  const d1=Math.min(.45,mtof(base+u.s+MLO[p.o1o??1]+(p.o1p||0)/100+dr*.01)*ISR);const o1=mlW(u.o1,d1,w1,s1,-1);
  const d2=Math.min(.45,mtof(base+u.s+MLO[p.o2o??1]+(p.o2p||0)/100+pe*12+xm*12*o1+dr*.01)*ISR);
  let o2=mlW(u.o2,d2,w2,s2,(p.syn|0)?u.o1.wd:-1);if((p.rng|0))o2*=o1;
  let x=o1*(p.m1??1023)/1023+o2*(p.m2||0)/1023+(Math.random()*2-1)*(p.nz||0)/1023*.6;if(p._mute)x=0;
  out+=u.f.run(x*.45+tiny(),fc,r,1,tap)*u.g;}
 const amp=ae*(1-(p.av||0)/127*(1-v.vl));return out*amp*(N>1?.8/Math.sqrt(N):.55);}
/* 파형과 SHAPE: 0 사각(듀티 50%→5%), 1 삼각(웨이브폴더), 2 톱니(같은 위상 펄스를 빼서 계단 톱니로) */
function mlW(o,dt,w,s,sd){if(w===0)return o.run(dt,1,.5-s*.45,sd);
 if(w===1){const t=o.run(dt,2,.5,sd);const g=1+s*3;let y=t*g;y=Math.asin(Math.sin(y*Math.PI/2))*2/Math.PI;return y;}
 if(!o.q)o.q=new AnaOsc(o.ph);const sw=o.run(dt,0,.5,sd),q=o.q.run(dt,1,.5,o.wd);return sw-s*.5*(q+1)+s*.5;}
Object.assign(ENG,{mlg:[mlI,mlR,mlRel,mlRT]});POLY.mlg=4;
HOOK.mlg={prep(S,p,k,n){const vm=p.vm|0;p.mode=vm===1?3:vm>=2?1:0;/* DUO = 2음, UNISON·MONO·CHORD = 단음 */
  const t=(x,lo,hi)=>kn((x||0)/102.3,lo,hi);k.mlAa=t(p.aa,.001,8);k.mlAd=t(p.ad??512,.001,10);k.mlAr=t(p.ar??300,.001,10);k.mlEa=t(p.ea,.001,8);k.mlEd=t(p.ed??512,.001,10);k.mlEr=t(p.er??300,.001,10);
  k.mlLr=t(p.lr??512,.05,30);S.mlph=((S.mlph||0)+k.mlLr*n*ISR)%1;
  k.mlDt=t(p.dt??500,.01,1);k.mlDf=(p.df||0)/1023*.95;k.mlDh=Math.exp(-2*Math.PI*t(p.dh,10,8000)*ISR);},
 post(S,p,k,L,R,n){const rt=p.dr|0;if(!S.mlb){S.mlb=new Float32Array(1<<16);S.mlw=0;}const M=(1<<16)-1,b=S.mlb;
  for(let i=0;i<n;i++){let x=hp1(S,'mldc',L[i]+R[i],8)*.7071;/* 출력 커플링, 모노 */
   if(rt){let r=S.mlw-k.mlDt*SR;if(r<0)r+=M+1;const i0=r|0,fr=r-i0;const d=b[i0&M]+(b[(i0+1)&M]-b[i0&M])*fr;
    /* 하이패스: PRE는 딜레이 음에만, POST는 원음과 딜레이 모두 */
    const h=y=>{const o=k.mlDh*((S.mlhy||0)+y-(S.mlhx||0));S.mlhx=y;S.mlhy=o;return o;};
    b[S.mlw]=th(x+d*k.mlDf);S.mlw=(S.mlw+1)&M;x=rt===1?x+h(d)*.7:h(x+d*.7);}
   L[i]=R[i]=x;}}};
