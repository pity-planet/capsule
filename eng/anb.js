/* ===================== 아날로그 전용 엔진 공용 부품 (p5, obx, mtx, s37, bs2, sol) =====================
   wk.js의 sawB, sqB, blep, th, kn, tiny, ladTune, AEnv, mgPink를 그대로 쓰고, 여러 엔진이 같이 쓰는 것만 여기 둔다.
   이름은 다른 확장 파일과 겹치지 않게 AB로 시작한다. */

/* 4극 비선형 저역 통과(Huovilainen식 1극 4단, 2배 오버샘플, 공진은 4단 출력에서 되먹임).
   tap: 출력을 몇 번째 단에서 꺼낼지(1–4). fbt: 공진 되먹임을 가져올 단(기본 4).
   - CEM3320(Prophet-5 Rev3, OB-Xa, Matrix 계열 CEM3396 필터부): OTA 입력단 차동쌍 포화를 단마다 tanh로 둔다.
     실제 칩은 전류 모드 1극 4단이고 되먹임도 4단 출력이라 같은 구조로 본다(근사: 단 사이 포화 레벨을 칩별로 다르게 맞추지 않음)
   - 무그 래더(Sub 37): 같은 모델. 기울기 스위치는 단 출력 탭(6/12/18/24dB)
   주파수는 wk.js의 ladTune 보정표로 맞춘다(자기 발진 주파수가 설정값과 같도록). */
class ABLad{constructor(){this.s=new Float64Array(4);this.x1=0;}
 run(x,fc,r,drive,tap,fbt){const g=1-Math.exp(-Math.PI*ladTune(fc)/SR);const s=this.s;let o=0;const x0=this.x1;this.x1=x;const t=(tap||4)-1,fi=(fbt||4)-1;
  for(let k=0;k<2;k++){const xi=k?x:(x0+x)*.5;const u=th(drive*xi-4*r*s[fi]);const t0=th(s[0]),t1=th(s[1]),t2=th(s[2]);
   s[0]+=g*(u-t0);s[1]+=g*(t0-th(s[1]));s[2]+=g*(t1-th(s[2]));s[3]+=g*(t2-th(s[3]));o+=s[t];}
  return o*.5;}}
/* 2극 상태 변수 필터(TPT, Zavalishin). 적분기 앞 tanh로 OTA 포화를 흉내. 출력 lp, bp, hp */
class ABSvf{constructor(){this.a=0;this.b=0;this.lp=0;this.bp=0;this.hp=0;}
 run(x,fc,q){return this.runR(x,fc,1/(2*Math.max(.02,q)));}
 /* R: 감쇠(0.5/Q). 0 이하면 발진이 자라고 적분기 앞 tanh가 크기를 묶는다 */
 runR(x,fc,R){const g=Math.tan(Math.PI*Math.min(fc,SR*.45)*ISR);const hp=(x-(2*R+g)*this.a-this.b)/(1+2*R*g+g*g);
  const v1=g*hp;const bp=v1+this.a;this.a=th(bp+v1);const v2=g*bp;const lp=v2+this.b;this.b=lp+v2;this.lp=lp;this.bp=bp;this.hp=hp;return lp;}}
/* 다이오드 래더 4극(TB-303 계열). wk.js TBF와 같은 결합 1극 4단 식과 open303(MIT, Robin Schmidt) 맞춤 계수를 쓰되
   하한을 200Hz가 아니라 20Hz로, 되먹임 앞에 tanh 포화를 둔다. fs: 이 필터를 돌리는 표본율(오버샘플 포함) */
class ABDiode{constructor(fs){this.fs=fs;this.y1=0;this.y2=0;this.y3=0;this.y4=0;this.b0=0;this.k=0;this.g=1;this.hx=0;this.hy=0;this.ha=Math.exp(-2*Math.PI*150/fs);}
 set(fc,r){fc=fc<20?20:fc>this.fs*.24?this.fs*.24:fc;const fx=2*Math.PI*fc/this.fs*0.7071067811865476/(2*Math.PI);
  this.b0=(0.00045522346+6.1922189*fx)/(1+12.358354*fx+4.4156345*fx*fx);
  const k=fx*(fx*(fx*(fx*(fx*(fx+7198.6997)-5837.7917)-476.47308)+614.95611)+213.87126)+16.998792;
  let g=k/17;g=(g-1)*r+1;this.g=g*(1+r);this.k=k*r;}
 run(x){const fb=this.k*this.y4;this.hy=this.ha*(this.hy+fb-this.hx);this.hx=fb;const y0=th(x-this.hy);const b=this.b0;
  this.y1+=2*b*(y0-this.y1+this.y2);this.y2+=b*(this.y1-2*this.y2+this.y3);this.y3+=b*(this.y2-2*this.y3+this.y4);this.y4+=b*(this.y3-2*this.y4);return 2*this.g*this.y4;}}
/* DAHDSR 엔벨로프(아날로그 RC 곡선). 단위 초. delay·hold 0이면 ADSR과 같다.
   어택은 1.25를 향한 RC 충전이라 a초에 1에 닿고, 디케이·릴리스는 d, r초에 99% 지점 (wk.js AEnv와 같은 곡선) */
class ABEnv{constructor(){this.v=0;this.st=0;this.t=0;}
 on(){this.st=1;this.t=0;}off(){if(this.st&&this.st<5)this.st=5;}
 tick(dl,a,h,d,s,r){switch(this.st){
  case 1:if(++this.t>=dl*SR){this.st=2;}break;
  case 2:this.v+=(1.25-this.v)*(1-Math.exp(-1.609/Math.max(1,a*SR)));if(this.v>=1){this.v=1;this.st=3;this.t=0;}break;
  case 3:if(++this.t>=h*SR)this.st=4;break;
  case 4:this.v=s+(this.v-s)*Math.exp(-4.6/Math.max(1,d*SR));break;
  case 5:this.v*=Math.exp(-4.6/Math.max(1,r*SR));if(this.v<1e-5){this.v=0;this.st=0;}break;}return this.v;}}
/* 보이스 카드 허용 오차: 기기마다 보이스 슬롯별로 고정된 편차(발진기 두 개의 음정, 필터 컷오프, 엔벨로프 시간).
   실제 기기에서 보이스를 돌아가며 쓰기 때문에 같은 건반도 칠 때마다 조금씩 다른 보이스가 소리 낸다.
   표는 프로세서마다 한 번 만든다(기기 한 대). 값은 tol=1일 때: 음정 ±6센트, 컷오프 ±0.25옥타브, 시간 ±12% */
function abTol(S,key,n){if(!S[key]){const r=rng(1234+n*7);S[key]=[...Array(n)].map(()=>({a:(r()*2-1)*.06,b:(r()*2-1)*.06,f:(r()*2-1)*.25,t:1+(r()*2-1)*.12}));S[key+'i']=0;}return S[key];}
function abSlot(S,key,n){const i=S[key+'i']||0;S[key+'i']=(i+1)%n;return i;}
/* 출력단 커플링 콘덴서(약 8Hz 1차 하이패스): 펄스·비대칭 변조에서 생기는 직류를 뺀다. 상태는 프로세서에 key로 */
function abDC(S,key,L,R,n){const a=Math.exp(-2*Math.PI*8*ISR);let s=S[key];if(!s)s=S[key]={lx:0,ly:0,rx:0,ry:0};
 for(let i=0;i<n;i++){const x=L[i],y=R[i];s.ly=a*(s.ly+x-s.lx);s.lx=x;s.ry=a*(s.ry+y-s.rx);s.rx=y;L[i]=s.ly;R[i]=s.ry;}}
/* polyBLAMP(Esqueda·Välimäki·Bilbao 2016): 기울기가 꺾이는 점의 2샘플 보정. 꺾임 크기(주기당 기울기 변화) × dt × abBlamp */
function abBlamp(t,dt){if(t<dt){const x=t/dt-1;return -x*x*x/3;}if(t>1-dt){const x=(t-1)/dt+1;return x*x*x/3;}return 0;}
/* 비대칭 삼각(오르는 구간 비율 r: 1 = 톱니, .5 = 삼각). 모서리 두 곳을 polyBLAMP로, r이 1에 가까우면 톱니(polyBLEP) */
function abAsym(ph,dt,r){if(1-r<2*dt)return sawB(ph,dt);let y=ph<r?-1+2*ph/r:1-2*(ph-r)/(1-r);const D=2/(r*(1-r));let q=ph-r;if(q<0)q+=1;
 return y+D*dt*abBlamp(ph,dt)-D*dt*abBlamp(q,dt);}
/* 노브 0–10 → 0..1 */
const ab10=x=>cl((x??0)/10,0,1);
