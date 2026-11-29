/* ---------------- Oberheim OB-Xa / OB-X (obx) ----------------
   기준: Sound On Sound "Oberheim OB-X, OB-Xa & OB-8" 회고 기사, Wikipedia Oberheim OB-Xa, Bristol(OB-Xa 에뮬레이터) 패널 설명서의 조작부 목록,
     vintagesynth 사양(보이스마다 VCO 2개 톱니/펄스, 4극 필터 12/24dB 전환, LFO 사인/사각/S&H)
     https://www.soundonsound.com/reviews/oberheim-obx-obxa-ob8  https://bristol.sourceforge.net/obxa.html
   - 8보이스. VCO 2개(CEM3340): 각자 톱니, 펄스 스위치(둘 다 켤 수 있음). OSC 1 레인지 32'–1' 옥타브 단위, OSC 2 FREQUENCY 16'–1' 반음 단위, OSC 2 DETUNE ±1반음
   - SYNC: OSC 2가 OSC 1에 동기. ENV: 필터 엔벨로프로 OSC 2 음높이를 쓸어 올린다(OB-Xa가 OB-X의 크로스 모드 대신 넣은 기능, SOS·Wikipedia)
   - X-MOD: 원래 OB-X의 크로스 모듈레이션. 여기서는 OSC 1 출력이 OSC 2 주파수를 지수 변조(OB-Xd와 같은 방향, 근사)
   - 필터: OB-Xa는 CEM3320. 2극/4극 스위치. 4극은 4단 출력과 4단 되먹임(자기 발진), 2극은 2단 출력과 2단 되먹임(공진은 있으나 자기 발진 없음, 근사)
     원래 OB-X는 SEM 계열의 이산 소자 12dB 상태 변수 필터: 필터 종류 'ob-x svf'로 고를 수 있다(Q 최대 약 12, 자기 발진 없음)
   - 필터 모듈레이션: MOD 노브가 필터 엔벨로프와 오디오 변조(OSC 1 전폭, OSC 2 half=1/4·full=1, 노이즈)의 전체 깊이를 정한다(Bristol). KBD 추적 켬/끔
   - 엔벨로프: 필터, 앰프 ADSR(CEM3310). LFO: 사인, 사각, S&H(노이즈 표본), 아무것도 안 고르면 삼각. DEPTH → OSC 1, OSC 2, FILTER / PWM → PW 1, PW 2
   - UNISON: 8보이스를 한 음에. VOICE DETUNE: 보이스 카드 허용 오차 크기(유니즌에서 퍼짐)
   - 근사: 노브 눈금(컷오프 20Hz–20kHz, 어택 1ms–10s, 디케이·릴리스 4ms–15s, LFO 0.05–30Hz, 글라이드 최대 5s), ENV → OSC 2 깊이 노브(실기는 스위치),
     PW 노브 하나를 두 발진기가 같이 씀, 노이즈는 필터 변조로만(오디오 믹서 없음) */
const OBV=8;
function obI(v,p,S){v.S=S;const T=abTol(S,'obtol',OBV);v.pc=v.tn;v.fe=new ABEnv();v.ae=new ABEnv();v.fe.on();v.ae.on();
 const uni=(p.uni|0)>0;const n=uni?OBV:1;const base=uni?0:abSlot(S,'obtol',OBV);v.u=[];
 for(let i=0;i<n;i++){const t=T[(base+i)%OBV];v.u.push({p1:Math.random(),p2:Math.random(),f:new ABLad(),sv:new ABSvf(),o1:0,t});}
 v.ts=uni?1:v.u[0].t.t;v.ug=1/Math.sqrt(n);}
function obRT(v){v.fe.on();v.ae.on();}
function obRel(v){v.fe.off();v.ae.off();}
function obR(v,p,k,S){
 v.pc=k.obgl>0?v.tn+k.obgl*(v.pc-v.tn):v.tn;v.cn=v.pc;const ts=v.ts;
 const fe=v.fe.tick(0,k.obfa*ts,0,k.obfd*ts,ab10(p.fs??5),k.obfr*ts);
 const ae=v.ae.tick(0,k.obaa*ts,0,k.obad*ts,ab10(p.as??10),k.obar*ts);
 if(v.ae.st===0){v.dead=true;return 0;}
 const lf=S.oblf,dep=cl(ab10(p.ldp)+S.mw,0,1),pwd=ab10(p.lpw);const tol=ab10(p.det??3);
 const pw=ab10(p.pw??5)*.48;/* 0 = 50% 사각, 10 = 2% 좁은 펄스 */
 const ft=p.ft??1,mod=ab10(p.fmod);let out=0;
 for(let i=0;i<v.u.length;i++){const u=v.u[i];
  const n1=v.pc+12*((p.o1r??2)-2)+u.t.a*tol+S.bend+((p.l1|0)?lf*dep*12:0);const f1=mtof(n1),d1=f1*ISR;
  u.p1+=d1;let wrap=false;if(u.p1>=1){u.p1-=1;wrap=true;}
  const pw1=cl(.5-pw-((p.p1|0)?(lf*.5+.5)*pwd*.45:0),.02,.5);
  let o1=0;if(p.o1s??1)o1+=sawB(u.p1,d1);if(p.o1p|0)o1+=sqB(u.p1,d1,pw1);u.o1=o1;
  const n2=v.pc+(p.o2f||0)+(p.o2d||0)+u.t.b*tol+S.bend+((p.oen|0)?fe*ab10(p.oea)*48:0)+((p.l2|0)?lf*dep*12:0)+ab10(p.xm)*o1*24;
  const f2=mtof(n2),d2=f2*ISR;u.p2+=d2;if(u.p2>=1)u.p2-=Math.floor(u.p2);else if(u.p2<0)u.p2-=Math.floor(u.p2);
  if((p.sync|0)&&wrap)u.p2=u.p1*d2/d1;/* OSC 1이 주기를 시작한 순간 OSC 2를 처음으로 */
  const pw2=cl(.5-pw-((p.p2|0)?(lf*.5+.5)*pwd*.45:0),.02,.5);
  let o2=0;if(p.o2s??1)o2+=sawB(u.p2,d2);if(p.o2p|0)o2+=sqB(u.p2,d2,pw2);
  const nz=Math.random()*2-1;
  const x=(o1+o2)*.3+tiny();
  /* 필터 CV(옥타브): 컷오프 + MOD × (엔벨로프 + 오디오 변조) + 건반 + LFO + 허용 오차 */
  const am=((p.f1m|0)?o1*.5:0)+[0,.25,1][p.f2m|0]*o2*.5+((p.fnz|0)?nz*.5:0);
  const oc=(p.cut??5)+mod*(fe+am)*8+((p.kbd??1)?(v.pc-48)/12:0)+((p.lf|0)?lf*dep*3:0)+u.t.f*tol;
  const fc=20*Math.pow(2,oc);let y;
  if(ft===2){u.sv.run(x*.9,Math.min(fc,SR*.45),.5+ab10(p.res)*11.5);y=u.sv.lp;}
  else if(ft===1)y=u.f.run(x,fc,ab10(p.res)*1.04,.9,4,4);
  else y=u.f.run(x,fc,ab10(p.res)*1.9,.9,2,2);
  out+=y;}
 return out*v.ug*ae*.85;}
function obPrep(S,p,k){k.obfa=kn(p.fa??0,.001,10);k.obfd=kn(p.fd??5,.004,15);k.obfr=kn(p.fr??5,.004,15);
 k.obaa=kn(p.aa??0,.001,10);k.obad=kn(p.ad??5,.004,15);k.obar=kn(p.ar??5,.004,15);
 k.obgl=(p.gl||0)>0?Math.exp(-1/(kn(p.gl,.001,5)*SR)):0;k.oblr=kn(p.lr??5,.05,30);p.mode=(p.uni|0)>0?1:0;}
function obLfo(S,p,k){S.obph=(S.obph||0)+k.oblr*ISR;if(S.obph>=1){S.obph-=1;S.obsh=Math.random()*2-1;}const ph=S.obph,w=p.lw|0;
 S.oblf=w===1?sn(ph):w===2?(ph<.5?1:-1):w===3?(S.obsh||0):1-4*Math.abs(ph-.5);}
Object.assign(ENG,{obx:[obI,obR,obRel,obRT]});POLY.obx=OBV;HOOK.obx={prep:obPrep,lfo:obLfo,post:(S,p,k,L,R,n)=>abDC(S,'obdc',L,R,n)};
