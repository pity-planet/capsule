/* ===== 디스토션·포화·페달 회로 =====
 모든 비선형은 FzOS4(HIIR 다상 반대역 2단, 4배)로 오버샘플해서 돌린다.
 다이오드 클리퍼는 FzDio(상미분방정식, 사다리꼴+뉴턴)로 푼다: Yeh, Abel, Smith, DAFx-07
 페달 회로값은 ElectroSmash의 회로 분석(Tube Screamer, Klon Centaur, ProCo RAT, Boss DS-1, Big Muff Pi, Fuzz Face)을 참고했고,
 트랜지스터 단은 전류·전압을 풀지 않고 구조만 따른 근사다 (아래 각 모델 설명에 표시) */
const FZ_FS4=SR*4;
/* 표본율을 정할 수 있는 TPT 1차 필터 (4배 영역 안쪽 필터용) */
class FzOPf{constructor(fs){this.fs=fs;this.s=0;this.G=0;}set(fc){const g=Math.tan(Math.PI*Math.min(fc,this.fs*.49)/this.fs);this.G=g/(1+g);return this;}lp(x){const v=(x-this.s)*this.G,y=v+this.s;this.s=y+v;return y;}hp(x){return x-this.lp(x);}}
/* 일반 포화 곡선. 0 tanh, 3 퍼즈(트랜지스터 지수 포화, 비대칭), 4 진공관(그리드 전도 쪽이 단단한 비대칭 + 바이어스), 5 테이프, 6 트랜스, 7 폴드, 8 정류(옥타브), 9 콘솔(3차 소프트 클립) */
function fzShape(t,y,b){switch(t){
 case 3:return y>=0?1-Math.exp(-y):-.7*(1-Math.exp(y/.7));
 case 4:return fzTube(y+b)-fzTube(b);
 case 5:return Math.tanh(y+.04)-Math.tanh(.04);case 6:return Math.tanh(y+.1)-Math.tanh(.1);
 case 7:return Math.sin(y*Math.PI/2);case 8:return Math.abs(Math.tanh(y));
 case 9:{const z=y>1?1:y<-1?-1:y;return(z-z*z*z/3)*1.5;}
 default:return Math.tanh(y);}}
function fzTube(z){return z>=0?z/Math.pow(1+Math.pow(z,2.5),.4):Math.tanh(.8*z)/.8;}
/* 1차 역도함수 앨리어싱 감소(ADAA): y = (F(x1)-F(x0))/(x1-x0). 4배 오버샘플 위에 겹쳐 쓴다
 J. Parker, V. Zavalishin, E. Le Bivic, "Reducing the aliasing of nonlinear waveshaping using continuous-time convolution", DAFx-16 */
function fzLch(x){const a=Math.abs(x);return a+Math.log1p(Math.exp(-2*a))-.6931471805599453;}/* log cosh */
function fzAD(t,y,b){switch(t){case 0:return fzLch(y);case 3:return y>=0?y+Math.exp(-y)-1:-.7*y+.49*(Math.exp(y/.7)-1);case 5:return fzLch(y+.04)-Math.tanh(.04)*y;case 6:return fzLch(y+.1)-Math.tanh(.1)*y;
 case 7:return -2/Math.PI*Math.cos(y*Math.PI/2);case 8:return(y<0?-1:1)*fzLch(y);case 9:{const a=Math.abs(y);return a<1?1.5*(y*y/2-y*y*y*y/12):1.5*(2/3*a-.25);}default:return NaN;}}
const FZ_HASAD=[1,0,0,1,0,1,1,1,1,1];
class FzADAA{constructor(){this.x=0;this.F=0;this.t=-1;}run(t,y,b){const F=fzAD(t,y,b);if(t!==this.t){this.t=t;this.x=y;this.F=F;return fzShape(t,y,b);}const d=y-this.x;let o;if(Math.abs(d)>1e-6)o=(F-this.F)/d;else o=fzShape(t,(y+this.x)*.5,b);this.x=y;this.F=F;return o;}}
const FZ_DGAIN=[40,40,46,46,30,16,16,24,30,18];/* 타입별 drive 1일 때 앞단 이득(dB) */
Object.assign(FXM,{
 /* 일반 드라이브: type, drive, tone(후단 저역통과), hp(앞단 고역통과), tilt(저역·고역 선반 ±4 dB), level
  1 비대칭 다이오드(한쪽 2개 직렬), 2 대칭 실리콘 다이오드 분로 클리퍼 = FzDio 상미분방정식
  5 테이프: 3 kHz 프리엠퍼시스 6 dB 뒤 포화, 디엠퍼시스 / 6 트랜스: 120 Hz 저역 강조 뒤 포화, 되돌림 (저역일수록 먼저 포화하는 코어 근사)
  출력은 -12 dBFS 사인 기준으로 드라이브와 상관없이 크기가 비슷하도록 맞춘다 (자동 보정) */
 drv:class{constructor(){this.p={type:0,drive:.5,tone:12000,hp:20,tilt:0,level:1,bias:.2,exc:0,f:4500,col:.3};this.C=[0,1].map(()=>({os:new FzOS4(),d1:new FzDio('si',1e3,10e-9,1e-3,FZ_FS4,2),d2:new FzDio('si',1e3,10e-9,1e-3,FZ_FS4,1),pre:new FzBQ(),de:new FzBQ(),ad:new FzADAA(),hp:new FzOP(),lp:new FzSVF(),dc:new FzOP().set(12),ls:new FzBQ(),hs:new FzBQ(),e1:new FzBQ(),e2:new FzBQ(),env:0}));this.k='';}
  run(iL,iR,L,R,n){const p=this.p,t=p.type|0,ex=p.exc>0,g=fzDb(ex?6+cl(p.drive,0,1)*24:2+cl(p.drive,0,1)*FZ_DGAIN[t]||40),b=p.bias??.2;
   const key=t+'|'+p.tone+'|'+p.hp+'|'+p.tilt+'|'+p.f;if(key!==this.k){this.k=key;for(const C of this.C){C.pre.set(t===5?'hs':'ls',t===5?3000:120,.707,t===5||t===6?6:0);C.de.set(t===5?'hs':'ls',t===5?3000:120,.707,t===5||t===6?-6:0);C.hp.set(cl(p.hp||20,5,4000));C.lp.set(cl(p.tone||12000,200,20000),.707);
    C.ls.set('ls',250,.707,-(p.tilt||0)*4);C.hs.set('hs',4000,.707,(p.tilt||0)*4);C.e1.set('hp',cl(p.f,500,16000),.707);C.e2.set('hp',cl(p.f,500,16000),.707);}}
   /* 자동 보정: 0.1 진폭(-20 dBFS) 기준 */const ar=.1,ode=t===1||t===2;const est=ode?Math.tanh(g*ar/.65):Math.abs(fzShape(t,g*ar,b));const nm=Math.min(1.5,ar/Math.max(.05,est))*cl(p.level??1,0,4);
   const emp=t===5||t===6,tl=p.tilt?1:0,lpOn=(p.tone||12000)<19500;
   for(let c=0;c<2;c++){const C=this.C[c],I=c?iR:iL,O=c?R:L;
    for(let i=0;i<n;i++){const x0=I[i];let x=C.hp.hp(ex?C.e1.run(x0):x0);if(emp)x=C.pre.run(x);const u=C.os.up(x*g);let y0,y1,y2,y3;
     if(ode){const D=t===1?C.d1:C.d2;y0=D.run(u[0])/.65;y1=D.run(u[1])/.65;y2=D.run(u[2])/.65;y3=D.run(u[3])/.65;}
     else if(t===4){/* 진공관: 신호가 크면 바이어스가 밀리는 블로킹(그리드 커플링 커패시터 충전) 근사 */const bb=b-.25*C.env;y0=fzShape(4,u[0],bb);y1=fzShape(4,u[1],bb);y2=fzShape(4,u[2],bb);y3=fzShape(4,u[3],bb);C.env+=(Math.max(0,u[0]+bb)-C.env)*.0004;}
     else if(FZ_HASAD[t]){const A=C.ad;y0=A.run(t,u[0],b);y1=A.run(t,u[1],b);y2=A.run(t,u[2],b);y3=A.run(t,u[3],b);}
     else{y0=fzShape(t,u[0],b);y1=fzShape(t,u[1],b);y2=fzShape(t,u[2],b);y3=fzShape(t,u[3],b);}
     let y=C.os.dn(y0,y1,y2,y3);if(emp)y=C.de.run(y);y=C.dc.hp(y);if(lpOn)y=C.lp.run(y);if(tl){y=C.hs.run(C.ls.run(y));}
     O[i]=ex?x0+C.e2.run(y)*nm*cl(p.col,0,1)*.5:y*nm;}
    C.os.z();C.lp.z();C.pre.z();C.de.z();}}},
 /* 페이즈 디스토션: 저역통과한 입력으로 자기 지연을 흔든다 (Logic Phase Distortion 방식) */
 pdst:class{constructor(){this.p={amt:.5,cut:600};this.d=[new FzD(SR*.05|0),new FzD(SR*.05|0)];this.l=[new FzOP(),new FzOP()];}
  run(iL,iR,L,R,n){const p=this.p,a=cl(p.amt,0,1)*.004*SR;for(let c=0;c<2;c++){const I=c?iR:iL,O=c?R:L,D=this.d[c],F=this.l[c].set(cl(p.cut,20,8000));for(let i=0;i<n;i++){D.push(I[i]);const m=F.lp(I[i]);O[i]=D.her(Math.max(0,.004*SR+m*a));}}}},
 /* 페달 회로 (모노, 기타 페달처럼). m: 0 TS808, 1 Klon, 2 RAT, 3 DS-1, 4 Big Muff, 5 Fuzz Face, 6 Octavia. 노브 a,b,c는 0~1
  입력 1.0 = 1 V로 본다 */
 ped:class{constructor(){this.p={m:0,a:.5,b:.5,c:.5};this.os=new FzOS4();this.os2=new FzOS4();this.k=-1;this.st={};this.y4=new Float64Array(4);this.f4=new Float64Array(4);this.r4=new Float64Array(4);}
  init(m){const F=FZ_FS4,S={};this.st=S;this.k=m;S.lp=new FzSVF();S.hp=new FzOP();S.dc=new FzOP().set(15);S.dcf=new FzOPf(F).set(12);S.b1=new FzBQ();S.b2=new FzBQ();
   switch(m){case 0:S.h=new FzOPf(F).set(720);S.d=new FzDio('si',51e3,51e-12,1/4700,F);S.t=new FzOP().set(723);break;
    case 1:S.h=new FzOPf(F).set(400);S.l=new FzOPf(F).set(5000);S.d=new FzDio('ge',1e3,4.7e-9,1e-3,F);break;
    case 2:S.l1=new FzOP().set(1540);S.l2=new FzOP().set(60);S.f=new FzOP();S.g=new FzOP();S.d=new FzDio('si',1e3,1e-9,1e-3,F);S.t=new FzOP();break;
    case 3:S.h1=new FzOP().set(33);S.h2=new FzOP().set(72);S.l=new FzOP().set(6400);S.d=new FzDio('si',2.2e3,10e-9,1/2.2e3,F);S.tl=new FzOP().set(234);S.th=new FzOP().set(1063);break;
    case 4:S.h0=new FzOP().set(100);S.d1=new FzDio('si',100e3,470e-12,1/2.5e3,F);S.d2=new FzDio('si',100e3,470e-12,1/2.5e3,F);S.ih=new FzOPf(F).set(120);S.il=new FzOPf(F).set(6000);S.tl=new FzOP().set(408);S.th=new FzOP().set(1200);break;
    case 5:S.h0=new FzOP().set(80);S.e=0;S.l=new FzOP().set(5500);break;
    case 6:S.h0=new FzOP().set(250);S.r=new FzOP().set(90);S.l=new FzOP().set(6000);break;}}
  run(iL,iR,L,R,n){const p=this.p,m=p.m|0;if(m!==this.k)this.init(m);const S=this.st,a=cl(p.a,0,1),b=cl(p.b,0,1),c=cl(p.c,0,1),O=this.os;let gO=1;
   switch(m){
   /* TS808: 비반전 증폭 되먹임에 1N914 쌍. 접지 다리 4.7k+47n(720 Hz 고역통과)로 흐른 전류가 Rf(51k+드라이브 500k)||51p||다이오드를 지난다.
      출력 = 입력 + 되먹임 전압 (저역은 깨끗하게 남고 중역만 깎이는 TS 특유의 중역 혹). 톤: 723 Hz 저역통과와 고역 섞기, 근사 */
   case 0:{S.d.R=51e3+500e3*a*a;for(let i=0;i<n;i++){const x=(iL[i]+iR[i])*.5;const u=O.up(x);const y=this.y4;for(let k=0;k<4;k++){const xh=S.h.hp(u[k]);y[k]=u[k]+S.d.run(xh);}let v=O.dn(y[0],y[1],y[2],y[3]);
     const lp=S.t.lp(v);v=lp+(v-lp)*(.08+1.5*b*b);L[i]=R[i]=S.dc.hp(v)*c*.62;}break;}
   /* Klon Centaur: 깨끗한 길과 게르마늄 다이오드로 깎인 길을 더한다. gain을 올리면 깨끗한 몫이 줄고(이중 포트) 깎인 몫이 커진다.
      이득 6~40 dB, 고역 선반 treble ±9 dB(1.8 kHz). 회로값 일부 근사 */
   case 1:{const G=fzDb(6+34*a);if(S.tb!==b){S.tb=b;S.b1.set('hs',1800,.707,(b-.5)*18);}for(let i=0;i<n;i++){const x=(iL[i]+iR[i])*.5;const u=O.up(x);const y=this.y4;for(let k=0;k<4;k++){const g=S.l.lp(S.h.hp(u[k]))*G;y[k]=S.d.run(g)*.9+u[k]*(1-.8*a);}let v=O.dn(y[0],y[1],y[2],y[3]);v=S.b1.run(v);L[i]=R[i]=S.dc.hp(v)*c*.72;}break;}
   /* ProCo RAT: LM308 비반전 증폭. 이득 = 1 + Rd*(47Ω+2.2u 다리 + 560Ω+4.7u 다리), Rd||100p 저역통과, GBW(약 1 MHz)로 이득이 클수록 대역이 좁아진다.
      ±4.5 V 레일, 1k 뒤 1N914 쌍 분로 클리핑, filter = (1.5k+100k) * 3.3n 저역통과 (32 kHz~475 Hz) */
   case 2:{const Rd=50+1e5*a*a;S.f.set(1/(2*Math.PI*Rd*100e-12));const Gm=1+Rd*(1/47+1/560);S.g.set(Math.max(1500,1.2e6/Gm));S.t.set(Math.min(SR*.45,1/(2*Math.PI*(1500+1e5*b)*3.3e-9)));
    for(let i=0;i<n;i++){const x=(iL[i]+iR[i])*.5;const ic=S.l1.hp(x)/47+S.l2.hp(x)/560;let v=x+S.f.lp(Rd*ic);v=S.g.lp(v);const u=O.up(v);const y=this.y4;for(let k=0;k<4;k++){const w=Math.tanh(u[k]/4.5)*4.5;y[k]=S.d.run(w);}let o=O.dn(y[0],y[1],y[2],y[3]);o=S.t.lp(o);L[i]=R[i]=S.dc.hp(o)*c*.35;}break;}
   /* Boss DS-1: 트랜지스터 부스터(약 20 dB, 근사) -> 연산 증폭(1+100k*dist/4.7k, 72 Hz 고역, 6.4 kHz 저역) -> 2.2k 뒤 1N4148 분로 클리핑
      톤: 234 Hz 저역통과와 1063 Hz 고역통과를 섞어 중역이 파인다 */
   case 3:{const G2=1+(1e5*a)/4700;for(let i=0;i<n;i++){const x=(iL[i]+iR[i])*.5;let v=S.h1.hp(x)*10;v=v>0?Math.tanh(v/3)*3:Math.tanh(v/2.2)*2.2;v=S.l.lp(S.h2.hp(v)*G2);const u=O.up(v);const y=this.y4;for(let k=0;k<4;k++)y[k]=S.d.run(Math.tanh(u[k]/4.5)*4.5);let o=O.dn(y[0],y[1],y[2],y[3]);
     o=S.tl.lp(o)*(1-b)+S.th.hp(o)*b*1.3;L[i]=R[i]=S.dc.hp(o)*c*.72;}break;}
   /* Big Muff Pi: 입력 부스터 -> 다이오드를 콜렉터-베이스에 둔 이득단 두 개(되먹임 다이오드 클리퍼로 근사, 단 사이 120 Hz 고역·6 kHz 저역)
      -> 톤 스택(408 Hz 저역통과, 1.2 kHz 고역통과 섞기, 가운데에서 1 kHz 근처가 파임) */
   case 4:{const s=.03+a*.97;for(let i=0;i<n;i++){const x=(iL[i]+iR[i])*.5;const v=S.h0.hp(x)*3*s;const u=O.up(v);const y=this.y4;for(let k=0;k<4;k++){let w=S.d1.run(u[k]);w=S.il.lp(S.ih.hp(w));y[k]=S.d2.run(w);}let o=O.dn(y[0],y[1],y[2],y[3]);
     o=S.tl.lp(o)*(1-b)+S.th.hp(o)*b*1.15;L[i]=R[i]=S.dc.hp(o)*c*.66;}break;}
   /* Fuzz Face (게르마늄 2석, 구조 근사): 입력 결합 80 Hz, Q1 부드러운 비대칭 포화, Q2 이득은 fuzz 포트(이미터 바이패스),
      Q2 콜렉터 바이어스(bias 노브 3.5~7.5 V)에 따라 위아래 여유가 달라 비대칭이 바뀌고, 낮추면 작은 신호가 끊기는(sputter) 게이트.
      큰 신호가 커플링 커패시터를 충전해 바이어스가 밀리는 효과를 느린 엔벨로프로 넣는다 */
   case 5:{const g2=2+a*48,Vc=3.5+c*4,gz=Math.max(0,4.2-Vc)*.15;for(let i=0;i<n;i++){const x=(iL[i]+iR[i])*.5;const v=S.h0.hp(x)*8;const u=O.up(v);const y=this.y4;
     for(let k=0;k<4;k++){const s1=u[k]>=0?Math.tanh(u[k]):Math.tanh(1.4*u[k])/1.4;const vc=Vc-.8*S.e;const hp_=Math.max(.2,(9-vc)/4.5),hn=Math.max(.15,vc/4.5);let w=s1*g2;w=w>=0?hp_*Math.tanh(w/hp_):hn*Math.tanh(w/hn);const az=Math.abs(w);w=az<gz?w*az/gz:w;y[k]=w;S.e+=(Math.abs(s1)*.3-S.e)*2e-5;}
     const o=S.l.lp(O.dn(y[0],y[1],y[2],y[3]));L[i]=R[i]=S.dc.hp(o)*b*.17;}break;}
   /* Octavia: 퍼즈 -> 트랜스 결합 전파 정류(다이오드 두 개) = 한 옥타브 위. octave 노브는 정류 몫 */
   case 6:{const g=1+a*30;const O2=this.os2;for(let i=0;i<n;i++){const x=(iL[i]+iR[i])*.5;const u=O.up(S.h0.hp(x)*g);const f=this.f4,r=this.r4;for(let k=0;k<4;k++){f[k]=Math.tanh(u[k]);r[k]=Math.sqrt(f[k]*f[k]+4e-4)-.02;}
     const fo=O.dn(f[0],f[1],f[2],f[3]),ro=S.r.hp(O2.dn(r[0],r[1],r[2],r[3]));const o=S.l.lp(fo*(1-.75*b)+ro*b*2.4);L[i]=R[i]=S.dc.hp(o)*c*.36;}break;}}
   O.z();}}
});
