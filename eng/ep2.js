/* ---------------- 전기 피아노 (ep2): Rhodes Mark I/II, Wurlitzer 200A ----------------
   물리 기반 모델. 기준 자료:
   - M. Shear, "The Electric Rhodes Piano: physics-based model" (UCSB 석사 논문, 2011), F. Pfeifle·R. Bader의 Rhodes·Wurlitzer 측정과
     모델링 논문(Wurlitzer 200A 정전 픽업, 2016–2017), L. Gabrielli 외 "Rhodes tone generator" 해석(DAFx 2020), Rhodes 서비스 매뉴얼(보이싱 절차)
   구조(두 악기 같음): 해머 → 진동체(감쇠 공진기 몇 개) → 변위를 픽업의 비선형 함수에 넣고 시간 미분 → 앰프(블록 후처리)
   - 해머: 접촉 시간 Tc의 반 코사인 힘 펄스. 세게 칠수록, 단단할수록 Tc가 짧아져 높은 모드(벨)가 더 들어간다(펄스 스펙트럼 sinc/(1-(fT)^2))
   - Rhodes: 톤 제너레이터 = 타인(외팔보) + 톤바(소리굽쇠). 타인 1차 모드와 톤바가 거의 같은 주파수라 느린 맥놀이와 긴 서스테인.
     타인 2차 모드(외팔보 1:6.27, 튜닝 스프링 질량 때문에 실제로는 약 7배 근처)가 '벨' 소리로 빨리 사라진다
     픽업: 전자기. 출력 = dΦ/dt, Φ(x) ∝ 1/√((x+x0)²+d²)(극 하나 근사). 타인이 극 중심에서 비켜 있는 정도(x0, 보이싱)와
     거리(d)로 바크가 정해진다. 진폭이 커질수록 짝수·홀수 배음이 늘어난다
   - Wurlitzer 200A: 리드(외팔보, 끝에 땜납 튜닝 질량) + 정전 픽업. 리드는 접지, 빗살 판은 약 +170V.
     출력 전류 = V·dC/dt, C(x)는 리드 끝이 판 평면을 지날 때 가장 크다(로렌츠 곡선 근사). 진폭이 크면 한 주기에 두 번 최대를 지나 2배음이 커진다(바크)
   - 댐퍼: 건반을 떼면 감쇠 계수를 바꾼다(펠트 댐퍼)
   - 앰프(블록 후처리): Rhodes 서스펜스 앰프의 스테레오 트레몰로(좌우가 반대 위상), Wurlitzer 200A의 모노 트레몰로(약 5.6Hz 고정 속도, 깊이만 조절),
     프리앰프 포화, 고역 감쇠
   근사: 모드 비율·감쇠 시간의 건반별 곡선, 픽업 함수 모양(측정 곡선 대신 해석식), 앰프 회로는 1극 필터와 tanh 포화로 줄였다 */
const EPM=[ /* 모델별: 모드 [비율, 상대 진폭, 감쇠(T60, 기본음 대비 비)] */
 {modes:[[1,1,1],[1.0012,.55,1.6],[7.05,.22,.045],[17.6,.06,.012]],tc:[1.9,1.0],amax:.95,sig:1}, /* Rhodes Mark I: 타인, 톤바(맥놀이), 벨, 3차 */
 {modes:[[1,1,1],[1.0012,.5,1.5],[7.05,.30,.04],[17.6,.08,.012]],tc:[1.4,.75],amax:.9,sig:1},   /* Mark II: 해머 팁이 더 단단함 */
 {modes:[[1,1,1],[6.3,.07,.03],[2.004,.0,.5]],tc:[3.0,1.6],amax:1.15,sig:0}];                   /* Wurlitzer 200A 리드 */
function ep2I(v,p,S){const md=cl(p.em|0,0,2),M=EPM[md];v.md=md;const n=v.n+(p.tune||0);const f0=mtof(n);v.f0=f0;const vel=cl(v.vel,0,1);
 /* 감쇠: 기본음 T60. Rhodes는 낮은 음 20초 이상, 높은 음 1–2초. Wurlitzer는 더 짧다 */
 const T0=(md<2?cl(15*Math.pow(2,-(n-40)/20),1.2,24):cl(7*Math.pow(2,-(n-45)/19),.8,12))*(p.dec??1);
 /* 해머 접촉 시간(ms): 속도와 해머 경도, 건반 위치(높은 음일수록 짧고 단단한 팁) */
 const tc=(M.tc[0]-M.tc[1]*vel)*(1.35-.7*(p.hard??.5))*Math.pow(2,-(n-60)/40)*.001;v.tcN=Math.max(3,Math.round(tc*SR));
 /* 픽업 기준 변위 진폭(거리 d 단위): 바크 노브 = 픽업을 얼마나 가깝게 두었나 */
 const A=M.amax*(.35+1.1*(p.bark??.45))*Math.pow(.15+.85*vel,1.25)*cl(Math.pow(2,-(n-64)/36),.45,1.3);
 v.O=[];for(let i=0;i<M.modes.length;i++){const[r,a,t]=M.modes[i];let amp=a;if(!amp)continue;const fr=f0*r;if(fr>SR*.42)continue;
  if(i>=2||(md===2&&i===1))amp*=(p.bell??.4)*2.2;/* 벨(타인 2·3차 모드, 리드 2차 모드)의 세기: 해머가 치는 위치와 팁 */
  const x=fr*tc,H=Math.abs(x<1e-3?1:Math.sin(Math.PI*x)/(Math.PI*x)/Math.max(.02,Math.abs(1-x*x)));/* 반 코사인 펄스 스펙트럼 */
  const T=Math.max(.01,T0*t*(i>=2?Math.pow(2,-(n-60)/30):1));const w=2*Math.PI*fr*ISR,rr=Math.exp(-6.91/(T*SR));
  v.O.push({w,r:rr,a1:2*rr*Math.cos(w),a2:-rr*rr,g:A*amp*Math.min(1,H)*Math.sin(w),y1:0,y2:0});}
 v.hp=0;v.t=0;v.q=0;v.u1=null;v.pk=0;
 /* 보이싱: 타인이 픽업 극 중심에서 비켜 있는 정도 / 리드가 판 평면에서 떨어져 쉬는 위치 */
 v.u0=md<2?.25+.9*(1-(p.voic??.5)):.12+.6*(1-(p.voic??.5));
 /* 미분 출력의 크기는 주파수에 비례하므로 ω로 나누고, 픽업 함수 기울기 최댓값으로 정규화 */
 v.norm=1/(2*Math.PI*f0*ISR)/(md<2?.385:.964)/Math.max(.25,A);v.lvl=(.3+.7*Math.pow(vel,1.1))*(md<2?1:1.4);
 v.dmp=n<93;/* 맨 위 건반에는 댐퍼가 없다 */v.th=0;v.thc=Math.exp(-1/(.004*SR));}
function ep2Rel(v,p){if(!v.dmp)return;const rt=Math.max(.04,p.r??.18);v.O.forEach((o,i)=>{const T=i>=2?rt*.4:rt;const r=Math.exp(-6.91/(T*SR));if(r<o.r){o.r=r;o.a1=2*r*Math.cos(o.w);o.a2=-r*r;}});v.th=.4;}
function ep2R(v,p,k,S){v.t++;let x=0;const O=v.O;const inF=v.t<=v.tcN?(1-Math.cos(2*Math.PI*v.t/v.tcN))/v.tcN:0;/* 넓이 1인 힘 펄스 */
 for(let i=0;i<O.length;i++){const o=O[i];const y=o.a1*o.y1+o.a2*o.y2+o.g*inF;o.y2=o.y1;o.y1=y;x+=y;}
 /* 픽업: 비선형 함수 P(u)의 시간 미분 */
 const u=x;let P;if(v.md<2){const z=u+v.u0;P=1/Math.sqrt(1+z*z);}else{const z=u-v.u0;P=1/(1+z*z*2.2);}
 if(v.u1===null)v.u1=P;let y=(P-v.u1)*v.norm;v.u1=P;
 /* 댐퍼가 닿는 소리(펠트가 진동체를 누를 때 짧은 저역 툭) */
 if(v.th>1e-4){y+=(Math.random()*2-1)*v.th*.004;v.th*=v.thc;}
 y*=v.lvl;const a=Math.abs(y);if(v.t>v.tcN+SR*.1&&a<2e-5){if(++v.q>SR*.08)v.dead=true;}else v.q=0;
 return y*.3;}
Object.assign(ENG,{ep2:[ep2I,ep2R,ep2Rel,null]});POLY.ep2=16;
HOOK.ep2={prep(S,p,k){k.e2tc=1-Math.exp(-2*Math.PI*Math.min(SR*.45,p.tone??8000)*ISR);},
 post(S,p,k,L,R,n){const md=p.em|0;const dep=p.trm||0;const rate=md<2?(p.trr??4):5.6;/* 200A 트레몰로 속도는 고정 */
  if(!S.e2)S.e2={ph:0,l:0,r:0,h:0,hx:0};const E=S.e2;const drv=1+(p.drv??.2)*4;
  for(let i=0;i<n;i++){let x=(L[i]+R[i])*.7071;
   /* 프리앰프: 커플링(약 40Hz), 비대칭 포화(트랜지스터 바이어스), 고역 감쇠 */
   E.h=.9948*(E.h+x-E.hx);E.hx=x;x=E.h;x=Math.tanh(x*drv+.08*x*x*drv)/Math.sqrt(drv);
   E.l+=(x-E.l)*k.e2tc;x=E.l;E.ph+=rate*ISR;if(E.ph>=1)E.ph-=1;const s=Math.sin(E.ph*6.2832);
   if(md<2){/* 서스펜스 앰프 스테레오 트레몰로(팬): 좌우 반대 위상 */L[i]=x*.7071*(1+dep*s);R[i]=x*.7071*(1-dep*s);}
   else{const g=1-dep*.5*(1+s);L[i]=R[i]=x*.7071*g;}}}};
