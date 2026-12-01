/* ===================== 확장 카플러스-스트롱 뜯는 현 (kps) =====================
   기준: D. Jaffe, J. O. Smith, "Extensions of the Karplus-Strong Plucked-String Algorithm", Computer Music Journal 7(2), 1983
   고리 = 지연선 z^-D → 조율 올패스 Hρ(1차 Thiran, 분수 지연) → 강성 올패스 Hs(1차 4단, 높은 부분음일수록 지연이 줄어 음이 늘어남)
         → 감쇠 필터 Hd(z) = (1-S) + S·z^-1 (S: 밝기, 0.5에서 가장 어둡고 짧음) → 고리 이득 ρ(감쇠 단축)
   - 들뜸: 한 주기 길이 잡음 → 뜯는 방향 저역 통과 Hp(z) = (1-p)/(1-p·z^-1) → 뜯는 위치 빗살 1 - z^{-βN}
   - 동적 레벨 저역 통과 HL: 세기 L이 작을수록 어둡고 작게, 출력 = L·L^(1/3)·x + (1-L)·HL(x) (논문의 식)
   - 조율: 고리 안 모든 필터의 기본음 위상 지연을 계산해서 빼고, 남는 분수를 Thiran 올패스로 맞춘다(강성을 올려도 기본음이 맞음)
   - 건반을 떼면 고리 이득을 release 시간에 맞춰 낮춘다(손으로 줄을 누름)
   - 몸통: 1극 저역 통과(이 앱의 다른 현 엔진과 같은 body 노브) */
const kpsTh=(a,w)=>w-2*Math.atan(a*Math.sin(w)/(1+a*Math.cos(w)));/* 1차 올패스 (a+z^-1)/(1+a·z^-1)의 위상(라디안) */
function kpsI(v,p,S){const f=mtof(v.n+(p.tune||0));const N=SR/f;const w=2*Math.PI*f*ISR;v.f=f;
 const Sd=.5*(1-cl(p.damp??.4,0,1));const dD=Math.atan2(Sd*Math.sin(w),(1-Sd)+Sd*Math.cos(w))/w;/* 감쇠 필터 지연 */
 let c=-.92*cl(p.stf||0,0,1),dS=c?4*kpsTh(c,w)/w:0;while(c&&dS>N*.4){c*=.85;dS=4*kpsTh(c,w)/w;}/* 강성 올패스 4단(높은 음에서는 고리 길이 안에 들도록 줄임) */
 let D=Math.floor(N-dD-dS-.5);if(D<2)D=2;const Df=N-dD-dS-D;v.ta=(1-Df)/(1+Df);v.c=c;v.Sd=Sd;
 const M=Math.max(2,Math.round(N));v.L=Math.max(D+2,M+2);v.b=new Float32Array(v.L);v.w=0;v.D=D;v.tx=0;v.ty=0;v.ap=new Float64Array(8);v.dx=0;v.hl=0;v.lpv=0;
 /* 들뜸 */const ex=new Float32Array(M);const pd=1-.95*cl(p.col??.5,0,1);let y=0;for(let i=0;i<M;i++){y=(1-pd)*(Math.random()*2-1)+pd*y;ex[i]=y;}
 const bN=Math.max(1,Math.round(N*cl(p.pos??.3,.02,1)*.5));let m=0;for(let i=0;i<M;i++){const x=ex[i]-(i>=bN?ex[i-bN]:0);v.b[(v.L-v.D+i)%v.L]=x;m=Math.max(m,Math.abs(x));}for(let i=0;i<v.L;i++)v.b[i]/=m||1;
 v.w=0;const Lv=1-cl(p.dyn??.5,0,1)*(1-v.vel);v.Lv=Lv;v.L0=Math.pow(Lv,1/3);v.RL=Math.exp(-2*Math.PI*Math.min(SR*.4,f*2)*ISR);
 v.rho=cl(p.fbk??.996,.5,.99995);v.rr=Math.pow(10,-3/(Math.max(.02,p.r??.35)*f));}
function kpsR(v,p,k,S){const e=v.env.tick(k.ae);if(v.env.st===0){v.dead=true;return 0;}
 let r=v.w-v.D;if(r<0)r+=v.L;let x=v.b[r];
 /* 조율 올패스 */let t=v.ta*x+v.tx-v.ta*v.ty;v.tx=x;v.ty=t;x=t;
 if(v.c){const A=v.ap,c=v.c;for(let m=0;m<8;m+=2){const o=c*x+A[m]-c*A[m+1];A[m]=x;A[m+1]=o;x=o;}}
 const y=(1-v.Sd)*x+v.Sd*v.dx;v.dx=x;const g=v.rel?Math.min(v.rho,v.rr):v.rho;v.b[v.w]=y*g;v.w=(v.w+1)%v.L;
 v.hl=(1-v.RL)*y+v.RL*v.hl;const o=v.Lv*v.L0*y+(1-v.Lv)*v.hl;
 v.lpv+=(o-v.lpv)*k.kpsB;if(Math.abs(y)<1e-5&&v.rel)v.dead=true;return v.lpv*e*.75;}
HOOK.kps={prep(S,p,k){k.kpsB=1-Math.exp(-2*Math.PI*(p.bod||8000)*ISR);}};
Object.assign(ENG,{kps:[kpsI,kpsR,null,null]});POLY.kps=12;
