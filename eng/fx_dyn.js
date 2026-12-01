/* ===== 다이내믹스: 컴프레서(VCA·FET·옵토·OTA), 룩어헤드 리미터, 멀티밴드, 디에서 =====
 게인 계산과 평활은 D. Giannoulis, M. Massberg, J. Reiss, "Digital Dynamic Range Compressor Design: A Tutorial and Analysis", JAES 60(6), 2012
 - 소프트 니(식 4), dB 영역에서 공격·해제 분기 평활(smooth branching)
 게인 감소량(dB)은 fzGR로 화면에 보낸다 */
/* 회로 모델: [되먹임(0 앞먹임,1 되먹임), 검출(0 피크,1 RMS), 니 dB, 색(고조파), 해제 방식(0 보통,1 옵토 두 단계)] */
const FZ_CM=[[0,0,3,0,0],/* platinum digital */[0,1,6,.02,0],/* studio vca: dbx 160식 RMS */[1,0,2,.15,0],/* studio fet: 1176식 되먹임 */
 [0,0,4,.04,0],/* classic vca: SSL 버스 컴프식 */[1,1,8,.08,0],/* vintage vca */[1,0,1,.22,0],/* vintage fet */[1,1,12,.06,1],/* vintage opto: LA-2A T4 */[0,0,10,.04,0]/* ota: Dyna Comp CA3080 */];
/* 부드러운 분리형 피크 검출(smooth decoupled, Giannoulis 2012 식 17)을 감소량(dB, 양수)에 적용:
 y1 = max(c, aR*y1 + (1-aR)*c), y = aA*y + (1-aA)*y1. 사인파 한 주기 안의 골에 끌려 공격이 늦어지지 않는다 */
class FzGS{constructor(){this.y1=0;this.y=0;}run(c,aA,aR){const r=this.y1+(c-this.y1)*aR;this.y1=c>r?c:r;this.y+=(this.y1-this.y)*aA;return this.y;}z(){if(this.y<1e-9)this.y=0;if(this.y1<1e-9)this.y1=0;}}
/* 소프트 니 초과량 (dB) */
function fzOver(x,T,W){const d=x-T;if(2*d<-W)return 0;if(W>0&&2*Math.abs(d)<=W){const q=d+W/2;return q*q/(2*W);}return d;}
Object.assign(FXM,{
 /* 컴프레서
  앞먹임: GR = -(1-1/R)*over(입력 레벨)
  되먹임: 직전 출력 레벨을 보고 GR = -(R-1)*over(출력 레벨). 고리가 진동하지 않게 공격 계수를 1.6/R 아래로 묶는다
  옵토: 목표 감소량을 빠른 몫(60%, 해제 약 rel)과 느린 몫(40%, 공격 0.8초, 해제 rel*25)으로 나눠 두 단계 해제
  색: FET·트랜스 고조파를 감소량에 비례해 조금 더한다
  사이드체인(p.sc>0이고 두 번째 입력이 있을 때): 검출만 외부 신호로 하고, 되먹임 회로도 이때는 앞먹임으로 계산한다(외부 신호에는 되먹임 고리가 없으므로) */
 cmp:class{constructor(){this.p={model:0,th:-20,ratio:4,atk:5,rel:120,mk:0,knee:-1,schp:0,mix:1,sc:0};this.gs=new FzGS();this.g=0;this.g2=0;this.ms=0;this.yl=0;this.sl=new FzBQ();this.sr=new FzBQ();this.dl=new FzOP().set(8);this.dr=new FzOP().set(8);this.gr=0;}
  run(iL,iR,L,R,n){const p=this.p,M=FZ_CM[p.model|0]||FZ_CM[0],S=p.sc>0&&this.sc&&this.sc.length?this.sc:null,sL=S?S[0]:null,sR=S?(S[1]||S[0]):null,fbk=M[0]===1&&!S,rms=M[1]===1,W=p.knee>=0?p.knee:M[2],col=M[3],opto=M[4]===1;const T=p.th,Rt=Math.max(1,p.ratio);
   let aA=fzK(Math.max(.01,p.atk)/1000),aR=fzK(Math.max(1,p.rel)/1000);if(fbk)aA=Math.min(aA,1.6/Math.max(1.6,Rt));const hp=p.schp>25;if(hp){this.sl.set('hp',p.schp,.707);this.sr.set('hp',p.schp,.707);}
   const kr=fzK(.01),mk=fzDb(p.mk||0),sl=fbk?Math.min(Rt-1,30):1-1/Rt,o1A=fzK(.8),o1R=fzK(Math.max(1,p.rel)*25/1000);let gmin=0;
   for(let i=0;i<n;i++){let a=iL[i],b=iR[i];let lv;
    if(fbk){lv=this.yl;}else{let sa=S?sL[i]:a,sb=S?sR[i]:b;if(hp){sa=this.sl.run(a);sb=this.sr.run(b);}if(rms){this.ms+=((sa*sa+sb*sb)*.5-this.ms)*kr;lv=10*Math.log10(this.ms+1e-12);}else lv=20*Math.log10(Math.max(Math.abs(sa),Math.abs(sb))+1e-9);}
    const tg=-sl*fzOver(lv,T,W);
    if(opto){const t1=tg*.6,t2=tg*.4;this.g=-this.gs.run(-t1,aA,aR);this.g2+=(t2-this.g2)*(t2<this.g2?o1A:o1R);}else this.g=-this.gs.run(-tg,aA,aR);
    const gd=this.g+this.g2;const gl=fzDb(gd);a*=gl;b*=gl;if(gd<gmin)gmin=gd;
    if(col>0){const c=col*Math.min(1,-gd/12);if(c>0){a=this.dl.hp(a+c*(.3*a*a-.12*a*a*a));b=this.dr.hp(b+c*(.3*b*b-.12*b*b*b));}}
    if(fbk){let sa=a,sb=b;if(hp){sa=this.sl.run(a);sb=this.sr.run(b);}if(rms){this.ms+=((sa*sa+sb*sb)*.5-this.ms)*kr;this.yl=10*Math.log10(this.ms+1e-12);}else{const pk=Math.max(Math.abs(sa),Math.abs(sb));this.ms=Math.max(pk,this.ms*(1-kr));this.yl=20*Math.log10(this.ms+1e-9);}}
    L[i]=a*mk;R[i]=b*mk;}
   this.gs.z();if(Math.abs(this.g2)<1e-9)this.g2=0;this.sl.z();this.sr.z();fzGR(this,gmin);}},
 /* 룩어헤드 리미터
  목표 게인 min(1, 천장/|x|) -> 룩어헤드 창 슬라이딩 최소(단조 덱) -> 해제 평활 -> 같은 길이 상자 평균
  상자 평균의 각 항이 지연된 표본의 목표 게인 이하이므로 지연된 출력이 천장을 넘지 않는다. 마지막에 안전 클립
  soft 1(adaptive limiter): 룩어헤드 5 ms, 해제가 감소량에 따라 길어지고 천장 근처를 부드럽게 휜다 (근사) */
 lim:class{constructor(){this.p={gain:0,ceil:-.3,rel:50,la:1.5,soft:0};this.N=SR*.012|0;this.dl=new FzD(this.N+4);this.dr=new FzD(this.N+4);this.qv=new Float64Array(this.N+4);this.qi=new Int32Array(this.N+4);this.qh=0;this.qt=0;this.t=0;this.s=1;this.box=new Float64Array(this.N+4);this.bs=0;this.bw=0;}
  run(iL,iR,L,R,n){const p=this.p,La=cl(Math.round(cl(p.la,.2,10)*SR/1000),8,this.N),gi=fzDb(p.gain||0),c=fzDb(Math.min(0,p.ceil)),soft=p.soft>0;const kr=fzK(Math.max(1,p.rel)/1000*(soft?1.5:1)),Q=this.qv.length;let gmin=1;if(La!==this.la){this.la=La;this.box.fill(this.s,0,La);this.bs=this.s*La;this.bw=0;}
   for(let i=0;i<n;i++){const a=iL[i]*gi,b=iR[i]*gi;this.dl.push(a);this.dr.push(b);const pk=Math.max(Math.abs(a),Math.abs(b));let gt=pk>c?c/pk:1;if(soft&&pk>c*.7){gt=Math.min(gt,1/(1+.3*(pk/c-.7)));}
    /* 슬라이딩 최소 (창 길이 La+1) */const t=this.t++;while(this.qt!==this.qh&&this.qv[(this.qt-1+Q)%Q]>=gt)this.qt=(this.qt-1+Q)%Q;this.qv[this.qt]=gt;this.qi[this.qt]=t;this.qt=(this.qt+1)%Q;while(this.qi[this.qh]<t-La)this.qh=(this.qh+1)%Q;const m=this.qv[this.qh];
    this.s=m<this.s?m:this.s+(m-this.s)*(soft?kr*(.3+.7*this.s):kr);
    /* 상자 평균 */this.bs+=this.s-this.box[this.bw];this.box[this.bw]=this.s;this.bw=(this.bw+1)%La;if(this.bw===0){let q=0;for(let k=0;k<La;k++)q+=this.box[k];this.bs=q;}
    const g=Math.min(1,this.bs/La);if(g<gmin)gmin=g;let ya=this.dl.tap(La)*g,yb=this.dr.tap(La)*g;if(ya>c)ya=c;else if(ya<-c)ya=-c;if(yb>c)yb=c;else if(yb<-c)yb=-c;L[i]=ya;R[i]=yb;}
   fzGR(this,20*Math.log10(gmin));}},
 /* 멀티밴드: 200/1200/6000 Hz LR4 나무 분할 + 전역통과 보정(합이 평탄), 대역마다 앞먹임 컴프(피크, 니 4 dB) */
 mband:class{constructor(){this.p={th:-24,ratio:3,g0:0,g1:0,g2:0,g3:0,atk:10,rel:150};this.C=[0,1].map(()=>({x1:new FzLR4().set(1200),x0:new FzLR4().set(200),x2:new FzLR4().set(6000),a6:[new FzBQ().set('ap',6000,.7071),new FzBQ().set('ap',6000,.7071)],a2:[new FzBQ().set('ap',200,.7071),new FzBQ().set('ap',200,.7071)]}));this.g=new Float64Array(4);this.gs=[0,1,2,3].map(()=>new FzGS());this.b=[new Float64Array(4),new Float64Array(4)];}
  run(iL,iR,L,R,n){const p=this.p,sl=1-1/Math.max(1,p.ratio),aA=fzK(Math.max(.1,p.atk)/1000),aR=fzK(Math.max(5,p.rel)/1000),bg=[fzDb(p.g0||0),fzDb(p.g1||0),fzDb(p.g2||0),fzDb(p.g3||0)];let gmin=0;
   for(let i=0;i<n;i++){for(let c=0;c<2;c++){const C=this.C[c],B=this.b[c];C.x1.run(c?iR[i]:iL[i]);C.x0.run(C.x1.lo);C.x2.run(C.x1.hi);B[0]=C.a6[0].run(C.x0.lo);B[1]=C.a6[1].run(C.x0.hi);B[2]=C.a2[0].run(C.x2.lo);B[3]=C.a2[1].run(C.x2.hi);}
    let ol=0,or=0;for(let k=0;k<4;k++){const lv=20*Math.log10(Math.max(Math.abs(this.b[0][k]),Math.abs(this.b[1][k]))+1e-9);const tg=-sl*fzOver(lv,p.th,4);this.g[k]=-this.gs[k].run(-tg,aA,aR);if(this.g[k]<gmin)gmin=this.g[k];const gl=fzDb(this.g[k])*bg[k];ol+=this.b[0][k]*gl;or+=this.b[1][k]*gl;}
    L[i]=ol;R[i]=or;}
   for(const C of this.C){for(const f of[C.x1,C.x0,C.x2])for(const q of[f.l1,f.l2,f.h1,f.h2])q.z();}fzGR(this,gmin);}},
 /* 디에서: LR4로 freq 위를 떼어 그 대역 피크가 문턱을 넘으면 그 대역만 20:1로 줄인다. mon 1 = 줄어든 치찰음 대역만 듣기 */
 dess:class{constructor(){this.p={freq:6500,th:-30,mon:0};this.x=[new FzLR4(),new FzLR4()];this.g=0;this.f=0;this.gs=new FzGS();}
  run(iL,iR,L,R,n){const p=this.p;if(p.freq!==this.f){this.f=p.freq;this.x[0].set(p.freq);this.x[1].set(p.freq);}const aA=fzK(.0005),aR=fzK(.04),mon=p.mon>0;let gmin=0;
   for(let i=0;i<n;i++){this.x[0].run(iL[i]);this.x[1].run(iR[i]);const h0=this.x[0].hi,h1=this.x[1].hi;const lv=20*Math.log10(Math.max(Math.abs(h0),Math.abs(h1))+1e-9);const tg=-.95*fzOver(lv,p.th,2);this.g=-this.gs.run(-tg,aA,aR);if(this.g<gmin)gmin=this.g;const gl=fzDb(this.g);
    L[i]=(mon?0:this.x[0].lo)+h0*gl;R[i]=(mon?0:this.x[1].lo)+h1*gl;}fzGR(this,gmin);}}
});
