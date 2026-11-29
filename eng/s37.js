/* ---------------- Moog Sub 37 (s37) ----------------
   기준: Moog Sub 37 사용 설명서(사양 61쪽, 필터 29쪽, 개요 9쪽) https://www.manualslib.com/manual/923162/Moog-Sub-37.html
   - 2음 패러포닉 아날로그. 발진기 2개(웨이브 노브 연속 변형) + 1옥타브 아래 사각 서브 + 노이즈 + 믹서 FEEDBACK(필터 출력을 다시 믹서로)
   - 필터: 무그 래더 20Hz–20kHz, 기울기 6/12/18/24dB(래더 단 출력 탭), MULTIDRIVE, 공진 최대에서 자기 발진.
     KB TRACK 최대 = 2:1(설명서), EG AMOUNT는 가운데 0의 양극
   - 엔벨로프 2개 DAHDSR(필터, 앰프). LFO 2개(삼각, 사각, 톱니, 램프, S&H), 0.01–1000Hz(사양)
   - DUO: 발진기 두 개가 각자 음높이를 갖는다. OSC 1은 가장 낮은 건반, OSC 2는 가장 높은 건반. 필터와 엔벨로프는 하나를 같이 씀(설명서·Moog 포럼)
   - OSC 2 HARD SYNC(OSC 1에), OSC 2 FREQUENCY ±7반음, 글라이드
   - 근사: 웨이브 노브 모양(삼각→톱니는 비대칭 삼각, 톱니→사각은 섞기, 사각→좁은 펄스는 폭 50%→5%), 엔벨로프 시간 범위(딜레이·홀드 0–10s,
     어택·디케이·릴리스 1ms–10s), LFO 노브 범위(0.05–100Hz), EG AMOUNT 1단위 = 1.2옥타브(최대 ±6옥타브), MULTIDRIVE 곡선, 믹서 FEEDBACK 이득,
     모드 버스는 LFO마다 PITCH·FILTER·WAVE 양과 휠 스위치로 줄임 */
function s37Wave(ph,dt,w){w=cl(w,0,10);if(w<10/3){const r=.5+.5*w*.3;return abAsym(ph,dt,Math.min(.9999,r));}
 if(w<20/3){const u=(w-10/3)*.3;return sawB(ph,dt)*(1-u)+sqB(ph,dt,.5)*u;}return sqB(ph,dt,.5-(w-20/3)*.3*.45);}
function s7I(v,p,S){v.S=S;v.p1=Math.random();v.p2=Math.random();v.ps=0;v.sb=1;v.f=new ABLad();v.fe=new ABEnv();v.ae=new ABEnv();v.fe.on();v.ae.on();v.pc1=v.tn;v.pc2=v.tn;v.fb=0;}
function s7RT(v){v.fe.on();v.ae.on();}
function s7Rel(v){v.fe.off();v.ae.off();}
function s7R(v,p,k,S){
 /* 음높이: DUO면 잡고 있는 건반 중 가장 낮은 음 → OSC 1, 가장 높은 음 → OSC 2 */
 let t1=v.tn,t2=v.tn;if((p.duo|0)&&S.held&&S.held.length&&!v.rel){t1=Math.min(...S.held);t2=Math.max(...S.held);}
 if(k.s7gl>0){v.pc1=t1+k.s7gl*(v.pc1-t1);v.pc2=t2+k.s7gl*(v.pc2-t2);}else{v.pc1=t1;v.pc2=t2;}v.cn=v.pc1;
 const fe=v.fe.tick(k.s7fdl,k.s7fa,k.s7fh,k.s7fd,ab10(p.fs??5),k.s7fr);
 const ae=v.ae.tick(k.s7adl,k.s7aa,k.s7ah,k.s7ad,ab10(p.as??10),k.s7ar);
 if(v.ae.st===0){v.dead=true;return 0;}
 const l1=S.s7l1*((p.l1w|0)?S.mw:1),l2=S.s7l2*((p.l2w|0)?S.mw:1);
 const pm=l1*ab10(p.l1p)*12+l2*ab10(p.l2p)*12,wm=l1*ab10(p.l1g)*5+l2*ab10(p.l2g)*5;
 const b=S.bend+(p.tune||0)+pm;
 const n1=v.pc1+12*((p.o1o??1)-1)+b,n2=v.pc2+12*((p.o2o??1)-1)+(p.o2f||0)+(p.o2b||0)*.1+b;/* BEAT: 미세 조정(1단위 = 10센트, 근사) */
 const f1=mtof(n1),f2=mtof(n2),d1=f1*ISR,d2=f2*ISR;
 v.p1+=d1;let wrap=false;if(v.p1>=1){v.p1-=1;wrap=true;v.sb=-v.sb;}
 v.p2+=d2;if(v.p2>=1)v.p2-=1;if((p.sync|0)&&wrap)v.p2=v.p1*d2/d1;
 const o1=s37Wave(v.p1,d1,(p.o1w??3.33)+wm),o2=s37Wave(v.p2,d2,(p.o2w??3.33)+wm);
 /* 서브: OSC 1의 1옥타브 아래 사각(OSC 1 주기마다 뒤집힘). 대역 제한은 OSC 1 랩에 맞춘 BLEP */
 v.ps+=d1*.5;if(v.ps>=1)v.ps-=1;const sub=sqB(v.ps,d1*.5,.5);
 const nz=Math.random()*2-1;
 let x=(o1*ab10(p.m1??10)+sub*ab10(p.ms)+o2*ab10(p.m2)+nz*ab10(p.mn)*.7)*.45+th(v.fb*ab10(p.mfb)*2.5)*.5+tiny();
 /* MULTIDRIVE: 필터 입력단 이득과 포화(OTA 앞단) */
 const md=ab10(p.mdr);x=th(x*(1+md*5))/(1+md*1.5);
 const ft=p.slp??3;
 const oc=Math.log2(20)+(p.cut??5)+fe*(p.feg||0)*1.2+(v.pc1-60)/12*ab10(p.kbt??5)*2+l1*ab10(p.l1f)*4+l2*ab10(p.l2f)*4;
 const y=v.f.run(x,Math.pow(2,oc),ab10(p.res)*1.04,.85+md*.6,ft+1,4);v.fb=y;
 return y*ae*.6;}
function s7Prep(S,p,k){k.s7fdl=(p.fdl||0)>0?kn(p.fdl,.01,10):0;k.s7fa=kn(p.fa??0,.001,10);k.s7fh=(p.fh||0)>0?kn(p.fh,.01,10):0;k.s7fd=kn(p.fd??5,.001,10);k.s7fr=kn(p.fr??3,.001,10);
 k.s7adl=(p.adl||0)>0?kn(p.adl,.01,10):0;k.s7aa=kn(p.aa??0,.001,10);k.s7ah=(p.ah||0)>0?kn(p.ah,.01,10):0;k.s7ad=kn(p.ad??5,.001,10);k.s7ar=kn(p.ar??3,.001,10);
 k.s7gl=(p.gl||0)>0?Math.exp(-1/(kn(p.gl,.001,5)*SR)):0;k.s7r1=kn(p.l1r??5,.05,100);k.s7r2=kn(p.l2r??5,.05,100);}
function s7LW(S,key,r,w){let ph=(S[key]||0)+r*ISR;if(ph>=1){ph-=1;S[key+'s']=Math.random()*2-1;}S[key]=ph;
 return w===0?1-4*Math.abs(ph-.5):w===1?(ph<.5?1:-1):w===2?1-2*ph:w===3?2*ph-1:(S[key+'s']||0);}
function s7Lfo(S,p,k){S.s7l1=s7LW(S,'s7p1',k.s7r1,p.l1s|0);S.s7l2=s7LW(S,'s7p2',k.s7r2,p.l2s|0);}
Object.assign(ENG,{s37:[s7I,s7R,s7Rel,s7RT]});POLY.s37=1;HOOK.s37={prep:s7Prep,lfo:s7Lfo,post:(S,p,k,L,R,n)=>abDC(S,'s7dc',L,R,n)};
