/* ---------------- Novation Bass Station II (bs2) ----------------
   기준: Novation Bass Station II 사용 설명서(조작부 설명과 파라미터 표). 디지털로 제어하는 아날로그라 값은 화면 단위(0–127, 양은 ±63)
   - 발진기 2개: 사인, 삼각, 톱니, 펄스. 레인지 16' 8' 4' 2', COARSE ±12반음, FINE ±100센트, 펄스 폭. OSC 1-2 SYNC(OSC 2가 OSC 1에 동기)
   - 서브 발진기: OSC 1 기준 -1/-2옥타브, 사인·좁은 펄스·사각. 믹서: OSC 1, OSC 2, SUB, 노이즈, 링 모듈레이터(1×2)
   - 필터: CLASSIC(12/24dB, LP·BP·HP 멀티모드)과 ACID(TB-303식 다이오드 래더 24dB LP). OVERDRIVE는 필터 앞, DISTORTION은 출력단
     OSC FILTER MOD(OSC 1로 컷오프 오디오 변조), 모드 엔벨로프·LFO2 깊이, 키 트래킹
   - 엔벨로프 2개(AMP, MOD ADSR). LFO 2개(삼각, 톱니, 사각, S&H), 딜레이. LFO1 → 피치, LFO2 → 필터·펄스 폭. 글라이드
   - ACID 필터는 open303(MIT)의 다이오드 래더 계수(eng/anb.js ABDiode), 4배 오버샘플
   - 근사: 0–127 눈금 → 실제 값(컷오프 20Hz–20kHz, 엔벨로프 2ms–10s/15s, LFO 0.05–100Hz, 글라이드 최대 2s),
     CLASSIC 필터를 OTA 상태 변수 2단으로(24dB는 같은 모드 두 단), 오버드라이브·디스토션 곡선, 서브 좁은 펄스 폭(25%) */
const BSO=4;
function bsWave(w,ph,dt,pw){switch(w|0){case 0:return sn(ph);case 1:return 1-4*Math.abs(ph-.5);case 2:return sawB(ph,dt);default:return sqB(ph,dt,pw);}}
function bsI(v,p,S){v.S=S;v.p1=Math.random();v.p2=Math.random();v.ps=0;v.pc=v.tn;v.ae=new ABEnv();v.me=new ABEnv();v.ae.on();v.me.on();
 v.dd=new ABDiode(SR*BSO);v.s1=new ABSvf();v.s2=new ABSvf();v.aa1=new BQ2().lp(SR*.45,.5412,SR*BSO);v.aa2=new BQ2().lp(SR*.45,1.3066,SR*BSO);v.xp=0;v.t=0;}
function bsRT(v){v.ae.on();v.me.on();v.t=0;}
function bsRel(v){v.ae.off();v.me.off();}
function bsR(v,p,k,S){v.t++;
 v.pc=k.bsgl>0?v.tn+k.bsgl*(v.pc-v.tn):v.tn;v.cn=v.pc;
 const ae=v.ae.tick(0,k.bsaa,0,k.bsad,cl((p.as??127)/127,0,1),k.bsar);const me=v.me.tick(0,k.bsma,0,k.bsmd,cl((p.ms??64)/127,0,1),k.bsmr);
 if(v.ae.st===0){v.dead=true;return 0;}
 /* LFO 딜레이: 건반을 누른 뒤 딜레이 시간에 걸쳐 깊이가 0에서 1로 */
 const dl=(d)=>d>0?cl(v.t*ISR/kn(d/12.7,.05,5),0,1):1;
 const l1=S.bsl1*dl(p.l1d||0),l2=S.bsl2*dl(p.l2d||0);
 const pm=l1*(p.lp1||0)/63*12+me*(p.mp||0)/63*12+S.bend+(p.tune||0);/* 1단위 = 12/63반음(±1옥타브), 근사 */
 const n1=v.pc+12*((p.o1r??1)-1)+(p.o1c||0)+(p.o1f||0)/100+pm,n2=v.pc+12*((p.o2r??1)-1)+(p.o2c||0)+(p.o2f||0)/100+pm;
 const f1=mtof(n1),f2=mtof(n2),d1=f1*ISR,d2=f2*ISR;
 v.p1+=d1;let wrap=false;if(v.p1>=1){v.p1-=1;wrap=true;}v.p2+=d2;if(v.p2>=1)v.p2-=1;if((p.sync|0)&&wrap)v.p2=v.p1*d2/d1;
 const pwm=l2*(p.lpw||0)/63*.45+me*(p.mpw||0)/63*.45;
 const o1=bsWave(p.o1w??2,v.p1,d1,cl((p.o1pw??64)/127+pwm,.05,.95)),o2=bsWave(p.o2w??2,v.p2,d2,cl((p.o2pw??64)/127+pwm,.05,.95));
 /* 서브: OSC 1 기준 -1/-2옥타브 */
 const so=(p.sbo|0)?.25:.5;v.ps+=d1*so;if(v.ps>=1)v.ps-=1;const sw=p.sbw|0;const sub=sw===0?sn(v.ps):sqB(v.ps,d1*so,sw===1?.25:.5);
 const nz=Math.random()*2-1;
 let x=(o1*(p.m1??127)+o2*(p.m2||0)+sub*(p.msb||0)+nz*(p.mn||0)*.6+o1*o2*(p.mrm||0))/127*.4+tiny();
 /* OVERDRIVE: 필터 앞 포화 */
 const od=(p.fod||0)/127;x=th(x*(1+od*6))/(1+od*2);
 /* 필터 CV(옥타브) */
 const oc=Math.log2(20)+(p.ff??64)/127*10+me*(p.fme||0)/63*5+l2*(p.fl2||0)/63*3+(v.pc-60)/12*(p.fkt??64)/127+o1*(p.fom||0)/127*3;
 const fc=Math.pow(2,oc),q=cl((p.fq||0)/127,0,1);let y;
 if((p.ftp|0)===1){/* ACID: 다이오드 래더, 4배 오버샘플(선형 보간 업샘플 → 4차 버터워스 다운샘플) */
  v.dd.set(fc,q);const x0=v.xp;v.xp=x;for(let i=0;i<BSO;i++){const xi=x0+(x-x0)*(i+1)/BSO;y=v.aa2.run(v.aa1.run(v.dd.run(xi*1.4)));}y*=.9;}
 else{const R=1-q*1.02,sh=p.fsh|0;/* CLASSIC: 공진 최대 근처에서 감쇠가 0 아래로(자기 발진, tanh로 크기 제한) */
  const pick=s=>sh===0?s.lp:sh===1?s.bp:s.hp;
  if((p.fsl??1)>0){v.s1.runR(x,fc,.9);const a=pick(v.s1);v.s2.runR(a,fc,R);y=pick(v.s2);}else{v.s2.runR(x,fc,R);y=pick(v.s2);}}
 /* DISTORTION: 출력단(비대칭 클리퍼) */
 const ds=(p.dst||0)/127;if(ds>0){const z=y*(1+ds*12);y=(th(z+.2*ds)-th(.2*ds))/(1+ds*3);}
 return y*ae*.8;}
function bsPrep(S,p,k){const T=(x,a,b)=>kn((x??0)/12.7,a,b);
 k.bsaa=T(p.aa??0,.002,10);k.bsad=T(p.ad??64,.002,15);k.bsar=T(p.ar??30,.002,15);k.bsma=T(p.ma??0,.002,10);k.bsmd=T(p.md??64,.002,15);k.bsmr=T(p.mr??30,.002,15);
 k.bsgl=(p.gl||0)>0?Math.exp(-1/(T(p.gl,.001,2)*SR)):0;k.bsr1=T(p.l1s??64,.05,100);k.bsr2=T(p.l2s??40,.05,100);}
function bsLW(S,key,r,w){let ph=(S[key]||0)+r*ISR;if(ph>=1){ph-=1;S[key+'s']=Math.random()*2-1;}S[key]=ph;return w===0?1-4*Math.abs(ph-.5):w===1?2*ph-1:w===2?(ph<.5?1:-1):(S[key+'s']||0);}
function bsLfo(S,p,k){S.bsl1=bsLW(S,'bsp1',k.bsr1,p.l1w|0);S.bsl2=bsLW(S,'bsp2',k.bsr2,p.l2w|0);}
Object.assign(ENG,{bs2:[bsI,bsR,bsRel,bsRT]});POLY.bs2=1;HOOK.bs2={prep:bsPrep,lfo:bsLfo,post:(S,p,k,L,R,n)=>abDC(S,'bsdc',L,R,n)};
