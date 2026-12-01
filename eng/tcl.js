/* ---------------- tape synths: cluster (tcl) ----------------
   기준: OP-1 설명서 "up to six oscillators chained in a cluster", 노브 wave number, wave envelope, spread, unitor.
     op-101 청취 분석: 디튠된 톱니 여러 개를 엔벨로프가 걸린 저역 통과 필터로. 발진기를 늘려도 음량은 같다(정규화).
     wave envelope는 가운데가 효과 없음, 왼쪽은 빠르게 내려가는 필터 스윕, 오른쪽은 느리게 올라가는 스윕.
     spread는 고정 디튠이 아니라 떠도는 디튠, 낮게 두면 음 시작에 벌어졌다가 모이는 디튠. unitor는 떠도는 속도와 깊이
   - 발진기: polyBLEP 톱니 1–6개, 1/√n로 정규화. 시작 위상은 무작위
   - 디튠(센트) = 고정 퍼짐(spread × 28, 발진기 순서대로 좌우 대칭) + 떠도는 값(spread × 18 + unitor × 8) + 시작 디튠(spread가 낮을수록 크고 0.35초에 모임)
   - 떠도는 값: 발진기마다 목표를 unitor에 따라 초당 0.2–12번 새로 뽑아 따라간다
   - 필터: 4극 래더(ZLad), 컷오프 = cutoff × 2^(wave envelope 스윕 + 키 팔로 1/2)
   - 근사: 디튠 폭, 떠도는 속도, 스윕 깊이(왼쪽 +6옥타브, 오른쪽 -5옥타브)와 시간(왼쪽 0.6–0.1초, 오른쪽 0.1–1.3초), 필터 종류. 실기 수치는 공개되지 않음 */
function tclI(v,p){v.ph=new Float64Array(6);v.inc=new Float64Array(6);v.dr=new Float64Array(6);v.dt=new Float64Array(6);v.ini=new Float64Array(6);
 for(let j=0;j<6;j++){v.ph[j]=Math.random();v.dr[j]=v.dt[j]=Math.random()*2-1;v.ini[j]=Math.random()*2-1;}v.f=new ZLad();v.t=0;v.cc=0;v.g=.1;v.nn=1;}
function tclR(v,p,k,S){const e=tpA(v,k);if(e<0)return 0;const nt=tpN(v,p,k,S);
 if(v.cc--<=0){v.cc=15;const n=v.nn=cl(p.cwn|0,1,6),f0=mtof(nt),sp=p.csp??.4,un=p.cun??.3,t=v.t;
  const rate=.2*Math.pow(60,un),pr=rate*16*ISR,fol=Math.min(1,pr*3);
  for(let j=0;j<n;j++){if(Math.random()<pr)v.dt[j]=Math.random()*2-1;v.dr[j]+=(v.dt[j]-v.dr[j])*fol;
   const o=n>1?j/(n-1)*2-1:0;const c=o*sp*28+v.dr[j]*(sp*18+un*8)+v.ini[j]*(1-sp)*25*Math.exp(-t/.35);v.inc[j]=f0*Math.pow(2,c/1200)*ISR;}
  const we=p.cwe||0;let m=0;if(we<-.1){const a=(-we-.1)/.9;m=a*6*Math.exp(-t/(.6-.5*a));}else if(we>.1){const a=(we-.1)/.9;m=-a*5*Math.exp(-t/(.1+a*1.2));}
  v.g=Math.tan(Math.PI*cl((p.cut||3800)*Math.pow(2,m+(nt-60)/24),20,SR*.45)*ISR);}
 v.t+=ISR;const n=v.nn;let x=0;
 for(let j=0;j<n;j++){const d=v.inc[j];let ph=v.ph[j]+d;if(ph>=1)ph-=1;v.ph[j]=ph;x+=2*ph-1-blep(ph,d);}
 const r=p.res||0;const y=v.f.run(x/Math.sqrt(n)*.6,v.g,r*3.8,0)*(1+r*.6);
 return y*e*tpVel(v)*.55;}
Object.assign(ENG,{tcl:[tclI,tclR]});POLY.tcl=8;
