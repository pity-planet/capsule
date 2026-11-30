/* ===================== 아날로그 전용 엔진 공용 부품 (jp8, ps6, mpl, ody, aj2, cs8, mlg) =====================
   이름은 모두 ana로 시작한다(다른 엔진 파일과 겹치지 않게).
   - AnaOsc: 톱니·펄스·삼각·사인 발진기. 불연속점(톱니 되돌림, 펄스 가장자리, 하드 싱크 리셋)마다 2점 polyBLEP을 정확한 위치에 넣는다.
     싱크 리셋까지 대역 제한하려고 출력은 한 표본 늦다. 삼각의 꺾이는 점은 보정하지 않는다(배음이 1/n²로 줄어 앨리어싱이 작음)
   - AnaLad: 4단 1극 직렬 + 4단 출력에서 되먹임(트랜지스터·OTA 래더 공통 구조, wk.js NLad와 같은 식과 주파수 보정표). 2단 출력(-12dB) 탭 가능
   - AnaSVF: 2극 상태 변수 필터(TPT). 대역통과 적분기에 포화를 넣어 공진이 커지면 진폭이 제한된다
   - AnaBBD: BBD 지연선 근사(앞뒤 저역 통과 + 선형 보간 지연) */
const anaNv=(w,ph,pw)=>w===0?2*ph-1:w===1?(ph<pw?1:-1):w===2?1-4*Math.abs(ph-.5):Math.sin(2*Math.PI*ph);
class AnaOsc{constructor(ph){this.ph=ph??Math.random();this.pn=0;this.pc=0;this.wd=-1;this.w=0;this._cp=0;this._cc=0;}
 /* dt: 위상 증가량, w: 0 톱니 1 펄스 2 삼각 3 사인, pw: 펄스 폭(0–1), sd: 이 표본 안에서 주 발진기가 되돌아간 뒤 지난 시간(표본 단위, 없으면 -1) */
 /* 표본마다 함수를 새로 만들지 않도록 누적값을 필드에 둔다(예전 클로저 구현과 같은 계산) */
 _ev(h,d){this._cp+=h*.5*d*d;this._cc+=h*.5*(2*d-d*d-1);}
 /* a에서 b까지 위상이 지날 때 생기는 불연속. base는 b 시점부터 현재 표본까지 남은 시간 */
 _seg(a,b,base,dt,w,pw){if(w===1&&a<pw&&b>=pw)this._ev(-2,(b-pw)/dt+base);
  if(b>=1){const d=(b-1)/dt+base;if(w===0)this._ev(-2,d);else if(w===1)this._ev(2,d);this.wd=d;b-=1;if(w===1&&b>=pw)this._ev(-2,(b-pw)/dt+base);}return b;}
 run(dt,w,pw,sd){const a=this.ph;this._cp=0;this._cc=0;this.wd=-1;let b;
  if(sd>=0&&sd<1){const pe=this._seg(a,a+dt*(1-sd),sd,dt,w,pw);const h=anaNv(w,0,pw)-anaNv(w,pe,pw);if(h!==0)this._ev(h,sd);b=this._seg(0,dt*sd,0,dt,w,pw);this.wd=sd;}
  else b=this._seg(a,a+dt,0,dt,w,pw);
  this.ph=b;const o=this.pn+this.pc+this._cp;this.pn=anaNv(w,b,pw);this.pc=this._cc;return o;}}
/* 래더: x 입력, fc 컷오프(Hz), r 공진(1 근처에서 자기 발진), drive 입력 이득, tap 2 또는 4(출력 단) */
class AnaLad{constructor(){this.s=new Float64Array(4);this.x1=0;}
 run(x,fc,r,drive,tap){const g=1-Math.exp(-Math.PI*ladTune(cl(fc,5,SR*.45))/SR);const s=this.s;let o=0;const x0=this.x1;this.x1=x;const t=tap===2?1:3;
  for(let k=0;k<2;k++){const xi=k?x:(x0+x)*.5;const u=th(drive*xi-4*r*s[3]);const t0=th(s[0]),t1=th(s[1]),t2=th(s[2]);s[0]+=g*(u-t0);s[1]+=g*(t0-th(s[1]));s[2]+=g*(t1-th(s[2]));s[3]+=g*(t2-th(s[3]));o+=s[t];}
  return o*.5;}}
/* 2극 SVF: q는 0..1(1 근처에서 자기 발진). 반환 없음, lp·bp·hp 필드에 결과 */
class AnaSVF{constructor(){this.z1=0;this.z2=0;this.lp=0;this.bp=0;this.hp=0;}
 run(x,fc,q,sat){const g=Math.tan(Math.PI*cl(fc,5,SR*.45)*ISR);const k=2-2.04*cl(q,0,1);const h=1/(1+g*(g+k));
  const hp=(x-(k+g)*this.z1-this.z2)*h;let bp=g*hp+this.z1;if(sat)bp=th(bp*sat)/sat;const lp=g*bp+this.z2;this.z1=g*hp+bp;this.z2=g*bp+lp;
  if(sat){this.z1=th(this.z1*sat)/sat;}this.lp=lp;this.bp=bp;this.hp=hp;return lp;}}
/* BBD 지연선: 지연(ms)을 바꾸면 피치가 흔들린다. lpf는 BBD 앞뒤 저역 통과(클럭 잡음 제거 필터) 주파수 */
class AnaBBD{constructor(lpf,maxMs){this.N=1<<Math.ceil(Math.log2((maxMs||30)*.001*SR+4));this.b=new Float32Array(this.N);this.w=0;this.a=new BQ2().lp(lpf||9000,.7071,SR);this.c=new BQ2().lp(lpf||9000,.7071,SR);}
 run(x,ms){const M=this.N-1;this.b[this.w]=this.a.run(x);let r=this.w-ms*.001*SR;if(r<0)r+=this.N;const i=r|0,f=r-i;const y=this.b[i&M]+(this.b[(i+1)&M]-this.b[i&M])*f;this.w=(this.w+1)&M;return this.c.run(y);}}
/* 키 팔로가 있는 엔벨로프 시간: 기준음(c4 = 60)보다 높으면 짧아진다. amt 1이면 옥타브당 시간이 반(근사) */
const anaKf=(t,n,amt)=>t*Math.pow(2,-amt*(n-60)/12);
/* 발진기 드리프트: 매우 느린 무작위 이동(센트 단위 값) */
function anaDrift(o,c){if(Math.random()<3e-5)o.dt=(Math.random()*2-1)*c;o.d=(o.d||0)+((o.dt||0)-(o.d||0))*2e-5;return o.d;}
