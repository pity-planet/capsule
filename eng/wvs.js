/* ---------------- Korg Wavestation (wvs) ----------------
   기준: Korg Wavestation 구조(사용 설명서 개념, Sound On Sound "Synth School" 웨이브 시퀀싱 해설, Wavestation Reloaded 해설 사이트)
   - 패치 = 웨이브 1개(single), 2개(dual), 4개(quad: A, B, C, D). 웨이브마다 음 높이(coarse/fine)와 레벨
   - 벡터 합성: 조이스틱 X(A ↔ C), Y(B ↔ D)로 4개를 섞는다. 믹스 엔벨로프는 점 5개(P0–P4)와 점 사이 시간 4개, 루프(0–3, 1–3, 2–3)
   - 웨이브 시퀀스: 스텝마다 웨이브, 길이(DURATION 1–499), 크로스페이드(XFADE, 다음 스텝으로 넘어가는 시간), 음 높이.
     루프 시작·끝 스텝, 앞으로(forward) 또는 앞뒤(back/forth, 처음과 끝 스텝은 두 번)
   - 웨이브마다 공진 없는 저역 통과 필터(컷오프, 키 트랙, 엔벨로프 1 양), 앰프 엔벨로프와 엔벨로프 1(레벨 4개, 시간 4개), LFO 2개
   근사
   - 원래 PCM 웨이브 대신 이 앱의 웨이브테이블 생성기에서 고른 한 주기 파형(이름은 성격에 맞춤)과 노이즈
   - DURATION 1단위 = 5ms(실기 내부 단위는 공개되지 않음), 노브 값 → 시간·주파수 곡선
   - 필터는 2극 버터워스(공진 없음), 엔벨로프·LFO는 웨이브마다가 아니라 패치에 하나, 시퀀스는 사용자 시퀀스 하나를 네 웨이브가 함께 씀,
     dual 패치는 X축으로 A ↔ B를 섞음 */
const WVW=[['sine',12,0],['triangle',12,.34],['saw',12,.67],['square',12,1],['pwm',2,.7],['organ',6,.3],['vocal ah',5,0],['vocal oo',5,1],['formant',1,.5],['digital 1',7,.2],['digital 2',7,.8],
 ['bell',9,.6],['glass',16,.5],['hollow',15,.8],['harmonix',13,.4],['growl',14,.7],['sync',3,.6],['fold',4,.5],['stair',11,.3],['chord',17,.5],['sq80 a',8,.2],['sq80 b',8,.7],['noise',-1,0]];
function wvWave(i,ph,f,u){const w=WVW[i]||WVW[0];if(w[1]<0){return Math.random()*2-1;}return wtRead(w[1],w[2],ph,f);}
/* Wavestation 엔벨로프: L0 → L1(T1) → L2(T2) → L3(T3, 서스테인), 건반을 떼면 T4 동안 0 */
function wvEnv(e,p,pre,T,rel){if(rel&&e.st<4){e.st=4;e.t=0;e.f=e.v;}e.t+=ISR;
 if(e.st<3){const a=e.st===0?(p[pre+'l0']??0)/99:e.st===1?(p[pre+'l1']??99)/99:(p[pre+'l2']??80)/99,b=e.st===0?(p[pre+'l1']??99)/99:e.st===1?(p[pre+'l2']??80)/99:(p[pre+'l3']??80)/99;
  const d=T[e.st];e.v=a+(b-a)*Math.min(1,e.t/d);if(e.t>=d){e.st++;e.t=0;}}
 else if(e.st===3)e.v=(p[pre+'l3']??80)/99;else{e.v=e.f*Math.exp(-e.t*6.9/T[3]);if(e.v<1e-4){e.v=0;e.st=5;}}return e.v;}
function wvI(v,p,S){v.S=S;v.O=[0,1,2,3].map(()=>({ph:Math.random(),f:new SVF(),st:0,t:0,dir:1,ph2:Math.random()}));v.ae={st:0,t:0,v:0};v.e1={st:0,t:0,v:0};v.me={st:0,t:0};v.pc=v.tn;v.rl=0;v.tt=0;}
function wvRT(v){v.ae={st:0,t:0,v:v.ae.v};v.e1={st:0,t:0,v:v.e1.v};v.me={st:0,t:0};v.rl=0;v.tt=0;for(const o of v.O){o.st=0;o.t=0;o.dir=1;}}
function wvRel(v){v.rl=1;}
/* 시퀀스 스텝 진행: o.st 지금 스텝, o.t 스텝 안 시간(초). 다음 스텝 [번호, 방향]을 돌려준다(-1 = 끝, 마지막 스텝 유지) */
function wvNext(p,o){const n=cl(p.nst|0||1,1,8),ls=cl((p.lps|0||1)-1,0,n-1),le=cl((p.lpe|0||n)-1,ls,n-1),ld=p.lpd|0,s=o.st;
 if(ld===2){/* back/forth: 끝에서 방향을 바꾸며 그 스텝을 한 번 더(처음과 끝 스텝은 두 번) */if(o.dir>0)return s>=le?[le,-1]:[s+1,1];return s<=ls?[ls,1]:[s-1,-1];}
 if(ld===1)return s>=le?[ls,1]:[s+1,1];return s+1<n?[s+1,1]:[-1,1];}
function wvR(v,p,k,S){
 v.pc=(p.port||0)>0?v.tn+k.wvPo*(v.pc-v.tn):v.tn;v.cn=v.pc;v.tt+=ISR;
 const ae=wvEnv(v.ae,p,'a',k.wvAt,v.rl),e1=wvEnv(v.e1,p,'e',k.wvEt,v.rl);if(v.ae.st===5){v.dead=true;return 0;}
 /* 믹스 엔벨로프 → (x, y) */
 let x=(p.jx||0)/100,y=(p.jy||0)/100;
 if(p.men|0){const m=v.me;const P=i=>[(p['mx'+i]||0)/100,(p['my'+i]||0)/100];if(m.st<4){m.t+=ISR;const d=k.wvMt[m.st];if(m.t>=d){m.t=0;m.st++;const lp=p.mlp|0;if(m.st===3&&lp>0)m.st=lp-1;}/* 루프: P3에 닿으면 시작점으로 */}
  const a=P(Math.min(m.st,4)),b=P(Math.min(m.st+1,4)),u=m.st>=4?0:Math.min(1,m.t/k.wvMt[m.st]);x=a[0]+(b[0]-a[0])*u;y=a[1]+(b[1]-a[1])*u;}
 if(p.jmw|0)y+=S.mw*(1-y);/* 조이스틱 대신 모듈레이션 휠이 Y축을 B 쪽으로 민다(근사) */const s=Math.abs(x)+Math.abs(y);if(s>1){x/=s;y/=s;}
 const str=p.str??2;const rest=(1-Math.abs(x)-Math.abs(y))/4;
 const W=str===0?[1,0,0,0]:str===1?[(1-x)/2,(1+x)/2,0,0]:[Math.max(0,-x)+rest,Math.max(0,y)+rest,Math.max(0,x)+rest,Math.max(0,-y)+rest];
 const lf1=S.wvl1*(k.wvL1d>0?Math.min(1,v.tt/k.wvL1d):1)*(((p.l1p||0)/99)+S.mw*.5);
 const nb=v.pc+(p.tune||0)+S.bend+e1*(p.e1p||0)/99*12+lf1*1;
 const fcb=(p.cut??80)/99*10,kt=(v.pc-60)/12*(p.kt??50)/99,fe=e1*(p.fenv||0)/99*7+S.wvl2*(p.l2c||0)/99*3;
 let out=0;const NN='abcd';
 for(let i=0;i<4;i++){if(W[i]<=1e-4)continue;const o=v.O[i],c=NN[i];const src=p['w'+c]|0;const lev=(p['l'+c]??99)/99;
  let n=nb+(p['c'+c]||0)+(p['f'+c]||0)/100,wi=src,wj=-1,xf=0;
  if(src===WVW.length){/* 사용자 웨이브 시퀀스 */const d=Math.max(1,p['s'+(o.st+1)+'d']??24)*.005,xd=Math.min(d,(p['s'+(o.st+1)+'x']||0)*.005);o.t+=ISR;
   const N=wvNext(p,o),nx=N[0];wi=p['s'+(o.st+1)+'w']|0;n+=p['s'+(o.st+1)+'p']||0;
   if(xd>0&&o.t>d-xd&&nx>=0){wj=p['s'+(nx+1)+'w']|0;xf=(o.t-(d-xd))/xd;}
   if(o.t>=d&&nx>=0){o.st=nx;o.dir=N[1];o.t=0;}}
  const f=mtof(n),dt=f*ISR;o.ph+=dt;if(o.ph>=1)o.ph-=1;
  let a=wvWave(wi,o.ph,f,o);if(wj>=0){const b=wvWave(wj,o.ph,f,o);a=a*(1-xf)+b*xf;}
  const g=gtan(20*Math.pow(2,cl(fcb+kt+fe,0,10.2)));o.f.run(a,g,1.4142);out+=o.f.lp*W[i]*lev;}
 return out*ae*(1+S.wvl2*(p.l2a||0)/99*.5)*(.5+.5*v.vel)*.4;}
Object.assign(ENG,{wvs:[wvI,wvR,wvRel,wvRT]});POLY.wvs=8;
HOOK.wvs={prep(S,p,k){const tm=v=>(v||0)<=0?1e-3:dX(v,.003,30,99);
  k.wvAt=[1,2,3,4].map(i=>tm(p['at'+i]));k.wvEt=[1,2,3,4].map(i=>tm(p['et'+i]));k.wvMt=[1,2,3,4].map(i=>tm(p['mt'+i]));
  k.wvPo=Math.exp(-1/(dX(p.port||0,.002,3,99)*SR));k.wvL1r=dX(p.l1r??40,.05,25,99);k.wvL2r=dX(p.l2r??30,.05,25,99);k.wvL1d=(p.l1d||0)>0?dX(p.l1d,.05,8,99):0;
  /* 쓰는 웨이브 표만 만든다(wk.js buildWT) */
  for(const c of 'abcd'){const w=WVW[p['w'+c]|0];if(w&&w[1]>=0)buildWT(w[1]);}for(let i=1;i<=8;i++){const w=WVW[p['s'+i+'w']|0];if(w&&w[1]>=0)buildWT(w[1]);}},
 post(S,p,k,L,R,n){dDC(S,L,R,n);},
 lfo(S,p,k){if(!S.wvA){S.wvA={ph:0};S.wvB={ph:0};}lfoAdv(S.wvA,k.wvL1r);lfoAdv(S.wvB,k.wvL2r);const sh=[1,3,2,2,4][p.l1w|0]??1;S.wvl1=(p.l1w|0)===3?-lfoS(2,S.wvA):lfoS(sh,S.wvA);S.wvl2=lfoS(1,S.wvB);}};
