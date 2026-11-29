/* ===== 이펙트 DSP 공용 부품 (워크릿) =====
 이 폴더의 fx_*.js가 함께 쓴다. 이름 앞에 Fz를 붙여 엔진 파일과 겹치지 않게 한다.
 FXM 모드 클래스 규약: constructor(){this.p={...}} / msg(m) / run(iL,iR,L,R,n)
 파라미터는 FxP가 this.p에 바로 써 넣으므로, 계수는 블록마다 this.p에서 다시 계산한다. */
const FZ_TINY=1e-20;
const fzDb=d=>Math.pow(10,d/20);
const fzT60=(smp,t60)=>Math.pow(10,-3*smp/(Math.max(.01,t60)*SR));
const fzK=(sec)=>1-Math.exp(-1/(Math.max(1e-5,sec)*SR));
/* 지연선: 2의 거듭제곱 버퍼, 정수·선형·3차 Hermite 읽기 */
class FzD{constructor(n){let s=4;while(s<n+8)s<<=1;this.b=new Float32Array(s);this.m=s-1;this.w=0;}
 push(x){this.b[this.w]=x;this.w=(this.w+1)&this.m;}
 tap(d){return this.b[(this.w-1-(d|0))&this.m];}
 lin(d){const r=this.w-1-d,i=Math.floor(r),f=r-i,m=this.m,b=this.b;const a=b[i&m];return a+(b[(i+1)&m]-a)*f;}
 /* Hermite 4점 3차 보간 (Zölzer, DAFX 2판 3장 지연선 보간) */
 her(d){const r=this.w-1-d,i=Math.floor(r),f=r-i,m=this.m,b=this.b;const y0=b[(i-1)&m],y1=b[i&m],y2=b[(i+1)&m],y3=b[(i+2)&m];
  const c1=.5*(y2-y0),c2=y0-2.5*y1+2*y2-.5*y3,c3=.5*(y3-y0)+1.5*(y1-y2);return((c3*f+c2)*f+c1)*f+y1;}
 clear(){this.b.fill(0);}}
/* TPT 1차 필터 (Zavalishin, The Art of VA Filter Design 2판 3장) */
class FzOP{constructor(){this.s=0;this.G=0;}set(fc){const g=Math.tan(Math.PI*cl(fc,1,SR*.49)*ISR);this.G=g/(1+g);return this;}
 lp(x){const v=(x-this.s)*this.G,y=v+this.s;this.s=y+v;return y;}hp(x){return x-this.lp(x);}
 ap(x){return 2*this.lp(x)-x;}}
/* TPT 상태변수 필터 (Simper, "Linear trapezoidal integrated SVF", Cytomic 2013) */
class FzSVF{constructor(){this.i1=0;this.i2=0;this.a1=0;this.a2=0;this.a3=0;this.k=1.414;this.lp=0;this.bp=0;this.hp=0;}
 set(fc,q){const g=Math.tan(Math.PI*cl(fc,5,SR*.49)*ISR),k=1/Math.max(.05,q);this.k=k;this.a1=1/(1+g*(g+k));this.a2=g*this.a1;this.a3=g*this.a2;return this;}
 run(x){const v3=x-this.i2,v1=this.a1*this.i1+this.a2*v3,v2=this.i2+this.a2*this.i1+this.a3*v3;this.i1=2*v1-this.i1;this.i2=2*v2-this.i2;this.lp=v2;this.bp=v1;this.hp=x-this.k*v1-v2;return v2;}
 z(){if(Math.abs(this.i1)<1e-15)this.i1=0;if(Math.abs(this.i2)<1e-15)this.i2=0;}}
/* RBJ 바이쿼드 (R. Bristow-Johnson, "Cookbook formulae for audio EQ biquad filter coefficients"), 전치 직접형 II */
class FzBQ{constructor(){this.b0=1;this.b1=0;this.b2=0;this.a1=0;this.a2=0;this.z1=0;this.z2=0;}
 set(t,f,q,g){const w=2*Math.PI*cl(f,5,SR*.49)*ISR,cs=Math.cos(w),sn_=Math.sin(w),al=sn_/(2*Math.max(.05,q||.707)),A=Math.pow(10,(g||0)/40);let b0,b1,b2,a0,a1,a2;
  switch(t){case'lp':b0=(1-cs)/2;b1=1-cs;b2=b0;a0=1+al;a1=-2*cs;a2=1-al;break;case'hp':b0=(1+cs)/2;b1=-(1+cs);b2=b0;a0=1+al;a1=-2*cs;a2=1-al;break;
   case'bp':b0=al;b1=0;b2=-al;a0=1+al;a1=-2*cs;a2=1-al;break;case'notch':b0=1;b1=-2*cs;b2=1;a0=1+al;a1=-2*cs;a2=1-al;break;case'ap':b0=1-al;b1=-2*cs;b2=1+al;a0=1+al;a1=-2*cs;a2=1-al;break;
   case'peak':b0=1+al*A;b1=-2*cs;b2=1-al*A;a0=1+al/A;a1=-2*cs;a2=1-al/A;break;
   case'ls':{const s=2*Math.sqrt(A)*al;b0=A*((A+1)-(A-1)*cs+s);b1=2*A*((A-1)-(A+1)*cs);b2=A*((A+1)-(A-1)*cs-s);a0=(A+1)+(A-1)*cs+s;a1=-2*((A-1)+(A+1)*cs);a2=(A+1)+(A-1)*cs-s;break;}
   case'hs':{const s=2*Math.sqrt(A)*al;b0=A*((A+1)+(A-1)*cs+s);b1=-2*A*((A-1)+(A+1)*cs);b2=A*((A+1)+(A-1)*cs-s);a0=(A+1)-(A-1)*cs+s;a1=2*((A-1)-(A+1)*cs);a2=(A+1)-(A-1)*cs-s;break;}
   default:b0=a0=1;b1=b2=a1=a2=0;}
  this.b0=b0/a0;this.b1=b1/a0;this.b2=b2/a0;this.a1=a1/a0;this.a2=a2/a0;return this;}
 run(x){const y=this.b0*x+this.z1;this.z1=this.b1*x-this.a1*y+this.z2;this.z2=this.b2*x-this.a2*y;return y;}
 z(){if(Math.abs(this.z1)<1e-15)this.z1=0;if(Math.abs(this.z2)<1e-15)this.z2=0;}}
/* Linkwitz-Riley 4차 분할: 2차 버터워스 두 번 (LP+HP 합은 2차 전역통과) */
class FzLR4{constructor(){this.l1=new FzBQ();this.l2=new FzBQ();this.h1=new FzBQ();this.h2=new FzBQ();this.lo=0;this.hi=0;}
 set(f){this.l1.set('lp',f,.7071);this.l2.set('lp',f,.7071);this.h1.set('hp',f,.7071);this.h2.set('hp',f,.7071);return this;}
 run(x){this.lo=this.l2.run(this.l1.run(x));this.hi=this.h2.run(this.h1.run(x));}}
/* 다상 IIR 반대역 필터 2배 업·다운 샘플러
 계수 설계는 Laurent de Soras, HIIR 라이브러리(PolyphaseIir2Designer)의 타원 반대역 공식을 옮긴 것.
 8계수, 전이대역 0.04: 통과대역 0.23fs까지 평탄, 저지대역 약 -100 dB (fx-check.js에서 확인) */
function fzHiir(nc,tbw){const order=nc*2+1;let k=Math.tan((1-tbw*2)*Math.PI/4);k*=k;const kk=Math.pow(1-k*k,.25);const e=.5*(1-kk)/(1+kk),e4=e*e*e*e;const q=e*(1+e4*(2+e4*(15+150*e4)));const c=[];
 for(let ix=0;ix<nc;ix++){const cc=ix+1;let i=0,j=1,an=0,t;do{t=Math.pow(q,i*(i+1))*Math.sin((i*2+1)*cc*Math.PI/order)*j;an+=t;j=-j;i++;}while(Math.abs(t)>1e-100);
  let ad=0;i=1;j=-1;do{t=Math.pow(q,i*i)*Math.cos(i*2*cc*Math.PI/order)*j;ad+=t;j=-j;i++;}while(Math.abs(t)>1e-100);
  const ww=an*Math.pow(q,.25)/(ad+.5),w2=ww*ww;const x=Math.sqrt((1-w2*k)*(1-w2/k))/(1+w2);c.push((1-x)/(1+x));}return c;}
const FZ_HB1=fzHiir(8,.04),FZ_HB2=fzHiir(4,.1);
class FzHB{constructor(c){this.c0=c.filter((_,i)=>!(i&1));this.c1=c.filter((_,i)=>i&1);this.x0=new Float64Array(this.c0.length);this.y0=new Float64Array(this.c0.length);this.x1=new Float64Array(this.c1.length);this.y1=new Float64Array(this.c1.length);this.h=0;}
 a0(x){const c=this.c0,X=this.x0,Y=this.y0;for(let i=0;i<c.length;i++){const y=(x-Y[i])*c[i]+X[i];X[i]=x;Y[i]=y;x=y;}return x;}
 a1(x){const c=this.c1,X=this.x1,Y=this.y1;for(let i=0;i<c.length;i++){const y=(x-Y[i])*c[i]+X[i];X[i]=x;Y[i]=y;x=y;}return x;}
 /* 업: 입력 1개 -> 출력 2개(o[0],o[1]) */ up(x,o,j){o[j]=this.a0(x);o[j+1]=this.a1(x);}
 /* 다운: 입력 2개 -> 출력 1개 */ dn(x0,x1){const y=.5*(this.a0(x0)+this.h);this.h=this.a1(x1);return y;}
 z(){for(const A of[this.x0,this.y0,this.x1,this.y1])for(let i=0;i<A.length;i++)if(Math.abs(A[i])<1e-15)A[i]=0;}}
/* 4배 오버샘플러: up(x)로 this.u[0..3]을 채우고 비선형 처리 뒤 dn(a,b,c,d) */
class FzOS4{constructor(){this.u1=new FzHB(FZ_HB1);this.u2=new FzHB(FZ_HB2);this.d2=new FzHB(FZ_HB2);this.d1=new FzHB(FZ_HB1);this.t=new Float64Array(2);this.u=new Float64Array(4);}
 up(x){const t=this.t;this.u1.up(x,t,0);this.u2.up(t[0],this.u,0);this.u2.up(t[1],this.u,2);return this.u;}
 dn(a,b,c,d){const y0=this.d2.dn(a,b),y1=this.d2.dn(c,d);return this.d1.dn(y0,y1);}
 z(){this.u1.z();this.u2.z();this.d2.z();this.d1.z();}}
/* 다이오드 클리퍼 상미분방정식, 뒤 오일러(L-안정) + 뉴턴
 C dv/dt = a*vin - v/R - Id(v)
 Yeh, Abel, Smith, "Simulation of the diode limiter in guitar distortion circuits by numerical solution of ODEs", DAFx-07
 RC가 표본 간격보다 짧은 뻣뻣한 회로(RAT의 1k·1n 등)에서 사다리꼴 적분은 진동하므로 뒤 오일러를 쓴다 (4배 영역에서 대역 손실은 무시할 만함)
 피드백형(TS808)은 a=1/Rin(전류원), 분로형(RAT, DS-1)은 a=1/R로 쓴다 */
const FZ_DIO={si:[2.52e-9,1.752],ge:[2e-7,1.3],led:[2.5e-14,2.6],si3:[4e-9,1.9]};/* 1N914/1N4148, 1N34A(근사), 적색 LED(근사) */
class FzDio{constructor(kind,R,C,a,fs,m){this.v=0;this.xp=0;this.set(kind,R,C,a,fs,m);}
 /* m: 음의 방향 다이오드 직렬 개수 비 (1이면 대칭 2 Is sinh, 2면 한쪽에 다이오드 두 개 = 비대칭 클리핑) */
 set(kind,R,C,a,fs,m){const d=FZ_DIO[kind]||FZ_DIO.si;this.Is=d[0];this.nVt=d[1]*.02585;this.R=R;this.C=C;this.a=a;this.T=1/(fs||SR*4);this.k=this.T/(2*C);this.m=m||1;this.im=1/(this.m*this.nVt);return this;}
 id(v){const p=Math.min(80,v/this.nVt),q=Math.min(80,-v*this.im);return this.Is*(Math.exp(p)-Math.exp(q));}
 f(v,x){return this.a*x-v/this.R-this.id(v);}
 run(x){const v0=this.v;let v=v0;const h=this.T/this.C,Is=this.Is,nv=1/this.nVt,im=this.im,ax=this.a*x,iR=1/this.R;
  const sym=this.m===1;/* 직전 해에서 시작. 대칭이면 exp 한 번으로 */
  for(let it=0;it<10;it++){const ep=Math.exp(Math.max(-80,Math.min(80,v*nv))),eq=sym?1/ep:Math.exp(Math.min(80,-v*im));const F=v-v0-h*(ax-v*iR-Is*(ep-eq));const dF=1+h*(iR+Is*(ep*nv+eq*im));let dv=F/dF;if(dv>.25)dv=.25;else if(dv<-.25)dv=-.25;v-=dv;if(Math.abs(dv)<2e-6)break;}
  this.v=v;this.xp=x;return v;}}
/* LFO: 사인·삼각·랜덤(부드러운) */
class FzLFO{constructor(ph){this.ph=ph||0;this.r0=0;this.r1=0;this.rs=0;}
 tick(hz){this.ph+=hz*ISR;if(this.ph>=1){this.ph-=1;this.r0=this.r1;this.r1=Math.random()*2-1;}return this.ph;}
 sin(){return sn(this.ph);}tri(){const p=this.ph;return p<.5?4*p-1:3-4*p;}
 rnd(){const p=this.ph,t=p*p*(3-2*p);return this.r0+(this.r1-this.r0)*t;}}
/* 블록 단위 디노멀 정리 */
function fzZ(a){for(let i=0;i<a.length;i++)if(Math.abs(a[i])<1e-15)a[i]=0;}
/* 게인 감소량을 화면으로 보내는 도우미 (fx.js의 WKGR이 받아서 gr.reduction에 넣는다) */
function fzGR(o,db){o._gc=(o._gc||0)+1;if(o._gc>=12&&o.port){o._gc=0;o.port.postMessage({t:'gr',v:db});}}
