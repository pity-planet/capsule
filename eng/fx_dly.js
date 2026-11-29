/* ===== 딜레이: 테이프 에코, BBD 아날로그, 스테레오·핑퐁 디지털, 멀티탭 =====
 시간 값은 화면 쪽에서 초 단위로 넘긴다 (템포 동기는 fx.js syncT가 계산) */
/* BBD(버킷 브리게이드) 클록 영역 모델
 클록이 한 번 칠 때마다 입력을 표본화해 N칸 시프트 레지스터에 넣고, N틱 전 값을 다음 틱까지 붙잡아 내보낸다.
 지연 = N/ft. 클록(ft)을 바꾸면 실제 BBD처럼 지연과 함께 대역폭, 앨리어싱이 같이 바뀐다.
 C. Raffel, J. Smith, "Practical modeling of bucket-brigade device circuits", DAFx-10
 M. Holters, J. Parker, "A combined model for a bucket brigade device and its input and output filters", DAFx-18
 틱 사이 입력은 선형 보간으로 구하고, 전하 누설·클록 누화는 넣지 않은 근사 */
class FzBBD{constructor(N){this.N=N;this.b=new Float32Array(N);this.w=0;this.a=0;this.xp=0;this.y=0;}
 run(x,ft){let inc=ft*ISR;if(inc>40)inc=40;const a0=this.a;let a=a0+inc;let k=Math.floor(a0)+1;
  while(k<=a){const f=(k-a0)/inc,v=this.xp+(x-this.xp)*f;this.y=this.b[this.w];this.b[this.w]=v;this.w++;if(this.w>=this.N)this.w=0;k++;}
  a-=Math.floor(a);this.a=a;this.xp=x;return this.y;}}
/* 4극 버터워스(SVF 2단) 저역통과 */
class FzLP4{constructor(){this.a=new FzSVF();this.b=new FzSVF();}set(f){this.a.set(f,.5412);this.b.set(f,1.3066);return this;}run(x){return this.b.run(this.a.run(x));}z(){this.a.z();this.b.z();}}
/* 부드러운 비대칭 포화: 작은 신호에서 이득 1 */
function fzSat(x,k,b){return(Math.tanh(k*(x+b))-Math.tanh(k*b))/k;}
Object.assign(FXM,{
 /* 테이프 에코
  - 헤드 간격: Roland RE-201처럼 재생 헤드 3개가 1:2:3 지연 (근사)
  - 와우(0.5 Hz대 사인+느린 무작위), 플러터(7, 12 Hz대 + 빠른 무작위)로 읽기 위치를 흔든다
  - 시간 노브를 돌리면 테이프 속도가 바뀌듯 0.25초 시정수로 미끄러져 음정이 따라 움직인다
  - 녹음 헤드 앞 포화(4배 오버샘플 비대칭 tanh), 재생 쪽 헤드 범프(100 Hz 근처 봉우리)와 고역 손실
  S. Arnardottir, J. Abel, J. Smith, "A digital model of the Echoplex tape delay", AES 125th 2008 (와우·플러터, 포화 구조 참고) */
 tape:class{constructor(){this.p={t:.4,fb:.45,wow:.3,flut:.3,sat:.3,lp:3500,hp:90,heads:0,mix:1};this.d=new FzD(SR*6.3|0);this.ts=-1;this.os=new FzOS4();
   this.w1=new FzLFO(0);this.w2=new FzLFO(.3);this.f1=new FzLFO(0);this.f2=new FzLFO(.5);this.f3=new FzLFO(.2);this.l1=new FzSVF();this.l2=new FzSVF();this.h1=new FzSVF();this.bump=new FzBQ();this.lpo=0;this.ns=1;}
  run(iL,iR,L,R,n){const p=this.p,T=cl(p.t,.005,2)*SR;if(this.ts<0)this.ts=T;const fb=cl(p.fb,0,1.05),sat=cl(p.sat,0,1),k=1+sat*5,ww=cl(p.wow,0,1)*.0035,fl=cl(p.flut,0,1)*.0007;
   this.l1.set(cl(p.lp,300,16000),.6);this.l2.set(cl(p.lp,300,16000)*1.3,.6);this.h1.set(cl(p.hp||90,20,500),.6);this.bump.set('peak',110,1.1,2.5);const H=[[1],[1,2],[1,3],[2,3],[1,2,3]][p.heads|0]||[1];const hn=1/Math.sqrt(H.length),ks=fzK(.25),ls=Math.max(1e-6,this.ts);
   for(let i=0;i<n;i++){this.ts+=(T-this.ts)*ks;this.w1.tick(.55);this.w2.tick(.9);this.f1.tick(7.3);this.f2.tick(11.9);this.f3.tick(19);
    const md=ww*(.8*this.w1.sin()+.2*this.w2.rnd())+fl*(.6*this.f1.sin()+.25*this.f2.sin()+.15*this.f3.rnd());
    let o=0;for(let h=0;h<H.length;h++){const dd=H[h]*this.ts*(1+md);o+=this.d.her(Math.min(dd,SR*6.2));}o*=hn;
    o=this.l2.run(this.l1.run(o));o=this.bump.run(o);this.h1.run(o);o=this.h1.hp;
    /* 녹음: 입력 + 되먹임, 4배 오버샘플 포화 */
    this.ns=(this.ns*1103515245+12345)>>>0;const hiss=((this.ns/4294967296)-.5)*6e-5;
    const x=(iL[i]+iR[i])*.5+o*fb;const u=this.os.up(x);const y=this.os.dn(fzSat(u[0],k,.08),fzSat(u[1],k,.08),fzSat(u[2],k,.08),fzSat(u[3],k,.08));this.d.push(y+hiss);
    L[i]=o;R[i]=o;}
   this.l1.z();this.l2.z();this.h1.z();this.bump.z();this.os.z();}},
 /* BBD 아날로그 딜레이 (Electro-Harmonix Deluxe Memory Man 계열)
  MN3005 두 개(8192단, 4096 표본)를 가정. 앞뒤 4극 필터는 클록의 0.42배를 넘지 않게 따라간다.
  NE570 컴팬더: 앞에서 2:1 압축, 뒤에서 1:2 확장, 정류 시정수 10 ms. 확장기가 BBD 잡음을 조용한 곳에서 눌러 준다 */
 bbd:class{constructor(){this.p={t:.3,fb:.4,tone:2200,mod:0,rate:.6,bw:5500,mix:1};this.N=4096;this.B=new FzBBD(this.N);this.ai=new FzLP4();this.ao=new FzLP4();this.tn=new FzSVF();this.e1=0;this.e2=0;this.o=0;this.lf=new FzLFO(0);this.ts=-1;this.ns=7;this.hp=new FzOP().set(40);}
  run(iL,iR,L,R,n){const p=this.p,T=cl(p.t,.02,1.2);if(this.ts<0)this.ts=T;const fb=cl(p.fb,0,1.02),md=cl(p.mod||0,0,1)*.012;const ks=fzK(.08);
   this.tn.set(cl(p.tone,300,12000),.707);const ke=fzK(.01),r=.25;
   for(let i=0;i<n;i++){this.ts+=(T-this.ts)*ks;this.lf.tick(p.rate||.6);const d=this.ts*(1+md*this.lf.tri());const ft=this.N/d;
    if((i&15)===0){const fc=Math.min(p.bw||5500,.42*ft,SR*.45);this.ai.set(fc);this.ao.set(fc);}
    let x=(iL[i]+iR[i])*.5+this.o*fb;x=this.ai.run(x);
    this.e1+=(Math.abs(x)-this.e1)*ke;const gc=cl(1/Math.sqrt(Math.max(this.e1,1e-4)/r),.05,25);let c=x*gc;c=Math.tanh(c*.7)/.7;
    this.ns=(this.ns*1103515245+12345)>>>0;let y=this.B.run(c,ft)+((this.ns/4294967296)-.5)*1.2e-3;y=this.ao.run(y);
    this.e2+=(Math.abs(y)-this.e2)*ke;y*=this.e2/r;y=this.hp.hp(this.tn.run(y));this.o=Math.tanh(y*.6)/.6;L[i]=this.o;R[i]=this.o;}
   this.ai.z();this.ao.z();this.tn.z();}},
 /* 스테레오·핑퐁 디지털 딜레이. 시간이 바뀌면 음정 미끄럼 없이 50 ms 교차 페이드로 새 위치로 옮긴다
  되먹임 경로: 저역 자르기(1차) + 고역 자르기(SVF), 되먹임과 교차 되먹임 합이 0.98을 넘지 않게 묶는다 */
 sdly:class{constructor(){this.p={tl:.3,tr:.4,fb:.35,xfb:0,lc:20,hc:20000,pp:0,mix:1};this.d=[new FzD(SR*6.2|0),new FzD(SR*6.2|0)];this.c=[-1,-1];this.o=[-1,-1];this.f=[1,1];
   this.lc=[new FzOP(),new FzOP()];this.hc=[new FzSVF(),new FzSVF()];this.y=[0,0];}
  rd(j,t){const D=this.d[j];if(this.c[j]<0){this.c[j]=t;this.f[j]=1;}if(this.f[j]>=1&&Math.abs(t-this.c[j])>.5){this.o[j]=this.c[j];this.c[j]=t;this.f[j]=0;}
   if(this.f[j]<1){this.f[j]=Math.min(1,this.f[j]+1/(.05*SR));const g=this.f[j];return D.her(this.o[j])*(1-g)+D.her(this.c[j])*g;}return D.her(this.c[j]);}
  run(iL,iR,L,R,n){const p=this.p,tl=cl(p.tl,.001,6)*SR-1,tr=cl(p.tr,.001,6)*SR-1;/* 읽기를 쓰기 전에 하므로 1표본 당긴다 */let fb=cl(p.fb,0,1),xf=cl(p.xfb,0,1);if(fb+xf>.98){const s=.98/(fb+xf);fb*=s;xf*=s;}const pp=p.pp>0,lc=p.lc>21,hc=p.hc<19500;
   for(let j=0;j<2;j++){this.lc[j].set(cl(p.lc,10,4000));this.hc[j].set(cl(p.hc,200,20000),.707);}
   for(let i=0;i<n;i++){let a=this.rd(0,tl),b=this.rd(1,tr);if(lc){a=this.lc[0].hp(a);b=this.lc[1].hp(b);}if(hc){a=this.hc[0].run(a);b=this.hc[1].run(b);}
    let wl,wr;if(pp){wl=(iL[i]+iR[i])*.5+b*fb;wr=a*fb;}else{wl=iL[i]+a*fb+b*xf;wr=iR[i]+b*fb+a*xf;}
    this.d[0].push(Math.abs(wl)>1.5?Math.tanh(wl/1.5)*1.5:wl);this.d[1].push(Math.abs(wr)>1.5?Math.tanh(wr/1.5)*1.5:wr);L[i]=a;R[i]=b;}
   this.hc[0].z();this.hc[1].z();}},
 /* 멀티탭 (delay designer): 탭 시간·크기·팬은 화면 쪽 공식과 같다 */
 taps:class{constructor(){this.p={n:4,b:.25,pat:0,fb:.3,spread:.8,cut:6000,mix:1};this.d=new FzD(SR*6.2|0);this.fl=new FzSVF();this.fr=new FzSVF();this.y=0;this.tt=new Float64Array(8);this.ts=null;}
  run(iL,iR,L,R,n){const p=this.p,N=cl(p.n|0,1,8),b=cl(p.b,.01,1.5)*SR;const tg=[],gl=[],gr=[];let gs=0;
   for(let k=0;k<8;k++){let t;switch(p.pat|0){case 1:t=b*(k+1)+(k%2?b*.33:0);break;case 2:t=b*(k+1)*(1-k*.07);break;case 3:t=b*(k+1)*(1+k*.12);break;case 4:t=b*(k+1)*(.7+.6*((k*7919)%13)/13);break;case 5:t=b*(k+1)*.75;break;default:t=b*(k+1);}
    tg[k]=Math.min(SR*5.9,t)-1;const g=k<N?Math.pow(.8,k):0;gs+=g*g;const pn=(k%2?1:-1)*cl(p.spread,0,1)*(.4+.6*k/7);gl[k]=g*Math.cos((pn+1)*Math.PI/4);gr[k]=g*Math.sin((pn+1)*Math.PI/4);}
   if(!this.ts)this.ts=tg.slice();const nm=1/Math.sqrt(gs);this.fl.set(cl(p.cut,200,20000),.707);this.fr.set(cl(p.cut,200,20000),.707);const fb=cl(p.fb,0,.95),ks=fzK(.05);
   for(let i=0;i<n;i++){let a=0,c=0;for(let k=0;k<N;k++){this.ts[k]+=(tg[k]-this.ts[k])*ks;const v=this.d.her(this.ts[k]);a+=v*gl[k];c+=v*gr[k];}
    a=this.fl.run(a*nm);c=this.fr.run(c*nm);this.d.push((iL[i]+iR[i])*.5+Math.tanh((a+c)*.5*fb));L[i]=a;R[i]=c;}
   this.fl.z();this.fr.z();}}
});
