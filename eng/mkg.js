/* ---------------- Korg microKORG / MS2000 DSP (mkg) ----------------
   기준: Korg microKORG Owner's Manual(16–31쪽 신스 프로그램 편집)
   - 보이스: 최대 4음. VOICE ASSIGN Mono / Poly / Unison(4보이스를 한 음에, UNISON DETUNE 0–99센트). TRIGGER Single/Multi
   - PITCH: TRANSPOSE ±24반음, TUNE ±50센트, PORTAMENTO 0–127, VIBRATO INT(모듈레이션 휠 → LFO2 → 피치)
   - OSC1: Saw(CONTROL 1: 0 보통 톱니 → 127 한 옥타브 위 톱니, CONTROL 2: LFO1로 1의 변조 깊이)
           Square(1: 펄스 폭 50% → 0%(127이면 소리 없음), 2: LFO1 PWM)
           Triangle(1: 0 삼각 → 127 한 옥타브와 5도 위 높이의 파형, 2: LFO1)
           Sine(1: OSC2로 거는 크로스 모듈레이션 깊이, 2: LFO1로 크로스 모듈 깊이 변조)
           Vox Wave(사람 성대와 비슷한 파형, 음 높이가 바뀌어도 스펙트럼 유지, 1: 파형, 2: LFO1)
           DWGS(배음 가산 합성 파형 64종, 표 3-1 이름), Noise(발진기 안 LPF: 1 컷오프, 2 공진. 1 = 24에서 공진 음이 건반 음 높이와 같다)
   - OSC2: Saw, Square, Triangle. OSC MOD Off / Ring / Sync / RingSync. SEMITONE ±24, TUNE ±63(63 = 2옥타브, 48 = 1옥타브, 0 부근은 미세)
   - MIXER: OSC1, OSC2, NOISE(백색, 필터 없음) 레벨이 필터 입력
   - FILTER: -24dB LPF, -12dB LPF, -12dB BPF, -12dB HPF. CUTOFF, RESONANCE, FILTER EG INT ±63, KEY TRACK ±63
   - AMP: LEVEL, DISTORTION(정도는 믹서 레벨로 정해짐), EG1(필터)·EG2(앰프) ADSR, EG RESET
   - LFO1 Saw/Square1/Triangle/S&H, LFO2 Saw/Square2/Sine/S&H, KEY SYNC Off/Timbre/Voice
   - 가상 패치 4개: 소스 EG1, EG2, LFO1, LFO2, Velocity, KBD Track, Pitch Bend, Mod Wheel → 목적지 Pitch, OSC2 Tune, OSC1 Control 1, Noise Level, Cutoff, Amp, Pan, LFO2 Freq, 세기 ±63
   근사
   - DWGS 64종과 Vox Wave의 원래 파형 데이터는 공개되지 않아 이름에 맞춰 배음 구성을 새로 정함(Vox는 Rosenberg 성문 펄스, Endless는 셰퍼드 음)
   - 노브 값 → 시간·주파수 곡선, 크로스 모듈·패치 세기 범위, 필터 구조(-24dB는 영지연 래더, -12dB는 TPT SVF)와 공진 최대 동작(자기 발진 직전까지), 디스토션 곡선
   - 레이어(팀버 2), 보코더, 아르페지에이터, 이펙트는 엔진에 없음(모델의 기본 이펙트 체인으로 대신) */
const MKDN=['synsine1','synsine2','synsine3','synsine4','synsine5','synsine6','synsine7','synbass1','synbass2','synbass3','synbass4','synbass5','synbass6','synbass7',
 'synwave1','synwave2','synwave3','synwave4','synwave5','synwave6','synwave7','synwave8','synwave9','5thwave1','5thwave2','5thwave3','digi1','digi2','digi3','digi4','digi5','digi6','digi7','digi8',
 'endless','e.piano1','e.piano2','e.piano3','e.piano4','organ1','organ2','organ3','organ4','organ5','organ6','organ7','clav1','clav2','guitar1','guitar2','guitar3','bass1','bass2','bass3','bass4','bass5',
 'bell1','bell2','bell3','bell4','voice1','voice2','voice3','voice4'];
/* DWGS 배음 표(근사): 이름 갈래마다 배음 크기 규칙 */
function mkSpec(i){const A=new Float64Array(33);const r=rng(i*911+5);
 if(i<7){A[1]=1;A[i+2]=.45;A[2*(i+2)]=.15;}
 else if(i<14){const n=i-7;for(let h=1;h<=8+n*3;h++)A[h]=Math.pow(h,-(1.6-n*.12))*(h%2||n%2?1:.4);}
 else if(i<23){const n=i-14;for(let h=1;h<=32;h++)A[h]=(n%3===0?1/h:n%3===1?(h%2?1/h:0):1/(h*Math.sqrt(h)))*Math.exp(-h/(4+n*3));}
 else if(i<26){A[1]=1;A[3]=.7;A[6]=.35;A[9]=.2*(i-22);A[12]=.1;}
 else if(i<34){for(let h=1;h<=32;h++)if(r()<.35||h===1)A[h]=r()/Math.sqrt(h)+(h===1?.6:0);}
 else if(i===34){}/* endless: 따로 */
 else if(i<39){const n=i-35;A[1]=1;A[2]=.3;A[3]=.1;A[7+n]=.25;A[14+n*2]=.12;}
 else if(i<46){const D=[[8,8,8,0,0,0],[8,6,8,4,0,0],[6,8,8,8,6,0],[8,0,8,0,8,6],[4,8,6,8,6,8],[8,8,0,0,8,0],[0,8,8,8,8,8]][i-39];const H=[1,2,3,4,6,8];D.forEach((d,j)=>{if(d)A[H[j]]=Math.pow(10,(d-8)*3/20);});}
 else if(i<48){const w=i===46?.12:.2;for(let h=1;h<=32;h++)A[h]=Math.abs(Math.sin(Math.PI*h*w))/h*2;}
 else if(i<51){for(let h=1;h<=24;h++)A[h]=Math.abs(Math.sin(Math.PI*h*(.18+.08*(i-48))))/Math.pow(h,.8);}
 else if(i<56){const n=i-51;for(let h=1;h<=10+n*3;h++)A[h]=Math.pow(h,-1.2)*(h===1?1.4:1)*(n>2&&h%2===0?.5:1);}
 else if(i<60){A[1]=1;[4,7,10,13,17].forEach((h,j)=>A[Math.min(32,h+(i-56))]=.6/(j+1));}
 else{const V=[[730,1090,2440],[530,1840,2480],[270,2290,3010],[570,840,2410]][i-60];for(let h=1;h<=32;h++){const hz=h*130;let g=0;V.forEach((F,j)=>g+=Math.exp(-Math.pow((hz-F)/(100+j*50),2))*[1,.6,.35][j]);A[h]=g+.05/h;}}
 return A;}
const MKDW=(()=>{const N=256,T=[];for(let i=0;i<64;i++){const A=mkSpec(i);const lv=[];for(const H of [32,8]){const a=new Float32Array(N+1);let m=0;for(let j=0;j<N;j++){let s=0;for(let h=1;h<=H;h++)if(A[h])s+=A[h]*Math.sin(2*Math.PI*h*j/N);a[j]=s;m=Math.max(m,Math.abs(s));}for(let j=0;j<N;j++)a[j]/=m||1;a[N]=a[0];lv.push(a);}T.push(lv);}return T;})();
function mkDw(i,ph,f){if(i===34)return 0;const t=MKDW[i][f*32>SR*.45?1:0];const x=ph*256,j=x|0;return t[j]+(t[j+1]-t[j])*(x-j);}
/* 셰퍼드 음(Endless): 옥타브 간격 부분음, 크기는 절대 주파수의 로그 가우시안(가운데 500Hz). 한 옥타브 위 건반이 같은 소리 */
function mkEndless(v,f){let s=0;const b=Math.log2(f/500);let lo=Math.floor(-4-b);for(let j=0;j<8;j++){const o=lo+j;const ff=f*Math.pow(2,o);if(ff<20||ff>SR*.45)continue;const w=Math.exp(-Math.pow(Math.log2(ff/500)/1.6,2));const key=Math.round(Math.log2(ff));v.sh=v.sh||{};const ph=((v.sh[key]||0)+ff*ISR)%1;v.sh[key]=ph;s+=w*Math.sin(2*Math.PI*ph);}return s*.6;}
/* Rosenberg 성문 펄스: 열림 비율 oq, 열림 중 상승 비율 .6 */
function mkVox(q,oq){const tp=oq*.6,tn=oq*.4;let g;if(q<tp)g=.5*(1-Math.cos(Math.PI*q/tp));else if(q<oq)g=Math.cos(Math.PI*(q-tp)/(2*tn));else g=0;return g*2-oq;}
function mkI(v,p,S){v.S=S;v.U=[0,1,2,3].map(()=>({p1:Math.random(),p2:Math.random(),nf:new VSVF(),f:new VSVF(),lad:new ZLad(),dc:0}));v.fe=new DEnv();v.ae=new DEnv();v.fe.on(1);v.ae.on(1);v.pc=v.tn;v.t=0;
 v.o1={ph:S.mkL1&&(p.l1k|0)===2?S.mkL1.ph:0};v.o2={ph:S.mkL2&&(p.l2k|0)===2?S.mkL2.ph:0};}
function mkRT(v){const r=(v.S.p.egr|0);v.fe.on(r);v.ae.on(r);}/* EG RESET: 켜면 0에서, 끄면 지금 값에서 다시 */
function mkRel(v){v.fe.off();v.ae.off();}
const MKOP=[12,24,1,1,5,1,1,2];/* 패치 목적지별 세기 63일 때 범위(근사): 반음, 반음, CONTROL 1, 노이즈, 옥타브, 앰프, 팬, LFO2 배수 */
function mkR(v,p,k,S){
 const fe=v.fe.tick(k.mkFa,k.mkFd,k.mkFs,k.mkFr,0),ae=v.ae.tick(k.mkAa,k.mkAd,k.mkAs,k.mkAr,0);
 if(v.ae.st===0){v.dead=true;return 0;}
 v.pc=(p.port||0)>0?v.tn+k.mkPo*(v.pc-v.tn):v.tn;v.cn=v.pc;v.t++;
 /* LFO: Key Sync Voice면 노트마다 위상 0(보이스 위상 = 공용 위상 - 시작 위상) */
 const lv=(st,w,o,ks,sq2)=>{const ph0=ks===2?((st.ph-o.ph)%1+1)%1:st.ph;switch(w){case 0:return 2*ph0-1;case 1:return sq2?(ph0<.5?1:0):(ph0<.5?1:-1);case 2:return sq2?Math.sin(2*Math.PI*ph0):1-4*Math.abs(ph0-.5);default:return st.sh||0;}};
 const L1=lv(S.mkL1,p.l1w|0,v.o1,p.l1k|0,0),L2=lv(S.mkL2,p.l2w|0,v.o2,p.l2k|0,1);
 /* 가상 패치 */const src=[fe,ae,L1,L2,v.vel,(v.pc-60)/64,S.bend/12,S.mw];const M=new Float64Array(8);
 for(let i=1;i<=4;i++){const a=p['pi'+i]||0;if(a)M[p['pd'+i]|0]+=src[p['ps'+i]|0]*a/63*MKOP[p['pd'+i]|0];}
 const nb=v.pc+(p.tr||0)+(p.tune||0)/100+S.bend+M[0]+S.mw*L2*(p.vib||0)/63*1;
 const tn=p.o2t||0,tc=Math.sign(tn)*1200*Math.pow(Math.abs(tn)/48,2.55);/* TUNE: 48 = 1옥타브, 63 = 2옥타브 */
 const w1=p.o1w|0,c1=cl((p.c1||0)/127+M[2],0,1),c2=(p.c2||0)/127,om=p.omod|0,ring=om===1||om===3,sync=om>=2;
 const g1=(p.m1??127)/127,g2=(p.m2||0)/127,gn=cl((p.mn||0)/127+M[3],0,1);
 const nu=(p.uni|0)?4:1;let x=0;
 for(let ui=0;ui<nu;ui++){const u=v.U[ui];const dt=nu>1?((ui/(nu-1))*2-1)*(p.udt??10)/200:0;
  const f1=mtof(nb+dt),f2=mtof(nb+dt+(p.o2s||0)+tc/100+M[1]),d1=f1*ISR,d2=f2*ISR;
  u.p2+=d2;if(u.p2>=1)u.p2-=1;const w2=p.o2w|0;
  let o2=w2===0?sawB(u.p2,d2):w2===1?sqB(u.p2,d2,.5):1-4*Math.abs(u.p2-.5);
  /* OSC1 */let dd=d1;if(w1===3){dd=d1*(1+cl(c1+L1*c2,0,1)*4*o2);}/* 사인: OSC2 크로스 모듈 */
  u.p1+=dd;let wrap=false;if(u.p1>=1){u.p1-=Math.floor(u.p1);wrap=true;}if(u.p1<0)u.p1+=1;const q=u.p1;
  if(sync&&wrap){u.p2=q*d2/d1;o2=w2===0?2*u.p2-1:w2===1?(u.p2<.5?1:-1):1-4*Math.abs(u.p2-.5);}
  let o1;const a=cl(c1+L1*c2,0,1);
  switch(w1){case 0:{let q2=2*q;q2-=Math.floor(q2);o1=sawB(q,d1)*(1-a)+sawB(q2,2*d1)*a;break;}
   case 1:{const pw=cl(.5*(1-a),0,.5);o1=pw<=.002?0:sqB(q,d1,pw)+(1-2*pw);break;}
   case 2:{let t=(1-4*Math.abs(q-.5))*(1+2*a);while(t>1||t<-1)t=t>1?2-t:-2-t;o1=t;break;}/* 접기: 127이면 3배 = 한 옥타브와 5도 */
   case 3:o1=Math.sin(2*Math.PI*q);break;
   case 4:o1=mkVox(q,.85-a*.55)*2.6;break;
   case 5:o1=(p.dwg|0)===34?mkEndless(u,f1):mkDw((p.dwg|0)&63,q,f1);break;
   default:{/* 노이즈 → LPF. CONTROL 1 = 24에서 컷오프가 건반 음 높이 */const fc=f1*Math.pow(2,((p.c1||0)-24)/12);u.nf.run(Math.random()*2-1,gtan(fc),2-1.98*c2);o1=u.nf.lp*(1+c2);}}
  const s2=ring?o1*o2:o2;
  x+=o1*g1+s2*g2+(Math.random()*2-1)*gn*.6;}
 x=x/Math.sqrt(nu)*.5;
 /* 필터 */
 const kt=(v.pc-60)/12*(p.fkt||0)/63;
 const fc=20*Math.pow(2,cl((p.cut??80)/127*10+kt+fe*(p.feg||0)/63*6+M[4],-1,10.2));const g=gtan(fc),r=(p.res||0)/127,ft=p.ft|0;let y=0;const u0=v.U[0];
 if(ft===0){u0.lad.run(x+tiny(),g,r*3.85,1);y=u0.lad.y[3]*(1+r*1.2);}
 else{u0.f.run(x+tiny(),g,2*Math.pow(1-r,1.3)+.02);y=ft===1?u0.f.lp:ft===2?u0.f.bp:u0.f.hp;}
 if(p.dist|0){const dg=1+(g1+g2+gn)*3;y=th(y*dg)/Math.sqrt(dg)*1.3;}
 const amp=cl(ae*(1+M[5]),0,2)*(p.lvl??110)/127;const pan=cl(M[6],-1,1);v.sd=(v.sd||0)+y*amp*pan*.5*.55;
 return y*amp*.55;}
Object.assign(ENG,{mkg:[mkI,mkR,mkRel,mkRT]});POLY.mkg=4;
HOOK.mkg={prep(S,p,k){
  k.mkFa=dAi((p.fa||0)<=0?1e-4:dX(p.fa,.001,15));k.mkFd=dEc(dX(p.fd??64,.003,20));k.mkFs=(p.fs??64)/127;k.mkFr=dEc(dX(p.fr??40,.003,20));
  k.mkAa=dAi((p.aa||0)<=0?1e-4:dX(p.aa,.001,15));k.mkAd=dEc(dX(p.ad??64,.003,20));k.mkAs=(p.as??127)/127;k.mkAr=dEc(dX(p.ar??30,.003,20));
  k.mkPo=Math.exp(-1/(dX(p.port||0,.002,3)*SR));k.mkL1=dX(p.l1f??60,.02,40);k.mkL2r=dX(p.l2f??60,.02,40);
  /* Unison은 4보이스를 한 음에 쓰므로 모노 */
  if(p.uni|0){if(S.mkM==null)S.mkM=p.mode|0;if(!(p.mode>0))p.mode=1;}else if(S.mkM!=null){p.mode=S.mkM;S.mkM=null;}
  /* Key Sync Timbre: 모든 건반을 뗀 뒤 첫 노트에서 위상 0 */
  const on=S.vs.some(v=>!v.rel&&!v.dead);if(on&&!S.mkOn){if((p.l1k|0)===1&&S.mkL1)S.mkL1.ph=0;if((p.l2k|0)===1&&S.mkL2)S.mkL2.ph=0;}S.mkOn=on;},
 post(S,p,k,L,R,n){dDC(S,L,R,n);},
 lfo(S,p,k){if(!S.mkL1){S.mkL1={ph:0};S.mkL2={ph:0};}lfoAdv(S.mkL1,k.mkL1);
  /* 가상 패치 → LFO2 Freq는 첫 보이스 값으로(근사) */let f2=k.mkL2r;for(let i=1;i<=4;i++)if((p['pd'+i]|0)===7&&p['pi'+i]){const v=S.vs[0];if(v){const sv=[v.fe?v.fe.v:0,v.ae?v.ae.v:0,0,0,v.vel,(v.pc-60)/64,S.bend/12,S.mw][p['ps'+i]|0]||0;f2*=Math.pow(2,sv*p['pi'+i]/63*2);}}
  lfoAdv(S.mkL2,f2);}};
