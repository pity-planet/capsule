/* ===== 리버브: FDN 홀·룸, Dattorro 플레이트, 스프링, 시머 =====
 verb 모드: alg 0 = FDN(8줄), alg 1 = Dattorro 플레이트. 출력은 젖은 소리만 (섞기는 fx.js makeFx가 한다)
 spring 모드: 분산 전역통과 사슬 스프링 */
/* 쇼트로더 전역통과 확산기 */
class FzAP{constructor(n){this.d=new FzD(n);}run(x,len,g){const z=this.d.her(len);const w=x-g*z;this.d.push(w);return z+g*w;}}
/* 2그레인 피치 시프터 (시머용, 모노). 지연 두 개를 반 주기 어긋나게 읽고 사인 창으로 섞는다 */
class FzPS{constructor(){this.d=new FzD(SR*.25|0);this.ph=0;}run(x,ratio,W){this.d.push(x);this.ph+=(1-ratio)/W;this.ph-=Math.floor(this.ph);const p1=this.ph,p2=(p1+.5)%1;
 return this.d.lin(p1*W+2)*sn(p1*.5)+this.d.lin(p2*W+2)*sn(p2*.5);}}
/* FDN 지연 길이(ms, size=1 기준). 서로 공약수가 적도록 고른 값 */
const FZ_FDN=[37.3,42.7,49.1,53.9,61.7,67.3,73.9,81.1];
const FZ_DIL=[4.77,3.59,12.73,9.31],FZ_DIR=[5.13,3.87,11.91,8.79];
const FZ_ERL=[7.1,11.9,17.3,23.1,29.7,37.3],FZ_ERR=[8.3,13.1,19.7,25.3,31.1,41.9];
/* Dattorro 표(29761 Hz 기준 샘플). J. Dattorro, "Effect Design Part 1: Reverberator and Other Filters", JAES 45(9), 1997 */
const FZ_DT={id:[142,107,379,277],tl:[672,4453,1800,3720],tr:[908,4217,2656,3163],
 oL:[[4,266,1],[4,2974,1],[5,1913,-1],[6,1996,1],[1,1990,-1],[2,187,-1],[3,1066,-1]],/* [버퍼, 위치, 부호] 버퍼 번호: 1 L지연4453, 2 L전역1800, 3 L지연3720, 4 R지연4217, 5 R전역2656, 6 R지연3163 */
 oR:[[1,353,1],[1,3627,1],[2,1228,-1],[3,2673,1],[4,2111,-1],[5,335,-1],[6,121,-1]]};
Object.assign(FXM,{
 verb:class{constructor(){this.p={alg:0,size:.6,decay:2.5,damp:.35,pre:.01,diff:.7,mod:.2,er:.2,lo:1,wid:1,freeze:0,shim:0,lite:0,hc:20000,lc:20,mix:1};
   this.pdL=new FzD(SR*.32|0);this.pdR=new FzD(SR*.32|0);this.mx=SR/1000*1.75;
   this.fdn=FZ_FDN.map(ms=>new FzD(Math.ceil(ms*this.mx)+64));this.o=new Float64Array(8);this.y=new Float64Array(8);this.ab=new Float64Array(8);this.lw=new Float64Array(8);
   this.lfo=FZ_FDN.map((_,i)=>new FzLFO(i/8));this.lr=FZ_FDN.map((_,i)=>.21+i*.093);
   this.dl=FZ_DIL.map(ms=>new FzAP(Math.ceil(ms*SR/1000*1.4)+8));this.dr=FZ_DIR.map(ms=>new FzAP(Math.ceil(ms*SR/1000*1.4)+8));
   this.erl=new FzOP(),this.err=new FzOP();this.hl=new FzSVF();this.hr=new FzSVF();this.cl_=new FzOP();this.cr_=new FzOP();this.ps=new FzPS();this.shf=new FzOP();this.shv=0;this.pl=null;this.c=0;}
  /* Dattorro 플레이트 구조는 처음 쓸 때 만든다 */
  mkPlate(){const r=SR/29761,R=r*1.6;const D=FZ_DT;this.pl={r,id:D.id.map(l=>new FzAP(Math.ceil(l*r)+8)),a1L:new FzAP(Math.ceil((672+40)*R)),d1L:new FzD(Math.ceil(4453*R)+8),a2L:new FzAP(Math.ceil(1800*R)+8),d2L:new FzD(Math.ceil(3720*R)+8),
   a1R:new FzAP(Math.ceil((908+40)*R)),d1R:new FzD(Math.ceil(4217*R)+8),a2R:new FzAP(Math.ceil(2656*R)+8),d2R:new FzD(Math.ceil(3163*R)+8),bw:0,dmL:0,dmR:0,fbL:0,fbR:0,lf:new FzLFO(0)};}
  run(iL,iR,L,R,n){const p=this.p;(p.alg|0)===1?this.plate(iL,iR,L,R,n):this.hall(iL,iR,L,R,n);this.post(L,R,n);}
  /* 공통 후처리: 시머 되먹임용 신호, 저역·고역 자르기, 폭 */
  post(L,R,n){const p=this.p,hc=p.hc<19000;if(hc){this.hl.set(p.hc,.707);this.hr.set(p.hc,.707);}const lc=p.lc>21;if(lc){this.cl_.set(p.lc);this.cr_.set(p.lc);}const wd=p.wid==null?1:p.wid;
   for(let i=0;i<n;i++){let a=L[i],b=R[i];if(hc){a=this.hl.run(a);b=this.hr.run(b);}if(lc){a=this.cl_.hp(a);b=this.cr_.hp(b);}const m=(a+b)*.5,s=(a-b)*.5*wd;L[i]=m+s;R[i]=m-s;}
   if(hc){this.hl.z();this.hr.z();}}
  /* FDN 홀: Jot & Chaigne, "Digital delay networks for designing artificial reverberators", AES 90th 1991
   - 아다마르 8x8 되먹임 행렬, 줄마다 느린 무작위 변조(Hermite 보간)
   - 줄마다 Jot 흡수 필터(1차 저역통과)로 대역별 잔향 시간: 중역 = decay, 고역 = decay*(1-0.94*damp), 저역 = decay*lo (250 Hz 1차 분할, 근사) */
  hall(iL,iR,L,R,n){const p=this.p,N=8,sc=.25+cl(p.size,0,1)*1.35,fr=p.freeze>0,dec=Math.max(.1,p.decay);const ln=[],gm=[],ga=[],gl=[];
   const hf=1-.94*cl(p.damp,0,.98),lo=cl(p.lo==null?1:p.lo,.1,3);
   for(let j=0;j<N;j++){ln[j]=FZ_FDN[j]*SR/1000*sc;const m=fr?1:fzT60(ln[j],dec),h=fr?1:fzT60(ln[j],dec*hf),l=fr?1:Math.min(.9999,fzT60(ln[j],dec*lo));gm[j]=m;ga[j]=(m-h)/(m+h);gl[j]=l/m-1;}
   if(!this.lk){this.lk=new FzOP().set(250);this.lks=new Float64Array(8);}const lkG=this.lk.G,LS=this.lks;
   const md=cl(p.mod,0,1)*14*SR/48000,dg=cl(p.diff==null?.7:p.diff,0,1)*.72,erg=cl(p.er,0,1)*.55,pre=Math.max(0,p.pre*SR),dsc=.4+.6*Math.sqrt(sc);const sh=cl(p.shim||0,0,1);this.erl.set(5500);this.err.set(5500);this.shf.set(7000);
   const O=this.o,Y=this.y,AB=this.ab,F=this.fdn;const DLn=FZ_DIL.map(v=>v*SR/1000*dsc),DRn=FZ_DIR.map(v=>v*SR/1000*dsc);
   for(let i=0;i<n;i++){const xl=fr?0:iL[i],xr=fr?0:iR[i];this.pdL.push(xl);this.pdR.push(xr);let ul=this.pdL.lin(pre),ur=this.pdR.lin(pre);
    if(sh>0){const s=this.shf.lp(this.ps.run(this.shv,2,.07*SR))*sh*.55;ul+=s;ur+=s;}
    for(let k=0;k<4;k++){const a=this.dl[k],b=this.dr[k];ul=a.run(ul,DLn[k],dg);ur=b.run(ur,DRn[k],dg);}
    if((i&7)===0||!this.mv){const mv=this.mv||(this.mv=new Float64Array(8));for(let j=0;j<N;j++){this.lfo[j].tick(this.lr[j]*8);mv[j]=md>0?(this.lfo[j].sin()*.7+this.lfo[j].rnd()*.3)*md:0;}}/* 느린 변조라 8표본마다 갱신 */
    for(let j=0;j<N;j++)O[j]=F[j].her(ln[j]+this.mv[j]+2);
    /* 아다마르 변환(고속), 1/sqrt(8) 정규화 */
    for(let j=0;j<N;j++)Y[j]=O[j];
    for(let h=1;h<N;h<<=1)for(let a=0;a<N;a+=h<<1)for(let b=a;b<a+h;b++){const u=Y[b],v=Y[b+h];Y[b]=u+v;Y[b+h]=u-v;}
    let ol=0,or=0;
    for(let j=0;j<N;j++){let y=Y[j]*.35355339;/* Jot 흡수 */AB[j]=gm[j]*(1-ga[j])*y+ga[j]*AB[j];y=AB[j];
     if(gl[j]!==0){const v=(y-LS[j])*lkG,lp=v+LS[j];LS[j]=lp+v;y+=gl[j]*lp;}
     F[j].push((j&1?ur:ul)+y+FZ_TINY);ol+=(j&2?-O[j]:O[j]);or+=(j&4?-O[j]:O[j])*((j&1)?1:-1);}
    let el=0,erv=0;if(erg>0){for(let q=0;q<6;q++){const gq=Math.pow(.82,q)*(q&1?-1:1);el+=this.pdL.lin(pre+FZ_ERL[q]*SR/1000*sc)*gq;erv+=this.pdR.lin(pre+FZ_ERR[q]*SR/1000*sc)*gq;}el=this.erl.lp(el)*erg;erv=this.err.lp(erv)*erg;}
    ol=ol*.15+el;or=or*.15+erv;this.shm(ol,or);L[i]=ol;R[i]=or;}
   fzZ(AB);fzZ(LS);}
  /* Dattorro 플레이트 (그림 1 그대로, 29761 Hz 표를 SR에 맞춰 늘림)
   decay 파라미터(초)는 한 바퀴(4번 감쇠 곱)를 기준으로 RT60에 맞춘 근사: g = 10^(-0.75*T/RT60) */
  plate(iL,iR,L,R,n){if(!this.pl)this.mkPlate();const P=this.pl,p=this.p,D=FZ_DT,fr=p.freeze>0;const sz=.55+cl(p.size,0,1)*1.05,r=P.r,R_=r*sz;
   const T=(672+4453+1800+3720+908+4217+2656+3163)*R_/SR;const dec=fr?1:Math.min(.9995,Math.pow(10,-.75*T/Math.max(.1,p.decay)));const dd2=cl(dec+.15,.25,.5);
   const dmp=fr?0:cl(p.damp,0,.95)*.85,bw=.9995-cl(p.damp,0,.95)*.25,dg=cl(p.diff==null?.7:p.diff,0,1);const ex=cl(p.mod,0,1)*16*R_,pre=Math.max(0,p.pre*SR);
   const tl=D.tl.map(x=>x*R_),tr=D.tr.map(x=>x*R_),oL=D.oL.map(q=>[q[0],q[1]*R_,q[2]]),oR=D.oR.map(q=>[q[0],q[1]*R_,q[2]]);const sh=cl(p.shim||0,0,1);this.shf.set(7000);
   const B=[null,P.d1L,P.a2L.d,P.d2L,P.d1R,P.a2R.d,P.d2R];const erg=cl(p.er,0,1)*.5;this.erl.set(6000);this.err.set(6000);
   for(let i=0;i<n;i++){const x=fr?0:(iL[i]+iR[i])*.5;this.pdL.push(x);let u=this.pdL.lin(pre);if(sh>0)u+=this.shf.lp(this.ps.run(this.shv,2,.07*SR))*sh*.5;
    P.bw+=bw*(u-P.bw);u=P.bw;
    u=P.id[0].run(u,D.id[0]*r,.75*dg);u=P.id[1].run(u,D.id[1]*r,.75*dg);u=P.id[2].run(u,D.id[2]*r,.625*dg);u=P.id[3].run(u,D.id[3]*r,.625*dg);
    P.lf.tick(1);const m1=ex*P.lf.sin(),m2=ex*sn(P.lf.ph+.25);
    /* 왼쪽 탱크 */
    let a=u+dec*P.fbR;a=P.a1L.run(a,tl[0]+ex+m1+2,-.7);P.d1L.push(a);a=P.d1L.her(tl[1]);P.dmL+=(1-dmp)*(a-P.dmL);a=P.dmL*dec;a=P.a2L.run(a,tl[2],dd2);P.d2L.push(a);
    /* 오른쪽 탱크 */
    let b=u+dec*P.fbL;b=P.a1R.run(b,tr[0]+ex+m2+2,-.7);P.d1R.push(b);b=P.d1R.her(tr[1]);P.dmR+=(1-dmp)*(b-P.dmR);b=P.dmR*dec;b=P.a2R.run(b,tr[2],dd2);P.d2R.push(b);
    P.fbL=P.d2L.her(tl[3])+FZ_TINY;P.fbR=P.d2R.her(tr[3])+FZ_TINY;
    let ol=0,or=0;for(let k=0;k<7;k++){ol+=B[oL[k][0]].lin(oL[k][1])*oL[k][2];or+=B[oR[k][0]].lin(oR[k][1])*oR[k][2];}
    let el=0,erv=0;if(erg>0){for(let q=0;q<4;q++){const gq=Math.pow(.8,q)*(q&1?-1:1);el+=this.pdL.lin(pre+FZ_ERL[q]*SR/1000*sz)*gq;erv+=this.pdL.lin(pre+FZ_ERR[q]*SR/1000*sz)*gq;}el=this.erl.lp(el)*erg;erv=this.err.lp(erv)*erg;}
    ol=ol*.6+el;or=or*.6+erv;this.shm(ol,or);L[i]=ol;R[i]=or;}}
  /* 시머 되먹임 크기 자동 조절: 젖은 소리 rms가 커질수록 되먹임을 줄여 폭주를 막는다 */
  shm(a,b){const m=(a+b)*.5;this.sev=(this.sev||0)+(m*m-(this.sev||0))*.0005;this.shv=m/(1+this.sev*40);}},
 /* 스프링 리버브
  V. Välimäki, J. Parker, J. Abel, "Parametric spring reverberation effect", JAES 58(7/8), 2010
  J. Parker, "Efficient dispersion generation structures for spring reverb emulation", EURASIP JASP 2011
  - 늘인(stretched) 1차 전역통과 A(z)=(a+z^-K)/(1+a z^-K)를 60단 이어 fc(약 4.3 kHz) 아래에 처프를 만든다. K = SR/(2fc)
  - 그 사슬을 되먹임 고리 안에 두어 왕복할 때마다 더 퍼진다. 고리 안 저역통과로 fc 위 영상 성분 제거
  - 고역 처프(늘이지 않은 전역통과 사슬)를 따로 약하게 더한다
  - 스프링 2줄(L/R) 길이는 Accutronics 4형 탱크의 지연(수십 ms)을 참고한 근사값 */
 spring:class{constructor(){this.p={decay:2,tone:.5,drip:.5,dwell:.3,mix:1};const fc=4300;this.K=Math.max(2,Math.round(SR/(2*fc)));this.M=60;
   this.S=[0,1].map(c=>({X:new Float64Array(this.M*this.K),Y:new Float64Array(this.M*this.K),pt:0,dl:new FzD(SR*.1|0),T:(c?.0413:.0347)*SR,l1:new FzSVF(),l2:new FzSVF(),st:0,
    hx:new Float64Array(24),hy:new Float64Array(24),hd:new FzD(SR*.05|0),hs:0,lf:new FzLFO(c*.5)}));this.hp=new FzOP().set(180);this.ohl=new FzOP().set(90);this.ohr=new FzOP().set(90);this.pk=0;}
  run(iL,iR,L,R,n){const p=this.p,K=this.K,M=this.M,dr=cl(p.drip,0,1),a=.5+dr*.22,tn=cl(p.tone,0,1),dw=cl(p.dwell==null?.3:p.dwell,0,1);
   const gdc=K*(1-a)/(1+a)*M;const fl=2600+tn*2200;
   for(const s of this.S){const Le=2*s.T+gdc*1.2;s.g=Math.min(.995,fzT60(Le,Math.max(.2,p.decay)));s.l1.set(fl,.7071);s.l2.set(fl,.7071);s.hg=fzT60(s.T*.5+40,Math.max(.1,p.decay*.35));}
   const pre=1+dw*5,hl=.04+tn*.12;
   for(let i=0;i<n;i++){let x=this.hp.hp((iL[i]+iR[i])*.5);x=th(x*pre)/Math.sqrt(pre);/* dwell: 구동 코일 포화 */
    for(let c=0;c<2;c++){const s=this.S[c];let u=x+s.st*s.g;const X=s.X,Y=s.Y,pt=s.pt;
     for(let j=0,o=0;j<M;j++,o+=K){const q=o+pt;const y=a*u+X[q]-a*Y[q];X[q]=u;Y[q]=y;u=y;}
     s.pt=(pt+1)%K;s.lf.tick(.7+c*.23);s.dl.push(u);const md=s.lf.rnd()*1.5;const ot=s.dl.lin(s.T+md+2);let d=s.dl.lin(2*s.T+md+2);d=s.l2.run(s.l1.run(d));s.st=d+FZ_TINY;
     /* 고역 처프 */let h=x*hl+s.hs*s.hg;for(let j=0;j<24;j++){const y=-.6*h+s.hx[j]+.6*s.hy[j];s.hx[j]=h;s.hy[j]=y;h=y;}s.hd.push(h);s.hs=s.hd.lin(s.T*.5)+FZ_TINY;h=s.hd.lin(s.T*.25);
     const o=ot*.6+h*.5;if(c)R[i]=this.ohr.hp(o);else L[i]=this.ohl.hp(o);}}
   for(const s of this.S){s.l1.z();s.l2.z();}}}
});
