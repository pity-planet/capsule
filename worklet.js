/* ===== OR–4 dsp worklet ===== */
const SR=sampleRate, ISR=1/sampleRate;
/* CPU 부하(근사): 모든 처리기의 process 시간을 더해 오디오 시간 대비 비율로 낸다. 워크릿에 performance가 없으면 Date.now(1ms 단위)라 블록마다는 0 또는 1이지만 0.5초 평균은 맞는다 */
const CPU={t:0,t0:-1};const cpuNow=(typeof performance!=='undefined'&&performance.now)?()=>performance.now():()=>Date.now();
function regP(name,C,rep){const P=C.prototype.process;C.prototype.process=function(i,o,pp){const a=cpuNow();const r=P.call(this,i,o,pp);const d=cpuNow()-a;CPU.t+=d;
  if(rep){if(CPU.t0<0)CPU.t0=currentTime;const el=currentTime-CPU.t0;if(el>=.5){const v=CPU.t/(el*1000);this.port.postMessage({t:'cpu',v});CPU.t=0;CPU.t0=currentTime;}}return r;};registerProcessor(name,C);}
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
const PG=4096,PGS=12,PGM=4095,PG2=PG*2;
/* 8트랙 테이프. 트랙마다 스테레오(페이지 = 4096프레임, L R 번갈아 저장, 소리 없는 페이지는 null)
   입력도 트랙마다 하나씩(8개, 각 2채널). 녹음 대기(arm)는 트랙별이라 여러 트랙을 한 번에 따로 녹음할 수 있다
   off[t]: 그 트랙 입력이 늦게 도착하는 표본 수(마이크 지연 보정, 바운스 되먹임의 한 블록 지연) */
class TapeP extends AudioWorkletProcessor{
 constructor(o){super();const op=o.processorOptions||{};this.len=op.len|0;this.np=Math.ceil(this.len/PG);this.TN=op.tn||8;this.tr=[...Array(this.TN)].map(()=>new Array(this.np).fill(null));
  this.play=false;this.pos=0;this.fp=0;this.pend=null;this.ra=new Array(this.TN).fill(false);this.ro=new Array(this.TN).fill(0);this.rm=0;this.lo=false;this.li=0;this.lout=0;this.op=null;this.undo=[];this.redo=[];
  this.dirty=new Set();this.ldp=new Array(this.TN).fill(-1);this.cnt=0;this.clip=null;this.spd=1;this.tspd=1;this.wow=0;this.wph=0;this.fph=0;this.brk=0;
  this.port.onmessage=e=>this.msg(e.data);}
 st(){this.port.postMessage({t:'us',u:this.undo.length,r:this.redo.length});}
 msg(m){switch(m.t){
  case 'play':this.pend={at:m.at,pos:m.pos|0};this.brk=0;this.spd=this.tspd;break;
  case 'stop':this.endOp();if(m.brake&&this.play){this.brk=1;}else{this.play=false;this.pend=null;}this.report(currentTime);break;
  case 'loc':this.endOp();this.pos=cl(m.pos|0,0,this.len-1);this.fp=this.pos;this.report(currentTime);break;
  case 'rec':{const a=m.arm||[];let ch=m.mode!==this.rm;for(let t=0;t<this.TN;t++){const v=!!a[t];if(v!==this.ra[t])ch=true;this.ra[t]=v;this.ro[t]=(m.off&&m.off[t])|0;}if(ch)this.endOp();this.rm=m.mode|0;this.ar=this.ra.some(Boolean);break;}
  case 'loop':this.lo=m.on;this.li=m.i|0;this.lout=m.o|0;break;
  case 'spd':this.tspd=m.v;this.wow=m.wow||0;break;
  case 'undo':this.endOp();this.doU(this.undo,this.redo);break;
  case 'redo':this.endOp();this.doU(this.redo,this.undo);break;
  case 'lift':this.lift(m.tr,m.i|0,m.o|0,m.cut);break;
  case 'drop':this.drop(m.tr,m.pos|0);break;
  case 'erase':this.erase(m.tr,m.i|0,m.o|0);break;
  case 'rev':this.reverse(m.tr,m.i|0,m.o|0);break;
  case 'ed':this.edit(m);break;
  case 'get':this.port.postMessage({t:'tracks',id:m.id,tr:this.tr.map(a=>{const r=[];a.forEach((p,i)=>{if(p)r.push([i,p.slice()]);});return r;})});break;
  case 'set':this.endOp();this.tr=[...Array(this.TN)].map(()=>new Array(this.np).fill(null));(m.tr||[]).forEach((list,t)=>{if(t<this.TN)list.forEach(([i,d])=>{if(i<this.np)this.tr[t][i]=TapeP.st2(d);});});this.undo=[];this.redo=[];this.sendAll();this.st();break;
 }}
 /* 예전 프로젝트의 모노 페이지(4096)는 양쪽 채널에 같은 값으로 */
 static st2(d){if(d.length>=PG2)return d instanceof Float32Array?d:Float32Array.from(d);const o=new Float32Array(PG2);for(let k=0;k<PG&&k<d.length;k++){o[2*k]=d[k];o[2*k+1]=d[k];}return o;}
 sendAll(){const pk=this.tr.map(a=>{const o=new Float32Array(this.np*8);a.forEach((p,i)=>{if(p)this.peak(p,o,i*8);});return o;});this.port.postMessage({t:'pkall',pk});}
 peak(p,o,off){for(let k=0;k<8;k++){let m=0;for(let j=k*1024,e=j+1024;j<e;j++){const v=p[j]<0?-p[j]:p[j];if(v>m)m=v;}o[off+k]=m;}}
 flush(){if(!this.dirty.size)return;const items=[];this.dirty.forEach(key=>{const t=Math.floor(key/1e6),pg=key%1e6;const p=this.tr[t][pg];const o=new Float32Array(8);if(p)this.peak(p,o,0);items.push([t,pg,o]);});this.dirty.clear();this.ldp.fill(-1);this.port.postMessage({t:'pk',items});}
 /* 되돌리기 단위: 여러 트랙의 페이지를 한 번에 담는다(트랙 여러 개를 동시에 녹음해도 한 번에 되돌림) */
 beg(){if(!this.op)this.op={pages:new Map()};}
 snap(t,pg){const key=t*1e6+pg;if(!this.op.pages.has(key)){const p=this.tr[t][pg];this.op.pages.set(key,p?p.slice():null);}}
 endOp(){if(this.op&&this.op.pages.size){this.undo.push(this.op);if(this.undo.length>24)this.undo.shift();this.redo=[];this.st();}this.op=null;}
 doU(from,to){const op=from.pop();if(!op)return;const inv={pages:new Map()};op.pages.forEach((d,key)=>{const t=Math.floor(key/1e6),pg=key%1e6;inv.pages.set(key,this.tr[t][pg]||null);this.tr[t][pg]=d;this.dirty.add(key);});to.push(inv);this.st();}
 w(t,wp,l,r,mode){if(wp<0||wp>=this.len)return;const pg=wp>>>PGS;this.beg();this.snap(t,pg);let pa=this.tr[t][pg];if(!pa){if(l===0&&r===0)return;pa=this.tr[t][pg]=new Float32Array(PG2);}const j=(wp&PGM)<<1;
  if(mode){pa[j]+=l;pa[j+1]+=r;}else{pa[j]=l;pa[j+1]=r;}if(pg!==this.ldp[t]){this.dirty.add(t*1e6+pg);this.ldp[t]=pg;}}
 rd(t,p,c){const pa=this.tr[t][p>>>PGS];return pa?pa[((p&PGM)<<1)+c]:0;}
 region(t,i,o,fn){this.endOp();this.beg();for(let p=i;p<o;p++){const pg=p>>>PGS;this.snap(t,pg);fn(p,pg);}for(let pg=i>>>PGS;pg<=(o-1)>>>PGS;pg++)this.dirty.add(t*1e6+pg);this.endOp();}
 lift(t,i,o,cut){if(o<=i)return;const c=new Float32Array(2*(o-i));for(let p=i;p<o;p++){c[2*(p-i)]=this.rd(t,p,0);c[2*(p-i)+1]=this.rd(t,p,1);}this.clip=c;if(cut)this.region(t,i,o,(p,pg)=>{const pa=this.tr[t][pg];if(pa){const j=(p&PGM)<<1;pa[j]=0;pa[j+1]=0;}});this.port.postMessage({t:'clip',n:c.length>>1});}
 drop(t,pos){const c=this.clip;if(!c)return;const o=Math.min(this.len,pos+(c.length>>1));this.region(t,pos,o,(p,pg)=>{let pa=this.tr[t][pg];if(!pa)pa=this.tr[t][pg]=new Float32Array(PG2);const j=(p&PGM)<<1,k=2*(p-pos);pa[j]=c[k];pa[j+1]=c[k+1];});}
 erase(t,i,o){if(o<=i)return;this.region(t,i,o,(p,pg)=>{const pa=this.tr[t][pg];if(pa){const j=(p&PGM)<<1;pa[j]=0;pa[j+1]=0;}});}
 reverse(t,i,o){if(o<=i)return;const c=new Float32Array(2*(o-i));for(let p=i;p<o;p++){c[2*(p-i)]=this.rd(t,p,0);c[2*(p-i)+1]=this.rd(t,p,1);}this.region(t,i,o,(p,pg)=>{let pa=this.tr[t][pg];const k=2*(o-1-p);const l=c[k],r=c[k+1];if(!pa){if(l===0&&r===0)return;pa=this.tr[t][pg]=new Float32Array(PG2);}const j=(p&PGM)<<1;pa[j]=l;pa[j+1]=r;});}
 /* 구간 편집(페이드·게인·노멀라이즈·뒤집기·시간 넣기/빼기). 여러 트랙을 한 되돌리기 단위로 묶는다.
    바뀐 페이지는 새 배열로 바꾸고 옛 배열은 복사 없이 그대로 되돌리기에 넣는다. 전부 0이 된 페이지는 null로 */
 seg(t,i,o){const c=new Float32Array(2*(o-i)),A=this.tr[t];for(let p=i;p<o;){const pg=p>>>PGS,e=Math.min(o,(pg+1)<<PGS),pa=A[pg];if(pa)c.set(pa.subarray((p&PGM)<<1,(((e-1)&PGM)<<1)+2),2*(p-i));p=e;}return c;}
 repl(t,pg,a){const key=t*1e6+pg;if(!this.op.pages.has(key))this.op.pages.set(key,this.tr[t][pg]);let z=1;for(let k=0;k<PG2;k++)if(a[k]!==0){z=0;break;}this.tr[t][pg]=z?null:a;this.dirty.add(key);}
 put(t,i,c){const o=Math.min(this.len,i+(c.length>>1));for(let p=i;p<o;){const pg=p>>>PGS,e=Math.min(o,(pg+1)<<PGS),old=this.tr[t][pg];const a=old?old.slice():new Float32Array(PG2);a.set(c.subarray(2*(p-i),2*(e-i)),(p&PGM)<<1);this.repl(t,pg,a);p=e;}}
 /* 시간 넣기(ins)는 [i,o)에 무음을 넣고 뒤를 o-i만큼 민다(테이프 끝을 넘는 부분은 잘림). 빼기는 [i,o)를 지우고 뒤를 당긴다
    넣기는 뒤에서부터, 빼기는 앞에서부터 페이지를 만들어야 아직 안 바뀐 원본을 읽는다. 내용이 있는 마지막 페이지까지만 돈다 */
 shift(t,i,o,ins){const d=o-i,A=this.tr[t],L=this.len;let last=-1;for(let q=A.length-1;q>=0;q--)if(A[q]){last=q;break;}if(last<0||((last+1)<<PGS)<=i)return;
  const g0=i>>>PGS,g1=Math.min(this.np-1,ins?last+(d>>>PGS)+1:last);
  const mk=pg=>{const p0=Math.max(i,pg<<PGS),p1=Math.min(L,(pg+1)<<PGS);const sa=ins?Math.max(i,p0-d):p0+d,sb=ins?p1-d:p1+d;let any=!!A[pg];if(!any&&sb>sa)for(let q=sa>>>PGS;q<=((sb-1)>>>PGS)&&q<A.length;q++)if(A[q]){any=true;break;}if(!any)return;
   const old=A[pg],a=old?old.slice():new Float32Array(PG2);for(let p=p0;p<p1;p++){const s=ins?p-d:p+d,j=(p&PGM)<<1;let l=0,r=0;if(!(ins&&p<o)&&s<L){const q=A[s>>>PGS];if(q){const k=(s&PGM)<<1;l=q[k];r=q[k+1];}}a[j]=l;a[j+1]=r;}this.repl(t,pg,a);};
  if(ins)for(let pg=g1;pg>=g0;pg--)mk(pg);else for(let pg=g0;pg<=g1;pg++)mk(pg);}
 edit(m){const i=cl(m.i|0,0,this.len),o=cl(m.o|0,0,this.len),n=o-i;if(n<=0)return;const ts=(m.trs||[]).filter(t=>t>=0&&t<this.TN);if(!ts.length)return;this.endOp();this.op={pages:new Map()};
  const sh=m.sh|0,cv=x=>sh===1?x*x:sh===2?.5-.5*Math.cos(Math.PI*x):x;/* 페이드 모양: 0 직선, 1 제곱, 2 s자 */
  if(m.op==='ins'||m.op==='del')ts.forEach(t=>this.shift(t,i,o,m.op==='ins'));
  else{const S=ts.map(t=>this.seg(t,i,o));let g=Math.pow(10,(+m.v||0)/20);
   if(m.op==='norm'){/* 여러 트랙이면 고른 트랙 전체의 최댓값 하나로 맞춘다(트랙 사이 균형 유지) */let pk=0;S.forEach(c=>{for(let k=0;k<c.length;k++){const v=c[k]<0?-c[k]:c[k];if(v>pk)pk=v;}});if(pk<1e-6){this.op=null;return;}g/=pk;}
   S.forEach((c,j)=>{if(m.op==='rev'){for(let a=0,b=n-1;a<b;a++,b--){let x=c[2*a];c[2*a]=c[2*b];c[2*b]=x;x=c[2*a+1];c[2*a+1]=c[2*b+1];c[2*b+1]=x;}}
    else for(let k=0;k<n;k++){const f=m.op==='fin'?cv(k/n):m.op==='fout'?cv(1-(k+1)/n):g;c[2*k]*=f;c[2*k+1]*=f;}this.put(ts[j],i,c);});}
  this.endOp();this.sendAll();this.dirty.clear();}
 report(time){this.port.postMessage({t:'pos',pos:this.fp,time,play:this.play,spd:this.spd});}
 process(ins,outs){const n=outs[0][0].length;const TN=this.TN;const t0=currentTime;
  let start=-1;if(this.pend){const idx=Math.round((this.pend.at-t0)*SR);if(idx<n)start=Math.max(0,idx);}
  for(let i=0;i<n;i++){
   if(i===start){this.play=true;this.fp=this.pend.pos;this.pend=null;}
   if(!this.play){for(let t=0;t<TN;t++){const O=outs[t];O[0][i]=0;if(O[1])O[1][i]=0;}continue;}
   if(this.brk){this.spd*=0.99985;if(Math.abs(this.spd)<0.02){this.play=false;this.brk=0;this.spd=this.tspd;for(let t=0;t<TN;t++){const O=outs[t];O[0][i]=0;if(O[1])O[1][i]=0;}continue;}}
   else this.spd+=(this.tspd-this.spd)*0.0006;
   let sp=this.spd;if(this.wow>0){this.wph+=0.55*ISR;this.fph+=6.3*ISR;sp*=1+this.wow*(0.004*Math.sin(this.wph*6.2832)+0.0012*Math.sin(this.fph*6.2832));}
   const fp=this.fp;/* 녹음 중에는 wow를 테이프 진행에 걸지 않는다(1배속이면 그대로 기록) */const unity=(Math.abs(sp-1)<1e-3||(this.ar&&Math.abs(this.spd-1)<1e-3))&&!this.brk;
   if(unity){const p=Math.round(fp),pg=p>>>PGS,j=(p&PGM)<<1;
    for(let t=0;t<TN;t++){const pa=this.tr[t][pg];let l=pa?pa[j]:0,r=pa?pa[j+1]:0;
     if(this.ra[t]){const a=ins[t];const xl=a&&a[0]?a[0][i]:0,xr=a&&a[1]?a[1][i]:xl;if(this.rm===0){l=0;r=0;}this.w(t,p-this.ro[t],xl,xr,this.rm);}
     const O=outs[t];O[0][i]=l;if(O[1])O[1][i]=r;}
   }else{const p0=Math.floor(fp),fr=fp-p0,p1=Math.min(this.len-1,p0+1);
    for(let t=0;t<TN;t++){const a0=this.rd(t,p0,0),b0=this.rd(t,p1,0),a1=this.rd(t,p0,1),b1=this.rd(t,p1,1);const O=outs[t];O[0][i]=a0+(b0-a0)*fr;if(O[1])O[1][i]=a1+(b1-a1)*fr;}
    /* 배속 녹음: 이번 표본 동안 테이프가 지나간 정수 위치마다 기록(빠르면 같은 값으로 채우고, 느리면 건너뜀) */
    if(this.ar&&sp>0&&!this.brk){const q0=Math.ceil(fp),q1=Math.ceil(fp+sp);for(let t=0;t<TN;t++)if(this.ra[t]){const a=ins[t];const xl=a&&a[0]?a[0][i]:0,xr=a&&a[1]?a[1][i]:xl;for(let q=q0;q<q1;q++)this.w(t,q-this.ro[t],xl,xr,this.rm);}}}
   let np=fp+(unity?1:sp);if(unity)np=Math.round(np);
   if(this.lo&&this.lout>this.li){if(sp>0&&fp<this.lout&&np>=this.lout)np=this.li+(np-this.lout);else if(sp<0&&fp>=this.li&&np<this.li)np=this.lout-(this.li-np);}
   if(np>=this.len-1||np<0){this.play=false;this.endOp();this.port.postMessage({t:'end'});np=cl(np,0,this.len-1);}
   this.fp=np;}
  this.pos=Math.round(this.fp);
  if(++this.cnt%3===0)this.report(t0+n*ISR);
  if(this.cnt%10===0)this.flush();
  return true;}}
regP('tape',TapeP,1);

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
const ENG={dx7:[dxI,dxR,dxRel,dxRT],sh1:[shI,shR,shRel,shRT],ms2:[msI,msR,msRel,msRT],jn6:[jnI,jnR,jnRel,jnRT],tb3:[t3I,t3R,t3Rel,t3RT],mgd:[mgI,mgR,mgRel,mgRT],va:[vaI,vaR],fm6:[fmI,fmR,fmRel,fmRT],opl:[oplI,oplR,fmRel,fmRT],sid:[sidI,sidR],psg:[psgI,psgR],organ:[orgI,orgR,orgRel],ep:[epI,epR],pluck:[plI,plR],smp:[smpI,smpR],trk:[trkI,trkR],inp:[inpI,inpR],drum:[null,drR],acou:[acI,acR,null,acRT],piano:[pnI,pnR,pnRel]};
const POLY={dx7:16,sh1:1,ms2:1,jn6:6,tb3:1,mgd:1,piano:10,acou:10,va:10,fm6:12,opl:12,sid:6,psg:6,organ:14,ep:12,pluck:12,smp:16,trk:8,inp:1};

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
  case 'eng':this.e=m.e;this.vs=[];this.held=[];this.p=Object.assign({},m.p);this.base=Object.assign({},m.p);if(m.e==='va'||m.e==='inp'){buildWT(this.p.wt);}break;
  case 'p':this.base[m.k]=m.v;this.p[m.k]=m.v;if(m.k==='wt'||m.k==='wa'||m.k==='wb')buildWT(m.v);break;
  case 'ev':this.q.push(m);if(this.q.length>1)this.q.sort((a,b)=>a.at-b.at);break;
  case 'pa':/* 시간 지정 파라미터(시퀀서 파라미터 락): base는 두고 p만 바꾼다 */if(!m.at){this.p[m.k]=m.v;break;}this.q.push({k:'p',key:m.k,v:m.v,at:m.at});if(this.q.length>1)this.q.sort((a,b)=>a.at-b.at);break;
  case 'panic':this.q=[];this.vs=[];this.held=[];if(this.tk)this.tk.on=false;break;
  case 'soft':this.q=this.q.filter(x=>x.k==='off');this.held=[];this.vs.forEach(v=>this.rel(v));break;
  case 'reg':this.reg=m.r||[];break;
  case 'song':this.song=m.s;this.tk=null;break;
  case 'mods':this.mods=(m.m||[]).map(x=>Object.assign({ph:0,sv:0,lp:0},x));this.p=Object.assign({},this.base);break;
  case 'modv':if(this.mods[m.i])this.mods[m.i].v=m.v;break;
  case 'beat':this.bt={t:m.at,b:m.b,bpm:m.bpm};break;
  case 'bend':this.bend=m.v;break;case 'mw':this.mw=m.v;break;
 }}
 prep(){const p=this.p,k=this.k,n=128;
  for(const m of this.mods){let l;if(m.src==='ext'){l=m.v||0;}else{if(m.div>0){/* 박자 동기: 박자 기준(전송 위치)에서 위상을 바로 계산해 마디에 맞물린다 */const B=this.bt;const bt=B?B.b+(currentTime-B.t)*B.bpm/60:currentTime*2;let ph=bt/m.div;ph-=Math.floor(ph);if(ph<m.ph)m.sv=Math.random()*2-1;m.ph=ph;}else{m.ph+=m.rate*n*ISR;if(m.ph>=1){m.ph-=Math.floor(m.ph);m.sv=Math.random()*2-1;}}switch(m.sh|0){case 0:l=sn(m.ph);break;case 1:l=1-4*Math.abs(m.ph-0.5);break;case 2:l=2*m.ph-1;break;case 3:l=m.ph<.5?1:-1;break;case 4:l=m.sv;break;default:{m.lp+=(m.sv-m.lp)*0.05;l=m.lp;}}}
   const b=this.base[m.k];if(b==null)continue;let nv;if(m.c==='exp'){const nb=Math.log(b/m.min)/Math.log(m.max/m.min);nv=m.min*Math.pow(m.max/m.min,cl(nb+l*m.d,0,1));}else nv=cl(b+l*m.d*(m.max-m.min),m.min,m.max);p[m.k]=nv;}
  ek(p.a,p.d,p.s,p.r,k.ae);ek(p.fa??.01,p.fd??.3,p.fs??0,p.fr??.3,k.fe);k.ae.an=k.fe.an=this.e==='va'?1:0;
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
 handle(m){switch(m.k){case 'on':this.on(m);break;case 'off':this.off(m);break;case 'p':this.p[m.key]=m.v;break;
  case 'tplay':if(this.song){/* 전용 엔진이 HOOK[엔진].Trk로 재생기를 바꿀 수 있다(ptk: ProTracker) */const TC=(HOOK[this.e]&&HOOK[this.e].Trk)||Trk;this.tk=new TC(this.song);this.tk.on=true;}break;case 'tstop':this.tk=null;break;}}
 process(ins,outs){const o=outs[0];const L=o[0],R=o[1]||o[0];const n=L.length;const inp=this.inp=ins[0]&&ins[0][0];this.prep();const p=this.p,k=this.k;const t0=currentTime;const R_=(ENG[this.e]||ENG.va)[1];
  let nextT=this.q.length?this.q[0].at:1e9;const arp=this.arpOn();let pk=0;
  for(let i=0;i<n;i++){const ti=t0+i*ISR;
   while(nextT<=ti){this.handle(this.q.shift());nextT=this.q.length?this.q[0].at:1e9;}
   this.lfoTick();
   if(arp&&this.held.length){this.aC+=p.arp*ISR;if(this.aC>=1){this.aC-=1;this.aI++;const v=this.vs.find(x=>!x.rel&&!x.dead&&!x.kill);if(v){const nn=this.held[this.aI%this.held.length];v.cn=v.tn=nn;}}}
   let l=0,r=0;
   for(let j=this.vs.length-1;j>=0;j--){const v=this.vs[j];let s=R_(v,p,k,this);if(!(s<1e4&&s>-1e4)){/* 엔진이 NaN·발산을 내면 그 보이스만 버린다 */s=0;v.dead=true;this.nanV=(this.nanV||0)+1;}if(v.kill){s*=1-v.kill/96;if(++v.kill>=96)v.dead=true;}if(v.dead){this.vs.splice(j,1);continue;}l+=s*v.pl;r+=s*v.pr;if(v.sd){l+=v.sd;r-=v.sd;v.sd=0;}}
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
  if(!(pk<1e4)){/* 블록 전체가 NaN·발산이면 무음으로 바꾸고 보이스와 후처리 상태를 비운다 */L.fill(0);R.fill(0);pk=0;this.vs=[];scrub(this,0);this.nanB=(this.nanB||0)+1;if(!(currentTime-(this.nt??-9)<.5)){this.nt=currentTime;this.port.postMessage({t:'nan',e:this.e});}}
  this.meter=Math.max(pk*0.5,this.meter*0.9);if(++this.mc%12===0)this.port.postMessage({t:'m',v:this.meter,nv:this.vs.length,nan:(this.nanV||0)+(this.nanB||0)});
  return true;}}
regP('synth',SynthP);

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
 cap:class{constructor(){this.p={};this.on=false;this.buf=[];this.n=0;this.max=SR*30;this.pk=0;this.pc=0;}
  /* at(초): 그 시각의 표본부터 담기 시작, len(표본): 그만큼 담으면 저절로 끝내고 보냄(리샘플이 마디에 맞물리게) */
  msg(m,port){if(m.t==='cap'){if(m.on){this.on=true;this.buf=[];this.bufR=[];this.st=!!m.st;this.n=0;this.max=(m.max||30)*SR;this.at=m.at||0;this.len=m.len||0;this.id=m.id;}else if(this.on||this.buf.length){this.on=false;this.fin(m.id);}}}
  fin(id){const o=new Float32Array(this.n);let off=0;for(const c of this.buf){o.set(c,off);off+=c.length;}
   if(this.st){const r=new Float32Array(this.n);off=0;for(const c of this.bufR){r.set(c,off);off+=c.length;}this.port.postMessage({t:'cap',d:o,r,id},[o.buffer,r.buffer]);}else this.port.postMessage({t:'cap',d:o,id},[o.buffer]);this.buf=[];this.bufR=[];}
  run(iL,iR,L,R,n){let pk=0;for(let i=0;i<n;i++){L[i]=iL[i];R[i]=iR[i];const a=Math.abs(iL[i]);if(a>pk)pk=a;}
   if(this.on&&this.n<this.max){let o=0,e=n;if(this.at){const ct=currentTime;if(ct+n/SR<=this.at)e=0;else{o=Math.min(n,Math.max(0,Math.round((this.at-ct)*SR)));this.at=0;}}
    if(this.len)e=Math.min(e,o+this.len-this.n);
    if(e>o){if(this.st){this.buf.push(Float32Array.from(iL.subarray(o,e)));this.bufR.push(Float32Array.from(iR.subarray(o,e)));}else{const c=new Float32Array(e-o);for(let i=o;i<e;i++)c[i-o]=(iL[i]+iR[i])*0.5;this.buf.push(c);}this.n+=e-o;}
    if(this.len&&this.n>=this.len){this.on=false;this.fin(this.id);}}
   this.pk=Math.max(pk,this.pk*0.9);if(++this.pc%10===0&&this.port)this.port.postMessage({t:'lvl',v:this.pk});}},
};
/* NaN 복구: 객체의 숫자 필드, 타입 배열, 한 단계 아래 객체까지 NaN·무한대를 0으로 */
function scrub(o,d){if(!o||d>3)return;for(const key of Object.keys(o)){const x=o[key];if(typeof x==='number'){if(!isFinite(x))o[key]=0;}else if(x&&(x instanceof Float32Array||x instanceof Float64Array)){for(let i=0;i<x.length;i++)if(!isFinite(x[i]))x[i]=0;}
 else if(Array.isArray(x)){if(key!=='q'&&key!=='vs')x.forEach(y=>{if(y&&typeof y==='object')scrub(y,d+1);});}else if(x&&typeof x==='object'&&key!=='port'&&key!=='p'&&key!=='song'&&key!=='sc')scrub(x,d+1);}}
class FxP extends AudioWorkletProcessor{constructor(o){super();const m=(o.processorOptions||{}).mode;const C=FXM[m]||FXM.crush;this.d=new C();this.d.port=this.port;this.d.pc=0;
  this.port.onmessage=e=>{const d=e.data;if(d.t==='p')this.d.p[d.k]=d.v;else if(d.t==='ps')Object.assign(this.d.p,d.p);else if(this.d.msg)this.d.msg(d,this.port);};}
 /* 두 번째 입력이 있으면(컴프 사이드체인) this.d.sc로 넘긴다. 연결되지 않은 입력은 채널이 0개 */
 process(ins,outs){const i=ins[0],o=outs[0];const L=o[0],R=o[1]||o[0];const n=L.length;const iL=(i&&i[0])||ZERO,iR=(i&&i[1])||iL;this.d.sc=ins[1];this.d.run(iL,iR,L,R,n);
  /* 이펙트가 NaN·발산을 내면 입력을 그대로 통과시키고 내부 상태를 비운다 */let ok=true;for(let j=0;j<n;j+=16)if(!(Math.abs(L[j])+Math.abs(R[j])<1e4)){ok=false;break;}if(ok&&!(Math.abs(L[n-1])+Math.abs(R[n-1])<1e4))ok=false;if(!ok){L.set(iL.subarray(0,n));if(R!==L)R.set(iR.subarray(0,n));scrub(this.d,0);if(!(currentTime-(this.nt??-9)<.5)){this.nt=currentTime;this.port.postMessage({t:'nan'});}}return true;}}
regP('fxp',FxP);

/* ===================== 아날로그 전용 엔진 공용 부품 (jp8, ps6, mpl, ody, aj2, cs8, mlg) =====================
   이름은 모두 ana로 시작한다(다른 엔진 파일과 겹치지 않게).
   - AnaOsc: 톱니·펄스·삼각·사인 발진기. 불연속점(톱니 되돌림, 펄스 가장자리, 하드 싱크 리셋)마다 2점 polyBLEP을 정확한 위치에 넣는다.
     싱크 리셋까지 대역 제한하려고 출력은 한 표본 늦다. 삼각의 꺾이는 점은 보정하지 않는다(배음이 1/n²로 줄어 앨리어싱이 작음)
   - AnaLad: 4단 1극 직렬 + 4단 출력에서 되먹임(트랜지스터·OTA 래더 공통 구조, wk.js NLad와 같은 식과 주파수 보정표). 2단 출력(-12dB) 탭 가능
   - AnaSVF: 2극 상태 변수 필터(TPT). 대역통과 적분기에 포화를 넣어 공진이 커지면 진폭이 제한된다
   - AnaBBD: BBD 지연선 근사(앞뒤 저역 통과 + 선형 보간 지연) */
const anaNv=(w,ph,pw)=>w===0?2*ph-1:w===1?(ph<pw?1:-1):w===2?1-4*Math.abs(ph-.5):Math.sin(2*Math.PI*ph);
class AnaOsc{constructor(ph){this.ph=ph??Math.random();this.pn=0;this.pc=0;this.wd=-1;this.w=0;this._cp=0;this._cc=0;}
 /* dt: 위상 증가량, w: 0 톱니 1 펄스 2 삼각 3 사인, pw: 펄스 폭(0–1), sd: 이 표본 안에서 주 발진기가 되돌아간 뒤 지난 시간(표본 단위, 없으면 -1) */
 /* 표본마다 함수를 새로 만들지 않도록 누적값을 필드에 둔다(예전 클로저 구현과 같은 계산) */
 _ev(h,d){this._cp+=h*.5*d*d;this._cc+=h*.5*(2*d-d*d-1);}
 /* a에서 b까지 위상이 지날 때 생기는 불연속. base는 b 시점부터 현재 표본까지 남은 시간 */
 _seg(a,b,base,dt,w,pw){if(w===1&&a<pw&&b>=pw)this._ev(-2,(b-pw)/dt+base);
  if(b>=1){const d=(b-1)/dt+base;if(w===0)this._ev(-2,d);else if(w===1)this._ev(2,d);this.wd=d;b-=1;if(w===1&&b>=pw)this._ev(-2,(b-pw)/dt+base);}return b;}
 run(dt,w,pw,sd){const a=this.ph;this._cp=0;this._cc=0;this.wd=-1;let b;
  if(sd>=0&&sd<1){const pe=this._seg(a,a+dt*(1-sd),sd,dt,w,pw);const h=anaNv(w,0,pw)-anaNv(w,pe,pw);if(h!==0)this._ev(h,sd);b=this._seg(0,dt*sd,0,dt,w,pw);this.wd=sd;}
  else b=this._seg(a,a+dt,0,dt,w,pw);
  this.ph=b;const o=this.pn+this.pc+this._cp;this.pn=anaNv(w,b,pw);this.pc=this._cc;return o;}}
/* 래더: x 입력, fc 컷오프(Hz), r 공진(1 근처에서 자기 발진), drive 입력 이득, tap 2 또는 4(출력 단) */
class AnaLad{constructor(){this.s=new Float64Array(4);this.x1=0;}
 run(x,fc,r,drive,tap){const g=1-Math.exp(-Math.PI*ladTune(cl(fc,5,SR*.45))/SR);const s=this.s;let o=0;const x0=this.x1;this.x1=x;const t=tap===2?1:3;
  for(let k=0;k<2;k++){const xi=k?x:(x0+x)*.5;const u=th(drive*xi-4*r*s[3]);const t0=th(s[0]),t1=th(s[1]),t2=th(s[2]);s[0]+=g*(u-t0);s[1]+=g*(t0-th(s[1]));s[2]+=g*(t1-th(s[2]));s[3]+=g*(t2-th(s[3]));o+=s[t];}
  return o*.5;}}
/* 2극 SVF: q는 0..1(1 근처에서 자기 발진). 반환 없음, lp·bp·hp 필드에 결과 */
class AnaSVF{constructor(){this.z1=0;this.z2=0;this.lp=0;this.bp=0;this.hp=0;}
 run(x,fc,q,sat){const g=Math.tan(Math.PI*cl(fc,5,SR*.45)*ISR);const k=2-2.04*cl(q,0,1);const h=1/(1+g*(g+k));
  const hp=(x-(k+g)*this.z1-this.z2)*h;let bp=g*hp+this.z1;if(sat)bp=th(bp*sat)/sat;const lp=g*bp+this.z2;this.z1=g*hp+bp;this.z2=g*bp+lp;
  if(sat){this.z1=th(this.z1*sat)/sat;}this.lp=lp;this.bp=bp;this.hp=hp;return lp;}}
/* BBD 지연선: 지연(ms)을 바꾸면 피치가 흔들린다. lpf는 BBD 앞뒤 저역 통과(클럭 잡음 제거 필터) 주파수 */
class AnaBBD{constructor(lpf,maxMs){this.N=1<<Math.ceil(Math.log2((maxMs||30)*.001*SR+4));this.b=new Float32Array(this.N);this.w=0;this.a=new BQ2().lp(lpf||9000,.7071,SR);this.c=new BQ2().lp(lpf||9000,.7071,SR);}
 run(x,ms){const M=this.N-1;this.b[this.w]=this.a.run(x);let r=this.w-ms*.001*SR;if(r<0)r+=this.N;const i=r|0,f=r-i;const y=this.b[i&M]+(this.b[(i+1)&M]-this.b[i&M])*f;this.w=(this.w+1)&M;return this.c.run(y);}}
/* 키 팔로가 있는 엔벨로프 시간: 기준음(c4 = 60)보다 높으면 짧아진다. amt 1이면 옥타브당 시간이 반(근사) */
const anaKf=(t,n,amt)=>t*Math.pow(2,-amt*(n-60)/12);
/* 발진기 드리프트: 매우 느린 무작위 이동(센트 단위 값) */
function anaDrift(o,c){if(Math.random()<3e-5)o.dt=(Math.random()*2-1)*c;o.d=(o.d||0)+((o.dt||0)-(o.d||0))*2e-5;return o.d;}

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

/* ===================== 롬플러 공용 부품: scv(GM/GS 사운드 모듈), km1(M1 워크스테이션) =====================
   두 기기 모두 ROM의 PCM 멀티샘플을 재생하고 필터·엔벨로프를 거는 구조다. ROM 데이터는 쓸 수 없어서 소스를 합성한다(근사).
   - 'l' 루프 소스: 배음 목록 × 고정 주파수 포먼트로 한 주기 파형표를 만든다. 옥타브(멀티샘플 구역)마다 따로 만들어서
     구역 안에서는 포먼트가 음높이를 따라 움직이고 구역 경계에서 바뀐다(샘플을 옮겨 재생하는 롬플러의 성격). 배음은 구역 맨 위 음 기준으로 나이퀴스트 아래만
   - 'm' 모달 소스: 부분음(비, 진폭, 감쇠초) 합. 샘플 자체에 들어 있는 자연 감쇠(피아노, 말렛, 뜯는 현)를 흉내 낸다. B는 현의 비배음성
   - 어택 잡음(an), 피치 엔벨로프(pe), 고정 주파수(fix, 타악기)
   파셜 = 소스 → TVF(2극 저역, 키 팔로, 엔벨로프) → TVA(ADSR). 악기 = 파셜 1–2개 + 비브라토 */
const ROMT=new Map();
/* 포먼트: [[중심Hz, 폭(옥타브), 이득dB]...], tl: 1kHz 위 옥타브당 감쇠 dB */
function romF(f,fm,tl){let g=0;if(fm)for(const[c,b,d]of fm){const x=Math.log2(f/c)/b;g+=d*Math.exp(-x*x);}if(tl&&f>1000)g-=tl*Math.log2(f/1000);return Math.pow(10,g/20);}
/* 구역 z(옥타브)의 파형표: 1024점 + 끝 복사 */
function romTbl(P,z){const key=P.id+'|'+z;let t=ROMT.get(key);if(t)return t;const N=1024;t=new Float32Array(N+1);
 const ftop=mtof(12*z+14),fc=mtof(12*z+6);const H=Math.min(160,Math.max(1,Math.floor(SR*.45/ftop)));let mx=0;const amp=[];
 for(let h=1;h<=H;h++){let a=P.hs(h);if(!a)continue;a*=romF(h*fc,P.fm,P.tl);amp.push([h,a,(P.ph?h*h*.37:0)]);}
 for(let i=0;i<N;i++){const x=2*Math.PI*i/N;let s=0;for(const[h,a,o]of amp)s+=a*Math.sin(h*x+o);t[i]=s;mx=Math.max(mx,Math.abs(s));}
 for(let i=0;i<N;i++)t[i]/=mx||1;t[N]=t[0];if(ROMT.size>600)ROMT.clear();ROMT.set(key,t);return t;}
let ROMID=0;
/* 파셜 만들기. o: a,d,s,r(초, 0–1) fc(C4에서 Hz) q kf fe(옥타브) fd lv det(센트) oct an:[크기,감쇠,Hz,Q] pe:[반음,초] tr:[Hz,깊이] fix(Hz) dr(드라이브) */
const romL=(hs,fm,o)=>Object.assign({t:'l',hs,fm,id:++ROMID,a:.005,d:1,s:1,r:.3,fc:18000,q:.7,kf:0,fe:0,fd:.5,lv:1},o);
const romM=(md,o)=>Object.assign({t:'m',md,a:.001,d:30,s:1,r:.3,fc:18000,q:.7,kf:0,fe:0,fd:.5,lv:1,ks:.5},o);
const romN=(o)=>Object.assign({t:'n',a:.001,d:30,s:1,r:.2,fc:18000,q:.7,kf:0,fe:0,fd:.5,lv:1},o);/* 잡음만(타악기·효과음) */
/* 배음 모양 */
const RH={saw:h=>1/h,sq:h=>h&1?1/h:0,tri:h=>h&1?1/(h*h):0,sin:h=>h===1?1:0,pl:h=>Math.abs(Math.sin(Math.PI*h*.2))/h,
 sat:h=>1/Math.pow(h,.75),rd:h=>(h&1?1:.25)/h,dark:h=>1/(h*h),org:(D)=>{const F=[.5,1.5,1,2,3,4,5,6,8];const m={};D.forEach((d,i)=>{if(d>0){const hh=F[i]*2;m[hh]=(m[hh]||0)+Math.pow(10,(d-8)*3/20);}});return h=>m[h]||0;}};
/* 포먼트 묶음 */
const RF={str:[[450,1.2,6],[1200,1,3],[2900,.9,5]],vla:[[350,1.2,7],[1000,1,3],[2400,1,4]],vc:[[250,1.2,8],[800,1,3],[2000,1,3]],
 brs:[[1100,1.3,8]],tpt:[[1300,1,9],[2700,.8,4]],tbn:[[550,1,8],[1200,1,4]],hrn:[[400,1,8],[900,1,2]],
 aah:[[730,.45,12],[1090,.45,9],[2440,.45,6]],ooh:[[320,.45,12],[870,.45,6],[2240,.45,3]],sax:[[650,1,8],[1800,1,6]],
 obo:[[1100,.6,12],[2800,.7,6]],bsn:[[480,.7,10],[1200,.8,4]],cla:[[1500,1,4]],fl:[[800,1.5,3]],acc:[[1300,1,6],[3000,.8,4]],nas:[[1800,.6,10]]};
/* 보이스 시작: 악기 I = {p:[파셜...], vb:[Hz, 반음, 지연초]} */
function romVI(v,I,o){/* o: n(노트), cut(옥타브 오프셋), ta, td, tr(시간 배율), vsf(벨로시티→TVF), fixN */v.ps=[];const n=v.n;
 for(const P of I.p){const q={P,t:0,ph:Math.random(),ev:0,es:1,fe:0,lp:new SVF(),nz:new SVF(),na:0,lv:P.lv,h:[]};
  const tm=x=>Math.max(.0005,x);q.aI=1/Math.max(1,tm(P.a*o.ta)*SR);q.dc=Math.exp(-6.9078/Math.max(1,tm(P.d*o.td)*SR));q.rc=Math.exp(-6.9078/Math.max(1,tm(P.r*o.tr)*SR));q.fdc=Math.exp(-1/Math.max(1,P.fd*SR));
  const f0=P.fix||mtof(n+(P.oct||0)*12);
  if(P.t==='l'){q.tb=romTbl(P,Math.max(0,Math.min(10,Math.floor((n+(P.oct||0)*12)/12))));}
  if(P.t==='m'){const kd=Math.pow(2,-(n-60)/12*P.ks);for(const[r,a,d]of P.md){const rr=P.B?r*Math.sqrt(1+P.B*r*r):r;if(f0*rr>SR*.45)continue;q.h.push({r:rr,a,ph:Math.random(),c:Math.exp(-1/Math.max(1,d*kd*SR))});}}
  if(P.an){q.na=P.an[0];q.nc=Math.exp(-1/Math.max(1,P.an[1]*SR));q.ng=gtan(P.an[2]*(P.anK?f0/261.6:1));q.nk=1/(P.an[3]||1);}
  q.cut=P.fc*Math.pow(2,P.kf*(n-60)/12+(o.cut||0)+(o.vsf||0)*(v.vel-.75));v.ps.push(q);}}
function romVR(v,k,bend,pm,S){let out=0,alive=false;const rel=v.rel;
 for(const q of v.ps){const P=q.P;q.t++;
  /* TVA */if(rel){q.ev*=q.rc;}else if(q.es===1){q.ev+=q.aI;if(q.ev>=1){q.ev=1;q.es=2;}}else{q.ev=P.s+(q.ev-P.s)*q.dc;}
  if(q.ev<1e-4&&(rel||q.es===2&&P.s<=0&&q.t>SR*.05)){continue;}alive=true;
  q.fe=q.es===1?Math.min(1,q.fe+q.aI*2):q.fe*q.fdc;
  let pe=0;if(P.pe)pe=P.pe[0]*Math.exp(-q.t*ISR/P.pe[1]);
  const f=P.fix?P.fix*Math.pow(2,(pe+bend*.5+pm)/12):mtof(v.cn+(P.oct||0)*12+(P.det||0)/100+pe+bend+pm);
  let x=0;
  if(P.t==='l'){q.ph+=f*ISR;q.ph-=Math.floor(q.ph);const u=q.ph*1024,i=u|0,t=q.tb;x=t[i]+(t[i+1]-t[i])*(u-i);}
  else if(P.t==='m'){for(const h of q.h){h.ph+=f*h.r*ISR;if(h.ph>=1)h.ph-=Math.floor(h.ph);x+=h.a*sn(h.ph);h.a*=h.c;}x*=.45;}
  if(q.na>1e-5){q.nz.run(Math.random()*2-1,q.ng,q.nk);x+=(P.nt===1?q.nz.hp:P.nt===2?q.nz.lp:q.nz.bp)*q.na;q.na*=q.nc;}
  if(P.dr)x=th(x*P.dr)/Math.min(P.dr,2);
  if(P.tr)x*=1-P.tr[1]*.5*(1+Math.sin(2*Math.PI*P.tr[0]*q.t*ISR));
  /* TVF: 2극 저역 */const fc=q.cut*Math.pow(2,P.fe*q.fe);if(fc<SR*.42){q.lp.run(x,gtan(fc),1/P.q);x=q.lp.lp;}
  out+=x*q.ev*q.lv;}
 if(!alive)v.dead=true;return out;}

/* ---------- 효과: 리버브(4선 FDN), 코러스·플랜저(변조 지연), 딜레이 ---------- */
class RomRev{constructor(){const sc=SR/44100;this.L=[1557,1617,1491,1422].map(x=>Math.round(x*sc));this.b=this.L.map(n=>new Float32Array(Math.ceil(n*1.6)+4));this.w=[0,0,0,0];this.lp=[0,0,0,0];
  this.pd=new Float32Array(Math.ceil(SR*.12));this.pw=0;this.ap=[new Float32Array(Math.round(142*sc)),new Float32Array(Math.round(379*sc))];this.aw=[0,0];this.set(1,2,6000,10);}
 set(size,t60,damp,pre){this.n=this.L.map(x=>Math.min(Math.floor(x*size),Math.floor(x*1.6)));this.g=this.n.map(n=>Math.pow(10,-3*n/(Math.max(.05,t60)*SR)));this.da=1-Math.exp(-2*Math.PI*damp*ISR);this.pre=Math.min(this.pd.length-1,Math.round(pre*.001*SR));}
 run(x){const pd=this.pd;pd[this.pw]=x;let i=this.pw-this.pre;if(i<0)i+=pd.length;x=pd[i];this.pw=(this.pw+1)%pd.length;
  for(let j=0;j<2;j++){const a=this.ap[j],w=this.aw[j];const d=a[w];const y=-.6*x+d;a[w]=x+.6*y;this.aw[j]=(w+1)%a.length;x=y;}
  const o=[0,0,0,0];for(let j=0;j<4;j++){const b=this.b[j];let r=this.w[j]-this.n[j];if(r<0)r+=b.length;this.lp[j]+=(b[r]-this.lp[j])*this.da;o[j]=this.lp[j]*this.g[j];}
  const h0=o[0]+o[1],h1=o[0]-o[1],h2=o[2]+o[3],h3=o[2]-o[3];const m=[h0+h2,h1+h3,h0-h2,h1-h3];
  for(let j=0;j<4;j++){const b=this.b[j];b[this.w[j]]=x+m[j]*.5;this.w[j]=(this.w[j]+1)%b.length;}
  return[o[0]+o[2],o[1]+o[3]];}}
class RomCho{constructor(){this.N=1<<Math.ceil(Math.log2(SR*.2));this.bl=new Float32Array(this.N);this.br=new Float32Array(this.N);this.w=0;this.ph=0;this.fl=0;this.fr=0;this.set(8,.4,2,0);}
 set(dms,rate,depth,fb,pan){this.d=dms*.001*SR;this.r=rate;this.dp=depth*.001*SR;this.fb=fb;this.pan=pan||0;}
 rd(b,d){let r=this.w-d;while(r<0)r+=this.N;const i=r|0,f=r-i;return b[i&(this.N-1)]+(b[(i+1)&(this.N-1)]-b[i&(this.N-1)])*f;}
 run(x){this.ph+=this.r*ISR;if(this.ph>=1)this.ph-=1;const m=Math.sin(2*Math.PI*this.ph),m2=Math.sin(2*Math.PI*(this.ph+.25));
  const dl=Math.max(2,this.d+this.dp*m),dr=Math.max(2,this.d+this.dp*m2);const yl=this.rd(this.bl,dl),yr=this.rd(this.br,dr);
  if(this.pan){this.bl[this.w]=x+yr*this.fb;this.br[this.w]=yl*this.fb;}else{this.bl[this.w]=x+yl*this.fb;this.br[this.w]=x+yr*this.fb;}this.w=(this.w+1)&(this.N-1);return[yl,yr];}}
/* 효과 한 대: kind 0 리버브, 1 코러스형, 2 딜레이, 3 익사이터, 4 오버드라이브 */
class RomFx{constructor(){this.rv=new RomRev();this.ch=new RomCho();this.hp=new SVF();this.lpL=new SVF();this.lpR=new SVF();this.kind=-1;this.key='';}
 run(l,r){switch(this.kind){case 0:return this.rv.run((l+r)*.5);case 1:case 2:return this.ch.run((l+r)*.5);
  case 3:{this.hp.run((l+r)*.5,gtan(3000),1.2);const e=th(this.hp.hp*4)*.35;return[e,e];}
  case 4:{const a=th((l+r)*2.5),b=a;this.lpL.run(a,gtan(4500),1);return[this.lpL.lp*.5,this.lpL.lp*.5];}}return[0,0];}}

/* ===================== tape synths 전용 엔진 공용 부품 =====================
   tcl cluster, tdg digital, tdn dna, tdw dr wave, tds dsynth, tfm fm, tph phase, tpl pulse, tst string, tvl voltage, tdm dimension, tvc vocoder
   기준: teenage engineering OP-1 / OP-1 field 사용 설명서의 엔진별 설명과 노브 네 개(파랑, 황토, 회색, 주황)의 이름,
     op-101.blogspot.com(2011)의 엔진별 청취 분석. 내부 수치는 공개되지 않아 모두 근사다(엔진 파일마다 표시).
   OP-1 구조를 따라 모든 엔진이 같은 ADSR(T2, 공용 a d s r)을 진폭에 쓰고, 엔진 노브 네 개는 엔진마다 다르다. */
/* 음높이(반음): 글라이드, 튠, 비브라토(공용 LFO), 피치 벤드 */
function tpN(v,p,k,S){glide(v,p,k);return v.cn+v.ofs+(p.tune||0)+S.lfo*(p.vib||0)+S.bend;}
/* 진폭 엔벨로프. 끝나면(릴리스 중 -80dB 아래) 보이스를 지우고 -1 */
function tpA(v,k){const e=v.env.tick(k.ae);if(v.env.st===0||(v.env.st===4&&e<1e-4)){v.dead=true;return -1;}return e;}
const tpVel=v=>.55+.45*v.vel;
/* 연속 파형 노브(0–1): 사인 → 삼각 → 톱니 → 사각 → 좁은 펄스. 이웃한 두 파형을 섞고 마지막 구간은 펄스 폭을 줄인다.
   톱니·펄스는 polyBLEP. 삼각과 사인은 위상을 맞춰 0에서 올라가게 둔다 */
function tpMw(ph,dt,w){const u=w*4;if(u<1){const t=ph+.25,tr=1-4*Math.abs(t-Math.floor(t)-.5);return sn(ph)*(1-u)+tr*u;}
 if(u<2){const a=u-1,t=ph+.25,tr=1-4*Math.abs(t-Math.floor(t)-.5);let q=ph+.5;q-=Math.floor(q);return tr*(1-a)+(2*q-1-blep(q,dt))*a;}
 if(u<3){const a=u-2;let q=ph+.5;q-=Math.floor(q);return(2*q-1-blep(q,dt))*(1-a)+sqB(ph,dt,.5)*a;}
 const pw=.5-.4*Math.min(1,u-3);return sqB(ph,dt,pw)+(1-2*pw)*.9;/* 좁아질수록 생기는 직류를 대략 뺀다 */}
/* 2배 오버샘플용 4차 저역 통과(0.45·SR)가 _dspva.js의 Dec2. 보이스마다 하나씩 */
/* 백색 잡음(보이스별 xorshift32, Math.random보다 싸고 결정적) */
function tpRnd(v){let x=v.rs|0||0x9e3779b9;x^=x<<13;x^=x>>>17;x^=x<<5;v.rs=x;return(x>>>0)/2147483648-1;}
/* 1극 직류 차단(약 10Hz). 상태는 v[key] */
function tpDC(v,x){const y=x-(v.dcx||0)+.9987*(v.dcy||0);v.dcx=x;v.dcy=y;return y;}

/* ===================== 웨이브테이블 전용 엔진 공용 부품: srm(Serum), vtl(Vital), msv(Massive), pgm(Pigments), awt(Ableton Wavetable), syl(Sylenth1), spr(Spire) =====================
   이름은 모두 wtc로 시작한다(다른 엔진 파일과 겹치지 않게).
   - 표: wk.js buildWT가 만든 18종 표(프레임 16개, 1024표본). 배음 상한 128, 64, 32, 16, 8, 4의 여섯 단(밉맵)이 있어 높은 음에서도 대역이 제한된다
   - 위상 왜곡(싱크, 벤드 등)으로 배음이 늘어나는 만큼 단을 더 낮춰 고른다(wtcL의 m)
   - WEnv: 어택(직선) · 홀드 · 디케이 · 서스테인(기울기 단계 선택) · 릴리스, 디케이와 릴리스는 설정 시간에 -60dB
   - WtcF: 여러 엔진이 같이 쓰는 필터 묶음. 엔진마다 자기 종류 목록을 이 모드 번호에 대응시킨다
   원래 제품들의 내부 계수는 공개되지 않아 모두 근사다(엔진마다 표시) */
function wtcT(t){t=cl(t|0,0,17);if(!WT[t])buildWT(t);return WT[t];}
/* 배음 상한 단: f = 가장 높은 기본 주파수(Hz), m = 위상 왜곡으로 늘어나는 배음 배수 */
function wtcL(f,m){const mh=.5*SR/Math.max(1,f*(m||1));let L=0;while(L<5&&WTL[L]>mh)L++;return L;}
/* 프레임 위치(0–1) → 두 프레임 오프셋과 보간 비율. W는 {o0,o1,u}를 다시 쓴다(표본마다 객체를 만들지 않음) */
function wtcPos(W,pos){const fp=(pos<0?0:pos>1?1:pos)*15;const f0=fp>=15?14:fp|0;W.o0=f0*1025;W.o1=W.o0+1025;W.u=fp-f0;}
/* 표 한 단(tb)에서 위상 ph(0–1)를 두 프레임 보간으로 읽는다 */
function wtcRd(tb,W,ph){ph-=Math.floor(ph);const x=ph*1024,i=x|0,fr=x-i,a0=W.o0+i,a1=W.o1+i;const a=tb[a0]+(tb[a0+1]-tb[a0])*fr,b=tb[a1]+(tb[a1+1]-tb[a1])*fr;return a+(b-a)*W.u;}
function wtcU(n,r){const a=new Float64Array(n);for(let i=0;i<n;i++)a[i]=r==null?Math.random():r;return a;}
/* 유니슨 위치 -1..1. JP-8000 슈퍼소우 측정 간격(Szabo 2010)으로 불규칙하게 퍼뜨리는 밀도(dn 0..1)를 섞을 수 있다 */
const WTCSS=[-1,-.5716,-.1775,0,.181,.565,.9767];
function wtcUP(n,i,dn){const u=n>1?(i/(n-1))*2-1:0;if(!dn||n<3)return u;const x=(i/(n-1))*6,j=Math.min(5,x|0),f=x-j;const s=WTCSS[j]+(WTCSS[j+1]-WTCSS[j])*f;return u+(s-u)*dn;}
/* 엔벨로프. K = wtcEK(...)로 블록마다 만든 계수 */
class WEnv{constructor(){this.v=0;this.st=0;this.t=0;}
 on(rs){if(rs)this.v=0;this.st=1;this.t=0;}
 off(){if(this.st&&this.st<5)this.st=5;}
 tick(K){switch(this.st){
  case 1:this.v+=K.ai;if(this.v>=1){this.v=1;this.st=K.hn>0?2:3;this.t=0;}break;
  case 2:if(++this.t>=K.hn)this.st=3;break;
  case 3:this.v=K.s+(this.v-K.s)*K.dc;if(Math.abs(this.v-K.s)<1e-4)this.st=4;break;
  case 4:if(K.sk>0)this.v=K.sl+(this.v-K.sl)*K.sk;else this.v=K.s;break;
  case 5:this.v*=K.rc;if(this.v<2e-4){this.v=0;this.st=0;}break;}return this.v;}}
/* a, h, d, r 초, s 0–1. sl·st: 서스테인 뒤 기울기(Spire SLL·SLT) */
function wtcEK(K,a,h,d,s,r,sl,st){K=K||{};K.ai=1/Math.max(1,(a||0)*SR);K.hn=(h||0)*SR|0;K.dc=Math.exp(-6.9/Math.max(1,(d||.001)*SR));K.s=s??1;K.rc=Math.exp(-6.9/Math.max(1,(r||.001)*SR));
 K.sl=sl??K.s;K.sk=st>0?Math.exp(-4.6/Math.max(1,st*SR)):0;return K;}
/* LFO 하나(엔진 안쪽 두 번째 LFO용): st={ph}, 모양은 _dspva.js lfoS(0 사인 1 삼각 2 톱니 3 사각 4 S&H 5 S&G) */
function wtcLfo(st,hz,w){lfoAdv(st,hz);return lfoS(w,st);}
/* 모음 포먼트(Peterson·Barney 성인 남성 F1–F3): a e i o u */
const WTCVG=[1,.7,.45];const WTCV=[[730,1090,2440],[530,1840,2480],[270,2290,3010],[570,840,2410],[300,870,2240]];
/* ---- 필터 묶음 ----
   모드: 0 통과, 1 SVF 12dB(b: 0 LP → .5 BP → 1 HP), 2 SVF 24dB(같은 섞기), 3 노치, 4 피크(벨), 5 LP 6dB, 6 HP 6dB,
   7 래더 LP(b: 극 수 1–4), 8 래더 극 섞기(b: 0 LP4 → .5 BP4 → 1 HP4), 9 콤 +, 10 콤 -, 11 포먼트(b: 모음 a→u), 12 페이저(4단 올패스 + 되먹임),
   13 올패스 2단, 14 이중 노치, 15 다이오드 래더(18dB, 비대칭 포화), 16 LP 18dB, 17 스크림(포화가 루프 안에 있는 BP), 18 노치 24dB, 19 모프(b: LP→BP→HP→노치)
   r: 공진 0–1(1 근처에서 자기 발진), sat: 0이면 선형, 크면 상태 포화가 세짐 */
class WtcF{constructor(){this.a=new VSVF();this.b=new VSVF();this.c=new VSVF();this.z=new ZLad();this.p1=0;this.p2=0;this.cb=null;this.cw=0;this.ap=null;this.fb=0;this.F=[this.a,this.b,this.c];}
 svf(F,x,g,k,b){F.run(x,g,k);return b<=.5?F.lp+(F.bp-F.lp)*b*2:F.bp+(F.hp-F.bp)*(b-.5)*2;}
 comb(x,fc,r,sg){if(!this.cb)this.cb=new Float32Array(4096);const B=this.cb,D=Math.min(4094,Math.max(2,SR/fc));let rp=this.cw-D;if(rp<0)rp+=4096;const j=rp|0,f=rp-j;const d=B[j]+(B[(j+1)&4095]-B[j])*f;
  const y=x+sg*r*.97*d;B[this.cw]=th(y);this.cw=(this.cw+1)&4095;return y*(1-r*.45);}
 run(x,m,fc,r,b,sat){if(m===0)return x;fc=fc<15?15:fc>SR*.45?SR*.45:fc;r=r<0?0:r>1?1:r;
  if(sat>0)x=th(x*(1+sat))/(1+sat*.5);
  switch(m){
  case 1:{const g=gtan(fc);return this.svf(this.a,x,g,2-2*r,b);}
  case 2:{const g=gtan(fc);const y=this.svf(this.a,x,g,.765*(1-1.02*r)+.0005,b);return this.svf(this.b,y,g,1.848,b);}
  case 3:{const g=gtan(fc);this.a.run(x,g,2-1.9*r);return this.a.lp+this.a.hp;}
  case 4:{const g=gtan(fc);this.a.run(x,g,Math.max(.08,1.2-1.1*r));return x+this.a.bp*(1+r*3);}
  case 5:{const a=1-Math.exp(-2*Math.PI*fc*ISR);this.p1+=(x-this.p1)*a;return this.p1;}
  case 6:{const a=1-Math.exp(-2*Math.PI*fc*ISR);this.p1+=(x-this.p1)*a;return x-this.p1;}
  case 7:{const k=r*4.05;this.z.run(x,gtan(fc),k,sat>0?1+sat:0);const n=cl(b|0,1,4);return this.z.y[n-1]*(1+k*.45);}
  case 8:{const k=r*4.05;this.z.run(x,gtan(fc),k,sat>0?1+sat:0);const lp=this.z.y[3],bp=this.z.bp4(),hp=this.z.hp4();return (b<=.5?lp+(bp-lp)*b*2:bp+(hp-bp)*(b-.5)*2)*(1+k*.45);}
  case 9:return this.comb(x,fc,r,1);
  case 10:return this.comb(x,fc,r,-1);
  case 11:{const p=cl(b,0,1)*4,i=Math.min(3,p|0),u=p-i,sc=fc/1000;const k=.18-.14*r;let y=0;
   const F=this.F;for(let j=0;j<3;j++){const f=(WTCV[i][j]+(WTCV[i+1][j]-WTCV[i][j])*u)*sc;F[j].run(x,gtan(f),k);y+=F[j].bp*WTCVG[j];}return y*.9;}
  case 12:case 13:{if(!this.ap)this.ap=new Float64Array(8);const A=this.ap,ns=m===12?4:2;const t=Math.tan(Math.PI*fc*ISR),c=(t-1)/(t+1);let y=x+(m===12?this.fb*r*.9:0);
   for(let j=0;j<ns;j++){const o=c*y+A[j];A[j]=y-c*o;y=o;}this.fb=y;return m===12?(x+y)*.5:y;}
  case 14:{const g1=gtan(fc*.7),g2=gtan(fc*1.4);this.a.run(x,g1,2-1.8*r);const y=this.a.lp+this.a.hp;this.b.run(y,g2,2-1.8*r);return this.b.lp+this.b.hp;}
  case 15:{const k=r*3.4,g=gtan(fc),G=g/(1+g);let u=x-k*this.p2;u=u>0?th(u*1.3)/1.3:th(u*.9)/.9;const s=this.z.s;
   for(let j=0;j<3;j++){const v=(u-s[j])*G;const o=v+s[j];s[j]=o+v;u=j<2?th(o*1.1)/1.1:o;}this.p2=u;return u*(1+k*.25);}
  case 16:{const g=gtan(fc);this.a.run(x,g,2-2*r);const a=1-Math.exp(-2*Math.PI*fc*ISR);this.p1+=(this.a.lp-this.p1)*a;return this.p1;}
  case 17:{const g=gtan(fc);this.a.run(th((x+this.a.bp*r*1.6)*1.8),g,.5);return this.a.bp*1.3;}
  case 18:{const g=gtan(fc);this.a.run(x,g,2-1.9*r);const y=this.a.lp+this.a.hp;this.b.run(y,g,1.4);return this.b.lp+this.b.hp;}
  case 19:{const g=gtan(fc);this.a.run(x,g,2-2*r);const L=this.a.lp,B=this.a.bp,H=this.a.hp,N=L+H,p=cl(b,0,1)*3,i=p|0,u=p-i;
   return i===0?L+(B-L)*u:i===1?B+(H-B)*u:i===2?H+(N-H)*u:N;}
  }return x;}}
/* 블록마다: 표가 아직 없으면 만든다(처음 한 번만 비용) */
function wtcNeed(...ts){for(const t of ts)if(t!=null&&!WT[cl(t|0,0,17)])buildWT(cl(t|0,0,17));}
/* 피치 변화 없는 사인 */
const wtcS=ph=>sn(ph);

/* ===================== 계단식 DAC 재생(영차 유지) 공용 부품: ptk(Amiga Paula), bchp(초기 PCM 드럼 머신) =====================
   보간 없이 표본마다 다음 클록까지 값을 유지하는 DAC(가변 클록 또는 주기 레지스터)를 그대로 흉내 낸다.
   계단 모서리는 2점 polyBLEP로 대역 제한해서 앱의 표본율에서 엉뚱한 접힘(비배음 앨리어싱)이 생기지 않게 한다.
   원래 DAC 출력에 있는 영상 성분(클록 주파수 근처의 거울 성분)은 남는다: 이것이 이 기기들의 소리 성격이고, 뒤의 아날로그 필터가 일부만 걸러 낸다 */
class ZohCh{constructor(){this.d=null;this.i=0;this.fr=0;this.cur=0;this.cy=0;this.on=false;this.ls=-1;this.end=0;this.y=0;}
 /* d: 데이터, i0: 시작 표본, end: 끝(포함 안 함), ls: 루프 시작(없으면 -1, 끝에 닿으면 ls로) */
 start(d,i0,end,ls){this.d=d;this.i=i0|0;this.fr=0;this.end=Math.min(end,d.length);this.ls=ls;this.on=this.i<this.end;const nv=this.on?d[this.i]:0;this.cy+=0;this.step(nv,0);}
 step(nv,t){/* t: 이번 출력 간격 안에서 모서리가 난 위치(0–1). 이번 표본과 다음 표본에 잔차를 나눈다 */const h=nv-this.cur;if(h!==0){this.y+=h*(1-t)*(1-t)*.5;this.cy-=h*t*t*.5;}this.cur=nv;}
 /* inc: 출력 표본 하나 동안 지나는 원본 표본 수. lin: 선형 보간(비교용) */
 run(inc,lin){this.y=this.cur+this.cy;this.cy=0;if(!this.on){if(this.cur!==0)this.step(0,0);return this.y;}
  if(lin){const d=this.d;const j=this.i+1>=this.end?(this.ls>=0?this.ls:-1):this.i+1;const nx=j<0?0:d[j];this.y=this.cur+(nx-this.cur)*this.fr;}
  let p=this.fr+inc;let t=(1-this.fr)/inc;
  while(p>=1){p-=1;this.i++;if(this.i>=this.end){if(this.ls>=0&&this.end-this.ls>1)this.i=this.ls;else{this.on=false;if(!lin)this.step(0,cl(t,0,1));else this.cur=0;break;}}
   const nv=this.d[this.i];if(lin)this.cur=nv;else this.step(nv,cl(t,0,1));t+=1/inc;}
  this.fr=p;return this.y;}}

/* ---------------- Alpha Juno-2 (aj2) ----------------
   기준: Alpha Juno 음색 파라미터 36개 표(github.com/jakehandy/alpha-ipad web/js/juno.js의 APR 톤 블록 순서와 범위),
         Wikipedia "Roland Alpha Juno"(보이스 6개, DCO 하나 + 서브, 펄스 3종·톱니 5종·서브 6종, 톱니에도 PWM, 4극 VCF, T1–T4 L1–L3 엔벨로프, 삼각 LFO, 속도 조절 코러스),
         KVR 포럼 "Roland Alpha Juno-2 pwm sawtooth"(t=420194: 램프를 한 옥타브 위 PWM 펄스로 잘라 0으로 만드는 초퍼, +3옥타브 펄스로 자르는 경우, 메인 사각은 펄스 폭과 무관)
   - 파라미터는 실기 단위: 대부분 0–127, 파형 번호, ENV MODE 0–3, KEY FOLLOW 0–15, RANGE 4' 8' 16' 32'
   - DCO 하나: 램프(톱니) 하나에서 펄스·사각·서브를 모두 만들고 초퍼로 잘라 파형을 만든다(모든 파형이 같은 위상)
   - ENV MODE: 0 정, 1 역, 2 정+다이내믹스, 3 역+다이내믹스. VCA는 0 ENV, 1 GATE, 2 ENV+다이내믹스, 3 GATE+다이내믹스
   - 엔벨로프: 0에서 L1까지 T1, L2까지 T2, L3까지 T3(누르는 동안 L3), 떼면 T4에 0으로. KEY FOLLOW는 높은 음일수록 짧게
   - VCF: IR3109 4극(같은 래더 모델), 공진 최대에서 자기 발진. HPF 0–3(0 저역 부스트, 1 평탄, 2·3 하이패스)
   - 코러스: BBD 두 줄, 삼각 LFO 하나를 반대 위상으로(Juno 계열 회로 구성), 속도 0–127
   - 근사: 파형 번호가 각각 무엇인지(공개 자료에 그림만 있어 초퍼 구조로 추정한 것)
       펄스 1 사각, 2 PWM 펄스, 3 PWM 펄스 + 한 옥타브 위 사각 / 톱니 1 램프, 2 램프×PWM 펄스, 3 램프×한 옥타브 위 사각, 4 램프×한 옥타브 위 PWM 펄스(후버), 5 램프×3옥타브 위 사각 /
       서브 0 -1옥타브 사각, 1 -1옥타브 25% 펄스, 2 -1옥타브 사각×기본 사각, 3 -1옥타브 사각×한 옥타브 위 사각, 4 -2옥타브 사각, 5 -2옥타브 25% 펄스.
     PWM RATE 0일 때 엔벨로프로 폭을 움직인다고 둠, 시간·속도 단위 환산(엔벨로프 2ms–10s, LFO 0.1–30Hz, 딜레이 0–3s, PWM LFO 0.1–20Hz, 코러스 0.1–10Hz),
     DCO LFO 최대 ±1옥타브, DCO ENV 최대 ±2옥타브, VCF ENV 최대 10옥타브, KEY FOLLOW 15 = 100%, 다이내믹스 깊이, 코러스 지연(1.66–5.35ms, Juno-60 측정값) */
function ajI(v,p,S){v.S=S;v.R=new AnaOsc();v.P=new AnaOsc();v.P2=new AnaOsc();v.Q2=new AnaOsc();v.Q8=new AnaOsc();v.SQ=new AnaOsc();v.SB=new AnaOsc(0);v.sc=0;v.f=new AnaLad();
 v.st=1;v.e=0;v.t=0;v.ga=0;v.kn=-1;v.dy=.3+.7*cl(v.vel,0,1);}
function ajRT(v){v.st=1;v.t=0;v.dy=.3+.7*cl(v.vel,0,1);}
function ajRel(v){v.st=4;}
/* 엔벨로프: 1 T1(직선), 2 T2, 3 T3(지수, 1%에서 다음 단계), 3에서 L3 유지, 4 T4 */
function ajEnv(v,p,k){const kf=v.kf;
 switch(v.st){case 1:v.e+=(p.l1??127)/127/Math.max(1,k.ajT1*kf*SR);if(v.e>=(p.l1??127)/127){v.e=(p.l1??127)/127;v.st=2;}break;
  case 2:{const L=(p.l2??64)/127;v.e=L+(v.e-L)*Math.exp(-4.6/Math.max(1,k.ajT2*kf*SR));if(Math.abs(v.e-L)<.004)v.st=3;break;}
  case 3:{const L=(p.l3??64)/127;v.e=L+(v.e-L)*Math.exp(-4.6/Math.max(1,k.ajT3*kf*SR));break;}
  case 4:v.e*=Math.exp(-4.6/Math.max(1,k.ajT4*kf*SR));break;}
 return v.e;}
function ajR(v,p,k,S){glide(v,p,k);const n=v.cn;if(v.kn!==n){v.kn=n;v.kf=anaKf(1,n,(p.ekf||0)/15);}
 const e=ajEnv(v,p,k);const am=p.aem|0;v.ga+=((v.st===4?0:1)-v.ga)*.05;
 if(v.st===4&&e<1e-4&&(am&1?v.ga<1e-4:true)){v.dead=true;return 0;}
 v.t++;const T=k.ajDl;const dly=T<=0?1:cl((v.t*ISR-T*.5)/(T*.5),0,1);const lfo=S.ajl*dly;
 const em=m=>{const d=(m&2)?v.dy:1;return((m&1)?-e:e)*d;};
 /* DCO: 피치(옥타브 단위) */
 const oc=(n+(p.tune||0)+S.bend*(p.bnd??2)/2-69)/12+[1,0,-1,-2][p.rng??1]+lfo*(p.dlfo||0)/127+em(p.dem|0)*2*(p.denv||0)/127;
 const dt=Math.min(.2,440*Math.pow(2,oc)*ISR);
 const pd=(p.pw||0)/127*.45,pr=p.pwr|0;const pw=cl(.5-pd*(pr?(.5+.5*S.ajpw):Math.abs(e)),.03,.97);
 const R=v.R.run(dt,0,.5,-1),wd=v.R.wd;/* 램프가 되돌아갈 때 다른 파형을 모두 같은 위상으로 맞춘다 */
 const P=v.P.run(dt,1,pw,wd);if(wd>=0)v.sc=(v.sc+1)&3;
 const ps=p.pls|0,sw=p.saw|0,sb=p.sub|0;let o=0;
 const need2=ps===3||sw===3||sw===4||sb===3;const P2=need2?v.P2.run(dt*2,1,sw===4||ps===3?pw:.5,wd):0,Q2=need2&&(sw===3||sb===3||ps===3)?v.Q2.run(dt*2,1,.5,wd):0;
 const SQ=ps===1||sb===2?v.SQ.run(dt,1,.5,wd):0;/* 메인 사각: 펄스 폭과 무관 */
 if(ps===1)o+=SQ;else if(ps===2)o+=P;else if(ps===3)o+=(P+Q2)*.6;
 const ch=x=>.5+.5*x;/* 초퍼: 펄스가 낮으면 램프를 0으로 */
 if(sw===1)o+=R;else if(sw===2)o+=R*ch(P);else if(sw===3)o+=R*ch(Q2)*1.4;else if(sw===4)o+=R*ch(P2)*1.4;else if(sw===5)o+=R*ch(v.Q8.run(dt*8,1,.5,wd))*1.4;
 if((p.subl||0)>0){const dv=sb>=4?4:2;let sd=-1;if(wd>=0&&(v.sc%dv)===0)sd=wd;
  let s=v.SB.run(dt/dv,1,(sb===1||sb===5)?.25:.5,sd);if(sb===2)s*=ch(SQ);else if(sb===3)s*=ch(Q2);o+=s*(p.subl/3);}
 o+=(Math.random()*2-1)*(p.nzl||0)/3*.6;if(p._mute)o=0;
 const lc=Math.log2(10)+(p.cut??80)/127*11+em(p.fem|0)*(p.fenv||0)/127*10+lfo*(p.flfo||0)/127*3+(n-60)/12*(p.fkf||0)/15;
 const y=v.f.run(o*.4+tiny(),Math.pow(2,lc),(p.res||0)/127*1.04,1,4);
 const a=am&1?v.ga:e;const amp=a*((am&2)?v.dy:1)*(p.lvl??100)/127;return y*amp*.75;}
Object.assign(ENG,{aj2:[ajI,ajR,ajRel,ajRT]});POLY.aj2=6;
HOOK.aj2={prep(S,p,k,n){const t=x=>kn(x/12.7,.002,10);k.ajT1=t(p.t1??0);k.ajT2=t(p.t2??60);k.ajT3=t(p.t3??60);k.ajT4=t(p.t4??50);
  k.ajLr=kn((p.lfr??64)/12.7,.1,30);k.ajDl=(p.lfd||0)/127*3;k.ajPr=kn((p.pwr||0)/12.7,.1,20);k.ajCr=kn((p.chr??60)/12.7,.1,10);
  k.ajH=Math.exp(-2*Math.PI*[0,0,180,600][p.hpf??1]*ISR);k.ajB=1-Math.exp(-2*Math.PI*90*ISR);},
 lfo(S,p,k){S.ajph=((S.ajph||0)+k.ajLr*ISR)%1;S.ajl=1-4*Math.abs(S.ajph-.5);S.ajpp=((S.ajpp||0)+k.ajPr*ISR)%1;S.ajpw=1-4*Math.abs(S.ajpp-.5);},
 post(S,p,k,L,R,n){if(!S.ajc){S.ajc=[new AnaBBD(9000,12),new AnaBBD(9000,12)];S.ajq=0;S.ajlo=0;S.ajhx=0;S.ajhy=0;}const hp=p.hpf??1,cho=(p.cho??1)|0;
  for(let i=0;i<n;i++){let x=hp1(S,'ajdc',L[i]*1.4142,10);/* 보이스 합(모노). 출력 커플링 */
   if(hp===0){S.ajlo+=(x-S.ajlo)*k.ajB;x+=S.ajlo*1.2;}else if(hp>=2){const y=k.ajH*(S.ajhy+x-S.ajhx);S.ajhx=x;S.ajhy=y;x=y;}
   if(cho){S.ajq=(S.ajq+k.ajCr*ISR)%1;const m=1-4*Math.abs(S.ajq-.5);const a=S.ajc[0].run(x,3.505+1.845*m),b=S.ajc[1].run(x,3.505-1.845*m);L[i]=(x+a)*.5;R[i]=(x+b)*.5;}
   else L[i]=R[i]=x*.7071;}}};

/* ===================== 아날로그 전용 엔진 공용 부품 (p5, obx, mtx, s37, bs2, sol) =====================
   wk.js의 sawB, sqB, blep, th, kn, tiny, ladTune, AEnv, mgPink를 그대로 쓰고, 여러 엔진이 같이 쓰는 것만 여기 둔다.
   이름은 다른 확장 파일과 겹치지 않게 AB로 시작한다. */

/* 4극 비선형 저역 통과(Huovilainen식 1극 4단, 2배 오버샘플, 공진은 4단 출력에서 되먹임).
   tap: 출력을 몇 번째 단에서 꺼낼지(1–4). fbt: 공진 되먹임을 가져올 단(기본 4).
   - CEM3320(Prophet-5 Rev3, OB-Xa, Matrix 계열 CEM3396 필터부): OTA 입력단 차동쌍 포화를 단마다 tanh로 둔다.
     실제 칩은 전류 모드 1극 4단이고 되먹임도 4단 출력이라 같은 구조로 본다(근사: 단 사이 포화 레벨을 칩별로 다르게 맞추지 않음)
   - 무그 래더(Sub 37): 같은 모델. 기울기 스위치는 단 출력 탭(6/12/18/24dB)
   주파수는 wk.js의 ladTune 보정표로 맞춘다(자기 발진 주파수가 설정값과 같도록). */
class ABLad{constructor(){this.s=new Float64Array(4);this.x1=0;}
 run(x,fc,r,drive,tap,fbt){const g=1-Math.exp(-Math.PI*ladTune(fc)/SR);const s=this.s;let o=0;const x0=this.x1;this.x1=x;const t=(tap||4)-1,fi=(fbt||4)-1;
  for(let k=0;k<2;k++){const xi=k?x:(x0+x)*.5;const u=th(drive*xi-4*r*s[fi]);const t0=th(s[0]),t1=th(s[1]),t2=th(s[2]);
   s[0]+=g*(u-t0);s[1]+=g*(t0-th(s[1]));s[2]+=g*(t1-th(s[2]));s[3]+=g*(t2-th(s[3]));o+=s[t];}
  return o*.5;}}
/* 2극 상태 변수 필터(TPT, Zavalishin). 적분기 앞 tanh로 OTA 포화를 흉내. 출력 lp, bp, hp */
class ABSvf{constructor(){this.a=0;this.b=0;this.lp=0;this.bp=0;this.hp=0;}
 run(x,fc,q){return this.runR(x,fc,1/(2*Math.max(.02,q)));}
 /* R: 감쇠(0.5/Q). 0 이하면 발진이 자라고 적분기 앞 tanh가 크기를 묶는다 */
 runR(x,fc,R){const g=Math.tan(Math.PI*Math.min(fc,SR*.45)*ISR);const hp=(x-(2*R+g)*this.a-this.b)/(1+2*R*g+g*g);
  const v1=g*hp;const bp=v1+this.a;this.a=th(bp+v1);const v2=g*bp;const lp=v2+this.b;this.b=lp+v2;this.lp=lp;this.bp=bp;this.hp=hp;return lp;}}
/* 다이오드 래더 4극(TB-303 계열). wk.js TBF와 같은 결합 1극 4단 식과 open303(MIT, Robin Schmidt) 맞춤 계수를 쓰되
   하한을 200Hz가 아니라 20Hz로, 되먹임 앞에 tanh 포화를 둔다. fs: 이 필터를 돌리는 표본율(오버샘플 포함) */
class ABDiode{constructor(fs){this.fs=fs;this.y1=0;this.y2=0;this.y3=0;this.y4=0;this.b0=0;this.k=0;this.g=1;this.hx=0;this.hy=0;this.ha=Math.exp(-2*Math.PI*150/fs);}
 set(fc,r){fc=fc<20?20:fc>this.fs*.24?this.fs*.24:fc;const fx=2*Math.PI*fc/this.fs*0.7071067811865476/(2*Math.PI);
  this.b0=(0.00045522346+6.1922189*fx)/(1+12.358354*fx+4.4156345*fx*fx);
  const k=fx*(fx*(fx*(fx*(fx*(fx+7198.6997)-5837.7917)-476.47308)+614.95611)+213.87126)+16.998792;
  let g=k/17;g=(g-1)*r+1;this.g=g*(1+r);this.k=k*r;}
 run(x){const fb=this.k*this.y4;this.hy=this.ha*(this.hy+fb-this.hx);this.hx=fb;const y0=th(x-this.hy);const b=this.b0;
  this.y1+=2*b*(y0-this.y1+this.y2);this.y2+=b*(this.y1-2*this.y2+this.y3);this.y3+=b*(this.y2-2*this.y3+this.y4);this.y4+=b*(this.y3-2*this.y4);return 2*this.g*this.y4;}}
/* DAHDSR 엔벨로프(아날로그 RC 곡선). 단위 초. delay·hold 0이면 ADSR과 같다.
   어택은 1.25를 향한 RC 충전이라 a초에 1에 닿고, 디케이·릴리스는 d, r초에 99% 지점 (wk.js AEnv와 같은 곡선) */
class ABEnv{constructor(){this.v=0;this.st=0;this.t=0;}
 on(){this.st=1;this.t=0;}off(){if(this.st&&this.st<5)this.st=5;}
 tick(dl,a,h,d,s,r){switch(this.st){
  case 1:if(++this.t>=dl*SR){this.st=2;}break;
  case 2:this.v+=(1.25-this.v)*(1-Math.exp(-1.609/Math.max(1,a*SR)));if(this.v>=1){this.v=1;this.st=3;this.t=0;}break;
  case 3:if(++this.t>=h*SR)this.st=4;break;
  case 4:this.v=s+(this.v-s)*Math.exp(-4.6/Math.max(1,d*SR));break;
  case 5:this.v*=Math.exp(-4.6/Math.max(1,r*SR));if(this.v<1e-5){this.v=0;this.st=0;}break;}return this.v;}}
/* 보이스 카드 허용 오차: 기기마다 보이스 슬롯별로 고정된 편차(발진기 두 개의 음정, 필터 컷오프, 엔벨로프 시간).
   실제 기기에서 보이스를 돌아가며 쓰기 때문에 같은 건반도 칠 때마다 조금씩 다른 보이스가 소리 낸다.
   표는 프로세서마다 한 번 만든다(기기 한 대). 값은 tol=1일 때: 음정 ±6센트, 컷오프 ±0.25옥타브, 시간 ±12% */
function abTol(S,key,n){if(!S[key]){const r=rng(1234+n*7);S[key]=[...Array(n)].map(()=>({a:(r()*2-1)*.06,b:(r()*2-1)*.06,f:(r()*2-1)*.25,t:1+(r()*2-1)*.12}));S[key+'i']=0;}return S[key];}
function abSlot(S,key,n){const i=S[key+'i']||0;S[key+'i']=(i+1)%n;return i;}
/* 출력단 커플링 콘덴서(약 8Hz 1차 하이패스): 펄스·비대칭 변조에서 생기는 직류를 뺀다. 상태는 프로세서에 key로 */
function abDC(S,key,L,R,n){const a=Math.exp(-2*Math.PI*8*ISR);let s=S[key];if(!s)s=S[key]={lx:0,ly:0,rx:0,ry:0};
 for(let i=0;i<n;i++){const x=L[i],y=R[i];s.ly=a*(s.ly+x-s.lx);s.lx=x;s.ry=a*(s.ry+y-s.rx);s.rx=y;L[i]=s.ly;R[i]=s.ry;}}
/* polyBLAMP(Esqueda·Välimäki·Bilbao 2016): 기울기가 꺾이는 점의 2샘플 보정. 꺾임 크기(주기당 기울기 변화) × dt × abBlamp */
function abBlamp(t,dt){if(t<dt){const x=t/dt-1;return -x*x*x/3;}if(t>1-dt){const x=(t-1)/dt+1;return x*x*x/3;}return 0;}
/* 비대칭 삼각(오르는 구간 비율 r: 1 = 톱니, .5 = 삼각). 모서리 두 곳을 polyBLAMP로, r이 1에 가까우면 톱니(polyBLEP) */
function abAsym(ph,dt,r){if(1-r<2*dt)return sawB(ph,dt);let y=ph<r?-1+2*ph/r:1-2*(ph-r)/(1-r);const D=2/(r*(1-r));let q=ph-r;if(q<0)q+=1;
 return y+D*dt*abBlamp(ph,dt)-D*dt*abBlamp(q,dt);}
/* 노브 0–10 → 0..1 */
const ab10=x=>cl((x??0)/10,0,1);

/* ---------------- Ableton Wavetable 스타일 (awt) ----------------
   기준: Ableton Live 사용 설명서 "Live Instrument Reference: Wavetable" 절
   - 웨이브테이블 발진기 2개: 표, POSITION, 효과 모드(None, FM: Tune·Amount, Classic: PW·Sync, Modern: Warp·Fold), GAIN, SEMI, DETUNE
   - SUB 발진기: GAIN, TONE(사인에 배음을 더함), OCTAVE
   - 필터 2개: 종류 Lowpass, Highpass, Bandpass, Notch, Morph. 회로 Clean, OSR, MS2, SMP, PRD(LP·HP), BP·Notch·Morph는 Clean·OSR. 기울기 12/24dB, DRIVE, MORPH
     라우팅 Serial(필터 1 → 필터 2), Parallel, Split(발진기 1 → 필터 1, 발진기 2 → 필터 2, 서브는 둘 다)
   - 유니슨(두 발진기 함께): Classic, Shimmer(보이스마다 무작위로 떨리는 피치), Noise(더 빠르고 센 떨림), Phase Sync(같은 위상에서 시작),
     Position Spread(보이스마다 표 위치를 퍼뜨림), Random Note(누를 때마다 무작위 디튠). VOICES 2–8, AMOUNT
   - 엔벨로프 3개(진폭, 2, 3), LFO 2개는 변조 행렬. 여기서는 엔벨로프 2·LFO 1·LFO 2의 목적지를 고정 노브로 둔다
   근사
   - 원래 웨이브테이블 대신 앱 표 18종, PW·Warp·Fold 곡선, FM Tune 범위(0.5–8배), 회로별 포화 모양(OSR은 강한 상태 제한, MS2는 tanh, SMP는 중간, PRD는 영지연 래더)
   - 엔벨로프 3 없음, 엔벨로프 곡선(slope) 없음, 스테레오 옆 성분 필터는 1극 근사 */
function awMul(m,a,b){return m===1?1+b*4:m===2?(1+b*7)/(1-a*.9):m===3?1+a*3:1;}
function awOsc(P,W,n,f,T,m,e1,e2,mo,R,G,Pn,U,ps,pos,Q){const d=f*ISR;let M=0,Sd=0;const w=.5-e1*.45,sr=1+e2*7,fg=1+e2*5;
 for(let j=0;j<n;j++){let ph=P[j]+d*R[j];ph-=Math.floor(ph);P[j]=ph;const Wj=W[ps>0?j:0];if(j===0||ps>0)wtcPos(Wj,pos+ps*Pn[j]*.5);let q=ph,y;
  if(m===1){q=ph+e2*1.5*mo;}/* FM: 사인 모듈레이터로 위상 변조 */
  else if(m===2){if(e2>0){q=ph*sr;q-=Math.floor(q);}if(e1>0)q=q<w?q*.5/w:.5+(q-w)*.5/(1-w);}/* Classic: Sync 뒤 PW */
  else if(m===3&&e1>0)q=Math.pow(ph,1+3*e1);/* Modern: Warp */
  y=wtcRd(T,Wj,q);if(m===3&&e2>0)y=Math.sin(cl(y*fg,-6,6)*Math.PI/2);/* Modern: Fold */
  y*=G[j];M+=y;Sd+=y*U[j];}
 Q.s=Sd;return M;}
/* 필터: t 0 LP 1 HP 2 BP 3 Notch 4 Morph, c 0 Clean 1 OSR 2 MS2 3 SMP 4 PRD, s 0 12dB 1 24dB */
const AWSAT=[0,1.6,.8,.5,0];
function awF(F,x,t,c,s,fc,r,drv,mo){if(t>=2&&c>1)c=1;const sat=c===0?0:AWSAT[c]+drv*4;
 if(c===4&&t<2)return s?F.run(x,8,fc,r,t?1:0,1+drv*4):(t?F.run(x,8,fc,r*.85,1,1+drv*4):F.run(x,7,fc,r,2,1+drv*4));
 switch(t){case 0:return F.run(x,s?2:1,fc,r,0,sat);case 1:return F.run(x,s?2:1,fc,r,1,sat);case 2:return F.run(x,s?2:1,fc,r,.5,sat);case 3:return F.run(x,s?18:3,fc,r,0,sat);default:return F.run(x,19,fc,r,mo,sat);}}
function awW(){return Array.from({length:8},()=>({o0:0,o1:0,u:0}));}
function awI(v,p,S){v.S=S;const um=p.umo??1;const sync=um===4;v.A=wtcU(8,sync?0:null);v.B=wtcU(8,sync?0:null);v.WA=awW();v.WB=awW();v.Q={s:0};v.ps=0;v.ma=0;v.mb=0;
 v.jt=new Float64Array(8);v.jg=new Float64Array(8);v.rn=new Float64Array(8);for(let j=0;j<8;j++)v.rn[j]=Math.random()*2-1;v.jc=0;
 v.R=new Float64Array(8);v.F1=new WtcF();v.F2=new WtcF();v.sl=0;v.e1=new WEnv();v.e2=new WEnv();v.e1.on(1);v.e2.on(1);}
function awRT(v){v.e1.on(0);v.e2.on(0);}
function awRel(v){v.e1.off();v.e2.off();}
function awR(v,p,k,S){glide(v,p,k);
 const ae=v.e1.tick(k.awE1);if(v.e1.st===0){v.dead=true;return 0;}const e2=v.e2.tick(k.awE2);
 const L1=S.lfo,L2=S.awl2;const nb=v.cn+(p.tune||0)+S.bend+L1*(p.vib||0)*2;
 /* 유니슨: 보이스별 비율. Shimmer·Noise는 매끄럽게 움직이는 무작위 디튠, Random Note는 누를 때 정한 무작위 디튠 */
 const n=k.awN,um=k.awU,am=k.awAm,R=v.R;
 if(um===2||um===3){if(--v.jc<=0){v.jc=um===2?SR/12|0:SR/80|0;for(let j=0;j<n;j++)v.jg[j]=Math.random()*2-1;}const c=um===2?k.awJs:k.awJn;
  for(let j=0;j<n;j++){v.jt[j]+=(v.jg[j]-v.jt[j])*c;R[j]=k.awR[j]*(1+v.jt[j]*am*(um===2?.012:.03));}}
 else if(um===6){for(let j=0;j<n;j++)R[j]=k.awR[j]*(1+v.rn[j]*am*.03);}
 else for(let j=0;j<n;j++)R[j]=k.awR[j];
 const ps=um===5?am:0,Q=v.Q;let x1=0,x2=0,s1=0,s2=0;
 const ea=cl((p.wwa||0)+L2*(p.l2e||0),0,1),eb=cl((p.wwb||0)+L2*(p.l2e||0),0,1);
 if((p.lva??.8)>0){const f=mtof(nb+(p.oca||0)+(p.fia||0)/100),m=p.wma|0;let mo=0;if(m===1){v.ma+=f*Math.pow(2,ea*4-1)*ISR;v.ma-=Math.floor(v.ma);mo=sn(v.ma);}
  const T=wtcT(p.wa)[wtcL(f*k.awX,awMul(m,ea,p.wxa||0))];x1=awOsc(v.A,v.WA,n,f,T,m,ea,p.wxa||0,mo,R,k.awG,k.awP,k.awP,ps,(p.pa??.35)+e2*(p.pea||0)+L1*(p.lpa||0),Q)*(p.lva??.8);s1=Q.s*(p.lva??.8);}
 if((p.lvb||0)>0){const f=mtof(nb+(p.ocb||0)+(p.fib||0)/100),m=p.wmb|0;let mo=0;if(m===1){v.mb+=f*Math.pow(2,eb*4-1)*ISR;v.mb-=Math.floor(v.mb);mo=sn(v.mb);}
  const T=wtcT(p.wb)[wtcL(f*k.awX,awMul(m,eb,p.wxb||0))];x2=awOsc(v.B,v.WB,n,f,T,m,eb,p.wxb||0,mo,R,k.awG,k.awP,k.awP,ps,(p.pb??.6)+e2*(p.peb||0)+L1*(p.lpb||0),Q)*p.lvb;s2=Q.s*p.lvb;}
 let sub=0;if((p.sub||0)>0){v.ps+=mtof(nb-12*(p.sbo??1))*ISR;v.ps-=Math.floor(v.ps);const t=p.sbt||0,g=1+t*6;sub=th(sn(v.ps)*g)/th(g)*p.sub;}
 /* 필터 라우팅: 0 serial, 1 parallel, 2 split */
 const rt=p.frt|0,on1=(p.f1o??1)>0,on2=(p.f2o|0)>0;
 const kt=(p.kt??.3)*(v.cn-60)/12,vc=(v.vel-.7)*(p.vc||0)*4;
 const c1=(p.cut??4000)*Math.pow(2,e2*(p.fe||0)*7+kt+L1*(p.lcut||0)*3+vc+S.mw*2),c2=(p.cut2??2000)*Math.pow(2,kt+L2*(p.l2c||0)*3+vc);
 const A=rt===2?x1+sub*.5:x1+x2+sub,B=rt===2?x2+sub*.5:A;
 const y1=on1?awF(v.F1,A+tiny(),p.f1t|0,p.f1c|0,p.f1s|0,c1,p.res??.25,p.drv||0,p.f1m||0):A;let y;
 if(rt===0)y=on2?awF(v.F2,y1+tiny(),p.f2t|0,p.f2c|0,p.f2s|0,c2,p.res2??.2,p.dr2||0,p.f2m||0):y1;
 else y=y1+(on2?awF(v.F2,B+tiny(),p.f2t|0,p.f2c|0,p.f2s|0,c2,p.res2??.2,p.dr2||0,p.f2m||0):(rt===2?B:0));
 const a=1-Math.exp(-2*Math.PI*Math.min(on1?c1:SR*.45,SR*.45)*ISR);v.sl+=(s1+s2-v.sl)*a;
 const g=ae*(.4+.6*v.vel)*.34;v.sd=(v.sd||0)+v.sl*(p.wid??.8)*g;return y*g;}
Object.assign(ENG,{awt:[awI,awR,awRel,awRT]});POLY.awt=8;
HOOK.awt={prep(S,p,k){wtcNeed(p.wa,p.wb);
  k.awE1=wtcEK(k.awE1,p.a??.005,0,p.d??.6,p.s??.7,p.r??.4);k.awE2=wtcEK(k.awE2,p.fa??.005,0,p.fd??.5,p.fs??.3,p.fr??.4);
  if(!k.awR){k.awR=new Float64Array(8);k.awG=new Float64Array(8);k.awP=new Float64Array(8);}
  const um=p.umo??1,n=um===0?1:cl(p.uva|0||2,1,8),am=p.uda??.2;k.awN=n;k.awU=um;k.awAm=am;
  /* Classic·Phase Sync·Position Spread: 고르게 퍼진 디튠(AMOUNT 1 = ±50센트). Shimmer·Noise·Random Note는 가운데에 무작위가 더해짐 */
  const dt=um===1||um===4||um===5?am*.5:am*.1;for(let j=0;j<n;j++){const u=n>1?(j/(n-1))*2-1:0;k.awR[j]=Math.pow(2,u*dt/12);k.awG[j]=1/Math.sqrt(n);k.awP[j]=u;}
  k.awX=Math.pow(2,(dt+am*.5)/12);k.awJs=1-Math.exp(-2*Math.PI*6*ISR);k.awJn=1-Math.exp(-2*Math.PI*60*ISR);k.awL2=p.l2r??1;},
 lfo(S,p,k){if(!S.awB)S.awB={ph:0};S.awl2=wtcLfo(S.awB,k.awL2||1,p.l2w|0);},
 post(S,p,k,L,R,n){dDC(S,L,R,n);}};

/* ---------------- AY-3-8910 / YM2149 (ay8) ----------------
   기준: General Instrument AY-3-8910 데이터시트, Yamaha YM2149 데이터시트, Peter Sovietov의 ayumi(MIT, https://github.com/true-grue/ayumi)
   의 측정 DAC 표와 카운터 구조, MAME ay8910.cpp 설명.
   wk.js의 psg 엔진과 달라진 점(감사 결과):
   - 칩을 내부 틱(클럭/8) 단위로 돌린다. 표본마다 4–5틱을 돌려 평균(상자 필터)으로 줄인다. 예전에는 표본마다 위상 하나라 높은 음에서 접힘이 심했다
   - 톤 주기 TP는 12비트 정수(클럭/(16·TP)). 높은 음에서 실기처럼 음정이 계단으로 어긋난다
   - 노이즈: 17비트 LFSR, 되먹임 bit0 xor bit3, 16·NP 클럭마다 한 번 민다. 노이즈 발생기는 칩 하나에 하나라 보이스가 같은 노이즈를 쓴다
   - 하드웨어 엔벨로프: R13 모양 16가지 전부(예전 6가지). 주기 레지스터 EP(16비트), 한 바퀴 256·EP 클럭. 톤 주기에 묶는 모드(버저 베이스)는
     EP = round(TP·비율/16)으로 정수 레지스터 값을 써서 실기처럼 맥놀이가 생긴다. 예전은 톤 주파수를 실수로 나눠 맥놀이가 없었다
   - 볼륨: ayumi의 측정 DAC 표(AY 16단, YM 32단). 고정 볼륨은 YM에서 2v+1 칸. 예전 AY 표는 출처 불명, YM 표는 1.5dB 등간격이었다
   - 소프트 엔벨로프: 음악 드라이버처럼 프레임(50/60Hz)마다 4비트 볼륨 레지스터를 바꾼다(실기 곡에서 들리는 계단식 페이드)
   - 칩 아르페지오: 트래커처럼 프레임마다 다음 음으로
   - 채널 3개(칩 하나). 스테레오는 mono, ABC(ZX 펜타곤, CPC), ACB
   근사: 보이스마다 엔벨로프 발생기를 따로 둔다(실기는 칩 하나에 하나라 세 채널이 공유). 출력 아날로그 필터는 20Hz 커플링만 */
const AYDAC=[0,0,0.00999465934234,0.00999465934234,0.0144502937362,0.0144502937362,0.0210574502174,0.0210574502174,0.0307011520562,0.0307011520562,0.0455481803616,0.0455481803616,0.0644998855573,0.0644998855573,0.107362478065,0.107362478065,0.126588845655,0.126588845655,0.20498970016,0.20498970016,0.292210269322,0.292210269322,0.372838941024,0.372838941024,0.492530708782,0.492530708782,0.635324635691,0.635324635691,0.805584802014,0.805584802014,1,1];
const YMDAC=[0,0,0.00465400167849,0.00772106507973,0.0109559777218,0.0139620050355,0.0169985503929,0.0200198367285,0.024368657969,0.029694056611,0.0350652323186,0.0403906309606,0.0485389486534,0.0583352407111,0.0680552376593,0.0777752346075,0.0925154497597,0.111085679408,0.129747463188,0.148485542077,0.17666895552,0.211551079576,0.246387426566,0.281101701381,0.333730067903,0.400427252613,0.467383840696,0.53443198291,0.635172045472,0.75800717174,0.879926756695,1];
/* R13 모양: [첫 구간, 둘째 구간], 0 내려감 1 올라감 2 위에 머묾 3 아래에 머묾 (ayumi 표) */
const AYSH=[[0,3],[0,3],[0,3],[0,3],[1,3],[1,3],[1,3],[1,3],[0,0],[0,3],[0,1],[0,2],[1,1],[1,2],[1,0],[1,3]];
const AYCLK=[1e6,1773400,1789773,2e6];
function ayEnvReset(v){v.eseg=0;ayEnvSeg(v);}
function ayEnvSeg(v){const h=AYSH[v.esh][v.eseg];v.ev=(h===0||h===2)?31:0;}
function ayI(v,p,S){v.S=S;v.tc=0;v.tb=0;v.ec=0;v.esh=(p.esh|0)&15;ayEnvReset(v);v.st=1;v.se=0;v.dc=0;v.dcx=0;aySoft(v,p,1/((p.frm|0)?60:50));v.frv=v.se;/* 드라이버가 건반을 받은 프레임에 첫 볼륨을 쓴다 */
 /* 채널 배정: 칩 채널 A, B, C를 돌아가며. 스테레오 배치 */
 const ch=S.ayCh=((S.ayCh??-1)+1)%3;v.ch=ch;const st=p.ster|0;const pos=st===0?0:st===1?[-1,0,1][ch]:[-1,1,0][ch];const a=(pos*.8+1)*Math.PI/4;v.pl=Math.cos(a);v.pr=Math.sin(a);}
function ayRel(v){v.st=4;}
function ayRT(v){v.st=1;v.esh=(v.S&&v.S.p?v.S.p.esh|0:v.esh)&15;ayEnvReset(v);}
/* 소프트 엔벨로프(드라이버): 0..1. 프레임마다만 레지스터에 쓰인다 */
function aySoft(v,p,dt){switch(v.st){case 1:v.se+=dt/Math.max(.001,p.a??.002);if(v.se>=1){v.se=1;v.st=2;}break;
 case 2:{const s=p.s??1;v.se-=dt*(1-s)/Math.max(.001,p.d??.3);if(v.se<=s){v.se=s;v.st=3;}break;}
 case 4:v.se-=dt/Math.max(.001,p.r??.1);if(v.se<=0){v.se=0;v.st=0;}break;}}
function ayR(v,p,k,S){glide(v,p,k);
 const H=S.ayH;if(!H)return 0;
 /* 칩 아르페지오: 누른 보이스 중 가장 오래된 것이 음을 돌아가며 내고, 나머지는 쉰다 */
 let note=v.cn;if((p.arpf|0)>0&&!v.rel){const hv=H.held;if(hv.length>1){if(hv[0]!==v)return 0;note=hv[H.arpI%hv.length].n+(v.cn-v.n);}}
 aySoft(v,p,ISR);if(H.frame)v.frv=v.se;/* 레지스터 갱신은 프레임마다 */
 if(v.st===0){v.dead=true;return 0;}
 const ym=(p.chip|0)===1,dac=ym?YMDAC:AYDAC,clk=H.clk;
 const f=mtof(note+(p.tune||0)+S.lfo*(p.vib||0)*.5+S.bend);let TP=Math.round(clk/(16*f));TP=TP<1?1:TP>4095?4095:TP;
 let EP;if((p.emd|0)===0)EP=Math.max(1,Math.min(65535,Math.round(p.ep??500)));else EP=Math.max(1,Math.min(65535,Math.round(TP*[1,2,4,8,16,32][p.er|0]/16)));
 const hwe=(p.hwe|0)>0,vsen=1-(p.vsen??.5)*(1-v.vel);const fix=Math.round(cl((p.lvl??15)*v.frv*vsen,0,15));
 const toff=(p.ton??1)>0?0:1,noff=(p.non|0)>0?0:1;const nt=H.nt,NB=H.nb;let sum=0;
 for(let t=0;t<nt;t++){
  /* 톤: 틱(클럭/8)마다 카운터, TP에 닿으면 뒤집는다 → 주기 16·TP 클럭 */
  if(++v.tc>=TP){v.tc=0;v.tb^=1;}
  /* 엔벨로프: 틱마다, EP에 닿으면 32단 중 한 칸 */
  if(hwe&&++v.ec>=EP){v.ec=0;const h=AYSH[v.esh][v.eseg];if(h===0){if(--v.ev<0){v.eseg^=1;ayEnvSeg(v);}}else if(h===1){if(++v.ev>31){v.eseg^=1;ayEnvSeg(v);}}}
  const bit=(v.tb|toff)&(NB[t]|noff);
  sum+=bit?dac[hwe?v.ev:fix*2+1]:0;}
 let y=nt?sum/nt:0;if(hwe&&v.frv<=0&&v.st!==1)y=0;/* M 비트 모드: 드라이버가 뗀 뒤 소프트 엔벨로프가 끝나면 볼륨 0을 쓴다 */
 v.dc=y-v.dcx+.9974*v.dc;v.dcx=y;/* 출력 커플링 약 20Hz */
 return v.dc*.5;}
Object.assign(ENG,{ay8:[ayI,ayR,ayRel,ayRT]});POLY.ay8=3;
HOOK.ay8={prep(S,p,k,n){if(!S.ayH)S.ayH={acc:0,lf:1,nc:0,nb:new Uint8Array(16),nt:0,fr:0,frame:0,arpI:0,arpC:0,held:[],clk:0};const H=S.ayH;H.clk=AYCLK[p.clk??1]||AYCLK[1];
  H.held=S.vs.filter(x=>!x.rel&&!x.dead&&!x.kill);},
 lfo(S,p){const H=S.ayH;if(!H)return;
  /* 이번 표본의 칩 틱 수와, 틱마다의 노이즈 비트(칩 하나에 노이즈 하나) */
  H.acc+=H.clk/8*ISR;const nt=Math.min(16,H.acc|0);H.acc-=nt;H.nt=nt;const NP=Math.max(1,p.np|0)*2;
  for(let t=0;t<nt;t++){if(++H.nc>=NP){H.nc=0;const b=(H.lf^(H.lf>>3))&1;H.lf=(H.lf>>1)|(b<<16);}H.nb[t]=H.lf&1;}
  /* 드라이버 프레임 */
  H.fr+=(p.frm|0?60:50)*ISR;H.frame=0;if(H.fr>=1){H.fr-=1;H.frame=1;if((p.arpf|0)>0&&++H.arpC>=(p.arpf|0)){H.arpC=0;H.arpI++;}}}};

/* ===================== 칩·로파이 드럼 (bchp): 초기 PCM 드럼 머신 방식 =====================
   초기 디지털 드럼 머신은 소리마다 짧은 PCM을 ROM에 두고, 소리마다 클록을 바꿔 음높이를 바꿨다(보간 없음, 영차 유지 DAC).
   - lm-1 · dmx 방식: 8비트 압신(μ-law, AM6070류 압신 DAC). 작은 소리의 잡음이 적고 큰 소리는 거칠다
   - sp-12 방식: 12비트 선형, 26.04kHz, 출력에 아날로그 저역 필터
   - chip: 4비트 선형, 낮은 클록, 1비트 LFSR 잡음(가정용 게임기 음원 방식)
   - 튠은 클록을 바꾼다(그래서 음높이와 함께 길이·대역이 같이 움직인다). 패드마다 튠·감쇠·레벨·팬
   - 출력: 클록에 맞춘 재구성 저역 필터(기계별) → 드라이브 → tone 필터
   근사: ROM 소리 자체는 합성(실기 샘플 아님). 기계별 클록(lm-1 약 28kHz, dmx 약 25kHz)과 재구성 필터 차단 주파수는 공개 자료가 엇갈려 근사.
        감쇠 노브는 SP-12의 디케이처럼 끝을 줄이는 방식으로 모든 기계에 둠 */
/* [이름, 클록Hz, 비트, 압신(1=μ-law), 재구성 필터Hz] */
const BCM=[['lm-1',28000,8,1,9500],['dmx',25000,8,1,8500],['chip',15700,4,0,0],['sp-12',26040,12,0,12500]];
const BCX={};
function bcMu(x,b){/* μ-law 8비트 부호화 → 복호 */const mu=255,s=Math.sign(x),y=Math.log(1+mu*Math.min(1,Math.abs(x)))/Math.log(1+mu);const q=Math.round(y*127)/127;return s*(Math.pow(1+mu,q)-1)/mu;}
function bcRom(mi){if(BCX[mi])return BCX[mi];const[nm,fs,bits,mu]=BCM[mi];const chip=mi===2;let lf=1;const nz=()=>{if(chip){const b=(lf^(lf>>1))&1;lf=(lf>>1)|(b<<14);return(lf&1)?1:-1;}return Math.random()*2-1;};
 const sq=ph=>ph-Math.floor(ph)<.5?1:-1;const S=x=>chip?sq(x):Math.sin(2*Math.PI*x);
 const mk=(len,fn)=>{const n=Math.floor(len*fs),d=new Float32Array(n);const st={p:0,p2:0,l:0,h:0,b1:0,b2:0};for(let i=0;i<n;i++)d[i]=fn(i/fs,st);let m=0;for(const x of d)m=Math.max(m,Math.abs(x));
  const q=Math.pow(2,bits-1)-1;for(let i=0;i<n;i++){let x=d[i]/(m||1)*.95;x=mu?bcMu(x):Math.round(x*q)/q;d[i]=x;}return d;};
 const bp=(st,x,f,q)=>{const g=Math.tan(Math.PI*f/fs),k=1/q;const v1=(st.b1+g*(x-st.b2))/(1+g*(g+k));const v2=st.b2+g*v1;st.b1=2*v1-st.b1;st.b2=2*v2-st.b2;return{bp:v1,lp:v2,hp:x-k*v1-v2};};
 const metal=(t,st)=>{let s=0;for(const f of [205,304,370,523,540,800]){s+=sq(f*t*(chip?1:1.0));}return s/6;};
 const R=[mk(.45,(t,st)=>{st.p+=(48+130*Math.exp(-t/.035))/fs;return S(st.p)*Math.exp(-t/.16)+(t<.004?nz()*.4:0);}),
  mk(.9,(t,st)=>{st.p+=(42+60*Math.exp(-t/.06))/fs;return S(st.p)*Math.exp(-t/.4);}),
  mk(.28,(t,st)=>{st.p+=190/fs;st.p2+=330/fs;return (S(st.p)*.5+S(st.p2)*.3)*Math.exp(-t/.05)+bp(st,nz(),3500,.7).hp*Math.exp(-t/.09)*.8;}),
  mk(.06,(t,st)=>{st.p+=1700/fs;st.p2+=480/fs;return (S(st.p)*.6+sq(st.p2)*.4)*Math.exp(-t/.012);}),
  mk(.3,(t,st)=>{const b=t<.03?Math.exp(-((t%.01)/.003)):Math.exp(-(t-.03)/.08)*.7;return bp(st,nz(),1200,1.5).bp*b*2;}),
  mk(.08,(t,st)=>bp(st,chip?nz():metal(t)+nz()*.5,8000,.8).hp*Math.exp(-t/.02)),
  mk(.5,(t,st)=>bp(st,chip?nz():metal(t)+nz()*.5,7500,.8).hp*Math.exp(-t/.18)),
  mk(1.2,(t,st)=>bp(st,chip?nz():metal(t)*1.3+nz()*.3,4500,.6).hp*Math.exp(-t/.5)),
  ...[95,130,175].map(f=>mk(.4,(t,st)=>{st.p+=f*(1+.5*Math.exp(-t/.05))/fs;return S(st.p)*Math.exp(-t/.14);})),
  mk(.3,(t,st)=>{st.p+=545/fs;st.p2+=815/fs;return bp(st,sq(st.p)+sq(st.p2),900,3).bp*Math.exp(-t/.08)*2;}),
  mk(.06,(t,st)=>{st.p+=2500/fs;return S(st.p)*Math.exp(-t/.015);}),
  mk(.12,(t,st)=>bp(st,nz(),6000,1).hp*Math.min(1,t/.012)*Math.exp(-t/.03)),
  mk(.25,(t,st)=>{st.p+=340*(1+.2*Math.exp(-t/.01))/fs;return S(st.p)*Math.exp(-t/.07);}),
  mk(.25,(t,st)=>{st.p+=(150+2000*Math.exp(-t/.02))/fs;return S(st.p)*Math.exp(-t/.06);})];
 BCX[mi]=R;return R;}
function bchpI(v,p,S){const mi=cl(p.kit|0,0,3),pad=((v.n-36)%16+16)%16;const R=bcRom(mi),d=R[pad];v.pad=pad;v.mi=mi;v.z=new ZohCh();v.z.start(d,0,d.length,-1);
 const fs=BCM[mi][1];v.inc=fs*Math.pow(2,((p.tune||0)+(p['t'+pad]||0))/12)*ISR;const dm=(p.dec??1)*(p['d'+pad]??1);v.len=d.length/v.inc;v.fe=dm>=1?0:v.len*dm;v.t=0;
 v.g=(p['l'+pad]??1)*(v.ac?1.3:1);dkPan(v,p['n'+pad]||0);if(pad===5&&S.bcOH&&!S.bcOH.dead)S.bcOH.kill=1;if(pad===6)S.bcOH=v;}
function bchpR(v,p,k,S){v.t++;let y=v.z.run(v.inc,false);if(!v.z.on&&Math.abs(v.z.cy)<1e-7){v.dead=true;}
 if(v.fe>0){const g=1-v.t/v.fe;if(g<=0){v.dead=true;return 0;}y*=g;}return y*v.g*vel(v)*.7;}
HOOK.bchp={post(S,p,k,L,R,n){const mi=cl(p.kit|0,0,3),rc=BCM[mi][4]*Math.pow(2,(p.tune||0)/12),dr=p.drv||0,tc=p.tone??16000;if(!S.bcF)S.bcF=[new SVF(),new SVF(),new SVF(),new SVF()];const F=S.bcF;const g1=gtan(rc),g2=gtan(tc);
 for(let i=0;i<n;i++){let a=L[i],b=R[i];if(rc>0&&rc<SR*.45){F[0].run(a,g1,1.3);F[1].run(b,g1,1.3);a=F[0].lp;b=F[1].lp;}
  if(dr>0){a=th(a*(1+dr*6))/(1+dr);b=th(b*(1+dr*6))/(1+dr);}if(tc<17000){F[2].run(a,g2,1.4);F[3].run(b,g2,1.4);a=F[2].lp;b=F[3].lp;}L[i]=a;R[i]=b;}}};
Object.assign(ENG,{bchp:[bchpI,bchpR,null,null]});POLY.bchp=24;

/* ---------------- bloom (blm): capsule 오리지널, 실제 기기를 본뜨지 않음 ----------------
   소리를 심어 키운다. 음 하나 = 배음 12개짜리 꽃.
   - 자람(grow): 누르는 순간에는 기본음만 있고, 배음이 아래에서 위로 차례로 피어난다. k번째 배음이 피는 시각 = grow·((k-1)/11)^1.3
   - 수명(life): 핀 배음은 높을수록 빨리 진다(시간 상수 life/(1+0.18k)). 끝까지 올리면 지지 않는다
   - 기울기(tilt): 배음 크기 1/k^(2·tilt). 세게 누를수록 위 배음이 더 열린다
   - 굽힘(bend): 굳은 줄처럼 배음이 k·√(1+B·k²)로 벌어져, 줄 → 유리 → 종으로 바뀐다
   - 꽃잎(petal): 짝수 배음을 줄이면 속이 빈(클라리넷 같은) 소리
   - 바람(wind): 배음마다 따로 느리게 흔들리는 음높이(센트)와 크기. 모드 휠(정원 화면에서 손가락 높이)이 더해진다
   - 꽃가루(pollen): 누르고 있는 동안 배음 하나가 이따금 짧은 알갱이로 튀고, 손을 떼면 한꺼번에 흩날린다
   - 떨어짐(fall): 알갱이가 떨어지며 내려가는 음높이(반음)
   - 뿌리(root): 한 옥타브 아래 사인, 퍼짐(spread): 홀수 배음 왼쪽, 짝수 배음 오른쪽
   발진기는 복소수 회전(사인 호출 없이 곱셈 4번)이고 32표본마다 주파수와 크기를 다시 계산해 그 사이는 직선으로 잇는다 */
const BLM_N=12,BLM_C=32;
function blmI(v,p){const N=BLM_N;v.re=new Float64Array(N);v.im=new Float64Array(N);v.cs=new Float64Array(N);v.sn=new Float64Array(N);v.a0=new Float64Array(N);v.a1=new Float64Array(N);
 v.wf=new Float64Array(N);v.wa=new Float64Array(N);v.wt=new Float64Array(N*2);
 for(let k=0;k<N;k++){const ph=Math.random()*2*Math.PI;v.re[k]=Math.cos(ph);v.im[k]=Math.sin(ph);}
 v.t=0;v.cc=0;v.sp=0;v.gr=[];v.pk=0;v.rs=(Math.random()*4294967295)|0;v.fall=false;v.rl=.9+.2*Math.random();}
function blmRnd(v){let x=v.rs|0||0x9e3779b9;x^=x<<13;x^=x>>>17;x^=x<<5;v.rs=x;return(x>>>0)/4294967296;}
/* 꽃가루 알갱이: 배음 하나의 주파수에서 시작해 떨어지며 사라지는 짧은 사인 */
function blmGrain(v,p,f,amp){if(v.gr.length>=8)return;const k=2+Math.floor(blmRnd(v)*(BLM_N-2));const B=(p.bnd??.15)**2*.02;const fr=f*(k+1)*Math.sqrt(1+B*(k+1)*(k+1))*(blmRnd(v)<.3?2:1);
 if(fr>SR*.42)return;const dur=.04+blmRnd(v)*.22;v.gr.push({ph:blmRnd(v),f:fr,df:Math.pow(2,-(p.fal??.3)*24/12/(dur*SR)),a:amp*(.5+.5*blmRnd(v))/(1+k*.12),d:Math.exp(-6.9/(dur*SR)),pan:blmRnd(v)*2-1,t:0});}
function blmRel(v,p){if(v.fall)return;v.fall=true;const n=Math.round((p.pol??.3)*7);const f=mtof(v.cn+v.ofs+(p.tune||0));for(let i=0;i<n;i++)blmGrain(v,p,f,.5*v.vel);}
function blmR(v,p,k,S){const e=tpA(v,k);if(e<0)return 0;const N=BLM_N;
 if(v.cc--<=0){v.cc=BLM_C-1;const nt=tpN(v,p,k,S);const f0=mtof(nt);
  const grow=.02*Math.pow(2,(p.grw??.3)*8.6),lif=p.lif??.6,life=lif>=.99?1e9:.15*Math.pow(2,lif*6);
  const tilt=(p.tlt??.45)*2-(v.vel-.6)*.6,B=(p.bnd??.15)**2*.02,odd=1-(p.shp??0)*.92;
  const wnd=Math.min(1,(p.wnd??.25)+(S.mw||0)*.6),ws=wnd*wnd;
  const t=v.t;const smooth=Math.min(1,BLM_C/(SR*.35));
  for(let j=0;j<N;j++){const kk=j+1;const r=kk*Math.sqrt(1+B*kk*kk);
   /* 바람: 배음마다 목표값을 이따금 새로 뽑고 천천히 따라간다 */
   if(blmRnd(v)<BLM_C/SR*(1.5+kk*.4)){v.wt[j*2]=(blmRnd(v)*2-1);v.wt[j*2+1]=(blmRnd(v)*2-1);}
   v.wf[j]+=(v.wt[j*2]-v.wf[j])*smooth;v.wa[j]+=(v.wt[j*2+1]-v.wa[j])*smooth;
   const fk=f0*r*Math.pow(2,v.wf[j]*ws*18*(1+kk*.08)/1200);
   const w=2*Math.PI*fk*ISR;v.cs[j]=Math.cos(w);v.sn[j]=Math.sin(w);
   const born=grow*Math.pow(j/(N-1),1.3),rise=grow*.25+.004;let a=0;
   if(fk<SR*.45&&t>born){const u=t-born;a=Math.min(1,u/rise);a*=Math.exp(-u/(life/(1+.18*kk)));a*=Math.pow(kk,-tilt*2.2)*(kk%2===0?odd:1);a*=1+v.wa[j]*ws*.7;}
   v.a0[j]=v.a1[j];v.a1[j]=a;}
  v.f0=f0;
  /* 누르고 있는 동안 꽃가루가 튄다 */if(!v.fall&&blmRnd(v)<(p.pol??.3)**2*BLM_C/SR*14)blmGrain(v,p,f0,.35*v.vel);
  /* 뿌리: 한 옥타브 아래 사인의 회전값 */v.sw=2*Math.PI*f0*.5*ISR;
  /* 매번 회전 오차를 바로잡는다 */for(let j=0;j<N;j++){const m=1/Math.hypot(v.re[j],v.im[j]);v.re[j]*=m;v.im[j]*=m;}
  v.ci=0;}
 const fr=(++v.ci)/BLM_C;let mid=0,side=0;const re=v.re,im=v.im,cs=v.cs,sn=v.sn;
 for(let j=0;j<N;j++){const x=re[j]*cs[j]-im[j]*sn[j];const y=re[j]*sn[j]+im[j]*cs[j];re[j]=x;im[j]=y;const a=v.a0[j]+(v.a1[j]-v.a0[j])*fr;const s=y*a;mid+=s;side+=(j&1?-s:s);}
 const sub=p.sub??.2;if(sub>0){v.sp+=v.sw;if(v.sp>6.283185307)v.sp-=6.283185307;mid+=Math.sin(v.sp)*sub*.8*Math.min(1,v.t*40);}
 /* 알갱이 */let gl=0,gr=0;for(let i=v.gr.length-1;i>=0;i--){const q=v.gr[i];q.ph+=q.f*ISR;if(q.ph>=1)q.ph-=1;q.f*=q.df;q.a*=q.d;const s=sn1(q.ph)*q.a;gl+=s*(1-q.pan)*.5;gr+=s*(1+q.pan)*.5;if(q.a<1e-4)v.gr.splice(i,1);}
 v.t+=ISR;const g=e*tpVel(v)*v.rl*.32;const spr=p.spr??.5;
 v.sd=(side*spr*.5*g+(gl-gr)*.5*g*1.6);
 const out=mid*g+(gl+gr)*.5*g*1.6;
 const ao=Math.abs(out);v.pk=ao>v.pk?ao:v.pk*.9995;
 /* 손을 뗀 뒤 배음이 다 지고 알갱이도 없으면(-90dB 아래) 보이스를 지운다 */if(v.fall&&!v.gr.length&&v.pk<3e-5)v.dead=true;
 return out;}
const sn1=ph=>Math.sin(2*Math.PI*ph);
Object.assign(ENG,{blm:[blmI,blmR,blmRel]});POLY.blm=10;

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

/* ===================== Roland CR-78 CompuRhythm (cr78) =====================
   기준: Roland CR-78 Service Notes(1979, 음원 보드 VG-11A 회로도와 15쪽 공장 교정표), 사용 설명서.
   공장 교정표의 주파수, 감쇠(첫 봉우리에서 1/10, 즉 -20dB까지), 출력 레벨(Vpp)을 그대로 쓴다.
   - BD 62.5Hz 100ms, SD 톤 340Hz, RS 1480Hz 5ms, 클라베 2630Hz 18ms, 하이 봉고 600Hz 40ms, 로 봉고 400Hz 40ms, 로 콩가 208Hz 150ms
     (BD·봉고·콩가·SD 톤은 트랜지스터 하나짜리 위상 이동 "링잉" 발진기, RS·클라베는 700mH 코일 LC 탱크를 다이오드 펄스로 울림)
   - HH·CY·마라카스: 금속음 발진기가 없다. 잡음 → 공용 VCA → 45mH∥0.0068µF 탱크(약 9.1kHz) → 고역 통과. 엔벨로프만 다르다
     HH 0.018µF·1.5M(60ms), 마라카스 0.0082µF·1M(20ms), CY 빠른 0.0082µF·470k + 느린 0.12µF·4.7M 꼬리(350ms). 열린 하이햇은 없다
   - SD 잡음: 0.018µF·1.5M 엔벨로프, 10.5kHz 저역 뒤 강한 고역 통과. 톤은 약 20ms, 잡음 꼬리가 뒤를 잇는다
   - 메탈릭 비트: CMOS 사각파 셋(6170·5620·4080Hz) → VCA(50ms) → 약 5.6kHz 탱크
   - 카우벨: 자유 발진 800·555Hz 위상 이동 발진기 → VCA(60ms) → 탱크(C550 값이 흐려 3.5kHz로 읽음, 근사)
   - 귀로: 잡음을 125Hz(높음)·77Hz(낮음) 사각파로 잘라 약 6.1kHz 탱크로. 게이트 길이는 회로도에서 확인 못 해 근사(높음 70ms, 낮음 140ms)
   - 탬버린: 잡음 → VCA(220ms) → 탱크("1R" 코일 값이 부품표에 없어 중심 주파수는 근사 7kHz)
   - 패널: VOLUME, BALANCE(아래로 BD쪽, 위로 고음 타악기쪽), ACCENT(마스터 VCA를 액센트 스텝에서 올림, 음색별이 아님),
     ADD VOICE(탬버린, 귀로, 메탈릭 비트 크기). 내부 트리머(BD·봉고·콩가 음높이·감쇠, VR60 HH/CY/M 레벨, VR61 SD 레벨)도 페이지로 둔다 */
(()=>{
const K=v=>(v??5)/10,trim=(v,span)=>Math.pow(2,((v??5)-5)/5*span);/* 내부 트리머: 5 = 공장값, 양끝 ±span 옥타브 */
const t60=t20=>t20*3;/* 교정표의 -20dB 시간을 -60dB 시간으로 */
const lev=Vpp=>Vpp/.8;/* 교정표 출력 레벨, RS 0.8Vpp를 1로 */

/* 링잉 발진기: 공진기 + 트리거가 결합 커패시터를 지나며 생기는 첫 스파이크 */
function ring(v,f,t20,ts,spike){const x=v.t===1?1:0;let y=v.r.run(x,f,t60(t20));if(spike)y+=spike*Math.exp(-ts/.0006)*(ts<.003?1:0);return y;}
const P={};
const rv=(f0,t20,L,fk,dk,grp,spike)=>({init(v){v.r=new DKRes();v.grp=grp;},run(v,p,S,ts){return ring(v,f0*trim(p[fk],.5),t20*trim(p[dk],1),ts,spike)*lev(L)*(grp==='bd'?S.crBd:S.crHi);}});
P.bd=rv(62.5,.1,.4,'bdf','bdd','bd',.35);
P.lc=rv(208,.15,.3,'lcf','lcd','bd');/* 콩가는 BALANCE의 BD 쪽 묶음 */
P.lb=rv(400,.04,.15,'lbf','lbd','hi');P.hb=rv(600,.04,.15,'hbf','hbd','hi');
P.rs={init(v){v.r=new DKRes();},run(v,p,S,ts){return v.r.run(v.t===1?1:0,1480,t60(.005))*lev(.8)*S.crHi;}};
P.cl={init(v){v.r=new DKRes();},run(v,p,S,ts){return v.r.run(v.t===1?1:0,2630,t60(.018))*lev(.15)*S.crHi;}};
P.sd={init(v){v.r=new DKRes();v.f=new DKOne();v.h1=new DKOne();v.h2=new DKOne();},run(v,p,S,ts){const tone=v.r.run(v.t===1?1:0,340,t60(.02))*.9;
 const n=v.h2.hp(v.h1.hp(v.f.lp(Math.random()*2-1,10500),6400),6400);return (tone+n*Math.exp(-ts/.027)*1.6)*lev(.4)*trim(p.sdl,1)*S.crHi;}};
/* 잡음 금속음(HH, CY, 마라카스): 공용 9.1kHz 탱크 */
const met=(env,L,g)=>({init(v){v.b=new DKSvf();v.h1=new DKOne();v.h2=new DKOne();},run(v,p,S,ts){v.b.run(Math.random()*2-1,9100,2.5);const y=v.h2.hp(v.h1.hp(v.b.bp,3000),3000);return y*env(ts)*lev(L)*g*trim(p.hhl,1)*S.crHi;}});/* g: 교정표 레벨에 맞춘 잡음 크기 보정 */
P.hh=met(ts=>Math.exp(-ts/.027),.4,1.07);P.ma=met(ts=>Math.exp(-ts/.0082),.4,1.2);P.cy=met(ts=>.8*Math.exp(-ts/.0039)+.2*Math.exp(-ts/.33),.4,1.4);/* CY 꼬리: 0.12µF·4.7M 공칭에서 교정표 350ms에 맞춤 */
P.mb={init(v){v.o=new DKSq([6170,5620,4080]);v.b=new DKSvf();},run(v,p,S,ts){v.b.run(v.o.run(1),5600,2);return v.b.bp*Math.exp(-ts/(.05/2.303))*lev(.35)*.4*K(p.mbl)*2*S.crHi;}};
P.cb={init(v){v.b=new DKSvf();},run(v,p,S,ts){const x=Math.sin(2*Math.PI*800*ts+S.crCb1)*.6+Math.sin(2*Math.PI*555*ts+S.crCb2)*.4;/* 자유 발진: 위상이 노트마다 다르다 */
 v.b.run(x,3500,.9);return (v.b.bp*.7+x*.3)*Math.exp(-ts/(.06/2.303))*lev(.2)*2.5*S.crHi;}};
const gu=(rate,gate)=>({init(v){v.b=new DKSvf();},run(v,p,S,ts){const ch=ts<gate&&((ts*rate)%1)<.5?1:0;v.b.run((Math.random()*2-1)*ch,6100,2.2);if(ts>gate+.03)v.dead=true;return v.b.bp*lev(.3)*.6*K(p.gul)*2*S.crHi;}});
P.gu=gu(125,.07);P.gul=gu(77,.14);
P.tb={init(v){v.b=new DKSvf();},run(v,p,S,ts){v.b.run(Math.random()*2-1,7000,2.5);return v.b.bp*Math.exp(-ts/(.22/2.303))*lev(.25)*.45*K(p.tbl)*2*S.crHi;}};
/* 패드 배치(역할 순서): 0 BD, 2 SD, 3 RS, 4 귀로(짧게), 5 HH, 7 CY, 8 로 콩가, 9 로 봉고, 10 하이 봉고, 11 카우벨, 12 클라베, 13 마라카스, 14 탬버린, 15 메탈릭 비트, 1 귀로(길게). 6(열린 햇)은 CR-78에 없어 비움 */
const pads=new Array(16).fill(null);[[0,'bd'],[1,'gul'],[2,'sd'],[3,'rs'],[4,'gu'],[5,'hh'],[7,'cy'],[8,'lc'],[9,'lb'],[10,'hb'],[11,'cb'],[12,'cl'],[13,'ma'],[14,'tb'],[15,'mb']].forEach(([i,k])=>pads[i]=P[k]);
dkRegister('cr78',{pads,gain:.75});
/* BALANCE(50k B, 와이퍼 접지)와 ACCENT(마스터 VCA): 블록마다 계산. 액센트는 그 노트가 액센트일 때 보이스 게인으로 */
HOOK.cr78={prep(S,p){const b=K(p.bal);S.crBd=Math.min(1,2*(1-b));S.crHi=Math.min(1,2*b);if(S.crCb1==null){S.crCb1=Math.random()*6.28;S.crCb2=Math.random()*6.28;}S.crCb1=(S.crCb1+2*Math.PI*800*128*ISR)%6.2832;S.crCb2=(S.crCb2+2*Math.PI*555*128*ISR)%6.2832;}};
const ini=ENG.cr78[0];ENG.cr78[0]=(v,p,S)=>{ini(v,p,S);if(!v.dead&&v.ac)v.g=Math.pow(10,K(p.acc)*6/20);};/* ACCENT 최대 약 +6dB(근사) */
})();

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

/* ---------------- Roland D-50 (d50): LA(Linear Arithmetic) 합성 ----------------
   기준: Roland D-50 Owner's Manual(파라미터 구조와 범위: 패치 = 어퍼·로어 톤, 톤 = 파셜 2개 + 스트럭처 1–7, WG·TVF·TVA, 5단 엔벨로프, P-ENV, LFO,
   톤마다 코러스 8종, 패치 리버브 32종), 스트럭처 표(1 S+S, 2 S+RM, 3 P+S, 4 P+RM, 5 S+RM(S,P), 6 P+P, 7 P+RM: 링 모듈레이터 출력은 파셜1 × 파셜2이고
   파셜2 자리에 들어간다), Sound On Sound와 polynominal.com의 D-50 해설(TVF는 디지털 4극 저역 통과, PCM 파셜에는 TVF가 없다)
   - 신스 파셜: WG(톱니/사각, 펄스 폭 0–100, PW 벨로시티·LFO) → TVF(컷오프 0–100, 공진 0–30, 키 팔로, ENV 깊이·벨로시티, LFO) → TVA(레벨 0–100, 벨로시티 범위, LFO)
   - PCM 파셜: 어택 트랜지언트(짧게 한 번)와 루프 파형 → TVA. TVF를 거치지 않는다(실기와 같음)
   - 엔벨로프(TVF·TVA): T1→L1, T2→L2, T3→L3, T4→서스테인 레벨, 건반을 떼면 T5에 엔드 레벨(TVA는 0)로. 시간과 레벨 0–100
   - P-ENV(톤마다): T1–T3, L0–L2, 서스테인, 엔드
   - 출력: 톤마다 코러스(chorus 1·2, flanger 1·2, feedback chorus, tremolo, chorus tremolo, dimension) → 합쳐서 리버브(앞 16종: hall, room, delay, gate)
   근사: PCM 파형 데이터는 Roland ROM이라 쓸 수 없다. 이름과 성격(숨, 말렛, 뜯기, 해머, 금속 등)에 맞춘 짧은 어택 트랜지언트와 루프를 모달 합성과 걸러낸 잡음으로
        새로 만들었다. 엔벨로프·LFO 시간 곡선, 컷오프 눈금(약 9옥타브), 공진 최대, TVA 레벨 곡선, 톤마다 LFO 하나(실기는 3개)로 줄임, 톱니파의 PW 동작,
        코러스와 리버브 알고리즘(종류별 지연 시간·깊이), 리버브 17–32번(확장 카드 계열)은 빠졌다 */
const D5PCM=[ /* [이름, 종류, 자료]: 'm' 모달 어택 [[비, 진폭, 감쇠(s)]...], 잡음 [크기, 감쇠, 중심 배수]; 'l' 루프 배음 [[h, a]] */
 ['marimba','m',[[1,1,.35],[3.93,.45,.06],[9.2,.15,.02]],[.25,.006,8]],['vibraphone','m',[[1,1,1.6],[4,.35,.4],[10,.12,.1]],[.1,.004,10]],
 ['xylophone','m',[[1,1,.18],[3,.5,.05],[6.2,.2,.02]],[.4,.004,12]],['log bass','m',[[1,1,.5],[2,.4,.15],[3.95,.25,.06]],[.2,.008,4]],
 ['hammer','m',[[1,.6,.08],[2.4,.4,.04],[5.3,.3,.02]],[.9,.01,6]],['kalimba','m',[[1,1,.6],[5.9,.4,.08],[12.3,.15,.03]],[.15,.004,8]],
 ['pluck','m',[[1,1,.3],[2,.6,.2],[3,.4,.12],[4,.3,.08]],[.6,.006,10]],['chink','m',[[2.7,.6,.05],[5.1,.5,.03],[7.7,.4,.02]],[.8,.006,20]],
 ['bells','m',[[1,1,1.2],[2.76,.6,.6],[5.4,.4,.3],[8.93,.25,.15]],[.05,.003,15]],['nail file','m',[[1,.1,.05]],[1,.08,16]],
 ['pick','m',[[1,1,.15],[2,.5,.1],[3,.4,.06]],[1,.004,18]],['piano','m',[[1,1,1.2],[2,.5,.8],[3,.35,.5],[4,.2,.4],[5.01,.15,.3]],[.4,.01,6]],
 ['harp','m',[[1,1,.9],[2,.4,.5],[3,.2,.3]],[.3,.005,8]],['steel str','m',[[1,1,1],[2,.7,.7],[3,.5,.5],[4,.4,.4],[5,.3,.3],[6,.25,.2]],[.5,.006,12]],
 ['pick bass','m',[[1,1,.8],[2,.6,.4],[3,.3,.2]],[.7,.006,6]],['thump','m',[[1,1,.12],[1.5,.4,.05]],[.5,.02,2]],
 ['breath','m',[[1,.15,.25]],[1,.25,3]],['steamer','m',[[1,.05,.3]],[1,.5,1.5]],['flute','m',[[1,.8,.4],[2,.2,.3]],[.8,.06,4]],
 ['lips','m',[[1,1,.15],[2,.8,.12],[3,.7,.1],[4,.5,.08],[5,.4,.06]],[.3,.03,6]],['violin bow','m',[[1,.8,.3],[2,.6,.25],[3,.5,.2]],[.6,.08,8]],
 ['pizzicato','m',[[1,1,.25],[2,.5,.15],[3,.3,.1]],[.3,.004,8]],
 ['drawbars','l',[[1,1],[2,.7],[3,.5],[4,.6],[6,.3],[8,.35]]],['organ loop','l',[[1,1],[2,.5],[4,.4],[8,.3],[16,.2]]],['e.piano loop','l',[[1,1],[2,.15],[3,.05],[7,.08]]],
 ['spectrum 1','l',[[1,.5],[3,.6],[5,.8],[7,1],[9,.6],[11,.3]]],['spectrum 2','l',[[1,.3],[4,.5],[6,1],[9,.7],[13,.4],[17,.3]]],['spectrum 3','l',[[2,.6],[5,.8],[8,1],[11,.6],[14,.5],[19,.3]]],
 ['voice loop','l',[[1,.6],[2,.8],[3,1],[4,.6],[5,.4],[8,.25],[9,.25],[19,.1]]],['string loop','l',[[1,1],[2,.5],[3,.33],[4,.25],[5,.2],[6,.17],[7,.14],[8,.12]]]];
const D5ST=[[0,0,0],[0,0,0],[0,0,1],[1,0,0],[1,0,1],[0,1,1],[1,1,0],[1,1,1]];/* 스트럭처 n: [파셜1 PCM?, 파셜2 PCM?, 링?] (1부터) */
function d5t(T){return T<=0?0:.0012*Math.pow(1.105,T);}/* 엔벨로프 시간(초), 근사 */
function d5Env(p,P,tvf){/* 5단 엔벨로프 설정 */const t=k=>d5t(p[P+(tvf?'f':'a')+k]|0),l=k=>(p[P+(tvf?'g':'b')+k]??100)/100;
 return{T:[t(1),t(2),t(3),t(4),t(5)],L:[l(1),l(2),l(3),(p[P+(tvf?'gs':'bs')]??80)/100,tvf?(p[P+'ge']|0)/100:0]};}
function d5EnvOn(e){e.st=0;e.t=0;e.from=e.v||0;}
function d5EnvTick(e,c,dt){if(e.st>=6)return e.v;e.t+=dt;const st=e.st;if(st===4){e.v=c.L[3];return e.v;}
 const T=st===5?c.T[4]:c.T[st],to=st===5?c.L[4]:c.L[st];const u=T<=0?1:Math.min(1,e.t/T);e.v=e.from+(to-e.from)*u;
 if(u>=1){e.from=to;e.t=0;e.st=st===5?6:st+1;}return e.v;}
function d5EnvOff(e){if(e.st<5){e.st=5;e.from=e.v;e.t=0;}}
/* 디지털 4극 저역 통과(ZDF 래더, 선형) */
function d5Lad(f,x,g,k){const G=g/(1+g);const s=f.s;const S=((s[0]*G+s[1])*G+s[2])*G*1+s[3];const G4=G*G*G*G;
 const sig=(s[0]*G*G*G+s[1]*G*G+s[2]*G+s[3])/(1+g);const u=(x-k*sig)/(1+k*G4);let y=u;for(let i=0;i<4;i++){const v=(y-s[i])*G;const o=v+s[i];s[i]=o+v;y=o;}return y;}
function d5Part(v,p,T,j,pcm){const P=T+(j+1);const q={P,pcm,ph:Math.random(),ph2:0,t:0,fe:{st:0,v:0,t:0,from:0},ae:{st:0,v:0,t:0,from:0},f:{s:new Float64Array(4)},g:1,k:0,lp:0,nz:0,ns:new SVF()};
 q.fc=d5Env(p,P,true);q.ac=d5Env(p,P,false);d5EnvOn(q.fe);d5EnvOn(q.ae);
 if(pcm){const w=D5PCM[cl(p[P+'pc']|0,0,D5PCM.length-1)];q.w=w;if(w[1]==='m'){q.md=w[2].map(([r,a,d])=>({r,a,k:Math.exp(-6.91/(d*SR)),e:1,ph:0}));q.nzp=w[3];q.ne=1;q.nk=Math.exp(-6.91/(w[3][1]*SR));}else{q.hm=w[2];}}
 return q;}
function d5I(v,p,S){v.S=S;const km=p.km|0;const sp=p.sp??60;v.tones=[];
 const useU=km!==2||v.n>=sp,useL=km===1||(km===2&&v.n<sp);
 for(const T of ['u','l']){if(T==='u'&&!useU)continue;if(T==='l'&&!useL)continue;const st=D5ST[cl(p['t'+T+'st']??1,1,7)];
  const tn={T,st,p:[d5Part(v,p,T,0,!!st[0]),d5Part(v,p,T,1,!!st[1])],pe:{st:0,v:(p['t'+T+'q0']|0)/50,t:0,from:(p['t'+T+'q0']|0)/50},lph:0,lt:0,lrnd:0,sh:T==='l'?(p.ls|0):0};
  tn.pc={T:[d5t(p['t'+T+'p1']|0),d5t(p['t'+T+'p2']|0),d5t(p['t'+T+'p3']|0),0,d5t(p['t'+T+'p3']|0)],L:[(p['t'+T+'q1']|0)/50,(p['t'+T+'q2']|0)/50,(p['t'+T+'qs']|0)/50,(p['t'+T+'qs']|0)/50,(p['t'+T+'qe']|0)/50]};tn.pe.st=0;
  v.tones.push(tn);}
 v.kc=0;v.q=0;}
function d5Rel(v){for(const tn of v.tones){for(const q of tn.p){d5EnvOff(q.fe);d5EnvOff(q.ae);}d5EnvOff(tn.pe);}}
function d5RT(v){for(const tn of v.tones){for(const q of tn.p){d5EnvOn(q.fe);d5EnvOn(q.ae);}tn.pe.st=0;tn.pe.t=0;tn.pe.from=tn.pe.v;}}
function d5R(v,p,k,S){glide(v,p,k);const H=S.d5H;if(!H)return 0;const vel=v.vel;let alive=false;
 const ctl=v.kc--<=0;if(ctl)v.kc=15;
 for(const tn of v.tones){const T=tn.T,TP='t'+T;
  /* 톤 LFO(톤마다 하나로 줄임): 삼각, 톱니, 사각, 랜덤 */
  const lr=.05*Math.pow(1.075,p[TP+'lr']??50);tn.lph+=lr*ISR;if(tn.lph>=1){tn.lph-=1;tn.lrnd=Math.random()*2-1;}tn.lt+=ISR;
  const lw=p[TP+'lw']|0,ph=tn.lph;let lfo=lw===0?1-4*Math.abs(ph-.5):lw===1?2*ph-1:lw===2?(ph<.5?1:-1):tn.lrnd;const ld=d5t(p[TP+'ld']|0);lfo*=ld<=0?1:Math.min(1,tn.lt/ld);
  const pe=d5EnvTick(tn.pe,tn.pc,ISR);
  const base=v.cn+tn.sh+(p.tune||0)+S.bend+pe*12+lfo*(p[TP+'pl']|0)/100*1+S.mw*lfo*.5;
  const ys=[0,0];
  for(let j=0;j<2;j++){const q=tn.p[j],P=q.P;const a=d5EnvTick(q.ae,q.ac,ISR);if(q.ae.st<6)alive=true;
   const f=mtof(base+(p[P+'co']|0)+(p[P+'fi']|0)/100);const dt=f*ISR;let y=0;
   if(q.pcm){/* PCM 파셜: 어택 트랜지언트(모달 + 잡음) 또는 루프 */const w=q.w;const r=f/261.63;
    if(w[1]==='m'){for(const m of q.md){m.ph+=m.r*dt;if(m.ph>=1)m.ph-=1;if(m.r*f<SR*.45)y+=sn(m.ph)*m.a*m.e;m.e*=m.k;}
     if(q.ne>1e-4){const nz=q.nzp;q.ns.run(Math.random()*2-1,gtan(Math.min(SR*.45,f*nz[2])),1.2);y+=q.ns.bp*nz[0]*q.ne*1.5;q.ne*=q.nk;}}
    else{q.ph+=dt;if(q.ph>=1)q.ph-=1;for(const[h,am]of w[2]){if(h*f<SR*.45)y+=sn(q.ph*h)*am;}y*=.45;}}
   else{/* WG: 톱니/사각 + 펄스 폭. 펄스 폭 0 = 50%, 100 = 약 3% */q.ph+=dt;if(q.ph>=1)q.ph-=1;
    const pw=cl((p[P+'pw']|0)/100+(p[P+'pl']|0)/100*lfo*.5+(p[P+'pv']|0)/100*(vel-.5),0,1);const wdt=.5-.47*pw;
    if((p[P+'wf']|0)===1){y=sawB(q.ph,dt);if(pw>0){const g=q.ph<wdt*2?1:0;y=y*(1-pw)+y*g*pw;}}else y=sqB(q.ph,dt,wdt);
    /* TVF: 디지털 4극. 컷오프 0–100 ≈ 30Hz–20kHz(지수), ENV 깊이 100 = +7옥타브, 키 팔로 100 = 1옥타브/옥타브 */
    const fe=d5EnvTick(q.fe,q.fc,ISR);
    if(ctl){const vf=1-(p[P+'fv']|0)/100*(1-vel);const oc=(p[P+'cf']??60)/100*9.4+fe*(p[P+'fd']|0)/100*7*vf+(v.cn-60)/12*(p[P+'kf']??50)/100+lfo*(p[P+'fl']|0)/100*2;
     q.g=Math.tan(Math.PI*Math.min(30*Math.pow(2,oc),SR*.45)*ISR);q.k=(p[P+'rs']|0)/30*3.7;}
    y=d5Lad(q.f,y*.6,q.g,q.k)*(1+q.k*.25);}
   /* TVA: 레벨 0–100(제곱 곡선 근사), 벨로시티 범위, LFO */
   const amp=Math.pow((p[P+'lv']??80)/100,2)*(1-(p[P+'vv']??20)/50*(1-vel))*(1-(p[P+'al']|0)/100*.5*(1+lfo));ys[j]=y*a*amp;}
  /* 스트럭처: 링 모듈레이터가 있으면 파셜2 자리에 파셜1 × 파셜2 */
  const bl=(p[TP+'bl']??50)/100;const g1=Math.min(1,(1-bl)*2),g2=Math.min(1,bl*2);
  const o=ys[0]*g1+(tn.st[2]?ys[0]*ys[1]*4:ys[1])*g2;H[T==='u'?'bu':'bl'][H.i]+=o*(T==='u'?Math.min(1,(1-(p.tb??50)/100)*2):Math.min(1,(p.tb??50)/100*2));}
 if(v.rel&&!alive){v.dead=true;}return 0;}
/* 코러스: 톤마다. [기본 지연 ms, 깊이 ms, 되먹임, 트레몰로] */
const D5CH=[null,[8,3,0,0],[12,5,0,0],[2,1.5,.5,0],[1,.8,.7,0],[8,3,.45,0],[0,0,0,1],[9,3,0,1],[6,.6,0,0]];
function d5Cho(c,x,p,T,L){const ty=p['t'+T+'ct']|0,d=D5CH[ty];if(!d)return[x,x];const rate=.1*Math.pow(100,(p['t'+T+'cr']??40)/100),dep=(p['t'+T+'cd']??50)/100,bal=(p['t'+T+'cb']??50)/100;
 c.ph+=rate*ISR;if(c.ph>=1)c.ph-=1;const s=Math.sin(c.ph*6.2832);let l=x,r=x;
 if(d[0]>0){c.b[c.w]=x+c.fb*d[2];const tap=(m)=>{const ms=d[0]+d[1]*dep*m;let rp=c.w-ms*.001*SR;if(rp<0)rp+=4096;const i=rp|0,f=rp-i;return c.b[i&4095]+(c.b[(i+1)&4095]-c.b[i&4095])*f;};
  const a=tap(s),b=tap(ty===8?-s:-s*.9);c.fb=a;c.w=(c.w+1)&4095;
  if(ty===8){/* 디멘션: 원음과 섞고 좌우를 교차 */l=x*(1-bal)+(a*.7+b*.3)*bal;r=x*(1-bal)+(b*.7+a*.3)*bal;}else{l=x*(1-bal)+a*bal;r=x*(1-bal)+b*bal;}}
 if(d[3]){const tr=dep*.8;l*=1-tr*(.5+.5*s);r*=1-tr*(.5-.5*s);}return[l,r];}
/* 리버브: 앞 16종. 0 끔. 1–10 홀·룸(크기, 감쇠, 금속성), 11 싱글 딜레이 102ms, 12–14 크로스 딜레이 180/224/316ms, 15 게이트, 16 리버스 게이트 */
const D5RV=[null,[.55,1.6,.4],[.75,2.2,.45],[1,3,.5],[.85,2.6,.35],[.3,.8,.6],[.35,1,.15],[.3,.6,.5],[.45,.9,.5],[.55,1.2,.5],[.7,1.5,.5]];
const D5RN=['off','small hall','medium hall','large hall','chapel','box','small metal room','small room','medium room','medium large room','large room','single delay 102ms','cross delay 180ms','cross delay 224ms','cross delay 316ms','gate reverb','reverse gate'];
function d5Rev(R,xl,xr,p){const ty=p.rv|0;if(!ty)return[0,0];const x=(xl+xr)*.5;R.b[R.w]=x;
 const rd=ms=>{let rp=R.w-ms*.001*SR;if(rp<0)rp+=R.N;return R.b[rp|0];};let ol=0,or=0;
 if(ty>=11&&ty<=14){const ms=[102,180,224,316][ty-11];/* 되먹임은 지연선 입력으로 */if(ty===11){const y=rd(ms);R.b[R.w]=x+y*.35;ol=or=y;}else{const a=rd(ms),b=rd(ms*1.5);R.b[R.w]=x+(a+b)*.22;ol=a;or=b;}}
 else{const P=ty<=10?D5RV[ty]:[.5,.7,.5];const sz=P[0],g=Math.pow(10,-3*(sz*.04)/Math.max(.2,P[1])),dm=P[2];
  let inx=x;if(ty>=15){/* 게이트: 소리가 들어온 뒤 약 220ms만 열린다. 리버스: 그 사이 점점 커진다 */const e=Math.abs(x);R.gt=e>.01?0:R.gt+ISR;const open=R.gt<.22;R.ge+=((open?1:0)-R.ge)*.002;inx=x;}
  const D=R.D,L=[1557,1617,1491,1422].map(l=>l*sz*SR/44100);let s=0;const o=[];for(let i=0;i<4;i++){let rp=D[i].w-L[i];if(rp<0)rp+=D[i].n;o.push(D[i].b[rp|0]);}
  const hs=(o[0]+o[1]+o[2]+o[3])*.5;for(let i=0;i<4;i++){let y=o[i]-hs;R.lp[i]=y*(1-dm)+R.lp[i]*dm;D[i].b[D[i].w]=inx*.3+R.lp[i]*g;D[i].w=(D[i].w+1)%D[i].n;}
  ol=o[0]+o[2];or=o[1]+o[3];if(ty===15){ol*=R.ge;or*=R.ge;}if(ty===16){const ramp=Math.min(1,R.gt/.22);ol*=R.ge*ramp;or*=R.ge*ramp;}
  /* 초기 디지털 리버브의 해상도: 12비트 양자화(근사) */ol=Math.round(ol*2048)/2048;or=Math.round(or*2048)/2048;}
 R.w=(R.w+1)%R.N;return[ol,or];}
Object.assign(ENG,{d50:[d5I,d5R,d5Rel,d5RT]});POLY.d50=16;
HOOK.d50={prep(S){if(!S.d5H){const mk=()=>({b:new Float32Array(4096),w:0,ph:Math.random(),fb:0});S.d5H={dl:0,lx:0,dr:0,rx:0,bu:new Float32Array(128),bl:new Float32Array(128),i:-1,cu:mk(),cl:mk(),
  R:{N:SR|0,b:new Float32Array(SR|0),w:0,f1:0,f2:0,gt:1,ge:0,lp:new Float64Array(4),D:[0,1,2,3].map(()=>({b:new Float32Array(Math.ceil(1700*SR/44100)+8),n:Math.ceil(1700*SR/44100)+8,w:0}))}};}S.d5H.i=-1;},
 lfo(S){if(S.d5H)S.d5H.i++;},
 post(S,p,k,L,R,n){const H=S.d5H;if(!H)return;const rb=(p.rb??40)/100;
  for(let i=0;i<n;i++){const u=d5Cho(H.cu,H.bu[i],p,'u'),l=d5Cho(H.cl,H.bl[i],p,'l');H.bu[i]=0;H.bl[i]=0;let a=u[0]+l[0],b=u[1]+l[1];const r=d5Rev(H.R,a,b,p);a=(a+r[0]*rb*1.2)*.7071;b=(b+r[1]*rb*1.2)*.7071;/* 출력 커플링(약 10Hz): 좁은 펄스의 직류를 뺀다 */H.dl=a-H.lx+.9987*H.dl;H.lx=a;H.dr=b-H.rx+.9987*H.dr;H.rx=b;L[i]=H.dl;R[i]=H.dr;}}};

/* ===================== 테이프 신스(OP-1풍)의 드럼 신스 (dbx): d-box =====================
   기준: teenage engineering OP-1 사용 설명서(원판) 6.7 "d-box drum engine": 드럼 소리를 만들기 좋은 2발진기 신스, 키마다 다른 소리.
   인코더 blue = pitch, green = waveform, white = envelope, orange = cross mod, shift를 누르면 둘째 발진기(와 필터 컷오프)
   - 패드마다(키마다) 기본 소리가 있고 패드 페이지의 네 노브(pitch, wave, envelope, cross mod)가 그 패드만 바꾼다
   - 발진기 1: 사인 → 삼각 → 톱니 → 사각 → 잡음을 잇는 파형, 피치 스윕(시작이 높고 빠르게 내려옴), 앰프 감쇠
   - 발진기 2: 발진기 1에 대한 비율, 파형, 감쇠. cross mod는 발진기 2 → 발진기 1 위상 변조와 링 변조
   - shift 페이지: 발진기 2 음높이·파형·엔벨로프(모든 패드에 더함), 드라이브. 출력 저역 필터(tone)
   - 닫힌 햇이 열린 햇을 끊는다
   근사: 패드별 기본 소리 값, 파형 잇기 방식, 피치 스윕 깊이·시간은 설명서에 수치가 없어 정함. 실기는 24건반, 여기서는 앱의 패드 16개 */
/* [f1Hz, 파형1, 스윕(옥타브), 스윕초, 감쇠초, 비율2, 파형2, 감쇠2, 레벨2, 크로스, 고역Hz, 박수(1)] */
const DBX=[[52,0,2.6,.028,.42,1.5,4,.012,.35,0,20],[40,0,1.6,.06,1.1,2,0,.2,.12,.05,20],[190,1,.7,.02,.13,1.7,4,.2,.95,.12,140],[1700,3,.25,.004,.028,.28,3,.03,.6,.3,380],
 [1150,4,0,.01,.22,1,4,.18,0,0,700,1],[7200,4,0,.01,.05,1.47,3,.05,.45,.6,6500],[7200,4,0,.01,.42,1.47,3,.4,.45,.6,6500],[3300,3,0,.01,1.3,1.41,3,1,.5,.8,2800],
 [88,0,.6,.08,.36,1.5,4,.02,.08,.05,30],[128,0,.6,.08,.3,1.5,4,.02,.08,.05,40],[178,0,.6,.07,.25,1.5,4,.02,.08,.05,50],[545,3,0,.01,.3,1.48,3,.3,.6,.15,260],
 [2500,0,.1,.003,.045,2.7,0,.03,.3,.1,800],[6000,4,0,.01,.09,1,4,.09,0,0,4200],[330,0,.25,.02,.19,1.6,0,.08,.15,.05,100],[90,0,5,.045,.17,3.1,1,.1,.3,.35,30]];
function dbxW(w,ph,v){/* 파형 0–4를 이웃끼리 섞는다 */const i=Math.min(3,Math.floor(w)),f=w-i;const a=dbxB(i,ph,v),b=f>0?dbxB(i+1,ph,v):0;return a*(1-f)+b*f;}
function dbxB(i,ph,v){switch(i){case 0:return sn(ph);case 1:return 1-4*Math.abs(ph-.5);case 2:return 2*ph-1;case 3:return ph<.5?1:-1;default:return v.nz;}}
function dbxI(v,p,S){const pad=((v.n-36)%16+16)%16,D=DBX[pad];v.pad=pad;v.D=D;v.t=0;v.p1=0;v.p2=0;v.nz=0;v.hp=new SVF();
 const t=(p['t'+pad]||0)+(p.tune||0);v.f1=D[0]*Math.pow(2,t/12);v.f2=v.f1*D[5]*Math.pow(2,(p.p2||0)/12);
 const wl=p['l'+pad]??1;v.w1=wl<=1?D[1]*wl:D[1]+(4-D[1])*(wl-1);v.w2=cl(D[6]+(p.w2||0)*4,0,4);v.x=cl(D[9]+(p['n'+pad]||0),0,1);
 const dm=(p['d'+pad]??1)*(p.dec??1);v.k1=Math.exp(-6.9/Math.max(1,D[4]*dm*SR));v.k2=Math.exp(-6.9/Math.max(1,D[7]*dm*(p.e2??1)*SR));v.a1=1;v.a2=1;
 v.g=(v.ac?1.25:1);if(pad===5&&S.dbxOH&&!S.dbxOH.dead)S.dbxOH.kill=1;if(pad===6)S.dbxOH=v;v.hg=gtan(D[10]);}
function dbxR(v,p,k,S){const D=v.D,ts=v.t++*ISR;const sw=D[2]?Math.pow(2,D[2]*Math.exp(-ts/D[3])):1;
 v.nz=Math.random()*2-1;v.p2+=v.f2*sw*ISR;v.p2-=Math.floor(v.p2);const o2=dbxW(v.w2,v.p2,v)*v.a2;
 v.p1+=v.f1*sw*ISR;v.p1-=Math.floor(v.p1);let ph=v.p1+v.x*1.2*o2;ph-=Math.floor(ph);const o1=dbxW(v.w1,ph,v);
 let s=o1*(1-v.x*.5)+o1*o2*v.x*.5+o2*D[8];
 let a=v.a1;if(D[11]){/* 박수: 짧은 터짐 셋 뒤 꼬리 */const b=ts<.03?Math.exp(-((ts%.01)/.0025)):0;a=Math.max(b,ts>.03?v.a1*.8:0);}
 v.a1*=v.k1;v.a2*=v.k2;v.hp.run(s,v.hg,1);s=v.hp.hp*a;if(v.a1<1e-4&&ts>.03)v.dead=true;return s*v.g*vel(v)*.6;}
HOOK.dbx={post(S,p,k,L,R,n){const dr=p.drv||0,c=p.tone??16000;if(!S.dbxF)S.dbxF=[new SVF(),new SVF()];const F=S.dbxF,g=gtan(c);
 for(let i=0;i<n;i++){let a=L[i],b=R[i];if(dr>0){a=th(a*(1+dr*6))/(1+dr);b=th(b*(1+dr*6))/(1+dr);}if(c<17000){F[0].run(a,g,1.4);F[1].run(b,g,1.4);a=F[0].lp;b=F[1].lp;}L[i]=a;R[i]=b;}}};
Object.assign(ENG,{dbx:[dbxI,dbxR,null,null]});POLY.dbx=24;

/* ---------------- 전기 피아노 (ep2): Rhodes Mark I/II, Wurlitzer 200A ----------------
   물리 기반 모델. 기준 자료:
   - M. Shear, "The Electric Rhodes Piano: physics-based model" (UCSB 석사 논문, 2011), F. Pfeifle·R. Bader의 Rhodes·Wurlitzer 측정과
     모델링 논문(Wurlitzer 200A 정전 픽업, 2016–2017), L. Gabrielli 외 "Rhodes tone generator" 해석(DAFx 2020), Rhodes 서비스 매뉴얼(보이싱 절차)
   구조(두 악기 같음): 해머 → 진동체(감쇠 공진기 몇 개) → 변위를 픽업의 비선형 함수에 넣고 시간 미분 → 앰프(블록 후처리)
   - 해머: 접촉 시간 Tc의 반 코사인 힘 펄스. 세게 칠수록, 단단할수록 Tc가 짧아져 높은 모드(벨)가 더 들어간다(펄스 스펙트럼 sinc/(1-(fT)^2))
   - Rhodes: 톤 제너레이터 = 타인(외팔보) + 톤바(소리굽쇠). 타인 1차 모드와 톤바가 거의 같은 주파수라 느린 맥놀이와 긴 서스테인.
     타인 2차 모드(외팔보 1:6.27, 튜닝 스프링 질량 때문에 실제로는 약 7배 근처)가 '벨' 소리로 빨리 사라진다
     픽업: 전자기. 출력 = dΦ/dt, Φ(x) ∝ 1/√((x+x0)²+d²)(극 하나 근사). 타인이 극 중심에서 비켜 있는 정도(x0, 보이싱)와
     거리(d)로 바크가 정해진다. 진폭이 커질수록 짝수·홀수 배음이 늘어난다
   - Wurlitzer 200A: 리드(외팔보, 끝에 땜납 튜닝 질량) + 정전 픽업. 리드는 접지, 빗살 판은 약 +170V.
     출력 전류 = V·dC/dt, C(x)는 리드 끝이 판 평면을 지날 때 가장 크다(로렌츠 곡선 근사). 진폭이 크면 한 주기에 두 번 최대를 지나 2배음이 커진다(바크)
   - 댐퍼: 건반을 떼면 감쇠 계수를 바꾼다(펠트 댐퍼)
   - 앰프(블록 후처리): Rhodes 서스펜스 앰프의 스테레오 트레몰로(좌우가 반대 위상), Wurlitzer 200A의 모노 트레몰로(약 5.6Hz 고정 속도, 깊이만 조절),
     프리앰프 포화, 고역 감쇠
   근사: 모드 비율·감쇠 시간의 건반별 곡선, 픽업 함수 모양(측정 곡선 대신 해석식), 앰프 회로는 1극 필터와 tanh 포화로 줄였다 */
const EPM=[ /* 모델별: 모드 [비율, 상대 진폭, 감쇠(T60, 기본음 대비 비)] */
 {modes:[[1,1,1],[1.0012,.55,1.6],[7.05,.22,.045],[17.6,.06,.012]],tc:[1.9,1.0],amax:.95,sig:1}, /* Rhodes Mark I: 타인, 톤바(맥놀이), 벨, 3차 */
 {modes:[[1,1,1],[1.0012,.5,1.5],[7.05,.30,.04],[17.6,.08,.012]],tc:[1.4,.75],amax:.9,sig:1},   /* Mark II: 해머 팁이 더 단단함 */
 {modes:[[1,1,1],[6.3,.07,.03],[2.004,.0,.5]],tc:[3.0,1.6],amax:1.15,sig:0}];                   /* Wurlitzer 200A 리드 */
function ep2I(v,p,S){const md=cl(p.em|0,0,2),M=EPM[md];v.md=md;const n=v.n+(p.tune||0);const f0=mtof(n);v.f0=f0;const vel=cl(v.vel,0,1);
 /* 감쇠: 기본음 T60. Rhodes는 낮은 음 20초 이상, 높은 음 1–2초. Wurlitzer는 더 짧다 */
 const T0=(md<2?cl(15*Math.pow(2,-(n-40)/20),1.2,24):cl(7*Math.pow(2,-(n-45)/19),.8,12))*(p.dec??1);
 /* 해머 접촉 시간(ms): 속도와 해머 경도, 건반 위치(높은 음일수록 짧고 단단한 팁) */
 const tc=(M.tc[0]-M.tc[1]*vel)*(1.35-.7*(p.hard??.5))*Math.pow(2,-(n-60)/40)*.001;v.tcN=Math.max(3,Math.round(tc*SR));
 /* 픽업 기준 변위 진폭(거리 d 단위): 바크 노브 = 픽업을 얼마나 가깝게 두었나 */
 const A=M.amax*(.35+1.1*(p.bark??.45))*Math.pow(.15+.85*vel,1.25)*cl(Math.pow(2,-(n-64)/36),.45,1.3);
 v.O=[];for(let i=0;i<M.modes.length;i++){const[r,a,t]=M.modes[i];let amp=a;if(!amp)continue;const fr=f0*r;if(fr>SR*.42)continue;
  if(i>=2||(md===2&&i===1))amp*=(p.bell??.4)*2.2;/* 벨(타인 2·3차 모드, 리드 2차 모드)의 세기: 해머가 치는 위치와 팁 */
  const x=fr*tc,H=Math.abs(x<1e-3?1:Math.sin(Math.PI*x)/(Math.PI*x)/Math.max(.02,Math.abs(1-x*x)));/* 반 코사인 펄스 스펙트럼 */
  const T=Math.max(.01,T0*t*(i>=2?Math.pow(2,-(n-60)/30):1));const w=2*Math.PI*fr*ISR,rr=Math.exp(-6.91/(T*SR));
  v.O.push({w,r:rr,a1:2*rr*Math.cos(w),a2:-rr*rr,g:A*amp*Math.min(1,H)*Math.sin(w),y1:0,y2:0});}
 v.hp=0;v.t=0;v.q=0;v.u1=null;v.pk=0;
 /* 보이싱: 타인이 픽업 극 중심에서 비켜 있는 정도 / 리드가 판 평면에서 떨어져 쉬는 위치 */
 v.u0=md<2?.25+.9*(1-(p.voic??.5)):.12+.6*(1-(p.voic??.5));
 /* 미분 출력의 크기는 주파수에 비례하므로 ω로 나누고, 픽업 함수 기울기 최댓값으로 정규화 */
 v.norm=1/(2*Math.PI*f0*ISR)/(md<2?.385:.964)/Math.max(.25,A);v.lvl=(.3+.7*Math.pow(vel,1.1))*(md<2?1:1.4);
 v.dmp=n<93;/* 맨 위 건반에는 댐퍼가 없다 */v.th=0;v.thc=Math.exp(-1/(.004*SR));}
function ep2Rel(v,p){if(!v.dmp)return;const rt=Math.max(.04,p.r??.18);v.O.forEach((o,i)=>{const T=i>=2?rt*.4:rt;const r=Math.exp(-6.91/(T*SR));if(r<o.r){o.r=r;o.a1=2*r*Math.cos(o.w);o.a2=-r*r;}});v.th=.4;}
function ep2R(v,p,k,S){v.t++;let x=0;const O=v.O;const inF=v.t<=v.tcN?(1-Math.cos(2*Math.PI*v.t/v.tcN))/v.tcN:0;/* 넓이 1인 힘 펄스 */
 for(let i=0;i<O.length;i++){const o=O[i];const y=o.a1*o.y1+o.a2*o.y2+o.g*inF;o.y2=o.y1;o.y1=y;x+=y;}
 /* 픽업: 비선형 함수 P(u)의 시간 미분 */
 const u=x;let P;if(v.md<2){const z=u+v.u0;P=1/Math.sqrt(1+z*z);}else{const z=u-v.u0;P=1/(1+z*z*2.2);}
 if(v.u1===null)v.u1=P;let y=(P-v.u1)*v.norm;v.u1=P;
 /* 댐퍼가 닿는 소리(펠트가 진동체를 누를 때 짧은 저역 툭) */
 if(v.th>1e-4){y+=(Math.random()*2-1)*v.th*.004;v.th*=v.thc;}
 y*=v.lvl;const a=Math.abs(y);if(v.t>v.tcN+SR*.1&&a<2e-5){if(++v.q>SR*.08)v.dead=true;}else v.q=0;
 return y*.3;}
Object.assign(ENG,{ep2:[ep2I,ep2R,ep2Rel,null]});POLY.ep2=16;
HOOK.ep2={prep(S,p,k){k.e2tc=1-Math.exp(-2*Math.PI*Math.min(SR*.45,p.tone??8000)*ISR);},
 post(S,p,k,L,R,n){const md=p.em|0;const dep=p.trm||0;const rate=md<2?(p.trr??4):5.6;/* 200A 트레몰로 속도는 고정 */
  if(!S.e2)S.e2={ph:0,l:0,r:0,h:0,hx:0};const E=S.e2;const drv=1+(p.drv??.2)*4;
  for(let i=0;i<n;i++){let x=(L[i]+R[i])*.7071;
   /* 프리앰프: 커플링(약 40Hz), 비대칭 포화(트랜지스터 바이어스), 고역 감쇠 */
   E.h=.9948*(E.h+x-E.hx);E.hx=x;x=E.h;x=Math.tanh(x*drv+.08*x*x*drv)/Math.sqrt(drv);
   E.l+=(x-E.l)*k.e2tc;x=E.l;E.ph+=rate*ISR;if(E.ph>=1)E.ph-=1;const s=Math.sin(E.ph*6.2832);
   if(md<2){/* 서스펜스 앰프 스테레오 트레몰로(팬): 좌우 반대 위상 */L[i]=x*.7071*(1+dep*s);R[i]=x*.7071*(1-dep*s);}
   else{const g=1-dep*.5*(1+s);L[i]=R[i]=x*.7071*g;}}}};

/* ---------------- flock (flk): capsule 오리지널, 실제 기기를 본뜨지 않음 ----------------
   음 하나 = 새 10마리 떼. 새마다 음높이(센트)와 좌우 자리가 있고 떼를 지어 날아다닌다.
   - 목표 자리: 새 i의 목표 = 화음 칸(chord)의 i번째 음 × perch + 저마다 떠도는 값 × (1 - cohesion)
     cohesion이 높으면 한 음으로 꽉 모여 굵은 유니즌, 낮으면 반짝이는 무리 소리. perch를 올리면 화음 자리에 내려앉는다
   - 떠돎(wander): 새마다 천천히 바뀌는 무작위 값(최대 ±4반음). 모드 휠(flock 화면에서 손가락 높이)이 cohesion을 올린다
   - 날기: 목표를 용수철처럼 따라가며(agility = 걸리는 시간) 서로 6센트 안으로 붙으면 밀어낸다. 빨리 날수록 날갯짓(flap)으로 소리가 떨린다
   - 처음에는 scatter만큼 흩어진 곳에서 날아 들어오고, 손을 떼면 흩어지며 사라진다
   - 소리: 새마다 둥근 삼각파(사인에 가까움)와 polyBLEP 톱니를 feather로 섞고, tone 저역 통과. 좌우 자리는 spread
   새 위치는 32표본마다 계산하고 주파수와 좌우 크기는 그 사이에 그대로 둔다 */
const FLK_N=10,FLK_C=32;
const FLK_CH=[[0],[0,1200],[0,700],[0,300,700],[0,400,700],[0,500,700],[0,200,300,500,700],[0,400,700,1100],[0,700,1200,1900]];
function flkI(v,p){const N=FLK_N;v.x=new Float64Array(N);v.y=new Float64Array(N);v.vx=new Float64Array(N);v.vy=new Float64Array(N);v.wo=new Float64Array(N);v.wt=new Float64Array(N);v.yo=new Float64Array(N);
 v.ph=new Float64Array(N);v.fp=new Float64Array(N);v.dt=new Float64Array(N);v.gl=new Float64Array(N);v.gr=new Float64Array(N);v.am=new Float64Array(N);
 const sc=(p.sca??.5)*900;for(let i=0;i<N;i++){v.x[i]=(Math.random()*2-1)*sc;v.y[i]=Math.random()*2-1;v.ph[i]=Math.random();v.fp[i]=Math.random()*6.283;v.wt[i]=Math.random()*2-1;v.wo[i]=v.wt[i];}
 v.cc=0;v.t=0;v.lm=0;v.ls=0;}
function flkR(v,p,k,S){const env=tpA(v,k);if(env<0)return 0;const N=FLK_N;
 if(v.cc--<=0){v.cc=FLK_C-1;const dt=FLK_C*ISR;const nt=tpN(v,p,k,S);const f0=mtof(nt);
  const coh=v.rel?0:Math.max(p.coh??.5,Math.min(1,S.mw||0)),wnd=(p.wnd??.4)*(v.rel?2.2:1),per=p.per??.6;const CH=FLK_CH[Math.max(0,Math.min(FLK_CH.length-1,Math.round(p.chd??0)))];
  const tau=.03+(p.agl??.4)*1.2,kk=1/(tau*tau),damp=2/tau,spr=p.spr??.7;
  for(let i=0;i<N;i++){if(Math.random()<dt*(.6+wnd*2)){v.wt[i]=Math.random()*2-1;}v.wo[i]+=(v.wt[i]-v.wo[i])*Math.min(1,dt*1.5);
   const tx=CH[i%CH.length]*per+v.wo[i]*wnd*400*(1-coh);let ax=(tx-v.x[i])*kk-v.vx[i]*damp;
   for(let j=0;j<N;j++){if(j===i)continue;const d=v.x[i]-v.x[j];if(d>-6&&d<6)ax+=(d>=0?1:-1)*(6-Math.abs(d))*kk*.8;}
   v.vx[i]+=ax*dt;v.x[i]+=v.vx[i]*dt;if(v.x[i]>3600)v.x[i]=3600;if(v.x[i]<-3600)v.x[i]=-3600;
   const ty=((i/(N-1))*2-1)*spr*(.35+.65*(1-coh))+v.wo[(i+3)%N]*.4*wnd;v.vy[i]+=((ty-v.y[i])*kk*.5-v.vy[i]*damp)*dt;v.y[i]=Math.max(-1,Math.min(1,v.y[i]+v.vy[i]*dt));
   const f=f0*Math.pow(2,v.x[i]/1200);v.dt[i]=f<SR*.45?f*ISR:0;
   const sp=Math.min(1,Math.abs(v.vx[i])/1500);v.fp[i]+=dt*(4+sp*14)*6.283;v.am[i]=1-(p.flp??.3)*sp*(.5+.5*Math.sin(v.fp[i]));
   const pn=v.y[i];v.gl[i]=Math.cos((pn+1)*Math.PI/4);v.gr[i]=Math.sin((pn+1)*Math.PI/4);}
  v.fc=1-Math.exp(-2*Math.PI*Math.min(SR*.45,250*Math.pow(2,(p.ton??.6)*6.5)*(.7+.6*v.vel))*ISR);}
 const fth=p.fth??.35;let L=0,R=0;
 for(let i=0;i<N;i++){const d=v.dt[i];if(!d)continue;let ph=v.ph[i]+d;if(ph>=1)ph-=1;v.ph[i]=ph;
  /* 둥근 삼각파 */const tr=1-4*Math.abs(ph-.5);const si=tr*(1.5-.5*tr*tr);
  /* polyBLEP 톱니 */let sw=2*ph-1;if(ph<d){const t=ph/d;sw-=t+t-t*t-1;}else if(ph>1-d){const t=(ph-1)/d;sw-=t*t+t+t+1;}
  const s=(si*(1-fth)+sw*fth*.8)*v.am[i];L+=s*v.gl[i];R+=s*v.gr[i];}
 const mid=(L+R)*.5,sd=(L-R)*.5;v.lm+=(mid-v.lm)*v.fc;v.ls+=(sd-v.ls)*v.fc;
 const g=env*tpVel(v)*.2;v.sd=v.ls*g;v.t+=ISR;return v.lm*g;}
Object.assign(ENG,{flk:[flkI,flkR]});POLY.flk=8;

/* ===== 이펙트 DSP 공용 부품 (워크릿) =====
 이 폴더의 fx_*.js가 함께 쓴다. 이름 앞에 Fz를 붙여 엔진 파일과 겹치지 않게 한다.
 FXM 모드 클래스 규약: constructor(){this.p={...}} / msg(m) / run(iL,iR,L,R,n)
 파라미터는 FxP가 this.p에 바로 써 넣으므로, 계수는 블록마다 this.p에서 다시 계산한다. */
const FZ_TINY=1e-20;
const fzDb=d=>Math.pow(10,d/20);
const fzT60=(smp,t60)=>Math.pow(10,-3*smp/(Math.max(.01,t60)*SR));
const fzK=(sec)=>1-Math.exp(-1/(Math.max(1e-5,sec)*SR));
/* 지연선: 2의 거듭제곱 버퍼, 정수·선형·3차 Hermite 읽기 */
class FzD{constructor(n){let s=4;while(s<n+8)s<<=1;this.b=new Float32Array(s);this.m=s-1;this.w=0;}
 push(x){this.b[this.w]=x;this.w=(this.w+1)&this.m;}
 tap(d){return this.b[(this.w-1-(d|0))&this.m];}
 lin(d){const r=this.w-1-d,i=Math.floor(r),f=r-i,m=this.m,b=this.b;const a=b[i&m];return a+(b[(i+1)&m]-a)*f;}
 /* Hermite 4점 3차 보간 (Zölzer, DAFX 2판 3장 지연선 보간) */
 her(d){const r=this.w-1-d,i=Math.floor(r),f=r-i,m=this.m,b=this.b;const y0=b[(i-1)&m],y1=b[i&m],y2=b[(i+1)&m],y3=b[(i+2)&m];
  const c1=.5*(y2-y0),c2=y0-2.5*y1+2*y2-.5*y3,c3=.5*(y3-y0)+1.5*(y1-y2);return((c3*f+c2)*f+c1)*f+y1;}
 clear(){this.b.fill(0);}}
/* TPT 1차 필터 (Zavalishin, The Art of VA Filter Design 2판 3장) */
class FzOP{constructor(){this.s=0;this.G=0;}set(fc){const g=Math.tan(Math.PI*cl(fc,1,SR*.49)*ISR);this.G=g/(1+g);return this;}
 lp(x){const v=(x-this.s)*this.G,y=v+this.s;this.s=y+v;return y;}hp(x){return x-this.lp(x);}
 ap(x){return 2*this.lp(x)-x;}}
/* TPT 상태변수 필터 (Simper, "Linear trapezoidal integrated SVF", Cytomic 2013) */
class FzSVF{constructor(){this.i1=0;this.i2=0;this.a1=0;this.a2=0;this.a3=0;this.k=1.414;this.lp=0;this.bp=0;this.hp=0;}
 set(fc,q){const g=Math.tan(Math.PI*cl(fc,5,SR*.49)*ISR),k=1/Math.max(.05,q);this.k=k;this.a1=1/(1+g*(g+k));this.a2=g*this.a1;this.a3=g*this.a2;return this;}
 run(x){const v3=x-this.i2,v1=this.a1*this.i1+this.a2*v3,v2=this.i2+this.a2*this.i1+this.a3*v3;this.i1=2*v1-this.i1;this.i2=2*v2-this.i2;this.lp=v2;this.bp=v1;this.hp=x-this.k*v1-v2;return v2;}
 z(){if(Math.abs(this.i1)<1e-15)this.i1=0;if(Math.abs(this.i2)<1e-15)this.i2=0;}}
/* RBJ 바이쿼드 (R. Bristow-Johnson, "Cookbook formulae for audio EQ biquad filter coefficients"), 전치 직접형 II */
class FzBQ{constructor(){this.b0=1;this.b1=0;this.b2=0;this.a1=0;this.a2=0;this.z1=0;this.z2=0;}
 set(t,f,q,g){const w=2*Math.PI*cl(f,5,SR*.49)*ISR,cs=Math.cos(w),sn_=Math.sin(w),al=sn_/(2*Math.max(.05,q||.707)),A=Math.pow(10,(g||0)/40);let b0,b1,b2,a0,a1,a2;
  switch(t){case'lp':b0=(1-cs)/2;b1=1-cs;b2=b0;a0=1+al;a1=-2*cs;a2=1-al;break;case'hp':b0=(1+cs)/2;b1=-(1+cs);b2=b0;a0=1+al;a1=-2*cs;a2=1-al;break;
   case'bp':b0=al;b1=0;b2=-al;a0=1+al;a1=-2*cs;a2=1-al;break;case'notch':b0=1;b1=-2*cs;b2=1;a0=1+al;a1=-2*cs;a2=1-al;break;case'ap':b0=1-al;b1=-2*cs;b2=1+al;a0=1+al;a1=-2*cs;a2=1-al;break;
   case'peak':b0=1+al*A;b1=-2*cs;b2=1-al*A;a0=1+al/A;a1=-2*cs;a2=1-al/A;break;
   case'ls':{const s=2*Math.sqrt(A)*al;b0=A*((A+1)-(A-1)*cs+s);b1=2*A*((A-1)-(A+1)*cs);b2=A*((A+1)-(A-1)*cs-s);a0=(A+1)+(A-1)*cs+s;a1=-2*((A-1)+(A+1)*cs);a2=(A+1)+(A-1)*cs-s;break;}
   case'hs':{const s=2*Math.sqrt(A)*al;b0=A*((A+1)+(A-1)*cs+s);b1=-2*A*((A-1)+(A+1)*cs);b2=A*((A+1)+(A-1)*cs-s);a0=(A+1)-(A-1)*cs+s;a1=2*((A-1)-(A+1)*cs);a2=(A+1)-(A-1)*cs-s;break;}
   default:b0=a0=1;b1=b2=a1=a2=0;}
  this.b0=b0/a0;this.b1=b1/a0;this.b2=b2/a0;this.a1=a1/a0;this.a2=a2/a0;return this;}
 run(x){const y=this.b0*x+this.z1;this.z1=this.b1*x-this.a1*y+this.z2;this.z2=this.b2*x-this.a2*y;return y;}
 z(){if(Math.abs(this.z1)<1e-15)this.z1=0;if(Math.abs(this.z2)<1e-15)this.z2=0;}}
/* Linkwitz-Riley 4차 분할: 2차 버터워스 두 번 (LP+HP 합은 2차 전역통과) */
class FzLR4{constructor(){this.l1=new FzBQ();this.l2=new FzBQ();this.h1=new FzBQ();this.h2=new FzBQ();this.lo=0;this.hi=0;}
 set(f){this.l1.set('lp',f,.7071);this.l2.set('lp',f,.7071);this.h1.set('hp',f,.7071);this.h2.set('hp',f,.7071);return this;}
 run(x){this.lo=this.l2.run(this.l1.run(x));this.hi=this.h2.run(this.h1.run(x));}}
/* 다상 IIR 반대역 필터 2배 업·다운 샘플러
 계수 설계는 Laurent de Soras, HIIR 라이브러리(PolyphaseIir2Designer)의 타원 반대역 공식을 옮긴 것.
 8계수, 전이대역 0.04: 통과대역 0.23fs까지 평탄, 저지대역 약 -100 dB (fx-check.js에서 확인) */
function fzHiir(nc,tbw){const order=nc*2+1;let k=Math.tan((1-tbw*2)*Math.PI/4);k*=k;const kk=Math.pow(1-k*k,.25);const e=.5*(1-kk)/(1+kk),e4=e*e*e*e;const q=e*(1+e4*(2+e4*(15+150*e4)));const c=[];
 for(let ix=0;ix<nc;ix++){const cc=ix+1;let i=0,j=1,an=0,t;do{t=Math.pow(q,i*(i+1))*Math.sin((i*2+1)*cc*Math.PI/order)*j;an+=t;j=-j;i++;}while(Math.abs(t)>1e-100);
  let ad=0;i=1;j=-1;do{t=Math.pow(q,i*i)*Math.cos(i*2*cc*Math.PI/order)*j;ad+=t;j=-j;i++;}while(Math.abs(t)>1e-100);
  const ww=an*Math.pow(q,.25)/(ad+.5),w2=ww*ww;const x=Math.sqrt((1-w2*k)*(1-w2/k))/(1+w2);c.push((1-x)/(1+x));}return c;}
const FZ_HB1=fzHiir(8,.04),FZ_HB2=fzHiir(4,.1);
class FzHB{constructor(c){this.c0=c.filter((_,i)=>!(i&1));this.c1=c.filter((_,i)=>i&1);this.x0=new Float64Array(this.c0.length);this.y0=new Float64Array(this.c0.length);this.x1=new Float64Array(this.c1.length);this.y1=new Float64Array(this.c1.length);this.h=0;}
 a0(x){const c=this.c0,X=this.x0,Y=this.y0;for(let i=0;i<c.length;i++){const y=(x-Y[i])*c[i]+X[i];X[i]=x;Y[i]=y;x=y;}return x;}
 a1(x){const c=this.c1,X=this.x1,Y=this.y1;for(let i=0;i<c.length;i++){const y=(x-Y[i])*c[i]+X[i];X[i]=x;Y[i]=y;x=y;}return x;}
 /* 업: 입력 1개 -> 출력 2개(o[0],o[1]) */ up(x,o,j){o[j]=this.a0(x);o[j+1]=this.a1(x);}
 /* 다운: 입력 2개 -> 출력 1개 */ dn(x0,x1){const y=.5*(this.a0(x0)+this.h);this.h=this.a1(x1);return y;}
 z(){for(const A of[this.x0,this.y0,this.x1,this.y1])for(let i=0;i<A.length;i++)if(Math.abs(A[i])<1e-15)A[i]=0;}}
/* 4배 오버샘플러: up(x)로 this.u[0..3]을 채우고 비선형 처리 뒤 dn(a,b,c,d) */
class FzOS4{constructor(){this.u1=new FzHB(FZ_HB1);this.u2=new FzHB(FZ_HB2);this.d2=new FzHB(FZ_HB2);this.d1=new FzHB(FZ_HB1);this.t=new Float64Array(2);this.u=new Float64Array(4);}
 up(x){const t=this.t;this.u1.up(x,t,0);this.u2.up(t[0],this.u,0);this.u2.up(t[1],this.u,2);return this.u;}
 dn(a,b,c,d){const y0=this.d2.dn(a,b),y1=this.d2.dn(c,d);return this.d1.dn(y0,y1);}
 z(){this.u1.z();this.u2.z();this.d2.z();this.d1.z();}}
/* 다이오드 클리퍼 상미분방정식, 뒤 오일러(L-안정) + 뉴턴
 C dv/dt = a*vin - v/R - Id(v)
 Yeh, Abel, Smith, "Simulation of the diode limiter in guitar distortion circuits by numerical solution of ODEs", DAFx-07
 RC가 표본 간격보다 짧은 뻣뻣한 회로(RAT의 1k·1n 등)에서 사다리꼴 적분은 진동하므로 뒤 오일러를 쓴다 (4배 영역에서 대역 손실은 무시할 만함)
 피드백형(TS808)은 a=1/Rin(전류원), 분로형(RAT, DS-1)은 a=1/R로 쓴다 */
const FZ_DIO={si:[2.52e-9,1.752],ge:[2e-7,1.3],led:[2.5e-14,2.6],si3:[4e-9,1.9]};/* 1N914/1N4148, 1N34A(근사), 적색 LED(근사) */
class FzDio{constructor(kind,R,C,a,fs,m){this.v=0;this.xp=0;this.set(kind,R,C,a,fs,m);}
 /* m: 음의 방향 다이오드 직렬 개수 비 (1이면 대칭 2 Is sinh, 2면 한쪽에 다이오드 두 개 = 비대칭 클리핑) */
 set(kind,R,C,a,fs,m){const d=FZ_DIO[kind]||FZ_DIO.si;this.Is=d[0];this.nVt=d[1]*.02585;this.R=R;this.C=C;this.a=a;this.T=1/(fs||SR*4);this.k=this.T/(2*C);this.m=m||1;this.im=1/(this.m*this.nVt);return this;}
 id(v){const p=Math.min(80,v/this.nVt),q=Math.min(80,-v*this.im);return this.Is*(Math.exp(p)-Math.exp(q));}
 f(v,x){return this.a*x-v/this.R-this.id(v);}
 run(x){const v0=this.v;let v=v0;const h=this.T/this.C,Is=this.Is,nv=1/this.nVt,im=this.im,ax=this.a*x,iR=1/this.R;
  const sym=this.m===1;/* 직전 해에서 시작. 대칭이면 exp 한 번으로 */
  for(let it=0;it<10;it++){const ep=Math.exp(Math.max(-80,Math.min(80,v*nv))),eq=sym?1/ep:Math.exp(Math.min(80,-v*im));const F=v-v0-h*(ax-v*iR-Is*(ep-eq));const dF=1+h*(iR+Is*(ep*nv+eq*im));let dv=F/dF;if(dv>.25)dv=.25;else if(dv<-.25)dv=-.25;v-=dv;if(Math.abs(dv)<2e-6)break;}
  this.v=v;this.xp=x;return v;}}
/* LFO: 사인·삼각·랜덤(부드러운) */
class FzLFO{constructor(ph){this.ph=ph||0;this.r0=0;this.r1=0;this.rs=0;}
 tick(hz){this.ph+=hz*ISR;if(this.ph>=1){this.ph-=1;this.r0=this.r1;this.r1=Math.random()*2-1;}return this.ph;}
 sin(){return sn(this.ph);}tri(){const p=this.ph;return p<.5?4*p-1:3-4*p;}
 rnd(){const p=this.ph,t=p*p*(3-2*p);return this.r0+(this.r1-this.r0)*t;}}
/* 블록 단위 디노멀 정리 */
function fzZ(a){for(let i=0;i<a.length;i++)if(Math.abs(a[i])<1e-15)a[i]=0;}
/* 게인 감소량을 화면으로 보내는 도우미 (fx.js의 WKGR이 받아서 gr.reduction에 넣는다) */
function fzGR(o,db){o._gc=(o._gc||0)+1;if(o._gc>=12&&o.port){o._gc=0;o.port.postMessage({t:'gr',v:db});}}

/* ===== 앰프 시뮬레이터: 3극관 프리앰프 + 톤 스택 + 푸시풀 파워앰프 + 캐비닛 필터 =====
 톤 스택: D. Yeh, J. Smith, "Discretization of the '59 Fender Bassman tone stack", DAFx-06
 3차 아날로그 전달함수 계수를 노브(t, m, l)에서 바로 계산하고 쌍선형 변환한다. 부품값은 Fender Bassman 5F6-A, Marshall 1959
 3극관 단은 비대칭 포화 곡선(진공관 근사, Pakarinen·Yeh 2009 리뷰의 정적 곡선 방식)으로, 회로를 풀지는 않는다.
 캐비닛은 IR이 아니라 필터 근사 */
const FZ_TS={fender:[250e3,1e6,25e3,56e3,250e-12,20e-9,20e-9],marshall:[220e3,1e6,22e3,33e3,470e-12,22e-9,22e-9]};
class FzTS{constructor(){this.b=new Float64Array(4);this.a=new Float64Array(4);this.z=new Float64Array(3);}
 /* t 고역, m 중역, l 저역 (0~1) */
 set(kind,t,m,l,fs){const[R1,R2,R3,R4,C1,C2,C3]=FZ_TS[kind]||FZ_TS.fender;l=l*l;/* 저역 포트는 로그 테이퍼 */
  const b1=t*C1*R1+m*C3*R3+l*(C1*R2+C2*R2)+(C1*R3+C2*R3);
  const b2=t*(C1*C2*R1*R4+C1*C3*R1*R4)-m*m*(C1*C3*R3*R3+C2*C3*R3*R3)+m*(C1*C3*R1*R3+C1*C3*R3*R3+C2*C3*R3*R3)+l*(C1*C2*R1*R2+C1*C2*R2*R4+C1*C3*R2*R4)+l*m*(C1*C3*R2*R3+C2*C3*R2*R3)+(C1*C2*R1*R3+C1*C2*R3*R4+C1*C3*R3*R4);
  const b3=l*m*(C1*C2*C3*R1*R2*R3+C1*C2*C3*R2*R3*R4)-m*m*(C1*C2*C3*R1*R3*R3+C1*C2*C3*R3*R3*R4)+m*(C1*C2*C3*R1*R3*R3+C1*C2*C3*R3*R3*R4)+t*C1*C2*C3*R1*R3*R4-t*m*C1*C2*C3*R1*R3*R4+t*l*C1*C2*C3*R1*R2*R4;
  const a0=1,a1=(C1*R1+C1*R3+C2*R3+C2*R4+C3*R4)+m*C3*R3+l*(C1*R2+C2*R2);
  const a2=m*(C1*C3*R1*R3-C2*C3*R3*R4+C1*C3*R3*R3+C2*C3*R3*R3)+l*m*(C1*C3*R2*R3+C2*C3*R2*R3)-m*m*(C1*C3*R3*R3+C2*C3*R3*R3)+l*(C1*C2*R2*R4+C1*C2*R1*R2+C1*C3*R2*R4+C2*C3*R2*R4)+(C1*C2*R1*R4+C1*C3*R1*R4+C1*C2*R3*R4+C1*C2*R1*R3+C1*C3*R3*R4+C2*C3*R3*R4);
  const a3=l*m*(C1*C2*C3*R1*R2*R3+C1*C2*C3*R2*R3*R4)-m*m*(C1*C2*C3*R1*R3*R3+C1*C2*C3*R3*R3*R4)+m*(C1*C2*C3*R3*R3*R4+C1*C2*C3*R1*R3*R3-C1*C2*C3*R1*R3*R4)+l*C1*C2*C3*R1*R2*R4+C1*C2*C3*R1*R3*R4;
  this.an=[0,b1,b2,b3,a0,a1,a2,a3];const c=2*(fs||SR),c2=c*c,c3=c2*c;
  const B0=-b1*c-b2*c2-b3*c3,B1=-b1*c+b2*c2+3*b3*c3,B2=b1*c+b2*c2-3*b3*c3,B3=b1*c-b2*c2+b3*c3;
  const A0=-a0-a1*c-a2*c2-a3*c3,A1=-3*a0-a1*c+a2*c2+3*a3*c3,A2=-3*a0+a1*c+a2*c2-3*a3*c3,A3=-a0+a1*c-a2*c2+a3*c3;
  this.b[0]=B0/A0;this.b[1]=B1/A0;this.b[2]=B2/A0;this.b[3]=B3/A0;this.a[1]=A1/A0;this.a[2]=A2/A0;this.a[3]=A3/A0;return this;}
 run(x){const b=this.b,a=this.a,z=this.z;const y=b[0]*x+z[0];z[0]=b[1]*x-a[1]*y+z[1];z[1]=b[2]*x-a[2]*y+z[2];z[2]=b[3]*x-a[3]*y;return y;}}
/* 모델: [단 수, 기본 이득 dB, gain 1일 때 더하는 dB, 바이어스, 단 사이 고역통과 Hz, 단 사이 저역통과 Hz, 톤 스택, 파워앰프 포화 세기, 새그] */
const FZ_AMP=[[1,6,22,.25,30,12000,'fender',.6,.15],/* clean (Fender식) */[2,10,30,.3,60,9000,'fender',.9,.25],/* crunch */[2,14,34,.35,90,8000,'marshall',1,.3],/* british (Marshall식) */
 [3,18,42,.35,160,7000,'marshall',1,.2],/* hi-gain: 단 사이 고역통과를 높여 저역을 조인다 */[2,8,28,.25,45,10000,'fender',.8,.35],/* boutique */
 [2,8,24,.2,30,8000,'fender',.7,.3],/* bass tube */[2,10,30,.3,80,9000,'marshall',.9,.15],/* bass modern */[1,6,20,.2,25,7000,'fender',.6,.35]/* bass vintage */];
const FZ_CAB=[[5200,2400,3],[6000,2000,2],[4500,1800,4],[8000,3000,1],[18000,1000,0],[4200,800,3],[5500,1500,2],[3500,600,4],[9000,1200,1],[18000,1000,0]];
Object.assign(FXM,{
 amp:class{constructor(){this.p={model:0,gain:.5,bass:0,mid:0,treb:0,pres:.3,cab:0,level:.7,bass_:0};this.o1=new FzOS4();this.o2=new FzOS4();this.hp=new FzOP().set(90);this.ts=new FzTS();this.k='';this.ih=[0,1,2].map(()=>new FzOPf(FZ_FS4));this.il=[0,1,2].map(()=>new FzOPf(FZ_FS4));
   this.c1=new FzBQ();this.c2=new FzBQ();this.c3=new FzBQ().set('hp',85,.707);this.pr=new FzBQ();this.env=0;this.dc=new FzOP().set(10);this.mk=0;}
  run(iL,iR,L,R,n){const p=this.p,mi=cl(p.model|0,0,7),M=FZ_AMP[mi];const key=mi+'|'+p.bass+'|'+p.mid+'|'+p.treb+'|'+p.pres+'|'+p.cab;
   if(key!==this.k){this.k=key;const t=cl((p.treb+12)/24,0,1),m=cl((p.mid+12)/24,0,1),l=cl((p.bass+12)/24,0,1);this.ts.set(M[6],t,m,l);
    /* 톤 스택 손실 보정: 1 kHz에서 0 dB 근처가 되도록 */const w=2*Math.PI*1000*ISR;const H=(cf)=>{let re=0,im=0;for(let k=0;k<4;k++){re+=cf[k]*Math.cos(-w*k);im+=cf[k]*Math.sin(-w*k);}return[re,im];};const nb=H(this.ts.b),da=H([1,this.ts.a[1],this.ts.a[2],this.ts.a[3]]);this.mk=Math.hypot(da[0],da[1])/Math.max(1e-6,Math.hypot(nb[0],nb[1]));this.mk=Math.min(this.mk,8);
    for(let s=0;s<3;s++){this.ih[s].set(M[4]);this.il[s].set(M[5]);}const C=FZ_CAB[cl(p.cab|0,0,4)+(mi>=5?5:0)];this.c1.set('lp',C[0],.7);this.c2.set('peak',C[1],1.2,C[2]);this.pr.set('hs',5000,.707,cl(p.pres,0,1)*9);}
   const N=M[0],gs=fzDb((M[1]+cl(p.gain,0,1)*M[2])/N),b=M[3],pw=M[7],sg=M[8],lv=cl(p.level,0,1.5);
   for(let i=0;i<n;i++){let x=this.hp.hp((iL[i]+iR[i])*.5);const u=this.o1.up(x);const y=this.y4||(this.y4=new Float64Array(4));
    for(let k=0;k<4;k++){let v=u[k];for(let s=0;s<N;s++){v=(fzTube(v*gs+b)-fzTube(b))*.9;v=this.il[s].lp(this.ih[s].hp(v));}y[k]=v;}
    let v=this.o1.dn(y[0],y[1],y[2],y[3]);v=this.ts.run(v)*this.mk;
    /* 파워앰프: 푸시풀이라 대칭 포화, 전원 새그(엔벨로프가 커지면 여유가 줄어든다) */
    const hd=1/(1+sg*this.env);const w2=this.o2.up(v*(1+pw*2));for(let k=0;k<4;k++){y[k]=Math.tanh(w2[k]/hd)*hd;}let o=this.o2.dn(y[0],y[1],y[2],y[3]);this.env+=(Math.abs(o)-this.env)*(Math.abs(o)>this.env?.002:.0002);
    o=this.pr.run(o);o=this.c3.run(this.c2.run(this.c1.run(o)));o=this.dc.hp(o)*lv*.16;L[i]=o;R[i]=o;}
   this.o1.z();this.o2.z();this.c1.z();this.c2.z();this.c3.z();this.pr.z();}}
});

/* ===== 딜레이: 테이프 에코, BBD 아날로그, 스테레오·핑퐁 디지털, 멀티탭 =====
 시간 값은 화면 쪽에서 초 단위로 넘긴다 (템포 동기는 fx.js syncT가 계산) */
/* BBD(버킷 브리게이드) 클록 영역 모델
 클록이 한 번 칠 때마다 입력을 표본화해 N칸 시프트 레지스터에 넣고, N틱 전 값을 다음 틱까지 붙잡아 내보낸다.
 지연 = N/ft. 클록(ft)을 바꾸면 실제 BBD처럼 지연과 함께 대역폭, 앨리어싱이 같이 바뀐다.
 C. Raffel, J. Smith, "Practical modeling of bucket-brigade device circuits", DAFx-10
 M. Holters, J. Parker, "A combined model for a bucket brigade device and its input and output filters", DAFx-18
 틱 사이 입력은 선형 보간으로 구하고, 전하 누설·클록 누화는 넣지 않은 근사 */
class FzBBD{constructor(N){this.N=N;this.b=new Float32Array(N);this.w=0;this.a=0;this.xp=0;this.y=0;}
 run(x,ft){let inc=ft*ISR;if(inc>40)inc=40;const a0=this.a;let a=a0+inc;let k=Math.floor(a0)+1;
  while(k<=a){const f=(k-a0)/inc,v=this.xp+(x-this.xp)*f;this.y=this.b[this.w];this.b[this.w]=v;this.w++;if(this.w>=this.N)this.w=0;k++;}
  a-=Math.floor(a);this.a=a;this.xp=x;return this.y;}}
/* 4극 버터워스(SVF 2단) 저역통과 */
class FzLP4{constructor(){this.a=new FzSVF();this.b=new FzSVF();}set(f){this.a.set(f,.5412);this.b.set(f,1.3066);return this;}run(x){return this.b.run(this.a.run(x));}z(){this.a.z();this.b.z();}}
/* 부드러운 비대칭 포화: 작은 신호에서 이득 1 */
function fzSat(x,k,b){return(Math.tanh(k*(x+b))-Math.tanh(k*b))/k;}
Object.assign(FXM,{
 /* 테이프 에코
  - 헤드 간격: Roland RE-201처럼 재생 헤드 3개가 1:2:3 지연 (근사)
  - 와우(0.5 Hz대 사인+느린 무작위), 플러터(7, 12 Hz대 + 빠른 무작위)로 읽기 위치를 흔든다
  - 시간 노브를 돌리면 테이프 속도가 바뀌듯 0.25초 시정수로 미끄러져 음정이 따라 움직인다
  - 녹음 헤드 앞 포화(4배 오버샘플 비대칭 tanh), 재생 쪽 헤드 범프(100 Hz 근처 봉우리)와 고역 손실
  S. Arnardottir, J. Abel, J. Smith, "A digital model of the Echoplex tape delay", AES 125th 2008 (와우·플러터, 포화 구조 참고) */
 tape:class{constructor(){this.p={t:.4,fb:.45,wow:.3,flut:.3,sat:.3,lp:3500,hp:90,heads:0,mix:1};this.d=new FzD(SR*6.3|0);this.ts=-1;this.os=new FzOS4();
   this.w1=new FzLFO(0);this.w2=new FzLFO(.3);this.f1=new FzLFO(0);this.f2=new FzLFO(.5);this.f3=new FzLFO(.2);this.l1=new FzSVF();this.l2=new FzSVF();this.h1=new FzSVF();this.bump=new FzBQ();this.lpo=0;this.ns=1;}
  run(iL,iR,L,R,n){const p=this.p,T=cl(p.t,.005,2)*SR;if(this.ts<0)this.ts=T;const fb=cl(p.fb,0,1.05),sat=cl(p.sat,0,1),k=1+sat*5,ww=cl(p.wow,0,1)*.0035,fl=cl(p.flut,0,1)*.0007;
   this.l1.set(cl(p.lp,300,16000),.6);this.l2.set(cl(p.lp,300,16000)*1.3,.6);this.h1.set(cl(p.hp||90,20,500),.6);this.bump.set('peak',110,1.1,2.5);const H=[[1],[1,2],[1,3],[2,3],[1,2,3]][p.heads|0]||[1];const hn=1/Math.sqrt(H.length),ks=fzK(.25),ls=Math.max(1e-6,this.ts);
   for(let i=0;i<n;i++){this.ts+=(T-this.ts)*ks;this.w1.tick(.55);this.w2.tick(.9);this.f1.tick(7.3);this.f2.tick(11.9);this.f3.tick(19);
    const md=ww*(.8*this.w1.sin()+.2*this.w2.rnd())+fl*(.6*this.f1.sin()+.25*this.f2.sin()+.15*this.f3.rnd());
    let o=0;for(let h=0;h<H.length;h++){const dd=H[h]*this.ts*(1+md);o+=this.d.her(Math.min(dd,SR*6.2));}o*=hn;
    o=this.l2.run(this.l1.run(o));o=this.bump.run(o);this.h1.run(o);o=this.h1.hp;
    /* 녹음: 입력 + 되먹임, 4배 오버샘플 포화 */
    this.ns=(this.ns*1103515245+12345)>>>0;const hiss=((this.ns/4294967296)-.5)*6e-5;
    const x=(iL[i]+iR[i])*.5+o*fb;const u=this.os.up(x);const y=this.os.dn(fzSat(u[0],k,.08),fzSat(u[1],k,.08),fzSat(u[2],k,.08),fzSat(u[3],k,.08));this.d.push(y+hiss);
    L[i]=o;R[i]=o;}
   this.l1.z();this.l2.z();this.h1.z();this.bump.z();this.os.z();}},
 /* BBD 아날로그 딜레이 (Electro-Harmonix Deluxe Memory Man 계열)
  MN3005 두 개(8192단, 4096 표본)를 가정. 앞뒤 4극 필터는 클록의 0.42배를 넘지 않게 따라간다.
  NE570 컴팬더: 앞에서 2:1 압축, 뒤에서 1:2 확장, 정류 시정수 10 ms. 확장기가 BBD 잡음을 조용한 곳에서 눌러 준다 */
 bbd:class{constructor(){this.p={t:.3,fb:.4,tone:2200,mod:0,rate:.6,bw:5500,mix:1};this.N=4096;this.B=new FzBBD(this.N);this.ai=new FzLP4();this.ao=new FzLP4();this.tn=new FzSVF();this.e1=0;this.e2=0;this.o=0;this.lf=new FzLFO(0);this.ts=-1;this.ns=7;this.hp=new FzOP().set(40);}
  run(iL,iR,L,R,n){const p=this.p,T=cl(p.t,.02,1.2);if(this.ts<0)this.ts=T;const fb=cl(p.fb,0,1.02),md=cl(p.mod||0,0,1)*.012;const ks=fzK(.08);
   this.tn.set(cl(p.tone,300,12000),.707);const ke=fzK(.01),r=.25;
   for(let i=0;i<n;i++){this.ts+=(T-this.ts)*ks;this.lf.tick(p.rate||.6);const d=this.ts*(1+md*this.lf.tri());const ft=this.N/d;
    if((i&15)===0){const fc=Math.min(p.bw||5500,.42*ft,SR*.45);this.ai.set(fc);this.ao.set(fc);}
    let x=(iL[i]+iR[i])*.5+this.o*fb;x=this.ai.run(x);
    this.e1+=(Math.abs(x)-this.e1)*ke;const gc=cl(1/Math.sqrt(Math.max(this.e1,1e-4)/r),.05,25);let c=x*gc;c=Math.tanh(c*.7)/.7;
    this.ns=(this.ns*1103515245+12345)>>>0;let y=this.B.run(c,ft)+((this.ns/4294967296)-.5)*1.2e-3;y=this.ao.run(y);
    this.e2+=(Math.abs(y)-this.e2)*ke;y*=this.e2/r;y=this.hp.hp(this.tn.run(y));this.o=Math.tanh(y*.6)/.6;L[i]=this.o;R[i]=this.o;}
   this.ai.z();this.ao.z();this.tn.z();}},
 /* 스테레오·핑퐁 디지털 딜레이. 시간이 바뀌면 음정 미끄럼 없이 50 ms 교차 페이드로 새 위치로 옮긴다
  되먹임 경로: 저역 자르기(1차) + 고역 자르기(SVF), 되먹임과 교차 되먹임 합이 0.98을 넘지 않게 묶는다 */
 sdly:class{constructor(){this.p={tl:.3,tr:.4,fb:.35,xfb:0,lc:20,hc:20000,pp:0,mix:1};this.d=[new FzD(SR*6.2|0),new FzD(SR*6.2|0)];this.c=[-1,-1];this.o=[-1,-1];this.f=[1,1];
   this.lc=[new FzOP(),new FzOP()];this.hc=[new FzSVF(),new FzSVF()];this.y=[0,0];}
  rd(j,t){const D=this.d[j];if(this.c[j]<0){this.c[j]=t;this.f[j]=1;}if(this.f[j]>=1&&Math.abs(t-this.c[j])>.5){this.o[j]=this.c[j];this.c[j]=t;this.f[j]=0;}
   if(this.f[j]<1){this.f[j]=Math.min(1,this.f[j]+1/(.05*SR));const g=this.f[j];return D.her(this.o[j])*(1-g)+D.her(this.c[j])*g;}return D.her(this.c[j]);}
  run(iL,iR,L,R,n){const p=this.p,tl=cl(p.tl,.001,6)*SR-1,tr=cl(p.tr,.001,6)*SR-1;/* 읽기를 쓰기 전에 하므로 1표본 당긴다 */let fb=cl(p.fb,0,1),xf=cl(p.xfb,0,1);if(fb+xf>.98){const s=.98/(fb+xf);fb*=s;xf*=s;}const pp=p.pp>0,lc=p.lc>21,hc=p.hc<19500;
   for(let j=0;j<2;j++){this.lc[j].set(cl(p.lc,10,4000));this.hc[j].set(cl(p.hc,200,20000),.707);}
   for(let i=0;i<n;i++){let a=this.rd(0,tl),b=this.rd(1,tr);if(lc){a=this.lc[0].hp(a);b=this.lc[1].hp(b);}if(hc){a=this.hc[0].run(a);b=this.hc[1].run(b);}
    let wl,wr;if(pp){wl=(iL[i]+iR[i])*.5+b*fb;wr=a*fb;}else{wl=iL[i]+a*fb+b*xf;wr=iR[i]+b*fb+a*xf;}
    this.d[0].push(Math.abs(wl)>1.5?Math.tanh(wl/1.5)*1.5:wl);this.d[1].push(Math.abs(wr)>1.5?Math.tanh(wr/1.5)*1.5:wr);L[i]=a;R[i]=b;}
   this.hc[0].z();this.hc[1].z();}},
 /* 멀티탭 (delay designer): 탭 시간·크기·팬은 화면 쪽 공식과 같다 */
 taps:class{constructor(){this.p={n:4,b:.25,pat:0,fb:.3,spread:.8,cut:6000,mix:1};this.d=new FzD(SR*6.2|0);this.fl=new FzSVF();this.fr=new FzSVF();this.y=0;this.tt=new Float64Array(8);this.ts=null;}
  run(iL,iR,L,R,n){const p=this.p,N=cl(p.n|0,1,8),b=cl(p.b,.01,1.5)*SR;const tg=[],gl=[],gr=[];let gs=0;
   for(let k=0;k<8;k++){let t;switch(p.pat|0){case 1:t=b*(k+1)+(k%2?b*.33:0);break;case 2:t=b*(k+1)*(1-k*.07);break;case 3:t=b*(k+1)*(1+k*.12);break;case 4:t=b*(k+1)*(.7+.6*((k*7919)%13)/13);break;case 5:t=b*(k+1)*.75;break;default:t=b*(k+1);}
    tg[k]=Math.min(SR*5.9,t)-1;const g=k<N?Math.pow(.8,k):0;gs+=g*g;const pn=(k%2?1:-1)*cl(p.spread,0,1)*(.4+.6*k/7);gl[k]=g*Math.cos((pn+1)*Math.PI/4);gr[k]=g*Math.sin((pn+1)*Math.PI/4);}
   if(!this.ts)this.ts=tg.slice();const nm=1/Math.sqrt(gs);this.fl.set(cl(p.cut,200,20000),.707);this.fr.set(cl(p.cut,200,20000),.707);const fb=cl(p.fb,0,.95),ks=fzK(.05);
   for(let i=0;i<n;i++){let a=0,c=0;for(let k=0;k<N;k++){this.ts[k]+=(tg[k]-this.ts[k])*ks;const v=this.d.her(this.ts[k]);a+=v*gl[k];c+=v*gr[k];}
    a=this.fl.run(a*nm);c=this.fr.run(c*nm);this.d.push((iL[i]+iR[i])*.5+Math.tanh((a+c)*.5*fb));L[i]=a;R[i]=c;}
   this.fl.z();this.fr.z();}}
});

/* ===== 디스토션·포화·페달 회로 =====
 모든 비선형은 FzOS4(HIIR 다상 반대역 2단, 4배)로 오버샘플해서 돌린다.
 다이오드 클리퍼는 FzDio(상미분방정식, 사다리꼴+뉴턴)로 푼다: Yeh, Abel, Smith, DAFx-07
 페달 회로값은 ElectroSmash의 회로 분석(Tube Screamer, Klon Centaur, ProCo RAT, Boss DS-1, Big Muff Pi, Fuzz Face)을 참고했고,
 트랜지스터 단은 전류·전압을 풀지 않고 구조만 따른 근사다 (아래 각 모델 설명에 표시) */
const FZ_FS4=SR*4;
/* 표본율을 정할 수 있는 TPT 1차 필터 (4배 영역 안쪽 필터용) */
class FzOPf{constructor(fs){this.fs=fs;this.s=0;this.G=0;}set(fc){const g=Math.tan(Math.PI*Math.min(fc,this.fs*.49)/this.fs);this.G=g/(1+g);return this;}lp(x){const v=(x-this.s)*this.G,y=v+this.s;this.s=y+v;return y;}hp(x){return x-this.lp(x);}}
/* 일반 포화 곡선. 0 tanh, 3 퍼즈(트랜지스터 지수 포화, 비대칭), 4 진공관(그리드 전도 쪽이 단단한 비대칭 + 바이어스), 5 테이프, 6 트랜스, 7 폴드, 8 정류(옥타브), 9 콘솔(3차 소프트 클립) */
function fzShape(t,y,b){switch(t){
 case 3:return y>=0?1-Math.exp(-y):-.7*(1-Math.exp(y/.7));
 case 4:return fzTube(y+b)-fzTube(b);
 case 5:return Math.tanh(y+.04)-Math.tanh(.04);case 6:return Math.tanh(y+.1)-Math.tanh(.1);
 case 7:return Math.sin(y*Math.PI/2);case 8:return Math.abs(Math.tanh(y));
 case 9:{const z=y>1?1:y<-1?-1:y;return(z-z*z*z/3)*1.5;}
 default:return Math.tanh(y);}}
function fzTube(z){return z>=0?z/Math.pow(1+Math.pow(z,2.5),.4):Math.tanh(.8*z)/.8;}
/* 1차 역도함수 앨리어싱 감소(ADAA): y = (F(x1)-F(x0))/(x1-x0). 4배 오버샘플 위에 겹쳐 쓴다
 J. Parker, V. Zavalishin, E. Le Bivic, "Reducing the aliasing of nonlinear waveshaping using continuous-time convolution", DAFx-16 */
function fzLch(x){const a=Math.abs(x);return a+Math.log1p(Math.exp(-2*a))-.6931471805599453;}/* log cosh */
function fzAD(t,y,b){switch(t){case 0:return fzLch(y);case 3:return y>=0?y+Math.exp(-y)-1:-.7*y+.49*(Math.exp(y/.7)-1);case 5:return fzLch(y+.04)-Math.tanh(.04)*y;case 6:return fzLch(y+.1)-Math.tanh(.1)*y;
 case 7:return -2/Math.PI*Math.cos(y*Math.PI/2);case 8:return(y<0?-1:1)*fzLch(y);case 9:{const a=Math.abs(y);return a<1?1.5*(y*y/2-y*y*y*y/12):1.5*(2/3*a-.25);}default:return NaN;}}
const FZ_HASAD=[1,0,0,1,0,1,1,1,1,1];
class FzADAA{constructor(){this.x=0;this.F=0;this.t=-1;}run(t,y,b){const F=fzAD(t,y,b);if(t!==this.t){this.t=t;this.x=y;this.F=F;return fzShape(t,y,b);}const d=y-this.x;let o;if(Math.abs(d)>1e-6)o=(F-this.F)/d;else o=fzShape(t,(y+this.x)*.5,b);this.x=y;this.F=F;return o;}}
const FZ_DGAIN=[40,40,46,46,30,16,16,24,30,18];/* 타입별 drive 1일 때 앞단 이득(dB) */
Object.assign(FXM,{
 /* 일반 드라이브: type, drive, tone(후단 저역통과), hp(앞단 고역통과), tilt(저역·고역 선반 ±4 dB), level
  1 비대칭 다이오드(한쪽 2개 직렬), 2 대칭 실리콘 다이오드 분로 클리퍼 = FzDio 상미분방정식
  5 테이프: 3 kHz 프리엠퍼시스 6 dB 뒤 포화, 디엠퍼시스 / 6 트랜스: 120 Hz 저역 강조 뒤 포화, 되돌림 (저역일수록 먼저 포화하는 코어 근사)
  출력은 -12 dBFS 사인 기준으로 드라이브와 상관없이 크기가 비슷하도록 맞춘다 (자동 보정) */
 drv:class{constructor(){this.p={type:0,drive:.5,tone:12000,hp:20,tilt:0,level:1,bias:.2,exc:0,f:4500,col:.3};this.C=[0,1].map(()=>({os:new FzOS4(),d1:new FzDio('si',1e3,10e-9,1e-3,FZ_FS4,2),d2:new FzDio('si',1e3,10e-9,1e-3,FZ_FS4,1),pre:new FzBQ(),de:new FzBQ(),ad:new FzADAA(),hp:new FzOP(),lp:new FzSVF(),dc:new FzOP().set(12),ls:new FzBQ(),hs:new FzBQ(),e1:new FzBQ(),e2:new FzBQ(),env:0}));this.k='';}
  run(iL,iR,L,R,n){const p=this.p,t=p.type|0,ex=p.exc>0,g=fzDb(ex?6+cl(p.drive,0,1)*24:2+cl(p.drive,0,1)*FZ_DGAIN[t]||40),b=p.bias??.2;
   const key=t+'|'+p.tone+'|'+p.hp+'|'+p.tilt+'|'+p.f;if(key!==this.k){this.k=key;for(const C of this.C){C.pre.set(t===5?'hs':'ls',t===5?3000:120,.707,t===5||t===6?6:0);C.de.set(t===5?'hs':'ls',t===5?3000:120,.707,t===5||t===6?-6:0);C.hp.set(cl(p.hp||20,5,4000));C.lp.set(cl(p.tone||12000,200,20000),.707);
    C.ls.set('ls',250,.707,-(p.tilt||0)*4);C.hs.set('hs',4000,.707,(p.tilt||0)*4);C.e1.set('hp',cl(p.f,500,16000),.707);C.e2.set('hp',cl(p.f,500,16000),.707);}}
   /* 자동 보정: 0.1 진폭(-20 dBFS) 기준 */const ar=.1,ode=t===1||t===2;const est=ode?Math.tanh(g*ar/.65):Math.abs(fzShape(t,g*ar,b));const nm=Math.min(1.5,ar/Math.max(.05,est))*cl(p.level??1,0,4);
   const emp=t===5||t===6,tl=p.tilt?1:0,lpOn=(p.tone||12000)<19500;
   for(let c=0;c<2;c++){const C=this.C[c],I=c?iR:iL,O=c?R:L;
    for(let i=0;i<n;i++){const x0=I[i];let x=C.hp.hp(ex?C.e1.run(x0):x0);if(emp)x=C.pre.run(x);const u=C.os.up(x*g);let y0,y1,y2,y3;
     if(ode){const D=t===1?C.d1:C.d2;y0=D.run(u[0])/.65;y1=D.run(u[1])/.65;y2=D.run(u[2])/.65;y3=D.run(u[3])/.65;}
     else if(t===4){/* 진공관: 신호가 크면 바이어스가 밀리는 블로킹(그리드 커플링 커패시터 충전) 근사 */const bb=b-.25*C.env;y0=fzShape(4,u[0],bb);y1=fzShape(4,u[1],bb);y2=fzShape(4,u[2],bb);y3=fzShape(4,u[3],bb);C.env+=(Math.max(0,u[0]+bb)-C.env)*.0004;}
     else if(FZ_HASAD[t]){const A=C.ad;y0=A.run(t,u[0],b);y1=A.run(t,u[1],b);y2=A.run(t,u[2],b);y3=A.run(t,u[3],b);}
     else{y0=fzShape(t,u[0],b);y1=fzShape(t,u[1],b);y2=fzShape(t,u[2],b);y3=fzShape(t,u[3],b);}
     let y=C.os.dn(y0,y1,y2,y3);if(emp)y=C.de.run(y);y=C.dc.hp(y);if(lpOn)y=C.lp.run(y);if(tl){y=C.hs.run(C.ls.run(y));}
     O[i]=ex?x0+C.e2.run(y)*nm*cl(p.col,0,1)*.5:y*nm;}
    C.os.z();C.lp.z();C.pre.z();C.de.z();}}},
 /* 페이즈 디스토션: 저역통과한 입력으로 자기 지연을 흔든다 (Logic Phase Distortion 방식) */
 pdst:class{constructor(){this.p={amt:.5,cut:600};this.d=[new FzD(SR*.05|0),new FzD(SR*.05|0)];this.l=[new FzOP(),new FzOP()];}
  run(iL,iR,L,R,n){const p=this.p,a=cl(p.amt,0,1)*.004*SR;for(let c=0;c<2;c++){const I=c?iR:iL,O=c?R:L,D=this.d[c],F=this.l[c].set(cl(p.cut,20,8000));for(let i=0;i<n;i++){D.push(I[i]);const m=F.lp(I[i]);O[i]=D.her(Math.max(0,.004*SR+m*a));}}}},
 /* 페달 회로 (모노, 기타 페달처럼). m: 0 TS808, 1 Klon, 2 RAT, 3 DS-1, 4 Big Muff, 5 Fuzz Face, 6 Octavia. 노브 a,b,c는 0~1
  입력 1.0 = 1 V로 본다 */
 ped:class{constructor(){this.p={m:0,a:.5,b:.5,c:.5};this.os=new FzOS4();this.os2=new FzOS4();this.k=-1;this.st={};this.y4=new Float64Array(4);this.f4=new Float64Array(4);this.r4=new Float64Array(4);}
  init(m){const F=FZ_FS4,S={};this.st=S;this.k=m;S.lp=new FzSVF();S.hp=new FzOP();S.dc=new FzOP().set(15);S.dcf=new FzOPf(F).set(12);S.b1=new FzBQ();S.b2=new FzBQ();
   switch(m){case 0:S.h=new FzOPf(F).set(720);S.d=new FzDio('si',51e3,51e-12,1/4700,F);S.t=new FzOP().set(723);break;
    case 1:S.h=new FzOPf(F).set(400);S.l=new FzOPf(F).set(5000);S.d=new FzDio('ge',1e3,4.7e-9,1e-3,F);break;
    case 2:S.l1=new FzOP().set(1540);S.l2=new FzOP().set(60);S.f=new FzOP();S.g=new FzOP();S.d=new FzDio('si',1e3,1e-9,1e-3,F);S.t=new FzOP();break;
    case 3:S.h1=new FzOP().set(33);S.h2=new FzOP().set(72);S.l=new FzOP().set(6400);S.d=new FzDio('si',2.2e3,10e-9,1/2.2e3,F);S.tl=new FzOP().set(234);S.th=new FzOP().set(1063);break;
    case 4:S.h0=new FzOP().set(100);S.d1=new FzDio('si',100e3,470e-12,1/2.5e3,F);S.d2=new FzDio('si',100e3,470e-12,1/2.5e3,F);S.ih=new FzOPf(F).set(120);S.il=new FzOPf(F).set(6000);S.tl=new FzOP().set(408);S.th=new FzOP().set(1200);break;
    case 5:S.h0=new FzOP().set(80);S.e=0;S.l=new FzOP().set(5500);break;
    case 6:S.h0=new FzOP().set(250);S.r=new FzOP().set(90);S.l=new FzOP().set(6000);break;}}
  run(iL,iR,L,R,n){const p=this.p,m=p.m|0;if(m!==this.k)this.init(m);const S=this.st,a=cl(p.a,0,1),b=cl(p.b,0,1),c=cl(p.c,0,1),O=this.os;let gO=1;
   switch(m){
   /* TS808: 비반전 증폭 되먹임에 1N914 쌍. 접지 다리 4.7k+47n(720 Hz 고역통과)로 흐른 전류가 Rf(51k+드라이브 500k)||51p||다이오드를 지난다.
      출력 = 입력 + 되먹임 전압 (저역은 깨끗하게 남고 중역만 깎이는 TS 특유의 중역 혹). 톤: 723 Hz 저역통과와 고역 섞기, 근사 */
   case 0:{S.d.R=51e3+500e3*a*a;for(let i=0;i<n;i++){const x=(iL[i]+iR[i])*.5;const u=O.up(x);const y=this.y4;for(let k=0;k<4;k++){const xh=S.h.hp(u[k]);y[k]=u[k]+S.d.run(xh);}let v=O.dn(y[0],y[1],y[2],y[3]);
     const lp=S.t.lp(v);v=lp+(v-lp)*(.08+1.5*b*b);L[i]=R[i]=S.dc.hp(v)*c*.62;}break;}
   /* Klon Centaur: 깨끗한 길과 게르마늄 다이오드로 깎인 길을 더한다. gain을 올리면 깨끗한 몫이 줄고(이중 포트) 깎인 몫이 커진다.
      이득 6~40 dB, 고역 선반 treble ±9 dB(1.8 kHz). 회로값 일부 근사 */
   case 1:{const G=fzDb(6+34*a);if(S.tb!==b){S.tb=b;S.b1.set('hs',1800,.707,(b-.5)*18);}for(let i=0;i<n;i++){const x=(iL[i]+iR[i])*.5;const u=O.up(x);const y=this.y4;for(let k=0;k<4;k++){const g=S.l.lp(S.h.hp(u[k]))*G;y[k]=S.d.run(g)*.9+u[k]*(1-.8*a);}let v=O.dn(y[0],y[1],y[2],y[3]);v=S.b1.run(v);L[i]=R[i]=S.dc.hp(v)*c*.72;}break;}
   /* ProCo RAT: LM308 비반전 증폭. 이득 = 1 + Rd*(47Ω+2.2u 다리 + 560Ω+4.7u 다리), Rd||100p 저역통과, GBW(약 1 MHz)로 이득이 클수록 대역이 좁아진다.
      ±4.5 V 레일, 1k 뒤 1N914 쌍 분로 클리핑, filter = (1.5k+100k) * 3.3n 저역통과 (32 kHz~475 Hz) */
   case 2:{const Rd=50+1e5*a*a;S.f.set(1/(2*Math.PI*Rd*100e-12));const Gm=1+Rd*(1/47+1/560);S.g.set(Math.max(1500,1.2e6/Gm));S.t.set(Math.min(SR*.45,1/(2*Math.PI*(1500+1e5*b)*3.3e-9)));
    for(let i=0;i<n;i++){const x=(iL[i]+iR[i])*.5;const ic=S.l1.hp(x)/47+S.l2.hp(x)/560;let v=x+S.f.lp(Rd*ic);v=S.g.lp(v);const u=O.up(v);const y=this.y4;for(let k=0;k<4;k++){const w=Math.tanh(u[k]/4.5)*4.5;y[k]=S.d.run(w);}let o=O.dn(y[0],y[1],y[2],y[3]);o=S.t.lp(o);L[i]=R[i]=S.dc.hp(o)*c*.35;}break;}
   /* Boss DS-1: 트랜지스터 부스터(약 20 dB, 근사) -> 연산 증폭(1+100k*dist/4.7k, 72 Hz 고역, 6.4 kHz 저역) -> 2.2k 뒤 1N4148 분로 클리핑
      톤: 234 Hz 저역통과와 1063 Hz 고역통과를 섞어 중역이 파인다 */
   case 3:{const G2=1+(1e5*a)/4700;for(let i=0;i<n;i++){const x=(iL[i]+iR[i])*.5;let v=S.h1.hp(x)*10;v=v>0?Math.tanh(v/3)*3:Math.tanh(v/2.2)*2.2;v=S.l.lp(S.h2.hp(v)*G2);const u=O.up(v);const y=this.y4;for(let k=0;k<4;k++)y[k]=S.d.run(Math.tanh(u[k]/4.5)*4.5);let o=O.dn(y[0],y[1],y[2],y[3]);
     o=S.tl.lp(o)*(1-b)+S.th.hp(o)*b*1.3;L[i]=R[i]=S.dc.hp(o)*c*.72;}break;}
   /* Big Muff Pi: 입력 부스터 -> 다이오드를 콜렉터-베이스에 둔 이득단 두 개(되먹임 다이오드 클리퍼로 근사, 단 사이 120 Hz 고역·6 kHz 저역)
      -> 톤 스택(408 Hz 저역통과, 1.2 kHz 고역통과 섞기, 가운데에서 1 kHz 근처가 파임) */
   case 4:{const s=.03+a*.97;for(let i=0;i<n;i++){const x=(iL[i]+iR[i])*.5;const v=S.h0.hp(x)*3*s;const u=O.up(v);const y=this.y4;for(let k=0;k<4;k++){let w=S.d1.run(u[k]);w=S.il.lp(S.ih.hp(w));y[k]=S.d2.run(w);}let o=O.dn(y[0],y[1],y[2],y[3]);
     o=S.tl.lp(o)*(1-b)+S.th.hp(o)*b*1.15;L[i]=R[i]=S.dc.hp(o)*c*.66;}break;}
   /* Fuzz Face (게르마늄 2석, 구조 근사): 입력 결합 80 Hz, Q1 부드러운 비대칭 포화, Q2 이득은 fuzz 포트(이미터 바이패스),
      Q2 콜렉터 바이어스(bias 노브 3.5~7.5 V)에 따라 위아래 여유가 달라 비대칭이 바뀌고, 낮추면 작은 신호가 끊기는(sputter) 게이트.
      큰 신호가 커플링 커패시터를 충전해 바이어스가 밀리는 효과를 느린 엔벨로프로 넣는다 */
   case 5:{const g2=2+a*48,Vc=3.5+c*4,gz=Math.max(0,4.2-Vc)*.15;for(let i=0;i<n;i++){const x=(iL[i]+iR[i])*.5;const v=S.h0.hp(x)*8;const u=O.up(v);const y=this.y4;
     for(let k=0;k<4;k++){const s1=u[k]>=0?Math.tanh(u[k]):Math.tanh(1.4*u[k])/1.4;const vc=Vc-.8*S.e;const hp_=Math.max(.2,(9-vc)/4.5),hn=Math.max(.15,vc/4.5);let w=s1*g2;w=w>=0?hp_*Math.tanh(w/hp_):hn*Math.tanh(w/hn);const az=Math.abs(w);w=az<gz?w*az/gz:w;y[k]=w;S.e+=(Math.abs(s1)*.3-S.e)*2e-5;}
     const o=S.l.lp(O.dn(y[0],y[1],y[2],y[3]));L[i]=R[i]=S.dc.hp(o)*b*.17;}break;}
   /* Octavia: 퍼즈 -> 트랜스 결합 전파 정류(다이오드 두 개) = 한 옥타브 위. octave 노브는 정류 몫 */
   case 6:{const g=1+a*30;const O2=this.os2;for(let i=0;i<n;i++){const x=(iL[i]+iR[i])*.5;const u=O.up(S.h0.hp(x)*g);const f=this.f4,r=this.r4;for(let k=0;k<4;k++){f[k]=Math.tanh(u[k]);r[k]=Math.sqrt(f[k]*f[k]+4e-4)-.02;}
     const fo=O.dn(f[0],f[1],f[2],f[3]),ro=S.r.hp(O2.dn(r[0],r[1],r[2],r[3]));const o=S.l.lp(fo*(1-.75*b)+ro*b*2.4);L[i]=R[i]=S.dc.hp(o)*c*.36;}break;}}
   O.z();}}
});

/* ===== 다이내믹스: 컴프레서(VCA·FET·옵토·OTA), 룩어헤드 리미터, 멀티밴드, 디에서 =====
 게인 계산과 평활은 D. Giannoulis, M. Massberg, J. Reiss, "Digital Dynamic Range Compressor Design: A Tutorial and Analysis", JAES 60(6), 2012
 - 소프트 니(식 4), dB 영역에서 공격·해제 분기 평활(smooth branching)
 게인 감소량(dB)은 fzGR로 화면에 보낸다 */
/* 회로 모델: [되먹임(0 앞먹임,1 되먹임), 검출(0 피크,1 RMS), 니 dB, 색(고조파), 해제 방식(0 보통,1 옵토 두 단계)] */
const FZ_CM=[[0,0,3,0,0],/* platinum digital */[0,1,6,.02,0],/* studio vca: dbx 160식 RMS */[1,0,2,.15,0],/* studio fet: 1176식 되먹임 */
 [0,0,4,.04,0],/* classic vca: SSL 버스 컴프식 */[1,1,8,.08,0],/* vintage vca */[1,0,1,.22,0],/* vintage fet */[1,1,12,.06,1],/* vintage opto: LA-2A T4 */[0,0,10,.04,0]/* ota: Dyna Comp CA3080 */];
/* 부드러운 분리형 피크 검출(smooth decoupled, Giannoulis 2012 식 17)을 감소량(dB, 양수)에 적용:
 y1 = max(c, aR*y1 + (1-aR)*c), y = aA*y + (1-aA)*y1. 사인파 한 주기 안의 골에 끌려 공격이 늦어지지 않는다 */
class FzGS{constructor(){this.y1=0;this.y=0;}run(c,aA,aR){const r=this.y1+(c-this.y1)*aR;this.y1=c>r?c:r;this.y+=(this.y1-this.y)*aA;return this.y;}z(){if(this.y<1e-9)this.y=0;if(this.y1<1e-9)this.y1=0;}}
/* 소프트 니 초과량 (dB) */
function fzOver(x,T,W){const d=x-T;if(2*d<-W)return 0;if(W>0&&2*Math.abs(d)<=W){const q=d+W/2;return q*q/(2*W);}return d;}
Object.assign(FXM,{
 /* 컴프레서
  앞먹임: GR = -(1-1/R)*over(입력 레벨)
  되먹임: 직전 출력 레벨을 보고 GR = -(R-1)*over(출력 레벨). 고리가 진동하지 않게 공격 계수를 1.6/R 아래로 묶는다
  옵토: 목표 감소량을 빠른 몫(60%, 해제 약 rel)과 느린 몫(40%, 공격 0.8초, 해제 rel*25)으로 나눠 두 단계 해제
  색: FET·트랜스 고조파를 감소량에 비례해 조금 더한다
  사이드체인(p.sc>0이고 두 번째 입력이 있을 때): 검출만 외부 신호로 하고, 되먹임 회로도 이때는 앞먹임으로 계산한다(외부 신호에는 되먹임 고리가 없으므로) */
 cmp:class{constructor(){this.p={model:0,th:-20,ratio:4,atk:5,rel:120,mk:0,knee:-1,schp:0,mix:1,sc:0};this.gs=new FzGS();this.g=0;this.g2=0;this.ms=0;this.yl=0;this.sl=new FzBQ();this.sr=new FzBQ();this.dl=new FzOP().set(8);this.dr=new FzOP().set(8);this.gr=0;}
  run(iL,iR,L,R,n){const p=this.p,M=FZ_CM[p.model|0]||FZ_CM[0],S=p.sc>0&&this.sc&&this.sc.length?this.sc:null,sL=S?S[0]:null,sR=S?(S[1]||S[0]):null,fbk=M[0]===1&&!S,rms=M[1]===1,W=p.knee>=0?p.knee:M[2],col=M[3],opto=M[4]===1;const T=p.th,Rt=Math.max(1,p.ratio);
   let aA=fzK(Math.max(.01,p.atk)/1000),aR=fzK(Math.max(1,p.rel)/1000);if(fbk)aA=Math.min(aA,1.6/Math.max(1.6,Rt));const hp=p.schp>25;if(hp){this.sl.set('hp',p.schp,.707);this.sr.set('hp',p.schp,.707);}
   const kr=fzK(.01),mk=fzDb(p.mk||0),sl=fbk?Math.min(Rt-1,30):1-1/Rt,o1A=fzK(.8),o1R=fzK(Math.max(1,p.rel)*25/1000);let gmin=0;
   for(let i=0;i<n;i++){let a=iL[i],b=iR[i];let lv;
    if(fbk){lv=this.yl;}else{let sa=S?sL[i]:a,sb=S?sR[i]:b;if(hp){sa=this.sl.run(a);sb=this.sr.run(b);}if(rms){this.ms+=((sa*sa+sb*sb)*.5-this.ms)*kr;lv=10*Math.log10(this.ms+1e-12);}else lv=20*Math.log10(Math.max(Math.abs(sa),Math.abs(sb))+1e-9);}
    const tg=-sl*fzOver(lv,T,W);
    if(opto){const t1=tg*.6,t2=tg*.4;this.g=-this.gs.run(-t1,aA,aR);this.g2+=(t2-this.g2)*(t2<this.g2?o1A:o1R);}else this.g=-this.gs.run(-tg,aA,aR);
    const gd=this.g+this.g2;const gl=fzDb(gd);a*=gl;b*=gl;if(gd<gmin)gmin=gd;
    if(col>0){const c=col*Math.min(1,-gd/12);if(c>0){a=this.dl.hp(a+c*(.3*a*a-.12*a*a*a));b=this.dr.hp(b+c*(.3*b*b-.12*b*b*b));}}
    if(fbk){let sa=a,sb=b;if(hp){sa=this.sl.run(a);sb=this.sr.run(b);}if(rms){this.ms+=((sa*sa+sb*sb)*.5-this.ms)*kr;this.yl=10*Math.log10(this.ms+1e-12);}else{const pk=Math.max(Math.abs(sa),Math.abs(sb));this.ms=Math.max(pk,this.ms*(1-kr));this.yl=20*Math.log10(this.ms+1e-9);}}
    L[i]=a*mk;R[i]=b*mk;}
   this.gs.z();if(Math.abs(this.g2)<1e-9)this.g2=0;this.sl.z();this.sr.z();fzGR(this,gmin);}},
 /* 룩어헤드 리미터
  목표 게인 min(1, 천장/|x|) -> 룩어헤드 창 슬라이딩 최소(단조 덱) -> 해제 평활 -> 같은 길이 상자 평균
  상자 평균의 각 항이 지연된 표본의 목표 게인 이하이므로 지연된 출력이 천장을 넘지 않는다. 마지막에 안전 클립
  soft 1(adaptive limiter): 룩어헤드 5 ms, 해제가 감소량에 따라 길어지고 천장 근처를 부드럽게 휜다 (근사) */
 lim:class{constructor(){this.p={gain:0,ceil:-.3,rel:50,la:1.5,soft:0};this.N=SR*.012|0;this.dl=new FzD(this.N+4);this.dr=new FzD(this.N+4);this.qv=new Float64Array(this.N+4);this.qi=new Int32Array(this.N+4);this.qh=0;this.qt=0;this.t=0;this.s=1;this.box=new Float64Array(this.N+4);this.bs=0;this.bw=0;}
  run(iL,iR,L,R,n){const p=this.p,La=cl(Math.round(cl(p.la,.2,10)*SR/1000),8,this.N),gi=fzDb(p.gain||0),c=fzDb(Math.min(0,p.ceil)),soft=p.soft>0;const kr=fzK(Math.max(1,p.rel)/1000*(soft?1.5:1)),Q=this.qv.length;let gmin=1;if(La!==this.la){this.la=La;this.box.fill(this.s,0,La);this.bs=this.s*La;this.bw=0;}
   for(let i=0;i<n;i++){const a=iL[i]*gi,b=iR[i]*gi;this.dl.push(a);this.dr.push(b);const pk=Math.max(Math.abs(a),Math.abs(b));let gt=pk>c?c/pk:1;if(soft&&pk>c*.7){gt=Math.min(gt,1/(1+.3*(pk/c-.7)));}
    /* 슬라이딩 최소 (창 길이 La+1) */const t=this.t++;while(this.qt!==this.qh&&this.qv[(this.qt-1+Q)%Q]>=gt)this.qt=(this.qt-1+Q)%Q;this.qv[this.qt]=gt;this.qi[this.qt]=t;this.qt=(this.qt+1)%Q;while(this.qi[this.qh]<t-La)this.qh=(this.qh+1)%Q;const m=this.qv[this.qh];
    this.s=m<this.s?m:this.s+(m-this.s)*(soft?kr*(.3+.7*this.s):kr);
    /* 상자 평균 */this.bs+=this.s-this.box[this.bw];this.box[this.bw]=this.s;this.bw=(this.bw+1)%La;if(this.bw===0){let q=0;for(let k=0;k<La;k++)q+=this.box[k];this.bs=q;}
    const g=Math.min(1,this.bs/La);if(g<gmin)gmin=g;let ya=this.dl.tap(La)*g,yb=this.dr.tap(La)*g;if(ya>c)ya=c;else if(ya<-c)ya=-c;if(yb>c)yb=c;else if(yb<-c)yb=-c;L[i]=ya;R[i]=yb;}
   fzGR(this,20*Math.log10(gmin));}},
 /* 멀티밴드: 200/1200/6000 Hz LR4 나무 분할 + 전역통과 보정(합이 평탄), 대역마다 앞먹임 컴프(피크, 니 4 dB) */
 mband:class{constructor(){this.p={th:-24,ratio:3,g0:0,g1:0,g2:0,g3:0,atk:10,rel:150};this.C=[0,1].map(()=>({x1:new FzLR4().set(1200),x0:new FzLR4().set(200),x2:new FzLR4().set(6000),a6:[new FzBQ().set('ap',6000,.7071),new FzBQ().set('ap',6000,.7071)],a2:[new FzBQ().set('ap',200,.7071),new FzBQ().set('ap',200,.7071)]}));this.g=new Float64Array(4);this.gs=[0,1,2,3].map(()=>new FzGS());this.b=[new Float64Array(4),new Float64Array(4)];}
  run(iL,iR,L,R,n){const p=this.p,sl=1-1/Math.max(1,p.ratio),aA=fzK(Math.max(.1,p.atk)/1000),aR=fzK(Math.max(5,p.rel)/1000),bg=[fzDb(p.g0||0),fzDb(p.g1||0),fzDb(p.g2||0),fzDb(p.g3||0)];let gmin=0;
   for(let i=0;i<n;i++){for(let c=0;c<2;c++){const C=this.C[c],B=this.b[c];C.x1.run(c?iR[i]:iL[i]);C.x0.run(C.x1.lo);C.x2.run(C.x1.hi);B[0]=C.a6[0].run(C.x0.lo);B[1]=C.a6[1].run(C.x0.hi);B[2]=C.a2[0].run(C.x2.lo);B[3]=C.a2[1].run(C.x2.hi);}
    let ol=0,or=0;for(let k=0;k<4;k++){const lv=20*Math.log10(Math.max(Math.abs(this.b[0][k]),Math.abs(this.b[1][k]))+1e-9);const tg=-sl*fzOver(lv,p.th,4);this.g[k]=-this.gs[k].run(-tg,aA,aR);if(this.g[k]<gmin)gmin=this.g[k];const gl=fzDb(this.g[k])*bg[k];ol+=this.b[0][k]*gl;or+=this.b[1][k]*gl;}
    L[i]=ol;R[i]=or;}
   for(const C of this.C){for(const f of[C.x1,C.x0,C.x2])for(const q of[f.l1,f.l2,f.h1,f.h2])q.z();}fzGR(this,gmin);}},
 /* 디에서: LR4로 freq 위를 떼어 그 대역 피크가 문턱을 넘으면 그 대역만 20:1로 줄인다. mon 1 = 줄어든 치찰음 대역만 듣기 */
 dess:class{constructor(){this.p={freq:6500,th:-30,mon:0};this.x=[new FzLR4(),new FzLR4()];this.g=0;this.f=0;this.gs=new FzGS();}
  run(iL,iR,L,R,n){const p=this.p;if(p.freq!==this.f){this.f=p.freq;this.x[0].set(p.freq);this.x[1].set(p.freq);}const aA=fzK(.0005),aR=fzK(.04),mon=p.mon>0;let gmin=0;
   for(let i=0;i<n;i++){this.x[0].run(iL[i]);this.x[1].run(iR[i]);const h0=this.x[0].hi,h1=this.x[1].hi;const lv=20*Math.log10(Math.max(Math.abs(h0),Math.abs(h1))+1e-9);const tg=-.95*fzOver(lv,p.th,2);this.g=-this.gs.run(-tg,aA,aR);if(this.g<gmin)gmin=this.g;const gl=fzDb(this.g);
    L[i]=(mon?0:this.x[0].lo)+h0*gl;R[i]=(mon?0:this.x[1].lo)+h1*gl;}fzGR(this,gmin);}}
});

/* ===== 필터: TPT 래더·SVF 오토필터, 엔벨로프 필터(Mu-Tron III), 와우(Cry Baby) =====
 V. Zavalishin, "The Art of VA Filter Design" 2판: 4극 래더는 영지연 되먹임을 선형으로 풀고 입력단만 tanh로 포화(근사),
 2극은 Simper SVF(fx_0lib.js). 컷오프는 4표본마다 다시 계산 */
class FzLad{constructor(){this.s=new Float64Array(4);}
 run(x,g,k,d){const G=g/(1+g),b=1/(1+g),s=this.s;const S=G*G*G*b*s[0]+G*G*b*s[1]+G*b*s[2]+b*s[3],G4=G*G*G*G;const y4=(G4*x+S)/(1+k*G4);let u=x-k*y4;u=Math.tanh(u*d)/d;
  for(let i=0;i<4;i++){const v=(u-s[i])*G,y=v+s[i];s[i]=y+v;u=y;}return u;}
 z(){fzZ(this.s);}}
Object.assign(FXM,{
 /* type 0 lp24 래더, 1 lp12, 2 bp, 3 hp (SVF), 4 와우
  컷오프 = cut * 2^(ldep*2*LFO + edep*12*엔벨로프), 엔벨로프는 피크 검출(공격 2 ms, 해제 rel)
  와우(Dunlop Cry Baby GCB95, ElectroSmash 분석 참고): 350 Hz~2.2 kHz 공진 대역통과에 저역을 조금 섞은 근사, pos가 페달 위치 */
 flt:class{constructor(){this.p={type:0,cut:1200,res:4,lhz:1,ldep:0,edep:0,drv:0,rel:.08,pos:-1,auto:0,mix:1};this.l=[new FzLad(),new FzLad()];this.f=[new FzSVF(),new FzSVF()];this.lf=new FzLFO(0);this.e=0;this.g=0;this.k=0;this.ad=[new FzADAA(),new FzADAA()];}
  run(iL,iR,L,R,n){const p=this.p,t=p.type|0,Q=cl(p.res,.3,30),ld=cl(p.ldep,0,1),ed=cl(p.edep,-1,1),dr=1+cl(p.drv,0,1)*6,aA=fzK(.002),aR=fzK(Math.max(.01,p.rel||.08));
   const kL=4*Math.min(1.06,Math.max(0,(Q-.5)/12)),comp=1+kL*.3;const wah=t===4,wp=p.pos;
   for(let i=0;i<n;i++){const x=(iL[i]+iR[i])*.5,a=Math.abs(x);this.e+=(a-this.e)*(a>this.e?aA:aR);this.lf.tick(p.lhz||1);
    if((i&3)===0){let fc;if(wah&&wp>=0&&!p.auto)fc=350*Math.pow(2200/350,cl(wp,0,1));else fc=cl(p.cut,20,20000)*Math.pow(2,ld*2*this.lf.sin()+ed*12*Math.min(.5,this.e));fc=cl(fc,20,SR*.45);
     this.g=Math.tan(Math.PI*fc*ISR);if(t){for(const f of this.f)f.set(fc,wah?Q:Q);}}
    for(let c=0;c<2;c++){let v=c?iR[i]:iL[i];if(dr>1)v=this.ad[c].run(0,v*dr,0)/Math.sqrt(dr);/* 입력 드라이브: tanh + ADAA(fx_drv.js) */let y;
     if(t===0)y=this.l[c].run(v,this.g,kL,1.2)*comp;else{const F=this.f[c];F.run(v);y=t===1?F.lp:t===2?F.bp*F.k:t===3?F.hp:F.bp*F.k*2.2+F.lp*.3;}
     if(c)R[i]=y;else L[i]=y;}}
   for(const q of this.l)q.z();for(const q of this.f)q.z();}}
});

/* ===== 모듈레이션: BBD 코러스·앙상블, 플랜저(통과 영점), 페이저(Phase 90, Uni-Vibe), 스캐너 비브라토, 로터리, 트레몰로 ===== */
/* TPT 1차 전역통과 한 단 (계수는 g=tan(pi fc/fs)에서 G=g/(1+g)) */
function fzAP1(s,j,x,G){const v=(x-s[j])*G,lp=v+s[j];s[j]=lp+v;return 2*lp-x;}
Object.assign(FXM,{
 /* 코러스·앙상블
  - bbd 1: 목소리마다 클록 영역 BBD(512표본 = MN3007 1024단). 지연을 바꾸는 것이 곧 클록을 바꾸는 것이라 대역과 앨리어싱이 같이 흔들린다
  - ens 1: 현악 앙상블식 두 LFO(느린 것 + 10배 빠른 것) 합, 목소리마다 120도씩 어긋남 (ARP Solina 앙상블 구조 참고, 근사)
  - juno 1~3: Roland Juno-60 코러스 I(0.513 Hz), II(0.863 Hz), I+II(9.75 Hz, 얕게). 삼각파 LFO, 좌우 BBD가 서로 뒤집힌 LFO (서비스 매뉴얼 값, 지연 범위는 근사)
  - dry 1: 페달처럼 원음과 반반 섞어서 낸다 (BOSS CE-2, Juno) */
 chor:class{constructor(){this.p={rate:.6,depth:3,base:12,voices:2,fb:0,spread:.8,ens:0,juno:0,dry:0,bbd:1,bw:9000,mix:1};this.V=[];for(let k=0;k<6;k++)this.V.push({B:new FzBBD(512),D:new FzD(SR*.25|0),ai:new FzLP4(),ao:new FzLP4(),y:0,l1:new FzLFO(k/6),l2:new FzLFO(k/3)});this.cnt=0;}
  run(iL,iR,L,R,n){const p=this.p,ju=p.juno|0;let nv=cl(p.voices|0,1,6),rate=p.rate,dep=cl(p.depth,0,20),base=cl(p.base,.5,200),bbd=p.bbd>0,dry=p.dry>0,sp=cl(p.spread,0,1),fb=cl(p.fb,-.95,.95);
   if(ju){nv=2;rate=[.513,.863,9.75][ju-1];base=3.5;dep=ju===3?.45:1.85;bbd=true;sp=1;fb=0;}
   const ens=p.ens>0,gn=1/Math.sqrt(nv),pn=[];for(let k=0;k<nv;k++){const q=nv>1?(k/(nv-1)*2-1)*sp:0;pn.push([Math.cos((q+1)*Math.PI/4)*1.414,Math.sin((q+1)*Math.PI/4)*1.414]);}
   if(ju)for(let k=0;k<2;k++)this.V[k].l1.ph=k?(this.V[0].l1.ph+.5)%1:this.V[0].l1.ph;
   for(let i=0;i<n;i++){const x=(iL[i]+iR[i])*.5;let ol=0,or=0;
    for(let k=0;k<nv;k++){const v=this.V[k];v.l1.tick(rate);let m;if(ens){v.l2.tick(rate*10);m=.7*sn(v.l1.ph+k/3)+.3*sn(v.l2.ph+k/3);}else m=ju?v.l1.tri():(nv>2?sn(v.l1.ph):v.l1.tri());
     const d=Math.max(.3,base+dep*m*.5)*SR/1000;const u=x+v.y*fb;let y;
     if(bbd){const ft=512/d*SR;if(((this.cnt+i)&15)===0){const fc=Math.min(p.bw||9000,.42*ft,SR*.45);v.ai.set(fc);v.ao.set(fc);}y=v.ao.run(v.B.run(v.ai.run(u),ft));}
     else{v.D.push(u);y=v.D.her(d-1);}
     v.y=y+FZ_TINY;ol+=y*pn[k][0];or+=y*pn[k][1];}
    ol*=gn;or*=gn;if(dry){ol=(x+ol)*.5*1.2;or=(x+or)*.5*1.2;}if(ju){/* Juno: L=원음+BBD1, R=원음+BBD2 */}
    L[i]=ol;R[i]=or;}
   this.cnt+=n;for(let k=0;k<nv;k++){this.V[k].ai.z();this.V[k].ao.z();}}},
 /* 플랜저
  - 일반: 기본 지연에서 기본+깊이까지 쓸기, 되먹임(음수 가능)
  - tz 1: 통과 영점(through-zero). 원음 쪽도 같은 고정 지연을 거치고, 젖은 쪽이 그 앞뒤로 쓸려 지연 차가 0을 지난다 (테이프 플랜징 방식)
  - bbd 1: Electric Mistress식 BBD(256표본, SAD1024 근사) */
 flng:class{constructor(){this.p={rate:.25,depth:1.8,fb:.6,time:2.5,tz:0,bbd:0,dry:0,mix:1};this.D=new FzD(SR*.05|0);this.Dd=new FzD(SR*.05|0);this.B=new FzBBD(256);this.ai=new FzLP4();this.ao=new FzLP4();this.l=new FzLFO(0);this.y=0;this.c=0;}
  run(iL,iR,L,R,n){const p=this.p,tz=p.tz>0,dep=cl(p.depth,.05,10),t0=cl(p.time,.1,20),fb=cl(p.fb,-.95,.95),bbd=p.bbd>0&&!tz,dry=p.dry>0||tz;
   for(let i=0;i<n;i++){const x=(iL[i]+iR[i])*.5;this.l.tick(p.rate);const m=this.l.tri();let d,dd=0;
    if(tz){dd=(dep*.5+.25)*SR/1000;d=dd+m*dep*.5*SR/1000;}else d=(t0+dep*(m+1)*.5)*SR/1000;
    const u=x+this.y*fb;let y;
    if(bbd){const ft=256/Math.max(d,1)*SR;if(((this.c+i)&15)===0){const fc=Math.min(10000,.42*ft,SR*.45);this.ai.set(fc);this.ao.set(fc);}y=this.ao.run(this.B.run(this.ai.run(u),ft));}
    else{this.D.push(u);y=this.D.her(Math.max(0,d-1));}
    this.y=Math.tanh(y)+FZ_TINY;let o=y;if(tz){this.Dd.push(x);o=(this.Dd.her(dd-1)+y)*.5;}else if(dry)o=(x+y)*.5;L[i]=o;R[i]=o;}
   this.c+=n;this.ai.z();this.ao.z();}},
 /* 페이저: TPT 1차 전역통과 사슬, 원음과 반반 합 (출력 = (x + AP(x))/2)
  type 0 일반: 같은 주파수 단 N개, 사인 LFO, 지수 쓸기 center*2^(±2.5옥타브*depth)
  type 1 MXR Phase 90: 같은 JFET 단 4개, 삼각파에 가까운 LFO, 약 150 Hz~1.8 kHz 쓸기 (ElectroSmash Phase 90 분석, 근사)
  type 2 EHX Small Stone: OTA 4단 + 되먹임(color)
  type 3 Uni-Vibe: 단마다 다른 커패시터(15n, 220n, 470p, 4.7n)라 단 주파수가 엇갈린다. LFO가 전구를 데우고(열 지연)
         LDR은 밝아질 때 빠르고 어두워질 때 느리다. R.G. Keen, "The Technology of the Univibe"(geofex) 참고, 근사 */
 phas:class{constructor(){this.p={stages:4,rate:.5,depth:.7,center:400,fb:0,type:0,mix:1};this.s=new Float64Array(12);this.l=new FzLFO(0);this.y=0;this.lamp=0;this.ldr=0;this.G=new Float64Array(12);}
  run(iL,iR,L,R,n){const p=this.p,ty=p.type|0,N=ty?4:cl(p.stages|0,2,12),dep=cl(p.depth,0,1),fb=ty===2?.55*dep+cl(p.fb,0,1)*.3:cl(p.fb,0,1)*.85,s=this.s,G=this.G;
   const VR=[1,.068,31.9,3.19];
   for(let i=0;i<n;i++){const x=(iL[i]+iR[i])*.5;this.l.tick(p.rate);
    if((i&3)===0){let fc;
     if(ty===3){const lv=.5+.5*this.l.sin();this.lamp+=(lv*lv-this.lamp)*(1-Math.exp(-4/(.03*SR)));const t=this.lamp;this.ldr+=(t-this.ldr)*(1-Math.exp(-4/((t>this.ldr?.004:.05)*SR)));const br=Math.pow(.02+this.ldr,.7);
      for(let j=0;j<4;j++){const f=cl(180*VR[j]*(1-dep*.85+dep*1.9*br),20,SR*.45);const g=Math.tan(Math.PI*f*ISR);G[j]=g/(1+g);}}
     else{let m;if(ty===1){const t=this.l.tri();m=(t+1)*.5;m=m*m*(3-2*m);fc=150*Math.pow(12,m*(.3+.7*dep));}else if(ty===2){m=(this.l.tri()+1)*.5;fc=120*Math.pow(18,m*(.25+.75*dep));}else{m=this.l.sin();fc=cl(p.center,50,8000)*Math.pow(2,2.5*dep*m);}
      const g=Math.tan(Math.PI*cl(fc,20,SR*.45)*ISR),Gx=g/(1+g);for(let j=0;j<N;j++)G[j]=Gx;}}
    let u=x+this.y*fb;for(let j=0;j<N;j++)u=fzAP1(s,j,u,G[j]);this.y=Math.tanh(u)+FZ_TINY;const o=(x+u)*.5;L[i]=o;R[i]=o;}
   fzZ(s);}},
 /* Hammond 스캐너 비브라토
  9개 탭 지연선을 회전 스캐너(약 6.9 Hz)가 1>9>1로 훑고, 이웃 탭은 정전 결합으로 겹쳐 섞인다(탭 교차 페이드, 진짜 분수 지연이 아님).
  V1/V2/V3 = 훑는 탭 수 4/6/9, C1~C3 = 비브라토 + 원음. 탭 간격 0.12 ms는 근사 (Hammond B-3 서비스 매뉴얼의 스캐너 구조 참고) */
 vib:class{constructor(){this.p={type:5,rate:6.9};this.D=new FzD(SR*.01|0);this.l=new FzLFO(0);this.lp=new FzOP();}
  run(iL,iR,L,R,n){const p=this.p,ty=p.type|0,span=[3,5,8][ty%3],ch=ty>=3,dt=.00012*SR;this.lp.set(6500);
   for(let i=0;i<n;i++){const x=(iL[i]+iR[i])*.5;this.D.push(x);this.l.tick(p.rate);const pos=(this.l.tri()+1)*.5*span,k=Math.floor(pos),f=pos-k;
    const a=this.D.tap(Math.round(k*dt)),b=this.D.tap(Math.round((k+1)*dt));const v=this.lp.lp(a*(1-f)+b*f);const o=ch?(x+v)*.5*1.3:v;L[i]=o;R[i]=o;}}},
 /* 로터리 스피커 (Leslie 122)
  800 Hz LR4 분할, 혼(위)과 드럼(아래)이 따로 돈다. 마이크 두 개(좌우 ±60도)에 대해
  - 도플러: 회전 반경에 따른 경로 길이 변화를 지연 변조로 (혼 0.15 m, 드럼 0.1 m, 음속 343 m/s)
  - 지향성: 혼이 마이크를 향할 때 크고 밝고, 등지면 작고 어둡다. 캐비닛 반사 한 갈래 추가
  - 가속: 혼은 빠르게(약 1초), 드럼은 무거워 느리게(약 4초) 목표 속도에 다가간다
  속도: 혼 0.83/6.7 Hz, 드럼 0.67/5.7 Hz. Smith, Serafin, Abel, Berners, "Doppler simulation and the Leslie", DAFx-02 참고 */
 rot:class{constructor(){this.p={speed:0,drive:.2,mix:1};this.x=new FzLR4().set(800);this.os=new FzOS4();this.Dh=new FzD(SR*.02|0);this.Dd=new FzD(SR*.02|0);this.th=0;this.td=.3;this.wh=.83;this.wd=.67;this.dl=new FzOP().set(2500);this.dr=new FzOP().set(2500);this.hc=new FzOP().set(6000);}
  run(iL,iR,L,R,n){const p=this.p,sp=p.speed|0,th_=[.83,6.7,0][sp]??.83,td_=[.67,5.7,0][sp]??.67,dr=cl(p.drive,0,1),k=1+dr*7;
   const kh=fzK(th_>this.wh?.35:.55),kd=fzK(td_>this.wd?1.6:2.4);const c=343,rh=.15*SR/c,rd=.1*SR/c,D0=rh+4,ph=[-Math.PI/3,Math.PI/3];
   for(let i=0;i<n;i++){let x=(iL[i]+iR[i])*.5;if(dr>0){const u=this.os.up(x);x=this.os.dn(fzSat(u[0],k,.12),fzSat(u[1],k,.12),fzSat(u[2],k,.12),fzSat(u[3],k,.12))*(1+dr*.5);}
    this.x.run(x);this.wh+=(th_-this.wh)*kh;this.wd+=(td_-this.wd)*kd;this.th+=this.wh*ISR*2*Math.PI;this.td+=this.wd*ISR*2*Math.PI;if(this.th>6.2832)this.th-=6.2832;if(this.td>6.2832)this.td-=6.2832;
    this.Dh.push(this.hc.lp(this.x.hi));this.Dd.push(this.x.lo);let o0=0,o1=0;
    for(let m=0;m<2;m++){const a=this.th-ph[m],ca=Math.cos(a);const face=.5+.5*ca;
     const hd=this.Dh.her(D0-rh*ca),hr=this.Dh.her(D0+.0012*SR+rh*ca)*.35;let h=hd*(.3+.7*face*face)+hr*(1-face);const dk=m?this.dr:this.dl;h=face*h+(1-face)*dk.lp(h);
     const b=this.td-ph[m],cb=Math.cos(b);const dd=this.Dd.her(rd+3-rd*cb)*(.62+.38*cb);const o=h*1.1+dd;if(m)o1=o;else o0=o;}
    L[i]=o0*.8;R[i]=o1*.8;}
   this.os.z();}},
 /* 트레몰로: 사인·사각(1 ms 다듬기)·삼각, 모노/자동 팬
  opto 1: 블랙페이스 Fender식 LED·LDR 광학 트레몰로. LDR이 켜질 때 빠르고(3 ms) 꺼질 때 느려(30 ms) 끊기는 맛이 난다 (근사) */
 trem:class{constructor(){this.p={rate:5,depth:.5,shape:0,stereo:0,opto:0};this.l=new FzLFO(0);this.v=0;this.o=0;}
  run(iL,iR,L,R,n){const p=this.p,d=cl(p.depth,0,1),sh=p.shape|0,st=p.stereo>0,op=p.opto>0,ks=fzK(.001),ka=fzK(.003),kr=fzK(.03);
   for(let i=0;i<n;i++){this.l.tick(p.rate);let m=sh===1?(this.l.ph<.5?1:-1):sh===2?this.l.tri():this.l.sin();this.v+=(m-this.v)*(sh===1?ks:1);m=this.v;
    let a,b;if(op){const t=(m+1)*.5;this.o+=(t-this.o)*(t>this.o?ka:kr);const g=1-d*Math.pow(this.o,.6);a=g;b=st?1-d*Math.pow(1-this.o,.6):g;}
    else{a=1-d*.5*(1-m);b=st?1-d*.5*(1+m):a;}L[i]=iL[i]*a;R[i]=iR[i]*b;}}}
});

/* ===== 리버브: FDN 홀·룸, Dattorro 플레이트, 스프링, 시머 =====
 verb 모드: alg 0 = FDN(8줄), alg 1 = Dattorro 플레이트. 출력은 젖은 소리만 (섞기는 fx.js makeFx가 한다)
 spring 모드: 분산 전역통과 사슬 스프링 */
/* 쇼트로더 전역통과 확산기 */
class FzAP{constructor(n){this.d=new FzD(n);}run(x,len,g){const z=this.d.her(len);const w=x-g*z;this.d.push(w);return z+g*w;}}
/* 2그레인 피치 시프터 (시머용, 모노). 지연 두 개를 반 주기 어긋나게 읽고 사인 창으로 섞는다 */
class FzPS{constructor(){this.d=new FzD(SR*.25|0);this.ph=0;}run(x,ratio,W){this.d.push(x);this.ph+=(1-ratio)/W;this.ph-=Math.floor(this.ph);const p1=this.ph,p2=(p1+.5)%1;
 return this.d.lin(p1*W+2)*sn(p1*.5)+this.d.lin(p2*W+2)*sn(p2*.5);}}
/* FDN 지연 길이(ms, size=1 기준). 서로 공약수가 적도록 고른 값 */
const FZ_FDN=[37.3,42.7,49.1,53.9,61.7,67.3,73.9,81.1];
const FZ_DIL=[4.77,3.59,12.73,9.31],FZ_DIR=[5.13,3.87,11.91,8.79];
const FZ_ERL=[7.1,11.9,17.3,23.1,29.7,37.3],FZ_ERR=[8.3,13.1,19.7,25.3,31.1,41.9];
/* Dattorro 표(29761 Hz 기준 샘플). J. Dattorro, "Effect Design Part 1: Reverberator and Other Filters", JAES 45(9), 1997 */
const FZ_DT={id:[142,107,379,277],tl:[672,4453,1800,3720],tr:[908,4217,2656,3163],
 oL:[[4,266,1],[4,2974,1],[5,1913,-1],[6,1996,1],[1,1990,-1],[2,187,-1],[3,1066,-1]],/* [버퍼, 위치, 부호] 버퍼 번호: 1 L지연4453, 2 L전역1800, 3 L지연3720, 4 R지연4217, 5 R전역2656, 6 R지연3163 */
 oR:[[1,353,1],[1,3627,1],[2,1228,-1],[3,2673,1],[4,2111,-1],[5,335,-1],[6,121,-1]]};
Object.assign(FXM,{
 verb:class{constructor(){this.p={alg:0,size:.6,decay:2.5,damp:.35,pre:.01,diff:.7,mod:.2,er:.2,lo:1,wid:1,freeze:0,shim:0,lite:0,hc:20000,lc:20,mix:1};
   this.pdL=new FzD(SR*.32|0);this.pdR=new FzD(SR*.32|0);this.mx=SR/1000*1.75;
   this.fdn=FZ_FDN.map(ms=>new FzD(Math.ceil(ms*this.mx)+64));this.o=new Float64Array(8);this.y=new Float64Array(8);this.ab=new Float64Array(8);this.lw=new Float64Array(8);
   this.lfo=FZ_FDN.map((_,i)=>new FzLFO(i/8));this.lr=FZ_FDN.map((_,i)=>.21+i*.093);
   this.dl=FZ_DIL.map(ms=>new FzAP(Math.ceil(ms*SR/1000*1.4)+8));this.dr=FZ_DIR.map(ms=>new FzAP(Math.ceil(ms*SR/1000*1.4)+8));
   this.erl=new FzOP(),this.err=new FzOP();this.hl=new FzSVF();this.hr=new FzSVF();this.cl_=new FzOP();this.cr_=new FzOP();this.ps=new FzPS();this.shf=new FzOP();this.shv=0;this.pl=null;this.c=0;}
  /* Dattorro 플레이트 구조는 처음 쓸 때 만든다 */
  mkPlate(){const r=SR/29761,R=r*1.6;const D=FZ_DT;this.pl={r,id:D.id.map(l=>new FzAP(Math.ceil(l*r)+8)),a1L:new FzAP(Math.ceil((672+40)*R)),d1L:new FzD(Math.ceil(4453*R)+8),a2L:new FzAP(Math.ceil(1800*R)+8),d2L:new FzD(Math.ceil(3720*R)+8),
   a1R:new FzAP(Math.ceil((908+40)*R)),d1R:new FzD(Math.ceil(4217*R)+8),a2R:new FzAP(Math.ceil(2656*R)+8),d2R:new FzD(Math.ceil(3163*R)+8),bw:0,dmL:0,dmR:0,fbL:0,fbR:0,lf:new FzLFO(0)};}
  run(iL,iR,L,R,n){const p=this.p;(p.alg|0)===1?this.plate(iL,iR,L,R,n):this.hall(iL,iR,L,R,n);this.post(L,R,n);}
  /* 공통 후처리: 시머 되먹임용 신호, 저역·고역 자르기, 폭 */
  post(L,R,n){const p=this.p,hc=p.hc<19000;if(hc){this.hl.set(p.hc,.707);this.hr.set(p.hc,.707);}const lc=p.lc>21;if(lc){this.cl_.set(p.lc);this.cr_.set(p.lc);}const wd=p.wid==null?1:p.wid;
   for(let i=0;i<n;i++){let a=L[i],b=R[i];if(hc){a=this.hl.run(a);b=this.hr.run(b);}if(lc){a=this.cl_.hp(a);b=this.cr_.hp(b);}const m=(a+b)*.5,s=(a-b)*.5*wd;L[i]=m+s;R[i]=m-s;}
   if(hc){this.hl.z();this.hr.z();}}
  /* FDN 홀: Jot & Chaigne, "Digital delay networks for designing artificial reverberators", AES 90th 1991
   - 아다마르 8x8 되먹임 행렬, 줄마다 느린 무작위 변조(Hermite 보간)
   - 줄마다 Jot 흡수 필터(1차 저역통과)로 대역별 잔향 시간: 중역 = decay, 고역 = decay*(1-0.94*damp), 저역 = decay*lo (250 Hz 1차 분할, 근사) */
  hall(iL,iR,L,R,n){const p=this.p,N=8,sc=.25+cl(p.size,0,1)*1.35,fr=p.freeze>0,dec=Math.max(.1,p.decay);const ln=[],gm=[],ga=[],gl=[];
   const hf=1-.94*cl(p.damp,0,.98),lo=cl(p.lo==null?1:p.lo,.1,3);
   for(let j=0;j<N;j++){ln[j]=FZ_FDN[j]*SR/1000*sc;const m=fr?1:fzT60(ln[j],dec),h=fr?1:fzT60(ln[j],dec*hf),l=fr?1:Math.min(.9999,fzT60(ln[j],dec*lo));gm[j]=m;ga[j]=(m-h)/(m+h);gl[j]=l/m-1;}
   if(!this.lk){this.lk=new FzOP().set(250);this.lks=new Float64Array(8);}const lkG=this.lk.G,LS=this.lks;
   const md=cl(p.mod,0,1)*14*SR/48000,dg=cl(p.diff==null?.7:p.diff,0,1)*.72,erg=cl(p.er,0,1)*.55,pre=Math.max(0,p.pre*SR),dsc=.4+.6*Math.sqrt(sc);const sh=cl(p.shim||0,0,1);this.erl.set(5500);this.err.set(5500);this.shf.set(7000);
   const O=this.o,Y=this.y,AB=this.ab,F=this.fdn;const DLn=FZ_DIL.map(v=>v*SR/1000*dsc),DRn=FZ_DIR.map(v=>v*SR/1000*dsc);
   for(let i=0;i<n;i++){const xl=fr?0:iL[i],xr=fr?0:iR[i];this.pdL.push(xl);this.pdR.push(xr);let ul=this.pdL.lin(pre),ur=this.pdR.lin(pre);
    if(sh>0){const s=this.shf.lp(this.ps.run(this.shv,2,.07*SR))*sh*.55;ul+=s;ur+=s;}
    for(let k=0;k<4;k++){const a=this.dl[k],b=this.dr[k];ul=a.run(ul,DLn[k],dg);ur=b.run(ur,DRn[k],dg);}
    if((i&7)===0||!this.mv){const mv=this.mv||(this.mv=new Float64Array(8));for(let j=0;j<N;j++){this.lfo[j].tick(this.lr[j]*8);mv[j]=md>0?(this.lfo[j].sin()*.7+this.lfo[j].rnd()*.3)*md:0;}}/* 느린 변조라 8표본마다 갱신 */
    for(let j=0;j<N;j++)O[j]=F[j].her(ln[j]+this.mv[j]+2);
    /* 아다마르 변환(고속), 1/sqrt(8) 정규화 */
    for(let j=0;j<N;j++)Y[j]=O[j];
    for(let h=1;h<N;h<<=1)for(let a=0;a<N;a+=h<<1)for(let b=a;b<a+h;b++){const u=Y[b],v=Y[b+h];Y[b]=u+v;Y[b+h]=u-v;}
    let ol=0,or=0;
    for(let j=0;j<N;j++){let y=Y[j]*.35355339;/* Jot 흡수 */AB[j]=gm[j]*(1-ga[j])*y+ga[j]*AB[j];y=AB[j];
     if(gl[j]!==0){const v=(y-LS[j])*lkG,lp=v+LS[j];LS[j]=lp+v;y+=gl[j]*lp;}
     F[j].push((j&1?ur:ul)+y+FZ_TINY);ol+=(j&2?-O[j]:O[j]);or+=(j&4?-O[j]:O[j])*((j&1)?1:-1);}
    let el=0,erv=0;if(erg>0){for(let q=0;q<6;q++){const gq=Math.pow(.82,q)*(q&1?-1:1);el+=this.pdL.lin(pre+FZ_ERL[q]*SR/1000*sc)*gq;erv+=this.pdR.lin(pre+FZ_ERR[q]*SR/1000*sc)*gq;}el=this.erl.lp(el)*erg;erv=this.err.lp(erv)*erg;}
    ol=ol*.15+el;or=or*.15+erv;this.shm(ol,or);L[i]=ol;R[i]=or;}
   fzZ(AB);fzZ(LS);}
  /* Dattorro 플레이트 (그림 1 그대로, 29761 Hz 표를 SR에 맞춰 늘림)
   decay 파라미터(초)는 한 바퀴(4번 감쇠 곱)를 기준으로 RT60에 맞춘 근사: g = 10^(-0.75*T/RT60) */
  plate(iL,iR,L,R,n){if(!this.pl)this.mkPlate();const P=this.pl,p=this.p,D=FZ_DT,fr=p.freeze>0;const sz=.55+cl(p.size,0,1)*1.05,r=P.r,R_=r*sz;
   const T=(672+4453+1800+3720+908+4217+2656+3163)*R_/SR;const dec=fr?1:Math.min(.9995,Math.pow(10,-.75*T/Math.max(.1,p.decay)));const dd2=cl(dec+.15,.25,.5);
   const dmp=fr?0:cl(p.damp,0,.95)*.85,bw=.9995-cl(p.damp,0,.95)*.25,dg=cl(p.diff==null?.7:p.diff,0,1);const ex=cl(p.mod,0,1)*16*R_,pre=Math.max(0,p.pre*SR);
   const tl=D.tl.map(x=>x*R_),tr=D.tr.map(x=>x*R_),oL=D.oL.map(q=>[q[0],q[1]*R_,q[2]]),oR=D.oR.map(q=>[q[0],q[1]*R_,q[2]]);const sh=cl(p.shim||0,0,1);this.shf.set(7000);
   const B=[null,P.d1L,P.a2L.d,P.d2L,P.d1R,P.a2R.d,P.d2R];const erg=cl(p.er,0,1)*.5;this.erl.set(6000);this.err.set(6000);
   for(let i=0;i<n;i++){const x=fr?0:(iL[i]+iR[i])*.5;this.pdL.push(x);let u=this.pdL.lin(pre);if(sh>0)u+=this.shf.lp(this.ps.run(this.shv,2,.07*SR))*sh*.5;
    P.bw+=bw*(u-P.bw);u=P.bw;
    u=P.id[0].run(u,D.id[0]*r,.75*dg);u=P.id[1].run(u,D.id[1]*r,.75*dg);u=P.id[2].run(u,D.id[2]*r,.625*dg);u=P.id[3].run(u,D.id[3]*r,.625*dg);
    P.lf.tick(1);const m1=ex*P.lf.sin(),m2=ex*sn(P.lf.ph+.25);
    /* 왼쪽 탱크 */
    let a=u+dec*P.fbR;a=P.a1L.run(a,tl[0]+ex+m1+2,-.7);P.d1L.push(a);a=P.d1L.her(tl[1]);P.dmL+=(1-dmp)*(a-P.dmL);a=P.dmL*dec;a=P.a2L.run(a,tl[2],dd2);P.d2L.push(a);
    /* 오른쪽 탱크 */
    let b=u+dec*P.fbL;b=P.a1R.run(b,tr[0]+ex+m2+2,-.7);P.d1R.push(b);b=P.d1R.her(tr[1]);P.dmR+=(1-dmp)*(b-P.dmR);b=P.dmR*dec;b=P.a2R.run(b,tr[2],dd2);P.d2R.push(b);
    P.fbL=P.d2L.her(tl[3])+FZ_TINY;P.fbR=P.d2R.her(tr[3])+FZ_TINY;
    let ol=0,or=0;for(let k=0;k<7;k++){ol+=B[oL[k][0]].lin(oL[k][1])*oL[k][2];or+=B[oR[k][0]].lin(oR[k][1])*oR[k][2];}
    let el=0,erv=0;if(erg>0){for(let q=0;q<4;q++){const gq=Math.pow(.8,q)*(q&1?-1:1);el+=this.pdL.lin(pre+FZ_ERL[q]*SR/1000*sz)*gq;erv+=this.pdL.lin(pre+FZ_ERR[q]*SR/1000*sz)*gq;}el=this.erl.lp(el)*erg;erv=this.err.lp(erv)*erg;}
    ol=ol*.6+el;or=or*.6+erv;this.shm(ol,or);L[i]=ol;R[i]=or;}}
  /* 시머 되먹임 크기 자동 조절: 젖은 소리 rms가 커질수록 되먹임을 줄여 폭주를 막는다 */
  shm(a,b){const m=(a+b)*.5;this.sev=(this.sev||0)+(m*m-(this.sev||0))*.0005;this.shv=m/(1+this.sev*40);}},
 /* 스프링 리버브
  V. Välimäki, J. Parker, J. Abel, "Parametric spring reverberation effect", JAES 58(7/8), 2010
  J. Parker, "Efficient dispersion generation structures for spring reverb emulation", EURASIP JASP 2011
  - 늘인(stretched) 1차 전역통과 A(z)=(a+z^-K)/(1+a z^-K)를 60단 이어 fc(약 4.3 kHz) 아래에 처프를 만든다. K = SR/(2fc)
  - 그 사슬을 되먹임 고리 안에 두어 왕복할 때마다 더 퍼진다. 고리 안 저역통과로 fc 위 영상 성분 제거
  - 고역 처프(늘이지 않은 전역통과 사슬)를 따로 약하게 더한다
  - 스프링 2줄(L/R) 길이는 Accutronics 4형 탱크의 지연(수십 ms)을 참고한 근사값 */
 spring:class{constructor(){this.p={decay:2,tone:.5,drip:.5,dwell:.3,mix:1};const fc=4300;this.K=Math.max(2,Math.round(SR/(2*fc)));this.M=60;
   this.S=[0,1].map(c=>({X:new Float64Array(this.M*this.K),Y:new Float64Array(this.M*this.K),pt:0,dl:new FzD(SR*.1|0),T:(c?.0413:.0347)*SR,l1:new FzSVF(),l2:new FzSVF(),st:0,
    hx:new Float64Array(24),hy:new Float64Array(24),hd:new FzD(SR*.05|0),hs:0,lf:new FzLFO(c*.5)}));this.hp=new FzOP().set(180);this.ohl=new FzOP().set(90);this.ohr=new FzOP().set(90);this.pk=0;}
  run(iL,iR,L,R,n){const p=this.p,K=this.K,M=this.M,dr=cl(p.drip,0,1),a=.5+dr*.22,tn=cl(p.tone,0,1),dw=cl(p.dwell==null?.3:p.dwell,0,1);
   const gdc=K*(1-a)/(1+a)*M;const fl=2600+tn*2200;
   for(const s of this.S){const Le=2*s.T+gdc*1.2;s.g=Math.min(.995,fzT60(Le,Math.max(.2,p.decay)));s.l1.set(fl,.7071);s.l2.set(fl,.7071);s.hg=fzT60(s.T*.5+40,Math.max(.1,p.decay*.35));}
   const pre=1+dw*5,hl=.04+tn*.12;
   for(let i=0;i<n;i++){let x=this.hp.hp((iL[i]+iR[i])*.5);x=th(x*pre)/Math.sqrt(pre);/* dwell: 구동 코일 포화 */
    for(let c=0;c<2;c++){const s=this.S[c];let u=x+s.st*s.g;const X=s.X,Y=s.Y,pt=s.pt;
     for(let j=0,o=0;j<M;j++,o+=K){const q=o+pt;const y=a*u+X[q]-a*Y[q];X[q]=u;Y[q]=y;u=y;}
     s.pt=(pt+1)%K;s.lf.tick(.7+c*.23);s.dl.push(u);const md=s.lf.rnd()*1.5;const ot=s.dl.lin(s.T+md+2);let d=s.dl.lin(2*s.T+md+2);d=s.l2.run(s.l1.run(d));s.st=d+FZ_TINY;
     /* 고역 처프 */let h=x*hl+s.hs*s.hg;for(let j=0;j<24;j++){const y=-.6*h+s.hx[j]+.6*s.hy[j];s.hx[j]=h;s.hy[j]=y;h=y;}s.hd.push(h);s.hs=s.hd.lin(s.T*.5)+FZ_TINY;h=s.hd.lin(s.T*.25);
     const o=ot*.6+h*.5;if(c)R[i]=this.ohr.hp(o);else L[i]=this.ohl.hp(o);}}
   for(const s of this.S){s.l1.z();s.l2.z();}}}
});

/* 이펙트 모드 확인용: {t:'id'} 메시지에 실제로 돌고 있는 FXM 모드 이름을 돌려준다.
 FxP는 모르는 모드를 crush로 대신 돌리므로, 브라우저 검사에서 새 모드가 제대로 실렸는지 이것으로 본다 */
for(const k of Object.keys(FXM)){const C=FXM[k],om=C.prototype.msg;C.prototype.msg=function(m,port){if(m&&m.t==='id'){if(this.port)this.port.postMessage({t:'id',m:k});return;}if(om)return om.call(this,m,port);};}

/* ===================== 라인 입력 기타 앰프 (inp 엔진을 전용 엔진으로 바꿈) =====================
   앱은 모델 엔진이 'inp'일 때만 마이크·라인 입력을 이 노드에 연결하므로 엔진 이름은 그대로 두고 내용을 바꾼다.
   기준: D. Yeh, J. Abel, J. O. Smith, "Discretization of the '59 Fender Bassman tone stack"(DAFx-06, 톤 스택은 eng/fx_amp.js의 FzTS 재사용),
   J. Pakarinen, D. Yeh, "A Review of Digital Techniques for Modeling Vacuum-Tube Guitar Amplifiers"(CMJ 2009: 3극관 단의 비대칭 포화, 그리드 전류로
   결합 콘덴서가 충전되어 바이어스가 밀리는 블로킹 왜곡, 전원 새그, 푸시풀 파워앰프, 캐비닛 필터)
   사슬: 노이즈 게이트 → 입력 결합(고역 통과) → 3극관 단 N개(4배 오버샘플, 단마다 결합 고역 통과·밀러 저역 통과, 그리드 전류 바이어스 이동)
        → 톤 스택(bass, mid, treble) → 파워앰프(대칭 포화, 새그, 프레즌스) → 캐비닛 → 직류 차단
   소리가 입력에 따라 달라진다: 세게 치면 블로킹으로 잠깐 눌렸다가 돌아오고, 새그로 어택이 부드러워진다
   모델: clean(펜더식 2단), crunch(마샬식 3단), lead(하이게인 4단, 단 사이 고역 통과를 높여 저역을 조임), class a(NFB 없는 비대칭 파워앰프)
   근사: 3극관 정적 곡선(회로 방정식을 풀지 않음), 단별 이득·필터 값, 블로킹 시간 상수, 캐비닛(IR 대신 필터 세 개) */
function ampI(v){}
function ampR(v,p,k,S){const e=v.env.tick(k.ae);if(v.env.st===0){v.dead=true;return 0;}return 0;}
/* [단 이득 dB...], 바이어스, 단 사이 고역Hz, 저역Hz, 톤 스택, 파워 포화, 새그, 파워 비대칭, 프레즌스 기본 dB, 출력 맞춤 */
const AMPM=[[[18,12],.18,25,12000,'fender',.6,.2,0,2,1],[[22,18,6],.3,60,9000,'marshall',.9,.3,0,3,2.6],[[26,22,20,14],.35,130,7000,'marshall',1,.2,0,3,1.9],[[20,16],.25,40,11000,'fender',.8,.45,.25,5,.8]];/* 마지막 값: 모델 사이 음량 맞춤 */
/* 캐비닛: [저역 공진Hz, 이득dB, 고역 차단Hz, 중역 Hz, 이득dB] */
const AMPC=[[110,3,5200,2400,3],[95,4,4800,2000,2.5],[85,5,4200,1600,4],null];
const ampT=u=>u>=0?th(u*1.4)/1.4:th(u*.8)/.8;/* 3극관: 양의 쪽(그리드 전류)이 먼저 눌린다 */
HOOK.inp={prep(S,p,k){if(!S.amp)S.amp={os:new FzOS4(),ts:new FzTS(),ih:new FzOP(),dc:new FzOP().set(8),hp:[0,1,2,3].map(()=>new FzOP()),lp:[0,1,2,3].map(()=>new FzOP()),bs:[0,0,0,0],
  c1:new FzBQ(),c2:new FzBQ(),c3:new FzBQ(),pr:new FzBQ(),env:0,ge:0,gg:0,key:''};const A=S.amp;
 const mi=cl(p.amod|0,0,3),M=AMPM[mi];const key=[mi,p.bass,p.mid,p.treb,p.pres,p.cab].join('|');if(key===A.key)return;A.key=key;
 A.ih.set(30);for(let s=0;s<4;s++){A.hp[s].set(M[2]/4);A.lp[s].set(M[3]/4);}/* 4배 영역 */
 A.ts.set(M[4],cl((p.treb??5)/10,0,1),cl((p.mid??5)/10,0,1),cl((p.bass??5)/10,0,1));
 {const w=2*Math.PI*1000*ISR;const H=c=>{let re=0,im=0;for(let j=0;j<4;j++){re+=c[j]*Math.cos(-w*j);im+=c[j]*Math.sin(-w*j);}return Math.hypot(re,im);};A.mk=Math.min(8,H([1,A.ts.a[1],A.ts.a[2],A.ts.a[3]])/Math.max(1e-6,H(A.ts.b)));}
 A.pr.set('hs',3500,.7,M[8]+((p.pres??5)-5)*1.6);const C=AMPC[cl(p.cab|0,0,3)];A.cab=!!C;if(C){A.c1.set('peak',C[0],1.4,C[1]);A.c2.set('lp',C[2],.8);A.c3.set('peak',C[3],1,C[4]);}},
 post(S,p,k,L,R,n){const A=S.amp;if(!A)return;const M=AMPM[cl(p.amod|0,0,3)],N=M[0].length,b=M[1],ps=M[5],sg=M[6]*((p.sag??5)/5),asy=M[7];
  const g0=Math.pow(10,(cl(p.gain??.5,0,1)*24-6)/20),G=M[0].map(d=>Math.pow(10,d/20)),mv=Math.pow(10,(((p.mvol??5)/10)*18-6)/20);
  const gt=(p.gate||0)>0?Math.pow(10,(-80+(p.gate||0)*50)/20):0,ga=1-Math.exp(-1/(.002*SR)),gr=1-Math.exp(-1/(.08*SR));const bk=1-Math.exp(-1/(.03*4*SR));/* 블로킹 회복 30ms */
  const y=A.y||(A.y=new Float64Array(4));
  for(let i=0;i<n;i++){let x=(L[i]+R[i])*.7071;
   /* 게이트 */if(gt>0){const a=Math.abs(x);A.ge+=(a-A.ge)*(a>A.ge?ga:gr);const tg=A.ge>gt?1:A.ge>gt*.5?A.gg:0;A.gg+=(tg-A.gg)*(tg>A.gg?.01:.0005);x*=A.gg;}
   x=A.ih.hp(x)*g0;const u=A.os.up(x);
   for(let j=0;j<4;j++){let v=u[j];for(let s=0;s<N;s++){const bs=A.bs[s];let g=v*G[s]*.06+b+bs;/* 그리드 전류: 양의 그리드가 결합 콘덴서를 충전해 바이어스를 아래로 민다 */if(g>0)A.bs[s]-=g*.002;A.bs[s]*=1-bk;
     v=(ampT(g)-ampT(b))*1.2;v=A.lp[s].lp(A.hp[s].hp(v));}y[j]=v;}
   let o=A.os.dn(y[0],y[1],y[2],y[3]);o=A.ts.run(o)*A.mk;
   /* 파워앰프: 새그는 출력 엔벨로프가 커질수록 여유를 줄인다 */const hd=1/(1+sg*A.env);const pw=o*mv*(1+ps);o=(Math.tanh(pw/hd+asy*pw*pw*.2)*hd);A.env+=(Math.abs(o)-A.env)*(Math.abs(o)>A.env?.002:.0002);
   o=A.pr.run(o);if(A.cab)o=A.c2.run(A.c3.run(A.c1.run(o)));o=A.dc.hp(o)*.35*M[9];L[i]=o;R[i]=o;}
  A.os.z();A.c1.z();A.c2.z();A.c3.z();A.pr.z();}};
Object.assign(ENG,{inp:[ampI,ampR,null,null]});POLY.inp=1;

/* ---------------- Jupiter-8 (jp8) ----------------
   기준: Roland JUPITER-8 기술 사양(support.roland.com/hc/en-us/articles/201945109), Roland JUPITER-8 플러그아웃 사양(roland.com rc_jupiter-8),
         Wikipedia "Roland Jupiter-8"(IR3109 VCF, IR3R01 엔벨로프 칩, BA662 VCA, 비공진 HPF)
   - 보이스 8개, 보이스마다 VCO 2개
   - VCO-1: 삼각, 톱니, 펄스, 사각. 레인지 16' 8' 4' 2'. CROSS MOD: VCO-2 출력이 VCO-1 주파수(지수 CV)를 변조
   - VCO-2: 사인, 톱니, 펄스, 노이즈. 레인지 16'–2', 미세 조정 ±50센트, LOW FREQ 스위치, SYNC(VCO-2가 VCO-1에 맞춰 리셋)
   - VCO MODULATOR: LFO, ENV-1 양을 VCO-1 / 둘 다 / VCO-2에. PWM: ENV-1 / 수동 / LFO, 펄스 파형에만
   - SOURCE MIX: VCO-1과 VCO-2 사이 한 슬라이더. HPF: 비공진 1극
   - VCF: IR3109 4극 OTA, SLOPE -24dB(4단 출력) / -12dB(2단 출력), RES, ENV MOD(ENV-1 / ENV-2), LFO MOD, KEY FOLLOW
   - ENV-1, ENV-2: 어택 1ms–5s, 디케이 1ms–10s, 서스테인 0–100%, 릴리스 1ms–10s(Roland 사양). 하드웨어 RC 엔벨로프라 어택이 빠르다. KEY FOLLOW 스위치
   - LFO 하나(기기 공통): 0.05–40Hz, 딜레이 0–4s, 파형 삼각, 톱니, 사각, 랜덤. 딜레이는 보이스마다 노트를 누른 때부터 센다
   - 할당: POLY, SOLO, UNISON(8보이스 16발진기를 한 음에)
   - 근사: VCO MOD 최대 깊이(LFO ±1옥타브, ENV-1 +5옥타브), CROSS MOD 최대 ±3옥타브, LOW FREQ 모드의 주파수(9옥타브 아래),
     HPF 범위(8Hz–4kHz), VCF 범위(10Hz–20kHz)와 ENV MOD 최대(10옥타브), -12dB 모드의 공진 되먹임(4단에서 그대로 받는다고 둠),
     엔벨로프 키 팔로 양(한 옥타브 위에서 시간 0.7배), 유니즌 디튠(±6센트), LFO 딜레이 모양(앞 절반 대기, 뒤 절반 서서히) */
const JPR=[-12,0,12,24];
function jpI(v,p,S){v.S=S;v.e1=new AEnv();v.e2=new AEnv();v.e1.on();v.e2.on();v.t=0;v.kn=-1;
 const N=(p.asg|0)===2?8:1;v.u=[];for(let i=0;i<N;i++)v.u.push({o1:new AnaOsc(),o2:new AnaOsc(),f:new AnaLad(),hx:0,hy:0,y2:0,dc:N>1?(i/(N-1)*2-1)*6:0,dr:{}});}
function jpRT(v){v.e1.on();v.e2.on();v.t=0;}
function jpRel(v){v.e1.off();v.e2.off();}
function jpR(v,p,k,S){glide(v,p,k);v.t++;const n=v.cn;
 if(v.kn!==n){v.kn=n;v.k1=(p.kf1|0)?anaKf(1,n,.5):1;v.k2=(p.kf2|0)?anaKf(1,n,.5):1;}
 const e1=v.e1.tick(k.jpA1*v.k1,k.jpD1*v.k1,(p.s1??10)/10,k.jpR1*v.k1),e2=v.e2.tick(k.jpA2*v.k2,k.jpD2*v.k2,(p.s2??10)/10,k.jpR2*v.k2);
 if(v.e2.st===0){v.dead=true;return 0;}
 const T=k.jpDl;const dly=T<=0?1:cl((v.t*ISR-T*.5)/(T*.5),0,1);const lfo=S.jpl*dly;const ee=(p.pol|0)?-e1:e1;
 const vm=lfo*(p.vml||0)/10+ee*(p.vme||0)/10*5,vd=p.vmd|0,m1=vd<=1?vm:0,m2=vd>=1?vm:0;
 const ps=p.pws|0,pw=.5-(p.pwa||0)/10*.45*(ps===0?Math.abs(e1):ps===1?1:.5+.5*lfo);
 const w1=p.w1|0,w2=p.w2|0,W1=[2,0,1,1][w1],W2=[3,0,1,0][w2],pw1=w1===3?.5:pw;const xm=(p.xm||0)/10*3,mix=(p.mix??0)/10,sy=(p.syn|0)===1&&w2!==3,low=(p.lf2|0)===1;
 const base=n+(p.tune||0)+S.bend;const fe=(p.ens|0)?e2:ee;
 const lc=(p.cut??5)*1.0966+fe*(p.env||0)+lfo*(p.flfo||0)*.3+(n-60)/12*(p.kyb||0)/10;const r=(p.res||0)/10*1.04,tap=(p.slp|0)===1?4:2;
 let out=0;const N=v.u.length;
 for(let i=0;i<N;i++){const u=v.u[i];const dr=anaDrift(u.dr,3)+u.dc;
  const d1=Math.min(.45,mtof(base+JPR[p.rg1??1]+m1*12+xm*u.y2*12+dr*.01)*ISR);const o1=u.o1.run(d1,W1,pw1,-1);
  let f2=mtof(base+JPR[p.rg2??1]+(p.f2||0)/100+m2*12-dr*.01);if(low)f2/=512;const d2=Math.min(.45,f2*ISR);
  const o2=w2===3?(Math.random()*2-1)*.7:u.o2.run(d2,W2,pw,sy?u.o1.wd:-1);u.y2=o2;
  let x=p._mute?0:o1*(1-mix)+o2*mix;u.hy=k.jpH*(u.hy+x-u.hx);u.hx=x;x=u.hy;
  out+=u.f.run(x*.5+tiny(),10*Math.pow(2,lc),r,1,tap);}
 const amp=e2*(p.lvl??8)/10*cl(1+lfo*(p.vlfo||0)/10*.5,0,2);
 return out*amp*(N>1?1.1/Math.sqrt(N):.8);}
Object.assign(ENG,{jp8:[jpI,jpR,jpRel,jpRT]});POLY.jp8=8;
HOOK.jp8={prep(S,p,k,n){p.mode=(p.asg|0)===0?0:1;/* SOLO·UNISON은 단음(재트리거) */
  k.jpA1=kn(p.a1??0,.001,5);k.jpD1=kn(p.d1??5,.001,10);k.jpR1=kn(p.r1??3,.001,10);k.jpA2=kn(p.a2??0,.001,5);k.jpD2=kn(p.d2??5,.001,10);k.jpR2=kn(p.r2??3,.001,10);
  k.jpLr=kn(p.lfr??5,.05,40);k.jpDl=(p.lfd||0)/10*4;k.jpH=Math.exp(-2*Math.PI*kn(p.hpf||0,8,4000)*ISR);},
 lfo(S,p,k){S.jpph=(S.jpph||0)+k.jpLr*ISR;if(S.jpph>=1){S.jpph-=1;S.jpsh=Math.random()*2-1;}const ph=S.jpph,w=p.lfw|0;
  S.jpl=w===0?1-4*Math.abs(ph-.5):w===1?2*ph-1:w===2?(ph<.5?1:-1):(S.jpsh||0);}};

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

/* ===================== Korg M1 워크스테이션 (km1): AI(Advanced Integrated) 합성 =====================
   기준: Korg M1 Owner's Manual / Reference Guide(프로그램 파라미터 구조)
   - 프로그램: OSC 모드(SINGLE: 발진기 1개, DOUBLE: 2개, DRUM KIT: 키마다 드럼 소리), 발진기마다 멀티사운드(PCM) 선택, 옥타브(16'·8'·4'),
     OSC2 인터벌(반음)과 디튠(센트), 두 발진기 레벨
   - 피치 EG: 시작 레벨, 어택 시간(시작 레벨에서 원래 음높이로)
   - VDF(디지털 저역 통과, 공진 없음): 컷오프 0–99, EG 강도, 키보드 트래킹, 벨로시티 감도, VDF EG
   - VDA: VDA EG와 벨로시티 감도. EG 모양: 0 → 어택 레벨(AT) → 브레이크 포인트(DT) → 서스테인 레벨(ST, 슬로프) → 릴리스(RT)
   - MG(LFO): 파형, 속도, 지연, 피치·VDF 강도
   - 이펙트 프로세서 2대(직렬): 리버브·초기 반사·딜레이·코러스·앙상블·플랜저·익사이터·오버드라이브 계열, 밸런스(원음/효과)
   - 동시 발음 16 (DOUBLE은 실기에서 8)
   근사: ROM 멀티사운드는 합성 소스(eng/_rom.js, GM 소스 재사용), EG·컷오프 눈금, VDF 기울기(2극), VDF EG를 4개 값으로 줄임,
        이펙트 33종 가운데 11종만, 알고리즘 수치 */
const M1MS=[['piano',0,0],['e.piano 1',4,0],['e.piano 2',5,0],['clav',7,0],['organ 1',16,0],['organ 2',17,0],['pipe organ',19,0],['strings',48,0],['pizzicato',45,0],['brass',61,0],
 ['trumpet',56,0],['flute',73,0],['pan flute',75,0],['choir',52,0],['voice',53,0],['slap bass',36,0],['fretless',35,0],['pick bass',34,0],['syn bass',38,0],['guitar',25,0],
 ['koto',107,0],['kalimba',108,0],['marimba',12,0],['vibe',11,0],['bell',14,0],['glass',98,2],['digi pad',88,0],['saw',81,0],['square',80,0],['pulse',91,0],['sine',79,0],['noise',122,0],['orch hit',55,0],['fx bell',112,0]];
/* 소스만 빌린다: 엔벨로프·필터는 VDF·VDA가 맡으므로 TVA는 열어 두고(서스테인 1) 원래 샘플의 자연 감쇠(모달 부분음)는 남긴다 */
/* scv.js(GMI)가 이 파일보다 뒤에 읽히므로 처음 쓸 때 만든다 */let M1S_=null;const m1Src=()=>M1S_||(M1S_=M1MS.map(([nm,gi,pi])=>{const I=GMI[gi];const P=I.p[Math.min(pi,I.p.length-1)];return Object.assign({},P,{a:.0005,d:30,s:1,r:30,fc:20000,fe:0,lv:1,det:0,oct:0,tr:null});}));
const M1DK=[[36,35],[37,36],[38,37],[39,38],[40,40],[41,39],[42,42],[43,44],[44,46],[45,41],[46,45],[47,47],[48,48],[49,50],[50,49],[51,51],[52,56],[53,54],[54,75],[55,57],[56,64],[57,63],[58,69],[59,55]];/* 드럼 킷 모드: 건반 → GM 타악기(근사 배치) */
const m1T=v=>v<=0?0:.002*Math.pow(10000,cl(v,0,99)/99);/* 0–99 → 초 */
function m1Env(e,at,al,dt,bp,st,sl){e.st=0;e.v=0;e.c=[at,al,dt,bp,st,sl];e.t=0;e.fr=0;}
function m1EnvT(e,rel,rt){const c=e.c;if(rel){if(e.st<9){e.st=9;e.rk=Math.exp(-6.9/Math.max(1,rt*SR));}e.v*=e.rk;return e.v;}
 switch(e.st){case 0:e.v+=c[1]/Math.max(1,c[0]*SR);if(c[0]<=0||e.v>=c[1]){e.v=c[1];e.st=1;e.fr=e.v;e.t=0;}break;
  case 1:{const T=c[2]*SR;e.t++;e.v=T<=0?c[3]:e.fr+(c[3]-e.fr)*Math.min(1,e.t/T);if(e.t>=T){e.st=2;e.fr=e.v;e.t=0;}break;}
  case 2:{const T=c[4]*SR;e.t++;e.v=T<=0?c[5]:e.fr+(c[5]-e.fr)*Math.min(1,e.t/T);if(e.t>=T){e.st=3;}break;}
  default:e.v=c[5];}return e.v;}
function km1I(v,p,S){const om=p.om|0;v.ps=[];v.dk=0;
 if(om===2){const m=M1DK.find(x=>x[0]===((v.n-36)%24+24)%24+36);const d=m&&GMDR[m[1]];if(!d){v.dead=true;return;}romVI(v,{p:d[1]},{n:v.n,ta:1,td:1,tr:1});v.dk=1;}
 else{const P=[];const add=(ms,oc,int,det,lv)=>{const SRC=m1Src(),s=SRC[cl(ms|0,0,SRC.length-1)];P.push(Object.assign({},s,{oct:(s.oct||0)+((oc??1)|0)-1/* 0 16', 1 8', 2 4' */,det:(s.det||0)+int*100+det,lv}));};
  const b=(p.obal??50)/100;add(p.ms1,p.oc1,0,0,om===1?1-b*.5:1);if(om===1)add(p.ms2,p.oc2,p.oint|0,p.odt||0,b);romVI(v,{p:P},{n:v.n,ta:1,td:1,tr:1});}
 /* VDA·VDF EG */const vv=v.vel;v.ae={};v.fe={};
 m1Env(v.ae,m1T(p.aat),(p.aal??99)/99,m1T(p.adt),(p.abp??90)/99,m1T(p.ast),(p.asl??80)/99);
 m1Env(v.fe,m1T(p.fat),1,m1T(p.fdt),((p.fsl??40)+99)/198,m1T(p.fdt)*1.5,(p.fsl??40)/99);
 v.va=1-(p.avv??30)/99*(1-vv);v.vf=new SVF();v.t=0;v.mgph=0;
 v.fc0=30*Math.pow(2,(p.vfc??60)/99*9.2)*Math.pow(2,((p.vfk??40)/99)*(v.n-60)/12)*Math.pow(2,(p.vfv??30)/99*2.5*(vv-.75));}
function km1R(v,p,k,S){glide(v,p,k);v.t++;const ts=v.t*ISR;
 const ae=m1EnvT(v.ae,v.rel,m1T(p.art??40)),fe=m1EnvT(v.fe,v.rel,m1T(p.frt??40));if(v.rel&&ae<1e-4){v.dead=true;return 0;}
 /* MG: 지연 뒤 서서히 */let mg=0;const md=(p.mgd??0)>0?m1T(p.mgd):0;if(ts>md){const f=.05*Math.pow(400,(p.mgf??50)/99);v.mgph+=f*ISR;v.mgph-=Math.floor(v.mgph);const w=p.mgw|0,ph=v.mgph;
  mg=(w===0?1-4*Math.abs(ph-.5):w===1?2*ph-1:w===2?(ph<.5?1:-1):Math.sin(2*Math.PI*ph))*Math.min(1,(ts-md)/.25);}
 const pe=(p.pes||0)/99*12*(p.pat>0?Math.exp(-ts/m1T(p.pat)):0);
 const pm=mg*((p.mgp||0)/99*1+S.mw*.6)+pe;
 let x=romVR(v,k,v.dk?0:S.bend,v.dk?0:pm,S);if(v.dead&&!v.rel){v.dead=false;}
 const fc=v.fc0*Math.pow(2,(p.vfe??50)/99*6*(fe-.5)+mg*(p.mgv||0)/99*2);if(fc<SR*.42){v.vf.run(x,gtan(fc),1.414);x=v.vf.lp;}
 return x*ae*v.va*.6;}
const M1FX=[null,[0,1,2.2,5500,20],[0,.5,1,7000,5],[0,.7,1.8,9000,0],[0,.25,.35,8000,0],[2,300,.35],[2,330,.45,1],[1,9,.5,2.2,.1],[1,14,.8,4,.2],[1,2,.2,1.6,.8],[3],[4]];
HOOK.km1={prep(S,p,k){if(!S.m1F)S.m1F=[new RomFx(),new RomFx()];[1,2].forEach(j=>{const F=S.m1F[j-1],t=p['e'+j+'t']|0;if(F.key===t)return;F.key=t;const d=M1FX[t];if(!d){F.kind=-1;return;}F.kind=d[0];
  if(d[0]===0)F.rv.set(d[1],d[2],d[3],d[4]);else if(d[0]===1)F.ch.set(d[1],d[2],d[3],d[4]);else if(d[0]===2)F.ch.set(d[1],0,0,d[2],d[3]);});},
 post(S,p,k,L,R,n){const F=S.m1F;if(!F)return;for(let j=0;j<2;j++){const f=F[j];if(f.kind<0)continue;const b=(p['e'+(j+1)+'l']??30)/100;
  for(let i=0;i<n;i++){const o=f.run(L[i],R[i]);if(f.kind>=3){L[i]+=o[0]*b;R[i]+=o[1]*b;}else{L[i]=L[i]*(1-b*.5)+o[0]*b;R[i]=R[i]*(1-b*.5)+o[1]*b;}}}}};
Object.assign(ENG,{km1:[km1I,km1R,null,null]});POLY.km1=16;

/* ===================== 확장 카플러스-스트롱 뜯는 현 (kps) =====================
   기준: D. Jaffe, J. O. Smith, "Extensions of the Karplus-Strong Plucked-String Algorithm", Computer Music Journal 7(2), 1983
   고리 = 지연선 z^-D → 조율 올패스 Hρ(1차 Thiran, 분수 지연) → 강성 올패스 Hs(1차 4단, 높은 부분음일수록 지연이 줄어 음이 늘어남)
         → 감쇠 필터 Hd(z) = (1-S) + S·z^-1 (S: 밝기, 0.5에서 가장 어둡고 짧음) → 고리 이득 ρ(감쇠 단축)
   - 들뜸: 한 주기 길이 잡음 → 뜯는 방향 저역 통과 Hp(z) = (1-p)/(1-p·z^-1) → 뜯는 위치 빗살 1 - z^{-βN}
   - 동적 레벨 저역 통과 HL: 세기 L이 작을수록 어둡고 작게, 출력 = L·L^(1/3)·x + (1-L)·HL(x) (논문의 식)
   - 조율: 고리 안 모든 필터의 기본음 위상 지연을 계산해서 빼고, 남는 분수를 Thiran 올패스로 맞춘다(강성을 올려도 기본음이 맞음)
   - 건반을 떼면 고리 이득을 release 시간에 맞춰 낮춘다(손으로 줄을 누름)
   - 몸통: 1극 저역 통과(이 앱의 다른 현 엔진과 같은 body 노브) */
const kpsTh=(a,w)=>w-2*Math.atan(a*Math.sin(w)/(1+a*Math.cos(w)));/* 1차 올패스 (a+z^-1)/(1+a·z^-1)의 위상(라디안) */
function kpsI(v,p,S){const f=mtof(v.n+(p.tune||0));const N=SR/f;const w=2*Math.PI*f*ISR;v.f=f;
 const Sd=.5*(1-cl(p.damp??.4,0,1));const dD=Math.atan2(Sd*Math.sin(w),(1-Sd)+Sd*Math.cos(w))/w;/* 감쇠 필터 지연 */
 let c=-.92*cl(p.stf||0,0,1),dS=c?4*kpsTh(c,w)/w:0;while(c&&dS>N*.4){c*=.85;dS=4*kpsTh(c,w)/w;}/* 강성 올패스 4단(높은 음에서는 고리 길이 안에 들도록 줄임) */
 let D=Math.floor(N-dD-dS-.5);if(D<2)D=2;const Df=N-dD-dS-D;v.ta=(1-Df)/(1+Df);v.c=c;v.Sd=Sd;
 const M=Math.max(2,Math.round(N));v.L=Math.max(D+2,M+2);v.b=new Float32Array(v.L);v.w=0;v.D=D;v.tx=0;v.ty=0;v.ap=new Float64Array(8);v.dx=0;v.hl=0;v.lpv=0;
 /* 들뜸 */const ex=new Float32Array(M);const pd=1-.95*cl(p.col??.5,0,1);let y=0;for(let i=0;i<M;i++){y=(1-pd)*(Math.random()*2-1)+pd*y;ex[i]=y;}
 const bN=Math.max(1,Math.round(N*cl(p.pos??.3,.02,1)*.5));let m=0;for(let i=0;i<M;i++){const x=ex[i]-(i>=bN?ex[i-bN]:0);v.b[(v.L-v.D+i)%v.L]=x;m=Math.max(m,Math.abs(x));}for(let i=0;i<v.L;i++)v.b[i]/=m||1;
 v.w=0;const Lv=1-cl(p.dyn??.5,0,1)*(1-v.vel);v.Lv=Lv;v.L0=Math.pow(Lv,1/3);v.RL=Math.exp(-2*Math.PI*Math.min(SR*.4,f*2)*ISR);
 v.rho=cl(p.fbk??.996,.5,.99995);v.rr=Math.pow(10,-3/(Math.max(.02,p.r??.35)*f));}
function kpsR(v,p,k,S){const e=v.env.tick(k.ae);if(v.env.st===0){v.dead=true;return 0;}
 let r=v.w-v.D;if(r<0)r+=v.L;let x=v.b[r];
 /* 조율 올패스 */let t=v.ta*x+v.tx-v.ta*v.ty;v.tx=x;v.ty=t;x=t;
 if(v.c){const A=v.ap,c=v.c;for(let m=0;m<8;m+=2){const o=c*x+A[m]-c*A[m+1];A[m]=x;A[m+1]=o;x=o;}}
 const y=(1-v.Sd)*x+v.Sd*v.dx;v.dx=x;const g=v.rel?Math.min(v.rho,v.rr):v.rho;v.b[v.w]=y*g;v.w=(v.w+1)%v.L;
 v.hl=(1-v.RL)*y+v.RL*v.hl;const o=v.Lv*v.L0*y+(1-v.Lv)*v.hl;
 v.lpv+=(o-v.lpv)*k.kpsB;if(Math.abs(y)<1e-5&&v.rel)v.dead=true;return v.lpv*e*.75;}
HOOK.kps={prep(S,p,k){k.kpsB=1-Math.exp(-2*Math.PI*(p.bod||8000)*ISR);}};
Object.assign(ENG,{kps:[kpsI,kpsR,null,null]});POLY.kps=12;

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

/* ---------------- Korg minilogue (mlg) ----------------
   기준: Korg minilogue 사용 설명서 E3(15–25쪽 파라미터, 34–37쪽 프로그램 편집. aadl.org/files/catalog_guides/minilogue_OM_E3.pdf)
   - 보이스 4개, 보이스마다 VCO 2개. WAVE 사각·삼각·톱니, OCTAVE 16'–2', PITCH ±1200센트, SHAPE 0–1023(사각은 듀티)
   - VCO 2 MODULATION: CROSS MOD DEPTH(VCO 1이 VCO 2의 음높이를 변조), PITCH EG INT ±4800센트(EG로 VCO 2만), SYNC(VCO 2를 VCO 1에 맞춤), RING(VCO 1이 VCO 2를 링 변조)
   - 믹서 VCO 1, VCO 2, 화이트 노이즈(0–1023)
   - 필터: 2-POLE(12dB/oct) / 4-POLE(24dB/oct), CUTOFF, RESONANCE, EG INT ±100%, KEY TRACK 0/50/100%, VELOCITY 0/50/100%
   - AMP EG, EG: 둘 다 ADSR(0–1023). AMP VELOCITY 0–127
   - LFO: 사각·삼각·톱니, RATE, INT, TARGET(CUTOFF / SHAPE / PITCH), EG MOD(OFF / RATE / INT)
   - 보이스 모드: POLY, DUO(2음 폴리, 음마다 2보이스 유니즌, 디튠 0–50센트), UNISON(4보이스 한 음, 디튠 0–50센트),
     MONO(VOICE MODE DEPTH 앞 절반에서 보이스 2·3이 1옥타브 아래, 뒤 절반에서 보이스 4가 2옥타브 아래로 들어옴), CHORD(14가지 화음)
   - 딜레이: HI PASS CUTOFF, TIME, FEEDBACK, 라우팅 BYPASS / PRE FILTER(하이패스는 딜레이 음에만) / POST FILTER(원음과 딜레이 모두)
   - 근사: 삼각·톱니의 SHAPE 모양(삼각은 웨이브폴더, 톱니는 같은 위상 펄스를 빼서 계단 모양으로 바꾼다고 둠), 사각 SHAPE 폭 범위(50%→5%),
     CROSS MOD를 지수 피치 변조(최대 ±3옥타브)로 둠, 필터를 래더 모델로 대신함(공진 최대에서도 계속 울지 않게 둠. 원본 minilogue 필터는 자기 발진하지 않는다는 사용자 보고를 따름),
     노브 0–1023의 시간·주파수 환산(엔벨로프 1ms–8s/10s, 컷오프 10Hz–20kHz, LFO 0.05–30Hz, 딜레이 10ms–1s), LFO 깊이(피치 ±1옥타브, 컷오프 ±4옥타브),
     VELOCITY 100% = ±2옥타브, 보이스 모드 DELAY·ARP·SIDE CHAIN과 POLY의 INVERT는 없음 */
const MLO=[-12,0,12,24];
const MLCH=[[0,7],[0,2,7],[0,3,7],[0,4,7],[0,5,7],[0,3,7,10],[0,4,7,10],[0,5,7,10],[0,4,7,11],[0,4,8],[0,3,6],[0,3,6,10],[0,3,7,11],[0,4,6,11]];
/* 보이스 모드에 따른 보이스 묶음: [반음 오프셋, 센트 디튠, 레벨 키] */
function mlStack(p){const vm=p.vm|0,d=(p.vmd||0)/1023;
 if(vm===1)return [[0,-d*25,1],[0,d*25,1]];
 if(vm===2)return [[0,-d*50,1],[0,-d*17,1],[0,d*17,1],[0,d*50,1]];
 if(vm===3)return [[0,0,1],[-12,0,cl(d*2,0,1)],[-12,0,cl(d*2,0,1)],[-24,0,cl(d*2-1,0,1)]];
 if(vm===4)return MLCH[Math.min(13,Math.floor(d*14))].map(s=>[s,0,1]);
 return [[0,0,1]];}
function mlI(v,p,S){v.S=S;v.ae=new AEnv();v.fe=new AEnv();v.ae.on();v.fe.on();v.vl=cl(v.vel,0,1);v.lp=(p.lks|0)?0:(S.mlph||0);
 v.u=mlStack(p).map(([s,c,g])=>({s,c,g,o1:new AnaOsc(),o2:new AnaOsc(),f:new AnaLad(),dr:{}}));}
function mlRT(v){v.ae.on();v.fe.on();v.vl=cl(v.vel,0,1);if((v.S.p.lks|0))v.lp=0;}
function mlRel(v){v.ae.off();v.fe.off();}
function mlR(v,p,k,S){glide(v,p,k);const n=v.cn;
 const ae=v.ae.tick(k.mlAa,k.mlAd,(p.as??1023)/1023,k.mlAr),fe=v.fe.tick(k.mlEa,k.mlEd,(p.es??512)/1023,k.mlEr);
 if(v.ae.st===0||(v.rel&&ae<1e-4)){v.dead=true;return 0;}
 /* LFO(보이스마다, EG MOD로 속도 또는 깊이를 EG가 바꾼다) */
 const em=p.lem|0;v.lp=(v.lp+k.mlLr*(em===1?1+fe*3:1)*ISR)%1;const lw=p.lw|0,a=v.lp;
 const lfo=(lw===0?(a<.5?1:-1):lw===1?1-4*Math.abs(a-.5):2*a-1)*(p.li||0)/1023*(em===2?fe:1);const lt=p.lt|0;
 const shp=x=>cl(x/1023+(lt===1?lfo*.5:0),0,1);const s1=shp(p.o1s||0),s2=shp(p.o2s||0);
 const w1=p.o1w|0,w2=p.o2w|0;
 const base=n+(p.tune||0)+S.bend+(lt===2?lfo*12:0);
 const kt=[0,.5,1][p.kt??2],vf=[0,.5,1][p.vf??0];
 const lc=Math.log2(10)+(p.cut??600)/1023*11+fe*(p.eg||0)/100*8+(lt===0?lfo*4:0)+(n-60)/12*kt+(v.vl-.5)*4*vf;
 const fc=Math.pow(2,lc),r=(p.res||0)/1023*.9,tap=(p.ft|0)===1?4:2,xm=(p.xm||0)/1023*3,pe=fe*(p.peg||0)/1200;
 let out=0;const N=v.u.length;
 for(let i=0;i<N;i++){const u=v.u[i];if(u.g<=0)continue;const dr=anaDrift(u.dr,2)+u.c;
  const d1=Math.min(.45,mtof(base+u.s+MLO[p.o1o??1]+(p.o1p||0)/100+dr*.01)*ISR);const o1=mlW(u.o1,d1,w1,s1,-1);
  const d2=Math.min(.45,mtof(base+u.s+MLO[p.o2o??1]+(p.o2p||0)/100+pe*12+xm*12*o1+dr*.01)*ISR);
  let o2=mlW(u.o2,d2,w2,s2,(p.syn|0)?u.o1.wd:-1);if((p.rng|0))o2*=o1;
  let x=o1*(p.m1??1023)/1023+o2*(p.m2||0)/1023+(Math.random()*2-1)*(p.nz||0)/1023*.6;if(p._mute)x=0;
  out+=u.f.run(x*.45+tiny(),fc,r,1,tap)*u.g;}
 const amp=ae*(1-(p.av||0)/127*(1-v.vl));return out*amp*(N>1?.8/Math.sqrt(N):.55);}
/* 파형과 SHAPE: 0 사각(듀티 50%→5%), 1 삼각(웨이브폴더), 2 톱니(같은 위상 펄스를 빼서 계단 톱니로) */
function mlW(o,dt,w,s,sd){if(w===0)return o.run(dt,1,.5-s*.45,sd);
 if(w===1){const t=o.run(dt,2,.5,sd);const g=1+s*3;let y=t*g;y=Math.asin(Math.sin(y*Math.PI/2))*2/Math.PI;return y;}
 if(!o.q)o.q=new AnaOsc(o.ph);const sw=o.run(dt,0,.5,sd),q=o.q.run(dt,1,.5,o.wd);return sw-s*.5*(q+1)+s*.5;}
Object.assign(ENG,{mlg:[mlI,mlR,mlRel,mlRT]});POLY.mlg=4;
HOOK.mlg={prep(S,p,k,n){const vm=p.vm|0;p.mode=vm===1?3:vm>=2?1:0;/* DUO = 2음, UNISON·MONO·CHORD = 단음 */
  const t=(x,lo,hi)=>kn((x||0)/102.3,lo,hi);k.mlAa=t(p.aa,.001,8);k.mlAd=t(p.ad??512,.001,10);k.mlAr=t(p.ar??300,.001,10);k.mlEa=t(p.ea,.001,8);k.mlEd=t(p.ed??512,.001,10);k.mlEr=t(p.er??300,.001,10);
  k.mlLr=t(p.lr??512,.05,30);S.mlph=((S.mlph||0)+k.mlLr*n*ISR)%1;
  k.mlDt=t(p.dt??500,.01,1);k.mlDf=(p.df||0)/1023*.95;k.mlDh=Math.exp(-2*Math.PI*t(p.dh,10,8000)*ISR);},
 post(S,p,k,L,R,n){const rt=p.dr|0;if(!S.mlb){S.mlb=new Float32Array(1<<16);S.mlw=0;}const M=(1<<16)-1,b=S.mlb;
  for(let i=0;i<n;i++){let x=hp1(S,'mldc',L[i]+R[i],8)*.7071;/* 출력 커플링, 모노 */
   if(rt){let r=S.mlw-k.mlDt*SR;if(r<0)r+=M+1;const i0=r|0,fr=r-i0;const d=b[i0&M]+(b[(i0+1)&M]-b[i0&M])*fr;
    /* 하이패스: PRE는 딜레이 음에만, POST는 원음과 딜레이 모두 */
    const h=y=>{const o=k.mlDh*((S.mlhy||0)+y-(S.mlhx||0));S.mlhx=y;S.mlhy=o;return o;};
    b[S.mlw]=th(x+d*k.mlDf);S.mlw=(S.mlw+1)&M;x=rt===1?x+h(d)*.7:h(x+d*.7);}
   L[i]=R[i]=x;}}};

/* ---------------- Mono/Poly (mpl) ----------------
   기준: Sound On Sound "Korg Mono/Poly" 회고 리뷰(soundonsound.com/reviews/korg-monopoly), Wikipedia "Korg Mono/Poly",
         Music Technology 1988 기사(muzines.co.uk/articles/playing-the-game/1137), gearspace 사용자 설명
   - VCO 4개가 VCF 하나, VCA 하나, EG 두 개(VCF용, VCA용)를 함께 쓰는 파라포닉 구조
   - VCO마다 옥타브, 파형(삼각, 톱니, 펄스, PWM), 레벨. VCO 2–4는 VCO 1에 대한 디튠. 펄스 폭과 PWM 깊이는 넷이 같이 쓴다(PWM은 MG2 삼각)
   - 키 할당: UNISON(MONO, 넷이 한 음), POLY(VCO 하나가 한 음, 1→2→3→4 차례로), UNISON/SHARE(1음이면 넷, 2음이면 둘씩, 3음이면 하나씩과 하나 쉼, 4음이면 하나씩)
   - 트리거: MULTIPLE(새 음마다 EG 재시작), SINGLE(모든 건반을 뗀 뒤에만). AUTO DAMP: 건반을 떼면 그 VCO만 바로 끈다
   - EFFECTS: SYNC(싱글: VCO 2·3·4가 VCO 1에 리셋, 더블: 2←1, 4←3), X-MOD(싱글: VCO 1이 2·3·4의 주파수를 변조, 더블: 1→2, 3→4), 둘 다 동시에 가능.
     FREQ MOD: VCF EG 또는 MG1으로 슬레이브 VCO들의 음높이를 움직인다
   - VCF: 4극 24dB/oct, 자기 발진, EG INT(정·역), KBD TRACK. 화이트 노이즈
   - 근사: 옥타브 스위치 범위(16'–2'), 디튠 범위(±50센트), MG1 파형(삼각, 올림 톱니, 내림 톱니, 사각)과 속도 범위(0.1–30Hz),
     MG2 속도 범위, X-MOD 최대 깊이(±4옥타브)와 FREQ MOD 최대(+4옥타브), VCF 칩(Polysix와 같은 SSM2044로 보고 래더 모델로 대신함)과 범위,
     EG 시간 범위(1ms–10s), 1음 SHARE에서 VCO 넷의 미세한 어긋남 없음(디튠 노브만) */
const MPO=[-12,0,12,24];
function mpI(v,p,S){v.S=S;v.o=[0,1,2,3].map(()=>new AnaOsc());v.f=new AnaLad();v.e1=new AEnv();v.e2=new AEnv();v.e1.on();v.e2.on();v.hs=null;v.y1=0;
 if(!S.mpN){S.mpN=[v.n,v.n,v.n,v.n];S.mpC=[v.n,v.n,v.n,v.n];S.mpG=[0,0,0,0];S.mpA=[0,0,0,0];S.mpRR=0;}}
function mpRT(v){v.e1.on();v.e2.on();}
function mpRel(v){v.e1.off();v.e2.off();}
/* 건반 목록(S.held)이 바뀌면 VCO마다 음을 다시 정한다 */
function mpAssign(v,p,S){const H=S.held,N=S.mpN,G=S.mpG,md=p.asg|0;v.hs=H;
 if(md===0){if(H.length){const n=H[H.length-1];for(let i=0;i<4;i++){N[i]=n;G[i]=1;}}else for(let i=0;i<4;i++)G[i]=0;}
 else if(md===2){const h=H.slice(-4),c=h.length;if(c){const m=c===1?[0,0,0,0]:c===2?[0,0,1,1]:c===3?[0,1,2,-1]:[0,1,2,3];for(let i=0;i<4;i++){if(m[i]<0)G[i]=0;else{N[i]=h[m[i]];G[i]=1;}}}else for(let i=0;i<4;i++)G[i]=0;}
 else{/* POLY: 놓은 건반의 VCO는 게이트만 내리고, 새 건반은 차례로 다음 VCO에 */
  for(let i=0;i<4;i++)if(G[i]&&!H.includes(N[i]))G[i]=0;
  for(const n of H.slice(-4)){let on=false;for(let i=0;i<4;i++)if(G[i]&&N[i]===n)on=true;if(on)continue;
   let j=-1;for(let t=0;t<4;t++){const c=(S.mpRR+t)&3;if(!G[c]){j=c;break;}}if(j<0)j=S.mpRR&3;N[j]=n;G[j]=1;S.mpRR=(j+1)&3;}}}
function mpR(v,p,k,S){if(v.hs!==S.held)mpAssign(v,p,S);v.cn=S.mpN[0];
 const e1=v.e1.tick(k.mpA1,k.mpD1,(p.s1??5)/10,k.mpR1),e2=v.e2.tick(k.mpA2,k.mpD2,(p.s2??8)/10,k.mpR2);if(v.e2.st===0){v.dead=true;return 0;}
 const C=S.mpC,N=S.mpN,A=S.mpA,G=S.mpG;const dmp=(p.damp|0)===1||(p.asg|0)!==1;/* POLY가 아니면 쉬는 VCO는 곧바로 끈다 */
 const pw=.5-(p.pw||0)/10*.45,pwm=cl(pw-(p.pwm||0)/10*.4*(.5+.5*S.mpm2),.02,.98);
 const mg1=S.mpm1;const efm=(p.efm||0)/10*4*((p.efs|0)?mg1:e1);const dbl=(p.dbl|0)===1,xm=(p.xmd|0)?(p.xm||0)/10*4:0,sy=(p.syn|0)===1;
 const pm=mg1*(p.mgp||0)/10+(S.bend+(p.tune||0))/12;let mix=0;const W=[2,0,1,1];
 for(let i=0;i<4;i++){C[i]+=(N[i]-C[i])*k.gc;A[i]+=((dmp?G[i]:1)-A[i])*.01;}
 for(let i=0;i<4;i++){const w=p['w'+(i+1)]|0;const slave=dbl?(i&1)===1:i>0,src=dbl?(i&2):0;/* 슬레이브와 그 주인(싱글: VCO 1, 더블: 1→2, 3→4) */
  let oc=(C[i]+MPO[p['o'+(i+1)]??1]-69)/12+(i?(p['dt'+(i+1)]||0)/1200:0)+pm;if(slave)oc+=efm+xm*v.o[src].y;
  const dt=Math.min(.45,440*Math.pow(2,oc)*ISR);
  const y=v.o[i].run(dt,W[w],w===3?pwm:w===2?pw:.5,sy&&slave?v.o[src].wd:-1);v.o[i].y=y;mix+=y*(p['l'+(i+1)]??(i?0:10))/10*A[i];}
 mix=mix*.35+(Math.random()*2-1)*(p.nz||0)/10*.9;if(p._mute)mix=0;
 const lc=Math.log2(10)+(p.cut??5)*1.0966+e1*(p.eg||0)*.8+mg1*(p.mgc||0)*.3+(N[0]-60)/12*(p.kbd??5)/10;
 const y=v.f.run(mix+tiny(),Math.pow(2,lc),(p.res||0)/10*1.04,1,4);return y*e2*.8;}
Object.assign(ENG,{mpl:[mpI,mpR,mpRel,mpRT]});POLY.mpl=1;
HOOK.mpl={prep(S,p,k,n){p.mode=(p.trg|0)===1?1:2;/* MULTIPLE = 재트리거, SINGLE = 레가토 */
  k.mpA1=kn(p.a1??0,.001,10);k.mpD1=kn(p.d1??5,.001,10);k.mpR1=kn(p.r1??3,.001,10);k.mpA2=kn(p.a2??0,.001,10);k.mpD2=kn(p.d2??5,.001,10);k.mpR2=kn(p.r2??3,.001,10);
  k.mpM1=kn(p.mg1??5,.1,30);k.mpM2=kn(p.mg2??5,.1,30);},
 lfo(S,p,k){S.mpp1=((S.mpp1||0)+k.mpM1*ISR)%1;S.mpp2=((S.mpp2||0)+k.mpM2*ISR)%1;const a=S.mpp1,w=p.mgw|0;
  S.mpm1=w===0?1-4*Math.abs(a-.5):w===1?2*a-1:w===2?1-2*a:(a<.5?1:-1);S.mpm2=1-4*Math.abs(S.mpp2-.5);},
 post(S,p,k,L,R,n){for(let i=0;i<n;i++){const x=hp1(S,'mpdc',L[i],8);L[i]=R[i]=x;}}};

/* ---------------- Massive 스타일 (msv) ----------------
   기준: Native Instruments Massive 사용 설명서 "Oscillator Section", "Filter Section", "Routing", "Insert FX", "Voicing" 장
   - 웨이브테이블 발진기 3개: PITCH, WT-POSITION, INTENSITY와 그 모드(Spectrum = 높은 배음을 줄임(낮추면 사인에 가까움), Bend = 표 읽는 속도를 바꿔
     양 끝을 누르고 가운데를 늘이거나 반대로, Bend+·Bend- = 한쪽만, Formant = 음높이는 두고 포먼트만 옮김), AMP, F1–F2 라우팅 페이더
   - 모듈레이션 발진기: 사인 하나, PITCH(건반 추적). 발진기마다 RING(링 모듈레이션), PHASE(위상 변조, FM처럼), POSITION(WT 위치를 오디오 속도로), FILTER FM
   - 노이즈(COLOR, AMP, F1–F2 라우팅), 피드백(필터 뒤 신호를 필터 입력으로, AMP, F1–F2 라우팅)
   - 필터 2개: 직렬–병렬 페이더(SER/PAR), MIX(F1 ↔ F2). 종류 Lowpass 2·4, Bandpass, Highpass 2·4, Bandreject, Allpass, Acid, Daft, Scream, Double Notch, Comb
   - 인서트 FX 2개(필터 앞, 필터 뒤): Classic Tube, Sine Shaper, Bitcrusher, Sample & Hold, Clipper, Ring Mod
   - 보이싱: 유니슨 보이스, 피치 퍼짐, WT 위치 퍼짐, 팬 퍼짐
   근사
   - 원래 웨이브테이블(약 85종) 대신 앱 표 18종. Spectrum은 밉맵 단 사이를 섞어 배음 수를 줄이는 방식, Bend·Formant 곡선 모양
   - 유니슨은 발진기만 겹치고 필터·엔벨로프는 보이스 하나(실기는 보이스 전체를 복제). 엔벨로프 4개 대신 2개(진폭, 변조), LFO 1개 + 고정 목적지
   - 피드백 소스는 필터 뒤 고정, 인서트 위치 고정, 노이즈는 표가 아니라 색을 바꾼 백색 잡음. 필터 회로는 공용 부품 */
/* 스펙트럼 모드: 배음 상한 h(1–128) → 밉맵 단(0 = 128, 5 = 4, 6 = 사인) */
function mvRd(T,W,ph,lf){const l0=lf|0,u=lf-l0;if(l0>=6)return sn(ph);const a=wtcRd(T[l0],W,ph);if(u<=0)return a;const b=l0+1>=6?sn(ph):wtcRd(T[l0+1],W,ph);return a+(b-a)*u;}
function mvPh(m,I,ph){if(m===1||m===2||m===3){const b=m===1?(I-.5)*2:m===2?I:-I;const x=2*ph-1,e=b>=0?1/(1+3*b):1-3*b;return .5+.5*(x<0?-1:1)*Math.pow(x<0?-x:x,e);}
 if(m===4){const q=ph*Math.pow(2,I*3);return q-Math.floor(q);}return ph;}
/* 발진기 하나: X = {P 위상, W 프레임(유니슨별)}, 반환 가운데, Q.s 옆 */
function mvOsc(X,n,f,T,Lmin,m,I,pos,usp,mo,mm,k,Q){const d=f*ISR;let M=0,Sd=0;
 /* 스펙트럼: Intensity가 배음 수를 정한다(1이면 원래대로) */
 let lf=Lmin;if(m===0){const H=1+I*I*127;lf=Math.max(Lmin,Math.log2(128/H));}else if(m===4)lf=Math.max(Lmin,Math.min(5,Lmin+I*3));else if(m>0)lf=Math.max(Lmin,Math.min(5,wtcL(f,1+3*Math.abs(m===1?(I-.5)*2:I))));
 const pm=mm===2?k.mvPh*mo:0,pp=mm===3?k.mvPo*mo*.5:0,rg=mm===1?k.mvRm:0;
 for(let j=0;j<n;j++){let ph=X.P[j]+d*k.mvR[j];if(ph>=1)ph-=1;X.P[j]=ph;const W=X.W[usp>0?j:0];if(j===0||usp>0)wtcPos(W,pos+pp+usp*k.mvU[j]*.5);
  let q=ph+pm;q-=Math.floor(q);if(m>0)q=mvPh(m,I,q);let y=mvRd(T,W,q,lf);if(m===4)y*=.5-.5*Math.cos(2*Math.PI*ph);
  if(rg>0)y*=1-rg+rg*mo;y*=k.mvG[j];M+=y;Sd+=y*k.mvU[j];}
 Q.s=Sd;return M;}
const MVFM=[[0,0],[1,0],[2,0],[1,.5],[1,1],[2,1],[3,0],[13,0],[15,0],[7,2],[17,0],[14,0],[9,0]];
function mvIns(v,i,t,a,x,mo){switch(t){
 case 1:{const g=1+a*8;return th(x*g+a*.2)/Math.sqrt(g)-th(a*.2)/Math.sqrt(g);}/* classic tube: 비대칭 포화 */
 case 2:{const g=1+a*5;return Math.sin(cl(x*g,-8,8)*Math.PI/2)*.7;}/* sine shaper */
 case 3:{const b=Math.pow(2,15-a*13);return Math.round(x*b)/b;}
 case 4:{const N=1+a*a*60;if(++v.shc[i]>=N){v.shc[i]=0;v.shv[i]=x;}return v.shv[i];}
 case 5:{const c=1-a*.85;return (x>c?c:x<-c?-c:x)/Math.sqrt(c);}
 case 6:return x*(1-a+a*mo);
 default:return x;}}
function mvX(){return{P:wtcU(8,null),W:Array.from({length:8},()=>({o0:0,o1:0,u:0}))};}
function mvI(v,p,S){v.S=S;v.X=[mvX(),mvX(),mvX()];v.mp=0;v.Q={s:0};v.F1=new WtcF();v.F2=new WtcF();v.fb1=0;v.fb2=0;v.sl=0;v.nz=0;v.nl=0;v.shc=[0,0,0];v.shv=[0,0,0];
 v.e1=new WEnv();v.e2=new WEnv();v.e1.on(1);v.e2.on(1);}
function mvRT(v){v.e1.on(0);v.e2.on(0);}
function mvRel(v){v.e1.off();v.e2.off();}
const MVK=['a','b','c'].map(K=>({lv:'lv'+K,oc:'oc'+K,w:'w'+K,wm:'wm'+K,ww:'ww'+K,p:'p'+K,rt:'rt'+K,mm:'mm'+K}));
function mvR(v,p,k,S){glide(v,p,k);
 const ae=v.e1.tick(k.mvE1);if(v.e1.st===0){v.dead=true;return 0;}const e2=v.e2.tick(k.mvE2);
 const L1=S.lfo;const nb=v.cn+(p.tune||0)+S.bend+L1*(p.vib||0)*2;
 /* 모듈레이션 발진기(사인) */
 v.mp+=mtof(nb+(p.mop||0))*ISR;if(v.mp>=1)v.mp-=1;const mo=sn(v.mp);
 const Q=v.Q;let i1=0,i2=0,sd=0;const pm=e2*(p.pea||0)+L1*(p.lpa||0);
 for(let o=0;o<3;o++){const K=MVK[o],lv=p[K.lv]??(o?0:.8);if(lv<=0)continue;const f=mtof(nb+(p[K.oc]||0));const T=wtcT(p[K.w]);
  const y=mvOsc(v.X[o],k.mvN,f,T,wtcL(f*k.mvXr),p[K.wm]|0,cl(p[K.ww]??1,0,1),(p[K.p]??.5)+pm,p.usp||0,mo,p[K.mm]|0,k,Q)*lv;const rt=p[K.rt]||0;
  i1+=y*(1-rt);i2+=y*rt;sd+=Q.s*lv;}
 if((p.nz||0)>0){const w=Math.random()*2-1,c=p.nzc??.5;v.nz+=(w-v.nz)*(.03+.97*c);v.nl+=(v.nz-v.nl)*.02;const y=(c<.5?v.nz:v.nz-v.nl*(c-.5)*1.6)*p.nz*.6,rt=p.nzr||0;i1+=y*(1-rt);i2+=y*rt;}
 /* 피드백(필터 뒤, 1표본 늦게) */
 if((p.fbk||0)>0){const fb=th((v.fb1+v.fb2)*p.fbk*1.5),rt=p.fbr||0;i1+=fb*(1-rt);i2+=fb*rt;}
 if((p.i1t|0)>0){i1=mvIns(v,0,p.i1t|0,p.i1a??.5,i1,mo);i2=mvIns(v,2,p.i1t|0,p.i1a??.5,i2,mo);}
 const kt=(p.kt??.5)*(v.cn-60)/12,ff=(p.mff||0)*mo*2,ev=e2*(p.fe||0)*7+L1*(p.lcut||0)*3+kt+(v.vel-.7)*(p.vc||0)*4+S.mw*2;
 const M1=MVFM[p.f1t|0]||MVFM[2],M2=MVFM[p.f2t|0]||MVFM[0];
 const y1=v.F1.run(i1+tiny(),M1[0],(p.cut??900)*Math.pow(2,ev+ff),p.res??.35,M1[1],M1[0]===7?1:0);
 const sp=p.fsp??1;/* 0 = 직렬(F1 → F2), 1 = 병렬 */
 const y2=v.F2.run(i2+y1*(1-sp)+tiny(),M2[0],(p.cut2??3000)*Math.pow(2,ev),p.res2??.2,M2[1],M2[0]===7?1:0);
 const mx=p.fmx||0;let y=y1*(1-mx)+y2*mx;v.fb1=y1;v.fb2=y2;
 if((p.i2t|0)>0)y=mvIns(v,1,p.i2t|0,p.i2a??.5,y,mo);
 const fc=(p.cut??900)*Math.pow(2,ev),a=1-Math.exp(-2*Math.PI*Math.min(fc*2,SR*.45)*ISR);v.sl+=(sd-v.sl)*a;
 const g=ae*(.4+.6*v.vel)*.3;v.sd=(v.sd||0)+v.sl*(p.wid??.6)*g;return y*g;}
Object.assign(ENG,{msv:[mvI,mvR,mvRel,mvRT]});POLY.msv=8;
HOOK.msv={prep(S,p,k){wtcNeed(p.wa,p.wb,p.wc);
  k.mvE1=wtcEK(k.mvE1,p.a??.005,0,p.d??.6,p.s??.8,p.r??.3);k.mvE2=wtcEK(k.mvE2,p.fa??.005,0,p.fd??.3,p.fs??.2,p.fr??.3);
  if(!k.mvR){k.mvR=new Float64Array(8);k.mvG=new Float64Array(8);k.mvU=new Float64Array(8);}
  const n=cl(p.uva|0||1,1,8),det=p.uda??.1;k.mvN=n;const g=1/Math.sqrt(n);for(let j=0;j<n;j++){const u=n>1?(j/(n-1))*2-1:0;k.mvR[j]=Math.pow(2,u*det*.75/12);k.mvG[j]=g;k.mvU[j]=u;}
  k.mvXr=Math.pow(2,det*.75/12);k.mvPh=(p.mph||0)*1.2;k.mvPo=p.mpo||0;k.mvRm=p.mrm||0;},
 post(S,p,k,L,R,n){dDC(S,L,R,n);}};

/* ---------------- Oberheim Matrix-1000 / Matrix-6 (mtx) ----------------
   기준: Oberheim Matrix-6 사용 설명서 파라미터 표(Matrix-1000은 같은 보이스 구조와 패치 형식), Matrix-6/1000 보이스 칩 CEM3396 데이터시트 개요
   - 6보이스. DCO 2개(디지털 제어 발진기라 음정 흔들림 없음). 파라미터는 실기 단위: 대부분 0–63, VCF 주파수 0–127, 양은 ±63
   - DCO: FREQ(반음), WAVE SHAPE 0 = 톱니 … 63 = 삼각(중간은 비대칭 삼각), PULSE WIDTH(31 근처 = 사각), WAVE SELECT off/pulse/wave/both,
     DCO2는 noise 추가, DCO2 DETUNE ±31. SYNC: DCO1이 DCO2에 하드 동기(파라미터가 DCO1 쪽에 있음)
   - 고정 경로(설명서의 전용 파라미터): LFO1 → DCO1·2 FREQ, LFO2 → DCO1·2 PW, ENV1 → VCF FREQ, DCO1 → VCF FM(오디오), ENV3 → VCF FM 양,
     ENV2 → VCA2, 벨로시티 → VCA1, 키보드 → VCF
   - VCF: CEM3396 안의 4극 저역 통과(CEM3320 계열 구조). 공진 63에서 자기 발진. VCA1(볼륨) × VCA2(ENV2)
   - 엔벨로프 3개 DADSR + AMPLITUDE. LFO 2개(보이스마다): 삼각, 올라가는 톱니, 내려가는 톱니, 사각, 랜덤(S&H), 노이즈, 트리거(건반마다 위상 초기화)
   - 램프 2개(건반을 누르면 0에서 1로 올라가는 직선), 트래킹 제너레이터(입력을 5점 꺾은선으로 바꿈)
   - 모듈레이션 매트릭스: 실기는 10칸(출처 20, 목적지 32). 여기서는 4칸, 출처 11가지, 목적지 20가지로 줄였다
   - 근사: 시간·속도 눈금(엔벨로프 어택 1ms–20s, 디케이·릴리스 2ms–26s, LFO 0.05–41Hz, 램프 2ms–26s, 포르타멘토 최대 6s),
     목적지별 양 환산(DCO 주파수 1단위 = 0.5반음, VCF 1단위 = 2반음), DCO FREQ 12 = 건반 음높이, DETUNE 1단위 = 2센트,
     매트릭스 칸 수, 싱크는 하드만, 엔벨로프 트리거 모드·LFO 샘플 파형 없음 */
const MXS=['off','env 1','env 2','env 3','lfo 1','lfo 2','ramp 1','ramp 2','keyboard','velocity','tracking','lever 2'];
const MXD=['off','dco1 freq','dco1 pw','dco1 shape','dco2 freq','dco2 pw','dco2 shape','mix','vcf fm','vcf freq','vcf res','vca 1','vca 2','lfo1 speed','lfo1 amp','lfo2 speed','lfo2 amp','env1 attack','env1 decay','env1 amp','portamento'];
const mxT=(v,a,b)=>a*Math.pow(b/a,cl(v,0,63)/63);/* 0–63 → a..b 지수 */
function mxI(v,p,S){v.pc=v.tn;v.e=[new ABEnv(),new ABEnv(),new ABEnv()];v.e.forEach(e=>e.on());v.p1=0;v.p2=0;v.f=new ABLad();
 v.l=[0,1].map(i=>({ph:(p["l"+(i+1)+"t"]|0)?0:Math.random(),sh:0}));v.lv=[0,0];v.rp=[0,0];v.md=new Float64Array(MXD.length);v.ft=abTol(S,"mxtol",6)[abSlot(S,"mxtol",6)].f*.3;/* 보이스 카드마다 필터 컷오프 편차(±0.075옥타브, DCO라 음정 편차는 없음) */}
function mxRT(v,p){v.e.forEach(e=>e.on());v.rp=[0,0];if(v.pp){for(let i=0;i<2;i++)if((v.pp['l'+(i+1)+'t']|0))v.l[i].ph=0;}}
function mxRel(v){v.e.forEach(e=>e.off());}
function mxLfo(L,w,sp){L.ph+=sp*ISR;if(L.ph>=1){L.ph-=1;L.sh=Math.random()*2-1;}const ph=L.ph;
 return w===0?1-4*Math.abs(ph-.5):w===1?2*ph-1:w===2?1-2*ph:w===3?(ph<.5?1:-1):w===4?L.sh:Math.random()*2-1;}
function mxR(v,p,k,S){v.pp=p;const md=v.md;
 /* 포르타멘토 */
 const pt=(p.port||0)+md[20];v.pc=pt>0?v.tn+Math.exp(-1/(mxT(pt,.001,6)*SR))*(v.pc-v.tn):v.tn;v.cn=v.pc;
 /* 엔벨로프 */
 const ev=[0,0,0];for(let i=0;i<3;i++){const q='e'+(i+1);const at=(p[q+'a']||0)+(i===0?md[17]:0),dc=(p[q+'d']??30)+(i===0?md[18]:0);
  ev[i]=v.e[i].tick(mxT(p[q+'dl']||0,.001,20)*((p[q+'dl']||0)>0?1:0),mxT(at,.001,20),0,mxT(dc,.002,26),cl((p[q+'s']??63)/63,0,1),mxT(p[q+'r']??20,.002,26))*cl(((p[q+'amp']??63)+(i===0?md[19]:0))/63,0,1);}
 if(v.e[1].st===0){v.dead=true;return 0;}/* VCA2를 여는 ENV2가 끝나면 보이스도 끝 */
 /* LFO, 램프, 트래킹 */
 for(let i=0;i<2;i++){const q='l'+(i+1);const sp=mxT((p[q+'sp']??30)+md[13+2*i],.05,41);v.lv[i]=mxLfo(v.l[i],p[q+'w']|0,sp)*cl(((p[q+'amp']??63)+md[14+2*i])/63,0,1);}
 for(let i=0;i<2;i++){const r=p['r'+(i+1)]||0;v.rp[i]=Math.min(1,v.rp[i]+ISR/mxT(r,.002,26));}
 const kb=cl((v.pc-36)/60,0,1);const ti=p.tin|0;const tx=cl(ti===0?kb:ti===1?.5+.5*v.lv[0]:ti===2?ev[0]:v.vel,0,1);
 const tp=[p.t1??0,p.t2??16,p.t3??32,p.t4??48,p.t5??63];const tq=tx*4,tj=Math.min(3,tq|0);const trk=(tp[tj]+(tp[tj+1]-tp[tj])*(tq-tj))/63;
 /* 매트릭스 */
 const src=[0,ev[0],ev[1],ev[2],v.lv[0],v.lv[1],v.rp[0],v.rp[1],kb*2-1,v.vel,trk,S.mw];md.fill(0);
 for(let i=1;i<=4;i++){const d=p['m'+i+'d']|0,s=p['m'+i+'s']|0;if(d&&s)md[d]+=src[s]*(p['m'+i+'a']||0);}
 /* DCO */
 const nb=v.pc+S.bend+(p.tune||0);
 const n1=nb+(p.d1f??12)-12+(v.lv[0]*(p.d1l||0)+md[1])*.5,n2=nb+(p.d2f??12)-12+(p.d2d||0)*.02+(v.lv[0]*(p.d2l||0)+md[4])*.5;
 const f1=mtof(n1),f2=mtof(n2),dt1=f1*ISR,dt2=f2*ISR;
 v.p2+=dt2;let wrap=false;if(v.p2>=1){v.p2-=1;wrap=true;}v.p1+=dt1;if(v.p1>=1)v.p1-=1;if((p.d1y|0)&&wrap)v.p1=v.p2*dt1/dt2;
 const pw1=cl(((p.d1w??31)+v.lv[1]*(p.d1p||0)+md[2])/63,.02,.98),pw2=cl(((p.d2w??31)+v.lv[1]*(p.d2p||0)+md[5])/63,.02,.98);
 const r1=1-.5*cl(((p.d1s||0)+md[3])/63,0,1),r2=1-.5*cl(((p.d2s||0)+md[6])/63,0,1);
 const w1=p.d1v??2,w2=p.d2v??2;let o1=0,o2=0;
 if(w1&1)o1+=sqB(v.p1,dt1,pw1);if(w1&2)o1+=abAsym(v.p1,dt1,r1);
 if(w2===4)o2=Math.random()*2-1;else{if(w2&1)o2+=sqB(v.p2,dt2,pw2);if(w2&2)o2+=abAsym(v.p2,dt2,r2);}
 const mx=cl(((p.mix??31)+md[7])/63,0,1);const x=(o1*(1-mx)+o2*mx)*.5+tiny();
 /* VCF */
 const fm=cl(((p.ffm||0)+ev[2]*(p.ffe||0)+md[8])/63,0,1);
 const u=(p.ff??64)+ev[0]*(p.fe1||0)*2+md[9]*2+(p.fkb??32)/63*(v.pc-60)+fm*o1*24;
 const y=v.f.run(x,15*Math.pow(2,u/12+v.ft),cl(((p.fr||0)+md[10])/63,0,1)*1.04,.9);
 /* VCA1 × VCA2 */
 const a1=cl(((p.v1??63)+(p.v1v||0)*(v.vel-1)+md[11])/63,0,1),a2=cl(((p.va2??63)*ev[1]+md[12])/63,0,1);
 return y*a1*a2*.7;}
Object.assign(ENG,{mtx:[mxI,mxR,mxRel,mxRT]});POLY.mtx=6;HOOK.mtx={post:(S,p,k,L,R,n)=>abDC(S,'mxdc',L,R,n)};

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

/* ---------------- ARP Odyssey (ody) ----------------
   기준: Korg ARP ODYSSEY 사양표(korg.com/us/products/synthesizers/arpodyssey/specifications.php, Rev I·II·III 회로를 다시 만든 기기),
         Wikipedia "ARP Odyssey"(링 모듈레이터는 두 사각파의 XOR, 리비전별 필터)
   - 듀오포닉: VCO-1은 가장 낮은 건반, VCO-2는 가장 높은 건반(건반 하나면 둘 다 같은 음). VCF·VCA·엔벨로프는 하나
   - VCO: 톱니, 사각/펄스(폭 50%→5%), PWM 최대 ADSR +45%, LFO +15%. 약 20Hz–20kHz. VCO-1 LF 모드 0.2–20Hz(건반 무시). VCO-2 SYNC(VCO-1에 리셋)
   - 피치 변조 최대: LFO 사인 ½옥타브, LFO 사각 1.5옥타브, ADSR 9옥타브, S/H 2옥타브
   - 오디오 믹서: 노이즈/링 모드, VCO-1 톱니/사각, VCO-2 톱니/사각. 노이즈 화이트/핑크
   - S/H: 입력 VCO-1 톱니/사각, 노이즈(핑크)/VCO-2 사각 두 슬라이더를 섞어 LFO 또는 건반 트리거로 잡는다. LAG 슬라이더
   - VCF: 16Hz–16kHz, 공진 최대에서 자기 발진. Rev III(2820–2823) ARP 4075 4극 24dB/oct(기본), Rev I(2800) 4023 2극 12dB/oct(스위치로 고름)
     컷오프 변조: 건반 CV(낮은 음) / S/H 믹서, S/H 출력 / LFO 사인, ADSR / AR
   - HPF: 전압 제어가 아닌 슬라이더 하나, 공진 없음
   - ADSR: 어택 5ms–5s, 디케이 10ms–8s, 서스테인 0–100%, 릴리스 15ms–10s. AR: 어택 5ms–5s, 릴리스 10ms–8s. 트리거 건반 / LFO 반복
   - VCA: AR / ADSR 선택, GAIN 슬라이더(엔벨로프 없이 열어 두기). 포르타멘토 최대 약 1.5초/옥타브
   - 근사: LFO 속도 범위(0.2–20Hz, LF 모드 VCO-1과 같게 둠), HPF 기울기·범위(1극, 16Hz–16kHz), S/H LAG 범위(0–0.5s),
     VCF 변조 최대 깊이(S/H·LFO ±2옥타브, 엔벨로프 +8옥타브), 4075를 트랜지스터 래더 모델로 대신함, 4023을 포화 있는 2극 SVF로 대신함,
     COARSE 슬라이더 범위(±3옥타브)와 FINE(±1반음) */
function odI(v,p,S){v.S=S;v.o1=new AnaOsc();v.o2=new AnaOsc();v.f=new AnaLad();v.sv=new AnaSVF();v.ad=new AEnv();v.ar=new AEnv();v.ad.on();v.ar.on();v.pk=[0,0,0,0,0,0,0];v.p1=new AnaOsc(v.o1.ph);v.p2=new AnaOsc(v.o2.ph);
 v.c1=v.n;v.c2=v.n;v.sh=0;v.shl=0;v.trg=1;v.ga=0;}
function odRT(v){v.ad.on();v.ar.on();v.trg=1;}
function odRel(v){v.ad.off();v.ar.off();}
function odR(v,p,k,S){const H=S.held;let lo=v.n,hi=v.n;if(H&&H.length){lo=Math.min(...H);hi=Math.max(...H);}
 v.c1+=(lo-v.c1)*k.gc;v.c2+=(hi-v.c2)*k.gc;v.cn=v.c1;
 /* LFO 반복 트리거: 건반을 누르고 있는 동안 LFO 한 주기마다 엔벨로프를 다시 시작 */
 if(S.odTick&&!v.rel){if((p.adt|0)===1)v.ad.on();if((p.art|0)===1)v.ar.on();}
 const ad=v.ad.tick(k.odAa,k.odAd,(p.s??7)/10,k.odAr),ar=v.ar.tick(k.odRa,0,1,k.odRr);
 const usAR=(p.vca|0)===0;const gate=(p.gain||0)/10;if((usAR?v.ar.st:v.ad.st)===0&&gate<=0){v.dead=true;return 0;}
 const sin=S.odSin,sq=S.odSq;
 /* 노이즈와 S/H */
 const wn=Math.random()*2-1,pn=mgPink(v,wn)*3,nz=(p.nzc|0)?pn:wn;
 const trig=(p.shc|0)===1?v.trg:S.odTick;v.trg=0;
 if(trig){const a=(p.sh1s|0)?(v.o1.ph<.5?1:-1):2*v.o1.ph-1,b=(p.sh2s|0)?(v.o2.ph<.5?1:-1):pn;v.sh=cl((a*(p.sh1||0)+b*(p.sh2??10))/10,-1,1);}
 v.shl+=(v.sh-v.shl)*k.odLag;const sho=v.shl;
 /* S/H 믹서 출력 자체(잡기 전 신호): VCF 변조 슬라이더 1의 다른 쪽 입력 */
 const shm=((p.sh1s|0)?(v.o1.ph<.5?1:-1):2*v.o1.ph-1)*(p.sh1||0)/10+((p.sh2s|0)?(v.o2.ph<.5?1:-1):pn)*(p.sh2??10)/10;
 /* VCO 피치(옥타브 단위): FM 슬라이더 A = LFO 사인(½옥타브)/사각(1.5옥타브), B = S/H(2옥타브)/ADSR(9옥타브) */
 const fmA=i=>(p['f'+i+'as']|0)?sq*.75:sin*.25,fmB=i=>(p['f'+i+'bs']|0)?ad*9:sho*2;
 const m1=(p.o1f||0)/12+fmA(1)*(p.f1a||0)/10+fmB(1)*(p.f1b||0)/10+S.bend/12,m2=(p.o2f||0)/12+fmA(2)*(p.f2a||0)/10+fmB(2)*(p.f2b||0)/10+S.bend/12;
 /* LF 모드: VCO-1은 건반과 무관하게 COARSE 슬라이더로 0.2–20Hz */
 const f1=((p.o1k|0)===1?kn(((p.o1c||0)+36)/7.2,.2,20):mtof(v.c1+(p.tune||0)+(p.o1c||0)))*Math.pow(2,m1),f2=mtof(v.c2+(p.tune||0)+(p.o2c||0))*Math.pow(2,m2);
 const pwm=i=>cl(.5-(p['pw'+i]||0)/10*.45-(p['pm'+i]||0)/10*((p['pm'+i+'s']|0)?ad*.45:(.5+.5*sin)*.15),.05,.95);
 const d1=Math.min(.45,f1*ISR),d2=Math.min(.45,f2*ISR);
 /* 톱니와 펄스는 같은 VCO의 두 출력: 펄스용 발진기를 톱니가 되돌아갈 때 같이 리셋해 위상을 맞춘다 */
 const s1=v.o1.run(d1,0,.5,-1),sq1=v.p1.run(d1,1,pwm(1),v.o1.wd);
 const s2=v.o2.run(d2,0,.5,(p.syn|0)===1?v.o1.wd:-1),sq2=v.p2.run(d2,1,pwm(2),v.o2.wd);
 const ring=-sq1*sq2;/* 디지털 XOR: ±1 두 사각파의 곱의 부호를 뒤집은 것과 같다 */
 let x=((p.m0s|0)?ring:nz*.8)*(p.m0||0)/10+((p.m1s|0)?sq1:s1)*(p.m1??10)/10+((p.m2s|0)?sq2:s2)*(p.m2||0)/10;
 if(p._mute)x=0;
 /* HPF(1극) → VCF */
 x=hp1(v,'hp',x,kn(p.hpf||0,16,16000));
 const fe=(p.fes|0)?ar:ad;
 const lc=Math.log2(16)+(p.cut??5)*.9966+((p.fks|0)?shm*2:(lo-60)/12)*(p.fk??10)/10+((p.fms|0)?sin:sho)*2*(p.fm||0)/10+fe*8*(p.fe||0)/10;
 const fc=Math.pow(2,lc);let y;
 if((p.rev|0)===0)y=v.sv.run(x*.45+tiny(),fc,(p.res||0)/10*1.0,1.2)*1.1;else y=v.f.run(x*.45+tiny(),fc,(p.res||0)/10*1.1,1,4);
 const env=usAR?ar:ad;if(v.rel&&env<1e-4&&gate<=0){v.dead=true;return 0;}/* -80dB 아래면 끝 */return y*Math.min(1,env+gate)*.8;}
Object.assign(ENG,{ody:[odI,odR,odRel,odRT]});POLY.ody=1;
HOOK.ody={prep(S,p,k,n){p.mode=1;
  k.odAa=kn(p.a??0,.005,5);k.odAd=kn(p.d??5,.01,8);k.odAr=kn(p.r??3,.015,10);k.odRa=kn(p.ara??0,.005,5);k.odRr=kn(p.arr??3,.01,8);
  k.odLr=kn(p.lfr??5,.2,20);k.odLag=(p.lag||0)>0?1-Math.exp(-1/(kn(p.lag,.002,.5)*SR)):1;},
 lfo(S,p,k){const ph=(S.odph||0)+k.odLr*ISR;S.odTick=ph>=1?1:0;S.odph=ph%1;S.odSin=Math.sin(2*Math.PI*S.odph);S.odSq=S.odph<.5?1:-1;},
 post(S,p,k,L,R,n){for(let i=0;i<n;i++){const x=hp1(S,'oddc',L[i],8);L[i]=R[i]=x;}}};

/* ---------------- Yamaha YMF262 OPL3 (op3) ----------------
   기준: YMF262 응용 매뉴얼(레지스터 정의, 4오퍼레이터 연결 4가지, 파형 8가지), Aaron Giles의 ymfm(BSD-3, https://github.com/aaronsgiles/ymfm)의
   다이에서 읽은 구조: 엔벨로프 증가표, 카운터 시프트 규칙, 로그 사인과 지수 표, LFO 카운터. Nuked OPL3의 출력 비트 폭 설명.
   wk.js의 opl 엔진과 달라진 점(감사 결과):
   - 칩 표본율 49716Hz(14.31818MHz/288)로 돌리고 출력 표본율로 선형 보간. 칩 자체의 접힘 특성이 그대로 남는다
   - 음높이: F-number 10비트·블록 3비트 정수로 바꿔 쓴다(실기 드라이버처럼). 위상 20비트, 파형 인덱스 10비트
   - 오퍼레이터: 로그 사인 표(256칸, 4.8 고정소수) + 엔벨로프 감쇠를 더한 뒤 지수 표로 되돌린다. 출력 13비트
   - 변조 깊이: 앞 오퍼레이터 출력(±4084)을 10비트 위상에 그대로 더한다 = 최대 ±4주기. 예전 엔진은 ±1주기라 FM이 4배 약했다
   - 피드백: (직전 두 출력 합) >> (9 - FB)
   - 파형 7(로그 톱니): 반주기 동안 감쇠가 위상×8로 늘어나 2^-16까지. 예전은 2^-10(기울기 틀림)
   - 엔벨로프: 10비트 감쇠(0.094dB 단위), 실효 레이트 = 4·R + KSR값(블록·F-number 상위 비트), 64단 증가표, 어택은 att += (~att·inc)>>4의 지수 곡선,
     디케이·릴리스는 dB 직선. SL 15 = 93dB. 예전 엔진은 RC 곡선과 데이터시트 시간만 흉내 냈다
   - EG 타입(지속/타악), KSR, KSL(0, 3, 1.5, 6dB/옥타브), AM, VIB를 오퍼레이터마다(예전은 채널 전체 하나)
   - LFO: AM 삼각 210·64 표본 주기(3.7Hz), 깊이 1.0/4.8dB. 비브라토 8단 패턴(8192 표본, 6.1Hz), F-number 상위 3비트에 비례, 7/14센트
   - 채널 수: 2오퍼레이터 18채널, 4오퍼레이터 연결이면 6채널. 출력 좌우 선택(CHA/CHB)
   근사: 리듬 모드와 노트 셀렉트(NTS)는 없다. 4오퍼레이터에서 남는 2오퍼레이터 채널 6개는 쓰지 않는다 */
const O3FS=49716;
const O3SIN=new Uint16Array(256),O3EXP=new Uint16Array(256);
for(let i=0;i<256;i++){O3SIN[i]=Math.round(-Math.log2(Math.sin((i+.5)*Math.PI/512))*256);O3EXP[i]=Math.round((Math.pow(2,i/256)-1)*1024);}
const O3INC=[0,0,0x10101010,0x10101010,0x10101010,0x10101010,0x11101110,0x11101110,...Array(40).fill(0).map((_,i)=>[0x10101010,0x10111010,0x11101110,0x11111110][i&3]),
 0x11111111,0x21112111,0x21212121,0x22212221,0x22222222,0x42224222,0x42424242,0x44424442,0x44444444,0x84448444,0x84848484,0x88848884,0x88888888,0x88888888,0x88888888,0x88888888];
const O3MUL=[.5,1,2,3,4,5,6,7,8,9,10,10,12,12,15,15];
const O3KSL=[0,24,32,37,40,43,45,47,48,50,51,52,53,54,55,56],O3KSH=[0,2,1,3];
const O3CON=[[[0,1]],[[0],[1]],[[0,1,2,3]],[[0],[1,2,3]],[[0,1],[2,3]],[[0],[1,2],[3]]];
const O3PM=[8,4,0,-4,-8,-4,0,4];
function o3abs(x){if(x&0x100)x=~x;return O3SIN[x&0xff];}
/* 파형: 10비트 인덱스 → 감쇠(4.8) | 부호(0x8000). 0x1000 이상은 0 */
function o3wave(w,i){switch(w){
 case 0:return o3abs(i)|((i&0x200)?0x8000:0);
 case 1:return(i&0x200)?0x1fff:o3abs(i);
 case 2:return o3abs(i);
 case 3:return(i&0x100)?0x1fff:o3abs(i&0xff);
 case 4:return(i&0x200)?0x1fff:(o3abs((i<<1)&0x1ff)|((i&0x100)?0x8000:0));
 case 5:return(i&0x200)?0x1fff:o3abs((i<<1)&0x1ff);
 case 6:return(i&0x200)?0x8000:0;
 default:return(i&0x200)?((((i^0x3ff)&0x1ff)<<3)|0x8000):((i&0x1ff)<<3);}}
function o3vol(a){const l=a&0x7fff;if(l>=0x1000)return 0;const v=((O3EXP[(l&0xff)^0xff]|0x400)<<1)>>(l>>8);return(a&0x8000)?-v:v;}
function o3fnum(f){let b=Math.max(0,Math.ceil(Math.log2(f*1048576/O3FS/1023)));if(b>7)b=7;const fn=Math.min(1023,Math.round(f*1048576/O3FS/Math.pow(2,b)));return[fn,b];}
function o3I(v,p,S){v.S=S;v.op=[];for(let i=0;i<4;i++)v.op.push({ph:0,att:0x3ff,st:0,out:0,pr:0});v.y0=0;v.y1=0;v.fb0=0;v.fb1=0;v.q=0;o3Key(v,p,true);
 const pn=p.opan|0;v.pl=pn===2?0:pn===1?1:.7071;v.pr=pn===1?0:pn===2?1:.7071;}
function o3eff(r,ksrv){return r===0?0:Math.min(63,r*4+ksrv);}
function o3Key(v,p,on){for(let i=0;i<4;i++){const o=v.op[i];if(on){o.st=0;/* 어택 레이트 62 이상은 바로 0 */const[fn,bl]=o3fnum(mtof(v.n+(p.tune||0)));const kc=(bl<<1)|((fn>>9)&1);const ksr=(p['ksr'+(i+1)]|0)?kc:kc>>2;
  if(o3eff(p['ar'+(i+1)]|0,ksr)>=62){o.att=0;o.st=1;}}else o.st=3;}}
function o3Rel(v,p){o3Key(v,p,false);}
function o3RT(v){v.op.forEach(o=>{o.st=0;});}
/* 칩 표본 하나 */
function o3Tick(v,p,H,t,fn,bl){const con=O3CON[p.con|0]||O3CON[0];const nops=(p.con|0)>=2?4:2;const ec=H.ec[t],amr=H.am[t],pmc=H.pm[t];
 const am=amr>>((p.dam|0)?7:9);const pm=O3PM[(pmc>>10)&7]>>((p.dvb|0)?0:1);
 const kc=(bl<<1)|((fn>>9)&1);const ksl0=Math.max(0,O3KSL[fn>>6]-8*(7-bl));
 let out=0;
 for(let ci=0;ci<con.length;ci++){const ch=con[ci];let prev=0;
  for(let q=0;q<ch.length;q++){const i=ch[q];if(i>=nops)continue;const o=v.op[i],j=i+1;
   /* 엔벨로프 */
   if(o.st===0&&o.att===0)o.st=1;if(o.st===1&&o.att>=((p['sl'+j]|0)===15?31:(p['sl'+j]|0))<<5)o.st=2;
   const ksrv=(p['ksr'+j]|0)?kc:kc>>2;const R=o.st===0?(p['ar'+j]|0):o.st===1?(p['dr'+j]|0):o.st===2?((p['egt'+j]??1)|0?0:(p['rr'+j]|0)):(p['rr'+j]|0);
   const rate=o3eff(R,ksrv),sh=rate>>2;const c=(ec&0x3fff)*Math.pow(2,sh);
   if(c%2048===0&&!(o.st===0&&rate>=62)){const idx=Math.floor(c/Math.pow(2,sh<=11?11:sh))&7;const inc=(O3INC[rate]>>>(4*idx))&15;
    if(inc){if(o.st===0)o.att+=((-o.att-1)*inc)>>4;else o.att+=inc;if(o.att<0)o.att=0;if(o.att>0x3ff)o.att=0x3ff;}}
   /* 위상: F-number(12비트 분수에 비브라토) << 블록 × 배수 */
   let f12=fn<<2;if((p['vb'+j]|0))f12=(f12+((pm*((fn>>7)&7))>>1))&0xfff;o.ph=(o.ph+((f12*Math.pow(2,bl))/4)*O3MUL[p['m'+j]|0])%1048576;
   let mod=prev;
   if(i===0){const fb=p.fb|0;mod=fb?(v.fb0+v.fb1)/Math.pow(2,9-fb):0;mod=Math.floor(mod);}
   const env=Math.min(0x3ff,o.att+((p['tl'+j]|0)<<3)+(((p['ksl'+j]|0)?ksl0<<O3KSH[p['ksl'+j]|0]:0))+((p['am'+j]|0)?am:0));
   const idx10=((o.ph>>10)+mod)&0x3ff;const y=o.att>=0x380?0:o3vol(o3wave(p['w'+j]|0,idx10)+(env<<2));
   if(i===0){v.fb1=v.fb0;v.fb0=y;}prev=y;if(q===ch.length-1)out+=y;}}
 return out;}
function o3R(v,p,k,S){const H=S.o3H;if(!H)return 0;glide(v,p,k);
 let note=v.cn;if((p.arpf|0)>0&&!v.rel){const hv=H.held;if(hv.length>1){if(hv[0]!==v)return 0;note=hv[H.arpI%hv.length].n+(v.cn-v.n);}}
 const[fn,bl]=o3fnum(mtof(note+(p.tune||0)+S.bend));
 for(let t=0;t<H.nc;t++){v.y0=v.y1;v.y1=o3Tick(v,p,H,t,fn,bl);}
 /* 끝: 모든 캐리어가 조용해지면(감쇠 0x380 이상) */
 if(v.rel){const con=O3CON[p.con|0]||O3CON[0];const nops=(p.con|0)>=2?4:2;let alive=false;for(const ch of con){const i=ch[ch.length-1];if(i<nops&&v.op[i].att<0x380)alive=true;}if(!alive){v.dead=true;return 0;}}
 return(v.y0+(v.y1-v.y0)*H.fr)/4096*.3;}
/* 사운드 카드 출력 커플링(약 10Hz): 반파 사인 등의 직류를 뺀다 */
function o3Post(S,p,k,L,R,n){const H=S.o3H;if(!H)return;for(let i=0;i<n;i++){const x=L[i],y=R[i];H.dl=x-H.lx+.9987*H.dl;H.lx=x;H.dr=y-H.rx+.9987*H.dr;H.rx=y;L[i]=H.dl;R[i]=H.dr;}}
Object.assign(ENG,{op3:[o3I,o3R,o3Rel,o3RT]});POLY.op3=18;
HOOK.op3={prep(S,p){if(!S.o3H)S.o3H={acc:0,ec:new Uint32Array(4),am:new Uint16Array(4),pm:new Uint16Array(4),nc:0,fr:0,c:0,amc:0,pmc:0,held:[],arpI:0,arpC:0,frm:0,dl:0,lx:0,dr:0,rx:0};
  POLY.op3=(p.con|0)>=2?6:18;/* 4오퍼레이터 연결이면 채널 6개 */S.o3H.held=S.vs.filter(x=>!x.rel&&!x.dead&&!x.kill);},
 lfo(S,p){const H=S.o3H;if(!H)return;H.acc+=O3FS*ISR;const nc=H.acc|0;H.acc-=nc;H.nc=nc;H.fr=H.acc;
  for(let t=0;t<nc;t++){H.c=(H.c+1)>>>0;H.amc=(H.amc+1)%13440;H.pmc=(H.pmc+1)&8191;H.ec[t]=H.c;H.am[t]=H.amc<6720?H.amc:13503-H.amc;H.pm[t]=H.pmc;}
  H.frm+=50*ISR;if(H.frm>=1){H.frm-=1;if((p.arpf|0)>0&&++H.arpC>=(p.arpf|0)){H.arpC=0;H.arpI++;}}},post:o3Post};

/* ===================== 테이프 신스(OP-1풍)의 샘플러 두 가지: ops(synth sampler), opd(drum sampler) =====================
   기준: teenage engineering OP-1 사용 설명서(원판 guides/op-1/original: 5장 synthesizer mode, 6장 drum mode, 18.1 엔진 목록)
   ops "teenage sample player": start, loop in, loop out, end, (shift) reverse on/off, loop in·out 미세 조정, gain. 샘플 하나를 건반 전체에 옮겨 연주, 엔벨로프는 T2 ADSR
   opd "teenage percussion sample player": 키마다 파트(in, out 지점), note/pitch, 방향(shift), 재생 모드 PLAY TO END · LOOP · PLAY ONCE, 레벨(shift)
     같은 키를 다시 치면 앞 소리를 끊는다
   근사: 루프 경계 64표본 크로스페이드와 선형 보간(실기 방식 미공개), 실기 드럼 샘플러는 24건반·샘플 하나(12초)를 나눠 쓰지만
        여기서는 앱의 패드 16개와 패드별 샘플(불러온 파일)을 쓴다. 노브 하나에 방향과 재생 모드를 같이 둔다(mode 노브), 파트별 레벨은 없다 */
/* ---- synth sampler ---- */
function opsI(v,p,S){const R=S.reg||[];let r=null;for(const x of R)if(v.n>=x.lo&&v.n<=x.hi){r=x;break;}if(!r){let b=1e9;for(const x of R){const d=Math.abs((x.root??60)-v.n);if(d<b){b=d;r=x;}}}
 if(!r){v.dead=true;return;}const L=r.d.length;const a=Math.floor(cl(p.st??0,0,1)*L),b=Math.max(a+2,Math.min(L-1,Math.floor(cl(p.en??1,0,1)*L)));
 let li=Math.floor(cl(p.lst??.4,0,1)*L),lo=Math.floor(cl(p.lend??1,0,1)*L);if(li>lo)[li,lo]=[lo,li];li=cl(li,a,b);lo=cl(lo,a,b);
 const rev=p.rev>0;v.r=r;v.a=a;v.b=b;v.li=li;v.lo=lo;v.dir=rev?-1:1;v.pos=rev?b-1:a;v.lm=p.lm|0;v.lp=v.lm>0&&lo-li>64;v.X=Math.min(64,(lo-li)>>1);}
function opsRel(v){if(v.lm===2)v.lp=false;}
function opsRd(v,d,x){/* 루프 중이면 루프 끝 앞 X표본을 루프 시작 앞과 섞는다 */let i=x|0,f=x-i;const g=j=>{if(v.lp&&v.dir>0&&j>=v.lo)j-=v.lo-v.li;if(v.lp&&v.dir<0&&j<v.li)j+=v.lo-v.li;if(j<0||j>=d.length)return 0;let s=d[j];
  if(v.lp&&v.X>0){if(v.dir>0&&j>=v.lo-v.X&&j<v.lo&&j-(v.lo-v.li)>=0){const w=(j-(v.lo-v.X))/v.X;s=s*(1-w)+d[j-(v.lo-v.li)]*w;}}return s;};
 const a=g(i);return a+(g(i+1)-a)*f;}
function opsR(v,p,k,S){glide(v,p,k);const e=v.env.tick(k.ae);if(v.env.st===0){v.dead=true;return 0;}const r=v.r;
 const rate=Math.pow(2,(v.cn-(r.root??60)+(p.tune||0)+(r.tn||0)/100+S.bend)/12)*(r.sr||SR)*ISR;const s=opsRd(v,r.d,v.pos);v.pos+=rate*v.dir;
 if(v.dir>0){if(v.lp&&v.pos>=v.lo)v.pos-=v.lo-v.li;else if(v.pos>=v.b){v.dead=true;}}else{if(v.lp&&v.pos<v.li)v.pos+=v.lo-v.li;else if(v.pos<=v.a)v.dead=true;}
 return s*e*(r.g??1)*Math.pow(10,(p.gain||0)/20)*vel(v)*.8;}
Object.assign(ENG,{ops:[opsI,opsR,opsRel,null]});POLY.ops=16;
/* ---- drum sampler ---- */
function opdI(v,p,S){const R=S.reg||[];const pad=((v.n-36)%16+16)%16;let r=null;for(const x of R)if(x&&v.n>=x.lo&&v.n<=x.hi){r=x;break;}if(!r)r=R[pad];if(!r||!r.d||!r.d.length){v.dead=true;return;}
 v.pad=pad;for(const o of S.vs)if(o!==v&&o.pad===pad&&!o.dead)o.kill=o.kill||1;/* 같은 키는 하나만 */
 const L=r.d.length,x0=cl(p['d'+pad]??0,0,1),x1=cl(p['l'+pad]??1,0,1);let a=Math.floor(Math.min(x0,x1)*L),b=Math.floor(Math.max(x0,x1)*L);b=Math.min(b,L-1);if(b-a<2){a=0;b=L-1;}
 const md=p['n'+pad]|0;v.r=r;v.a=a;v.b=b;v.m=md%3;v.dir=md>=3?-1:1;v.pos=v.dir>0?a:b-1;v.rate=Math.pow(2,((p['t'+pad]||0)+(p.tune||0))/12)*(r.sr||SR)*ISR;}
function opdRel(v){if(v.m===0&&v.r){v.env.st=2;v.rel=false;}}/* PLAY TO END: 떼도 끝까지 */
function opdR(v,p,k,S){const e=v.env.tick(k.ae);if(v.env.st===0){v.dead=true;return 0;}const d=v.r.d;const i=v.pos|0,f=v.pos-i;const s=d[i]+((d[i+1]??d[i])-d[i])*f;
 v.pos+=v.rate*Math.pow(2,S.bend/12)*v.dir;
 if(v.dir>0&&v.pos>=v.b){if(v.m===1)v.pos=v.a+(v.pos-v.b);else{v.dead=true;}}else if(v.dir<0&&v.pos<=v.a){if(v.m===1)v.pos=v.b-1-(v.a-v.pos);else v.dead=true;}
 return s*e*(v.r.g??1)*vel(v)*.8;}
HOOK.opd={post(S,p,k,L,R,n){const g=Math.pow(10,(p.gain||0)/20),q=Math.pow(2,cl(p.bits??16,4,16)-1),cut=p.cut??18000;if(!S.opdF)S.opdF=[new SVF(),new SVF()];const F=S.opdF,G=gtan(cut),K=2-2*(p.res||0)*.98;
 for(let i=0;i<n;i++){let a=L[i]*g,b=R[i]*g;if(q<32767){a=Math.round(a*q)/q;b=Math.round(b*q)/q;}if(cut<17500){F[0].run(a,G,K);F[1].run(b,G,K);a=F[0].lp;b=F[1].lp;}L[i]=a;R[i]=b;}}};
Object.assign(ENG,{opd:[opdI,opdR,opdRel,null]});POLY.opd=16;

/* ---------------- orbit (orb): capsule 오리지널, 실제 기기를 본뜨지 않음 ----------------
   누른 음 하나 = 태양을 도는 행성 하나. 행성이 정해진 자리(달)를 지날 때마다 종 같은 소리가 울린다.
   - 궤도 크기: 세기가 셀수록(정원처럼 화면에서는 태양에 가까이 누를수록) 작은 궤도. 반지름 r = 1.3 - 세기
   - 공전 주기: 케플러 제3법칙 T ∝ r^1.5. period 노브가 가운데 궤도(세기 0.65)의 주기(박자 1/4 – 8)
     lock을 켜면 주기를 16분음표 배수로 맞춘다(행성끼리 박자가 어긋나지 않음)
   - 타원(ellipse): 이심률 e. 행성은 근일점(맨 위, 울리는 선)에서 빠르고 멀리서 느리다(케플러 제2법칙).
     moons가 2 이상이면 한 바퀴에 여러 번 울리고, 타원이면 그 사이 간격이 고르지 않아 저절로 스윙이 생긴다
     위치는 평균 근점 이각 M = 2πt/T에서 케플러 방정식 E - e·sinE = M을 뉴턴법으로 풀어 참 근점 이각 θ를 얻는다
   - 울림: 2연산자 FM 종(metal = 변조 비율·세기), ring = 울림 길이. 왼쪽·오른쪽은 궤도 위치(sinθ)
   - 허밍(hum): 행성이 내는 사인 음. 듣는 사람이 아래에 있다고 보고 다가오면 올라가고 멀어지면 내려간다(도플러, doppler)
   행성 위치는 32표본마다 계산하므로 울림 시각 오차는 0.7ms 이하 */
const ORB_C=32;
function orbI(v,p){v.t=0;v.cc=0;v.cnt=-1;v.pg=[];v.hp=0;v.th=0;v.rs=(Math.random()*4294967295)|0;v.T=1;v.e=0;}
function orbKep(M,e){let E=e<.8?M:Math.PI;for(let i=0;i<6;i++){const f=E-e*Math.sin(E)-M;E-=f/(1-e*Math.cos(E));}return 2*Math.atan2(Math.sqrt(1+e)*Math.sin(E/2),Math.sqrt(1-e)*Math.cos(E/2));}
/* 주기(초): 화면과 같은 식(garden.js 쪽 orbT와 같게 유지) */
function orbPeriod(p,vel){const bpm=p.bpm||120,beat=60/bpm;const r=Math.max(.25,1.3-vel);let T=beat*Math.pow(2,-2+(p.per??.5)*5)*Math.pow(r/.65,1.5);if((p.lck??1)>.5){const q=beat/4;T=Math.max(q,Math.round(T/q)*q);}return T;}
function orbPing(v,p,f,amp,pan){if(v.pg.length>=6)v.pg.shift();const mt=p.mtl??.35;const ratio=1.4+Math.round(mt*6)*.5+(mt>.85?.07:0);const ring=.05*Math.pow(2,(p.rng??.5)*6);
 v.pg.push({c:Math.random(),m:Math.random(),f,fr:f*ratio,a:amp,ix:1+mt*7,d:Math.exp(-6.9/(ring*SR)),di:Math.exp(-6.9/(ring*.35*SR)),pl:Math.cos((pan+1)*Math.PI/4),pr:Math.sin((pan+1)*Math.PI/4)});}
function orbR(v,p,k,S){const env=tpA(v,k);if(env<0)return 0;
 if(v.cc--<=0){v.cc=ORB_C-1;const nt=tpN(v,p,k,S);v.f=mtof(nt);
  v.T=orbPeriod(p,v.vel);v.e=Math.min(.85,p.ecc??.2);const orbits=Math.floor(v.t/v.T),M=2*Math.PI*(v.t/v.T-orbits);const th=orbKep(M,v.e);v.th=th;
  const mo=Math.max(1,Math.min(4,Math.round(p.mon??1)));const idx=orbits*mo+Math.floor(((th+2*Math.PI)%(2*Math.PI))*mo/(2*Math.PI)+1e-9);
  /* 손을 떼면 더 울리지 않는다 */if(idx>v.cnt&&!v.rel){const kk=idx%mo;orbPing(v,p,v.f*(kk&&mo>2&&kk%2?2:1),(kk?.62:1)*tpVel(v),Math.sin(th));}v.cnt=Math.max(v.cnt,idx);
  /* 도플러: 아래에서 듣는다. 위아래 속도 성분 ∝ -sinθ·(가까울수록 빠름) */const sp=(1+v.e*Math.cos(th))/Math.sqrt(1-v.e*v.e);v.dop=1+(p.dop??.3)*.025*Math.sin(th)*sp;v.hg=(.75-.25*Math.cos(th));}
 let l=0,r=0;for(let i=v.pg.length-1;i>=0;i--){const q=v.pg[i];q.m+=q.fr*ISR;if(q.m>=1)q.m-=1;q.c+=q.f*ISR;if(q.c>=1)q.c-=1;const s=Math.sin(2*Math.PI*(q.c+q.ix*.16*Math.sin(2*Math.PI*q.m)))*q.a;q.a*=q.d;q.ix*=q.di;l+=s*q.pl;r+=s*q.pr;if(q.a<1e-5)v.pg.splice(i,1);}
 const hum=p.hum??.15;let hm=0;if(hum>0){v.hp+=v.f*v.dop*ISR;if(v.hp>=1)v.hp-=1;hm=Math.sin(2*Math.PI*v.hp)*hum*.35*v.hg*env;}
 v.t+=ISR;const g=.8;v.sd=(l-r)*.5*g;let out=((l+r)*.5+hm)*g;
 if(v.rel&&!v.pg.length&&env<.02)v.dead=true;return out;}
Object.assign(ENG,{orb:[orbI,orbR]});POLY.orb=8;

/* ---------------- Sequential Prophet-5 Rev 3 (p5) ----------------
   기준: Sequential Prophet-5 Users Guide(2020, Rev4 재발매판, Rev3 모드 설명 포함), sdiy.info Prophet-5 항목(Rev3 부품표: CEM3340 VCO, CEM3320 VCF, CEM3310 EG, CA3280 VCA)
     https://sequential.com/product/prophet-5/  https://sdiy.info/wiki/Sequential_Circuits_Prophet-5
   - 5보이스, 보이스마다 VCO 2개(CEM3340). OSC A: 톱니와 가변 펄스(동시에 켤 수 있음). OSC B: 톱니, 삼각, 가변 펄스(동시에)
   - FREQUENCY는 4옥타브를 반음 단위로. OSC B FINE은 위로 거의 반음. B의 LO FREQ(LFO로 씀), KEYBOARD 끄기(건반 무시)
   - SYNC: OSC A가 OSC B에 동기된다(B가 한 주기를 시작할 때마다 A를 처음으로). 사용 설명서 그대로
   - 믹서: OSC A, OSC B, 화이트 노이즈
   - 필터: CEM3320 4극 24dB 저역 통과, RESONANCE 최대에서 자기 발진. KEYBOARD off/half/full. ENV AMOUNT 0–10
   - 엔벨로프 2개(CEM3310 ADSR). Rev3의 Curtis 엔벨로프는 SSM보다 곡선이 강하다(설명서): 어택은 목표가 피크보다 높은 RC 충전
   - POLY-MOD: 출처 FILTER ENV, OSC B(파형 선택이 그대로 반영) → 목적지 FREQ A, PW A, FILTER. 보이스마다 따로 걸린다
   - LFO: 톱니, 삼각, 사각(동시에 켤 수 있음). 삼각은 양극, 톱니와 사각은 양(+)쪽만(설명서). WHEEL-MOD SOURCE MIX로 LFO와 노이즈를 섞어
     FREQ A, FREQ B, PW A, PW B, FILTER로. INITIAL AMOUNT는 늘 걸리고 모드 휠이 더한다. 노이즈 출처는 핑크(sdiy)
   - UNISON: 5보이스를 한 음에 겹친다. 글라이드는 보이스마다. RELEASE 스위치를 끄면 두 엔벨로프의 릴리스가 가장 짧게
   - 보이스 허용 오차: 보이스 카드마다 음정·컷오프·엔벨로프 시간이 조금씩 다르다(보정 트리머 45개, sdiy). 슬롯별 고정 편차로 둔다
   - 근사: 노브 눈금 → 실제 값(컷오프 20Hz–20kHz 10옥타브, 엔벨로프 어택 1ms–10s, 디케이·릴리스 4ms–15s, LFO 0.04–20Hz,
     ENV AMOUNT 최대 8옥타브, 폴리모드 깊이: FREQ A 4옥타브/단위, FILTER 6옥타브/단위, PW A ±45%), LO FREQ 배율(1/256), 동기 경계 보정 */
const P5V=5;
function p5I(v,p,S){v.S=S;const T=abTol(S,'p5tol',P5V);v.pc=v.tn;v.fe=new ABEnv();v.ae=new ABEnv();v.fe.on();v.ae.on();
 const uni=(p.uni|0)>0;const n=uni?P5V:1;const base=uni?0:abSlot(S,'p5tol',P5V);v.u=[];
 for(let i=0;i<n;i++){const t=T[(base+i)%P5V];v.u.push({pa:Math.random(),pb:Math.random(),f:new ABLad(),t});}
 v.ts=uni?1:v.u[0].t.t;v.ug=1/Math.sqrt(n);}
function p5RT(v){v.fe.on();v.ae.on();}
function p5Rel(v){v.fe.off();v.ae.off();}
function p5R(v,p,k,S){
 v.pc=k.p5gl>0?v.tn+k.p5gl*(v.pc-v.tn):v.tn;v.cn=v.pc;/* 글라이드: 피치 CV의 RC */
 const ts=v.ts,rl=(p.rel??1)>0;
 const fe=v.fe.tick(0,k.p5fa*ts,0,k.p5fd*ts,ab10(p.fs??5),rl?k.p5fr*ts:.004);
 const ae=v.ae.tick(0,k.p5aa*ts,0,k.p5ad*ts,ab10(p.as??10),rl?k.p5ar*ts:.004);
 if(v.ae.st===0){v.dead=true;return 0;}
 const wm=S.p5wm;/* 휠 모드 신호(LFO·노이즈 혼합 × 양) */
 const tol=ab10(p.tol??3);const kt=[0,.5,1][p.kbd|0];
 let out=0;
 for(let i=0;i<v.u.length;i++){const u=v.u[i];
  /* OSC B */
  const nb=((p.bkb??1)>0?v.pc:48)+(p.bfr||0)+ab10(p.bfi)*.9+u.t.b*tol+S.bend+((p.wfb|0)?wm*12:0);
  const fb=mtof(nb)*((p.blo|0)?1/256:1),db=fb*ISR;
  u.pb+=db;let wrap=false;if(u.pb>=1){u.pb-=1;wrap=true;}
  const pwb=cl(ab10(p.bpw??5)+((p.wpb|0)?wm*.45:0),.01,.99);
  let ob=0;if(p.bsw|0)ob+=sawB(u.pb,db);if(p.btr|0)ob+=1-4*Math.abs(u.pb-.5);if(p.bsq|0)ob+=sqB(u.pb,db,pwb);
  /* 폴리모드 합: FILTER ENV 양 × 엔벨로프 + OSC B 양 × B 출력 */
  const pm=fe*ab10(p.pmf)+ob*ab10(p.pmo);
  /* OSC A */
  const na=v.pc+(p.afr||0)+u.t.a*tol+S.bend+((p.pda|0)?pm*48:0)+((p.wfa|0)?wm*12:0);
  const fa=mtof(na),da=fa*ISR;
  u.pa+=da;if(u.pa>=1)u.pa-=Math.floor(u.pa);else if(u.pa<0)u.pa-=Math.floor(u.pa);
  if((p.sync|0)&&wrap)u.pa=u.pb*da/db;/* B가 주기를 시작한 순간 A를 처음으로(넘친 만큼은 A 속도로 환산) */
  const pwa=cl(ab10(p.apw??5)+((p.ppw|0)?pm*.45:0)+((p.wpa|0)?wm*.45:0),.01,.99);
  let oa=0;if(p.asw??1)oa+=sawB(u.pa,da);if(p.asq|0)oa+=sqB(u.pa,da,pwa);
  const nz=Math.random()*2-1;
  const mix=(oa*(p.ma??10)+ob*(p.mb||0)+nz*(p.mn||0)*.8)/10*.5+tiny();
  /* 필터 CV: 컷오프 노브, ENV AMOUNT, 건반, 폴리모드, 휠 모드, 보이스 편차 (옥타브) */
  const oc=(p.cut??5)+fe*ab10(p.fenv)*8+kt*(v.pc-48)/12+((p.pfl|0)?pm*6:0)+((p.wfl|0)?wm*3:0)+u.t.f*tol;
  const y=u.f.run(mix,20*Math.pow(2,oc),ab10(p.res)*1.04,.9);
  out+=y;}
 return out*v.ug*ae*.75;}
function p5Prep(S,p,k){k.p5fa=kn(p.fa??0,.001,10);k.p5fd=kn(p.fd??5,.004,15);k.p5fr=kn(p.fr??5,.004,15);
 k.p5aa=kn(p.aa??0,.001,10);k.p5ad=kn(p.ad??5,.004,15);k.p5ar=kn(p.ar??5,.004,15);
 k.p5gl=(p.gl||0)>0?Math.exp(-1/(kn(p.gl,.001,2)*SR)):0;k.p5lr=kn(p.lfr??5,.04,20);
 p.mode=(p.uni|0)>0?1:0;/* UNISON: 한 음(마지막 음 우선), 엔벨로프는 새 음마다 다시 */}
function p5Lfo(S,p,k){S.p5ph=(S.p5ph||0)+k.p5lr*ISR;if(S.p5ph>=1)S.p5ph-=1;const ph=S.p5ph;
 let l=0,c=0;if(p.lsw|0){l+=ph;c++;}if(p.ltr??1){l+=1-4*Math.abs(ph-.5);c++;}if(p.lsq|0){l+=ph<.5?1:0;c++;}if(c)l/=c;
 if(!S.p5pk)S.p5pk={pk:new Float64Array(7)};const pn=mgPink(S.p5pk,Math.random()*2-1)*3;
 const mx=ab10(p.wmx);const src=(1-mx)*l+mx*pn;S.p5wm=src*cl(ab10(p.lia)+S.mw,0,1);}
Object.assign(ENG,{p5:[p5I,p5R,p5Rel,p5RT]});POLY.p5=P5V;HOOK.p5={prep:p5Prep,lfo:p5Lfo,post:(S,p,k,L,R,n)=>abDC(S,'p5dc',L,R,n)};

/* ---------------- Pigments 스타일 (pgm) ----------------
   기준: Arturia Pigments 사용 설명서(Engines, Wavetable engine, Analog engine, Filters, Routing 장)
   - 엔진 두 개를 섞는다. 여기서 엔진 1 = Wavetable, 엔진 2 = Analog(설명서의 두 가지 기본 엔진 종류)
   - Wavetable 엔진: 위치(POSITION), 모듈레이터 발진기(COARSE, 사인)로 FM(선형·지수), 위상 변조, 링 모듈레이션, 위상 왜곡(PD), 웨이브폴딩, 유니슨(Classic, Super, Chord)
   - Analog 엔진: 발진기 3개(톱니, 사각(PW), 삼각, 사인), OSC2를 OSC1에 하드 싱크, OSC3 → OSC1·2 FM, 노이즈, 엔진 볼륨
   - 엔진마다 FILTER MIX(필터 1 ↔ 필터 2로 보내는 비율), 필터 라우팅 병렬/직렬(직렬이면 필터 1 출력이 필터 2로)
   - 필터 종류: Multimode, SEM, Mini, Jup-8, Comb, Phaser, Formant
   근사
   - 원래 웨이브테이블 대신 앱 표 18종, PD·웨이브폴드 곡선, 모듈레이터는 보이스마다 사인 하나(유니슨 보이스마다가 아님)
   - Analog 엔진 유니슨 없음, OSC3 싱크 없음(OSC3은 FM 소스로 먼저 돈다), Sample·Harmonic 엔진과 Utility 엔진 없음, 필터 모델은 공용 SVF·래더·콤·페이저·포먼트로 근사
   - 변조 행렬 대신 고정 목적지(ENV2 → 컷오프·위치, LFO1 → 위치·컷오프·피치, LFO2 → 변조 양·컷오프 2), 엔벨로프 곡선 */
function pgPD(a,ph){const d=.5-a*.48;return ph<d?ph*.5/d:.5+(ph-d)*.5/(1-d);}
/* 필터 종류 → 공용 필터: m(0–1) = 모드/모프 노브 */
function pgF(F,x,t,fc,r,m,drv){switch(t){
 case 0:return F.run(x,2,fc,r,m,drv*3);/* multimode 24dB, LP→BP→HP */
 case 1:return F.run(x,1,fc,r,m,drv*3+.2);/* SEM 12dB 모프 */
 case 2:return F.run(x,7,fc,r,4,1+drv*3);/* mini 래더 */
 case 3:return F.run(x,7,fc,r,m<.5?2:4,.5+drv*3);/* jup-8: 12/24dB */
 case 4:return F.run(x,m<.5?9:10,fc,r,0,0);
 case 5:return F.run(x,12,fc,r,0,0);
 case 6:return F.run(x,11,fc,r,m,drv*2);
 default:return x;}}
function pgI(v,p,S){v.S=S;v.P=wtcU(8,null);v.W={o0:0,o1:0,u:0};v.mp=0;v.o1=new AnaOsc();v.o2=new AnaOsc();v.o3=new AnaOsc();v.o3y=0;v.nz=0;
 v.F1=new WtcF();v.F2=new WtcF();v.sl=0;v.e1=new WEnv();v.e2=new WEnv();v.e1.on(1);v.e2.on(1);}
function pgRT(v){v.e1.on(0);v.e2.on(0);}
function pgRel(v){v.e1.off();v.e2.off();}
function pgR(v,p,k,S){glide(v,p,k);
 const ae=v.e1.tick(k.pgE1);if(v.e1.st===0){v.dead=true;return 0;}const e2=v.e2.tick(k.pgE2);
 const L1=S.lfo,L2=S.pgl2;const nb=v.cn+(p.tune||0)+S.bend+L1*(p.vib||0)*2;
 /* ---- 엔진 1: 웨이브테이블 ---- */
 let y1=0,s1=0;const lva=p.lva??.8;
 if(lva>0){const f=mtof(nb+(p.oca||0)),mt=p.wma|0,ma=cl((p.wwa||0)+L2*(p.l2a||0),0,1),pd=cl(p.pda||0,0,1),wf=p.wfa||0;
  v.mp+=f*k.pgMr*ISR;if(v.mp>=1)v.mp-=1;const mo=sn(v.mp);
  const fm=mt===0?1+ma*4*k.pgMr*mo:mt===1?Math.pow(2,ma*2*mo):1;const pm=mt===2?ma*mo:0;
  const T=wtcT(p.wa)[wtcL(f*k.pgXr*(fm>1?fm:1),pd>0?1/(1-pd*.96):1)];wtcPos(v.W,(p.pa??.3)+e2*(p.pea||0)+L1*(p.lpa||0));
  const d=f*fm*ISR,n=k.pgN;let M=0,Sd=0;
  for(let j=0;j<n;j++){let ph=v.P[j]+d*k.pgR[j];ph-=Math.floor(ph);v.P[j]=ph;let q=ph+pm;q-=Math.floor(q);if(pd>0)q=pgPD(pd,q);let y=wtcRd(T,v.W,q);
   if(wf>0)y=Math.sin(y*(1+wf*4)*Math.PI/2);if(mt===3)y*=1-ma+ma*mo;y*=k.pgG[j];M+=y;Sd+=y*k.pgP[j];}
  y1=M*lva;s1=Sd*lva;}
 /* ---- 엔진 2: 아날로그 발진기 3개 ---- */
 let y2=0;const lvb=p.lvb||0;
 if(lvb>0){const b=nb+(p.ocb||0),f1=mtof(b),f2=mtof(b+(p.a2s||0)+(p.a2d||0)/100),f3=mtof(b+(p.a3s??-12)),pw=cl(p.apw??.5,.05,.95),fm=(p.afm||0)*v.o3y;
  const o3=v.o3.run(f3*ISR,p.a3w??0,pw,-1);v.o3y=o3;
  const o1=v.o1.run(Math.max(0,f1*(1+fm*2))*ISR,p.a1w|0,pw,-1),sd=(p.asy|0)?v.o1.wd:-1;
  const o2=v.o2.run(Math.max(0,f2*(1+fm*2))*ISR,p.a2w|0,pw,sd);
  let nz=0;if((p.anz||0)>0){v.nz+=(Math.random()*2-1-v.nz)*.6;nz=v.nz*p.anz;}
  y2=(o1*(p.a1v??.8)+o2*(p.a2v||0)+o3*(p.a3v||0)+nz)*.9*lvb;}
 /* ---- 필터 라우팅 ---- */
 const m1=p.e1f||0,m2=p.e2f??0;const in1=y1*(1-m1)+y2*(1-m2),in2=y1*m1+y2*m2;
 const kt=(p.kt??.3)*(v.cn-60)/12,vc=(v.vel-.7)*(p.vc||0)*4;
 const c1=(p.cut??6000)*Math.pow(2,e2*(p.fe||0)*7+kt+L1*(p.lcut||0)*3+vc+S.mw*2),c2=(p.cut2??2000)*Math.pow(2,e2*(p.fe2||0)*7+kt+L2*(p.l2c||0)*3+vc);
 const f1=pgF(v.F1,in1+tiny(),p.f1t|0,c1,p.res??.2,p.f1m||0,p.drv||0);const ser=(p.frt|0)===1;
 const f2=pgF(v.F2,in2+(ser?f1:0)+tiny(),p.f2t??0,c2,p.res2??.2,p.f2m||0,0);
 const y=(ser?0:f1)+f2;
 const a=1-Math.exp(-2*Math.PI*Math.min(c1,SR*.45)*ISR);v.sl+=(s1-v.sl)*a;
 const g=ae*(.4+.6*v.vel)*.34;v.sd=(v.sd||0)+v.sl*(p.wid??.7)*g;return y*g;}
Object.assign(ENG,{pgm:[pgI,pgR,pgRel,pgRT]});POLY.pgm=8;
const PGCH=[0,4,7,12,16,19,24,28];
HOOK.pgm={prep(S,p,k){wtcNeed(p.wa);
  k.pgE1=wtcEK(k.pgE1,p.a??.02,0,p.d??.6,p.s??.7,p.r??1.2);k.pgE2=wtcEK(k.pgE2,p.fa??.005,0,p.fd??.8,p.fs??.3,p.fr??.5);
  if(!k.pgR){k.pgR=new Float64Array(8);k.pgG=new Float64Array(8);k.pgP=new Float64Array(8);}
  const n=cl(p.uva|0||1,1,8),det=p.uda??.1,um=p.umo|0;k.pgN=n;let mx=1,pw=0;
  for(let j=0;j<n;j++){const u=n>1?(j/(n-1))*2-1:0;let s;
   if(um===1){s=wtcUP(n,j,1)*det*1.2;}/* super: JP-8000식 불규칙 간격, 바깥 보이스가 조금 더 큼 */
   else if(um===2){s=PGCH[j]+u*det*.15;}/* chord: 장3화음을 쌓음 */
   else s=u*det*.75;
   k.pgR[j]=Math.pow(2,s/12);if(k.pgR[j]>mx)mx=k.pgR[j];k.pgG[j]=um===1&&n>1&&Math.abs(u)>.01?1.15:1;pw+=k.pgG[j]*k.pgG[j];k.pgP[j]=u;}
  const g=1/Math.sqrt(pw);for(let j=0;j<n;j++)k.pgG[j]*=g;k.pgXr=mx;k.pgMr=Math.pow(2,(p.mdc||0)/12);k.pgL2=p.l2r??1;},
 lfo(S,p,k){if(!S.pgB)S.pgB={ph:0};S.pgl2=wtcLfo(S.pgB,k.pgL2||1,p.l2w|0);},
 post(S,p,k,L,R,n){dDC(S,L,R,n);}};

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

/* ---------------- Polysix (ps6) ----------------
   기준: Korg Polysix 사용 설명서와 사양표(manualslib.com/manual/631589, 5·9·10·11·14–16·23쪽),
         이펙트 회로 해석(asahi-net.or.jp/~wz4k-tnk/MY/ps6fx.html: MN3004 BBD, NE571 컴팬더, 4069 인버터 LFO 3개)
   - 보이스 6개. VCO 1개: 옥타브 16' 8' 4', 파형 톱니 / PW / PWM. PW·PWM 노브 하나(PW 모드에서는 폭, PWM 모드에서는 깊이), PWM SPEED는 PWM 전용 LFO
   - 서브 발진기 OFF / 1옥타브 아래 / 2옥타브 아래(분주한 사각파). 튠 ±50센트
   - MG: 약 30초 한 주기(0.033Hz)–50Hz, 딜레이 최대 약 8초(모든 건반을 뗐다가 다시 누르면 처음부터), 목적지 VCO / VCF / VCA 중 하나
   - VCF: SSM2044 4극 24dB/oct, 공진 최대에서 자기 발진, EG INT(정·역), KBD TRACK 0–150%
   - EG(ADSR 하나): 어택·디케이·릴리스 각 약 1ms–15s. VCA 모드 EG / GATE, 감쇠기 -10dB–+10dB 11단
   - 이펙트(모노): CHORUS, PHASE, ENSEMBLE. 노브 하나: CHORUS·PHASE는 속도(빨라질수록 깊이가 자동으로 줄어든다), ENSEMBLE은 세기
     BBD 클럭에서 구한 지연: PHASE 0.5–2.6ms(되먹임 없음, 실제로는 플랜저), CHORUS 2.1–4.3ms. ENSEMBLE은 BBD 세 줄
   - 키 모드 POLY, UNISON(6보이스를 한 음에, 조금씩 어긋나게). CHORD MEMORY는 없음
   - 근사: PW 범위(50%–8%), PWM SPEED 범위(0.2–15Hz), MG 깊이(VCO ±1옥타브, VCF ±3옥타브, VCA 100%), MG 파형(삼각),
     VCF 범위(10Hz–20kHz)와 EG INT 최대(8옥타브), 서브 레벨(고정 0.7), 이펙트 LFO 속도와 ENSEMBLE 지연·속도(BBD 클럭 숫자가 공개 자료에서 불완전),
     SSM2044를 트랜지스터 래더 모델로 대신함, 유니즌 디튠(±7센트) */
const PSO=[-12,0,12];
function psI(v,p,S){v.S=S;v.e=new AEnv();v.e.on();v.ga=0;const N=(p.asg|0)===1?6:1;v.u=[];
 for(let i=0;i<N;i++)v.u.push({o:new AnaOsc(),so:new AnaOsc(0),f:new AnaLad(),sc:0,dc:N>1?(i/(N-1)*2-1)*7:0,dr:{}});}
function psRT(v){v.e.on();}function psRel(v){v.e.off();}
function psR(v,p,k,S){glide(v,p,k);const n=v.cn;
 const env=v.e.tick(k.psA,k.psD,(p.s??5)/10,k.psR);const gate=(p.vca|0)===1;v.ga+=((v.e.st===4||v.e.st===0?0:1)-v.ga)*.05;
 if(v.e.st===0&&(!gate||v.ga<1e-4)){v.dead=true;return 0;}
 const mg=S.psl*S.psD*(p.mgl||0)/10,dst=p.mgd|0;const wv=p.wav|0;
 const pw=wv===0?.5:wv===1?.5-(p.pw||0)/10*.42:.5-(p.pw||0)/10*.42*(.5+.5*S.pspw);
 const ev=(p.pol|0)?-env:env;const lc=Math.log2(10)+(p.cut??5)*1.0966+ev*(p.eg||0)*.8+(dst===1?mg*3:0)+(n-60)/12*(p.kbd??3)/10*1.5;
 const fc=Math.pow(2,lc),r=(p.res||0)/10*1.04,sb=p.sub|0;let out=0;const N=v.u.length;
 for(let i=0;i<N;i++){const u=v.u[i];const dr=anaDrift(u.dr,2)+u.dc;
  const dt=Math.min(.45,mtof(n+PSO[p.oct??1]+(p.tune||0)+S.bend+(dst===0?mg*12:0)+dr*.01)*ISR);
  let x=u.o.run(dt,wv===0?0:1,pw,-1);
  /* 서브: 분주기. VCO가 되돌아간 횟수를 세어 2분주(1옥타브)·4분주(2옥타브) 사각을 같은 위상으로 만든다(대역 제한 발진기를 분주 시점에 리셋) */
  if(sb){const dv=sb===1?2:4;let sd=-1;if(u.o.wd>=0){u.sc=(u.sc+1)%dv;if(u.sc===0)sd=u.o.wd;}x+=u.so.run(dt/dv,1,.5,sd)*.7;}
  if(p._mute)x=0;out+=u.f.run(x*.45+tiny(),fc,r,1,4);}
 let amp=gate?v.ga:env;if(dst===2)amp*=1-(.5-.5*S.psl)*S.psD*(p.mgl||0)/10;/* VCA: 트레몰로, 최대에서 100% */
 return out*amp*k.psAt*(N>1?1.3/Math.sqrt(N):.75);}
Object.assign(ENG,{ps6:[psI,psR,psRel,psRT]});POLY.ps6=6;
HOOK.ps6={prep(S,p,k,n){p.mode=(p.asg|0)===1?1:0;
  k.psA=kn(p.a??0,.001,15);k.psD=kn(p.d??5,.001,15);k.psR=kn(p.r??3,.001,15);k.psAt=Math.pow(10,((p.att??5)-5)*2/20);
  k.psMr=kn(p.mgf??5,.033,50);k.psPr=kn(p.pws??5,.2,15);
  /* MG 딜레이: 모든 건반을 떼면 처음으로. 앞 절반 대기, 뒤 절반 서서히(근사) */
  const on=S.vs.some(v=>!v.rel&&!v.dead);S.psdt=on?(S.psdt||0)+n*ISR:0;const T=(p.mgdl||0)/10*8;S.psD=T<=0?1:cl((S.psdt-T*.5)/(T*.5),0,1);},
 lfo(S,p,k){S.psph=((S.psph||0)+k.psMr*ISR)%1;S.psl=1-4*Math.abs(S.psph-.5);S.pspp=((S.pspp||0)+k.psPr*ISR)%1;S.pspw=1-4*Math.abs(S.pspp-.5);},
 post(S,p,k,L,R,n){const fx=p.fx|0,sp=(p.fxs??5)/10;
  if(!S.psb){S.psb=[new AnaBBD(8000,12),new AnaBBD(8000,12),new AnaBBD(8000,12)];S.psq=[0,.333,.667];S.pse=0;}
  for(let i=0;i<n;i++){let x=(L[i]+R[i])*.7071;x=hp1(S,"psdc",x,10);/* 출력 커플링: 펄스의 직류 성분을 뺀다 */let y=x;
   if(fx===1||fx===2){/* CHORUS·PHASE: BBD 한 줄. 노브를 올리면 빨라지고 깊이는 준다 */
    const rt=kn(sp*10,.1,8);S.psq[0]=(S.psq[0]+rt*ISR)%1;const tri=1-4*Math.abs(S.psq[0]-.5),sine=tri*(1.5-.5*tri*tri);const dep=1-.75*sp;
    const lo=fx===1?2.1:.51,hi=fx===1?4.3:2.56,mid=(lo+hi)/2,half=(hi-lo)/2*dep;y=(x+S.psb[0].run(x,mid+half*sine))*.5;}
   else if(fx===3){/* ENSEMBLE: BBD 세 줄, 위상 120°씩 어긋난 느린 LFO + 공통 빠른 LFO. 노브는 세기 */
    const dep=sp;let s=0;S.pse=(S.pse+6*ISR)%1;
    for(let j=0;j<3;j++){S.psq[j]=(S.psq[j]+[.6,.71,.83][j]*ISR)%1;const m=Math.sin(2*Math.PI*S.psq[j]);s+=S.psb[j].run(x,5+dep*(2.5*m+.35*Math.sin(2*Math.PI*(S.pse+j/3))));}
    y=(x+s*.6)*.6;}
   L[i]=R[i]=y*.7071;}}};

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

/* ===================== 전남광주 27 지역 악기: rgn =====================
   광주 5개 구 + 전남 22개 시·군. 지역마다 핵심 합성 방식이 모두 다르다. 그 고장의 성격에서 방식을 골랐고,
   앱의 다른 악기(VA 감산, DX7 FM, 웨이브테이블, 드럼, 피아노, 오르간, EP)와 겹치지 않도록 지역마다 비틀었다.
   역할(pad, lead, pluck, keys, bass, fx)을 나눠 27개가 한 벌의 소리 팔레트가 되게 했다(역할 표는 rgn.defs.js).
   엔진 이름은 'rg_<모델id>' 27개. 노브 q1..q8은 지역마다 뜻이 다르고, 장면(regions.js)의 요소 하나씩을 움직인다.

   지역 → 핵심 방식
   광주 동구   pad   가산 합성 "빛 스펙트럼": 부분음 최대 64개, 색온도 스펙트럼 포락선 변형, 수소 발머 선 스펙트럼, 부분음마다 프리즘 좌우
   광주 서구   pad   그래뉼러 구름: 합성한 유리 알갱이(껍질 모드 3개)를 밀도, 크기, 흩뿌림, 음 흩어짐, 얼림으로
   광주 남구   keys  축음기·테이프 웨이브테이블: 8비트 표 6장, 33⅓회전 와우(0.555Hz)·플러터, 바늘 잡음, 나팔 스피커 대역
   광주 북구   pluck 웨스트코스트 복합 발진기: 두 발진기 사이 FM, 사인 접기(wavefolder), 바크트롤 저역 통과 게이트(LPG)
   광주 광산구 fx    도플러 통과음: 움직이는 음원(기적·제트)의 거리, 시선 속도에 따른 음 이동, 좌우, 공기 흡수, 지면 반사 빗살
   목포        lead  아코디언 프리 리드(뮤제트 세 줄, 16' 리드, 리드 흐름 + 포먼트)와 부표 종
   여수        keys  스틸팬 모달 타격 + 음높이를 올리는 되먹임 시머(옥타브·5도 피치 시프터가 들어간 FDN)
   순천        lead  새 울대(syrinx) 휘파람: 자기 위상 변조 음색, 처프 시작, 트릴, 노래 꾸밈, 둘째 울대
   나주        bass  고압선 험: 전파 정류 사인(전원 험), 자기 변형 버즈, 링 변조, 전압 봉우리에 맞춘 코로나 방전, 전선 공진(도파관)
   광양        bass  되먹임 FM(자기 되먹임 변조기 + 금속 비율) + 금속성 왜곡 + 프레스 타격(쿵, 강판 모드)
   담양        pluck 대나무 마림바(조율한 대 건반 모드 + 대통 공명관), 모달
   곡성        fx    증기: 박자에 맞춘 칙칙 소리(잡음 분출, 출발 가속) + 스스로 우는 화음 기적(헬름홀츠 자려)
   구례        pad   끝없는 범종: 성덕대왕신종 실측 부분음의 비조화 가산 합성 + 같은 부분음이 천천히 숨 쉬는 지속음 바닥
   고흥        lead  장난감 로켓 리드: 테레민 같은 사인(헤테로다인 배음), 발사 '퓨' 음높이 올림과 용수철 출렁, 거품 불꽃, 착지 '보잉'
   보성        keys  위상 왜곡(CZ 공명 파형: 창 함수 × 동기 코사인), DCW 포락, 찻김 숨결
   화순        bass  돌: 서브 베이스(사인 + 한 옥타브 아래) 체비셰프 파형 성형 + 무거운 돌 두드림
   장흥        pad   벡터 합성: 동서남북 네 음원을 나침반 바늘(감쇠 진동)로 섞음
   강진        keys  청자 사발 껍질 모드(모달), 짝 모드 맥놀이, 문지르기
   해남        fx    바람과 파도: 잡음을 배음 자리 공진 필터 묶음으로 깎고, 밀물·썰물 파도와 자갈 소리
   영암        pluck 카플러스-스트롱 뜯은 줄 + 음정 맞춘 메아리(옥타브·5도로 다시 울리는 줄) + 농현·추성·퇴성 꾸밈
   무안        pluck 물방울: 민나르트 거품 공명의 처프(van den Doel 2005), 확률로 떨어지는 물방울
   함평        pluck 나비 날갯짓: 날갯짓 진폭 변조 + 날갯짓마다 화음 음을 하나씩(아르페지오) + 반짝임
   영광        lead  배음 창법(흐미·후메이): 로젠버그 성문 펄스 + 날카로운 둘째 포먼트가 배음을 골라 노래, 성대 아래 울림
   장성        pad   낙엽 소리: 확률 임펄스(잎 부딪힘)가 배음에 맞춘 공진기 묶음을 울려 패드가 된다
   완도        fx    물속 소나 핑: 사인 펄스(처프) × 링 변조, 선체 공진, 물속 저역 통과, 해저 메아리(공용 핑퐁 지연)
   진도        pad   운림산방 먹 번짐: 부드러운 DSF(이산 합 공식) 음원이 시간에 따라 계수가 커지는 올패스 확산망을 지나며 번진다
   신안        lead  1004개 사인 떼: 보이스마다 251개(네 음이면 1004개) 사인이 배음 둘레에 흩어져 떠돌고, 소금 결정처럼 반짝임
   공용 후처리: 지역마다 크기·잔향·밝기가 다른 4선 FDN 공간, 광주 5개 구는 프리즘(대역을 나눠 시간·좌우로 펼침) */
const RG2PI=2*Math.PI;
/* 위상 지연: 1차 올패스 (a+z⁻¹)/(1+a·z⁻¹)의 위상(라디안), 1극 저역 통과 (1-b)/(1-b·z⁻¹)의 위상 지연 */
const rgApTh=(a,w)=>w-2*Math.atan(a*Math.sin(w)/(1+a*Math.cos(w)));
const rgLpTh=(b,w)=>Math.atan2(b*Math.sin(w),1-b*Math.cos(w));
const rgLpM=(b,w)=>(1-b)/Math.sqrt(1-2*b*Math.cos(w)+b*b);
function rgThiran(d,w){/* 위상 지연이 d(0.5–1.5표본)가 되는 1차 올패스 계수 */let lo=-.999,hi=.999;for(let i=0;i<40;i++){const c=(lo+hi)/2;if(rgApTh(c,w)/w>d)lo=c;else hi=c;}return(lo+hi)/2;}
/* 표 사인: 위상 q는 0–1 */
const rgS=q=>{const x=q*4096,i=x|0;return SIN[i]+(SIN[i+1]-SIN[i])*(x-i);};
const rgN=()=>Math.random()*2-1;
/* ---- 모달 공진기 묶음(2극 감쇠 진동의 합) ---- */
class RgMB{constructor(n,nm){this.nm=nm;this.n=0;this.a1=new Float64Array(n);this.a2=new Float64Array(n);this.g=new Float64Array(n);this.y1=new Float64Array(n);this.y2=new Float64Array(n);this.w=new Float64Array(n);this.t=new Float64Array(n);this.cap=n;}
 add(f,amp,t60){if(this.n>=this.cap||f<20||f>SR*.46||!(amp>0))return -1;const i=this.n++;const w=RG2PI*f*ISR;this.w[i]=w;this.t[i]=t60;const r=Math.exp(-6.9078/(Math.max(.005,t60)*SR));
  /* nm: 공진 필터로 쓸 때(다른 소리를 받아 울림) 공진점 이득을 amp로. 아니면 충격 하나에 진폭 amp */this.g[i]=this.nm?amp*2*(1-r)*Math.sin(w):amp*Math.sin(w);this.set(i,t60);return i;}
 set(i,t60){const r=Math.exp(-6.9078/(Math.max(.005,t60)*SR));this.a1[i]=2*r*Math.cos(this.w[i]);this.a2[i]=-r*r;}
 damp(T){for(let i=0;i<this.n;i++)if(this.t[i]>T){this.t[i]=T;this.set(i,T);}}
 tick(x){let y=0;const a1=this.a1,a2=this.a2,y1=this.y1,y2=this.y2,g=this.g;for(let i=0;i<this.n;i++){const v=a1[i]*y1[i]+a2[i]*y2[i]+x;y2[i]=y1[i];y1[i]=v;y+=v*g[i];}return y;}}
/* 모드 표 [비율, 크기, t60 배율, 맥놀이 Hz]. 맥놀이가 있으면 두 공진기로 나눈다(비대칭으로 갈라진 짝 모드) */
function rgModes(mb,f,tab,t60,tilt){let s=0;for(const m of tab){const fr=f*m[0];if(fr>SR*.46)continue;const a=m[1]*Math.pow(m[0],-(tilt||0));const T=t60*m[2];
  if(m[3]){mb.add(fr-m[3]*.5,a*.5,T);mb.add(fr+m[3]*.5,a*.5,T);}else mb.add(fr,a,T);s+=a;}return s;}
/* 말렛(올린 사인 힘 펄스). 기본음에서 받는 크기가 1이 되도록 맞춘다 */
function rgHit(v,T,f0,nz){const N=Math.max(2,Math.round(T*SR));v.hN=N;v.hI=0;v.hNz=nz||0;let re=0,im=0;const w=RG2PI*f0*ISR;
 let dc=0;for(let i=0;i<N;i++){const x=Math.sin(Math.PI*(i+.5)/N);re+=x*Math.cos(w*i);im+=x*Math.sin(w*i);dc+=x;}v.hG=1/Math.max(Math.hypot(re,im),dc*.25);}
function rgHx(v){if(v.hI>=v.hN)return 0;const i=v.hI++;let x=Math.sin(Math.PI*(i+.5)/v.hN)*v.hG;if(v.hNz)x+=rgN()*v.hNz*(1-i/v.hN);return x;}
/* ---- 줄 도파관(카플러스-스트롱 고리): 지연선 + Thiran 분수 지연 + 1극 손실. 손실 필터의 위상 지연을 기본음에서 빼서 음정이 정확 ---- */
class RgStr{constructor(f,t60,b){this.b=b;const w0=RG2PI*f*ISR;
  this.g=Math.min(.99995,Math.exp(-6.9078/(t60*f))/rgLpM(b,w0));const Dr=SR/f-rgLpTh(b,w0)/w0;
  const N=Math.max(2,Math.floor(Dr-.5));this.c=rgThiran(Dr-N,w0);this.N=N;this.B=N+Math.ceil(N*.15)+4;this.buf=new Float32Array(this.B);this.w=0;this.tx=0;this.ty=0;this.ly=0;this.f=f;this.md=0;}
 /* md: 고리 길이를 표본 단위로 늘이거나 줄인다(농현, 추성). 0이면 정수 읽기 + Thiran으로 정확한 음 */
 tick(x){let r=this.w-this.N;let y;if(this.md){let q=r-this.md;while(q<0)q+=this.B;const i=q|0,fr=q-i;y=this.buf[i%this.B]*(1-fr)+this.buf[(i+1)%this.B]*fr;}else{if(r<0)r+=this.B;y=this.buf[r];}
  const t=this.c*y+this.tx-this.c*this.ty;this.tx=y;this.ty=t;y=t;
  this.ly=(1-this.b)*y+this.b*this.ly;y=this.ly*this.g;this.buf[this.w]=y+x;this.w++;if(this.w>=this.B)this.w=0;return y;}
 setT60(t60){const w0=RG2PI*this.f*ISR;this.g=Math.min(this.g,Math.exp(-6.9078/(t60*this.f))/rgLpM(this.b,w0));}}
/* ---- 포먼트(공진 대역) 필터 묶음 ---- */
function rgForm(list){return list.map(([f,q,g])=>({s:new SVF(),g:gtan(f),k:1/q,a:g}));}
function rgFormRun(F,x){let y=0;for(const o of F){o.s.run(x,o.g,o.k);y+=o.s.bp*o.a;}return y;}
/* ---- 공용 보이스 처리 ---- */
const rgF=(v,p,tr)=>mtof(v.n+(p.tune||0)+(tr||0)+(v.ofs||0));
function rgPan(v,p,f){const pan=cl(Math.log2(f/260)/3,-1,1)*(p.wid??.5);v.pl=Math.cos((pan+1)*Math.PI/4);v.pr=Math.sin((pan+1)*Math.PI/4);}
/* 처음 최대 크기보다 80dB 작아진 채로 80ms가 지나면 끝 */
function rgDone(v,y,minT){const a=Math.abs(y);if(a>v.pk)v.pk=a;if(v.t>SR*(minT||.12)&&a<Math.max(2e-6,v.pk*1e-4)){if(++v.q>SR*.08)v.dead=true;}else v.q=0;}
/* 지속음 엔벨로프: 차오름 a초(1극), 떼면 p.r초 */
function rgEnvI(v,a){v.ev=0;v.ka=1-Math.exp(-1/(Math.max(.002,a)*SR*.3));v.kr=0;}
function rgEnv(v,p,keep){if(!v.rel){v.ev+=(1.0001-v.ev)*v.ka;if(v.ev>1)v.ev=1;}else{if(!v.kr)v.kr=Math.exp(-6.9078/(Math.max(.02,p.r??.5)*SR));v.ev*=v.kr;if(v.ev<1e-4){v.ev=0;if(!keep)v.dead=true;}}return v.ev;}
function rgVib(v,rate,depth,delay){v.vph=(v.vph||Math.random())+rate*ISR;if(v.vph>1)v.vph-=1;const d=depth*Math.min(1,Math.max(0,(v.t*ISR-(delay||0))/.5));return Math.pow(2,rgS(v.vph)*d/1200);}
/* 직류 막기(약 40Hz 1차 고역 통과) */
function rgDc(v,x){const y=x-(v.dcx||0)+.995*(v.dcy||0);v.dcx=x;v.dcy=y;return y;}
/* 좌우 자리(-1..1) → 두 이득 */
const rgPG=pan=>[Math.cos((cl(pan,-1,1)+1)*Math.PI/4)*1.4142,Math.sin((cl(pan,-1,1)+1)*Math.PI/4)*1.4142];
/* 건반을 누르고 있는 보이스가 있는지(공용 생성기: 곡성 칙칙, 해남 파도, 남구 바늘 잡음) */
function rgAct(S){for(const v of S.vs)if(!v.rel&&!v.dead&&!v.kill)return 1;return 0;}
/* 한 블록 안의 표본 번호: HOOK.lfo가 표본마다 하나씩 올린다. 보이스는 공용 버스 S.rgB[S.rgI]에 보낼 몫을 더한다 */
function rgSend(S,x){const i=S.rgI;if(i>=0&&i<128)S.rgB[i]+=x;}

/* =========================== 지역 정의 ===========================
   각 지역: I(v,p,S) 초기화, T(v,p,S) 표본 하나(반환값 = 가운데 소리, v.sd = 좌우 차이), L(v,p) 건반 뗌,
   post(S,p,L,R,n) 블록 후처리(선택), bus: 공용 버스 사용, room=[크기, 잔향 초, 고역 감쇠, 기본 섞임], g=출력 보정 */
const RGN={};
const RG_SHELL=(()=>{const r=[];const b=2*3/Math.sqrt(5);for(let n=2;n<=7;n++)r.push(n*(n*n-1)/Math.sqrt(n*n+1)/b);return r;})();/* 얇은 반구 껍질 (n,0) 굽힘 모드(Rayleigh) */
const RG_FREE=[1,2.756,5.404,8.933,13.34,18.64];/* 양끝 자유 막대(Euler–Bernoulli) */

/* ===== 광주 동구 (pad): 가산 합성 "빛 스펙트럼". 5·18민주광장 분수와 시계탑, 국립아시아문화전당 =====
   기본음의 정수배 부분음(늘임 B가 있으면 √(1+B·h²)만큼 위로)을 최대 64개 더한다. 부분음 자리를 로그 주파수로 '색'(빨강→보라)에 놓고
   - 색온도(q1): 스펙트럼 포락선의 봉우리와 기울기. 낮으면 따뜻한 흑체(아래 부분음), 높으면 푸른 빛(위 부분음)
   - 변형(q2): 색온도를 천천히 흔들고, 스펙트럼을 따라 흐르는 밝기 물결(무지개가 흐르듯)
   - 선 스펙트럼(q3): 수소 발머 계열 Hα..Hε 선의 주파수 비 1 : 1.35 : 1.512 : 1.6 : 1.653 (1/λ ∝ 1/4 − 1/n², n=3..7) 자리의 부분음만 밝게
   - 반짝임(q4) 위 부분음 하나가 잠깐 밝아짐, 프리즘(q5) 부분음마다 좌우(빨강 왼쪽, 보라 오른쪽), 늘임(q6), 흐림(q7) 부분음마다 느린 음 흔들림(코러스),
   - 새벽(q8): 위 부분음일수록 늦게 차오른다(해가 뜨며 빛이 푸른 쪽으로 번짐)
   진폭과 주파수는 64표본마다 다시 구하고(진폭은 그 사이를 직선으로), 부분음은 복소 회전(재귀 사인 발진기)으로 돈다 */
const RG_BALL=[1,1.35,1.512,1.6,1.653].map(Math.log2);
function rgDongCtl(v,p,S){const t=v.t*ISR;v.mph+=64*ISR*(.02+p.q2*.22);const c=cl(p.q1+p.q2*.3*Math.sin(v.mph*RG2PI),0,1);v.fb=v.f*S.rgBn*ISR;
 const P=.04+c*.72,W=.13+.2*(1-c),tilt=1.6-c*1.05,lb=1.5+c*2.3;const NP=v.NP,tg=v.tg;let s2=0;
 for(let k=0;k<NP;k++){const u=v.u[k],h=k+1;let e=Math.pow(h,-tilt)*.8+Math.exp(-(((u-P)/W)**2))*.45*Math.pow(h,-.4);
  if(p.q3>.01){const lr=v.lr[k]-lb;let ln=0;for(let j=0;j<5;j++){const d=(lr-RG_BALL[j])*16;ln+=Math.exp(-d*d)*(1-j*.13);}e=e*(1-p.q3*.65)+ln*p.q3*.7*Math.pow(h,-.25);}
  if(p.q2>.01)e*=1+p.q2*.55*Math.sin(RG2PI*(v.mph*2.5-u*2.2));
  s2+=e*e;
  if(p.q8>.01&&k){const ta=p.q8*(.03+u*2.4);if(t<ta)e*=t/ta;}
  if(v.tw[k]>.002){e*=1+v.tw[k]*5;v.tw[k]*=.93;}
  const dt=(p.q7>.01&&k)?p.q7*.0035*Math.sin(RG2PI*(v.dr[k]*t+v.dq[k])):0;const w=RG2PI*v.fb*v.r[k]*(1+dt);v.cs[k]=Math.cos(w);v.sn[k]=Math.sin(w);const re=v.re[k],im=v.im[k],m=1.5-.5*(re*re+im*im);v.re[k]=re*m;v.im[k]=im*m;tg[k]=e;}
 if(p.q4>.01&&NP>2&&Math.random()<p.q4*.45){v.tw[1+Math.floor((NP-1)*(.25+.75*Math.random()))]=1;}
 const nm=.45/Math.sqrt(s2+1e-9);for(let k=0;k<NP;k++)v.da[k]=(tg[k]*nm-v.a[k])/64;}
RGN.gj_dong={pz:1,room:[.8,2.6,.35,.32],g:0.92,poly:8,
 I(v,p,S){const f=rgF(v,p);v.f=f;const B=p.q6*p.q6*8e-4;const r=[];for(let h=1;h<=64;h++){const x=h*Math.sqrt((1+B*h*h)/(1+B));if(x*f*1.03>SR*.45)break;r.push(x);}const NP=Math.max(1,r.length);v.NP=NP;
  const A=n=>new Float64Array(n);v.r=Float64Array.from(r.length?r:[1]);v.lr=v.r.map(Math.log2);v.re=A(NP);v.im=A(NP);v.cs=A(NP);v.sn=A(NP);v.a=A(NP);v.da=A(NP);v.tg=A(NP);v.u=A(NP);v.tw=A(NP);v.dr=A(NP);v.dq=A(NP);v.gl=A(NP);v.gr=A(NP);
  for(let k=0;k<NP;k++){const q0=Math.random()*RG2PI;v.re[k]=Math.cos(q0);v.im[k]=Math.sin(q0);v.u[k]=Math.min(1,v.lr[k]/5.5);v.dr[k]=.12+Math.random()*.5;v.dq[k]=Math.random();
   /* 프리즘: 낮은 부분음(빨강)은 왼쪽, 높은 부분음(보라)은 오른쪽. 이웃 부분음을 조금씩 엇갈려 넓게 */const pan=k?(v.u[k]*2-1)*p.q5*1.1+(k%2?.15:-.15)*p.q5:0;const G=rgPG(pan);v.gl[k]=G[0];v.gr[k]=G[1];}
  v.cnt=0;v.mph=Math.random();rgEnvI(v,.03+p.q8*.6);rgPan(v,p,f);},
 T(v,p,S){if(--v.cnt<=0){v.cnt=64;rgDongCtl(v,p,S);}const e=rgEnv(v,p);let L=0,R=0;const NP=v.NP,re=v.re,im=v.im,cs=v.cs,sn=v.sn,a=v.a,da=v.da,gl=v.gl,gr=v.gr;
  for(let k=0;k<NP;k++){const r=re[k],m=im[k],c=cs[k],z=sn[k];re[k]=r*c-m*z;const q=r*z+m*c;im[k]=q;const s=q*a[k];a[k]+=da[k];L+=s*gl[k];R+=s*gr[k];}
  v.t++;v.sd=(L-R)*.5*e;return(L+R)*.5*e;},
 L(v,p){}};

/* ===== 광주 서구 (pad): 유리 알갱이 그래뉼러 구름. 상무지구 유리 빌딩, 김대중컨벤션센터 =====
   녹음한 소리 대신 알갱이 하나하나를 합성한다: 유리 껍질 모드 1 : 2.32 : 4.25 (Rayleigh, 위 표 RG_SHELL) 세 사인에 창 함수.
   알갱이는 보이스의 기준 위상에서 시작해서(위상 맞춤) 겹쳐도 서로 지우지 않고 음정이 정확하다.
   밀도(q1) 초당 알갱이 수, 크기(q2) 알갱이 길이 20–620ms, 유리(q3) 창 모양(부드러운 한 → 땡 치는 유리)과 윗모드, 흩뿌림(q4) 시간·좌우 흩어짐,
   흐름(q6) 알갱이 안에서 음이 미끄러짐(지나가는 차 불빛), 흩어짐(q7) 옥타브·5도로 흩어지는 음, 얼림(q8) 미리 뽑아 둔 8개 알갱이 순서를 되풀이(멈춘 장면) */
const RG_SCAT=[12,7,19,-12,24,5];
RGN.gj_seo={pz:1,room:[.65,2.2,.25,.3],g:0.52,poly:6,
 I(v,p){const f=rgF(v,p);v.f=f;v.G=[];v.nx=0;v.fz=[];v.mp=Math.random();for(let i=0;i<8;i++)v.fz.push([Math.random(),Math.random()*2-1,Math.random(),Math.random()]);v.fi=0;rgEnvI(v,.08+p.q2*.25);rgPan(v,p,f);},
 T(v,p,S){const e=rgEnv(v,p,1);
  if(--v.nx<=0&&v.ev>.01){const dens=3+p.q1*p.q1*60,size=.02+p.q2*p.q2*.6;const fz=v.fz[v.fi++&7];const uf=Math.random()<p.q8;
   const rs=uf?fz[0]:Math.random(),rp=uf?fz[1]:rgN(),rj=uf?fz[2]:Math.random(),rt=uf?fz[3]:Math.random();
   let st=0;if(rs<p.q7*.75)st=RG_SCAT[Math.floor(rs/(p.q7*.75)*6)%6];const gf=v.f*S.rgBn*Math.pow(2,(st+(rj-.5)*p.q7*.25)/12);
   const T=Math.max(64,size*SR*(uf?1:.75+.5*rt));if(gf<SR*.4&&v.G.length<32){const G=rgPG(rp*(.15+p.q4*.85));const nrm=1/Math.sqrt(Math.max(1,dens*size*.6));
    const rr=gf/(v.f*S.rgBn),q0=(v.mp*rr)%1;v.G.push({p1:q0,p2:(q0*2.32)%1,p3:(q0*4.25)%1,i1:gf*ISR,k:Math.pow(2,(rj-.5)*p.q6*1.2/12/T),t:0,T,gl:G[0],gr:G[1],a:nrm*(.6+.4*rt),b2:.12+p.q3*.35,b3:p.q3*.22,at:.5-.44*p.q3});}
   v.nx=SR/dens*(uf?1:Math.max(.1,1+p.q4*.9*rgN()));}
  v.mp+=v.f*S.rgBn*ISR;if(v.mp>=1)v.mp-=1;let L=0,R=0;const G=v.G;for(let i=G.length-1;i>=0;i--){const g=G[i];const x=g.t/g.T;if(x>=1){G.splice(i,1);continue;}g.t++;
   const w=x<g.at?Math.sin(x/g.at*1.5708)**2:((1-x)/(1-g.at))**2;g.i1*=g.k;g.p1+=g.i1;if(g.p1>=1)g.p1-=1;g.p2+=g.i1*2.32;if(g.p2>=1)g.p2-=1;g.p3+=g.i1*4.25;if(g.p3>=1)g.p3-=1;
   const s=(rgS(g.p1)+(rgS(g.p2)*g.b2+rgS(g.p3)*g.b3)*(1-x))*w*g.a;L+=s*g.gl;R+=s*g.gr;}
  v.t++;if(v.rel&&v.ev<.01&&!G.length)v.dead=true;v.sd=(L-R)*.5*e;return(L+R)*.5*e;},
 L(v,p){}};

/* ===== 광주 남구 (keys): 축음기·테이프 웨이브테이블. 양림동 펭귄마을의 옛 물건들, 선교사 사택 =====
   한 주기 표 6장(오르골, 장난감 피아노, 리드 오르간, 옛 노래 목소리 '아', 나팔, 클라리넷)을 배음 조리법으로 만들고 8비트(127단계)로 깎는다.
   표는 음마다 쓸 수 있는 배음 수(48, 32 … 1)에 맞춰 한 번 만들어 두고 함께 쓴다(높은 음에서 접힘 없음).
   표(q1) 자리, 와우(q2): LP 33⅓회전 = 0.555Hz로 도는 판의 편심(진짜 와우 주기) + 느린 흔들림, 비트(q3) 표본 유지와 단계 깎기,
   바늘 잡음(q4) 탁탁 튀는 소리와 한 바퀴마다 한 번 톡, 플러터(q6) 7.5Hz, 바램(q7) 치는 순간 밝은 표에서 어두운 표로 미끄러짐(건반다운 소리),
   나팔(q8) 옛 스피커 대역(고역·저역 자름 + 나팔 공진 900·2300Hz)과 모노로 좁힘. 와우·플러터·잡음·스피커는 판 하나를 같이 쓰므로 공용(블록 단위) */
const RG_NAMT=[h=>h===1?1:h===2?.55:h===4?.3:h===3?.05:h===8?.08:0,
 h=>Math.pow(h,-1.1)*(h===2?1.5:1)*(h%5===0?.3:1),
 h=>h===1?.8:.75/h*(h%2?1:.55),
 h=>{const q=h*220;return Math.exp(-(((q-650)/230)**2))+.55*Math.exp(-(((q-1100)/280)**2))+.25*Math.exp(-(((q-2600)/400)**2))+(h===1?.3:0);},
 h=>Math.pow(h,-.5)*Math.exp(-(((h-5)/4.5)**2))+(h===1?.4:0),
 h=>h%2?1/h:.12/h];
const RG_NAMC={};const RG_NAMH=[48,32,24,16,12,8,6,4,3,2,1];
function rgNamTab(f){const lim=Math.floor(SR*.45/(f*1.03));const H=RG_NAMH.find(x=>x<=lim)||1;if(RG_NAMC[H])return RG_NAMC[H];
 const T=RG_NAMT.map(fn=>{const a=new Float64Array(512);for(let h=1;h<=H;h++){const A=fn(h);if(!(A>1e-4))continue;for(let i=0;i<512;i++)a[i]+=A*SIN[(i*h*8)&4095];}
  let m=0;for(const x of a)m=Math.max(m,Math.abs(x));const o=new Float32Array(513);for(let i=0;i<512;i++)o[i]=Math.round(a[i]/m*127)/127;o[512]=o[0];return o;});return RG_NAMC[H]=T;}
RGN.gj_nam={pz:1,room:[.5,1.6,.45,.26],g:0.77,poly:8,
 prep(S,p,n){S.nw=(S.nw||0)+n*ISR*.555;S.nf=(S.nf||0)+n*ISR*7.5;S.nr=(S.nr||0)*.98+(Math.random()-.5)*.08;
  S.nwk=Math.pow(2,(p.q2*20*Math.sin(S.nw*RG2PI)+p.q2*8*S.nr+p.q6*6*Math.sin(S.nf*RG2PI))/1200);},
 I(v,p){const f=rgF(v,p);v.f=f;v.tb=rgNamTab(f);v.ph=Math.random();v.hc=0;v.hv=0;v.ea=0;rgPan(v,p,f);},
 T(v,p,S){const t=v.t*ISR;/* 건반 포락: 3ms 차오름, 0.35까지 감쇠(1.4초), 떼면 p.r */
  if(!v.rel){v.ea=Math.min(1,t/.003)*(.35+.65*Math.exp(-t/1.4));}else{if(!v.kr)v.kr=Math.exp(-6.9078/(Math.max(.02,p.r??.4)*SR));v.ea*=v.kr;}
  v.ph+=v.f*S.rgBn*(S.nwk||1)*ISR;if(v.ph>=1)v.ph-=1;const pos=cl(p.q1*5-p.q7*2.2*(1-Math.exp(-t/.5)),0,4.999);const i0=pos|0,fr=pos-i0;
  const x=v.ph*512,j=x|0,u=x-j;const A=v.tb[i0],B=v.tb[i0+1];let y=(A[j]+(A[j+1]-A[j])*u)*(1-fr)+(B[j]+(B[j+1]-B[j])*u)*fr;
  if(p.q3>.02){if(++v.hc>=1+Math.floor(p.q3*4)){v.hc=0;const q=Math.pow(2,7-p.q3*4);v.hv=Math.round(y*q)/q;}y=v.hv;}
  y*=v.ea;v.t++;if(v.rel&&v.ea<1e-4)v.dead=true;return y*.5;},
 L(v,p){},
 post(S,p,L,R,n){if(!S.np){S.np={a:0,c:0,h:new SVF(),f:[0,1].map(()=>[new SVF(),new SVF(),new SVF(),new SVF()]),rot:0};}const P=S.np;const act=rgAct(S);
  const g1=gtan(110+p.q8*260),g2=gtan(9500-p.q8*6000),g3=gtan(900),g4=gtan(2300),pk=p.q8*.9,wd=1-p.q8*.75;
  for(let i=0;i<n;i++){P.a+=((act?1:0)-P.a)*.0003;let cr=0;
   /* 바늘 잡음: 포아송 튐 + 한 바퀴(0.555Hz)마다 톡 + 쉬 */if(p.q4>.01&&P.a>.001){if(Math.random()<(2+p.q4*28)*ISR)P.c+=Math.pow(Math.random(),3)*p.q4*.6;P.rot+=.555*ISR;if(P.rot>=1){P.rot-=1;P.c+=p.q4*.25;}
    P.h.run(rgN()*P.c+rgN()*p.q4*.012,gtan(2600),1.1);cr=P.h.bp*P.a;P.c*=.93;}
   const m=(L[i]+R[i])*.5,s=(L[i]-R[i])*.5*wd;const io=[m+s+cr,m-s+cr];
   for(let c=0;c<2;c++){const F=P.f[c];let x=io[c];F[0].run(x,g1,1.3);x=F[0].hp;F[1].run(x,g2,1.3);x=F[1].lp;F[2].run(x,g3,.45);F[3].run(x,g4,.5);io[c]=x+(F[2].bp*.45+F[3].bp*.5)*pk;}
   L[i]=io[0];R[i]=io[1];}}};

/* ===== 광주 북구 (pluck): 웨스트코스트 복합 발진기. 광주비엔날레 전시관, 무등산 서석대 =====
   변조 발진기(사인, 비율 q6)가 주 발진기의 위상을 민다(FM 깊이 q3). 결과를 사인 접기(wavefolder, 접는 양 q2, 대칭 q8)로 접고
   바크트롤 LPG(저역 통과 + 크기 조절이 한 소자)를 지난다. 치면(q1) 바크트롤에 빛이 들어왔다가 천천히 어두워지는데,
   어두울수록 더 느리게 꺼지는 바크트롤의 비선형 감쇠(q7)를 따른다. 누르는 동안 남는 빛(q4)이 있으면 지속음.
   접기 깊이와 FM 깊이도 LPG를 따라 줄어 '봉고' 같은 소리가 된다(Buchla 259 + 292 구성). 접기 단계는 2배 오버샘플 */
const RG_BR=[.5,1,2,3,4,5,7];
RGN.gj_buk={pz:1,room:[.7,2,.4,.28],g:1.36,poly:8,
 I(v,p){const f=rgF(v,p);v.f=f;v.pc=0;v.pm=0;v.k=.3+.7*p.q1;v.c=0;v.lp=new SVF();rgPan(v,p,f);},
 T(v,p,S){const hold=v.rel?0:p.q4*.75;const tau=.03+p.q7*p.q7*1.5;
  if(v.k>hold)v.k-=(v.k-hold)*ISR/(tau*(1+2.5*(1-v.k)));else v.k+=(hold-v.k)*.002;if(v.k>v.c)v.c+=(v.k-v.c)*.02;else v.c=v.k;const c=v.c;
  const fb=v.f*S.rgBn*ISR*.5,ra=RG_BR[Math.min(6,Math.floor(p.q6*7))];const idx=p.q3*3.2*(.25+.75*c),fold=1+p.q2*5*(.35+.65*c),sym=(p.q8-.5)*.8;let acc=0;
  for(let o=0;o<2;o++){v.pm+=fb*ra;if(v.pm>=1)v.pm-=1;v.pc+=fb;if(v.pc>=1)v.pc-=1;const x=sn(v.pc+idx*rgS(v.pm)*.159);acc+=sn((x*fold+sym)*.25);}
  v.lp.run(acc*.5,gtan(40*Math.exp(c*6.2)),1.1);let y=rgDc(v,v.lp.lp)*c*(.4+.6*c);v.t++;if(v.rel&&v.c<1e-4)v.dead=true;return y*.6;},
 L(v,p){}};

/* ===== 광주 광산구 (fx): 도플러 통과음. 광주송정역 KTX, 광주공항 =====
   음원이 듣는 사람 앞을 직선으로 지나간다: x(t) = 속도 × 시간, 가장 가까운 거리 h. 거리 r = √(x²+h²),
   시선 속도 v_r = 속도·x/r, 듣는 음 = f · c/(c + v_r) (c = 343 m/s), 크기 ∝ h/r, 공기 흡수(먼 소리일수록 고역이 깎임), 좌우 = x/r.
   박자에 맞춘 되풀이(q7): 1·2·4·8박 뒤에 가장 가까이 지나가고(라이저), 그 두 배 주기로 다시 온다. 양 끝은 창으로 닫아 끊김 없이 이어짐.
   기적(q6) 배음 6개의 밝기, 두 음 기적(q8) 장3도 위 둘째 음, 제트(q4) 잡음, 모든 소리에 지면 반사 빗살(경로 차가 거리에 따라 변해 쉬익 하고 훑는다),
   공기(q3) 바람 잡음과 흡수 정도 */
RGN.gj_gwangsan={pz:1,room:[.6,1.8,.4,.3],g:1.6,poly:6,
 I(v,p){const f=rgF(v,p);v.f=f;v.p1=0;v.p2=0;v.spd=p.q1*70;v.hh=3+p.q2*p.q2*60;const bt=[1,2,4,8][Math.min(3,Math.floor(p.q7*4))];v.P=2*bt*60/(p.bpm||120);
  v.lp=new SVF();v.wn=new SVF();v.jb=new Float32Array(2048);v.jw=0;v.jl=new SVF();rgEnvI(v,.01);v.xx=0;v.cnt=0;v.jds=0;v.hb=new SVF();v.hg=gtan(750);
  const br=2.2-p.q6*1.7;v.ha=[1,2,3,4,5,6].map(h=>v.f*h<SR*.4?Math.pow(h,-br):0);rgPan(v,p,f);},
 T(v,p,S){const e=rgEnv(v,p);const t=v.t*ISR;
  if(--v.cnt<=0){v.cnt=16;let x=0,w=1;if(v.spd>.5){const X=v.spd*v.P*.5;x=v.spd*(((t%v.P)+v.P)%v.P-v.P*.5);w=Math.sin(Math.PI*(x+X)/(2*X))**2;}
   const r=Math.sqrt(x*x+v.hh*v.hh);const vr=v.spd*x/r;v.dop=343/(343+vr);v.lev=v.hh/r*w;v.pan=x/r;v.fc=Math.min(SR*.45,300+15000*Math.pow(v.hh/r,1+p.q3*1.5));v.jd=Math.min(2000,Math.max(1,3*v.hh/r*SR/343*.5));}
  const fb=v.f*S.rgBn*v.dop*ISR;v.p1+=fb;if(v.p1>=1)v.p1-=1;const ha=v.ha;let s=0;for(let h=0;h<6;h++)if(ha[h])s+=sn(v.p1*(h+1))*ha[h];
  if(p.q8>.02){v.p2+=fb*1.26;if(v.p2>=1)v.p2-=1;let s2=0;for(let h=0;h<4;h++)if(ha[h])s2+=sn(v.p2*(h+1))*ha[h];s+=s2*p.q8*.8;}
  /* 기적 나팔의 벨 공진(750Hz 둘레)이 배음 묶음에 봉우리를 만든다 */v.hb.run(s,v.hg,.6);let y=th((s*.3+v.hb.bp*1.1)*.9);if(p.q4>.01){v.jl.run(rgN(),gtan(6000),.7);y+=v.jl.lp*p.q4*.8;}
  /* 지면 반사: 곧게 오는 소리와 땅에 튀어 오는 소리의 경로 차가 거리에 따라 변해 빗살 필터가 훑는다(지나가는 소리의 쉬익) */
  v.jds+=(v.jd-v.jds)*.002;v.jb[v.jw]=y;let rp=v.jw-v.jds;if(rp<0)rp+=2048;const i0=rp|0,fr=rp-i0;y+=(v.jb[i0&2047]*(1-fr)+v.jb[(i0+1)&2047]*fr)*.75;v.jw=(v.jw+1)&2047;
  v.lp.run(y,gtan(v.fc),.75);y=v.lp.lp*v.lev;if(p.q3>.01){v.wn.run(rgN(),gtan(700),.6);y+=v.wn.bp*p.q3*.15;}
  y*=e;v.t++;v.sd=y*v.pan*.8;return y*.55;},
 L(v,p){}};

/* ===== 목포 (lead): 아코디언(프리 리드, 뮤제트 세 줄, 16' 낮은 리드)과 부표 종. 유달산, 목포대교, 해상케이블카 =====
   리드 변위(사인 + 약한 2배음)가 틈을 열면 공기가 흐른다: 열린 넓이의 1.5제곱(베르누이). 흐름 펄스를 리드 방·몸통 포먼트에 통과.
   뮤제트는 가운데 줄과 위아래로 어긋난 두 줄(맥놀이 트레몰로), 벨로즈 셰이크, 부표 종(hum .5, prime 1, tierce 1.2, quint 1.5, nominal 2) */
RGN.mokpo={room:[.55,1.4,.5,.22],g:0.552,poly:8,
 I(v,p){const f=rgF(v,p);v.f=f;v.ph=[Math.random(),Math.random(),Math.random(),Math.random()];const c=p.q2*28;v.dt=[0,c,-c];v.F=rgForm([[620,1.6,.9],[1350,2.2,.6],[2900,3,.35*p.q3+.1]]);
  v.lp=new SVF();rgEnvI(v,.015+p.q5*.4);v.bs=Math.random();v.ns=new SVF();
  v.bell=p.q1;if(p.q1>.02){v.mb=new RgMB(10);rgModes(v.mb,f*2,[[.5,.5,1.6,.3],[1,.8,1,.5],[1.2,.6,.8,0],[1.5,.35,.6,0],[2,.55,.45,0],[2.5,.2,.3,0]],2.5+p.q1*2,0);rgHit(v,.0016,f*2,.01);}
  rgPan(v,p,f);},
 T(v,p,S){const e=rgEnv(v,p,!!v.mb);v.bs+=(1.5+p.q4*5)*ISR;const shake=1+p.q4*.45*Math.sin(v.bs*RG2PI);
  const pr=e*shake*(.6+p.q6*.6);const fb=v.f*S.rgBn;let s=0;const op=.25+.25*(1-p.q6);
  for(let i=0;i<4;i++){if(i===1&&p.q2<.01)i=3;if(i===3&&p.q8<.01)break;const f=i===3?fb*.5:fb*Math.pow(2,v.dt[i]/1200);v.ph[i]+=f*ISR;if(v.ph[i]>=1)v.ph[i]-=1;const z=rgS(v.ph[i])+.18*sn(v.ph[i]*2+.064);
   const u=Math.max(0,z-op*(1-pr));s+=u*Math.sqrt(u)*(i===3?p.q8*.9:i?.7:1);}
  s-=.3;v.lp.run(s,gtan(Math.min(SR*.42,fb*(3+p.q3*14)*(.5+pr))),.8);let y=v.lp.lp*.5+rgFormRun(v.F,v.lp.lp)*.6;v.ns.run(rgN(),gtan(1800),.7);y+=v.ns.bp*p.q7*.25;y*=pr;
  if(v.mb){y+=v.mb.tick(rgHx(v))*v.bell*.55;}v.t++;if(v.rel&&v.mb&&v.ev<1e-3)rgDone(v,y);return y*.6;},
 L(v,p){if(v.mb)v.mb.damp(Math.max(.3,p.r*3));}};

/* ===== 여수 (keys): 밤바다 시머. 스틸팬 타격 + 음높이를 올리는 되먹임 시머. 돌산대교, 오동도, 엑스포 빅오 =====
   보이스: 스틸팬 음 영역 모드 1 : 2 : 3 : 4(조율사가 옥타브와 12도로 맞춘다, Rossing), 둘째 모드 맥놀이, 말렛 접촉 시간.
   공용 시머: 4선 FDN(하우스홀더) 고리 안에 옥타브 피치 시프터(두 탭 교차, 50ms 창)와 5도 또는 12도 시프터를 넣어
   되먹임이 돌 때마다 음이 한 층씩 위로 쌓인다. 보이스는 맞은 직후가 아니라 부풂(q4) 시간만큼 지난 뒤의 울림을 시머로 보낸다 */
class RgShim{constructor(){this.D=[1931,2477,2953,3541];this.b=this.D.map(()=>new Float32Array(4096));this.w=0;this.z=new Float64Array(4);this.ps=new Float32Array(8192);this.pw=0;this.a=0;this.c=.25;this.tp=0;}
 run(L,R,inb,n,t60,itv,bright,tide,mix){const fg=this.D.map(d=>Math.pow(10,-3*d/(t60*SR)));const W=2400,r2=itv<.5?1.5:3,m2=Math.abs(itv*2-1)*.6,dm=.15+.6*(1-bright),D=this.D,b=this.b,ps=this.ps;
  const rd=d=>{let r=this.pw-d;if(r<0)r+=8192;const i=r|0,f=r-i;return ps[i&8191]+(ps[(i+1)&8191]-ps[i&8191])*f;};
  for(let i=0;i<n;i++){const o=[0,0,0,0];for(let j=0;j<4;j++){let r=this.w-D[j];if(r<0)r+=4096;o[j]=b[j][r];}const s=(o[0]+o[1]+o[2]+o[3])*.5;
   ps[this.pw]=(o[0]+o[1]+o[2]+o[3])*.5;this.a-=1/W;if(this.a<0)this.a+=1;this.c-=(r2-1)/W;if(this.c<0)this.c+=1;
   const a2=(this.a+.5)%1,c2=(this.c+.5)%1;const sh1=rd(this.a*W)*Math.sin(Math.PI*this.a)+rd(a2*W)*Math.sin(Math.PI*a2);const sh2=rd(this.c*W)*Math.sin(Math.PI*this.c)+rd(c2*W)*Math.sin(Math.PI*c2);
   this.pw=(this.pw+1)&8191;const sh=(sh1*(1-m2)+sh2*m2)*.7;const x=inb[i];
   for(let j=0;j<4;j++){const v=x*(j&1?-.5:.5)+((o[j]-s)*.99+sh*(j&1?-.15:.15))*fg[j];this.z[j]+=(v-this.z[j])*(1-dm);b[j][this.w]=this.z[j];}
   this.w=(this.w+1)&4095;this.tp+=ISR*.07;const sw=1-tide*.45*(.5+.5*Math.sin(this.tp*RG2PI));L[i]+=(o[0]+o[2])*mix*sw;R[i]+=(o[1]+o[3])*mix*sw;}}}
RGN.yeosu={room:[.75,2.2,.3,.3],g:0.44,poly:12,bus:1,
 I(v,p){const f=rgF(v,p);v.f=f;v.mb=new RgMB(10);rgModes(v.mb,f,[[1,1,1,0],[2,.55+p.q7*.4,.7,.6+p.q6*3],[3,.25+p.q7*.3,.45,0],[4,.08+p.q7*.1,.3,0]],1.2+p.q4*2.5,.3-p.q5*.5);
  rgHit(v,.0006+(1-p.q1)*.0028,f,.02*p.q1);v.dip=30;v.tau=.01+p.q4*1.1;rgPan(v,p,f);},
 T(v,p,S){const x=rgHx(v);let y=v.mb.tick(x);
  /* 맞은 순간 음 영역이 눌렸다 돌아옴: 짧은 링 변조로 근사 */if(v.t<SR*.06){const k=1-v.t/(SR*.06);y*=1-k*k*v.dip*.004*Math.sin(v.t*ISR*RG2PI*v.f*.5);}
  rgSend(S,y*(1-Math.exp(-v.t*ISR/v.tau))*1.3);v.t++;rgDone(v,y);return y*.55;},
 L(v,p){v.mb.damp(Math.max(.06,p.r));},
 post(S,p,L,R,n){if(!S.ysh)S.ysh=new RgShim();S.ysh.run(L,R,S.rgB,n,1+p.q2*7,p.q3,p.q5,p.q8,.2+p.q2*.7);}};

/* ===== 순천 (lead): 새 울대 휘파람. 순천만 갈대밭, 흑두루미 =====
   명금류의 울대(syrinx)는 좌우 두 음원이 따로 울 수 있다(two-voice phenomenon, Greenewalt 1968).
   한 음원: 사인에 자기 위상 변조(울대 q6가 깊이 → 순수한 휘파람에서 두루미의 거친 소리로), 숨 압력(q1)이 밝기와 크기.
   처프(q2) 칠 때 아래에서 미끄러져 올라옴, 트릴(q4) 빠른 주파수·진폭 떨림, 비브라토(q5), 숨결(q3) 음높이에 맞춘 대역 잡음,
   노래(q7) 누르는 동안 새처럼 짧게 튀어 오르는 꾸밈(위로 2–7반음, 30–70ms)이 확률로 들어옴(q7이 크면 더 자주, 더 크게),
   이중창(q8) 둘째 울대가 5도 위에서 다른 떨림과 다른 꾸밈으로, 반대쪽 자리에서 */
RGN.suncheon={room:[.45,1.3,.5,.2],g:1.25,poly:4,tr:12,
 I(v,p){const f=rgF(v,p,12);v.f=f;v.ph=Math.random();v.ph2=Math.random();v.nz=new SVF();v.o=null;v.o2=null;v.ox=0;v.tp=Math.random();rgEnvI(v,.012+(1-p.q1)*.04);rgPan(v,p,f);},
 T(v,p,S){const e=rgEnv(v,p);const t=v.t*ISR;const ch=-p.q2*9*Math.exp(-t/.035);
  if(p.q7>.01&&!v.rel&&t>.12&&--v.ox<=0){v.ox=SR*(.08+(1-p.q7)*.5)*(.5+Math.random());if(Math.random()<.4+p.q7*.5){const o={t:0,d:SR*(.03+Math.random()*.045),st:(2+Math.floor(Math.random()*3)*2.5)*(Math.random()<.8?1:-1)*(.4+p.q7*.6)};if(p.q8>.02&&Math.random()<.5)v.o2=o;else v.o=o;}}
  let orn=0,orn2=0;if(v.o){const x=v.o.t++/v.o.d;if(x>=1)v.o=null;else orn=Math.sin(Math.PI*x)*v.o.st;}if(v.o2){const x=v.o2.t++/v.o2.d;if(x>=1)v.o2=null;else orn2=Math.sin(Math.PI*x)*v.o2.st;}
  v.tp+=(7+p.q4*22)*ISR;if(v.tp>=1)v.tp-=1;const tr=p.q4*Math.min(1,Math.max(0,(t-.2)/.3));const trl=rgS(v.tp)*tr*.7;
  const vib=rgVib(v,5.4,p.q5*28,.3);const fb=v.f*S.rgBn*vib;const pr=.55+p.q1*.45;
  const f1=fb*Math.pow(2,(ch+orn+trl)/12);v.ph+=f1*ISR;if(v.ph>=1)v.ph-=1;const be=p.q6*1.6*pr;let y=sn(v.ph+be*rgS(v.ph)*.159);
  y*=(1-tr*.35*(.5+.5*rgS(v.tp)));
  if(p.q8>.02){const f2=fb*1.4983*Math.pow(2,(ch*.7+orn2-trl*.8)/12);v.ph2+=f2*ISR;if(v.ph2>=1)v.ph2-=1;const y2=sn(v.ph2+be*.7*rgS(v.ph2)*.159)*p.q8*.6;y+=y2;v.sd=-y2*.5*e;}
  v.nz.run(rgN(),gtan(Math.min(SR*.4,f1*1.1)),.35);y+=v.nz.bp*p.q3*.5+rgN()*p.q3*.02;y*=e*pr;v.t++;if(v.sd)v.sd*=pr;return y*.5;},
 L(v,p){}};

/* ===== 나주 (bass): 고압선 험. 빛가람 송전탑과 전선, 배 과수원 =====
   전원 험의 실제 모양: 변압기 철심은 자기 변형으로 전원 주파수의 두 배에서 운다. 여기서는 그 원리대로
   f/2 사인을 전파 정류한 |sin|(기본음 f, 배음이 1/(4n²−1)로 줄어드는 둥근 험)에서 시작한다.
   부하(q5) 철심 포화(버즈, 칠 때 잠깐 더 거칠어짐), 배음(q6) 깎인 펄스 쪽 섞음, 세 상(q7) 조금씩 어긋난 셋이 맥놀이,
   애자(q3) 원판 애자의 모드 비 2.756으로 링 변조, 흔들림(q4) 바람에 흔들리는 전선의 느린 진폭 흔들림,
   코로나(q1) 전압이 봉우리에 이를 때만 터지는 방전 딱딱이(그래서 음높이에 맞춰 지글거린다), 전선(q2) 전선을 줄 도파관으로 울림, 서브(q8) 순수한 기본음 */
RGN.naju={room:[.5,1.4,.4,.16],g:1.05,poly:4,tr:-12,
 I(v,p){const f=rgF(v,p,-12);v.f=f;v.ph=[Math.random(),Math.random(),Math.random()];v.rp=Math.random();v.gs=Math.random()*9;v.ln=new RgStr(f,.6+p.q2*3,.25);v.cr=new SVF();v.ce=0;v.lp=new SVF();rgEnvI(v,.004);rgPan(v,p,f);},
 T(v,p,S){const e=rgEnv(v,p);const t=v.t*ISR;const fb=v.f*S.rgBn*.5*ISR;let s=0;const n3=p.q7>.02?3:1;
  for(let j=0;j<n3;j++){const d=j?(j===1?1:-1)*p.q7*.003:0;v.ph[j]+=fb*(1+d);if(v.ph[j]>=1)v.ph[j]-=1;s+=(Math.abs(rgS(v.ph[j]))-.6366)*(j?p.q7*.6:1);}
  const ld=p.q5*(1+1.5*Math.exp(-t/.08));let y=th(s*(1+ld*7))/(1+ld*1.5);if(p.q6>.01){const q=s*3;y+=p.q6*.5*(q>.4?.4:q<-.4?-.4:q);}
  y+=p.q8*.7*sn(v.ph[0]*2);
  if(p.q3>.01){v.rp+=fb*2*2.756;if(v.rp>=1)v.rp-=1;y=y*(1-p.q3*.6)+y*rgS(v.rp)*p.q3*1.2;}
  if(p.q4>.01){v.gs+=ISR*(.3+p.q4*1.5);y*=1-p.q4*.5*(.5+.5*Math.sin(v.gs*1.7)*Math.sin(v.gs*.63+1));}
  if(p.q1>.01){const vv=Math.abs(rgS(v.ph[0]));if(vv>.96&&Math.random()<p.q1*.08)v.ce=Math.random()*p.q1;v.cr.run(rgN()*(v.ce+p.q1*.04*vv**12),gtan(4200),.9);v.ce*=.96;y+=v.cr.hp*.6;}
  if(p.q2>.01)y+=v.ln.tick(y*.015)*p.q2*1.2;
  v.lp.run(y,gtan(Math.min(SR*.42,v.f*18)),.8);y=v.lp.lp*e;v.t++;return y*.5;},
 L(v,p){}};

/* ===== 광양 (bass): 되먹임 FM 공장 베이스. 광양제철소 용광로, 쇳물 국자, 이순신대교 =====
   변조기가 자기 출력을 위상에 되먹인다(열기 q1, 두 표본 평균 되먹임). 깊으면 톱니에서 잡음까지 혼돈으로 간다.
   변조기 비율(q3) 1, √2, 2.756(자유 판), 3.5, 5.4 중 하나(쇠판 같은 비조화), 붓기(q2) 변조 깊이가 크게 시작해 식어 가는 시간,
   거침(q5) 비대칭 포화 + 변조기와의 링 변조(쇳소리), 색(q4) 저역 통과, 프레스(q7) 칠 때 쿵(사인 하강) + 강판 모드 쨍 + 변조 깊이 순간 상승,
   다리(q8) 강철 다리 보 모드(1 : 2.756 : 5.404)가 소리를 받아 울림, 미끄러짐(gl) 한 음 이어 치기 */
const RG_MR=[1,1.4142,2.756,3.5,5.4];
RGN.gwangyang={room:[.7,1.8,.35,.2],g:0.6,poly:2,tr:-12,
 I(v,p){const f=rgF(v,p,-12);v.f=f;v.pc=0;v.pm=0;v.y1=0;v.y2=0;v.lp=new SVF();v.mb=new RgMB(4,1);rgModes(v.mb,f*2,[[1,1,1,0],[2.756,.6,.6,0],[5.404,.35,.4,0]],.8+p.q8*1.5,0);
  v.cl=new RgMB(5);[[173,1,.5],[412,.8,.4],[787,.6,.35],[1340,.45,.25],[2210,.3,.18]].forEach(([q,a,T])=>v.cl.add(q,a,T));v.pt=0;v.pp=0;v.gk=1;v.lcn=-99;rgEnvI(v,.003);rgPan(v,p,f);},
 T(v,p,S){const e=rgEnv(v,p);const t=v.t*ISR;if(v.cn!==v.lcn){v.lcn=v.cn;v.gk=Math.pow(2,(v.cn-v.n)/12);}const fb=v.f*v.gk*S.rgBn*ISR;
  const ra=RG_MR[Math.min(4,Math.floor(p.q3*5))];const pt=v.pt*ISR;const kick=p.q7*3*Math.exp(-pt/.05);
  const I=(.4+p.q2*4)*(.25+.75*Math.exp(-t/(.08+p.q2*1.5)))+kick;
  v.pm+=fb*ra;if(v.pm>=1)v.pm-=1;const m=sn(v.pm+p.q1*1.5*(v.y1+v.y2)*.5*.159);v.y2=v.y1;v.y1=m;v.pc+=fb;if(v.pc>=1)v.pc-=1;let c=sn(v.pc+I*m*.159);
  if(p.q5>.01){const g=1+p.q5*7,b=.35*p.q5;c=c*(1-p.q5*.6)+(th(c*g+b)-th(b))*p.q5*.6+c*m*p.q5*.25;}
  v.lp.run(c,gtan(Math.min(SR*.42,90*Math.pow(2,p.q4*7.5))),.9);let y=v.lp.lp;if(p.q8>.01)y+=v.mb.tick(y)*p.q8*.6;
  if(p.q7>.01&&pt<1.2){v.pp+=45*(1+3*Math.exp(-pt/.02))*ISR;y+=Math.sin(v.pp*RG2PI)*Math.exp(-pt/.12)*p.q7*.4;y+=v.cl.tick(pt<.004?rgN()*.5:0)*p.q7*.15;}
  v.pt++;v.t++;return y*e*.5;},
 L(v,p){}};

/* ===== 담양 (pluck): 대나무 마림바(조율한 대 건반 1:3.9:9.2 + 대통 공명관). 죽녹원 대숲, 메타세쿼이아 길 =====
   q1 말렛, q2 울림 길이, q3 대통 공명, q4 마디 두드림, q5 밝기, q6 쌍대 어긋남, q7 굴림(트레몰로), q8 굵은 대통(옥타브 아래) */
RGN.damyang={room:[.5,1.2,.55,.22],g:1.138,poly:12,
 I(v,p){const f=rgF(v,p);v.f=f;v.mb=new RgMB(8);const t=(.35+p.q2*1.6)*Math.pow(262/f,.35);rgModes(v.mb,f,[[1,1,1,0],[3.92,.42,.35,0],[9.2,.16,.18,0],[2.1,.05+p.q4*.15,.3,0]],t,.5-p.q5*.9);
  v.tb=new RgMB(3,1);v.tb.add(f,1,t*1.6+.2);v.tb.add(f*3.02,.2,t*.6);if(p.q8>.02)v.tb.add(f*.5,p.q8*1.2,t*1.2+.2);rgHit(v,.0012+(1-p.q1)*.004,f,.03+p.q4*.12);v.det=p.q6;
  if(p.q6>.03){v.mb2=new RgMB(3);rgModes(v.mb2,f*Math.pow(2,p.q6*14/1200),[[1,1,1,0],[3.92,.3,.35,0]],t,.4);}v.ri=0;v.rr=SR/(6+p.q7*14);rgPan(v,p,f);},
 T(v,p,S){if(p.q7>.05&&!v.rel&&++v.ri>=v.rr){v.ri=0;rgHit(v,.0012+(1-p.q1)*.004,v.f,.03);v.hG*=.55+.2*Math.random();}
  const x=rgHx(v);let bar=v.mb.tick(x);if(v.mb2)bar+=v.mb2.tick(x)*v.det*.7;const tube=v.tb.tick(bar);let y=bar*.6+tube*(.15+p.q3*1.3);
  if(v.t<SR*.01)y+=rgN()*p.q4*.12*(1-v.t/(SR*.01));v.t++;rgDone(v,y);return y*.6;},
 L(v,p){const T=Math.max(.05,p.r);v.mb.damp(T);v.tb.damp(T);if(v.mb2)v.mb2.damp(T);}};

/* ===== 곡성 (fx): 증기 기관차. 섬진강 기차마을, 장미공원 =====
   기적: 증기 분사가 관의 출렁임을 비선형으로 되먹여 스스로 운다(헬름홀츠 자려). 화음 관(q7)은 장3화음(1, 5/4, 3/2에 가까운 평균율).
   칙칙(q4): 공용 생성기. 박자에 맞춰 8분음표마다 증기가 뿜어진다(바퀴 한 바퀴에 네 번, 세기 1, .55, .8, .5).
   출발(q5) 처음엔 4분의 1 빠르기에서 시작해 박자 빠르기까지 가속. 뿜음은 잡음 대역(600Hz 둘레) + 낮은 쿵 + 쉬익 */
RGN.gokseong={room:[.95,2.8,.4,.3],g:0.48,poly:6,
 I(v,p){const f=rgF(v,p);v.f=f;const ch=p.q7>.05?[0,4,7]:[0];v.P=ch.map((st,i)=>({f:f*Math.pow(2,st/12),r:new SVF(),y:0,a:i?p.q7*.55:1}));v.nz=new SVF();v.lp=new SVF();rgEnvI(v,.01+p.q5*.3);rgPan(v,p,f);},
 T(v,p,S){const e=rgEnv(v,p);const tt=v.t*ISR;let y=0;const pr=e*(.6+p.q1*.5);const sc=Math.pow(2,-p.q8*1.2*Math.exp(-tt/.12)/12);const drift=(1+.0015*Math.sin(tt*5.3+v.f))*sc;
  v.nz.run(rgN(),gtan(3200),.6);const steam=v.nz.bp;
  for(const P of v.P){const f=P.f*drift*S.rgBn;const jet=th(P.y*(3+p.q2*5))*pr+steam*pr*(.1+p.q3*.4);const k=1/(30+30*(1-p.q3));P.r.run(jet,gtan(f),k);P.y=P.r.bp*k*1.8;
   y+=(P.y*.5+jet*(.08+p.q2*.25))*P.a;}
  if(tt<.05)y+=steam*(1-tt/.05)*.8*p.q6;y+=steam*pr*p.q3*.12;v.lp.run(y,gtan(Math.min(SR*.42,v.f*(4+p.q2*10))),.7);
  v.t++;return v.lp.lp*.5;},
 L(v,p){},
 post(S,p,L,R,n){if(!S.gk)S.gk={a:0,ph:0,i:0,e:0,age:1e9,t:0,b:new SVF(),l:new SVF(),h:new SVF(),on:0};const G=S.gk;const act=rgAct(S);if(act&&!G.on){G.on=1;G.t=0;G.ph=.999;G.i=0;}if(!act)G.on=0;
  if(p.q4<.01&&G.a<1e-4)return;const tgt=(p.bpm||120)/60*2;const acc=[1,.55,.8,.5];
  for(let i=0;i<n;i++){G.a+=((act?1:0)-G.a)*(act?.002:.00015);G.t+=ISR;const k=p.q5>.01?.25+.75*Math.min(1,Math.pow(G.t/(p.q5*8),1.5)):1;G.ph+=tgt*k*ISR;
   if(G.ph>=1){G.ph-=1;G.e=acc[G.i++&3]*(.85+.3*Math.random());G.age=0;}const ag=G.age++*ISR;const env=G.e*(Math.exp(-ag/.07)-Math.exp(-ag/.004));
   const nz=rgN();G.b.run(nz,gtan(620),1.1);G.h.run(nz,gtan(5200),1);G.l.run(nz,gtan(90),.8);const y=(G.b.bp*.9+G.h.hp*.25*(1+p.q3)+G.l.bp*.9)*env*p.q4*G.a*.55;
   L[i]+=y;R[i]+=y*.9+G.h.hp*env*p.q4*G.a*.05;}}};

/* ===== 구례 (pad): 끝없는 범종. 화엄사, 지리산, 산수유 =====
   성덕대왕신종 실측 부분음 64, 168(타음), 360, 477Hz와 그 위 모드(타음 기준 비 .381, 1, 2.143, 2.84, 3.9, 5.1, 6.37). 짝 모드는 둘로 갈라져 맥놀이(3초·9초 주기).
   비조화 가산 합성: 부분음마다 사인 두 개. 크기 = 타격 성분(지수 감쇠) + 지속음 바닥(같은 부분음이 저마다 다른 느린 주기로 숨 쉼).
   타격(q1) 당목의 세기와 부드러움, 지속음(q2) 바닥의 크기, 맥놀이(q6) 빠르기, 낮은 울림(q3) hum, 쿵(q4), 은은함(q5) 위 부분음,
   부분음(q7) 치는 자리(위 모드 쪽 무게), 풍경(q8) 처마 끝 작은 종 */
const RG_BELLP=[[64/168,1,2,1],[1,1,1,.33],[360/168,.55,.6,.11],[477/168,.42,.45,.2],[3.9,.18,.3,0],[5.1,.1,.22,0],[6.37,.06,.16,0]];
RGN.gurye={room:[1,4,.5,.34],g:0.31,poly:6,
 I(v,p){const f=rgF(v,p);v.f=f;const P=[];const bt=.15+p.q6*1.2;
  for(const [r,a,ts,bh] of RG_BELLP){if(f*r>SR*.44)continue;const up=r>2?1+p.q7*1.2:1;const am=a*(r<.5?.6+p.q3*.9:1)*up;const T=(5+p.q1*6)*ts;
   P.push({r,b:bh*bt*.5,p1:Math.random(),p2:Math.random(),s:am*(.4+p.q1*.6),k:Math.exp(-6.9*32/(T*SR)),d:am*p.q2*(r>2?.25+p.q5*.9:r<.5?1.2:.7),lr:.03+Math.random()*.1,lq:Math.random(),a:0,da:0});}
  v.P=P;v.cnt=0;rgEnvI(v,.9+p.q2*1.2);v.pg=[];v.th=p.q4;rgPan(v,p,f);},
 T(v,p,S){const e=rgEnv(v,p,1);const t=v.t*ISR;if(--v.cnt<=0){v.cnt=32;for(const q of v.P){q.s*=q.k;const tg=q.s+q.d*e*(.35+.65*(.5+.5*Math.sin(RG2PI*(q.lr*t+q.lq))));q.da=(tg-q.a)/32;}}
  const fb=v.f*S.rgBn*ISR;let y=0;for(const q of v.P){const f1=fb*q.r;q.p1+=f1-q.b*ISR;if(q.p1>=1)q.p1-=1;q.p2+=f1+q.b*ISR;if(q.p2>=1)q.p2-=1;y+=(rgS(q.p1)+rgS(q.p2))*q.a;q.a+=q.da;}y*=.3;
  if(v.t<SR*.1)y+=Math.sin(t*RG2PI*v.f*.19)*Math.exp(-t*35)*v.th*.5*(1-t/.1);
  if(p.q8>.02&&!v.rel&&Math.random()<p.q8*1.2*ISR&&v.pg.length<6)v.pg.push({t:0,f:v.f*(4+Math.floor(Math.random()*3)),ph:0});
  for(let i=v.pg.length-1;i>=0;i--){const g=v.pg[i];g.ph+=g.f*ISR;if(g.ph>=1)g.ph-=1;y+=rgS(g.ph)*Math.exp(-g.t*ISR*3)*.06*p.q8;if(++g.t>SR*2)v.pg.splice(i,1);}
  v.t++;if(v.rel)rgDone(v,y,.5);return y;},
 L(v,p){const k=Math.exp(-6.9*32/(Math.max(.3,p.r)*SR));for(const q of v.P)if(q.k>k)q.k=k;}};

/* ===== 고흥 (lead): 장난감 로켓 리드. 나로우주센터 =====
   테레민처럼 매끈한 사인 리드에 헤테로다인 특유의 약한 2·3배음(음색 q3). 음과 음 사이는 늘 미끄러진다(미끄럼 q7, 한 음 이어 치기).
   발사(q1): 치는 순간 아래에서 '퓨' 하고 빠르게 올라오고, 용수철(q6) 목표 음을 살짝 넘었다가 출렁이며 자리 잡는다(보잉).
   카운트다운(q5): 첫소리 앞에 아주 짧은 높은 '삑'. 거품(q4): 로켓 꽁무니에서 보글보글 오르는 작은 처프들(좌우로 흩어짐).
   비브라토(q2) 0.2초 뒤에 들어옴, 착지(q8): 건반을 떼면 음이 톡 떨어지며 통통 튄다 */
RGN.goheung={room:[.6,1.6,.35,.24],g:0.98,poly:2,
 I(v,p){const f=rgF(v,p);v.f=f;v.ph=Math.random();v.lf=Math.log2(f)-p.q1*1.5;v.bb=[];v.bx=0;v.pu=new SVF();v.rt=0;v.dc=0;rgEnvI(v,.006);v.bp=0;v.bt=0;rgPan(v,p,f);},
 T(v,p,S){const e=rgEnv(v,p);const t=v.t*ISR;const tgt=Math.log2(mtof(v.cn+(p.tune||0))*S.rgBn);
  const gk=1-Math.exp(-1/((t<.25?.025:.006+p.q7*p.q7*.35)*SR));v.lf+=(tgt-v.lf)*gk;
  const boing=p.q6*.2*Math.exp(-t/.13)*Math.sin(RG2PI*9*t)*Math.min(1,t/.02);const land=v.rel?-p.q8*(1-Math.exp(-(v.rt++)*ISR/.09))*(1+.35*Math.abs(Math.sin(RG2PI*7*v.rt*ISR))):0;
  const vib=p.q2*.03*Math.sin(RG2PI*5.8*t)*Math.min(1,Math.max(0,(t-.2)/.4));const f=Math.pow(2,v.lf+boing+land+vib);v.ph+=f*ISR;if(v.ph>=1)v.ph-=1;
  let y=rgS(v.ph)+p.q3*(.3*sn(2*v.ph+.1)+.12*sn(3*v.ph));y=th(y*(1+p.q3))*.8;
  if(p.q5>.01&&t<.03){v.bp+=f*2.52*ISR;y+=(v.bp%1<.5?.3:-.3)*p.q5*Math.sin(Math.PI*t/.03);}
  /* 발사 바람: 잡음이 저역 통과를 열며 '쉭' */if(t<.25&&p.q1>.01){v.pu.run(rgN(),gtan(400+t*24000),.8);y+=v.pu.lp*p.q1*.4*(1-t/.25);}
  let sd=0;if(p.q4>.01&&!v.rel&&--v.bx<=0){v.bx=SR/(4+p.q4*26)*(.4+Math.random()*1.2);if(v.bb.length<8)v.bb.push({ph:0,f:f*(2+Math.random()*4),t:0,d:SR*(.02+Math.random()*.03),pn:rgN()*.8});}
  for(let i=v.bb.length-1;i>=0;i--){const b=v.bb[i];const x=b.t++/b.d;if(x>=1){v.bb.splice(i,1);continue;}b.ph+=b.f*(1+x*.7)*ISR;if(b.ph>=1)b.ph-=1;const s=rgS(b.ph)*Math.sin(Math.PI*x)*.12*p.q4;y+=s;sd+=s*b.pn;}
  v.t++;v.sd=sd*e*.5;return y*e*.5;},
 L(v,p){v.rt=0;}};

/* ===== 보성 (keys): 위상 왜곡, CZ 공명 파형. 녹차밭 계단, 편백, 찻김 =====
   CZ-101 공명 파형(톱니·삼각·사다리꼴 공명): 기본 위상 φ가 한 바퀴 도는 동안 공명 위상 R·φ의 코사인을 울리고 창 함수로 감싼다.
   창이 주기 끝에서 0이 되므로 R이 정수가 아니어도 끊김이 없다. y = w(φ)·(1 − cos 2πRφ)/2.
   DCW(q1) 공명 비 R(1–15), 창(q2) 톱니 → 삼각 → 사다리꼴, 감쇠(q3) 친 뒤 R과 크기가 줄어드는 시간(건반다운 따뜻한 감쇠),
   숨결(q4) R 흔들림과 찻김 같은 잡음, 어긋남(q5) 두 줄을 위아래로, 흐름(q6) R의 느린 흔들림, 옥타브(q7) 옥타브 위 줄, 지속(q8) 남는 크기 */
function rgCzw(ph,s){const saw=1-ph,tri=ph<.5?ph*2:2-ph*2,trap=ph<.5?1:2-ph*2;return s<1?saw*(1-s)+tri*s:tri*(2-s)+trap*(s-1);}
RGN.boseong={room:[.45,1.3,.45,.22],g:0.95,poly:8,
 I(v,p){const f=rgF(v,p);v.f=f;v.ph=[Math.random(),Math.random(),Math.random()];v.ns=new SVF();v.lf=Math.random();v.bn=0;v.ea=0;v.lp=new SVF();rgPan(v,p,f);},
 T(v,p,S){const t=v.t*ISR;const tau=.25+p.q3*2.5;const de=Math.exp(-t/tau);
  if(!v.rel)v.ea=Math.min(1,t/.003)*(p.q8+(1-p.q8)*Math.exp(-t/(tau*1.6)));else{if(!v.kr)v.kr=Math.exp(-6.9078/(Math.max(.02,p.r??.5)*SR));v.ea*=v.kr;}
  v.lf+=ISR*.23;v.bn+=(rgN()-v.bn)*.01;let Rr=1+14*p.q1*(.22+.78*de);Rr*=1+p.q6*.2*Math.sin(v.lf*RG2PI)+p.q4*.25*v.bn;const s=p.q2*2;
  const fb=v.f*S.rgBn*ISR,dt=p.q5*.006;let y=0;
  for(let j=0;j<3;j++){if(j===2&&p.q7<.02)break;const k=j===2?2:j?1+dt:1-dt;v.ph[j]+=fb*k;if(v.ph[j]>=1)v.ph[j]-=1;const q=v.ph[j];y+=rgCzw(q,s)*(.5-.5*sn(q*Rr+.25))*(j===2?p.q7*.8:.6);}
  y=rgDc(v,y);if(p.q4>.01){v.ns.run(rgN(),gtan(Math.min(SR*.4,v.f*Rr)),1.2);y+=v.ns.bp*p.q4*(.1+.4*Math.exp(-t/.06));}
  v.lp.run(y,gtan(Math.min(SR*.42,v.f*(6+Rr*3))),.7);y=v.lp.lp*v.ea;v.t++;if(v.rel&&v.ea<1e-4)v.dead=true;return y;},
 L(v,p){}};

/* ===== 화순 (bass): 돌. 화순 고인돌 유적 =====
   서브 베이스: 사인 + 한 옥타브 아래 사인(땅 q3)을 체비셰프 다항식 T2(2x²−1), T3(4x³−3x)과 tanh로 성형(거침 q4).
   돌 두드림(q1): 음이 높은 데서 떨어지는(낙차 q8) 사인 + 짧은 돌 가루 잡음 + 부싯돌 같은 높은 모드 둘. 지속(q2) 누르는 동안 남는 크기,
   색(q5) 저역 통과, 깜박임(q6) 느린 진폭 흔들림(반딧불), 메아리(q7) 4분음표마다 다시 두드림(고인돌 줄, 점점 작게) */
RGN.hwasun={room:[.6,1.5,.6,.18],g:0.82,poly:4,tr:-12,
 I(v,p){const f=rgF(v,p,-12);v.f=f;v.ph=0;v.sp=0;v.pp=0;v.pt=0;v.hn=0;v.hl=1;v.lp=new SVF();v.ns=new SVF();v.fl=new RgMB(2);v.fl.add(1900,1,.05);v.fl.add(3150,.6,.03);v.fx=0;v.fk=Math.random();rgEnvI(v,.004);rgPan(v,p,f);},
 T(v,p,S){const e=rgEnv(v,p);const t=v.t*ISR;
  if(p.q7>.01&&!v.rel&&v.t>0&&v.t%Math.round(SR*60/(p.bpm||120))===0&&v.hn<6){v.hn++;v.pt=0;v.hl=Math.pow(p.q7*.8,v.hn);}
  const pt=v.pt*ISR;let y=0;if(pt<1.5){const fp=v.f*(1+p.q8*3*Math.exp(-pt/.035));v.pp+=fp*ISR;if(v.pp>=1)v.pp-=1;const ke=Math.exp(-pt/(.18+p.q2*.2))*v.hl*p.q1;
   y+=rgS(v.pp)*ke*1.1;if(pt<.03){v.ns.run(rgN(),gtan(900),.7);y+=v.ns.lp*ke*.8*(1-pt/.03);}y+=v.fl.tick(pt<.002?rgN()*.3*ke:0)*.3;}v.pt++;
  const fb=v.f*S.rgBn*ISR;v.ph+=fb;if(v.ph>=1)v.ph-=1;v.sp+=fb*.5;if(v.sp>=1)v.sp-=1;let x=(rgS(v.ph)+p.q3*.8*rgS(v.sp))/(1+p.q3*.6);
  const gr=p.q4;x=x*(1-gr*.5)+gr*(.35*(2*x*x-1)+.25*(4*x*x*x-3*x));x=th(x*(1+gr*2.5))/(1+gr*.6);
  if(p.q6>.01){v.fk+=ISR*(.7+Math.random()*.2);x*=1-p.q6*.4*(.5+.5*Math.sin(v.fk*RG2PI*1.3)*Math.sin(v.fk*RG2PI*.37));}
  const sus=p.q2*(.35+.65*Math.min(1,t/.06));y+=rgDc(v,x)*sus;v.lp.run(y,gtan(Math.min(SR*.42,70*Math.pow(2,p.q5*7))),.75);y=v.lp.lp*e;v.t++;return y*.6;},
 L(v,p){}};

/* ===== 장흥 (pad): 벡터 합성 나침반. 정남진 전망대 =====
   네 음원을 나침반 방위에 둔다. 북 = 북극성(맑은 사인 + 약한 3배음), 동 = 해돋이(반파 정류 사인의 제곱, 나팔처럼 밝은 펄스),
   남 = 바다(음높이에 맞춘 공진 숨결 + 사인), 서 = 노을(전파 정류 사인, 배음이 1/(4n²−1)로 줄어드는 둥근 소리).
   흔한 톱니·사각 대신 정류한 사인들이라 앱의 VA 패드와 결이 다르다. 바늘 각 θ에서 무게 = max(0, cos(θ−방위))², 이웃 둘의 무게 합이 늘 1(힘 보존).
   바늘은 감쇠 진동으로 자리를 찾는다: θ(t) = 방위(q1) + 흔들림(q2)·e^(−t/τ)·cos(ωt), 자리 잡기(q3)가 τ와 ω,
   돌기(q4) 누르는 동안 천천히 돎, 떨림(q7) 작은 흔들림, 쌍바늘(q6) 오른쪽 귀는 다른 바늘(스테레오 벡터), 가운데(q8) 넷을 고르게 섞는 쪽으로, 색(q5) 밝기 */
RGN.jangheung={room:[.6,2,.35,.26],g:0.74,poly:6,
 I(v,p){const f=rgF(v,p);v.f=f;v.ph=Math.random();v.b1=new SVF();v.b2=new SVF();v.lpE=new SVF();v.lpW=new SVF();v.jt=0;v.jv=0;rgEnvI(v,.15+(1-p.q3)*.1);rgPan(v,p,f);},
 T(v,p,S){const e=rgEnv(v,p);const t=v.t*ISR;const fb=v.f*S.rgBn*ISR;v.ph+=fb;if(v.ph>=1)v.ph-=1;const q=v.ph;
  const z=rgS(q);const sN=z+.12*sn(3*q);let sE=(z>0?z*z*2.2:0)-.7;let sW=(Math.abs(rgS(q*.5))-.6366)*2.2;
  const gc=gtan(Math.min(SR*.42,v.f*(2+p.q5*14)));v.lpE.run(sE,gc,.9);sE=v.lpE.lp*.7;v.lpW.run(sW,gc,.9);sW=v.lpW.lp*.55;
  const nz=rgN();v.b1.run(nz,gtan(v.f),.025);v.b2.run(nz,gtan(Math.min(SR*.42,v.f*2)),.04);const sS=v.b1.bp*.18+v.b2.bp*.08+rgS(q)*.35;
  v.jv+=(rgN()-v.jv)*.002;const tau=.25+p.q3*2.5,om=RG2PI*(.5+(1-p.q3)*1.8);
  const th0=p.q1*RG2PI+p.q2*2.8*Math.exp(-t/tau)*Math.cos(om*t)+p.q4*.6*RG2PI*t+p.q7*12*v.jv;
  const W=a=>{const c=Math.cos(a),s=Math.sin(a);return[c>0?c*c:0,s>0?s*s:0,c<0?c*c:0,s<0?s*s:0];};const c8=p.q8*.25,k8=1-p.q8;
  const wl=W(th0),wr=W(th0+p.q6*1.5708);const src=[sN,sE,sS,sW];let L=0,R=0;for(let j=0;j<4;j++){L+=src[j]*(wl[j]*k8+c8);R+=src[j]*(wr[j]*k8+c8);}
  v.t++;v.sd=(L-R)*.5*e*.6;return(L+R)*.5*e*.6;},
 L(v,p){}};

/* ===== 강진 (keys): 청자 사발(두꺼운 도자기 껍질 모드, 짝 모드 맥놀이, 문지르기). 고려청자 가마, 상감 학 무늬 =====
   q1 말렛, q2 울림, q3 두께, q4 빙렬(금 소리), q5 유약 밝기, q6 맥놀이, q7 문지르기, q8 위 옥타브 사발 */
RGN.gangjin={room:[.7,2.4,.45,.28],g:0.68,poly:10,
 I(v,p){const f=rgF(v,p);v.f=f;v.mb=new RgMB(16);const thick=p.q3;
  const tab=RG_SHELL.slice(0,6).map((r,i)=>[i?Math.pow(r,1-thick*.22):1,[1,.7,.45,.3,.18,.1][i],[1,.6,.45,.32,.24,.18][i],[.5,1.1,1.8,2.6,0,0][i]*(.3+p.q6*2)]);
  const T=2+p.q2*6;v.T=T;rgModes(v.mb,f,tab,T,.1-p.q5*.5);if(p.q8>.02)rgModes(v.mb,f*2.003,tab.slice(0,3).map(m=>[m[0],m[1]*p.q8*.6,m[2]*.7,m[3]]),T,.2);
  rgHit(v,.0012+(1-p.q1)*.004,f,.01);v.ck=p.q4;v.rb=Math.random();rgPan(v,p,f);},
 T(v,p,S){let x=rgHx(v);if(p.q7>.02&&!v.rel){v.rb+=v.f*ISR;if(v.rb>=1)v.rb-=1;x+=(Math.exp(-10*v.rb)-.1)*p.q7*.0012/v.T*Math.min(1,v.t/(SR*.8));}
  let y=v.mb.tick(x);if(v.ck>.02&&Math.random()<v.ck*.0008)y+=rgN()*.05*v.ck*Math.exp(-v.t*ISR*.8);v.t++;rgDone(v,y,.3);return y*.5;},
 L(v,p){v.mb.damp(Math.max(.1,p.r));}};

/* ===== 해남 (fx): 땅끝의 바람과 파도 =====
   바람: 흰 잡음을 기본음의 배음 자리(1..8, 배음 q3)에 놓은 공진 대역 필터 묶음으로 깎는다(공진 q2가 Q 5–120, 클수록 음이 또렷).
   대역마다 다른 느린 흔들림이 색을 바꾸고, 돌풍(q7)이 전체를 민다. 등대(q8) 빛줄기처럼 도는 봉우리가 배음을 하나씩 훑는다.
   파도(q1, 공용): 주기(물때 q5) 5–13초, 밀려와(저역 통과가 열림) 부서지고(물보라 q4 고역 쉬익) 쓸려 나가며 자갈(q6)이 자글거린다 */
RGN.haenam={room:[.9,3,.4,.32],g:1.7,poly:6,
 I(v,p){const f=rgF(v,p);v.f=f;const NH=1+Math.round(p.q3*7);v.B=[];for(let h=1;h<=NH;h++){if(f*h>SR*.42)break;v.B.push({s:new SVF(),g:gtan(f*h),a:Math.pow(h,-.8),lq:Math.random(),lr:.05+Math.random()*.2});}
  v.Q=5+p.q2*p.q2*115;v.k=1/v.Q;v.gs=Math.random()*9;v.bm=Math.random();rgEnvI(v,.25);rgPan(v,p,f);},
 T(v,p,S){const e=rgEnv(v,p);const t=v.t*ISR;v.gs+=ISR*.35;const gust=1-p.q7*.6*(.5+.5*Math.sin(v.gs*1.7)*Math.sin(v.gs*.61+2));
  const nz=rgN();let y=0;const nb=v.B.length;v.bm+=ISR*.22;const bp=(v.bm%1)*nb;
  for(let i=0;i<nb;i++){const b=v.B[i];b.s.run(nz,b.g,v.k);let a=b.a*(.6+.4*Math.sin(RG2PI*(b.lr*t+b.lq)));if(p.q8>.01){const d=i-bp;a*=1+p.q8*3*Math.exp(-d*d*2);}y+=b.s.bp*a;}
  y*=Math.pow(v.k,.62)*gust*e;v.t++;return y*1.4;},
 L(v,p){},
 post(S,p,L,R,n){if(!S.hw)S.hw={a:0,ph:Math.random(),lp:[new SVF(),new SVF()],hp:new SVF(),pb:new SVF(),pe:0};const W=S.hw;const act=rgAct(S);if(p.q1<.01&&W.a<1e-4)return;
  const P=5+(1-p.q5)*8;
  for(let i=0;i<n;i++){W.a+=((act?1:0)-W.a)*(act?.00005:.00003);W.ph+=ISR/P;if(W.ph>=1)W.ph-=1;const x=W.ph;const env=x<.6?(x/.6)**2:Math.exp(-(x-.6)*7);
   const g=gtan(150+env*3200);const l=W.lp[0].run(rgN(),g,1.1),r=W.lp[1].run(rgN(),g,1.1);W.hp.run(rgN(),gtan(6000),1);const sp=W.hp.hp*p.q4*env*env*env*.5;
   let pb=0;if(p.q6>.01&&x>.62){if(Math.random()<p.q6*.06*(1-x))W.pe=Math.random();W.pb.run(rgN()*W.pe,gtan(3800),2);W.pe*=.9;pb=W.pb.bp*p.q6*.6;}
   const k=W.a*p.q1*.35;L[i]+=(l*env+sp+pb)*k;R[i]+=(r*env+sp*.8+pb*.7)*k;}}};

/* ===== 영암 (pluck): 카플러스-스트롱 뜯은 줄 + 음정 맞춘 메아리 + 농현. 월출산 구름다리 =====
   고리 한 바퀴 길이만큼 걸러 낸 잡음을 넣고(Karplus & Strong 1983) 줄 도파관(위 RgStr, Thiran 분수 지연으로 정확한 음)에서 울린다.
   뜯는 힘(q1) 잡음 밝기, 울림(q2), 뜯는 소리(q6) 첫 잡음 더함. 꾸밈: 비브라토(q5) 친 뒤 흔들기(농현), 밀어 올림(q7) 친 뒤 한 음까지 올리고(추성)
   떼면 그만큼 흘려 내림(퇴성). 메아리(q3): 월출산 봉우리에서 되돌아오는 메아리가 음정이 맞은 다른 줄을 박자(메아리 시간 q4: 8분, 점8분, 4분)마다
   다시 뜯는다. 음정(q8) 옥타브 → 5도 → 4도 묶음, 좌우로 번갈아 */
const RG_YINT=[[12,19,24],[7,12,19],[5,12,17]];
function rgKs(v,s,br,amp){const N=s.N;const ex=new Float32Array(N);let lp=0;for(let i=0;i<N;i++){lp+=(rgN()-lp)*br;ex[i]=lp*amp;}let m=0;for(const x of ex)m+=x;m/=N;for(let i=0;i<N;i++)ex[i]-=m;return ex;}
RGN.yeongam={room:[.55,1.6,.5,.24],g:1.21,poly:8,
 I(v,p){const f=rgF(v,p);v.f=f;v.s=new RgStr(f,1+p.q2*5,.15);const br=.15+p.q1*.8;v.ex=rgKs(v,v.s,br,1);v.ns=new SVF();
  v.E=[];if(p.q3>.01){const D=60/(p.bpm||120)*[.5,.75,1][Math.min(2,Math.floor(p.q4*3))];const I=RG_YINT[Math.min(2,Math.floor(p.q8*3))];
   for(let k=1;k<=3;k++){const fe=f*Math.pow(2,I[k-1]/12);if(fe>SR*.3)break;const s=new RgStr(fe,.8+p.q2*3,.25);v.E.push({t:Math.round(k*D*SR),s,ex:null,i:0,a:p.q3*Math.pow(.6,k-1)*.8,pn:k%2?.7:-.7,br});}}
  v.cc=0;rgPan(v,p,f);},
 T(v,p,S){const t=v.t*ISR;let x=v.t<v.ex.length?v.ex[v.t]:0;if(v.t<SR*.01&&p.q6>.01){v.ns.run(rgN(),gtan(3000),.8);x+=v.ns.bp*p.q6*.6*(1-v.t/(SR*.01));}
  if(p.q5>.01||p.q7>.01){let c=p.q5*40*Math.sin(t*RG2PI*5.2)*Math.min(1,Math.max(0,(t-.15)/.35))+p.q7*200*Math.min(1,Math.max(0,(t-.1)/.3));if(v.rel)c-=p.q7*200*Math.min(1,(v.cc++)*ISR/.3);v.s.md=v.s.N*(Math.pow(2,-c/1200)-1);}
  let y=v.s.tick(x),sd=0;for(const E of v.E){if(v.t<E.t)continue;if(!E.ex)E.ex=rgKs(v,E.s,E.br*.7,E.a);const ex=E.i<E.ex.length?E.ex[E.i++]:0;const z=E.s.tick(ex);y+=z;sd+=z*E.pn;}
  v.t++;rgDone(v,y,.3);v.sd=sd*.5;return y*.6;},
 L(v,p){v.s.setT60(Math.max(.05,p.r));v.cc=0;}};

/* ===== 무안 (pluck): 물방울. 회산 백련지 =====
   물에 떨어진 방울이 만든 거품은 민나르트 공명(f ≈ 3.26/반지름)으로 울리며, 거품이 수면으로 오르면 음이 올라간다(처프).
   van den Doel(2005, "Physically-based models for liquid sounds")의 감쇠 d = 0.13f + 0.0072f^1.5 와 처프 꼴을 따르되 음악에 맞게 늘였다:
   방울 높이(q1) 처음 음이 얼마나 낮은 데서 시작하는지, 깊이(q2) 울림 길이, 처프(q4) 올라오는 빠르기, 흩어짐(q7) 크기 흩어짐,
   비(q3) 누르는 동안 확률로(포아송) 오음음계 자리의 작은 방울들이 떨어짐, 튐(q5) 물보라, 연잎(q6) 톡, 메아리(q8) 늦게 오는 같은 방울 */
const RG_PENT=[0,2,4,7,9,12,14,16,19];
RGN.muan={room:[.75,2.4,.3,.34],g:1.05,poly:10,
 I(v,p){const f=rgF(v,p);v.f=f;v.ph=0;const dd=.13*f+.0072*Math.pow(f,1.5);v.tau=Math.min(1.2,(1/dd)*(2+p.q2*30));v.k0=.95-p.q1*.4;v.rise=.012+(1-p.q4)*.05;v.D=[];v.nd=SR*(.08+Math.random()*.2);
  if(p.q8>.03)v.D.push({t:Math.round(SR*(.11+p.q8*.15)),f,ph:0,a:.3*p.q8,tau:v.tau});v.lf=new SVF();v.hf=new SVF();rgPan(v,p,f);},
 T(v,p,S){const tt=v.t*ISR;const k=1-(1-v.k0)*Math.exp(-tt/v.rise);v.ph+=v.f*S.rgBn*k*ISR;if(v.ph>=1)v.ph-=1;let y=rgS(v.ph)*Math.exp(-tt/v.tau)*Math.min(1,tt/.0015),sd=0;
  if(p.q3>.01&&!v.rel&&--v.nd<=0){v.nd=SR/(1+p.q3*14)*(-Math.log(Math.random()+1e-9));if(v.D.length<12){const ff=v.f*Math.pow(2,(RG_PENT[Math.floor(Math.random()*9)]+rgN()*p.q7*1.5)/12);if(ff<SR*.3){const dd=.13*ff+.0072*Math.pow(ff,1.5);v.D.push({t:v.t,f:ff,ph:0,a:.2+Math.random()*.25,tau:Math.min(.8,(1/dd)*(2+p.q2*20)),pn:rgN()*.8});}}}
  for(let i=v.D.length-1;i>=0;i--){const d=v.D[i];if(v.t<d.t)continue;const u=(v.t-d.t)*ISR;if(u>d.tau*7){v.D.splice(i,1);continue;}const kk=1-(1-v.k0)*Math.exp(-u/v.rise);d.ph+=d.f*kk*ISR;if(d.ph>=1)d.ph-=1;const s=rgS(d.ph)*Math.exp(-u/d.tau)*d.a*Math.min(1,u/.0015);y+=s;sd+=s*(d.pn||0);}
  if(tt<.04){if(p.q6>.02){v.lf.run(rgN(),gtan(500),1.2);y+=v.lf.bp*p.q6*(1-tt/.04)*.8;}if(p.q5>.02){v.hf.run(rgN(),gtan(6000),.7);y+=v.hf.bp*p.q5*.5*Math.exp(-tt*120);}}
  v.t++;v.sd=sd*.5;if((v.rel||p.q3<.01)&&tt>v.tau*7&&!v.D.length)v.dead=true;return y*.5;},
 L(v,p){}};

/* ===== 함평 (pluck): 나비 날갯짓. 함평 나비축제, 유채꽃 =====
   나비 날개는 내려칠 때 세고 올릴 때 약하다. 날갯짓(q5, 박자 맞춤: 8분, 셋잇단, 16분, 여섯잇단, 32분)마다 그 모양의 진폭 변조가 걸리고,
   날갯짓마다 화음 음(으뜸, 5도, 옥타브, 장3도 위 옥타브, 5도 위 옥타브 …, 범위 q1)을 하나씩 울린다(아르페지오). 각 음은 이슬(q4)만큼 남는다.
   단맛(q8) 바탕 사인(꿀), 날개 깊이(q6) 진폭 변조 깊이, 시머(q2) 각 음의 2·3배음, 반짝임(q3) 아주 높은 짧은 삑, 날기(q7) 좌우로 날아다님 */
const RG_HARP=[0,7,12,16,19,24];
RGN.hampyeong={room:[.75,2.3,.35,.28],g:0.92,poly:6,
 I(v,p){const f=rgF(v,p);v.f=f;v.wp=.999;v.k=0;v.N=[];v.sp=[];v.bph=Math.random();v.fl=Math.random()*9;v.dk=Math.exp(-ISR/(.6+p.q4*2.4));v.ea=1;rgEnvI(v,.003);rgPan(v,p,f);},
 T(v,p,S){const e=rgEnv(v,p);v.ea*=v.dk;const rate=(p.bpm||120)/60*[2,3,4,6,8][Math.min(4,Math.floor(p.q5*5))];const fb=v.f*S.rgBn;
  v.wp+=rate*ISR;if(v.wp>=1){v.wp-=1;if(!v.rel){const n=1+Math.round(p.q1*5);const st=RG_HARP[v.k++%n];const ff=fb*Math.pow(2,st/12);if(ff<SR*.3){v.N.push({ph:0,f:ff,t:0,a:v.ea,k:Math.exp(-ISR/(.03+p.q4*.5))});if(v.N.length>6)v.N.shift();}}}
  const x=v.wp;const w=x<.22?Math.sin(x/.22*1.5708):Math.cos((x-.22)/.78*1.5708)**2;const am=1-p.q6+p.q6*w;
  v.bph+=fb*ISR;if(v.bph>=1)v.bph-=1;let y=(rgS(v.bph)+p.q2*.25*sn(2*v.bph))*p.q8*.5*v.ea*am;
  for(const q of v.N){q.ph+=q.f*ISR;if(q.ph>=1)q.ph-=1;y+=(rgS(q.ph)+p.q2*(.35*sn(2*q.ph)+.15*sn(3*q.ph)))*q.a*.45*(.4+.6*am);q.a*=q.k;}
  if(p.q3>.01&&!v.rel&&Math.random()<p.q3*12*ISR&&v.sp.length<4)v.sp.push({ph:0,f:Math.min(SR*.4,fb*[4,6,8][Math.floor(Math.random()*3)]),t:0});
  for(let i=v.sp.length-1;i>=0;i--){const s=v.sp[i];s.ph+=s.f*ISR;if(s.ph>=1)s.ph-=1;const u=s.t++*ISR;if(u>.06){v.sp.splice(i,1);continue;}y+=rgS(s.ph)*Math.sin(Math.PI*u/.06)*.08*p.q3*v.ea;}
  v.fl+=ISR;const pan=p.q7*Math.sin(v.fl*1.4)*Math.cos(v.fl*.9+1);y*=e;v.t++;v.sd=y*pan*.6;rgDone(v,y,.2);return y*.55;},
 L(v,p){}};

/* ===== 영광 (lead): 배음 창법(흐미, 후메이 시기트). 법성포 =====
   성문 펄스: 로젠버그(1971) 흐름 파형의 미분(열림 구간 사인, 닫힘 구간 짧은 하강). 목소리(q1)가 셀수록 닫힘이 짧아져 밝아진다.
   성도: 첫 포먼트(모음 q5, 300–800Hz) + 날카로운 둘째 포먼트(같은 주파수 공진기 둘을 이어 매우 뾰족하게, 초점 q3)가
   배음(q2, 4–14번째)을 하나 골라 휘파람처럼 크게 들린다. 둘째·셋째 포먼트가 합쳐지는 실제 배음 창법과 같은 원리.
   선율(q4) 누르는 동안 고르는 배음이 반 박자마다 걷고(6, 8, 9, 10, 12 …), 쓸기(q6) 배음 사이를 미끄러지는 시간,
   으르렁(q7) 한 주기 건너 펄스를 작게 해서 한 옥타브 아래 울림(카르기라), 숨(q8) 기식 잡음 */
const RG_OVM=[0,2,3,4,2,0,-1,0];
RGN.yeonggwang={room:[.55,1.6,.5,.26],g:3.0,poly:4,
 I(v,p){const f=rgF(v,p);v.f=f;v.ph=Math.random();v.alt=0;v.F1=new SVF();v.Fa=new SVF();v.Fb=new SVF();v.F3=new SVF();v.ht=4+p.q2*10;v.mi=0;v.mt=0;rgEnvI(v,.04);rgPan(v,p,f);},
 T(v,p,S){const e=rgEnv(v,p);const fb=v.f*S.rgBn*rgVib(v,5,6,.4);v.ph+=fb*ISR;if(v.ph>=1){v.ph-=1;v.alt^=1;}const q=v.ph;
  const Op=.5-p.q1*.12,Cl=.16-p.q1*.1;let g=q<Op?Math.sin(Math.PI*q/Op)*.5*Math.PI/Op:q<Op+Cl?-Math.sin(1.5708*(q-Op)/Cl)*1.5708/Cl:0;g*=Cl*.6;
  if(v.alt)g*=1-p.q7*.65;g+=rgN()*p.q8*.12*(q<Op?1:.3);
  if(p.q4>.01&&!v.rel&&--v.mt<=0){v.mt=SR*30/(p.bpm||120);v.mi++;}const mel=p.q4>.01?RG_OVM[v.mi&7]*p.q4:0;const ht=Math.min(4+p.q2*10+mel,SR*.42/fb);
  v.ht+=(ht-v.ht)*(1-Math.exp(-1/((.01+p.q6*.35)*SR)));const f2=fb*v.ht,k2=1/(6+p.q3*55);
  v.F1.run(g,gtan(300+p.q5*500),.3);v.Fa.run(g,gtan(f2),k2);v.Fb.run(v.Fa.bp*k2,gtan(f2),k2);v.F3.run(g,gtan(2700),.2);
  let y=v.F1.bp*.3*.6+v.Fb.bp*k2*(1.2+p.q3)+v.F3.bp*.2*.1+g*.04;v.t++;return y*e*.9;},
 L(v,p){}};

/* ===== 장성 (pad): 낙엽 소리. 백양사 단풍, 장성호 =====
   잎이 부딪히는 짧은 딱 소리를 포아송 과정으로 낸다(잎 q1이 밀도 15–900/초, 돌풍 q4가 밀도를 출렁이게).
   딱 소리마다 2–9kHz 사이 무작위 대역(바스락 q5가 밝기와 크기)으로 깎는다. 같은 딱 소리가 기본음 배음 1..6에 맞춘 공진기 묶음
   (울림 q6이 길이)을 울려 잎들이 화음을 노래하는 패드가 된다(패드 q2). 반영(q8) 호수에 비친 한 옥타브 아래 공진기,
   바람(q7) 부드러운 바람 잡음, 흐름(q3) 딱 소리마다 좌우 자리가 흩어짐 */
RGN.jangseong={room:[.6,2.2,.45,.3],g:3.6,poly:6,
 I(v,p){const f=rgF(v,p);v.f=f;v.mb=new RgMB(8,1);const T=.4+p.q6*2.6;for(let h=1;h<=6;h++)v.mb.add(f*h,Math.pow(h,-.55),T*Math.pow(h,-.3));if(p.q8>.01)v.mb.add(f*.5,p.q8*1.3,T*1.3);
  v.ce=0;v.cb=new SVF();v.cg=gtan(4000);v.gs=Math.random()*9;v.cp=0;v.wn=new SVF();v.exl=new SVF();rgEnvI(v,.2+(1-p.q1)*.3);rgPan(v,p,f);},
 T(v,p,S){const e=rgEnv(v,p);v.gs+=ISR*.4;const gust=1-p.q4+p.q4*(.5+.5*Math.sin(v.gs*1.3)*Math.sin(v.gs*.47+1))**2;const D=(15+p.q1*p.q1*900)*gust;
  if(!v.rel&&Math.random()<D*ISR){v.ce=.3+Math.random()*.7;v.cg=gtan(Math.min(SR*.42,(2000+Math.random()*7000)*(.5+p.q5*.7)));v.cp=rgN()*p.q3;}
  const x=rgN()*v.ce;v.ce*=.93;v.cb.run(x,v.cg,1.4);const leaf=v.cb.bp*(.18+p.q5*.4);v.exl.run(x,gtan(1500),.9);
  const pad=v.mb.tick(v.exl.lp*3+rgN()*.03*e)*p.q2*.9;let y=leaf*(1-p.q2*.4)+pad;if(p.q7>.01){v.wn.run(rgN(),gtan(500+gust*600),.7);y+=v.wn.lp*p.q7*.12*gust;}
  y*=e;v.t++;v.sd=leaf*v.cp*e*.6;return y;},
 L(v,p){}};

/* ===== 완도 (fx): 물속 소나 핑. 청해진, 전복 양식장 =====
   핑(q1 길이): 사인 펄스. 처프(q4) 펄스 동안 위에서 기본음으로 내려오는 FM 훑기(능동 소나의 LFM 핑), 링 변조(q3) 1.5배 반송파와 곱해 금속 쇳소리,
   선체 공진: 기본음 공진기가 펄스를 받아 길게 '피잉' 운다. 깊이(q2) 물속 저역 통과(깊을수록 어둡게), 거품(q7) 작은 오름 처프,
   함대(q8) 다른 배가 0.4·0.9초 뒤 5도 위·4도 아래에서 대답, 메아리(q5)·거리(q6): 공용 핑퐁 지연(해저에서 돌아오는 메아리, 돌 때마다 더 어둡게) */
RGN.wando={room:[.8,2.5,.45,.3],g:1.3,poly:8,bus:1,
 I(v,p){const f=rgF(v,p);v.f=f;v.Lp=.015+p.q1*p.q1*.5;v.ph=0;v.rph=0;v.mb=new RgMB(2,1);v.mb.add(f,1,.6+p.q1*2);v.mb.add(f*2.01,.25,.4+p.q1);v.lp=new SVF();v.bb=[];
  v.fl=p.q8>.02?[{t:Math.round(SR*.4),r:1.4983,ph:0,pn:.7},{t:Math.round(SR*.9),r:.7492,ph:0,pn:-.7}]:[];rgPan(v,p,f);},
 T(v,p,S){const t=v.t*ISR;const fb=v.f*S.rgBn;let s=0;
  if(t<v.Lp){const pe=Math.min(1,t/.003)*Math.min(1,(v.Lp-t)/.006);const fi=fb*Math.pow(2,p.q4*(1-t/v.Lp));v.ph+=fi*ISR;if(v.ph>=1)v.ph-=1;s=rgS(v.ph)*pe;}
  let sd=0;for(const F of v.fl){const u=v.t-F.t;if(u<0||u>v.Lp*SR)continue;const pe=Math.min(1,u/(.003*SR))*Math.min(1,(v.Lp*SR-u)/(.006*SR));F.ph+=fb*F.r*ISR;if(F.ph>=1)F.ph-=1;const z=rgS(F.ph)*pe*p.q8*.6;s+=z;sd+=z*F.pn;}
  v.rph+=fb*1.5*ISR;if(v.rph>=1)v.rph-=1;s=s*(1-p.q3*.7)+s*rgS(v.rph)*p.q3*1.2;let y=s*.5+v.mb.tick(s)*.9;
  if(p.q7>.01&&Math.random()<p.q7*8*ISR&&v.bb.length<5)v.bb.push({ph:0,f:800+Math.random()*1800,t:0});
  for(let i=v.bb.length-1;i>=0;i--){const b=v.bb[i];const u=b.t++*ISR;if(u>.05){v.bb.splice(i,1);continue;}b.ph+=b.f*(1+u*8)*ISR;if(b.ph>=1)b.ph-=1;y+=rgS(b.ph)*Math.exp(-u/.012)*.12*p.q7;}
  v.lp.run(y,gtan(Math.min(SR*.42,10000*Math.pow(2,-p.q2*4.5))),.8);y=v.lp.lp;rgSend(S,y*p.q5);v.t++;if(t>v.Lp)rgDone(v,y,.2);v.sd=sd*.4;return y*.6;},
 L(v,p){v.mb.damp(Math.max(.1,p.r));},
 post(S,p,L,R,n){if(!S.wd)S.wd={b:[new Float32Array(48000),new Float32Array(48000)],w:0,l:[0,0]};const W=S.wd;const D=Math.min(47000,Math.round((.12+p.q6*.6)*SR));const fb=p.q5*.72;const k=.35+.4*(1-p.q2);
  for(let i=0;i<n;i++){let r=W.w-D;if(r<0)r+=48000;const a=W.b[0][r],b=W.b[1][r];W.l[0]+=(a-W.l[0])*k;W.l[1]+=(b-W.l[1])*k;
   W.b[0][W.w]=S.rgB[i]+W.l[1]*fb;W.b[1][W.w]=W.l[0]*fb;W.w=(W.w+1)%48000;L[i]+=W.l[0]*.8;R[i]+=W.l[1]*.8;}}};

/* ===== 진도 (pad): 운림산방 먹 번짐. 소치 허련의 화실 앞 연못 =====
   음원: DSF(Moorer 1976, 이산 합 공식) Σ a^k·sin((k+1)θ)를 닫힌 꼴로 계산해 배음 수를 나이퀴스트 아래로 정확히 자른 부드러운 톱니.
   먹(q4)이 a(0.3–0.9), 위아래로 아주 조금 어긋난 둘. 번짐: 좌우 귀마다 다른 길이(소수 ms)의 올패스 네 개를 잇고
   계수 g를 첫 0.12초 안에 확산(q3)까지 올린다(계수가 움직이는 동안은 음이 조금 밀리므로 차오르는 동안에 끝낸다).
   올패스는 크기를 바꾸지 않고 시간만 흩으므로 음은 그대로인데 소리의 윤곽이 물에 떨어진 먹처럼 풀린다.
   번짐 시간(q2) 동안 저역 통과가 열리고(물 q5) 좌우 폭이 넓어진다(퍼짐 q1): 먹이 물에 퍼지듯 색과 폭이 천천히 번진다.
   소용돌이(q6) 올패스 길이를 천천히 흔듦, 한지(q7) 붓이 종이를 스치는 아주 작은 잡음, 방울(q8) 첫 순간 먹 방울이 떨어지는 작은 소리 */
const RG_APD=[[211,331,467,619],[241,359,503,683]];
RGN.jindo={room:[.8,2.8,.4,.3],g:0.82,poly:6,
 I(v,p){const f=rgF(v,p);v.f=f;v.ph=[Math.random(),Math.random()];v.Nh=Math.max(1,Math.min(60,Math.floor(SR*.45/(f*1.01))));v.a=.3+p.q4*.6;
  v.ap=RG_APD.map(ch=>ch.map(d=>({b:new Float32Array(1024),d:d*(SR/48000),w:0})));v.lp=[new SVF(),new SVF()];v.sw=Math.random();v.pn=new SVF();v.dr=0;rgEnvI(v,.12+p.q2*.6);rgPan(v,p,f);},
 T(v,p,S){const e=rgEnv(v,p);const t=v.t*ISR;const Tb=.4+p.q2*4;const bl=1-Math.exp(-t/Tb);const fb=v.f*S.rgBn*ISR;const a=v.a,N=v.Nh,aN=Math.pow(a,N);let src=0;
  for(let j=0;j<2;j++){v.ph[j]+=fb*(j?1.0012:.9988);if(v.ph[j]>=1)v.ph[j]-=1;const q=v.ph[j];const c1=rgS((q+.25)%1),s1=rgS(q);const qn=(q*(N+1))%1;const cN=rgS((qn+.25)%1),sN=rgS(qn);
   const den=1-2*a*c1+a*a;src+=((s1-aN*sN)*(1-a*c1)-(c1-aN*cN)*(-a*s1))/den;}src*=(1-a)*.5;
  if(t<.25&&p.q8>.01)src+=Math.sin(RG2PI*v.f*3*t*(1+t*4))*Math.exp(-t/.03)*p.q8*.5;
  if(p.q7>.01){v.pn.run(rgN(),gtan(2500),.8);src+=v.pn.bp*p.q7*.08;}
  const g=p.q3*.75*(1-Math.exp(-t/.12));v.sw+=ISR*.11;const md=p.q6*18*Math.sin(v.sw*RG2PI);const out=[0,0];
  for(let c=0;c<2;c++){let x=src;for(let j=0;j<4;j++){const A=v.ap[c][j];let rp=A.w-A.d-(j&1?md:-md);if(rp<0)rp+=1024;const i0=rp|0,fr=rp-i0;const z=A.b[i0&1023]*(1-fr)+A.b[(i0+1)&1023]*fr;const w=x-g*z;A.b[A.w]=w;A.w=(A.w+1)&1023;x=g*w+z;}
   v.lp[c].run(x,gtan(Math.min(SR*.42,250*Math.pow(2,(1.5+p.q5*5.5)*bl+.5))),.75);out[c]=v.lp[c].lp;}
  const m=(out[0]+out[1])*.5,s=(out[0]-out[1])*.5*(.3+p.q1*2.2)*bl;v.t++;v.sd=s*e*.8;return m*e*.8;},
 L(v,p){}};

/* ===== 신안 (lead): 1004개 사인 떼. 1004개의 섬, 천사대교, 증도 염전 =====
   보이스 하나에 사인 251개, 네 음 화음이면 1004개. 사인마다 배음 h(1..덩이 수 q5)를 정하고 그 둘레에 흩어 둔다(떼 q1: ±0–40센트, 짝을 지어 대칭).
   첫 사인은 기본음 정확한 자리의 '닻'(음정을 잡아 줌). 떠돎(q4) 사인마다 다른 느린 주기로 음이 흔들림, 따뜻함(q2) 배음 기울기,
   옥타브(q6) 일부를 두세 배 위 덩이로, 결정(q7) 일부를 비조화 높은 자리에(소금 결정의 반짝임), 소금(q3) 무작위 사인이 잠깐 반짝,
   숨(q8) 사인마다 느린 크기 숨쉬기. 주파수는 128표본마다 다시 계산하고 그 사이는 복소 회전(재귀 사인 발진기, 크기는 계산할 때마다 바로잡음)으로 돈다 */
RGN.sinan={room:[.7,2.3,.3,.3],g:0.6,poly:4,
 I(v,p){const f=rgF(v,p);v.f=f;const NP=251;v.NP=NP;const A=n=>new Float64Array(n);v.br=A(NP);v.ph=A(NP);v.re=A(NP);v.im=A(NP);v.cs=A(NP);v.sk=A(NP);v.a=A(NP);v.da=A(NP);v.a0=A(NP);v.lr=A(NP);v.lq=A(NP);v.tw=A(NP);
  const nh=1+Math.round(p.q5*7);let s2=0;
  for(let i=0;i<NP;i++){let h=1,d=0;if(i%2){const u=Math.random();h=1+Math.floor(Math.pow(u,1.8)*nh);if(Math.random()<p.q6*.4)h*=Math.random()<.6?2:4;d=p.q1*40*Math.sqrt(Math.random());v.dd=d;v.dh=h;}else if(i){h=v.dh;d=-v.dd;}
   let r=h*Math.pow(2,d/1200);if(i&&Math.random()<p.q7*.3)r=(6+Math.random()*10)*Math.pow(1+Math.random(),.05);
   v.br[i]=r;const ph0=Math.random()*RG2PI;v.re[i]=Math.cos(ph0);v.im[i]=Math.sin(ph0);v.lr[i]=.05+Math.random()*.35;v.lq[i]=Math.random();const a=(i?1:20)*Math.pow(r,-(.4+p.q2*1.4))*(r*f<SR*.44?1:0);v.a0[i]=a;s2+=a*a;}
  const nm=.5/Math.sqrt(s2);for(let i=0;i<NP;i++)v.a0[i]*=nm;v.cnt=0;rgEnvI(v,.04+(1-p.q1)*.05);rgPan(v,p,f);},
 T(v,p,S){if(--v.cnt<=0){v.cnt=128;const t=v.t*ISR,fb=v.f*S.rgBn*ISR,NP=v.NP;if(p.q3>.01&&Math.random()<p.q3*.8)v.tw[1+Math.floor(Math.random()*(NP-1))]=1;
   /* 128표본마다: 떠돎·숨쉬기는 표 사인(sn), 회전 계수도 표 사인으로(크기 오차는 아래에서 바로잡음) */
   for(let i=0;i<NP;i++){const ph=v.lr[i]*t+v.lq[i];const q=fb*v.br[i]*(i?1+p.q4*.006*sn(ph):1);v.cs[i]=sn(q+.25);v.sk[i]=sn(q);const re=v.re[i],im=v.im[i],m=1.5-.5*(re*re+im*im);v.re[i]=re*m;v.im[i]=im*m;let a=v.a0[i]*(1-p.q8*.7*(.5+.5*sn(ph*.7+.25)));if(v.tw[i]>.002){a*=1+v.tw[i]*3;v.tw[i]*=.85;}v.da[i]=(a-v.a[i])/128;}}
  const e=rgEnv(v,p);let y=0;const NP=v.NP,re=v.re,im=v.im,cs=v.cs,sk=v.sk,a=v.a,da=v.da;
  for(let i=0;i<NP;i++){const r=re[i],m=im[i],c=cs[i],s=sk[i];re[i]=r*c-m*s;const q=r*s+m*c;im[i]=q;y+=q*a[i];a[i]+=da[i];}
  v.t++;return y*e;},
 L(v,p){}};

/* =========================== 공용 엔진 래퍼 =========================== */
function rgMk(id){const R=RGN[id];return[
 (v,p,S)=>{v.t=0;v.pk=0;v.q=0;v.pp=p;v.S=S;R.I(v,p,S);},
 (v,p,k,S)=>{glide(v,p,k);v.sd=0;const y=R.T(v,p,S);if(!(y===y)||!(v.sd===v.sd)){v.dead=true;v.sd=0;return 0;}const g=R.g*vel(v);if(v.sd)v.sd*=g*(v.kill?1-v.kill/96:1);return y*g;},
 (v,p)=>{R.L(v,p);},
 (v)=>{const p=v.pp;if(!p)return;v.n=v.tn;v.cn=v.tn;v.t=0;v.pk=0;v.q=0;v.rel=false;v.kr=0;R.I(v,p,v.S);}];}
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
for(const id in RGN){const e='rg_'+id;const R=RGN[id];ENG[e]=rgMk(id);POLY[e]=R.poly||8;
 HOOK[e]={prep(S,p,k,n){S.rgBn=Math.pow(2,(S.bend||0)/12);S.rgI=-1;if(R.bus){if(!S.rgB)S.rgB=new Float32Array(128);S.rgB.fill(0);}if(R.prep)R.prep(S,p,n);},
  lfo(S){S.rgI++;},
  post(S,p,k,L,R2,n){if(R.post)R.post(S,p,L,R2,n);if(R.pz){if(!S.rgP)S.rgP=new RgPrism();S.rgP.run(L,R2,n,p.q5??0);}
   if(!S.rgR)S.rgR=new RgRoom();const rm=R.room;const sp=p.spc??.5;S.rgR.run(L,R2,n,cl(rm[0]*(.6+sp*.8),0,1),rm[1]*(.5+sp),rm[2],cl(rm[3]*sp*2,0,1));}};}

/* ===================== Akai S1000 (s1k) =====================
   기준: Akai S1000 사용 설명서의 프로그램·키그룹 구조, Sound On Sound / Audio Masterclass의 S2800·S3000 리뷰(S1000과 비교: "18dB/옥타브 고정 Q 필터가
   12dB/옥타브 공진 필터로 바뀌었다", 키그룹당 샘플 4개를 벨로시티 구역 4개로), 사양 목록("32옥타브(1센트 단위) 보간·데시메이션, 24비트 연산")
   - 16비트 샘플, 동시 발음 16
   - 피치: 고정 출력 표본율에서 위상 누산기로 읽고 보간한다. 올려 읽을 때는 데시메이션(보간 커널의 차단 주파수를 1/배율로 낮춤)
   - 키그룹: 건반 범위 + 벨로시티 구역(최대 4, sfz lovel/hivel). VEL XFADE를 켜면 이웃 구역 사이를 벨로시티로 크로스페이드
   - 재생 모드: AS SAMPLE(샘플의 루프 설정), LOOP IN RELEASE, LOOP UNTIL RELEASE, NO LOOPING, PLAY TO SAMPLE END(건반을 떼도 끝까지)
   - 루프 크로스페이드: 루프 끝 앞 구간을 루프 시작 앞 구간과 섞는다(실기는 샘플 편집, 여기서는 재생 때 계산)
   - 필터: 18dB/옥타브 저역 통과, 공진 없음(1극 + Q 1 2극 = 3차 버터워스). s3000 모드는 12dB/옥타브 공진형(비교용)
   - 엔벨로프 2개(ENV1 = 앰프 ADSR, ENV2 = 필터 ADSR), LFO 1개(삼각, 속도·깊이·지연, 모듈레이션 휠이 깊이를 더함), 벨로시티 → 음량·필터, 키 팔로
   근사: 보간 커널(8탭 해닝 창 싱크, 차단 6단계)은 공개 자료가 없어 정함. 내부 44.1kHz 대신 앱의 표본율로 계산. ENV·LFO 시간 눈금. 크로스페이드가 켜진 보이스는 실기에서 2보이스를 쓴다 */
const S1K_BD=[1,.8,.63,.5,.4,.32],S1K_PH=128;
const S1K_K=S1K_BD.map(c=>{const a=new Float32Array(S1K_PH*8);for(let ph=0;ph<S1K_PH;ph++){const fr=ph/S1K_PH;let s=0;for(let j=0;j<8;j++){const x=j-3-fr;const h=Math.abs(x)<1e-9?c:Math.sin(Math.PI*c*x)/(Math.PI*x);const w=.5+.5*Math.cos(Math.PI*x/4.5);a[ph*8+j]=h*w;s+=h*w;}for(let j=0;j<8;j++)a[ph*8+j]/=s;}return a;});
/* 키그룹·벨로시티 구역 고르기: [[구역, 이득]...] */
function s1kPick(R,n,vel,xf){const vv=vel*127;const C=R.filter(x=>n>=x.lo&&n<=x.hi);
 if(!C.length){let b=1e9,r=null;for(const x of R){const d=Math.abs(x.root-n);if(d<b){b=d;r=x;}}return r?[[r,1]]:[];}
 const lv=x=>x.lv||0,hv=x=>x.hv??127;const Z=C.filter(x=>vv>=lv(x)&&vv<=hv(x));
 if(!xf||C.length<2)return[[Z[0]||C[0],1]];
 const zs=C.slice().sort((a,b)=>lv(a)+hv(a)-lv(b)-hv(b)),c=zs.map(x=>(lv(x)+hv(x))/2);
 if(vv<=c[0])return[[zs[0],1]];if(vv>=c[c.length-1])return[[zs[zs.length-1],1]];
 for(let i=0;i<c.length-1;i++)if(vv>=c[i]&&vv<=c[i+1]){const w=(vv-c[i])/Math.max(1,c[i+1]-c[i]);return[[zs[i],Math.cos(w*Math.PI/2)],[zs[i+1],Math.sin(w*Math.PI/2)]];}
 return[[C[0],1]];}
function s1kZone(r,g,p,single){const L=r.d.length;const st=single?Math.floor(cl(p.st??0,0,1)*L):0,en=single?Math.max(st+2,Math.min(L-1,Math.floor(cl(p.en??1,0,1)*L))):L-1;
 let m=p.lm|0;const smpL=r.ls>=0&&r.le>r.ls+2;const useS=smpL&&(!single||m===0);
 if(m===0)m=(r.lm|0)&&smpL?1:3;/* AS SAMPLE: 샘플에 루프가 있으면 LOOP IN RELEASE */
 const ls=useS?r.ls:Math.floor(st+(en-st)*cl(p.lst??.5,0,.98)),le=useS?Math.min(r.le,en):en;
 const rev=p.rev>0;const z={d:r.d,sr:r.sr||SR,root:r.root??60,tn:(r.tn||0)/100,fix:r.fix,g:g*(r.g??1),st,en,ls,le,m,lp:!rev&&(m===1||m===2)&&le-ls>2,dir:rev?-1:1,pos:rev?en-1:st,done:0};
 z.X=z.lp?Math.min(Math.floor(cl(p.lxf||0,0,1)*.5*(le-ls)),ls):0;return z;}
function s1kTap(z,j){const d=z.d;if(z.lp&&j>=z.le)j-=z.le-z.ls;if(j<0||j>=d.length)return 0;let x=d[j];
 if(z.X>0&&z.lp&&j>=z.le-z.X&&j<z.le){const w=(j-(z.le-z.X))/z.X;x=x*(1-w)+d[j-(z.le-z.ls)]*w;}return x;}
function s1kI(v,p,S){const R=S.reg||[];const Z=R.length?s1kPick(R,v.n,v.vel,p.vxf>0):[];if(!Z.length){v.dead=true;return;}const single=R.length===1;
 v.z=Z.map(([r,g])=>s1kZone(r,g,p,single));v.e2=new Env();v.e2.on(true);v.f1=0;v.sv=new SVF();v.t=0;v.lph=0;}
function s1kRel(v){if(!v.z)return;v.e2.off();let te=false;for(const z of v.z){if(z.m===2)z.lp=false;if(z.m===4)te=true;}if(te){v.env.st=2;v.rel=false;}}
function s1kR(v,p,k,S){glide(v,p,k);const e=v.env.tick(k.ae);if(v.env.st===0){v.dead=true;return 0;}const e2=v.e2.tick(k.s1e2);v.t++;
 v.lph+=k.s1lr;if(v.lph>=1)v.lph-=1;const lfo=(1-4*Math.abs(v.lph-.5))*(k.s1ld>0?Math.min(1,v.t/k.s1ld):1);
 const pm=lfo*((p.vib||0)+S.mw*.5)*.5;let out=0,live=0;
 for(const z of v.z){if(z.done)continue;live++;const rate=(z.fix?1:Math.pow(2,(v.cn-z.root+(p.tune||0)+z.tn+S.bend+pm)/12))*z.sr*ISR;
  const K=S1K_K[rate<=1.1?0:rate<1.4?1:rate<1.8?2:rate<2.3?3:rate<2.9?4:5];const i=Math.floor(z.pos),o=(((z.pos-i)*S1K_PH)|0)*8;let y=0;
  for(let t=0;t<8;t++)y+=K[o+t]*s1kTap(z,i-3+t);out+=y*z.g;
  z.pos+=rate*z.dir;if(z.dir>0){if(z.lp&&z.pos>=z.le)z.pos-=z.le-z.ls;else if(z.pos>=z.en)z.done=1;}else if(z.pos<=z.st)z.done=1;}
 if(!live){v.dead=true;return 0;}
 /* 16비트 데이터 경로(bits 노브로 더 거칠게) */out=Math.round(out*k.s1q)/k.s1q;
 const fty=p.fty|0;let fc=(p.cut??18000)*Math.pow(2,(p.kt||0)*(v.cn-60)/12+(p.fe||0)*e2*7+(p.vc||0)*3*(v.vel-1)+(p.lcut||0)*lfo*2);
 if(fc<SR*.45&&(fc<17000||fty)){const g=gtan(fc);if(fty===0){const G=g/(1+g);const u=(out-v.f1)*G,y1=u+v.f1;v.f1=y1+u;v.sv.run(y1,g,1);out=v.sv.lp;}else{v.sv.run(out,g,2-2*(p.res||0)*.98);out=v.sv.lp;}}
 return out*e*(1-(p.vs??.5)*(1-v.vel))*.8;}
HOOK.s1k={prep(S,p,k){k.s1e2=ek(p.fa??.005,p.fd??.4,p.fs??.5,p.fr??.4,k.s1e2);k.s1lr=(p.lr??5)*ISR;k.s1ld=(p.ldl||0)*SR;k.s1q=Math.pow(2,cl(p.bits??16,4,16)-1);}};
Object.assign(ENG,{s1k:[s1kI,s1kR,s1kRel,null]});POLY.s1k=16;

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

/* ===================== GM/GS 사운드 모듈 (scv): Roland Sound Canvas 계열 =====================
   기준: General MIDI System Level 1(1991, 악기 128종과 타악기 키 배치 35–81), Roland GS 형식 해설(SC-55 사용 설명서의 NRPN 표와 이펙트 매크로)
   - 파트 하나: 프로그램 체인지로 악기를 고르고, 악기는 파셜 1–2개(웨이브 → TVF → TVA, 피치 엔벨로프, 비브라토)
   - GS 사운드 컨트롤(NRPN): 비브라토 속도·깊이·지연(01 08–0A), TVF 컷오프·공진(01 20–21), 엔벨로프 어택·디케이·릴리스(01 63, 64, 66). 값은 악기 기본값에 더하는 오프셋
   - 이펙트: 파트마다 리버브 보내기(CC91, 기본 40)와 코러스 보내기(CC93, 기본 0). 리버브 매크로 8종(Room 1–3, Hall 1–2, Plate, Delay, Panning Delay, 기본 Hall 2),
     코러스 매크로 8종(Chorus 1–4, Feedback Chorus, Flanger, Short Delay, Short Delay FB, 기본 Chorus 3)
   - 프로그램 129번(값 128)은 드럼 세트: GM 타악기 키 배치, 하이햇 세 키(42, 44, 46)는 서로 끊는다(배타 그룹)
   - 동시 발음 24
   근사: ROM 웨이브가 없어 소스를 합성(eng/_rom.js), 매크로별 리버브 시간·코러스 지연·깊이 수치, 파셜 구성, TVF 기울기(2극으로 둠) */
const GMI=(()=>{const L=romL,M=romM,N=romN,H=RH,F=RF;const I=[];const add=(p,vb)=>I.push({p:Array.isArray(p)?p:[p],vb});
 const pno=(o)=>M([[1,1,5],[2,.55,3.6],[3,.38,2.6],[4,.26,1.9],[5,.2,1.4],[6,.14,1.1],[7,.1,.8],[8,.07,.6],[9,.05,.5],[10,.04,.4]],Object.assign({B:.00035,a:.001,d:20,s:1,r:.35,fc:5200,kf:.8,an:[.12,.006,2500,.8],ks:.6},o));
 const mal=(md,o)=>M(md,Object.assign({a:.001,d:20,s:1,r:.4,an:[.2,.004,4000,.8],ks:.4},o));
 const pl=(o)=>M([[1,1,1.6],[2,.7,1.1],[3,.5,.8],[4,.35,.6],[5,.25,.45],[6,.18,.35],[7,.12,.3],[8,.08,.25]],Object.assign({a:.001,d:20,s:1,r:.25,fc:4000,kf:.6,an:[.25,.004,3000,1],ks:.5},o));
 const bw=(fm,o)=>L(H.saw,fm,Object.assign({a:.12,d:1,s:1,r:.35,fc:7000,kf:.3,tl:2},o));
 /* 0 피아노 */
 add(pno());add(pno({fc:9000,an:[.18,.005,4000,.8]}));add([pno({fc:3500,B:.0008,d:12}),L(H.saw,null,{lv:.12,fc:2500,a:.001,d:2,s:0,r:.3})]);add([pno({det:-8}),pno({det:9,lv:.8})]);
 add(M([[1,1,2.8],[2,.12,1.2],[3,.05,.6],[7.1,.18,.08],[14.3,.06,.03]],{fc:6000,kf:.3,r:.4,an:[.06,.003,1800,1]}));/* 로즈식 */
 add(M([[1,1,2.2],[2,.3,1],[14,.35,.12],[3,.08,.5]],{fc:9000,r:.35}));/* FM 일렉트릭 피아노 */
 add(M([[1,.8,1.2],[2,.9,.9],[3,.8,.7],[4,.7,.5],[5,.6,.4],[6,.5,.35],[8,.4,.25],[10,.3,.2]],{fc:9000,r:.1,an:[.35,.003,5000,1]}));/* 하프시코드 */
 add(M([[1,.7,.9],[2,.9,.7],[3,.8,.5],[4,.6,.4],[5,.5,.3],[6,.4,.25]],{fc:2600,q:1.5,fe:1.5,fd:.12,r:.08,an:[.2,.002,3000,1]}));/* 클라비넷 */
 /* 1 크로매틱 타악기 */
 add(mal([[1,1,1.2],[4,.3,.3],[10,.1,.08]]));add(mal([[1,1,1.5],[2.76,.5,.6],[5.4,.3,.3]],{oct:1}));add(mal([[1,1,1],[3.9,.4,.3],[9.1,.12,.1]],{oct:1}));
 add(mal([[1,1,2.2],[4,.35,.6],[10,.12,.15]],{tr:[5,.25]}));add(mal([[1,1,.4],[3.93,.45,.06],[9.2,.15,.02]]));add(mal([[1,1,.2],[3,.5,.05],[6.2,.2,.02]],{oct:1}));
 add(mal([[1,1,3],[2.76,.6,2],[5.4,.4,1.2],[8.93,.25,.7],[13.3,.12,.4]],{an:[.1,.005,2000,1]}));add(pl({fc:7000,an:[.35,.003,5000,1.5],det:4}));
 /* 2 오르간 */
 const og=(D,o)=>L(H.org(D),null,Object.assign({a:.004,d:1,s:1,r:.03,an:[.06,.004,3000,1]},o));
 add(og([8,8,8,0,0,0,0,0,0]));add([og([8,0,8,0,0,0,0,0,0]),M([[3,.6,.25]],{lv:.5,r:.05})]);add(og([8,6,8,8,6,8,0,6,8],{dr:2.2}));
 add(og([6,8,8,7,6,5,0,4,4],{a:.08,r:.6,fc:6000}));add(L(H.rd,F.acc,{a:.06,r:.15,fc:4500,tl:3}));add([L(H.rd,F.acc,{a:.04,r:.12,det:-7}),L(H.rd,F.acc,{a:.04,r:.12,det:7,lv:.8})]);
 add(L(H.rd,F.nas,{a:.04,r:.08,fc:5000,an:[.1,.05,2000,1]}),[5.5,.25,.2]);add([L(H.rd,F.acc,{a:.05,r:.15,det:-5}),L(H.rd,F.acc,{a:.05,r:.15,det:5,oct:-1,lv:.6})]);
 /* 3 기타 */
 add(pl({fc:2600,kf:.4}));add(pl({fc:6000,B:.0002}));add(pl({fc:1800,r:.2}));add(pl({fc:3800,d:10}));add(pl({fc:1500,d:.35,s:0,r:.05}));
 add(L(H.sat,null,{a:.003,d:3,s:.5,r:.15,fc:3000,dr:4,fe:1,fd:.3}));add(L(H.saw,null,{a:.003,d:4,s:.6,r:.15,fc:2600,dr:9}));add(M([[2,1,1.4],[4,.3,.6],[6,.15,.3]],{an:[.1,.003,4000,1]}));
 /* 4 베이스 */
 add(pl({fc:900,d:6,an:[.3,.008,800,1]}));add(pl({fc:1400,an:[.25,.006,1500,1]}));add(pl({fc:2200,an:[.45,.003,3000,1]}));add(L(H.tri,null,{a:.02,d:3,s:.6,r:.15,fc:1500,vb:1}),[5,.15,.6]);
 add(pl({fc:3200,an:[.6,.002,2500,1]}));add(pl({fc:4200,an:[.7,.002,3500,1],B:.0004}));
 add(L(H.saw,null,{a:.002,d:.5,s:.3,r:.08,fc:300,q:2,fe:3,fd:.18}));add(L(H.sq,null,{a:.002,d:.4,s:.5,r:.08,fc:500,q:1.6,fe:2.5,fd:.25}));
 /* 5 현 */
 add(bw(F.str,{fc:6000}),[5.5,.18,.3]);add(bw(F.vla,{fc:5000}),[5.3,.18,.3]);add(bw(F.vc,{fc:4000}),[5,.16,.3]);add(bw(F.vc,{fc:2500,oct:-1}),[5,.14,.3]);
 add(bw(F.str,{tr:[7,.6]}));add(M([[1,1,.4],[2,.5,.25],[3,.3,.15]],{fc:3000,r:.15}));add(M([[1,1,1.6],[2,.4,.9],[3,.2,.5],[4,.1,.3]],{fc:4000,an:[.08,.004,2000,1]}));
 add(M([[1,1,1.8],[1.5,.6,1.1],[2,.4,.9],[2.5,.3,.6]],{fix:0,an:[.3,.03,300,1]}));
 /* 6 합주 */
 add([bw(F.str,{det:-6,a:.15}),bw(F.str,{det:6,a:.15,lv:.8})]);add([bw(F.str,{det:-6,a:.6,r:.8}),bw(F.str,{det:6,a:.6,r:.8,lv:.8})]);
 add([L(H.saw,null,{a:.08,r:.6,fc:3500,det:-9}),L(H.saw,null,{a:.08,r:.6,fc:3500,det:9})]);add([L(H.saw,null,{a:.4,r:1,fc:2000,det:-12}),L(H.sq,null,{a:.4,r:1,fc:2200,det:12,lv:.6})]);
 add(L(H.saw,F.aah,{a:.25,r:.6,fc:5000,tl:4}),[5,.12,.4]);add(L(H.saw,F.ooh,{a:.2,r:.5,fc:3500,tl:6}),[5,.1,.4]);add([L(H.saw,F.aah,{a:.15,r:.5,fc:3000,tl:5,det:-5}),L(H.sq,F.ooh,{a:.15,r:.5,fc:3000,tl:5,det:5,lv:.5})]);
 add([M([[1,1,.25],[2,.8,.2],[3,.6,.15],[4,.5,.12],[5,.4,.1]],{an:[.5,.06,1500,.7],r:.2}),M([[1.5,.6,.2],[3,.4,.15]],{lv:.6})]);
 /* 7 금관 */
 const br=(fm,o)=>L(H.saw,fm,Object.assign({a:.03,d:1,s:1,r:.15,fc:1400,kf:.5,fe:1.4,fd:.12,q:.8},o));
 add(br(F.tpt,{fc:2000}),[5.5,.12,.5]);add(br(F.tbn,{fc:1200}),[5,.1,.5]);add(br(F.tbn,{fc:700,oct:-1}));add(br(F.nas,{fc:2800,fe:.5}));add(br(F.hrn,{fc:900,a:.06,fe:.8}));
 add([br(F.brs,{det:-7}),br(F.brs,{det:7,lv:.8})]);add([L(H.saw,null,{a:.02,r:.2,fc:900,fe:2.2,fd:.25,det:-8}),L(H.saw,null,{a:.02,r:.2,fc:900,fe:2.2,fd:.25,det:8})]);
 add([L(H.saw,null,{a:.15,r:.3,fc:700,fe:1.8,fd:.6,det:-6}),L(H.sq,null,{a:.15,r:.3,fc:700,fe:1.8,fd:.6,det:6,lv:.7})]);
 /* 8 리드(목관 리드) */
 const rd=(hs,fm,o)=>L(hs,fm,Object.assign({a:.03,r:.1,fc:4000,kf:.3,an:[.06,.05,2500,.8],tl:2},o));
 add(rd(H.saw,F.sax,{fc:5000}),[5,.12,.4]);add(rd(H.saw,F.sax,{fc:4000}),[5,.12,.4]);add(rd(H.saw,F.sax,{fc:3000}),[5,.12,.4]);add(rd(H.saw,F.sax,{fc:2000,oct:-1}),[5,.1,.4]);
 add(rd(H.saw,F.obo,{fc:4500}),[5.5,.08,.4]);add(rd(H.saw,F.obo,{fc:3000}),[5.5,.08,.4]);add(rd(H.saw,F.bsn,{fc:2000}),[5,.07,.4]);add(rd(H.rd,F.cla,{fc:3500}),[5,.06,.5]);
 /* 9 관(파이프) */
 const fl=(o)=>L(h=>h===1?1:h===2?.25:h===3?.08:0,null,Object.assign({a:.05,r:.12,an:[.15,.12,2500,.6],fc:8000},o));
 add(fl({oct:1}),[5.5,.12,.3]);add(fl({}),[5,.12,.3]);add(fl({an:[.08,.04,3000,.8]}));add(fl({an:[.35,.25,1800,.5]}));add(fl({an:[.5,.4,900,.6],a:.12}));add(fl({an:[.4,.2,1500,.6]}),[5,.2,.2]);add(L(H.sin,null,{a:.02,r:.1,oct:1}),[6,.2,.2]);add(L(H.sin,null,{a:.03,r:.1}));
 /* 10 신스 리드 */
 const ld=(hs,o)=>L(hs,null,Object.assign({a:.003,r:.12,fc:6000,kf:.3},o));
 add(ld(H.sq));add(ld(H.saw));add([fl({}),ld(H.saw,{lv:.3,fc:2000})]);add([ld(H.sq,{an:[.3,.03,3000,1]})]);add(ld(H.saw,{dr:4,fc:3500}));add(L(H.saw,F.aah,{a:.02,r:.2,fc:5000}));
 add([ld(H.saw),ld(H.saw,{det:700,lv:.8})]);add([ld(H.saw),ld(H.saw,{oct:-1,lv:.8})]);
 /* 11 신스 패드 */
 const pd=(hs,fm,o)=>L(hs,fm,Object.assign({a:.5,d:2,s:.9,r:1.2,fc:3000},o));
 add([pd(H.tri,null,{det:-5}),M([[1,.5,2],[2.76,.3,1]],{lv:.5,r:1})]);add([pd(H.saw,null,{det:-8,fc:1500}),pd(H.saw,null,{det:8,fc:1500})]);add([pd(H.saw,null,{a:.02,det:-10,fc:2400,fe:1,fd:.6}),pd(H.sq,null,{a:.02,det:10,fc:2400,fe:1,fd:.6})]);
 add(pd(H.saw,F.aah,{fc:4000}));add(pd(H.saw,F.str,{fc:3000}));add([pd(H.pl,null,{fc:5000}),pd(H.pl,null,{det:1200,lv:.4})]);add([pd(H.saw,F.ooh,{det:-6}),pd(H.tri,null,{det:6,oct:1,lv:.4})]);
 add([pd(H.saw,null,{fc:500,fe:3,fd:2.5,q:2,det:-6}),pd(H.saw,null,{fc:500,fe:3,fd:2.5,q:2,det:6})]);
 /* 12 신스 효과 */
 add([pd(H.tri,null,{}),M([[3.1,.5,.2],[5.7,.4,.15]],{an:[.3,.05,4000,1],lv:.5})]);add([pd(H.saw,F.str,{}),pd(H.tri,null,{oct:1,lv:.3})]);add([M([[1,1,2],[2.76,.5,1.5],[5.4,.3,1]],{}),pd(H.tri,null,{lv:.4})]);
 add([pd(H.saw,F.aah,{}),pl({lv:.5})]);add(pd(H.saw,null,{fc:9000}));add(pd(H.sq,null,{fc:800,q:3,fe:2,fd:3}),[3,.4,.5]);add([pd(H.tri,null,{}),M([[1,.6,.5]],{lv:.5})]);add(pd(H.pl,null,{fc:2000,q:2.5}),[7,.6,0]);
 /* 13 민속 */
 add(M([[1,1,1.6],[2,.8,1.2],[3,.7,1],[4,.6,.9],[5,.6,.8],[6,.5,.7],[7,.4,.6]],{fc:6000,an:[.35,.01,3000,2],pe:[.3,.02]}));add(pl({fc:5500,d:6,an:[.4,.003,4000,1]}));add(pl({fc:4500,an:[.6,.003,2000,1.5]}));add(pl({fc:5000,an:[.3,.004,3000,1]}));
 add(mal([[1,1,.8],[5.9,.4,.08],[12.3,.15,.03]]));add([L(H.rd,F.nas,{a:.05,r:.1,fc:5000}),L(H.saw,null,{oct:-1,lv:.4,fc:1500,a:.05,r:.1})]);add(bw(F.str,{fc:4000,a:.04}),[6,.2,.2]);add(rd(H.saw,F.nas,{fc:4500}),[6,.2,.3]);
 /* 14 타악기형 */
 add(mal([[1,1,.9],[2.76,.6,.5],[5.4,.4,.3]],{oct:1}));add(mal([[1,1,.4],[2.5,.4,.2]],{oct:1}));add(mal([[1,1,1.2],[2,.5,.8],[3,.4,.5],[4.1,.3,.3]]));add(mal([[1,1,.08],[2.6,.4,.04]],{an:[.5,.002,2000,2]}));
 add(M([[1,1,.6],[1.6,.4,.3]],{pe:[3,.03],an:[.5,.02,400,1]}));add(M([[1,1,.4]],{pe:[2,.05]}));add(M([[1,1,.3]],{pe:[12,.06],an:[.2,.01,2000,1]}));add(N({an:[1,2,6000,.7],nt:1,a:1.5,d:.1,s:0,r:.05}));
 /* 15 효과음 */
 add(N({an:[.6,.04,2500,2],a:.001,d:.1,s:0,r:.05}));add(N({an:[.6,.3,1200,.6],a:.15,r:.2}));add(N({an:[.8,9,800,.5],a:1.5,r:1.5,nt:2,tr:[.15,.8]}));add(L(H.sin,null,{oct:2,tr:[18,.8],pe:[5,.05]}),[12,1.5,0]);
 add(L(H.sq,null,{oct:1,tr:[20,1]}));add(N({an:[.9,9,300,.5],nt:2,tr:[22,.9],a:.2}));add(N({an:[.8,9,2500,.4],a:.6,r:1.2,tr:[13,.5]}));add(N({an:[1,.4,1200,.4],nt:2,a:.001,d:.6,s:0,r:.3,pe:[0,1]}));
 return I;})();
/* 드럼 세트: GM 타악기 키 → 소리. 형식 [이름, 파셜, 배타 그룹] */
const GMDR=(()=>{const M=romM,N=romN;const kick=(f,d)=>M([[1,1,d]],{fix:f,pe:[24,.025],an:[.5,.004,3000,1],d:d*2,s:1,r:.1,ks:0});
 const sn=(f,nz)=>[M([[1,1,.12],[1.6,.5,.08]],{fix:f,pe:[3,.01],an:[nz,.15,2500,.6],r:.1,ks:0})];
 const tom=f=>M([[1,1,.35],[1.5,.3,.15]],{fix:f,pe:[5,.05],an:[.2,.01,1500,1],r:.15,ks:0});
 const hat=(d)=>N({an:[1,d,8000,.6],nt:1,r:.05});const cym=(d,f)=>[N({an:[.9,d,f,.5],nt:1,r:.3}),M([[1,.4,d*.5],[1.48,.3,d*.4],[2.1,.2,d*.3]],{fix:f*.4,lv:.25,ks:0})];
 const T={};const set=(k,n,p,x)=>T[k]=[n,Array.isArray(p)?p:[p],x||0];
 set(35,'kick 2',kick(48,.35));set(36,'kick 1',kick(55,.28));set(37,'side stick',M([[1,1,.03],[2.3,.5,.02]],{fix:1700,an:[.5,.008,2500,2],ks:0}));set(38,'snare 1',sn(185,.9));set(39,'hand clap',N({an:[1,.12,1200,1.6],r:.1}));
 set(40,'snare 2',sn(220,1));set(41,'low floor tom',tom(82));set(42,'closed hh',hat(.04),1);set(43,'hi floor tom',tom(98));set(44,'pedal hh',hat(.06),1);set(45,'low tom',tom(115));set(46,'open hh',hat(.45),1);
 set(47,'low mid tom',tom(135));set(48,'hi mid tom',tom(155));set(49,'crash 1',cym(1.4,5000));set(50,'hi tom',tom(180));set(51,'ride 1',cym(1.8,3500));set(52,'chinese',cym(1,3000));set(53,'ride bell',M([[1,1,.8],[2.4,.5,.4],[3.9,.3,.3]],{fix:800,ks:0}));
 set(54,'tambourine',N({an:[.9,.18,7000,1.2],nt:1}));set(55,'splash',cym(.7,6000));set(56,'cowbell',M([[1,1,.25],[1.48,.8,.2]],{fix:560,fc:2500,ks:0}));set(57,'crash 2',cym(1.6,4500));set(58,'vibraslap',N({an:[.8,.8,3000,4],tr:[30,.9]}));set(59,'ride 2',cym(1.6,3000));
 set(60,'hi bongo',M([[1,1,.12]],{fix:420,pe:[2,.01],ks:0}));set(61,'low bongo',M([[1,1,.15]],{fix:300,pe:[2,.01],ks:0}));set(62,'mute hi conga',M([[1,1,.05]],{fix:340,ks:0}));set(63,'open hi conga',M([[1,1,.25]],{fix:340,pe:[1.5,.01],ks:0}));
 set(64,'low conga',M([[1,1,.3]],{fix:230,pe:[1.5,.01],ks:0}));set(65,'hi timbale',M([[1,1,.3],[2.3,.4,.2]],{fix:520,an:[.3,.02,3000,1],ks:0}));set(66,'low timbale',M([[1,1,.35],[2.3,.4,.2]],{fix:380,an:[.3,.02,2500,1],ks:0}));
 set(67,'hi agogo',M([[1,1,.4],[2.7,.4,.2]],{fix:900,ks:0}));set(68,'low agogo',M([[1,1,.4],[2.7,.4,.2]],{fix:660,ks:0}));set(69,'cabasa',N({an:[.8,.08,6000,1],nt:1}));set(70,'maracas',N({an:[.8,.05,7000,1],nt:1}));
 set(71,'short whistle',romL(RH.sin,null,{fix:2300,a:.01,d:.12,s:0,r:.03}));set(72,'long whistle',romL(RH.sin,null,{fix:2300,a:.01,d:.5,s:0,r:.05}));set(73,'short guiro',N({an:[.8,.1,3000,2],tr:[60,.9]}));set(74,'long guiro',N({an:[.8,.35,3000,2],tr:[45,.9]}));
 set(75,'claves',M([[1,1,.05]],{fix:2500,ks:0}));set(76,'hi wood block',M([[1,1,.06],[2.6,.3,.03]],{fix:1100,ks:0}));set(77,'low wood block',M([[1,1,.07],[2.6,.3,.03]],{fix:800,ks:0}));
 set(78,'mute cuica',M([[1,1,.08]],{fix:600,pe:[5,.03],ks:0}));set(79,'open cuica',M([[1,1,.25]],{fix:450,pe:[-4,.08],ks:0}));set(80,'mute triangle',M([[1,1,.08],[2.9,.4,.05]],{fix:4500,ks:0}),2);set(81,'open triangle',M([[1,1,1],[2.9,.4,.7]],{fix:4500,ks:0}),2);
 return T;})();
/* GS 매크로: 리버브 [크기, 시간초, 감쇠Hz, 프리딜레이ms, 출력] / 딜레이형은 [-1, 지연ms, 되먹임, 0, 출력, 팬] */
const GSREV=[[.45,.7,5000,4,.5],[.5,1,6500,6,.5],[.6,1.4,4500,10,.5],[.9,1.9,5500,15,.45],[1,2.6,5000,20,.45],[.7,1.8,9000,2,.45],[-1,280,.35,0,.4,0],[-1,320,.45,0,.4,1]];
/* 코러스 매크로 [지연ms, 속도Hz, 깊이ms, 되먹임] */
const GSCHO=[[9,.45,1.6,0],[8,1.1,2.4,.05],[8,.45,2.4,.08],[6,1.1,2,.16],[12,.3,3,.5],[2,.15,1.6,.85],[110,0,0,0],[110,0,0,.6]];
function scvI(v,p,S){const pr=cl(p.prog|0,0,128);let I;v.dr=0;
 if(pr===128){const d=GMDR[v.n];if(!d){v.dead=true;return;}I={p:d[1]};v.dr=1;if(d[2]){S.scvX=S.scvX||{};const o=S.scvX[d[2]];if(o&&!o.dead&&o!==v)o.kill=1;S.scvX[d[2]]=v;}}else I=GMI[pr];
 v.I=I;const t=x=>Math.pow(2,(x||0)/32);/* GS 오프셋 -64..63 → 시간 배율 약 1/4–4배 */
 romVI(v,I,{n:v.n,cut:(p.bright||0)*2+(p.res2||0)*0,ta:t(p.atk),td:t(p.dcy),tr:(p.rel2??1)*(v.dr?1:1),vsf:1.2});
 const q0=(p.res||0)/64;if(q0)v.ps.forEach(q=>{q.P=Object.assign({},q.P,{q:q.P.q*Math.pow(2,q0*2.5)});});
 v.vt=0;v.pan=0;}
function scvR(v,p,k,S){glide(v,p,k);v.vt++;const vb=v.I.vb;let pm=0;
 if(!v.dr){/* 비브라토: 악기 기본값 + GS NRPN 오프셋, 모듈레이션 휠은 깊이 */const rate=(vb?vb[0]:5.5)*Math.pow(2,(p.vibr||0)/48),dep=(vb?vb[1]:0)*Math.pow(2,(p.vibd||0)/24)+S.mw*.5,dl=(vb?vb[2]:.3)*Math.pow(2,(p.vibdl||0)/24);
  const ts=v.vt*ISR;if(dep>0&&ts>dl){pm=dep*Math.min(1,(ts-dl)/.3)*Math.sin(2*Math.PI*rate*ts);}}
 const y=romVR(v,k,v.dr?0:S.bend,pm,S);return y*vel(v)*.55;}
HOOK.scv={prep(S,p,k){const rv=p.rvt|0,ch=p.cht|0;if(!S.scvF){S.scvF={rv:new RomRev(),dl:new RomCho(),ch:new RomCho(),kr:-1,kc:-1};}const F=S.scvF;
  if(F.kr!==rv){F.kr=rv;const m=GSREV[rv]||GSREV[4];if(m[0]>0)F.rv.set(m[0],m[1],m[2],m[3]);else F.dl.set(m[1],0,0,m[2],m[5]);}
  if(F.kc!==ch){F.kc=ch;const m=GSCHO[ch]||GSCHO[2];F.ch.set(m[0],m[1],m[2],m[3]);}},
 post(S,p,k,L,R,n){const F=S.scvF;if(!F)return;const sr=(p.rev??40)/127,sc=(p.cho??0)/127;const m=GSREV[p.rvt|0]||GSREV[4];const dly=m[0]<0,rl=m[4]*1.4,cl_=.9;
  if(sr<=0&&sc<=0)return;for(let i=0;i<n;i++){const a=L[i],b=R[i],x=(a+b)*.5;let l=a,r=b;
   if(sc>0){const c=F.ch.run(x*sc);l+=c[0]*cl_;r+=c[1]*cl_;}
   if(sr>0){const o=dly?F.dl.run(x*sr):F.rv.run(x*sr);l+=o[0]*rl;r+=o[1]*rl;}L[i]=l;R[i]=r;}}};
Object.assign(ENG,{scv:[scvI,scvR,null,null]});POLY.scv=24;

/* ---------------- MOS 6581 / 8580 SID (sd2) ----------------
   기준: MOS 6581 데이터시트(1982), Commodore 64 Programmer's Reference Guide 부록, Dag Lem의 reSID 문서와 주석에 적힌 측정 사실
   (ADSR 비율 카운터 주기, 지수 감쇠 구간, ADSR 지연 버그, 6581과 8580의 파형 DAC 영점 차이), Bob Yannes 인터뷰.
   코드는 새로 썼다(reSID 소스는 옮기지 않음).
   wk.js의 sid 엔진과 달라진 점(감사 결과):
   - 발진기: 24비트 누산기를 칩 클럭(PAL 985248Hz / NTSC 1022727Hz)마다 더한다. 표본마다 약 20사이클을 돌려 평균한다(예전: 표본마다 한 번, 접힘 큼)
   - 주파수 레지스터 16비트 정수: Fout = Fn·클럭/2^24 (예전: 실수 주파수)
   - 삼각파 = 누산기 bit23으로 접은 값, 링 모듈레이션은 bit23을 소스 보이스 bit23과 xor. 펄스 폭은 12비트 레지스터
   - 노이즈: 23비트 LFSR(탭 22, 17), 누산기 bit19가 올라갈 때마다 민다. 출력 8비트는 LFSR 비트 22,20,16,13,11,7,4,2
   - 결합 파형: 예전은 단순 AND(너무 크고 거칠다). 여기서는 출력 비트가 이웃 비트에 끌려 내려가는 아날로그 현상을 이웃 가중 평균과 문턱으로 근사해
     6581은 얇고 작게, 8580은 더 크게 나온다(실측 표 대신 모델: 근사)
   - ADSR: 15비트 비율 카운터, 주기 표 9…31251 사이클, 8비트 엔벨로프 카운터, 감쇠·릴리스는 지수 근사 구간(255/93/54/26/14/6)
     서스테인은 레벨×17. 게이트를 켜면 엔벨로프는 0이 아니라 지금 값에서 어택을 시작한다
   - ADSR 지연 버그: 비율 카운터는 새 주기보다 이미 크면 0x7fff까지 돌아야 맞는다(최대 약 33ms). 채널 상태를 노트 사이에 유지하므로 실기처럼 생긴다
   - 6581 파형 DAC 영점(0x380)이 가운데가 아니라 엔벨로프가 움직이면 직류가 같이 움직여 '툭' 소리가 난다. 8580은 영점이 가운데
   - 필터: 칩에 하나(3보이스 공유)인 2적분기 상태 변수 필터. 예전은 보이스마다 필터. 모드 비트 LP/BP/HP 조합, 공진 Q = 0.707 + res/15
     8580 컷오프는 FC에 거의 비례(30Hz–12kHz). 6581은 FC 아래쪽이 200Hz대에 머물다 위에서 급히 오르는 곡선(칩마다 다름, 거듭제곱 곡선 근사)
     6581은 적분기가 포화한다(tanh 근사)
   - 마스터 볼륨 4비트, C64 보드의 출력 RC(저역 약 16kHz, 고역 약 16Hz)
   - 채널 3개. 링·싱크 소스는 실기 배선(보이스 1←3, 2←1, 3←2) 또는 '비율' 모드(보이스 3을 3OFF로 끄고 변조용으로만 쓰는 기법을 보이스마다 따로 둔 근사)
   - 드라이버 동작: PWM 스윕, 필터 스윕, 아르페지오는 음악 드라이버처럼 프레임(PAL 50Hz, NTSC 60Hz)마다 레지스터를 바꾼다 */
const SDRATE=[9,32,63,95,149,220,267,313,392,977,1954,3126,3907,11720,19532,31251];
const SDCLK=[985248,1022727];
const SDWF=[1,2,4,8,3,5,6,7];
/* 결합 파형 표: [칩][파형 비트 3..7][4096]. 인덱스는 누산기 상위 12비트(삼각파 접기 전) */
const SDCW=[[],[]];
(()=>{/* lam: 이웃 영향 거리(비트), al: 이웃 비중, th: 문턱, ps: 펄스가 높을 때 끌어올리는 힘. 6581은 결합 파형이 톱니 대비 rms 약 0.2(얇고 작다), 8580은 약 1로 맞췄다 */
 const P=[{lam:1.1,al:.65,th:.85,ps:.75},{lam:1.9,al:.5,th:.62,ps:1}];
 for(let c=0;c<2;c++){const q=P[c];for(const wf of [3,5,6,7]){const t=new Uint16Array(4096);
  for(let i=0;i<4096;i++){const tri=((i&0x800)?(~i<<1):(i<<1))&0xffe,saw=i;const bits=[];let cnt=0;
   for(let b=0;b<12;b++){let s=0;cnt=0;if(wf&1){s+=(tri>>b)&1;cnt++;}if(wf&2){s+=(saw>>b)&1;cnt++;}if(wf&4){s+=q.ps;cnt++;}bits.push(s/cnt);}
   let o=0;for(let b=0;b<12;b++){let ws=0,acc=0;for(let j=0;j<12;j++){if(j===b)continue;const w=Math.exp(-Math.abs(b-j)/q.lam);ws+=w;acc+=w*bits[j];}
    const v=bits[b]*(1-q.al)+q.al*acc/ws;if(v>=q.th&&bits[b]>0)o|=1<<b;}t[i]=o;}SDCW[c][wf]=t;}}})();
function sdCh(){return{acc:0,lf:0x7ffff8,b19:0,env:0,rc:0,ec:0,ep:1,st:2,hz:true,gate:0,owner:null,mac:0,out:0};}
function sdI(v,p,S){const H=sdH(S);v.S=S;
 /* 채널 고르기: 쉬는 채널(주인이 없거나 떼어졌거나 죽은) 중 가장 먼저, 없으면 가장 오래된 주인 것 */
 let best=-1,ba=1e18;for(let i=0;i<3;i++){const o=H.ch[i].owner;const free=!o||o.dead||o.kill;const sc=free?-1e9+i:(o.rel?-1e6:0)+o.age;if(sc<ba){ba=sc;best=i;}}
 const c=H.ch[best];if(c.owner&&c.owner!==v)c.owner.dead=true;c.owner=v;v.ci=best;v.c=c;v.mac=0;v.q=0;
 /* 게이트 켬: 상태만 어택으로, 카운터들은 그대로(지연 버그와 엔벨로프 연속) */
 c.gate=1;c.st=0;c.hz=false;
 if(!S.vs.some(x=>!x.rel&&!x.dead&&x!==v))H.fc=p.fc??1024;/* 필터 스윕은 새 악구(다른 건반이 없을 때)에서 다시 */}
function sdRel(v){if(v.c&&v.c.owner===v){v.c.gate=0;v.c.st=2;}}
function sdRT(v){if(v.c&&v.c.owner===v){v.c.gate=1;v.c.st=0;v.c.hz=false;}}
function sdH(S){if(!S.sdH)S.sdH={ch:[sdCh(),sdCh(),sdCh()],bus:new Float32Array(128),i:-1,fl:0,fb:0,fc:1024,fr:0,frame:0,arpI:0,arpC:0,held:[],lp:0,hp:0,hx:0,pwc:0,pwm:0,cyc:20,cacc:0};return S.sdH;}
function sdR(v,p,k,S){const H=sdH(S);const c=v.c;if(!c||c.owner!==v){v.dead=true;return 0;}glide(v,p,k);
 let note=v.cn;let mute=false;if((p.arpf|0)>0&&!v.rel){const hv=H.held;if(hv.length>1){if(hv[0]!==v)mute=true;else note=hv[H.arpI%hv.length].n+(v.cn-v.n);}}
 const clk=SDCLK[p.sclk|0],cyc=H.cyc;
 let Fn=Math.min(65535,Math.round(mtof(note+(p.tune||0)+S.lfo*(p.vib||0)*.5+S.bend)*16777216/clk));
 const wf=SDWF[p.wf|0]??2,chip=(p.chip|0)?1:0;const pw=cl(Math.round((p.pw??2048)+H.pwm),0,4095);
 const ring=(p.ring|0)>0,sync=(p.sync|0)>0,ratio=(p.mods|0)===1;
 let Fm=0,src=null;if(ratio){const r=[.5,1,1.5,2,3,4,5,7][p.mr|0];
  /* 싱크: 들리는 발진기를 비율만큼 올리고 숨은 소스가 음높이(실기에서 소스 보이스가 음정, 싱크된 보이스가 음색). 링만: 소스를 비율만큼 */
  if(sync){Fm=Fn;Fn=Math.min(65535,Math.round(Fn*r));}else Fm=Math.min(65535,Math.round(Fn*r));}else src=H.ch[(v.ci+2)%3];
 const per=[SDRATE[p.sa|0],SDRATE[p.sd|0],SDRATE[p.sr|0]],sus=(p.ss|0)*17;const tb=SDCW[chip][wf];const wz=chip?0x800:0x380;
 let sum=0;
 for(let t=0;t<cyc;t++){
  /* 변조 소스 누산기(비율 모드는 자기 그림자 발진기, 실기 모드는 앞 채널. 앞 채널은 같은 표본 안에서 이미 돌았거나 곧 돈다: 1표본 이내 어긋남은 근사) */
  let smsb=0,sover=false;if(ratio){const m0=v.mac;v.mac=(m0+Fm)&0xffffff;smsb=v.mac&0x800000;sover=!(m0&0x800000)&&smsb;}else{smsb=src.acc&0x800000;sover=src.ov;}
  const a0=c.acc;let a=(a0+Fn)&0xffffff;if(sync&&sover)a=0;c.acc=a;c.ov=!(a0&0x800000)&&(a&0x800000);
  /* 노이즈: bit19가 0→1 */
  const b19=a&0x80000;if(b19&&!c.b19){const l=c.lf;c.lf=((l<<1)|(((l>>22)^(l>>17))&1))&0x7fffff;}c.b19=b19;
  let out;const hi=a>>>12;
  if(wf===8){const l=c.lf;out=(((l>>22)&1)<<11)|(((l>>20)&1)<<10)|(((l>>16)&1)<<9)|(((l>>13)&1)<<8)|(((l>>11)&1)<<7)|(((l>>7)&1)<<6)|(((l>>4)&1)<<5)|(((l>>2)&1)<<4);}
  else{const msb=ring?((a^smsb)&0x800000):(a&0x800000);
   if(wf===1)out=((msb?~a:a)>>>11)&0xffe;else if(wf===2)out=hi;else if(wf===4)out=hi>=pw?0xfff:0;
   else{const idx=ring&&(wf&1)?((hi&0x7ff)|(msb?0x800:0)):hi;out=tb[idx];if((wf&4)&&hi<pw)out=0;}}
  /* ADSR 비율 카운터(15비트). 지금 주기보다 크면 넘쳐서 돌아와야 맞는다 */
  const rp=per[c.st];if(++c.rc&0x8000)c.rc=(c.rc+1)&0x7fff;
  if(c.rc===rp){c.rc=0;
   if(c.st===0||++c.ec===c.ep){c.ec=0;if(!c.hz){
    if(c.st===0){c.env=(c.env+1)&0xff;if(c.env===0xff)c.st=1;}else if(c.st===1){if(c.env!==sus)c.env=(c.env-1)&0xff;}else c.env=(c.env-1)&0xff;
    const e=c.env;if(e===0xff)c.ep=1;else if(e===0x5d)c.ep=2;else if(e===0x36)c.ep=4;else if(e===0x1a)c.ep=8;else if(e===0x0e)c.ep=16;else if(e===0x06)c.ep=30;else if(e===0){c.ep=1;c.hz=true;}}}}
  sum+=(out-wz)*c.env;}
 const x=mute?0:sum/cyc/(2048*255)*.55;
 if(v.rel&&c.env===0&&c.st===2){if(++v.q>SR*.05)v.dead=true;}else v.q=0;
 /* 필터로 가는 보이스는 칩 필터 버스로, 나머지는 바로 */
 if((p.fmode|0)>0){H.bus[H.i]+=x;return 0;}
 return x*.7071;}
/* 블록 후처리: 공유 필터, 마스터 볼륨, 보드 RC */
function sdPost(S,p,k,L,R,n){const H=sdH(S);const chip=p.chip|0;const fm=p.fmode|0;const mode=[0,1,2,4,3,5,6,7][fm];
 const fc=cl(H.fc,0,2047);const f=chip?30+fc*5.8:220+17780*Math.pow(fc/2047,3.2);const g=Math.tan(Math.PI*Math.min(f,SR*.45)*ISR);const kq=1/(.707+(p.fres|0)/15);
 const vol=(p.svol??15)/15;const sat=chip?0:1;let lp=H.fl,bp=H.fb;
 for(let i=0;i<n;i++){let x=H.bus[i];H.bus[i]=0;
  if(fm>0){/* TPT 상태 변수 필터. 6581은 적분기 상태가 포화 */
   const hpv=(x-(kq+g)*bp-lp)/(1+g*(kq+g));const b1=g*hpv+bp;const l1=g*b1+lp;bp=sat?Math.tanh(b1*1.4+g*hpv)/1.4:b1+g*hpv;lp=sat?Math.tanh((l1+g*b1)*1.2)/1.2:l1+g*b1;
   x=((mode&1)?l1:0)+((mode&2)?b1:0)+((mode&4)?hpv:0);}
  x=x*.7071*vol;L[i]+=x;R[i]+=x;
  /* C64 보드 출력: 저역 약 16kHz, 고역(커플링) 약 16Hz */
  let y=(L[i]+R[i])*.5;H.lp+=(y-H.lp)*k.sdLp;H.hp=.99791*(H.hp+H.lp-H.hx);H.hx=H.lp;L[i]=R[i]=H.hp;}
 H.fl=lp;H.fb=bp;}
Object.assign(ENG,{sd2:[sdI,sdR,sdRel,sdRT]});POLY.sd2=3;
HOOK.sd2={prep(S,p,k,n){const H=sdH(S);H.i=-1;H.held=S.vs.filter(x=>!x.rel&&!x.dead&&!x.kill);k.sdLp=1-Math.exp(-2*Math.PI*16000*ISR);H.clk=SDCLK[p.sclk|0];if(H.fc===undefined)H.fc=p.fc??1024;},
 lfo(S,p){const H=sdH(S);H.i++;H.cacc=(H.cacc||0)+H.clk*ISR;H.cyc=H.cacc|0;H.cacc-=H.cyc;
  /* 드라이버 프레임: PAL 50Hz, NTSC 60Hz */
  H.fr+=((p.sclk|0)?60:50)*ISR;if(H.fr>=1){H.fr-=1;
   if((p.arpf|0)>0&&++H.arpC>=(p.arpf|0)){H.arpC=0;H.arpI++;}
   /* PWM 스윕: 레지스터 단위 삼각 */
   const d=p.pwm||0;if(d>0){H.pwc+=(p.pwr??1)/((p.sclk|0)?60:50);H.pwm=d*(1-4*Math.abs((H.pwc%1)-.5));}else H.pwm=0;
   /* 필터 스윕: 프레임마다 FC에 더한다 */
   const sw=p.fsw||0;if(sw)H.fc=cl(H.fc+sw,0,2047);else H.fc=p.fc??1024;}},
 post:sdPost};

/* ===================== Simmons SDS-V (sdsv) =====================
   기준(원본): 공장 모듈 회로도와 블록 도표(archive.org simmons-sds-v-schematics), SDS-V 사용 설명서.
   - 드럼 모듈 하나 = VCO(1458, 삼각파 + RC 저역) + 잡음(2N5172) → SSM2044 4극 저역 필터 → CA3080 VCA 둘, 그리고 클릭 엔벨로프가 잡음을 여는 세 번째 VCA
   - 엔벨로프 셋: 높은 이득(약하게 쳐도 꽉 참), 낮은 이득(세게 칠 때만), 클릭(스파이크). 베이스·스네어의 벤드는 높은 이득 쪽이라 세기와 무관,
     톰의 벤드는 낮은 이득 쪽이라 세게 칠수록 음이 더 높이서 시작한다(설명서 "Harder hits send the pitch higher")
   - 잡음 필터 컷오프 = NOISE PITCH, 처음에 밝다가 소리가 줄며 어두워진다(필터 스윕, 스네어는 0). 스네어만 VCO에 변조 발진기
   - 앞면 노브(위에서부터): noise pitch, tone pitch, bend(아래로만), decay(전체 길이), noise/tone, click/drum
   - 하이햇·심벌 모듈은 아날로그 잡음만이 아니라 EPROM에 든 디지털 심벌 녹음을 돌린다(tone = 재생 속도, noise/tone = 잡음과 녹음 비율, sweep·bend는 양방향, bell/cymbal)
   근사(원본 자료에 부품값이 없어 확인 못 함): 음높이 범위(베이스 30–440Hz, 스네어·톰 100–880Hz, 로 톰 30–880Hz)와 벤드 폭 약 3옥타브는
   역설계 에뮬레이션(VSDSX) 문서 값, 감쇠·스윕 시간 범위, 스네어 변조 발진기 속도와 깊이, EPROM 심벌 원음(8비트 합성음으로 대신, 앞뒤 왕복 재생) */
(()=>{
const K=v=>(v??5)/10,kn2=(v,a,b)=>a*Math.pow(b/a,K(v));
const MOD={b:{lo:30,hi:440,sw:1,snare:0,tomBend:0},s:{lo:100,hi:880,sw:0,snare:1,tomBend:0},t1:{lo:30,hi:880,sw:1,snare:0,tomBend:1},t2:{lo:100,hi:880,sw:1,snare:0,tomBend:1},t3:{lo:100,hi:880,sw:1,snare:0,tomBend:1}};
function drum(id){const M=MOD[id],q=k=>id+k;return{init(v,p){v.ph=0;v.mp=0;v.f1=new DKSvf();v.f2=new DKSvf();v.lp=new DKOne();v.vel=cl(v.vel??.8,0,1);
  /* 엔벨로프 세기: 높은 이득은 약하게 쳐도 거의 가득, 낮은 이득은 세게 칠 때만 */v.hg=Math.min(1,v.vel*2.2);v.lg=v.vel*v.vel;},
 run(v,p,S,ts){const dec=kn2(p[q('dc')],.05,2.5);const env=Math.exp(-ts/(dec/6.9*1.0));
  const bendEnv=Math.exp(-ts/(dec*.18))*(M.tomBend?v.lg:v.hg);const f=kn2(p[q('tp')],M.lo,M.hi)*Math.pow(2,3*K(p[q('bd')])*bendEnv)*(M.snare?1+.012*Math.sin(2*Math.PI*35*ts):1);
  v.ph+=f*ISR;if(v.ph>=1)v.ph-=1;const tone=v.lp.lp(1-4*Math.abs(v.ph-.5),f*3);/* 삼각파 + RC 저역 */
  const fc=kn2(p[q('np')],150,12000)*Math.pow(2,M.sw*2.5*env);const w=Math.random()*2-1;v.f1.run(w,fc,M.snare?1.6:.7);v.f2.run(v.f1.lp,fc,M.snare?1.6:.7);const nz=v.f2.lp*1.6;
  const nt=K(p[q('nt')]),body=(tone*(1-nt)+nz*nt)*env*v.hg;
  const clickEnv=Math.exp(-ts/.0015);const cd=K(p[q('ck')]);const click=nz*clickEnv*2.5;
  return (body*(1-cd*.5)+click*cd)*1.1;}};}
/* 하이햇·심벌 모듈: 8비트 원음을 앞뒤로 왕복 재생(555 클럭) + 잡음, 양방향 스윕과 벤드 */
function rnd(seed){let s=seed>>>0;return()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};}
const CYM=(()=>{const N=4096,r=rnd(55),b=new Float32Array(N),P=[];for(let i=0;i<40;i++)P.push({f:300+r()*90,ph:r(),a:.3+r()*.7});/* 주기 단위로 감는 짧은 녹음이라 표본 위치 기준 주파수 */
 for(let n=0;n<N;n++){let s=0;for(const q of P)s+=q.a*sn(q.ph+q.f*n/N*7);b[n]=s/40*2+(r()*2-1)*.35;}let m=0;for(const x of b)m=Math.max(m,Math.abs(x));for(let n=0;n<N;n++)b[n]=Math.round(b[n]/m*127)/127;return b;})();
function cym(id,closed){const q=k=>id+k;return{choke:closed!=null?'hh':null,open:closed===false,init(v,p){v.pi=0;v.dir=1;v.f=new DKSvf();v.h=new DKOne();v.vel=cl(v.vel??.8,0,1);},
 run(v,p,S,ts){const dec=closed?.06:kn2(p[q('dc')],.15,4);const env=Math.exp(-ts*6.9/dec);const sw=((p[q('sw')]??0))/5,bd=((p[q('bd')]??0))/5;
  const clk=kn2(p[q('tp')],8000,40000)*Math.pow(2,bd*(1-env)*-1);v.pi+=v.dir*clk*ISR;if(v.pi>=CYM.length-1){v.pi=CYM.length-1;v.dir=-1;}if(v.pi<=0){v.pi=0;v.dir=1;}
  const smp=CYM[v.pi|0];const nt=K(p[q('nt')]);const x=smp*(1-nt)+(Math.random()*2-1)*nt;
  const fc=5000*Math.pow(2,sw*2.5*(env-.5));v.f.run(x,fc,.8);const bl=K(p[q('bl')]);const y=v.h.hp(v.f.lp*(1-bl)+v.f.bp*bl*2.2,600);return y*env*(.4+.6*v.vel)*1.3;}};}
const pads=new Array(16).fill(null);pads[0]=drum('b');pads[2]=drum('s');pads[8]=drum('t1');pads[9]=drum('t2');pads[10]=drum('t3');
pads[5]=cym('h',true);pads[6]=cym('h',false);pads[7]=cym('c',null);
dkRegister('sdsv',{pads,gain:.6});})();

/* ---------------- ARP / Eminent Solina String Ensemble (sol) ----------------
   기준: Wikipedia ARP String Ensemble(12음 발생기 + 옥타브 분주, 49건반 완전 폴리, BBD 3줄 코러스와 LFO 2개, SE-I/II 모노, SE-III/IV 스테레오),
     KVR "solina ensemble effect" 토론(JCJR: 분주 사각파를 음·옥타브마다 수동 소자로 다듬은 오목한 축전기 방전꼴 톱니, 모든 음을 섞은 뒤 코러스 하나,
     brok landers: 코러스 LFO는 사각을 저역 통과한 사인 비슷한 꼴),
     Florian Anwander "Roland string choruses"(같은 계열 RS-202: BBD 3줄, 6.25Hz와 0.66Hz LFO가 짝을 이뤄 서로 120°씩 어긋난 3상)
     https://en.wikipedia.org/wiki/ARP_String_Ensemble  https://www.kvraudio.com/forum/viewtopic.php?p=2620101  http://www.florian-anwander.de/roland_string_choruses/
   - 음 발생: 마스터 클럭을 정수로 나눈 최상위 옥타브 12음(탑 옥타브 분주 IC, MK50240 계열 분주비 239–451, 클럭 2.00024MHz. Solina에 실제로 쓰인 칩 번호는 확인 못 함)을 다시 2진 분주.
     같은 음이름은 모든 옥타브가 한 발진기에서 나오므로 위상이 묶여 있다(보이스끼리 맥놀이 없음). 분주비 때문에 평균율에서 몇 센트 어긋난다
   - 파형: 분주 사각파가 바뀔 때마다 축전기를 채우고 한 주기 동안 저항으로 방전하는 오목한 톱니(JCJR 설명). 트럼펫·호른은 사각파 쪽
   - 레지스터(탭): 바이올린, 비올라, 트럼펫, 호른은 건반 전체, 첼로·콘트라베이스는 아래쪽 베이스 구간만. 보이스는 레지스터별 버스로 모여
     공통 음색 필터를 지난 뒤(분주식 오르간 구조) 한 앙상블로 들어간다
   - 엔벨로프: 건반마다 키잉 회로. CRESCENDO(어택), SUSTAIN(릴리스) 슬라이더
   - 앙상블: BBD 3줄을 느린 LFO와 빠른 LFO의 합으로 변조, 각 줄은 120°씩 어긋난 위상. 출력은 세 줄의 합(원음 없음). SE-I/II는 모노,
     스테레오 선택 시 세 줄을 왼쪽·가운데·오른쪽으로(SE-III/IV를 흉내, 근사)
   - 근사: 레지스터별 피트와 음색 필터 값, 베이스 구간 경계(c4 아래), 방전 시정수(주기의 0.35배), 엔벨로프 시간 범위(어택 10ms–3s, 릴리스 50ms–5s),
     BBD 지연(중심 6ms, 느린 ±1.5ms, 빠른 ±0.25ms)과 BBD 대역(9kHz), LFO 수치는 Solina 실측이 아니라 RS-202 값 */
const SOLDIV=[239,451,426,402,379,358,338,319,301,284,268,253];/* c c# d d# e f f# g g# a a# b. 2MHz/239 = 8369Hz = MIDI 120, 나머지는 MIDI 109–119 */
const SOLCLK=2000240;
/* 레지스터 → 버스: 0 위 8' 톱니, 1 위 4' 톱니, 2 위 8' 사각, 3 아래 8' 톱니, 4 아래 16' 톱니 */
function solI(v,p,S){v.e=new ABEnv();v.e.on();const n=v.n|0;v.pc=((n%12)+12)%12;v.oct=(v.pc===0?120:108+v.pc)-n;/* 최상위 음에서 몇 반음 아래인지(12의 배수) */
 v.lo=n<(p.split??60);v.h=[0,0,0,0,0];}
function solRel(v){v.e.off();}function solRT(v){v.e.on();}
/* 분주 출력 위상: 최상위 음 위상 P를 2^k로 나눈다 */
function solPh(S,pc,k){const x=S.solP[pc]*SOLP2[k+2];return x-Math.floor(x);}
const SOLP2=new Float64Array(16).map((_,i)=>Math.pow(2,-(i-2)));/* 2^-k, k = -2..13 */
/* 축전기 방전 톱니: 주기 시작에 1로 충전, 이후 exp(-φ/a). 계단 크기만큼 polyBLEP, 직류 제거 */
const SOLA=.35,SOLE=Math.exp(-1/SOLA),SOLM=SOLA*(1-SOLE);
const SOLX=new Float32Array(1025).map((_,i)=>Math.exp(-i/1024/SOLA));/* 방전 곡선 표 */
function solSaw(ph,dt){const x=ph*1024,i=x|0;const e=SOLX[i]+(SOLX[i+1]-SOLX[i])*(x-i);return(e-SOLM+(1-SOLE)*.5*blep(ph,dt))*2/(1-SOLE);}
function solR(v,p,k,S){const e=v.e.tick(0,k.solA,0,1,1,k.solR);if(v.e.st===0){v.dead=true;return 0;}
 const B=S.solB,i=S.solI;if(!B||i<0)return 0;const pc=v.pc,k8=v.oct/12;const g=e*(.55+.45*v.vel)*.045;
 const f8=SOLCLK/SOLDIV[pc]*SOLP2[k8+2]*k.solT;/* 8' 음 */
 const up=(p.vln|0)||(p.vla|0)||(p.trp|0)||(p.hrn|0);
 if(up){if((p.vln|0)||(p.vla|0))B[0][i]+=solSaw(solPh(S,pc,k8),f8*ISR)*g;
  if(p.vln|0)B[1][i]+=solSaw(solPh(S,pc,k8-1),2*f8*ISR)*g;
  if((p.trp|0)||(p.hrn|0)){B[2][i]+=sqB(solPh(S,pc,k8),f8*ISR,.5)*g;}}
 if(v.lo){if(p.cel|0)B[3][i]+=solSaw(solPh(S,pc,k8),f8*ISR)*g;if(p.cbs|0)B[4][i]+=solSaw(solPh(S,pc,k8+1),.5*f8*ISR)*g;}
 return 0;}
/* RBJ 쿡북 2차(저역, 고역, 대역, 피킹) */
class SolBQ{constructor(t,f,q,db){const w=2*Math.PI*f/SR,c=Math.cos(w),s=Math.sin(w),al=s/(2*q);let b0,b1,b2,a0,a1,a2;
 if(t==='lp'){b0=(1-c)/2;b1=1-c;b2=b0;a0=1+al;a1=-2*c;a2=1-al;}else if(t==='hp'){b0=(1+c)/2;b1=-(1+c);b2=b0;a0=1+al;a1=-2*c;a2=1-al;}
 else if(t==='bp'){b0=al;b1=0;b2=-al;a0=1+al;a1=-2*c;a2=1-al;}else{const A=Math.pow(10,db/40);b0=1+al*A;b1=-2*c;b2=1-al*A;a0=1+al/A;a1=-2*c;a2=1-al/A;}
 this.b0=b0/a0;this.b1=b1/a0;this.b2=b2/a0;this.a1=a1/a0;this.a2=a2/a0;this.x1=this.x2=this.y1=this.y2=0;}
 run(x){const y=this.b0*x+this.b1*this.x1+this.b2*this.x2-this.a1*this.y1-this.a2*this.y2;this.x2=this.x1;this.x1=x;this.y2=this.y1;this.y1=y;return y;}}
function solPrep(S,p,k,n){k.solA=kn(p.cre??2,.01,3);k.solR=kn(p.sus??4,.05,5);k.solT=Math.pow(2,(p.tune||0)/12);
 if(!S.solB){S.solB=[0,1,2,3,4].map(()=>new Float32Array(128));S.solP=new Float64Array(12);for(let j=0;j<12;j++)S.solP[j]=Math.random()*1024;
  S.solF={vln:[new SolBQ('hp',300,.7),new SolBQ('pk',2600,1.2,6),new SolBQ('lp',7000,.7)],vla:[new SolBQ('hp',150,.7),new SolBQ('lp',3000,.7),new SolBQ('lp',3000,.7)],
   trp:[new SolBQ('bp',1300,1.2),new SolBQ('lp',5000,.7)],hrn:[new SolBQ('hp',100,.7),new SolBQ('lp',900,.7)],cel:[new SolBQ('hp',60,.7),new SolBQ('lp',1800,.7)],cbs:[new SolBQ('lp',700,.7),new SolBQ('lp',700,.7)]};
  S.solD=[0,1,2].map(()=>({b:new Float32Array(2048),w:0}));S.solIn=[new SolBQ('lp',9000,.7),new SolBQ('lp',9000,.7)];S.solOut=[0,1,2].map(()=>new SolBQ('lp',9000,.7));S.solLs=0;S.solLf=0;}
 for(const b of S.solB)b.fill(0);S.solI=-1;}
function solLfo(S,p,k){S.solI++;const P=S.solP;if(!P)return;for(let j=0;j<12;j++){P[j]+=SOLCLK/SOLDIV[j]*k.solT*ISR;if(P[j]>=1024)P[j]-=1024;}}
function solPost(S,p,k,L,R,n){const B=S.solB,F=S.solF;if(!B)return;const ens=(p.ens??1)>0,st=(p.out|0)===1,G=p.lvl??1;
 const run=(fl,x)=>{for(const f of fl)x=f.run(x);return x;};
 for(let i=0;i<n;i++){let x=0;
  if(p.vln|0)x+=run(F.vln,B[0][i]+B[1][i]*.8)*1.1;if(p.vla|0)x+=run(F.vla,B[0][i]);
  if(p.trp|0)x+=run(F.trp,B[2][i])*1.6;if(p.hrn|0)x+=run(F.hrn,B[2][i])*1.2;
  if(p.cel|0)x+=run(F.cel,B[3][i]);if(p.cbs|0)x+=run(F.cbs,B[4][i])*1.3;
  x*=G;
  if(!ens){L[i]=R[i]=x;continue;}
  /* 앙상블: 느린(0.66Hz)·빠른(6.25Hz) 3상 LFO로 BBD 3줄 */
  S.solLs+=.66*ISR;if(S.solLs>=1)S.solLs-=1;S.solLf+=6.25*ISR;if(S.solLf>=1)S.solLf-=1;
  const xi=S.solIn[1].run(S.solIn[0].run(x));let l=0,r=0;
  for(let j=0;j<3;j++){const D=S.solD[j];D.b[D.w]=xi;const ph=j/3;const ms=6+1.5*sn(S.solLs+ph)*(p.dep??1)+.25*sn(S.solLf+ph)*(p.dep??1);
   let rp=D.w-ms*.001*SR;if(rp<0)rp+=2048;const i0=rp|0,fr=rp-i0;const y=S.solOut[j].run(D.b[i0&2047]+(D.b[(i0+1)&2047]-D.b[i0&2047])*fr);D.w=(D.w+1)&2047;
   if(st){l+=y*(j===0?1:j===1?.7071:0);r+=y*(j===2?1:j===1?.7071:0);}else{l+=y*.7071;r+=y*.7071;}}
  L[i]=l*.8;R[i]=r*.8;}}
Object.assign(ENG,{sol:[solI,solR,solRel,solRT]});POLY.sol=49;HOOK.sol={prep:solPrep,lfo:solLfo,post:solPost};

/* ---------------- Spire 스타일 (spr) ----------------
   기준: Reveal Sound Spire 사용 설명서(영문 1.x), Wikipedia "Spire (synthesizer)"(발진기 모드 7종)
   - 발진기 4개. 모드마다 CTRL A·B가 하는 일이 다르다
     Classic: A = 톱니 ↔ 사각, B = 펄스 폭과 파형 시작점 / Noise: A = 컷오프(왼쪽 절반 LP, 오른쪽 절반 HP), B = 공진, 건반 추적
     FM: DX7식 위상 변조(사인 모듈레이터), A = 깊이, B = 모듈레이터 주파수 / AMSync: 싱크 + 진폭 변조, A = 톱니 ↔ 사각, B = 슬레이브 주파수
     SawPWM: A = SawPW 파형 4종, B = 펄스 폭과 시작점 / HardFM: 모듈레이터를 반송파에 하드 싱크 / Vowel: A = 모음 a–e–i–o–u
   - WT MIX: 고른 웨이브(WAVE)를 섞는다(FM은 모듈레이터 높이로)
   - 유니슨(발진기마다): VOICES 최대 9, DETUNE, DENSITY(불규칙 간격, 오른쪽 끝 7보이스가 슈퍼소우에 가까움), WIDE, 모드(1–3 옥타브, 화음 Cmaj, Cm, Cmaj7, C7, CmMaj7, Cm7)
   - 필터 2개: Perfecto(LP4, BP4, HP4, Peak), Acido(LP1–4), Infecto(LP2, BP2, HP2, Notch), Scorpio(Red LP2·LP4, Black LP2·LP4·HP·BP), Combo(+, -)
     라우팅: PAR 꺼짐 + INPUT 왼쪽 + BALANCE 오른쪽 = 직렬, PAR 켬 + 가운데 = 병렬
   - 엔벨로프 4개: ATT, DEC, SUS, SLT(서스테인 뒤 기울기 시간), SLL(기울기 끝 레벨), REL. 엔벨로프 1은 진폭
   근사
   - 웨이브와 공장 웨이브테이블 대신 앱 표 18종(표 × 프레임 4개 = 72 웨이브), SawPWM 4종과 AMSync 진폭 변조 모양, Vowel의 포먼트 이동
   - 필터 모델 이름은 같지만 회로는 공용 SVF·래더·다이오드·콤(스테레오 콤은 모노와 같음), LINK 없음, DENSITY·WIDE·유니슨 모드는 4개 발진기 공통
   - 엔벨로프 2개(진폭, 변조)와 LFO 1개의 고정 목적지, 노브 값의 시간·주파수 곡선 */
const SPK=[1,2,3,4].map(i=>({m:'sm'+i,a:'sa'+i,b:'sb'+i,x:'sx'+i,t:'st'+i,n:'sn'+i,v:'sv'+i,u:'su'+i,d:'sd'+i}));
const SPCH=[[0],[0,12],[0,12,24],[0,12,24,36],[0,4,7],[0,3,7],[0,4,7,11],[0,4,7,10],[0,3,7,11],[0,3,7,10]];
/* 웨이브 번호 → 표, 프레임 위치 */
function spWv(W,st){wtcPos(W,(st&3)/3);return cl(st>>2,0,17);}
function spOsc(X,K,p,f,ca,cb,R,U,Q){const md=p[K.m]|0,n=cl(p[K.u]|0||1,1,9),xm=cl(p[K.x]||0,0,1),wd=p.wid??.6;
 const tb=spWv(X.W,p[K.t]|0),g=1/Math.sqrt(n);let M=0,Sd=0;
 /* Noise: 유니슨 없이 필터 하나 */
 if(md===1){const w=Math.random()*2-1,fc=ca<.5?20*Math.pow(1000,ca*2):20*Math.pow(1000,(ca-.5)*2),kf=fc*f/261.6;X.F.run(w,gtan(Math.min(kf,SR*.45)),2-1.9*cb);Q.s=0;return (ca<.5?X.F.lp:X.F.hp)*.8;}
 const T=wtcT(tb);
 for(let j=0;j<n;j++){const u=U[j];const fj=f*R[j],d=fj*ISR;let ph=X.P[j]+d;if(ph>=1)ph-=1;X.P[j]=ph;let y;
  switch(md){
  case 2:{const r=Math.pow(2,cb*4);let mp=X.M[j]+d*r;if(mp>=1)mp-=Math.floor(mp);X.M[j]=mp;y=sn(ph+ca*2*sn(mp));if(xm>0)y+=(wtcRd(T[wtcL(fj*r)],X.W,mp)-y)*xm;break;}
  case 3:{const r=1+cb*7;let q=ph*r;q-=Math.floor(q);const dq=d*r;y=(sawB(q,dq)*(1-ca)+sqB(q,dq,.5)*ca)*(1-ph)*1.6;if(xm>0)y+=(wtcRd(T[wtcL(fj*r)],X.W,q)*(1-ph)*1.6-y)*xm;break;}
  case 4:{const pw=.025+cb*.95,t=Math.min(3,ca*4|0);let q=ph+pw;if(q>=1)q-=1;const a=sawB(ph,d),b=sawB(q,d);
   y=t===0?(a-b)*.6:t===1?(a+b)*.5:t===2?a*(ph<pw?1:-.5):a-.5*sawB((ph*2)%1,d*2);if(xm>0)y+=(wtcRd(T[wtcL(fj)],X.W,ph)-y)*xm;break;}
  case 5:{const r=Math.pow(2,cb*4);let q=ph*r;q-=Math.floor(q);const mo=wtcRd(T[wtcL(fj*r)],X.W,q);y=sn(ph+ca*mo);if(xm>0)y+=(mo-y)*xm*.5;break;}
  case 6:{const V=WT[5];const rs=1+cb*3;let q=ph*rs;q-=Math.floor(q);wtcPos(X.V,ca);y=wtcRd(V[wtcL(fj*rs)],X.V,q)*(cb>0?.5-.5*Math.cos(2*Math.PI*ph):1);if(xm>0)y+=(wtcRd(T[wtcL(fj)],X.W,ph)-y)*xm;break;}
  default:{let q=ph+cb*.5;if(q>=1)q-=1;y=sawB(q,d)*(1-ca)+sqB(ph,d,.5-cb*.45)*ca;if(xm>0)y+=(wtcRd(T[wtcL(fj)],X.W,ph)-y)*xm;}}
  y*=g;M+=y;Sd+=y*u*wd;}
 Q.s=Sd;return M;}
/* 필터 목록 → 공용 필터 [모드, 섞기, 포화] */
const SPFM=[[2,0,0],[2,.5,0],[2,1,0],[4,0,0],[7,1,.8],[7,2,.8],[7,3,.8],[7,4,.8],[1,0,.3],[1,.5,.3],[1,1,.3],[3,0,.3],[1,0,1.2],[2,0,1.2],[7,2,1.5],[15,0,0],[8,1,.6],[8,.5,.6],[9,0,0],[10,0,0]];
function spX(){return{P:wtcU(9,null),M:wtcU(9,0),W:{o0:0,o1:0,u:0},V:{o0:0,o1:0,u:0},F:new VSVF()};}
function spI(v,p,S){v.S=S;v.X=[spX(),spX(),spX(),spX()];v.Q={s:0};v.F1=new WtcF();v.F2=new WtcF();v.sl=0;v.e1=new WEnv();v.e2=new WEnv();v.e1.on(1);v.e2.on(1);}
function spRT(v){v.e1.on(0);v.e2.on(0);}
function spRel(v){v.e1.off();v.e2.off();}
function spR(v,p,k,S){glide(v,p,k);
 const ae=v.e1.tick(k.spE1);if(v.e1.st===0){v.dead=true;return 0;}const e2=v.e2.tick(k.spE2);
 const L1=S.lfo;const nb=v.cn+(p.tune||0)+S.bend+L1*(p.vib||0)*2;const am=e2*(p.eca||0)+L1*(p.lca||0);
 const Q=v.Q;let x=0,sd=0;
 for(let i=0;i<4;i++){const K=SPK[i],lv=p[K.v]??(i?0:.8);if(lv<=0)continue;const f=mtof(nb+(p[K.n]||0));
  x+=spOsc(v.X[i],K,p,f,cl((p[K.a]??0)+am,0,1),cl(p[K.b]??0,0,1),k.spR[i],k.spU[i],Q)*lv;sd+=Q.s*lv;}
 /* 필터 라우팅 */
 const fin=p.fin||0,fbl=p.fbl??1,par=(p.par|0)>0;
 const ev=e2*(p.fe||0)*7+(p.kt??.3)*(v.cn-60)/12+L1*(p.lcut||0)*3+(v.vel-.7)*(p.vc||0)*4+S.mw*2;
 const M1=SPFM[p.f1t|0]||SPFM[0],M2=SPFM[p.f2t|0]||SPFM[0];const c1=(p.cut??4500)*Math.pow(2,ev),c2=(p.cut2??12000)*Math.pow(2,ev);
 const y1=v.F1.run(x*(1-fin)+tiny(),M1[0],c1,p.res??.2,M1[1],M1[2]);
 const y2=v.F2.run(x*fin+(par?0:y1)+tiny(),M2[0],c2,p.res2??.1,M2[1],M2[2]);
 const y=y1*(1-fbl)+y2*fbl;
 const a=1-Math.exp(-2*Math.PI*Math.min(Math.min(c1,c2),SR*.45)*ISR);v.sl+=(sd-v.sl)*a;
 const g=ae*(.4+.6*v.vel)*.3;v.sd=(v.sd||0)+v.sl*g;return y*g;}
Object.assign(ENG,{spr:[spI,spR,spRel,spRT]});POLY.spr=8;
HOOK.spr={prep(S,p,k){if(!k.spR){k.spR=[0,1,2,3].map(()=>new Float64Array(9));k.spU=[0,1,2,3].map(()=>new Float64Array(9));}
  /* 유니슨 비율: DETUNE(발진기마다) × DENSITY 간격 + 유니슨 모드(옥타브·화음) */
  const dn=p.dns||0,ch=SPCH[p.umo|0]||SPCH[0];for(let i=0;i<4;i++){const K=SPK[i],n=cl(p[K.u]|0||1,1,9),dt=p[K.d]??.2;for(let j=0;j<n;j++){const u=wtcUP(n,j,dn);k.spU[i][j]=u;k.spR[i][j]=Math.pow(2,(u*dt*.75+ch[j%ch.length])/12);}}for(let i=1;i<=4;i++)if((p['sv'+i]??(i>1?0:.8))>0)wtcNeed((p['st'+i]|0)>>2);wtcNeed(5);
  k.spE1=wtcEK(k.spE1,p.a??.01,0,p.d??.6,p.s??.8,p.r??.8,p.sll??(p.s??.8),p.slt||0);k.spE2=wtcEK(k.spE2,p.fa??.005,0,p.fd??.4,p.fs??.2,p.fr??.4);},
 post(S,p,k,L,R,n){dDC(S,L,R,n);}};

/* ---------------- Ensoniq SQ-80 / ESQ-1 (sq8) ----------------
   기준: Ensoniq ESQ-1 Musician's Manual과 SQ-80 Musician's Manual(파라미터 구조와 범위), Ensoniq ES5503 DOC 데이터시트(8비트 파형, 24비트 누산기,
   표본율 = 7.16MHz/8/(켜진 발진기+2)), Curtis CEM3379 데이터시트(4극 저역 통과 VCF + VCA), 파형 이름 목록(Cherry Audio ESQ-1 설명서)
   구조: 보이스마다 디지털 발진기 3개(파형, OCT, SEMI, FINE, 변조 2개) → DCA 1–3(레벨 0–63, 변조) → CEM3379 4극 필터(FREQ 0–127, Q 0–31, KEYBD, 변조 2개)
        → DCA 4(엔벨로프 4 고정, 팬) / 엔벨로프 4개(L1·L2·L3 ±63, T1–T4 0–63, LV, T1V, TK) / LFO 3개(FREQ, WAV, L1, DELAY, L2, RESET, HUMAN, MOD)
        / AM(발진기 1이 발진기 2의 진폭을), SYNC(발진기 2를 발진기 1에 맞춰 다시 시작)
   - 발진기 출력은 DOC 표본율(약 26.3kHz, 32발진기)에서 보간 없이 8비트 값을 읽고, 다음 DOC 표본까지 붙잡는다(영차 유지). 실기 특유의 거친 접힘과 영상 성분
   - 엔벨로프와 LFO는 실기처럼 CPU가 계산: 64표본(약 1.3ms)마다 갱신, 구간은 직선
   - 필터: CEM3379는 트랜스컨덕턴스 4극 필터라 wk.js의 비선형 래더(NLad)를 쓴다
   근사: 파형 데이터는 Ensoniq ROM이라 쓸 수 없어서 이름과 설명(배음 구성, 포먼트, 잡음)에 맞춰 새로 만든 8비트 한 주기(옥타브마다 대역 제한)다.
        SQ-80에서 늘어난 파형은 일부만(TRIANG, CLAV, BRASS, STRING, BREATH)과 한 번만 재생되는 어택 트랜지언트(PICK, MALLET, CHIFF, THUMP, SNARE)를 같은 방식으로 합성했다.
        엔벨로프 시간 곡선(T 63 ≈ 40초 지수), LFO 속도 곡선, FREQ 단위(반음 근사), Q 최댓값, 변조량 단위, DCA 레벨 곡선(한 칸 0.75dB)은 근사 */
const SQDOC=7159090/8/34;
const SQWN=['saw','bell','sine','square','pulse','noise 1','noise 2','noise 3','bass','piano','el pno','voice 1','voice 2','kick','reed','organ','synth 1','synth 2','synth 3','formt 1','formt 2','formt 3','formt 4','formt 5','pulse 2','sqr 2','4 octs','prime','bass 2','e pno 2','octave','oct+5',
 'triang','clav','brass','string','breath','pick','mallet','chiff','thump','snare'];
const SQOS=37;/* 37번부터는 한 번만 재생되는 트랜지언트(2048표본) */
let SQW=null;
function sqHarm(i){/* 파형별 배음 진폭 [h → a]. 위상 0 */const H=new Float64Array(129);const set=(h,a)=>{if(h<=128)H[h]=a;};
 const fmt=(F)=>{for(let h=1;h<=128;h++){let a=0;F.forEach(([c,w,g])=>{a+=g*Math.exp(-Math.pow((h-c)/w,2));});H[h]=a+.02/h;}};
 switch(i){
 case 0:for(let h=1;h<=128;h++)set(h,1/h);break;
 case 1:[[1,1],[3,.55],[5,.4],[8,.45],[11,.3],[14,.32],[19,.2],[23,.15]].forEach(([h,a])=>set(h,a));break;
 case 2:set(1,1);break;
 case 3:for(let h=1;h<=128;h+=2)set(h,1/h);break;
 case 4:for(let h=1;h<=128;h++)set(h,Math.sin(Math.PI*h*.125)/h);break;
 case 8:for(let h=1;h<=64;h++)set(h,Math.pow(h,-1.25)*(h===2?1.3:1)*(h>12?.4:1));break;
 case 9:for(let h=1;h<=64;h++)set(h,Math.pow(h,-1.5)*(1+(h>=2&&h<=5?.6:0)));break;
 case 10:set(1,1);set(2,.18);set(3,.07);set(7,.12);set(8,.05);break;
 case 11:fmt([[5.4,1.6,1],[8.4,2,.6],[19,3,.25]]);break;/* 'ah' 130Hz 기준: F1 700, F2 1100, F3 2500 */
 case 12:fmt([[2.3,1,1],[6.7,1.6,.35],[17,3,.15]]);break;/* 'oo' */
 case 13:set(1,1);set(2,.55);set(3,.25);set(4,.1);break;
 case 14:for(let h=1;h<=48;h++)set(h,(h%2?1:.22)/Math.pow(h,.9));break;
 case 15:[1,2,3,4,6,8].forEach(h=>set(h,1/Math.sqrt(h)));break;
 case 16:for(let h=1;h<=8;h++)set(h,.8);break;
 case 17:[1,2,4,8,16].forEach(h=>set(h,1));break;
 case 18:[1,3,6,10,15,21,28].forEach((h,j)=>set(h,1/(j+1)));break;
 case 19:case 20:case 21:case 22:case 23:{const c=[2,4,7,11,16][i-19];fmt([[c,1+c*.15,1]]);set(1,Math.max(H[1],.35));break;}
 case 24:for(let h=1;h<=8;h++)set(h,Math.sin(Math.PI*h*.25)/h);break;
 case 25:for(let h=1;h<=7;h+=2)set(h,1/h);break;
 case 26:[1,2,4,8].forEach(h=>set(h,1));break;
 case 27:[1,2,3,5,7,11,13,17,19,23].forEach(h=>set(h,1/Math.sqrt(h)));break;
 case 28:set(1,1);set(2,.8);set(3,.2);break;
 case 29:set(1,1);set(2,.4);set(14,.18);break;
 case 30:set(1,1);set(2,1);break;
 case 31:set(1,1);set(2,1);set(3,.9);break;
 case 32:for(let h=1;h<=128;h+=2)set(h,((h>>1)&1?-1:1)/(h*h));break;
 case 33:for(let h=1;h<=64;h++)set(h,Math.abs(Math.sin(Math.PI*h*.18))/h);break;
 case 34:for(let h=1;h<=64;h++)set(h,Math.pow(h,-.8)*(h>=3&&h<=7?1.6:1));break;
 case 35:for(let h=1;h<=64;h++)set(h,Math.pow(h,-1.1));break;}
 return H;}
function sqBuild(){if(SQW)return SQW;SQW=[];let seed=12345;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647*2-1;};
 for(let i=0;i<SQWN.length;i++){const lv=[];
  if(i>=SQOS){/* 트랜지언트: 2048표본 한 번 재생. 기준 음높이 c4 한 주기 = DOC 표본 100개 */const N=2048,t=new Uint8Array(N);let lp=0,ph=0;
   for(let n=0;n<N;n++){const x=n/N;let y=0;const r=rnd();
    switch(i-SQOS){case 0:y=Math.sin(2*Math.PI*n/100)*Math.exp(-x*9)+r*Math.exp(-x*60)*.6;break;/* pick */
     case 1:y=(Math.sin(2*Math.PI*n/100)+.6*Math.sin(2*Math.PI*n*3.9/100)+.3*Math.sin(2*Math.PI*n*9.2/100))*Math.exp(-x*7)*.6;break;/* mallet: 막대 모드 1:3.9:9.2 */
     case 2:lp+=(r-lp)*.35;y=lp*Math.exp(-x*12)*1.6+Math.sin(2*Math.PI*n/100)*(1-Math.exp(-x*20))*.5;break;/* chiff: 숨 잡음 뒤 음 */
     case 3:ph+=(60+400*Math.exp(-x*30))/SQDOC;y=Math.sin(2*Math.PI*ph)*Math.exp(-x*5);break;/* thump: 내려가는 사인 */
     default:lp+=(r-lp)*.6;y=(lp*1.2+.5*Math.sin(2*Math.PI*n*1.9/100))*Math.exp(-x*8);}/* snare */
    t[n]=cl(Math.round(128+y*120),1,255);}lv.push(t);SQW.push({os:1,lv,len:N});continue;}
  const H=(i>=5&&i<=7)||i===36?null:sqHarm(i);
  for(let L=0;L<8;L++){/* 옥타브 L: 기본음 32.7·2^(L+1)–32.7·2^(L+2)Hz용. 그 범위 꼭대기에서도 DOC 나이퀴스트 아래인 배음만 */const fmax=SQDOC*.5/(32.7*Math.pow(2,L+2));const t=new Uint8Array(256);const y=new Float64Array(256);let mx=1e-9;
   if(!H){let s=i*977+1;const R=()=>{s=(s*16807)%2147483647;return s/2147483647*2-1;};let lp=0,hp=0,px=0;for(let n=0;n<256;n++){const r=R();if(i===6){lp+=(r-lp)*.25;y[n]=lp;}else if(i===7){y[n]=r-px;px=r;}else if(i===36){lp+=(r-lp)*.12;y[n]=lp+.15*Math.sin(2*Math.PI*n/256);}else y[n]=r;}}
   else{for(let h=1;h<=128&&h<=fmax;h++){const a=H[h];if(!a)continue;for(let n=0;n<256;n++)y[n]+=a*Math.sin(2*Math.PI*h*n/256);}}
   for(let n=0;n<256;n++)mx=Math.max(mx,Math.abs(y[n]));for(let n=0;n<256;n++)t[n]=cl(Math.round(128+y[n]/mx*126),1,255);lv.push(t);}
  SQW.push({os:0,lv,len:256});}
 return SQW;}
const SQSRC=['lfo1','lfo2','lfo3','env1','env2','env3','env4','vel','vel2','kbd','kbd2','wheel','pedal','xctrl','press','off'];
function sqT(T){return T<=0?0:.002*Math.pow(1.17,T);}/* 엔벨로프 시간(초), 근사 */
function sqI(v,p,S){sqBuild();v.S=S;v.ph=new Float64Array(3);v.hold=new Float64Array(3);v.os=new Float64Array(3);v.e=[0,1,2,3].map(()=>({st:0,v:0,from:0,t:0,T:0,to:0}));v.lf=[0,1,2].map(j=>({ph:(p['l'+(j+1)+'r']|0)?0:Math.random(),t:0,sh:0,hum:1+((p['l'+(j+1)+'h']|0)?(Math.random()-.5)*.2:0)}));
 v.f=new NLad();v.kc=0;v.m=new Float64Array(16);v.m[15]=0;v.g=[0,0,0,0];v.pf=[1,1,1];v.fc=1000;v.q=0;
 if((p.qcyc|0)===0)for(let i=0;i<3;i++)v.ph[i]=Math.random();/* CYC 켬: 건반마다 위상 0에서 다시 시작, 끔: 발진기가 계속 돌던 위치(무작위로 근사) */
 for(let j=0;j<4;j++)sqEnvGo(v,p,j,1);
 const pan=((p.pan??8)-7.5)/7.5;const a=(cl(pan,-1,1)+1)*Math.PI/4;v.pl=Math.cos(a);v.pr=Math.sin(a);}
function sqEnvGo(v,p,j,seg){const e=v.e[j],P='e'+(j+1);const tk=Math.pow(2,-((v.n-60)/12)*((p[P+'k']|0)/63));
 const lvs=1-((p[P+'v']|0)/63)*(1-v.vel);const L=[0,(p[P+'1']??63)/63*lvs,(p[P+'2']??63)/63*lvs,(p[P+'3']??63)/63*lvs];
 e.st=seg;e.from=e.v;e.t=0;
 if(seg===1){e.to=L[1];e.T=sqT(p[P+'a']|0)*tk*(1-((p[P+'w']|0)/63)*v.vel*.9);}
 else if(seg===2){e.to=L[2];e.T=sqT(p[P+'b']|0)*tk;}
 else if(seg===3){e.to=L[3];e.T=sqT(p[P+'c']|0)*tk;}
 else if(seg===4){e.to=0;e.T=sqT(p[P+'d']|0)*tk;}}
function sqRel(v,p){for(let j=0;j<4;j++)sqEnvGo(v,p,j,4);}
function sqRT(v){const p=v.S.p;for(let j=0;j<4;j++)sqEnvGo(v,p,j,1);}
/* 제어 갱신(64표본마다): 엔벨로프, LFO, 변조 소스 */
function sqCtl(v,p,S,dt){const m=v.m;
 for(let j=0;j<4;j++){const e=v.e[j];if(e.st&&e.st!==5){e.t+=dt;if(e.st===3&&e.t>=e.T){e.v=e.to;}else{const u=e.T<=0?1:Math.min(1,e.t/e.T);e.v=e.from+(e.to-e.from)*u;if(u>=1){if(e.st<3)sqEnvGo(v,p,j,e.st+1);else if(e.st===4)e.st=5;}}}m[3+j]=e.v;}
 for(let j=0;j<3;j++){const L=v.lf[j],P='l'+(j+1);const fr=.06*Math.pow(1.13,p[P+'f']??30)*L.hum;L.ph+=fr*dt;if(L.ph>=1){L.ph-=Math.floor(L.ph);L.sh=Math.random()*2-1;}L.t+=dt;
  const w=p[P+'w']|0,ph=L.ph;const y=w===0?1-4*Math.abs(ph-.5):w===1?2*ph-1:w===2?(ph<.5?1:-1):L.sh;
  const dl=sqT(p[P+'d']|0);const u=dl<=0?1:Math.min(1,L.t/dl);let dep=((p[P+'1']|0)+((p[P+'2']??63)-(p[P+'1']|0))*u)/63;const ms=p[P+'m']??15;if(ms!==15)dep*=sqSrc(v,ms,S);m[j]=y*dep;}
 m[7]=v.vel;m[8]=v.vel*v.vel;m[9]=(v.n-60)/64;m[10]=(v.n-36)/64;m[11]=S.mw||0;m[12]=1;m[13]=0;m[14]=0;m[15]=0;}
function sqSrc(v,i,S){return v.m[i|0]||0;}
function sqR(v,p,k,S){glide(v,p,k);const W=SQW;
 if(v.kc--<=0){v.kc=63;sqCtl(v,p,S,64*ISR);
  const m=v.m;/* 발진기 음높이(반음). 변조량 63 = 1옥타브(근사) */
  for(let i=0;i<3;i++){const P='o'+(i+1);const st=(p[P+'o']??0)*12+(p[P+'s']|0)+(p[P+'f']|0)/32+m[p[P+'a']??15]*(p[P+'b']|0)/63*12+m[p[P+'c']??15]*(p[P+'d']|0)/63*12;v.pf[i]=mtof(v.cn+(p.tune||0)+S.bend+st);
   const A='a'+(i+1);const lv=(p[A+'l']??(i?0:63))+m[p[A+'a']??15]*(p[A+'b']|0);v.g[i]=(p[A+'e']??1)>0&&lv>0?Math.pow(10,(Math.min(63,lv)-63)*.75/20):0;}
  /* 필터: FREQ 반음 단위(근사), KEYBD 63 = 1옥타브/옥타브 */
  const fr=(p.ffr??80)+m[p.fma??15]*(p.fmb|0)+m[p.fmc??15]*(p.fmd|0)+(v.cn-60)*(p.fkb|0)/63;v.fc=cl(25*Math.pow(2,fr/12),20,20000);v.q=(p.fq|0)/31*1.0;
  v.g[3]=Math.max(0,m[6]);}
 const e4=v.e[3];if(e4.st===5||(v.rel&&e4.v<=1e-4&&e4.st===4&&e4.t>=e4.T)){v.dead=true;return 0;}
 /* DOC: 전역 DOC 클럭 틱마다 발진기를 밀고 8비트 값을 붙잡는다 */
 const H=S.sqH;const sync=(p.qsync|0)>0,am=(p.qam|0)>0;
 for(let t=0;t<H.nt;t++){for(let i=0;i<3;i++){const w=W[p['o'+(i+1)+'w']|0]||W[0];const inc=v.pf[i]/SQDOC*(w.os?100/256:1);
   if(w.os){v.os[i]+=v.pf[i]/261.63;const n=v.os[i]|0;v.hold[i]=n<w.len?(w.lv[0][n]-128)/128:0;continue;}
   v.ph[i]+=inc;let wrap=false;if(v.ph[i]>=1){v.ph[i]-=Math.floor(v.ph[i]);wrap=true;}if(i===0)v.w1=wrap;if(i===1&&sync&&v.w1)v.ph[1]=0;
   const L=cl(Math.floor(Math.log2(Math.max(1,v.pf[i])/32.7))-1,0,7);v.hold[i]=(w.lv[L][(v.ph[i]*256)|0]-128)/128;}}
 let x=v.hold[0]*v.g[0]+(am?v.hold[1]*v.g[1]*(.5+.5*v.hold[0]):v.hold[1]*v.g[1])+v.hold[2]*v.g[2];
 x=x*.33+tiny();const y=v.f.run(x,v.fc,v.q*1.02,1);return y*v.g[3]*1.4;}
Object.assign(ENG,{sq8:[sqI,sqR,sqRel,sqRT]});POLY.sq8=8;
HOOK.sq8={prep(S){if(!S.sqH)S.sqH={acc:0,nt:0};sqBuild();},lfo(S){const H=S.sqH;if(!H)return;H.acc+=SQDOC*ISR;H.nt=H.acc|0;H.acc-=H.nt;}};

/* ---------------- Serum 스타일 (srm) ----------------
   기준: Xfer Records Serum 사용 설명서(1.x) "Oscillators", "Sub/Noise", "Filter", "Envelopes/LFO" 장
   - 웨이브테이블 발진기 A, B: WT POS, 유니슨(최대 16, DETUNE, BLEND = 가운데 보이스와 디튠 보이스의 비율), PHASE·RAND(시작 위상과 무작위 폭),
     OCT·SEMI·FINE, LEVEL. WARP 모드: Sync, Sync(Window), Bend+, Bend-, Bend+/-, PWM, Asym+, Asym-, Asym+/-, Flip, Mirror, Quantize, FM·AM·RM(다른 발진기에서)
   - SUB 발진기(사인, 둥근 사각, 삼각, 톱니, 사각, 펄스, 옥타브), NOISE 발진기
   - 발진기마다 필터로 보낼지 고르는 스위치(A, B, N, S). 필터는 하나(종류 목록, CUTOFF, RES, DRIVE, FAT, VAR, MIX)
   - ENV1 = 음량(ADHSR, 홀드 포함), ENV2·LFO는 변조 행렬로 목적지를 고르는 구조. 여기서는 자주 쓰는 목적지를 고정 노브로 둔다
   근사
   - 원래 공장 웨이브테이블 대신 이 앱의 표 18종. WARP 곡선의 정확한 모양, 노브 값의 시간·주파수 곡선
   - 변조 행렬 대신 고정 목적지(ENV2 → 컷오프·위치, LFO1 → 위치·컷오프·피치, LFO2 → 워프 양). ENV3, LFO3·4 없음
   - 필터 종류 일부(MG Low는 영지연 래더 탭, 나머지는 SVF·콤·포먼트·페이저 공용 부품). 스테레오 옆 성분은 1극 저역 통과로 근사 */
function srMul(m,a){switch(m){case 1:case 2:return 1+a*7;case 3:case 4:case 5:case 7:case 8:case 9:return 1+a*3;case 6:return 1/(1-a*.97);case 11:return 2;case 13:return 1+a*4;default:return 1;}}
/* 위상 왜곡. -1을 돌려주면 그 구간은 무음(PWM) */
function srPh(m,a,ph){switch(m){
 case 1:case 2:{const q=ph*(1+a*7);return q-Math.floor(q);}
 case 3:{const x=2*ph-1;return .5+.5*(x<0?-1:1)*Math.pow(x<0?-x:x,1/(1+3*a));}
 case 4:{const x=2*ph-1;return .5+.5*(x<0?-1:1)*Math.pow(x<0?-x:x,1+3*a);}
 case 5:{const b=(a-.5)*2,x=2*ph-1,e=b>=0?1/(1+3*b):1-3*b;return .5+.5*(x<0?-1:1)*Math.pow(x<0?-x:x,e);}
 case 6:{const q=ph/(1-a*.97);return q>=1?-1:q;}
 case 7:return Math.pow(ph,1+3*a);
 case 8:return 1-Math.pow(1-ph,1+3*a);
 case 9:{const b=(a-.5)*2;return b>=0?Math.pow(ph,1+3*b):1-Math.pow(1-ph,1-3*b);}
 default:return ph;}}
/* 발진기 하나(유니슨 묶음). R: 유니슨 비율, G: 이득, Pn: 팬. 결과 가운데는 반환, 옆은 O.s */
function srOsc(P,n,f,tb,W,m,a,o,R,G,Pn,O){const d=f*ISR;let M=0,Sd=0;
 for(let j=0;j<n;j++){let ph=P[j]+d*R[j];if(ph>=1)ph-=1;P[j]=ph;let y;
  if(m===13)y=wtcRd(tb,W,ph+a*1.5*o);
  else if(m===11){const q=ph<.5?ph*2:2-ph*2;y=wtcRd(tb,W,ph)*(1-a)+wtcRd(tb,W,q)*a;}
  else{const q=m>0&&m<10?srPh(m,a,ph):ph;y=q<0?0:wtcRd(tb,W,q);
   if(m===2)y*=.5-.5*Math.cos(2*Math.PI*ph);else if(m===10&&ph>1-a)y=-y;else if(m===12){const st=2+(1-a)*(1-a)*62;y=Math.round(y*st)/st;}
   else if(m===14)y*=1-a+a*(o*.5+.5);else if(m===15)y*=1-a+a*o;}
  y*=G[j];M+=y;Sd+=y*Pn[j];}
 O.s=Sd;return M;}
/* 화면 목록 순서 → 안쪽 워프 번호. 앞 8개는 예전 공용 wtx 엔진 번호(off, bend+, bend-, sync, mirror, pwm, quantize, fm)와 같게 두어 저장된 값이 그대로 맞는다 */
const SRWM=[0,3,4,1,11,6,12,13,2,5,7,8,9,10,14,15];
/* 필터 종류 → 공용 필터 모드, 섞기 값. 앞 6개는 예전 wtx 번호(lp12, lp24, lp18, hp12, bp12, notch)와 같은 순서 */
const SRFM=[[1,0],[2,0],[16,0],[1,1],[1,.5],[3,0],[7,1],[7,2],[7,3],[7,4],[5,0],[2,1],[2,.5],[4,0],[18,0],[9,0],[10,0],[12,0],[11,-1],[14,0]];
function srI(v,p,S){v.S=S;const ra=(p.rda??1),rb=(p.rdb??1);v.A=new Float64Array(16);v.B=new Float64Array(16);
 for(let j=0;j<16;j++){v.A[j]=((p.pha??.5)+ra*Math.random())%1;v.B[j]=((p.phb??.5)+rb*Math.random())%1;}
 v.WA={o0:0,o1:0,u:0};v.WB={o0:0,o1:0,u:0};v.O={s:0};v.ps=(p.pha??.5)%1;v.nz=0;v.oa=0;v.ob=0;v.F=new WtcF();v.sl=0;v.fb=0;
 v.e1=new WEnv();v.e2=new WEnv();v.e1.on(1);v.e2.on(1);}
function srRT(v){v.e1.on(0);v.e2.on(0);}
function srRel(v){v.e1.off();v.e2.off();}
function srR(v,p,k,S){glide(v,p,k);
 const ae=v.e1.tick(k.srE1);if(v.e1.st===0){v.dead=true;return 0;}const e2=v.e2.tick(k.srE2);
 const L1=S.lfo,L2=S.srl2;
 const nb=v.cn+(p.tune||0)+S.bend+L1*(p.vib||0)*2;
 const fa=mtof(nb+(p.oca||0)+(p.fia||0)/100),fb=mtof(nb+(p.ocb||0)+(p.fib||0)/100);
 const ma=SRWM[p.wma|0]|0,mb=SRWM[p.wmb|0]|0,aa=cl((p.wwa||0)+L2*(p.l2a||0),0,1),ab=cl((p.wwb||0)+L2*(p.l2b||0),0,1);
 let xa=0,xb=0,sa=0,sb=0;const O=v.O;
 /* B를 먼저: A의 FM·AM·RM 소스. B의 FM·AM·RM 소스는 A의 앞 표본 */
 if((p.lvb||0)>0||ma>=13){const tbB=wtcT(p.wb)[wtcL(fb*k.srXb,srMul(mb,ab))];wtcPos(v.WB,(p.pb??.5)+e2*(p.peb||0)+L1*(p.lpb||0));
  v.ob=srOsc(v.B,k.srNb,fb,tbB,v.WB,mb,ab,v.oa,k.srRb,k.srGb,k.srPb,O);xb=v.ob*p.lvb;sb=O.s*p.lvb;}else v.ob=0;
 if((p.lva??.8)>0){const tbA=wtcT(p.wa)[wtcL(fa*k.srXa,srMul(ma,aa))];wtcPos(v.WA,(p.pa??.5)+e2*(p.pea||0)+L1*(p.lpa||0));
  v.oa=srOsc(v.A,k.srNa,fa,tbA,v.WA,ma,aa,v.ob,k.srRa,k.srGa,k.srPa,O);xa=v.oa*(p.lva??.8);sa=O.s*(p.lva??.8);}else v.oa=0;
 /* SUB, NOISE */
 let sub=0;if((p.sub||0)>0){const fs=mtof(nb+12*(p.sbo??-1)),d=fs*ISR;v.ps+=d;if(v.ps>=1)v.ps-=1;const ph=v.ps;
  switch(p.sbw|0){case 0:sub=sn(ph);break;case 1:sub=th(4*sn(ph));break;case 2:sub=1-4*Math.abs(ph-.5);break;case 3:sub=sawB(ph,d);break;case 4:sub=sqB(ph,d,.5);break;default:sub=sqB(ph,d,.25);}sub*=p.sub;}
 let nz=0;if((p.nz||0)>0){const w=Math.random()*2-1,c=p.nzc??1;v.nz+=(w-v.nz)*(.02+.98*c*c);nz=v.nz*p.nz*.6;}
 const fl=(p.fla??1)>0,flb=(p.flb??1)>0,fls=(p.fls??1)>0,fln=(p.fln??1)>0;
 const xin=(fl?xa:0)+(flb?xb:0)+(fls?sub:0)+(fln?nz:0),xdr=(fl?0:xa)+(flb?0:xb)+(fls?0:sub)+(fln?0:nz);
 const sin=(fl?sa:0)+(flb?sb:0),sdr=(fl?0:sa)+(flb?0:sb);
 /* 필터 */
 const FM=SRFM[p.ft|0]||SRFM[1];
 const fc=(p.cut??3200)*Math.pow(2,e2*(p.fe||0)*7+(p.kt??.3)*(v.cn-60)/12+L1*(p.lcut||0)*3+(v.vel-.7)*(p.vc||0)*4+S.mw*2);
 const r=p.res??.2,drv=(p.drv||0)*4,fat=p.fat||0;
 let y=v.F.run(xin+tiny(),FM[0],fc,r,FM[1]<0?(p.fvr??.5):FM[1],drv+fat*.5);
 if(fat>0){v.fb+=(xin-v.fb)*k.srFat;y+=v.fb*fat*r*1.5;}
 const mx=p.fmx??1;y=xin+(y-xin)*mx;
 const a=1-Math.exp(-2*Math.PI*Math.min(fc,SR*.45)*ISR);v.sl+=(sin-v.sl)*a;const side=(v.sl*mx+sin*(1-mx))*(p.wid??.8)+sdr*(p.wid??.8);
 const g=ae*(.4+.6*v.vel)*.32;v.sd=(v.sd||0)+side*g;return (y+xdr)*g;}
Object.assign(ENG,{srm:[srI,srR,srRel,srRT]});POLY.srm=8;
/* 유니슨 표: 비율, 이득(BLEND), 팬 */
function srUni(n,det,bl,R,G,Pn){const c0=Math.floor((n-1)/2),c1=Math.ceil((n-1)/2);const gc=Math.cos(bl*Math.PI/2),go=Math.sin(bl*Math.PI/2);let pw=0;
 for(let j=0;j<n;j++){const u=n>1?(j/(n-1))*2-1:0;R[j]=Math.pow(2,u*det*.75/12);const ctr=j===c0||j===c1;G[j]=n<=2?1:ctr?gc:go;pw+=G[j]*G[j];Pn[j]=u;}
 const nm=1/Math.sqrt(Math.max(1e-6,pw));for(let j=0;j<n;j++)G[j]*=nm;return Math.pow(2,det*.75/12);}
HOOK.srm={prep(S,p,k){wtcNeed(p.wa,p.wb);
  k.srE1=wtcEK(k.srE1,p.a??.005,p.h||0,p.d??.6,p.s??.7,p.r??.4);k.srE2=wtcEK(k.srE2,p.fa??.005,0,p.fd??.5,p.fs??.3,p.fr??.4);
  if(!k.srRa){k.srRa=new Float64Array(16);k.srGa=new Float64Array(16);k.srPa=new Float64Array(16);k.srRb=new Float64Array(16);k.srGb=new Float64Array(16);k.srPb=new Float64Array(16);}
  k.srNa=cl(p.uva|0||1,1,16);k.srNb=cl(p.uvb|0||1,1,16);
  k.srXa=srUni(k.srNa,p.uda??.25,p.bla??.75,k.srRa,k.srGa,k.srPa);k.srXb=srUni(k.srNb,p.udb??.25,p.blb??.75,k.srRb,k.srGb,k.srPb);
  k.srFat=1-Math.exp(-2*Math.PI*140*ISR);k.srL2=p.l2r??2;},
 lfo(S,p,k){if(!S.srB)S.srB={ph:0};S.srl2=wtcLfo(S.srB,k.srL2||2,p.l2w|0);},
 post(S,p,k,L,R,n){dDC(S,L,R,n);}};

/* ---------------- Sylenth1 스타일 (syl) ----------------
   기준: LennarDigital Sylenth1 사용 설명서 구조, MusicRadar "How to master Sylenth1's parts and oscillators", "... filters and amplitude envelopes"
   - 웨이브테이블이 아니라 가상 아날로그. 파트 A·B에 발진기 2개씩(A1, A2, B1, B2)
   - 발진기: WAVE(사인, 삼각, 톱니, 펄스, 반 펄스, 4분 펄스, 트라이소우, 노이즈), OCTAVE, NOTE, FINE, VOLUME, VOICES(유니슨 최대 8), DETUNE, STEREO, PHASE, RETRIG, INV, PAN.
     펄스 폭 변조가 없어서 INV로 뒤집은 발진기와 위상을 어긋나게 섞는 방법을 쓴다(여기서는 LFO 2 → A2 위상으로 그 방법을 바로 쓸 수 있게 함)
   - 파트마다 필터(INPUT SELECT: 자기 파트, A+B, 없음 / 종류 Bypass·Lowpass·Bandpass·Highpass / 12·24dB / CUTOFF, RESO, DRIVE)와 진폭 엔벨로프. 필터 출력이 그 파트 엔벨로프로
   - FILTER CONTROL: 두 필터의 컷오프·공진을 함께 옮기는 오프셋, KEYTRACK, WARM DRIVE(더 좋은 알고리즘, CPU를 더 씀)
   - DRIVE는 필터 내부 4단을 세게 밀어 단마다 비선형 포화가 붙는다. 모드 엔벨로프 2개, LFO 2개, 믹서(MIX A, MIX B)
   근사
   - 필터는 영지연 래더(입력 포화) 하나로, WARM DRIVE는 같은 래더를 2배 오버샘플로 돌림. 12dB는 2단 탭(되먹임은 4단에서)
   - 모드 엔벨로프·LFO 목적지는 고정(모드 엔벨로프 1 → 컷오프 A·B, 2 → 피치·컷오프 B, LFO 1 → 컷오프·피치, LFO 2 → 볼륨·A2 위상)
   - 노브 값의 시간·주파수 곡선, 디튠 폭, 트라이소우 모양, 스테레오 옆 성분 필터는 1극 근사 */
const SYK=[1,2,3,4].map(i=>({w:'o'+i+'w',o:'o'+i+'o',n:'o'+i+'n',f:'o'+i+'f',v:'o'+i+'v',u:'o'+i+'u',d:'o'+i+'d',s:'o'+i+'s',p:'o'+i+'p',r:'o'+i+'r',i:'o'+i+'i',a:'o'+i+'a'}));
function syWave(w,ph,dt,nz){switch(w){case 0:return sn(ph);case 1:return 1-4*Math.abs(ph-.5);case 2:return sawB(ph,dt);case 3:return sqB(ph,dt,.5);case 4:return sqB(ph,dt,.25)+.5;case 5:return sqB(ph,dt,.125)+.75;
 case 6:return .5*(1-4*Math.abs(ph-.5))+.5*sawB(ph,dt);default:return nz;}}
/* 발진기 하나: X.P 유니슨 위상, 결과 가운데 반환, O.s 옆 */
function syOsc(X,K,p,f,po,O){const w=p[K.w]|0,n=cl(p[K.u]|0||1,1,8),dt=(p[K.d]??.2)*.5,st=p[K.s]??.5,pan=p[K.a]||0,inv=(p[K.i]|0)?-1:1,g=(p[K.v]||0)*inv/Math.sqrt(n);let M=0,Sd=0;
 for(let j=0;j<n;j++){const u=n>1?(j/(n-1))*2-1:0;const fj=f*(1+u*dt*.0578),d=fj*ISR;let ph=X.P[j]+d;if(ph>=1)ph-=1;X.P[j]=ph;let q=ph+po;if(q>=1)q-=1;
  const y=syWave(w,q,d,w===7?Math.random()*2-1:0)*g;M+=y;Sd+=y*(u*st+pan);}
 O.s=Sd;return M;}
/* 파트 필터: t 0 bypass 1 LP 2 BP 3 HP, sl 0 12dB 1 24dB */
function syF(Z,x,t,sl,fc,r,drv,warm){if(t===0)return x;fc=cl(fc,15,SR*.45);const k=r*4.05,dg=1+drv*6;const xi=x*dg;let y;
 if(warm){const g=Math.tan(Math.PI*fc*ISR*.5);Z.run(xi,g,k,1.2);y=syTap(Z,t,sl);Z.run(xi,g,k,1.2);y=(y+syTap(Z,t,sl))*.5;}
 else{Z.run(xi,gtan(fc),k,1);y=syTap(Z,t,sl);}
 return y*(1+k*.45)/Math.sqrt(dg);}
function syTap(Z,t,sl){const y=Z.y,u=Z.u;if(t===1)return sl?y[3]:y[1];if(t===2)return sl?Z.bp4():2*(y[0]-y[1]);return sl?Z.hp4():u-2*y[0]+y[1];}
function syX(p,K){const r=(p[K.r]|0)>0,ph=p[K.p]||0;return{P:Float64Array.from({length:8},()=>r?ph:Math.random())};}
function syI(v,p,S){v.S=S;v.X=SYK.map(K=>syX(p,K));v.O={s:0};v.oo=new Float64Array(4);v.os=new Float64Array(4);v.ZA=new ZLad();v.ZB=new ZLad();v.sa=0;v.sb=0;
 v.ea=new WEnv();v.eb=new WEnv();v.m1=new WEnv();v.m2=new WEnv();for(const e of [v.ea,v.eb,v.m1,v.m2])e.on(1);}
function syRT(v){for(const e of [v.ea,v.eb,v.m1,v.m2])e.on(0);}
function syRel(v){for(const e of [v.ea,v.eb,v.m1,v.m2])e.off();}
function syR(v,p,k,S){glide(v,p,k);
 const ea=v.ea.tick(k.syEA),eb=v.eb.tick(k.syEB);if(v.ea.st===0&&v.eb.st===0){v.dead=true;return 0;}const m1=v.m1.tick(k.syM1),m2=v.m2.tick(k.syM2);
 const L1=S.lfo,L2=S.syl2;const nb=v.cn+(p.tune||0)+S.bend+L1*(p.vib||0)*2+m2*(p.m2p||0);
 const O=v.O,o=v.oo,sd=v.os;o[0]=o[1]=o[2]=o[3]=0;sd[0]=sd[1]=sd[2]=sd[3]=0;
 for(let i=0;i<4;i++){const K=SYK[i];if(!(p[K.v]>0))continue;const f=mtof(nb+12*(p[K.o]||0)+(p[K.n]||0)+(p[K.f]||0)/100);
  const po=i===1?((L2*(p.l2ph||0)*.5)%1+1)%1:0;o[i]=syOsc(v.X[i],K,p,f,po,O);sd[i]=O.s;}
 const A=o[0]+o[1],B=o[2]+o[3],As=sd[0]+sd[1],Bs=sd[2]+sd[3];
 const ia=p.fia|0,ib=p.fib|0;const inA=ia===0?A:ia===1?A+B:0,inB=ib===0?B:ib===1?A+B:0,sA=ia===0?As:ia===1?As+Bs:0,sB=ib===0?Bs:ib===1?As+Bs:0;
 const kt=(p.kt??.3)*(v.cn-60)/12,off=(p.fcc||0)*4+kt+L1*(p.lcut||0)*3+S.mw*2,ro=(p.fcr||0);
 const cA=(p.cut??5200)*Math.pow(2,off+m1*(p.fe||0)*7),cB=(p.cut2??5200)*Math.pow(2,off+m1*(p.fe||0)*7+m2*(p.m2c||0)*7);
 const warm=(p.wrm|0)>0;
 const yA=syF(v.ZA,inA+tiny(),p.fta??1,p.sla??1,cA,cl((p.res??.15)+ro,0,1),p.dra||0,warm),yB=syF(v.ZB,inB+tiny(),p.ftb??1,p.slb??1,cB,cl((p.res2??.15)+ro,0,1),p.drb||0,warm);
 const aA=1-Math.exp(-2*Math.PI*Math.min((p.fta??1)?cA:SR*.45,SR*.45)*ISR),aB=1-Math.exp(-2*Math.PI*Math.min((p.ftb??1)?cB:SR*.45,SR*.45)*ISR);v.sa+=(sA-v.sa)*aA;v.sb+=(sB-v.sb)*aB;
 const tr=1+L2*(p.l2v||0)*.5,ga=ea*(p.mxa??.8)*tr,gb=eb*(p.mxb??.8)*tr,vg=(.35+.65*v.vel)*.3;
 v.sd=(v.sd||0)+(v.sa*ga+v.sb*gb)*vg;return (yA*ga+yB*gb)*vg;}
Object.assign(ENG,{syl:[syI,syR,syRel,syRT]});POLY.syl=8;
HOOK.syl={prep(S,p,k){
  k.syEA=wtcEK(k.syEA,p.a??.01,0,p.d??.6,p.s??.8,p.r??.6);k.syEB=wtcEK(k.syEB,p.ba??.01,0,p.bd??.6,p.bs??.8,p.br??.6);
  k.syM1=wtcEK(k.syM1,p.fa??.005,0,p.fd??.5,p.fs??.3,p.fr??.4);k.syM2=wtcEK(k.syM2,p.ga??.005,0,p.gd??.3,p.gs??0,p.gr??.3);k.syL2=p.l2r??4;},
 lfo(S,p,k){if(!S.syB)S.syB={ph:0};S.syl2=wtcLfo(S.syB,k.syL2||4,p.l2w|0);},
 post(S,p,k,L,R,n){dDC(S,L,R,n);}};

/* ---------------- tape synths: cluster (tcl) ----------------
   기준: OP-1 설명서 "up to six oscillators chained in a cluster", 노브 wave number, wave envelope, spread, unitor.
     op-101 청취 분석: 디튠된 톱니 여러 개를 엔벨로프가 걸린 저역 통과 필터로. 발진기를 늘려도 음량은 같다(정규화).
     wave envelope는 가운데가 효과 없음, 왼쪽은 빠르게 내려가는 필터 스윕, 오른쪽은 느리게 올라가는 스윕.
     spread는 고정 디튠이 아니라 떠도는 디튠, 낮게 두면 음 시작에 벌어졌다가 모이는 디튠. unitor는 떠도는 속도와 깊이
   - 발진기: polyBLEP 톱니 1–6개, 1/√n로 정규화. 시작 위상은 무작위
   - 디튠(센트) = 고정 퍼짐(spread × 28, 발진기 순서대로 좌우 대칭) + 떠도는 값(spread × 18 + unitor × 8) + 시작 디튠(spread가 낮을수록 크고 0.35초에 모임)
   - 떠도는 값: 발진기마다 목표를 unitor에 따라 초당 0.2–12번 새로 뽑아 따라간다
   - 필터: 4극 래더(ZLad), 컷오프 = cutoff × 2^(wave envelope 스윕 + 키 팔로 1/2)
   - 근사: 디튠 폭, 떠도는 속도, 스윕 깊이(왼쪽 +6옥타브, 오른쪽 -5옥타브)와 시간(왼쪽 0.6–0.1초, 오른쪽 0.1–1.3초), 필터 종류. 실기 수치는 공개되지 않음 */
function tclI(v,p){v.ph=new Float64Array(6);v.inc=new Float64Array(6);v.dr=new Float64Array(6);v.dt=new Float64Array(6);v.ini=new Float64Array(6);
 for(let j=0;j<6;j++){v.ph[j]=Math.random();v.dr[j]=v.dt[j]=Math.random()*2-1;v.ini[j]=Math.random()*2-1;}v.f=new ZLad();v.t=0;v.cc=0;v.g=.1;v.nn=1;}
function tclR(v,p,k,S){const e=tpA(v,k);if(e<0)return 0;const nt=tpN(v,p,k,S);
 if(v.cc--<=0){v.cc=15;const n=v.nn=cl(p.cwn|0,1,6),f0=mtof(nt),sp=p.csp??.4,un=p.cun??.3,t=v.t;
  const rate=.2*Math.pow(60,un),pr=rate*16*ISR,fol=Math.min(1,pr*3);
  for(let j=0;j<n;j++){if(Math.random()<pr)v.dt[j]=Math.random()*2-1;v.dr[j]+=(v.dt[j]-v.dr[j])*fol;
   const o=n>1?j/(n-1)*2-1:0;const c=o*sp*28+v.dr[j]*(sp*18+un*8)+v.ini[j]*(1-sp)*25*Math.exp(-t/.35);v.inc[j]=f0*Math.pow(2,c/1200)*ISR;}
  const we=p.cwe||0;let m=0;if(we<-.1){const a=(-we-.1)/.9;m=a*6*Math.exp(-t/(.6-.5*a));}else if(we>.1){const a=(we-.1)/.9;m=-a*5*Math.exp(-t/(.1+a*1.2));}
  v.g=Math.tan(Math.PI*cl((p.cut||3800)*Math.pow(2,m+(nt-60)/24),20,SR*.45)*ISR);}
 v.t+=ISR;const n=v.nn;let x=0;
 for(let j=0;j<n;j++){const d=v.inc[j];let ph=v.ph[j]+d;if(ph>=1)ph-=1;v.ph[j]=ph;x+=2*ph-1-blep(ph,d);}
 const r=p.res||0;const y=v.f.run(x/Math.sqrt(n)*.6,v.g,r*3.8,0)*(1+r*.6);
 return y*e*tpVel(v)*.55;}
Object.assign(ENG,{tcl:[tclI,tclR]});POLY.tcl=8;

/* ---------------- tape synths: digital (tdg) ----------------
   기준: OP-1 설명서 "pure digital raw engine"(초판 "true digital synthesis"), 노브 wave shaper, octave, detune and ring modulation on/off, digitalness.
     op-101 청취 분석: 모양이 바뀌는 주 발진기와 모양이 고정된 서브 발진기(삼각에 가까움), 둘 사이 링 변조, 강한 일그러짐과 앨리어싱.
     wave shaper: 왼쪽 끝 삼각·부드러운 사각 → 가운데 톱니 → 넘어서면 지나치게 밝고 거친 디지털 잡음 → 끝은 거의 잡음.
     octave: 서브 -3..+3옥타브. detune: 왼쪽 절반은 링 끔 + 아래로 디튠, 오른쪽 절반은 링 켬 + 위로 디튠, 옥타브가 높을수록 디튠 폭이 줄어든다.
     digitalness: 두 발진기 모두에 걸리는 일그러짐과 고역 처리
   - 주 발진기: 삼각 → 부드러운 사각(tanh(3·sin)) → polyBLEP 톱니 → 접힘(sin(톱니·(1+5u)·π/2), 앨리어싱 그대로) → 음높이 16배로 갱신하는 표본 유지 잡음
   - 서브: 삼각, 디튠 폭 = 12 × 0.45^(옥타브+3) 반음(블로그 추정치 -3옥타브에서 1옥타브, 0에서 1–2반음에 맞춤)
   - 링 켬: 주 × 서브가 서브 대신 들린다. 링 끔: 주 + 서브
   - digitalness: 구동(1–13배) tanh → 비트 줄임(16 → 4비트, 절반 넘어서) → 표본 유지(최대 13표본) → 2극 저역 통과(1.5–18kHz, 올릴수록 열림)
   - 근사: 파형 구간 경계, 디튠 폭 곡선, digitalness 처리 순서와 수치 */
function tdgI(v){v.p1=Math.random();v.p2=Math.random();v.nh=0;v.nc=0;v.hc=0;v.hv=0;v.l1=0;v.l2=0;v.rs=(Math.random()*4294967295)|0;}
function tdgR(v,p,k,S){const e=tpA(v,k);if(e<0)return 0;const nt=tpN(v,p,k,S);const f0=mtof(nt),d1=f0*ISR;
 let ph=v.p1+d1;if(ph>=1)ph-=1;v.p1=ph;
 const s=p.dws??.35;let w;
 if(s<.33){const u=s/.33,t=ph+.25,tr=1-4*Math.abs(t-Math.floor(t)-.5);w=tr*(1-u)+th(3*sn(ph))*u;}
 else if(s<.6){const u=(s-.33)/.27;w=th(3*sn(ph))*(1-u)+(2*ph-1-blep(ph,d1))*u;}
 else{const u=(s-.6)/.4,sw=2*ph-1-blep(ph,d1);w=Math.sin(sw*(1+u*5)*Math.PI*.5);
  v.nc+=d1*16;if(v.nc>=1){v.nc-=Math.floor(v.nc);v.nh=tpRnd(v);}const q=u*u*.85;w=w*(1-q)+th(v.nh*2+w)*q;}
 const oc=cl(Math.round(p.doc??-1),-3,3),dr=p.ddr??-.2;const st=dr*12*Math.pow(.45,oc+3);
 const d2=d1*Math.pow(2,oc+st/12);let q2=v.p2+d2;if(q2>=1)q2-=Math.floor(q2);v.p2=q2;const t2=q2+.25,sub=1-4*Math.abs(t2-Math.floor(t2)-.5);
 let x=dr>0?w*.55+w*sub*.9:w*.6+sub*.5;
 const g=p.ddg??.3;x=th(x*(1+g*12))*(1+g*.5)/(1+g*2);
 if(g>.5){const b=Math.pow(2,15-(g-.5)*24);x=Math.round(x*b)/b;const hold=1+Math.floor((g-.5)*(g-.5)*48);if(++v.hc>=hold){v.hc=0;v.hv=x;}x=v.hv;}
 const a=1-Math.exp(-2*Math.PI*Math.min(SR*.45,1500*Math.pow(2,g*3.6+(nt-60)/36))*ISR);v.l1+=(x-v.l1)*a;v.l2+=(v.l1-v.l2)*a;
 return v.l2*e*tpVel(v)*.42;}
Object.assign(ENG,{tdg:[tdgI,tdgR]});POLY.tdg=8;

/* ---------------- tape synths: dimension (tdm) ----------------
   기준: OP-1 field 설명서, 노브 waveform, modulation, filter cutoff frequency, filter resonance.
     Sound On Sound OP-1 field 리뷰: OP-1에 없던 "기본" 아날로그식 모노·폴리 신스, 발진기 화면은 리사주 곡선, 엔진 가운데 유일하게 스테레오 퍼짐 조절이 있다.
     설명서에는 노브 이름만 있어 리사주 화면에 맞춰 "좌우 발진기 쌍 + 좌우 필터"로 설계했다(근사)
   - 보이스마다 왼쪽·오른쪽 발진기. waveform 노브는 사인 → 삼각 → 톱니 → 사각 → 좁은 펄스(공용 tpMw)
   - modulation: 보이스별 느린 LFO(0.5–0.9Hz 무작위)로 좌우 발진기를 반대로 디튠(최대 ±12센트) + 공통 디튠 벌림 + 펄스 구간에서 PWM.
     좌우 위상이 서로 흘러 리사주 곡선이 돈다
   - 필터: 좌우 각각 4극 래더(ZLad), 컷오프·공진 노브, 엔벨로프 깊이(f.env, OP-1처럼 진폭 ADSR을 같이 씀), 키 팔로 1/2
   - spread: 보이스 안의 좌우 폭(0이면 모노)
   - 앙상블: 출력 뒤 Roland Dimension D식 BBD 두 줄(0.25Hz 삼각, 서로 반대 위상, 3–5ms), 원음과 섞고 좌우 교차. 깊이 노브(0이면 끔)
   - 근사: 해석 전체, LFO와 디튠 수치, 앙상블 지연·속도(Dimension D 실측이 아니라 비슷한 값) */
function tdmI(v){const a=Math.random();v.pa=a;v.pb=(a+.25)%1;v.lf=Math.random();v.lr=.5+.4*Math.random();v.fa=new ZLad();v.fb=new ZLad();v.cc=0;v.g=.1;}
function tdmR(v,p,k,S){const e=tpA(v,k);if(e<0)return 0;const nt=tpN(v,p,k,S);const f0=mtof(nt);
 const mo=p.mmo??.3;v.lf+=v.lr*ISR;if(v.lf>=1)v.lf-=1;const l=sn(v.lf);const c=(l*.7+.3)*mo*12;
 const ra=1+c*.000578,rb=1-c*.000578;/* 2^(c/1200) ≈ 1 + c·0.000578 */
 const da=f0*ra*ISR,db=f0*rb*ISR;v.pa+=da;if(v.pa>=1)v.pa-=1;v.pb+=db;if(v.pb>=1)v.pb-=1;
 let w=p.mwf??.5;if(w>.75)w=cl(w+l*mo*.06,.75,1);
 const xa=tpMw(v.pa,da,w),xb=tpMw(v.pb,db,w);
 if(v.cc--<=0){v.cc=7;v.g=Math.tan(Math.PI*cl((p.cut||2600)*Math.pow(2,(p.fe??.3)*e*5+(nt-60)/24),20,SR*.45)*ISR);}
 const r=p.res??.2,kk=r*3.8,cp=1+r*.6;const ya=v.fa.run(xa*.6,v.g,kk,0)*cp,yb=v.fb.run(xb*.6,v.g,kk,0)*cp;
 const g=e*tpVel(v)*.7;v.sd=(ya-yb)*.5*(p.mwd??.8)*.7071*g;return(ya+yb)*.5*g;}
function tdmPost(S,p,k,L,R,n){const dp=p.mch??.5;if(dp<=0)return;if(!S.tdmB){S.tdmB=[new AnaBBD(9000,12),new AnaBBD(9000,12)];S.tdmP=0;}const A=S.tdmB[0],B=S.tdmB[1];
 for(let i=0;i<n;i++){S.tdmP+=.25*ISR;if(S.tdmP>=1)S.tdmP-=1;const t=1-4*Math.abs(S.tdmP-.5);const x=(L[i]+R[i])*.5;
  const a=A.run(x,4+t*dp),b=B.run(x,4-t*dp);L[i]=L[i]+(a-b*.4)*dp*.6;R[i]=R[i]+(b-a*.4)*dp*.6;}}
Object.assign(ENG,{tdm:[tdmI,tdmR]});POLY.tdm=8;HOOK.tdm={post:tdmPost};

/* ---------------- tape synths: dna (tdn) ----------------
   기준: OP-1 설명서 "cpu id noise synthesis", 노브 filter, wave number, wave modifier, noise.
     2013년 OS 업데이트 발표(Sonic Charge의 Magnus Lidström과 함께 만듦): 기기마다 다른 Blackfin 프로세서 64비트 ID에서 파형을 만든다.
     거친 팩스 소리부터 화음이 되는 음색까지
   - "CPU ID": 이 앱에서는 고정된 64비트 값 하나(TDN_ID). 실기처럼 기기마다 다르게 하지는 않는다(저장한 곡이 어디서나 같게)
   - wave number(0–99): ID와 번호로 xorshift를 씨 삼아 데이터 바이트를 뽑고, 바이트마다 일정 길이로 유지한 계단 파형 한 주기(256표본)를 만든다.
     계단 수는 번호에 따라 4, 8, 16, 32, 64. FFT로 직류를 빼고 배음 제한 4단계(96, 32, 12, 4배음)를 미리 만들어 음높이에 맞춰 고른다
   - wave modifier: 앞 절반은 다음 번호 파형으로 섞기, 뒤 절반은 읽는 위치의 비트를 XOR로 뒤섞기(데이터를 다르게 읽음)
   - noise: 음높이 16배로 갱신하는 LFSR 잡음 섞기 + 주기마다 확률적으로 다른 파형 조각을 읽기(공격적인 데이터 소리)
   - filter: 2극 저역 통과(60Hz–18kHz, 키 팔로 1/2, 공진 고정)
   - 근사: 파형 생성 방식 전체(실기 알고리즘은 공개되지 않음), 계단 수, modifier와 noise의 동작, 필터 종류 */
const TDN_ID=[0x5f3759df,0x1b873593];const TDN_H=[96,32,12,4];const TDN={};
function tdnWave(n){n=((n|0)%100+100)%100;if(TDN[n])return TDN[n];let s=(TDN_ID[0]^Math.imul(n+1,0x9e3779b9))|0,t=TDN_ID[1]^Math.imul(n+7,0x85ebca6b);
 const rnd=()=>{s^=s<<13;s^=s>>>17;s^=s<<5;t=(t+0x6d2b79f5)|0;return(((s^t)>>>0)&255)/127.5-1;};
 const steps=[4,8,16,32,64][n%5],N=256,raw=new Float64Array(N);let b=0;for(let i=0;i<N;i++){if(i%(N/steps)===0)b=rnd();raw[i]=b;}
 const mips=TDN_H.map(H=>{const re=Float64Array.from(raw),im=new Float64Array(N);fft(re,im,false);for(let i=0;i<N;i++){const h=i<=N/2?i:N-i;if(h===0||h>H){re[i]=0;im[i]=0;}}fft(re,im,true);
  let pk=1e-9;for(let i=0;i<N;i++)pk=Math.max(pk,Math.abs(re[i]));const o=new Float32Array(N+1);for(let i=0;i<N;i++)o[i]=re[i]/pk;o[N]=o[0];return o;});
 return TDN[n]=mips;}
function tdnRd(T,x){const i=x|0,f=x-i;return T[i]+(T[i+1]-T[i])*f;}
function tdnI(v){v.ph=Math.random();v.f=new VSVF();v.nc=0;v.nh=0;v.jo=0;v.rs=(Math.random()*4294967295)|0;v.cc=0;v.g=.1;v.mi=0;v.lf=0;}
function tdnR(v,p,k,S){const e=tpA(v,k);if(e<0)return 0;const nt=tpN(v,p,k,S);const f0=mtof(nt),d=f0*ISR;
 if(v.cc--<=0){v.cc=15;const mh=.45*SR/f0;let mi=0;while(mi<3&&TDN_H[mi]>mh)mi++;v.mi=mi;
  v.g=Math.tan(Math.PI*cl(60*Math.pow(2,(p.nfl??.6)*8.2+(nt-60)/24),20,SR*.45)*ISR);}
 const wn=p.nwn|0,md=p.nwm??0,nz=p.nnz??0;
 let ph=v.ph+d;if(ph>=1){ph-=1;v.jo=Math.random()<nz*.6?Math.floor(Math.random()*256):0;}v.ph=ph;
 let ix=(ph*256+v.jo)%256;
 if(md>.5){const m=Math.floor((md-.5)*2*31.99)+1;ix=(((ix|0)>>3)^m)<<3|(ix&7);ix+=(ph*256)%1;ix%=256;}
 const A=tdnWave(wn)[v.mi];let x=tdnRd(A,ix);
 if(md>0){const u=Math.min(1,md*2);if(u>0){const B=tdnWave(wn+1)[v.mi];x=x*(1-u)+tdnRd(B,ix)*u;}}
 if(nz>0){v.nc+=d*16;if(v.nc>=1){v.nc-=Math.floor(v.nc);v.nh=tpRnd(v);}x=x*(1-nz*.7)+v.nh*nz;}
 const y=v.f.run(x,v.g,.9);
 return y*e*tpVel(v)*.4;}
Object.assign(ENG,{tdn:[tdnI,tdnR]});POLY.tdn=8;

/* ---------------- tape synths: dsynth (tds) ----------------
   기준: OP-1 설명서 "dual oscillator", 노브 waveform, waveform, envelope, filter cutoff frequency,
     shift를 누른 채 env crossfader, frequency, envelope modulation, cross modulation.
     설명서에는 노브 이름만 있어 각 노브가 하는 일은 이름대로 설계했다(근사)
   - 발진기 두 개. waveform 노브는 사인 → 삼각 → 톱니 → 사각 → 좁은 펄스를 잇는다(이웃 두 파형을 섞음).
     _ana.js의 AnaOsc(불연속점마다 polyBLEP, 하드 싱크 리셋도 대역 제한)를 파형마다 하나씩 두 개 돌려 섞는다
   - frequency: 발진기 2 음정 -24..+24반음(연속). envelope modulation: 엔벨로프가 발진기 2 음정을 ±24반음 움직임(싱크 스윕)
   - cross modulation: 앞 절반은 발진기 1 → 2 선형 FM(지수 최대 3), 뒤 절반은 2를 1에 하드 싱크하고 링 변조(1 × 2)를 섞는다
   - env crossfader(-1..1): 0이면 두 발진기 반반, 양수면 엔벨로프가 높을 때 발진기 1, 낮아지면 발진기 2로(음수는 반대)
   - envelope: 엔벨로프 → 컷오프 깊이(-1..1, ±6옥타브). OP-1은 엔벨로프가 하나라 진폭 ADSR을 같이 쓴다
   - 필터: 4극 래더(ZLad), 공진은 res, 키 팔로 1/2
   - 근사: 노브 기능 해석 전체, FM 지수, 깊이 범위 */
const TDS_W=[3,2,0,1,1];/* AnaOsc 파형 번호: 사인, 삼각, 톱니, 펄스, 좁은 펄스 */
function tdsI(v){const a=Math.random(),b=Math.random();v.a1=new AnaOsc(a);v.b1=new AnaOsc(a);v.a2=new AnaOsc(b);v.b2=new AnaOsc(b);v.f=new ZLad();v.o1=0;v.cc=0;v.g=.1;}
function tdsR(v,p,k,S){const e=tpA(v,k);if(e<0)return 0;const nt=tpN(v,p,k,S);const f1=mtof(nt),d1=f1*ISR;
 const xm=p.sxm||0;let d2=f1*Math.pow(2,((p.sfr||0)+(p.sem||0)*e*24)/12)*ISR;
 if(xm<.5)d2*=Math.max(.05,1+xm*6*v.o1);
 const w1=cl(p.sw1??.5,0,1)*4,i1=Math.min(3,w1|0),u1=w1-i1,w2=cl(p.sw2??.75,0,1)*4,i2=Math.min(3,w2|0),u2=w2-i2;
 const pw1=i1===3?.5-.4*u1:.5,pw2=i2===3?.5-.4*u2:.5;
 const A=v.a1.run(d1,TDS_W[i1],.5,-1),B=v.b1.run(d1,TDS_W[i1+1],i1+1===4?pw1:.5,-1);const sd=xm>=.5?v.a1.wd:-1;
 const o1=i1===3?B:A*(1-u1)+B*u1;
 const C=v.a2.run(d2,TDS_W[i2],.5,sd),D=v.b2.run(d2,TDS_W[i2+1],i2+1===4?pw2:.5,sd);const o2=i2===3?D:C*(1-u2)+D*u2;v.o1=o1;
 const xf=p.sxf||0,m2=cl(.5+xf*(.5-e),0,1);let x=o1*(1-m2)+o2*m2;if(xm>.5)x=x*(1.5-xm)+o1*o2*(xm-.5)*1.6;
 if(v.cc--<=0){v.cc=7;v.g=Math.tan(Math.PI*cl((p.cut||1600)*Math.pow(2,(p.sen??.4)*e*6+(nt-60)/24),20,SR*.45)*ISR);}
 const r=p.res??.3;const y=v.f.run(tpDC(v,x)*.6,v.g,r*3.8,0)*(1+r*.6);
 return y*e*tpVel(v)*.75;}
Object.assign(ENG,{tds:[tdsI,tdsR]});POLY.tds=8;

/* ---------------- tape synths: dr wave (tdw) ----------------
   기준: OP-1 설명서 "raw 8-bit style engine"(초판 "frequency domain synthesis"), 노브 wave type and length, filter, phase, chorus.
     op-101 청취 분석: 파형 → 필터 → 다시 표본화 → 코러스.
     wave type & length: 톱니 → 사각 → 삼각으로 바뀌며 세 바퀴를 돈다. 첫 바퀴는 표본 줄임 없음, 둘째 바퀴에서 표본 줄임이 커져
       경계에서 한 주기에 2–3표본, 셋째 바퀴에서 다시 사라진다.
     filter: 공진이 고정된 필터. 올리면 저역 통과가 사인에서 원래 파형까지 열리고, 더 올리면 고역 통과가 저음을 깎아 거의 무음까지.
     phase: 읽는 속도. 한쪽은 한 번만 훑고 멈춰 펄스 폭처럼, 다른 쪽은 되감아 반복해 오실레이터 싱크처럼.
     chorus: 음정을 흔든 사본을 섞는 LFO 속도(끔 → 약 1–2Hz), 깊이 고정, 건반마다 LFO 재시작
   - 파형: 순수 계산(톱니, 사각, 삼각을 섞음). 표본 줄임 = 한 주기를 N칸(256 → 3)으로 나눠 칸마다 값 유지
   - 8비트: 출력 직전에 256단계로 양자화
   - 2배 오버샘플 후 4차 저역 통과로 내림(앨리어싱은 8비트 성격으로 일부 남김)
   - 순서: 설명과 달리 표본 줄임(위상 칸 나누기)이 필터 앞에 온다. 칸 나누기를 위상에서 하므로 결과가 같은 성격이라 근사로 둔다
   - 근사: 바퀴 구간, 표본 줄임 곡선, 필터 범위와 공진, phase 배율(최대 8배), 코러스 지연(5±3ms)과 최대 속도 3Hz */
const tdwW=(r,s)=>{const sw=2*r-1,sq=r<.5?1:-1,tr=1-4*Math.abs(r-.5);return s<.5?sw*(1-2*s)+sq*2*s:sq*(2-2*s)+tr*(2*s-1);};
function tdwI(v){v.ph=0;v.f=new VSVF();v.dc=new Dec2();v.cb=new Float32Array(1024);v.cw=0;v.lp=0;v.cc=0;v.g=.1;v.hp=0;}
function tdwR(v,p,k,S){const e=tpA(v,k);if(e<0)return 0;const nt=tpN(v,p,k,S);const f0=mtof(nt),d=f0*ISR*.5;
 const u=cl(p.wtl??.1,0,.9999)*3,lap=Math.floor(u),fr=u-lap,srr=lap===0?0:lap===1?fr:1-fr;const N=Math.max(3,Math.round(256*Math.pow(2,-srr*6.5)));
 if(v.cc--<=0){v.cc=15;const fl=p.wfl??.45;if(fl<.5){v.hp=0;v.g=Math.tan(Math.PI*cl(f0*Math.pow(2,fl/.5*7.5),20,SR*.9)*ISR*.5);}
  else{v.hp=1;v.g=Math.tan(Math.PI*cl(f0*Math.pow(2,(fl-.5)/.5*5-2),20,SR*.9)*ISR*.5);}}
 const x=p.wph||0,sc=1+Math.abs(x)*7;let y=0;
 for(let o=0;o<2;o++){let ph=v.ph+d;if(ph>=1)ph-=1;v.ph=ph;let r=ph*sc,z=1;if(x<0){if(r>=1){r=0;z=0;}}else r-=Math.floor(r);
  if(N<256)r=Math.floor(r*N)/N;let w=tdwW(r,fr)*z;v.f.run(w,v.g,1.1);w=v.hp?v.f.hp:v.f.lp;y=v.dc.run(w);}
 y=Math.round(y*127)/127;
 const ch=p.wch??.3;if(ch>.01){v.lp+=ch*ch*3*ISR;const ms=5+3*Math.cos(2*Math.PI*v.lp);v.cb[v.cw]=y;let rp=v.cw-ms*.001*SR;if(rp<0)rp+=1024;const i0=rp|0,f=rp-i0;
  const wet=v.cb[i0&1023]+(v.cb[(i0+1)&1023]-v.cb[i0&1023])*f;v.cw=(v.cw+1)&1023;const g=e*tpVel(v)*.38;v.sd=(y-wet)*.25*g;return(y+wet)*.5*g;}
 return y*e*tpVel(v)*.38;}
Object.assign(ENG,{tdw:[tdwI,tdwR]});POLY.tdw=8;

/* ---------------- tape synths: fm (tfm) ----------------
   기준: OP-1 설명서 "frequency modulation synthesis made easy"(초판 "four operator FM synthesis"), 노브 fm amount, frequency, topology, detune.
     op-101 청취 분석: 사인 오퍼레이터 네 개. fm amount는 기준(base) 오퍼레이터를 뺀 세 오퍼레이터의 레벨(위치에 따라 변조 깊이 또는 출력 음량),
     최소면 기준 오퍼레이터의 순수 사인. frequency는 세 오퍼레이터 주파수비 묶음 102개 중 하나(계층식으로 바뀜).
     topology는 왼쪽 끝 직렬, 오른쪽 끝 병렬. detune은 오퍼레이터끼리 어긋나게 해 비화성음이나 맥놀이
   - 오퍼레이터 0(기준) 1 2 3. 변조는 위 번호 → 아래 번호로만 흐른다. 맨 위(3)에 약한 자기 되먹임(fm amount × 0.25)
   - 토폴로지 8개: 0 3→2→1→0, 1 3→2→0·1→0, 2 (2+3)→1→0, 3 1→0과 3→2 두 쌍, 4 3→(0,1,2), 5 2→1→0 + 3, 6 1→0 + 2 + 3, 7 넷 다 병렬
   - 변조 지수 = fm amount^1.3 × 4 × (0.4 + 0.6 × 엔벨로프). 캐리어가 된 1–3은 fm amount를 음량으로
   - 주파수비 묶음: (op1, op2, op3) = B[i/6], C[i%6], D[(i + i/6)%6] (B 17개 × C 6개 = 102)
   - detune: 센트 어긋남(+9, -13, +21 × detune) + 절반 넘으면 Hz 단위 어긋남(비화성)
   - 근사: 주파수비 표(실기 표는 공개되지 않음), 토폴로지 목록, 지수 범위, 엔벨로프가 지수에 걸리는 정도, 되먹임 양 */
const TFM_B=[1,2,3,4,5,6,7,8,.5,1.5,2.5,3.5,9,10,11,13,14],TFM_C=[1,2,3,.5,4,7],TFM_D=[1,2,.5,3,4,1.5];
const TFM_R=[...Array(102).keys()].map(i=>[1,TFM_B[Math.floor(i/6)],TFM_C[i%6],TFM_D[(i+Math.floor(i/6))%6]]);
/* m[i]: 오퍼레이터 i를 변조하는 오퍼레이터, c: 캐리어 */
const TFM_T=[{m:[[1],[2],[3],[]],c:[0]},{m:[[1,2],[],[3],[]],c:[0]},{m:[[1],[2,3],[],[]],c:[0]},{m:[[1],[],[3],[]],c:[0,2]},
 {m:[[3],[3],[3],[]],c:[0,1,2]},{m:[[1],[2],[],[]],c:[0,3]},{m:[[1],[],[],[]],c:[0,2,3]},{m:[[],[],[],[]],c:[0,1,2,3]}];
TFM_T.forEach(t=>{t.isC=[0,1,2,3].map(i=>t.c.includes(i));t.g=1/Math.sqrt(t.c.length);});
const TFM_DC=[0,9,-13,21],TFM_DH=[0,1.3,-2.1,3.7];
function tfmI(v){v.ph=new Float64Array(4);v.o=new Float64Array(4);v.fb=0;v.cc=0;v.inc=new Float64Array(4);}
function tfmR(v,p,k,S){const e=tpA(v,k);if(e<0)return 0;const nt=tpN(v,p,k,S);
 const T=TFM_T[cl(p.fto|0,0,7)],R=TFM_R[cl(p.ffr|0,0,101)],a=p.fma??.4,dt=p.fdt||0;
 if(v.cc--<=0){v.cc=15;const f0=mtof(nt),DC=TFM_DC,DH=TFM_DH;const hz=dt>.5?(dt-.5)*2:0;
  for(let i=0;i<4;i++)v.inc[i]=Math.max(0,(f0*R[i]*Math.pow(2,DC[i]*dt/1200)+DH[i]*hz*3)*ISR);}
 const I=Math.pow(a,1.3)*4*(.4+.6*e)/(2*Math.PI);/* sn()의 위상 단위는 주기 */
 const ph=v.ph,o=v.o;let out=0;
 for(let i=3;i>=0;i--){let m=0;const ms=T.m[i];for(let j=0;j<ms.length;j++)m+=o[ms[j]];
  if(i===3)m+=v.fb*a*.16;
  ph[i]+=v.inc[i];if(ph[i]>=1)ph[i]-=1;const s=sn(ph[i]+m);
  o[i]=s*I;if(T.isC[i])out+=i===0?s:s*a;if(i===3)v.fb=(v.fb+s)*.5;}
 return tpDC(v,out)*T.g*e*tpVel(v)*.36;}
Object.assign(ENG,{tfm:[tfmI,tfmR]});POLY.tfm=10;

/* ---------------- tape synths: phase (tph) ----------------
   기준: OP-1 설명서 "phase distortion type engine", 노브 phase shift, distortion amount, phase filter, phase tilt.
     op-101 청취 분석: 사인을 읽는 재생 위치의 속도를 한 주기 안에서 바꾸는 위상 왜곡(Casio CZ 계열).
     phase shift: 최소면 순수 사인, 올리면 사인이 왼쪽으로 눌려 좁은 폭발처럼(펄스 폭과 비슷).
     distortion amount: 뒤 절반을 가로로 늘이고 최대에서 넓은 U가 UU 둘로 갈라진다.
     phase filter: 주기마다 내려가는 음량 경사(수평 → 톱니), 소리 크기보다 음색을 바꾸고 공진처럼 들린다(CZ 공진 파형의 창 함수).
     phase tilt: 한 주기 안에서 재생 위치가 가속하는 정도. 한계를 넘으면 그 주기의 나머지는 0
   - 위상 t(0–1) → tilt: t' = t + 2·tilt·t² (t' ≥ 1이면 0)
   - shift: 꺾이는 점 d = 0.5·(1 - 0.94·shift). t' < d이면 sin(π·t'/d)(양의 반주기), 아니면 -|sin(π·u·(1 + distortion))|, u = (t' - d)/(1 - d)
   - phase filter: 출력 × (1 - filter·t), 줄어든 음량을 절반만 보상
   - 2배 오버샘플 후 4차 저역 통과로 내림
   - 근사: 위상 함수의 정확한 꼴(실기 함수는 공개되지 않음), tilt 범위, 음량 보상 */
function tphI(v){v.ph=Math.random()*.01;v.dc=new Dec2();}
function tphR(v,p,k,S){const e=tpA(v,k);if(e<0)return 0;const nt=tpN(v,p,k,S);const d=mtof(nt)*ISR*.5;
 const sh=p.pps??.3,da=p.pda??.3,pf=p.ppf??.2,tl=p.ppt||0;const dd=.5*(1-.94*sh),dis=1+da,g=1/(1-pf*.25);let y=0;
 for(let o=0;o<2;o++){let t=v.ph+d;if(t>=1)t-=1;v.ph=t;const t2=t+2*tl*t*t;let x=0;
  if(t2<1){if(t2<dd)x=sn(.5*t2/dd);else{const u=(t2-dd)/(1-dd);x=-Math.abs(sn(.5*u*dis));}}
  x*=(1-pf*t)*g;y=v.dc.run(x);}
 return tpDC(v,y)*e*tpVel(v)*.34;}
Object.assign(ENG,{tph:[tphI,tphR]});POLY.tph=10;

/* ---------------- tape synths: pulse (tpl) ----------------
   기준: OP-1 설명서 "square wave engine"(초판 "dual pulsetrain oscillator"), 노브 filter, amplitude, second pulse, modulation.
     op-101 청취 분석: 한 주기에 펄스가 둘, 둘의 크기와 상대 위치로 톱니와 사각 사이 음색. 음이 시작한 뒤 부드러워지고 작아지는 고정 감쇠(뜯는 느낌).
     filter: 저역 통과(키 팔로가 약함). amplitude: 감쇠 뒤 남는 크기, 절반을 넘으면 밝아짐(클리핑).
     second pulse: 최소면 두 펄스가 겹쳐 톱니, 올리면 둘째 펄스가 늦어져 PWM 같은 스윕, 최대(반 주기)면 한 옥타브 위.
     modulation: 가운데가 0인 양극 LFO, 가운데서 멀수록 빠르고 깊다. 음수는 둘째 펄스 위치, 양수는 둘째 펄스 크기(트레몰로 → AM)
   - 펄스열 적분 = 톱니: 출력 = (톱니(φ) + a₂·톱니(φ - q)) / (1 + |a₂|). q = 0이면 톱니, q = 0.5, a₂ = 1이면 한 옥타브 위 톱니. 두 톱니 모두 polyBLEP
   - 고정 감쇠: 음 시작에서 1 → amplitude(앞 절반 기준)로 0.25초 시정수. 컷오프도 감쇠를 따라 내려간다
   - amplitude 절반 이상: tanh 구동(최대 6배)
   - modulation LFO: 사인, 속도 0.4·2^(6.5·|m|)Hz(0.4–36Hz), 깊이 |m|. 음수: q ± 0.2·깊이, 양수: a₂ = 1 + 깊이·LFO
   - 필터: 2극 SVF 저역 통과, 공진 고정, 키 팔로 1/2
   - 근사: 감쇠 시간, 필터 범위, LFO 속도 범위와 모양 */
function tplI(v){v.ph=Math.random();v.lf=0;v.t=0;v.f=new VSVF();v.cc=0;v.g=.1;}
function tplR(v,p,k,S){const e=tpA(v,k);if(e<0)return 0;const nt=tpN(v,p,k,S);const f0=mtof(nt),d=f0*ISR;
 const am=p.pam??.5,mo=p.pmo||0,dp=Math.abs(mo);v.t+=ISR;const pe=Math.exp(-v.t/.25),sus=Math.min(1,am*2),lv=sus+(1-sus)*pe;
 let q=(p.p2p??.3)*.5,a2=1;if(dp>.02){v.lf+=.4*Math.pow(2,6.5*dp)*ISR;if(v.lf>=1)v.lf-=1;const l=sn(v.lf);if(mo<0)q=cl(q+l*dp*.2,0,.5);else a2=1+dp*l;}
 if(v.cc--<=0){v.cc=15;v.g=Math.tan(Math.PI*cl(220*Math.pow(2,(nt-57)/24+(p.pfl??.6)*7.5-2.5)*(.6+.8*pe),20,SR*.45)*ISR);}
 let ph=v.ph+d;if(ph>=1)ph-=1;v.ph=ph;let q2=ph-q;if(q2<0)q2+=1;
 let x=(2*ph-1-blep(ph,d)+a2*(2*q2-1-blep(q2,d)))/(1+Math.abs(a2));
 if(am>.5){const dr=1+(am-.5)*10;x=th(x*dr)/th(dr);}
 const y=v.f.run(x*lv,v.g,1.3);
 return y*e*tpVel(v)*.4;}
Object.assign(ENG,{tpl:[tplI,tplR]});POLY.tpl=10;

/* ===================== Roland TR-808 (tr808) =====================
   기준: Roland TR-808 Service Notes(1981, 회로도와 14쪽 기준값 표: 음색별 음정, 1/10까지 감쇠, 보통/액센트 출력 Vpp),
   K. J. Werner·J. Abel·J. O. Smith "A Physically-Informed, Circuit-Bendable, Digital Model of the Roland TR-808 Bass Drum Circuit"(DAFx-14),
   같은 저자들의 TR-808 심벌 논문(ICMC/SMC 2014), Werner 박사 논문(Stanford 2016), Norgatronics의 808 스네어 해석.
   - 트리거: 약 1ms, 보통 4V, 액센트 스텝은 ACCENT 노브에 따라 4–14V. 소리 차이는 트리거 높이로만 생긴다(클랩만 따로 지수 이득 입력)
   - BD: 펄스 셰이퍼(올라가는 모서리는 그대로, 곧 0.045배로 가라앉고, 내려가는 모서리는 다이오드로 -0.71V에서 잘림) → 브리지드-T 공진(56Hz, 서비스 노트)
     · 공격: Q43이 약 4.5ms 동안 R165를 단락시켜 공진이 약 129Hz로 반 주기 남짓 울림 → 꺼질 때 C39 재트리거 펄스가 기본 주파수로 다시 친다
     · 한숨: R161 누설로 진폭이 클 때 주파수가 최대 약 +2.5반음 올라갔다가 약 200ms에 걸쳐 내려옴(진폭 의존, 액센트일수록 깊고 김)
     · DECAY: 1/10까지 50/300/800ms(노브 최소/중간/최대, 표). TONE: R171 220Ω + (10k∥VR5)와 0.1µF의 저역 통과(약 305Hz–7.2kHz)
   - SD: 브리지드-T 둘(1981년 6월 변경 후 값 173Hz Q16, 336Hz Q10. 표의 238/476Hz는 변경 전 값), TONE은 두 발진기 비율,
     SNAPPY는 잡음 크기(2.75kHz Q0.73 고역 통과 잡음)
   - 톰·콩가: 브리지드-T + 되먹임단. 음정 범위와 감쇠는 표(LT 80–100Hz 200ms … HC 370–455Hz 80ms). 큰 진폭에서 다이오드가 저항을 낮춰 처음 음이 높다.
     실기는 채널마다 TOM/CONGA 스위치로 한쪽만 쓰지만 여기서는 두 소리를 다른 패드에 두고 노브(TUNING, LEVEL)를 같이 쓴다. LT에만 핑크 잡음(τ 86ms, 400Hz 저역)
   - RS 1667Hz + 455Hz → 스윙 VCA(클립, 10ms) → 약 590Hz Q2.9 고역. CL 2500Hz 25ms. 실기 스위치 RS/CL, CP/MA도 패드를 나누고 LEVEL을 같이 씀
   - CP: 잡음 → 1.25kHz Q1.85 대역 → 톱니 엔벨로프(30ms 창 안에서 빠른 톱니 셋 + 마지막 긴 톱니, 트랜지스터 지수 변환) + 잔향 VCA(τ 47ms)
   - MA: 잡음 → 짧은 게이트 → 10.6kHz Q2.3 고역(25/35ms)
   - CB: 540·800Hz 사각파(듀티 48%) → VCA(빠른 τ 10ms + 느린 τ 70ms) → 대역 통과
   - CY·OH·CH: 사각파 여섯(205.3, 304.4, 369.6, 522.7, 540, 800Hz) → 대역 통과 3.44kHz·7.1kHz.
     CY는 세 갈래(낮은 대역은 DECAY 노브, 위 두 대역은 고정, 가장 밝은 대역이 가장 빨리), TONE은 주로 셋째 갈래를 줄임.
     OH는 7.1kHz 대역 → VCA(전류 거울 방전이라 거의 직선으로 떨어짐, 90/450/600ms) → 7.8kHz Q2.5 고역. CH는 11.7kHz Q2.5 고역, 50ms. CH가 OH를 바로 끊는다
   근사: 브리지드-T와 스윙 VCA는 표의 주파수·감쇠·레벨에 맞춘 소신호 모델(Werner의 파동 디지털 필터 수준은 아님),
   클랩 톱니 간격(약 10ms, 측정 자료 없음), 카우벨 대역 통과 중심(회로 판독 불가, 약 850Hz Q4 추정), 톰의 다이오드 피치 하강 폭(최대 약 15%) */
(()=>{
const K=v=>(v??5)/10,aT=k=>Math.pow(K(k),2);/* LEVEL은 A 테이퍼 */
const lin=(tb,u)=>{const x=cl(u,0,1)*(tb.length-1),i=Math.min(tb.length-2,x|0);return tb[i]+(tb[i+1]-tb[i])*(x-i);};
/* 액센트: 트리거 4V → 4+ACCENT(0–10)V. 표의 보통/액센트 Vpp 비를 노브 최대일 때의 비로 쓴다 */
const accG=(v,p,ratio)=>v.ac?1+(ratio-1)*K(p.acc):1;
const T20=t=>t*3;/* 1/10(-20dB) 시간 → -60dB 시간 */
const SQ=[205.3,304.4,369.6,522.7,540,800];
class Sq48{constructor(fs){this.f=fs;this.p=new Float64Array(fs.length).map(()=>Math.random());}run(){let s=0;for(let j=0;j<this.f.length;j++){this.p[j]+=this.f[j]*ISR;if(this.p[j]>=1)this.p[j]-=1;s+=this.p[j]<.48?1:-1;}return s/this.f.length;}}
/* 스윙 VCA: 엔벨로프가 작아지면 급히 닫히는 트랜지스터 VCA(근사) */
const swing=(x,e)=>x*Math.max(0,e-.03)/(1-.03);
const P={};
/* ---- BD ---- */
P.bd={init(v,p){v.sgN=9;v.r=new DKRes();v.lp=new DKOne();v.hp=new DKOne();v.am=0;v.sg=0;v.E=accG(v,p,10/3.5);},
 run(v,p,S,ts){const E=v.E;
  /* 펄스 셰이퍼: 모서리 스파이크 → 0.045배 평탄 → 1ms에 내려가는 모서리(-0.71V에서 잘림), Q43 끝(4.5ms)에 재트리거 펄스 */
  let x=0;if(ts<.001){x=(Math.exp(-ts/.000067)*(1-.045)+.045)*E;}else if(ts<.0012)x=-Math.min(.71/4,.045*E)*Math.exp(-(ts-.001)/.00007);
  if(Math.abs(ts-.0045)<ISR*.5)x+=.35*E;
  if(ts<.0045)v.am=0;const amp=v.am;v.sg=Math.max(amp,v.sg*.99985);/* 공격 구간(129Hz)의 봉우리는 빼고 본체 진폭만 *//* 한숨: 진폭 추적, 약 200ms에 걸쳐 내려옴 */
  const f=ts<.0045?129:56*Math.pow(2,2.5*Math.min(1,v.sg/(v.sgN*2.86))/12);/* 한숨 깊이: 액센트 최대 진폭(내부 약 30)에서 +2.5반음 */
  const t20=lin([.12,.84,2.1],K(p.bdd));/* 공진 자체의 감쇠. 공격 봉우리 기준 1/10 측정이 표(50/300/800ms)와 맞도록 맞춤 */let y=v.r.run(x*14,f,ts<.0045?.012:T20(t20));v.am=Math.max(Math.abs(y),v.am*.999);
  const vr=10000*(1-K(p.bdt));const fc=1/(2*Math.PI*(220+(vr*10000/(vr+10000)))*1e-7);y=v.lp.lp(y,fc);return v.hp.hp(y,5)*aT(p.bdl)*.028;}};
/* ---- SD ---- */
P.sd={init(v,p){v.r1=new DKRes();v.r2=new DKRes();v.h=new DKSvf();v.E=accG(v,p,10/3);},
 run(v,p,S,ts){const x=v.t===1?v.E:0;const lo=v.r1.run(x*2.2,173,T20(.069)),hi=v.r2.run(x*2.2,336,T20(.022));const tn=K(p.sdt);
  v.h.run(Math.random()*2-1,2750,.73);const nz=v.h.hp*Math.exp(-ts/.026)*v.E*K(p.sds)*.55;return ((lo*(1-tn)+hi*tn)*.9+nz)*aT(p.sdl)*.35;}};
/* ---- 톰·콩가 ---- f범위(표 Low/High), 감쇠(1/10, 표), 노브 키, 액센트비 */
const TL={lt:.9,mt:.8,ht:.94,lc:.94,mc:.8,hc:.94};/* 표의 보통 출력(3–3.5Vpp)에 맞춘 크기 */
const TC={lt:[[80,90,100],.2,'lt',12/3.5,1],mt:[[120,135,160],.13,'mt',11/3,0],ht:[[165,185,220],.1,'ht',12/3.5,0],lc:[[165,185,220],.18,'lt',12/3.5,0],mc:[[250,280,310],.1,'mt',10/3,0],hc:[[370,400,455],.08,'ht',12/3.5,0]};/* 표의 TUNING 저·중·고 */
for(const id in TC){const [ft,d,kk,ar,pink]=TC[id];P[id]={init(v,p){v.r=new DKRes();v.E=accG(v,p,ar);v.am=0;if(pink){v.pn=new DKPink();v.pl2=new DKOne();}},
 run(v,p,S,ts){const x=v.t===1?v.E:0;const f=lin(ft,K(p[kk+'t']))*(1+.04*Math.min(1,v.am/2));/* 다이오드: 큰 진폭에서 처음 음이 조금 높다(근사 폭) */let y=v.r.run(x*2.2,f,T20(d));v.am=Math.max(Math.abs(y),v.am*.9995);
  if(pink)y+=v.pl2.lp(v.pn.run(),400)*Math.exp(-ts/.086)*v.E*.35;return y*aT(p[kk+'l'])*.42*TL[id];}};}
/* ---- RS / CL ---- */
P.rs={init(v,p){v.r1=new DKRes();v.r2=new DKRes();v.h=new DKSvf();v.E=accG(v,p,10/3);},run(v,p,S,ts){const x=v.t===1?v.E:0;let s=v.r1.run(x*3,1667,.03)+v.r2.run(x*3,455,.04);
 s=th(s*.1)*Math.exp(-ts/(.01/2.303));v.h.run(s,590,2.9);return v.h.hp*aT(p.rsl)*2.1;}};
P.cl={init(v,p){v.r=new DKRes();v.E=accG(v,p,8/2.5);},run(v,p,S,ts){return v.r.run(v.t===1?v.E*2:0,2500,T20(.025))*aT(p.rsl)*.29;}};
/* ---- CP / MA ---- */
P.cp={init(v,p){v.b=new DKSvf();v.E=v.ac?Math.pow(10,K(p.acc)*4.4/20):1;},/* 액센트는 따로 들어가는 지수 이득(표의 보통 6Vpp 대비 근사 +4.4dB) */
 run(v,p,S,ts){v.b.run(Math.random()*2-1,1250,1.85);const teeth=[0,.0103,.0206];let sw=0;for(const t0 of teeth)if(ts>=t0&&ts<t0+.0103)sw=Math.exp(-(ts-t0)/.0385);if(ts>=.03)sw=Math.exp(-(ts-.03)/.0385);
  const g=Math.exp(10*(sw-1));const rv=.6*Math.exp(-ts/.07);/* 잔향 VCA: 공칭 τ 47ms, 표의 100ms에 맞춤 */return v.b.bp*(g+rv)*v.E*aT(p.cpl)*1.3;}};
P.ma={init(v,p){v.h=new DKSvf();v.E=accG(v,p,5/3);},run(v,p,S,ts){v.h.run(Math.random()*2-1,10600,2.3);const d=v.ac?.035:.025;const e=(1-Math.exp(-ts/.0015))*Math.exp(-ts/(d/2.303));return v.h.hp*e*v.E*aT(p.cpl)*.6;}};
/* ---- CB ---- */
P.cb={init(v,p){v.o=new Sq48([540,800]);v.b=new DKSvf();v.E=accG(v,p,12/3.5);},run(v,p,S,ts){const e=.8*Math.exp(-ts/.01)+.2*Math.exp(-ts/.07);v.b.run(v.o.run(),850,4);
 return swing(v.b.bp*.8+v.o.run()*.12,1)*e*v.E*aT(p.cbl)*.56;}};
/* ---- CY / OH / CH ---- */
const metalSrc=v=>{v.o=new Sq48(SQ);v.b1=new DKSvf();v.b2=new DKSvf();};
P.cy={init(v,p){metalSrc(v);v.h2=new DKSvf();v.h3=new DKSvf();v.E=accG(v,p,2);},
 run(v,p,S,ts){const x=v.o.run();v.b1.run(x,3440,2);v.b2.run(x,7100,2);const t20=lin([.44,1,1.5],K(p.cyd));
  const lo=swing(v.b1.bp,Math.exp(-ts/(t20/2.303)));v.h2.run(v.b2.bp,8800,1);const mid=swing(v.h2.hp,Math.exp(-ts/.12));v.h3.run(v.b2.bp,10500,1.6);const hi=swing(v.h3.hp,Math.exp(-ts/.05));
  return (lo*1.2+mid*1.6+hi*2.2*(1-.85*K(p.cyt)))*v.E*aT(p.cyl)*.88;}};
P.oh={choke:'hh',open:true,init(v,p){metalSrc(v);v.h=new DKSvf();v.h2=new DKOne();v.E=accG(v,p,2);v.T=lin([.09,.45,.6],K(p.ohd))/.9;},/* 거의 직선 방전: 1/10 시점에서 맞춤 */
 run(v,p,S,ts){const x=v.o.run();v.b2.run(x,7100,2);v.h.run(v.b2.bp,7800,2.5);const e=Math.max(0,1-ts/v.T);if(e<=0){v.dead=true;return 0;}return v.h2.hp(swing(v.h.hp,e),8700)*v.E*aT(p.ohl)*4.2;}};
P.ch={choke:'hh',init(v,p){metalSrc(v);v.h=new DKSvf();v.h2=new DKOne();v.E=accG(v,p,2);},
 run(v,p,S,ts){const x=v.o.run();v.b2.run(x,7100,2);v.h.run(v.b2.bp,11700,2.5);return v.h2.hp(swing(v.h.hp,Math.exp(-ts/(.06/2.303))),10300)*v.E*aT(p.chl)*9.6;}};
/* 패드 배치(역할 순서): 0 BD, 1 LC, 2 SD, 3 RS, 4 CP, 5 CH, 6 OH, 7 CY, 8 LT, 9 MT, 10 HT, 11 CB, 12 CL, 13 MA, 14 MC, 15 HC */
const pads=[P.bd,P.lc,P.sd,P.rs,P.cp,P.ch,P.oh,P.cy,P.lt,P.mt,P.ht,P.cb,P.cl,P.ma,P.mc,P.hc];
dkRegister('tr808',{pads,gain:1});})();

/* ===================== Roland TR-909 (tr909) =====================
   기준: Roland TR-909 Service Notes(1984, 부품값과 회로도), 실기 측정값(AudioRealism 녹음 격자, Lemus ro-drums-909 문서의 측정표·펌웨어 액센트 표),
   Colin Fraser·Robin Whittle의 개조 문서, Sound On Sound Synth Secrets. 코드는 새로 썼고 부품값과 측정 사실만 옮겼다.
   - 액센트: 채널마다 6비트 DAC(5V·code/63). TOTAL ACCENT(0–31)에 따라 보통/액센트 코드가 정해진다(펌웨어 표)
   - 아날로그 음색의 VCA: 엔벨로프 전압에 비례하고 약 0.45V 아래에서 끊긴다(포화 트랜지스터 VCA). 그래서 액센트가 클수록 꼬리도 길다
   - BD: 트리거마다 위상이 0으로 리셋되는 삼각 VCO. f(t) = f끝 + (f시작 - f끝)·e^(-t/τ), f끝 약 51Hz, f시작 약 285Hz.
     TUNE은 기본 음높이가 아니라 스윕 시간 τ만 바꾼다(측정 7.6/9.7/11.8/14.5/29.1ms). 다이오드 정형, 홀드 약 70ms 뒤 DECAY에 따라 감쇠.
     ATTACK: 트리거 끝(약 2.3ms)의 계단 → 241Hz 고역 통과 → 5.3kHz Q3.4 저역 통과(약 5kHz로 울리는 클릭) + 339Hz 저역 통과 잡음, τ 15.5ms
   - SD: 리셋되는 삼각 VCO 둘(TUNE 0→1에서 116→231Hz, 둘째는 1.5배, 10dB 작게), 트리거 동안 전원 전압을 4.1V로 올렸다가 τ 5.7ms로 내려오는 피치 벤드.
     잡음: 48Hz 고역 → 8.5kHz Q1.94 저역 → 1.5kHz 고역 → VCA(24ms 평평하게 유지 뒤 TONE에 따라 τ 32–76ms, 0보다 조금 아래를 향해 내려감). SNAPPY = 잡음 크기만
   - 톰: 리셋되는 삼각 VCO 셋(주음, 주음/1.47, 그것의 2.7배). 주음은 각진 파형에서 둥근 파형으로(τ 10/6.8/5.6ms), 피치는 처음에 최대 약 1.45배.
     DECAY는 둘째 VCO의 VCA 시간(τ 26–261ms, LT는 커패시터가 커서 1.45배). 톰 잡음: 1.5kHz 저역 → 722Hz Q2.35 고역
   - RS: 펄스(τ 0.26ms)로 공진기 셋(495Hz Q7.3, 219Hz Q6.1, 1053Hz Q7.3)을 울리고 ±0.66V 다이오드 클립, VCA 약 47ms, 229Hz Q1.58 고역
   - HC(클랩): 808과 거의 같은 회로. 잡음 → 963Hz Q2.13 대역 → 181Hz 고역 → 톱니 엔벨로프 네 번(약 0.75, 11, 22, 33ms) + 잔향 경로(18ms·123ms)
   - CH·OH·CRASH·RIDE: 실기는 6비트 PCM(하이햇 31.57kHz 고정 클럭, OH 24576·CH 8192 표본 / 심벌 32768 표본, TUNE이 클럭 28–54kHz를 바꿈).
     재생 구조(6비트 오프셋 바이너리, 표본 유지로 생기는 에일리어싱, 햇의 723Hz 고역, 햇 감쇠 회로 τ = 1µF·(OH 경로 ∥ CH 경로), 심벌은 512표본마다 한 단계씩 64단계 감쇠)는 실기대로.
     근사: 원래 ROM의 녹음(Paiste 18" 크래시 등)은 쓸 수 없어 금속성 합성음으로 대신 채운다. 이 부분이 실기와 가장 다르다 */
(()=>{
/* --- 공통 --- */
const T909={norm:[10,14,21],acc:[21,33,47],chN:[25,33,40],chA:[40,48,55],ohcr:[32,40,47]};
const taCode=(tb,ta)=>{const x=cl(ta,0,1)*31;return x<=16?tb[0]+(tb[1]-tb[0])*x/16:tb[1]+(tb[2]-tb[1])*(x-16)/15;};
const dac=c=>5*c/63;/* 6비트 DAC 전압 */
const vca=(v)=>Math.max(0,v-.45);/* 포화 트랜지스터 VCA: 문턱 아래는 끊김 */
const dshape=(x,a)=>Math.sign(x)*Math.log(1+Math.abs(x)/a)/Math.log(1+4.48/a);/* 역병렬 다이오드 정형(로그 특성, 근사 계수) */
const tri=ph=>1-4*Math.abs(ph-.5);
const lin=(tb,u)=>{const x=cl(u,0,1)*(tb.length-1),i=Math.min(tb.length-2,x|0);return tb[i]+(tb[i+1]-tb[i])*(x-i);};
const K=v=>(v??5)/10;
/* --- PCM 원음(합성으로 대신 채움) --- 재현 가능한 의사 난수 */
function rnd(seed){let s=seed>>>0;return()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};}
function metal(N,clk,seed,lo,hi,np,nz,decay){const r=rnd(seed),buf=new Float32Array(N),P=[];for(let i=0;i<np;i++)P.push({f:lo*Math.pow(hi/lo,r()),ph:r(),a:.3+r()*.7,d:decay*(.3+r())});
 let h1=0,x1=0;for(let n=0;n<N;n++){const t=n/clk;let s=0;for(const q of P)s+=q.a*Math.exp(-t/q.d)*sn(q.ph+q.f*t);const w=r()*2-1;const hp=.92*(h1+w-x1);x1=w;h1=hp;buf[n]=s/np*2.2+hp*nz;}
 let m=0;for(const x of buf)m=Math.max(m,Math.abs(x));for(let n=0;n<N;n++)buf[n]=Math.round(buf[n]/m*31)/31;/* 6비트(±31) */return buf;}
const PCM={oh:metal(24576,31570,909,3200,15500,48,.55,1.2),ch:metal(8192,31570,4243,4200,16000,40,.75,.35),cr:metal(32768,40000,1984,1800,15000,70,.6,3),rd:metal(32768,40000,8184,600,13000,55,.35,3)};
for(let i=0;i<65;i++)PCM.ch[i]=0;/* CH 원음 앞의 거의 무음 표본 약 65개 */
function pcm(v,buf,clk,len){/* 표본 유지 재생: 실기 클럭으로 진행, 디지털 출력은 계단 그대로(에일리어싱 포함) */v.pi+=clk*ISR;const i=v.pi|0;if(i>=len){v.end=1;return 0;}return buf[i];}
/* --- 패드 --- */
const P={};
P.bd={init(v,p){v.ph=0;v.att=new DKOne();v.lp=new DKSvf();v.hp=new DKOne();v.nl=new DKOne();v.code=v.ac?taCode(T909.acc,K(p.acc)):taCode(T909.norm,K(p.acc));},
 run(v,p,S,ts){const tau=lin([.0076,.0097,.0118,.0145,.0291],K(p.bdt));const f=51+(285-51)*Math.exp(-ts/tau);v.ph+=f*ISR;if(v.ph>=1)v.ph-=1;
  const body=dshape(tri(v.ph)*4.48,1.8);/* 다이오드 정형 */
  let V=dac(v.code)*3.13;if(V>3.2)V=3.2+(V-3.2)*.7;/* D8 무릎(실측 액센트 폭 약 +6.5dB에 맞춤) */
  const hold=.07,dt=lin([.023,.054,.067,.093,.142],K(p.bdd));/* 실측 -20dB 시간(105/152/173/213/288ms)에 맞춘 τ */const env=ts<hold?V:V*Math.exp(-(ts-hold)/dt);
  /* 어택 클릭: 2.3ms에 계단 → 241Hz 고역 → 5.3kHz Q3.4, 잡음 339Hz 저역, τ 15.5ms */
  const st=ts>=.0023?1:0;const c=v.lp.run(v.att.hp(st,241),5300,3.4);const nz=v.nl.lp(Math.random()*2-1,339)*3;
  const ae=ts>=.0023?Math.exp(-(ts-.0023)/.0155)*dac(v.code)/5:0;const click=(c*.55+nz*.25)*ae*(.43+.57*K(p.bda));
  return (body*vca(env)*.42+click)*K(p.bdl)*1.25;}};
P.sd={init(v,p){v.p1=0;v.p2=0;v.f=[new DKOne(),new DKSvf(),new DKOne(),new DKSvf()];v.code=v.ac?taCode(T909.acc,K(p.acc)):taCode(T909.norm,K(p.acc));},
 run(v,p,S,ts){const u=K(p.sdt),Vt=1.25+1.25*u,f1=116+115*u;const Vdd=ts<.002?4.1:Vt+(4.1-Vt)*Math.exp(-(ts-.002)/.0057);const b=Vdd/Vt;
  v.p1=(v.p1+f1*b*ISR)%1;v.p2=(v.p2+f1*1.5*b*ISR)%1;const V=dac(v.code)*3.13;const de=ts<.002?0:V*Math.exp(-(ts-.002)/.028);
  const drum=(dshape(tri(v.p1)*4.48,1.8)+dshape(tri(v.p2)*4.48,1.8)*.316)*vca(de)*.38;
  /* 잡음: 48Hz 고역 → 8.5kHz Q1.94 저역 → (A) 1.5kHz 고역 + ENV4, (B) 4kHz Q1.31 고역 + 아주 짧은 펄스 */
  const w=Math.random()*2-1;const a0=v.f[0].hp(w,48);v.f[1].run(a0,8500,1.94);const n0=v.f[1].lp;const nA=v.f[2].hp(n0,1500);v.f[3].run(n0,4000,1.31);const nB=v.f[3].hp;
  const tt=lin([.048,.096,.12,.137,.155],K(p.sdto));/* 실측 잡음 -20dB 85–222ms에 맞춘 τ(공칭 32–76ms에 문턱 효과 포함) */const e4=ts<.024?V:Math.max(0,(V*1.1)*Math.exp(-(ts-.024)/tt)-V*.1);const e5=ts>=.002?V*Math.exp(-(ts-.002)/.0001):0;
  const snap=.028+.972*K(p.sdsn);return (drum+(nA*vca(e4)*.42+nB*e5*.15)*snap)*K(p.sdl)*.85;}};
const TOM={lt:{f:[62,123],sh:.010,dm:1.45},mt:{f:[79,148],sh:.0068,dm:1},ht:{f:[91,175],sh:.0056,dm:1}};
for(const id in TOM){const T=TOM[id];P[id]={init(v,p){v.p=[0,0,0];v.n1=new DKOne();v.n2=new DKSvf();v.code=v.ac?taCode(T909.acc,K(p.acc)):taCode(T909.norm,K(p.acc));},
 run(v,p,S,ts){const u=K(p[id+'t']),f=T.f[0]+(T.f[1]-T.f[0])*u;const pb=1+.3*Math.exp(-ts/.022)+.15*Math.exp(-ts/.22);const fs=[f*pb,f/1.47*pb,f/1.47*2.7*pb];
  for(let j=0;j<3;j++){v.p[j]+=fs[j]*ISR;if(v.p[j]>=1)v.p[j]-=1;}
  const m=1-Math.exp(-ts/T.sh);const t1=tri(v.p[0]);const o1=(Math.sign(t1)*(1-m)+dshape(t1*4.48,1.8)*m);
  const V=dac(v.code)*3.13,dt=(.026+.235*K(p[id+'d']))*T.dm;const e2=V*(1-Math.exp(-ts/.012))*Math.exp(-ts/dt),e1=V*Math.exp(-ts/(dt*.6)),e3=V*Math.exp(-ts/.026);
  const w=Math.random()*2-1;v.n2.run(v.n1.lp(w,1500),722,2.35);const nz=v.n2.hp*(.15+(ts>=.002&&ts<.006?3*Math.exp(-(ts-.002)/.0009):0));
  return (o1*vca(e1)*.45+dshape(tri(v.p[1])*4.48,1.8)*vca(e2)*.15+(dshape(tri(v.p[2])*4.48,1.8)*.5+nz)*vca(e3)*.14)*K(p[id+'l'])*1.1;}};}
P.rs={init(v,p){v.r=[new DKSvf(),new DKSvf(),new DKSvf()];v.h=new DKSvf();v.l=new DKOne();v.code=taCode(T909.acc,K(p.acc));},
 run(v,p,S,ts){const x=2.1*Math.exp(-ts/.00026)*(ts<.004?1:0);const F=[[495,7.3,1],[219,6.1,.7],[1053,7.3,1.2]];let s=0;
  for(let j=0;j<3;j++){v.r[j].run(x*.9,F[j][0],F[j][1]);s+=cl(v.r[j].bp,-1.3,1.3)*F[j][2];}/* 첫 주기들은 연산 증폭기 한계에서 잘린다 */
  s=dshape(s*2,.4)*.66;const e=dac(v.code)*Math.exp(-ts/.047);v.h.run(v.l.lp(s,10000),229,1.58);return v.h.hp*e*K(p.rsl)*.55;}};
P.hc={init(v,p){v.b=new DKSvf();v.h=new DKOne();v.code=taCode(T909.acc,K(p.acc));},
 run(v,p,S,ts){v.b.run(Math.random()*2-1,963,2.13);const x=v.h.hp(v.b.bp,181);const T=[.00075,.011,.022,.033];let b=0;for(const t0 of T)if(ts>=t0&&ts<t0+.0105)b=Math.max(b,Math.exp(-(ts-t0)/.0035));
  const rv=ts>.033?.34*Math.exp(-(ts-.033)/.123)+.25*Math.exp(-(ts-.033)/.018):0;/* 잔향 경로 */return x*Math.max(b,rv)*dac(v.code)/5*K(p.hcl)*4.5;}};
/* 하이햇 감쇠: τ = 1µF × (OH 경로 ∥ CH 경로). OH 경로 = (100k + DECAY 1M A테이퍼) ∥ 220k, CH 경로 = 10k + DECAY 100k */
const aTaper=u=>u<=0?0:Math.pow(u,2.2);
function hatTau(p,closed){const roh=1/(1/(100e3+1e6*aTaper(K(p.ohd)))+1/220e3);if(!closed)return .65e-6*roh;/* OH는 실측(-20dB 137–278ms)이 공칭보다 짧아 0.65배 */const rch=10e3+100e3*K(p.chd);return 1e-6/(1/roh+1/rch);}
const hatGain=code=>Math.pow(10,6.4*(dac(code)-3.5)/20);/* 역로그 PNP 쌍: 약 6.4dB/V */
for(const id of ['ch','oh']){const cl_=id==='ch';P[id]={choke:'hh',open:!cl_,init(v,p){v.pi=0;v.hp=new DKOne();v.code=cl_?(v.ac?taCode(T909.chA,K(p.acc)):taCode(T909.chN,K(p.acc))):taCode(T909.ohcr,K(p.acc));v.tau=hatTau(p,cl_);},
 run(v,p,S,ts){const x=pcm(v,cl_?PCM.ch:PCM.oh,31570,cl_?8192:24576);if(v.end){v.dead=true;return 0;}const e=ts<.002?1:Math.exp(-(ts-.002)/v.tau);
  return v.hp.hp(x,723)*e*hatGain(v.code)*K(p[id+'l'])*1.3;}};}
for(const id of ['cr','rd']){P[id]={init(v,p){v.pi=0;v.code=taCode(T909.ohcr,K(p.acc));const per=(id==='cr'?35.6-17*K(p.crt):35.6-17.8*K(p.rdt))*1e-6;v.clk=1/per;},
 run(v,p,S,ts){const x=pcm(v,id==='cr'?PCM.cr:PCM.rd,v.clk,32768);if(v.end){v.dead=true;return 0;}const step=v.pi>>9;const e=Math.pow(Math.max(0,(63-step)/63),1.05);/* 512표본마다 한 단계, 64단계 */
  return x*e*Math.pow(10,6.7*(dac(v.code)-3.5)/20)*K(p[id+'l'])*1.2;}};}
/* 패드 배치(역할 순서): 0 BD, 2 SD, 3 RS, 4 HC, 5 CH, 6 OH, 7 RIDE, 8 LT, 9 MT, 10 HT, 11 CRASH. 나머지는 909에 없는 소리라 비워 둔다 */
const pads=new Array(16).fill(null);[[0,'bd'],[2,'sd'],[3,'rs'],[4,'hc'],[5,'ch'],[6,'oh'],[7,'rd'],[8,'lt'],[9,'mt'],[10,'ht'],[11,'cr']].forEach(([i,k])=>pads[i]=P[k]);
dkRegister('tr909',{pads,gain:.62});})();

/* ---------------- tape synths: string (tst) ----------------
   기준: OP-1 설명서 "physical modeling of a string instrument"(초판 "waveguide string model"), 노브 tension, decay, detune, impulse.
     op-101 청취 분석: 잡음 폭발로 고리 지연선을 울리고 지날 때마다 저역 통과로 깎는 Karplus-Strong.
     tension: 고리 저역 통과의 세기. 낮으면 길고 밝고 지글거림, 높으면 짧고 먹먹함. decay: 처음 잡음 폭발의 길이(짧으면 뜯기, 길면 활·입김).
     detune: 실제로는 줄의 두 지점을 읽어 더하는 위상 차. 최대(반 주기)면 기본음이 지워져 한 옥타브 위처럼. impulse: 잡음 색(분홍 쪽 → 흰 쪽, 손가락 → 손톱).
     음마다 레벨이 조금씩 무작위
   - 지연선 길이 = 주기 - 고리 필터의 위상 지연(1극 저역 통과, 32표본마다 다시 계산) → 음정이 맞는다. 선형 보간 읽기, 피치 벤드·글라이드 따라감
   - 고리: y ← g·LP(y) + 들뜸. LP 계수 b = 1 - 0.85·tension, 손실 g는 T60 = 6·2^(-3.3·tension)초가 되게 주파수마다 계산
   - 들뜸: 잡음 × 직선 감쇠(길이 2ms·2^(8·decay), 2ms–0.5s), 1극 저역 통과 400Hz·2^(5.6·impulse)로 색. 길이에 따라 크기 정규화
   - 출력 = (탭1 + 탭2)/2, 탭2는 detune × 반 주기 앞
   - 근사: 손실·필터 수치, 들뜸 길이 범위와 정규화, 음별 무작위 폭(±20%) */
function tstI(v,p){const f=mtof(v.n+(p.tune||0));const L=1<<Math.ceil(Math.log2(SR/f*2.2+16));v.L=L;v.b=new Float32Array(L);v.w=0;v.lp=0;v.cc=0;v.N=SR/f;v.gl=.999;v.bc=.5;
 v.t=0;v.ex=.002*Math.pow(2,(p.sdc??.2)*8);v.xl=0;v.rl=.8+.4*Math.random();v.rs=(Math.random()*4294967295)|0;}
function tstRd(v,dl){let r=v.w-dl;while(r<0)r+=v.L;const i=r|0,f=r-i,M=v.L-1;return v.b[i&M]+(v.b[(i+1)&M]-v.b[i&M])*f;}
function tstR(v,p,k,S){const e=tpA(v,k);if(e<0)return 0;const nt=tpN(v,p,k,S);
 if(v.cc--<=0){v.cc=31;const f=mtof(nt),tn=p.stn??.4;const b=1-.85*tn,w=2*Math.PI*f*ISR,a=1-b;
  const pd=Math.atan2(a*Math.sin(w),1-a*Math.cos(w))/w;/* 1극 저역 통과 y += b(x - y)의 위상 지연(표본) */
  v.N=cl(SR/f-pd,2,v.L-4);v.bc=b;const T60=6*Math.pow(2,-3.3*tn);const Hm=b/Math.hypot(1-a*Math.cos(w),a*Math.sin(w));v.gl=Math.min(.99999,Math.pow(10,-3/(T60*f))/Hm);
  v.xa=1-Math.exp(-2*Math.PI*Math.min(SR*.45,400*Math.pow(2,(p.sim??.6)*5.6))*ISR);}
 v.t+=ISR;let x=0;if(v.t<v.ex){const n=tpRnd(v);v.xl+=(n-v.xl)*v.xa;x=v.xl*(1-v.t/v.ex)/Math.sqrt(1+v.ex*200)*(.6+.8*Math.sqrt(v.xa));}
 const y=tstRd(v,v.N);v.lp+=(y-v.lp)*v.bc;v.b[v.w]=v.lp*v.gl+x;v.w=(v.w+1)&(v.L-1);
 const dt=p.sdt||0;const o=dt>0?(y+tstRd(v,v.N*(1-.5*dt)))*.5:y;
 const out=tpDC(v,o)*e*v.rl*tpVel(v)*1.1;
 /* 줄이 다 울리고 나면(-90dB 아래) 보이스를 지운다 */const ao=Math.abs(out);v.pk=ao>(v.pk||0)?ao:(v.pk||0)*.9997;if(v.t>v.ex+.05&&v.pk<3e-5)v.dead=true;
 return out;}
Object.assign(ENG,{tst:[tstI,tstR]});POLY.tst=10;

/* ---------------- tape synths: vocoder (tvc) ----------------
   기준: OP-1 field 설명서, 노브 waveform, formant, bands, mix. 마이크·라인 입력을 모듈레이터로, 건반으로 치는 내장 발진기를 캐리어로 쓴다.
     채널 보코더 구조는 Dudley(1939) 이후의 표준형(분석 필터 뱅크 → 엔벨로프 추종 → 합성 필터 뱅크의 VCA), 무성음은 잡음으로 바꾼다
   - 캐리어(보이스): waveform 노브의 사인 → 삼각 → 톱니 → 사각 → 좁은 펄스(공용 tpMw) 세 개를 ±7센트로 벌려 겹침. 진폭 ADSR
   - 분석: 입력을 대역 통과 2차 × 2단(4차)으로 나눈다. 대역 수 8–32(bands), 100Hz–8kHz 로그 간격, 이웃 대역과 -3dB 근처에서 만나도록 Q
   - 엔벨로프 추종: 정류 후 어택 2ms, 릴리스(release, 기본 25ms) 1극
   - 합성: 캐리어를 같은 구조의 필터 뱅크(formant 노브로 중심 주파수를 ±1옥타브 옮김)에 통과시켜 대역별 엔벨로프를 곱한다.
     짝수 대역은 왼쪽, 홀수 대역은 오른쪽으로 조금 치우침
   - 무성음: 입력의 4kHz 위 에너지 비율로 무성음을 판정해 그만큼 흰 잡음을 캐리어에 섞고(건반을 누르고 있을 때만), 입력의 고역을 직접 조금 흘린다(sibilance)
   - mix: 입력 원음을 섞는 양
   - 입력이 연결되지 않았을 때(마이크 권한 없음, 오프라인 검사): 내장 모음 모듈레이터(120Hz 펄스열 → 포먼트 셋, 아·에·이·오·우를 천천히 돎)를 대신 쓴다.
     실기 동작이 아니라 소리가 끊기지 않게 하려는 이 앱의 보충
   - 근사: OP-1 field 보코더의 대역 수·범위·추종 시간(공개되지 않음), 무성음 판정 방식, 좌우 배치 */
class TvcBP{constructor(){this.b0=0;this.a1=0;this.a2=0;this.x1=0;this.x2=0;this.y1=0;this.y2=0;}
 set(f,q){const w=2*Math.PI*Math.min(f,SR*.45)/SR,al=Math.sin(w)/(2*q),a0=1+al;this.b0=al/a0;this.a1=-2*Math.cos(w)/a0;this.a2=(1-al)/a0;return this;}
 run(x){const y=this.b0*(x-this.x2)-this.a1*this.y1-this.a2*this.y2;this.x2=this.x1;this.x1=x;this.y2=this.y1;this.y1=y;return y;}}
const TVC_MAX=32;
/* 모음 포먼트(Hz): 아 에 이 오 우 (Peterson & Barney 1952 남성 평균에 가까운 값) */
const TVC_V=[[730,1090,2440],[530,1840,2480],[270,2290,3010],[570,840,2410],[300,870,2240]];
function tvcI(v){v.p=[Math.random(),Math.random(),Math.random()];}
function tvcR(v,p,k,S){const e=tpA(v,k);if(e<0)return 0;const nt=tpN(v,p,k,S);const f0=mtof(nt)*ISR,w=p.vwf??.5,P=v.p;let x=0;
 for(let j=0;j<3;j++){const d=f0*(j===0?1:j===1?1.00405:.99597);P[j]+=d;if(P[j]>=1)P[j]-=1;x+=tpMw(P[j],d,w);}
 return x*.4*e*tpVel(v);}
/* 대역 계수: 대역 수나 formant가 바뀔 때만 다시 계산 */
function tvcSet(S,N,fs){const V=S.tvc;V.N=N;V.fs=fs;const lo=100,hi=8000,r=Math.pow(hi/lo,1/(N-1)),q=1.15/(Math.sqrt(r)-1/Math.sqrt(r));const sh=Math.pow(2,fs);
 for(let j=0;j<N;j++){const f=lo*Math.pow(r,j);V.a1[j].set(f,q);V.a2[j].set(f,q);V.s1[j].set(f*sh,q);V.s2[j].set(f*sh,q);V.gn[j]=Math.sqrt(q)*.9;}}
function tvcPost(S,p,k,L,R,n){if(!S.tvc){const mk=()=>[...Array(TVC_MAX)].map(()=>new TvcBP());S.tvc={a1:mk(),a2:mk(),s1:mk(),s2:mk(),ev:new Float64Array(TVC_MAX),gn:new Float64Array(TVC_MAX),N:0,fs:9,
  hp:new TvcBP().set(6000,.7),hpE:0,allE:0,cE:0,rs:0x2545f491,
  im:{ph:0,t:0,fm:[new TvcBP(),new TvcBP(),new TvcBP()],cc:0,lp:0}};}
 const V=S.tvc,N=cl(p.vbn|0||20,8,TVC_MAX),fs=cl(p.vfo||0,-1,1);if(N!==V.N||fs!==V.fs)tvcSet(S,N,fs);
 const inp=S.inp,ig=p.vig??1,rel=1-Math.exp(-1/((p.vrl??25)*.001*SR)),att=1-Math.exp(-1/(.002*SR)),sib=p.vsb??.5,mx=p.vmx??.1;
 const fA=1-Math.exp(-1/(.005*SR)),fR=1-Math.exp(-1/(.06*SR));
 const ev=V.ev,A1=V.a1,A2=V.a2,S1=V.s1,S2=V.s2,G=V.gn;
 for(let i=0;i<n;i++){
  let m;if(inp)m=inp[i]*ig;else m=tvcInt(V.im);
  const c=L[i]*1.4142;/* 보이스 합(SynthP가 0.7071로 나눠 좌우에 넣음) */
  /* 무성음 판정 */
  const h=V.hp.run(m),ah=Math.abs(h),am=Math.abs(m);V.hpE+=(ah-V.hpE)*(ah>V.hpE?fA:fR);V.allE+=(am-V.allE)*(am>V.allE?fA:fR);
  const ac=Math.abs(c);V.cE+=(ac-V.cE)*(ac>V.cE?fA:fR);
  const uv=cl(V.hpE/(V.allE+1e-5)*2.5-.35,0,1);
  let s=V.rs;s^=s<<13;s^=s>>>17;s^=s<<5;V.rs=s;const nz=(s>>>0)/2147483648-1;
  const cx=c+nz*uv*sib*Math.min(1,V.cE*3)*.6;
  let l=0,r=0;
  for(let j=0;j<N;j++){const a=Math.abs(A2[j].run(A1[j].run(m)));ev[j]+=(a-ev[j])*(a>ev[j]?att:rel);
   const y=S2[j].run(S1[j].run(cx))*ev[j]*G[j];if(j&1){l+=y*.6;r+=y;}else{l+=y;r+=y*.6;}}
  const dry=m*mx+h*sib*.25;L[i]=l*4+dry;R[i]=r*4+dry;}}
/* 내장 모음 모듈레이터: 120Hz 톱니(1극 저역 통과로 성대음처럼) → 포먼트 셋 */
function tvcInt(M){M.t+=ISR;if(M.cc--<=0){M.cc=63;const u=(M.t*.35)%5,i=Math.floor(u),f=u-i,a=TVC_V[i],b=TVC_V[(i+1)%5];for(let j=0;j<3;j++)M.fm[j].set(a[j]+(b[j]-a[j])*f,8+j*2);}
 M.ph+=120*ISR;if(M.ph>=1)M.ph-=1;M.lp+=(2*M.ph-1-M.lp)*.15;const x=M.lp;const amp=.55+.45*sn(M.t*2.5);
 return(M.fm[0].run(x)+M.fm[1].run(x)*.7+M.fm[2].run(x)*.4)*amp*1.5;}
Object.assign(ENG,{tvc:[tvcI,tvcR]});POLY.tvc=8;HOOK.tvc={post:tvcPost};

/* ---------------- tape synths: voltage (tvl) ----------------
   기준: OP-1 설명서 "multi oscillator electric synthesis", 노브 이름은 초판 ampere modulation, induction w.shaper, phase filter, voltage detune,
     OP-1 field modulation, ground noise, phase filter, detune. 리뷰(MusicTech 2017): 노브가 일그러짐부터 음정까지 바꾼다.
     설명서에는 노브 이름만 있어 이름에 맞춰 "전기 회로처럼 떠도는 여러 발진기"로 설계했다(근사)
   - 발진기 셋: 톱니(기준), 펄스 0.45(+디튠), 한 옥타브 아래 삼각(-디튠). 모두 polyBLEP(삼각 제외)
   - detune(voltage detune): 고정 어긋남 +14, -9센트 × detune, 발진기마다 따로 떠도는 값(2 + 12·detune 센트),
     음 시작 때 전압이 처졌다가 회복하는 음정 처짐(-40센트 × detune, 80ms)
   - modulation(ampere modulation): 아래 삼각으로 톱니를 진폭 변조(1 + 1.5·m·삼각)하고 펄스 폭도 흔든다
   - ground noise(induction waveshaper): 전원 험(50Hz와 배음, 모든 보이스가 같은 위상)과 잡음을 바이어스로 더한 뒤 변압기처럼 비대칭 포화(tanh + 짝수 배음)
   - phase filter: 전역 통과 2단(컷오프의 절반)과 원음을 섞어 노치를 만든 뒤 2극 저역 통과(기본음 × 2^(7.5·filter)), 공진 고정
   - 근사: 해석 전체(실기 동작은 공개되지 않음), 발진기 구성, 험 주파수(50Hz), 포화 곡선, 필터 수치 */
function tvlI(v){v.p=[Math.random(),Math.random(),Math.random()];v.dr=new Float64Array(3);v.dt=new Float64Array(3);v.t=0;v.f=new VSVF();v.a1=0;v.a2=0;v.x1=0;v.x2=0;v.cc=0;v.g=.1;v.ac=0;v.rs=(Math.random()*4294967295)|0;v.r1=1;v.r2=1;}
function tvlR(v,p,k,S){const e=tpA(v,k);if(e<0)return 0;const nt=tpN(v,p,k,S);const dtn=p.vdt??.3,mo=p.vmo??.25,gn=p.vgn??.15;
 if(v.cc--<=0){v.cc=15;for(let j=0;j<3;j++){if(Math.random()<16*.8*ISR)v.dt[j]=Math.random()*2-1;v.dr[j]+=(v.dt[j]-v.dr[j])*.004;}
  const sag=-40*dtn*Math.exp(-v.t/.08),dc=2+12*dtn;v.r0=Math.pow(2,(sag+v.dr[0]*dc)/1200);v.r1=Math.pow(2,(sag+14*dtn+v.dr[1]*dc)/1200);v.r2=.5*Math.pow(2,(sag-9*dtn+v.dr[2]*dc)/1200);
  const fc=cl(mtof(nt)*Math.pow(2,(p.vpf??.55)*7.5),30,SR*.45);v.g=Math.tan(Math.PI*fc*ISR);const t=Math.tan(Math.PI*fc*.5*ISR);v.ac=(t-1)/(t+1);}
 v.t+=ISR;const f0=mtof(nt)*ISR,d0=f0*v.r0,d1=f0*v.r1,d2=f0*v.r2,P=v.p;
 P[0]+=d0;if(P[0]>=1)P[0]-=1;P[1]+=d1;if(P[1]>=1)P[1]-=1;P[2]+=d2;if(P[2]>=1)P[2]-=1;
 const tr=1-4*Math.abs(P[2]-.5),sw=2*P[0]-1-blep(P[0],d0),pl=sqB(P[1],d1,cl(.45+mo*.25*tr,.1,.9));
 let x=sw*(1+mo*1.5*tr)*.45+pl*.32+tr*.35*(1-mo*.5);
 if(gn>0){const h=S.tvlH||0;x+=gn*(h*.5+tpRnd(v)*.08);const d=1+gn*4;x=th(x*d)/Math.sqrt(d);x+=.18*gn*x*x;}
 /* 위상 필터: 1차 전역 통과 2단 + 원음 → 노치, 그 뒤 2극 저역 통과 */
 const y1=v.ac*x+v.x1-v.ac*v.a1;v.x1=x;v.a1=y1;const y2=v.ac*y1+v.x2-v.ac*v.a2;v.x2=y1;v.a2=y2;
 const y=v.f.run((x+y2)*.5,v.g,1.2);
 return tpDC(v,y)*e*tpVel(v)*.5;}
/* 전원 험: 모든 보이스가 같은 위상(50Hz 사인 + 100Hz 사인 + 50Hz 사각 버즈) */
function tvlLfo(S){S.tvlP=((S.tvlP||0)+50*ISR)%1;const q=S.tvlP;S.tvlH=sn(q)+.5*sn(2*q+.1)+.35*(q<.5?1:-1)*.5;}
Object.assign(ENG,{tvl:[tvlI,tvlR]});POLY.tvl=8;HOOK.tvl={lfo:tvlLfo};

/* ---------------- Hammond B-3 + Leslie 122 (tw) ----------------
   기준: Hammond B-3/C-3 서비스 매뉴얼의 톤휠 발전기 설명(동기 모터 1200rpm, 기어비 12종, 톤휠 91개와 이빨 수), 드로바 배열과 폴드백 규칙,
   타악(퍼커션) 회로 설명(1' 버스바를 빌려 쓰고, 모든 건반을 떼야 다시 충전되는 싱글 트리거), 스캐너 비브라토(지연선 + 회전 정전 스캐너 412rpm = 6.87Hz),
   Leslie 122 사양(혼·드럼 두 로터, 800Hz 크로스오버, 코랄/트레몰로 속도와 가감속)
   - 톤휠: 모터 20회/초 × 기어비(C 85/104, C# 71/82, D 67/73, D# 105/108, E 103/100, F 84/77, F# 74/64, G 98/80, G# 96/74, A 88/64, A# 67/46, B 108/70)
     × 이빨 수(1–12번 2개, 옥타브마다 2배, 73–84번 128개, 85–91번은 F–B 축의 192개). 평균율이 아니라 기어비 그대로라 음마다 몇 센트씩 어긋난다
   - 톤휠은 발전기에 하나씩이고 모든 건반이 같은 휠을 나눠 쓴다(위상 고정). 같은 휠을 두 건반이 쓰면 더해지지 않고 같은 위상으로 겹친다
   - 드로바 16' 5⅓' 8' 4' 2⅔' 2' 1⅗' 1⅓' 1', 한 칸 3dB. 91번을 넘는 휠은 한 옥타브 아래로 접는다(폴드백)
   - 키 클릭: 건반마다 접점 9개가 조금씩 다른 시각에 닫히고 튄다(바운스). 휠 사인파가 임의 위상에서 켜져서 생기는 소리 그대로
   - 퍼커션: 2nd(4' 휠) 또는 3rd(2⅔' 휠), 빠름/느림, 보통/작게. 켜면 1' 드로바는 소리가 나지 않는다. 보통 볼륨이면 드로바 전체가 약 3dB 줄어든다
     싱글 트리거: 모든 건반을 뗀 뒤 누른 첫 음에만 걸리고, 레가토로 이어 친 음은 남은 엔벨로프만 받는다
   - 누설: 누른 휠과 같은 축(48 차이)과 옥타브 이웃 휠이 -50dB 안팎으로 섞인다
   - 스캐너 비브라토: V1·V2·V3는 지연선의 앞부분/중간/전체를 훑는다, C1–C3는 원음과 1:1로 섞는다
   - Leslie 122: 앰프(진공관) 포화 → 800Hz 크로스오버 → 혼(위)과 드럼(아래)이 각각 회전. 혼은 도플러(지연 변조)와 방향성(진폭과 고역), 드럼은 진폭 변조, 마이크 2개(좌우 90°)
     속도: 혼 코랄 0.8Hz/트레몰로 6.7Hz, 드럼 0.67Hz/5.7Hz. 가속은 혼이 빠르고(약 1초) 드럼이 느리다(약 5초). 정지(브레이크)도 있다
   근사: 퍼커션 감쇠 시간(빠름 T60 1초, 느림 4초), 스캐너 지연 폭(V3 약 1.1ms 피크-피크)과 모양, 누설의 크기와 짝, 혼·드럼 반지름과 방향성,
   로터 가감속 시간 상수, 휠 파형의 작은 3배음 */
const TWR=[85/104,71/82,67/73,105/108,103/100,84/77,74/64,98/80,96/74,88/64,67/46,108/70];
const TWF=new Float64Array(92);for(let w=1;w<=91;w++){const k=w-1;if(w<=84)TWF[w]=20*TWR[k%12]*2*Math.pow(2,Math.floor(k/12));else TWF[w]=20*TWR[w-84+4]*192;}
const TWOFF=[-12,7,0,12,19,24,28,31,36];
function twWheel(key,j){let w=13+key+TWOFF[j];while(w>91)w-=12;return w<1?1:w;}
function twH(S){if(!S.twH){const H=S.twH={ph:new Float64Array(92),G:new Float64Array(92),GP:new Float64Array(92),lk:new Float64Array(92),pe:0,ped:0,out:new Float32Array(128),i:-1,
  vb:new Float32Array(256),vw:0,vph:0,hA:0,dA:0,hS:0,dS:0,dl:new Float32Array(2048),dw:0,x1:new BQ2(),x2:new BQ2(),y1:new BQ2(),y2:new BQ2(),hl:0,hr:0,dlr:0,dll:0,ox:0,oy:0,ox2:0,oy2:0};
  for(let w=1;w<=91;w++){H.ph[w]=Math.random();H.lk[w]=Math.pow(10,(-48-Math.random()*14)/20);}
  H.x1.lp(800,.7071,SR);H.x2.lp(800,.7071,SR);/* 크로스오버(2차 두 번 = 4차 링크위츠-라일리) */
  H.y1.lp(800,.7071,SR);H.y2.lp(800,.7071,SR);}return S.twH;}
function twI(v,p,S){const H=twH(S);v.S=S;let key=v.n-36;while(key<0)key+=12;while(key>60)key-=12;v.key=key;v.w=TWOFF.map((_,j)=>twWheel(key,j));v.c=new Uint8Array(9);v.tm=new Int32Array(9);v.bn=new Uint8Array(9);
 /* 접점 9개: 닫히는 시각은 0–(0.5+3·click)ms 사이, 닫힌 뒤 1–3번 튄다 */
 const spread=(.5+3*(p.click??.5))*.001*SR;for(let j=0;j<9;j++){v.tm[j]=Math.round(Math.random()*spread);v.bn[j]=1+Math.floor(Math.random()*3*(p.click??.5));}
 v.on=true;v.done=false;
 /* 싱글 트리거 퍼커션: 다른 건반이 하나도 눌려 있지 않을 때만 */
 if(!S.vs.some(x=>!x.rel&&!x.dead&&x!==v))H.pe=1;}
function twRel(v,p){v.on=false;const spread=(.5+3*(p.click??.5))*.001*SR;for(let j=0;j<9;j++){v.tm[j]=Math.round(Math.random()*spread);v.bn[j]=Math.floor(Math.random()*2*(p.click??.5));}}
/* 드로바 레벨: 8 = 0dB, 한 칸 -3dB, 0 = 끔 */
function twLv(p,j){const d=p['b'+(j+1)]|0;return d<=0?0:Math.pow(10,(d-8)*3/20);}
function twR(v,p,k,S){const H=S.twH;if(!H)return 0;let busy=false;
 for(let j=0;j<9;j++){if(v.tm[j]>0){v.tm[j]--;busy=true;continue;}
  const want=v.on?1:0;if(v.c[j]!==want||v.bn[j]>0){let nv=want;if(v.bn[j]>0){/* 바운스: 잠깐 반대 상태로 */nv=v.c[j]===want?1-want:want;v.bn[j]--;v.tm[j]=Math.round((.05+Math.random()*.25)*.001*SR);busy=true;}
   if(nv!==v.c[j]){const d=nv-v.c[j];v.c[j]=nv;const w=v.w[j];
    if(j===8&&k.twPerc){H.GP[v.w[k.twPj]]+=d;}else H.G[w]+=d*k.twL[j];}}}
 if(!v.on&&!busy&&v.c.every(x=>x===0)){v.dead=true;}return 0;}
Object.assign(ENG,{tw:[twI,twR,twRel,null]});POLY.tw=24;
HOOK.tw={prep(S,p,k,n){const H=twH(S);H.i=-1;
  /* 드로바 레벨과 퍼커션 상태. 블록마다 휠 이득을 지금 접점 상태로 다시 쌓는다(드로바를 움직여도 바로 맞는다) */
  k.twL=k.twL||new Float64Array(9);const pc=p.perc|0;k.twPerc=pc>0;k.twPj=pc===2?4:3;/* 2nd = 4' 휠, 3rd = 2⅔' 휠 */
  const drop=pc>0&&!(p.pvol|0)?Math.pow(10,-3/20):1;for(let j=0;j<9;j++)k.twL[j]=(j===8&&pc>0)?0:twLv(p,j)*drop;
  H.G.fill(0);H.GP.fill(0);for(const v of S.vs){if(!v.c||v.dead)continue;for(let j=0;j<9;j++)if(v.c[j]){if(j===8&&pc>0)H.GP[v.w[k.twPj]]+=1;else H.G[v.w[j]]+=k.twL[j];}}
  /* 누설: 누른 휠과 같은 축(48 차이), 옥타브 이웃(12 차이) */
  const lk=p.leak??.3;k.twLk=lk;
  k.twPd=Math.exp(-6.91/(((p.pdec|0)?4:1)*SR));k.twPv=(p.pvol|0)?.5:1;
  /* 레슬리 목표 속도 */const sp=p.lsp??1;k.twHs=[0,.8,6.7][sp];k.twDs=[0,.67,5.7][sp];
  const up=H.hS<k.twHs;k.twHa=1-Math.exp(-n/((up?.3:.55)*SR));const upd=H.dS<k.twDs;k.twDa=1-Math.exp(-n/((upd?1.6:1.9)*SR));},
 lfo(S,p,k){const H=S.twH;if(!H)return;H.i++;let s=0,sp=0;const G=H.G,GP=H.GP,ph=H.ph,lk=k.twLk;
  for(let w=1;w<=91;w++){let x=ph[w]+TWF[w]*ISR;if(x>=1)x-=1;ph[w]=x;let g=G[w];
   if(lk>0){const a=(w>48?G[w-48]:0)+(w+48<=91?G[w+48]:0)+.5*((w>12?G[w-12]:0)+(w+12<=91?G[w+12]:0));g+=a*lk*H.lk[w];}
   const gp=GP[w];if(g===0&&gp===0)continue;const y=sn(x)+(w<44?.03:.012)*sn(3*x);s+=y*g;sp+=y*gp;}
  H.pe*=k.twPd;H.out[H.i]=s*.09+sp*H.pe*k.twPv*.18;},
 post(S,p,k,L,R,n){const H=S.twH;if(!H)return;const vc=p.vc|0;const dep=[0,.35,.6,1.1,.35,.6,1.1][vc]*.001*SR,cho=vc>=4;const drv=1+(p.drv??.3)*6,ex=p.expr??1;
  const les=(p.lsl??1)>0;
  for(let i=0;i<n;i++){let x=H.out[i];
   /* 스캐너 비브라토: 6.87Hz, 지연선 위를 삼각에 가깝게 훑는다 */
   if(vc>0){H.vb[H.vw]=x;H.vph+=6.87*ISR;if(H.vph>=1)H.vph-=1;const tri=1-2*Math.abs(2*H.vph-1);const d=1+dep*(.5+.5*Math.sin(Math.PI*(tri-.5)));let r=H.vw-d;if(r<0)r+=256;const i0=r|0,fr=r-i0;
    const y=H.vb[i0&255]+(H.vb[(i0+1)&255]-H.vb[i0&255])*fr;H.vw=(H.vw+1)&255;x=cho?(x+y)*.5:y;}
   x*=ex;
   if(!les){const o=Math.tanh(x*drv)/Math.sqrt(drv)*.7071;L[i]=o;R[i]=o;continue;}
   /* Leslie 122: 진공관 앰프 포화 → 크로스오버 */
   x=Math.tanh(x*drv)/Math.sqrt(drv);const lo=H.x2.run(H.x1.run(x)),hi=x-lo;
   /* 로터 속도(가감속) */
   H.hS+=(k.twHs-H.hS)*k.twHa/128;H.dS+=(k.twDs-H.dS)*k.twDa/128;H.hA+=H.hS*ISR;if(H.hA>=1)H.hA-=1;H.dA+=H.dS*ISR;if(H.dA>=1)H.dA-=1;
   /* 혼: 반지름 약 0.15m → 지연 변조 ±0.44ms, 마이크 좌우 90° 떨어짐. 방향성: 앞을 볼 때 크고 밝다 */
   H.dl[H.dw]=hi;const hA=H.hA*6.2832;let ol=0,or=0;
   for(const m of [0,1]){const th=hA+(m?Math.PI/2:0);const c=Math.cos(th);const dly=(.0006+.00044*(1-c))*SR;let r=H.dw-dly;if(r<0)r+=2048;const i0=r|0,fr=r-i0;
    let y=H.dl[i0&2047]+(H.dl[(i0+1)&2047]-H.dl[i0&2047])*fr;const g=.35+.65*(.5+.5*c);
    /* 뒤를 볼 때 고역이 더 줄어든다 */if(m){H.hr+=(y-H.hr)*(.25+.7*(.5+.5*c));y=H.hr;}else{H.hl+=(y-H.hl)*(.25+.7*(.5+.5*c));y=H.hl;}
    if(m)or+=y*g;else ol+=y*g;}
   H.dw=(H.dw+1)&2047;
   /* 드럼: 진폭 변조가 깊다(배플 회전). 드럼의 작은 도플러는 생략 */
   const dA=H.dA*6.2832;const dlL=.5+.5*Math.cos(dA),dlR=.5+.5*Math.cos(dA+Math.PI/2);ol+=lo*(.45+.55*dlL);or+=lo*(.45+.55*dlR);
   L[i]=ol*.75;R[i]=or*.75;}}};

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

/* ---------------- Vital 스타일 (vtl) ----------------
   기준: Vital 사용 설명서(Matt Tytel, vital.audio) "Oscillators", "Filters", "Envelopes/LFOs" 장과 공개 소스(GPLv3) 구조
   - 발진기마다 FRAME(웨이브테이블 위치), SPECTRAL MORPH, WAVE MORPH(DISTORTION), 유니슨(VOICES, DETUNE, STACK STYLE), LEVEL, 목적지(필터 1, 필터 2, 둘 다, 직접)
   - 스펙트럴 모프: 프레임을 주파수 영역(배음 진폭·위상)으로 바꿔 고친 뒤 다시 파형으로. Vocode, Formant Scale, Harmonic Stretch, Smear, Random Amplitudes,
     Low Pass, High Pass, Phase Disperse, Shepard Tone, Spectral Time Skew. 소리마다 블록(128표본)마다 다시 만들고 앞 블록과 겹쳐 잇는다
   - 다시 만들 때 나이퀴스트를 넘는 배음을 버려 대역을 제한한다(실기도 같은 방식)
   - 웨이브 모프(시간 영역): Sync, Formant(창 씌운 싱크), Quantize, Bend, Squeeze, Pulse Width, FM ← 다른 발진기, RM ← 다른 발진기
   - 스택 스타일: Normal, Center Drop 12·24, Octave, 2x Octave, Power Chord, 2x Power Chord, Major, Minor, Harmonic, Odd Harmonic
   - 필터 2개: 모델 Analog, Dirty, Ladder, Digital, Diode, Formant, Comb, Phaser. BLEND = LP → BP → HP 연속, 필터 1 → 필터 2 직렬 스위치
   근사
   - 프레임은 256표본(배음 128개까지, 실기 2048표본), 원래 공장 웨이브테이블 대신 앱 표 18종, 스펙트럴 모프의 정확한 곡선, Inharmonic Stretch 없음
   - 유니슨 최대 16이지만 프레임 하나를 같이 읽어 보이스마다 다른 프레임(FRAME SPREAD)은 없음, 스택에서 가장 높은 보이스 기준으로 배음 상한을 정함
   - 필터 회로(공용 SVF·래더·다이오드·콤·포먼트·페이저), 변조 행렬 대신 고정 목적지, 스테레오 옆 성분 필터는 1극 근사 */
const VTSP=[],VTRE=new Float64Array(256),VTIM=new Float64Array(256),VTC={r:0,i:0};
const VTRN=(()=>{const r=rng(9173),a=new Float32Array(129);for(let i=0;i<129;i++)a[i]=r();return a;})();
/* 표 t의 프레임 16개를 배음 1–128의 복소 진폭으로(256점 역변환에 맞춘 크기) */
function vtSpec(t){t=cl(t|0,0,17);if(VTSP[t])return VTSP[t];const T=wtcT(t)[0];const re=new Float64Array(1024),im=new Float64Array(1024);const R=new Float32Array(16*129),I=new Float32Array(16*129);
 for(let f=0;f<16;f++){for(let i=0;i<1024;i++){re[i]=T[f*1025+i];im[i]=0;}fft(re,im,false);for(let h=1;h<=128;h++){R[f*129+h]=re[h]*.25;I[f*129+h]=im[h]*.25;}}
 return VTSP[t]={R,I};}
/* 프레임 보간된 배음 x(소수 가능)를 VTC에 */
function vtAt(S,o0,o1,u,x){if(x<1||x>128){VTC.r=0;VTC.i=0;return;}const j=x|0,f=x-j,j2=j<128?j+1:j;const R=S.R,I=S.I;
 const a=R[o0+j]+(R[o1+j]-R[o0+j])*u,b=I[o0+j]+(I[o1+j]-I[o0+j])*u;if(f===0){VTC.r=a;VTC.i=b;return;}
 const c=R[o0+j2]+(R[o1+j2]-R[o0+j2])*u,d=I[o0+j2]+(I[o1+j2]-I[o0+j2])*u;VTC.r=a+(c-a)*f;VTC.i=b+(d-b)*f;}
/* 스펙트럴 모프를 적용해 새 프레임을 O.cur에 만든다(앞 프레임은 O.prev로) */
function vtGen(O,t,pos,sm,a,H){const S=vtSpec(t),re=VTRE,im=VTIM;re.fill(0);im.fill(0);H=Math.max(1,Math.min(127,H|0));
 const fp=cl(pos,0,1)*15,f0=Math.min(14,fp|0),u=fp-f0,o0=f0*129,o1=o0+129;
 switch(sm){
 case 1:{const s=Math.pow(2,2*a);for(let h=1;h<=H;h++){vtAt(S,o0,o1,u,h);const r0=VTC.r,i0=VTC.i,m0=Math.hypot(r0,i0);vtAt(S,o0,o1,u,h/s);const m1=Math.hypot(VTC.r,VTC.i);
   if(m0>1e-6){re[h]=r0*m1/m0;im[h]=i0*m1/m0;}else{re[h]=0;im[h]=-m1;}}break;}/* vocode: 배음 자리는 두고 포먼트(진폭 윤곽)만 올림 */
 case 2:{const s=Math.pow(2,-2*a);for(let h=1;h<=H;h++){vtAt(S,o0,o1,u,h/s);re[h]=VTC.r;im[h]=VTC.i;}break;}/* formant scale: 스펙트럼 전체를 늘임 */
 case 3:{const e=1+a*.6;for(let h=1;h<=128;h++){const d=Math.round(Math.pow(h,e));if(d>H)break;vtAt(S,o0,o1,u,h);re[d]+=VTC.r;im[d]+=VTC.i;}break;}/* harmonic stretch */
 case 4:{let acc=0;for(let h=1;h<=H;h++){vtAt(S,o0,o1,u,h);const m=Math.hypot(VTC.r,VTC.i);acc=acc*a+m*(1-a);const g=m>1e-6?acc/m:0;re[h]=VTC.r*g;im[h]=VTC.i*g;if(m<=1e-6)im[h]=-acc;}break;}/* smear */
 case 5:{for(let h=1;h<=H;h++){vtAt(S,o0,o1,u,h);const g=1-a+a*2*VTRN[h];re[h]=VTC.r*g;im[h]=VTC.i*g;}break;}
 case 6:{const c=1+(1-a)*(1-a)*127;for(let h=1;h<=H;h++){const g=h<=c?1:Math.max(0,1-(h-c));if(g<=0)break;vtAt(S,o0,o1,u,h);re[h]=VTC.r*g;im[h]=VTC.i*g;}break;}
 case 7:{const c=a*a*128;for(let h=1;h<=H;h++){const g=h>=c?1:Math.max(0,1-(c-h));if(g>0){vtAt(S,o0,o1,u,h);re[h]=VTC.r*g;im[h]=VTC.i*g;}}break;}
 case 8:{for(let h=1;h<=H;h++){vtAt(S,o0,o1,u,h);const th_=a*Math.PI*h*h/16,c=Math.cos(th_),s=Math.sin(th_);re[h]=VTC.r*c-VTC.i*s;im[h]=VTC.r*s+VTC.i*c;}break;}/* phase disperse */
 case 9:{for(let h=1;h<=H;h++){vtAt(S,o0,o1,u,h);let r=VTC.r*(1-a),i=VTC.i*(1-a);if(!(h&1)){vtAt(S,o0,o1,u,h>>1);r+=VTC.r*a;i+=VTC.i*a;}re[h]=r;im[h]=i;}break;}/* shepard: 한 옥타브 위 프레임을 섞음 */
 case 10:{for(let h=1;h<=H;h++){const q=cl(pos+a*(h-1)/127,0,1)*15,g0=Math.min(14,q|0);vtAt(S,g0*129,g0*129+129,q-g0,h);re[h]=VTC.r;im[h]=VTC.i;}break;}/* spectral time skew */
 default:{for(let h=1;h<=H;h++){vtAt(S,o0,o1,u,h);re[h]=VTC.r;im[h]=VTC.i;}}}
 for(let h=1;h<=H;h++){re[256-h]=re[h];im[256-h]=-im[h];}fft(re,im,true);
 const tmp=O.prev;O.prev=O.cur;O.cur=tmp;const B=O.cur;for(let i=0;i<256;i++)B[i]=re[i];B[256]=re[0];O.xc=0;}
function vtRd(B,ph){ph-=Math.floor(ph);const x=ph*256,i=x|0;return B[i]+(B[i+1]-B[i])*(x-i);}
function vtMul(m,a){return m===1||m===2?1+a*7:m===4||m===5?1+a*3:m===6?1/(1-a*.97):m===7?1+a*4:1;}
/* 웨이브 모프(시간 영역). -1이면 무음 */
function vtPh(m,a,ph){switch(m){
 case 1:case 2:{const q=ph*(1+a*7);return q-Math.floor(q);}
 case 3:{const N=Math.pow(2,2+(1-a)*6);return Math.floor(ph*N)/N;}
 case 4:return Math.pow(ph,1+3*a);
 case 5:{const x=2*ph-1;return .5+.5*(x<0?-1:1)*Math.pow(x<0?-x:x,1/(1+3*a));}
 case 6:{const q=ph/(1-a*.97);return q>=1?-1:q;}
 default:return ph;}}
function vtOsc(O,n,f,m,a,o,R,G,Pn,Q){const d=f*ISR,P=O.P,c=O.xc<1?O.xc:1,B=O.cur,A=O.prev;let M=0,Sd=0;
 for(let j=0;j<n;j++){let ph=P[j]+d*R[j];if(ph>=1)ph-=Math.floor(ph);P[j]=ph;let q=m===7?ph+a*1.5*o:m>0&&m<7?vtPh(m,a,ph):ph;let y=0;
  if(q>=0){y=c<1?vtRd(A,q)+(vtRd(B,q)-vtRd(A,q))*c:vtRd(B,q);if(m===2)y*=.5-.5*Math.cos(2*Math.PI*ph);else if(m===8)y*=1-a+a*o;}
  y*=G[j];M+=y;Sd+=y*Pn[j];}
 if(O.xc<1)O.xc+=1/128;Q.s=Sd;return M;}
function vtO(p){return{P:wtcU(16,null),cur:new Float32Array(257),prev:new Float32Array(257),xc:1,out:0,k0:-1,k1:0,k2:0,k3:0,k4:0};}
/* 바뀐 것이 있을 때만 프레임을 다시 만든다(위치·양은 1e-4 단위) */
function vtUpd(O,t,pos,sm,a,H){const h=H<1?0:Math.min(127,H|0),q=Math.round(pos*1e4),r=Math.round(a*1e4);if(O.k0===t&&O.k1===q&&O.k2===sm&&O.k3===r&&O.k4===h)return;
 O.k0=t;O.k1=q;O.k2=sm;O.k3=r;O.k4=h;if(h<1){const tmp=O.prev;O.prev=O.cur;O.cur=tmp;O.cur.fill(0);O.xc=0;return;}vtGen(O,t,pos,sm,a,h);}
/* 필터 모델 → 공용 필터 모드: [12dB, 24dB], 포화 */
const VTFM=[[1,2,.3],[1,2,1.6],[8,8,.4],[1,2,0],[15,15,.6],[11,11,0],[9,10,0],[12,12,0]];
function vtF(F,x,md,st,fc,r,b,drv){const M=VTFM[md]||VTFM[0];const m=st?M[1]:M[0];const bb=m===11?b:m===7?4:b;return F.run(x,m,fc,r,bb,M[2]+drv*4);}
function vtI(v,p,S){v.S=S;v.A=vtO(p);v.B=vtO(p);v.Q={s:0};v.F1=new WtcF();v.F2=new WtcF();v.sl=0;v.nz=0;v.t=0;v.e1=new WEnv();v.e2=new WEnv();v.e1.on(1);v.e2.on(1);}
function vtRT(v){v.e1.on(0);v.e2.on(0);}
function vtRel(v){v.e1.off();v.e2.off();}
function vtR(v,p,k,S){glide(v,p,k);
 const ae=v.e1.tick(k.vtE1);if(v.e1.st===0){v.dead=true;return 0;}const e2=v.e2.tick(k.vtE2);
 const L1=S.lfo,L2=S.vtl2;const nb=v.cn+(p.tune||0)+S.bend+L1*(p.vib||0)*2;
 const fa=mtof(nb+(p.oca||0)),fb=mtof(nb+(p.ocb||0));
 const ma=p.wma|0,mb=p.wmb|0,aa=cl(p.wwa||0,0,1),ab=cl(p.wwb||0,0,1);
 /* 블록마다 프레임을 다시 만든다(위치·모프 양·배음 상한이 바뀌었을 때만) */
 if((v.t++&127)===0){
  const sa=cl((p.saa||0)+L2*(p.l2s||0),0,1),sb=cl((p.sab||0)+L2*(p.l2s||0),0,1);
  const pa=(p.pa??.4)+e2*(p.pea||0)+L1*(p.lpa||0),pb=(p.pb??.5)+e2*(p.peb||0)+L1*(p.lpb||0);
  const Ha=.5*SR/(fa*k.vtXa*vtMul(ma,aa)),Hb=.5*SR/(fb*k.vtXb*vtMul(mb,ab));
  if((p.lva??.7)>0||mb===7||mb===8)vtUpd(v.A,p.wa|0,pa,p.sma|0,sa,Ha);
  if((p.lvb||0)>0||ma===7||ma===8)vtUpd(v.B,p.wb|0,pb,p.smb|0,sb,Hb);}
 const Q=v.Q;let xa=0,xb=0,sa_=0,sb_=0;
 if((p.lva??.7)>0||mb===7||mb===8){v.A.out=vtOsc(v.A,k.vtNa,fa,ma,aa,v.B.out,k.vtRa,k.vtGa,k.vtPa,Q);xa=v.A.out*(p.lva??.7);sa_=Q.s*(p.lva??.7);}
 if((p.lvb||0)>0||ma===7||ma===8){v.B.out=vtOsc(v.B,k.vtNb,fb,mb,ab,v.A.out,k.vtRb,k.vtGb,k.vtPb,Q);xb=v.B.out*(p.lvb||0);sb_=Q.s*(p.lvb||0);}
 let nz=0;if((p.nz||0)>0){v.nz+=(Math.random()*2-1-v.nz)*.5;nz=v.nz*p.nz*.7;}
 /* 목적지: 0 필터 1, 1 필터 2, 2 둘 다, 3 직접 */
 const da=p.dsa|0,db=p.dsb|0,dn=p.dsn|0;
 const in1=(da===0||da===2?xa:0)+(db===0||db===2?xb:0)+(dn===0||dn===2?nz:0),in2=(da===1||da===2?xa:0)+(db===1||db===2?xb:0)+(dn===1||dn===2?nz:0);
 const dir=(da===3?xa:0)+(db===3?xb:0)+(dn===3?nz:0);
 const kt=(p.kt??.3)*(v.cn-60)/12,vc=(v.vel-.7)*(p.vc||0)*4;
 const c1=(p.cut??5000)*Math.pow(2,e2*(p.fe||0)*7+kt+L1*(p.lcut||0)*3+vc+S.mw*2),c2=(p.cut2??2000)*Math.pow(2,e2*(p.fe2||0)*7+kt+L2*(p.l2c||0)*3+vc);
 const y1=vtF(v.F1,in1+tiny(),p.f1m|0,p.f1s|0,c1,p.res??.15,p.f1b||0,p.drv||0);
 const y2=vtF(v.F2,in2+((p.fser|0)?y1:0)+tiny(),p.f2m|0,p.f2s|0,c2,p.res2??.15,p.f2b||0,p.dr2||0);
 const y=((p.fser|0)?0:y1)+y2+dir;
 const sd=sa_*(da<3?1:0)+sb_*(db<3?1:0),a=1-Math.exp(-2*Math.PI*Math.min(c1,SR*.45)*ISR);v.sl+=(sd-v.sl)*a;
 const side=(v.sl+sa_*(da===3?1:0)+sb_*(db===3?1:0))*(p.wid??.8);
 const g=ae*(.4+.6*v.vel)*.34;v.sd=(v.sd||0)+side*g;return y*g;}
Object.assign(ENG,{vtl:[vtI,vtR,vtRel,vtRT]});POLY.vtl=8;
/* 스택 스타일별 반음 위치 */
const VTST=[[0],[0],[0],[0,12],[0,12,24],[0,7,12],[0,7,12,19,24],[0,4,7,12],[0,3,7,12]];
function vtUni(n,det,st,R,G,Pn){let mx=1;const g=1/Math.sqrt(n),c=(n-1)/2;
 for(let j=0;j<n;j++){const u=n>1?(j/(n-1))*2-1:0;let s=u*det*.75;
  if(st===1||st===2){if(Math.abs(j-c)<.6)s-=st===1?12:24;}else if(st>=3&&st<=8){const T=VTST[st];s+=T[j%T.length];}else if(st===9)s+=12*Math.log2(j+1);else if(st===10)s+=12*Math.log2(2*j+1);
  R[j]=Math.pow(2,s/12);if(R[j]>mx)mx=R[j];G[j]=g;Pn[j]=u;}return mx;}
HOOK.vtl={prep(S,p,k){wtcNeed(p.wa,p.wb);
  k.vtE1=wtcEK(k.vtE1,p.a??.005,0,p.d??.6,p.s??.7,p.r??.4);k.vtE2=wtcEK(k.vtE2,p.fa??.005,0,p.fd??.5,p.fs??.3,p.fr??.4);
  if(!k.vtRa){k.vtRa=new Float64Array(16);k.vtGa=new Float64Array(16);k.vtPa=new Float64Array(16);k.vtRb=new Float64Array(16);k.vtGb=new Float64Array(16);k.vtPb=new Float64Array(16);}
  k.vtNa=cl(p.uva|0||1,1,16);k.vtNb=cl(p.uvb|0||1,1,16);k.vtXa=vtUni(k.vtNa,p.uda??.2,p.sta|0,k.vtRa,k.vtGa,k.vtPa);k.vtXb=vtUni(k.vtNb,p.udb??.2,p.stb|0,k.vtRb,k.vtGb,k.vtPb);k.vtL2=p.l2r??1;},
 lfo(S,p,k){if(!S.vtB)S.vtB={ph:0};S.vtl2=wtcLfo(S.vtB,k.vtL2||1,p.l2w|0);},
 post(S,p,k,L,R,n){dDC(S,L,R,n);}};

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
