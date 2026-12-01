/* ---------------- tape synths: dimension (tdm) ----------------
   기준: OP-1 field 설명서, 노브 waveform, modulation, filter cutoff frequency, filter resonance.
     Sound On Sound OP-1 field 리뷰: OP-1에 없던 "기본" 아날로그식 모노·폴리 신스, 발진기 화면은 리사주 곡선, 엔진 가운데 유일하게 스테레오 퍼짐 조절이 있다.
     설명서에는 노브 이름만 있어 리사주 화면에 맞춰 "좌우 발진기 쌍 + 좌우 필터"로 설계했다(근사)
   - 보이스마다 왼쪽·오른쪽 발진기. waveform 노브는 사인 → 삼각 → 톱니 → 사각 → 좁은 펄스(공용 tpMw)
   - modulation: 보이스별 느린 LFO(0.5–0.9Hz 무작위)로 좌우 발진기를 반대로 디튠(최대 ±12센트) + 공통 디튠 벌림 + 펄스 구간에서 PWM.
     좌우 위상이 서로 흘러 리사주 곡선이 돈다
   - 필터: 좌우 각각 4극 래더(ZLad), 컷오프·공진 노브, 엔벨로프 깊이(f.env, OP-1처럼 진폭 ADSR을 같이 씀), 키 팔로 1/2
   - spread: 보이스 안의 좌우 폭(0이면 모노)
   - 앙상블: 출력 뒤 Roland Dimension D식 BBD 두 줄(0.25Hz 삼각, 서로 반대 위상, 3–5ms), 원음과 섞고 좌우 교차. 깊이 노브(0이면 끔)
   - 근사: 해석 전체, LFO와 디튠 수치, 앙상블 지연·속도(Dimension D 실측이 아니라 비슷한 값) */
function tdmI(v){const a=Math.random();v.pa=a;v.pb=(a+.25)%1;v.lf=Math.random();v.lr=.5+.4*Math.random();v.fa=new ZLad();v.fb=new ZLad();v.cc=0;v.g=.1;}
function tdmR(v,p,k,S){const e=tpA(v,k);if(e<0)return 0;const nt=tpN(v,p,k,S);const f0=mtof(nt);
 const mo=p.mmo??.3;v.lf+=v.lr*ISR;if(v.lf>=1)v.lf-=1;const l=sn(v.lf);const c=(l*.7+.3)*mo*12;
 const ra=1+c*.000578,rb=1-c*.000578;/* 2^(c/1200) ≈ 1 + c·0.000578 */
 const da=f0*ra*ISR,db=f0*rb*ISR;v.pa+=da;if(v.pa>=1)v.pa-=1;v.pb+=db;if(v.pb>=1)v.pb-=1;
 let w=p.mwf??.5;if(w>.75)w=cl(w+l*mo*.06,.75,1);
 const xa=tpMw(v.pa,da,w),xb=tpMw(v.pb,db,w);
 if(v.cc--<=0){v.cc=7;v.g=Math.tan(Math.PI*cl((p.cut||2600)*Math.pow(2,(p.fe??.3)*e*5+(nt-60)/24),20,SR*.45)*ISR);}
 const r=p.res??.2,kk=r*3.8,cp=1+r*.6;const ya=v.fa.run(xa*.6,v.g,kk,0)*cp,yb=v.fb.run(xb*.6,v.g,kk,0)*cp;
 const g=e*tpVel(v)*.7;v.sd=(ya-yb)*.5*(p.mwd??.8)*.7071*g;return(ya+yb)*.5*g;}
function tdmPost(S,p,k,L,R,n){const dp=p.mch??.5;if(dp<=0)return;if(!S.tdmB){S.tdmB=[new AnaBBD(9000,12),new AnaBBD(9000,12)];S.tdmP=0;}const A=S.tdmB[0],B=S.tdmB[1];
 for(let i=0;i<n;i++){S.tdmP+=.25*ISR;if(S.tdmP>=1)S.tdmP-=1;const t=1-4*Math.abs(S.tdmP-.5);const x=(L[i]+R[i])*.5;
  const a=A.run(x,4+t*dp),b=B.run(x,4-t*dp);L[i]=L[i]+(a-b*.4)*dp*.6;R[i]=R[i]+(b-a*.4)*dp*.6;}}
Object.assign(ENG,{tdm:[tdmI,tdmR]});POLY.tdm=8;HOOK.tdm={post:tdmPost};
