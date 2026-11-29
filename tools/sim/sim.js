const fs=require('fs');const src=fs.readFileSync(require('path').join(__dirname,'../../wk.js'),'utf8');
const sampleRate=48000;let currentTime=0;class AudioWorkletProcessor{constructor(){this.port={postMessage(){},onmessage:null};}}function registerProcessor(){}
eval(src+`;globalThis.API={acI,acR,Env,ek};`);
const A=API;
function run(p,note,dur,hold){const k={ae:{},gc:1,slc:1};A.ek(p.a,p.d,p.s,p.r,k.ae);const v={n:note,cn:note,tn:note,vel:.9,env:new A.Env(),fenv:new A.Env(),pl:.7,pr:.7};v.env.on(true);A.acI(v,p);const S={lfo:0,bend:0};let pk=0,rms=0;const N=dur*sampleRate;
 for(let i=0;i<N;i++){if(i===hold*sampleRate){v.rel=true;v.env.off();}const y=A.acR(v,p,k,S);if(isNaN(y)){return 'NaN@'+i;}pk=Math.max(pk,Math.abs(y));rms+=y*y;if(v.dead)break;}return pk.toFixed(3)+' rms '+Math.sqrt(rms/N).toFixed(3);}
module.exports=run;
if(require.main===module){const defs=JSON.parse(process.argv[2]);for(const [id,p] of Object.entries(defs)){console.log(id,[48,60,72].map(n=>run(p,n,1.2,.6)).join(' | '));}}
