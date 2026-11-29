const fs=require('fs');const src=fs.readFileSync(require('path').join(__dirname,'../../wk.js'),'utf8');
const sampleRate=48000;let currentTime=0;class AudioWorkletProcessor{constructor(){this.port={postMessage(){}};}}function registerProcessor(){}
eval(src+`;globalThis.API={acI,acR,Env,ek};`);const A=API;
const defs=JSON.parse(fs.readFileSync('rg.json'));
for(const [id,p] of Object.entries(defs)){const k={ae:{},gc:1,slc:1};A.ek(p.a,p.d,p.s,p.r,k.ae);const N=sampleRate*3.2;const out=new Float32Array(N);
 const notes=[[48,0,.7],[55,.75,.7],[60,1.5,.7],[64,2.25,.9]];
 for(const [n,t0,d] of notes){const v={n,cn:n,tn:n,vel:.85,env:new A.Env(),fenv:new A.Env()};v.env.on(true);A.acI(v,p);const S={lfo:0,bend:0};const s0=Math.floor(t0*sampleRate);for(let i=s0;i<N;i++){if(i-s0===Math.floor(d*sampleRate)){v.rel=true;v.env.off();}const y=A.acR(v,p,k,S);out[i]+=y*(p.vol??.8);if(v.dead)break;}}
 const b=Buffer.alloc(44+N*2);b.write('RIFF',0);b.writeUInt32LE(36+N*2,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(sampleRate,24);b.writeUInt32LE(sampleRate*2,28);b.writeUInt16LE(2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(N*2,40);
 for(let i=0;i<N;i++)b.writeInt16LE(Math.max(-32767,Math.min(32767,Math.round(out[i]*30000))),44+i*2);fs.writeFileSync(__dirname+'/out/w_'+id+'.wav',b);}
