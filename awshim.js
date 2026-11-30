/* ---------- main-thread fallback for AudioWorklet (strict CSP / Safari) ---------- */
let AWN=window.AudioWorkletNode;
function awShim(ctx){const REG={};const BS=1024,Q=128;
 class AWP{constructor(){this.port=AWP._p;}}
 const clone=d=>{try{return structuredClone(d);}catch(e){return d;}};
 const pair=()=>{const a={onmessage:null,start(){},close(){}},b={onmessage:null,start(){},close(){}};
  a.postMessage=d=>{const v=clone(d);setTimeout(()=>{b.onmessage&&b.onmessage({data:v});},0);};
  b.postMessage=d=>{setTimeout(()=>{a.onmessage&&a.onmessage({data:d});},0);};return[a,b];};
 const setT=__WK(AWP,(n,c)=>{REG[n]=c;},ctx.sampleRate);
 const sink=ctx.createGain();sink.gain.value=0;sink.connect(ctx.destination);
 return class{constructor(c,name,o){o=o||{};const nIn=o.numberOfInputs==null?1:o.numberOfInputs,nOut=o.numberOfOutputs==null?1:o.numberOfOutputs;
  const occ=o.outputChannelCount||Array(nOut).fill(2);const tot=occ.reduce((a,b)=>a+b,0)||1;const inCh=o.channelCount||2;
  const g=c.createGain();g.channelCount=inCh;g.channelCountMode=o.channelCountMode||'explicit';g.channelInterpretation=o.channelInterpretation||'speakers';
  const nIc=Math.max(1,nIn);const sp=c.createScriptProcessor(BS,inCh*nIc,tot);const nc=AudioNode.prototype.connect,nd=AudioNode.prototype.disconnect;
  /* 입력이 여러 개면(테이프) 입력마다 받는 노드를 두고 채널을 한 줄로 이어 붙인다. 바깥에서는 node._ins[i]에 연결 */
  let ins=null;if(nIn>1){const M=c.createChannelMerger(inCh*nIn);ins=[];for(let k=0;k<nIn;k++){const gi=k?c.createGain():g;if(k){gi.channelCount=inCh;gi.channelCountMode='explicit';gi.channelInterpretation=g.channelInterpretation;}const S=c.createChannelSplitter(inCh);nc.call(gi,S);for(let j=0;j<inCh;j++)nc.call(S,M,j,k*inCh+j);ins.push(gi);}nc.call(M,sp);}else nc.call(g,sp);nc.call(sp,sink);
  const [mp,pp]=pair();AWP._p=pp;const P=new REG[name]({processorOptions:o.processorOptions||{},numberOfInputs:nIn,numberOfOutputs:nOut,outputChannelCount:occ});
  let outs;if(nOut===1)outs=[sp];else{const s=c.createChannelSplitter(tot);nc.call(sp,s);outs=[];let b=0;for(let k=0;k<nOut;k++){const m=c.createChannelMerger(occ[k]);for(let j=0;j<occ[k];j++)nc.call(s,m,b+j,j);b+=occ[k];outs.push(m);}}
  const subs=(arr,i)=>arr.map(x=>x.subarray(i,i+Q));
  sp.onaudioprocess=e=>{const ib=e.inputBuffer,ob=e.outputBuffer;const ic=[];for(let ch=0;ch<ib.numberOfChannels;ch++)ic.push(ib.getChannelData(ch));const oc=[];for(let ch=0;ch<ob.numberOfChannels;ch++){const d=ob.getChannelData(ch);d.fill(0);oc.push(d);}
   for(let i=0;i<BS;i+=Q){setT(e.playbackTime+i/c.sampleRate);const ins=nIn>1?[...Array(nIn)].map((_,k)=>subs(ic.slice(k*inCh,(k+1)*inCh),i)):nIn?[subs(ic,i)]:[];const os=subs(oc,i);const outsA=[];let b=0;for(let k=0;k<nOut;k++){outsA.push(os.slice(b,b+occ[k]));b+=occ[k];}
    try{P.process(ins,outsA,{});}catch(err){if(!sp._err){sp._err=1;console.error(err);}}}};
  g.port=mp;g.parameters=new Map();g._sp=sp;g._outs=outs;if(ins)g._ins=ins;
  g.connect=function(d,o,i){const src=outs[o||0];if(d instanceof AudioParam)return nc.call(src,d,0);nc.call(src,d,0,i||0);return d;};
  g.disconnect=function(d,o,i){if(d===undefined){outs.forEach(x=>{try{nd.call(x);}catch(e){}});nc.call(sp,sink);if(outs[0]!==sp){}return;}if(typeof d==='number'){try{nd.call(outs[d]);}catch(e){}return;}
   if(o!=null){nd.call(outs[o],d);return;}let hit=0;outs.forEach(x=>{try{nd.call(x,d);hit=1;}catch(e){}});if(!hit)throw new DOMException('not connected','InvalidAccessError');};
  return g;}};}
