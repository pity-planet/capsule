/* eng-smp 엔진 검사용 준비물: 오프라인 렌더에는 앱이 보내는 샘플(reg)·곡(song)·입력이 없어서, 'eng' 메시지를 받을 때 앱과 같은 모양의 자료를 넣는다
   kind: 'synth'(app.js defaultSample과 같은 C4 감쇠음), 'multi'(sfz처럼 건반 2구역 × 벨로시티 2구역, 루프 있음), 'drum'(패드 16개, fix), 'mod'(demoMod와 같은 4채널 곡), 'input'(기타 비슷한 입력) */
module.exports=(T,kind)=>{const SR=T.SR,PS=T.P.synth.prototype;
 const tone=(f,len,dec)=>{const n=Math.floor(SR*len),d=new Float32Array(n);for(let i=0;i<n;i++){const t=i/SR;let s=0;[[1,1,1.6],[2,.5,1],[3,.32,.8],[4.2,.22,.5],[5.4,.15,.35],[7.1,.08,.25]].forEach(([h,a,dc])=>{s+=a*Math.sin(2*Math.PI*f*h*t+h)*Math.exp(-t/(dc*dec));});d[i]=s*.45*Math.min(1,i/60);}return d;};
 const loopTone=(f,len)=>{/* 정수 주기 루프 */const P=Math.round(SR/f),n=Math.floor(SR*len),d=new Float32Array(n);for(let i=0;i<n;i++){const x=(i%P)/P;d[i]=(.6*Math.sin(2*Math.PI*x)+.25*Math.sin(4*Math.PI*x)+.1*Math.sin(6*Math.PI*x))*Math.min(1,i/200);}return{d,ls:n-P*40,le:n-1};};
 const regs={synth:()=>[{d:tone(261.63,2.2,1),sr:SR,root:60,lo:0,hi:127,ls:-1,le:-1}],
  multi:()=>{const a=loopTone(130.81,1),b=loopTone(523.25,1);return[{d:a.d,sr:SR,root:48,lo:0,hi:59,lv:0,hv:63,ls:a.ls,le:a.le,lm:1,g:.7},{d:tone(130.81,1.5,1.5),sr:SR,root:48,lo:0,hi:59,lv:64,hv:127,ls:-1,le:-1,lm:0},
   {d:b.d,sr:SR,root:72,lo:60,hi:127,lv:0,hv:63,ls:b.ls,le:b.le,lm:1,g:.7},{d:tone(523.25,1.5,1.5),sr:SR,root:72,lo:60,hi:127,lv:64,hv:127,ls:-1,le:-1,lm:0}];},
  drum:()=>[...Array(16).keys()].map(p=>{const n=Math.floor(SR*.3),d=new Float32Array(n);for(let i=0;i<n;i++){const t=i/SR;d[i]=(p%3===0?Math.sin(2*Math.PI*(60+200*Math.exp(-t/.03))*t):Math.random()*2-1)*Math.exp(-t/(.05+.02*p))*.8;}return{d,sr:SR,root:36+p,lo:36+p,hi:36+p,fix:true,ls:-1,le:-1};})};
 const demo=()=>{const sr=8287,mk=(len,fn,vol)=>{const d=new Float32Array(len);for(let i=0;i<len;i++)d[i]=fn(i);return{d,ls:0,ll:0,end:len,vol:vol||64,ft:0};};
  const sq=mk(64,i=>i<32?.5:-.5,48);sq.ll=64;const saw=mk(64,i=>i/32-1,40);saw.ll=64;const kick=mk(3000,i=>Math.sin(2*Math.PI*i/sr*(60+300*Math.exp(-i/300)))*Math.exp(-i/1200),64);const hat=mk(900,i=>(Math.random()*2-1)*Math.exp(-i/150),40);
  const P=[428,381,339,320,285,254,226,214];const pat=new Uint8Array(64*4*4);const put=(r,c,per,s,ef,pr)=>{const o=(r*4+c)*4;pat[o]=(s&0xf0)|((per>>8)&15);pat[o+1]=per&255;pat[o+2]=((s&15)<<4)|(ef&15);pat[o+3]=pr||0;};
  const bass=[0,0,3,0,5,0,3,4];const mel=[7,5,4,2,4,5,7,7];for(let r=0;r<64;r++){if(r%8===0)put(r,0,856,3);if(r%4===2)put(r,3,214,4,12,30);if(r%2===0)put(r,1,P[bass[(r/2|0)%8]]*2,1,0,0);if(r%8===0)put(r,2,P[mel[(r/8|0)%8]],2,4,0x37);}
  return{nch:4,smp:[sq,saw,kick,hat],ord:[0,0],len:2,rst:0,pats:[pat],name:'demo'};};
 const om=PS.msg;PS.msg=function(m){om.call(this,m);if(m.t!=='eng')return;if(kind==='mod'){this.song=demo();}else if(kind!=='input'){this.reg=regs[kind]();}};
 if(kind==='input'){/* 82Hz·110Hz 기타 줄 비슷한 감쇠 톱니(뜯기) 입력 */const op=PS.process;let t=0;PS.process=function(ins,outs){const b=new Float32Array(128);for(let i=0;i<128;i++,t++){const s=t/SR,ph=(s%2);const f=ph<1?82.4:110;b[i]=((f*s%1)*2-1)*.5*Math.exp(-(ph%1)*3);}return op.call(this,[[b]],outs);};}
 return{regs,demo};};
