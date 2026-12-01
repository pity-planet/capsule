/* ===================== ProTracker MOD 재생 코어 (ptk): Amiga Paula =====================
   기준: ProTracker 2.3 재생 루틴의 동작(효과 명령 0–F, E0–EF, 주기 표, 비브라토 사인 표 32칸), Amiga Hardware Reference Manual(Paula 오디오:
   채널 4개, 8비트 부호 표본, 주기 레지스터 = 3,546,894.6Hz(PAL) ÷ 주기, 6비트 음량 0–64, 채널 0·3 왼쪽 / 1·2 오른쪽 하드 팬),
   pt2-clone의 출력 필터 회로값(A500: RC 저역 360Ω·0.1µF ≈ 4.42kHz, 고역 1390Ω·22µF ≈ 5.2Hz, LED 필터: 2차 샐런-키 10k·10k·6800p·3900p ≈ 3.09kHz Q 0.66;
   A1200: 저역 약 34kHz, 고역 5.2Hz)
   - 표본은 보간 없이 계단으로 나간다(영차 유지, eng/_zoh.js의 polyBLEP 계단)
   - 템포: CIA 타이머, 틱 길이 = 2.5 / BPM 초, 줄당 틱 수 = speed (Fxx: 32 미만은 speed, 이상은 BPM)
   - 주기 표: 파인튠 16단계 × 36음(C-1 856 … B-3 113). 슬라이드는 113–856에서 멈춘다
   - LED 필터: 노브(off / on / 곡의 E0x를 따름: E00 켜기, E01 끄기)
   - 건반 보이스: 고른 표본을 주기 단위(정수)로 양자화한 음높이로 연주(높은 음의 음정 오차도 실기처럼)
   근사: 파인튠 주기 표는 공식으로 만들어 실제 표와 1 정도 다를 수 있음, EFx(반전 루프)와 표본 교체 타이밍 같은 세부 버릇은 뺐다 */
const PT_CLK=3546894.6;
const PT_P0=[856,808,762,720,678,640,604,570,538,508,480,453,428,404,381,360,339,320,302,285,269,254,240,226,214,202,190,180,170,160,151,143,135,127,120,113];
const PT_PER=[...Array(16).keys()].map(f=>{const ft=f>7?f-16:f;return PT_P0.map(p=>Math.round(p*Math.pow(2,-ft/96)));});
const PT_VIB=[0,24,49,74,97,120,141,161,180,197,212,224,235,244,250,253,255,253,250,244,235,224,212,197,180,161,141,120,97,74,49,24];
function ptNote(per){let b=0,bd=1e9;for(let i=0;i<36;i++){const d=Math.abs(PT_P0[i]-per);if(d<bd){bd=d;b=i;}}return b;}
function ptWave(w,pos,dep,sh){const p=pos&63;let a;switch(w&3){case 1:a=(p&31)*8;if(p>=32)a=255-a;break;case 2:a=255;break;default:a=PT_VIB[p&31];}return((a*dep)>>sh)*(p<32?1:-1);}
class PTK{constructor(s){this.s=s;this.led=false;this.ord=0;this.row=0;this.tick=0;this.speed=6;this.bpm=125;this.tc=0;this.pd=0;this.pdc=0;this.brk=-1;this.jmp=-1;this.lp=-1;
  this.ch=[...Array(s.nch).keys()].map(i=>({z:new ZohCh(),sm:null,ft:0,per:0,op:0,vol:0,ov:0,ef:0,pm:0,tp:0,ps:0,vs:0,vd:0,vp:0,vw:0,ts:0,td:0,tp2:0,tw:0,off:0,gl:0,lr:0,lc:0,dl:-1,dn:null,pan:((i&3)===0||(i&3)===3)?-1:1}));this.doRow();}
 per(c,idx){return PT_PER[c.ft&15][cl(idx,0,35)];}
 trig(c,off){const sm=c.sm;if(!sm||!sm.d)return;let o=off||0;if(o>=sm.end){o=sm.ll>2?sm.ls:sm.end;}c.z.start(sm.d,o,sm.end,sm.ll>2?sm.ls:-1);}
 doRow(){const s=this.s,pat=s.pats[s.ord[this.ord]];if(!pat)return;
  for(let ci=0;ci<s.nch;ci++){const c=this.ch[ci],o=(this.row*s.nch+ci)*4;const b0=pat[o],b1=pat[o+1],b2=pat[o+2],b3=pat[o+3];
   const per=((b0&15)<<8)|b1,si=(b0&0xf0)|(b2>>4),ef=b2&15,pr=b3,x=pr>>4,y=pr&15;c.ef=ef;c.pm=pr;
   if(si>0&&si<=s.smp.length){c.sm=s.smp[si-1];c.vol=c.sm.vol;c.ft=c.sm.ft&15;}
   if(ef===14&&x===5)c.ft=y;
   if(per>0){const np=this.per(c,ptNote(per));
    if(ef===3||ef===5){c.tp=np;}else if(ef===14&&x===13&&y>0){c.dl=y;c.dn=np;}
    else{c.per=np;if(!(c.vw&4))c.vp=0;if(!(c.tw&4))c.tp2=0;let off=0;if(ef===9){if(pr)c.off=pr;off=c.off*256;}this.trig(c,off);}}
   switch(ef){case 3:if(pr)c.ps=pr;break;case 4:if(x)c.vs=x;if(y)c.vd=y;break;case 7:if(x)c.ts=x;if(y)c.td=y;break;
    case 11:this.jmp=pr;this.brk=this.brk<0?0:this.brk;break;case 12:c.vol=Math.min(64,pr);break;case 13:this.brk=Math.min(63,x*10+y);if(this.jmp<0)this.jmp=this.ord+1;break;
    case 15:if(pr>0){if(pr<32)this.speed=pr;else this.bpm=pr;}break;
    case 14:switch(x){case 0:this.led=!(y&1);break;case 1:c.per=Math.max(113,c.per-y);break;case 2:c.per=Math.min(856,c.per+y);break;case 3:c.gl=y;break;case 4:c.vw=y;break;case 7:c.tw=y;break;
     case 6:if(y===0)c.lr=this.row;else{if(c.lc===0)c.lc=y;else c.lc--;if(c.lc>0)this.lp=c.lr;}break;case 10:c.vol=Math.min(64,c.vol+y);break;case 11:c.vol=Math.max(0,c.vol-y);break;
     case 12:if(y===0)c.vol=0;break;case 14:if(this.pdc===0)this.pd=y;break;}break;}
   c.op=c.per;c.ov=c.vol;}}
 doTick(){const t=this.tick;for(const c of this.ch){const x=c.pm>>4,y=c.pm&15;c.op=c.per;c.ov=c.vol;
  switch(c.ef){case 0:if(c.pm){const a=[0,x,y][t%3];if(a){const i=PT_PER[c.ft&15].indexOf(c.per);const j=i<0?ptNote(c.per):i;c.op=this.per(c,j+a);}}break;
   case 1:c.per=Math.max(113,c.per-c.pm);c.op=c.per;break;case 2:c.per=Math.min(856,c.per+c.pm);c.op=c.per;break;
   case 3:case 5:if(c.tp){if(c.per<c.tp)c.per=Math.min(c.tp,c.per+c.ps);else c.per=Math.max(c.tp,c.per-c.ps);c.op=c.gl?this.per(c,ptNote(c.per)):c.per;}if(c.ef===5)this.vsl(c,x,y);break;
   case 4:case 6:c.op=c.per+ptWave(c.vw,c.vp,c.vd,7);c.vp+=c.vs;if(c.ef===6)this.vsl(c,x,y);break;
   case 7:c.ov=cl(c.vol+ptWave(c.tw,c.tp2,c.td,6),0,64);c.tp2+=c.ts;break;case 10:this.vsl(c,x,y);break;
   case 14:if(x===9&&y>0&&t%y===0)this.trig(c,0);if(x===12&&t===y){c.vol=0;c.ov=0;}if(x===13&&t===c.dl&&c.dn){c.per=c.op=c.dn;this.trig(c,0);c.dl=-1;}break;}}}
 vsl(c,x,y){c.vol=cl(c.vol+(x?x:-y),0,64);c.ov=c.vol;}
 adv(){this.tick++;if(this.tick>=this.speed){this.tick=0;if(this.pd>0){this.pd--;this.pdc=1;this.doTick();return;}this.pdc=0;const s=this.s;
  if(this.lp>=0){this.row=this.lp;this.lp=-1;}else if(this.jmp>=0){this.ord=this.jmp;this.row=Math.max(0,this.brk);this.jmp=-1;this.brk=-1;}else this.row++;
  if(this.row>=64){this.row=0;this.ord++;}if(this.ord>=s.len)this.ord=s.rst<s.len?s.rst:0;this.doRow();}else this.doTick();}
 run(sync,bpm,sep,lin){const spt=SR*2.5/(sync?bpm:this.bpm);if(++this.tc>=spt){this.tc-=spt;this.adv();}let l=0,r=0;
  for(const c of this.ch){if(c.op<=0)continue;const a=c.z.run(PT_CLK/Math.max(1,c.op)*ISR,lin)*c.ov/64;const pn=c.pan*sep;l+=a*(1-pn)*.5;r+=a*(1+pn)*.5;}
  return[l,r];}}
/* 건반 보이스: 표본 하나를 주기 단위로 */
function ptkI(v,p,S){const sg=S.song;const sm=sg&&sg.smp[(p.smp|0)-1];if(!sm||!sm.d||!sm.d.length){v.dead=true;return;}v.sm=sm;v.z=new ZohCh();v.z.start(sm.d,0,sm.end,sm.ll>2?sm.ls:-1);}
function ptkR(v,p,k,S){const e=v.env.tick(k.ae);if(v.env.st===0||!v.sm){v.dead=true;return 0;}const sm=v.sm;
 const per=Math.max(1,Math.round(428*Math.pow(2,-(v.n-48+(p.tune||0)+S.bend)/12)*Math.pow(2,-((sm.ft>7?sm.ft-16:sm.ft)||0)/96)));
 const y=v.z.run(PT_CLK/per*ISR,p.interp>0);if(!v.z.on&&Math.abs(v.z.cur)<1e-6&&Math.abs(v.z.cy)<1e-6){v.dead=true;}return y*e*sm.vol/64*vel(v)*.6;}
HOOK.ptk={Trk:PTK,prep(S,p,k){const a=p.amg|0;if(k.ptA!==a){k.ptA=a;k.ptLp=1-Math.exp(-2*Math.PI*(a?34000:4420.97)*ISR);k.ptHp=Math.exp(-2*Math.PI*5.2*ISR);k.ptG=gtan(3090.5);}},
 post(S,p,k,L,R,n){if(!S.ptF)S.ptF={l:[0,0,0],r:[0,0,0],sl:new SVF(),sr:new SVF()};const F=S.ptF;const led=p.led==1||(p.led==2&&S.tk&&S.tk.led);
  for(let i=0;i<n;i++){let a=L[i],b=R[i];F.l[0]+=(a-F.l[0])*k.ptLp;F.r[0]+=(b-F.r[0])*k.ptLp;a=F.l[0];b=F.r[0];
   if(led){F.sl.run(a,k.ptG,1/.66);F.sr.run(b,k.ptG,1/.66);a=F.sl.lp;b=F.sr.lp;}
   const ya=k.ptHp*(F.l[2]+a-F.l[1]);F.l[1]=a;F.l[2]=ya;const yb=k.ptHp*(F.r[2]+b-F.r[1]);F.r[1]=b;F.r[2]=yb;L[i]=ya;R[i]=yb;}}};
Object.assign(ENG,{ptk:[ptkI,ptkR,null,null]});POLY.ptk=8;
