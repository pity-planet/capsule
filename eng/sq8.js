/* ---------------- Ensoniq SQ-80 / ESQ-1 (sq8) ----------------
   기준: Ensoniq ESQ-1 Musician's Manual과 SQ-80 Musician's Manual(파라미터 구조와 범위), Ensoniq ES5503 DOC 데이터시트(8비트 파형, 24비트 누산기,
   표본율 = 7.16MHz/8/(켜진 발진기+2)), Curtis CEM3379 데이터시트(4극 저역 통과 VCF + VCA), 파형 이름 목록(Cherry Audio ESQ-1 설명서)
   구조: 보이스마다 디지털 발진기 3개(파형, OCT, SEMI, FINE, 변조 2개) → DCA 1–3(레벨 0–63, 변조) → CEM3379 4극 필터(FREQ 0–127, Q 0–31, KEYBD, 변조 2개)
        → DCA 4(엔벨로프 4 고정, 팬) / 엔벨로프 4개(L1·L2·L3 ±63, T1–T4 0–63, LV, T1V, TK) / LFO 3개(FREQ, WAV, L1, DELAY, L2, RESET, HUMAN, MOD)
        / AM(발진기 1이 발진기 2의 진폭을), SYNC(발진기 2를 발진기 1에 맞춰 다시 시작)
   - 발진기 출력은 DOC 표본율(약 26.3kHz, 32발진기)에서 보간 없이 8비트 값을 읽고, 다음 DOC 표본까지 붙잡는다(영차 유지). 실기 특유의 거친 접힘과 영상 성분
   - 엔벨로프와 LFO는 실기처럼 CPU가 계산: 64표본(약 1.3ms)마다 갱신, 구간은 직선
   - 필터: CEM3379는 트랜스컨덕턴스 4극 필터라 wk.js의 비선형 래더(NLad)를 쓴다
   근사: 파형 데이터는 Ensoniq ROM이라 쓸 수 없어서 이름과 설명(배음 구성, 포먼트, 잡음)에 맞춰 새로 만든 8비트 한 주기(옥타브마다 대역 제한)다.
        SQ-80에서 늘어난 파형은 일부만(TRIANG, CLAV, BRASS, STRING, BREATH)과 한 번만 재생되는 어택 트랜지언트(PICK, MALLET, CHIFF, THUMP, SNARE)를 같은 방식으로 합성했다.
        엔벨로프 시간 곡선(T 63 ≈ 40초 지수), LFO 속도 곡선, FREQ 단위(반음 근사), Q 최댓값, 변조량 단위, DCA 레벨 곡선(한 칸 0.75dB)은 근사 */
const SQDOC=7159090/8/34;
const SQWN=['saw','bell','sine','square','pulse','noise 1','noise 2','noise 3','bass','piano','el pno','voice 1','voice 2','kick','reed','organ','synth 1','synth 2','synth 3','formt 1','formt 2','formt 3','formt 4','formt 5','pulse 2','sqr 2','4 octs','prime','bass 2','e pno 2','octave','oct+5',
 'triang','clav','brass','string','breath','pick','mallet','chiff','thump','snare'];
const SQOS=37;/* 37번부터는 한 번만 재생되는 트랜지언트(2048표본) */
let SQW=null;
function sqHarm(i){/* 파형별 배음 진폭 [h → a]. 위상 0 */const H=new Float64Array(129);const set=(h,a)=>{if(h<=128)H[h]=a;};
 const fmt=(F)=>{for(let h=1;h<=128;h++){let a=0;F.forEach(([c,w,g])=>{a+=g*Math.exp(-Math.pow((h-c)/w,2));});H[h]=a+.02/h;}};
 switch(i){
 case 0:for(let h=1;h<=128;h++)set(h,1/h);break;
 case 1:[[1,1],[3,.55],[5,.4],[8,.45],[11,.3],[14,.32],[19,.2],[23,.15]].forEach(([h,a])=>set(h,a));break;
 case 2:set(1,1);break;
 case 3:for(let h=1;h<=128;h+=2)set(h,1/h);break;
 case 4:for(let h=1;h<=128;h++)set(h,Math.sin(Math.PI*h*.125)/h);break;
 case 8:for(let h=1;h<=64;h++)set(h,Math.pow(h,-1.25)*(h===2?1.3:1)*(h>12?.4:1));break;
 case 9:for(let h=1;h<=64;h++)set(h,Math.pow(h,-1.5)*(1+(h>=2&&h<=5?.6:0)));break;
 case 10:set(1,1);set(2,.18);set(3,.07);set(7,.12);set(8,.05);break;
 case 11:fmt([[5.4,1.6,1],[8.4,2,.6],[19,3,.25]]);break;/* 'ah' 130Hz 기준: F1 700, F2 1100, F3 2500 */
 case 12:fmt([[2.3,1,1],[6.7,1.6,.35],[17,3,.15]]);break;/* 'oo' */
 case 13:set(1,1);set(2,.55);set(3,.25);set(4,.1);break;
 case 14:for(let h=1;h<=48;h++)set(h,(h%2?1:.22)/Math.pow(h,.9));break;
 case 15:[1,2,3,4,6,8].forEach(h=>set(h,1/Math.sqrt(h)));break;
 case 16:for(let h=1;h<=8;h++)set(h,.8);break;
 case 17:[1,2,4,8,16].forEach(h=>set(h,1));break;
 case 18:[1,3,6,10,15,21,28].forEach((h,j)=>set(h,1/(j+1)));break;
 case 19:case 20:case 21:case 22:case 23:{const c=[2,4,7,11,16][i-19];fmt([[c,1+c*.15,1]]);set(1,Math.max(H[1],.35));break;}
 case 24:for(let h=1;h<=8;h++)set(h,Math.sin(Math.PI*h*.25)/h);break;
 case 25:for(let h=1;h<=7;h+=2)set(h,1/h);break;
 case 26:[1,2,4,8].forEach(h=>set(h,1));break;
 case 27:[1,2,3,5,7,11,13,17,19,23].forEach(h=>set(h,1/Math.sqrt(h)));break;
 case 28:set(1,1);set(2,.8);set(3,.2);break;
 case 29:set(1,1);set(2,.4);set(14,.18);break;
 case 30:set(1,1);set(2,1);break;
 case 31:set(1,1);set(2,1);set(3,.9);break;
 case 32:for(let h=1;h<=128;h+=2)set(h,((h>>1)&1?-1:1)/(h*h));break;
 case 33:for(let h=1;h<=64;h++)set(h,Math.abs(Math.sin(Math.PI*h*.18))/h);break;
 case 34:for(let h=1;h<=64;h++)set(h,Math.pow(h,-.8)*(h>=3&&h<=7?1.6:1));break;
 case 35:for(let h=1;h<=64;h++)set(h,Math.pow(h,-1.1));break;}
 return H;}
function sqBuild(){if(SQW)return SQW;SQW=[];let seed=12345;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647*2-1;};
 for(let i=0;i<SQWN.length;i++){const lv=[];
  if(i>=SQOS){/* 트랜지언트: 2048표본 한 번 재생. 기준 음높이 c4 한 주기 = DOC 표본 100개 */const N=2048,t=new Uint8Array(N);let lp=0,ph=0;
   for(let n=0;n<N;n++){const x=n/N;let y=0;const r=rnd();
    switch(i-SQOS){case 0:y=Math.sin(2*Math.PI*n/100)*Math.exp(-x*9)+r*Math.exp(-x*60)*.6;break;/* pick */
     case 1:y=(Math.sin(2*Math.PI*n/100)+.6*Math.sin(2*Math.PI*n*3.9/100)+.3*Math.sin(2*Math.PI*n*9.2/100))*Math.exp(-x*7)*.6;break;/* mallet: 막대 모드 1:3.9:9.2 */
     case 2:lp+=(r-lp)*.35;y=lp*Math.exp(-x*12)*1.6+Math.sin(2*Math.PI*n/100)*(1-Math.exp(-x*20))*.5;break;/* chiff: 숨 잡음 뒤 음 */
     case 3:ph+=(60+400*Math.exp(-x*30))/SQDOC;y=Math.sin(2*Math.PI*ph)*Math.exp(-x*5);break;/* thump: 내려가는 사인 */
     default:lp+=(r-lp)*.6;y=(lp*1.2+.5*Math.sin(2*Math.PI*n*1.9/100))*Math.exp(-x*8);}/* snare */
    t[n]=cl(Math.round(128+y*120),1,255);}lv.push(t);SQW.push({os:1,lv,len:N});continue;}
  const H=(i>=5&&i<=7)||i===36?null:sqHarm(i);
  for(let L=0;L<8;L++){/* 옥타브 L: 기본음 32.7·2^(L+1)–32.7·2^(L+2)Hz용. 그 범위 꼭대기에서도 DOC 나이퀴스트 아래인 배음만 */const fmax=SQDOC*.5/(32.7*Math.pow(2,L+2));const t=new Uint8Array(256);const y=new Float64Array(256);let mx=1e-9;
   if(!H){let s=i*977+1;const R=()=>{s=(s*16807)%2147483647;return s/2147483647*2-1;};let lp=0,hp=0,px=0;for(let n=0;n<256;n++){const r=R();if(i===6){lp+=(r-lp)*.25;y[n]=lp;}else if(i===7){y[n]=r-px;px=r;}else if(i===36){lp+=(r-lp)*.12;y[n]=lp+.15*Math.sin(2*Math.PI*n/256);}else y[n]=r;}}
   else{for(let h=1;h<=128&&h<=fmax;h++){const a=H[h];if(!a)continue;for(let n=0;n<256;n++)y[n]+=a*Math.sin(2*Math.PI*h*n/256);}}
   for(let n=0;n<256;n++)mx=Math.max(mx,Math.abs(y[n]));for(let n=0;n<256;n++)t[n]=cl(Math.round(128+y[n]/mx*126),1,255);lv.push(t);}
  SQW.push({os:0,lv,len:256});}
 return SQW;}
const SQSRC=['lfo1','lfo2','lfo3','env1','env2','env3','env4','vel','vel2','kbd','kbd2','wheel','pedal','xctrl','press','off'];
function sqT(T){return T<=0?0:.002*Math.pow(1.17,T);}/* 엔벨로프 시간(초), 근사 */
function sqI(v,p,S){sqBuild();v.S=S;v.ph=new Float64Array(3);v.hold=new Float64Array(3);v.os=new Float64Array(3);v.e=[0,1,2,3].map(()=>({st:0,v:0,from:0,t:0,T:0,to:0}));v.lf=[0,1,2].map(j=>({ph:(p['l'+(j+1)+'r']|0)?0:Math.random(),t:0,sh:0,hum:1+((p['l'+(j+1)+'h']|0)?(Math.random()-.5)*.2:0)}));
 v.f=new NLad();v.kc=0;v.m=new Float64Array(16);v.m[15]=0;v.g=[0,0,0,0];v.pf=[1,1,1];v.fc=1000;v.q=0;
 if((p.qcyc|0)===0)for(let i=0;i<3;i++)v.ph[i]=Math.random();/* CYC 켬: 건반마다 위상 0에서 다시 시작, 끔: 발진기가 계속 돌던 위치(무작위로 근사) */
 for(let j=0;j<4;j++)sqEnvGo(v,p,j,1);
 const pan=((p.pan??8)-7.5)/7.5;const a=(cl(pan,-1,1)+1)*Math.PI/4;v.pl=Math.cos(a);v.pr=Math.sin(a);}
function sqEnvGo(v,p,j,seg){const e=v.e[j],P='e'+(j+1);const tk=Math.pow(2,-((v.n-60)/12)*((p[P+'k']|0)/63));
 const lvs=1-((p[P+'v']|0)/63)*(1-v.vel);const L=[0,(p[P+'1']??63)/63*lvs,(p[P+'2']??63)/63*lvs,(p[P+'3']??63)/63*lvs];
 e.st=seg;e.from=e.v;e.t=0;
 if(seg===1){e.to=L[1];e.T=sqT(p[P+'a']|0)*tk*(1-((p[P+'w']|0)/63)*v.vel*.9);}
 else if(seg===2){e.to=L[2];e.T=sqT(p[P+'b']|0)*tk;}
 else if(seg===3){e.to=L[3];e.T=sqT(p[P+'c']|0)*tk;}
 else if(seg===4){e.to=0;e.T=sqT(p[P+'d']|0)*tk;}}
function sqRel(v,p){for(let j=0;j<4;j++)sqEnvGo(v,p,j,4);}
function sqRT(v){const p=v.S.p;for(let j=0;j<4;j++)sqEnvGo(v,p,j,1);}
/* 제어 갱신(64표본마다): 엔벨로프, LFO, 변조 소스 */
function sqCtl(v,p,S,dt){const m=v.m;
 for(let j=0;j<4;j++){const e=v.e[j];if(e.st&&e.st!==5){e.t+=dt;if(e.st===3&&e.t>=e.T){e.v=e.to;}else{const u=e.T<=0?1:Math.min(1,e.t/e.T);e.v=e.from+(e.to-e.from)*u;if(u>=1){if(e.st<3)sqEnvGo(v,p,j,e.st+1);else if(e.st===4)e.st=5;}}}m[3+j]=e.v;}
 for(let j=0;j<3;j++){const L=v.lf[j],P='l'+(j+1);const fr=.06*Math.pow(1.13,p[P+'f']??30)*L.hum;L.ph+=fr*dt;if(L.ph>=1){L.ph-=Math.floor(L.ph);L.sh=Math.random()*2-1;}L.t+=dt;
  const w=p[P+'w']|0,ph=L.ph;const y=w===0?1-4*Math.abs(ph-.5):w===1?2*ph-1:w===2?(ph<.5?1:-1):L.sh;
  const dl=sqT(p[P+'d']|0);const u=dl<=0?1:Math.min(1,L.t/dl);let dep=((p[P+'1']|0)+((p[P+'2']??63)-(p[P+'1']|0))*u)/63;const ms=p[P+'m']??15;if(ms!==15)dep*=sqSrc(v,ms,S);m[j]=y*dep;}
 m[7]=v.vel;m[8]=v.vel*v.vel;m[9]=(v.n-60)/64;m[10]=(v.n-36)/64;m[11]=S.mw||0;m[12]=1;m[13]=0;m[14]=0;m[15]=0;}
function sqSrc(v,i,S){return v.m[i|0]||0;}
function sqR(v,p,k,S){glide(v,p,k);const W=SQW;
 if(v.kc--<=0){v.kc=63;sqCtl(v,p,S,64*ISR);
  const m=v.m;/* 발진기 음높이(반음). 변조량 63 = 1옥타브(근사) */
  for(let i=0;i<3;i++){const P='o'+(i+1);const st=(p[P+'o']??0)*12+(p[P+'s']|0)+(p[P+'f']|0)/32+m[p[P+'a']??15]*(p[P+'b']|0)/63*12+m[p[P+'c']??15]*(p[P+'d']|0)/63*12;v.pf[i]=mtof(v.cn+(p.tune||0)+S.bend+st);
   const A='a'+(i+1);const lv=(p[A+'l']??(i?0:63))+m[p[A+'a']??15]*(p[A+'b']|0);v.g[i]=(p[A+'e']??1)>0&&lv>0?Math.pow(10,(Math.min(63,lv)-63)*.75/20):0;}
  /* 필터: FREQ 반음 단위(근사), KEYBD 63 = 1옥타브/옥타브 */
  const fr=(p.ffr??80)+m[p.fma??15]*(p.fmb|0)+m[p.fmc??15]*(p.fmd|0)+(v.cn-60)*(p.fkb|0)/63;v.fc=cl(25*Math.pow(2,fr/12),20,20000);v.q=(p.fq|0)/31*1.0;
  v.g[3]=Math.max(0,m[6]);}
 const e4=v.e[3];if(e4.st===5||(v.rel&&e4.v<=1e-4&&e4.st===4&&e4.t>=e4.T)){v.dead=true;return 0;}
 /* DOC: 전역 DOC 클럭 틱마다 발진기를 밀고 8비트 값을 붙잡는다 */
 const H=S.sqH;const sync=(p.qsync|0)>0,am=(p.qam|0)>0;
 for(let t=0;t<H.nt;t++){for(let i=0;i<3;i++){const w=W[p['o'+(i+1)+'w']|0]||W[0];const inc=v.pf[i]/SQDOC*(w.os?100/256:1);
   if(w.os){v.os[i]+=v.pf[i]/261.63;const n=v.os[i]|0;v.hold[i]=n<w.len?(w.lv[0][n]-128)/128:0;continue;}
   v.ph[i]+=inc;let wrap=false;if(v.ph[i]>=1){v.ph[i]-=Math.floor(v.ph[i]);wrap=true;}if(i===0)v.w1=wrap;if(i===1&&sync&&v.w1)v.ph[1]=0;
   const L=cl(Math.floor(Math.log2(Math.max(1,v.pf[i])/32.7))-1,0,7);v.hold[i]=(w.lv[L][(v.ph[i]*256)|0]-128)/128;}}
 let x=v.hold[0]*v.g[0]+(am?v.hold[1]*v.g[1]*(.5+.5*v.hold[0]):v.hold[1]*v.g[1])+v.hold[2]*v.g[2];
 x=x*.33+tiny();const y=v.f.run(x,v.fc,v.q*1.02,1);return y*v.g[3]*1.4;}
Object.assign(ENG,{sq8:[sqI,sqR,sqRel,sqRT]});POLY.sq8=8;
HOOK.sq8={prep(S){if(!S.sqH)S.sqH={acc:0,nt:0};sqBuild();},lfo(S){const H=S.sqH;if(!H)return;H.acc+=SQDOC*ISR;H.nt=H.acc|0;H.acc-=H.nt;}};
