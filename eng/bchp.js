/* ===================== 칩·로파이 드럼 (bchp): 초기 PCM 드럼 머신 방식 =====================
   초기 디지털 드럼 머신은 소리마다 짧은 PCM을 ROM에 두고, 소리마다 클록을 바꿔 음높이를 바꿨다(보간 없음, 영차 유지 DAC).
   - lm-1 · dmx 방식: 8비트 압신(μ-law, AM6070류 압신 DAC). 작은 소리의 잡음이 적고 큰 소리는 거칠다
   - sp-12 방식: 12비트 선형, 26.04kHz, 출력에 아날로그 저역 필터
   - chip: 4비트 선형, 낮은 클록, 1비트 LFSR 잡음(가정용 게임기 음원 방식)
   - 튠은 클록을 바꾼다(그래서 음높이와 함께 길이·대역이 같이 움직인다). 패드마다 튠·감쇠·레벨·팬
   - 출력: 클록에 맞춘 재구성 저역 필터(기계별) → 드라이브 → tone 필터
   근사: ROM 소리 자체는 합성(실기 샘플 아님). 기계별 클록(lm-1 약 28kHz, dmx 약 25kHz)과 재구성 필터 차단 주파수는 공개 자료가 엇갈려 근사.
        감쇠 노브는 SP-12의 디케이처럼 끝을 줄이는 방식으로 모든 기계에 둠 */
/* [이름, 클록Hz, 비트, 압신(1=μ-law), 재구성 필터Hz] */
const BCM=[['lm-1',28000,8,1,9500],['dmx',25000,8,1,8500],['chip',15700,4,0,0],['sp-12',26040,12,0,12500]];
const BCX={};
function bcMu(x,b){/* μ-law 8비트 부호화 → 복호 */const mu=255,s=Math.sign(x),y=Math.log(1+mu*Math.min(1,Math.abs(x)))/Math.log(1+mu);const q=Math.round(y*127)/127;return s*(Math.pow(1+mu,q)-1)/mu;}
function bcRom(mi){if(BCX[mi])return BCX[mi];const[nm,fs,bits,mu]=BCM[mi];const chip=mi===2;let lf=1;const nz=()=>{if(chip){const b=(lf^(lf>>1))&1;lf=(lf>>1)|(b<<14);return(lf&1)?1:-1;}return Math.random()*2-1;};
 const sq=ph=>ph-Math.floor(ph)<.5?1:-1;const S=x=>chip?sq(x):Math.sin(2*Math.PI*x);
 const mk=(len,fn)=>{const n=Math.floor(len*fs),d=new Float32Array(n);const st={p:0,p2:0,l:0,h:0,b1:0,b2:0};for(let i=0;i<n;i++)d[i]=fn(i/fs,st);let m=0;for(const x of d)m=Math.max(m,Math.abs(x));
  const q=Math.pow(2,bits-1)-1;for(let i=0;i<n;i++){let x=d[i]/(m||1)*.95;x=mu?bcMu(x):Math.round(x*q)/q;d[i]=x;}return d;};
 const bp=(st,x,f,q)=>{const g=Math.tan(Math.PI*f/fs),k=1/q;const v1=(st.b1+g*(x-st.b2))/(1+g*(g+k));const v2=st.b2+g*v1;st.b1=2*v1-st.b1;st.b2=2*v2-st.b2;return{bp:v1,lp:v2,hp:x-k*v1-v2};};
 const metal=(t,st)=>{let s=0;for(const f of [205,304,370,523,540,800]){s+=sq(f*t*(chip?1:1.0));}return s/6;};
 const R=[mk(.45,(t,st)=>{st.p+=(48+130*Math.exp(-t/.035))/fs;return S(st.p)*Math.exp(-t/.16)+(t<.004?nz()*.4:0);}),
  mk(.9,(t,st)=>{st.p+=(42+60*Math.exp(-t/.06))/fs;return S(st.p)*Math.exp(-t/.4);}),
  mk(.28,(t,st)=>{st.p+=190/fs;st.p2+=330/fs;return (S(st.p)*.5+S(st.p2)*.3)*Math.exp(-t/.05)+bp(st,nz(),3500,.7).hp*Math.exp(-t/.09)*.8;}),
  mk(.06,(t,st)=>{st.p+=1700/fs;st.p2+=480/fs;return (S(st.p)*.6+sq(st.p2)*.4)*Math.exp(-t/.012);}),
  mk(.3,(t,st)=>{const b=t<.03?Math.exp(-((t%.01)/.003)):Math.exp(-(t-.03)/.08)*.7;return bp(st,nz(),1200,1.5).bp*b*2;}),
  mk(.08,(t,st)=>bp(st,chip?nz():metal(t)+nz()*.5,8000,.8).hp*Math.exp(-t/.02)),
  mk(.5,(t,st)=>bp(st,chip?nz():metal(t)+nz()*.5,7500,.8).hp*Math.exp(-t/.18)),
  mk(1.2,(t,st)=>bp(st,chip?nz():metal(t)*1.3+nz()*.3,4500,.6).hp*Math.exp(-t/.5)),
  ...[95,130,175].map(f=>mk(.4,(t,st)=>{st.p+=f*(1+.5*Math.exp(-t/.05))/fs;return S(st.p)*Math.exp(-t/.14);})),
  mk(.3,(t,st)=>{st.p+=545/fs;st.p2+=815/fs;return bp(st,sq(st.p)+sq(st.p2),900,3).bp*Math.exp(-t/.08)*2;}),
  mk(.06,(t,st)=>{st.p+=2500/fs;return S(st.p)*Math.exp(-t/.015);}),
  mk(.12,(t,st)=>bp(st,nz(),6000,1).hp*Math.min(1,t/.012)*Math.exp(-t/.03)),
  mk(.25,(t,st)=>{st.p+=340*(1+.2*Math.exp(-t/.01))/fs;return S(st.p)*Math.exp(-t/.07);}),
  mk(.25,(t,st)=>{st.p+=(150+2000*Math.exp(-t/.02))/fs;return S(st.p)*Math.exp(-t/.06);})];
 BCX[mi]=R;return R;}
function bchpI(v,p,S){const mi=cl(p.kit|0,0,3),pad=((v.n-36)%16+16)%16;const R=bcRom(mi),d=R[pad];v.pad=pad;v.mi=mi;v.z=new ZohCh();v.z.start(d,0,d.length,-1);
 const fs=BCM[mi][1];v.inc=fs*Math.pow(2,((p.tune||0)+(p['t'+pad]||0))/12)*ISR;const dm=(p.dec??1)*(p['d'+pad]??1);v.len=d.length/v.inc;v.fe=dm>=1?0:v.len*dm;v.t=0;
 v.g=(p['l'+pad]??1)*(v.ac?1.3:1);dkPan(v,p['n'+pad]||0);if(pad===5&&S.bcOH&&!S.bcOH.dead)S.bcOH.kill=1;if(pad===6)S.bcOH=v;}
function bchpR(v,p,k,S){v.t++;let y=v.z.run(v.inc,false);if(!v.z.on&&Math.abs(v.z.cy)<1e-7){v.dead=true;}
 if(v.fe>0){const g=1-v.t/v.fe;if(g<=0){v.dead=true;return 0;}y*=g;}return y*v.g*vel(v)*.7;}
HOOK.bchp={post(S,p,k,L,R,n){const mi=cl(p.kit|0,0,3),rc=BCM[mi][4]*Math.pow(2,(p.tune||0)/12),dr=p.drv||0,tc=p.tone??16000;if(!S.bcF)S.bcF=[new SVF(),new SVF(),new SVF(),new SVF()];const F=S.bcF;const g1=gtan(rc),g2=gtan(tc);
 for(let i=0;i<n;i++){let a=L[i],b=R[i];if(rc>0&&rc<SR*.45){F[0].run(a,g1,1.3);F[1].run(b,g1,1.3);a=F[0].lp;b=F[1].lp;}
  if(dr>0){a=th(a*(1+dr*6))/(1+dr);b=th(b*(1+dr*6))/(1+dr);}if(tc<17000){F[2].run(a,g2,1.4);F[3].run(b,g2,1.4);a=F[2].lp;b=F[3].lp;}L[i]=a;R[i]=b;}}};
Object.assign(ENG,{bchp:[bchpI,bchpR,null,null]});POLY.bchp=24;
