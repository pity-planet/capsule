/* ===================== DEDICATED ENGINES: tb303, minimoog, juno-106, sh-101, ms-20, dx7 ===================== */
function sawB(ph,dt){return 2*ph-1-blep(ph,dt);}
function sqB(ph,dt,pw){let q=ph-pw;if(q<0)q+=1;return(ph<pw?1:-1)+blep(ph,dt)-blep(q,dt);}
function kn(k,a,b){return a*Math.pow(b/a,Math.max(0,Math.min(10,k))/10);}
/* analog style ADSR with RC segments; times in seconds */
class AEnv{constructor(){this.v=0;this.st=0;}on(){this.st=1;}off(){if(this.st&&this.st<4)this.st=4;}
 tick(a,d,s,r){switch(this.st){case 1:this.v+=(1.25-this.v)*(1-Math.exp(-1.47/Math.max(1,a*SR)));if(this.v>=1){this.v=1;this.st=2;}break;
  case 2:this.v=s+(this.v-s)*Math.exp(-4.6/Math.max(1,d*SR));break;case 4:this.v*=Math.exp(-4.6/Math.max(1,r*SR));if(this.v<1e-5){this.v=0;this.st=0;}break;}return this.v;}}
/* non-linear 4 pole transistor/OTA ladder, 2x oversampled. comp restores bass lost to resonance (ota ladders) */
class NLad{constructor(){this.s=new Float64Array(4);this.x1=0;}
 run(x,fc,r,drive,comp){const g=1-Math.exp(-Math.PI*Math.min(fc,SR*.45)/SR);const s=this.s;let o=0;const x0=this.x1;this.x1=x;
  for(let k=0;k<2;k++){const xi=k?x:(x0+x)*.5;const u=th(drive*xi-4*r*(s[3]-comp*xi));const t0=th(s[0]),t1=th(s[1]),t2=th(s[2]);s[0]+=g*(u-t0);s[1]+=g*(t0-t1);s[2]+=g*(t1-t2);s[3]+=g*(t2-th(s[3]));o+=s[3];}
  return o*.5;}}
/* korg 35 sallen key filters (ms-20), zero delay feedback with a saturating core */
class K35{constructor(hp){this.hp=hp;this.z1=0;this.z2=0;this.z3=0;}
 run(x,fc,K){const g=Math.tan(Math.PI*Math.min(fc,SR*.45)*ISR),G=g/(1+g);K=Math.max(.01,K);const a0=1/(1-K*G+K*G*G);
  if(!this.hp){let v=(x-this.z1)*G;const y1=v+this.z1;this.z1=y1+v;const S=-1/(1+g)*this.z3+(K-K*G)/(1+g)*this.z2;let u=a0*(y1+S);u=th(u);
   v=(u-this.z2)*G;const lp2=v+this.z2;this.z2=lp2+v;const y=K*lp2;v=(y-this.z3)*G;const l3=v+this.z3;this.z3=l3+v;return y/K;}
  let v=(x-this.z1)*G;const l1=v+this.z1;this.z1=l1+v;const y1=x-l1;const S=-G/(1+g)*this.z2+1/(1+g)*this.z3;let u=a0*(y1+S);u=th(u);const y=K*u;
  v=(y-this.z2)*G;const l2=v+this.z2;this.z2=l2+v;const h2=y-l2;v=(h2-this.z3)*G;const l3=v+this.z3;this.z3=l3+v;return y/K;}}
/* tb-303 diode ladder: four coupled stages with a high passed feedback path, 2x oversampled */
class Diode{constructor(){this.y1=0;this.y2=0;this.y3=0;this.y4=0;this.fh=0;this.fx=0;this.x1=0;}
 run(x,fc,k){const b=1-Math.exp(-2*Math.PI*Math.min(fc,SR*.4)/(2*SR)*1.6);const hc=1-Math.exp(-2*Math.PI*150/(2*SR));let o=0;const x0=this.x1;this.x1=x;
  for(let i=0;i<2;i++){const xi=i?x:(x0+x)*.5;const fb=th(k*this.y4);this.fh+=(fb-this.fh)*hc;const y0=xi-(fb-this.fh);
   this.y1+=2*b*(y0-this.y1+this.y2)*.5;this.y2+=b*(this.y1-2*this.y2+this.y3)*.5;this.y3+=b*(this.y2-2*this.y3+this.y4)*.5;this.y4+=b*(this.y3-2*this.y4)*.5;
   this.y1=th(this.y1);o+=this.y4;}return o*.5*(1+k*.3)*2.2;}}
function hp1(v,key,x,f){const a=Math.exp(-2*Math.PI*f*ISR);const p=v[key]||(v[key]={x:0,y:0});p.y=a*(p.y+x-p.x);p.x=x;return p.y;}

/* ---------------- TB-303 ---------------- */
function t3I(v,p){v.ph=Math.random();v.f=new Diode();v.amp=new AEnv();v.amp.on();v.meg=1;v.sq=0;v.acc=v.ac?1:0;v.sw=v.sw||0;v.t=0;v.gate=1;}
function t3RT(v){v.amp.on();v.meg=1;v.acc=v.ac?1:0;}
function t3Rel(v){v.gate=0;}
function t3R(v,p,k,S){glide(v,p,k);v.t++;const a=v.amp.tick(.003,3.2,0,.008);if(!v.gate&&v.amp.st!==4)v.amp.off();if(v.amp.st===0){v.dead=true;return 0;}
 const f=mtof(v.cn+(p.tune||0)+S.bend);const dt=f*ISR;v.ph+=dt;if(v.ph>=1)v.ph-=1;let o=sawB(v.ph,dt);if((p.wave|0)===1){const s=sqB(v.ph,dt,.5);v.sq+=(s-v.sq)*.35;o=v.sq*.9+o*.05;}
 const acc=(p.acc??5)/10;const dec=v.acc?.2:kn(p.dec??5,.2,2);v.meg*=Math.exp(-4.6/(dec*SR));
 const res=(p.res??5)/10;const tc=.012+res*.12;v.sw+=(v.acc*acc*v.meg-v.sw)*(1-Math.exp(-1/(tc*SR)));
 const em=(p.envmod??5)/10;let fc=314*Math.pow(2,(p.cut??5)/10*2.93)*Math.pow(2,-em*.7)*Math.pow(2,v.meg*em*4.2+v.sw*2.6);
 const y=v.f.run(hp1(v,'h0',o,44),fc,res*15.5);const g=a*(1+v.acc*acc*.9+v.sw*.5);return hp1(v,'h1',y,24)*g*vel(v)*.38;}

/* ---------------- Minimoog Model D ---------------- */
const MGR=[-7,-2,-1,0,1,2];/* LO 32' 16' 8' 4' 2' */
function mgOsc(w,ph,dt,isO3){switch(w|0){case 0:return 1-4*Math.abs(ph-.5);case 1:return isO3?-sawB(ph,dt):(1-4*Math.abs(ph-.5))*.5+sawB(ph,dt)*.5;case 2:return sawB(ph,dt);case 3:return sqB(ph,dt,.5);case 4:return sqB(ph,dt,.3);default:return sqB(ph,dt,.14);}}
function mgI(v,p){v.p1=Math.random();v.p2=Math.random();v.p3=Math.random();v.f=new NLad();v.fe=new AEnv();v.le=new AEnv();v.fe.on();v.le.on();v.d1=0;v.d2=0;v.d3=0;v.dt1=0;v.dt2=0;v.dt3=0;v.pk=0;}
function mgRT(v){v.fe.on();v.le.on();}
function mgRel(v){v.fe.off();v.le.off();}
function mgR(v,p,k,S){glide(v,p,k);const ds=p.dsw>0;const fe=v.fe.tick(kn(p.fa??0,.001,10),kn(p.fd??5,.004,35),(p.fs??5)/10,ds?kn(p.fd??5,.004,35):.01);
 const le=v.le.tick(kn(p.la??0,.001,10),kn(p.ld??5,.004,35),(p.ls??10)/10,ds?kn(p.ld??5,.004,35):.01);if(v.le.st===0){v.dead=true;return 0;}
 if(Math.random()<3e-5){v.dt1=Math.random()*2-1;v.dt2=Math.random()*2-1;v.dt3=Math.random()*2-1;}v.d1+=(v.dt1-v.d1)*2e-5;v.d2+=(v.dt2-v.d2)*2e-5;v.d3+=(v.dt3-v.d3)*2e-5;
 const mw=Math.max(S.mw,(p.mwd||0)/10);const n=Math.random()*2-1;v.pk=.97*v.pk+.03*n;const nz=(p.nzc|0)?v.pk*3:n;
 const f3=p.o3k>0?mtof(v.cn+12*MGR[p.o3r|0]+(p.o3f||0)+v.d3*.05):261.6*Math.pow(2,MGR[p.o3r|0]+(p.o3f||0)/12);const dt3=f3*ISR;v.p3+=dt3;if(v.p3>=1)v.p3-=1;const o3=mgOsc(p.o3w,v.p3,dt3,1);
 const mod=((1-(p.mm||0)/10)*o3+(p.mm||0)/10*nz)*mw;const pm=p.omod>0?mod*2:0;
 const base=v.cn+(p.tune||0)+S.bend+pm;const f1=mtof(base+12*MGR[p.o1r|0]+v.d1*.04),f2=mtof(base+12*MGR[p.o2r|0]+(p.o2f||0)+v.d2*.04);const dt1=f1*ISR,dt2=f2*ISR;
 v.p1+=dt1;if(v.p1>=1)v.p1-=1;v.p2+=dt2;if(v.p2>=1)v.p2-=1;
 const mix=(mgOsc(p.o1w,v.p1,dt1)*(p.m1||0)+mgOsc(p.o2w,v.p2,dt2)*(p.m2||0)+o3*(p.m3||0)*(p.o3k>0||(p.m3||0)>0?1:0)+nz*(p.mn||0)*.5)/10;
 const kt=[0,1/3,2/3,1][p.kc|0];const fc=1000*Math.pow(2,(p.cut||0)*1.1+fe*(p.ca||0)*.4+(v.cn-60)/12*kt+(p.fmod>0?mod*2:0));
 const y=v.f.run(mix,fc,(p.emp||0)/10*1.03,1.15+(p.mx||0)*.25,0);return y*le*vel(v)*.55;}

/* ---------------- Juno-106 ---------------- */
function jnI(v,p){v.ph=Math.random();v.sb=1;v.f=new NLad();v.e=new AEnv();v.e.on();v.ld=0;v.ga=0;}
function jnRT(v){v.e.on();}function jnRel(v){v.e.off();v.gr=1;}
function jnR(v,p,k,S){glide(v,p,k);const env=v.e.tick(kn(p.a??0,.0015,3),kn(p.d??5,.0015,12),(p.s??7)/10,kn(p.r??3,.0015,12));
 const gate=(p.vca|0)===1;if(gate){v.ga+=((v.gr?0:1)-v.ga)*.02;}const amp=gate?v.ga:env;if(v.e.st===0&&(!gate||v.ga<1e-4)){v.dead=true;return 0;}
 v.ld=Math.min(1,v.ld+1/(Math.max(1,kn(p.lfd??0,.001,3)*SR)));const lfo=S.jl*((p.lfd||0)>0?v.ld:1);
 const f=mtof(v.cn+12*((p.rng|0)-1)+(p.tune||0)+S.bend+lfo*(p.dlfo||0)/10*1.2);const dt=f*ISR;v.ph+=dt;if(v.ph>=1){v.ph-=1;v.sb=-v.sb;}
 const pw=(p.pwm|0)===1?.5-(p.pw||0)/10*.45:.5-(p.pw||0)/10*.45*(.5+.5*S.jl);let o=0;if(p.sw>0)o+=sawB(v.ph,dt);if(p.sq>0)o+=sqB(v.ph,dt,pw);o+=v.sb*(p.sub||0)/10*.9;o+=(Math.random()*2-1)*(p.nz||0)/10*.6;
 const hp=p.hpf|0;if(hp===0){const l=v.bl=(v.bl||0)+(o-(v.bl||0))*.006;o+=l*1.2;}else if(hp>=2)o=hp1(v,'hp',o,hp===2?225:700);
 const ev=(p.pol|0)?-env:env;const fc=8*Math.pow(2,(p.cut??6)*1.15+ev*(p.env||0)*.6+lfo*(p.flfo||0)*.3+(v.cn-60)/12*(p.kyb||0)/10);
 const y=v.f.run(o*.55,fc,(p.res||0)/10*1.05,1,.5);return y*amp*vel(v)*(p.lvl??8)/10*.7;}

/* ---------------- SH-101 ---------------- */
function shI(v,p){v.ph=Math.random();v.sc=0;v.f=new NLad();v.e=new AEnv();v.e.on();v.ga=0;}
function shRT(v){v.e.on();}function shRel(v){v.e.off();v.gr=1;}
function shR(v,p,k,S){glide(v,p,k);const env=v.e.tick(kn(p.a??0,.0015,4),kn(p.d??4,.002,10),(p.s??5)/10,kn(p.r??2,.002,10));
 const gate=(p.vca|0)===1;if(gate)v.ga+=((v.gr?0:1)-v.ga)*.02;const amp=gate?v.ga:env;if(v.e.st===0&&(!gate||v.ga<1e-4)){v.dead=true;return 0;}
 const lw=p.lfw|0;const lfo=lw===0?S.lfo:lw===1?(S.lfo>0?1:-1):lw===2?S.shv:(Math.random()*2-1);
 const f=mtof(v.cn+12*((p.rng|0)-1)+(p.tune||0)+S.bend+lfo*(p.vmod||0)/10*1.5);const dt=f*ISR;v.ph+=dt;if(v.ph>=1){v.ph-=1;v.sc=(v.sc+1)%4;}
 const ps=p.pwms|0;const pw=.5-(p.pw||0)/10*.45*(ps===0?.5+.5*lfo:ps===2?env:1);
 const sm=p.subm|0;const sub=sm===0?(v.sc%2<1?1:-1):sm===1?(v.sc<2?1:-1):(v.sc===0?1:-1);
 const o=sqB(v.ph,dt,pw)*(p.pls||0)/10+sawB(v.ph,dt)*(p.saw||0)/10+sub*(p.sub||0)/10*.9+(Math.random()*2-1)*(p.nz||0)/10*.6;
 const fc=8*Math.pow(2,(p.cut??5)*1.15+env*(p.env||0)*.6+lfo*(p.fmod||0)*.3+(v.cn-60)/12*(p.kyb||0)/10);
 const y=v.f.run(o*.6,fc,(p.res||0)/10*1.05,1.05,.45);return y*amp*vel(v)*.75;}

/* ---------------- MS-20 ---------------- */
function msI(v,p){v.p1=Math.random();v.p2=Math.random();v.h=new K35(true);v.l=new K35(false);v.e2=new AEnv();v.e2.on();v.e1=0;v.t=0;v.gate=1;v.hold=0;}
function msRT(v){v.e2.on();v.t=0;v.gate=1;}function msRel(v){v.gate=0;v.hold=kn(v.pp?v.pp.e2h:0,.001,5)*SR*(v.pp&&v.pp.e2h>0?1:0);}
function msR(v,p,k,S){v.pp=p;glide(v,p,k);v.t++;if(!v.gate){if(v.hold>0)v.hold--;else if(v.e2.st&&v.e2.st<4)v.e2.off();}
 const e2=v.e2.tick(kn(p.e2a??0,.001,10),kn(p.e2d??5,.002,10),(p.e2s??7)/10,kn(p.e2r??3,.002,10));if(v.e2.st===0){v.dead=true;return 0;}
 const dl=kn(p.e1d||0,.001,5)*SR*((p.e1d||0)>0?1:0);if(v.gate){if(v.t>dl)v.e1+=(1.2-v.e1)*(1-Math.exp(-1.5/Math.max(1,kn(p.e1a||0,.001,10)*SR)));v.e1=Math.min(1,v.e1);}else v.e1*=Math.exp(-4.6/Math.max(1,kn(p.e1r||3,.002,10)*SR));
 const mg=S.msmg;const pm=mg*(p.fm1||0)/10*12+v.e1*(p.fm2||0)/10*24;
 const base=v.cn+(p.tune||0)+S.bend+pm;const f1=mtof(base+12*(1-(p.v1s|0))),f2=mtof(base+12*(1-(p.v2s|0))+(p.v2p||0));const d1=f1*ISR,d2=f2*ISR;v.p1+=d1;if(v.p1>=1)v.p1-=1;v.p2+=d2;if(v.p2>=1)v.p2-=1;
 const w1=p.v1w|0;const o1=w1===0?1-4*Math.abs(v.p1-.5):w1===1?sawB(v.p1,d1):w1===2?sqB(v.p1,d1,.5-(p.v1pw||0)/10*.45):(Math.random()*2-1);
 const w2=p.v2w|0;const o2=w2===0?sawB(v.p2,d2):w2===1?sqB(v.p2,d2,.5):w2===2?sqB(v.p2,d2,.1):(sqB(v.p1,d1,.5)*sqB(v.p2,d2,.5));
 const x=(o1*(p.m1??8)+o2*(p.m2||0))/10*.7;
 const hf=10*Math.pow(2,(p.hcut||0)*1.08+mg*(p.mgh||0)*.3+e2*(p.egh||0)*.6);const lf=20*Math.pow(2,(p.lcut??7)*1.03+mg*(p.mgl||0)*.3+e2*(p.egl||0)*.6);
 const y=v.l.run(v.h.run(x,hf,(p.hpk||0)/10*1.98),lf,(p.lpk||0)/10*1.98);return y*e2*vel(v)*.8;}

/* ---------------- DX7: six operators, 32 algorithms, 4 rate 4 level envelopes ---------------- */
/* each algorithm: modulators of op1..op6, carriers, feedback [from,to] (operator numbers) */
const DXA=(()=>{const A=[];const d=(mods,car,fb)=>A.push({m:mods,c:car,fb});
 d({1:[2],3:[4],4:[5],5:[6]},[1,3],[6,6]);d({1:[2],3:[4],4:[5],5:[6]},[1,3],[2,2]);d({1:[2],2:[3],4:[5],5:[6]},[1,4],[6,6]);d({1:[2],2:[3],4:[5],5:[6]},[1,4],[4,6]);
 d({1:[2],3:[4],5:[6]},[1,3,5],[6,6]);d({1:[2],3:[4],5:[6]},[1,3,5],[5,6]);d({1:[2],3:[4,5],5:[6]},[1,3],[6,6]);d({1:[2],3:[4,5],5:[6]},[1,3],[4,4]);
 d({1:[2],3:[4,5],5:[6]},[1,3],[2,2]);d({1:[2],2:[3],4:[5,6]},[1,4],[3,3]);d({1:[2],2:[3],4:[5,6]},[1,4],[6,6]);d({1:[2],3:[4,5,6]},[1,3],[2,2]);
 d({1:[2],3:[4,5,6]},[1,3],[6,6]);d({1:[2],3:[4],4:[5,6]},[1,3],[6,6]);d({1:[2],3:[4],4:[5,6]},[1,3],[2,2]);d({1:[2,3,5],3:[4],5:[6]},[1],[6,6]);
 d({1:[2,3,5],3:[4],5:[6]},[1],[2,2]);d({1:[2,3,4],4:[5],5:[6]},[1],[3,3]);d({1:[2],2:[3],4:[6],5:[6]},[1,4,5],[6,6]);d({1:[3],2:[3],4:[5,6]},[1,2,4],[3,3]);
 d({1:[3],2:[3],4:[6],5:[6]},[1,2,4,5],[3,3]);d({1:[2],3:[6],4:[6],5:[6]},[1,3,4,5],[6,6]);d({2:[3],4:[6],5:[6]},[1,2,4,5],[6,6]);d({3:[6],4:[6],5:[6]},[1,2,3,4,5],[6,6]);
 d({4:[6],5:[6]},[1,2,3,4,5],[6,6]);d({2:[3],4:[5,6]},[1,2,4],[6,6]);d({2:[3],4:[5,6]},[1,2,4],[3,3]);d({1:[2],3:[4],4:[5]},[1,3,6],[5,5]);
 d({3:[4],5:[6]},[1,2,3,5],[6,6]);d({3:[4],4:[5]},[1,2,3,6],[5,5]);d({5:[6]},[1,2,3,4,5],[6,6]);d({},[1,2,3,4,5,6],[6,6]);return A;})();
const DXVEL=[0,70,86,97,106,114,121,126,132,138,142,148,152,156,160,163,166,170,173,174,178,181,184,186,189,190,194,196,198,200,202,205,206,209,211,214,216,218,220,222,224,225,227,229,230,232,233,235,237,238,240,241,242,243,244,246,246,248,249,250,251,252,253,254];
const DXLL=[0,5,9,13,17,20,23,25,27,29,31,33,35,37,39,41,42,43,45,46];const dxSOL=l=>l>=20?28+l:DXLL[Math.max(0,l|0)];
const DXEXP=[0,1,2,3,4,5,6,7,8,9,11,14,16,19,23,27,33,39,47,56,66,80,94,110,126,142,158,174,190,206,222,238,250];
function dxCurve(g,dep,cur){let s;if(cur===0||cur===3)s=(g*dep*329)>>12;else s=(DXEXP[Math.min(g,DXEXP.length-1)]*dep*329)>>15;return cur<2?-s:s;}
function dxLvlScale(n,p,o){const off=n-((p[o+'bp']??39)+21)-0;if(off>=0)return dxCurve(((off+1)/3)|0,p[o+'rd']||0,p[o+'rc']|0);return dxCurve(((-(off-1))/3)|0,p[o+'ld']||0,p[o+'lc']|0);}
/* envelope in the DX7's own log domain: level units are 1/256 octave, max 3840 */
class DXEnv{init(R,L,outl,rs){this.R=R;this.L=L;this.ol=outl;this.rs=rs;this.lv=0;this.down=true;this.adv(0);}
 adv(i){this.ix=i;if(i<4){let al=(dxSOL(this.L[i])>>1)*64+this.ol-4256;if(al<16)al=16;this.tg=al;this.rise=this.tg>this.lv;let q=((this.R[i]*41)>>6)+this.rs;q=Math.min(q,63);this.inc=(4+(q&3))*Math.pow(2,2+(q>>2))/256/64*(44100/SR);}}
 key(d){if(this.down===d)return;this.down=d;this.adv(d?0:3);}
 tick(){if(this.ix<3||(this.ix<4&&!this.down)){if(this.rise){if(this.lv<1716)this.lv=1716;this.lv+=Math.max(1,Math.floor(17-this.lv/256))*this.inc;if(this.lv>=this.tg){this.lv=this.tg;this.adv(this.ix+1);}}
  else{this.lv-=this.inc;if(this.lv<=this.tg){this.lv=this.tg;this.adv(this.ix+1);}}}return this.lv;}}
const DXLFO=[.062,.7,2.1,4.4,6.9,9.4,13.3,18.5,26,36,49];function dxLfoHz(s){const x=Math.max(0,Math.min(99,s))/10;const i=Math.min(9,Math.floor(x)),u=x-i;return DXLFO[i]+(DXLFO[i+1]-DXLFO[i])*u;}
const DXPMS=[0,.082,.16,.26,.48,.8,1.6,4],DXAMS=[0,.26,.5,1];
function dxI(v,p){const n=v.n+(p.dtr||0);v.op=[];v.ph=new Float64Array(6);v.out=new Float64Array(6);v.fb0=0;v.fb1=0;const velv=Math.round(v.vel*127);v.lt=0;v.ld=0;
 for(let i=1;i<=6;i++){const o='d'+i;let ol=dxSOL(p[o+'ol']??(i===1?99:0));ol+=dxLvlScale(n,p,o);ol=Math.min(127,ol)*32;const vv=((((p[o+'kvs']||0)*(DXVEL[velv>>1]-239)+7)>>3)<<4);ol=Math.max(0,ol+vv);
  const rs=((p[o+'krs']||0)*Math.min(31,Math.max(0,((n/3)|0)-7)))>>3;const e=new DXEnv();e.init([p[o+'r1']??99,p[o+'r2']??99,p[o+'r3']??99,p[o+'r4']??99],[p[o+'l1']??99,p[o+'l2']??99,p[o+'l3']??99,p[o+'l4']??0],ol,rs);
  let fr;const fc=p[o+'fc']??1,ff=p[o+'ff']||0;if((p[o+'fm']|0)===1)fr={fix:Math.pow(10,(fc&3)+ff/100)};else fr={r:(fc===0?.5:fc)*(1+ff/100),dt:((p[o+'dt']??7)-7)};
  v.op.push({e,fr,on:(p[o+'on']??1)>0});if((p.dosc??1)>0)v.ph[i-1]=0;else v.ph[i-1]=Math.random();}
 v.pe=new DXEnv();v.pe.init([p.pr1??99,p.pr2??99,p.pr3??99,p.pr4??99],[p.pl1??50,p.pl2??50,p.pl3??50,p.pl4??50],4064,0);v.pe.tg=0;}
function dxRT(v){v.op.forEach(o=>{o.e.down=false;o.e.key(true);});}
function dxRel(v){v.op.forEach(o=>o.e.key(false));}
function dxR(v,p,k,S){glide(v,p,k);const A=DXA[(p.dalg|0)%32];const fbs=p.dfb|0;
 /* lfo */S.dxl=S.dxl||0;v.lt++;const ld=Math.min(1,v.lt/Math.max(1,((p.dld||0)/99)*((p.dld||0)/99)*4*SR));const lv=S.dxlv*((p.dld||0)>0?ld:1);
 const pmd=(p.dpmd||0)/99*DXPMS[p.dpms|0]*lv;const amd=(p.damd||0)/99*(1-lv)*.5;
 const pl=(()=>{/* pitch eg approx: level 50 = 0, +-4 octaves */const pe=v.pe;return 0;})();
 const base=mtof(v.cn+(p.dtr||0)+(p.tune||0)+S.bend+pmd*12);let out=0,alive=false;const O=v.out;
 for(let i=5;i>=0;i--){const op=v.op[i];const lvl=op.e.tick();if(!(op.e.ix>=4&&lvl<=16)||op.e.ix<4)alive=alive||A.c.includes(i+1)&&(op.e.ix<4||lvl>16);
  const fr=op.fr.fix?op.fr.fix:base*op.fr.r*Math.pow(2,op.fr.dt*.0009);v.ph[i]+=fr*ISR;if(v.ph[i]>=1)v.ph[i]-=Math.floor(v.ph[i]);
  let m=0;const ms=A.m[i+1];if(ms)for(let j=0;j<ms.length;j++)m+=O[ms[j]-1];
  if(A.fb[1]===i+1&&fbs>0)m+=(v.fb0+v.fb1)*.5*Math.pow(2,fbs-8);
  const am=1-amd*DXAMS[p['d'+(i+1)+'ams']|0];const g=op.on?Math.pow(2,(lvl-3584)/256)*am:0;const y=sn(v.ph[i]+m)*g;O[i]=y;
  if(A.fb[0]===i+1){v.fb1=v.fb0;v.fb0=y;}}
 for(const c of A.c)out+=O[c-1];if(!alive&&v.rel){v.dead=true;return 0;}
 /* the DX7's 12 bit floating dac: keep 10 bits of mantissa */let y=out*.11;if(p.dac>0&&y!==0){const e=Math.pow(2,Math.ceil(Math.log2(Math.abs(y)))-10);y=Math.round(y/e)*e;}return y;}
