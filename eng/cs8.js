/* ---------------- Yamaha CS-80 (cs8) ----------------
   기준: Yamaha CS-80 사용 설명서(manualslib.com/manual/1150423: 28·47·53쪽 패널 번호, 엔벨로프·PW 설명, 사양표),
         Cherry Audio GX-80 문서(docs.cherryaudio.com/cherry-audio/instruments/gx-80/rankparam: IL·AL 극성, 릴리스가 IL로 돌아감, LPF가 HPF의 두 배 옥타브만큼 움직임)
   - 8음 폴리, 건반 하나에 채널 I과 II 두 줄(각각 VCO → HPF → LPF → VCA). MIX로 두 채널을 섞는다. 채널 II 디튠 약 ±1반음
   - VCO: FEET 16'–2', 톱니, 사각(PW 50%→90%, 채널마다 따로 도는 PWM LFO), 노이즈. 사인은 필터 뒤에서 VCA로(필터 영향 없음)
   - 필터: HPF·LPF 각각 12dB/oct, 각각 공진. 필터 엔벨로프는 IL(시작·끝 레벨, 아래로), AL(어택 레벨, 위로), A, D, R. 서스테인은 컷오프 슬라이더 자리.
     A: IL→AL, D: AL→0(슬라이더 자리), 떼면 R 동안 IL로. LPF는 HPF의 두 배 옥타브만큼 움직인다
   - VCA 엔벨로프 ADSR, LEVEL. 시간 범위(사양표): 어택 1ms–1s, 디케이 10ms–10s, 릴리스 10ms–10s
   - 터치 리스폰스(이니셜, 세기): BRILLIANCE(컷오프), LEVEL. LEVEL 슬라이더가 기본 음량이고 낮추면 세기에 따라 커진다
   - SUB OSCILLATOR(LFO): 사인, 톱니, 역톱니, 사각, 노이즈(랜덤), 0.7–60Hz, VCO·VCF·VCA 깊이
   - RING MODULATOR: 사인파 링 변조. SPEED, MODULATION(깊이), 속도 엔벨로프(ATTACK, DECAY, 깊이)
   - 근사: 필터를 포화 있는 2극 SVF로 대신함(공진 최대에서도 계속 울지는 않게 둠, 실기 자료로 확인 못함), 컷오프 범위(16Hz–16kHz)와 엔벨로프 폭(IL·AL 10 = LPF 5옥타브),
     PWM LFO 범위(0.1–20Hz), SUB OSC 깊이(VCO ±1옥타브, VCF ±2옥타브, VCA 100%), 링 모듈레이터 속도 범위(1Hz–1kHz)와 엔벨로프 폭(+4옥타브)·보이스마다 둔 것,
     터치 깊이(BRILLIANCE 10 = +3옥타브), 전체 BRILLIANCE ±2.5옥타브, 애프터터치 없음, 사인 파형의 약한 배음 없음 */
const CSF=[-12,0,12,24];
function csI(v,p,S){v.S=S;v.c=[0,1].map(i=>({s:new AnaOsc(),q:new AnaOsc(),h:new AnaSVF(),l:new AnaSVF(),pp:Math.random(),fe:-(p['il'+(i+1)]||0)/10*5,fst:1,ve:new AEnv(),sp:Math.random()}));
 v.c.forEach(c=>c.ve.on());v.rme=0;v.rst=1;v.rp=0;v.vl=cl(v.vel,0,1);}
function csRT(v){v.c.forEach(c=>{c.ve.on();c.fst=1;});v.rst=1;v.vl=cl(v.vel,0,1);}
function csRel(v){v.c.forEach(c=>{c.ve.off();c.fst=4;});v.rst=4;}
/* 필터 엔벨로프(옥타브 단위, LPF 기준): 1 IL→AL(RC, 목표를 넘는 충전), 2 AL→0, 3 유지 0, 4 →IL */
function csFe(c,p,k,i){const IL=-(p['il'+i]||0)/10*5,AL=(p['al'+i]||0)/10*5;
 switch(c.fst){case 1:{const tg=AL+(AL-IL)*.25;c.fe+=(tg-c.fe)*k['csFa'+i];if((AL>=IL&&c.fe>=AL)||(AL<IL&&c.fe<=AL)){c.fe=AL;c.fst=2;}break;}
  case 2:c.fe*=k['csFd'+i];if(Math.abs(c.fe)<1e-3)c.fst=3;break;case 3:c.fe=0;break;case 4:c.fe=IL+(c.fe-IL)*k['csFr'+i];break;}return c.fe;}
function csR(v,p,k,S){glide(v,p,k);const n=v.cn;const so=S.csSo;
 /* 링 모듈레이터 속도 엔벨로프: 누르면 ATTACK 동안 0→1, DECAY 동안 1→0 */
 if(v.rst===1){v.rme+=k.csRa;if(v.rme>=1){v.rme=1;v.rst=2;}}else v.rme*=k.csRd;
 const rf=k.csRs*Math.pow(2,v.rme*(p.rmed||0)/10*4);v.rp=(v.rp+rf*ISR)%1;const rd=(p.rmd||0)/10;const ring=1-rd+rd*Math.sin(2*Math.PI*v.rp);
 let out=0,alive=false;const mx=(p.mix??5)/10;
 for(let j=0;j<2;j++){const c=v.c[j],i=j+1;const e=c.ve.tick(k['csVa'+i],k['csVd'+i],(p['vs'+i]??8)/10,k['csVr'+i]);if(c.ve.st!==0&&!(c.ve.st===4&&c.ve.v<1e-4))alive=true;/* 릴리스가 -80dB 아래면 끝 */
  const g=(j?mx:1-mx);if(g<=0||c.ve.st===0)continue;
  const fe=csFe(c,p,k,i);
  const dt=Math.min(.45,mtof(n+CSF[p['ft'+i]??1]+(p.tune||0)+S.bend+(j?(p.det||0):0)+so*(p.sov||0)/10*12)*ISR);
  c.pp=(c.pp+k['csPs'+i]*ISR)%1;const pw=cl(.5+(p['pw'+i]||0)/10*.4+(p['pwm'+i]||0)/10*.2*(1-4*Math.abs(c.pp-.5)),.5,.95);
  const sw=c.s.run(dt,0,.5,-1),sq=c.q.run(dt,1,pw,c.s.wd);c.sp=(c.sp+dt)%1;
  let x=sw*(p['sw'+i]??(j?0:10))/10+sq*(p['sq'+i]||0)/10+(Math.random()*2-1)*(p['nz'+i]||0)/10*.7;if(p._mute)x=0;
  const tb=(p['tb'+i]||0)/10*3*v.vl,base=(p.bri||0)/2+tb+so*(p.sof||0)/10*2;
  const lf=16*Math.pow(2,(p['lp'+i]??7)*.9966+fe+base),hf=16*Math.pow(2,(p['hp'+i]||0)*.9966+fe*.5+base*.5);
  c.h.run(x*.5+tiny(),hf,cl((p['hr'+i]||0)/10+(p.res||0)/20,0,.97),.6);const y=c.l.run(c.h.hp,lf,cl((p['lr'+i]||0)/10+(p.res||0)/20,0,.97),.6);
  const sine=Math.sin(2*Math.PI*c.sp)*(p['sn'+i]||0)/10*.5;/* 사인은 필터 뒤 */
  const lvl=Math.min(1,(p['lv'+i]??10)/10+(p['tl'+i]||0)/10*v.vl);
  out+=(y+sine)*e*lvl*g;}
 if(!alive){v.dead=true;return 0;}
 const tr=1-(p.soa||0)/10*(.5-.5*so);return out*ring*tr*.6;}
Object.assign(ENG,{cs8:[csI,csR,csRel,csRT]});POLY.cs8=8;
HOOK.cs8={prep(S,p,k,n){for(const i of [1,2]){k['csVa'+i]=kn(p['va'+i]??2,.001,1);k['csVd'+i]=kn(p['vd'+i]??5,.01,10);k['csVr'+i]=kn(p['vr'+i]??4,.01,10);
   k['csFa'+i]=1-Math.exp(-1.609/(kn(p['fa'+i]??2,.001,1)*SR));k['csFd'+i]=Math.exp(-4.6/(kn(p['fd'+i]??5,.01,10)*SR));k['csFr'+i]=Math.exp(-4.6/(kn(p['fr'+i]??4,.01,10)*SR));k['csPs'+i]=kn(p['pws'+i]??5,.1,20);}
  k.csSr=kn(p.sos??5,.7,60);k.csRs=kn(p.rms??5,1,1000);k.csRa=1/Math.max(1,kn(p.rma??3,.001,5)*SR);k.csRd=Math.exp(-4.6/(kn(p.rmdc??5,.01,10)*SR));},
 lfo(S,p,k){const ph=(S.csph||0)+k.csSr*ISR;if(ph>=1)S.cssh=Math.random()*2-1;S.csph=ph%1;const a=S.csph,w=p.sow|0;
  S.csSo=w===0?Math.sin(2*Math.PI*a):w===1?2*a-1:w===2?1-2*a:w===3?(a<.5?1:-1):(S.cssh||0);},
 post(S,p,k,L,R,n){for(let i=0;i<n;i++){L[i]=hp1(S,'csdl',L[i],8);R[i]=hp1(S,'csdr',R[i],8);}}};/* 출력 커플링 */
