/* ===== OR–4 dsp worklet ===== */
const SR=sampleRate, ISR=1/sampleRate;
const SIN=new Float32Array(4097);for(let i=0;i<=4096;i++)SIN[i]=Math.sin(i/4096*Math.PI*2);
function sn(p){p-=Math.floor(p);const x=p*4096,i=x|0;return SIN[i]+(SIN[i+1]-SIN[i])*(x-i);}
const mtof=n=>440*Math.pow(2,(n-69)/12);
function blep(t,d){if(t<d){t/=d;return t+t-t*t-1}if(t>1-d){t=(t-1)/d;return t*t+t+t+1}return 0}
function th(x){if(x>3)return 1;if(x<-3)return -1;const q=x*x;return x*(27+q)/(27+9*q)}
const cl=(x,a,b)=>x<a?a:x>b?b:x;
const ZERO=new Float32Array(128);
function dk(sec){return Math.exp(-1/(Math.max(1e-4,sec)*SR));}

/* ---- envelope ---- */
class Env{constructor(){this.st=0;this.v=0;}
 on(hard){this.st=1;if(hard)this.v=0;}
 off(){if(this.st&&this.st<4)this.st=4;}
 tick(k){switch(this.st){
  case 1:if(k.an){this.v+=(1.3-this.v)*k.aa;}else this.v+=k.ai;if(this.v>=1){this.v=1;this.st=2;}break;
  case 2:this.v=k.s+(this.v-k.s)*k.dc;if(Math.abs(this.v-k.s)<1e-5){this.v=k.s;this.st=3;}break;
  case 3:this.v=k.s;break;
  case 4:this.v*=k.rc;if(this.v<2e-5){this.v=0;this.st=0;}break;}
  return this.v;}}
function ek(a,d,s,r,o){o=o||{};o.ai=1/Math.max(1,a*SR);o.aa=1-Math.exp(-1.466/Math.max(1,a*SR));o.dc=Math.exp(-1/(Math.max(5e-4,d)*SR*0.25));o.s=s;o.rc=Math.exp(-1/(Math.max(5e-4,r)*SR*0.25));return o;}

/* ---- filters ---- */
class SVF{constructor(){this.a=0;this.b=0;this.lp=0;this.bp=0;this.hp=0;}
 run(x,g,k){const v1=(this.a+g*(x-this.b))/(1+g*(g+k));const v2=this.b+g*v1;this.a=2*v1-this.a;this.b=2*v2-this.b;this.lp=v2;this.bp=v1;this.hp=x-k*v1-v2;return v2;}}
class Ladder{constructor(){this.s=new Float64Array(4);this.y=0;}
 run(x,g,res,drv,poles){const G=g/(1+g);const k=res*(poles===3?3.3:4.0);let u=th((x-k*this.y)*drv);
  for(let i=0;i<poles;i++){const v=(u-this.s[i])*G;const y=v+this.s[i];this.s[i]=y+v;u=i<poles-1?th(y*1.15)/1.15:y;}
  this.y=u;return u*(1+res*0.8)/Math.sqrt(drv);}}
const gtan=fc=>Math.tan(Math.PI*cl(fc,15,SR*0.45)*ISR);

/* ---- fft + wavetables ---- */
function fft(re,im,inv){const n=re.length;for(let i=1,j=0;i<n;i++){let b=n>>1;for(;j&b;b>>=1)j^=b;j^=b;if(i<j){let t=re[i];re[i]=re[j];re[j]=t;t=im[i];im[i]=im[j];im[j]=t;}}
 for(let len=2;len<=n;len<<=1){const an=2*Math.PI/len*(inv?1:-1),wr=Math.cos(an),wi=Math.sin(an),h=len>>1;
  for(let i=0;i<n;i+=len){let cr=1,ci=0;for(let j=0;j<h;j++){const a=i+j,b=a+h;const br=re[b]*cr-im[b]*ci,bi=re[b]*ci+im[b]*cr;re[b]=re[a]-br;im[b]=im[a]-bi;re[a]+=br;im[a]+=bi;const t=cr*wr-ci*wi;ci=cr*wi+ci*wr;cr=t;}}}
 if(inv)for(let i=0;i<n;i++){re[i]/=n;im[i]/=n;}}
const WTN=1024,WTF=16,WTL=[128,64,32,16,8,4];const WT=[];
function rng(s){return()=>{s=(s*16807)%2147483647;return s/2147483647;}}
function wtFrame(t,f,fr){const a=new Float64Array(WTN);const add=(h,amp,ph)=>{ph=ph||0;for(let i=0;i<WTN;i++)a[i]+=amp*Math.sin(2*Math.PI*h*i/WTN+ph);};
 switch(t){
 case 0:{const top=1+f*80;for(let h=1;h<=128;h++){const g=h<=top?1:Math.exp(-(h-top)*0.35);if(g<2e-3)break;add(h,g/h);}break;}
 case 1:{const c=1+f*22;for(let h=1;h<=64;h++)add(h,Math.exp(-Math.pow((h-c)/(1.2+c*0.12),2))+0.12/h);break;}
 case 2:{const w=0.5-f*0.46;for(let i=0;i<WTN;i++)a[i]=(i/WTN)<w?1:-1;break;}
 case 3:{const r=1+f*7;for(let i=0;i<WTN;i++){const x=i/WTN;a[i]=2*((x*r)%1)-1;}break;}
 case 4:{const g=1+f*7;for(let i=0;i<WTN;i++){const v=Math.sin(2*Math.PI*i/WTN)*g;a[i]=Math.asin(Math.sin(v*Math.PI/2))*2/Math.PI;}break;}
 case 5:{const V=[[730,1090,2440],[530,1840,2480],[270,2290,3010],[570,840,2410],[300,870,2240]];const p=f*4,i0=Math.min(3,Math.floor(p)),u=p-i0;const fm=V[i0].map((x,j)=>x+(V[i0+1][j]-x)*u);for(let h=1;h<=100;h++){const hz=h*130;let g=0;fm.forEach((F,j)=>{g+=Math.exp(-Math.pow((hz-F)/(90+j*40),2))*[1,.6,.35][j];});add(h,g+0.02/h);}break;}
 case 6:{const D=[[8,8,8,0,0,0,0,0,0],[8,3,8,0,0,0,0,0,0],[8,8,8,8,0,0,0,0,0],[6,8,8,6,0,0,0,0,0],[8,8,8,8,8,8,8,8,8],[0,0,8,8,8,0,0,0,8],[8,0,8,0,0,6,0,0,0],[8,8,4,0,0,0,0,0,8]];const H=[1,3,2,4,6,8,10,12,16];const p=f*7,i0=Math.min(6,Math.floor(p)),u=p-i0;for(let k=0;k<9;k++){const d=D[i0][k]+(D[i0+1][k]-D[i0][k])*u;if(d>0)add(H[k],Math.pow(10,(d-8)*3/20));}break;}
 case 7:{const r=rng(fr*7919+13);for(let h=1;h<=48;h++){if(r()<0.55)add(h,(r()*1.5)/Math.sqrt(h),r()*6.28);}break;}
 case 8:{for(let i=0;i<WTN;i++){const x=i/WTN;let v=Math.sin(2*Math.PI*x)+f*Math.sin(2*Math.PI*3*x+f*3)+(f>0.5?(x<0.5?0.6:-0.6)*(f-0.5)*2:0)+Math.sin(2*Math.PI*x*(1+Math.floor(f*5)))*0.4;a[i]=Math.round(v*8)/8;}break;}
 case 9:{const h=1+Math.round(f*15);add(h,1);add(1,0.3);break;}
 case 10:{const r=rng(fr*104729+7);let s=0;for(let i=0;i<WTN;i++){if(i%Math.max(1,(64-f*60)|0)===0)s=r()*2-1;a[i]=s*(0.4+f*0.6)+Math.sin(2*Math.PI*i/WTN)*(1-f)*0.8;}break;}
 case 11:{const st=Math.max(2,Math.round(16-f*14));for(let i=0;i<WTN;i++){const x=i/WTN;a[i]=Math.round((2*x-1)*st)/st;}break;}
 case 12:{const q=f*3,i0=Math.min(2,Math.floor(q)),u=q-i0;const W=[h=>h===1?1:0,h=>h%2?((((h-1)/2)%2)?-1:1)*8/(Math.PI*Math.PI*h*h):0,h=>2/(Math.PI*h)*(h%2?1:-1),h=>h%2?4/(Math.PI*h):0];for(let h=1;h<=128;h++){const g=W[i0](h)*(1-u)+W[i0+1](h)*u;if(g)add(h,g);}break;}
 case 13:{const N=1+Math.round(f*47);for(let h=1;h<=N;h++)add(h,1/Math.sqrt(h)*(h===N?(f*47%1||1):1),h*h*.3);break;}
 case 14:{for(let i=0;i<WTN;i++){const x=i/WTN;a[i]=Math.sin(2*Math.PI*x+f*5*Math.sin(2*Math.PI*2*x)+f*f*3*Math.sin(2*Math.PI*5*x));}break;}
 case 15:{for(let h=1;h<=96;h++)add(h,(h%2?1:1-f)/h*(h>48?.5:1));break;}
 case 16:{const P=[1,3,5,8,12,17,23,30,38];P.forEach((h,j)=>{const c=f*8;add(h,Math.exp(-Math.pow((j-c)/1.6,2))+.08/(j+1),j*1.7);});break;}
 case 17:{const A=[4,5,6,8,10,12],B=[10,12,15,20,24,30];add(1,.25);A.forEach(h=>add(h,(1-f)*.6/Math.sqrt(h/4)));B.forEach(h=>add(h,f*.6/Math.sqrt(h/10)));break;}
 }return a;}
function buildWT(t){t=t|0;if(WT[t]||t<0||t>17)return;const lv=WTL.map(()=>new Float32Array(WTF*(WTN+1)));const re=new Float64Array(WTN),im=new Float64Array(WTN);
 for(let fr=0;fr<WTF;fr++){const base=wtFrame(t,fr/(WTF-1),fr);re.set(base);im.fill(0);fft(re,im,false);const sr=re.slice(),si=im.slice();let norm=1;
  for(let L=0;L<WTL.length;L++){const H=WTL[L];for(let k=0;k<WTN;k++){const kk=k<=WTN/2?k:WTN-k;if(kk===0||kk>H){re[k]=0;im[k]=0;}else{re[k]=sr[k];im[k]=si[k];}}fft(re,im,true);
   if(L===0){let m=0;for(let i=0;i<WTN;i++)m=Math.max(m,Math.abs(re[i]));norm=m>0?1/m:1;}
   const o=lv[L],off=fr*(WTN+1);for(let i=0;i<WTN;i++)o[off+i]=re[i]*norm;o[off+WTN]=o[off];}}
 WT[t]=lv;}
function wtRead(t,pos,ph,f){const lv=WT[t];if(!lv)return 0;const mh=0.5*SR/Math.max(1,f);let L=0;while(L<WTL.length-1&&WTL[L]>mh)L++;const tb=lv[L];
 const fp=cl(pos,0,1)*(WTF-1);const f0=Math.min(WTF-2,fp|0),u=fp-f0;const x=ph*WTN,i=x|0,fr=x-i;const o0=f0*(WTN+1),o1=o0+WTN+1;
 const a=tb[o0+i]+(tb[o0+i+1]-tb[o0+i])*fr,b=tb[o1+i]+(tb[o1+i+1]-tb[o1+i])*fr;return a+(b-a)*u;}

/* ---- oscillator ---- */
function oscW(w,ph,dt,pw,p,f,wp){switch(w){
 case 0:return 2*ph-1-blep(ph,dt);
 case 1:{let y=ph<pw?1:-1;y+=blep(ph,dt);let t=ph-pw;if(t<0)t+=1;y-=blep(t,dt);return y;}
 case 2:return 4*Math.abs(ph-0.5)-1;
 case 3:return sn(ph);
 case 4:return wtRead(p.wt|0,wp,ph,f);
 case 5:return Math.random()*2-1;
 case 6:{const d=cl(0.5-wp*0.49,0.01,0.5);const q=ph<d?ph*0.5/d:0.5+(ph-d)*0.5/(1-d);return -sn(q+0.25);} /* phase distortion */
 case 7:{const s=Math.max(1,Math.round(2+wp*14));return Math.round(sn(ph)*s)/s;} /* stepped / chip */
 }return 0;}

/* ===================== TAPE ===================== */
const PG=4096,PGS=12,PGM=4095;
class TapeP extends AudioWorkletProcessor{
 constructor(o){super();const op=o.processorOptions||{};this.len=op.len|0;this.np=Math.ceil(this.len/PG);this.TN=op.tn||8;this.tr=[...Array(this.TN)].map(()=>new Array(this.np).fill(null));
  this.play=false;this.pos=0;this.fp=0;this.pend=null;this.rec=false;this.rt=0;this.rm=0;this.off=0;this.lo=false;this.li=0;this.lout=0;this.op=null;this.undo=[];this.redo=[];
  this.dirty=new Set();this.cnt=0;this.clip=null;this.spd=1;this.tspd=1;this.wow=0;this.wph=0;this.fph=0;this.brk=0;
  this.port.onmessage=e=>this.msg(e.data);}
 st(){this.port.postMessage({t:'us',u:this.undo.length,r:this.redo.length});}
 msg(m){switch(m.t){
  case 'play':this.pend={at:m.at,pos:m.pos|0};this.brk=0;this.spd=this.tspd;break;
  case 'stop':this.endOp();if(m.brake&&this.play){this.brk=1;}else{this.play=false;this.pend=null;}this.report(currentTime);break;
  case 'loc':this.endOp();this.pos=cl(m.pos|0,0,this.len-1);this.fp=this.pos;this.report(currentTime);break;
  case 'rec':if(!m.on||m.tr!==this.rt)this.endOp();this.rec=m.on;this.rt=m.tr;this.rm=m.mode;this.off=m.off|0;break;
  case 'loop':this.lo=m.on;this.li=m.i|0;this.lout=m.o|0;break;
  case 'spd':this.tspd=m.v;this.wow=m.wow||0;break;
  case 'undo':this.endOp();this.doU(this.undo,this.redo);break;
  case 'redo':this.endOp();this.doU(this.redo,this.undo);break;
  case 'lift':this.lift(m.tr,m.i|0,m.o|0,m.cut);break;
  case 'drop':this.drop(m.tr,m.pos|0);break;
  case 'erase':this.erase(m.tr,m.i|0,m.o|0);break;
  case 'rev':this.reverse(m.tr,m.i|0,m.o|0);break;
  case 'get':this.port.postMessage({t:'tracks',id:m.id,tr:this.tr.map(a=>{const r=[];a.forEach((p,i)=>{if(p)r.push([i,p.slice()]);});return r;})});break;
  case 'set':this.tr=[...Array(this.TN)].map(()=>new Array(this.np).fill(null));(m.tr||[]).forEach((list,t)=>list.forEach(([i,d])=>{if(i<this.np)this.tr[t][i]=d;}));this.undo=[];this.redo=[];this.sendAll();this.st();break;
 }}
 sendAll(){const pk=this.tr.map(a=>{const o=new Float32Array(this.np*8);a.forEach((p,i)=>{if(p)this.peak(p,o,i*8);});return o;});this.port.postMessage({t:'pkall',pk});}
 peak(p,o,off){for(let k=0;k<8;k++){let m=0;for(let j=k*512,e=j+512;j<e;j++){const v=p[j]<0?-p[j]:p[j];if(v>m)m=v;}o[off+k]=m;}}
 flush(){if(!this.dirty.size)return;const items=[];this.dirty.forEach(key=>{const t=Math.floor(key/1e6),pg=key%1e6;const p=this.tr[t][pg];const o=new Float32Array(8);if(p)this.peak(p,o,0);items.push([t,pg,o]);});this.dirty.clear();this.port.postMessage({t:'pk',items});}
 beg(t){if(!this.op||this.op.t!==t){this.endOp();this.op={t,pages:new Map()};}}
 snap(t,pg){if(!this.op.pages.has(pg)){const p=this.tr[t][pg];this.op.pages.set(pg,p?p.slice():null);}}
 endOp(){if(this.op&&this.op.pages.size){this.undo.push(this.op);if(this.undo.length>24)this.undo.shift();this.redo=[];this.st();}this.op=null;}
 doU(from,to){const op=from.pop();if(!op)return;const a=this.tr[op.t];const inv={t:op.t,pages:new Map()};op.pages.forEach((d,pg)=>{inv.pages.set(pg,a[pg]||null);a[pg]=d;this.dirty.add(op.t*1e6+pg);});to.push(inv);this.st();}
 w(t,wp,val,mode){if(wp<0||wp>=this.len)return;const pg=wp>>>PGS;if(!this.op)this.beg(t);this.snap(t,pg);let pa=this.tr[t][pg];if(!pa){if(val===0)return;pa=this.tr[t][pg]=new Float32Array(PG);}
  if(mode)pa[wp&PGM]+=val;else pa[wp&PGM]=val;if(pg!==this.ldp){this.dirty.add(t*1e6+pg);this.ldp=pg;}}
 rd(t,p){const pa=this.tr[t][p>>>PGS];return pa?pa[p&PGM]:0;}
 region(t,i,o,fn){this.endOp();this.beg(t);for(let p=i;p<o;p++){const pg=p>>>PGS;this.snap(t,pg);fn(p,pg);}for(let pg=i>>>PGS;pg<=(o-1)>>>PGS;pg++)this.dirty.add(t*1e6+pg);this.endOp();}
 lift(t,i,o,cut){if(o<=i)return;const c=new Float32Array(o-i);for(let p=i;p<o;p++)c[p-i]=this.rd(t,p);this.clip=c;if(cut)this.region(t,i,o,(p,pg)=>{const pa=this.tr[t][pg];if(pa)pa[p&PGM]=0;});this.port.postMessage({t:'clip',n:c.length});}
 drop(t,pos){const c=this.clip;if(!c)return;const o=Math.min(this.len,pos+c.length);this.region(t,pos,o,(p,pg)=>{let pa=this.tr[t][pg];if(!pa)pa=this.tr[t][pg]=new Float32Array(PG);pa[p&PGM]=c[p-pos];});}
 erase(t,i,o){if(o<=i)return;this.region(t,i,o,(p,pg)=>{const pa=this.tr[t][pg];if(pa)pa[p&PGM]=0;});}
 reverse(t,i,o){if(o<=i)return;const c=new Float32Array(o-i);for(let p=i;p<o;p++)c[p-i]=this.rd(t,p);this.region(t,i,o,(p,pg)=>{let pa=this.tr[t][pg];const v=c[o-1-p];if(!pa){if(v===0)return;pa=this.tr[t][pg]=new Float32Array(PG);}pa[p&PGM]=v;});}
 report(time){this.port.postMessage({t:'pos',pos:this.fp,time,play:this.play,spd:this.spd});}
 process(ins,outs){const n=outs[0][0].length;const inA=ins[0]&&ins[0][0];const TN=this.TN;const o=[];for(let t=0;t<TN;t++)o.push(outs[t][0]);const t0=currentTime;
  let start=-1;if(this.pend){const idx=Math.round((this.pend.at-t0)*SR);if(idx<n)start=Math.max(0,idx);}
  for(let i=0;i<n;i++){
   if(i===start){this.play=true;this.fp=this.pend.pos;this.pend=null;}
   if(!this.play){for(let t=0;t<TN;t++)o[t][i]=0;continue;}
   if(this.brk){this.spd*=0.99985;if(Math.abs(this.spd)<0.02){this.play=false;this.brk=0;this.spd=this.tspd;for(let t=0;t<TN;t++)o[t][i]=0;continue;}}
   else this.spd+=(this.tspd-this.spd)*0.0006;
   let sp=this.spd;if(this.wow>0){this.wph+=0.55*ISR;this.fph+=6.3*ISR;sp*=1+this.wow*(0.004*Math.sin(this.wph*6.2832)+0.0012*Math.sin(this.fph*6.2832));}
   const fp=this.fp;const unity=Math.abs(sp-1)<1e-3&&!this.brk;
   if(unity){const p=Math.round(fp),pg=p>>>PGS,of=p&PGM;
    for(let t=0;t<TN;t++){const pa=this.tr[t][pg];let v=pa?pa[of]:0;if(this.rec&&t===this.rt){const x=inA?inA[i]:0;if(this.rm===0)v=0;this.w(t,p-this.off,x,this.rm);}o[t][i]=v;}
   }else{const p0=Math.floor(fp),fr=fp-p0;for(let t=0;t<TN;t++){const a=this.rd(t,p0),b=this.rd(t,Math.min(this.len-1,p0+1));o[t][i]=a+(b-a)*fr;}}
   let np=fp+(unity?1:sp);if(unity)np=Math.round(np);
   if(this.lo&&this.lout>this.li){if(sp>0&&fp<this.lout&&np>=this.lout)np=this.li+(np-this.lout);else if(sp<0&&fp>=this.li&&np<this.li)np=this.lout-(this.li-np);}
   if(np>=this.len-1||np<0){this.play=false;this.endOp();this.port.postMessage({t:'end'});np=cl(np,0,this.len-1);}
   this.fp=np;}
  this.pos=Math.round(this.fp);
  if(++this.cnt%3===0)this.report(t0+n*ISR);
  if(this.cnt%10===0)this.flush();
  return true;}}
registerProcessor('tape',TapeP);

/* ===================== SYNTH ===================== */
const FMR=[0.5,1,1.5,2,2.5,3,3.5,4,4.5,5,6,7,8,9,10,11,12,13,14,15,16];
const FMA=[ /* mods[i]: list of modulators for op i (0-based); car */
 {m:[[1],[2],[3],[4],[5],[]],c:[0]},
 {m:[[1],[],[3],[4],[5],[]],c:[0,2]},
 {m:[[1],[],[3],[],[5],[]],c:[0,2,4]},
 {m:[[1],[2],[],[4],[5],[]],c:[0,3]},
 {m:[[1,2,3],[],[],[],[5],[]],c:[0,4]},
 {m:[[5],[5],[5],[5],[5],[]],c:[0,1,2,3,4]},
 {m:[[1],[],[],[],[],[]],c:[0,2,3,4,5]},
 {m:[[],[],[],[],[],[]],c:[0,1,2,3,4,5]}];
FMA.forEach(a=>{a.isC=[0,1,2,3,4,5].map(i=>a.c.includes(i));});
const OPLM=[0.5,1,2,3,4,5,6,7,8,9,10,10,12,12,15,15];
const OW=[];for(let w=0;w<8;w++){const t=new Float32Array(1025);for(let i=0;i<=1024;i++){const x=(i%1024)/1024;let v=0;const s=Math.sin(2*Math.PI*x);
 switch(w){case 0:v=s;break;case 1:v=x<.5?s:0;break;case 2:v=Math.abs(s);break;case 3:v=(x%0.5)<0.25?Math.abs(s):0;break;case 4:v=x<.5?Math.sin(4*Math.PI*x):0;break;case 5:v=x<.5?Math.abs(Math.sin(4*Math.PI*x)):0;break;case 6:v=x<.5?1:-1;break;case 7:v=x<.5?Math.pow(2,-x*20):-Math.pow(2,-(1-x)*20);break;}t[i]=v;}OW.push(t);}
function ow(w,ph){ph-=Math.floor(ph);const x=ph*1024,i=x|0;const t=OW[w];return t[i]+(t[i+1]-t[i])*(x-i);}
const OAT=[1e3,2.826,1.413,.706,.353,.176,.088,.044,.022,.011,.0055,.0028,.0014,.0007,.00035,.0001];
const ODT=[1e3,39.28,19.64,9.82,4.91,2.455,1.227,.613,.306,.153,.076,.038,.019,.0096,.0048,.0024];
const OCON=[[[0,1]],[[0],[1]],[[0,1,2,3]],[[0],[1,2,3]],[[0,1],[2,3]],[[0],[1,2],[3]]];
const SA=[.002,.008,.016,.024,.038,.056,.068,.08,.1,.25,.5,.8,1,3,5,8];
const SD=[.006,.024,.048,.072,.114,.168,.204,.24,.3,.75,1.5,2.4,3,9,15,24];
const SIDW=[1,2,4,8,3,5,6,7];
const AYV=[0,.0137,.0205,.0291,.0423,.0618,.0847,.1369,.1691,.2647,.3527,.4499,.5704,.6873,.8482,1];
const YMV=new Float32Array(32);for(let i=1;i<32;i++)YMV[i]=Math.pow(10,(i-31)*1.5/20);
const PSGCLK=[1e6,1773400,2e6];
const ORR=[0.5,1.5,1,2,3,4,5,6,8];
const HF=[205.3,304.4,369.6,522.7,540,800];
const VOW=[[730,1090,2440],[530,1840,2480],[270,2290,3010],[570,840,2410],[300,870,2240]];

function glide(v,p,k){if(v.cn!==v.tn){const g=(v.sl&&!(p.gl>0))?k.slc:k.gc;v.cn+=(v.tn-v.cn)*g;if(Math.abs(v.tn-v.cn)<1e-3)v.cn=v.tn;}}
function vel(v){return 0.25+0.75*v.vel;}

/* --- VA --- */
function vaI(v,p){v.drt=Math.random()*2-1;v.fv=1+(Math.random()-.5)*.1;v.p1=Math.random();v.p2=Math.random();v.p3=Math.random();v.ps=0;v.ss=new Float64Array(9);for(let j=0;j<9;j++)v.ss[j]=Math.random();v.f=new Ladder();v.sv=new SVF();v.hx=0;v.hy=0;v.o2=0;v.dr=Math.random()*2-1;v.at=1;v.aph=0;v.aph2=0;v.abp=new SVF();v.alp=0;v.ag=gtan(Math.min(mtof(v.n)*3,12000));v.ag2=gtan(9000);}
function atkR(v,p,k,f){v.at*=k.atd;if(v.at<1e-4)return 0;const a=v.at*p.atl;switch(p.atk|0){
 case 1:v.abp.run(Math.random()*2-1,v.ag,0.25);return v.abp.bp*a*2.5;
 case 2:v.aph+=f*4*ISR;return(sn(v.aph)*0.8+(Math.random()*2-1)*v.at*0.6)*a;
 case 3:v.aph+=f*2.76*ISR;v.aph2+=f*5.4*ISR;return(sn(v.aph)*.6+sn(v.aph2)*.4)*a;
 case 4:v.abp.run(Math.random()*2-1,v.ag2,0.6);return v.abp.hp*a;
 case 5:{v.aph+=f*ISR;v.aph-=Math.floor(v.aph);const s=2*v.aph-1;v.alp+=(s-v.alp)*v.at;return v.alp*a*1.2;}}return 0;}
function vaR(v,p,k,S){glide(v,p,k);const ae=v.env.tick(k.ae);if(v.env.st===0){v.dead=true;return 0;}const fe=v.fenv.tick(k.fe);const lfo=S.lfo;
 if(Math.random()<4e-5)v.drt=Math.random()*2-1;v.dr+=(v.drt-v.dr)*3e-5;const nt=v.cn+v.ofs+p.tune+lfo*p.vib+v.dr*p.drift*0.25+S.bend+fe*(p.penv||0);const f1=mtof(nt),d1=f1*ISR;
 const f2=f1*Math.pow(2,(p.o2s+p.o2f/100+fe*p.pm)/12),d2=f2*ISR;
 const wp=cl(p.wp+fe*p.wenv+lfo*p.wlfo,0,1);
 const pw1=cl(p.o1pw+lfo*p.lpw,0.03,0.97),pw2=cl(p.o2pw+lfo*p.lpw,0.03,0.97);
 let dd1=d1;if(p.fm>0)dd1=d1*(1+p.fm*4*v.o2);
 v.p1+=dd1;let wrap=false;if(v.p1>=1||v.p1<0){v.p1-=Math.floor(v.p1);wrap=true;}
 const w1=p.o1w|0;let o1;
 if(p.ssv>1){o1=0;const n=p.ssv|0;for(let j=0;j<n;j++){const fj=f1*k.ssf[j],dj=fj*ISR;let ph=v.ss[j]+dj;if(ph>=1)ph-=1;v.ss[j]=ph;o1+=w1===0?(2*ph-1-blep(ph,dj)):oscW(w1,ph,dj,pw1,p,fj,wp);}o1*=k.ssg;}
 else o1=oscW(w1,v.p1,Math.abs(dd1),pw1,p,f1,wp);
 v.p2+=d2;if(v.p2>=1)v.p2-=Math.floor(v.p2);if(p.sync>0&&wrap)v.p2=v.p1*d2/d1;
 const o2=(p.o2m>0||p.ring>0||p.fm>0)?oscW(p.o2w|0,v.p2,d2,pw2,p,f2,wp):0;v.o2=o2;
 let x=o1*p.o1m+o2*p.o2m;
 if(p.o3m>0){const f3=f1*k.o3r,d3=f3*ISR;v.p3+=d3;if(v.p3>=1)v.p3-=1;x+=oscW(p.o3w|0,v.p3,d3,0.5,p,f3,wp)*p.o3m;}
 if(p.sub>0){v.ps+=d1*0.5;if(v.ps>=1)v.ps-=1;x+=(v.ps<.5?1:-1)*p.sub*0.7;}
 if(p.nz>0)x+=(Math.random()*2-1)*p.nz;
 if(p.ring>0)x+=o1*o2*p.ring;
 if(p.atk>0)x+=atkR(v,p,k,f1);
 if(p.bits<16){x=Math.round(x*k.bq)/k.bq;}
 if(p.hpf>15){v.hy=k.hpa*(v.hy+x-v.hx);v.hx=x;x=v.hy;}
 let fc=p.cut*(1+(v.fv-1)*p.drift)*Math.pow(2,fe*p.fe*(1+v.ac*p.acc)*7+p.kt*(v.cn-60)/12+lfo*p.lcut*3+(v.vel-0.7)*p.vc*4+S.mw*2);
 const g=gtan(fc);const ft=p.ft|0;let y;
 if(ft===1||ft===2)y=v.f.run(x,g,p.res,1+p.drv*3,ft===1?4:3);
 else{const xx=p.drv>0?th(x*(1+p.drv*3)):x;v.sv.run(xx,g,2-2*p.res*0.985);y=ft===0?v.sv.lp:ft===3?v.sv.hp:ft===4?v.sv.bp:(v.sv.lp+v.sv.hp);}
 return y*ae*vel(v)*(1+v.ac*p.acc*0.6)*(1-p.lamp*(0.5+0.5*lfo))*0.32;}

/* --- FM6 --- */
function fmI(v){v.ph=new Float64Array(6);v.oe=[];for(let i=0;i<6;i++){const e=new Env();e.on(true);v.oe.push(e);}v.out=new Float32Array(6);v.fb1=0;v.fb2=0;}
function fmRel(v){v.oe.forEach(e=>e.off());}
function fmRT(v){v.oe.forEach(e=>e.on(false));}
function fmR(v,p,k,S){glide(v,p,k);const al=FMA[p.alg|0]||FMA[0];const f=mtof(v.cn+p.tune+S.lfo*p.vib+S.bend);const vm=1-p.vs*(1-v.vel);let out=0,alive=false;
 for(let i=5;i>=0;i--){const e=v.oe[i].tick(k.op[i]);if(al.isC[i]&&v.oe[i].st!==0)alive=true;let m=0;const ms=al.m[i];for(let j=0;j<ms.length;j++)m+=v.out[ms[j]];
  if(i===5)m+=p.fb*(v.fb1+v.fb2)*0.6;
  v.ph[i]+=f*k.r[i]*ISR;if(v.ph[i]>=1)v.ph[i]-=Math.floor(v.ph[i]);
  const y=sn(v.ph[i]+m)*e;if(i===5){v.fb2=v.fb1;v.fb1=y;}
  v.out[i]=y*k.l[i]*k.l[i]*2.2*vm;if(al.isC[i])out+=y*k.l[i];}
 if(!alive){v.dead=true;return 0;}return out*k.cn*vel(v)*0.4;}

/* --- OPL --- */
function oplI(v){v.ph=new Float64Array(4);v.oe=[];for(let i=0;i<4;i++){const e=new Env();e.on(true);v.oe.push(e);}v.o=new Float32Array(4);v.fb1=0;v.fb2=0;}
function oplR(v,p,k,S){glide(v,p,k);const tv=(p.vibr>0?Math.sin(S.oplv)*(p.vibr>1?14:7):0)/100;const f=mtof(v.cn+p.tune+tv+S.bend);const am=p.trem>0?1-(0.5+0.5*Math.sin(S.opla))*(p.trem>1?0.42:0.11):1;
 const con=OCON[p.con|0]||OCON[0];const nops=(p.con|0)>=2?4:2;let out=0,alive=false;
 for(let ci=0;ci<con.length;ci++){const ch=con[ci];let prev=0;for(let q=0;q<ch.length;q++){const i=ch[q];if(i>=nops)continue;const e=v.oe[i];let ev=e.tick(k.op[i]);if(p.egt>0&&e.st===3)e.st=4;
   let m=prev;if(i===0)m+=k.fb*(v.fb1+v.fb2)*0.5;v.ph[i]+=f*k.m[i]*ISR;if(v.ph[i]>=1)v.ph[i]-=Math.floor(v.ph[i]);
   const y=ow(k.w[i],v.ph[i]+m)*ev*k.tl[i]*am;if(i===0){v.fb2=v.fb1;v.fb1=y;}prev=y;if(q===ch.length-1){out+=y;if(e.st!==0)alive=true;}}}
 if(!alive){v.dead=true;return 0;}out=Math.round(out*2048)/2048;return out*vel(v)*0.33;}

/* --- SID --- */
function sidI(v){v.acc=0;v.macc=0;v.lf=0x7ffff8;v.nc=0;v.sv=new SVF();}
function sidR(v,p,k,S){glide(v,p,k);const e=v.env.tick(k.ae);if(v.env.st===0){v.dead=true;return 0;}
 const f=mtof(v.cn+p.tune+S.lfo*p.vib*0.5+S.bend),d=f*ISR;v.macc+=d*k.mr;let mw=false;if(v.macc>=1){v.macc-=Math.floor(v.macc);mw=true;}
 if(p.sync>0&&mw)v.acc=0;else{v.acc+=d;if(v.acc>=1)v.acc-=1;}
 v.nc+=d*16;let g=0;while(v.nc>=1&&g++<64){v.nc-=1;const b=((v.lf>>22)^(v.lf>>17))&1;v.lf=((v.lf<<1)|b)&0x7fffff;}
 const wf=SIDW[p.wf|0];let val=4095;
 if(wf&1){let t=v.acc<.5?v.acc*2:2-v.acc*2;if(p.ring>0&&v.macc>=0.5)t=1-t;val&=Math.round(t*4095);}
 if(wf&2)val&=Math.round(v.acc*4095);
 if(wf&4){const pw=cl(p.pw+S.lfo*p.lpw,0.02,0.98);val&=(v.acc>=pw?4095:0);}
 if(wf&8){const l=v.lf;const nv=((l>>22&1)<<7)|((l>>20&1)<<6)|((l>>16&1)<<5)|((l>>13&1)<<4)|((l>>11&1)<<3)|((l>>7&1)<<2)|((l>>4&1)<<1)|(l>>2&1);val&=nv<<4;}
 let x=(val/2047.5-1)*(Math.floor(e*255)/255);
 const fm=p.fmode|0;if(fm>0){const xx=p.chip<1?th(x*1.6):x;v.sv.run(xx,k.sg,k.sk);x=fm===1?v.sv.lp:fm===2?v.sv.bp:fm===3?v.sv.hp:fm===4?v.sv.lp+v.sv.hp:v.sv.lp+v.sv.bp;}
 return x*vel(v)*0.3;}

/* --- PSG --- */
function psgI(v){v.tp=0;v.np=0;v.lf=1;v.nb=1;v.ep=0;v.hx=0;v.hy=0;}
function psgR(v,p,k,S){glide(v,p,k);const e=v.env.tick(k.ae);if(v.env.st===0){v.dead=true;return 0;}
 const f=mtof(v.cn+p.tune+S.lfo*p.vib*0.5+S.bend);const clk=k.clk;const TP=Math.max(1,Math.round(clk/(16*f)));const fa=clk/(16*TP);
 v.tp+=fa*ISR;v.tp-=Math.floor(v.tp);const tone=v.tp<.5?1:0;
 v.np+=k.nr*ISR;let g=0;while(v.np>=1&&g++<64){v.np-=1;const b=(v.lf^(v.lf>>3))&1;v.lf=(v.lf>>1)|(b<<16);v.nb=v.lf&1;}
 const bit=(tone|(p.ton>0?0:1))&(v.nb|(p.non>0?0:1));const ym=p.chip>0;const tbl=ym?YMV:AYV;const steps=ym?32:16;let vol;
 const he=p.hwe|0;if(he>0){v.ep+=(fa/k.er)*ISR;let ph=v.ep;if(he>=5)ph=Math.min(ph,0.9999);else ph-=Math.floor(ph);let lv;
  if(he===1)lv=steps-1-Math.floor(ph*steps);else if(he===2)lv=Math.floor(ph*steps);
  else if(he===3||he===4){const q=Math.floor(ph*2*steps);lv=q<steps?(he===3?steps-1-q:q):(he===3?q-steps:2*steps-1-q);}
  else if(he===5)lv=steps-1-Math.floor(ph*steps);else lv=Math.floor(ph*steps);
  vol=tbl[cl(lv,0,steps-1)]*e;}
 else{const lv=Math.round(cl(p.lvl/15*e,0,1)*(steps-1));vol=tbl[lv];}
 const x=bit*vol;v.hy=0.995*(v.hy+x-v.hx);v.hx=x;return v.hy*vel(v)*0.55;}

/* --- organ --- */
function orgI(v,p,S){v.ph=new Float64Array(9);for(let i=0;i<9;i++)v.ph[i]=Math.random();v.pp=0;v.pe=1;v.ck=1;v.perc=!S.vs.some(x=>!x.rel&&!x.dead&&x!==v);}
function orgRel(v){v.ck=0.4;}
function orgR(v,p,k,S){const e=v.env.tick(k.ae);if(v.env.st===0){v.dead=true;return 0;}const f=mtof(v.n+p.tune+S.bend);let s=0;
 for(let i=0;i<9;i++){const db=k.db[i];if(db===0&&p.leak<=0)continue;let fi=f*ORR[i];while(fi>5900)fi*=0.5;v.ph[i]+=fi*ISR;if(v.ph[i]>=1)v.ph[i]-=1;const w=sn(v.ph[i]);s+=(w+0.02*sn(v.ph[i]*3))*(db+p.leak*0.05);}
 s*=0.12;if(v.perc&&p.perc>0){v.pe*=k.pd;v.pp+=f*(p.perc>1?3:2)*ISR;if(v.pp>=1)v.pp-=1;s+=sn(v.pp)*v.pe*k.pv;}
 if(v.ck>1e-3){v.ck*=0.997;s+=(Math.random()*2-1)*v.ck*p.click*0.25;}
 return s*e;}

/* --- electric piano --- */
function epI(v,p){const n=v.n;v.ph=0;v.pm=0;v.pb=0;v.e1=1;v.e2=1;v.e3=1;v.lp=0;v.hx=0;v.hy=0;const md=p.em|0;
 const base=(4.5*Math.pow(2,-(n-40)/20)+0.4)*p.dec*(md===2?0.55:1);v.k1=dk(base);v.k2=dk(0.08+0.3*(1-v.vel));v.k3=dk(md===2?0.02:0.06);}
function epR(v,p,k,S){if(v.rel)v.e1*=k.rk;v.e1*=v.k1;v.e2*=v.k2;v.e3*=v.k3;if(v.e1<1e-4){v.dead=true;return 0;}
 const f=mtof(v.cn+p.tune+S.bend);v.ph+=f*ISR;v.ph-=Math.floor(v.ph);const vl=v.vel,md=p.em|0;let y;
 if(md<2){const I=(0.12+p.hard*vl*1.4)*v.e2*(md===1?0.7:1);v.pm+=f*ISR;v.pm-=Math.floor(v.pm);y=sn(v.ph+I*sn(v.pm)*0.5);v.pb+=f*(md===1?7.6:6.9)*ISR;v.pb-=Math.floor(v.pb);y+=sn(v.pb)*p.bell*v.e3*vl*0.6;const a=p.bark*vl*(md===1?0.5:1);y=th((y+a*y*y)*(1+a*1.5));}
 else{const br=(0.3+p.hard*vl)*v.e2;y=sn(v.ph)+br*0.5*sn(2*v.ph)+br*0.3*sn(3*v.ph)+br*0.15*sn(5*v.ph);y+=(Math.random()*2-1)*v.e3*p.bell*0.3;const a=0.4+p.bark*vl;y=th((y+a*0.6*y*y)*(0.8+a*1.5));}
 v.hy=0.995*(v.hy+y-v.hx);v.hx=y;v.lp+=(v.hy-v.lp)*k.tc;return v.lp*v.e1*vel(v)*0.4;}

/* --- plucked string --- */
function plI(v,p){const f=mtof(v.n+p.tune);const N=SR/f;v.N=N;const L=Math.ceil(N)+8;v.b=new Float32Array(L);v.L=L;const M=Math.ceil(N);let lp=0;const tmp=new Float32Array(M);const col=0.05+p.col*0.95;
 for(let i=0;i<M;i++){lp+=(Math.random()*2-1-lp)*col;tmp[i]=lp;}const pos=Math.max(1,Math.round(N*p.pos*0.5));for(let i=0;i<M;i++)v.b[i]=(tmp[i]-(i>=pos?tmp[i-pos]:0))*(0.4+0.6*v.vel);v.w=M%L;v.prev=0;v.lpv=0;}
function plR(v,p,k,S){const e=v.env.tick(k.ae);if(v.env.st===0){v.dead=true;return 0;}const N=v.N-(1-k.br);let r=v.w-N;while(r<0)r+=v.L;const i0=Math.floor(r),fr=r-i0;const a=v.b[i0%v.L],b=v.b[(i0+1)%v.L];const d0=a+(b-a)*fr;
 const y=(v.rel?0.85:k.fb)*(k.br*d0+(1-k.br)*v.prev);v.prev=d0;v.b[v.w]=y;v.w=(v.w+1)%v.L;v.lpv+=(y-v.lpv)*k.bd;return v.lpv*e*0.7;}

/* --- drums --- */
function drumOn(S,n,vl,ac){const p=S.p;const pad=((n-36)%16+16)%16;const kit=p.kit|0;const tn=Math.pow(2,(p.tune+(p['t'+pad]||0))/12);const dc=p.dec*(p['d'+pad]??1);
 const v={pad,kit,t:0,tn,dc,vel:vl*(ac?1.3:1)*(p['l'+pad]??1),ph:0,ph2:0,a:1,a2:1,pe:1,dead:false,kill:0,age:S.age++,sv:new SVF(),sv2:new SVF(),lf:1,nh:0,n:n,rel:true,env:{st:1}};
 const pn=p['n'+pad]||0;v.pl=Math.cos((pn+1)*Math.PI/4);v.pr=Math.sin((pn+1)*Math.PI/4);
 const D=s=>dk(s*dc);
 switch(pad){case 0:v.ka=D(kit===1?0.32:0.45);v.kpe=dk(kit===1?0.03:0.04);break;case 1:v.ka=D(1.2);v.kpe=dk(0.06);break;
  case 2:v.ka=D(0.1);v.ka2=D(kit===1?0.2:0.16);v.g1=gtan(kit===1?2200:1500);break;case 3:v.ka=D(0.03);v.g1=gtan(2000);break;
  case 4:v.ka=D(0.18);v.g1=gtan(1100);break;
  case 5:v.ka=D(kit===1?0.045:0.06);v.g1=gtan(10000);v.g2=gtan(7000);v.m=new Float64Array(6);if(S.oh)S.oh.kill=1;break;
  case 6:v.ka=D(0.4);v.g1=gtan(10000);v.g2=gtan(7000);v.m=new Float64Array(6);S.oh=v;break;
  case 7:v.ka=D(1.1);v.g1=gtan(6000);v.g2=gtan(4000);v.m=new Float64Array(6);break;
  case 8:case 9:case 10:v.ka=D(0.35);v.kpe=dk(0.08);break;
  case 11:v.ka=D(0.3);v.g1=gtan(800);break;case 12:v.ka=D(0.035);break;case 13:v.ka=D(0.08);v.g1=gtan(6000);break;
  case 14:v.ka=D(0.2);v.kpe=dk(0.02);break;case 15:v.ka=D(0.16);v.kpe=dk(0.04);break;}
 S.vs.push(v);}
function dnz(v,kit){if(kit===2){if(++v.nh>=3){v.nh=0;const b=(v.lf^(v.lf>>3))&1;v.lf=(v.lf>>1)|(b<<16);}return(v.lf&1)?0.8:-0.8;}return Math.random()*2-1;}
function drR(v,p,k,S){const t=v.t++;const ts=t*ISR;let s=0;const kit=v.kit;const sq=x=>kit===2?(x>0?0.7:-0.7):x;
 switch(v.pad){
 case 0:case 1:{const boom=v.pad===1;v.pe*=v.kpe;const f=(boom?42:(kit===1?54:48))*v.tn+(boom?90:(kit===1?240:160))*v.tn*v.pe;v.ph+=f*ISR;v.a*=v.ka;s=sq(sn(v.ph))*v.a;if(ts<0.006)s+=(Math.random()*2-1)*(1-ts/0.006)*(kit===1?0.5:0.2);if(boom)s=th(s*1.8);break;}
 case 2:{v.a*=v.ka;v.a2*=v.ka2;v.ph+=185*v.tn*ISR;v.ph2+=330*v.tn*ISR;const tone=(sq(sn(v.ph))*0.6+sn(v.ph2)*0.4)*v.a;v.sv.run(dnz(v,kit),v.g1,1.2);s=tone*(kit===1?0.5:0.8)+v.sv.hp*v.a2*0.8;break;}
 case 3:{v.a*=v.ka;v.ph+=1700*v.tn*ISR;v.ph2+=480*v.tn*ISR;v.ph2-=Math.floor(v.ph2);const x=(sn(v.ph)*0.5+(v.ph2<.5?0.5:-0.5)*0.5)*v.a;v.sv.run(x,v.g1,1);s=v.sv.bp*2.5;break;}
 case 4:{const b=ts<0.033?Math.exp(-((ts%0.011)/0.0035)):0;if(ts>0.022)v.a*=v.ka;const env=Math.max(b,ts>0.022?v.a*0.7:0);v.sv.run(dnz(v,kit),v.g1,0.6);s=v.sv.bp*env*3;if(ts>0.03&&v.a<1e-4)v.dead=true;break;}
 case 5:case 6:case 7:{let m=0;if(kit===0||kit===3){for(let j=0;j<6;j++){v.m[j]+=HF[j]*v.tn*ISR*(v.pad===7?1.25:1);if(v.m[j]>=1)v.m[j]-=1;m+=v.m[j]<.5?1:-1;}m/=6;}else m=dnz(v,kit);
  v.sv.run(m,v.g1,1.0);v.sv2.run(v.sv.bp,v.g2,1.4);v.a*=v.ka;s=v.sv2.hp*v.a*2;break;}
 case 8:case 9:case 10:{v.pe*=v.kpe;const f=[80,120,170][v.pad-8]*v.tn*(1+0.6*v.pe);v.ph+=f*ISR;v.a*=v.ka;s=sq(sn(v.ph))*v.a;break;}
 case 11:{v.ph+=540*v.tn*ISR;v.ph2+=800*v.tn*ISR;v.ph-=Math.floor(v.ph);v.ph2-=Math.floor(v.ph2);v.a*=v.ka;const x=((v.ph<.5?1:-1)+(v.ph2<.5?1:-1))*0.5*v.a;v.sv.run(x,v.g1,0.8);s=v.sv.bp*1.6;break;}
 case 12:{v.ph+=2500*v.tn*ISR;v.a*=v.ka;s=sq(sn(v.ph))*v.a;break;}
 case 13:{const env=ts<0.02?ts/0.02:(v.a*=v.ka);v.sv.run(dnz(v,kit),v.g1,1);s=v.sv.hp*env*0.8;break;}
 case 14:{v.pe*=v.kpe;v.ph+=330*v.tn*(1+0.15*v.pe)*ISR;v.a*=v.ka;s=sq(sn(v.ph))*v.a;break;}
 case 15:{v.pe*=v.kpe;v.ph+=(80+3000*v.pe)*v.tn*ISR;v.a*=v.ka;s=sq(sn(v.ph))*v.a;break;}}
 if(v.a<1e-4&&ts>0.04)v.dead=true;if(ts>6)v.dead=true;return s*v.vel*0.7;}

/* --- sampler --- */
function smpI(v,p,S){const R=S.reg;let r=null;if(R.length){const vv=v.vel*127;for(const x of R){if(v.n>=x.lo&&v.n<=x.hi&&vv>=(x.lv||0)&&vv<=(x.hv??127)){r=x;break;}}if(!r){let best=1e9;for(const x of R){const d=Math.abs(x.root-v.n);if(d<best){best=d;r=x;}}}}
 v.r=r;v.sv=new SVF();if(!r){v.dead=true;return;}const L=r.d.length;const single=R.length===1;v.st=single?Math.floor(p.st*L):0;v.en=single?Math.max(v.st+2,Math.floor(p.en*L)):L-1;
 v.ls=(r.ls>=0&&!single)?r.ls:Math.floor(v.st+(v.en-v.st)*p.lst);v.le=(r.le>0&&!single)?r.le:v.en;v.lm=single?(p.lm|0):(r.lm|0);
 v.rev=p.rev>0;v.pos=v.rev?v.en-1:v.st;v.dir=v.rev?-1:1;v.g=r.g??1;v.fix=r.fix;}
function smpR(v,p,k,S){glide(v,p,k);const e=v.env.tick(k.ae);if(v.env.st===0){v.dead=true;return 0;}const r=v.r;if(!r){v.dead=true;return 0;}const d=r.d;
 const rate=(v.fix?1:Math.pow(2,(v.cn-r.root+p.tune+(r.tn||0)/100+S.bend)/12))*(r.sr/SR);
 const i=v.pos|0;if(i<0||i>=d.length-1){v.dead=true;return 0;}const fr=v.pos-i;let s=d[i]+(d[i+1]-d[i])*fr;
 v.pos+=rate*v.dir;
 if(v.lm===1&&v.dir>0&&v.pos>=v.le&&v.le>v.ls+2)v.pos-=(v.le-v.ls);
 else if(v.lm===2){if(v.dir>0&&v.pos>=v.le)v.dir=-1;else if(v.dir<0&&v.pos<=v.ls)v.dir=1;}
 else if(v.dir>0&&v.pos>=v.en)v.dead=true;else if(v.dir<0&&v.pos<=v.st)v.dead=true;
 if(p.bits<16)s=Math.round(s*k.bq)/k.bq;
 if(p.cut<17000){v.sv.run(s,gtan(p.cut*Math.pow(2,S.mw*2)),2-2*p.res*0.98);s=v.sv.lp;}
 return s*e*v.g*vel(v)*0.8;}

/* --- tracker key voice --- */
function trkI(v,p,S){const sg=S.song;const sm=sg&&sg.smp[(p.smp|0)-1];if(!sm||!sm.d.length){v.dead=true;return;}v.sm=sm;v.pos=0;}
function trkR(v,p,k,S){const e=v.env.tick(k.ae);if(v.env.st===0||!v.sm){v.dead=true;return 0;}const sm=v.sm,d=sm.d;const rate=8287.1*Math.pow(2,(v.n-48+p.tune+S.bend)/12)/SR;
 let pos=v.pos;if(pos>=sm.end){if(sm.ll>2)pos=sm.ls+((pos-sm.ls)%sm.ll);else{v.dead=true;return 0;}}const i=pos|0;const s=p.interp>0?d[i]+((d[i+1]||0)-d[i])*(pos-i):d[i];v.pos=pos+rate;return s*e*sm.vol/64*vel(v)*0.6;}

/* --- line input --- */
function inpI(v){}
function inpR(v,p,k,S){const e=v.env.tick(k.ae);if(v.env.st===0){v.dead=true;return 0;}return 0;}


/* --- piano: additive strings with inharmonic partials, detuned unison pairs, hammer, dampers --- */
function pnI(v,p,S){const n=v.n+(p.tune||0);const f=mtof(n);v.f0=f;const vel=v.vel;const hb=Math.min(1,p.hard*(.35+.75*vel));
 const B=1e-4*(.3+(p.inh??.5)*2)*(1+Math.pow(2,(n-60)/12*1.1));const Nmax=Math.max(3,Math.min(26,Math.floor(Math.min(9500,SR*.44)/f)));
 const Tn=Math.max(.6,(p.dec??1)*22*Math.pow(2,-(n-21)/12*.62));const pos=p.pos??.12;const cut=2200+9000*hb;const tone=p.tone??12000;
 const O=[];const det=(p.det??1.2);for(let k=1;k<=Nmax;k++){const fk=f*k*Math.sqrt(1+B*k*k);if(fk>Math.min(tone*1.4,SR*.45))break;
  let a=Math.pow(k,-(1.35-.75*hb))*(.25+.75*Math.abs(Math.sin(Math.PI*k*pos)))/(1+Math.pow(fk/cut,2));if(k===1)a*=.9;
  const T=Tn/(1+(k-1)*.11+fk/4500);const pair=k<=10;const parts=pair?[[-1,.58,T],[1,.42,T*2.6]]:[[0,1,T*.8]];
  for(const[sg,share,t60]of parts){const c=sg*det*(.6+.4*Math.random())+(sg===0?0:(Math.random()-.5)*.3);const fr=fk*Math.pow(2,c/1200);const w=2*Math.PI*fr*ISR;const r=Math.exp(-6.9/(t60*SR));const A=a*share;
   const ph=k===1?0:Math.random()*6.283;O.push({cw:Math.cos(w),r,A,y1:A*Math.sin(ph),y2:A/r*Math.sin(ph-w),a1:2*r*Math.cos(w),a2:-r*r});}}
 v.O=O;let sa=0;O.forEach(o=>sa+=o.A);v.g=.55/Math.sqrt(Math.max(.2,sa))*(.35+.65*vel);v.ham=1;v.hl=0;v.hc=1-Math.exp(-2*Math.PI*(300+2500*hb)*ISR);v.th=0;v.thc=Math.exp(-1/(.012*SR));
 v.damp=n<89;v.t=0;v.q=0;v.tl=0;v.tc=1-Math.exp(-2*Math.PI*Math.min(tone,SR*.45)*ISR);const pan=Math.max(-1,Math.min(1,(n-64)/36))*(p.spr??.5);v.pl=Math.cos((pan+1)*Math.PI/4);v.pr=Math.sin((pan+1)*Math.PI/4);}
function pnRel(v,p){if(!v.damp)return;const rt=Math.max(.05,(p.r??.3));v.O.forEach(o=>{const r=Math.exp(-6.9/(rt*SR));if(r<o.r){o.r=r;o.a1=2*r*o.cw;o.a2=-r*r;}});}
function pnR(v,p,k,S){v.t++;let y=0;const O=v.O;for(let i=0;i<O.length;i++){const o=O[i];const s=o.a1*o.y1+o.a2*o.y2;o.y2=o.y1;o.y1=s;y+=s;}
 if(v.ham>1e-4){v.hl+=((Math.random()*2-1)-v.hl)*v.hc;v.hl2=(v.hl2||0)+(v.hl-(v.hl2||0))*v.hc;y+=v.hl2*v.ham*(p.nz??.3)*.35*v.vel*Math.min(1,220/v.f0+.15);v.ham*=v.thc;}
 if(v.t<SR*.03){y+=Math.sin(v.t*ISR*2*Math.PI*70)*Math.exp(-v.t*ISR*90)*.25*v.vel*(p.nz??.3);}
 y*=v.g;v.tl+=(y-v.tl)*v.tc;y=v.tl;
 const a=Math.abs(y);if(a<2e-5&&v.t>SR*.2){if(++v.q>SR*.1)v.dead=true;}else v.q=0;if(v.kill&&!v.rel){}return y;}
/* --- wtx: dual wavetable engine (industry style) --- */
function wxWarp(m,a,ph,ob){switch(m){case 1:return Math.pow(ph,1+a*4);case 2:return 1-Math.pow(1-ph,1+a*4);case 3:{const r=1+a*7;return(ph*r)%1;}case 4:{const q=ph<.5?ph*2:2-ph*2;return ph*(1-a)+q*.5*a;}
 case 5:{const w=.5-a*.47;return ph<w?ph/(2*w):.5+(ph-w)/(2*(1-w));}case 7:{let x=ph+a*ob*.6;return x-Math.floor(x);}default:return ph;}}
function wxI(v,p){v.pa=new Float64Array(8);v.pb=new Float64Array(8);for(let j=0;j<8;j++){v.pa[j]=Math.random();v.pb[j]=Math.random();}v.ps=0;v.f=new Ladder();v.sv=new SVF();v.ob=0;v.sl=0;v.slp=0;v.dr=Math.random()*2-1;}
function wxOsc(v,ph,n,f,ud,t,pos,wm,wa,isB,o){let c=0,sd=0;const ob=v.ob;for(let j=0;j<n;j++){const u=n>1?(j/(n-1)*2-1):0;const fj=f*Math.pow(2,u*ud*.5/12+u*Math.abs(u)*ud*.25/12);ph[j]+=fj*ISR;if(ph[j]>=1)ph[j]-=1;
  const x=wtRead(t,pos,wxWarp(wm,wa,ph[j],isB?0:ob),fj);let y=x;if(wm===6){const st=Math.max(2,Math.round(32-wa*30));y=Math.round(x*st)/st;}c+=y;if(n>1)sd+=y*u;}
 const g=1/Math.sqrt(n);o.s=sd*g;return c*g;}
function wxR(v,p,k,S){glide(v,p,k);const ae=v.env.tick(k.ae);if(v.env.st===0){v.dead=true;return 0;}const fe=v.fenv.tick(k.fe);const lfo=S.lfo;
 const nt=v.cn+p.tune+lfo*p.vib+S.bend+v.dr*.04;const f=mtof(nt);const o={s:0};
 let out=0,side=0;
 if(p.lvb>0){const fb=f*Math.pow(2,((p.ocb|0)+(p.fib||0)/100)/12);const pos=cl(p.pb+fe*p.peb+lfo*p.lpb,0,1);v.ob=wxOsc(v,v.pb,Math.max(1,p.uvb|0),fb,p.udb,p.wb|0,pos,p.wmb|0,p.wwb,true,o);out+=v.ob*p.lvb;side+=o.s*p.lvb;}else v.ob=0;
 if(p.lva>0){const fa=f*Math.pow(2,(p.oca|0)/12);const pos=cl(p.pa+fe*p.pea+lfo*p.lpa,0,1);out+=wxOsc(v,v.pa,Math.max(1,p.uva|0),fa,p.uda,p.wa|0,pos,p.wma|0,p.wwa,false,o)*p.lva;side+=o.s*p.lva;}
 if(p.sub>0){v.ps+=f*.5*ISR;if(v.ps>=1)v.ps-=1;out+=sn(v.ps)*p.sub*.8;}
 if(p.nz>0)out+=(Math.random()*2-1)*p.nz*.5;
 let fc=p.cut*Math.pow(2,fe*p.fe*7+p.kt*(v.cn-60)/12+lfo*p.lcut*3+(v.vel-.7)*p.vc*4+S.mw*2);const g=gtan(fc);const ft=p.ft|0;let y;
 if(ft===1||ft===2)y=v.f.run(out,g,p.res,1+p.drv*3,ft===1?4:3);else{const xx=p.drv>0?th(out*(1+p.drv*3)):out;v.sv.run(xx,g,2-2*p.res*.985);y=ft===0?v.sv.lp:ft===3?v.sv.hp:ft===4?v.sv.bp:(v.sv.lp+v.sv.hp);}
 const a=1-Math.exp(-2*Math.PI*Math.min(fc,SR*.45)*ISR);v.slp+=(side*(p.wid??.7)-v.slp)*a;const amp=ae*vel(v)*.3;v.sd=(v.sd||0)+v.slp*amp;return y*amp;}
/* --- acoustic physical models: string, bowed, modal, blown --- */
class DLn{constructor(n){this.b=new Float32Array(n);this.n=n;this.w=0;this.o=0;}
 tick(x,d){this.b[this.w]=x;let r=this.w-d;while(r<0)r+=this.n;const i=r|0,f=r-i;const a=this.b[i],b=this.b[(i+1)%this.n];this.o=a+(b-a)*f;this.w=(this.w+1)%this.n;return this.o;}}
const MAT=[
 [[1,3.98,9.38,16.2,24.9,35.5],[1,.5,.25,.12,.06,.03],[1,.35,.18,.1,.06,.04]],
 [[1,2.76,5.4,8.93,13.34,18.64],[1,.6,.35,.2,.12,.08],[1,.6,.45,.3,.2,.15]],
 [[1,2.32,4.25,6.63,9.38,12.5],[1,.7,.45,.3,.2,.1],[1,.8,.6,.5,.4,.3]],
 [[.5,.503,1,1.004,1.19,1.5,2,2.66],[.7,.6,1,.8,.55,.45,.4,.25],[1.7,1.6,1,.95,.8,.7,.6,.45]],
 [[1,2.57,4.62,6.17,7.93,9.98],[1,.45,.3,.2,.12,.08],[1,.4,.25,.18,.12,.1]],
 [[1,1.52,2,2.5,2.98,3.5,4.1,4.6],[1,.8,.7,.6,.55,.5,.45,.4],[1,.92,.85,.8,.75,.7,.65,.6]],
 [[1,1.59,2.14,2.3,2.65,2.92,3.16,3.5],[1,.6,.45,.35,.3,.25,.2,.15],[1,.6,.5,.45,.4,.35,.3,.3]],
 [[1,6.27,17.55,34.39],[1,.25,.08,.03],[1,.3,.12,.06]],
 [[1,2,3,4.01,5.02,6],[1,.6,.45,.25,.15,.1],[1,.7,.55,.4,.3,.2]],
 [[1,2.2,3.9,6,8.4],[1,.55,.35,.2,.1],[1,.7,.5,.4,.3]]];
function acI(v,p){const f=mtof(v.n+(p.tune||0)+(v.ofs||0));v.f0=f;const md=p.mdl|0;v.md=md;v.quiet=0;v.t=0;v.dc=0;v.dcx=0;v.sph=0;v.vb=0;v.bz=0;v.hp=0;v.hpx=0;
 v.vph=Math.random();v.vr=4.8+Math.random()*.8;v.b=[new SVF(),new SVF(),new SVF()];v.lpf=new SVF();v.nbp=new SVF();v.ch=new SVF();v.ph=Math.random();v.ph2=Math.random();v.hph=0;v.nlp=0;v.n2=new SVF();v.pp=p;
 if(md===0){const L=Math.ceil(SR/f)+16;v.buf=new Float32Array(L);v.L=L;v.w=0;v.apx=0;v.apy=0;v.x1=0;const N=SR/f;const M=Math.ceil(N);const c=1-Math.exp(-2*Math.PI*(700+p.hard*6500)*ISR);let lp=0,lp2=0;
  const pos=Math.max(1,Math.round(N*cl(p.pos,.05,1)*.5));const tmp=new Float32Array(M);for(let i=0;i<M;i++){lp+=(Math.random()*2-1-lp)*c;lp2+=(lp-lp2)*c;tmp[i]=lp2;}let mx=0;
  for(let i=0;i<M;i++){const s=tmp[i]-(i>=pos?tmp[i-pos]:0);v.buf[i]=s;mx=Math.max(mx,Math.abs(s));}const g=(.35+.65*v.vel)/(mx||1);for(let i=0;i<M;i++)v.buf[i]*=g;v.w=M%L;v.g=Math.pow(10,-3/(Math.max(.1,p.dmp)*f));v.gr=Math.pow(10,-3/(.25*f));v.lc=.5-.22*p.hard;v.click=1;v.olp=0;v.oc=1-Math.exp(-2*Math.PI*Math.min(SR*.4,f*(3+6*p.hard))*ISR);}
 else if(md===2){const m=MAT[(p.mat|0)%MAT.length];const n=m[0].length;v.mn=n;v.my1=new Float64Array(n);v.my2=new Float64Array(n);v.ma1=new Float64Array(n);v.ma2=new Float64Array(n);v.mg=new Float64Array(n);v.mf=new Float64Array(n);v.mp=new Float64Array(n);v.ma=new Float64Array(n);
  for(let i=0;i<n;i++){const fr=f*m[0][i]*(1+(p.inh||0)*.04*i);v.mf[i]=fr;v.mp[i]=Math.random();if(fr>SR*.45){v.mg[i]=0;continue;}const t60=Math.max(.02,p.dmp*m[2][i]);const r=Math.exp(-6.9/(t60*SR));const w=2*Math.PI*fr*ISR;v.ma1[i]=2*r*Math.cos(w);v.ma2[i]=-r*r;
   const pf=(.25+.75*Math.abs(Math.sin(Math.PI*(i+1)*cl(p.pos,.05,1)*.9+.3)));v.mg[i]=m[1][i]*pf*Math.sin(w)*.9;v.ma[i]=m[1][i]*pf*(fr<9000?1:0);}
  let sa=0;for(let i=0;i<n;i++)sa+=m[1][i];for(let i=0;i<n;i++){v.mg[i]*=.06/sa;v.ma[i]/=sa;}v.exn=Math.max(6,Math.min(((.0004+(1-p.hard)*.006)*SR)|0,(SR/f*.7)|0));v.exi=0;}
 else if(md===3){v.bt=(p.mat|0)%3;v.scoop=v.bt===2?-.6*p.hard:0;}
 else{v.scr=1;}}
function acR(v,p,k,S){glide(v,p,k);const ae=v.env.tick(k.ae);if(v.env.st===0){v.dead=true;return 0;}v.t++;const tt=v.t*ISR;
 v.vph+=v.vr*ISR;const vd=(p.vib||0)*.55*Math.min(1,Math.max(0,(tt-.15)/.6));const vib=Math.sin(v.vph*6.2832)*vd;
 const semi=v.cn-v.n+vib+S.bend+S.lfo*(p.vib||0)*.1;const fm=Math.pow(2,semi/12);const f=v.f0*fm;const dt=f*ISR;let y=0;
 switch(v.md){
 case 0:{/* plucked string: karplus strong with allpass tuning, two point loss, release damping */const N=SR/f-.5;const D=Math.floor(N),fr=N-D;const a=(1-fr)/(1+fr);let r=v.w-D;while(r<0)r+=v.L;const x0=v.buf[r%v.L];
  const ap=a*x0+v.apx-a*v.apy;v.apx=x0;v.apy=ap;let s=(1-v.lc)*ap+v.lc*v.x1;v.x1=ap;s*=v.rel?v.gr:v.g;if(p.buzz>0){s+=p.buzz*.2*(th(s*5)-s);}v.buf[v.w]=s;v.w=(v.w+1)%v.L;y=ap;
  if(v.click>0){y+=(Math.random()*2-1)*v.click*.08*p.hard;v.click*=.95;}v.olp+=(y-v.olp)*v.oc;y=v.olp;break;}
 case 1:{/* bowed: band limited saw, bow noise, brightness that opens with the bow, scrape at onset */v.ph+=dt;if(v.ph>=1)v.ph-=1;let s=2*v.ph-1-blep(v.ph,dt);v.ph2+=dt*1.0017;if(v.ph2>=1)v.ph2-=1;s=s*.8+(2*v.ph2-1-blep(v.ph2,dt*1.0017))*.2;
  if(p.inh>0){v.hph+=dt*2.76;if(v.hph>=1)v.hph-=1;s+=sn(v.hph)*p.inh*.25;}
  const nz=(Math.random()*2-1);v.nlp+=(nz-v.nlp)*.3;s+=v.nlp*(.04+(p.brth||0)*.25)*(.6+.4*Math.sin(v.ph*6.2832));
  const bw=Math.min(1,ae*1.2)*(.4+.6*v.vel);const fc=Math.min(SR*.42,f*(1.3+(1+6*p.hard)*bw*(.6+.4*(p.bow??.5))));const gg=gtan(fc);v.lpf.run(s,gg,1.1);v.nbp.run(v.lpf.lp,gg,1.4);y=v.nbp.lp;
  if(v.scr>.002){v.ch.run(Math.random()*2-1,gtan(2800),1.4);y+=v.ch.bp*v.scr*.18*(1-p.hard*.5);v.scr*=.9993;}break;}
 case 2:{let x=0;if(v.exi<v.exn){const ph=v.exi/v.exn;x=Math.sin(Math.PI*ph)*(1+(p.hard>.5?(Math.random()*2-1)*(p.hard-.5):0))*v.vel*Math.min(3,Math.sqrt(160/v.exn));v.exi++;}
  for(let i=0;i<v.mn;i++){if(!v.mg[i])continue;const yy=v.ma1[i]*v.my1[i]+v.ma2[i]*v.my2[i]+x;v.my2[i]=v.my1[i];v.my1[i]=yy;y+=yy*v.mg[i];}y*=.5;
  if(p.bow>0){let a=0;for(let i=0;i<v.mn;i++){if(!v.ma[i])continue;v.mp[i]+=v.mf[i]*fm*ISR;if(v.mp[i]>=1)v.mp[i]-=1;a+=sn(v.mp[i])*v.ma[i]*(i?.6:1);}y+=a*p.bow*.6*ae*(.8+.2*Math.sin(tt*2.1));}break;}
 default:{const br=ae*(.5+.5*v.vel);
  if(v.bt===0){/* flute: near sine with breath that follows the tone, chiff at onset */v.ph+=dt;if(v.ph>=1)v.ph-=1;const h=.08+.3*p.hard*br;let s=sn(v.ph)+h*sn(v.ph*2+.1)+h*.4*sn(v.ph*3+.2);
   if(p.buzz>0)s+=p.buzz*(th(s*3.5)-s*.8)*.6;const ng=gtan(Math.min(SR*.4,f*2));v.nbp.run(Math.random()*2-1,ng,.25);v.n2.run(v.nbp.bp,ng,.25);s+=v.n2.bp*(p.brth??.2)*.18;if(tt<.06){v.ch.run(Math.random()*2-1,gtan(Math.min(SR*.4,f*4)),.5);s+=v.ch.bp*(1-tt/.06)*p.hard*.4;}y=s*br*.7;}
  else if(v.bt===1){/* reed: hollow pulse, brightness grows with breath */v.ph+=dt;if(v.ph>=1)v.ph-=1;let q=v.ph+.47;q-=Math.floor(q);let s=(2*v.ph-1-blep(v.ph,dt))-(2*q-1-blep(q,dt));const fc=Math.min(SR*.42,f*(1.2+4*p.hard*br));const gg=gtan(fc);v.lpf.run(s,gg,1);v.nbp.run(v.lpf.lp,gg,1.3);s=v.nbp.lp;
   s+=(Math.random()*2-1)*(p.brth??.1)*.02*br;y=s*br*.9;}
  else{/* brass: saw pair, scoop up into the note, brightness follows loudness */const sc=v.scoop*Math.exp(-tt/.05);const f2=f*Math.pow(2,sc/12),d2=f2*ISR;v.ph+=d2;if(v.ph>=1)v.ph-=1;v.ph2+=d2*1.0035;if(v.ph2>=1)v.ph2-=1;
   let s=(2*v.ph-1-blep(v.ph,d2))*.6+(2*v.ph2-1-blep(v.ph2,d2*1.0035))*.4;const lv=Math.pow(br,1.4);const fc=Math.min(SR*.42,f2*(1.1+6*p.hard*lv));const gg=gtan(fc);v.lpf.run(s,gg,.9);v.nbp.run(v.lpf.lp,gg,1.2);s=v.nbp.lp;v.ch.run(s,gtan(1100),1.2);s+=v.ch.bp*.3;
   s+=(Math.random()*2-1)*(p.brth||0)*.015*br;y=s*br;}}}
 /* body resonance, buzz, air, sub */
 if(p.bodm>0){v.b[0].run(y,gtan(p.bod),.9);v.b[1].run(y,gtan(p.bod*1.9),1.1);v.b[2].run(y,gtan(Math.min(SR*.4,p.bod*3.2)),1.3);y=y*(1-p.bodm*.5)+(v.b[0].bp+v.b[1].bp*.7+v.b[2].bp*.45)*p.bodm*.9;}
 if(p.buzz>0&&v.md!==0&&!(v.md===3&&v.bt===0)){v.bz+=(y-v.bz)*.15;const h=y-v.bz;y+=p.buzz*th(h*6)*.22;}
 if(p.air>0){const a=Math.abs(y);v.hp=.995*(v.hp+a-v.hpx);v.hpx=a;y+=p.air*v.hp*.9;}
 if(p.sub>0){v.sph+=f*.5*ISR;if(v.sph>=1)v.sph-=1;const e=Math.min(1,Math.abs(y)*3);v.vb+=(e-v.vb)*.002;y+=sn(v.sph)*p.sub*(v.md===3||v.md===1?ae*.5:v.vb*.6);}
 v.dc=y-v.dcx+.997*v.dc;v.dcx=y;y=v.dc;
 const a=Math.abs(y);if(a<1e-5&&v.t>SR*.25){if(++v.quiet>SR*.15)v.dead=true;}else v.quiet=0;
 return y*(v.md===0||v.md===2?ae:1)*vel(v)*ACG[v.md===3?3+v.bt:v.md];}
const ACG=[.55,.3,.55,.6,.45,.55];
function acRT(v){const p=v.pp;if(!p)return;const n=v.tn;v.n=n;const keep={vph:v.vph,vr:v.vr};acI(v,p);v.vph=keep.vph;v.vr=keep.vr;}
/* ===================== 전용 엔진 (회로 재현): tb3 TB-303, mgd Minimoog D, jn6 Juno-106, sh1 SH-101, ms2 MS-20, dx7 DX7 =====================
   공개된 회로 해석과 참고 구현을 따른다. 근사로 만든 부분은 해당 줄에 "근사"라고 적는다.
   파라미터는 실제 패널 단위(아날로그 0–10, DX7 0–99)로 받는다. */
function sawB(ph,dt){return 2*ph-1-blep(ph,dt);}
function sqB(ph,dt,pw){let q=ph-pw;if(q<0)q+=1;return(ph<pw?1:-1)+blep(ph,dt)-blep(q,dt);}
/* 노브 0–10을 a..b 사이 지수 곡선으로 (오디오 테이퍼 가변저항 근사) */
function kn(k,a,b){return a*Math.pow(b/a,Math.max(0,Math.min(10,k))/10);}
const tiny=()=>(Math.random()-.5)*2e-4;/* 회로 잡음 바닥(약 -80dB). 입력이 없어도 공진이 자라서 자기 발진이 시작되게 한다 */
function hp1(v,key,x,f){const a=Math.exp(-2*Math.PI*f*ISR);const p=v[key]||(v[key]={x:0,y:0});p.y=a*(p.y+x-p.x);p.x=x;return p.y;}
function lp1(v,key,x,f){const a=1-Math.exp(-2*Math.PI*f*ISR);v[key]=(v[key]||0)+(x-(v[key]||0))*a;return v[key];}
/* 아날로그 ADSR: 어택은 1.25를 목표로 하는 RC 충전이라 a초에 1에 닿는다. 디케이와 릴리스는 RC 방전으로 d, r초에 99% 지점. 시간은 초 */
class AEnv{constructor(){this.v=0;this.st=0;}on(){this.st=1;}off(){if(this.st&&this.st<4)this.st=4;}
 tick(a,d,s,r){switch(this.st){case 1:this.v+=(1.25-this.v)*(1-Math.exp(-1.609/Math.max(1,a*SR)));if(this.v>=1){this.v=1;this.st=2;}break;
  case 2:this.v=s+(this.v-s)*Math.exp(-4.6/Math.max(1,d*SR));break;case 4:this.v*=Math.exp(-4.6/Math.max(1,r*SR));if(this.v<1e-5){this.v=0;this.st=0;}break;}return this.v;}}

/* ---- 공통: 2차 IIR (RBJ 쿡북) ---- */
class BQ2{constructor(){this.x1=0;this.x2=0;this.y1=0;this.y2=0;this.b0=1;this.b1=0;this.b2=0;this.a1=0;this.a2=0;}
 lp(fc,q,fs){const w=2*Math.PI*fc/fs,c=Math.cos(w),al=Math.sin(w)/(2*q),a0=1+al;this.b0=(1-c)/2/a0;this.b1=(1-c)/a0;this.b2=this.b0;this.a1=-2*c/a0;this.a2=(1-al)/a0;return this;}
 run(x){const y=this.b0*x+this.b1*this.x1+this.b2*this.x2-this.a1*this.y1-this.a2*this.y2;this.x2=this.x1;this.x1=x;this.y2=this.y1;this.y1=y;return y;}}

/* ---------------- TB-303 (tb3) ----------------
   기준: Robin Schmidt의 open303(MIT). 실제 TB-303을 측정해 맞춘 값들을 그대로 쓴다.
   - VCO: 톱니파. 사각파는 톱니파를 -tanh(70·saw + 4.37)로 정형해 만든다(트랜지스터 정형 회로를 본뜬 open303 방식, 듀티 약 47%)
   - 필터: 다이오드 래더 4단 결합 1극 (mystran·kunn 계수, open303 TB_303 모드). 피드백 경로에 150Hz 하이패스. 4배 오버샘플
   - 컷오프 노브 314–2394Hz(지수), ENV MOD 0–100%: open303의 실측 직선식(envScaler, envOffset)
   - MEG: 감쇠만 있음. 보통 노트는 DECAY 노브 200–2000ms(시간 상수), 액센트 노트는 200ms 고정
   - 앰프: 어택 0, 감쇠 1230ms, 게이트가 닫히면 0.5ms(액센트 50ms)로 꺼짐. 게이트 동안 MEG를 0.45 + 4·액센트만큼 더한다
   - 입력 하이패스 44.5Hz, 출력 하이패스 24.2Hz, 200Hz 디클리커
   - 슬라이드: 주파수(Hz) 기준 12ms 시간 상수 (open303: 0.2 × 60ms). 슬라이드 노트는 엔벨로프를 다시 시작하지 않는다
   - 근사: 액센트 스윕(연속 액센트에서 컷오프가 쌓여 오르는 현상). 실제 회로는 RESONANCE 가변저항의 다른 한쪽이 C13 충전 시간을 바꾼다.
     여기서는 open303의 15ms 적분기 시간 상수를 RESONANCE에 따라 15ms에서 150ms까지 늘려 흉내 낸다
   - 근사: 출력단 디시메이션 필터는 open303의 타원 필터 대신 4차 버터워스 */
const T3OS=4;
class TBF{constructor(){this.y1=0;this.y2=0;this.y3=0;this.y4=0;this.b0=0;this.k=0;this.g=1;this.hx=0;this.hy=0;this.ha=Math.exp(-2*Math.PI*150/(SR*T3OS));}
 set(fc,r){fc=fc<200?200:fc>20000?20000:fc;const wc=2*Math.PI*fc/(SR*T3OS);const fx=wc*0.7071067811865476/(2*Math.PI);
  this.b0=(0.00045522346+6.1922189*fx)/(1+12.358354*fx+4.4156345*fx*fx);
  let k=fx*(fx*(fx*(fx*(fx*(fx+7198.6997)-5837.7917)-476.47308)+614.95611)+213.87126)+16.998792;
  let g=k/17;g=(g-1)*r+1;this.g=g*(1+r);this.k=k*r;}
 run(x){const fb=this.k*this.y4;this.hy=this.ha*(this.hy+fb-this.hx);this.hx=fb;const y0=x-this.hy;const b=this.b0;
  this.y1+=2*b*(y0-this.y1+this.y2);this.y2+=b*(this.y1-2*this.y2+this.y3);this.y3+=b*(this.y2-2*this.y3+this.y4);this.y4+=b*(this.y3-2*this.y4);return 2*this.g*this.y4;}}
const t3skew=r=>(1-Math.exp(-3*r))/(1-Math.exp(-3));
function t3I(v,p,S){v.S=S;v.ph=S&&S.t3ph||0;v.f=new TBF();v.meg=0;v.megc=1;v.amp=0;v.gate=1;v.accG=0;v.fq=0;v.h1x=0;v.h1y=0;v.h2x=0;v.h2y=0;v.lac=-1;
 v.dc=new BQ2().lp(200,.7071,SR);v.aa1=new BQ2().lp(SR*.46,.5412,SR*T3OS);v.aa2=new BQ2().lp(SR*.46,1.3066,SR*T3OS);t3Trig(v,p);}
function t3Acc(v,p){v.lac=v.ac;const acc=(p.acc??5)/10;v.accG=v.ac?acc:0;const dec=v.ac?200:200*Math.pow(10,(p.dec??5)/10);v.megc=Math.exp(-1/(.001*dec*SR));v.ampRel=Math.exp(-1/(.001*(v.ac?50:.5)*SR));}
function t3Trig(v,p){t3Acc(v,p);v.meg=1/v.megc;v.amp=1;v.gate=1;}
function t3RT(v){v.gate=1;v.trig=1;}
function t3Rel(v){v.gate=0;}
function t3R(v,p,k,S){
 if(v.trig){v.trig=0;t3Trig(v,p);}else if(v.lac!==v.ac)t3Acc(v,p);/* 슬라이드 노트도 액센트와 감쇠 시간은 바뀐다 */
 const tf=mtof(v.tn+(p.tune||0)+S.bend);if(!v.fq||!v.sl)v.fq=tf;else v.fq=tf+k.t3sl*(v.fq-tf);v.cn=v.tn;
 /* MEG와 액센트 적분기 */
 v.meg*=v.megc;const meg=v.meg;const res=(p.res??5)/10;
 /* 액센트 적분기(C13)는 기기에 하나뿐이라 노트가 바뀌어도 전하가 남는다: 프로세서에 둔다 */
 const A=v.S||v;const ain=v.accG>0?meg:0;A.t3rc2=ain+k.t3rc*((A.t3rc2||0)-ain);const rc2=A.t3rc2;
 const c=k.t3c,e=(p.envmod??5)/10;const sc=(1-c)*(3.773996325111173*e+.736965594166206)+c*(4.194548788411135*e+.864344900642434),of=.048292930943553*c+.294391201442418;
 v.f.set(k.t3cut*Math.pow(2,sc*(meg-of)+v.accG*rc2),t3skew(res));
 /* 앰프 */
 if(v.gate)v.amp*=k.t3ad;else v.amp*=v.ampRel;/* 어택 0: 트리거 순간 1에서 시작 */
 let a=v.amp;if(v.gate)a+=.45*meg+v.accG*4*meg;a=v.dc.run(a)*.7071;
 if(!v.gate&&v.amp<1e-5&&Math.abs(a)<1e-5){v.dead=true;return 0;}
 /* 4배 오버샘플: 발진기, 입력 하이패스 44.5Hz, 필터, 디시메이션 */
 const dt=v.fq/(SR*T3OS),sq=(p.wave|0)===1;let y=0;
 for(let i=0;i<T3OS;i++){v.ph+=dt;if(v.ph>=1)v.ph-=1;let o=-sawB(v.ph,dt);if(sq)o=Math.tanh(70*o+4.37);if(p._mute)o=0;/* _mute: 검증용(발진기 끄고 필터만) */
  o+=tiny();v.h1y=k.t3h1*(v.h1y+o-v.h1x);v.h1x=o;y=v.aa2.run(v.aa1.run(v.f.run(v.h1y)));}
 v.h2y=k.t3h2*(v.h2y+y-v.h2x);v.h2x=y;if(v.S)v.S.t3ph=v.ph;return v.h2y*a*.32;}

/* ---------------- Minimoog Model D (mgd) ----------------
   기준: Moog Minimoog 서비스 매뉴얼 사양표, Model D(2016 재발매) 사용 설명서
   - 발진기 3개, 레인지 LO 32' 16' 8' 4' 2'. 파형 삼각, 삼각+톱니, 톱니, 사각, 넓은 사각, 좁은 사각 (OSC3은 삼각+톱니 대신 역톱니)
   - OSC2, 3의 FREQUENCY 노브 ±7반음(근사: 실기 노브 눈금 범위로 둠)
   - 믹서 합이 크면 래더 입력단이 포화된다(믹서 오버로드). EXT IN 피드백 노브: 출력 → 외부 입력으로 되먹이는 실기 요령
   - 필터: 트랜지스터 래더 24dB/oct (Huovilainen 비선형 모델, 2배 오버샘플). 컷오프 노브 40Hz–20kHz(9옥타브), EMPHASIS 10에서 자기 발진
   - 키보드 컨트롤 1 = 1/3, 2 = 2/3, 둘 다 = 1옥타브/옥타브. 기준음 c2(근사)
   - 컨투어: 어택 1ms–10s, 디케이 4ms–35s, 서스테인 0–100%, 필터 컨투어 폭 0–4옥타브. DECAY 스위치를 켜면 릴리스가 디케이 시간을 따른다
   - 건반: 낮은 음 우선, 싱글 트리거(누른 채로 다른 건반을 눌러도 컨투어를 다시 시작하지 않음). 글라이드 1ms–1s/옥타브
   - 모듈레이션: MOD MIX로 OSC3와 노이즈를 섞고 휠 양만큼 최대 1¼옥타브를 피치(OSC MOD)와 필터(FILTER MOD)에 건다
   - 근사: 넓은/좁은 사각의 폭(30%, 14%), 삼각+톱니 모양(두 파형 평균), 발진기 드리프트(0.25% 이내 무작위) */
const MGR=[-7,-2,-1,0,1,2];
/* 래더 주파수 보정: 비선형 래더를 2배 오버샘플로 돌리면 높은 컷오프에서 실제 공진 주파수가 낮아진다.
   공진 1.04에서 잰 (설정 → 실제) 표를 거꾸로 읽어 원하는 주파수가 나오게 한다. 실제 상한은 표본율의 약 0.17배(48kHz에서 8kHz 부근) */
const LWS=[0.001,0.00132,0.00174,0.0023,0.00304,0.00401,0.00529,0.00699,0.00922,0.01217,0.01607,0.02121,0.028,0.03697,0.0488,0.06442,0.08504,0.11226,0.14819,0.19562,0.25823,0.34089,0.45];
const LWA=[0.00101,0.00133,0.00175,0.00231,0.00305,0.00398,0.00514,0.00671,0.00878,0.01145,0.01488,0.01925,0.02478,0.0317,0.04025,0.05065,0.06309,0.07767,0.09432,0.11275,0.13232,0.15194,0.16989];
function ladTune(fc){const w=fc*ISR;if(w<=LWA[0])return fc;if(w>=LWA[22])return LWS[22]*SR;let i=0;while(LWA[i+1]<w)i++;const u=Math.log(w/LWA[i])/Math.log(LWA[i+1]/LWA[i]);return LWS[i]*Math.pow(LWS[i+1]/LWS[i],u)*SR;}
class NLad{constructor(){this.s=new Float64Array(4);this.x1=0;}
 run(x,fc,r,drive){const g=1-Math.exp(-Math.PI*ladTune(fc)/SR);const s=this.s;let o=0;const x0=this.x1;this.x1=x;
  for(let k=0;k<2;k++){const xi=k?x:(x0+x)*.5;const u=th(drive*xi-4*r*s[3]);const t0=th(s[0]),t1=th(s[1]),t2=th(s[2]);s[0]+=g*(u-t0);s[1]+=g*(t0-th(s[1]));s[2]+=g*(t1-th(s[2]));s[3]+=g*(t2-th(s[3]));o+=s[3];}
  return o*.5;}}
function mgOsc(w,ph,dt,o3){switch(w|0){case 0:return 1-4*Math.abs(ph-.5);case 1:return o3?-sawB(ph,dt):(1-4*Math.abs(ph-.5))*.5+sawB(ph,dt)*.5;case 2:return sawB(ph,dt);case 3:return sqB(ph,dt,.5);case 4:return sqB(ph,dt,.3);default:return sqB(ph,dt,.14);}}
function mgI(v,p,S){v.S=S;v.p1=Math.random();v.p2=Math.random();v.p3=Math.random();v.f=new NLad();v.fe=new AEnv();v.le=new AEnv();v.fe.on();v.le.on();
 v.d=[0,0,0];v.dt=[0,0,0];v.pk=[0,0,0,0,0,0,0];v.fb=0;v.pc=v.tn;}
function mgRT(v){v.fe.on();v.le.on();}
function mgRel(v){v.fe.off();v.le.off();}
function mgPink(v,w){const b=v.pk;b[0]=.99886*b[0]+w*.0555179;b[1]=.99332*b[1]+w*.0750759;b[2]=.969*b[2]+w*.153852;b[3]=.8665*b[3]+w*.3104856;b[4]=.55*b[4]+w*.5329522;b[5]=-.7616*b[5]-w*.016898;const o=b[0]+b[1]+b[2]+b[3]+b[4]+b[5]+b[6]+w*.5362;b[6]=w*.115926;return o*.11;}
function mgR(v,p,k,S){
 /* 글라이드: 피치 CV에 걸린 RC. 스위치가 꺼져 있으면 바로 */
 v.pc=p.gsw>0?v.tn+k.mgGl*(v.pc-v.tn):v.tn;v.cn=v.pc;
 const ds=p.dsw>0;const fe=v.fe.tick(k.mgFa,k.mgFd,(p.fs??5)/10,ds?k.mgFd:.004);const le=v.le.tick(k.mgLa,k.mgLd,(p.lds??10)/10,ds?k.mgLd:.004);
 if(v.le.st===0){v.dead=true;return 0;}
 for(let i=0;i<3;i++){if(Math.random()<2e-5)v.dt[i]=Math.random()*2-1;v.d[i]+=(v.dt[i]-v.d[i])*1e-4;}
 const w=Math.random()*2-1;const nz=(p.nzc|0)?mgPink(v,w):w;
 /* OSC3: 키보드 컨트롤을 끄면 건반과 무관하게 c4 기준 레인지와 FREQUENCY로만 정해진다 */
 const ofs3=12*MGR[p.o3r??3]+(p.o3f||0);const f3=p.o3k>0?mtof(v.pc+(p.tune||0)+S.bend*5+ofs3+v.d[2]*.04):261.63*Math.pow(2,ofs3/12);
 const dt3=f3*ISR;v.p3+=dt3;if(v.p3>=1)v.p3-=1;const o3=mgOsc(p.o3w,v.p3,dt3,1);
 const mm=(p.mm||0)/10,amt=Math.max(S.mw,(p.mwd||0)/10)*1.25;const mod=((1-mm)*o3+mm*nz)*amt;/* 옥타브 단위, 최대 1¼ */
 const base=v.pc+(p.tune||0)+S.bend*5+(p.omod>0?mod*12:0);
 const f1=mtof(base+12*MGR[p.o1r??3]+v.d[0]*.04),f2=mtof(base+12*MGR[p.o2r??3]+(p.o2f||0)+v.d[1]*.04);const dt1=f1*ISR,dt2=f2*ISR;
 v.p1+=dt1;if(v.p1>=1)v.p1-=1;v.p2+=dt2;if(v.p2>=1)v.p2-=1;
 /* 믹서: 레벨 0–10 합. 10 셋이면 래더 입력이 크게 포화된다 */
 let mix=(mgOsc(p.o1w,v.p1,dt1)*(p.m1??10)+mgOsc(p.o2w,v.p2,dt2)*(p.m2||0)+o3*(p.m3||0)+nz*(p.mn||0)*.7)/10+v.fb*(p.fbk||0)/10*1.6+tiny();
 const kt=[0,1/3,2/3,1][p.kc|0];
 const fc=40*Math.pow(2,(p.cut??5)*.9+fe*(p.ca??0)*.4+(v.pc-36)/12*kt+(p.fmod>0?mod:0));
 mix=th(mix*.6)/.6;/* 믹서 트랜지스터단 포화: 한 발진기 10은 거의 깨끗하고, 5 셋은 약간, 10 셋은 강하게 눌린다 */
 const y=v.f.run(mix,fc,(p.emp||0)/10*1.04,.75);v.fb=y;return y*le*.5;}

/* ---------------- Juno-106 (jn6) ----------------
   기준: Roland Juno-106 서비스 노트 사양표, 사용 설명서, Juno-60 코러스 측정(pendragon-andyh)과 Roland 코러스 회로 정리(Anwander)
   - DCO 1개(디지털 제어라 음정 흔들림 없음): 톱니, 펄스(PWM: LFO 또는 수동), 서브(1옥타브 아래 사각), 노이즈. 레인지 16' 8' 4'
   - VCF: IR3109 OTA 4극(같은 비선형 래더 모델, 저역 보상 없음 → 공진을 올리면 저역이 빠진다). 컷오프 5Hz–50kHz, ENV 최대 14옥타브, LFO 최대 3.5옥타브, KYBD 10 = 1옥타브/옥타브
   - ADSR 하나가 VCF와 VCA를 함께. 어택 1.5ms–3s, 디케이·릴리스 1.5ms–12s. CPU가 만드는 엔벨로프라 어택은 직선, 나머지는 지수(근사)
   - LFO: 삼각 0.1–30Hz, 딜레이 0–3s. LFO는 기기에 하나이고, 모든 건반을 뗐다가 다시 누르면 딜레이가 처음부터 시작한다
   - HPF(보이스를 합친 뒤): 0 저역 부스트, 1 평탄, 2·3 하이패스. 주파수(225Hz, 700Hz)와 부스트 양은 근사
   - 코러스: MN3009 BBD 두 줄, 삼각 LFO 하나로 왼쪽과 오른쪽을 반대 위상으로 변조, 원음을 양쪽에 1:1로 섞는다.
     I 0.513Hz, II 0.863Hz, 지연 1.66–5.35ms. I+II는 9.75Hz, 3.3–3.7ms, 두 줄이 같은 위상(Juno-60 측정값, 같은 회로 구성이라 그대로 씀) */
function jnI(v,p){v.ph=Math.random();v.sb=1;v.f=new NLad();v.st=1;v.e=0;v.ga=0;}
function jnRT(v){v.st=1;}function jnRel(v){v.st=4;}
function jnR(v,p,k,S){glide(v,p,k);
 /* 엔벨로프: 어택 직선, 디케이·릴리스 지수 */
 if(v.st===1){v.e+=k.jnA;if(v.e>=1){v.e=1;v.st=2;}}else if(v.st===2){v.e=k.jnS+(v.e-k.jnS)*k.jnD;}else if(v.st===4){v.e*=k.jnR;}
 const gate=(p.vca|0)===1;v.ga+=((v.st===4?0:1)-v.ga)*.05;const amp=gate?v.ga:v.e;
 if(v.st===4&&v.e<1e-4&&(!gate||v.ga<1e-4)){v.dead=true;return 0;}
 const lfo=S.jl*S.jlD;
 const f=mtof(v.cn+12*((p.rng??1)-1)+(p.tune||0)+S.bend+lfo*(p.dlfo||0)/10*4);/* DCO LFO 최대 ±400센트 */
 const dt=f*ISR;v.ph+=dt;if(v.ph>=1){v.ph-=1;v.sb=-v.sb;}
 const pw=(p.pwm|0)===1?.5-(p.pw||0)/10*.45:.5-(p.pw||0)/10*.45*(.5+.5*S.jl);
 let o=0;if(p.sw>0)o+=sawB(v.ph,dt);if(p.sq>0)o+=sqB(v.ph,dt,pw);o+=v.sb*(p.sub||0)/10;o+=(Math.random()*2-1)*(p.nz||0)/10*.7;
 const ev=(p.pol|0)?-v.e:v.e;
 const fc=5*Math.pow(2,(p.cut??6)*1.329+ev*(p.env||0)*1.4+lfo*(p.flfo||0)*.35+(v.cn-60)/12*(p.kyb||0)/10);
 const y=v.f.run(o*.5+tiny(),fc,(p.res||0)/10*1.04,1);return y*amp*(p.lvl??8)/10*.55;}
/* 코러스 한 줄: 12dB 저역 통과 → 지연(선형 보간) → 약한 포화 */
class JCh{constructor(){this.N=2048;this.b=new Float32Array(this.N);this.w=0;this.l1=new BQ2().lp(9000,.7071,SR);}
 run(x,ms){this.b[this.w]=this.l1.run(x);const d=ms*.001*SR;let r=this.w-d;if(r<0)r+=this.N;const i=r|0,fr=r-i;const a=this.b[i],b=this.b[(i+1)%this.N];this.w=(this.w+1)%this.N;return th(a+(b-a)*fr);}}

/* ---------------- SH-101 (sh1) ----------------
   기준: Roland SH-101 서비스 노트 사양표와 사용 설명서
   - VCO 16' 8' 4' 2', 튠 ±50센트. 소스 믹서: 펄스, 톱니, 서브, 노이즈 각각 0–10
   - 펄스 폭 50%에서 0% 쪽으로(여기서는 5%까지), PWM 소스 LFO / 수동 / ENV
   - 서브: 1옥타브 아래 사각, 2옥타브 아래 사각, 2옥타브 아래 25% 펄스
   - VCF IR3109 4극(비선형 래더), 컷오프 10Hz–20kHz, 키 팔로 0–100%, 공진 10에서 자기 발진
   - ENV: 어택 1.5ms–4s, 디케이 2ms–10s, 릴리스 2ms–10s. 트리거 GATE+TRIG / GATE / LFO
   - LFO 삼각, 사각, 랜덤(S&H), 노이즈, 0.1–30Hz. 포르타멘토 0–5s, OFF / ON / AUTO(이어 칠 때만)
   - 근사: VCO MOD 최대 깊이(±1옥타브), VCF MOD 최대 깊이(±3옥타브), 엔벨로프 곡선 */
function shI(v,p,S){v.S=S;v.ph=Math.random();v.sc=0;v.f=new NLad();v.e=new AEnv();v.e.on();v.ga=0;v.pc=v.tn;v.ltr=0;}
function shRT(v){v.e.on();}function shRel(v){v.e.off();}
function shR(v,p,k,S){const pm=p.pmode|0;const port=(p.port||0)>0&&(pm===1||(pm===2&&v.sl));v.pc=port?v.tn+k.shPo*(v.pc-v.tn):v.tn;v.cn=v.pc;
 if((p.ltrg|0)&&v.e.st&&v.e.st<4&&S.shTick)v.e.on();/* LFO 트리거: LFO 한 주기마다 엔벨로프를 다시 */
 const env=v.e.tick(k.shA,k.shD,(p.s??5)/10,k.shR);const gate=(p.vca|0)===1;v.ga+=((v.e.st===4||v.e.st===0?0:1)-v.ga)*.05;const amp=gate?v.ga:env;
 if(v.e.st===0&&(!gate||v.ga<1e-4)){v.dead=true;return 0;}
 const lfo=S.shl;const f=mtof(v.pc+12*((p.rng??1)-1)+(p.tune||0)+S.bend+lfo*(p.vmod||0)/10*12);const dt=f*ISR;v.ph+=dt;if(v.ph>=1){v.ph-=1;v.sc=(v.sc+1)&3;}
 const ps=p.pwms|0;const pw=.5-(p.pw||0)/10*.45*(ps===0?.5+.5*lfo:ps===2?env:1);
 const sm=p.subm|0;const sub=sm===0?(v.sc&1?-1:1):sm===1?(v.sc<2?1:-1):(v.sc===0?1:-1);
 const o=sqB(v.ph,dt,pw)*(p.pls??10)/10+sawB(v.ph,dt)*(p.saw||0)/10+sub*(p.sub||0)/10+(Math.random()*2-1)*(p.nz||0)/10*.7;
 const fc=10*Math.pow(2,(p.cut??5)*1.0966+env*(p.env||0)*1.2+lfo*(p.fmod||0)*.3+(v.pc-60)/12*(p.kyb||0)/10);
 const y=v.f.run(o*.45+tiny(),fc,(p.res||0)/10*1.04,1);return hp1(v,'oc',y*amp*.6,8);}/* 출력 커플링 */

/* ---------------- MS-20 (ms2) ----------------
   기준: Korg MS-20 서비스 매뉴얼 사양, 사용 설명서, Will Pirkle의 Korg35 VA 필터 해설(TPT 구조)
   - VCO1: 삼각, 톱니, 가변 펄스, 화이트 노이즈. VCO2: 톱니, 사각, 좁은 펄스, 링 모듈레이터(VCO1·VCO2 사각의 곱). 스케일 32' 16' 8' 4'
   - VCO2 피치 ±1옥타브, 마스터 튠 ±100센트. 주파수 변조: MG/T.EXT, EG1/EXT
   - HPF → LPF 직렬, 둘 다 Korg35(Sallen-Key) 구조. 컷오프 50Hz–15kHz, PEAK를 올리면 각각 자기 발진(K≈2)
   - 필터 컷오프 변조: MG, EG2 각각 -5..+5(양극)
   - EG1: 딜레이, 어택, 릴리스(각 최대 10초). EG2: 홀드(최대 20초), 어택, 디케이, 서스테인, 릴리스(최대 10초). EG2가 VCA를 연다
   - MG: 파형 노브가 톱니에서 삼각을 거쳐 반대 톱니로 연속 변화, 0.1–20Hz
   - 근사: FM 최대 깊이(MG ±1옥타브, EG1 +2옥타브), 포르타멘토 최대(5초), 좁은 펄스 폭(10%), 필터 포화 곡선 */
class K35{constructor(hp){this.hp=hp;this.z1=0;this.z2=0;this.z3=0;}
 run(x,fc,K){const g=Math.tan(Math.PI*Math.min(fc,SR*.45)*ISR),G=g/(1+g);const a0=1/(1-K*G+K*G*G);
  if(!this.hp){let v=(x-this.z1)*G;const y1=v+this.z1;this.z1=y1+v;const S=-1/(1+g)*this.z3+(K-K*G)/(1+g)*this.z2;const u=th(a0*(y1+S));
   v=(u-this.z2)*G;const lp2=v+this.z2;this.z2=lp2+v;const y=K*lp2;v=(y-this.z3)*G;this.z3=v+this.z3+v;return y/K;}
  let v=(x-this.z1)*G;const l1=v+this.z1;this.z1=l1+v;const y1=x-l1;const S=-G/(1+g)*this.z2+1/(1+g)*this.z3;const u=th(a0*(y1+S));const y=K*u;
  v=(y-this.z2)*G;const l2=v+this.z2;this.z2=l2+v;const h2=y-l2;v=(h2-this.z3)*G;this.z3=v+this.z3+v;return y/K;}}/* Pirkle: 출력은 y/K로 정규화 */
function msI(v,p,S){v.S=S;v.p1=Math.random();v.p2=Math.random();v.h=new K35(true);v.l=new K35(false);v.e2=new AEnv();v.e2.on();v.e1=0;v.t=0;v.gate=1;v.hold=0;v.pc=v.tn;}
function msRT(v){v.e2.on();v.t=0;v.gate=1;v.hold=0;}function msRel(v,p){v.gate=0;v.hold=(p.e2h||0)>0?kn(p.e2h,.01,20)*SR:0;}
function msR(v,p,k,S){v.pc=(p.port||0)>0?v.tn+k.msPo*(v.pc-v.tn):v.tn;v.cn=v.pc;v.t++;
 if(!v.gate){if(v.hold>0)v.hold--;else if(v.e2.st&&v.e2.st<4)v.e2.off();}
 const e2=v.e2.tick(k.msA2,k.msD2,(p.e2s??7)/10,k.msR2);if(v.e2.st===0){v.dead=true;return 0;}
 if(v.gate){if(v.t>k.msDl)v.e1+=(1.25-v.e1)*k.msA1;if(v.e1>1)v.e1=1;}else v.e1*=k.msR1;
 const mg=S.msmg;const pm=mg*(p.fm1||0)/10*12+v.e1*(p.fm2||0)/10*24;
 const base=v.pc+(p.tune||0)+S.bend+pm;const f1=mtof(base+12*((p.v1s??2)-2)),f2=mtof(base+12*((p.v2s??2)-2)+(p.v2p||0));const d1=f1*ISR,d2=f2*ISR;
 v.p1+=d1;if(v.p1>=1)v.p1-=1;v.p2+=d2;if(v.p2>=1)v.p2-=1;
 const w1=p.v1w|0;const o1=w1===0?1-4*Math.abs(v.p1-.5):w1===1?sawB(v.p1,d1):w1===2?sqB(v.p1,d1,.5-(p.v1pw||0)/10*.45):(Math.random()*2-1);
 const w2=p.v2w|0;const o2=w2===0?sawB(v.p2,d2):w2===1?sqB(v.p2,d2,.5):w2===2?sqB(v.p2,d2,.1):sqB(v.p1,d1,.5)*sqB(v.p2,d2,.5);
 const x=(o1*(p.m1??8)+o2*(p.m2||0))/10*.6+tiny();
 const hf=50*Math.pow(300,cl((p.hcut||0)/10+mg*(p.mgh||0)/10*.5+e2*(p.egh||0)/10*.5,-.5,1.2));
 const lf=50*Math.pow(300,cl((p.lcut??7)/10+mg*(p.mgl||0)/10*.5+e2*(p.egl||0)/10*.5,-.5,1.2));
 const y=v.l.run(v.h.run(x,hf,.01+(p.hpk||0)/10*2.04),lf,.01+(p.lpk||0)/10*2.04);return y*e2*.7;}

/* ---------------- DX7 (dx7) ----------------
   기준: MSFA(Music Synthesizer for Android, Apache 2.0)와 그것을 이은 Dexed의 env.cc, dx7note.cc, pitchenv.cc, lfo.cc, fm_core.cc
   - 레벨 단위는 1/256옥타브(마이크로스텝). 오퍼레이터 이득 = 2^(레벨/256 - 14). 출력 레벨 표, 레벨·레이트 스케일링, 벨로시티 표는 MSFA 그대로
   - 엔벨로프: q = (rate·41 >> 6) + 레이트 스케일링, 64샘플마다 (4 + q&3)·2^(q>>2)/256 마이크로스텝. 올라갈 때는 1716에서 시작해 (17 - 레벨/256)배로 빠르게.
     같은 레벨로 가는 단계는 Dexed의 실측 대기 시간표를 쓴다(ACCURATE_ENVELOPE)
   - 피치 EG: 레벨 표(50 = 0, 32 = 1옥타브), 속도 표/21.3 옥타브/초. LFO: Dexed 실측 속도표(0.06–49Hz), MSFA 딜레이, 6파형, PMS 표 {0,10,20,33,55,92,153,255}
   - 디튠은 Dexed 식(음높이에 따라 센트 폭이 달라짐), 고정 주파수 = 10^(coarse&3 + fine/100)Hz
   - 알고리즘 32개는 fm_core.cc 표. 4번과 6번은 MSFA가 OP6 자기 피드백으로 줄인 것을 실기 알고리즘 도표대로 OP4→OP6, OP5→OP6 고리로 둔다
   - 근사: 12비트 플로팅 DAC 양자화(가수 10비트로만 흉내), 모듈레이션 휠은 PMD 50·AMD 0 기본 범위로 고정 */
/*DXA*/const DXA=[];
(()=>{const R=[ /* [모듈레이터 목록(오퍼레이터 → 그것을 변조하는 오퍼레이터들), 캐리어, 피드백 [출력 op, 입력 op]] */
 [{1:[2],3:[4],4:[5],5:[6]},[1,3],[6,6]],[{1:[2],3:[4],4:[5],5:[6]},[1,3],[2,2]],[{1:[2],2:[3],4:[5],5:[6]},[1,4],[6,6]],[{1:[2],2:[3],4:[5],5:[6]},[1,4],[4,6]],
 [{1:[2],3:[4],5:[6]},[1,3,5],[6,6]],[{1:[2],3:[4],5:[6]},[1,3,5],[5,6]],[{1:[2],3:[4,5],5:[6]},[1,3],[6,6]],[{1:[2],3:[4,5],5:[6]},[1,3],[4,4]],
 [{1:[2],3:[4,5],5:[6]},[1,3],[2,2]],[{1:[2],2:[3],4:[5,6]},[1,4],[3,3]],[{1:[2],2:[3],4:[5,6]},[1,4],[6,6]],[{1:[2],3:[4,5,6]},[1,3],[2,2]],
 [{1:[2],3:[4,5,6]},[1,3],[6,6]],[{1:[2],3:[4],4:[5,6]},[1,3],[6,6]],[{1:[2],3:[4],4:[5,6]},[1,3],[2,2]],[{1:[2,3,5],3:[4],5:[6]},[1],[6,6]],
 [{1:[2,3,5],3:[4],5:[6]},[1],[2,2]],[{1:[2,3,4],4:[5],5:[6]},[1],[3,3]],[{1:[2],2:[3],4:[6],5:[6]},[1,4,5],[6,6]],[{1:[3],2:[3],4:[5,6]},[1,2,4],[3,3]],
 [{1:[3],2:[3],4:[6],5:[6]},[1,2,4,5],[3,3]],[{1:[2],3:[6],4:[6],5:[6]},[1,3,4,5],[6,6]],[{2:[3],4:[6],5:[6]},[1,2,4,5],[6,6]],[{3:[6],4:[6],5:[6]},[1,2,3,4,5],[6,6]],
 [{4:[6],5:[6]},[1,2,3,4,5],[6,6]],[{2:[3],4:[5,6]},[1,2,4],[6,6]],[{2:[3],4:[5,6]},[1,2,4],[3,3]],[{1:[2],3:[4],4:[5]},[1,3,6],[5,5]],
 [{3:[4],5:[6]},[1,2,3,5],[6,6]],[{3:[4],4:[5]},[1,2,3,6],[5,5]],[{5:[6]},[1,2,3,4,5],[6,6]],[{},[1,2,3,4,5,6],[6,6]]];
 DXA.length=0;R.forEach(([m,c,fb])=>{const mods=[[],[],[],[],[],[]];for(const k in m)mods[k-1]=m[k].map(x=>x-1);DXA.push({m:mods,c:c.map(x=>x-1),fb:[fb[0]-1,fb[1]-1],isC:[0,1,2,3,4,5].map(i=>c.includes(i+1))});});})();/*DXA-END*/
const DXVEL=[0,70,86,97,106,114,121,126,132,138,142,148,152,156,160,163,166,170,173,174,178,181,184,186,189,190,194,196,198,200,202,205,206,209,211,214,216,218,220,222,224,225,227,229,230,232,233,235,237,238,240,241,242,243,244,246,246,248,249,250,251,252,253,254];
const DXLL=[0,5,9,13,17,20,23,25,27,29,31,33,35,37,39,41,42,43,45,46];const dxSOL=l=>l>=20?28+l:DXLL[Math.max(0,l|0)];
const DXEXP=[0,1,2,3,4,5,6,7,8,9,11,14,16,19,23,27,33,39,47,56,66,80,94,110,126,142,158,174,190,206,222,238,250];
const DXST=[1764000,1764000,1411200,1411200,1190700,1014300,992250,882000,705600,705600,584325,507150,502740,441000,418950,352800,308700,286650,253575,220500,220500,176400,145530,145530,125685,110250,110250,88200,88200,74970,61740,61740,55125,48510,44100,37485,31311,30870,27562,27562,22050,18522,17640,15435,14112,13230,11025,9261,9261,7717,6615,6615,5512,5512,4410,3969,3969,3439,2866,2690,2249,1984,1896,1808,1411,1367,1234,1146,926,837,837,705,573,573,529,441,441];
const DXLFO=[0.062541,0.125031,0.312393,0.43712,0.62461,0.750694,0.93633,1.125302,1.249609,1.436782,1.560915,1.752081,1.875117,2.062494,2.247191,2.374451,2.560492,2.686728,2.873976,2.99895,3.188013,3.36984,3.500175,3.682224,3.812065,4.0008,4.186202,4.310716,4.50126,4.623209,4.814636,4.93048,5.121901,5.315191,5.434783,5.617346,5.750431,5.946717,6.062811,6.248438,6.431695,6.564264,6.74946,6.868132,7.052186,7.25058,7.375719,7.556294,7.687577,7.877738,7.993605,8.181967,8.372405,8.504848,8.685079,8.810573,8.986341,9.122423,9.300595,9.500285,9.607994,9.798158,9.950249,10.117361,11.251125,11.384335,12.562814,13.676149,13.904338,15.092062,16.366612,16.638935,17.869907,19.193858,19.425019,20.833333,21.034918,22.50225,24.003841,24.260068,25.746653,27.173913,27.578599,29.052876,30.693677,31.191516,32.658393,34.31709,34.674064,36.416606,38.197097,38.550501,40.387722,40.749796,42.625746,44.326241,44.883303,46.772685,48.590865,49.261084];
const DXPR=[1,2,3,3,4,4,5,5,6,6,7,7,8,8,9,9,10,10,11,11,12,12,13,13,14,14,15,16,16,17,18,18,19,20,21,22,23,24,25,26,27,28,30,31,33,34,36,37,38,39,41,42,44,46,47,49,51,53,54,56,58,60,62,64,66,68,70,72,74,76,79,82,85,88,91,94,98,102,106,110,115,120,125,130,135,141,147,153,159,165,171,178,185,193,202,211,232,243,254,255];
const DXPL=[-128,-116,-104,-95,-85,-76,-68,-61,-56,-52,-49,-46,-43,-41,-39,-37,-35,-33,-32,-31,-30,-29,-28,-27,-26,-25,-24,-23,-22,-21,-20,-19,-18,-17,-16,-15,-14,-13,-12,-11,-10,-9,-8,-7,-6,-5,-4,-3,-2,-1,0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,38,40,43,46,49,53,58,65,73,82,92,103,115,127];
const DXPMS=[0,10,20,33,55,92,153,255],DXAMS=[0,.2588,.4274,1];
function dxCurve(g,dep,cur){const s=(cur===0||cur===3)?(g*dep*329)>>12:(DXEXP[Math.min(g,32)]*dep*329)>>15;return cur<2?-s:s;}
function dxLvlScale(n,bp,ld,rd,lc,rc){const off=n-bp-17;return off>=0?dxCurve(((off+1)/3)|0,rd,rc):dxCurve(((-(off-1))/3)|0,ld,lc);}
/* 진폭 엔벨로프: 단위는 마이크로스텝, 표본마다 MSFA의 블록(64샘플) 증가량을 1/64씩 */
class DXEnv{init(R,L,ol,rs){this.R=R;this.L=L;this.ol=ol;this.rs=rs;this.lv=0;this.down=true;this.wait=0;this.adv(0);}
 adv(i){this.ix=i;if(i<4){const nl=this.L[i];let al=(dxSOL(nl)>>1)*64+this.ol-4256;if(al<16)al=16;this.tg=al;this.rise=al>this.lv;
  const q=Math.min(63,((this.R[i]*41)>>6)+this.rs);this.inc=(4+(q&3))*Math.pow(2,q>>2)/256/64*(44100/SR);
  this.wait=0;if(al===this.lv||(i===0&&nl===0)){const sr=Math.min(99,this.R[i]+this.rs);let c=sr<77?DXST[sr]:20*(99-sr);if(sr<77&&i===0&&nl===0)c/=20;this.wait=c*SR/44100;}}}
 key(d){if(this.down===d)return;this.down=d;this.adv(d?0:3);}
 tick(){if(this.wait>0){this.wait--;if(this.wait<=0&&this.ix<3)this.adv(this.ix+1);return this.lv;}
  if(this.ix<3||(this.ix<4&&!this.down)){if(this.rise){if(this.lv<1716)this.lv=1716;this.lv+=Math.floor(17-this.lv/256)*this.inc;if(this.lv>=this.tg){this.lv=this.tg;this.adv(this.ix+1);}}
   else{this.lv-=this.inc;if(this.lv<=this.tg){this.lv=this.tg;this.adv(this.ix+1);}}}return this.lv;}}
/* 피치 EG: 옥타브 단위, 직선 */
class DXPEnv{init(R,L){this.R=R;this.L=L;this.lv=DXPL[L[3]]/32;this.down=true;this.adv(0);}
 adv(i){this.ix=i;if(i<4){this.tg=DXPL[this.L[i]]/32;this.rise=this.tg>this.lv;this.inc=DXPR[this.R[i]]/21.3*ISR;}}
 key(d){if(this.down===d)return;this.down=d;this.adv(d?0:3);}
 tick(){if(this.ix<3||(this.ix<4&&!this.down)){if(this.rise){this.lv+=this.inc;if(this.lv>=this.tg){this.lv=this.tg;this.adv(this.ix+1);}}else{this.lv-=this.inc;if(this.lv<=this.tg){this.lv=this.tg;this.adv(this.ix+1);}}}return this.lv;}}
function dxI(v,p,S){v.S=S;const n=(v.n+(p.dtr||0))|0;const velv=Math.round(cl(v.vel,0,1)*127);v.op=[];v.ph=new Float64Array(6);v.out=new Float64Array(6);v.fb0=0;v.fb1=0;v.cnt=0;v.inc=new Float64Array(6);
 for(let i=1;i<=6;i++){const o='d'+i;let ol=dxSOL(p[o+'ol']??(i===1?99:0));ol+=dxLvlScale(n,p[o+'bp']??39,p[o+'ld']||0,p[o+'rd']||0,p[o+'lc']|0,p[o+'rc']|0);ol=Math.min(127,ol)*32;
  ol+=(((p[o+'kvs']||0)*(DXVEL[velv>>1]-239)+7)>>3)<<4;ol=Math.max(0,ol);
  const rs=((p[o+'krs']||0)*Math.min(31,Math.max(0,((n/3)|0)-7)))>>3;const e=new DXEnv();e.init([1,2,3,4].map(j=>p[o+'r'+j]??99),[1,2,3,4].map(j=>p[o+'l'+j]??(j===4?0:99)),ol,rs);
  v.op.push({e,fix:(p[o+'fm']|0)===1,fc:p[o+'fc']??1,ff:p[o+'ff']||0,dt:(p[o+'dt']??7)-7,on:(p[o+'on']??1)>0,ams:DXAMS[p[o+'ams']|0]});v.ph[i-1]=(p.dosc??1)>0?0:Math.random();}
 v.pe=new DXPEnv();v.pe.init([1,2,3,4].map(j=>p['pr'+j]??99),[1,2,3,4].map(j=>p['pl'+j]??50));
 if(S&&!S.vs.some(x=>!x.rel&&!x.dead&&x!==v)){S.dxdl=0;if((p.dlks??1)>0)S.dxph=.5;}/* LFO: 다른 건반이 없을 때만 딜레이와 위상을 처음으로 */}
function dxRT(v){v.op.forEach(o=>{o.e.down=false;o.e.key(true);});v.pe.down=false;v.pe.key(true);}
function dxRel(v){v.op.forEach(o=>o.e.key(false));v.pe.key(false);}
function dxR(v,p,k,S){glide(v,p,k);const A=DXA[(p.dalg|0)&31];const fbs=p.dfb|0;const pe=v.pe.tick();
 if(v.cnt--<=0){v.cnt=31;/* 32샘플마다 주파수 다시 계산 */
  const lg=Math.log2(mtof(v.cn+(p.dtr||0)+(p.tune||0)+S.bend))+pe+S.dxpm;
  for(let i=0;i<6;i++){const o=v.op[i];let f;if(o.fix){f=Math.pow(10,(o.fc&3)+o.ff/100)*(o.dt>0?Math.pow(2,13457*o.dt/16777216):1);}
   else{const dr=.0209*Math.exp(-.396*lg)/7;f=Math.pow(2,lg+dr*lg*o.dt)*(o.fc===0?.5:o.fc)*(1+o.ff/100);}v.inc[i]=f*ISR;}}
 const O=v.out;let out=0,alive=false;
 for(let i=5;i>=0;i--){const op=v.op[i];let lv=op.e.tick();
  if(op.ams>0&&S.dxam>0){const sa=S.dxam*op.ams;const pt=Math.exp(sa/262144*.07+12.2);lv-=lv*pt*16/268435456;}
  if(A.isC[i]&&(op.e.ix<4||lv>1200))alive=true;
  v.ph[i]+=v.inc[i];if(v.ph[i]>=1)v.ph[i]-=1;
  const g=op.on?Math.pow(2,lv/256-14):0;if(g<6.7e-5){O[i]=0;continue;}
  let m=0;const ms=A.m[i];for(let j=0;j<ms.length;j++)m+=O[ms[j]];
  if(A.fb[1]===i&&fbs>0)m+=(v.fb0+v.fb1)/Math.pow(2,9-fbs);
  const y=sn(v.ph[i]+m)*g;O[i]=y;if(A.fb[0]===i){v.fb1=v.fb0;v.fb0=y;}}
 for(const c of A.c)out+=O[c];
 if(v.rel&&!alive){v.dead=true;return 0;}
 let y=out*.125;if(p.dac>0&&y!==0){const e=Math.pow(2,Math.ceil(Math.log2(Math.abs(y)))-10);y=Math.round(y/e)*e;}return y;}
/*@DED*/
/* 엔진 확장: eng/*.js 파일이 빌드 때 이 뒤에 붙어 ENG, POLY, HOOK에 자기 엔진을 등록한다.
   HOOK[엔진] = {prep(S,p,k,n): 블록마다, lfo(S,p,k): 샘플마다(보이스 렌더 전), post(S,p,k,L,R,n): 블록 후처리} */
const HOOK={};
const ENG={dx7:[dxI,dxR,dxRel,dxRT],sh1:[shI,shR,shRel,shRT],ms2:[msI,msR,msRel,msRT],jn6:[jnI,jnR,jnRel,jnRT],tb3:[t3I,t3R,t3Rel,t3RT],mgd:[mgI,mgR,mgRel,mgRT],va:[vaI,vaR],fm6:[fmI,fmR,fmRel,fmRT],opl:[oplI,oplR,fmRel,fmRT],sid:[sidI,sidR],psg:[psgI,psgR],organ:[orgI,orgR,orgRel],ep:[epI,epR],pluck:[plI,plR],smp:[smpI,smpR],trk:[trkI,trkR],inp:[inpI,inpR],drum:[null,drR],acou:[acI,acR,null,acRT],piano:[pnI,pnR,pnRel],wtx:[wxI,wxR]};
const POLY={dx7:16,sh1:1,ms2:1,jn6:6,tb3:1,mgd:1,piano:10,wtx:8,acou:10,va:10,fm6:12,opl:12,sid:6,psg:6,organ:14,ep:12,pluck:12,smp:16,trk:8,inp:1};

/* --- MOD player --- */
class Trk{constructor(s){this.s=s;this.reset();}
 reset(){const s=this.s;this.ord=0;this.row=0;this.tick=0;this.speed=6;this.bpm=125;this.tc=0;this.pd=0;this.brk=-1;this.jmp=-1;this.loopTo=-1;this.ch=[];
  for(let i=0;i<s.nch;i++){const q=i%4;this.ch.push({smp:null,pos:0,per:0,ep:0,tper:0,vol:0,ev:0,eff:0,prm:0,vibp:0,vibs:0,vibd:0,trp:0,trs:0,trd:0,porta:0,on:false,loopRow:0,loopCnt:0,delay:-1,dper:0,pan:(q===0||q===3)?-1:1});}this.row0();}
 row0(){this.tick=0;this.doRow();}
 doRow(){const s=this.s;const pat=s.pats[s.ord[this.ord]];if(!pat)return;for(let c=0;c<s.nch;c++){const o=(this.row*s.nch+c)*4;const b0=pat[o],b1=pat[o+1],b2=pat[o+2],b3=pat[o+3];const per=((b0&15)<<8)|b1,sm=(b0&0xf0)|(b2>>4),ef=b2&15,pr=b3;const ch=this.ch[c];
  ch.eff=ef;ch.prm=pr;if(sm>0&&sm<=s.smp.length){ch.smp=s.smp[sm-1];ch.vol=ch.smp.vol;}
  if(per>0){const pp=per*Math.pow(2,-((ch.smp&&ch.smp.ft)||0)/96);if(ef===3||ef===5)ch.tper=pp;else if(ef===14&&(pr>>4)===13){ch.delay=pr&15;ch.dper=pp;}else{ch.per=pp;ch.pos=0;ch.on=!!ch.smp;ch.vibp=0;}}
  const x=pr>>4,y=pr&15;
  switch(ef){case 3:if(pr)ch.porta=pr;break;case 4:if(x)ch.vibs=x;if(y)ch.vibd=y;break;case 7:if(x)ch.trs=x;if(y)ch.trd=y;break;case 9:if(per>0)ch.pos=pr*256;break;
   case 11:this.jmp=pr;break;case 12:ch.vol=Math.min(64,pr);break;case 13:this.brk=x*10+y;break;case 15:if(pr>0){if(pr<32)this.speed=pr;else this.bpm=pr;}break;
   case 14:if(x===1)ch.per=Math.max(113,ch.per-y);else if(x===2)ch.per=Math.min(856,ch.per+y);else if(x===10)ch.vol=Math.min(64,ch.vol+y);else if(x===11)ch.vol=Math.max(0,ch.vol-y);else if(x===14)this.pd=y;else if(x===6){if(y===0)ch.loopRow=this.row;else{if(ch.loopCnt===0){ch.loopCnt=y;this.loopTo=ch.loopRow;}else if(--ch.loopCnt>0)this.loopTo=ch.loopRow;}}else if(x===12&&y===0)ch.vol=0;break;}
  ch.ep=ch.per;ch.ev=ch.vol;}}
 doTick(){const t=this.tick;for(const ch of this.ch){const x=ch.prm>>4,y=ch.prm&15;ch.ep=ch.per;ch.ev=ch.vol;
  switch(ch.eff){case 0:if(ch.prm){const a=[0,x,y][t%3];ch.ep=ch.per*Math.pow(2,-a/12);}break;case 1:ch.per=Math.max(113,ch.per-ch.prm);ch.ep=ch.per;break;case 2:ch.per=Math.min(856,ch.per+ch.prm);ch.ep=ch.per;break;
   case 3:case 5:if(ch.tper){if(ch.per<ch.tper)ch.per=Math.min(ch.tper,ch.per+ch.porta);else ch.per=Math.max(ch.tper,ch.per-ch.porta);ch.ep=ch.per;}if(ch.eff===5)this.vs(ch,x,y);break;
   case 4:case 6:ch.vibp+=ch.vibs;ch.ep=ch.per+Math.sin(ch.vibp*Math.PI*2/64)*ch.vibd*2;if(ch.eff===6)this.vs(ch,x,y);break;
   case 7:ch.trp+=ch.trs;ch.ev=cl(ch.vol+Math.sin(ch.trp*Math.PI*2/64)*ch.trd*4,0,64);break;case 10:this.vs(ch,x,y);break;
   case 14:if(x===9&&y>0&&t%y===0)ch.pos=0;if(x===12&&t===y){ch.vol=0;ch.ev=0;}if(x===13&&t===y&&ch.dper){ch.per=ch.ep=ch.dper;ch.pos=0;ch.on=!!ch.smp;}break;}}}
 vs(ch,x,y){ch.vol=cl(ch.vol+(x?x:-y),0,64);ch.ev=ch.vol;}
 adv(){this.tick++;if(this.tick>=this.speed*(1+this.pd)){this.tick=0;this.pd=0;const s=this.s;
  if(this.loopTo>=0){this.row=this.loopTo;this.loopTo=-1;}else if(this.brk>=0||this.jmp>=0){this.ord=this.jmp>=0?this.jmp:this.ord+1;this.row=this.brk>=0?this.brk:0;this.brk=-1;this.jmp=-1;}else this.row++;
  if(this.row>=64){this.row=0;this.ord++;}if(this.ord>=s.len)this.ord=s.rst<s.len?s.rst:0;if(this.row>=64)this.row=0;this.doRow();}else this.doTick();}
 run(sync,bpm,sep,interp){const spt=SR*2.5/(sync?bpm:this.bpm);this.tc++;if(this.tc>=spt){this.tc-=spt;this.adv();}let l=0,r=0;
  for(const ch of this.ch){if(!ch.on||!ch.smp||ch.ep<=0)continue;const sm=ch.smp,d=sm.d;let pos=ch.pos;if(pos>=sm.end){if(sm.ll>2)pos=sm.ls+((pos-sm.ls)%sm.ll);else{ch.on=false;continue;}}
   const i=pos|0;const v=interp?d[i]+((d[i+1]||0)-d[i])*(pos-i):d[i];ch.pos=pos+3546894.6/ch.ep/SR;const a=v*ch.ev/64;const pn=ch.pan*sep;l+=a*(1-pn)*0.5;r+=a*(1+pn)*0.5;}
  return[l,r];}}

class SynthP extends AudioWorkletProcessor{
 constructor(){super();this.e='va';this.p={vol:.8,tune:0,mode:0,a:.01,d:.3,s:.7,r:.3};this.base={};this.mods=[];this.vs=[];this.q=[];this.held=[];this.lph=0;this.lfo=0;this.lpv=0;this.shv=0;this.aI=0;this.aC=0;this.reg=[];this.song=null;this.tk=null;this.age=0;this.k={ae:{},fe:{},op:[{},{},{},{},{},{}]};this.oh=null;
  this.bend=0;this.mw=0;this.oplv=0;this.opla=0;this.pL=new SVF();this.pR=new SVF();this.hl=0;this.hr=0;this.hc=0;this.vb=new Float32Array(2048);this.vw=0;this.vph=0;this.meter=0;this.mc=0;
  this.port.onmessage=e=>this.msg(e.data);}
 msg(m){switch(m.t){
  case 'eng':this.e=m.e;this.vs=[];this.held=[];this.p=Object.assign({},m.p);this.base=Object.assign({},m.p);if(m.e==='wtx'){buildWT(this.p.wa);buildWT(this.p.wb);}if(m.e==='va'||m.e==='inp'){buildWT(this.p.wt);}break;
  case 'p':this.base[m.k]=m.v;this.p[m.k]=m.v;if(m.k==='wt'||m.k==='wa'||m.k==='wb')buildWT(m.v);break;
  case 'ev':this.q.push(m);if(this.q.length>1)this.q.sort((a,b)=>a.at-b.at);break;
  case 'panic':this.q=[];this.vs=[];this.held=[];if(this.tk)this.tk.on=false;break;
  case 'soft':this.q=this.q.filter(x=>x.k==='off');this.held=[];this.vs.forEach(v=>this.rel(v));break;
  case 'reg':this.reg=m.r||[];break;
  case 'song':this.song=m.s;this.tk=null;break;
  case 'mods':this.mods=(m.m||[]).map(x=>Object.assign({ph:0,sv:0,lp:0},x));this.p=Object.assign({},this.base);break;
  case 'modv':if(this.mods[m.i])this.mods[m.i].v=m.v;break;
  case 'bend':this.bend=m.v;break;case 'mw':this.mw=m.v;break;
 }}
 prep(){const p=this.p,k=this.k,n=128;
  for(const m of this.mods){let l;if(m.src==='ext'){l=m.v||0;}else{m.ph+=m.rate*n*ISR;if(m.ph>=1){m.ph-=Math.floor(m.ph);m.sv=Math.random()*2-1;}switch(m.sh|0){case 0:l=sn(m.ph);break;case 1:l=1-4*Math.abs(m.ph-0.5);break;case 2:l=2*m.ph-1;break;case 3:l=m.ph<.5?1:-1;break;case 4:l=m.sv;break;default:{m.lp+=(m.sv-m.lp)*0.05;l=m.lp;}}}
   const b=this.base[m.k];if(b==null)continue;let nv;if(m.c==='exp'){const nb=Math.log(b/m.min)/Math.log(m.max/m.min);nv=m.min*Math.pow(m.max/m.min,cl(nb+l*m.d,0,1));}else nv=cl(b+l*m.d*(m.max-m.min),m.min,m.max);p[m.k]=nv;}
  ek(p.a,p.d,p.s,p.r,k.ae);ek(p.fa??.01,p.fd??.3,p.fs??0,p.fr??.3,k.fe);k.ae.an=k.fe.an=this.e==='va'||this.e==='wtx'?1:0;
  k.gc=p.gl>0?1-Math.exp(-1/(p.gl*SR*0.25)):1;k.slc=1-Math.exp(-1/(0.055*SR*0.25));
  switch(this.e){
  case 'va':{const nn=Math.max(1,p.ssv|0);if(!k.ssf)k.ssf=new Float64Array(9);for(let j=0;j<nn;j++){const o=nn>1?(j/(nn-1)*2-1):0;k.ssf[j]=Math.pow(2,o*Math.abs(o)*p.ssd*60/1200+o*p.ssd*0.012);}k.ssg=1.25/Math.sqrt(nn);
   k.o3r=Math.pow(2,(p.o3s||0)/12);k.bq=Math.pow(2,(p.bits||16)-1);k.hpa=1/(1+2*Math.PI*(p.hpf||10)*ISR);k.atd=dk(p.atd||0.1);break;}
  case 'fm6':{k.r=k.r||new Float64Array(6);k.l=k.l||new Float64Array(6);let nc=0;const al=FMA[p.alg|0]||FMA[0];for(let i=0;i<6;i++){const j=i+1;ek(p.a,p['d'+j],p['s'+j],p.r*(al.isC[i]?1:1.2),k.op[i]);k.r[i]=p['r'+j]*Math.pow(2,((i%3)-1)*(p.det||0)/1200);k.l[i]=p['l'+j];if(al.isC[i])nc++;}k.cn=1/Math.sqrt(Math.max(1,nc));break;}
  case 'opl':{k.m=k.m||[0,0,0,0];k.w=k.w||[0,0,0,0];k.tl=k.tl||[0,0,0,0];for(let i=0;i<4;i++){const j=i+1;ek(OAT[p['ar'+j]|0],ODT[p['dr'+j]|0],Math.pow(10,-3*(p['sl'+j]|0)/20),ODT[p['rr'+j]|0],k.op[i]);k.m[i]=OPLM[p['m'+j]|0];k.w[i]=p['w'+j]|0;k.tl[i]=Math.pow(10,-0.75*(p['tl'+j]|0)/20);}
   k.fb=[0,1/32,1/16,1/8,1/4,1/2,1,2][p.fb|0];this.oplv+=6.1*2*Math.PI*n*ISR;this.opla+=3.7*2*Math.PI*n*ISR;break;}
  case 'sid':{ek(SA[p.sa|0],SD[p.sd|0]*0.5,(p.ss|0)/15,SD[p.sr|0]*0.5,k.ae);k.mr=[0.5,1,1.5,2,3,4,5,7][p.mr|0];const fcr=cl((p.fc|0)+this.lfo*(p.lcut||0)*800,0,2047);const fc=p.chip<1?200+16000*Math.pow(fcr/2047,2.2):30+fcr*5.8;k.sg=gtan(fc);k.sk=2-1.85*(p.fres|0)/15;break;}
  case 'psg':{k.clk=PSGCLK[p.clk|0];k.nr=k.clk/(16*Math.max(1,p.np|0));k.er=[1,2,4,8,16,32][p.er|0];ek(p.a,p.d,p.s,p.r,k.ae);break;}
  case 'organ':{ek(0.004,0.05,1,0.012,k.ae);k.db=k.db||new Float64Array(9);for(let i=0;i<9;i++){const d=p['b'+(i+1)]|0;k.db[i]=d===0?0:Math.pow(10,(d-8)*3/20);}k.pd=dk(p.pdec>0?0.9:0.22);k.pv=p.pvol>0?0.35:0.7;break;}
  case 'ep':{k.rk=dk((p.r||0.2)*0.25);k.tc=1-Math.exp(-2*Math.PI*(p.tone||8000)*ISR);break;}
  case 'pluck':{k.fb=p.fbk;k.br=0.5+p.damp*0.5;k.bd=1-Math.exp(-2*Math.PI*(p.bod||8000)*ISR);break;}
  case 'smp':case 'trk':{k.bq=Math.pow(2,(p.bits||16)-1);break;}
  case 'drum':{this.dg=gtan(p.tone||16000);break;}
  default:{const H=HOOK[this.e];if(H&&H.prep)H.prep(this,p,k,n);break;}
  case 'jn6':{k.jnA=1/Math.max(1,kn(p.a??0,.0015,3)*SR);k.jnD=Math.exp(-4.6/(kn(p.d??5,.0015,12)*SR));k.jnS=(p.s??7)/10;k.jnR=Math.exp(-4.6/(kn(p.r??3,.0015,12)*SR));
   k.jnLr=kn(p.jlr??5,.1,30);/* LFO 딜레이: 모든 건반을 떼면 처음으로. 딜레이 시간의 앞 절반은 대기, 뒤 절반은 서서히 커짐(근사) */
   const on=this.vs.some(v=>!v.rel&&!v.dead);this.jdt=on?(this.jdt||0)+n*ISR:0;const T=(p.jld||0)/10*3;this.jlD=T<=0?1:cl((this.jdt-T*.5)/(T*.5),0,1);
   k.jhA=Math.exp(-2*Math.PI*[0,0,225,700][p.hpf??1]*ISR);k.jbA=1-Math.exp(-2*Math.PI*90*ISR);break;}
  case 'sh1':{k.shA=kn(p.a??0,.0015,4);k.shD=kn(p.d??4,.002,10);k.shR=kn(p.r??2,.002,10);k.shPo=Math.exp(-1/(kn(p.port||0,.002,5)*SR));k.shLr=kn(p.slr??5,.1,30);break;}
  case 'ms2':{k.msA2=kn(p.e2a??0,.001,10);k.msD2=kn(p.e2d??5,.002,10);k.msR2=kn(p.e2r??3,.002,10);k.msA1=1-Math.exp(-1.609/(kn(p.e1a||0,.001,10)*SR));k.msR1=Math.exp(-4.6/(kn(p.e1r??3,.002,10)*SR));
   k.msDl=(p.e1d||0)>0?kn(p.e1d,.001,10)*SR:0;k.msPo=Math.exp(-1/(kn(p.port||0,.002,5)*SR));k.msMr=kn(p.mgf??5,.1,20);break;}
  case 'dx7':{/* LFO는 기기에 하나: 64샘플 대신 블록(128)마다. 값은 MSFA 정수식을 실수로 옮김 */
   const sp=DXLFO[cl(p.dlr??35,0,99)|0];this.dxph=((this.dxph??.5)+sp*n*ISR)%1;const ph=this.dxph;const w=p.dlw|0;
   if(ph<sp*n*ISR&&w===5)this.dxsh=Math.random();
   const u=w===0?(ph<.5?ph*2:2-ph*2):w===1?1-ph:w===2?ph:w===3?(ph<.5?1:0):w===4?.5+.5*Math.sin(ph*6.2832):(this.dxsh??.5);
   /* LFO 딜레이(MSFA lfo.cc): a = 99 - delay, 대기 2^31/(25190424·a1)초 뒤 2^31/(25190424·a2)초 동안 0→1 */
   let d=1;this.dxdl=(this.dxdl||0)+n*ISR;const dv=p.dld|0;if(dv>0){const a=99-dv,a1=(16+(a&15))*Math.pow(2,1+(a>>4)),a2=Math.max(128,a1&0xff80);const Tw=2147483648/(25190424*a1),Tr=2147483648/(25190424*a2);d=cl((this.dxdl-Tw)/Tr,0,1);}
   const pmd=Math.max((p.dpmd||0),this.mw*50)*165>>6,amd=(p.damd||0)*165>>6;
   this.dxpm=pmd*DXPMS[p.dpms|0]*d*(u-.5)/32768;this.dxam=amd*d*65536*(1-u);break;}
  case 'mgd':{k.mgFa=kn(p.fa??0,.001,10);k.mgFd=kn(p.fd??5,.004,35);k.mgLa=kn(p.lda??0,.001,10);k.mgLd=kn(p.ldd??5,.004,35);
   /* 글라이드 노브: 옥타브당 1ms–1s. RC 시간 상수로 둔다 */k.mgGl=Math.exp(-1/(kn(p.gl??3,.001,1)*SR));break;}
  case 'tb3':{const cut=314*Math.pow(2394/314,(p.cut??5)/10);k.t3cut=cut;k.t3c=Math.log(cut/313.8152786059267)/Math.log(2394.411986817546/313.8152786059267);
   k.t3sl=Math.exp(-1/(.012*SR));k.t3rc=Math.exp(-1/(.001*(15+135*Math.pow((p.res??5)/10,2))*SR));k.t3ad=Math.exp(-1/(1.23*SR));
   k.t3h1=Math.exp(-2*Math.PI*44.486/(SR*T3OS));k.t3h2=Math.exp(-2*Math.PI*24.167*ISR);break;}}}
 lfoTick(){const p=this.p;{const H=HOOK[this.e];if(H&&H.lfo)H.lfo(this,p,this.k);}
  if(this.e==='sh1'){const lw=p.lfw|0;this.shph=(this.shph||0)+this.k.shLr*ISR;this.shTick=0;if(this.shph>=1){this.shph-=1;this.shTick=1;this.shsh=Math.random()*2-1;}const ph=this.shph;
   this.shl=lw===0?1-4*Math.abs(ph-.5):lw===1?(ph<.5?1:-1):lw===2?(this.shsh||0):(Math.random()*2-1);}
  if(this.e==='ms2'){this.msph=(this.msph||0)+this.k.msMr*ISR;if(this.msph>=1)this.msph-=1;const sk=cl((p.mgw??5)/10,.001,.999),ph=this.msph;/* 파형 노브: 0 내려가는 톱니, 5 삼각, 10 올라가는 톱니 */
   this.msmg=ph<sk?-1+2*ph/sk:1-2*(ph-sk)/(1-sk);}if(this.e==='jn6'){this.jph=(this.jph||0)+this.k.jnLr*ISR;if(this.jph>=1)this.jph-=1;this.jl=1-4*Math.abs(this.jph-.5);}this.lph+=(p.lr||1)*ISR;if(this.lph>=1){this.lph-=1;this.shv=Math.random()*2-1;}const ph=this.lph;
  switch(p.ls|0){case 0:this.lfo=sn(ph);break;case 1:this.lfo=1-4*Math.abs(ph-0.5);break;case 2:this.lfo=2*ph-1;break;case 3:this.lfo=ph<.5?1:-1;break;default:this.lfo=this.shv;}}
 nv(n,vl,ac,sl){const v={n,cn:n,tn:n,vel:vl,ac:ac?1:0,sl:!!sl,rel:false,dead:false,kill:0,env:new Env(),fenv:new Env(),age:this.age++,pl:.7071,pr:.7071};v.env.on(true);v.fenv.on(true);
  v.ofs=0;if(this.p.tele>0&&Math.random()<this.p.tele){v.ofs=[12,-12,7,19,-5][Math.floor(Math.random()*5)];const pan=Math.random()*2-1;v.pl=Math.cos((pan+1)*Math.PI/4);v.pr=Math.sin((pan+1)*Math.PI/4);}
  const sp=this.p.spr||0;if(sp>0&&!v.ofs){const pan=((this.age%2)?1:-1)*sp*(0.4+Math.random()*0.5);v.pl=Math.cos((pan+1)*Math.PI/4);v.pr=Math.sin((pan+1)*Math.PI/4);}
  const E=ENG[this.e];if(E&&E[0])E[0](v,this.p,this);if(!v.dead)this.vs.push(v);return v;}
 rel(v){if(v.rel)return;v.rel=true;if(v.env.off)v.env.off();if(v.fenv)v.fenv.off();const E=ENG[this.e];if(E&&E[2])E[2](v,this.p);}
 arpOn(){return(this.e==='sid'||this.e==='psg'||this.e==='opl')&&this.p.arp>0;}
 on(m){const e=this.e,p=this.p,n=m.n,vl=m.v;
  if(e==='drum'){drumOn(this,n,vl,m.ac);return;}
  const arp=this.arpOn();const mono=arp||p.mode===1||p.mode===2;
  if(mono){this.held=this.held.filter(x=>x!==n);this.held.push(n);let v=this.vs.find(x=>!x.rel&&!x.dead&&!x.kill);
   if(arp){if(!v)this.nv(n,vl,m.ac);return;}
   if(!v&&POLY[e]===1){/* 전용 모노 엔진: 릴리스 중인 하나뿐인 보이스를 다시 쓴다(엔벨로프는 지금 값에서 다시 시작, 필터 상태와 글라이드 유지) */
    const r=this.vs.find(x=>!x.dead&&!x.kill);if(r){r.rel=false;r.n=n;r.tn=n;r.vel=vl;r.ac=m.ac?1:0;r.sl=false;r.env.on(false);r.fenv.on(false);const E=ENG[e];if(E[3])E[3](r);return;}}
   if(v){v.tn=e==='mgd'?Math.min(...this.held):n;v.vel=vl;/* 미니무그: 낮은 음 우선 */v.ac=m.ac?1:0;v.sl=!!m.sl||p.mode===2;if(!v.sl){v.env.on(false);v.fenv.on(false);const E=ENG[e];if(E[3])E[3](v);if(!(p.gl>0))v.cn=n;}return;}
   this.nv(n,vl,m.ac,m.sl);return;}
  const poly=p.mode===3?2:(POLY[e]||8);let act=0,old=null;for(const x of this.vs){if(x.dead||x.kill)continue;act++;if(!old||(x.rel&&!old.rel)||(x.rel===old.rel&&x.age<old.age))old=x;}
  if(act>=poly&&old)old.kill=1;
  if(p.mode===3&&act>=1){/* duo: allow 2 */}
  this.nv(n,vl,m.ac);}
 off(m){const e=this.e;if(e==='drum')return;const n=m.n;
  if(this.arpOn()||this.p.mode===1||this.p.mode===2){this.held=this.held.filter(x=>x!==n);const v=this.vs.find(x=>!x.rel&&!x.dead&&!x.kill);if(!v)return;
   if(this.arpOn()){if(!this.held.length)this.rel(v);return;}
   if(this.held.length){if(e==='mgd'){v.tn=Math.min(...this.held);v.sl=true;}else if(v.tn===n){v.tn=this.held[this.held.length-1];v.sl=true;}}else this.rel(v);return;}
  for(const v of this.vs)if(v.n===n&&!v.rel)this.rel(v);}
 handle(m){switch(m.k){case 'on':this.on(m);break;case 'off':this.off(m);break;
  case 'tplay':if(this.song){this.tk=new Trk(this.song);this.tk.on=true;}break;case 'tstop':this.tk=null;break;}}
 process(ins,outs){const o=outs[0];const L=o[0],R=o[1]||o[0];const n=L.length;const inp=ins[0]&&ins[0][0];this.prep();const p=this.p,k=this.k;const t0=currentTime;const R_=(ENG[this.e]||ENG.va)[1];
  let nextT=this.q.length?this.q[0].at:1e9;const arp=this.arpOn();let pk=0;
  for(let i=0;i<n;i++){const ti=t0+i*ISR;
   while(nextT<=ti){this.handle(this.q.shift());nextT=this.q.length?this.q[0].at:1e9;}
   this.lfoTick();
   if(arp&&this.held.length){this.aC+=p.arp*ISR;if(this.aC>=1){this.aC-=1;this.aI++;const v=this.vs.find(x=>!x.rel&&!x.dead&&!x.kill);if(v){const nn=this.held[this.aI%this.held.length];v.cn=v.tn=nn;}}}
   let l=0,r=0;
   for(let j=this.vs.length-1;j>=0;j--){const v=this.vs[j];let s=R_(v,p,k,this);if(v.kill){s*=1-v.kill/96;if(++v.kill>=96)v.dead=true;}if(v.dead){this.vs.splice(j,1);continue;}l+=s*v.pl;r+=s*v.pr;if(v.sd){l+=v.sd;r-=v.sd;v.sd=0;}}
   if(this.e==='inp'&&inp){const x=inp[i]*(p.ig||1);l+=x*0.7071;r+=x*0.7071;}
   if(this.tk){const a=this.tk.run(p.sync>0,p.bpm||120,p.sep??0.6,p.interp>0);l+=a[0]*0.5;r+=a[1]*0.5;}
   L[i]=l;R[i]=r;}
  /* machine post */
  if(this.e==='drum'){const g=this.dg,dr=p.drv||0,lofi=(p.kit|0)===3;for(let i=0;i<n;i++){let a=L[i],b=R[i];if(dr>0){a=th(a*(1+dr*6))/(1+dr);b=th(b*(1+dr*6))/(1+dr);}this.pL.run(a,g,1.4);this.pR.run(b,g,1.4);a=this.pL.lp;b=this.pR.lp;if(lofi){if(++this.hc>=3){this.hc=0;this.hl=Math.round(a*64)/64;this.hr=Math.round(b*64)/64;}a=this.hl;b=this.hr;}L[i]=a;R[i]=b;}}
  if(this.e==='organ'){const vc=p.vc|0,dr=p.drv||0;for(let i=0;i<n;i++){let x=L[i]*1.4142;if(dr>0)x=th(x*(1+dr*5))/(1+dr*0.8);if(vc>0){this.vb[this.vw]=x;this.vph+=6.9*ISR;const dep=[0,0.0003,0.0006,0.001,0.0003,0.0006,0.001][vc]*SR;const d=2+dep*(1+Math.sin(this.vph*6.2832));let rp=this.vw-d;if(rp<0)rp+=2048;const i0=rp|0,fr=rp-i0;const y=this.vb[i0&2047]+(this.vb[(i0+1)&2047]-this.vb[i0&2047])*fr;this.vw=(this.vw+1)&2047;x=vc>=4?(x+y)*0.6:y;}L[i]=R[i]=x*0.7071;}}
  if(this.e==='jn6'){if(!this.jc){this.jc=[new JCh(),new JCh()];this.jcp=0;this.jdx=0;this.jdy=0;this.jhx=0;this.jhy=0;this.jbl=0;}const hp=p.hpf??1,cho=p.cho|0,ha=k.jhA;
   const rt=[0,.513,.863,9.75][cho],lo=cho===3?3.3:1.66,hi=cho===3?3.7:5.35;
   for(let i=0;i<n;i++){let x=L[i]*1.4142;/* 보이스 합(모노). 출력단 커플링(약 10Hz)으로 펄스의 직류 성분을 뺀다 */
    const dc=x-this.jdx+.9987*(this.jdy||0);this.jdx=x;this.jdy=dc;x=dc;
    if(hp===0){this.jbl+=(x-this.jbl)*k.jbA;x+=this.jbl*1.2;}else if(hp>=2){const y=ha*(this.jhy+x-this.jhx);this.jhx=x;this.jhy=y;x=y;}
    if(cho){this.jcp+=rt*ISR;if(this.jcp>=1)this.jcp-=1;const tri=1-4*Math.abs(this.jcp-.5),m=cho===3?Math.sin(this.jcp*6.2832):tri;const mid=(lo+hi)/2,dep=(hi-lo)/2;
     const a=this.jc[0].run(x,mid+dep*m),b=this.jc[1].run(x,mid+(cho===3?1:-1)*dep*m);L[i]=(x+a)*.5;R[i]=(x+b)*.5;}else{L[i]=R[i]=x*.7071;}}}
  {const H=HOOK[this.e];if(H&&H.post)H.post(this,p,k,L,R,n);}
  if(this.e==='dx7'){/* 출력단 커플링 콘덴서: 피드백·비대칭 변조로 생기는 직류를 뺀다 */for(let i=0;i<n;i++){const x=L[i],y=R[i];this.dxl=x-(this.dxlx||0)+.9987*(this.dxl||0);this.dxlx=x;this.dxr=y-(this.dxrx||0)+.9987*(this.dxr||0);this.dxrx=y;L[i]=this.dxl;R[i]=this.dxr;}}
  const vol=p.vol??0.8;for(let i=0;i<n;i++){L[i]*=vol;R[i]*=vol;const a=Math.abs(L[i])+Math.abs(R[i]);if(a>pk)pk=a;}
  this.meter=Math.max(pk*0.5,this.meter*0.9);if(++this.mc%12===0)this.port.postMessage({t:'m',v:this.meter,nv:this.vs.length});
  return true;}}
registerProcessor('synth',SynthP);

/* ===================== FX PROCESSOR ===================== */
class Del{constructor(n){this.b=new Float32Array(n);this.n=n;this.w=0;}push(x){this.b[this.w]=x;this.w=(this.w+1)%this.n;}
 rd(d){let r=this.w-1-d;while(r<0)r+=this.n;const i=r|0,f=r-i;const a=this.b[i%this.n],b=this.b[(i+1)%this.n];return a+(b-a)*f;}}
class Fol{constructor(a,r){this.v=0;this.set(a,r);}set(a,r){this.a=1-Math.exp(-1/(Math.max(1e-4,a)*SR));this.r=1-Math.exp(-1/(Math.max(1e-4,r)*SR));}run(x){x=Math.abs(x);this.v+=(x-this.v)*(x>this.v?this.a:this.r);return this.v;}}
const db2=d=>Math.pow(10,d/20);
class PShift{constructor(){this.l=new Del(SR*0.25|0);this.r=new Del(SR*0.25|0);this.ph=0;}
 run(a,b,ratio,W){this.l.push(a);this.r.push(b);this.ph+=(1-ratio)/W;this.ph-=Math.floor(this.ph);const p1=this.ph,p2=(p1+0.5)%1;const g1=Math.sin(Math.PI*p1),g2=Math.sin(Math.PI*p2);
  return[this.l.rd(p1*W)*g1+this.l.rd(p2*W)*g2,this.r.rd(p1*W)*g1+this.r.rd(p2*W)*g2];}}
class Hil{constructor(){this.c1=[0.6923878,0.9360654322959,0.9882295226860,0.9987488452737];this.c2=[0.4021921162426,0.8561710882420,0.9722909545651,0.9952884791278];this.s1=new Float64Array(16);this.s2=new Float64Array(16);this.d=0;}
 ap(c,s,x){for(let i=0;i<4;i++){const j=i*4;const y=c[i]*c[i]*(x+s[j+3])-s[j+1];s[j+1]=s[j];s[j]=x;s[j+3]=s[j+2];s[j+2]=y;x=y;}return x;}
 run(x){const a=this.ap(this.c1,this.s1,x);const re=this.d;this.d=a;const im=this.ap(this.c2,this.s2,x);return[re,im];}}
const STEPP=[[1,0,0,0,1,0,0,0,1,0,0,0,1,0,0,0],[1,0,1,0,1,0,1,0,1,0,1,0,1,0,1,0],[1,1,0,1,1,0,1,1,0,1,1,0,1,0,1,0],[1,.8,.6,.4,1,.8,.6,.4,1,.8,.6,.4,1,.8,.6,.4],[0,.2,.4,.6,.8,1,.8,.6,.4,.2,0,.2,.4,.6,.8,1],[1,0,0,1,0,0,1,0,0,1,0,0,1,0,1,0],[1,1,1,0,1,1,0,1,1,1,1,0,1,0,1,1],[.3,1,.3,.6,.3,1,.3,.6,.3,1,.3,.6,.3,1,.6,1]];
const FXM={
 crush:class{constructor(){this.p={bits:8,down:4,mix:1,drv:0};this.c=0;this.hl=0;this.hr=0;}run(iL,iR,L,R,n){const p=this.p,q=Math.pow(2,p.bits-1),m=p.mix,g=1+p.drv*8;for(let i=0;i<n;i++){this.c+=1;if(this.c>=p.down){this.c-=p.down;this.hl=Math.round(th(iL[i]*g)*q)/q;this.hr=Math.round(th(iR[i]*g)*q)/q;}L[i]=iL[i]*(1-m)+this.hl*m;R[i]=iR[i]*(1-m)+this.hr*m;}}},
 gate:class{constructor(){this.p={th:-40,rng:-80,at:0.001,ho:0.05,rl:0.12,ratio:0};this.f=new Fol(0.0005,0.03);this.g=1;this.h=0;}run(iL,iR,L,R,n){const p=this.p,thr=db2(p.th),rg=db2(p.rng),ka=1-Math.exp(-1/(p.at*SR)),kr=1-Math.exp(-1/(p.rl*SR));
  for(let i=0;i<n;i++){const e=this.f.run(Math.max(Math.abs(iL[i]),Math.abs(iR[i])));let tg;if(p.ratio>1){const ed=20*Math.log10(e+1e-9);tg=ed<p.th?Math.max(rg,db2((ed-p.th)*(p.ratio-1))):1;}else{if(e>thr){this.h=p.ho*SR;tg=1;}else if(this.h>0){this.h--;tg=1;}else tg=rg;}
   this.g+=(tg-this.g)*(tg>this.g?ka:kr);L[i]=iL[i]*this.g;R[i]=iR[i]*this.g;}}},
 envr:class{constructor(){this.p={atk:0,sus:0,out:0};this.f1=new Fol(0.0005,0.05);this.f2=new Fol(0.03,0.25);}run(iL,iR,L,R,n){const p=this.p,o=db2(p.out);for(let i=0;i<n;i++){const x=Math.max(Math.abs(iL[i]),Math.abs(iR[i]));const a=this.f1.run(x),b=this.f2.run(x);const t=(a-b)/(a+b+1e-6);const gd=t>0?p.atk*24*t:-p.sus*12*t;const g=db2(cl(gd,-30,24))*o;L[i]=iL[i]*g;R[i]=iR[i]*g;}}},
 pshift:class{constructor(){this.p={semi:0,cents:0,grain:1,mix:1,form:0};this.s=new PShift();}run(iL,iR,L,R,n){const p=this.p,ra=Math.pow(2,(p.semi+p.cents/100)/12),W=[0.025,0.05,0.1][p.grain|0]*SR,m=p.mix;for(let i=0;i<n;i++){const o=this.s.run(iL[i],iR[i],ra,W);L[i]=iL[i]*(1-m)+o[0]*m;R[i]=iR[i]*(1-m)+o[1]*m;}}},
 fshift:class{constructor(){this.p={f:100,mix:1,fb:0,dt:0};this.h1=new Hil();this.h2=new Hil();this.ph=0;this.dl=new Del(SR*2|0);this.dr=new Del(SR*2|0);this.ol=0;this.or=0;}run(iL,iR,L,R,n){const p=this.p,m=p.mix;for(let i=0;i<n;i++){this.ph+=p.f*ISR;this.ph-=Math.floor(this.ph);const c=sn(this.ph+0.25),s=sn(this.ph);
  let xl=iL[i]+this.ol*p.fb,xr=iR[i]+this.or*p.fb;const a=this.h1.run(xl),b=this.h2.run(xr);let yl=a[0]*c-a[1]*s,yr=b[0]*c-b[1]*s;if(p.dt>0){this.dl.push(yl);this.dr.push(yr);yl=this.dl.rd(p.dt*SR);yr=this.dr.rd(p.dt*SR*1.07);}this.ol=th(yl);this.or=th(yr);L[i]=iL[i]*(1-m)+yl*m;R[i]=iR[i]*(1-m)+yr*m;}}},
 sub:class{constructor(){this.p={amt:0.6,freq:120,oct:0,mix:1};this.lp1=0;this.lp2=0;this.st=1;this.st2=1;this.pv=0;this.f=new Fol(0.005,0.08);this.o1=0;this.o2=0;}run(iL,iR,L,R,n){const p=this.p,a=1-Math.exp(-2*Math.PI*p.freq*ISR),b=1-Math.exp(-2*Math.PI*90*ISR);
  for(let i=0;i<n;i++){const x=(iL[i]+iR[i])*0.5;this.lp1+=(x-this.lp1)*a;this.lp2+=(this.lp1-this.lp2)*a;const y=this.lp2;if(this.pv<=0&&y>0){this.st=-this.st;if(this.st>0)this.st2=-this.st2;}this.pv=y;const e=this.f.run(y);const sq=(p.oct>0?this.st2:this.st)*e;this.o1+=(sq-this.o1)*b;this.o2+=(this.o1-this.o2)*b;const s=this.o2*p.amt*3;L[i]=iL[i]+s;R[i]=iR[i]+s;}}},
 bbreak:class{constructor(){this.p={pat:1,sl:16,mix:1,bpm:120};this.N=SR*8|0;this.bl=new Float32Array(this.N);this.br=new Float32Array(this.N);this.cl=new Float32Array(this.N);this.cr=new Float32Array(this.N);this.c=0;this.perm=[];this.np(16);}
  msg(m){if(m.t==='sync')this.c=0;}
  np(s){this.perm=[...Array(s).keys()];for(let i=s-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[this.perm[i],this.perm[j]]=[this.perm[j],this.perm[i]];}this.rnd=[...Array(s)].map(()=>Math.random());}
  run(iL,iR,L,R,n){const p=this.p,bar=Math.min(this.N-1,Math.floor(SR*240/p.bpm)),S=p.sl>12?16:8,sl=bar/S,m=p.mix,pt=p.pat|0;
   for(let i=0;i<n;i++){const c=this.c;this.cl[c]=iL[i];this.cr[c]=iR[i];const s=Math.floor(c/sl),off=c-s*sl;let src=s,o=off,rev=false,mute=false,half=false;
    switch(pt){case 1:src=s-(s%4)+(s%4>1?2:0);o=off%(sl/2);break;case 2:rev=s%2===1;break;case 3:src=this.perm[s%S];break;case 4:half=true;break;case 5:mute=s%2===1;break;case 6:if(this.rnd[s%S]<0.3){src=s-1<0?0:s-1;}rev=this.rnd[s%S]>0.75;break;}
    let rl,rr;if(pt===0||pt===5){rl=iL[i];rr=iR[i];}else{let idx=half?Math.floor(src*sl+off*0.5):Math.floor(src*sl+(rev?sl-1-o:o));idx=cl(idx,0,bar-1);rl=this.bl[idx];rr=this.br[idx];}
    const g=Math.min(1,off/64,(sl-off)/64);const wl=mute?0:rl*g,wr=mute?0:rr*g;L[i]=iL[i]*(1-m)+wl*m;R[i]=iR[i]*(1-m)+wr*m;
    this.c++;if(this.c>=bar){this.c=0;const t1=this.bl,t2=this.br;this.bl=this.cl;this.br=this.cr;this.cl=t1;this.cr=t2;this.np(S);}}}},
 step:class{constructor(){this.p={pat:0,rate:1,vdep:1,cdep:0,pdep:0,cut:3000,sm:0.2,bpm:120,res:0.3};this.c=0;this.g=1;this.fl=new SVF();this.fr=new SVF();}msg(m){if(m.t==='sync')this.c=0;}
  run(iL,iR,L,R,n){const p=this.p,sl=SR*60/p.bpm/[2,4,8][p.rate|0],P=STEPP[p.pat|0],k=1-Math.exp(-1/(Math.max(0.001,p.sm*sl*ISR*0.5)*SR));
   for(let i=0;i<n;i++){const st=Math.floor(this.c/sl)%16;this.c++;if(this.c>=sl*16)this.c=0;const val=P[st];this.g+=(val-this.g)*k;const gn=1-p.vdep*(1-this.g);let a=iL[i]*gn,b=iR[i]*gn;
    if(p.cdep>0){const g=gtan(p.cut*Math.pow(2,p.cdep*(this.g-0.5)*6));const kk=2-2*p.res*0.95;this.fl.run(a,g,kk);this.fr.run(b,g,kk);a=this.fl.lp;b=this.fr.lp;}
    if(p.pdep>0){const pn=p.pdep*(this.g*2-1);a*=1-Math.max(0,pn);b*=1+Math.min(0,pn);}L[i]=a;R[i]=b;}}},
 fdn:class{constructor(){this.p={size:0.5,decay:2.5,damp:0.4,pre:0.01,diff:0.7,mod:0.2,mix:0.3,lite:0,freeze:0,er:0.2,lo:1,wid:1};const sc=SR/44100*2;this.lens=[1557,1617,1491,1422,1277,1356,1188,1116];this.L=this.lens.map(l=>new Del(Math.ceil(l*sc)+64));this.lp=new Float64Array(8);
  this.ap=[225,556,441,341].map(l=>({d:new Del(Math.ceil(l*sc)+4),l}));this.pd=new Del(SR|0);this.ph=0;this.lo=new Float64Array(8);this.o=new Float64Array(8);}
  run(iL,iR,L,R,n){const p=this.p,sc=(0.35+p.size*1.65)*SR/44100,N=p.lite>0?4:8,m=p.mix,damp=cl(p.damp,0,0.98),g=[],dl=[];
   for(let j=0;j<N;j++){dl[j]=this.lens[j]*sc;g[j]=p.freeze>0?1:Math.pow(10,-3*dl[j]/(SR*Math.max(0.1,p.decay)));}
   const dg=p.diff*0.7,er=[0.007,0.013,0.019,0.029,0.037];
   for(let i=0;i<n;i++){const x=p.freeze>0?0:(iL[i]+iR[i])*0.5;this.pd.push(x);let u=this.pd.rd(Math.max(0,p.pre*SR));
    for(const a of this.ap){const dd=a.l*sc*0.5;const z=a.d.rd(dd);const w=u+z*dg;a.d.push(w);u=z-w*dg;}
    this.ph+=0.7*ISR;const md=p.mod*12;let sum=0;for(let j=0;j<N;j++){const mod=j<2?Math.sin((this.ph+j*0.25)*6.2832)*md:0;this.o[j]=this.L[j].rd(dl[j]+mod);sum+=this.o[j];}
    const hs=sum*2/N;let ol=0,or=0;for(let j=0;j<N;j++){let y=this.o[j]-hs;this.lp[j]=y*(1-damp)+this.lp[j]*damp;y=this.lp[j];this.lo[j]+=(y-this.lo[j])*0.01;y=y+(p.lo-1)*this.lo[j]*0.5;this.L[j].push(u+y*g[j]);if(j&1)or+=this.o[j];else ol+=this.o[j];}
    let el=0,erv=0;if(p.er>0){for(let q=0;q<5;q++){const v=this.pd.rd(er[q]*SR*sc*0.8+p.pre*SR);if(q&1)erv+=v;else el+=v;}el*=p.er*0.4;erv*=p.er*0.4;}
    ol=ol*0.35+el;or=or*0.35+erv;const md2=(ol+or)*0.5,sd=(ol-or)*0.5*p.wid;ol=md2+sd;or=md2-sd;L[i]=iL[i]*(1-m)+ol*m;R[i]=iR[i]*(1-m)+or*m;}}},
 groove:class{constructor(){this.p={sw:0.3,grid:1,bpm:120};this.dl=new Del(SR|0);this.dr=new Del(SR|0);this.c=0;}msg(m){if(m.t==='sync')this.c=0;}
  run(iL,iR,L,R,n){const p=this.p,u=SR*60/p.bpm/(p.grid>0?4:2),d=p.sw*u*0.5;for(let i=0;i<n;i++){this.dl.push(iL[i]);this.dr.push(iR[i]);const t=this.c%(2*u);this.c++;let dd;if(t<u+d)dd=t*d/(u+d);else dd=d*(2*u-t)/(u-d+1e-9);L[i]=this.dl.rd(dd);R[i]=this.dr.rd(dd);}}},
 pcorr:class{constructor(){this.p={root:0,scale:2741,speed:0.5,mix:1,det:0};this.ab=new Float32Array(1024);this.aw=0;this.ds=0;this.cnt=0;this.ratio=1;this.tr=1;this.s=new PShift();this.lp=0;this.f0=0;}
  detect(){const W=512,b=this.ab,st=this.aw;const get=i=>b[(st-W*2+i+2048)&1023];const fs=SR/4;let best=-1;const d=new Float64Array(401);let run=0;d[0]=1;
   for(let tau=1;tau<=400;tau++){let s=0;for(let i=0;i<W;i++){const x=get(i)-get(i+tau);s+=x*x;}run+=s;d[tau]=s*tau/(run||1);if(tau>=12&&d[tau]<0.15&&best<0){best=tau;}}
   if(best<0){this.tr=1;this.f0=0;return;}let t=best;while(t<400&&d[t+1]<d[t])t++;const f=fs/t;this.f0=f;const mid=69+12*Math.log2(f/440);let bn=Math.round(mid),bd=99;for(let o=-6;o<=6;o++){const nn=Math.round(mid)+o;if((this.p.scale>>(((nn-this.p.root)%12+12)%12))&1){const dd=Math.abs(nn-mid);if(dd<bd){bd=dd;bn=nn;}}}this.tr=Math.pow(2,(bn-mid)/12);}
  run(iL,iR,L,R,n){const p=this.p,m=p.mix,k=1-Math.exp(-1/((0.005+p.speed*0.2)*SR));for(let i=0;i<n;i++){const x=(iL[i]+iR[i])*0.5;this.lp+=(x-this.lp)*0.3;if(++this.ds>=4){this.ds=0;this.ab[this.aw]=this.lp;this.aw=(this.aw+1)&1023;if(++this.cnt>=256){this.cnt=0;this.detect();}}
   this.ratio+=(this.tr-this.ratio)*k;const o=this.s.run(iL[i],iR[i],this.ratio,0.03*SR);L[i]=iL[i]*(1-m)+o[0]*m;R[i]=iR[i]*(1-m)+o[1]*m;}
   if(++this.pc%40===0&&this.port)this.port.postMessage({t:'pc',f:this.f0,r:this.ratio});}},
 sgate:class{constructor(){this.p={f:3000,q:1,th:-40,rng:-30,rest:0,mode:0};this.sl=new SVF();this.sr=new SVF();this.f=new Fol(0.002,0.06);this.g=1;}run(iL,iR,L,R,n){const p=this.p,g=gtan(p.f),k=2/Math.max(0.2,p.q),thr=db2(p.th),rg=db2(p.rng),rs=db2(p.rest);
  for(let i=0;i<n;i++){this.sl.run(iL[i],g,k);this.sr.run(iR[i],g,k);const bl=p.mode>0?this.sl.hp:this.sl.bp,br=p.mode>0?this.sr.hp:this.sr.bp;const e=this.f.run(Math.max(Math.abs(bl),Math.abs(br)));const tg=e>thr?1:rg;this.g+=(tg-this.g)*0.002;
   L[i]=(iL[i]-bl)*rs+bl*this.g;R[i]=(iR[i]-br)*rs+br*this.g;}}},
 remix:class{constructor(){this.p={filt:0,res:0.3,rep:0,gate:0,gdep:1,crush:0,bpm:120,wob:0};this.N=SR*2|0;this.bl=new Float32Array(this.N);this.br=new Float32Array(this.N);this.w=0;this.ls=-1;this.lc=0;this.prep=0;this.fl=new SVF();this.fr=new SVF();this.gc=0;this.hc=0;this.hl=0;this.hr=0;this.wph=0;}
  run(iL,iR,L,R,n){const p=this.p,beat=SR*60/p.bpm;for(let i=0;i<n;i++){this.bl[this.w]=iL[i];this.br[this.w]=iR[i];let a=iL[i],b=iR[i];
   const rp=p.rep|0;if(rp!==this.prep){this.prep=rp;this.ls=rp?this.w:-1;this.lc=0;}if(rp>0){const Ln=Math.max(64,Math.floor(beat/[1,1,2,4,8][rp]));const idx=(this.ls-Ln+this.lc%Ln+this.N)%this.N;this.lc++;a=this.bl[idx];b=this.br[idx];}
   this.w=(this.w+1)%this.N;
   if(p.gate>0){const gl=beat/[1,1,2,4,8][p.gate|0];this.gc++;const on=(this.gc%gl)<gl*0.5;const g=on?1:1-p.gdep;a*=g;b*=g;}
   let fv=p.filt;if(p.wob>0){this.wph+=(p.bpm/60)*2*ISR;fv=cl(fv+Math.sin(this.wph*6.2832)*p.wob*0.6,-1,1);}
   if(Math.abs(fv)>0.02){const hp=fv<0;const fc=hp?20*Math.pow(400,-fv):18000*Math.pow(0.012,fv);const g=gtan(fc),k=2-2*p.res*0.95;this.fl.run(a,g,k);this.fr.run(b,g,k);a=hp?this.fl.hp:this.fl.lp;b=hp?this.fr.hp:this.fr.lp;}
   if(p.crush>0){const dn=1+p.crush*30;if(++this.hc>=dn){this.hc=0;this.hl=a;this.hr=b;}a=this.hl;b=this.hr;}L[i]=a;R[i]=b;}}},
 cap:class{constructor(){this.p={};this.on=false;this.buf=[];this.n=0;this.max=SR*30;this.pk=0;this.pc=0;}msg(m,port){if(m.t==='cap'){if(m.on){this.on=true;this.buf=[];this.n=0;this.max=(m.max||30)*SR;}else{this.on=false;const o=new Float32Array(this.n);let off=0;for(const c of this.buf){o.set(c,off);off+=c.length;}this.port.postMessage({t:'cap',d:o,id:m.id},[o.buffer]);this.buf=[];}}}
  run(iL,iR,L,R,n){let pk=0;for(let i=0;i<n;i++){L[i]=iL[i];R[i]=iR[i];const a=Math.abs(iL[i]);if(a>pk)pk=a;}if(this.on&&this.n<this.max){const c=new Float32Array(n);for(let i=0;i<n;i++)c[i]=(iL[i]+iR[i])*0.5;this.buf.push(c);this.n+=n;}
   this.pk=Math.max(pk,this.pk*0.9);if(++this.pc%10===0&&this.port)this.port.postMessage({t:'lvl',v:this.pk});}},
};
class FxP extends AudioWorkletProcessor{constructor(o){super();const m=(o.processorOptions||{}).mode;const C=FXM[m]||FXM.crush;this.d=new C();this.d.port=this.port;this.d.pc=0;
  this.port.onmessage=e=>{const d=e.data;if(d.t==='p')this.d.p[d.k]=d.v;else if(d.t==='ps')Object.assign(this.d.p,d.p);else if(this.d.msg)this.d.msg(d,this.port);};}
 process(ins,outs){const i=ins[0],o=outs[0];const L=o[0],R=o[1]||o[0];const n=L.length;const iL=(i&&i[0])||ZERO,iR=(i&&i[1])||iL;this.d.run(iL,iR,L,R,n);return true;}}
registerProcessor('fxp',FxP);

/* ===================== 드럼 머신 공통 부품 =====================
   기계별 엔진(tr808, tr909, cr78, sdsv)이 같이 쓰는 회로 단위와 패드 처리.
   패드 16개는 36번 노트부터, 역할 순서(킥, 붐, 스네어, 림, 클랩, 닫힌 햇, 열린 햇, 라이드, 톰 셋, 벨, 클라베, 셰이커, 콩가, 잽)를 유지한다.
   기계에 없는 소리의 패드는 비워 둔다(소리를 지어내지 않는다). */
/* 2극 공진기(브리지드-T 등 "울리는" 회로의 소신호 근사): 입력 x, 주파수 f, 감쇠 t60(-60dB까지 초) */
class DKRes{constructor(){this.y1=0;this.y2=0;}reset(){this.y1=this.y2=0;}
 run(x,f,t60){const w=2*Math.PI*Math.min(f,SR*.45)*ISR,r=Math.exp(-6.9078/(Math.max(.001,t60)*SR));const y=x*Math.sin(w)+2*r*Math.cos(w)*this.y1-r*r*this.y2;this.y2=this.y1;this.y1=y;return y;}}
/* TPT 상태 변수 필터(저역·대역·고역 동시) */
class DKSvf{constructor(){this.a=0;this.b=0;this.lp=0;this.bp=0;this.hp=0;}
 run(x,f,q){const g=Math.tan(Math.PI*Math.min(f,SR*.45)*ISR),k=1/Math.max(.05,q);const v1=(this.a+g*(x-this.b))/(1+g*(g+k));const v2=this.b+g*v1;this.a=2*v1-this.a;this.b=2*v2-this.b;this.lp=v2;this.bp=v1;this.hp=x-k*v1-v2;return v2;}}
/* 1극 저역·고역 */
class DKOne{constructor(){this.z=0;this.x1=0;}lp(x,f){const a=1-Math.exp(-2*Math.PI*f*ISR);this.z+=(x-this.z)*a;return this.z;}hp(x,f){const a=Math.exp(-2*Math.PI*f*ISR);const y=a*(this.z+x-this.x1);this.x1=x;this.z=y;return y;}}
/* 핑크 잡음(Paul Kellet) */
class DKPink{constructor(){this.b=new Float64Array(7);}run(){const w=Math.random()*2-1,b=this.b;b[0]=.99886*b[0]+w*.0555179;b[1]=.99332*b[1]+w*.0750759;b[2]=.969*b[2]+w*.153852;b[3]=.8665*b[3]+w*.3104856;b[4]=.55*b[4]+w*.5329522;b[5]=-.7616*b[5]-w*.016898;const o=b[0]+b[1]+b[2]+b[3]+b[4]+b[5]+b[6]+w*.5362;b[6]=w*.115926;return o*.11;}}
/* 사각파 발진기 묶음(금속음) */
class DKSq{constructor(fs){this.f=fs;this.p=new Float64Array(fs.length).map(()=>Math.random());}
 run(m){let s=0;const n=this.f.length;for(let j=0;j<n;j++){this.p[j]+=this.f[j]*m*ISR;if(this.p[j]>=1)this.p[j]-=1;s+=this.p[j]<.5?1:-1;}return s/n;}}
const dkE=(ts,t60)=>Math.exp(-6.9078*ts/Math.max(1e-4,t60));/* 지수 감쇠, t60 초 */
const dkPan=(v,pn)=>{v.pl=Math.cos((pn+1)*Math.PI/4);v.pr=Math.sin((pn+1)*Math.PI/4);};
/* 기계 등록: K = {name, pads:[패드별 {id, init(v,p,S), run(v,p,S,ts) -> 표본, choke:'그룹'(선택), open:true(초크 대상)}], gain}
   패드가 null이면 그 노트는 소리가 없다 */
const DKITS={};
function dkRegister(e,K){DKITS[e]=K;
 const init=(v,p,S)=>{const pad=((v.n-36)%16+16)%16,P=K.pads[pad];if(!P){v.dead=true;return;}v.pad=pad;v.P=P;v.t=0;v.S=S;v.pk=0;
  v.acc=v.ac?1:0;v.g=1;dkPan(v,0);if(P.init)P.init(v,p,S);
  /* 초크: 같은 그룹의 '열린' 소리를 끊는다(예: 닫힌 햇이 열린 햇을) */
  if(P.choke){S.dkCh=S.dkCh||{};const o=S.dkCh[P.choke];if(o&&!o.dead&&o!==v&&o.P.open)o.kill=1;S.dkCh[P.choke]=v;}};
 const run=(v,p,k,S)=>{const ts=v.t++*ISR;let s=v.P.run(v,p,S,ts)*v.g*(K.gain||.5);
  v.pk=Math.max(Math.abs(s),v.pk*.9995);if(ts>.03&&v.pk<1e-4)v.dead=true;if(ts>10)v.dead=true;return s;};
 Object.assign(ENG,{[e]:[init,run,()=>{},null]});POLY[e]=24;}

/* ===================== 드럼 머신 (회로 재현): drm =====================
   기계: 0 TR-808, 1 TR-909, 2 CR-78, 3 Simmons SDS-V. 패드 16개(36번 노트부터)를 기계마다 실제 악기에 대응시킨다.
   기준 자료
   - TR-808: Roland TR-808 서비스 노트(브리지드-T 공진기로 만든 BD·SD·톰·콩가·림·클라베, 사각파 발진기 6개의 금속음),
     K. Werner, J. Abel, J. Smith "A Physically-Informed, Circuit-Bendable, Digital Model of the Roland TR-808 Bass Drum Circuit"(DAFx-14),
     K. Werner "The TR-808 Cymbal: a Physically-Informed, Circuit-Bendable, Digital Model"(ICMC 2014)
   - TR-909: 서비스 노트(BD·SD·톰은 아날로그 VCO와 피치 엔벨로프, 림·클랩은 808 방식, 하이햇·심벌은 6비트 PCM)
   - CR-78: 서비스 노트(공진기와 노이즈 회로), SDS-V: 사용 설명서(VCO 피치 벤드 + 노이즈 필터 믹스)
   근사: 공진기의 정확한 부품값 대신 알려진 공진 주파수·감쇠 시간을 쓴다. 909 하이햇·심벌의 원래 샘플은 없으므로 금속성 합성음을 6비트로 줄여 흉내 낸다.
   CR-78과 SDS-V는 공개 회로 해석이 적어 소리 구조만 따른 근사다 */
/* 브리지드-T를 2극 공진기로: 트리거 펄스가 들어오면 감쇠 사인으로 울린다. f, 감쇠 시간(초, -60dB) */
class DRes{constructor(){this.y1=0;this.y2=0;}
 run(x,f,t60){const w=2*Math.PI*Math.min(f,SR*.45)*ISR,r=Math.exp(-6.9078/(Math.max(.002,t60)*SR));const y=x*Math.sin(w)+2*r*Math.cos(w)*this.y1-r*r*this.y2;this.y2=this.y1;this.y1=y;return y;}}
const DM808=[205.3,304.4,369.6,522.7,540,800];/* 808 금속음 발진기 6개(서비스 노트) */
function drmMet(v,f){let m=0;for(let j=0;j<6;j++){v.mp[j]+=DM808[j]*f*ISR;if(v.mp[j]>=1)v.mp[j]-=1;m+=v.mp[j]<.5?1:-1;}return m/6;}
const DRMN=[['bass drum','bd long','snare','rim shot','hand clap','closed hat','open hat','cymbal','low tom','mid tom','hi tom','cowbell','claves','maracas','hi conga','low conga'],
 ['bass drum','bd long','snare','rim shot','hand clap','closed hat','open hat','ride','low tom','mid tom','hi tom','crash','rim 2','clap 2','tom l 2','tom h 2'],
 ['bass drum','bd long','snare','rim shot','guiro','closed hat','open hat','cymbal','low bongo','hi bongo','conga','cowbell','tambourine','maracas','metal beat','accent bd'],
 ['bass drum','bd deep','snare','rim','clap','closed hat','open hat','cymbal','tom 1','tom 2','tom 3','tom 4','zap','snare 2','tom 5','sweep']];
function drmI(v,p,S){const pad=((v.n-36)%16+16)%16,mc=p.kit|0;v.pad=pad;v.mc=mc;v.t=0;v.S=S;
 v.tn=Math.pow(2,((p.tune||0)+(p['t'+pad]||0))/12);v.dc=(p.dec??1)*(p['d'+pad]??1);v.g=v.vel*(v.ac?1+(p.acc??.5):1)*(p['l'+pad]??1);
 const pn=p['n'+pad]||0;v.pl=Math.cos((pn+1)*Math.PI/4);v.pr=Math.sin((pn+1)*Math.PI/4);
 v.quiet=0;v.r1=new DRes();v.r2=new DRes();v.r3=new DRes();v.f1=new SVF();v.f2=new SVF();v.f3=new SVF();v.mp=new Float64Array(6).map(()=>Math.random());v.ph=0;v.ph2=0;v.e=1;v.e2=1;v.q=0;v.qc=0;
 /* 하이햇 초크: 닫힌 햇이 열린 햇을 끊는다(808·909·CR-78 공통 회로) */
 if(pad===5&&S.drmOH&&!S.drmOH.dead)S.drmOH.kill=1;if(pad===6)S.drmOH=v;}
function drmRel(v){}
function drmR(v,p,k,S){const t=v.t++,ts=t*ISR,mc=v.mc,pad=v.pad,tn=v.tn,dc=v.dc;let s=0;const nz=Math.random()*2-1;const imp=t===0?1:0;/* 트리거: 단일 표본 임펄스(공진기 진폭이 곧 레벨) */
 const E=(t60)=>Math.exp(-6.9078*ts/(t60*dc));/* 감쇠 값은 -60dB까지 걸리는 시간(초) */
 if(mc===0){/* ---- TR-808 ---- */
  switch(pad){
  case 0:case 1:{/* BD: 공진 약 56Hz, 시작 직후 피치가 조금 높았다가 내려온다(Werner). 톤은 뒤 저역 통과, 높은 레벨에서 둥근 클리핑 */
   const f=(pad?49:56)*tn*(1+.07*Math.exp(-ts/.012));s=v.r1.run(imp,f,(pad?2.2:.8)*dc);v.f1.run(s,gtan(p.tone?200+p.tone*4800:2600),1.4);s=th(v.f1.lp*1.6)*.9;break;}
  case 2:{/* SD: 공진기 약 238Hz·476Hz(톤 노브가 비율), 노이즈는 고역 통과 후 스내피 엔벨로프 */
   const a=v.r1.run(imp,238*tn,.16*dc),b=v.r2.run(imp,476*tn,.1*dc);v.f1.run(nz,gtan(1800),1);const sn_=v.f1.hp*E(.25)*(p.snp??.6);s=a*.6+b*.35+sn_*.9;break;}
  case 3:{/* RS: 455Hz·1667Hz 공진을 섞어 클리퍼와 고역 통과에 */
   const a=v.r1.run(imp,455*tn,.02*dc),b=v.r2.run(imp,1667*tn,.02*dc);v.f1.run(th((a+b)*3),gtan(900),1);s=v.f1.hp*.8;break;}
  case 4:{/* CP: 노이즈 → 대역 통과 약 1kHz, 톱니 모양 엔벨로프 세 번(약 10ms 간격) 뒤 잔향 꼬리 */
   const b=ts<.03?Math.exp(-((ts%.0105)/.0032)):0,tail=ts>.02?.75*Math.exp(-(ts-.02)/(.11*dc)):0;v.f1.run(nz,gtan(1000*tn),.55);s=v.f1.bp*Math.max(b,tail)*2.2;if(ts>.05&&tail<1e-4)v.dead=true;break;}
  case 5:case 6:case 7:{/* 햇·심벌: 사각파 6개 합 → 대역 통과 3.44kHz → 고역 통과 7.1kHz(햇). 심벌은 저·중·고 세 갈래(Werner) */
   const m=drmMet(v,tn);v.f1.run(m,gtan(3440),1.3);if(pad<7){v.f2.run(v.f1.bp,gtan(7100),1.2);s=v.f2.hp*E(pad===5?.09:.7)*3;}
   else{v.f2.run(m,gtan(7100),1.2);v.f3.run(v.f1.bp,gtan(3440),1);const lo=v.f3.bp*E(2.2),hi=v.f2.hp*E(1)*(1+(p.tone||0));s=(lo*.9+hi*1.6)*1.6;}break;}
  case 8:case 9:case 10:{/* 톰: 브리지드-T, 엔벨로프로 피치가 조금 내려오고 핑크 계열 노이즈가 조금 섞인다 */
   const f=[85,125,175][pad-8]*tn*(1+.12*Math.exp(-ts/.02));s=v.r1.run(imp,f,.38*dc);v.f1.run(nz,gtan(800),1);s+=v.f1.lp*E(.2)*.12;break;}
  case 11:{/* CB: 540Hz·800Hz 사각파 → 대역 통과, 두 단계 감쇠 */
   v.ph=(v.ph+540*tn*ISR)%1;v.ph2=(v.ph2+800*tn*ISR)%1;const x=((v.ph<.5?1:-1)+(v.ph2<.5?1:-1))*.5;v.f1.run(x,gtan(1200*tn),.9);s=v.f1.bp*(ts<.008?1:.35+.65*Math.exp(-(ts-.008)/.004))*E(.6)*1.6;break;}
  case 12:s=v.r1.run(imp,2500*tn,.03*dc);break;/* CL: 2.5kHz 공진 */
  case 13:{v.f1.run(nz,gtan(5000),1);s=v.f1.hp*(ts<.002?ts/.002:E(.12))*.9;break;}/* MA: 고역 통과 노이즈 짧게 */
  case 14:case 15:s=v.r1.run(imp,(pad===14?370:250)*tn,.18*dc);break;/* 콩가: 공진 짧게, 노이즈 없음 */
  }}
 else if(mc===1){/* ---- TR-909 ---- */
  switch(pad){
  case 0:case 1:{/* BD: VCO 피치 엔벨로프(약 30ms에 200Hz대에서 50Hz대로), 정형된 삼각→사인, 어택 클릭(펄스+노이즈) */
   const f=(pad?45:52)*tn*(1+3.2*Math.exp(-ts/.028));v.ph=(v.ph+f*ISR)%1;const tri=1-4*Math.abs(v.ph-.5);s=Math.sin(tri*1.5708)*E(pad?1.6:.7);
   if(ts<.004)s+=(nz*.5+(ts<.0007?1:0))*(1-ts/.004)*(p.tone??.5);s=th(s*1.3);break;}
  case 2:{/* SD: 삼각 VCO 두 개(약 180·330Hz)에 짧은 피치 벤드, 노이즈는 톤 필터 뒤 스내피 */
   const b=1+.25*Math.exp(-ts/.01);v.ph=(v.ph+180*tn*b*ISR)%1;v.ph2=(v.ph2+330*tn*b*ISR)%1;const o=(1-4*Math.abs(v.ph-.5))*.6+(1-4*Math.abs(v.ph2-.5))*.4;
   v.f1.run(nz,gtan(3000+(p.tone||0)*4000),.8);s=o*E(.3)*.7+v.f1.lp*E(.4)*(p.snp??.6)*.9;break;}
  case 3:case 12:{const a=v.r1.run(imp,(pad===3?470:820)*tn,.02*dc),b=v.r2.run(imp,1700*tn,.018*dc);v.f1.run(th((a+b)*3),gtan(1000),1);s=v.f1.hp*.8;break;}
  case 4:case 13:{const b=ts<.03?Math.exp(-((ts%.0105)/.003)):0,tail=ts>.02?.7*Math.exp(-(ts-.02)/(.13*dc)):0;v.f1.run(nz,gtan((pad===4?1100:1500)*tn),.5);s=v.f1.bp*Math.max(b,tail)*2.2;if(ts>.05&&tail<1e-4)v.dead=true;break;}
  case 5:case 6:case 7:case 11:{/* 하이햇·라이드·크래시: 원래 6비트 PCM. 금속성 합성음을 만들고 6비트로 줄인다(근사) */
   const m=drmMet(v,tn*(pad===7?1.15:pad===11?.9:1.32));v.f1.run(m+nz*(pad===11?.6:.25),gtan(pad===7?5000:7600),1);const env=E(pad===5?.1:pad===6?.9:pad===7?2.5:3);
   if(++v.qc>=2){v.qc=0;v.q=Math.round(v.f1.hp*env*31)/31;}s=v.q*2.4;break;}
  case 8:case 9:case 10:case 14:case 15:{/* 톰: VCO 피치 벤드 + 노이즈 */
   const fb=[90,130,180,70,220][[8,9,10,14,15].indexOf(pad)];const f=fb*tn*(1+.5*Math.exp(-ts/.05));v.ph=(v.ph+f*ISR)%1;const tri=1-4*Math.abs(v.ph-.5);v.f1.run(nz,gtan(f*4),1);s=(Math.sin(tri*1.5708)+v.f1.lp*.25)*E(.8);break;}
  }}
 else if(mc===2){/* ---- CR-78 (근사) ---- */
  switch(pad){
  case 0:case 1:case 15:{const f=(pad===1?55:68)*tn;s=v.r1.run(imp,f,(pad===1?.7:.25)*dc)*(pad===15?1.3:1);break;}
  case 2:{const a=v.r1.run(imp,290*tn,.1*dc);v.f1.run(nz,gtan(2500),1);s=a*.5+v.f1.bp*E(.3)*(p.snp??.6)*1.2;break;}
  case 3:s=v.r1.run(imp,1200*tn,.025*dc)*.9;break;
  case 4:{/* 귀로: 노이즈 펄스 열(약 60ms 동안 15개) */const g=ts<.07?((ts*220)%1<.45?1:0):0;v.f1.run(nz,gtan(2200),2);s=v.f1.bp*g*1.4;if(ts>.08)v.dead=true;break;}
  case 5:case 6:case 7:case 14:{v.f1.run(nz,gtan(pad===14?3000:8000),pad===14?1.5:1);s=(pad===14?v.f1.bp:v.f1.hp)*E(pad===5?.08:pad===6?.6:pad===7?1.8:.35)*1.1;break;}
  case 8:case 9:case 10:s=v.r1.run(imp,[280,420,190][pad-8]*tn,.12*dc);break;
  case 11:{v.ph=(v.ph+800*tn*ISR)%1;v.f1.run(v.ph<.5?1:-1,gtan(1500),1);s=v.f1.bp*E(.35)*1.2;break;}
  case 12:case 13:{v.f1.run(nz,gtan(7000),1);s=v.f1.hp*(ts<.004?ts/.004:E(pad===12?.4:.15));break;}
  }}
 else{/* ---- Simmons SDS-V (근사): VCO 피치 벤드 + 노이즈 필터, 믹스 ---- */
  const tone=[60,50,200,600,0,0,0,0,110,150,200,260,400,230,330,90][pad]*tn;
  if(pad>=4&&pad<=7){v.f1.run(nz,gtan(pad===4?1200:8000),pad===4?.6:1);s=(pad===4?v.f1.bp:v.f1.hp)*E([.4,.1,.7,2][pad-4])*1.3;}
  else{const bend=pad===12?4:pad===15?-.6:1.2;const f=tone*Math.max(.3,1+bend*Math.exp(-ts/(pad===15?.3:.06)));v.ph=(v.ph+f*ISR)%1;v.f1.run(nz,gtan(f*6),1);
   s=(sn(v.ph)*.8+v.f1.lp*(pad===2||pad===13?.8:.25))*E(pad===1?1.6:pad===2?.45:.9);}}
 s*=v.g;v.quiet=Math.max(Math.abs(s),v.quiet*.9995);if(ts>.05&&v.quiet<1e-4)v.dead=true;if(ts>8)v.dead=true;return s*.55;}/* 피크 추적이 -80dB 아래로 내려가면 끝 */
Object.assign(ENG,{drm:[drmI,drmR,drmRel,null]});POLY.drm=24;
/* 드라이브와 출력 톤(기기 전체) */
HOOK.drm={post(S,p,k,L,R,n){const dr=p.drv||0;if(dr<=0)return;for(let i=0;i<n;i++){L[i]=th(L[i]*(1+dr*5))/(1+dr*.8);R[i]=th(R[i]*(1+dr*5))/(1+dr*.8);}}};

/* ===================== 피아노 (물리 모델): pno =====================
   기준: J. Bank, V. Välimäki 외 "Physics-based sound synthesis of the piano"(Helsinki Univ. of Technology, 2000),
   J. Rauhala, V. Välimäki "Tunable dispersion filter design for piano synthesis"(IEEE SPL 2006),
   V. Välimäki 외 "Physical modeling of plucked string instruments..."(손실 필터), A. Chaigne, A. Askenfelt(해머 접촉 시간)
   - 현: 단일 지연 고리(지연선 + Thiran 분수 지연 + 1차 올패스 M단 분산 필터 + 1극 손실 필터)
   - 인하모닉: f_k = k·f0·√(1 + B·k²). 올패스 계수는 노트를 처음 칠 때 앞 10개 배음이 목표에 맞도록 수치로 찾고 저장해 둔다
   - 유니즌: 저음 1현, 중저음 2현, 그 위 3현. 디튠으로 맥놀이와 두 단계 감쇠(현 사이 결합은 근사: 브리지에서 합치기만 함)
   - 해머: 접촉 시간 0.5–4ms(세기가 세고 해머가 단단할수록 짧음, 저음일수록 길다), 펠트 경도는 세기에 따라 단단해지는 저역 통과로 근사
   - 타현 위치 β: 들뜬 신호를 βN 표본 뒤의 반전 신호와 합쳐 빗살 모양 스펙트럼(1/β 배음이 비는 효과)
   - 댐퍼: 건반을 떼면 약 20ms에 걸쳐 손실을 키운다. 맨 위 1.5옥타브(90번 노트 이상)는 댐퍼 없음
   - 사운드보드: 기기 하나에 짧은 4선 FDN과 몸통 공진(근사). CP-70은 사운드보드 대신 피에조 픽업(고역 강조, 약한 비선형)
   근사: 현 사이 결합, 사운드보드 실측 임펄스 응답 대신 FDN, 해머의 비선형 압축 모델 대신 접촉 시간 펄스 */
const PNO_AP=new Map();
/* 1차 올패스 위상 지연(라디안): θ(ω) = ω - 2·atan(a·sinω / (1 + a·cosω)) */
function pnoTh(a,w){return w-2*Math.atan(a*Math.sin(w)/(1+a*Math.cos(w)));}
function pnoDesign(f0,B,M){const key=f0.toFixed(2)+'|'+B.toExponential(3)+'|'+M;if(PNO_AP.has(key))return PNO_AP.get(key);
 const w0=2*Math.PI*f0*ISR;const K=Math.min(10,Math.floor(SR*.4/f0));
 const err=a=>{const Nt=(2*Math.PI-M*pnoTh(a,w0))/w0;let e=0;for(let k=2;k<=K;k++){const wt=w0*k*Math.sqrt(1+B*k*k);if(wt>Math.PI*.9)break;let w=wt;
   for(let it=0;it<8;it++){const g=w*Nt+M*pnoTh(a,w)-2*Math.PI*k;const h=1e-5;const d=Nt+M*(pnoTh(a,w+h)-pnoTh(a,w))/h;w-=g/d;}e+=Math.pow(Math.log(w/wt),2);}return e;};
 let lo=-.95,hi=0;for(let it=0;it<40;it++){const m1=lo+(hi-lo)*.382,m2=lo+(hi-lo)*.618;if(err(m1)<err(m2))hi=m2;else lo=m1;}
 const a=(lo+hi)/2;const r={a,Nt:(2*Math.PI-M*pnoTh(a,w0))/w0};PNO_AP.set(key,r);return r;}
/* 손실 필터 H(z)=(1-b)/(1-b·z⁻¹): 고역이 저역보다 R배 빨리 줄도록 b를 찾는다 */
const pnoH=(b,w)=>(1-b)/Math.sqrt(1-2*b*Math.cos(w)+b*b);
/* b: 고역(wh)이 기본음(w0)보다 R배 빨리 줄도록. 비율은 기본음 기준 */
function pnoLoss(g0ln,R,w0,wh){if(R<=1||wh<=w0)return 0;const want=g0ln*(R-1);
 /* 직류 이득이 1을 넘지 않도록: 기본음에서 필터 혼자 줄이는 양이 전체 목표 손실보다 작아야 한다 */
 let bm=0,bh=.95;for(let i=0;i<30;i++){const b=(bm+bh)/2;if(Math.log(pnoH(b,w0))>g0ln)bm=b;else bh=b;}let lo=0,hi=bm*.98;for(let i=0;i<40;i++){const b=(lo+hi)/2;if(Math.log(pnoH(b,wh)/pnoH(b,w0))>want)lo=b;else hi=b;}return (lo+hi)/2;}
class PStr{constructor(f0,B,T60,Rh,M,det){this.M=M;const f=f0*Math.pow(2,det/1200);const d=pnoDesign(f,B,M);this.a=d.a;
  const g0ln=-6.9078/(T60*f);const w0=2*Math.PI*f*ISR,wh=2*Math.PI*Math.min(Math.max(3000,f*3),SR*.4)*ISR;const b=pnoLoss(g0ln,Rh,w0,wh);this.b=b;this.g=Math.min(.99999,Math.exp(g0ln)/pnoH(b,w0));this.gd=this.g;/* 기본음에서 T60, 직류 이득은 1 미만 */
  let Nt=d.Nt-b/(1-b);/* 손실 필터의 저역 지연을 뺀다 */let Ni=Math.floor(Nt-.5);const fr=Nt-Ni;this.c=(1-fr)/(1+fr);/* Thiran 1차 */
  this.N=Math.max(2,Ni);this.buf=new Float32Array(this.N+2);this.w=0;this.ap=new Float64Array(M*2);this.tx=0;this.ty=0;this.ly=0;}
 tick(x){const N=this.N;let y=this.buf[this.w];/* N표본 전 */
  const t=this.c*y+this.tx-this.c*this.ty;this.tx=y;this.ty=t;y=t;/* 분수 지연 */
  const a=this.a,A=this.ap;for(let m=0;m<this.M;m++){const x1=A[2*m],y1=A[2*m+1];const o=a*y+x1-a*y1;A[2*m]=y;A[2*m+1]=o;y=o;}/* 분산 */
  this.ly=(1-this.b)*y+this.b*this.ly;y=this.ly*this.g;/* 손실 */
  this.buf[this.w]=y+x;this.w=(this.w+1)%N;return y;}}
const PNT=[{sb:1,body:.22,B:1,dec:1,ham:1},{sb:.8,body:.32,B:1.8,dec:.6,ham:1.1},{sb:.9,body:.18,B:.9,dec:.85,ham:3.2},{sb:0,body:0,B:2.2,dec:.45,ham:.8}];/* grand, upright, felt, cp-70 */
function pnoI(v,p,S){const ty=p.typ|0,T=PNT[ty]||PNT[0];const n=Math.max(21,Math.min(108,v.n+(p.tune||0)));const f0=mtof(n);v.f0=f0;const vel=v.vel;
 const hard=cl((p.hard??.5)*(.35+.75*vel),0,1);
 /* B: 저음 약 2e-4, 고음 쪽으로 커진다(실측 경향). inh 노브가 배율 */
 const B=T.B*(.3+(p.inh??.5)*1.4)*(.9e-4*Math.pow(2,(n-21)/12*.8)+1.5e-4*Math.pow(2,-(n-21)/12));/* A0 약 2.4e-4, C4 약 5e-4, C7 약 3e-3 (Fletcher·Conklin 측정 경향) */
 const T60=Math.max(.4,(p.dec??1)*T.dec*28*Math.pow(2,-(n-21)/12*.62));const Rh=1+5*Math.pow(2,(n-21)/12*.25)*(1-(p.tone??.6)*.6);
 const M=n<45?8:n<70?5:3;const ns=n<32?1:n<48?2:3;const dt=(p.det??1)*(n<60?1:.8);
 v.st=[];for(let i=0;i<ns;i++){const c=ns===1?0:ns===2?(i?dt:-dt)*.5:[-dt,0,dt*.8][i];v.st.push(new PStr(f0,B,T60*(i===0?1:1.15),Rh,M,c*(.7+.3*Math.random())));}
 /* 해머 접촉 시간과 펠트 */
 const tc=Math.min(.012,(.0006+.0034*Math.pow(1-hard,1.5))*(1+Math.max(0,60-n)/60*.9)*T.ham);v.hn=Math.max(4,Math.round(tc*SR));v.hi=0;v.hamp=(.25+.75*vel)*1.4;
 v.hlp=1-Math.exp(-2*Math.PI*Math.min(SR*.45,(700+9000*hard*hard)*(ty===2?.35:1))*ISR);v.hl=0;v.hl2=0;
 const N0=v.st[0].N;v.bd=Math.max(1,Math.round((p.pos??.12)*N0));v.eb=new Float32Array(v.bd+1);v.ew=0;
 /* 들뜸 보정: 해머 펄스·펠트 저역 통과·타현 빗살이 기본음에서 얼마나 깎이는지 계산해 저·중·고음의 현 레벨을 고르게(고음으로 갈수록 약간 작게, 실기 경향) */
 {const w0=2*Math.PI*f0*ISR;let re=0,im=0,dc=0;for(let i=0;i<v.hn;i++){const x=.5-.5*Math.cos(2*Math.PI*i/v.hn);re+=x*Math.cos(w0*i);im-=x*Math.sin(w0*i);dc+=x;}
  const P=Math.hypot(re,im)/dc,C=Math.abs(2*Math.sin(w0*v.bd/2)),fc=(700+9000*hard*hard)*(ty===2?.35:1),Lh=1/(1+Math.pow(f0/fc,2));v.hamp*=Math.pow(cl(.35/Math.max(.02,P*C*Lh),.5,40),.7)*Math.pow(2,-(n-60)/12*.35)*(ty===2?.55:1);}
 v.damp=n<90;v.dg=1;v.rel2=0;v.t=0;v.q=0;v.ty=ty;v.thump=(p.nz??.3)*(.3+.7*vel)*(ty===2?1.8:1);
 const pan=cl((n-64)/36,-1,1)*(p.spr??.5);v.pl=Math.cos((pan+1)*Math.PI/4);v.pr=Math.sin((pan+1)*Math.PI/4);v.g=.3/Math.sqrt(ns);}
function pnoRT(v){}
function pnoRel(v,p){if(!v.damp)return;v.rel2=1;v.gR=Math.exp(-6.9078/(Math.max(.05,p.r??.3)*v.f0));v.dk=1-Math.exp(-1/(.02*SR));v.dthud=1;}/* 댐퍼: 고리 이득을 20ms에 걸쳐 r초 감쇠 쪽으로 */
function pnoR(v,p,k,S){const t=v.t++;let x=0;
 if(v.hi<v.hn){const ph=v.hi/v.hn;x=.5-.5*Math.cos(2*Math.PI*ph);v.hi++;x*=v.hamp;}/* 해머 힘 펄스(올린 코사인) */
 v.hl+=(x-v.hl)*v.hlp;v.hl2+=(v.hl-v.hl2)*v.hlp;x=v.hl2;
 const e=x-v.eb[v.ew];v.eb[v.ew]=x;v.ew=(v.ew+1)%v.eb.length;/* 타현 위치 빗살 */
 let y=0;const st=v.st;for(let i=0;i<st.length;i++)y+=st[i].tick(e*.5);
 if(v.rel2){for(const s of st)s.g+=(v.gR-s.g)*v.dk;}
 /* 기계 소음: 해머가 칠 때 낮은 쿵, 댐퍼가 닿을 때 작은 소리 */
 if(t<SR*.04)y+=Math.sin(t*ISR*2*Math.PI*(v.ty===2?55:85))*Math.exp(-t*ISR*70)*v.thump*.3;
 if(v.dthud){v.dthud+=1;if(v.dthud<SR*.03)y+=(Math.random()*2-1)*Math.exp(-v.dthud*ISR*120)*v.thump*.02;else v.dthud=0;}
 y*=v.g;const a=Math.abs(y);v.pk=Math.max(v.pk||0,a);if(a<v.pk*1e-4&&t>SR*.2){if(++v.q>SR*.08)v.dead=true;}else v.q=0;return y;}/* 처음 크기보다 80dB 작아지면 끝 */
Object.assign(ENG,{pno:[pnoI,pnoR,pnoRel,pnoRT]});POLY.pno=14;
/* 사운드보드(근사): 짧은 4선 FDN + 몸통 공진. CP-70: 피에조 픽업 */
HOOK.pno={post(S,p,k,L,R,n){const ty=p.typ|0,T=PNT[ty]||PNT[0];
 if(!S.pnb){S.pnb={d:[443,557,661,797].map(l=>({b:new Float32Array(Math.ceil(l*SR/44100)+2),w:0,lp:0})),bq:new BQ2(),hp:0,hx:0,pz:new BQ2()};}
 const P=S.pnb;if(P.ty!==ty){P.ty=ty;const f=ty===1?180:ty===2?140:110;const w=2*Math.PI*f/SR,q=1.2,al=Math.sin(w)/(2*q),A=Math.pow(10,(ty===1?4:3)/40);const a0=1+al/A;
  Object.assign(P.bq,{b0:(1+al*A)/a0,b1:-2*Math.cos(w)/a0,b2:(1-al*A)/a0,a1:-2*Math.cos(w)/a0,a2:(1-al/A)/a0});P.pz.lp(7000,.6,SR);}
 const fb=ty===1?.62:.7,mix=T.sb*(.18+(p.bod??.5)*.25),dmp=ty===1?.45:.35;
 for(let i=0;i<n;i++){let x=(L[i]+R[i])*.5;
  if(ty===3){/* CP-70: 피에조는 고역을 살리고 약하게 찌그러진다 */const hp=x-P.hx+.995*P.hp;P.hx=x;P.hp=hp;const y=th(hp*1.6)/1.6+(hp-P.pz.run(hp))*.35;L[i]+=y-x;R[i]+=y-x;continue;}
  const o=P.d.map(d=>d.b[d.w]);const s=(o[0]+o[1]+o[2]+o[3])*.5;
  for(let j=0;j<4;j++){const d=P.d[j];d.lp+=((o[j]-s)*fb-d.lp)*(1-dmp);d.b[d.w]=x+d.lp;d.w=(d.w+1)%d.b.length;}
  const body=P.bq.run(x)-x;const l=(o[0]+o[2])*mix+body*T.body,r=(o[1]+o[3])*mix+body*T.body;L[i]+=l;R[i]+=r;}}};

/* ===================== 전남광주 27 지역 악기: rgn =====================
   광주 5개 구 + 전남 22개 시·군. 지역마다 그 고장과 이어진 실제 어쿠스틱 악기(또는 소리 나는 물건)를
   물리 모델로 만들고, 현대적인 공간감과 다듬은 소리로 다시 설계했다. 엔진 이름은 'rg_<모델id>' 27개이고
   모두 이 파일의 같은 부품을 쓴다(파라미터 이름표를 지역마다 다르게 붙이려고 엔진을 나눴다).
   부품
   - RgMB 모달 공진기 묶음: 2극 공진기(감쇠 진동) 합. 모드 비율은 아래 표마다 출처를 적었다
   - RgStr 현 도파관: 지연선 + Thiran 분수 지연 + 1차 올패스 분산 + 1극 손실. 손실·분산 필터의 위상 지연을
     기본음에서 계산해서 빼므로 음정이 정확하다(pno 엔진과 같은 방식)
   - RgBow 활 현: STK Bowed(Smith 1986, McIntyre·Schumacher·Woodhouse 마찰 곡선) 구조, 반사 필터 위상 보정
   - 자려 공명(헬름홀츠): 공명기 출력을 포화 비선형으로 되먹여 스스로 울리는 관악기(병, 증기 기적)
   - 리드 흐름: 리드 변위(사인)에서 열린 틈으로 흐르는 공기량(반파 정류 지수)을 구해 펄스 모양 파형을 만들고
     리드 방·몸통 포먼트를 통과(아코디언, 피리, 나각)
   - 공용 후처리: 지역마다 크기·잔향·밝기가 다른 4선 FDN 공간, 광주 5개 구는 프리즘(대역을 나눠 시간·좌우로 펼침)
   근사: 공진기 사이 결합, 비선형 접촉 시간, 몸통 실측 임펄스 응답 대신 소수의 공진 필터 */
const RG2PI=2*Math.PI;
/* 위상 지연: 1차 올패스 (a+z⁻¹)/(1+a·z⁻¹)의 위상(라디안), 1극 저역 통과 (1-b)/(1-b·z⁻¹)의 위상 지연 */
const rgApTh=(a,w)=>w-2*Math.atan(a*Math.sin(w)/(1+a*Math.cos(w)));
const rgLpTh=(b,w)=>Math.atan2(b*Math.sin(w),1-b*Math.cos(w));
const rgLpM=(b,w)=>(1-b)/Math.sqrt(1-2*b*Math.cos(w)+b*b);
function rgThiran(d,w){/* 위상 지연이 d(0.5–1.5표본)가 되는 1차 올패스 계수 */let lo=-.999,hi=.999;for(let i=0;i<40;i++){const c=(lo+hi)/2;if(rgApTh(c,w)/w>d)lo=c;else hi=c;}return(lo+hi)/2;}
/* ---- 모달 공진기 묶음 ---- */
class RgMB{constructor(n,nm){this.nm=nm;this.n=0;this.a1=new Float64Array(n);this.a2=new Float64Array(n);this.g=new Float64Array(n);this.y1=new Float64Array(n);this.y2=new Float64Array(n);this.w=new Float64Array(n);this.t=new Float64Array(n);this.cap=n;}
 add(f,amp,t60){if(this.n>=this.cap||f<20||f>SR*.46||!(amp>0))return -1;const i=this.n++;const w=RG2PI*f*ISR;this.w[i]=w;this.t[i]=t60;const r=Math.exp(-6.9078/(Math.max(.005,t60)*SR));
  /* nm: 공진 필터로 쓸 때(다른 소리를 받아 울림) 공진점 이득을 amp로. 아니면 충격 하나에 진폭 amp */this.g[i]=this.nm?amp*2*(1-r)*Math.sin(w):amp*Math.sin(w);this.set(i,t60);return i;}
 set(i,t60){const r=Math.exp(-6.9078/(Math.max(.005,t60)*SR));this.a1[i]=2*r*Math.cos(this.w[i]);this.a2[i]=-r*r;}
 damp(T){for(let i=0;i<this.n;i++)if(this.t[i]>T){this.t[i]=T;this.set(i,T);}}
 tick(x){let y=0;const a1=this.a1,a2=this.a2,y1=this.y1,y2=this.y2,g=this.g;for(let i=0;i<this.n;i++){const v=a1[i]*y1[i]+a2[i]*y2[i]+x;y2[i]=y1[i];y1[i]=v;y+=v*g[i];}return y;}}
/* 모드 표 [비율, 크기, t60 배율, 맥놀이 Hz]. 맥놀이가 있으면 두 공진기로 나눈다(비대칭으로 갈라진 짝 모드) */
function rgModes(mb,f,tab,t60,tilt,extra){let s=0;for(const m of tab){const fr=f*m[0];if(fr>SR*.46)continue;const a=m[1]*Math.pow(m[0],-(tilt||0));const T=t60*m[2]*(extra?extra(m,fr):1);
  if(m[3]){mb.add(fr-m[3]*.5,a*.5,T);mb.add(fr+m[3]*.5,a*.5,T);}else mb.add(fr,a,T);s+=a;}return s;}
/* ---- 말렛(올린 사인 힘 펄스). 기본음에서 받는 크기가 1이 되도록 맞춘다 ---- */
function rgHit(v,T,f0,nz){const N=Math.max(2,Math.round(T*SR));v.hN=N;v.hI=0;v.hNz=nz||0;let re=0,im=0;const w=RG2PI*f0*ISR;
 let dc=0;for(let i=0;i<N;i++){const x=Math.sin(Math.PI*(i+.5)/N);re+=x*Math.cos(w*i);im+=x*Math.sin(w*i);dc+=x;}/* 부드러운 말렛은 최대 4배까지만 보정(그보다 길면 실제로 작아진다) */v.hG=1/Math.max(Math.hypot(re,im),dc*.25);}
function rgHx(v){if(v.hI>=v.hN)return 0;const i=v.hI++;let x=Math.sin(Math.PI*(i+.5)/v.hN)*v.hG;if(v.hNz)x+=(Math.random()*2-1)*v.hNz*(1-i/v.hN);return x;}
/* ---- 현 도파관 ---- */
class RgStr{constructor(f,t60,b,M,a){M=M||0;a=a||0;this.M=M;this.a=a;this.b=b;const w0=RG2PI*f*ISR;
  this.g=Math.min(.99995,Math.exp(-6.9078/(t60*f))/rgLpM(b,w0));let Dr=SR/f-rgLpTh(b,w0)/w0-(M?M*rgApTh(a,w0)/w0:0);
  const N=Math.max(2,Math.floor(Dr-.5));this.c=rgThiran(Dr-N,w0);this.N=N;this.B=N+Math.ceil(N*.12)+4;this.buf=new Float32Array(this.B);this.w=0;this.ap=new Float64Array(M*2);this.tx=0;this.ty=0;this.ly=0;this.f=f;this.md=0;}
 /* md: 고리 길이를 표본 단위로 늘이거나 줄인다(줄을 누르거나 흔드는 농현). 0이면 정수 읽기 + Thiran으로 정확한 음 */
 tick(x){let r=this.w-this.N;let y;if(this.md){let q=r-this.md;while(q<0)q+=this.B;const i=q|0,fr=q-i;y=this.buf[i%this.B]*(1-fr)+this.buf[(i+1)%this.B]*fr;}else{if(r<0)r+=this.B;y=this.buf[r];}
  const t=this.c*y+this.tx-this.c*this.ty;this.tx=y;this.ty=t;y=t;
  if(this.M){const a=this.a,A=this.ap;for(let m=0;m<this.M;m++){const x1=A[2*m],y1=A[2*m+1];const o=a*y+x1-a*y1;A[2*m]=y;A[2*m+1]=o;y=o;}}
  this.ly=(1-this.b)*y+this.b*this.ly;y=this.ly*this.g;this.buf[this.w]=y+x;this.w++;if(this.w>=this.B)this.w=0;return y;}
 setT60(t60){const w0=RG2PI*this.f*ISR;this.g=Math.min(this.g,Math.exp(-6.9078/(t60*this.f))/rgLpM(this.b,w0));}}
/* ---- 활 현(STK Bowed 구조). 줄을 활 위치에서 목 쪽·브리지 쪽 두 지연으로 나눈다 ---- */
class RgBow{constructor(f,beta,t60,b){const w0=RG2PI*f*ISR;this.b=b;this.g=Math.min(.9995,Math.exp(-6.9078/(t60*f))/rgLpM(b,w0));
  const tot=SR/f-rgLpTh(b,w0)/w0;const nb=Math.max(2,Math.floor(tot*beta));let rest=tot-nb;const nn=Math.max(2,Math.floor(rest-.5));this.c=rgThiran(rest-nn,w0);
  this.nb=nb;this.nn=nn;this.B=new Float32Array(nb);this.Nk=new Float32Array(nn);this.wb=0;this.wn=0;this.lp=0;this.tx=0;this.ty=0;}
 tick(bv,slope){const bo=this.B[this.wb];let no=this.Nk[this.wn];const t=this.c*no+this.tx-this.c*this.ty;this.tx=no;this.ty=t;no=t;
  this.lp=(1-this.b)*bo+this.b*this.lp;const br=-this.lp*this.g,nr=-no;const dv=bv-(br+nr);const tb=Math.min(1,Math.pow(Math.abs(dv*slope)+.75,-4));const nv=dv*tb;
  this.Nk[this.wn]=br+nv;this.B[this.wb]=nr+nv;if(++this.wb>=this.nb)this.wb=0;if(++this.wn>=this.nn)this.wn=0;return bo;}}
/* ---- 포먼트(공진 대역) 필터 묶음 ---- */
function rgForm(list){return list.map(([f,q,g])=>({s:new SVF(),g:gtan(f),k:1/q,a:g}));}
function rgFormRun(F,x){let y=0;for(const o of F){o.s.run(x,o.g,o.k);y+=o.s.bp*o.a;}return y;}
/* ---- 공용 보이스 처리 ---- */
const rgF=(v,p,tr)=>mtof(v.n+(p.tune||0)+(tr||0)+(v.ofs||0));
function rgPan(v,p,f){const pan=cl(Math.log2(f/260)/3,-1,1)*(p.wid??.5);v.pl=Math.cos((pan+1)*Math.PI/4);v.pr=Math.sin((pan+1)*Math.PI/4);}
/* 처음 최대 크기보다 80dB 작아진 채로 80ms가 지나면 끝 */
function rgDone(v,y,minT){const a=Math.abs(y);if(a>v.pk)v.pk=a;if(v.t>SR*(minT||.12)&&a<Math.max(2e-6,v.pk*1e-4)){if(++v.q>SR*.08)v.dead=true;}else v.q=0;}
/* 지속음 엔벨로프: 차오름 a초(1극), 떼면 p.r초 */
function rgEnvI(v,a){v.ev=0;v.ka=1-Math.exp(-1/(Math.max(.002,a)*SR*.3));}
function rgEnv(v,p,keep){if(!v.rel){v.ev+=(1.0001-v.ev)*v.ka;if(v.ev>1)v.ev=1;}else{if(!v.kr)v.kr=Math.exp(-6.9078/(Math.max(.02,p.r??.5)*SR));v.ev*=v.kr;if(v.ev<1e-4){v.ev=0;if(!keep)v.dead=true;}}return v.ev;}
function rgVib(v,rate,depth,delay){v.vph=(v.vph||Math.random())+rate*ISR;const d=depth*Math.min(1,Math.max(0,(v.t*ISR-(delay||0))/.5));return Math.pow(2,Math.sin(v.vph*RG2PI)*d/1200);}
const rgN=()=>Math.random()*2-1;

/* =========================== 지역 정의 ===========================
   각 지역: I(v,p) 초기화, T(v,p,S) 표본 하나, L(v,p) 건반 뗌. room=[크기, 잔향 초, 고역 감쇠, 기본 섞임], g=출력 보정 */
const RGN={};
/* --- 모드 비율표 (출처) ---
   SHELL: 얇은 반구 껍질 굽힘 모드 f_n ∝ n(n²-1)/√(n²+1) (Rayleigh, 찻잔·사발·와인잔의 (n,0) 모드)
   BELL_K: 성덕대왕신종 실측 64, 168, 360, 477Hz(168Hz가 타음). 맥놀이 주기 약 3초·9초(한국음향학회 논문들)
   BAR_TUNED: 조율한 나무 건반(마림바) 1 : 3.9 : 9.2, 알루미늄 비브라폰 1 : 4 : 10 (Rossing, The Science of Percussion Instruments)
   BAR_FREE: 양끝 자유 막대 1 : 2.756 : 5.404 : 8.933 : 13.34 (Euler–Bernoulli), 튜블러 벨은 4·5·6번 모드가 2:3:4라서 타음이 4번 모드의 절반
   TINE: 한끝 고정 막대(오르골 빗살) 1 : 6.267 : 17.55
   PAN: 스틸팬 음 영역 1 : 2 : 3 (조율사가 옥타브와 12도로 맞춘다, Rossing)
   PLATE: 가장자리 자유 원판 (2,0)1 : (0,1)1.73 : (3,0)2.33 : (1,1)3.91 : (4,0)4.11 (징·운판 근사)
   STONE: 두꺼운 돌판(편경류) 1 : 2.09 : 2.79 : 4.0 : 5.3 (두께 보정으로 위 모드가 낮아진 판 근사) */
const RG_SHELL=(()=>{const r=[];const b=2*3/Math.sqrt(5);for(let n=2;n<=7;n++)r.push(n*(n*n-1)/Math.sqrt(n*n+1)/b);return r;})();
const RG_FREE=[1,2.756,5.404,8.933,13.34,18.64];

/* ===== 광주 동구: 유리 하모니카(회전하는 유리 사발을 젖은 손가락으로 문지름). 5·18민주광장 분수와 시계탑, 국립아시아문화전당 =====
   q1 누르는 힘, q2 축 회전, q3 유리 밝기, q4 손톱 톡, q5 프리즘, q6 짝 모드 맥놀이, q7 마찰 잡음, q8 차오름 */
RGN.gj_dong={pz:1,room:[.8,2.6,.35,.32],g:0.13,poly:10,
 I(v,p){const f=rgF(v,p);v.f=f;v.mb=new RgMB(12);const tilt=1.6-p.q3*1.4;rgModes(v.mb,f,[[1,1,1,.35+p.q6*2],[2.32,.42,.55,.8+p.q6*3],[4.25,.2,.35,1.5],[6.63,.09,.25,0]],3.2,tilt);
  v.ph=Math.random();v.sp=Math.random();rgEnvI(v,.04+p.q8*1.6);v.tap=p.q4;rgHit(v,.0012,f,.02);rgPan(v,p,f);v.ns=new SVF();},
 T(v,p,S){const e=rgEnv(v,p,1);const f=v.f*Math.pow(2,S.bend/12);v.ph+=f*ISR;if(v.ph>=1)v.ph-=1;
  /* 붙었다 미끄러짐(stick-slip): 주기마다 미끄럼 펄스. 누르는 힘이 세면 펄스가 날카로워져 위 모드가 깨어난다 */
  const pr=.25+p.q1*.75;const sh=8+pr*30;const x=Math.exp(-sh*v.ph)-1/sh;v.sp+=(.4+p.q2*5)*ISR;
  const rot=1-p.q2*.3*(.5+.5*Math.sin(v.sp*RG2PI));v.ns.run(rgN(),gtan(Math.min(SR*.4,v.f*3.1)),1.2);
  const drv=(x*pr*.04+v.ns.bp*p.q7*.012)*e*rot;let y=v.mb.tick(drv+rgHx(v)*v.tap*.6);y+=v.ns.bp*p.q7*.03*e;
  v.t++;if(v.rel)rgDone(v,y);return y*.7;},
 L(v,p){v.mb.damp(Math.max(.1,p.r));}};
/* ===== 광주 서구: 크리스탈 바셰(젖은 손가락으로 유리 막대를 문지르면 금속 막대와 원뿔이 울린다). 상무지구 유리 빌딩, 김대중컨벤션센터 =====
   q1 문지르는 힘, q2 막대 길이(울림), q3 원뿔 밝기, q4 손 놀림(차오름), q5 프리즘, q6 원뿔 떨림, q7 젖은 손 잡음, q8 놓은 뒤 금속 울림 */
RGN.gj_seo={pz:1,room:[.65,2.2,.25,.3],g:0.55,poly:8,
 I(v,p){const f=rgF(v,p);v.f=f;v.bw=new RgBow(f,.15,1.2+p.q2*3,.12-p.q2*.08);v.F=rgForm([[1150,3,.7],[2600,4,.9*p.q3+.2],[4300,5,.6*p.q3]]);
  /* 놓은 뒤 계속 우는 금속 막대(양끝 자유 막대 모드) */v.mb=new RgMB(6,1);rgModes(v.mb,f,[[1,1,1,.6],[RG_FREE[1],.35,.6,0],[RG_FREE[2],.15,.4,0]],2+p.q8*5,.3);
  rgEnvI(v,.03+p.q4*.9);v.cp=Math.random();v.ns=new SVF();rgPan(v,p,f);},
 T(v,p,S){const e=rgEnv(v,p,1);const bv=(.05+p.q1*.2)*e*(v.rel?0:1);let s=v.bw.tick(bv,2.5+p.q1*1.5);v.cp+=(.4+p.q6*5)*ISR;
  v.ns.run(rgN(),gtan(5200),.8);s+=v.ns.bp*p.q7*.05*e;let y=s*.35+rgFormRun(v.F,s)*.9;const ring=v.mb.tick(y);y=y+ring*(.4+p.q8*.8);
  /* 원뿔의 떨림: 반사판 진동을 진폭 흔들림으로 근사 */y*=1+p.q6*.25*Math.sin(v.cp*RG2PI);v.t++;if(v.rel)rgDone(v,y);return y;},
 L(v,p){}};
/* ===== 광주 남구: 옛 시계 종(튜블러 차임 모드). 양림동 펭귄마을 골목의 옛 물건들, 선교사 사택 =====
   q1 해머 단단함, q2 울림 길이, q3 시계 수(어긋난 둘째 막대), q4 양철 달그락, q5 프리즘, q6 맥놀이, q7 추 흔들림, q8 놋쇠 밝기 */
RGN.gj_nam={pz:1,room:[.5,1.6,.45,.26],g:0.58,poly:10,ref:2,
 I(v,p){const f=rgF(v,p);v.f=f;v.mb=new RgMB(14);/* 타음 = 4번 모드의 절반 */const m4=2*f/RG_FREE[3];
  const tab=RG_FREE.map((r,i)=>[r*m4/f,[.12,.3,.55,1,.75,.45][i],[2.2,1.6,1.3,1,.75,.55][i],i===3?.2+p.q6*1.5:0]);rgModes(v.mb,f,tab,1.2+p.q2*6,.2-p.q8*.6);
  v.cl=p.q3;if(p.q3>.05){v.mb2=new RgMB(6);rgModes(v.mb2,f*Math.pow(2,(8+p.q3*14)/1200),tab.slice(2,5),1+p.q2*5,.2);}
  rgHit(v,.0007+(1-p.q1)*.004,f,.05+p.q4*.3);v.sw=Math.random();rgPan(v,p,f);},
 T(v,p,S){const x=rgHx(v);let y=v.mb.tick(x);if(v.mb2)y+=v.mb2.tick(x)*v.cl*.8;v.sw+=(.5+p.q7*2.5)*ISR;y*=1-p.q7*.35*(.5+.5*Math.sin(v.sw*RG2PI));
  if(v.t<SR*.02)y+=rgN()*p.q4*.2*(1-v.t/(SR*.02));v.t++;rgDone(v,y);return y*.5;},
 L(v,p){v.mb.damp(Math.max(.05,p.r));if(v.mb2)v.mb2.damp(Math.max(.05,p.r));}};
/* ===== 광주 북구: 비브라폰(알루미늄 건반 1:4:10, 모터로 도는 공명관 덮개, 활로 켜기). 광주비엔날레 전시관, 무등산 =====
   q1 말렛, q2 건반 울림, q3 모터 깊이, q4 활, q5 프리즘, q6 모터 빠르기, q7 페달, q8 공명관 */
RGN.gj_buk={pz:1,room:[.7,2,.4,.28],g:1.1,poly:12,
 I(v,p){const f=rgF(v,p);v.f=f;v.mb=new RgMB(6);rgModes(v.mb,f,[[1,1,1,0],[4,.3,.32,0],[10,.1,.15,0]],2.5+p.q2*5,.4-p.q1*.6);
  /* 공명관: 기본음에 맞춘 관이 건반 소리를 받아 길게 울린다. 모터 덮개가 관을 열고 닫는다 */v.tb=new RgMB(1,1);v.tb.add(f,1,1.1+p.q2*2);v.T=2.5+p.q2*5;
  rgHit(v,.0009+(1-p.q1)*.0045,f,.01);v.bw=p.q4;v.bph=Math.random();rgPan(v,p,f);},
 T(v,p,S){let x=rgHx(v);/* 활: 기본음 주기의 마찰 펄스로 건반을 계속 몬다 */if(v.bw>.02&&!v.rel){v.bph+=v.f*ISR;if(v.bph>=1)v.bph-=1;const ramp=Math.min(1,v.t/(SR*(.15+p.q4*.6)));x+=(Math.exp(-14*v.bph)-1/14)*v.bw*.0012/v.T*ramp;}
  const bar=v.mb.tick(x);const tube=v.tb.tick(bar);const open=1-p.q3*(.5+.5*Math.sin((S.rgMot||0)*RG2PI));let y=bar*.55+tube*(.25+p.q8*1.1)*open;v.t++;rgDone(v,y,.3);return y*.6;},
 L(v,p){if(p.q7<.5){const T=Math.max(.06,p.r);v.mb.damp(T);v.tb.damp(T);}v.bw=0;}};
/* ===== 광주 광산구: 불어서 우는 유리병(헬름홀츠 공명기 자려 진동). 광주송정역, 광주공항 =====
   q1 입김, q2 분사 이득(가장자리 소리), q3 바람 잡음, q4 떨림, q5 프리즘, q6 유리 두께(공명 Q), q7 펄럭임, q8 옥타브 병 */
RGN.gj_gwangsan={pz:1,room:[.6,1.8,.4,.3],g:1.2,poly:8,
 I(v,p){const f=rgF(v,p);v.f=f;v.res=new SVF();v.nz=new SVF();v.y=0;rgEnvI(v,.03+(1-p.q1)*.35);v.wob=Math.random();v.r3=new SVF();rgPan(v,p,f);},
 T(v,p,S){const e=rgEnv(v,p);const f=v.f*Math.pow(2,S.bend/12)*rgVib(v,4.5+p.q4*2,p.q4*12,.3);v.wob+=ISR*(.3+p.q7*2);
  /* 입김(공기 분사)이 병목의 출렁임을 비선형으로 되먹인다. 고리 이득이 1을 넘으면 스스로 운다 */
  const br=e*(.55+p.q1*.6)*(1+p.q7*.12*Math.sin(v.wob*RG2PI));v.nz.run(rgN(),gtan(Math.min(SR*.4,f*(2+p.q3*6))),.9);
  const jet=th(v.y*(3.2+p.q2*4))*br+v.nz.bp*br*(.04+p.q3*.3);const k=1/(40+p.q6*120);v.res.run(jet,gtan(f),k);v.y=v.res.bp*k*1.9;
  let y=v.y*.5+v.nz.bp*br*(.02+p.q3*.18);if(p.q8>.02){const k3=1/(20+p.q6*40);v.r3.run(jet,gtan(f*2),k3);y+=v.r3.bp*k3*p.q8*.8;}
  v.t++;return y*.55;},
 L(v,p){}};

/* ===== 목포: 아코디언(프리 리드, 뮤제트 세 줄, 16' 낮은 리드)과 부표 종. 유달산, 목포대교, 해상케이블카 =====
   q1 부표 종, q2 뮤제트 어긋남, q3 리드 밝기, q4 풀무 흔들기, q5 차오름, q6 풀무 압력, q7 바람 잡음, q8 낮은 리드 */
RGN.mokpo={room:[.55,1.4,.5,.22],g:.8,poly:8,
 I(v,p){const f=rgF(v,p);v.f=f;v.ph=[Math.random(),Math.random(),Math.random(),Math.random()];const c=p.q2*28;v.dt=[0,c,-c];v.F=rgForm([[620,1.6,.9],[1350,2.2,.6],[2900,3,.35*p.q3+.1]]);
  v.lp=new SVF();rgEnvI(v,.015+p.q5*.4);v.bs=Math.random();v.ns=new SVF();
  /* 부표 종(종 부분음: hum .5, prime 1, tierce 1.2, quint 1.5, nominal 2) */v.bell=p.q1;if(p.q1>.02){v.mb=new RgMB(10);rgModes(v.mb,f*2,[[.5,.5,1.6,.3],[1,.8,1,.5],[1.2,.6,.8,0],[1.5,.35,.6,0],[2,.55,.45,0],[2.5,.2,.3,0]],2.5+p.q1*2,0);rgHit(v,.0016,f*2,.01);}
  rgPan(v,p,f);},
 T(v,p,S){const e=rgEnv(v,p,!!v.mb);v.bs+=(1.5+p.q4*5)*ISR;const shake=1+p.q4*.45*Math.sin(v.bs*RG2PI);/* 벨로즈 셰이크 */
  const pr=e*shake*(.6+p.q6*.6);const fb=v.f*Math.pow(2,S.bend/12);let s=0;const op=.25+.25*(1-p.q6);
  for(let i=0;i<4;i++){if(i===1&&p.q2<.01)i=3;if(i===3&&p.q8<.01)break;const f=i===3?fb*.5:fb*Math.pow(2,v.dt[i]/1200);v.ph[i]+=f*ISR;if(v.ph[i]>=1)v.ph[i]-=1;const z=Math.sin(v.ph[i]*RG2PI)+.18*Math.sin(v.ph[i]*2*RG2PI+.4);
   /* 리드가 틈을 열면 공기가 흐른다: 열린 넓이의 1.5제곱(베르누이) */const u=Math.max(0,z-op*(1-pr));s+=u*Math.sqrt(u)*(i===3?p.q8*.9:i?.7:1);}
  s-=.3;v.lp.run(s,gtan(Math.min(SR*.42,fb*(3+p.q3*14)*(.5+pr))),.8);let y=v.lp.lp*.5+rgFormRun(v.F,v.lp.lp)*.6;v.ns.run(rgN(),gtan(1800),.7);y+=v.ns.bp*p.q7*.25;y*=pr;
  if(v.mb){y+=v.mb.tick(rgHx(v))*v.bell*.55;}v.t++;if(v.rel&&v.mb&&v.ev<1e-3)rgDone(v,y);return y*.6;},
 L(v,p){if(v.mb)v.mb.damp(Math.max(.3,p.r*3));}};
/* ===== 여수: 스틸팬(음 영역 1:2:3 조율, 이웃 음 영역의 공명). 밤바다, 돌산대교, 오동도, 엑스포 빅오 =====
   q1 채 단단함, q2 울림 길이, q3 옥타브·12도 배음, q4 눌림(피치 흔들), q5 밝기, q6 맥놀이, q7 이웃 음 공명, q8 반짝임 */
RGN.yeosu={room:[.75,2.2,.3,.3],g:1.05,poly:12,
 I(v,p){const f=rgF(v,p);v.f=f;v.mb=new RgMB(10);rgModes(v.mb,f,[[1,1,1,0],[2,.55+p.q3*.4,.7,.6+p.q6*3],[3,.25+p.q3*.3,.45,0],[4,.08,.3,0]],.9+p.q2*3.5,.3-p.q5*.5);
  if(p.q7>.05)v.mb.add(f*Math.pow(2,7/12),.08*p.q7,1);rgHit(v,.0006+(1-p.q1)*.0028,f,.02*p.q1);v.dip=p.q4*30;rgPan(v,p,f);v.sh=0;},
 T(v,p,S){const x=rgHx(v);let y=v.mb.tick(x);/* 맞은 순간 음 영역이 눌렸다 돌아옴: 짧은 링 변조로 근사 */
  if(v.dip>0&&v.t<SR*.06){const k=1-v.t/(SR*.06);y*=1-k*k*v.dip*.004*Math.sin(v.t*ISR*RG2PI*v.f*.5);}
  v.sh+=ISR*(.8+p.q8*5);y*=1+p.q8*.2*Math.sin(v.sh*RG2PI);v.t++;rgDone(v,y);return y*.55;},
 L(v,p){v.mb.damp(Math.max(.06,p.r));}};
/* ===== 순천: 피리(갈대로 만든 겹서, 원통관, 시김새). 순천만 갈대밭, 흑두루미 =====
   q1 숨 압력, q2 밝기, q3 서 잡음, q4 농음(떨림), q5 차오름, q6 서 떨림(버즈), q7 시김새(밀어 올림), q8 두 대 */
RGN.suncheon={room:[.45,1.3,.5,.2],g:1.0,poly:6,
 I(v,p){const f=rgF(v,p);v.f=f;v.ph=Math.random();v.ph2=Math.random();v.F=rgForm([[900,2.2,1],[1850,3,.9],[3200,4,.5*p.q3+.25]]);v.lp=new SVF();v.nz=new SVF();rgEnvI(v,.02+p.q5*.4);
  v.sc=-(p.q7*90);rgPan(v,p,f);},
 T(v,p,S){const e=rgEnv(v,p);const tt=v.t*ISR;const scoop=v.sc*Math.exp(-tt/(.08+p.q7*.15));const vib=rgVib(v,5.2+p.q4*1.5,p.q4*45,.25);
  const f=v.f*Math.pow(2,(scoop/100+S.bend)/12)*vib;v.ph+=f*ISR;if(v.ph>=1)v.ph-=1;const pr=e*(.55+p.q1*.65);
  /* 겹서: 압력이 셀수록 서가 오래 닫혀 펄스가 좁아지고 밝아진다 */
  const z=Math.sin(v.ph*RG2PI)+.25*Math.sin(v.ph*2*RG2PI);const open=Math.max(0,z+.9-pr*1.1);let s=open*open-.35;
  if(p.q8>.02){v.ph2+=f*1.0045*ISR;if(v.ph2>=1)v.ph2-=1;const z2=Math.sin(v.ph2*RG2PI)+.25*Math.sin(v.ph2*2*RG2PI);const o2=Math.max(0,z2+.9-pr*1.1);s+=(o2*o2-.35)*p.q8*.55;}
  v.lp.run(s,gtan(Math.min(SR*.42,f*(3+p.q2*12)*(.4+pr))),1);v.nz.run(rgN(),gtan(2500),.8);
  let y=v.lp.lp*.2+rgFormRun(v.F,v.lp.lp)*1.3+v.nz.bp*p.q3*.12*pr;if(p.q6>.02)y+=p.q6*.25*th(v.lp.lp*6)*pr;
  v.t++;return y*pr*.55;},
 L(v,p){}};
/* ===== 나주: 에올리언 하프(바람이 줄을 스쳐 생기는 소용돌이가 배음을 고른다). 빛가람 송전선, 배 과수원 =====
   q1 풍속(고르는 배음), q2 줄 울림, q3 소용돌이 고르기(Q), q4 돌풍, q5 차오름, q6 울림통, q7 줄 수, q8 바닥 울림(기본음) */
RGN.naju={room:[.85,3,.3,.34],g:1.3,poly:8,
 I(v,p){const f=rgF(v,p);v.f=f;v.s=new RgStr(f,2.5+p.q2*4,.08,0,0);if(p.q7>.03)v.s2=new RgStr(f*1.0018,2+p.q2*4,.05,0,0);v.bp=new SVF();v.bp2=new SVF();rgEnvI(v,.12+p.q5*1.6);v.gs=Math.random()*10;v.F=rgForm([[420,1.5,.5],[980,2,.3]]);v.lf=new SVF();rgPan(v,p,f);},
 T(v,p,S){const e=rgEnv(v,p,1);v.gs+=ISR*(.15+p.q4*1.2);const gust=.6+.4*Math.sin(v.gs*1.7)*Math.sin(v.gs*.63+1);
  /* 소용돌이 주파수 = 스트로할 수 × 풍속 / 굵기. 바람 노브가 고르는 배음(1–9) 근처를 잡음으로 민다 */
  const h=1+p.q1*8+Math.sin(v.gs*.4)*p.q4*1.2;v.bp.run(rgN(),gtan(Math.min(SR*.42,v.f*h)),1/(4+p.q3*30));
  const w=e*gust*(.007+.004*p.q1)*(v.rel?0:1);v.lf.run(rgN(),gtan(v.f),.3);let x=v.bp.bp*w+v.lf.bp*w*(.05+p.q8*.6);if(v.t<40)x+=Math.sin(Math.PI*v.t/40)*v.s.N*.0003*(1-p.q5*.7);/* 첫 바람이 줄을 한 번 밀어 줄의 고유 진동을 세운다 */
  let y=v.s.tick(x);if(v.s2){v.bp2.run(rgN(),gtan(Math.min(SR*.42,v.f*(h*1.5+1))),1/(4+p.q3*30));y+=v.s2.tick(v.bp2.bp*w*p.q7)*.9;}y=y+rgFormRun(v.F,y)*p.q6*1.2;v.t++;if(v.rel)rgDone(v,y);return y*2.2;},
 L(v,p){v.s.setT60(Math.max(.1,p.r*2));if(v.s2)v.s2.setT60(Math.max(.1,p.r*2));}};
/* ===== 광양: 뮤지컬 소(활로 켜는 휘어진 강철 톱). 광양제철소, 매화마을, 이순신대교 =====
   q1 활 압력, q2 휨(둘째 배음), q3 강판 부분음, q4 손 떨림, q5 차오름, gl 미끄러짐, q7 활 잡음, q8 강판 울림 */
RGN.gwangyang={room:[.9,3.2,.35,.32],g:1.4,poly:4,
 I(v,p){const f=rgF(v,p);v.f=f;v.mb=new RgMB(6,1);rgModes(v.mb,f,[[1,1,1,0],[2.03,.3+p.q3,.5,0],[3.1,.1+p.q3*.5,.3,0]],2.5,0);v.ph=Math.random();rgEnvI(v,.08+p.q5*1.2);v.ns=new SVF();rgPan(v,p,f);},
 T(v,p,S){const e=rgEnv(v,p);const vib=rgVib(v,5+p.q4*2.5,8+p.q4*40,.2);const f=v.f*Math.pow(2,(v.cn-v.n)/12+S.bend/12)*vib;
  v.ph+=f*ISR;if(v.ph>=1)v.ph-=1;/* 활이 톱날을 미는 마찰: 톱을 휜 모양이 고른 한 모드만 크게 울려 거의 순수한 소리가 된다 */
  const d=Math.sin(v.ph*RG2PI)+(p.q2*.3)*Math.sin(v.ph*2*RG2PI)+p.q3*.08*Math.sin(v.ph*3*RG2PI);v.ns.run(rgN(),gtan(Math.min(SR*.4,f*4)),1.4);
  const s=d*(.4+p.q1*.6)+v.ns.bp*p.q7*.12;let y=s*e*.32+v.mb.tick(s*e)*(.05+p.q8*.4);v.t++;return y*.9;},
 L(v,p){}};
/* ===== 담양: 대나무 마림바(조율한 대 건반 1:3.9:9.2 + 대통 공명관). 죽녹원 대숲, 메타세쿼이아 길 =====
   q1 말렛, q2 울림 길이, q3 대통 공명, q4 마디 두드림, q5 밝기, q6 쌍대 어긋남, q7 굴림(트레몰로), q8 굵은 대통(옥타브 아래) */
RGN.damyang={room:[.5,1.2,.55,.22],g:1.15,poly:12,
 I(v,p){const f=rgF(v,p);v.f=f;v.mb=new RgMB(8);const t=(.35+p.q2*1.6)*Math.pow(262/f,.35);rgModes(v.mb,f,[[1,1,1,0],[3.92,.42,.35,0],[9.2,.16,.18,0],[2.1,.05+p.q4*.15,.3,0]],t,.5-p.q5*.9);
  v.tb=new RgMB(3,1);v.tb.add(f,1,t*1.6+.2);v.tb.add(f*3.02,.2,t*.6);if(p.q8>.02)v.tb.add(f*.5,p.q8*1.2,t*1.2+.2);rgHit(v,.0012+(1-p.q1)*.004,f,.03+p.q4*.12);v.det=p.q6;
  if(p.q6>.03){v.mb2=new RgMB(3);rgModes(v.mb2,f*Math.pow(2,p.q6*14/1200),[[1,1,1,0],[3.92,.3,.35,0]],t,.4);}v.ri=0;v.rr=SR/(6+p.q7*14);rgPan(v,p,f);},
 T(v,p,S){if(p.q7>.05&&!v.rel&&++v.ri>=v.rr){v.ri=0;rgHit(v,.0012+(1-p.q1)*.004,v.f,.03);v.hG*=.55+.2*Math.random();}
  const x=rgHx(v);let bar=v.mb.tick(x);if(v.mb2)bar+=v.mb2.tick(x)*v.det*.7;const tube=v.tb.tick(bar);let y=bar*.6+tube*(.15+p.q3*1.3);
  if(v.t<SR*.01)y+=rgN()*p.q4*.12*(1-v.t/(SR*.01));v.t++;rgDone(v,y);return y*.6;},
 L(v,p){const T=Math.max(.05,p.r);v.mb.damp(T);v.tb.damp(T);if(v.mb2)v.mb2.damp(T);}};
/* ===== 곡성: 증기 기적과 칼리오페(증기로 부는 관, 여러 관이 함께 우는 화음 기적). 섬진강 기차마을, 장미공원 =====
   q1 증기 압력, q2 관 밝기, q3 증기 잡음, q4 흔들림, q5 차오름, q6 칙(첫소리), q7 화음 관, q8 밸브(밀어 올림) */
RGN.gokseong={room:[.95,2.8,.4,.3],g:0.8,poly:6,
 I(v,p){const f=rgF(v,p);v.f=f;const ch=p.q7>.05?[0,4,7]:[0];v.P=ch.map((st,i)=>({f:f*Math.pow(2,st/12),r:new SVF(),y:0,a:i?p.q7*.55:1}));v.nz=new SVF();v.lp=new SVF();rgEnvI(v,.01+p.q5*.5);rgPan(v,p,f);},
 T(v,p,S){const e=rgEnv(v,p);const tt=v.t*ISR;let y=0;const pr=e*(.6+p.q1*.5);const sc=Math.pow(2,-p.q8*1.2*Math.exp(-tt/.12)/12);const drift=(1+p.q4*.004*Math.sin(tt*5.3+v.f))*sc;
  v.nz.run(rgN(),gtan(3200),.6);const steam=v.nz.bp;
  for(const P of v.P){const f=P.f*drift*Math.pow(2,S.bend/12);const jet=th(P.y*(3+p.q2*5))*pr+steam*pr*(.1+p.q3*.4);const k=1/(30+30*(1-p.q3));P.r.run(jet,gtan(f),k);P.y=P.r.bp*k*1.8;
   /* 관의 날카로운 배음: 분사 신호(비선형이라 정확히 정수배) */y+=(P.y*.5+jet*(.08+p.q2*.25))*P.a;}
  if(tt<.05)y+=steam*(1-tt/.05)*.8*p.q6;y+=steam*pr*p.q3*.12;v.lp.run(y,gtan(Math.min(SR*.42,v.f*(4+p.q2*10))),.7);
  v.t++;return v.lp.lp*.5;},
 L(v,p){}};
/* ===== 구례: 범종(성덕대왕신종 실측 비율, 짝 모드 맥놀이, 처마 풍경). 화엄사, 지리산, 산수유 =====
   q1 당목 무게(부드러움), q2 여운 길이, q3 낮은 울림(hum), q4 쿵(땅 울림), q5 밝기, q6 맥놀이 빠르기, q7 치는 자리, q8 풍경 */
RGN.gurye={room:[1,4,.5,.34],g:0.42,poly:6,
 I(v,p){const f=rgF(v,p);v.f=f;v.mb=new RgMB(16);const T=4+p.q2*12;const bt=.1+p.q6*.9;const up=p.q7;
  rgModes(v.mb,f,[[64/168,.7+p.q3*.6,1.6,.33*bt*3],[1,1,1,.11*bt*3],[360/168,.5+up*.4,.55,.6*bt],[477/168,.38+up*.4,.42,.9*bt],[3.9,.16+up*.2,.25,0],[5.1,.08+up*.15,.18,0]],T,.3-p.q5*.5);
  /* 당목(통나무)이 닿는 시간: 부드럽고 길다 */rgHit(v,.004+p.q1*.012,f,.004);v.th=p.q4;v.pg=[];rgPan(v,p,f);},
 T(v,p,S){let y=v.mb.tick(rgHx(v));if(v.t<SR*.08)y+=Math.sin(v.t*ISR*RG2PI*v.f*64/168*.5)*Math.exp(-v.t*ISR*40)*v.th*.4;
  /* 풍경: 처마 끝 작은 종이 바람에 가끔 운다 */if(p.q8>.02&&Math.random()<p.q8*1.5*ISR){v.pg.push({t:0,f:v.f*(4+Math.floor(Math.random()*3)),ph:0});}
  for(let i=v.pg.length-1;i>=0;i--){const g=v.pg[i];g.ph+=g.f*ISR;y+=Math.sin(g.ph*RG2PI)*Math.exp(-g.t*ISR*3)*.05*p.q8;if(++g.t>SR*2)v.pg.splice(i,1);}
  v.t++;rgDone(v,y,.5);return y*.5;},
 L(v,p){v.mb.damp(Math.max(.2,p.r));}};
/* ===== 고흥: 스프링 드럼(분산이 큰 코일 스프링 도파관 + 북 가죽). 나로우주센터 =====
   q1 치는 힘, q2 울림, q3 코일(분산), q4 밝기, q5 점화 잡음, q6 북 가죽, q7 둘째 스프링, q8 땅 울림 */
RGN.goheung={room:[.9,2.6,.3,.3],g:1.75,poly:6,
 I(v,p){const f=rgF(v,p);v.f=f;const M=6+Math.round(p.q3*10);v.s=new RgStr(f,1.2+p.q2*4,.05+(1-p.q4)*.3,M,-.55-p.q3*.3);if(p.q7>.03)v.s2=new RgStr(f*1.004,1+p.q2*3,.08+(1-p.q4)*.3,M,-.5-p.q3*.3);
  v.mb=new RgMB(4);rgModes(v.mb,f*.5,[[1,1,1,0],[1.59,.6,.7,0],[2.14,.4,.5,0]],.25+p.q6*.6,0);rgHit(v,.0008+(1-p.q1)*.003,f,.05+p.q5*.6);v.dr=p.q6;rgPan(v,p,f);},
 T(v,p,S){const x=rgHx(v);const head=v.mb.tick(x);let y=v.s.tick(x*.6+head*.01);if(v.s2)y+=v.s2.tick(x*.6)*p.q7*.8;y+=head*v.dr*.3;
  if(p.q8>.02&&v.t<SR*.4)y+=Math.sin(v.t*ISR*RG2PI*45)*Math.exp(-v.t*ISR*9)*p.q8*.35;v.t++;rgDone(v,y);return y*.6;},
 L(v,p){v.s.setT60(Math.max(.1,p.r));if(v.s2)v.s2.setT60(Math.max(.1,p.r));}};
/* ===== 보성: 찻잔 종(얇은 도자기 잔의 껍질 모드, 찻물 높이). 녹차밭 계단, 편백 =====
   q1 젓가락 단단함, q2 울림, q3 찻물, q4 김(증기), q5 유약 밝기, q6 맥놀이, q7 잔 수, q8 안개 */
RGN.boseong={room:[.4,1.1,.4,.22],g:1.1,poly:12,tr:12,
 I(v,p){const f=rgF(v,p,12);v.f=f;v.mb=new RgMB(14);const tea=p.q3;/* 찻물: 위 모드가 더 낮아지고 더 빨리 준다 */
  const tab=RG_SHELL.slice(0,5).map((r,i)=>[i?r*(1-tea*.05*i):1,[1,.6,.35,.2,.1][i],[1,.55,.4,.3,.22][i]*(1-tea*.5*(i>0)),i<2?.4+p.q6*3:0]);const T=(.6+p.q2*2.2)*Math.pow(523/f,.3)*(1-tea*.4);
  rgModes(v.mb,f,tab,T,.2-p.q5*.5);if(p.q7>.03)rgModes(v.mb,f*Math.pow(2,(6+p.q7*16)/1200),tab.slice(0,2).map(m=>[m[0],m[1]*p.q7*.8,m[2],0]),T,0);
  rgHit(v,.00035+(1-p.q1)*.0018,f,.06*p.q1+.01);rgPan(v,p,f);v.stm=new SVF();v.mi=new SVF();},
 T(v,p,S){let y=v.mb.tick(rgHx(v));if(p.q4>.02&&!v.rel){v.stm.run(rgN(),gtan(Math.min(SR*.4,v.f*1.5)),.15);y+=v.stm.bp*p.q4*.004*Math.max(0,1-v.t/(SR*1.2));}
  if(p.q8>.02&&v.t<SR*1.5){v.mi.run(rgN(),gtan(900),.5);y+=v.mi.bp*p.q8*.015*Math.sin(Math.PI*v.t/(SR*1.5));}v.t++;rgDone(v,y);return y*.55;},
 L(v,p){v.mb.damp(Math.max(.05,p.r));}};
/* ===== 화순: 고인돌 편경(두꺼운 돌판, 빨리 사라지는 위 모드). 화순 고인돌 유적 =====
   q1 단단함, q2 울림, q3 바위 몸통, q4 돌 가루, q5 밝기, q6 맥놀이, q7 돌 수, q8 낮은 돌 */
RGN.hwasun={room:[.6,1.5,.6,.22],g:0.49,poly:10,
 I(v,p){const f=rgF(v,p);v.f=f;v.mb=new RgMB(14);const T=.6+p.q2*2.4;const tab=[[1,1,1,.2+p.q6],[2.09,.45,.5,0],[2.79,.35,.4,0],[4,.18,.25,0],[5.3,.1,.18,0]];rgModes(v.mb,f,tab,T,.4-p.q5*.7);
  if(p.q7>.03)rgModes(v.mb,f*Math.pow(2,(10+p.q7*25)/1200),tab.slice(0,3).map(m=>[m[0],m[1]*p.q7*.6,m[2],0]),T,.4);if(p.q8>.02)v.mb.add(f*.5,p.q8*.8,T*1.2);
  rgHit(v,.0015+(1-p.q1)*.005,f,.08+p.q4*.25);v.lp=new SVF();rgPan(v,p,f);},
 T(v,p,S){let y=v.mb.tick(rgHx(v));if(v.t<SR*.03){v.lp.run(rgN(),gtan(1800+p.q4*3000),.7);y+=v.lp.bp*p.q4*.18*(1-v.t/(SR*.03));}
  if(p.q3>.02&&v.t<SR*.3)y+=Math.sin(v.t*ISR*RG2PI*v.f*.5)*Math.exp(-v.t*ISR*12)*p.q3*.25;v.t++;rgDone(v,y);return y*.55;},
 L(v,p){v.mb.damp(Math.max(.05,p.r));}};
/* ===== 장흥: 오르골(한끝 고정 강철 빗살 1:6.27:17.55, 핀이 튕김). 정남진 전망대와 나침반 =====
   q1 핀 단단함, q2 울림, q3 상자 울림, q4 핀 똑딱, q5 빗살 배음, q6 짝 빗살, q7 태엽 흔들림, q8 계속 울림 */
RGN.jangheung={room:[.35,1,.35,.2],g:1.1,poly:14,tr:12,
 I(v,p){const f=rgF(v,p,12);v.f=f;v.mb=new RgMB(8);const T=(1+p.q2*3)*Math.pow(523/f,.45);rgModes(v.mb,f,[[1,1,1,0],[6.267,.28+p.q5*.3,.25,0],[17.55,.08+p.q5*.1,.1,0]],T,0);
  if(p.q6>.02)rgModes(v.mb,f*Math.pow(2,(2+p.q6*10)/1200),[[1,p.q6*.8,1,0]],T,0);
  v.box=new RgMB(2,1);v.box.add(420,1,.08);v.box.add(1150,.6,.05);rgHit(v,.0002+(1-p.q1)*.0012,f,.15*p.q4+.02);v.wb=Math.random();rgPan(v,p,f);},
 T(v,p,S){const x=rgHx(v);let y=v.mb.tick(x);y+=v.box.tick(y)*(.2+p.q3*1.2);v.wb+=ISR*(.3+p.q7*.7);y*=1-p.q7*.25*(.5+.5*Math.sin(v.wb*RG2PI));v.t++;rgDone(v,y);return y*.5;},
 L(v,p){if(p.q8<.5)v.mb.damp(Math.max(.05,p.r));}};
/* ===== 강진: 청자 사발(두꺼운 도자기 껍질 모드, 짝 모드 맥놀이, 문지르기). 고려청자 가마, 상감 학 무늬 =====
   q1 말렛, q2 울림, q3 두께, q4 빙렬(금 소리), q5 유약 밝기, q6 맥놀이, q7 문지르기, q8 위 옥타브 사발 */
RGN.gangjin={room:[.7,2.4,.45,.28],g:1,poly:10,
 I(v,p){const f=rgF(v,p);v.f=f;v.mb=new RgMB(16);const thick=p.q3;/* 두꺼울수록 껍질 모드 간격이 좁아진다(판 쪽으로) */
  const tab=RG_SHELL.slice(0,6).map((r,i)=>[i?Math.pow(r,1-thick*.22):1,[1,.7,.45,.3,.18,.1][i],[1,.6,.45,.32,.24,.18][i],[.5,1.1,1.8,2.6,0,0][i]*(.3+p.q6*2)]);
  const T=2+p.q2*6;v.T=T;rgModes(v.mb,f,tab,T,.1-p.q5*.5);if(p.q8>.02)rgModes(v.mb,f*2.003,tab.slice(0,3).map(m=>[m[0],m[1]*p.q8*.6,m[2]*.7,m[3]]),T,.2);
  rgHit(v,.0012+(1-p.q1)*.004,f,.01);v.ck=p.q4;v.rb=Math.random();rgPan(v,p,f);},
 T(v,p,S){let x=rgHx(v);/* 문지르기: 사발 가장자리를 나무 막대로 돌리며 기본 모드를 계속 민다(싱잉볼처럼) */if(p.q7>.02&&!v.rel){v.rb+=v.f*ISR;if(v.rb>=1)v.rb-=1;x+=(Math.exp(-10*v.rb)-.1)*p.q7*.0012/v.T*Math.min(1,v.t/(SR*.8));}
  let y=v.mb.tick(x);if(v.ck>.02&&Math.random()<v.ck*.0008)y+=rgN()*.05*v.ck*Math.exp(-v.t*ISR*.8);v.t++;rgDone(v,y,.3);return y*.5;},
 L(v,p){v.mb.damp(Math.max(.1,p.r));}};
/* ===== 해남: 거문고(술대로 내리치는 줄, 대모 치는 소리, 괘 버즈, 농현·퇴성). 윤선도가 거문고를 노래한 증반금, 땅끝 =====
   q1 술대 세기, q2 울림, q3 치는 자리, q4 대모 소리, q5 농현, q6 괘 버즈, q7 퇴성(흘려 내림), q8 청현(높은 개방현) */
RGN.haenam={room:[.6,1.7,.55,.24],g:.8,poly:6,tr:-12,
 I(v,p){const f=rgF(v,p,-12);v.f=f;v.s=new RgStr(f,2+p.q2*5,.25-p.q1*.15,2,-.2);v.F=rgForm([[180,1.4,.8],[390,2,.5],[820,3,.3]]);
  rgHit(v,.0006+(1-p.q1)*.002,f,.15);v.bz=p.q6;v.daes=p.q4;v.bd=Math.max(1,Math.round(v.s.N*(.08+p.q3*.15)));v.eb=new Float32Array(v.bd+1);v.ew=0;v.nl=new SVF();
  if(p.q8>.03){v.s2=new RgStr(f*4,1.5+p.q2*2,.3,0,0);}rgPan(v,p,f);},
 T(v,p,S){let x=rgHx(v);const tt=v.t*ISR;if(p.q5>.02||p.q7>.02){const c=p.q5*35*Math.sin(tt*RG2PI*4.6)*Math.min(1,Math.max(0,(tt-.2)/.4))-p.q7*150*Math.min(1,Math.max(0,(tt-.15)/.5));v.s.md=v.s.N*(Math.pow(2,-c/1200)-1);}
  const e=x-v.eb[v.ew];v.eb[v.ew]=x;v.ew=(v.ew+1)%v.eb.length;let y=v.s.tick(e*v.s.N*.03);
  if(v.bz>.02)y+=v.bz*.4*(th(y*8)/8-y*.12);y=y*.6+rgFormRun(v.F,y)*.7;if(v.s2)y+=v.s2.tick(e*v.s2.N*.03*p.q8)*.5;
  if(v.t<SR*.03){v.nl.run(rgN(),gtan(900),.9);y+=v.nl.bp*v.daes*.6*(1-v.t/(SR*.03));}v.t++;rgDone(v,y);return y*.7;},
 L(v,p){v.s.setT60(Math.max(.05,p.r));if(v.s2)v.s2.setT60(Math.max(.05,p.r));}};
/* ===== 영암: 가야금(명주실, 오동나무 공명판, 농현·추성, 공명하는 다른 줄). 김창조 가야금산조의 고장, 월출산 구름다리 =====
   q1 손끝 세기, q2 울림, q3 뜯는 자리, q4 공명판, q5 농현, q6 명주실 잡음, q7 추성(밀어 올림), q8 다른 줄 공명 */
RGN.yeongam={room:[.55,1.6,.5,.24],g:4.2,poly:10,
 I(v,p){const f=rgF(v,p);v.f=f;v.s=new RgStr(f,1.6+p.q2*4,.35-p.q1*.2,0,0);v.F=rgForm([[230,1.6,.7],[480,2.2,.4],[1100,3,.2]]);rgHit(v,.0015+(1-p.q1)*.003,f,.02+p.q6*.1);
  v.bd=Math.max(1,Math.round(v.s.N*(.1+p.q3*.25)));v.eb=new Float32Array(v.bd+1);v.ew=0;if(p.q8>.03)v.sy=[new RgStr(f*1.5,2.5,.3,0,0),new RgStr(f*2,2.5,.3,0,0)];rgPan(v,p,f);},
 T(v,p,S){let x=rgHx(v);const e=x-v.eb[v.ew];v.eb[v.ew]=x;v.ew=(v.ew+1)%v.eb.length;const tt=v.t*ISR;
  if(p.q5>.02||p.q7>.02){/* 농현: 친 뒤 흔들기(최대 ±40센트), 추성: 밀어 올리기(최대 +1음) */const c=p.q5*40*Math.sin(tt*RG2PI*5.2)*Math.min(1,Math.max(0,(tt-.15)/.35))+p.q7*200*Math.min(1,Math.max(0,(tt-.1)/.3));v.s.md=v.s.N*(Math.pow(2,-c/1200)-1);}
  let y=v.s.tick(e*v.s.N*.03);if(v.sy){const d=y*.02*p.q8;y+=(v.sy[0].tick(d)+v.sy[1].tick(d))*.8;}y=y*.55+rgFormRun(v.F,y)*(.3+p.q4*1.2);v.t++;rgDone(v,y);return y*.7;},
 L(v,p){v.s.setT60(Math.max(.05,p.r));}};
/* ===== 무안: 물방울(민나르트 거품 공명, 떨어지며 음이 올라가는 처프). 회산 백련지 =====
   q1 떨어지는 높이(처프 폭), q2 연못 깊이(울림), q3 빗방울, q4 처프 빠르기, q5 튀는 소리, q6 연잎 톡, q7 크기 흩어짐, q8 메아리 */
RGN.muan={room:[.75,2.4,.3,.34],g:1.1,poly:14,
 I(v,p){const f=rgF(v,p);v.f=f;v.ph=0;v.tau=.06+p.q2*.5;v.k0=.95-p.q1*.4;v.rise=.012+p.q4*.05;v.drops=[];
  const nd=Math.round(p.q3*4);for(let i=0;i<nd;i++)v.drops.push({t:Math.round(SR*(.06+Math.random()*.35)),f:f*[2,1.5,3,1][i%4]*Math.pow(2,rgN()*p.q7*.5/12),ph:0,a:.35/(1+i*.5)});
  if(p.q8>.03)v.drops.push({t:Math.round(SR*(.11+p.q8*.15)),f:f,ph:0,a:.3*p.q8});v.lf=new SVF();v.hf=new SVF();rgPan(v,p,f);},
 T(v,p,S){const tt=v.t*ISR;const k=1-(1-v.k0)*Math.exp(-tt/v.rise);v.ph+=v.f*k*ISR;if(v.ph>=1)v.ph-=1;let y=Math.sin(v.ph*RG2PI)*Math.exp(-tt/v.tau)*Math.min(1,tt/.0015);
  for(const d of v.drops){if(v.t<d.t)continue;const u=(v.t-d.t)*ISR;const kk=1-(1-v.k0)*Math.exp(-u/v.rise);d.ph+=d.f*kk*ISR;y+=Math.sin(d.ph*RG2PI)*Math.exp(-u/(v.tau*.6))*d.a*Math.min(1,u/.0015);}
  if(tt<.04){if(p.q6>.02){v.lf.run(rgN(),gtan(500),1.2);y+=v.lf.bp*p.q6*(1-tt/.04)*.8;}if(p.q5>.02){v.hf.run(rgN(),gtan(6000),.7);y+=v.hf.bp*p.q5*.5*Math.exp(-tt*120);}}
  v.t++;if(tt>v.tau*8+.6)v.dead=true;return y*.45;},
 L(v,p){}};
/* ===== 함평: 하프(거트 줄, 큰 공명판, 비스비글리안도, 글리산도). 나비축제, 유채꽃 =====
   q1 뜯는 세기, q2 울림, q3 뜯는 자리, q4 반짝임(분산), q5 떨림 뜯기, q6 공명판, q7 글리산도, q8 공명판 가까이(코 소리) */
RGN.hampyeong={room:[.75,2.3,.35,.28],g:5.75,poly:14,
 I(v,p){const f=rgF(v,p);v.f=f;v.s=new RgStr(f,2.5+p.q2*5,.1+(1-p.q1)*.25,1+Math.round(p.q4*3),-.12-p.q4*.25);v.F=rgForm([[160,1.2,.6],[340,1.8,.4],[700,2.5,.25]]);v.F2=rgForm([[1250,3,1]]);
  v.bd=Math.max(1,Math.round(v.s.N*(.08+p.q3*.4)));v.eb=new Float32Array(v.bd+1);v.ew=0;v.pi=0;v.rate=SR/(5+p.q5*12);rgHit(v,.0018+(1-p.q1)*.003,f,.01);rgPan(v,p,f);
  v.gl=[];const ng=Math.round(p.q7*5);for(let i=ng;i>=1;i--)v.gl.push({s:new RgStr(f*Math.pow(2,-[2,4,5,7,9][i-1]/12),1.5,.25,0,0),t:Math.round((ng-i)*SR*.028)});v.gd=Math.round(ng*SR*.028);if(ng)v.hI=-v.gd;},
 T(v,p,S){let x=0;if(v.hI<0){v.hI++;}else x=rgHx(v);if(p.q5>.05&&!v.rel&&v.t>v.gd+SR*.12){if(++v.pi>=v.rate){v.pi=0;rgHit(v,.002,v.f,0);v.hG*=.35*p.q5;}}
  const e=x-v.eb[v.ew];v.eb[v.ew]=x;v.ew=(v.ew+1)%v.eb.length;let y=v.s.tick(e*v.s.N*.03);
  for(const g of v.gl){let gx=0;if(v.t>=g.t&&v.t<g.t+60)gx=Math.sin(Math.PI*(v.t-g.t)/60)*g.s.N*.0005;y+=g.s.tick(gx)*.6;}
  y=y*.6+rgFormRun(v.F,y)*(.3+p.q6*1.2)+rgFormRun(v.F2,y)*p.q8*.8;v.t++;rgDone(v,y,.3);return y*.75;},
 L(v,p){v.s.setT60(Math.max(.08,p.r));}};
/* ===== 영광: 목탁(나무 물고기, 속 빈 공명통 + 나무 껍질 모드). 법성포(백제 불교 최초 도래지), 굴비 =====
   q1 채 단단함, q2 입 울림(공명 Q), q3 껍질 조율, q4 딱 소리, q5 껍질 울림, q6 굴림, q7 큰 목탁(옥타브 아래), q8 손 흔들림(사람 맛) */
RGN.yeonggwang={room:[.55,1.6,.5,.26],g:0.8,poly:10,
 I(v,p){const f=rgF(v,p);v.f=f;v.mb=new RgMB(10);const Q=.12+p.q2*.8;v.mb.add(f,1,Q);
  [[1.63,.35,.07],[2.41,.25,.05],[3.55,.12,.03]].forEach(([r,a,t])=>v.mb.add(f*r*(1+p.q3*.08),a*(.4+p.q5*1.2),t*(1+p.q2*2)));
  if(p.q7>.03){v.mb.add(f*.5,p.q7*.9,Q*1.5);v.mb.add(f*.5*1.63,p.q7*.3,.08);}rgHit(v,.0004+(1-p.q1)*.0015,f,.04+p.q4*.1);v.ri=0;v.rr=SR/(3+p.q6*9);rgPan(v,p,f);},
 T(v,p,S){if(p.q6>.05&&!v.rel&&++v.ri>=v.rr){v.ri=0;v.rr=SR/(3+p.q6*9)*(1+rgN()*p.q8*.25);rgHit(v,.0004+(1-p.q1)*.0015,v.f,.04);v.hG*=.6+rgN()*p.q8*.3;}
  let y=v.mb.tick(rgHx(v));v.t++;rgDone(v,y);return y*.6;},
 L(v,p){}};
/* ===== 장성: 해금(두 줄 찰현, 지판 없이 줄을 눌러 음을 만든다). 장성호 출렁다리, 백양사 단풍 =====
   q1 활 압력, q2 밝기, q3 활 자리, q4 농현, q5 차오름, q6 울림통, q7 송진 잡음, q8 다른 줄 공명 */
RGN.jangseong={room:[.55,1.5,.5,.22],g:0.66,poly:4,
 I(v,p){const f=rgF(v,p);v.f=f;v.bw=new RgBow(f,.09+p.q3*.06,1.2,.25-p.q2*.15);v.F=rgForm([[850,2.5,.8],[1700,3,.6],[3200,4,.35]]);rgEnvI(v,.03+p.q5*.5);if(p.q8>.03)v.sy=new RgStr(f*2/3,3,.2,0,0);rgPan(v,p,f);},
 T(v,p,S){const e=rgEnv(v,p,1);const tt=v.t*ISR;const vib=1+p.q4*.25*Math.sin(tt*RG2PI*5.8)*Math.min(1,tt/.4);
  const bv=(.06+p.q1*.18)*e*vib*(v.rel?0:1);let s=v.bw.tick(bv,3+p.q1*2);let y=s*.3+rgFormRun(v.F,s)*(.6+p.q6*.8);if(v.sy)y+=v.sy.tick(s*.03*p.q8)*.8;
  y+=rgN()*p.q7*.02*e;v.t++;if(v.rel)rgDone(v,y,.05);return y*.9;},
 L(v,p){}};
/* ===== 완도: 나각(소라 껍데기 나팔, 입술 떨림 + 껍데기 공명). 청해진 장보고 선단, 전복 양식장 =====
   q1 숨 압력, q2 밝기, q3 껍데기 공명, q4 떨림, q5 차오름, q6 으르렁, q7 숨 잡음, q8 선단(여러 개) */
RGN.wando={room:[.8,2.5,.45,.3],g:0.55,poly:6,tr:-12,
 I(v,p){const f=rgF(v,p,-12);v.f=f;v.ph=Math.random();v.ph2=Math.random();v.F=rgForm([[360,3,1],[880,4,.5],[2100,5,.25*p.q3+.05]]);v.lp=new SVF();rgEnvI(v,.04+p.q5*.6);v.sub=0;rgPan(v,p,f);},
 T(v,p,S){const e=rgEnv(v,p);const tt=v.t*ISR;const sc=-(1-Math.min(1,tt/(.06+p.q5*.1)))*.8;const f=v.f*Math.pow(2,(sc+S.bend)/12)*rgVib(v,4.5,p.q4*20,.4);v.ph+=f*ISR;if(v.ph>=1)v.ph-=1;
  const pr=e*(.5+p.q1*.7);/* 바깥으로 여는 입술 */const z=Math.sin(v.ph*RG2PI);let u=Math.max(0,z-.2+pr*.4);u=u*u;
  if(p.q8>.02){v.ph2+=f*1.006*ISR;if(v.ph2>=1)v.ph2-=1;const u2=Math.max(0,Math.sin(v.ph2*RG2PI)-.2+pr*.4);u+=u2*u2*p.q8*.5;}
  /* 으르렁: 주기마다 펄스 크기를 번갈아 바꿔 아래 옥타브 성분 */if(p.q6>.02){if(v.ph<f*ISR)v.sub^=1;u*=1-p.q6*.5*v.sub;}
  v.lp.run(u-.2,gtan(Math.min(SR*.42,f*(2+p.q2*8)*(.4+pr))),.9);let y=v.lp.lp*.3+rgFormRun(v.F,v.lp.lp)*1.1;v.nz=v.nz||new SVF();v.nz.run(rgN(),gtan(1400),.8);y+=v.nz.bp*p.q7*.06*pr;v.t++;return y*pr*.5;},
 L(v,p){}};
/* ===== 진도: 아쟁(개나리 활대로 긁는 저음 찰현) + 징. 씻김굿, 신비의 바닷길 =====
   q1 활 압력, q2 밝기, q3 활 자리, q4 농현, q5 차오름, q6 징, q7 송진 거칠기, q8 징 맥놀이·울림 */
RGN.jindo={room:[.7,2.2,.5,.28],g:.75,poly:4,tr:-12,
 I(v,p){const f=rgF(v,p,-12);v.f=f;/* 낮은 줄은 활 마찰 때문에 음이 처진다(Helmholtz 운동의 압력 처짐). 실측한 처짐만큼 미리 올려 조율 */v.bw=new RgBow(f*Math.pow(2,Math.min(8,1.5*Math.pow(130/f,2))/1200),.1+p.q3*.08,1.8,.55-p.q2*.3);v.F=rgForm([[190,3,1.1],[470,4,.9],[1150,5,.5]]);rgEnvI(v,.05+p.q5*.6);
  v.jg=p.q6;if(p.q6>.02){v.mb=new RgMB(10);rgModes(v.mb,f*.5,[[1,1,1,1.8+p.q8*3],[1.73,.35,.6,2.4],[2.33,.3,.5,0],[3.91,.12,.3,0],[4.11,.1,.3,0]],3+p.q8*4,0);rgHit(v,.006,f*.5,.01);}rgPan(v,p,f);},
 T(v,p,S){const e=rgEnv(v,p,1);const tt=v.t*ISR;const bv=(.08+p.q1*.2)*e*(1+p.q4*.18*Math.sin(tt*RG2PI*4.6)*Math.min(1,tt/.5))*(v.rel?0:1);
  /* 개나리 활대(송진 바른 나무 막대): 털 활보다 마찰이 고르지 않아 활 속도가 거칠게 흔들리고, 줄 속도를 따라 긁는 소리가 난다 */
  v.jt=(v.jt||0)+(rgN()-(v.jt||0))*.02;let s=v.bw.tick(bv*(1+v.jt*p.q7*1.2),2.2+p.q1*2.5);v.sc=v.sc||new SVF();v.sc.run(rgN(),gtan(2600),1.2);s+=v.sc.bp*Math.min(1,Math.abs(s)*6)*p.q7*.12*e;let y=s*.35+rgFormRun(v.F,s)*.9;
  if(v.mb)y+=v.mb.tick(rgHx(v))*v.jg*.35;v.t++;if(v.rel)rgDone(v,y,.05);return y;},
 L(v,p){}};
/* ===== 신안: 첼레스타(펠트 해머로 치는 강철판 + 나무 공명통). 1004개의 섬, 천사대교, 증도 염전 =====
   q1 해머, q2 울림, q3 공명통, q4 펠트 쿵, q5 강철 배음, q6 쌍판 어긋남, q7 소금 결정 반짝임, q8 위 옥타브 판 */
RGN.sinan={room:[.7,2.3,.3,.3],g:1.75,poly:14,tr:12,
 I(v,p){const f=rgF(v,p,12);v.f=f;v.mb=new RgMB(12);const T=(.8+p.q2*2.5)*Math.pow(523/f,.4);const tab=[[1,1,1,0],[RG_FREE[1],.16+p.q5*.3,.3,0],[RG_FREE[2],.05+p.q5*.12,.15,0]];rgModes(v.mb,f,tab,T,0);
  if(p.q6>.03)rgModes(v.mb,f*Math.pow(2,(3+p.q6*9)/1200),[[1,p.q6*.7,1,0]],T,0);if(p.q8>.03)rgModes(v.mb,f*2,[[1,p.q8*.5,.6,0],[RG_FREE[1],p.q8*.1,.3,0]],T,0);
  v.bx=new RgMB(1,1);v.bx.add(f,1,T*.6+.1);rgHit(v,.0016+(1-p.q1)*.003,f,.004);v.sp=[];if(p.q7>.03){for(let i=0;i<3;i++)v.sp.push({t:Math.round(SR*(.03+i*.05+Math.random()*.04)),f:f*[2,3,4][i],ph:0});}v.th=p.q4;rgPan(v,p,f);},
 T(v,p,S){const x=rgHx(v);const bar=v.mb.tick(x);let y=bar*.6+v.bx.tick(bar)*(.2+p.q3*1.1);if(v.th>.02&&v.t<SR*.05)y+=Math.sin(v.t*ISR*RG2PI*90)*Math.exp(-v.t*ISR*60)*v.th*.3;
  for(const s of v.sp){if(v.t<s.t)continue;const u=(v.t-s.t)*ISR;s.ph+=s.f*ISR;y+=Math.sin(s.ph*RG2PI)*Math.exp(-u*6)*p.q7*.1*Math.min(1,u*800);}v.t++;rgDone(v,y);return y*.55;},
 L(v,p){const T=Math.max(.05,p.r);v.mb.damp(T);v.bx.damp(T);}};

/* =========================== 공용 엔진 래퍼 =========================== */
function rgMk(id){const R=RGN[id];return[
 (v,p,S)=>{v.t=0;v.pk=0;v.q=0;v.pp=p;R.I(v,p,S);},
 (v,p,k,S)=>{glide(v,p,k);const y=R.T(v,p,S);if(!(y===y)){v.dead=true;return 0;}return y*R.g*vel(v);},
 (v,p)=>{R.L(v,p);},
 (v)=>{const p=v.pp;if(!p)return;v.n=v.tn;v.cn=v.tn;v.t=0;v.pk=0;v.q=0;v.rel=false;v.kr=0;R.I(v,p);}];}
/* 공간: 4선 FDN(하우스홀더). 지역마다 크기·잔향·고역 감쇠가 다르고 spc 노브가 섞임과 크기를 키운다 */
class RgRoom{constructor(){this.L=[1201,1559,1789,2131];this.b=this.L.map(()=>new Float32Array(8192));this.w=0;this.lp=new Float64Array(4);this.pd=new Float32Array(4096);this.pw=0;}
 run(L,R,n,size,t60,damp,mix){const sc=.35+size*1.25,d=this.L.map(l=>Math.min(8000,Math.round(l*sc*SR/48000)));const fb=d.map(l=>Math.pow(10,-3*l/(t60*SR)));const pdl=Math.round((.004+size*.02)*SR);
  for(let i=0;i<n;i++){const x=(L[i]+R[i])*.5;this.pd[this.pw]=x;let rp=this.pw-pdl;if(rp<0)rp+=4096;const xi=this.pd[rp];this.pw=(this.pw+1)&4095;
   const o=[0,0,0,0];for(let j=0;j<4;j++){let r=this.w-d[j];if(r<0)r+=8192;o[j]=this.b[j][r];}const s=(o[0]+o[1]+o[2]+o[3])*.5;
   for(let j=0;j<4;j++){const v=(o[j]-s)*fb[j];this.lp[j]+=(v-this.lp[j])*(1-damp);this.b[j][this.w]=xi+this.lp[j];}this.w=(this.w+1)&8191;
   L[i]=L[i]*(1-mix*.3)+(o[0]+o[2])*mix*.6;R[i]=R[i]*(1-mix*.3)+(o[1]+o[3])*mix*.6;}}}
/* 프리즘(광주 5개 구): 네 대역(빨강 낮은음 → 보라 높은음)으로 나눠 늦춤과 좌우 자리를 다르게. 빛이 프리즘에서 갈라지듯 */
class RgPrism{constructor(){this.f=[new SVF(),new SVF(),new SVF()];this.d=[0,1,2,3].map(()=>new Float32Array(4096));this.w=0;}
 run(L,R,n,amt){if(amt<.01)return;const g1=gtan(380),g2=gtan(1400),g3=gtan(4200);const dl=[0,1,2,3].map(i=>Math.round(i*amt*.009*SR));const pn=[0,1,2,3].map(i=>(i/1.5-1)*amt);
  for(let i=0;i<n;i++){const x=(L[i]+R[i])*.5;this.f[0].run(x,g1,1.4);const lo=this.f[0].lp;const r1=x-lo;this.f[1].run(r1,g2,1.4);const m1=this.f[1].lp;const r2=r1-m1;this.f[2].run(r2,g3,1.4);const m2=this.f[2].lp,hi=r2-m2;
   const B=[lo,m1,m2,hi];let l=0,r=0;for(let j=0;j<4;j++){this.d[j][this.w]=B[j];let rp=this.w-dl[j];if(rp<0)rp+=4096;const y=this.d[j][rp];const a=(pn[j]+1)*Math.PI/4;l+=y*Math.cos(a)*1.4142;r+=y*Math.sin(a)*1.4142;}
   this.w=(this.w+1)&4095;L[i]=L[i]*(1-amt)+l*amt*.5;R[i]=R[i]*(1-amt)+r*amt*.5;}}}
for(const id in RGN){const e='rg_'+id;const R=RGN[id];ENG[e]=rgMk(id);POLY[e]=R.poly||10;
 HOOK[e]={prep(S,p,k,n){if(id==='gj_buk'){S.rgMot=((S.rgMot||0)+p.q6*9*n*ISR)%1;}},
  post(S,p,k,L,R2,n){if(R.pz){if(!S.rgP)S.rgP=new RgPrism();S.rgP.run(L,R2,n,p.q5??0);}
   if(!S.rgR)S.rgR=new RgRoom();const rm=R.room;const sp=p.spc??.5;S.rgR.run(L,R2,n,cl(rm[0]*(.6+sp*.8),0,1),rm[1]*(.5+sp),rm[2],cl(rm[3]*sp*2,0,1));}};}
