/* ---------------- Jupiter-8 (jp8) ----------------
   기준: Roland JUPITER-8 기술 사양(support.roland.com/hc/en-us/articles/201945109), Roland JUPITER-8 플러그아웃 사양(roland.com rc_jupiter-8),
         Wikipedia "Roland Jupiter-8"(IR3109 VCF, IR3R01 엔벨로프 칩, BA662 VCA, 비공진 HPF)
   - 보이스 8개, 보이스마다 VCO 2개
   - VCO-1: 삼각, 톱니, 펄스, 사각. 레인지 16' 8' 4' 2'. CROSS MOD: VCO-2 출력이 VCO-1 주파수(지수 CV)를 변조
   - VCO-2: 사인, 톱니, 펄스, 노이즈. 레인지 16'–2', 미세 조정 ±50센트, LOW FREQ 스위치, SYNC(VCO-2가 VCO-1에 맞춰 리셋)
   - VCO MODULATOR: LFO, ENV-1 양을 VCO-1 / 둘 다 / VCO-2에. PWM: ENV-1 / 수동 / LFO, 펄스 파형에만
   - SOURCE MIX: VCO-1과 VCO-2 사이 한 슬라이더. HPF: 비공진 1극
   - VCF: IR3109 4극 OTA, SLOPE -24dB(4단 출력) / -12dB(2단 출력), RES, ENV MOD(ENV-1 / ENV-2), LFO MOD, KEY FOLLOW
   - ENV-1, ENV-2: 어택 1ms–5s, 디케이 1ms–10s, 서스테인 0–100%, 릴리스 1ms–10s(Roland 사양). 하드웨어 RC 엔벨로프라 어택이 빠르다. KEY FOLLOW 스위치
   - LFO 하나(기기 공통): 0.05–40Hz, 딜레이 0–4s, 파형 삼각, 톱니, 사각, 랜덤. 딜레이는 보이스마다 노트를 누른 때부터 센다
   - 할당: POLY, SOLO, UNISON(8보이스 16발진기를 한 음에)
   - 근사: VCO MOD 최대 깊이(LFO ±1옥타브, ENV-1 +5옥타브), CROSS MOD 최대 ±3옥타브, LOW FREQ 모드의 주파수(9옥타브 아래),
     HPF 범위(8Hz–4kHz), VCF 범위(10Hz–20kHz)와 ENV MOD 최대(10옥타브), -12dB 모드의 공진 되먹임(4단에서 그대로 받는다고 둠),
     엔벨로프 키 팔로 양(한 옥타브 위에서 시간 0.7배), 유니즌 디튠(±6센트), LFO 딜레이 모양(앞 절반 대기, 뒤 절반 서서히) */
const JPR=[-12,0,12,24];
function jpI(v,p,S){v.S=S;v.e1=new AEnv();v.e2=new AEnv();v.e1.on();v.e2.on();v.t=0;v.kn=-1;
 const N=(p.asg|0)===2?8:1;v.u=[];for(let i=0;i<N;i++)v.u.push({o1:new AnaOsc(),o2:new AnaOsc(),f:new AnaLad(),hx:0,hy:0,y2:0,dc:N>1?(i/(N-1)*2-1)*6:0,dr:{}});}
function jpRT(v){v.e1.on();v.e2.on();v.t=0;}
function jpRel(v){v.e1.off();v.e2.off();}
function jpR(v,p,k,S){glide(v,p,k);v.t++;const n=v.cn;
 if(v.kn!==n){v.kn=n;v.k1=(p.kf1|0)?anaKf(1,n,.5):1;v.k2=(p.kf2|0)?anaKf(1,n,.5):1;}
 const e1=v.e1.tick(k.jpA1*v.k1,k.jpD1*v.k1,(p.s1??10)/10,k.jpR1*v.k1),e2=v.e2.tick(k.jpA2*v.k2,k.jpD2*v.k2,(p.s2??10)/10,k.jpR2*v.k2);
 if(v.e2.st===0){v.dead=true;return 0;}
 const T=k.jpDl;const dly=T<=0?1:cl((v.t*ISR-T*.5)/(T*.5),0,1);const lfo=S.jpl*dly;const ee=(p.pol|0)?-e1:e1;
 const vm=lfo*(p.vml||0)/10+ee*(p.vme||0)/10*5,vd=p.vmd|0,m1=vd<=1?vm:0,m2=vd>=1?vm:0;
 const ps=p.pws|0,pw=.5-(p.pwa||0)/10*.45*(ps===0?Math.abs(e1):ps===1?1:.5+.5*lfo);
 const w1=p.w1|0,w2=p.w2|0,W1=[2,0,1,1][w1],W2=[3,0,1,0][w2],pw1=w1===3?.5:pw;const xm=(p.xm||0)/10*3,mix=(p.mix??0)/10,sy=(p.syn|0)===1&&w2!==3,low=(p.lf2|0)===1;
 const base=n+(p.tune||0)+S.bend;const fe=(p.ens|0)?e2:ee;
 const lc=(p.cut??5)*1.0966+fe*(p.env||0)+lfo*(p.flfo||0)*.3+(n-60)/12*(p.kyb||0)/10;const r=(p.res||0)/10*1.04,tap=(p.slp|0)===1?4:2;
 let out=0;const N=v.u.length;
 for(let i=0;i<N;i++){const u=v.u[i];const dr=anaDrift(u.dr,3)+u.dc;
  const d1=Math.min(.45,mtof(base+JPR[p.rg1??1]+m1*12+xm*u.y2*12+dr*.01)*ISR);const o1=u.o1.run(d1,W1,pw1,-1);
  let f2=mtof(base+JPR[p.rg2??1]+(p.f2||0)/100+m2*12-dr*.01);if(low)f2/=512;const d2=Math.min(.45,f2*ISR);
  const o2=w2===3?(Math.random()*2-1)*.7:u.o2.run(d2,W2,pw,sy?u.o1.wd:-1);u.y2=o2;
  let x=p._mute?0:o1*(1-mix)+o2*mix;u.hy=k.jpH*(u.hy+x-u.hx);u.hx=x;x=u.hy;
  out+=u.f.run(x*.5+tiny(),10*Math.pow(2,lc),r,1,tap);}
 const amp=e2*(p.lvl??8)/10*cl(1+lfo*(p.vlfo||0)/10*.5,0,2);
 return out*amp*(N>1?1.1/Math.sqrt(N):.8);}
Object.assign(ENG,{jp8:[jpI,jpR,jpRel,jpRT]});POLY.jp8=8;
HOOK.jp8={prep(S,p,k,n){p.mode=(p.asg|0)===0?0:1;/* SOLO·UNISON은 단음(재트리거) */
  k.jpA1=kn(p.a1??0,.001,5);k.jpD1=kn(p.d1??5,.001,10);k.jpR1=kn(p.r1??3,.001,10);k.jpA2=kn(p.a2??0,.001,5);k.jpD2=kn(p.d2??5,.001,10);k.jpR2=kn(p.r2??3,.001,10);
  k.jpLr=kn(p.lfr??5,.05,40);k.jpDl=(p.lfd||0)/10*4;k.jpH=Math.exp(-2*Math.PI*kn(p.hpf||0,8,4000)*ISR);},
 lfo(S,p,k){S.jpph=(S.jpph||0)+k.jpLr*ISR;if(S.jpph>=1){S.jpph-=1;S.jpsh=Math.random()*2-1;}const ph=S.jpph,w=p.lfw|0;
  S.jpl=w===0?1-4*Math.abs(ph-.5):w===1?2*ph-1:w===2?(ph<.5?1:-1):(S.jpsh||0);}};
