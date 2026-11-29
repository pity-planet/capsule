/* ---------------- ARP Odyssey (ody) ----------------
   기준: Korg ARP ODYSSEY 사양표(korg.com/us/products/synthesizers/arpodyssey/specifications.php, Rev I·II·III 회로를 다시 만든 기기),
         Wikipedia "ARP Odyssey"(링 모듈레이터는 두 사각파의 XOR, 리비전별 필터)
   - 듀오포닉: VCO-1은 가장 낮은 건반, VCO-2는 가장 높은 건반(건반 하나면 둘 다 같은 음). VCF·VCA·엔벨로프는 하나
   - VCO: 톱니, 사각/펄스(폭 50%→5%), PWM 최대 ADSR +45%, LFO +15%. 약 20Hz–20kHz. VCO-1 LF 모드 0.2–20Hz(건반 무시). VCO-2 SYNC(VCO-1에 리셋)
   - 피치 변조 최대: LFO 사인 ½옥타브, LFO 사각 1.5옥타브, ADSR 9옥타브, S/H 2옥타브
   - 오디오 믹서: 노이즈/링 모드, VCO-1 톱니/사각, VCO-2 톱니/사각. 노이즈 화이트/핑크
   - S/H: 입력 VCO-1 톱니/사각, 노이즈(핑크)/VCO-2 사각 두 슬라이더를 섞어 LFO 또는 건반 트리거로 잡는다. LAG 슬라이더
   - VCF: 16Hz–16kHz, 공진 최대에서 자기 발진. Rev III(2820–2823) ARP 4075 4극 24dB/oct(기본), Rev I(2800) 4023 2극 12dB/oct(스위치로 고름)
     컷오프 변조: 건반 CV(낮은 음) / S/H 믹서, S/H 출력 / LFO 사인, ADSR / AR
   - HPF: 전압 제어가 아닌 슬라이더 하나, 공진 없음
   - ADSR: 어택 5ms–5s, 디케이 10ms–8s, 서스테인 0–100%, 릴리스 15ms–10s. AR: 어택 5ms–5s, 릴리스 10ms–8s. 트리거 건반 / LFO 반복
   - VCA: AR / ADSR 선택, GAIN 슬라이더(엔벨로프 없이 열어 두기). 포르타멘토 최대 약 1.5초/옥타브
   - 근사: LFO 속도 범위(0.2–20Hz, LF 모드 VCO-1과 같게 둠), HPF 기울기·범위(1극, 16Hz–16kHz), S/H LAG 범위(0–0.5s),
     VCF 변조 최대 깊이(S/H·LFO ±2옥타브, 엔벨로프 +8옥타브), 4075를 트랜지스터 래더 모델로 대신함, 4023을 포화 있는 2극 SVF로 대신함,
     COARSE 슬라이더 범위(±3옥타브)와 FINE(±1반음) */
function odI(v,p,S){v.S=S;v.o1=new AnaOsc();v.o2=new AnaOsc();v.f=new AnaLad();v.sv=new AnaSVF();v.ad=new AEnv();v.ar=new AEnv();v.ad.on();v.ar.on();v.pk=[0,0,0,0,0,0,0];v.p1=new AnaOsc(v.o1.ph);v.p2=new AnaOsc(v.o2.ph);
 v.c1=v.n;v.c2=v.n;v.sh=0;v.shl=0;v.trg=1;v.ga=0;}
function odRT(v){v.ad.on();v.ar.on();v.trg=1;}
function odRel(v){v.ad.off();v.ar.off();}
function odR(v,p,k,S){const H=S.held;let lo=v.n,hi=v.n;if(H&&H.length){lo=Math.min(...H);hi=Math.max(...H);}
 v.c1+=(lo-v.c1)*k.gc;v.c2+=(hi-v.c2)*k.gc;v.cn=v.c1;
 /* LFO 반복 트리거: 건반을 누르고 있는 동안 LFO 한 주기마다 엔벨로프를 다시 시작 */
 if(S.odTick&&!v.rel){if((p.adt|0)===1)v.ad.on();if((p.art|0)===1)v.ar.on();}
 const ad=v.ad.tick(k.odAa,k.odAd,(p.s??7)/10,k.odAr),ar=v.ar.tick(k.odRa,0,1,k.odRr);
 const usAR=(p.vca|0)===0;const gate=(p.gain||0)/10;if((usAR?v.ar.st:v.ad.st)===0&&gate<=0){v.dead=true;return 0;}
 const sin=S.odSin,sq=S.odSq;
 /* 노이즈와 S/H */
 const wn=Math.random()*2-1,pn=mgPink(v,wn)*3,nz=(p.nzc|0)?pn:wn;
 const trig=(p.shc|0)===1?v.trg:S.odTick;v.trg=0;
 if(trig){const a=(p.sh1s|0)?(v.o1.ph<.5?1:-1):2*v.o1.ph-1,b=(p.sh2s|0)?(v.o2.ph<.5?1:-1):pn;v.sh=cl((a*(p.sh1||0)+b*(p.sh2??10))/10,-1,1);}
 v.shl+=(v.sh-v.shl)*k.odLag;const sho=v.shl;
 /* S/H 믹서 출력 자체(잡기 전 신호): VCF 변조 슬라이더 1의 다른 쪽 입력 */
 const shm=((p.sh1s|0)?(v.o1.ph<.5?1:-1):2*v.o1.ph-1)*(p.sh1||0)/10+((p.sh2s|0)?(v.o2.ph<.5?1:-1):pn)*(p.sh2??10)/10;
 /* VCO 피치(옥타브 단위): FM 슬라이더 A = LFO 사인(½옥타브)/사각(1.5옥타브), B = S/H(2옥타브)/ADSR(9옥타브) */
 const fmA=i=>(p['f'+i+'as']|0)?sq*.75:sin*.25,fmB=i=>(p['f'+i+'bs']|0)?ad*9:sho*2;
 const m1=(p.o1f||0)/12+fmA(1)*(p.f1a||0)/10+fmB(1)*(p.f1b||0)/10+S.bend/12,m2=(p.o2f||0)/12+fmA(2)*(p.f2a||0)/10+fmB(2)*(p.f2b||0)/10+S.bend/12;
 /* LF 모드: VCO-1은 건반과 무관하게 COARSE 슬라이더로 0.2–20Hz */
 const f1=((p.o1k|0)===1?kn(((p.o1c||0)+36)/7.2,.2,20):mtof(v.c1+(p.tune||0)+(p.o1c||0)))*Math.pow(2,m1),f2=mtof(v.c2+(p.tune||0)+(p.o2c||0))*Math.pow(2,m2);
 const pwm=i=>cl(.5-(p['pw'+i]||0)/10*.45-(p['pm'+i]||0)/10*((p['pm'+i+'s']|0)?ad*.45:(.5+.5*sin)*.15),.05,.95);
 const d1=Math.min(.45,f1*ISR),d2=Math.min(.45,f2*ISR);
 /* 톱니와 펄스는 같은 VCO의 두 출력: 펄스용 발진기를 톱니가 되돌아갈 때 같이 리셋해 위상을 맞춘다 */
 const s1=v.o1.run(d1,0,.5,-1),sq1=v.p1.run(d1,1,pwm(1),v.o1.wd);
 const s2=v.o2.run(d2,0,.5,(p.syn|0)===1?v.o1.wd:-1),sq2=v.p2.run(d2,1,pwm(2),v.o2.wd);
 const ring=-sq1*sq2;/* 디지털 XOR: ±1 두 사각파의 곱의 부호를 뒤집은 것과 같다 */
 let x=((p.m0s|0)?ring:nz*.8)*(p.m0||0)/10+((p.m1s|0)?sq1:s1)*(p.m1??10)/10+((p.m2s|0)?sq2:s2)*(p.m2||0)/10;
 if(p._mute)x=0;
 /* HPF(1극) → VCF */
 x=hp1(v,'hp',x,kn(p.hpf||0,16,16000));
 const fe=(p.fes|0)?ar:ad;
 const lc=Math.log2(16)+(p.cut??5)*.9966+((p.fks|0)?shm*2:(lo-60)/12)*(p.fk??10)/10+((p.fms|0)?sin:sho)*2*(p.fm||0)/10+fe*8*(p.fe||0)/10;
 const fc=Math.pow(2,lc);let y;
 if((p.rev|0)===0)y=v.sv.run(x*.45+tiny(),fc,(p.res||0)/10*1.0,1.2)*1.1;else y=v.f.run(x*.45+tiny(),fc,(p.res||0)/10*1.1,1,4);
 const env=usAR?ar:ad;if(v.rel&&env<1e-4&&gate<=0){v.dead=true;return 0;}/* -80dB 아래면 끝 */return y*Math.min(1,env+gate)*.8;}
Object.assign(ENG,{ody:[odI,odR,odRel,odRT]});POLY.ody=1;
HOOK.ody={prep(S,p,k,n){p.mode=1;
  k.odAa=kn(p.a??0,.005,5);k.odAd=kn(p.d??5,.01,8);k.odAr=kn(p.r??3,.015,10);k.odRa=kn(p.ara??0,.005,5);k.odRr=kn(p.arr??3,.01,8);
  k.odLr=kn(p.lfr??5,.2,20);k.odLag=(p.lag||0)>0?1-Math.exp(-1/(kn(p.lag,.002,.5)*SR)):1;},
 lfo(S,p,k){const ph=(S.odph||0)+k.odLr*ISR;S.odTick=ph>=1?1:0;S.odph=ph%1;S.odSin=Math.sin(2*Math.PI*S.odph);S.odSq=S.odph<.5?1:-1;},
 post(S,p,k,L,R,n){for(let i=0;i<n;i++){const x=hp1(S,'oddc',L[i],8);L[i]=R[i]=x;}}};
