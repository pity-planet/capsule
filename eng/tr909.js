/* ===================== Roland TR-909 (tr909) =====================
   기준: Roland TR-909 Service Notes(1984, 부품값과 회로도), 실기 측정값(AudioRealism 녹음 격자, Lemus ro-drums-909 문서의 측정표·펌웨어 액센트 표),
   Colin Fraser·Robin Whittle의 개조 문서, Sound On Sound Synth Secrets. 코드는 새로 썼고 부품값과 측정 사실만 옮겼다.
   - 액센트: 채널마다 6비트 DAC(5V·code/63). TOTAL ACCENT(0–31)에 따라 보통/액센트 코드가 정해진다(펌웨어 표)
   - 아날로그 음색의 VCA: 엔벨로프 전압에 비례하고 약 0.45V 아래에서 끊긴다(포화 트랜지스터 VCA). 그래서 액센트가 클수록 꼬리도 길다
   - BD: 트리거마다 위상이 0으로 리셋되는 삼각 VCO. f(t) = f끝 + (f시작 - f끝)·e^(-t/τ), f끝 약 51Hz, f시작 약 285Hz.
     TUNE은 기본 음높이가 아니라 스윕 시간 τ만 바꾼다(측정 7.6/9.7/11.8/14.5/29.1ms). 다이오드 정형, 홀드 약 70ms 뒤 DECAY에 따라 감쇠.
     ATTACK: 트리거 끝(약 2.3ms)의 계단 → 241Hz 고역 통과 → 5.3kHz Q3.4 저역 통과(약 5kHz로 울리는 클릭) + 339Hz 저역 통과 잡음, τ 15.5ms
   - SD: 리셋되는 삼각 VCO 둘(TUNE 0→1에서 116→231Hz, 둘째는 1.5배, 10dB 작게), 트리거 동안 전원 전압을 4.1V로 올렸다가 τ 5.7ms로 내려오는 피치 벤드.
     잡음: 48Hz 고역 → 8.5kHz Q1.94 저역 → 1.5kHz 고역 → VCA(24ms 평평하게 유지 뒤 TONE에 따라 τ 32–76ms, 0보다 조금 아래를 향해 내려감). SNAPPY = 잡음 크기만
   - 톰: 리셋되는 삼각 VCO 셋(주음, 주음/1.47, 그것의 2.7배). 주음은 각진 파형에서 둥근 파형으로(τ 10/6.8/5.6ms), 피치는 처음에 최대 약 1.45배.
     DECAY는 둘째 VCO의 VCA 시간(τ 26–261ms, LT는 커패시터가 커서 1.45배). 톰 잡음: 1.5kHz 저역 → 722Hz Q2.35 고역
   - RS: 펄스(τ 0.26ms)로 공진기 셋(495Hz Q7.3, 219Hz Q6.1, 1053Hz Q7.3)을 울리고 ±0.66V 다이오드 클립, VCA 약 47ms, 229Hz Q1.58 고역
   - HC(클랩): 808과 거의 같은 회로. 잡음 → 963Hz Q2.13 대역 → 181Hz 고역 → 톱니 엔벨로프 네 번(약 0.75, 11, 22, 33ms) + 잔향 경로(18ms·123ms)
   - CH·OH·CRASH·RIDE: 실기는 6비트 PCM(하이햇 31.57kHz 고정 클럭, OH 24576·CH 8192 표본 / 심벌 32768 표본, TUNE이 클럭 28–54kHz를 바꿈).
     재생 구조(6비트 오프셋 바이너리, 표본 유지로 생기는 에일리어싱, 햇의 723Hz 고역, 햇 감쇠 회로 τ = 1µF·(OH 경로 ∥ CH 경로), 심벌은 512표본마다 한 단계씩 64단계 감쇠)는 실기대로.
     근사: 원래 ROM의 녹음(Paiste 18" 크래시 등)은 쓸 수 없어 금속성 합성음으로 대신 채운다. 이 부분이 실기와 가장 다르다 */
(()=>{
/* --- 공통 --- */
const T909={norm:[10,14,21],acc:[21,33,47],chN:[25,33,40],chA:[40,48,55],ohcr:[32,40,47]};
const taCode=(tb,ta)=>{const x=cl(ta,0,1)*31;return x<=16?tb[0]+(tb[1]-tb[0])*x/16:tb[1]+(tb[2]-tb[1])*(x-16)/15;};
const dac=c=>5*c/63;/* 6비트 DAC 전압 */
const vca=(v)=>Math.max(0,v-.45);/* 포화 트랜지스터 VCA: 문턱 아래는 끊김 */
const dshape=(x,a)=>Math.sign(x)*Math.log(1+Math.abs(x)/a)/Math.log(1+4.48/a);/* 역병렬 다이오드 정형(로그 특성, 근사 계수) */
const tri=ph=>1-4*Math.abs(ph-.5);
const lin=(tb,u)=>{const x=cl(u,0,1)*(tb.length-1),i=Math.min(tb.length-2,x|0);return tb[i]+(tb[i+1]-tb[i])*(x-i);};
const K=v=>(v??5)/10;
/* --- PCM 원음(합성으로 대신 채움) --- 재현 가능한 의사 난수 */
function rnd(seed){let s=seed>>>0;return()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};}
function metal(N,clk,seed,lo,hi,np,nz,decay){const r=rnd(seed),buf=new Float32Array(N),P=[];for(let i=0;i<np;i++)P.push({f:lo*Math.pow(hi/lo,r()),ph:r(),a:.3+r()*.7,d:decay*(.3+r())});
 let h1=0,x1=0;for(let n=0;n<N;n++){const t=n/clk;let s=0;for(const q of P)s+=q.a*Math.exp(-t/q.d)*sn(q.ph+q.f*t);const w=r()*2-1;const hp=.92*(h1+w-x1);x1=w;h1=hp;buf[n]=s/np*2.2+hp*nz;}
 let m=0;for(const x of buf)m=Math.max(m,Math.abs(x));for(let n=0;n<N;n++)buf[n]=Math.round(buf[n]/m*31)/31;/* 6비트(±31) */return buf;}
const PCM={oh:metal(24576,31570,909,3200,15500,48,.55,1.2),ch:metal(8192,31570,4243,4200,16000,40,.75,.35),cr:metal(32768,40000,1984,1800,15000,70,.6,3),rd:metal(32768,40000,8184,600,13000,55,.35,3)};
for(let i=0;i<65;i++)PCM.ch[i]=0;/* CH 원음 앞의 거의 무음 표본 약 65개 */
function pcm(v,buf,clk,len){/* 표본 유지 재생: 실기 클럭으로 진행, 디지털 출력은 계단 그대로(에일리어싱 포함) */v.pi+=clk*ISR;const i=v.pi|0;if(i>=len){v.end=1;return 0;}return buf[i];}
/* --- 패드 --- */
const P={};
P.bd={init(v,p){v.ph=0;v.att=new DKOne();v.lp=new DKSvf();v.hp=new DKOne();v.nl=new DKOne();v.code=v.ac?taCode(T909.acc,K(p.acc)):taCode(T909.norm,K(p.acc));},
 run(v,p,S,ts){const tau=lin([.0076,.0097,.0118,.0145,.0291],K(p.bdt));const f=51+(285-51)*Math.exp(-ts/tau);v.ph+=f*ISR;if(v.ph>=1)v.ph-=1;
  const body=dshape(tri(v.ph)*4.48,1.8);/* 다이오드 정형 */
  let V=dac(v.code)*3.13;if(V>3.2)V=3.2+(V-3.2)*.7;/* D8 무릎(실측 액센트 폭 약 +6.5dB에 맞춤) */
  const hold=.07,dt=lin([.023,.054,.067,.093,.142],K(p.bdd));/* 실측 -20dB 시간(105/152/173/213/288ms)에 맞춘 τ */const env=ts<hold?V:V*Math.exp(-(ts-hold)/dt);
  /* 어택 클릭: 2.3ms에 계단 → 241Hz 고역 → 5.3kHz Q3.4, 잡음 339Hz 저역, τ 15.5ms */
  const st=ts>=.0023?1:0;const c=v.lp.run(v.att.hp(st,241),5300,3.4);const nz=v.nl.lp(Math.random()*2-1,339)*3;
  const ae=ts>=.0023?Math.exp(-(ts-.0023)/.0155)*dac(v.code)/5:0;const click=(c*.55+nz*.25)*ae*(.43+.57*K(p.bda));
  return (body*vca(env)*.42+click)*K(p.bdl)*1.25;}};
P.sd={init(v,p){v.p1=0;v.p2=0;v.f=[new DKOne(),new DKSvf(),new DKOne(),new DKSvf()];v.code=v.ac?taCode(T909.acc,K(p.acc)):taCode(T909.norm,K(p.acc));},
 run(v,p,S,ts){const u=K(p.sdt),Vt=1.25+1.25*u,f1=116+115*u;const Vdd=ts<.002?4.1:Vt+(4.1-Vt)*Math.exp(-(ts-.002)/.0057);const b=Vdd/Vt;
  v.p1=(v.p1+f1*b*ISR)%1;v.p2=(v.p2+f1*1.5*b*ISR)%1;const V=dac(v.code)*3.13;const de=ts<.002?0:V*Math.exp(-(ts-.002)/.028);
  const drum=(dshape(tri(v.p1)*4.48,1.8)+dshape(tri(v.p2)*4.48,1.8)*.316)*vca(de)*.38;
  /* 잡음: 48Hz 고역 → 8.5kHz Q1.94 저역 → (A) 1.5kHz 고역 + ENV4, (B) 4kHz Q1.31 고역 + 아주 짧은 펄스 */
  const w=Math.random()*2-1;const a0=v.f[0].hp(w,48);v.f[1].run(a0,8500,1.94);const n0=v.f[1].lp;const nA=v.f[2].hp(n0,1500);v.f[3].run(n0,4000,1.31);const nB=v.f[3].hp;
  const tt=lin([.048,.096,.12,.137,.155],K(p.sdto));/* 실측 잡음 -20dB 85–222ms에 맞춘 τ(공칭 32–76ms에 문턱 효과 포함) */const e4=ts<.024?V:Math.max(0,(V*1.1)*Math.exp(-(ts-.024)/tt)-V*.1);const e5=ts>=.002?V*Math.exp(-(ts-.002)/.0001):0;
  const snap=.028+.972*K(p.sdsn);return (drum+(nA*vca(e4)*.42+nB*e5*.15)*snap)*K(p.sdl)*.85;}};
const TOM={lt:{f:[62,123],sh:.010,dm:1.45},mt:{f:[79,148],sh:.0068,dm:1},ht:{f:[91,175],sh:.0056,dm:1}};
for(const id in TOM){const T=TOM[id];P[id]={init(v,p){v.p=[0,0,0];v.n1=new DKOne();v.n2=new DKSvf();v.code=v.ac?taCode(T909.acc,K(p.acc)):taCode(T909.norm,K(p.acc));},
 run(v,p,S,ts){const u=K(p[id+'t']),f=T.f[0]+(T.f[1]-T.f[0])*u;const pb=1+.3*Math.exp(-ts/.022)+.15*Math.exp(-ts/.22);const fs=[f*pb,f/1.47*pb,f/1.47*2.7*pb];
  for(let j=0;j<3;j++){v.p[j]+=fs[j]*ISR;if(v.p[j]>=1)v.p[j]-=1;}
  const m=1-Math.exp(-ts/T.sh);const t1=tri(v.p[0]);const o1=(Math.sign(t1)*(1-m)+dshape(t1*4.48,1.8)*m);
  const V=dac(v.code)*3.13,dt=(.026+.235*K(p[id+'d']))*T.dm;const e2=V*(1-Math.exp(-ts/.012))*Math.exp(-ts/dt),e1=V*Math.exp(-ts/(dt*.6)),e3=V*Math.exp(-ts/.026);
  const w=Math.random()*2-1;v.n2.run(v.n1.lp(w,1500),722,2.35);const nz=v.n2.hp*(.15+(ts>=.002&&ts<.006?3*Math.exp(-(ts-.002)/.0009):0));
  return (o1*vca(e1)*.45+dshape(tri(v.p[1])*4.48,1.8)*vca(e2)*.15+(dshape(tri(v.p[2])*4.48,1.8)*.5+nz)*vca(e3)*.14)*K(p[id+'l'])*1.1;}};}
P.rs={init(v,p){v.r=[new DKSvf(),new DKSvf(),new DKSvf()];v.h=new DKSvf();v.l=new DKOne();v.code=taCode(T909.acc,K(p.acc));},
 run(v,p,S,ts){const x=2.1*Math.exp(-ts/.00026)*(ts<.004?1:0);const F=[[495,7.3,1],[219,6.1,.7],[1053,7.3,1.2]];let s=0;
  for(let j=0;j<3;j++){v.r[j].run(x*.9,F[j][0],F[j][1]);s+=cl(v.r[j].bp,-1.3,1.3)*F[j][2];}/* 첫 주기들은 연산 증폭기 한계에서 잘린다 */
  s=dshape(s*2,.4)*.66;const e=dac(v.code)*Math.exp(-ts/.047);v.h.run(v.l.lp(s,10000),229,1.58);return v.h.hp*e*K(p.rsl)*.55;}};
P.hc={init(v,p){v.b=new DKSvf();v.h=new DKOne();v.code=taCode(T909.acc,K(p.acc));},
 run(v,p,S,ts){v.b.run(Math.random()*2-1,963,2.13);const x=v.h.hp(v.b.bp,181);const T=[.00075,.011,.022,.033];let b=0;for(const t0 of T)if(ts>=t0&&ts<t0+.0105)b=Math.max(b,Math.exp(-(ts-t0)/.0035));
  const rv=ts>.033?.34*Math.exp(-(ts-.033)/.123)+.25*Math.exp(-(ts-.033)/.018):0;/* 잔향 경로 */return x*Math.max(b,rv)*dac(v.code)/5*K(p.hcl)*4.5;}};
/* 하이햇 감쇠: τ = 1µF × (OH 경로 ∥ CH 경로). OH 경로 = (100k + DECAY 1M A테이퍼) ∥ 220k, CH 경로 = 10k + DECAY 100k */
const aTaper=u=>u<=0?0:Math.pow(u,2.2);
function hatTau(p,closed){const roh=1/(1/(100e3+1e6*aTaper(K(p.ohd)))+1/220e3);if(!closed)return .65e-6*roh;/* OH는 실측(-20dB 137–278ms)이 공칭보다 짧아 0.65배 */const rch=10e3+100e3*K(p.chd);return 1e-6/(1/roh+1/rch);}
const hatGain=code=>Math.pow(10,6.4*(dac(code)-3.5)/20);/* 역로그 PNP 쌍: 약 6.4dB/V */
for(const id of ['ch','oh']){const cl_=id==='ch';P[id]={choke:'hh',open:!cl_,init(v,p){v.pi=0;v.hp=new DKOne();v.code=cl_?(v.ac?taCode(T909.chA,K(p.acc)):taCode(T909.chN,K(p.acc))):taCode(T909.ohcr,K(p.acc));v.tau=hatTau(p,cl_);},
 run(v,p,S,ts){const x=pcm(v,cl_?PCM.ch:PCM.oh,31570,cl_?8192:24576);if(v.end){v.dead=true;return 0;}const e=ts<.002?1:Math.exp(-(ts-.002)/v.tau);
  return v.hp.hp(x,723)*e*hatGain(v.code)*K(p[id+'l'])*1.3;}};}
for(const id of ['cr','rd']){P[id]={init(v,p){v.pi=0;v.code=taCode(T909.ohcr,K(p.acc));const per=(id==='cr'?35.6-17*K(p.crt):35.6-17.8*K(p.rdt))*1e-6;v.clk=1/per;},
 run(v,p,S,ts){const x=pcm(v,id==='cr'?PCM.cr:PCM.rd,v.clk,32768);if(v.end){v.dead=true;return 0;}const step=v.pi>>9;const e=Math.pow(Math.max(0,(63-step)/63),1.05);/* 512표본마다 한 단계, 64단계 */
  return x*e*Math.pow(10,6.7*(dac(v.code)-3.5)/20)*K(p[id+'l'])*1.2;}};}
/* 패드 배치(역할 순서): 0 BD, 2 SD, 3 RS, 4 HC, 5 CH, 6 OH, 7 RIDE, 8 LT, 9 MT, 10 HT, 11 CRASH. 나머지는 909에 없는 소리라 비워 둔다 */
const pads=new Array(16).fill(null);[[0,'bd'],[2,'sd'],[3,'rs'],[4,'hc'],[5,'ch'],[6,'oh'],[7,'rd'],[8,'lt'],[9,'mt'],[10,'ht'],[11,'cr']].forEach(([i,k])=>pads[i]=P[k]);
dkRegister('tr909',{pads,gain:.62});})();
