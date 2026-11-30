/* 자동 생성: plugin/tools/export_models.js. 손으로 고치지 않는다.
   JSC 문맥에서 worklet.js보다 먼저 실행된다(sampleRate, currentTime, AudioWorkletProcessor, registerProcessor는 C++가 먼저 만든다) */
var X = {sampleRate: sampleRate};
var console = globalThis.console || {log() {}, warn() {}, error() {}, info() {}};
globalThis.console = console;
var performance = globalThis.performance || {now() { return Date.now(); }};
globalThis.performance = performance;
/* 비교 도구용: Math.random을 xorshift32(plugin/dsp/synth.h Rng와 같은 정수 연산)로 바꾼다. s = 시드 */
var __rnd0 = Math.random, __rs = 0;
function __seed(s) { if (s == null) { Math.random = __rnd0; return; } __rs = s >>> 0; Math.random = function () { __rs ^= __rs << 13; __rs >>>= 0; __rs ^= __rs >>> 17; __rs ^= __rs << 5; __rs >>>= 0; return __rs / 4294967296; }; }
/* ---- app.js에서 옮긴 함수 ---- */
function defaultSample(){const sr=X.sampleRate,n=Math.floor(sr*2.2),d=new Float32Array(n);const f=261.63;for(let i=0;i<n;i++){const t=i/sr;let s=0;[[1,1,1.6],[2,.5,1],[3,.32,.8],[4.2,.22,.5],[5.4,.15,.35],[7.1,.08,.25]].forEach(([h,a,dc])=>{s+=a*Math.sin(2*Math.PI*f*h*t+h)*Math.exp(-t/dc);});s+=0.1*Math.sin(2*Math.PI*f*t)*Math.min(1,t*20)*Math.exp(-t/3);d[i]=s*0.45*Math.min(1,i/60);}return[{d,sr,root:60,lo:0,hi:127,ls:-1,le:-1}];}
function defaultDrumKit(){const sr=X.sampleRate,R=[];const mk=(len,fn)=>{const n=Math.floor(sr*len),d=new Float32Array(n);let lp=0,ph=0,ph2=0;for(let i=0;i<n;i++){const t=i/sr;const r=fn(t,()=>Math.random()*2-1,(f)=>{ph+=f/sr;return Math.sin(2*Math.PI*ph);},(f)=>{ph2+=f/sr;return Math.sin(2*Math.PI*ph2);});d[i]=r;}return d;};
 const S=[[.5,(t,n,o)=>o(50+140*Math.exp(-t/.04))*Math.exp(-t/.25)],[.3,(t,n,o)=>(o(190)*.5*Math.exp(-t/.06)+n()*.6*Math.exp(-t/.12))],[.15,(t,n)=>n()*Math.exp(-t/.03)*.5],[.5,(t,n)=>n()*Math.exp(-t/.25)*.4],[.4,(t,n)=>n()*(t<.03?Math.exp(-(t%.01)/.003):Math.exp(-t/.12))*.6],[.3,(t,n,o)=>o(120*(1+.5*Math.exp(-t/.05)))*Math.exp(-t/.2)],[.3,(t,n,o)=>o(180*(1+.5*Math.exp(-t/.05)))*Math.exp(-t/.18)],[.1,(t,n,o)=>o(2400)*Math.exp(-t/.02)],
  [.4,(t,n,o,o2)=>(Math.sign(o(540))+Math.sign(o2(800)))*.2*Math.exp(-t/.12)],[.2,(t,n)=>n()*Math.min(1,t/.02)*Math.exp(-t/.06)*.5],[.8,(t,n,o)=>Math.tanh(o(45+60*Math.exp(-t/.06))*Math.exp(-t/.6)*2)*.8],[.25,(t,n,o)=>o(330*(1+.15*Math.exp(-t/.02)))*Math.exp(-t/.15)],[.2,(t,n,o)=>o(80+2600*Math.exp(-t/.03))*Math.exp(-t/.12)],[1.2,(t,n)=>n()*Math.exp(-t/.6)*.3],[.15,(t,n,o)=>(o(1700)*.5+n()*.3)*Math.exp(-t/.02)],[.3,(t,n,o)=>o(900)*o(900*1.41)*Math.exp(-t/.2)]];
 S.forEach((q,i)=>{R.push({d:mk(q[0],q[1]),sr,root:36+i,lo:36+i,hi:36+i,fix:true,ls:-1,le:-1});});return R;}
function demoMod(){/* tiny generated 4ch module */const sr=8287,mkS=(len,fn,vol)=>{const d=new Float32Array(len);for(let i=0;i<len;i++)d[i]=fn(i);return{d,ls:0,ll:0,end:len,vol:vol||64,ft:0};};
 const sq=mkS(64,i=>i<32?.5:-.5,48);sq.ll=64;const saw=mkS(64,i=>i/32-1,40);saw.ll=64;const kick=mkS(3000,i=>Math.sin(2*Math.PI*i/sr*(60+300*Math.exp(-i/300)))*Math.exp(-i/1200),64);const hat=mkS(900,i=>(Math.random()*2-1)*Math.exp(-i/150),40);
 const P=[428,381,339,320,285,254,226,214];const pat=new Uint8Array(64*4*4);const put=(r,c,per,s,ef,pr)=>{const o=(r*4+c)*4;pat[o]=(s&0xf0)|((per>>8)&15);pat[o+1]=per&255;pat[o+2]=((s&15)<<4)|(ef&15);pat[o+3]=pr||0;};
 const bass=[0,0,3,0,5,0,3,4];const mel=[7,5,4,2,4,5,7,7];for(let r=0;r<64;r++){if(r%8===0)put(r,0,856,3);if(r%4===2)put(r,3,214,4,12,30);if(r%2===0)put(r,1,P[bass[(r/2|0)%8]]*2,1,0,0);if(r%8===0)put(r,2,P[mel[(r/8|0)%8]],2,0,0x37);}
 return{nch:4,smp:[sq,saw,kick,hat],ord:[0,0],len:2,rst:0,pats:[pat],name:'capsule demo'};}
