/* ===== 모듈레이션: BBD 코러스·앙상블, 플랜저(통과 영점), 페이저(Phase 90, Uni-Vibe), 스캐너 비브라토, 로터리, 트레몰로 ===== */
/* TPT 1차 전역통과 한 단 (계수는 g=tan(pi fc/fs)에서 G=g/(1+g)) */
function fzAP1(s,j,x,G){const v=(x-s[j])*G,lp=v+s[j];s[j]=lp+v;return 2*lp-x;}
Object.assign(FXM,{
 /* 코러스·앙상블
  - bbd 1: 목소리마다 클록 영역 BBD(512표본 = MN3007 1024단). 지연을 바꾸는 것이 곧 클록을 바꾸는 것이라 대역과 앨리어싱이 같이 흔들린다
  - ens 1: 현악 앙상블식 두 LFO(느린 것 + 10배 빠른 것) 합, 목소리마다 120도씩 어긋남 (ARP Solina 앙상블 구조 참고, 근사)
  - juno 1~3: Roland Juno-60 코러스 I(0.513 Hz), II(0.863 Hz), I+II(9.75 Hz, 얕게). 삼각파 LFO, 좌우 BBD가 서로 뒤집힌 LFO (서비스 매뉴얼 값, 지연 범위는 근사)
  - dry 1: 페달처럼 원음과 반반 섞어서 낸다 (BOSS CE-2, Juno) */
 chor:class{constructor(){this.p={rate:.6,depth:3,base:12,voices:2,fb:0,spread:.8,ens:0,juno:0,dry:0,bbd:1,bw:9000,mix:1};this.V=[];for(let k=0;k<6;k++)this.V.push({B:new FzBBD(512),D:new FzD(SR*.25|0),ai:new FzLP4(),ao:new FzLP4(),y:0,l1:new FzLFO(k/6),l2:new FzLFO(k/3)});this.cnt=0;}
  run(iL,iR,L,R,n){const p=this.p,ju=p.juno|0;let nv=cl(p.voices|0,1,6),rate=p.rate,dep=cl(p.depth,0,20),base=cl(p.base,.5,200),bbd=p.bbd>0,dry=p.dry>0,sp=cl(p.spread,0,1),fb=cl(p.fb,-.95,.95);
   if(ju){nv=2;rate=[.513,.863,9.75][ju-1];base=3.5;dep=ju===3?.45:1.85;bbd=true;sp=1;fb=0;}
   const ens=p.ens>0,gn=1/Math.sqrt(nv),pn=[];for(let k=0;k<nv;k++){const q=nv>1?(k/(nv-1)*2-1)*sp:0;pn.push([Math.cos((q+1)*Math.PI/4)*1.414,Math.sin((q+1)*Math.PI/4)*1.414]);}
   if(ju)for(let k=0;k<2;k++)this.V[k].l1.ph=k?(this.V[0].l1.ph+.5)%1:this.V[0].l1.ph;
   for(let i=0;i<n;i++){const x=(iL[i]+iR[i])*.5;let ol=0,or=0;
    for(let k=0;k<nv;k++){const v=this.V[k];v.l1.tick(rate);let m;if(ens){v.l2.tick(rate*10);m=.7*sn(v.l1.ph+k/3)+.3*sn(v.l2.ph+k/3);}else m=ju?v.l1.tri():(nv>2?sn(v.l1.ph):v.l1.tri());
     const d=Math.max(.3,base+dep*m*.5)*SR/1000;const u=x+v.y*fb;let y;
     if(bbd){const ft=512/d*SR;if(((this.cnt+i)&15)===0){const fc=Math.min(p.bw||9000,.42*ft,SR*.45);v.ai.set(fc);v.ao.set(fc);}y=v.ao.run(v.B.run(v.ai.run(u),ft));}
     else{v.D.push(u);y=v.D.her(d-1);}
     v.y=y+FZ_TINY;ol+=y*pn[k][0];or+=y*pn[k][1];}
    ol*=gn;or*=gn;if(dry){ol=(x+ol)*.5*1.2;or=(x+or)*.5*1.2;}if(ju){/* Juno: L=원음+BBD1, R=원음+BBD2 */}
    L[i]=ol;R[i]=or;}
   this.cnt+=n;for(let k=0;k<nv;k++){this.V[k].ai.z();this.V[k].ao.z();}}},
 /* 플랜저
  - 일반: 기본 지연에서 기본+깊이까지 쓸기, 되먹임(음수 가능)
  - tz 1: 통과 영점(through-zero). 원음 쪽도 같은 고정 지연을 거치고, 젖은 쪽이 그 앞뒤로 쓸려 지연 차가 0을 지난다 (테이프 플랜징 방식)
  - bbd 1: Electric Mistress식 BBD(256표본, SAD1024 근사) */
 flng:class{constructor(){this.p={rate:.25,depth:1.8,fb:.6,time:2.5,tz:0,bbd:0,dry:0,mix:1};this.D=new FzD(SR*.05|0);this.Dd=new FzD(SR*.05|0);this.B=new FzBBD(256);this.ai=new FzLP4();this.ao=new FzLP4();this.l=new FzLFO(0);this.y=0;this.c=0;}
  run(iL,iR,L,R,n){const p=this.p,tz=p.tz>0,dep=cl(p.depth,.05,10),t0=cl(p.time,.1,20),fb=cl(p.fb,-.95,.95),bbd=p.bbd>0&&!tz,dry=p.dry>0||tz;
   for(let i=0;i<n;i++){const x=(iL[i]+iR[i])*.5;this.l.tick(p.rate);const m=this.l.tri();let d,dd=0;
    if(tz){dd=(dep*.5+.25)*SR/1000;d=dd+m*dep*.5*SR/1000;}else d=(t0+dep*(m+1)*.5)*SR/1000;
    const u=x+this.y*fb;let y;
    if(bbd){const ft=256/Math.max(d,1)*SR;if(((this.c+i)&15)===0){const fc=Math.min(10000,.42*ft,SR*.45);this.ai.set(fc);this.ao.set(fc);}y=this.ao.run(this.B.run(this.ai.run(u),ft));}
    else{this.D.push(u);y=this.D.her(Math.max(0,d-1));}
    this.y=Math.tanh(y)+FZ_TINY;let o=y;if(tz){this.Dd.push(x);o=(this.Dd.her(dd-1)+y)*.5;}else if(dry)o=(x+y)*.5;L[i]=o;R[i]=o;}
   this.c+=n;this.ai.z();this.ao.z();}},
 /* 페이저: TPT 1차 전역통과 사슬, 원음과 반반 합 (출력 = (x + AP(x))/2)
  type 0 일반: 같은 주파수 단 N개, 사인 LFO, 지수 쓸기 center*2^(±2.5옥타브*depth)
  type 1 MXR Phase 90: 같은 JFET 단 4개, 삼각파에 가까운 LFO, 약 150 Hz~1.8 kHz 쓸기 (ElectroSmash Phase 90 분석, 근사)
  type 2 EHX Small Stone: OTA 4단 + 되먹임(color)
  type 3 Uni-Vibe: 단마다 다른 커패시터(15n, 220n, 470p, 4.7n)라 단 주파수가 엇갈린다. LFO가 전구를 데우고(열 지연)
         LDR은 밝아질 때 빠르고 어두워질 때 느리다. R.G. Keen, "The Technology of the Univibe"(geofex) 참고, 근사 */
 phas:class{constructor(){this.p={stages:4,rate:.5,depth:.7,center:400,fb:0,type:0,mix:1};this.s=new Float64Array(12);this.l=new FzLFO(0);this.y=0;this.lamp=0;this.ldr=0;this.G=new Float64Array(12);}
  run(iL,iR,L,R,n){const p=this.p,ty=p.type|0,N=ty?4:cl(p.stages|0,2,12),dep=cl(p.depth,0,1),fb=ty===2?.55*dep+cl(p.fb,0,1)*.3:cl(p.fb,0,1)*.85,s=this.s,G=this.G;
   const VR=[1,.068,31.9,3.19];
   for(let i=0;i<n;i++){const x=(iL[i]+iR[i])*.5;this.l.tick(p.rate);
    if((i&3)===0){let fc;
     if(ty===3){const lv=.5+.5*this.l.sin();this.lamp+=(lv*lv-this.lamp)*(1-Math.exp(-4/(.03*SR)));const t=this.lamp;this.ldr+=(t-this.ldr)*(1-Math.exp(-4/((t>this.ldr?.004:.05)*SR)));const br=Math.pow(.02+this.ldr,.7);
      for(let j=0;j<4;j++){const f=cl(180*VR[j]*(1-dep*.85+dep*1.9*br),20,SR*.45);const g=Math.tan(Math.PI*f*ISR);G[j]=g/(1+g);}}
     else{let m;if(ty===1){const t=this.l.tri();m=(t+1)*.5;m=m*m*(3-2*m);fc=150*Math.pow(12,m*(.3+.7*dep));}else if(ty===2){m=(this.l.tri()+1)*.5;fc=120*Math.pow(18,m*(.25+.75*dep));}else{m=this.l.sin();fc=cl(p.center,50,8000)*Math.pow(2,2.5*dep*m);}
      const g=Math.tan(Math.PI*cl(fc,20,SR*.45)*ISR),Gx=g/(1+g);for(let j=0;j<N;j++)G[j]=Gx;}}
    let u=x+this.y*fb;for(let j=0;j<N;j++)u=fzAP1(s,j,u,G[j]);this.y=Math.tanh(u)+FZ_TINY;const o=(x+u)*.5;L[i]=o;R[i]=o;}
   fzZ(s);}},
 /* Hammond 스캐너 비브라토
  9개 탭 지연선을 회전 스캐너(약 6.9 Hz)가 1>9>1로 훑고, 이웃 탭은 정전 결합으로 겹쳐 섞인다(탭 교차 페이드, 진짜 분수 지연이 아님).
  V1/V2/V3 = 훑는 탭 수 4/6/9, C1~C3 = 비브라토 + 원음. 탭 간격 0.12 ms는 근사 (Hammond B-3 서비스 매뉴얼의 스캐너 구조 참고) */
 vib:class{constructor(){this.p={type:5,rate:6.9};this.D=new FzD(SR*.01|0);this.l=new FzLFO(0);this.lp=new FzOP();}
  run(iL,iR,L,R,n){const p=this.p,ty=p.type|0,span=[3,5,8][ty%3],ch=ty>=3,dt=.00012*SR;this.lp.set(6500);
   for(let i=0;i<n;i++){const x=(iL[i]+iR[i])*.5;this.D.push(x);this.l.tick(p.rate);const pos=(this.l.tri()+1)*.5*span,k=Math.floor(pos),f=pos-k;
    const a=this.D.tap(Math.round(k*dt)),b=this.D.tap(Math.round((k+1)*dt));const v=this.lp.lp(a*(1-f)+b*f);const o=ch?(x+v)*.5*1.3:v;L[i]=o;R[i]=o;}}},
 /* 로터리 스피커 (Leslie 122)
  800 Hz LR4 분할, 혼(위)과 드럼(아래)이 따로 돈다. 마이크 두 개(좌우 ±60도)에 대해
  - 도플러: 회전 반경에 따른 경로 길이 변화를 지연 변조로 (혼 0.15 m, 드럼 0.1 m, 음속 343 m/s)
  - 지향성: 혼이 마이크를 향할 때 크고 밝고, 등지면 작고 어둡다. 캐비닛 반사 한 갈래 추가
  - 가속: 혼은 빠르게(약 1초), 드럼은 무거워 느리게(약 4초) 목표 속도에 다가간다
  속도: 혼 0.83/6.7 Hz, 드럼 0.67/5.7 Hz. Smith, Serafin, Abel, Berners, "Doppler simulation and the Leslie", DAFx-02 참고 */
 rot:class{constructor(){this.p={speed:0,drive:.2,mix:1};this.x=new FzLR4().set(800);this.os=new FzOS4();this.Dh=new FzD(SR*.02|0);this.Dd=new FzD(SR*.02|0);this.th=0;this.td=.3;this.wh=.83;this.wd=.67;this.dl=new FzOP().set(2500);this.dr=new FzOP().set(2500);this.hc=new FzOP().set(6000);}
  run(iL,iR,L,R,n){const p=this.p,sp=p.speed|0,th_=[.83,6.7,0][sp]??.83,td_=[.67,5.7,0][sp]??.67,dr=cl(p.drive,0,1),k=1+dr*7;
   const kh=fzK(th_>this.wh?.35:.55),kd=fzK(td_>this.wd?1.6:2.4);const c=343,rh=.15*SR/c,rd=.1*SR/c,D0=rh+4,ph=[-Math.PI/3,Math.PI/3];
   for(let i=0;i<n;i++){let x=(iL[i]+iR[i])*.5;if(dr>0){const u=this.os.up(x);x=this.os.dn(fzSat(u[0],k,.12),fzSat(u[1],k,.12),fzSat(u[2],k,.12),fzSat(u[3],k,.12))*(1+dr*.5);}
    this.x.run(x);this.wh+=(th_-this.wh)*kh;this.wd+=(td_-this.wd)*kd;this.th+=this.wh*ISR*2*Math.PI;this.td+=this.wd*ISR*2*Math.PI;if(this.th>6.2832)this.th-=6.2832;if(this.td>6.2832)this.td-=6.2832;
    this.Dh.push(this.hc.lp(this.x.hi));this.Dd.push(this.x.lo);let o0=0,o1=0;
    for(let m=0;m<2;m++){const a=this.th-ph[m],ca=Math.cos(a);const face=.5+.5*ca;
     const hd=this.Dh.her(D0-rh*ca),hr=this.Dh.her(D0+.0012*SR+rh*ca)*.35;let h=hd*(.3+.7*face*face)+hr*(1-face);const dk=m?this.dr:this.dl;h=face*h+(1-face)*dk.lp(h);
     const b=this.td-ph[m],cb=Math.cos(b);const dd=this.Dd.her(rd+3-rd*cb)*(.62+.38*cb);const o=h*1.1+dd;if(m)o1=o;else o0=o;}
    L[i]=o0*.8;R[i]=o1*.8;}
   this.os.z();}},
 /* 트레몰로: 사인·사각(1 ms 다듬기)·삼각, 모노/자동 팬
  opto 1: 블랙페이스 Fender식 LED·LDR 광학 트레몰로. LDR이 켜질 때 빠르고(3 ms) 꺼질 때 느려(30 ms) 끊기는 맛이 난다 (근사) */
 trem:class{constructor(){this.p={rate:5,depth:.5,shape:0,stereo:0,opto:0};this.l=new FzLFO(0);this.v=0;this.o=0;}
  run(iL,iR,L,R,n){const p=this.p,d=cl(p.depth,0,1),sh=p.shape|0,st=p.stereo>0,op=p.opto>0,ks=fzK(.001),ka=fzK(.003),kr=fzK(.03);
   for(let i=0;i<n;i++){this.l.tick(p.rate);let m=sh===1?(this.l.ph<.5?1:-1):sh===2?this.l.tri():this.l.sin();this.v+=(m-this.v)*(sh===1?ks:1);m=this.v;
    let a,b;if(op){const t=(m+1)*.5;this.o+=(t-this.o)*(t>this.o?ka:kr);const g=1-d*Math.pow(this.o,.6);a=g;b=st?1-d*Math.pow(1-this.o,.6):g;}
    else{a=1-d*.5*(1-m);b=st?1-d*.5*(1+m):a;}L[i]=iL[i]*a;R[i]=iR[i]*b;}}}
});
