/* ---------------- tape synths: digital (tdg) ----------------
   기준: OP-1 설명서 "pure digital raw engine"(초판 "true digital synthesis"), 노브 wave shaper, octave, detune and ring modulation on/off, digitalness.
     op-101 청취 분석: 모양이 바뀌는 주 발진기와 모양이 고정된 서브 발진기(삼각에 가까움), 둘 사이 링 변조, 강한 일그러짐과 앨리어싱.
     wave shaper: 왼쪽 끝 삼각·부드러운 사각 → 가운데 톱니 → 넘어서면 지나치게 밝고 거친 디지털 잡음 → 끝은 거의 잡음.
     octave: 서브 -3..+3옥타브. detune: 왼쪽 절반은 링 끔 + 아래로 디튠, 오른쪽 절반은 링 켬 + 위로 디튠, 옥타브가 높을수록 디튠 폭이 줄어든다.
     digitalness: 두 발진기 모두에 걸리는 일그러짐과 고역 처리
   - 주 발진기: 삼각 → 부드러운 사각(tanh(3·sin)) → polyBLEP 톱니 → 접힘(sin(톱니·(1+5u)·π/2), 앨리어싱 그대로) → 음높이 16배로 갱신하는 표본 유지 잡음
   - 서브: 삼각, 디튠 폭 = 12 × 0.45^(옥타브+3) 반음(블로그 추정치 -3옥타브에서 1옥타브, 0에서 1–2반음에 맞춤)
   - 링 켬: 주 × 서브가 서브 대신 들린다. 링 끔: 주 + 서브
   - digitalness: 구동(1–13배) tanh → 비트 줄임(16 → 4비트, 절반 넘어서) → 표본 유지(최대 13표본) → 2극 저역 통과(1.5–18kHz, 올릴수록 열림)
   - 근사: 파형 구간 경계, 디튠 폭 곡선, digitalness 처리 순서와 수치 */
function tdgI(v){v.p1=Math.random();v.p2=Math.random();v.nh=0;v.nc=0;v.hc=0;v.hv=0;v.l1=0;v.l2=0;v.rs=(Math.random()*4294967295)|0;}
function tdgR(v,p,k,S){const e=tpA(v,k);if(e<0)return 0;const nt=tpN(v,p,k,S);const f0=mtof(nt),d1=f0*ISR;
 let ph=v.p1+d1;if(ph>=1)ph-=1;v.p1=ph;
 const s=p.dws??.35;let w;
 if(s<.33){const u=s/.33,t=ph+.25,tr=1-4*Math.abs(t-Math.floor(t)-.5);w=tr*(1-u)+th(3*sn(ph))*u;}
 else if(s<.6){const u=(s-.33)/.27;w=th(3*sn(ph))*(1-u)+(2*ph-1-blep(ph,d1))*u;}
 else{const u=(s-.6)/.4,sw=2*ph-1-blep(ph,d1);w=Math.sin(sw*(1+u*5)*Math.PI*.5);
  v.nc+=d1*16;if(v.nc>=1){v.nc-=Math.floor(v.nc);v.nh=tpRnd(v);}const q=u*u*.85;w=w*(1-q)+th(v.nh*2+w)*q;}
 const oc=cl(Math.round(p.doc??-1),-3,3),dr=p.ddr??-.2;const st=dr*12*Math.pow(.45,oc+3);
 const d2=d1*Math.pow(2,oc+st/12);let q2=v.p2+d2;if(q2>=1)q2-=Math.floor(q2);v.p2=q2;const t2=q2+.25,sub=1-4*Math.abs(t2-Math.floor(t2)-.5);
 let x=dr>0?w*.55+w*sub*.9:w*.6+sub*.5;
 const g=p.ddg??.3;x=th(x*(1+g*12))*(1+g*.5)/(1+g*2);
 if(g>.5){const b=Math.pow(2,15-(g-.5)*24);x=Math.round(x*b)/b;const hold=1+Math.floor((g-.5)*(g-.5)*48);if(++v.hc>=hold){v.hc=0;v.hv=x;}x=v.hv;}
 const a=1-Math.exp(-2*Math.PI*Math.min(SR*.45,1500*Math.pow(2,g*3.6+(nt-60)/36))*ISR);v.l1+=(x-v.l1)*a;v.l2+=(v.l1-v.l2)*a;
 return v.l2*e*tpVel(v)*.42;}
Object.assign(ENG,{tdg:[tdgI,tdgR]});POLY.tdg=8;
