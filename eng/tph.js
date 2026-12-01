/* ---------------- tape synths: phase (tph) ----------------
   기준: OP-1 설명서 "phase distortion type engine", 노브 phase shift, distortion amount, phase filter, phase tilt.
     op-101 청취 분석: 사인을 읽는 재생 위치의 속도를 한 주기 안에서 바꾸는 위상 왜곡(Casio CZ 계열).
     phase shift: 최소면 순수 사인, 올리면 사인이 왼쪽으로 눌려 좁은 폭발처럼(펄스 폭과 비슷).
     distortion amount: 뒤 절반을 가로로 늘이고 최대에서 넓은 U가 UU 둘로 갈라진다.
     phase filter: 주기마다 내려가는 음량 경사(수평 → 톱니), 소리 크기보다 음색을 바꾸고 공진처럼 들린다(CZ 공진 파형의 창 함수).
     phase tilt: 한 주기 안에서 재생 위치가 가속하는 정도. 한계를 넘으면 그 주기의 나머지는 0
   - 위상 t(0–1) → tilt: t' = t + 2·tilt·t² (t' ≥ 1이면 0)
   - shift: 꺾이는 점 d = 0.5·(1 - 0.94·shift). t' < d이면 sin(π·t'/d)(양의 반주기), 아니면 -|sin(π·u·(1 + distortion))|, u = (t' - d)/(1 - d)
   - phase filter: 출력 × (1 - filter·t), 줄어든 음량을 절반만 보상
   - 2배 오버샘플 후 4차 저역 통과로 내림
   - 근사: 위상 함수의 정확한 꼴(실기 함수는 공개되지 않음), tilt 범위, 음량 보상 */
function tphI(v){v.ph=Math.random()*.01;v.dc=new Dec2();}
function tphR(v,p,k,S){const e=tpA(v,k);if(e<0)return 0;const nt=tpN(v,p,k,S);const d=mtof(nt)*ISR*.5;
 const sh=p.pps??.3,da=p.pda??.3,pf=p.ppf??.2,tl=p.ppt||0;const dd=.5*(1-.94*sh),dis=1+da,g=1/(1-pf*.25);let y=0;
 for(let o=0;o<2;o++){let t=v.ph+d;if(t>=1)t-=1;v.ph=t;const t2=t+2*tl*t*t;let x=0;
  if(t2<1){if(t2<dd)x=sn(.5*t2/dd);else{const u=(t2-dd)/(1-dd);x=-Math.abs(sn(.5*u*dis));}}
  x*=(1-pf*t)*g;y=v.dc.run(x);}
 return tpDC(v,y)*e*tpVel(v)*.34;}
Object.assign(ENG,{tph:[tphI,tphR]});POLY.tph=10;
