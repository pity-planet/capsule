/* ---------------- Sylenth1 스타일 (syl) ----------------
   기준: LennarDigital Sylenth1 사용 설명서 구조, MusicRadar "How to master Sylenth1's parts and oscillators", "... filters and amplitude envelopes"
   - 웨이브테이블이 아니라 가상 아날로그. 파트 A·B에 발진기 2개씩(A1, A2, B1, B2)
   - 발진기: WAVE(사인, 삼각, 톱니, 펄스, 반 펄스, 4분 펄스, 트라이소우, 노이즈), OCTAVE, NOTE, FINE, VOLUME, VOICES(유니슨 최대 8), DETUNE, STEREO, PHASE, RETRIG, INV, PAN.
     펄스 폭 변조가 없어서 INV로 뒤집은 발진기와 위상을 어긋나게 섞는 방법을 쓴다(여기서는 LFO 2 → A2 위상으로 그 방법을 바로 쓸 수 있게 함)
   - 파트마다 필터(INPUT SELECT: 자기 파트, A+B, 없음 / 종류 Bypass·Lowpass·Bandpass·Highpass / 12·24dB / CUTOFF, RESO, DRIVE)와 진폭 엔벨로프. 필터 출력이 그 파트 엔벨로프로
   - FILTER CONTROL: 두 필터의 컷오프·공진을 함께 옮기는 오프셋, KEYTRACK, WARM DRIVE(더 좋은 알고리즘, CPU를 더 씀)
   - DRIVE는 필터 내부 4단을 세게 밀어 단마다 비선형 포화가 붙는다. 모드 엔벨로프 2개, LFO 2개, 믹서(MIX A, MIX B)
   근사
   - 필터는 영지연 래더(입력 포화) 하나로, WARM DRIVE는 같은 래더를 2배 오버샘플로 돌림. 12dB는 2단 탭(되먹임은 4단에서)
   - 모드 엔벨로프·LFO 목적지는 고정(모드 엔벨로프 1 → 컷오프 A·B, 2 → 피치·컷오프 B, LFO 1 → 컷오프·피치, LFO 2 → 볼륨·A2 위상)
   - 노브 값의 시간·주파수 곡선, 디튠 폭, 트라이소우 모양, 스테레오 옆 성분 필터는 1극 근사 */
const SYK=[1,2,3,4].map(i=>({w:'o'+i+'w',o:'o'+i+'o',n:'o'+i+'n',f:'o'+i+'f',v:'o'+i+'v',u:'o'+i+'u',d:'o'+i+'d',s:'o'+i+'s',p:'o'+i+'p',r:'o'+i+'r',i:'o'+i+'i',a:'o'+i+'a'}));
function syWave(w,ph,dt,nz){switch(w){case 0:return sn(ph);case 1:return 1-4*Math.abs(ph-.5);case 2:return sawB(ph,dt);case 3:return sqB(ph,dt,.5);case 4:return sqB(ph,dt,.25)+.5;case 5:return sqB(ph,dt,.125)+.75;
 case 6:return .5*(1-4*Math.abs(ph-.5))+.5*sawB(ph,dt);default:return nz;}}
/* 발진기 하나: X.P 유니슨 위상, 결과 가운데 반환, O.s 옆 */
function syOsc(X,K,p,f,po,O){const w=p[K.w]|0,n=cl(p[K.u]|0||1,1,8),dt=(p[K.d]??.2)*.5,st=p[K.s]??.5,pan=p[K.a]||0,inv=(p[K.i]|0)?-1:1,g=(p[K.v]||0)*inv/Math.sqrt(n);let M=0,Sd=0;
 for(let j=0;j<n;j++){const u=n>1?(j/(n-1))*2-1:0;const fj=f*(1+u*dt*.0578),d=fj*ISR;let ph=X.P[j]+d;if(ph>=1)ph-=1;X.P[j]=ph;let q=ph+po;if(q>=1)q-=1;
  const y=syWave(w,q,d,w===7?Math.random()*2-1:0)*g;M+=y;Sd+=y*(u*st+pan);}
 O.s=Sd;return M;}
/* 파트 필터: t 0 bypass 1 LP 2 BP 3 HP, sl 0 12dB 1 24dB */
function syF(Z,x,t,sl,fc,r,drv,warm){if(t===0)return x;fc=cl(fc,15,SR*.45);const k=r*4.05,dg=1+drv*6;const xi=x*dg;let y;
 if(warm){const g=Math.tan(Math.PI*fc*ISR*.5);Z.run(xi,g,k,1.2);y=syTap(Z,t,sl);Z.run(xi,g,k,1.2);y=(y+syTap(Z,t,sl))*.5;}
 else{Z.run(xi,gtan(fc),k,1);y=syTap(Z,t,sl);}
 return y*(1+k*.45)/Math.sqrt(dg);}
function syTap(Z,t,sl){const y=Z.y,u=Z.u;if(t===1)return sl?y[3]:y[1];if(t===2)return sl?Z.bp4():2*(y[0]-y[1]);return sl?Z.hp4():u-2*y[0]+y[1];}
function syX(p,K){const r=(p[K.r]|0)>0,ph=p[K.p]||0;return{P:Float64Array.from({length:8},()=>r?ph:Math.random())};}
function syI(v,p,S){v.S=S;v.X=SYK.map(K=>syX(p,K));v.O={s:0};v.oo=new Float64Array(4);v.os=new Float64Array(4);v.ZA=new ZLad();v.ZB=new ZLad();v.sa=0;v.sb=0;
 v.ea=new WEnv();v.eb=new WEnv();v.m1=new WEnv();v.m2=new WEnv();for(const e of [v.ea,v.eb,v.m1,v.m2])e.on(1);}
function syRT(v){for(const e of [v.ea,v.eb,v.m1,v.m2])e.on(0);}
function syRel(v){for(const e of [v.ea,v.eb,v.m1,v.m2])e.off();}
function syR(v,p,k,S){glide(v,p,k);
 const ea=v.ea.tick(k.syEA),eb=v.eb.tick(k.syEB);if(v.ea.st===0&&v.eb.st===0){v.dead=true;return 0;}const m1=v.m1.tick(k.syM1),m2=v.m2.tick(k.syM2);
 const L1=S.lfo,L2=S.syl2;const nb=v.cn+(p.tune||0)+S.bend+L1*(p.vib||0)*2+m2*(p.m2p||0);
 const O=v.O,o=v.oo,sd=v.os;o[0]=o[1]=o[2]=o[3]=0;sd[0]=sd[1]=sd[2]=sd[3]=0;
 for(let i=0;i<4;i++){const K=SYK[i];if(!(p[K.v]>0))continue;const f=mtof(nb+12*(p[K.o]||0)+(p[K.n]||0)+(p[K.f]||0)/100);
  const po=i===1?((L2*(p.l2ph||0)*.5)%1+1)%1:0;o[i]=syOsc(v.X[i],K,p,f,po,O);sd[i]=O.s;}
 const A=o[0]+o[1],B=o[2]+o[3],As=sd[0]+sd[1],Bs=sd[2]+sd[3];
 const ia=p.fia|0,ib=p.fib|0;const inA=ia===0?A:ia===1?A+B:0,inB=ib===0?B:ib===1?A+B:0,sA=ia===0?As:ia===1?As+Bs:0,sB=ib===0?Bs:ib===1?As+Bs:0;
 const kt=(p.kt??.3)*(v.cn-60)/12,off=(p.fcc||0)*4+kt+L1*(p.lcut||0)*3+S.mw*2,ro=(p.fcr||0);
 const cA=(p.cut??5200)*Math.pow(2,off+m1*(p.fe||0)*7),cB=(p.cut2??5200)*Math.pow(2,off+m1*(p.fe||0)*7+m2*(p.m2c||0)*7);
 const warm=(p.wrm|0)>0;
 const yA=syF(v.ZA,inA+tiny(),p.fta??1,p.sla??1,cA,cl((p.res??.15)+ro,0,1),p.dra||0,warm),yB=syF(v.ZB,inB+tiny(),p.ftb??1,p.slb??1,cB,cl((p.res2??.15)+ro,0,1),p.drb||0,warm);
 const aA=1-Math.exp(-2*Math.PI*Math.min((p.fta??1)?cA:SR*.45,SR*.45)*ISR),aB=1-Math.exp(-2*Math.PI*Math.min((p.ftb??1)?cB:SR*.45,SR*.45)*ISR);v.sa+=(sA-v.sa)*aA;v.sb+=(sB-v.sb)*aB;
 const tr=1+L2*(p.l2v||0)*.5,ga=ea*(p.mxa??.8)*tr,gb=eb*(p.mxb??.8)*tr,vg=(.35+.65*v.vel)*.3;
 v.sd=(v.sd||0)+(v.sa*ga+v.sb*gb)*vg;return (yA*ga+yB*gb)*vg;}
Object.assign(ENG,{syl:[syI,syR,syRel,syRT]});POLY.syl=8;
HOOK.syl={prep(S,p,k){
  k.syEA=wtcEK(k.syEA,p.a??.01,0,p.d??.6,p.s??.8,p.r??.6);k.syEB=wtcEK(k.syEB,p.ba??.01,0,p.bd??.6,p.bs??.8,p.br??.6);
  k.syM1=wtcEK(k.syM1,p.fa??.005,0,p.fd??.5,p.fs??.3,p.fr??.4);k.syM2=wtcEK(k.syM2,p.ga??.005,0,p.gd??.3,p.gs??0,p.gr??.3);k.syL2=p.l2r??4;},
 lfo(S,p,k){if(!S.syB)S.syB={ph:0};S.syl2=wtcLfo(S.syB,k.syL2||4,p.l2w|0);},
 post(S,p,k,L,R,n){dDC(S,L,R,n);}};
