/* ===================== 디지털 VA 공용 부품: jpk(JP-8000), vir(Virus), nl2(Nord Lead), mkg(microKORG), wld(microQ/Microwave XT), wvs(Wavestation) =====================
   이 기기들은 DSP로 만든 가상 아날로그·웨이브테이블 신스라서 "회로"는 공개된 DSP 구조와 사용 설명서의 동작을 뜻한다.
   파라미터는 기기 화면 단위(대부분 0–127, Wavestation 0–99)로 받는다. 값을 시간·주파수로 바꾸는 곡선은 공개되지 않은 것이 많아 근사다(엔진마다 표시) */
/* 0–N 디지털 값을 a..b 사이 지수 곡선으로 */
function dX(v,a,b,N){return a*Math.pow(b/a,cl(v,0,N||127)/(N||127));}
/* 디지털 ADSR: 어택 직선, 디케이·릴리스 지수(설정 시간에 -60dB), 서스테인 기울기(초당 변화량, Virus의 sustain time) */
class DEnv{constructor(){this.v=0;this.st=0;}
 on(rs){if(rs)this.v=0;this.st=1;}
 off(){if(this.st&&this.st<4)this.st=4;}
 tick(ai,dc,s,rc,sl){switch(this.st){
  case 1:this.v+=ai;if(this.v>=1){this.v=1;this.st=2;}break;
  case 2:this.v=s+(this.v-s)*dc;if(Math.abs(this.v-s)<1e-4)this.st=3;break;
  case 3:if(sl){this.v+=sl;if(this.v<0)this.v=0;if(this.v>1)this.v=1;}else this.v=s;break;
  case 4:this.v*=rc;if(this.v<1e-4){this.v=0;this.st=0;}break;}return this.v;}}
/* 시간(초) → DEnv 계수 */
const dAi=t=>1/Math.max(1,t*SR),dEc=t=>Math.exp(-6.9078/Math.max(1,t*SR));
/* 영지연(TPT) 4단 래더: Zavalishin "The Art of VA Filter Design" 4.x. 단마다 1극, 전체 피드백 k(4에서 자기 발진).
   y[0..3]은 1–4극 출력. 극 섞기(Oberheim Xpander 방식)로 HP, BP를 만든다. sat>0이면 피드백 경로에 tanh */
class ZLad{constructor(){this.s=new Float64Array(4);this.y=new Float64Array(4);this.u=0;}
 run(x,g,k,sat){const G=g/(1+g),s=this.s,y=this.y,ig=1/(1+g);const G2=G*G,G3=G2*G,G4=G3*G;
  const S=(G3*s[0]+G2*s[1]+G*s[2]+s[3])*ig;let y4=(G4*x+S)/(1+k*G4);
  let u=x-k*y4;if(sat)u=th(u*sat)/sat;this.u=u;
  for(let i=0;i<4;i++){const v=(u-s[i])*G;const o=v+s[i];s[i]=o+v;y[i]=o;u=o;}return y[3];}
 hp4(){const y=this.y;return this.u-4*y[0]+6*y[1]-4*y[2]+y[3];}
 bp4(){const y=this.y;return 4*(y[1]-2*y[2]+y[3]);}}
/* 2차 고역 통과(RBJ) 계수를 BQ2에 */
function bqHP(q,fc,Q,fs){fs=fs||SR;const w=2*Math.PI*Math.min(fc,fs*.45)/fs,c=Math.cos(w),al=Math.sin(w)/(2*Q),a0=1+al;q.b0=(1+c)/2/a0;q.b1=-(1+c)/a0;q.b2=q.b0;q.a1=-2*c/a0;q.a2=(1-al)/a0;return q;}
/* 2배 오버샘플 디시메이션: 4차 버터워스(0.45·SR) */
class Dec2{constructor(){this.a=new BQ2().lp(SR*.45,.5412,SR*2);this.b=new BQ2().lp(SR*.45,1.3066,SR*2);}run(x){return this.b.run(this.a.run(x));}}
/* LFO 파형: 0 사인, 1 삼각, 2 톱니(올라감), 3 사각, 4 S&H, 5 S&G(부드러운 랜덤). st = {ph, sh, sg} */
function lfoS(w,st){const ph=st.ph;switch(w){case 0:return Math.sin(2*Math.PI*ph);case 1:return 1-4*Math.abs(ph-.5);case 2:return 2*ph-1;case 3:return ph<.5?1:-1;case 4:return st.sh||0;default:return st.sg||0;}}
function lfoAdv(st,hz){st.ph+=hz*ISR;if(st.ph>=1){st.ph-=Math.floor(st.ph);st.o=st.sh||0;st.sh=Math.random()*2-1;}st.sg=(st.o||0)+((st.sh||0)-(st.o||0))*st.ph;}
/* 유니슨 보이스 팬: 렌더 함수는 가운데(M) 값을 돌려주고 옆(S) 성분을 v.sd에 둔다(SynthP가 L += sd, R -= sd) */
const dUni=(n,i)=>n>1?(i/(n-1))*2-1:0;
/* 출력 직류 차단(약 8Hz 1극 고역 통과): 좁은 펄스·정류 포화가 만드는 직류를 뺀다 */
function dDC(S,L,R,n){const a=.999;if(!S.dcS)S.dcS=[0,0,0,0];const z=S.dcS;for(let i=0;i<n;i++){const x=L[i],y=R[i];z[1]=x-z[0]+a*z[1];z[0]=x;z[3]=y-z[2]+a*z[3];z[2]=y;L[i]=z[1];R[i]=z[3];}}
/* 자기 발진 SVF(TPT): 상태를 부드럽게 제한해 공진 최대에서도 진폭이 묶인다 */
class VSVF{constructor(){this.a=0;this.b=0;this.lp=0;this.bp=0;this.hp=0;}
 run(x,g,k){const v1=(this.a+g*(x-this.b))/(1+g*(g+k));const v2=this.b+g*v1;this.a=2*v1-this.a;this.b=2*v2-this.b;if(this.a>3||this.a<-3)this.a=3*th(this.a/3);if(this.b>3||this.b<-3)this.b=3*th(this.b/3);
  this.lp=v2;this.bp=v1;this.hp=x-k*v1-v2;return v2;}}
