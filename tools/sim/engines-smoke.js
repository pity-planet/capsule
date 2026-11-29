global.sampleRate=48000;global.currentTime=0;global.AudioWorkletProcessor=class{constructor(){this.port={postMessage(){},onmessage:null}}};const P={};global.registerProcessor=(n,c)=>P[n]=c;
require(require('path').join(__dirname,'../../wk.js'));
// test synth engines
const S=new P.synth();
const engs={va:{o1w:0,o1pw:.5,ssv:5,ssd:.3,o2w:1,o2pw:.5,o2s:0,o2f:7,o2m:.5,o1m:.8,o3w:0,o3s:-12,o3m:.3,sub:.3,nz:.1,fm:.1,ring:.1,sync:1,wt:3,wp:.3,wenv:.2,wlfo:.1,ft:1,cut:2400,res:.2,drv:.2,kt:.3,fe:.3,fa:.005,fd:.4,fs:.2,fr:.4,a:.005,d:.4,s:.7,r:.35,hpf:30,gl:0,mode:0,vib:.1,lr:5,ls:0,lpw:.1,lcut:.1,lamp:0,pm:2,vc:.3,acc:0,drift:.2,spr:.3,atk:3,atl:.5,atd:.15,bits:12,vol:.8,tune:0}};
function run(e,p,n){S.msg({t:'eng',e,p});S.msg({t:'ev',k:'on',n:n||60,v:.9,at:0});const L=new Float32Array(128),R=new Float32Array(128);let mx=0,nan=false;for(let b=0;b<400;b++){global.currentTime=b*128/48000;S.process([[]],[[L,R]]);for(let i=0;i<128;i++){if(isNaN(L[i]))nan=true;mx=Math.max(mx,Math.abs(L[i]))}if(b==200)S.msg({t:'ev',k:'off',n:n||60,at:0})}global.currentTime=0;return [mx.toFixed(3),nan,S.vs.length]}
console.log('va',run('va',engs.va));
for(let w=0;w<8;w++){console.log('va w'+w,run('va',Object.assign({},engs.va,{o1w:w,ssv:1,wt:w%12})))}
const fm={alg:0,fb:.3,a:.005,r:.3,vs:.5,vib:0,det:2,vol:.8,tune:0,lr:5,ls:0};for(let i=1;i<=6;i++){fm['r'+i]=i;fm['l'+i]=.7;fm['d'+i]=.5;fm['s'+i]=.3}
for(let a=0;a<8;a++)console.log('fm'+a,run('fm6',Object.assign({},fm,{alg:a})));
const opl={con:0,fb:3,egt:0,vibr:1,trem:1,vol:.8,tune:0,lr:5,ls:0};for(let i=1;i<=4;i++){Object.assign(opl,{['m'+i]:1,['w'+i]:i,['tl'+i]:10,['ar'+i]:12,['dr'+i]:5,['sl'+i]:4,['rr'+i]:6})}
for(let c=0;c<6;c++)console.log('opl'+c,run('opl',Object.assign({},opl,{con:c})));
const sid={wf:0,pw:.5,sa:2,sd:6,ss:10,sr:6,ring:1,sync:0,mr:1,fmode:1,fc:1000,fres:8,chip:0,arp:0,lpw:.1,vib:0,lcut:0,vol:.8,tune:0,lr:5,ls:0,a:.01,d:.3,s:.7,r:.3,mode:0};
for(let w=0;w<8;w++)console.log('sid'+w,run('sid',Object.assign({},sid,{wf:w,fmode:w%6})));
console.log('sid arp',run('sid',Object.assign({},sid,{arp:30})));
const psg={chip:0,clk:1,ton:1,non:0,np:5,hwe:0,er:2,lvl:15,a:.01,d:.3,s:.7,r:.3,arp:0,vib:0,vol:.8,tune:0,lr:5,ls:0,mode:0};
for(let h=0;h<7;h++)console.log('psg'+h,run('psg',Object.assign({},psg,{hwe:h,chip:h%2,non:h%2})));
const org={b1:8,b2:8,b3:8,b4:0,b5:0,b6:0,b7:0,b8:0,b9:3,perc:1,pvol:0,pdec:0,click:.5,leak:.2,drv:.3,vc:6,vol:.8,tune:0,lr:5,ls:0};console.log('organ',run('organ',org));
for(let m=0;m<3;m++)console.log('ep'+m,run('ep',{em:m,hard:.5,bell:.5,bark:.5,dec:1,r:.3,tone:8000,vol:.8,tune:0,lr:5,ls:0}));
console.log('pluck',run('pluck',{damp:.5,fbk:.996,pos:.3,col:.5,bod:8000,a:.001,d:.3,s:1,r:.3,vol:.8,tune:0,lr:5,ls:0}));
const dr={kit:0,tune:0,dec:1,tone:16000,drv:.2,vol:.8,lr:5,ls:0};for(let i=0;i<16;i++){dr['t'+i]=0;dr['d'+i]=1;dr['l'+i]=1;dr['n'+i]=0}
for(let k=0;k<4;k++)for(let pd=0;pd<16;pd++){const r=run('drum',Object.assign({},dr,{kit:k}),36+pd);if(r[1]||r[0]<0.01)console.log('drum bad',k,pd,r)}
console.log('drum ok');
S.msg({t:'reg',r:[{d:new Float32Array(48000).map((x,i)=>Math.sin(i/20)),sr:48000,root:60,lo:0,hi:127}]});
console.log('smp',run('smp',{st:0,en:1,lst:.5,lm:1,rev:0,bits:12,cut:5000,res:.2,a:.01,d:.3,s:.7,r:.3,vol:.8,tune:0,lr:5,ls:0,mode:0}));
// fx
for(const m of ['crush','gate','envr','pshift','fshift','sub','bbreak','step','fdn','groove','pcorr','sgate','remix','cap']){const F=new P.fxp({processorOptions:{mode:m}});const iL=new Float32Array(128).map((x,i)=>Math.sin(i/5)*.5);const L=new Float32Array(128),R=new Float32Array(128);let mx=0,nan=false;for(let b=0;b<300;b++){F.process([[iL,iL]],[[L,R]]);for(let i=0;i<128;i++){if(isNaN(L[i]))nan=true;mx=Math.max(mx,Math.abs(L[i]))}}console.log('fx',m,mx.toFixed(3),nan)}
// tape
const T=new P.tape({processorOptions:{len:48000*10}});T.msg({t:'play',at:0,pos:0});T.msg({t:'rec',on:true,tr:1,mode:0,off:0});const ins=[[new Float32Array(128).fill(.5)]];const outs=[[new Float32Array(128)],[new Float32Array(128)],[new Float32Array(128)],[new Float32Array(128)]];
for(let b=0;b<100;b++)T.process(ins,outs);T.msg({t:'rec',on:false});T.msg({t:'loc',pos:0});T.msg({t:'play',at:0,pos:0});T.process([[]],outs);console.log('tape out',outs[1][0][5],T.undo.length);T.msg({t:'undo'});T.msg({t:'loc',pos:0});T.msg({t:'play',at:0,pos:0});T.process([[]],outs);console.log('after undo',outs[1][0][5]);
T.msg({t:'spd',v:-1});for(let b=0;b<3000;b++)T.process([[]],outs);console.log('rev ok', T.fp);
