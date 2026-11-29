/* ===================== Roland TR-808 (tr808) =====================
   기준: Roland TR-808 Service Notes(1981, 회로도와 14쪽 기준값 표: 음색별 음정, 1/10까지 감쇠, 보통/액센트 출력 Vpp),
   K. J. Werner·J. Abel·J. O. Smith "A Physically-Informed, Circuit-Bendable, Digital Model of the Roland TR-808 Bass Drum Circuit"(DAFx-14),
   같은 저자들의 TR-808 심벌 논문(ICMC/SMC 2014), Werner 박사 논문(Stanford 2016), Norgatronics의 808 스네어 해석.
   - 트리거: 약 1ms, 보통 4V, 액센트 스텝은 ACCENT 노브에 따라 4–14V. 소리 차이는 트리거 높이로만 생긴다(클랩만 따로 지수 이득 입력)
   - BD: 펄스 셰이퍼(올라가는 모서리는 그대로, 곧 0.045배로 가라앉고, 내려가는 모서리는 다이오드로 -0.71V에서 잘림) → 브리지드-T 공진(56Hz, 서비스 노트)
     · 공격: Q43이 약 4.5ms 동안 R165를 단락시켜 공진이 약 129Hz로 반 주기 남짓 울림 → 꺼질 때 C39 재트리거 펄스가 기본 주파수로 다시 친다
     · 한숨: R161 누설로 진폭이 클 때 주파수가 최대 약 +2.5반음 올라갔다가 약 200ms에 걸쳐 내려옴(진폭 의존, 액센트일수록 깊고 김)
     · DECAY: 1/10까지 50/300/800ms(노브 최소/중간/최대, 표). TONE: R171 220Ω + (10k∥VR5)와 0.1µF의 저역 통과(약 305Hz–7.2kHz)
   - SD: 브리지드-T 둘(1981년 6월 변경 후 값 173Hz Q16, 336Hz Q10. 표의 238/476Hz는 변경 전 값), TONE은 두 발진기 비율,
     SNAPPY는 잡음 크기(2.75kHz Q0.73 고역 통과 잡음)
   - 톰·콩가: 브리지드-T + 되먹임단. 음정 범위와 감쇠는 표(LT 80–100Hz 200ms … HC 370–455Hz 80ms). 큰 진폭에서 다이오드가 저항을 낮춰 처음 음이 높다.
     실기는 채널마다 TOM/CONGA 스위치로 한쪽만 쓰지만 여기서는 두 소리를 다른 패드에 두고 노브(TUNING, LEVEL)를 같이 쓴다. LT에만 핑크 잡음(τ 86ms, 400Hz 저역)
   - RS 1667Hz + 455Hz → 스윙 VCA(클립, 10ms) → 약 590Hz Q2.9 고역. CL 2500Hz 25ms. 실기 스위치 RS/CL, CP/MA도 패드를 나누고 LEVEL을 같이 씀
   - CP: 잡음 → 1.25kHz Q1.85 대역 → 톱니 엔벨로프(30ms 창 안에서 빠른 톱니 셋 + 마지막 긴 톱니, 트랜지스터 지수 변환) + 잔향 VCA(τ 47ms)
   - MA: 잡음 → 짧은 게이트 → 10.6kHz Q2.3 고역(25/35ms)
   - CB: 540·800Hz 사각파(듀티 48%) → VCA(빠른 τ 10ms + 느린 τ 70ms) → 대역 통과
   - CY·OH·CH: 사각파 여섯(205.3, 304.4, 369.6, 522.7, 540, 800Hz) → 대역 통과 3.44kHz·7.1kHz.
     CY는 세 갈래(낮은 대역은 DECAY 노브, 위 두 대역은 고정, 가장 밝은 대역이 가장 빨리), TONE은 주로 셋째 갈래를 줄임.
     OH는 7.1kHz 대역 → VCA(전류 거울 방전이라 거의 직선으로 떨어짐, 90/450/600ms) → 7.8kHz Q2.5 고역. CH는 11.7kHz Q2.5 고역, 50ms. CH가 OH를 바로 끊는다
   근사: 브리지드-T와 스윙 VCA는 표의 주파수·감쇠·레벨에 맞춘 소신호 모델(Werner의 파동 디지털 필터 수준은 아님),
   클랩 톱니 간격(약 10ms, 측정 자료 없음), 카우벨 대역 통과 중심(회로 판독 불가, 약 850Hz Q4 추정), 톰의 다이오드 피치 하강 폭(최대 약 15%) */
(()=>{
const K=v=>(v??5)/10,aT=k=>Math.pow(K(k),2);/* LEVEL은 A 테이퍼 */
const lin=(tb,u)=>{const x=cl(u,0,1)*(tb.length-1),i=Math.min(tb.length-2,x|0);return tb[i]+(tb[i+1]-tb[i])*(x-i);};
/* 액센트: 트리거 4V → 4+ACCENT(0–10)V. 표의 보통/액센트 Vpp 비를 노브 최대일 때의 비로 쓴다 */
const accG=(v,p,ratio)=>v.ac?1+(ratio-1)*K(p.acc):1;
const T20=t=>t*3;/* 1/10(-20dB) 시간 → -60dB 시간 */
const SQ=[205.3,304.4,369.6,522.7,540,800];
class Sq48{constructor(fs){this.f=fs;this.p=new Float64Array(fs.length).map(()=>Math.random());}run(){let s=0;for(let j=0;j<this.f.length;j++){this.p[j]+=this.f[j]*ISR;if(this.p[j]>=1)this.p[j]-=1;s+=this.p[j]<.48?1:-1;}return s/this.f.length;}}
/* 스윙 VCA: 엔벨로프가 작아지면 급히 닫히는 트랜지스터 VCA(근사) */
const swing=(x,e)=>x*Math.max(0,e-.03)/(1-.03);
const P={};
/* ---- BD ---- */
P.bd={init(v,p){v.sgN=9;v.r=new DKRes();v.lp=new DKOne();v.hp=new DKOne();v.am=0;v.sg=0;v.E=accG(v,p,10/3.5);},
 run(v,p,S,ts){const E=v.E;
  /* 펄스 셰이퍼: 모서리 스파이크 → 0.045배 평탄 → 1ms에 내려가는 모서리(-0.71V에서 잘림), Q43 끝(4.5ms)에 재트리거 펄스 */
  let x=0;if(ts<.001){x=(Math.exp(-ts/.000067)*(1-.045)+.045)*E;}else if(ts<.0012)x=-Math.min(.71/4,.045*E)*Math.exp(-(ts-.001)/.00007);
  if(Math.abs(ts-.0045)<ISR*.5)x+=.35*E;
  if(ts<.0045)v.am=0;const amp=v.am;v.sg=Math.max(amp,v.sg*.99985);/* 공격 구간(129Hz)의 봉우리는 빼고 본체 진폭만 *//* 한숨: 진폭 추적, 약 200ms에 걸쳐 내려옴 */
  const f=ts<.0045?129:56*Math.pow(2,2.5*Math.min(1,v.sg/(v.sgN*2.86))/12);/* 한숨 깊이: 액센트 최대 진폭(내부 약 30)에서 +2.5반음 */
  const t20=lin([.12,.84,2.1],K(p.bdd));/* 공진 자체의 감쇠. 공격 봉우리 기준 1/10 측정이 표(50/300/800ms)와 맞도록 맞춤 */let y=v.r.run(x*14,f,ts<.0045?.012:T20(t20));v.am=Math.max(Math.abs(y),v.am*.999);
  const vr=10000*(1-K(p.bdt));const fc=1/(2*Math.PI*(220+(vr*10000/(vr+10000)))*1e-7);y=v.lp.lp(y,fc);return v.hp.hp(y,5)*aT(p.bdl)*.028;}};
/* ---- SD ---- */
P.sd={init(v,p){v.r1=new DKRes();v.r2=new DKRes();v.h=new DKSvf();v.E=accG(v,p,10/3);},
 run(v,p,S,ts){const x=v.t===1?v.E:0;const lo=v.r1.run(x*2.2,173,T20(.069)),hi=v.r2.run(x*2.2,336,T20(.022));const tn=K(p.sdt);
  v.h.run(Math.random()*2-1,2750,.73);const nz=v.h.hp*Math.exp(-ts/.026)*v.E*K(p.sds)*.55;return ((lo*(1-tn)+hi*tn)*.9+nz)*aT(p.sdl)*.35;}};
/* ---- 톰·콩가 ---- f범위(표 Low/High), 감쇠(1/10, 표), 노브 키, 액센트비 */
const TL={lt:.9,mt:.8,ht:.94,lc:.94,mc:.8,hc:.94};/* 표의 보통 출력(3–3.5Vpp)에 맞춘 크기 */
const TC={lt:[[80,90,100],.2,'lt',12/3.5,1],mt:[[120,135,160],.13,'mt',11/3,0],ht:[[165,185,220],.1,'ht',12/3.5,0],lc:[[165,185,220],.18,'lt',12/3.5,0],mc:[[250,280,310],.1,'mt',10/3,0],hc:[[370,400,455],.08,'ht',12/3.5,0]};/* 표의 TUNING 저·중·고 */
for(const id in TC){const [ft,d,kk,ar,pink]=TC[id];P[id]={init(v,p){v.r=new DKRes();v.E=accG(v,p,ar);v.am=0;if(pink){v.pn=new DKPink();v.pl2=new DKOne();}},
 run(v,p,S,ts){const x=v.t===1?v.E:0;const f=lin(ft,K(p[kk+'t']))*(1+.04*Math.min(1,v.am/2));/* 다이오드: 큰 진폭에서 처음 음이 조금 높다(근사 폭) */let y=v.r.run(x*2.2,f,T20(d));v.am=Math.max(Math.abs(y),v.am*.9995);
  if(pink)y+=v.pl2.lp(v.pn.run(),400)*Math.exp(-ts/.086)*v.E*.35;return y*aT(p[kk+'l'])*.42*TL[id];}};}
/* ---- RS / CL ---- */
P.rs={init(v,p){v.r1=new DKRes();v.r2=new DKRes();v.h=new DKSvf();v.E=accG(v,p,10/3);},run(v,p,S,ts){const x=v.t===1?v.E:0;let s=v.r1.run(x*3,1667,.03)+v.r2.run(x*3,455,.04);
 s=th(s*.1)*Math.exp(-ts/(.01/2.303));v.h.run(s,590,2.9);return v.h.hp*aT(p.rsl)*2.1;}};
P.cl={init(v,p){v.r=new DKRes();v.E=accG(v,p,8/2.5);},run(v,p,S,ts){return v.r.run(v.t===1?v.E*2:0,2500,T20(.025))*aT(p.rsl)*.29;}};
/* ---- CP / MA ---- */
P.cp={init(v,p){v.b=new DKSvf();v.E=v.ac?Math.pow(10,K(p.acc)*4.4/20):1;},/* 액센트는 따로 들어가는 지수 이득(표의 보통 6Vpp 대비 근사 +4.4dB) */
 run(v,p,S,ts){v.b.run(Math.random()*2-1,1250,1.85);const teeth=[0,.0103,.0206];let sw=0;for(const t0 of teeth)if(ts>=t0&&ts<t0+.0103)sw=Math.exp(-(ts-t0)/.0385);if(ts>=.03)sw=Math.exp(-(ts-.03)/.0385);
  const g=Math.exp(10*(sw-1));const rv=.6*Math.exp(-ts/.07);/* 잔향 VCA: 공칭 τ 47ms, 표의 100ms에 맞춤 */return v.b.bp*(g+rv)*v.E*aT(p.cpl)*1.3;}};
P.ma={init(v,p){v.h=new DKSvf();v.E=accG(v,p,5/3);},run(v,p,S,ts){v.h.run(Math.random()*2-1,10600,2.3);const d=v.ac?.035:.025;const e=(1-Math.exp(-ts/.0015))*Math.exp(-ts/(d/2.303));return v.h.hp*e*v.E*aT(p.cpl)*.6;}};
/* ---- CB ---- */
P.cb={init(v,p){v.o=new Sq48([540,800]);v.b=new DKSvf();v.E=accG(v,p,12/3.5);},run(v,p,S,ts){const e=.8*Math.exp(-ts/.01)+.2*Math.exp(-ts/.07);v.b.run(v.o.run(),850,4);
 return swing(v.b.bp*.8+v.o.run()*.12,1)*e*v.E*aT(p.cbl)*.56;}};
/* ---- CY / OH / CH ---- */
const metalSrc=v=>{v.o=new Sq48(SQ);v.b1=new DKSvf();v.b2=new DKSvf();};
P.cy={init(v,p){metalSrc(v);v.h2=new DKSvf();v.h3=new DKSvf();v.E=accG(v,p,2);},
 run(v,p,S,ts){const x=v.o.run();v.b1.run(x,3440,2);v.b2.run(x,7100,2);const t20=lin([.44,1,1.5],K(p.cyd));
  const lo=swing(v.b1.bp,Math.exp(-ts/(t20/2.303)));v.h2.run(v.b2.bp,8800,1);const mid=swing(v.h2.hp,Math.exp(-ts/.12));v.h3.run(v.b2.bp,10500,1.6);const hi=swing(v.h3.hp,Math.exp(-ts/.05));
  return (lo*1.2+mid*1.6+hi*2.2*(1-.85*K(p.cyt)))*v.E*aT(p.cyl)*.88;}};
P.oh={choke:'hh',open:true,init(v,p){metalSrc(v);v.h=new DKSvf();v.h2=new DKOne();v.E=accG(v,p,2);v.T=lin([.09,.45,.6],K(p.ohd))/.9;},/* 거의 직선 방전: 1/10 시점에서 맞춤 */
 run(v,p,S,ts){const x=v.o.run();v.b2.run(x,7100,2);v.h.run(v.b2.bp,7800,2.5);const e=Math.max(0,1-ts/v.T);if(e<=0){v.dead=true;return 0;}return v.h2.hp(swing(v.h.hp,e),8700)*v.E*aT(p.ohl)*4.2;}};
P.ch={choke:'hh',init(v,p){metalSrc(v);v.h=new DKSvf();v.h2=new DKOne();v.E=accG(v,p,2);},
 run(v,p,S,ts){const x=v.o.run();v.b2.run(x,7100,2);v.h.run(v.b2.bp,11700,2.5);return v.h2.hp(swing(v.h.hp,Math.exp(-ts/(.06/2.303))),10300)*v.E*aT(p.chl)*9.6;}};
/* 패드 배치(역할 순서): 0 BD, 1 LC, 2 SD, 3 RS, 4 CP, 5 CH, 6 OH, 7 CY, 8 LT, 9 MT, 10 HT, 11 CB, 12 CL, 13 MA, 14 MC, 15 HC */
const pads=[P.bd,P.lc,P.sd,P.rs,P.cp,P.ch,P.oh,P.cy,P.lt,P.mt,P.ht,P.cb,P.cl,P.ma,P.mc,P.hc];
dkRegister('tr808',{pads,gain:1});})();
