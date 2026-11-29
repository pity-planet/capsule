/* ---------------- Roland D-50 (d50): LA(Linear Arithmetic) 합성 ----------------
   기준: Roland D-50 Owner's Manual(파라미터 구조와 범위: 패치 = 어퍼·로어 톤, 톤 = 파셜 2개 + 스트럭처 1–7, WG·TVF·TVA, 5단 엔벨로프, P-ENV, LFO,
   톤마다 코러스 8종, 패치 리버브 32종), 스트럭처 표(1 S+S, 2 S+RM, 3 P+S, 4 P+RM, 5 S+RM(S,P), 6 P+P, 7 P+RM: 링 모듈레이터 출력은 파셜1 × 파셜2이고
   파셜2 자리에 들어간다), Sound On Sound와 polynominal.com의 D-50 해설(TVF는 디지털 4극 저역 통과, PCM 파셜에는 TVF가 없다)
   - 신스 파셜: WG(톱니/사각, 펄스 폭 0–100, PW 벨로시티·LFO) → TVF(컷오프 0–100, 공진 0–30, 키 팔로, ENV 깊이·벨로시티, LFO) → TVA(레벨 0–100, 벨로시티 범위, LFO)
   - PCM 파셜: 어택 트랜지언트(짧게 한 번)와 루프 파형 → TVA. TVF를 거치지 않는다(실기와 같음)
   - 엔벨로프(TVF·TVA): T1→L1, T2→L2, T3→L3, T4→서스테인 레벨, 건반을 떼면 T5에 엔드 레벨(TVA는 0)로. 시간과 레벨 0–100
   - P-ENV(톤마다): T1–T3, L0–L2, 서스테인, 엔드
   - 출력: 톤마다 코러스(chorus 1·2, flanger 1·2, feedback chorus, tremolo, chorus tremolo, dimension) → 합쳐서 리버브(앞 16종: hall, room, delay, gate)
   근사: PCM 파형 데이터는 Roland ROM이라 쓸 수 없다. 이름과 성격(숨, 말렛, 뜯기, 해머, 금속 등)에 맞춘 짧은 어택 트랜지언트와 루프를 모달 합성과 걸러낸 잡음으로
        새로 만들었다. 엔벨로프·LFO 시간 곡선, 컷오프 눈금(약 9옥타브), 공진 최대, TVA 레벨 곡선, 톤마다 LFO 하나(실기는 3개)로 줄임, 톱니파의 PW 동작,
        코러스와 리버브 알고리즘(종류별 지연 시간·깊이), 리버브 17–32번(확장 카드 계열)은 빠졌다 */
const D5PCM=[ /* [이름, 종류, 자료]: 'm' 모달 어택 [[비, 진폭, 감쇠(s)]...], 잡음 [크기, 감쇠, 중심 배수]; 'l' 루프 배음 [[h, a]] */
 ['marimba','m',[[1,1,.35],[3.93,.45,.06],[9.2,.15,.02]],[.25,.006,8]],['vibraphone','m',[[1,1,1.6],[4,.35,.4],[10,.12,.1]],[.1,.004,10]],
 ['xylophone','m',[[1,1,.18],[3,.5,.05],[6.2,.2,.02]],[.4,.004,12]],['log bass','m',[[1,1,.5],[2,.4,.15],[3.95,.25,.06]],[.2,.008,4]],
 ['hammer','m',[[1,.6,.08],[2.4,.4,.04],[5.3,.3,.02]],[.9,.01,6]],['kalimba','m',[[1,1,.6],[5.9,.4,.08],[12.3,.15,.03]],[.15,.004,8]],
 ['pluck','m',[[1,1,.3],[2,.6,.2],[3,.4,.12],[4,.3,.08]],[.6,.006,10]],['chink','m',[[2.7,.6,.05],[5.1,.5,.03],[7.7,.4,.02]],[.8,.006,20]],
 ['bells','m',[[1,1,1.2],[2.76,.6,.6],[5.4,.4,.3],[8.93,.25,.15]],[.05,.003,15]],['nail file','m',[[1,.1,.05]],[1,.08,16]],
 ['pick','m',[[1,1,.15],[2,.5,.1],[3,.4,.06]],[1,.004,18]],['piano','m',[[1,1,1.2],[2,.5,.8],[3,.35,.5],[4,.2,.4],[5.01,.15,.3]],[.4,.01,6]],
 ['harp','m',[[1,1,.9],[2,.4,.5],[3,.2,.3]],[.3,.005,8]],['steel str','m',[[1,1,1],[2,.7,.7],[3,.5,.5],[4,.4,.4],[5,.3,.3],[6,.25,.2]],[.5,.006,12]],
 ['pick bass','m',[[1,1,.8],[2,.6,.4],[3,.3,.2]],[.7,.006,6]],['thump','m',[[1,1,.12],[1.5,.4,.05]],[.5,.02,2]],
 ['breath','m',[[1,.15,.25]],[1,.25,3]],['steamer','m',[[1,.05,.3]],[1,.5,1.5]],['flute','m',[[1,.8,.4],[2,.2,.3]],[.8,.06,4]],
 ['lips','m',[[1,1,.15],[2,.8,.12],[3,.7,.1],[4,.5,.08],[5,.4,.06]],[.3,.03,6]],['violin bow','m',[[1,.8,.3],[2,.6,.25],[3,.5,.2]],[.6,.08,8]],
 ['pizzicato','m',[[1,1,.25],[2,.5,.15],[3,.3,.1]],[.3,.004,8]],
 ['drawbars','l',[[1,1],[2,.7],[3,.5],[4,.6],[6,.3],[8,.35]]],['organ loop','l',[[1,1],[2,.5],[4,.4],[8,.3],[16,.2]]],['e.piano loop','l',[[1,1],[2,.15],[3,.05],[7,.08]]],
 ['spectrum 1','l',[[1,.5],[3,.6],[5,.8],[7,1],[9,.6],[11,.3]]],['spectrum 2','l',[[1,.3],[4,.5],[6,1],[9,.7],[13,.4],[17,.3]]],['spectrum 3','l',[[2,.6],[5,.8],[8,1],[11,.6],[14,.5],[19,.3]]],
 ['voice loop','l',[[1,.6],[2,.8],[3,1],[4,.6],[5,.4],[8,.25],[9,.25],[19,.1]]],['string loop','l',[[1,1],[2,.5],[3,.33],[4,.25],[5,.2],[6,.17],[7,.14],[8,.12]]]];
const D5ST=[[0,0,0],[0,0,0],[0,0,1],[1,0,0],[1,0,1],[0,1,1],[1,1,0],[1,1,1]];/* 스트럭처 n: [파셜1 PCM?, 파셜2 PCM?, 링?] (1부터) */
function d5t(T){return T<=0?0:.0012*Math.pow(1.105,T);}/* 엔벨로프 시간(초), 근사 */
function d5Env(p,P,tvf){/* 5단 엔벨로프 설정 */const t=k=>d5t(p[P+(tvf?'f':'a')+k]|0),l=k=>(p[P+(tvf?'g':'b')+k]??100)/100;
 return{T:[t(1),t(2),t(3),t(4),t(5)],L:[l(1),l(2),l(3),(p[P+(tvf?'gs':'bs')]??80)/100,tvf?(p[P+'ge']|0)/100:0]};}
function d5EnvOn(e){e.st=0;e.t=0;e.from=e.v||0;}
function d5EnvTick(e,c,dt){if(e.st>=6)return e.v;e.t+=dt;const st=e.st;if(st===4){e.v=c.L[3];return e.v;}
 const T=st===5?c.T[4]:c.T[st],to=st===5?c.L[4]:c.L[st];const u=T<=0?1:Math.min(1,e.t/T);e.v=e.from+(to-e.from)*u;
 if(u>=1){e.from=to;e.t=0;e.st=st===5?6:st+1;}return e.v;}
function d5EnvOff(e){if(e.st<5){e.st=5;e.from=e.v;e.t=0;}}
/* 디지털 4극 저역 통과(ZDF 래더, 선형) */
function d5Lad(f,x,g,k){const G=g/(1+g);const s=f.s;const S=((s[0]*G+s[1])*G+s[2])*G*1+s[3];const G4=G*G*G*G;
 const sig=(s[0]*G*G*G+s[1]*G*G+s[2]*G+s[3])/(1+g);const u=(x-k*sig)/(1+k*G4);let y=u;for(let i=0;i<4;i++){const v=(y-s[i])*G;const o=v+s[i];s[i]=o+v;y=o;}return y;}
function d5Part(v,p,T,j,pcm){const P=T+(j+1);const q={P,pcm,ph:Math.random(),ph2:0,t:0,fe:{st:0,v:0,t:0,from:0},ae:{st:0,v:0,t:0,from:0},f:{s:new Float64Array(4)},g:1,k:0,lp:0,nz:0,ns:new SVF()};
 q.fc=d5Env(p,P,true);q.ac=d5Env(p,P,false);d5EnvOn(q.fe);d5EnvOn(q.ae);
 if(pcm){const w=D5PCM[cl(p[P+'pc']|0,0,D5PCM.length-1)];q.w=w;if(w[1]==='m'){q.md=w[2].map(([r,a,d])=>({r,a,k:Math.exp(-6.91/(d*SR)),e:1,ph:0}));q.nzp=w[3];q.ne=1;q.nk=Math.exp(-6.91/(w[3][1]*SR));}else{q.hm=w[2];}}
 return q;}
function d5I(v,p,S){v.S=S;const km=p.km|0;const sp=p.sp??60;v.tones=[];
 const useU=km!==2||v.n>=sp,useL=km===1||(km===2&&v.n<sp);
 for(const T of ['u','l']){if(T==='u'&&!useU)continue;if(T==='l'&&!useL)continue;const st=D5ST[cl(p['t'+T+'st']??1,1,7)];
  const tn={T,st,p:[d5Part(v,p,T,0,!!st[0]),d5Part(v,p,T,1,!!st[1])],pe:{st:0,v:(p['t'+T+'q0']|0)/50,t:0,from:(p['t'+T+'q0']|0)/50},lph:0,lt:0,lrnd:0,sh:T==='l'?(p.ls|0):0};
  tn.pc={T:[d5t(p['t'+T+'p1']|0),d5t(p['t'+T+'p2']|0),d5t(p['t'+T+'p3']|0),0,d5t(p['t'+T+'p3']|0)],L:[(p['t'+T+'q1']|0)/50,(p['t'+T+'q2']|0)/50,(p['t'+T+'qs']|0)/50,(p['t'+T+'qs']|0)/50,(p['t'+T+'qe']|0)/50]};tn.pe.st=0;
  v.tones.push(tn);}
 v.kc=0;v.q=0;}
function d5Rel(v){for(const tn of v.tones){for(const q of tn.p){d5EnvOff(q.fe);d5EnvOff(q.ae);}d5EnvOff(tn.pe);}}
function d5RT(v){for(const tn of v.tones){for(const q of tn.p){d5EnvOn(q.fe);d5EnvOn(q.ae);}tn.pe.st=0;tn.pe.t=0;tn.pe.from=tn.pe.v;}}
function d5R(v,p,k,S){glide(v,p,k);const H=S.d5H;if(!H)return 0;const vel=v.vel;let alive=false;
 const ctl=v.kc--<=0;if(ctl)v.kc=15;
 for(const tn of v.tones){const T=tn.T,TP='t'+T;
  /* 톤 LFO(톤마다 하나로 줄임): 삼각, 톱니, 사각, 랜덤 */
  const lr=.05*Math.pow(1.075,p[TP+'lr']??50);tn.lph+=lr*ISR;if(tn.lph>=1){tn.lph-=1;tn.lrnd=Math.random()*2-1;}tn.lt+=ISR;
  const lw=p[TP+'lw']|0,ph=tn.lph;let lfo=lw===0?1-4*Math.abs(ph-.5):lw===1?2*ph-1:lw===2?(ph<.5?1:-1):tn.lrnd;const ld=d5t(p[TP+'ld']|0);lfo*=ld<=0?1:Math.min(1,tn.lt/ld);
  const pe=d5EnvTick(tn.pe,tn.pc,ISR);
  const base=v.cn+tn.sh+(p.tune||0)+S.bend+pe*12+lfo*(p[TP+'pl']|0)/100*1+S.mw*lfo*.5;
  const ys=[0,0];
  for(let j=0;j<2;j++){const q=tn.p[j],P=q.P;const a=d5EnvTick(q.ae,q.ac,ISR);if(q.ae.st<6)alive=true;
   const f=mtof(base+(p[P+'co']|0)+(p[P+'fi']|0)/100);const dt=f*ISR;let y=0;
   if(q.pcm){/* PCM 파셜: 어택 트랜지언트(모달 + 잡음) 또는 루프 */const w=q.w;const r=f/261.63;
    if(w[1]==='m'){for(const m of q.md){m.ph+=m.r*dt;if(m.ph>=1)m.ph-=1;if(m.r*f<SR*.45)y+=sn(m.ph)*m.a*m.e;m.e*=m.k;}
     if(q.ne>1e-4){const nz=q.nzp;q.ns.run(Math.random()*2-1,gtan(Math.min(SR*.45,f*nz[2])),1.2);y+=q.ns.bp*nz[0]*q.ne*1.5;q.ne*=q.nk;}}
    else{q.ph+=dt;if(q.ph>=1)q.ph-=1;for(const[h,am]of w[2]){if(h*f<SR*.45)y+=sn(q.ph*h)*am;}y*=.45;}}
   else{/* WG: 톱니/사각 + 펄스 폭. 펄스 폭 0 = 50%, 100 = 약 3% */q.ph+=dt;if(q.ph>=1)q.ph-=1;
    const pw=cl((p[P+'pw']|0)/100+(p[P+'pl']|0)/100*lfo*.5+(p[P+'pv']|0)/100*(vel-.5),0,1);const wdt=.5-.47*pw;
    if((p[P+'wf']|0)===1){y=sawB(q.ph,dt);if(pw>0){const g=q.ph<wdt*2?1:0;y=y*(1-pw)+y*g*pw;}}else y=sqB(q.ph,dt,wdt);
    /* TVF: 디지털 4극. 컷오프 0–100 ≈ 30Hz–20kHz(지수), ENV 깊이 100 = +7옥타브, 키 팔로 100 = 1옥타브/옥타브 */
    const fe=d5EnvTick(q.fe,q.fc,ISR);
    if(ctl){const vf=1-(p[P+'fv']|0)/100*(1-vel);const oc=(p[P+'cf']??60)/100*9.4+fe*(p[P+'fd']|0)/100*7*vf+(v.cn-60)/12*(p[P+'kf']??50)/100+lfo*(p[P+'fl']|0)/100*2;
     q.g=Math.tan(Math.PI*Math.min(30*Math.pow(2,oc),SR*.45)*ISR);q.k=(p[P+'rs']|0)/30*3.7;}
    y=d5Lad(q.f,y*.6,q.g,q.k)*(1+q.k*.25);}
   /* TVA: 레벨 0–100(제곱 곡선 근사), 벨로시티 범위, LFO */
   const amp=Math.pow((p[P+'lv']??80)/100,2)*(1-(p[P+'vv']??20)/50*(1-vel))*(1-(p[P+'al']|0)/100*.5*(1+lfo));ys[j]=y*a*amp;}
  /* 스트럭처: 링 모듈레이터가 있으면 파셜2 자리에 파셜1 × 파셜2 */
  const bl=(p[TP+'bl']??50)/100;const g1=Math.min(1,(1-bl)*2),g2=Math.min(1,bl*2);
  const o=ys[0]*g1+(tn.st[2]?ys[0]*ys[1]*4:ys[1])*g2;H[T==='u'?'bu':'bl'][H.i]+=o*(T==='u'?Math.min(1,(1-(p.tb??50)/100)*2):Math.min(1,(p.tb??50)/100*2));}
 if(v.rel&&!alive){v.dead=true;}return 0;}
/* 코러스: 톤마다. [기본 지연 ms, 깊이 ms, 되먹임, 트레몰로] */
const D5CH=[null,[8,3,0,0],[12,5,0,0],[2,1.5,.5,0],[1,.8,.7,0],[8,3,.45,0],[0,0,0,1],[9,3,0,1],[6,.6,0,0]];
function d5Cho(c,x,p,T,L){const ty=p['t'+T+'ct']|0,d=D5CH[ty];if(!d)return[x,x];const rate=.1*Math.pow(100,(p['t'+T+'cr']??40)/100),dep=(p['t'+T+'cd']??50)/100,bal=(p['t'+T+'cb']??50)/100;
 c.ph+=rate*ISR;if(c.ph>=1)c.ph-=1;const s=Math.sin(c.ph*6.2832);let l=x,r=x;
 if(d[0]>0){c.b[c.w]=x+c.fb*d[2];const tap=(m)=>{const ms=d[0]+d[1]*dep*m;let rp=c.w-ms*.001*SR;if(rp<0)rp+=4096;const i=rp|0,f=rp-i;return c.b[i&4095]+(c.b[(i+1)&4095]-c.b[i&4095])*f;};
  const a=tap(s),b=tap(ty===8?-s:-s*.9);c.fb=a;c.w=(c.w+1)&4095;
  if(ty===8){/* 디멘션: 원음과 섞고 좌우를 교차 */l=x*(1-bal)+(a*.7+b*.3)*bal;r=x*(1-bal)+(b*.7+a*.3)*bal;}else{l=x*(1-bal)+a*bal;r=x*(1-bal)+b*bal;}}
 if(d[3]){const tr=dep*.8;l*=1-tr*(.5+.5*s);r*=1-tr*(.5-.5*s);}return[l,r];}
/* 리버브: 앞 16종. 0 끔. 1–10 홀·룸(크기, 감쇠, 금속성), 11 싱글 딜레이 102ms, 12–14 크로스 딜레이 180/224/316ms, 15 게이트, 16 리버스 게이트 */
const D5RV=[null,[.55,1.6,.4],[.75,2.2,.45],[1,3,.5],[.85,2.6,.35],[.3,.8,.6],[.35,1,.15],[.3,.6,.5],[.45,.9,.5],[.55,1.2,.5],[.7,1.5,.5]];
const D5RN=['off','small hall','medium hall','large hall','chapel','box','small metal room','small room','medium room','medium large room','large room','single delay 102ms','cross delay 180ms','cross delay 224ms','cross delay 316ms','gate reverb','reverse gate'];
function d5Rev(R,xl,xr,p){const ty=p.rv|0;if(!ty)return[0,0];const x=(xl+xr)*.5;R.b[R.w]=x;
 const rd=ms=>{let rp=R.w-ms*.001*SR;if(rp<0)rp+=R.N;return R.b[rp|0];};let ol=0,or=0;
 if(ty>=11&&ty<=14){const ms=[102,180,224,316][ty-11];/* 되먹임은 지연선 입력으로 */if(ty===11){const y=rd(ms);R.b[R.w]=x+y*.35;ol=or=y;}else{const a=rd(ms),b=rd(ms*1.5);R.b[R.w]=x+(a+b)*.22;ol=a;or=b;}}
 else{const P=ty<=10?D5RV[ty]:[.5,.7,.5];const sz=P[0],g=Math.pow(10,-3*(sz*.04)/Math.max(.2,P[1])),dm=P[2];
  let inx=x;if(ty>=15){/* 게이트: 소리가 들어온 뒤 약 220ms만 열린다. 리버스: 그 사이 점점 커진다 */const e=Math.abs(x);R.gt=e>.01?0:R.gt+ISR;const open=R.gt<.22;R.ge+=((open?1:0)-R.ge)*.002;inx=x;}
  const D=R.D,L=[1557,1617,1491,1422].map(l=>l*sz*SR/44100);let s=0;const o=[];for(let i=0;i<4;i++){let rp=D[i].w-L[i];if(rp<0)rp+=D[i].n;o.push(D[i].b[rp|0]);}
  const hs=(o[0]+o[1]+o[2]+o[3])*.5;for(let i=0;i<4;i++){let y=o[i]-hs;R.lp[i]=y*(1-dm)+R.lp[i]*dm;D[i].b[D[i].w]=inx*.3+R.lp[i]*g;D[i].w=(D[i].w+1)%D[i].n;}
  ol=o[0]+o[2];or=o[1]+o[3];if(ty===15){ol*=R.ge;or*=R.ge;}if(ty===16){const ramp=Math.min(1,R.gt/.22);ol*=R.ge*ramp;or*=R.ge*ramp;}
  /* 초기 디지털 리버브의 해상도: 12비트 양자화(근사) */ol=Math.round(ol*2048)/2048;or=Math.round(or*2048)/2048;}
 R.w=(R.w+1)%R.N;return[ol,or];}
Object.assign(ENG,{d50:[d5I,d5R,d5Rel,d5RT]});POLY.d50=16;
HOOK.d50={prep(S){if(!S.d5H){const mk=()=>({b:new Float32Array(4096),w:0,ph:Math.random(),fb:0});S.d5H={dl:0,lx:0,dr:0,rx:0,bu:new Float32Array(128),bl:new Float32Array(128),i:-1,cu:mk(),cl:mk(),
  R:{N:SR|0,b:new Float32Array(SR|0),w:0,f1:0,f2:0,gt:1,ge:0,lp:new Float64Array(4),D:[0,1,2,3].map(()=>({b:new Float32Array(Math.ceil(1700*SR/44100)+8),n:Math.ceil(1700*SR/44100)+8,w:0}))}};}S.d5H.i=-1;},
 lfo(S){if(S.d5H)S.d5H.i++;},
 post(S,p,k,L,R,n){const H=S.d5H;if(!H)return;const rb=(p.rb??40)/100;
  for(let i=0;i<n;i++){const u=d5Cho(H.cu,H.bu[i],p,'u'),l=d5Cho(H.cl,H.bl[i],p,'l');H.bu[i]=0;H.bl[i]=0;let a=u[0]+l[0],b=u[1]+l[1];const r=d5Rev(H.R,a,b,p);a=(a+r[0]*rb*1.2)*.7071;b=(b+r[1]*rb*1.2)*.7071;/* 출력 커플링(약 10Hz): 좁은 펄스의 직류를 뺀다 */H.dl=a-H.lx+.9987*H.dl;H.lx=a;H.dr=b-H.rx+.9987*H.dr;H.rx=b;L[i]=H.dl;R[i]=H.dr;}}};
