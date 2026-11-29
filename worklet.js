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

/* ===================== 디지털 VA 공용 부품: jpk(JP-8000), vir(Virus), nl2(Nord Lead), mkg(microKORG), wld(microQ/Microwave XT), wvs(Wavestation) =====================
   이 기기들은 DSP로 만든 가상 아날로그·웨이브테이블 신스라서 "회로"는 공개된 DSP 구조와 사용 설명서의 동작을 뜻한다.
   파라미터는 기기 화면 단위(대부분 0–127, Wavestation 0–99)로 받는다. 값을 시간·주파수로 바꾸는 곡선은 공개되지 않은 것이 많아 근사다(엔진마다 표시) */
/* 0–N 디지털 값을 a..b 사이 지수 곡선으로 */
function dX(v,a,b,N){return a*Math.pow(b/a,cl(v,0,N||127)/(N||127));}
/* 디지털 ADSR: 어택 직선, 디케이·릴리스 지수(설정 시간에 -60dB), 서스테인 기울기(초당 변화량, Virus의 sustain time) */
class DEnv{constructor(){this.v=0;this.st=0;}
 on(rs){if(rs)this.v=0;this.st=1;}
 off(){if(this.st&&this.st<4)this.st=4;}
 tick(ai,dc,s,rc,sl){switch(this.st){
  case 1:this.v+=ai;if(this.v>=1){this.v=1;this.st=2;}break;
  case 2:this.v=s+(this.v-s)*dc;if(Math.abs(this.v-s)<1e-4)this.st=3;break;
  case 3:if(sl){this.v+=sl;if(this.v<0)this.v=0;if(this.v>1)this.v=1;}else this.v=s;break;
  case 4:this.v*=rc;if(this.v<1e-4){this.v=0;this.st=0;}break;}return this.v;}}
/* 시간(초) → DEnv 계수 */
const dAi=t=>1/Math.max(1,t*SR),dEc=t=>Math.exp(-6.9078/Math.max(1,t*SR));
/* 영지연(TPT) 4단 래더: Zavalishin "The Art of VA Filter Design" 4.x. 단마다 1극, 전체 피드백 k(4에서 자기 발진).
   y[0..3]은 1–4극 출력. 극 섞기(Oberheim Xpander 방식)로 HP, BP를 만든다. sat>0이면 피드백 경로에 tanh */
class ZLad{constructor(){this.s=new Float64Array(4);this.y=new Float64Array(4);this.u=0;}
 run(x,g,k,sat){const G=g/(1+g),s=this.s,y=this.y,ig=1/(1+g);const G2=G*G,G3=G2*G,G4=G3*G;
  const S=(G3*s[0]+G2*s[1]+G*s[2]+s[3])*ig;let y4=(G4*x+S)/(1+k*G4);
  let u=x-k*y4;if(sat)u=th(u*sat)/sat;this.u=u;
  for(let i=0;i<4;i++){const v=(u-s[i])*G;const o=v+s[i];s[i]=o+v;y[i]=o;u=o;}return y[3];}
 hp4(){const y=this.y;return this.u-4*y[0]+6*y[1]-4*y[2]+y[3];}
 bp4(){const y=this.y;return 4*(y[1]-2*y[2]+y[3]);}}
/* 2차 고역 통과(RBJ) 계수를 BQ2에 */
function bqHP(q,fc,Q,fs){fs=fs||SR;const w=2*Math.PI*Math.min(fc,fs*.45)/fs,c=Math.cos(w),al=Math.sin(w)/(2*Q),a0=1+al;q.b0=(1+c)/2/a0;q.b1=-(1+c)/a0;q.b2=q.b0;q.a1=-2*c/a0;q.a2=(1-al)/a0;return q;}
/* 2배 오버샘플 디시메이션: 4차 버터워스(0.45·SR) */
class Dec2{constructor(){this.a=new BQ2().lp(SR*.45,.5412,SR*2);this.b=new BQ2().lp(SR*.45,1.3066,SR*2);}run(x){return this.b.run(this.a.run(x));}}
/* LFO 파형: 0 사인, 1 삼각, 2 톱니(올라감), 3 사각, 4 S&H, 5 S&G(부드러운 랜덤). st = {ph, sh, sg} */
function lfoS(w,st){const ph=st.ph;switch(w){case 0:return Math.sin(2*Math.PI*ph);case 1:return 1-4*Math.abs(ph-.5);case 2:return 2*ph-1;case 3:return ph<.5?1:-1;case 4:return st.sh||0;default:return st.sg||0;}}
function lfoAdv(st,hz){st.ph+=hz*ISR;if(st.ph>=1){st.ph-=Math.floor(st.ph);st.o=st.sh||0;st.sh=Math.random()*2-1;}st.sg=(st.o||0)+((st.sh||0)-(st.o||0))*st.ph;}
/* 유니슨 보이스 팬: 렌더 함수는 가운데(M) 값을 돌려주고 옆(S) 성분을 v.sd에 둔다(SynthP가 L += sd, R -= sd) */
const dUni=(n,i)=>n>1?(i/(n-1))*2-1:0;
/* 출력 직류 차단(약 8Hz 1극 고역 통과): 좁은 펄스·정류 포화가 만드는 직류를 뺀다 */
function dDC(S,L,R,n){const a=.999;if(!S.dcS)S.dcS=[0,0,0,0];const z=S.dcS;for(let i=0;i<n;i++){const x=L[i],y=R[i];z[1]=x-z[0]+a*z[1];z[0]=x;z[3]=y-z[2]+a*z[3];z[2]=y;L[i]=z[1];R[i]=z[3];}}
/* 자기 발진 SVF(TPT): 상태를 부드럽게 제한해 공진 최대에서도 진폭이 묶인다 */
class VSVF{constructor(){this.a=0;this.b=0;this.lp=0;this.bp=0;this.hp=0;}
 run(x,g,k){const v1=(this.a+g*(x-this.b))/(1+g*(g+k));const v2=this.b+g*v1;this.a=2*v1-this.a;this.b=2*v2-this.b;if(this.a>3||this.a<-3)this.a=3*th(this.a/3);if(this.b>3||this.b<-3)this.b=3*th(this.b/3);
  this.lp=v2;this.bp=v1;this.hp=x-k*v1-v2;return v2;}}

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

/* ---------------- Roland JP-8000 (jpk) ----------------
   기준
   - 슈퍼 톱니: Adam Szabo, "How to Emulate the Super Saw" (KTH 학사 논문, 2010). 실기 JP-8000을 측정해 맞춘 식을 그대로 쓴다
     · 톱니 7개, 위상은 노트마다 무작위이고 계속 돈다(free running)
     · 디튠(CTRL 1) x에 대한 11차 다항식 곡선, 옆 톱니 6개의 상대 오프셋 [-0.11002313, -0.06288439, -0.01952356, +0.01991221, +0.06216538, +0.10745242]
     · 믹스(CTRL 2) y: 가운데 이득 -0.55366·y + 0.99785, 옆 이득 -0.73764·y² + 1.2841·y + 0.044372
     · 음 높이(기본음)에 맞춘 고역 통과 필터: 기본음 아래로 접힌 에일리어싱을 지운다
   - 다른 OSC1 파형의 CTRL 1/2: KVR 포럼 "JP-8000 - extensive oscillator expose"(실기 녹음·오실로스코프 관찰)
     · TRIANGLE MOD: 오프셋(되감기 파형 정형기, 한계를 넘으면 반대편으로 감겨 WMWM 모양) / LFO1 → 오프셋
     · FEEDBACK OSC: 하모닉스 / 피드백 양. 톱니가 되먹임 빗살 필터로 들어가는 구조, 고르면 기기가 모노가 된다
     · NOISE: 발진기 안의 공진 저역 필터 컷오프 / 공진(자기 발진하면 사인이 나온다, 음 높이는 컷오프가 정함)
     · SQUARE: 펄스 폭 / LFO1 PWM. SAW: 기본음 사인의 크기·위상을 바꾸는 모양 / LFO1. TRIANGLE: FM 같은 일그러짐 / LFO1
   - X-MOD: OSC2가 OSC1 주파수를 변조(JP-8080 사용 설명서: 슈퍼 톱니와 노이즈에서는 걸리지 않음). SYNC: OSC2가 OSC1에 맞춰 다시 시작
   - 필터 HPF/BPF/LPF, -12/-24dB, 필터·앰프 ADSR, LFO1(삼각·톱니·사각·S&H, 페이드), LFO2(사인)
   근사
   - 내부 표본율이 공개되지 않아 발진기는 비대역제한 파형(실기의 에일리어싱 성격)을 2배 오버샘플로 돌린다
   - 슈퍼 톱니 고역 통과 필터의 차수(2차로 둠), 필터 구조(TPT SVF, -24는 공진 있는 단 + 버터워스 단), 공진 최대에서 자기 발진하지 않게 둠
   - TRIANGLE·SAW 모양 곡선, FEEDBACK OSC 지연 길이, 노브 값 → 시간·주파수 곡선, 피치 엔벨로프·LFO 깊이 범위 */
const JKO=[-0.11002313,-0.06288439,-0.01952356,0,0.01991221,0.06216538,0.10745242];
function jkDet(x){/* Szabo 디튠 곡선 */return ((((((((((10028.7312891634*x-50818.8652045924)*x+111363.4808729368)*x-138150.6761080548)*x+106649.6679158292)*x-53046.9642751875)*x+17019.951858008)*x-3425.0836591318)*x+404.2703938388)*x-24.1878824391)*x+0.6717417634)*x+0.0030115596;}
function jkI(v,p,S){v.S=S;v.ph=new Float64Array(7);for(let j=0;j<7;j++)v.ph[j]=Math.random();v.p2=Math.random();v.pc=v.tn;v.fe=new DEnv();v.ae=new DEnv();v.fe.on(1);v.ae.on(1);
 v.f1=new SVF();v.f2=new SVF();v.nf=new SVF();v.dec=new Dec2();v.hp=new BQ2();v.hpc=0;v.t=0;v.o2=0;v.fb=new Float32Array(2048);v.fw=0;v.fy=0;}
function jkRT(v){v.fe.on(0);v.ae.on(0);v.t=0;}
function jkRel(v){v.fe.off();v.ae.off();}
/* OSC1 한 표본(2배 표본율). d = 위상 증가량(오버샘플 기준), x = CTRL 1, y = CTRL 2 (0–1) */
function jkO1(v,w,d,x,y,k,f1,nz){const ph=v.ph;
 switch(w){
 case 0:{/* 슈퍼 톱니 */const df=k.jkDf;let c=0,sd=0;for(let j=0;j<7;j++){let q=ph[j]+d*(1+df*JKO[j]);if(q>=1)q-=1;ph[j]=q;if(j===3)c=2*q-1;else sd+=2*q-1;}return c*k.jkCg+sd*k.jkSg;}
 case 1:{/* TRIANGLE MOD: 되감기 정형 */let q=ph[3]+d;if(q>=1)q-=1;ph[3]=q;const t=1-4*Math.abs(q-.5);const g=1+cl(x+k.jkL1*y,0,1)*2;let u=(t*g+1)*.5;u-=Math.floor(u);return 2*u-1;}
 case 2:{/* NOISE → 공진 저역 필터 */const fc=40*Math.pow(2,x*9);v.nf.run(nz,Math.tan(Math.PI*Math.min(fc,SR*.9)/(2*SR)),2-1.995*y);return v.nf.lp*.8;}
 case 3:{/* FEEDBACK OSC: 톱니 → 되먹임 빗살. 지연 = 주기 / 2^(하모닉스·4) */let q=ph[3]+d;if(q>=1)q-=1;ph[3]=q;const s=2*q-1;const N=2048,D=Math.min(N-2,Math.max(1,1/d/Math.pow(2,x*4)));
  let r=v.fw-D;if(r<0)r+=N;const i=r|0,fr=r-i;const dl=v.fb[i]+(v.fb[(i+1)%N]-v.fb[i])*fr;const o=s+y*.97*dl;v.fb[v.fw]=th(o*.7)/.7;v.fw=(v.fw+1)%N;return o*(1-y*.45);}
 case 4:{let q=ph[3]+d;if(q>=1)q-=1;ph[3]=q;const pw=cl(.5-(x+k.jkL1*y*.5)*.48,.02,.98);return q<pw?1:-1;}
 case 5:{let q=ph[3]+d;if(q>=1)q-=1;ph[3]=q;const a=cl(x+k.jkL1*y,0,1);return 2*q-1+a*1.2*Math.cos(2*Math.PI*q);}/* 기본음(사인)을 90도 어긋나게 더해 크기·위상을 바꾼다(근사) */
 default:{let q=ph[3]+d;if(q>=1)q-=1;ph[3]=q;const a=cl(x+k.jkL1*y,0,1);let u=q+a*.18*Math.sin(2*Math.PI*q);u-=Math.floor(u);return 1-4*Math.abs(u-.5);}}}
function jkR(v,p,k,S){
 v.pc=(p.port||0)>0?v.tn+k.jkPo*(v.pc-v.tn):v.tn;v.cn=v.pc;v.t++;
 const fe=v.fe.tick(k.jkFa,k.jkFd,k.jkFs,k.jkFr,0),ae=v.ae.tick(k.jkAa,k.jkAd,k.jkAs,k.jkAr,0);
 if(v.ae.st===0){v.dead=true;return 0;}
 /* 피치 엔벨로프: 어택 동안 0→1, 디케이 동안 1→0 */
 const ta=v.t*ISR;const pe=ta<k.jkPa?ta/k.jkPa:Math.exp(-(ta-k.jkPa)*6.9/k.jkPd);const pd=pe*(p.pdp||0)/63*24;
 const fade=k.jkFade>0?Math.min(1,ta/k.jkFade):1;const l1=S.jkl1*fade,l2=S.jkl2;
 const dst=p.l2dst|0;
 const nb=v.pc+(p.tune||0)+S.bend+l1*(p.l1p||0)/63*12+(dst===0?l2*(p.l2d||0)/63*12:0);
 const f1=mtof(nb+((p.pdst|0)===0?pd:0)),f2=mtof(nb+(p.o2r||0)+(p.o2f||0)/100+pd);
 const w1=p.w1|0,x=(p.c1??64)/127,y=(p.c2??64)/127,d1=f1/(2*SR),d2=f2/(2*SR);
 const xm=(w1===0||w1===2)?0:(p.xm||0)/127*3;/* 슈퍼 톱니·노이즈는 X-MOD 없음 */
 const g1=Math.min(1,1-(p.bal||0)/64),g2=Math.min(1,1+(p.bal||0)/64);const w2=p.w2|0,sync=(p.sync|0)&&w1!==2;
 let o=0;for(let i=0;i<2;i++){const nz=Math.random()*2-1;
  const p3=v.ph[3];const a=jkO1(v,w1,d1*(1+xm*v.o2),x,y,k,f1,nz);const wrap=v.ph[3]<p3;
  let q=v.p2+d2;if(q>=1)q-=1;if(sync&&wrap)q=v.ph[3]*d2/d1;v.p2=q;
  const b=w2===0?2*q-1:w2===1?(q<.5?1:-1):w2===2?1-4*Math.abs(q-.5):nz;v.o2=w2===3?0:b;
  o=v.dec.run(p._mute?0:a*g1+b*g2*.8);}
 /* 슈퍼 톱니 고역 통과: 기본음 주파수(64표본마다 계수 갱신) */
 if(w1===0){if((v.t&63)===1||!v.hpc){bqHP(v.hp,f1,.7071);v.hpc=1;}o=v.hp.run(o);}
 /* 필터 */
 const kt=(v.pc-60)/12*(p.kf||0)/63;
 const fc=20*Math.pow(2,(p.cut??90)/127*10+kt+fe*(p.fenv||0)/63*7+l1*(p.l1f||0)/63*3+(dst===1?l2*(p.l2d||0)/63*3:0));
 const g=gtan(fc),ft=p.ft??2,s24=(p.fsl|0)===1;const r=(p.res||0)/127;
 const kr=s24?.765*(1-.97*r):2*(1-.985*r);let yv;
 v.f1.run(o+tiny(),g,kr);yv=ft===2?v.f1.lp:ft===1?v.f1.bp:v.f1.hp;
 if(s24){v.f2.run(yv,g,1.848);yv=ft===2?v.f2.lp:ft===1?v.f2.bp:v.f2.hp;}
 const am=1+l1*(p.l1a||0)/63*.5+(dst===2?l2*(p.l2d||0)/63*.5:0);
 return yv*ae*am*(p.lvl??100)/127*(.55+.45*v.vel)*.3;}
Object.assign(ENG,{jpk:[jkI,jkR,jkRel,jkRT]});POLY.jpk=8;
HOOK.jpk={prep(S,p,k){
  k.jkFa=dAi(dX(p.fa||0,.001,10)*((p.fa||0)<=0?.001:1));k.jkFd=dEc(dX(p.fd??64,.002,20));k.jkFs=(p.fs??64)/127;k.jkFr=dEc(dX(p.fr??40,.002,20));
  k.jkAa=dAi((p.aa||0)<=0?1e-4:dX(p.aa,.001,10));k.jkAd=dEc(dX(p.ad??64,.002,20));k.jkAs=(p.as??127)/127;k.jkAr=dEc(dX(p.ar??40,.002,20));
  k.jkPa=Math.max(1e-4,(p.pa||0)<=0?0:dX(p.pa,.001,5));k.jkPd=dX(p.pd??40,.005,10);k.jkFade=(p.l1fd||0)>0?dX(p.l1fd,.02,5):0;
  k.jkPo=Math.exp(-1/(dX(p.port||0,.002,3)*SR));
  const x=(p.c1??64)/127,y=(p.c2??64)/127;k.jkDf=jkDet(x);k.jkCg=(-0.55366*y+0.99785)*.5;k.jkSg=(-0.73764*y*y+1.2841*y+0.044372)*.5;
  k.jkL1r=dX(p.l1r??64,.05,30);k.jkL2r=dX(p.l2r??64,.05,30);
  /* FEEDBACK OSC를 고르면 기기가 모노로 바뀐다(실기 동작). 다른 파형으로 돌아가면 원래 모드로 */
  if((p.w1|0)===3){if(S.jkM==null)S.jkM=p.mode|0;if(!(p.mode>0))p.mode=1;}else if(S.jkM!=null){p.mode=S.jkM;S.jkM=null;}},
 lfo(S,p,k){if(!S.jkL){S.jkL={ph:0};S.jkL2={ph:0};}lfoAdv(S.jkL,k.jkL1r);lfoAdv(S.jkL2,k.jkL2r);
  const w=p.l1w|0;S.jkl1=lfoS([1,2,3,4][w]??1,S.jkL);S.jkl2=Math.sin(2*Math.PI*S.jkL2.ph);k.jkL1=S.jkl1;}};

/* ---------------- Korg microKORG / MS2000 DSP (mkg) ----------------
   기준: Korg microKORG Owner's Manual(16–31쪽 신스 프로그램 편집)
   - 보이스: 최대 4음. VOICE ASSIGN Mono / Poly / Unison(4보이스를 한 음에, UNISON DETUNE 0–99센트). TRIGGER Single/Multi
   - PITCH: TRANSPOSE ±24반음, TUNE ±50센트, PORTAMENTO 0–127, VIBRATO INT(모듈레이션 휠 → LFO2 → 피치)
   - OSC1: Saw(CONTROL 1: 0 보통 톱니 → 127 한 옥타브 위 톱니, CONTROL 2: LFO1로 1의 변조 깊이)
           Square(1: 펄스 폭 50% → 0%(127이면 소리 없음), 2: LFO1 PWM)
           Triangle(1: 0 삼각 → 127 한 옥타브와 5도 위 높이의 파형, 2: LFO1)
           Sine(1: OSC2로 거는 크로스 모듈레이션 깊이, 2: LFO1로 크로스 모듈 깊이 변조)
           Vox Wave(사람 성대와 비슷한 파형, 음 높이가 바뀌어도 스펙트럼 유지, 1: 파형, 2: LFO1)
           DWGS(배음 가산 합성 파형 64종, 표 3-1 이름), Noise(발진기 안 LPF: 1 컷오프, 2 공진. 1 = 24에서 공진 음이 건반 음 높이와 같다)
   - OSC2: Saw, Square, Triangle. OSC MOD Off / Ring / Sync / RingSync. SEMITONE ±24, TUNE ±63(63 = 2옥타브, 48 = 1옥타브, 0 부근은 미세)
   - MIXER: OSC1, OSC2, NOISE(백색, 필터 없음) 레벨이 필터 입력
   - FILTER: -24dB LPF, -12dB LPF, -12dB BPF, -12dB HPF. CUTOFF, RESONANCE, FILTER EG INT ±63, KEY TRACK ±63
   - AMP: LEVEL, DISTORTION(정도는 믹서 레벨로 정해짐), EG1(필터)·EG2(앰프) ADSR, EG RESET
   - LFO1 Saw/Square1/Triangle/S&H, LFO2 Saw/Square2/Sine/S&H, KEY SYNC Off/Timbre/Voice
   - 가상 패치 4개: 소스 EG1, EG2, LFO1, LFO2, Velocity, KBD Track, Pitch Bend, Mod Wheel → 목적지 Pitch, OSC2 Tune, OSC1 Control 1, Noise Level, Cutoff, Amp, Pan, LFO2 Freq, 세기 ±63
   근사
   - DWGS 64종과 Vox Wave의 원래 파형 데이터는 공개되지 않아 이름에 맞춰 배음 구성을 새로 정함(Vox는 Rosenberg 성문 펄스, Endless는 셰퍼드 음)
   - 노브 값 → 시간·주파수 곡선, 크로스 모듈·패치 세기 범위, 필터 구조(-24dB는 영지연 래더, -12dB는 TPT SVF)와 공진 최대 동작(자기 발진 직전까지), 디스토션 곡선
   - 레이어(팀버 2), 보코더, 아르페지에이터, 이펙트는 엔진에 없음(모델의 기본 이펙트 체인으로 대신) */
const MKDN=['synsine1','synsine2','synsine3','synsine4','synsine5','synsine6','synsine7','synbass1','synbass2','synbass3','synbass4','synbass5','synbass6','synbass7',
 'synwave1','synwave2','synwave3','synwave4','synwave5','synwave6','synwave7','synwave8','synwave9','5thwave1','5thwave2','5thwave3','digi1','digi2','digi3','digi4','digi5','digi6','digi7','digi8',
 'endless','e.piano1','e.piano2','e.piano3','e.piano4','organ1','organ2','organ3','organ4','organ5','organ6','organ7','clav1','clav2','guitar1','guitar2','guitar3','bass1','bass2','bass3','bass4','bass5',
 'bell1','bell2','bell3','bell4','voice1','voice2','voice3','voice4'];
/* DWGS 배음 표(근사): 이름 갈래마다 배음 크기 규칙 */
function mkSpec(i){const A=new Float64Array(33);const r=rng(i*911+5);
 if(i<7){A[1]=1;A[i+2]=.45;A[2*(i+2)]=.15;}
 else if(i<14){const n=i-7;for(let h=1;h<=8+n*3;h++)A[h]=Math.pow(h,-(1.6-n*.12))*(h%2||n%2?1:.4);}
 else if(i<23){const n=i-14;for(let h=1;h<=32;h++)A[h]=(n%3===0?1/h:n%3===1?(h%2?1/h:0):1/(h*Math.sqrt(h)))*Math.exp(-h/(4+n*3));}
 else if(i<26){A[1]=1;A[3]=.7;A[6]=.35;A[9]=.2*(i-22);A[12]=.1;}
 else if(i<34){for(let h=1;h<=32;h++)if(r()<.35||h===1)A[h]=r()/Math.sqrt(h)+(h===1?.6:0);}
 else if(i===34){}/* endless: 따로 */
 else if(i<39){const n=i-35;A[1]=1;A[2]=.3;A[3]=.1;A[7+n]=.25;A[14+n*2]=.12;}
 else if(i<46){const D=[[8,8,8,0,0,0],[8,6,8,4,0,0],[6,8,8,8,6,0],[8,0,8,0,8,6],[4,8,6,8,6,8],[8,8,0,0,8,0],[0,8,8,8,8,8]][i-39];const H=[1,2,3,4,6,8];D.forEach((d,j)=>{if(d)A[H[j]]=Math.pow(10,(d-8)*3/20);});}
 else if(i<48){const w=i===46?.12:.2;for(let h=1;h<=32;h++)A[h]=Math.abs(Math.sin(Math.PI*h*w))/h*2;}
 else if(i<51){for(let h=1;h<=24;h++)A[h]=Math.abs(Math.sin(Math.PI*h*(.18+.08*(i-48))))/Math.pow(h,.8);}
 else if(i<56){const n=i-51;for(let h=1;h<=10+n*3;h++)A[h]=Math.pow(h,-1.2)*(h===1?1.4:1)*(n>2&&h%2===0?.5:1);}
 else if(i<60){A[1]=1;[4,7,10,13,17].forEach((h,j)=>A[Math.min(32,h+(i-56))]=.6/(j+1));}
 else{const V=[[730,1090,2440],[530,1840,2480],[270,2290,3010],[570,840,2410]][i-60];for(let h=1;h<=32;h++){const hz=h*130;let g=0;V.forEach((F,j)=>g+=Math.exp(-Math.pow((hz-F)/(100+j*50),2))*[1,.6,.35][j]);A[h]=g+.05/h;}}
 return A;}
const MKDW=(()=>{const N=256,T=[];for(let i=0;i<64;i++){const A=mkSpec(i);const lv=[];for(const H of [32,8]){const a=new Float32Array(N+1);let m=0;for(let j=0;j<N;j++){let s=0;for(let h=1;h<=H;h++)if(A[h])s+=A[h]*Math.sin(2*Math.PI*h*j/N);a[j]=s;m=Math.max(m,Math.abs(s));}for(let j=0;j<N;j++)a[j]/=m||1;a[N]=a[0];lv.push(a);}T.push(lv);}return T;})();
function mkDw(i,ph,f){if(i===34)return 0;const t=MKDW[i][f*32>SR*.45?1:0];const x=ph*256,j=x|0;return t[j]+(t[j+1]-t[j])*(x-j);}
/* 셰퍼드 음(Endless): 옥타브 간격 부분음, 크기는 절대 주파수의 로그 가우시안(가운데 500Hz). 한 옥타브 위 건반이 같은 소리 */
function mkEndless(v,f){let s=0;const b=Math.log2(f/500);let lo=Math.floor(-4-b);for(let j=0;j<8;j++){const o=lo+j;const ff=f*Math.pow(2,o);if(ff<20||ff>SR*.45)continue;const w=Math.exp(-Math.pow(Math.log2(ff/500)/1.6,2));const key=Math.round(Math.log2(ff));v.sh=v.sh||{};const ph=((v.sh[key]||0)+ff*ISR)%1;v.sh[key]=ph;s+=w*Math.sin(2*Math.PI*ph);}return s*.6;}
/* Rosenberg 성문 펄스: 열림 비율 oq, 열림 중 상승 비율 .6 */
function mkVox(q,oq){const tp=oq*.6,tn=oq*.4;let g;if(q<tp)g=.5*(1-Math.cos(Math.PI*q/tp));else if(q<oq)g=Math.cos(Math.PI*(q-tp)/(2*tn));else g=0;return g*2-oq;}
function mkI(v,p,S){v.S=S;v.U=[0,1,2,3].map(()=>({p1:Math.random(),p2:Math.random(),nf:new VSVF(),f:new VSVF(),lad:new ZLad(),dc:0}));v.fe=new DEnv();v.ae=new DEnv();v.fe.on(1);v.ae.on(1);v.pc=v.tn;v.t=0;
 v.o1={ph:S.mkL1&&(p.l1k|0)===2?S.mkL1.ph:0};v.o2={ph:S.mkL2&&(p.l2k|0)===2?S.mkL2.ph:0};}
function mkRT(v){const r=(v.S.p.egr|0);v.fe.on(r);v.ae.on(r);}/* EG RESET: 켜면 0에서, 끄면 지금 값에서 다시 */
function mkRel(v){v.fe.off();v.ae.off();}
const MKOP=[12,24,1,1,5,1,1,2];/* 패치 목적지별 세기 63일 때 범위(근사): 반음, 반음, CONTROL 1, 노이즈, 옥타브, 앰프, 팬, LFO2 배수 */
function mkR(v,p,k,S){
 const fe=v.fe.tick(k.mkFa,k.mkFd,k.mkFs,k.mkFr,0),ae=v.ae.tick(k.mkAa,k.mkAd,k.mkAs,k.mkAr,0);
 if(v.ae.st===0){v.dead=true;return 0;}
 v.pc=(p.port||0)>0?v.tn+k.mkPo*(v.pc-v.tn):v.tn;v.cn=v.pc;v.t++;
 /* LFO: Key Sync Voice면 노트마다 위상 0(보이스 위상 = 공용 위상 - 시작 위상) */
 const lv=(st,w,o,ks,sq2)=>{const ph0=ks===2?((st.ph-o.ph)%1+1)%1:st.ph;switch(w){case 0:return 2*ph0-1;case 1:return sq2?(ph0<.5?1:0):(ph0<.5?1:-1);case 2:return sq2?Math.sin(2*Math.PI*ph0):1-4*Math.abs(ph0-.5);default:return st.sh||0;}};
 const L1=lv(S.mkL1,p.l1w|0,v.o1,p.l1k|0,0),L2=lv(S.mkL2,p.l2w|0,v.o2,p.l2k|0,1);
 /* 가상 패치 */const src=[fe,ae,L1,L2,v.vel,(v.pc-60)/64,S.bend/12,S.mw];const M=new Float64Array(8);
 for(let i=1;i<=4;i++){const a=p['pi'+i]||0;if(a)M[p['pd'+i]|0]+=src[p['ps'+i]|0]*a/63*MKOP[p['pd'+i]|0];}
 const nb=v.pc+(p.tr||0)+(p.tune||0)/100+S.bend+M[0]+S.mw*L2*(p.vib||0)/63*1;
 const tn=p.o2t||0,tc=Math.sign(tn)*1200*Math.pow(Math.abs(tn)/48,2.55);/* TUNE: 48 = 1옥타브, 63 = 2옥타브 */
 const w1=p.o1w|0,c1=cl((p.c1||0)/127+M[2],0,1),c2=(p.c2||0)/127,om=p.omod|0,ring=om===1||om===3,sync=om>=2;
 const g1=(p.m1??127)/127,g2=(p.m2||0)/127,gn=cl((p.mn||0)/127+M[3],0,1);
 const nu=(p.uni|0)?4:1;let x=0;
 for(let ui=0;ui<nu;ui++){const u=v.U[ui];const dt=nu>1?((ui/(nu-1))*2-1)*(p.udt??10)/200:0;
  const f1=mtof(nb+dt),f2=mtof(nb+dt+(p.o2s||0)+tc/100+M[1]),d1=f1*ISR,d2=f2*ISR;
  u.p2+=d2;if(u.p2>=1)u.p2-=1;const w2=p.o2w|0;
  let o2=w2===0?sawB(u.p2,d2):w2===1?sqB(u.p2,d2,.5):1-4*Math.abs(u.p2-.5);
  /* OSC1 */let dd=d1;if(w1===3){dd=d1*(1+cl(c1+L1*c2,0,1)*4*o2);}/* 사인: OSC2 크로스 모듈 */
  u.p1+=dd;let wrap=false;if(u.p1>=1){u.p1-=Math.floor(u.p1);wrap=true;}if(u.p1<0)u.p1+=1;const q=u.p1;
  if(sync&&wrap){u.p2=q*d2/d1;o2=w2===0?2*u.p2-1:w2===1?(u.p2<.5?1:-1):1-4*Math.abs(u.p2-.5);}
  let o1;const a=cl(c1+L1*c2,0,1);
  switch(w1){case 0:{let q2=2*q;q2-=Math.floor(q2);o1=sawB(q,d1)*(1-a)+sawB(q2,2*d1)*a;break;}
   case 1:{const pw=cl(.5*(1-a),0,.5);o1=pw<=.002?0:sqB(q,d1,pw)+(1-2*pw);break;}
   case 2:{let t=(1-4*Math.abs(q-.5))*(1+2*a);while(t>1||t<-1)t=t>1?2-t:-2-t;o1=t;break;}/* 접기: 127이면 3배 = 한 옥타브와 5도 */
   case 3:o1=Math.sin(2*Math.PI*q);break;
   case 4:o1=mkVox(q,.85-a*.55)*2.6;break;
   case 5:o1=(p.dwg|0)===34?mkEndless(u,f1):mkDw((p.dwg|0)&63,q,f1);break;
   default:{/* 노이즈 → LPF. CONTROL 1 = 24에서 컷오프가 건반 음 높이 */const fc=f1*Math.pow(2,((p.c1||0)-24)/12);u.nf.run(Math.random()*2-1,gtan(fc),2-1.98*c2);o1=u.nf.lp*(1+c2);}}
  const s2=ring?o1*o2:o2;
  x+=o1*g1+s2*g2+(Math.random()*2-1)*gn*.6;}
 x=x/Math.sqrt(nu)*.5;
 /* 필터 */
 const kt=(v.pc-60)/12*(p.fkt||0)/63;
 const fc=20*Math.pow(2,cl((p.cut??80)/127*10+kt+fe*(p.feg||0)/63*6+M[4],-1,10.2));const g=gtan(fc),r=(p.res||0)/127,ft=p.ft|0;let y=0;const u0=v.U[0];
 if(ft===0){u0.lad.run(x+tiny(),g,r*3.85,1);y=u0.lad.y[3]*(1+r*1.2);}
 else{u0.f.run(x+tiny(),g,2*Math.pow(1-r,1.3)+.02);y=ft===1?u0.f.lp:ft===2?u0.f.bp:u0.f.hp;}
 if(p.dist|0){const dg=1+(g1+g2+gn)*3;y=th(y*dg)/Math.sqrt(dg)*1.3;}
 const amp=cl(ae*(1+M[5]),0,2)*(p.lvl??110)/127;const pan=cl(M[6],-1,1);v.sd=(v.sd||0)+y*amp*pan*.5*.55;
 return y*amp*.55;}
Object.assign(ENG,{mkg:[mkI,mkR,mkRel,mkRT]});POLY.mkg=4;
HOOK.mkg={prep(S,p,k){
  k.mkFa=dAi((p.fa||0)<=0?1e-4:dX(p.fa,.001,15));k.mkFd=dEc(dX(p.fd??64,.003,20));k.mkFs=(p.fs??64)/127;k.mkFr=dEc(dX(p.fr??40,.003,20));
  k.mkAa=dAi((p.aa||0)<=0?1e-4:dX(p.aa,.001,15));k.mkAd=dEc(dX(p.ad??64,.003,20));k.mkAs=(p.as??127)/127;k.mkAr=dEc(dX(p.ar??30,.003,20));
  k.mkPo=Math.exp(-1/(dX(p.port||0,.002,3)*SR));k.mkL1=dX(p.l1f??60,.02,40);k.mkL2r=dX(p.l2f??60,.02,40);
  /* Unison은 4보이스를 한 음에 쓰므로 모노 */
  if(p.uni|0){if(S.mkM==null)S.mkM=p.mode|0;if(!(p.mode>0))p.mode=1;}else if(S.mkM!=null){p.mode=S.mkM;S.mkM=null;}
  /* Key Sync Timbre: 모든 건반을 뗀 뒤 첫 노트에서 위상 0 */
  const on=S.vs.some(v=>!v.rel&&!v.dead);if(on&&!S.mkOn){if((p.l1k|0)===1&&S.mkL1)S.mkL1.ph=0;if((p.l2k|0)===1&&S.mkL2)S.mkL2.ph=0;}S.mkOn=on;},
 post(S,p,k,L,R,n){dDC(S,L,R,n);},
 lfo(S,p,k){if(!S.mkL1){S.mkL1={ph:0};S.mkL2={ph:0};}lfoAdv(S.mkL1,k.mkL1);
  /* 가상 패치 → LFO2 Freq는 첫 보이스 값으로(근사) */let f2=k.mkL2r;for(let i=1;i<=4;i++)if((p['pd'+i]|0)===7&&p['pi'+i]){const v=S.vs[0];if(v){const sv=[v.fe?v.fe.v:0,v.ae?v.ae.v:0,0,0,v.vel,(v.pc-60)/64,S.bend/12,S.mw][p['ps'+i]|0]||0;f2*=Math.pow(2,sv*p['pi'+i]/63*2);}}
  lfoAdv(S.mkL2,f2);}};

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

/* ---------------- Access Virus B / TI (vir) ----------------
   기준: Access Virus 사용 설명서(Classic/B/C, manualslib 600104 34–35쪽), Virus TI 레퍼런스 매뉴얼, Sound On Sound "Access Virus Masterclass"
   - 클래식 발진기: SHAPE가 세 소스를 잇는다. 왼쪽 끝 = 웨이브(WAVE SEL로 사인, 삼각, 스펙트럴 웨이브 62개), 가운데 = 고정 톱니, 오른쪽 끝 = 펄스.
     웨이브와 펄스는 동시에 들리지 않는다. 펄스 폭은 50–100%
   - OSC2: 반음, 디튠, FM(목적지는 언제나 OSC2, 소스 OSC1 양의 삼각·삼각·웨이브·노이즈), SYNC(OSC2 ← OSC1), 필터 엔벨로프 → 피치·FM
   - OSC3(B 이후): 끔, OSC2 종속, 톱니, 펄스, 사인, 삼각. FM·싱크는 걸리지 않음. 서브(OSC1보다 1옥타브 아래, 사각/삼각), 노이즈, 링(OSC1 × OSC2)
   - OSC VOL: 왼쪽 절반은 음량, 오른쪽 절반은 포화 단 입력 이득(포화 뒤에서 보상)
   - 필터 두 개(각 2극: LP, HP, BP, BS). 라우팅 SER 4(2+2극 직렬), SER 6(필터1 4극 + 필터2 2극), PAR 4(병렬), SPLIT(병렬, 입력이 따로).
     포화는 라우팅과 무관하게 항상 필터1 뒤. FILTER BALANCE: 병렬은 포화(필터1)와 필터2 음량 비, 직렬은 왼쪽 끝 = 필터1/포화만, 가운데 = 직렬, 오른쪽으로 갈수록 필터2 입력에서 필터1/포화를 뺀다
   - ENV AMOUNT는 단극, 필터별 극성. 키 팔로 기준음 C1(노트 36)
   - TI: HyperSaw(톱니 1.0–9.0개, 소수 부분은 마지막 톱니를 크로스페이드, SPREAD 디튠, 톱니마다 1옥타브 아래 사각파 HyperSub), Analog 필터 1–4극(Moog식 래더, 포화)
   - 엔벨로프 ADSTR(서스테인 타임: 가운데 유지, 왼쪽 내려감, 오른쪽 올라감), LFO 3개, 유니슨(디튠, 팬 퍼짐)
   근사
   - 스펙트럴 웨이브 62개의 원래 데이터가 없어 배음 구성을 새로 정함. 포화 곡선 모양, 노브 값 → 시간·주파수 곡선, FM 깊이, HyperSaw 디튠 폭
   - 유니슨은 보이스 안에서 최대 4개(실기는 16개까지), SPLIT의 입력 배분(필터1 = OSC1·서브·링, 필터2 = OSC2·OSC3·노이즈)
   - 필터는 TPT SVF(공진 최대에서 자기 발진, 상태 포화로 진폭 제한), Analog 모드는 영지연 래더 */
/* 스펙트럴 웨이브 표: 64개 × 256표본, 배음 상한 2단(32, 8) */
const VRW=(()=>{const N=256,T=[];for(let w=0;w<64;w++){const lv=[];for(const H of [32,8]){const a=new Float32Array(N+1);let m=0;
  for(let i=0;i<N;i++){const x=i/N;let s=0;if(w===0)s=Math.sin(2*Math.PI*x);else if(w===1){for(let h=1;h<=H;h+=2)s+=((h-1)/2%2?-1:1)/(h*h)*Math.sin(2*Math.PI*h*x);}
   else{const r=rng(w*7717+3);const c=1+(w%8)*1.8,bw=1+Math.floor(w/8)*1.5;for(let h=1;h<=H;h++){const g=Math.exp(-Math.pow((h-c)/bw,2))+(h===1?.5:0)+(r()<.25?.3/h:0);s+=g*Math.sin(2*Math.PI*h*x+(w&1?h*.7:0));}}
   a[i]=s;m=Math.max(m,Math.abs(s));}for(let i=0;i<N;i++)a[i]/=m||1;a[N]=a[0];lv.push(a);}T.push(lv);}return T;})();
function vrWave(w,ph,f){const t=VRW[w&63][f*32>SR*.45?1:0];const x=ph*256,i=x|0;return t[i]+(t[i+1]-t[i])*(x-i);}
/* 클래식 발진기 한 표본: SHAPE 0–1(0.5 = 톱니) */
function vrOsc(sh,ws,pw,ph,dt,f){if(sh<=.5){const u=sh*2;const s=sawB(ph,dt);return u>=1?s:vrWave(ws,ph,f)*(1-u)+s*u;}const u=(sh-.5)*2;return sawB(ph,dt)*(1-u)+sqB(ph,dt,pw)*u;}
function vrF(f,m,x,g,k){f.run(x,g,k);return m===0?f.lp:m===1?f.hp:m===2?f.bp:f.lp+f.hp;}
const VRSAT=[x=>x,x=>x*(1-.15*x*x/(1+x*x)),x=>th(x),x=>x/Math.sqrt(1+x*x),x=>x>1?1:x<-1?-1:x,x=>{const y=x>1?1:x<-1?-1:x;return Math.round(y*32)/32;},x=>Math.sin(x*Math.PI/2),x=>Math.abs(x)*2-.6];
function vrU(){return{p1:Math.random(),p2:Math.random(),p3:Math.random(),ps:0,sb:1,hp:Float64Array.from({length:9},Math.random),hs:new Float64Array(9),hsg:new Float64Array(9).fill(1),
 a1:new VSVF(),a2:new VSVF(),b:new VSVF(),lad:new ZLad(),o1:0,rh:0,rc:0};}
function vrI(v,p,S){v.S=S;v.U=[];for(let i=0;i<4;i++)v.U.push(vrU());v.fe=new DEnv();v.ae=new DEnv();v.fe.on(1);v.ae.on(1);v.pc=v.tn;v.t=0;v.l3={ph:0};}
function vrRT(v){v.fe.on(0);v.ae.on(0);v.t=0;}
function vrRel(v){v.fe.off();v.ae.off();}
function vrR(v,p,k,S){
 v.pc=(p.port||0)>0?v.tn+k.vrPo*(v.pc-v.tn):v.tn;v.cn=v.pc;v.t++;
 const fe=v.fe.tick(k.vrFa,k.vrFd,k.vrFs,k.vrFr,k.vrFst),ae=v.ae.tick(k.vrAa,k.vrAd,k.vrAs,k.vrAr,k.vrAst);
 if(v.ae.st===0){v.dead=true;return 0;}
 /* LFO3: 보이스마다(페이드 인), 피치 */
 lfoAdv(v.l3,k.vrL3r);const fd=k.vrL3f>0?Math.min(1,v.t*ISR/k.vrL3f):1;const l3=Math.sin(2*Math.PI*v.l3.ph)*fd*(p.l3a||0)/127*2;
 const L1=S.vrl1,L2=S.vrl2;
 const nb=v.pc+(p.tune||0)+S.bend+l3;
 const n1=nb+(p.o1st||0)+L1*(p.l1o1||0)/64*6,n2=nb+(p.o2st||0)+(p.o2dt||0)/127*.5+L1*(p.l1o2||0)/64*6+fe*(p.e2p||0)/64*24;
 const sh1=(p.o1sh??64)/127,sh2=cl((p.o2sh??64)/127+L2*(p.l2sh||0)/64*.5,0,1);
 const pw1=cl(.5+(p.o1pw||0)/127*.5+L1*(p.l1pw||0)/64*.45,.5,.98),pw2=cl(.5+(p.o2pw||0)/127*.5+L1*(p.l1pw||0)/64*.45,.5,.98);
 const ws1=(p.o1ws|0)&63,ws2=(p.o2ws|0)&63,fmm=p.fmm|0,fma=cl(((p.fm||0)+fe*(p.e2fm||0)+L2*(p.l2fm||0))/127,0,1)*3;
 const hyp=(p.o1md|0)===1,den=cl(p.hden??5,1,9),nh=Math.ceil(den),hfr=den-Math.floor(den)||1,spr=(p.hspr??60)/127;
 const o3m=p.o3m|0,o3v=(p.o3v||0)/127,subv=(p.subv||0)/127,nzv=(p.nzv||0)/127,rgv=(p.ringv||0)/127;
 const bal=((p.bal||0)+64)/127*Math.PI/2,g1=Math.cos(bal)*1.4142,g2=Math.sin(bal)*1.4142;
 const ov=p.ovol||0,vin=ov<0?(64+ov)/64:1,sg=ov>0?1+ov/63*7:1;/* OSC VOL 오른쪽 절반 = 포화 이득 */
 const rout=p.rout|0,m1=p.f1m|0,m2=p.f2m|0,sat=p.sat|0,fb=(p.fbal||0)/64;
 /* 컷오프: 0–127 → 약 20Hz–20kHz, 키 팔로 기준음 C1(36) */
 const kt=(v.pc-36)/12*(p.kf??32)/64;
 const e1=((p.pol1|0)?-fe:fe)*(p.fenv||0)/127*8,e2=((p.pol2|0)?-fe:fe)*(p.fen2??p.fenv??0)/127*8;
 const c1=(p.cut??80)/127*10+kt+e1+L2*(p.l2c1||0)/64*3,c2=((p.cut??80)+(p.cut2||0))/127*10+kt+e2+L2*(p.l2c2||0)/64*3;
 const gA=gtan(20*Math.pow(2,c1)),gB=gtan(20*Math.pow(2,c2));
 const rq=r=>2*Math.pow(1-cl(r,0,127)/127,1.5)-.004;const k1=rq((p.res||0)+L1*(p.l1res||0)),k2=rq(p.res2??p.res??0);
 const ana=m1>=4,np=m1-3,kl=(p.res||0)/127*4.3;
 const nu=Math.max(1,Math.min(4,p.uni|0||1));let M=0,Sd=0;
 for(let ui=0;ui<nu;ui++){const u=v.U[ui];const sp=dUni(nu,ui);const dtn=sp*(p.udt??30)/127*.5;/* 유니슨 디튠 최대 ±50센트 */
  const f1=mtof(n1+dtn),f2b=mtof(n2+dtn),d1=f1*ISR;
  /* OSC1 */let o1;u.p1+=d1;let wrap=false;if(u.p1>=1){u.p1-=1;wrap=true;u.sb=-u.sb;}
  if(hyp){o1=0;let hs=0;for(let j=0;j<nh;j++){const o=nh>1?(j/(nh-1))*2-1:0;const fj=f1*(1+o*spr*.06*(j%2?1:.93)),dj=fj*ISR;let q=u.hp[j]+dj;let hw=false;if(q>=1){q-=1;hw=true;}u.hp[j]=q;
    let hq=u.hs[j]+dj*.5;if(hq>=1)hq-=1;u.hs[j]=hq;const gj=j===nh-1?hfr:1;o1+=sawB(q,dj)*gj;hs+=sqB(hq,dj*.5,.5)*gj;}o1/=Math.sqrt(den);o1+=hs/Math.sqrt(den)*(p.hsb||0)/127;}
  else o1=vrOsc(sh1,ws1,pw1,u.p1,d1,f1);
  /* OSC2: FM(소스 OSC1), SYNC */
  const fs=fmm===0?(1-4*Math.abs(u.p1-.5)+1)*.5:fmm===1?1-4*Math.abs(u.p1-.5):fmm===2?o1:Math.random()*2-1;
  const d2=f2b*ISR*(1+fma*fs);u.p2+=d2;if(u.p2>=1)u.p2-=Math.floor(u.p2);if(u.p2<0)u.p2+=1;if((p.sync|0)&&wrap)u.p2=u.p1*f2b/f1;
  const o2=vrOsc(sh2,ws2,pw2,u.p2,Math.abs(d2),f2b);
  /* OSC3, 서브, 노이즈, 링 */
  let o3=0;if(o3m&&o3v>0){const d3=o3m===1?d2:mtof(nb+(p.o3st||0)+(p.o3dt||0)/127*.5+dtn)*ISR;u.p3+=d3;if(u.p3>=1)u.p3-=Math.floor(u.p3);
   o3=o3m===1?vrOsc(sh2,ws2,pw2,u.p3,d3,d3*SR):o3m===2?sawB(u.p3,d3):o3m===3?sqB(u.p3,d3,.5):o3m===4?Math.sin(2*Math.PI*u.p3):1-4*Math.abs(u.p3-.5);}
  u.ps+=d1*.5;if(u.ps>=1)u.ps-=1;const sub=(p.subw|0)?1-4*Math.abs(u.ps-.5):sqB(u.ps,d1*.5,.5);
  let nz=Math.random()*2-1;const nc=(p.nzc||0)/64;u.rc+=(nz-u.rc)*(nc<0?Math.pow(10,nc*2):1);nz=nc<0?u.rc*(1-nc*2):nc>0?nz-u.rc*nc*.9:nz;u.rh=nz;
  const ring=o1*o2;
  const xa=(o1*g1+sub*subv+ring*rgv)*.5*vin,xb=(o2*g2+o3*o3v+nz*nzv*.7)*.5*vin;const x=xa+xb+tiny();
  /* 필터 */let y1,out;
  if(ana){u.lad.run(rout===3?xa:x,gA,kl,1.2);y1=u.lad.y[np-1]*(1+kl*.25);}
  else if(rout===1){const a=vrF(u.a1,m1,x,gA,k1);y1=vrF(u.a2,m1,a,gA,1.848);}
  else y1=vrF(u.a1,m1,rout===3?xa:x,gA,k1);
  const s=VRSAT[sat]?VRSAT[sat](y1*sg)/(sat?Math.sqrt(sg):sg):y1;/* 포화(필터1 뒤), 이득 보상 */
  if(rout<=1){if(fb<0)out=s+(vrF(u.b,m2,s,gB,k2)-s)*(1+fb);else out=vrF(u.b,m2,s*(1-fb)+x*fb,gB,k2);}
  else{const y2=vrF(u.b,m2,rout===3?xb:x,gB,k2);out=s*Math.min(1,1-fb)+y2*Math.min(1,1+fb);}
  const pan=sp*(p.upan??64)/127+L2*(p.l2pan||0)/64;M+=out;Sd+=out*pan;}
 const g=ae*(.5+.5*v.vel)*.42/Math.sqrt(nu);v.sd=(v.sd||0)+Sd*g*.7;return M*g;}
Object.assign(ENG,{vir:[vrI,vrR,vrRel,vrRT]});POLY.vir=12;
HOOK.vir={prep(S,p,k){const t=(x,a,b)=>dX(x,a,b);
  k.vrFa=dAi((p.fa||0)<=0?1e-4:t(p.fa,.001,20));k.vrFd=dEc(t(p.fd??60,.002,30));k.vrFs=(p.fs??64)/127;k.vrFr=dEc(t(p.fr??40,.002,30));
  k.vrAa=dAi((p.aa||0)<=0?1e-4:t(p.aa,.001,20));k.vrAd=dEc(t(p.ad??60,.002,30));k.vrAs=(p.as??127)/127;k.vrAr=dEc(t(p.ar??40,.002,30));
  /* 서스테인 타임: 0 유지, ±64에서 약 0.1초에 끝까지 */const st=x=>x?Math.sign(x)/(SR*dX(64-Math.abs(x),.1,60,64)):0;k.vrFst=st(p.fst||0);k.vrAst=st(p.ast||0);
  k.vrPo=Math.exp(-1/(t(p.port||0,.002,3)*SR));k.vrL1r=t(p.l1r??64,.03,40);k.vrL2r=t(p.l2r??64,.03,40);k.vrL3r=t(p.l3r??70,.03,40);k.vrL3f=(p.l3fd||0)>0?t(p.l3fd,.02,6):0;},
 post(S,p,k,L,R,n){dDC(S,L,R,n);},
 lfo(S,p,k){if(!S.vrA){S.vrA={ph:0};S.vrB={ph:0};}lfoAdv(S.vrA,k.vrL1r);lfoAdv(S.vrB,k.vrL2r);S.vrl1=lfoS(p.l1w|0,S.vrA);S.vrl2=lfoS(p.l2w|0,S.vrB);}};

/* ---------------- Waldorf microQ / Microwave XT (wld) ----------------
   기준: Sound On Sound "Getting Creative With Waldorf Microwave Synths"(웨이브테이블 구조, 8비트 웨이브, 웨이브 엔벨로프, Quality 페이지),
        Sound On Sound "Waldorf Micro Q" 리뷰(발진기 3개, 필터 2개 직렬/병렬, LP/BP/HP/노치 12·24dB와 콤, 엔벨로프 4개, LFO 3개)
   - 웨이브테이블: 표 하나에 웨이브 64개. 앞 60개는 사용자 웨이브(키 웨이브 사이를 모양 보간으로 채움), 위 4개는 고정 아날로그 파형(PPG와 같은 삼각, 펄스, 사각, 톱니)
   - 웨이브는 8비트. 표 위치(STARTWAVE + 변조)는 보간하지 않고 계단으로 바뀐다. 계단 변조를 걸면 음색도 계단으로 바뀐다
   - Microwave XT: 발진기 2개(OSC2는 OSC1에 싱크), 필터는 디지털(LP/BP/HP 24dB, 둘째 필터는 6dB HP), 필터·앰프 ADSR, 루프가 되는 웨이브 엔벨로프, LFO 2개
   - microQ: 발진기 3개(펄스·톱니·삼각·사인 또는 웨이브테이블), OSC2를 OSC3에 싱크, 필터 2개 직렬/병렬(LP·BP·HP·노치 12/24dB, 콤 +/-), 링 모듈레이터
   - Quality: 출력 양자화(12비트 기본, 8비트, 깨끗함)
   근사
   - 원래 PPG·Waldorf 웨이브 데이터 대신 이 앱의 웨이브테이블 생성기(wtFrame)로 60개를 만들어 8비트로 줄임
   - 웨이브 재생은 128표본 웨이브를 보간 없이(0차 유지) 2배 오버샘플로 읽고, 높은 음은 배음을 줄인 표로 바꾼다. 웨이브 전환은 주기 시작에서
   - 웨이브 엔벨로프는 8단 대신 4단(루프 2–3단), microQ의 ADS1DS2R 대신 ADSR, 필터 구조(TPT SVF, 콤은 지연 되먹임), 노브 값 → 시간·주파수 곡선 */
const WLDT=[];const WLDN=128;
/* 표 t(wtFrame 종류)의 64개 웨이브를 배음 상한별(64, 32, 16, 8, 4)로 만들고 8비트로 */
function wldBuild(t){if(WLDT[t])return WLDT[t];const H=[64,32,16,8,4],out=H.map(()=>[]);const re=new Float64Array(WTN),im=new Float64Array(WTN);
 for(let w=0;w<64;w++){let base;
  if(w<60){base=wtFrame(t,w/59,w);}else{base=new Float64Array(WTN);for(let i=0;i<WTN;i++){const x=i/WTN;base[i]=w===60?1-4*Math.abs(x-.5):w===61?(x<.25?1:-1):w===62?(x<.5?1:-1):2*x-1;}}
  re.set(base);im.fill(0);fft(re,im,false);const sr=re.slice(),si=im.slice();let norm=1;
  H.forEach((h,L)=>{const r2=new Float64Array(WLDN),i2=new Float64Array(WLDN);for(let k=1;k<=Math.min(h,WLDN/2-1);k++){r2[k]=sr[k];i2[k]=si[k];r2[WLDN-k]=sr[WTN-k];i2[WLDN-k]=si[WTN-k];}
   fft(r2,i2,true);const s=WLDN/WTN;if(L===0){let m=0;for(let i=0;i<WLDN;i++)m=Math.max(m,Math.abs(r2[i]*s));norm=m>0?1/m:1;}
   const a=new Float32Array(WLDN);for(let i=0;i<WLDN;i++)a[i]=Math.round(cl(r2[i]*s*norm,-1,1)*127)/127;out[L].push(a);});}
 return WLDT[t]=out;}
const WLTB=[0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15];
function wldRead(T,w,ph,f2){/* f2: 2배 표본율에서 주파수 → 배음 상한 고르기 */let L=0;const mh=SR/Math.max(1,f2);while(L<4&&[64,32,16,8,4][L]>mh)L++;return T[L][w][(ph*WLDN)|0];}
function wlI(v,p,S){v.S=S;v.ph=[Math.random(),Math.random(),Math.random()];v.wv=[0,0];v.fe=new DEnv();v.ae=new DEnv();v.fe.on(1);v.ae.on(1);v.pc=v.tn;v.t=0;
 v.a1=new VSVF();v.a2=new SVF();v.b1=new VSVF();v.b2=new SVF();v.cb=[new Float32Array(4096),new Float32Array(4096)];v.cw=0;v.dec=new Dec2();v.we=0;v.ws=0;v.wt=0;v.sw_=[0,0,0];}
function wlRT(v){v.fe.on(1);v.ae.on(1);v.ws=0;v.wt=0;}/* 엔벨로프는 늘 0에서 다시(SOS 리뷰) */
function wlRel(v){v.fe.off();v.ae.off();v.ws=4;v.wt=0;v.w0=v.we;}
/* 필터 하나: 종류 0 lp24, 1 lp12, 2 bp24, 3 bp12, 4 hp24, 5 hp12, 6 notch24, 7 notch12, 8 comb+, 9 comb-, 10 hp6, 11 bypass */
function wlF(v,i,x,t,fc,r){if(t===11)return x;const g=gtan(fc);const A=i?v.b1:v.a1,Bq=i?v.b2:v.a2;
 if(t===10){return hp1(v,'h6'+i,x,fc);}
 if(t>=8){const buf=v.cb[i],N=4096,D=Math.min(N-2,Math.max(2,SR/fc));let rp=v.cw-D;if(rp<0)rp+=N;const j=rp|0,fr=rp-j;const d=buf[j]+(buf[(j+1)%N]-buf[j])*fr;const y=x+(t===8?1:-1)*r*.98*d;buf[v.cw]=th(y);return y*(1-r*.5);}
 const s24=t%2===0&&t<8,k=s24?.765*(1-1.02*r):2*Math.pow(1-r,1.4)-.004;A.run(x,g,k);const pick=(f)=>t<2?f.lp:t<4?f.bp:t<6?f.hp:f.lp+f.hp;let y=pick(A);
 if(s24){Bq.run(y,g,1.848);y=pick(Bq);}return y;}
function wlR(v,p,k,S){
 v.pc=(p.port||0)>0?v.tn+k.wlPo*(v.pc-v.tn):v.tn;v.cn=v.pc;v.t++;
 const fe=v.fe.tick(k.wlFa,k.wlFd,k.wlFs,k.wlFr,0),ae=v.ae.tick(k.wlAa,k.wlAd,k.wlAs,k.wlAr,0);
 if(v.ae.st===0){v.dead=true;return 0;}
 /* 웨이브 엔벨로프: 0 → L1(T1) → L2(T2) → L3(T3), 루프면 L3에서 다시 L2로. 건반을 떼면 T4 동안 L4로 */
 {const st=v.ws;if(st<4){const T=k.wlWt[st]||1e-4;v.wt+=ISR;const from=st===0?0:p['wl'+st]/127,to=(p['wl'+(st+1)]??0)/127;
   if(st<3){v.we=from+(to-from)*Math.min(1,v.wt/T);if(v.wt>=T){v.ws++;v.wt=0;}}else{v.we=p.wl3/127;if((p.wlp|0)&&v.wt>0){v.ws=1;v.wt=0;}}}
  else{const T=k.wlWt[3];v.wt+=ISR;v.we=v.w0+((p.wl4??0)/127-v.w0)*Math.min(1,v.wt/T);}}
 const L1=S.wll1,L2=S.wll2;
 const nb=v.pc+(p.tune||0)+S.bend+L1*(p.l1p||0)/64*12;
 const f=[mtof(nb+(p.o1s||0)),mtof(nb+(p.o2s||0)+(p.o2d||0)/64*.5),mtof(nb+(p.o3s||0))];
 const wm=v.we*(p.wenv||0)/64*64+L1*(p.wlfo||0)/64*32;/* 웨이브 위치 변조(웨이브 단위) */
 const sw=[(p.sw1??0)+wm,(p.sw2??0)+wm];
 const T1=wldBuild(WLTB[(p.wt1|0)&15]),T2=wldBuild(WLTB[(p.wt2|0)&15]);
 const md=[p.w1|0,p.w2|0,p.w3|0],gm=[(p.m1??127)/127,(p.m2||0)/127,(p.m3||0)/127],rg=(p.ring||0)/127,nz=(p.nz||0)/127,pw=cl(.5-(p.pw||0)/127*.47+L2*(p.l2pw||0)/64*.4,.03,.97);
 const ss=p.ssrc|0;let x=0;
 for(let i=0;i<2;i++){const o=[0,0,0];
  for(let j=2;j>=0;j--){if(j===2&&!gm[2]&&ss!==1)continue;const d=f[j]/(2*SR);let q=v.ph[j]+d;let wrap=false;if(q>=1){q-=1;wrap=true;}
   if(j===1){const sj=ss===1?2:0;if((p.sync|0)&&v.sw_[sj])q=v.ph[sj]*f[1]/f[sj];}
   v.ph[j]=q;v.sw_[j]=wrap;const m=md[j];
   if(m===0&&j<2){if(wrap||!v.wv[j]&&v.t<3)v.wv[j]=cl(Math.floor(sw[j]),0,63);o[j]=wldRead(j?T2:T1,v.wv[j],q,f[j]);}/* 계단: 주기 시작에서 웨이브를 바꾼다 */
   else{const mm=j===2?m:m-1;o[j]=mm===0?(q<pw?1:-1):mm===1?2*q-1:mm===2?1-4*Math.abs(q-.5):Math.sin(2*Math.PI*q);}}
  x=v.dec.run(o[0]*gm[0]+o[1]*gm[1]+o[2]*gm[2]+o[0]*o[1]*rg+(Math.random()*2-1)*nz*.6);}
 x*=.45;
 /* Quality: 출력 양자화 */const qb=[0,12,8][p.qual??1];if(qb){const s=1<<(qb-1);x=Math.round(x*s)/s;}
 if(p._mute)x=0;x+=tiny();if((p.drv||0)>0){const dg=1+(p.drv/127)*8;x=th(x*dg)/Math.sqrt(dg);}
 /* 필터 2개: 직렬/병렬 */
 const kt=(v.pc-60)/12;const fc1=20*Math.pow(2,(p.cut1??90)/127*10+kt*(p.kt1??32)/64+fe*(p.fe1||0)/64*7+L1*(p.l1c||0)/64*3);
 const fc2=20*Math.pow(2,(p.cut2??127)/127*10+kt*(p.kt1??32)/64+fe*(p.fe2||0)/64*7+L2*(p.l2c||0)/64*3);
 const y1=wlF(v,0,x,p.f1t|0,fc1,(p.res1||0)/127);let y;
 if((p.frt|0)===0)y=wlF(v,1,y1,p.f2t??11,fc2,(p.res2||0)/127);else y=(y1+wlF(v,1,x,p.f2t??11,fc2,(p.res2||0)/127))*.7;
 v.cw=(v.cw+1)%4096;
 return y*ae*(1+L2*(p.l2a||0)/64*.5)*(.55+.45*v.vel)*(p.vlm??110)/127*.6;}
Object.assign(ENG,{wld:[wlI,wlR,wlRel,wlRT]});POLY.wld=10;
HOOK.wld={prep(S,p,k){
  k.wlFa=dAi((p.fa||0)<=0?1e-4:dX(p.fa,.002,20));k.wlFd=dEc(dX(p.fd??60,.004,30));k.wlFs=(p.fs??64)/127;k.wlFr=dEc(dX(p.fr??40,.004,30));
  k.wlAa=dAi((p.aa||0)<=0?1e-4:dX(p.aa,.002,20));k.wlAd=dEc(dX(p.ad??60,.004,30));k.wlAs=(p.as??127)/127;k.wlAr=dEc(dX(p.ar??40,.004,30));
  k.wlWt=[1,2,3,4].map(i=>(p['we'+i]||0)<=0?1e-4:dX(p['we'+i],.002,20));
  k.wlPo=Math.exp(-1/(dX(p.port||0,.002,3)*SR));k.wlL1r=dX(p.l1r??60,.03,50);k.wlL2r=dX(p.l2r??60,.03,50);},
 post(S,p,k,L,R,n){dDC(S,L,R,n);},
 lfo(S,p,k){if(!S.wlA){S.wlA={ph:0};S.wlB={ph:0};}lfoAdv(S.wlA,k.wlL1r);lfoAdv(S.wlB,k.wlL2r);S.wll1=lfoS(p.l1w|0,S.wlA);S.wll2=lfoS(p.l2w|0,S.wlB);
  if((p.l1w|0)===4)S.wll1=S.wlA.sh||0;}};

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
