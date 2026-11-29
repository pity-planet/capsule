/* ---------------- Access Virus B / TI (vir) ----------------
   기준: Access Virus 사용 설명서(Classic/B/C, manualslib 600104 34–35쪽), Virus TI 레퍼런스 매뉴얼, Sound On Sound "Access Virus Masterclass"
   - 클래식 발진기: SHAPE가 세 소스를 잇는다. 왼쪽 끝 = 웨이브(WAVE SEL로 사인, 삼각, 스펙트럴 웨이브 62개), 가운데 = 고정 톱니, 오른쪽 끝 = 펄스.
     웨이브와 펄스는 동시에 들리지 않는다. 펄스 폭은 50–100%
   - OSC2: 반음, 디튠, FM(목적지는 언제나 OSC2, 소스 OSC1 양의 삼각·삼각·웨이브·노이즈), SYNC(OSC2 ← OSC1), 필터 엔벨로프 → 피치·FM
   - OSC3(B 이후): 끔, OSC2 종속, 톱니, 펄스, 사인, 삼각. FM·싱크는 걸리지 않음. 서브(OSC1보다 1옥타브 아래, 사각/삼각), 노이즈, 링(OSC1 × OSC2)
   - OSC VOL: 왼쪽 절반은 음량, 오른쪽 절반은 포화 단 입력 이득(포화 뒤에서 보상)
   - 필터 두 개(각 2극: LP, HP, BP, BS). 라우팅 SER 4(2+2극 직렬), SER 6(필터1 4극 + 필터2 2극), PAR 4(병렬), SPLIT(병렬, 입력이 따로).
     포화는 라우팅과 무관하게 항상 필터1 뒤. FILTER BALANCE: 병렬은 포화(필터1)와 필터2 음량 비, 직렬은 왼쪽 끝 = 필터1/포화만, 가운데 = 직렬, 오른쪽으로 갈수록 필터2 입력에서 필터1/포화를 뺀다
   - ENV AMOUNT는 단극, 필터별 극성. 키 팔로 기준음 C1(노트 36)
   - TI: HyperSaw(톱니 1.0–9.0개, 소수 부분은 마지막 톱니를 크로스페이드, SPREAD 디튠, 톱니마다 1옥타브 아래 사각파 HyperSub), Analog 필터 1–4극(Moog식 래더, 포화)
   - 엔벨로프 ADSTR(서스테인 타임: 가운데 유지, 왼쪽 내려감, 오른쪽 올라감), LFO 3개, 유니슨(디튠, 팬 퍼짐)
   근사
   - 스펙트럴 웨이브 62개의 원래 데이터가 없어 배음 구성을 새로 정함. 포화 곡선 모양, 노브 값 → 시간·주파수 곡선, FM 깊이, HyperSaw 디튠 폭
   - 유니슨은 보이스 안에서 최대 4개(실기는 16개까지), SPLIT의 입력 배분(필터1 = OSC1·서브·링, 필터2 = OSC2·OSC3·노이즈)
   - 필터는 TPT SVF(공진 최대에서 자기 발진, 상태 포화로 진폭 제한), Analog 모드는 영지연 래더 */
/* 스펙트럴 웨이브 표: 64개 × 256표본, 배음 상한 2단(32, 8) */
const VRW=(()=>{const N=256,T=[];for(let w=0;w<64;w++){const lv=[];for(const H of [32,8]){const a=new Float32Array(N+1);let m=0;
  for(let i=0;i<N;i++){const x=i/N;let s=0;if(w===0)s=Math.sin(2*Math.PI*x);else if(w===1){for(let h=1;h<=H;h+=2)s+=((h-1)/2%2?-1:1)/(h*h)*Math.sin(2*Math.PI*h*x);}
   else{const r=rng(w*7717+3);const c=1+(w%8)*1.8,bw=1+Math.floor(w/8)*1.5;for(let h=1;h<=H;h++){const g=Math.exp(-Math.pow((h-c)/bw,2))+(h===1?.5:0)+(r()<.25?.3/h:0);s+=g*Math.sin(2*Math.PI*h*x+(w&1?h*.7:0));}}
   a[i]=s;m=Math.max(m,Math.abs(s));}for(let i=0;i<N;i++)a[i]/=m||1;a[N]=a[0];lv.push(a);}T.push(lv);}return T;})();
function vrWave(w,ph,f){const t=VRW[w&63][f*32>SR*.45?1:0];const x=ph*256,i=x|0;return t[i]+(t[i+1]-t[i])*(x-i);}
/* 클래식 발진기 한 표본: SHAPE 0–1(0.5 = 톱니) */
function vrOsc(sh,ws,pw,ph,dt,f){if(sh<=.5){const u=sh*2;const s=sawB(ph,dt);return u>=1?s:vrWave(ws,ph,f)*(1-u)+s*u;}const u=(sh-.5)*2;return sawB(ph,dt)*(1-u)+sqB(ph,dt,pw)*u;}
/* 자기 발진 SVF: 상태를 부드럽게 제한 */
class VSVF{constructor(){this.a=0;this.b=0;this.lp=0;this.bp=0;this.hp=0;}
 run(x,g,k){const v1=(this.a+g*(x-this.b))/(1+g*(g+k));const v2=this.b+g*v1;this.a=2*v1-this.a;this.b=2*v2-this.b;if(this.a>3||this.a<-3)this.a=3*th(this.a/3);if(this.b>3||this.b<-3)this.b=3*th(this.b/3);
  this.lp=v2;this.bp=v1;this.hp=x-k*v1-v2;return v2;}}
function vrF(f,m,x,g,k){f.run(x,g,k);return m===0?f.lp:m===1?f.hp:m===2?f.bp:f.lp+f.hp;}
const VRSAT=[x=>x,x=>x*(1-.15*x*x/(1+x*x)),x=>th(x),x=>x/Math.sqrt(1+x*x),x=>x>1?1:x<-1?-1:x,x=>{const y=x>1?1:x<-1?-1:x;return Math.round(y*32)/32;},x=>Math.sin(x*Math.PI/2),x=>Math.abs(x)*2-.6];
function vrU(){return{p1:Math.random(),p2:Math.random(),p3:Math.random(),ps:0,sb:1,hp:Float64Array.from({length:9},Math.random),hs:new Float64Array(9),hsg:new Float64Array(9).fill(1),
 a1:new VSVF(),a2:new VSVF(),b:new VSVF(),lad:new ZLad(),o1:0,rh:0,rc:0};}
function vrI(v,p,S){v.S=S;v.U=[];for(let i=0;i<4;i++)v.U.push(vrU());v.fe=new DEnv();v.ae=new DEnv();v.fe.on(1);v.ae.on(1);v.pc=v.tn;v.t=0;v.l3={ph:0};}
function vrRT(v){v.fe.on(0);v.ae.on(0);v.t=0;}
function vrRel(v){v.fe.off();v.ae.off();}
function vrR(v,p,k,S){
 v.pc=(p.port||0)>0?v.tn+k.vrPo*(v.pc-v.tn):v.tn;v.cn=v.pc;v.t++;
 const fe=v.fe.tick(k.vrFa,k.vrFd,k.vrFs,k.vrFr,k.vrFst),ae=v.ae.tick(k.vrAa,k.vrAd,k.vrAs,k.vrAr,k.vrAst);
 if(v.ae.st===0){v.dead=true;return 0;}
 /* LFO3: 보이스마다(페이드 인), 피치 */
 lfoAdv(v.l3,k.vrL3r);const fd=k.vrL3f>0?Math.min(1,v.t*ISR/k.vrL3f):1;const l3=Math.sin(2*Math.PI*v.l3.ph)*fd*(p.l3a||0)/127*2;
 const L1=S.vrl1,L2=S.vrl2;
 const nb=v.pc+(p.tune||0)+S.bend+l3;
 const n1=nb+(p.o1st||0)+L1*(p.l1o1||0)/64*6,n2=nb+(p.o2st||0)+(p.o2dt||0)/127*.5+L1*(p.l1o2||0)/64*6+fe*(p.e2p||0)/64*24;
 const sh1=(p.o1sh??64)/127,sh2=cl((p.o2sh??64)/127+L2*(p.l2sh||0)/64*.5,0,1);
 const pw1=cl(.5+(p.o1pw||0)/127*.5+L1*(p.l1pw||0)/64*.45,.5,.98),pw2=cl(.5+(p.o2pw||0)/127*.5+L1*(p.l1pw||0)/64*.45,.5,.98);
 const ws1=(p.o1ws|0)&63,ws2=(p.o2ws|0)&63,fmm=p.fmm|0,fma=cl(((p.fm||0)+fe*(p.e2fm||0)+L2*(p.l2fm||0))/127,0,1)*3;
 const hyp=(p.o1md|0)===1,den=cl(p.hden??5,1,9),nh=Math.ceil(den),hfr=den-Math.floor(den)||1,spr=(p.hspr??60)/127;
 const o3m=p.o3m|0,o3v=(p.o3v||0)/127,subv=(p.subv||0)/127,nzv=(p.nzv||0)/127,rgv=(p.ringv||0)/127;
 const bal=((p.bal||0)+64)/127*Math.PI/2,g1=Math.cos(bal)*1.4142,g2=Math.sin(bal)*1.4142;
 const ov=p.ovol||0,vin=ov<0?(64+ov)/64:1,sg=ov>0?1+ov/63*7:1;/* OSC VOL 오른쪽 절반 = 포화 이득 */
 const rout=p.rout|0,m1=p.f1m|0,m2=p.f2m|0,sat=p.sat|0,fb=(p.fbal||0)/64;
 /* 컷오프: 0–127 → 약 20Hz–20kHz, 키 팔로 기준음 C1(36) */
 const kt=(v.pc-36)/12*(p.kf??32)/64;
 const e1=((p.pol1|0)?-fe:fe)*(p.fenv||0)/127*8,e2=((p.pol2|0)?-fe:fe)*(p.fen2??p.fenv??0)/127*8;
 const c1=(p.cut??80)/127*10+kt+e1+L2*(p.l2c1||0)/64*3,c2=((p.cut??80)+(p.cut2||0))/127*10+kt+e2+L2*(p.l2c2||0)/64*3;
 const gA=gtan(20*Math.pow(2,c1)),gB=gtan(20*Math.pow(2,c2));
 const rq=r=>2*Math.pow(1-cl(r,0,127)/127,1.5)-.004;const k1=rq((p.res||0)+L1*(p.l1res||0)),k2=rq(p.res2??p.res??0);
 const ana=m1>=4,np=m1-3,kl=(p.res||0)/127*4.3;
 const nu=Math.max(1,Math.min(4,p.uni|0||1));let M=0,Sd=0;
 for(let ui=0;ui<nu;ui++){const u=v.U[ui];const sp=dUni(nu,ui);const dtn=sp*(p.udt??30)/127*.5;/* 유니슨 디튠 최대 ±50센트 */
  const f1=mtof(n1+dtn),f2b=mtof(n2+dtn),d1=f1*ISR;
  /* OSC1 */let o1;u.p1+=d1;let wrap=false;if(u.p1>=1){u.p1-=1;wrap=true;u.sb=-u.sb;}
  if(hyp){o1=0;let hs=0;for(let j=0;j<nh;j++){const o=nh>1?(j/(nh-1))*2-1:0;const fj=f1*(1+o*spr*.06*(j%2?1:.93)),dj=fj*ISR;let q=u.hp[j]+dj;let hw=false;if(q>=1){q-=1;hw=true;}u.hp[j]=q;
    let hq=u.hs[j]+dj*.5;if(hq>=1)hq-=1;u.hs[j]=hq;const gj=j===nh-1?hfr:1;o1+=sawB(q,dj)*gj;hs+=sqB(hq,dj*.5,.5)*gj;}o1/=Math.sqrt(den);o1+=hs/Math.sqrt(den)*(p.hsb||0)/127;}
  else o1=vrOsc(sh1,ws1,pw1,u.p1,d1,f1);
  /* OSC2: FM(소스 OSC1), SYNC */
  const fs=fmm===0?(1-4*Math.abs(u.p1-.5)+1)*.5:fmm===1?1-4*Math.abs(u.p1-.5):fmm===2?o1:Math.random()*2-1;
  const d2=f2b*ISR*(1+fma*fs);u.p2+=d2;if(u.p2>=1)u.p2-=Math.floor(u.p2);if(u.p2<0)u.p2+=1;if((p.sync|0)&&wrap)u.p2=u.p1*f2b/f1;
  const o2=vrOsc(sh2,ws2,pw2,u.p2,Math.abs(d2),f2b);
  /* OSC3, 서브, 노이즈, 링 */
  let o3=0;if(o3m&&o3v>0){const d3=o3m===1?d2:mtof(nb+(p.o3st||0)+(p.o3dt||0)/127*.5+dtn)*ISR;u.p3+=d3;if(u.p3>=1)u.p3-=Math.floor(u.p3);
   o3=o3m===1?vrOsc(sh2,ws2,pw2,u.p3,d3,d3*SR):o3m===2?sawB(u.p3,d3):o3m===3?sqB(u.p3,d3,.5):o3m===4?Math.sin(2*Math.PI*u.p3):1-4*Math.abs(u.p3-.5);}
  u.ps+=d1*.5;if(u.ps>=1)u.ps-=1;const sub=(p.subw|0)?1-4*Math.abs(u.ps-.5):sqB(u.ps,d1*.5,.5);
  let nz=Math.random()*2-1;const nc=(p.nzc||0)/64;u.rc+=(nz-u.rc)*(nc<0?Math.pow(10,nc*2):1);nz=nc<0?u.rc*(1-nc*2):nc>0?nz-u.rc*nc*.9:nz;u.rh=nz;
  const ring=o1*o2;
  const xa=(o1*g1+sub*subv+ring*rgv)*.5*vin,xb=(o2*g2+o3*o3v+nz*nzv*.7)*.5*vin;const x=xa+xb+tiny();
  /* 필터 */let y1,out;
  if(ana){u.lad.run(rout===3?xa:x,gA,kl,1.2);y1=u.lad.y[np-1]*(1+kl*.25);}
  else if(rout===1){const a=vrF(u.a1,m1,x,gA,k1);y1=vrF(u.a2,m1,a,gA,1.848);}
  else y1=vrF(u.a1,m1,rout===3?xa:x,gA,k1);
  const s=VRSAT[sat]?VRSAT[sat](y1*sg)/(sat?Math.sqrt(sg):sg):y1;/* 포화(필터1 뒤), 이득 보상 */
  if(rout<=1){if(fb<0)out=s+(vrF(u.b,m2,s,gB,k2)-s)*(1+fb);else out=vrF(u.b,m2,s*(1-fb)+x*fb,gB,k2);}
  else{const y2=vrF(u.b,m2,rout===3?xb:x,gB,k2);out=s*Math.min(1,1-fb)+y2*Math.min(1,1+fb);}
  const pan=sp*(p.upan??64)/127+L2*(p.l2pan||0)/64;M+=out;Sd+=out*pan;}
 const g=ae*(.5+.5*v.vel)*.42/Math.sqrt(nu);v.sd=(v.sd||0)+Sd*g*.7;return M*g;}
Object.assign(ENG,{vir:[vrI,vrR,vrRel,vrRT]});POLY.vir=12;
HOOK.vir={prep(S,p,k){const t=(x,a,b)=>dX(x,a,b);
  k.vrFa=dAi((p.fa||0)<=0?1e-4:t(p.fa,.001,20));k.vrFd=dEc(t(p.fd??60,.002,30));k.vrFs=(p.fs??64)/127;k.vrFr=dEc(t(p.fr??40,.002,30));
  k.vrAa=dAi((p.aa||0)<=0?1e-4:t(p.aa,.001,20));k.vrAd=dEc(t(p.ad??60,.002,30));k.vrAs=(p.as??127)/127;k.vrAr=dEc(t(p.ar??40,.002,30));
  /* 서스테인 타임: 0 유지, ±64에서 약 0.1초에 끝까지 */const st=x=>x?Math.sign(x)/(SR*dX(64-Math.abs(x),.1,60,64)):0;k.vrFst=st(p.fst||0);k.vrAst=st(p.ast||0);
  k.vrPo=Math.exp(-1/(t(p.port||0,.002,3)*SR));k.vrL1r=t(p.l1r??64,.03,40);k.vrL2r=t(p.l2r??64,.03,40);k.vrL3r=t(p.l3r??70,.03,40);k.vrL3f=(p.l3fd||0)>0?t(p.l3fd,.02,6):0;},
 post(S,p,k,L,R,n){dDC(S,L,R,n);},
 lfo(S,p,k){if(!S.vrA){S.vrA={ph:0};S.vrB={ph:0};}lfoAdv(S.vrA,k.vrL1r);lfoAdv(S.vrB,k.vrL2r);S.vrl1=lfoS(p.l1w|0,S.vrA);S.vrl2=lfoS(p.l2w|0,S.vrB);}};
