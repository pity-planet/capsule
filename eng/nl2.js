/* ---------------- Clavia Nord Lead 1 / 2 (nl2) ----------------
   기준: Nord Lead 2 English User Manual v1.0(Clavia, 37–55쪽 패널 설명), Nord Lead 2·Nord Lead 사양표(nordkeyboards.com)
   - OSC1: 펄스, 톱니, 삼각, 사인(사인은 Nord Lead 2부터). OSC2: 펄스, 톱니, 삼각, 노이즈(색은 SEMITONES 노브, 오른쪽 끝이 백색)
   - OSC2 반음 ±5옥타브(60반음), FINE은 반음 안쪽, KBD TRACK 끄면 OSC2 음 높이 고정
   - FM: OSC1이 캐리어, OSC2가 모듈레이터인 선형 FM("deep linear FM"). 사인 + 삼각이 고전적 FM
   - RING MOD: 두 파형의 곱이 OSC2 자리에서 나온다. 링이 켜지면 FM 노브는 약 1옥타브 범위의 튠 노브가 된다. SYNC: OSC2가 OSC1 주기마다 다시 시작. 둘 다 켤 수 있음
   - 펄스 폭은 두 발진기 공통, 왼쪽 끝 = 사각. BALANCE로 OSC1/OSC2 비율
   - 필터: LP 12dB(2극), LP 24dB(4극), HP(가파름), BP(양쪽 12dB, 공진이 폭을 좁힘), NOTCH + LP 12dB. KBD TRACK 끔, 1/3, 2/3, 전체. DISTORTION(Nord Lead 2). VELOCITY: 엔벨로프 양을 세기에 따라
   - MOD ENV: 어택·디케이·양(±, 가운데 0), 목적지 FM 양, 펄스 폭, OSC2 피치. 건반을 누를 때마다 0에서 다시 시작
   - LFO1: 삼각, 톱니, 사각, S&H(계단 랜덤), 소프트 랜덤. 목적지 OSC1+2, OSC2, 필터, 펄스 폭, FM. LFO2: 삼각, OSC1+2 / 앰프 / 필터
   - 연주 모드 POLY, LEGATO(엔벨로프 다시 시작 안 함), MONO(다시 시작). 포르타멘토, 유니슨과 유니슨 디튠
   근사
   - 노브 값 → 시간·주파수 곡선, 모듈레이션 깊이 범위, 필터 구조(12dB와 BP·노치는 TPT SVF, 24dB·HP는 영지연 래더), 공진 최대의 자기 발진 여부, 디스토션 곡선
   - 유니슨은 보이스 안에서 3개로 쌓음. 모프·벨로시티 프로그래밍, 아르페지에이터, 노이즈 + 싱크의 "디지털 파형"은 넣지 않음. Nord Lead 1에는 사인·노치·디스토션이 없다(프리셋에서 쓰지 않음) */
function nlOsc(w,q,d,pw,naive){switch(w){case 0:return naive?(q<pw?1:-1):sqB(q,d,pw);case 1:return naive?2*q-1:sawB(q,d);case 2:return 1-4*Math.abs(q-.5);default:return Math.sin(2*Math.PI*q);}}
function nlI(v,p,S){v.S=S;v.U=[0,1,2].map(()=>({p1:Math.random(),p2:Math.random()}));v.fe=new DEnv();v.ae=new DEnv();v.fe.on(1);v.ae.on(1);v.mt=0;v.pc=v.tn;
 v.sv=new VSVF();v.sv2=new SVF();v.lad=new ZLad();v.nlp=0;v.o2=0;v.t=0;}
function nlRT(v){v.fe.on(0);v.ae.on(0);v.mt=0;}/* MOD ENV는 늘 0에서 다시 */
function nlRel(v){v.fe.off();v.ae.off();}
function nlR(v,p,k,S){
 v.pc=(p.port||0)>0?v.tn+k.nlPo*(v.pc-v.tn):v.tn;v.cn=v.pc;v.t++;
 const fe=v.fe.tick(k.nlFa,k.nlFd,k.nlFs,k.nlFr,0),ae=v.ae.tick(k.nlAa,k.nlAd,k.nlAs,k.nlAr,0);
 if(v.ae.st===0){v.dead=true;return 0;}
 /* MOD ENV: 어택 동안 0→1, 디케이 동안 1→0 */
 const ts=(v.mt++)*ISR;const me=(ts<k.nlMa?ts/k.nlMa:Math.exp(-(ts-k.nlMa)*6.9/k.nlMd))*(p.mamt||0)/64;const md=p.mdst|0;
 const L1=S.nll1*(p.l1a||0)/127,L2=S.nll2*(p.l2a||0)/127,l1d=p.l1d|0,l2d=p.l2d|0,mw=S.mw,mwd=p.mwd|0;
 const sr=p.sr|0,ring=sr>=2,sync=sr===1||sr===3;
 const tuneR=ring?(p.fm||0)/127*12-6:0;/* 링이 켜지면 FM 노브는 튠 */
 const pitchL=(l1d===0?L1*12:0)+(l2d===0?L2*2:0);
 const nb=v.pc+(p.tune||0)+S.bend+pitchL+tuneR;
 const fmI=cl((ring?0:(p.fm||0)/127)+(md===1?me:0)+(l1d===4?L1:0)+(mwd===2?mw:0),0,1.5)*3;/* FM 지수(라디안/2π 단위 근사) */
 const pw=cl(.5-((p.pw||0)/127+(md===2?me:0)+(l1d===3?L1*.5:0))*.49,.01,.99);
 const o2n=((p.o2kt??1)|0?nb:60+(p.tune||0)+tuneR)+(p.o2s||0)+(p.o2f||0)/64*.5+(md===3?me*48:0)+(l1d===1?L1*12:0)+(mwd===1?mw*24:0);
 const w1=p.o1w|0,w2=p.o2w|0,mix=(p.mix??0)/127;const uni=(p.uni|0)?3:1;
 let x=0;for(let ui=0;ui<uni;ui++){const u=v.U[ui];const dt=uni>1?(ui-1)*(p.udt??40)/127*.3:0;/* 유니슨 디튠 최대 ±30센트(근사) */
  const f1=mtof(nb+dt),f2=mtof(o2n+dt),d1=f1*ISR,d2=f2*ISR;
  u.p1+=d1;let wrap=false;if(u.p1>=1){u.p1-=1;wrap=true;}u.p2+=d2;if(u.p2>=1)u.p2-=1;if(sync&&wrap)u.p2=u.p1*d2/d1;
  let o2;if(w2===3){/* 노이즈: SEMITONES로 색(저역 통과), 오른쪽 끝이 백색 */const c=cl(((p.o2s||0)+60)/120,0,1);const a=c>=.99?1:1-Math.exp(-2*Math.PI*dX(c*127,60,20000)*ISR);v.nlp+=(Math.random()*2-1-v.nlp)*a;o2=v.nlp*(1.2-c*.5);}
  else o2=nlOsc(w2,u.p2,d2,pw,sync);
  let q=u.p1;if(fmI>0){q+=fmI*o2*.25;q-=Math.floor(q);}const o1=nlOsc(w1,q,d1,pw,fmI>0);
  const s2=ring?o1*o2:o2;x+=o1*(1-mix)+s2*mix;}
 x=(p._mute?0:x/Math.sqrt(uni)*.6)+tiny();
 /* 필터 */
 const kt=[0,1/3,2/3,1][p.kt|0]*(v.pc-60)/12;const ea=(p.fenv||0)/127*((p.fvel|0)?v.vel:1);
 const fc=20*Math.pow(2,(p.cut??90)/127*10+kt+fe*ea*7+(l1d===2?L1*4:0)+(l2d===2?L2*2:0)+(mwd===3?mw*4:0));
 const g=gtan(fc),r=(p.res||0)/127,ft=p.ft|0;let y;
 if(ft===1||ft===2){const kk=r*4.1;v.lad.run(x,g,kk,1);y=ft===1?v.lad.y[3]*(1+kk*.35):v.lad.hp4();}
 else{const kk=2*Math.pow(1-r,1.4)+.004;v.sv.run(x,g,ft===3?Math.max(.05,kk):kk);y=ft===0?v.sv.lp:ft===3?v.sv.bp:(v.sv.lp+v.sv.hp);if(ft===4){v.sv2.run(y,g,1.2);y=v.sv2.lp;}}
 if(p.dist|0)y=th(y*3)*.5;/* 디스토션: 약한 포화(근사) */
 const am=l2d===1?1+L2*.5:1;
 return y*ae*am*(p.gain??100)/127*(.6+.4*v.vel)*.7;}
Object.assign(ENG,{nl2:[nlI,nlR,nlRel,nlRT]});POLY.nl2=16;
HOOK.nl2={prep(S,p,k){
  k.nlFa=dAi((p.fa||0)<=0?1e-4:dX(p.fa,.0005,20));k.nlFd=dEc(dX(p.fd??60,.003,20));k.nlFs=(p.fs??64)/127;k.nlFr=dEc(dX(p.fr??40,.003,20));
  k.nlAa=dAi((p.aa||0)<=0?1e-4:dX(p.aa,.0005,20));k.nlAd=dEc(dX(p.ad??60,.003,20));k.nlAs=(p.as??127)/127;k.nlAr=dEc(dX(p.ar??30,.003,20));
  k.nlMa=(p.ma||0)<=0?1e-4:dX(p.ma,.0005,20);k.nlMd=dX(p.md??50,.003,20);k.nlPo=Math.exp(-1/(dX(p.port||0,.002,3)*SR));
  k.nlL1r=dX(p.l1r??64,.05,50);k.nlL2r=dX(p.l2r??64,.05,50);},
 post(S,p,k,L,R,n){dDC(S,L,R,n);},
 lfo(S,p,k){if(!S.nlA){S.nlA={ph:0};S.nlB={ph:0};}lfoAdv(S.nlA,k.nlL1r);lfoAdv(S.nlB,k.nlL2r);S.nll1=lfoS([1,2,3,4,5][p.l1w|0]??1,S.nlA);S.nll2=1-4*Math.abs(S.nlB.ph-.5);
  if((p.mwd|0)===0)S.nll1*=Math.max(S.mw,0)+(S.mw>0?0:1);}};/* 휠 목적지 LFO1: 휠이 LFO1 양을 정한다(휠을 쓰지 않으면 노브 양 그대로) */
