/* ---------------- Hammond B-3 + Leslie 122 (tw) ----------------
   기준: Hammond B-3/C-3 서비스 매뉴얼의 톤휠 발전기 설명(동기 모터 1200rpm, 기어비 12종, 톤휠 91개와 이빨 수), 드로바 배열과 폴드백 규칙,
   타악(퍼커션) 회로 설명(1' 버스바를 빌려 쓰고, 모든 건반을 떼야 다시 충전되는 싱글 트리거), 스캐너 비브라토(지연선 + 회전 정전 스캐너 412rpm = 6.87Hz),
   Leslie 122 사양(혼·드럼 두 로터, 800Hz 크로스오버, 코랄/트레몰로 속도와 가감속)
   - 톤휠: 모터 20회/초 × 기어비(C 85/104, C# 71/82, D 67/73, D# 105/108, E 103/100, F 84/77, F# 74/64, G 98/80, G# 96/74, A 88/64, A# 67/46, B 108/70)
     × 이빨 수(1–12번 2개, 옥타브마다 2배, 73–84번 128개, 85–91번은 F–B 축의 192개). 평균율이 아니라 기어비 그대로라 음마다 몇 센트씩 어긋난다
   - 톤휠은 발전기에 하나씩이고 모든 건반이 같은 휠을 나눠 쓴다(위상 고정). 같은 휠을 두 건반이 쓰면 더해지지 않고 같은 위상으로 겹친다
   - 드로바 16' 5⅓' 8' 4' 2⅔' 2' 1⅗' 1⅓' 1', 한 칸 3dB. 91번을 넘는 휠은 한 옥타브 아래로 접는다(폴드백)
   - 키 클릭: 건반마다 접점 9개가 조금씩 다른 시각에 닫히고 튄다(바운스). 휠 사인파가 임의 위상에서 켜져서 생기는 소리 그대로
   - 퍼커션: 2nd(4' 휠) 또는 3rd(2⅔' 휠), 빠름/느림, 보통/작게. 켜면 1' 드로바는 소리가 나지 않는다. 보통 볼륨이면 드로바 전체가 약 3dB 줄어든다
     싱글 트리거: 모든 건반을 뗀 뒤 누른 첫 음에만 걸리고, 레가토로 이어 친 음은 남은 엔벨로프만 받는다
   - 누설: 누른 휠과 같은 축(48 차이)과 옥타브 이웃 휠이 -50dB 안팎으로 섞인다
   - 스캐너 비브라토: V1·V2·V3는 지연선의 앞부분/중간/전체를 훑는다, C1–C3는 원음과 1:1로 섞는다
   - Leslie 122: 앰프(진공관) 포화 → 800Hz 크로스오버 → 혼(위)과 드럼(아래)이 각각 회전. 혼은 도플러(지연 변조)와 방향성(진폭과 고역), 드럼은 진폭 변조, 마이크 2개(좌우 90°)
     속도: 혼 코랄 0.8Hz/트레몰로 6.7Hz, 드럼 0.67Hz/5.7Hz. 가속은 혼이 빠르고(약 1초) 드럼이 느리다(약 5초). 정지(브레이크)도 있다
   근사: 퍼커션 감쇠 시간(빠름 T60 1초, 느림 4초), 스캐너 지연 폭(V3 약 1.1ms 피크-피크)과 모양, 누설의 크기와 짝, 혼·드럼 반지름과 방향성,
   로터 가감속 시간 상수, 휠 파형의 작은 3배음 */
const TWR=[85/104,71/82,67/73,105/108,103/100,84/77,74/64,98/80,96/74,88/64,67/46,108/70];
const TWF=new Float64Array(92);for(let w=1;w<=91;w++){const k=w-1;if(w<=84)TWF[w]=20*TWR[k%12]*2*Math.pow(2,Math.floor(k/12));else TWF[w]=20*TWR[w-84+4]*192;}
const TWOFF=[-12,7,0,12,19,24,28,31,36];
function twWheel(key,j){let w=13+key+TWOFF[j];while(w>91)w-=12;return w<1?1:w;}
function twH(S){if(!S.twH){const H=S.twH={ph:new Float64Array(92),G:new Float64Array(92),GP:new Float64Array(92),lk:new Float64Array(92),pe:0,ped:0,out:new Float32Array(128),i:-1,
  vb:new Float32Array(256),vw:0,vph:0,hA:0,dA:0,hS:0,dS:0,dl:new Float32Array(2048),dw:0,x1:new BQ2(),x2:new BQ2(),y1:new BQ2(),y2:new BQ2(),hl:0,hr:0,dlr:0,dll:0,ox:0,oy:0,ox2:0,oy2:0};
  for(let w=1;w<=91;w++){H.ph[w]=Math.random();H.lk[w]=Math.pow(10,(-48-Math.random()*14)/20);}
  H.x1.lp(800,.7071,SR);H.x2.lp(800,.7071,SR);/* 크로스오버(2차 두 번 = 4차 링크위츠-라일리) */
  H.y1.lp(800,.7071,SR);H.y2.lp(800,.7071,SR);}return S.twH;}
function twI(v,p,S){const H=twH(S);v.S=S;let key=v.n-36;while(key<0)key+=12;while(key>60)key-=12;v.key=key;v.w=TWOFF.map((_,j)=>twWheel(key,j));v.c=new Uint8Array(9);v.tm=new Int32Array(9);v.bn=new Uint8Array(9);
 /* 접점 9개: 닫히는 시각은 0–(0.5+3·click)ms 사이, 닫힌 뒤 1–3번 튄다 */
 const spread=(.5+3*(p.click??.5))*.001*SR;for(let j=0;j<9;j++){v.tm[j]=Math.round(Math.random()*spread);v.bn[j]=1+Math.floor(Math.random()*3*(p.click??.5));}
 v.on=true;v.done=false;
 /* 싱글 트리거 퍼커션: 다른 건반이 하나도 눌려 있지 않을 때만 */
 if(!S.vs.some(x=>!x.rel&&!x.dead&&x!==v))H.pe=1;}
function twRel(v,p){v.on=false;const spread=(.5+3*(p.click??.5))*.001*SR;for(let j=0;j<9;j++){v.tm[j]=Math.round(Math.random()*spread);v.bn[j]=Math.floor(Math.random()*2*(p.click??.5));}}
/* 드로바 레벨: 8 = 0dB, 한 칸 -3dB, 0 = 끔 */
function twLv(p,j){const d=p['b'+(j+1)]|0;return d<=0?0:Math.pow(10,(d-8)*3/20);}
function twR(v,p,k,S){const H=S.twH;if(!H)return 0;let busy=false;
 for(let j=0;j<9;j++){if(v.tm[j]>0){v.tm[j]--;busy=true;continue;}
  const want=v.on?1:0;if(v.c[j]!==want||v.bn[j]>0){let nv=want;if(v.bn[j]>0){/* 바운스: 잠깐 반대 상태로 */nv=v.c[j]===want?1-want:want;v.bn[j]--;v.tm[j]=Math.round((.05+Math.random()*.25)*.001*SR);busy=true;}
   if(nv!==v.c[j]){const d=nv-v.c[j];v.c[j]=nv;const w=v.w[j];
    if(j===8&&k.twPerc){H.GP[v.w[k.twPj]]+=d;}else H.G[w]+=d*k.twL[j];}}}
 if(!v.on&&!busy&&v.c.every(x=>x===0)){v.dead=true;}return 0;}
Object.assign(ENG,{tw:[twI,twR,twRel,null]});POLY.tw=24;
HOOK.tw={prep(S,p,k,n){const H=twH(S);H.i=-1;
  /* 드로바 레벨과 퍼커션 상태. 블록마다 휠 이득을 지금 접점 상태로 다시 쌓는다(드로바를 움직여도 바로 맞는다) */
  k.twL=k.twL||new Float64Array(9);const pc=p.perc|0;k.twPerc=pc>0;k.twPj=pc===2?4:3;/* 2nd = 4' 휠, 3rd = 2⅔' 휠 */
  const drop=pc>0&&!(p.pvol|0)?Math.pow(10,-3/20):1;for(let j=0;j<9;j++)k.twL[j]=(j===8&&pc>0)?0:twLv(p,j)*drop;
  H.G.fill(0);H.GP.fill(0);for(const v of S.vs){if(!v.c||v.dead)continue;for(let j=0;j<9;j++)if(v.c[j]){if(j===8&&pc>0)H.GP[v.w[k.twPj]]+=1;else H.G[v.w[j]]+=k.twL[j];}}
  /* 누설: 누른 휠과 같은 축(48 차이), 옥타브 이웃(12 차이) */
  const lk=p.leak??.3;k.twLk=lk;
  k.twPd=Math.exp(-6.91/(((p.pdec|0)?4:1)*SR));k.twPv=(p.pvol|0)?.5:1;
  /* 레슬리 목표 속도 */const sp=p.lsp??1;k.twHs=[0,.8,6.7][sp];k.twDs=[0,.67,5.7][sp];
  const up=H.hS<k.twHs;k.twHa=1-Math.exp(-n/((up?.3:.55)*SR));const upd=H.dS<k.twDs;k.twDa=1-Math.exp(-n/((upd?1.6:1.9)*SR));},
 lfo(S,p,k){const H=S.twH;if(!H)return;H.i++;let s=0,sp=0;const G=H.G,GP=H.GP,ph=H.ph,lk=k.twLk;
  for(let w=1;w<=91;w++){let x=ph[w]+TWF[w]*ISR;if(x>=1)x-=1;ph[w]=x;let g=G[w];
   if(lk>0){const a=(w>48?G[w-48]:0)+(w+48<=91?G[w+48]:0)+.5*((w>12?G[w-12]:0)+(w+12<=91?G[w+12]:0));g+=a*lk*H.lk[w];}
   const gp=GP[w];if(g===0&&gp===0)continue;const y=sn(x)+(w<44?.03:.012)*sn(3*x);s+=y*g;sp+=y*gp;}
  H.pe*=k.twPd;H.out[H.i]=s*.09+sp*H.pe*k.twPv*.18;},
 post(S,p,k,L,R,n){const H=S.twH;if(!H)return;const vc=p.vc|0;const dep=[0,.35,.6,1.1,.35,.6,1.1][vc]*.001*SR,cho=vc>=4;const drv=1+(p.drv??.3)*6,ex=p.expr??1;
  const les=(p.lsl??1)>0;
  for(let i=0;i<n;i++){let x=H.out[i];
   /* 스캐너 비브라토: 6.87Hz, 지연선 위를 삼각에 가깝게 훑는다 */
   if(vc>0){H.vb[H.vw]=x;H.vph+=6.87*ISR;if(H.vph>=1)H.vph-=1;const tri=1-2*Math.abs(2*H.vph-1);const d=1+dep*(.5+.5*Math.sin(Math.PI*(tri-.5)));let r=H.vw-d;if(r<0)r+=256;const i0=r|0,fr=r-i0;
    const y=H.vb[i0&255]+(H.vb[(i0+1)&255]-H.vb[i0&255])*fr;H.vw=(H.vw+1)&255;x=cho?(x+y)*.5:y;}
   x*=ex;
   if(!les){const o=Math.tanh(x*drv)/Math.sqrt(drv)*.7071;L[i]=o;R[i]=o;continue;}
   /* Leslie 122: 진공관 앰프 포화 → 크로스오버 */
   x=Math.tanh(x*drv)/Math.sqrt(drv);const lo=H.x2.run(H.x1.run(x)),hi=x-lo;
   /* 로터 속도(가감속) */
   H.hS+=(k.twHs-H.hS)*k.twHa/128;H.dS+=(k.twDs-H.dS)*k.twDa/128;H.hA+=H.hS*ISR;if(H.hA>=1)H.hA-=1;H.dA+=H.dS*ISR;if(H.dA>=1)H.dA-=1;
   /* 혼: 반지름 약 0.15m → 지연 변조 ±0.44ms, 마이크 좌우 90° 떨어짐. 방향성: 앞을 볼 때 크고 밝다 */
   H.dl[H.dw]=hi;const hA=H.hA*6.2832;let ol=0,or=0;
   for(const m of [0,1]){const th=hA+(m?Math.PI/2:0);const c=Math.cos(th);const dly=(.0006+.00044*(1-c))*SR;let r=H.dw-dly;if(r<0)r+=2048;const i0=r|0,fr=r-i0;
    let y=H.dl[i0&2047]+(H.dl[(i0+1)&2047]-H.dl[i0&2047])*fr;const g=.35+.65*(.5+.5*c);
    /* 뒤를 볼 때 고역이 더 줄어든다 */if(m){H.hr+=(y-H.hr)*(.25+.7*(.5+.5*c));y=H.hr;}else{H.hl+=(y-H.hl)*(.25+.7*(.5+.5*c));y=H.hl;}
    if(m)or+=y*g;else ol+=y*g;}
   H.dw=(H.dw+1)&2047;
   /* 드럼: 진폭 변조가 깊다(배플 회전). 드럼의 작은 도플러는 생략 */
   const dA=H.dA*6.2832;const dlL=.5+.5*Math.cos(dA),dlR=.5+.5*Math.cos(dA+Math.PI/2);ol+=lo*(.45+.55*dlL);or+=lo*(.45+.55*dlR);
   L[i]=ol*.75;R[i]=or*.75;}}};
