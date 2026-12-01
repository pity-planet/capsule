/* ---------------- tape synths: voltage (tvl) ----------------
   기준: OP-1 설명서 "multi oscillator electric synthesis", 노브 이름은 초판 ampere modulation, induction w.shaper, phase filter, voltage detune,
     OP-1 field modulation, ground noise, phase filter, detune. 리뷰(MusicTech 2017): 노브가 일그러짐부터 음정까지 바꾼다.
     설명서에는 노브 이름만 있어 이름에 맞춰 "전기 회로처럼 떠도는 여러 발진기"로 설계했다(근사)
   - 발진기 셋: 톱니(기준), 펄스 0.45(+디튠), 한 옥타브 아래 삼각(-디튠). 모두 polyBLEP(삼각 제외)
   - detune(voltage detune): 고정 어긋남 +14, -9센트 × detune, 발진기마다 따로 떠도는 값(2 + 12·detune 센트),
     음 시작 때 전압이 처졌다가 회복하는 음정 처짐(-40센트 × detune, 80ms)
   - modulation(ampere modulation): 아래 삼각으로 톱니를 진폭 변조(1 + 1.5·m·삼각)하고 펄스 폭도 흔든다
   - ground noise(induction waveshaper): 전원 험(50Hz와 배음, 모든 보이스가 같은 위상)과 잡음을 바이어스로 더한 뒤 변압기처럼 비대칭 포화(tanh + 짝수 배음)
   - phase filter: 전역 통과 2단(컷오프의 절반)과 원음을 섞어 노치를 만든 뒤 2극 저역 통과(기본음 × 2^(7.5·filter)), 공진 고정
   - 근사: 해석 전체(실기 동작은 공개되지 않음), 발진기 구성, 험 주파수(50Hz), 포화 곡선, 필터 수치 */
function tvlI(v){v.p=[Math.random(),Math.random(),Math.random()];v.dr=new Float64Array(3);v.dt=new Float64Array(3);v.t=0;v.f=new VSVF();v.a1=0;v.a2=0;v.x1=0;v.x2=0;v.cc=0;v.g=.1;v.ac=0;v.rs=(Math.random()*4294967295)|0;v.r1=1;v.r2=1;}
function tvlR(v,p,k,S){const e=tpA(v,k);if(e<0)return 0;const nt=tpN(v,p,k,S);const dtn=p.vdt??.3,mo=p.vmo??.25,gn=p.vgn??.15;
 if(v.cc--<=0){v.cc=15;for(let j=0;j<3;j++){if(Math.random()<16*.8*ISR)v.dt[j]=Math.random()*2-1;v.dr[j]+=(v.dt[j]-v.dr[j])*.004;}
  const sag=-40*dtn*Math.exp(-v.t/.08),dc=2+12*dtn;v.r0=Math.pow(2,(sag+v.dr[0]*dc)/1200);v.r1=Math.pow(2,(sag+14*dtn+v.dr[1]*dc)/1200);v.r2=.5*Math.pow(2,(sag-9*dtn+v.dr[2]*dc)/1200);
  const fc=cl(mtof(nt)*Math.pow(2,(p.vpf??.55)*7.5),30,SR*.45);v.g=Math.tan(Math.PI*fc*ISR);const t=Math.tan(Math.PI*fc*.5*ISR);v.ac=(t-1)/(t+1);}
 v.t+=ISR;const f0=mtof(nt)*ISR,d0=f0*v.r0,d1=f0*v.r1,d2=f0*v.r2,P=v.p;
 P[0]+=d0;if(P[0]>=1)P[0]-=1;P[1]+=d1;if(P[1]>=1)P[1]-=1;P[2]+=d2;if(P[2]>=1)P[2]-=1;
 const tr=1-4*Math.abs(P[2]-.5),sw=2*P[0]-1-blep(P[0],d0),pl=sqB(P[1],d1,cl(.45+mo*.25*tr,.1,.9));
 let x=sw*(1+mo*1.5*tr)*.45+pl*.32+tr*.35*(1-mo*.5);
 if(gn>0){const h=S.tvlH||0;x+=gn*(h*.5+tpRnd(v)*.08);const d=1+gn*4;x=th(x*d)/Math.sqrt(d);x+=.18*gn*x*x;}
 /* 위상 필터: 1차 전역 통과 2단 + 원음 → 노치, 그 뒤 2극 저역 통과 */
 const y1=v.ac*x+v.x1-v.ac*v.a1;v.x1=x;v.a1=y1;const y2=v.ac*y1+v.x2-v.ac*v.a2;v.x2=y1;v.a2=y2;
 const y=v.f.run((x+y2)*.5,v.g,1.2);
 return tpDC(v,y)*e*tpVel(v)*.5;}
/* 전원 험: 모든 보이스가 같은 위상(50Hz 사인 + 100Hz 사인 + 50Hz 사각 버즈) */
function tvlLfo(S){S.tvlP=((S.tvlP||0)+50*ISR)%1;const q=S.tvlP;S.tvlH=sn(q)+.5*sn(2*q+.1)+.35*(q<.5?1:-1)*.5;}
Object.assign(ENG,{tvl:[tvlI,tvlR]});POLY.tvl=8;HOOK.tvl={lfo:tvlLfo};
