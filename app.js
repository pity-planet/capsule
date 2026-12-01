/* ===== OR–4 app core: audio graph, machines, transport, sequencers ===== */
const SCALES=[['major',[0,2,4,5,7,9,11]],['minor',[0,2,3,5,7,8,10]],['dorian',[0,2,3,5,7,9,10]],['mixolydian',[0,2,4,5,7,9,10]],['phrygian',[0,1,3,5,7,8,10]],['lydian',[0,2,4,6,7,9,11]],['harm minor',[0,2,3,5,7,8,11]],['penta maj',[0,2,4,7,9]],['penta min',[0,3,5,7,10]],['blues',[0,3,5,6,7,10]],['chromatic',[0,1,2,3,4,5,6,7,8,9,10,11]]];
const App={bpm:120,swing:0,key:0,scale:1,oct:4,sel:0,rack:[],started:false,tapeSec:360,mic:null,micP:null,selPad:0,fine:false,midiIn:null};
const T={playing:false,free:false,clock:'tape',aPos:0,aTime:0,stopPos:0,sUp:0,spd:1,loop:{on:false,i:0,o:0},arm:[0,0,0,0,0,0,0,0],src:[0,1,2,3,4,5,6,7],rmode:0,track:0,metro:false,mvol:.5,style:0,snap:1,lat:0,peaks:[],us:{u:0,r:0},clip:0,zoom:8,ended:false,tspd:1,ig:1};
/* 녹음 대기는 트랙마다(T.arm). armed는 하나라도 대기 중인지. 녹음 소스도 트랙마다(T.src): 0-7 머신 슬롯, 8 랙 믹스, 9 라인 입력, 10 바운스 */
Object.defineProperty(T,'armed',{get(){return T.arm.some(Boolean);},set(v){if(v)T.arm[T.track]=1;else T.arm.fill(0);}});
Object.defineProperty(T,'recSrc',{get(){const s=T.src[T.track];return s<8?0:s-7;}});
const RSRC=['mach 1','mach 2','mach 3','mach 4','mach 5','mach 6','mach 7','mach 8','rack mix','line in','bounce'];
const SONG={on:false,cells:[...Array(8)].map(()=>Array(64).fill(-1)),len:16,brush:0,view:0,end:0};
function sl(){return X.sampleRate*60/App.bpm/4;}
function slS(){return 60/App.bpm/4;}
/* ---------- chains ---------- */
class Chain{constructor(name){this.name=name;this.in=G();this.out=G();this.fx=[];this.rebuild();}
 rebuild(){try{this.in.disconnect();}catch(e){}this.fx.forEach(f=>{try{f.out.disconnect();}catch(e){}});let p=this.in;for(const f of this.fx){if(f.byp)continue;p.connect(f.in);p=f.out;}p.connect(this.out);}
 add(id,P,at){const f=makeFx(id,P);if(!f)return null;if(at==null)this.fx.push(f);else this.fx.splice(at,0,f);this.rebuild();return f;}
 remove(i){const f=this.fx.splice(i,1)[0];this.rebuild();if(f){try{f.in.disconnect();f.out.disconnect();}catch(e){}f.kill&&f.kill();}}
 move(i,d){const j=i+d;if(j<0||j>=this.fx.length)return i;const t=this.fx[i];this.fx[i]=this.fx[j];this.fx[j]=t;this.rebuild();return j;}
 replace(i,id,P){const old=this.fx[i];const f=makeFx(id,P||(old&&old.id===id?old.P:null));if(!f)return;f.byp=old?old.byp:false;this.fx[i]=f;this.rebuild();try{old.in.disconnect();old.out.disconnect();}catch(e){}old&&old.kill&&old.kill();return f;}
 save(){return this.fx.map(f=>({id:f.id,P:Object.assign({},f.P),byp:f.byp}));}
 load(a){this.fx.forEach(f=>{try{f.out.disconnect();}catch(e){}f.kill&&f.kill();});this.fx=[];(a||[]).forEach(q=>{const f=makeFx(q.id,q.P);if(f){f.byp=!!q.byp;this.fx.push(f);}});this.rebuild();}}
/* ---------- patterns ---------- */
function newPat(len){return{len:len||spb(),st:[...Array(64)].map(()=>({n:[],a:0,s:0}))};}
/* ---------- machine ---------- */
let MID=0;
class Machine{constructor(slot,id){this.slot=slot;this.uid=++MID;this.node=new AWN(X,'synth',{numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[2]});this.chain=new Chain('m'+slot);this.node.connect(this.chain.in);
  this.lo=BQ('lowshelf',120);this.mid=BQ('peaking',1000,.8);this.hi=BQ('highshelf',6000);this.vol=G(.8);this.pan=PAN();this.mute=G(1);this.out=G(1);this.sa=G(0);this.sb=G(.1);this.an=AN(1024);
  chain(this.chain.out,this.lo,this.mid,this.hi,this.vol,this.pan,this.mute,this.out);this.out.connect(App.rackBus);this.out.connect(this.sa);this.sa.connect(App.sendA.in);this.out.connect(this.sb);this.sb.connect(App.sendB.in);this.out.connect(this.an);
  this.st={vol:.8,pan:0,mute:0,solo:0,lo:0,mid:0,hi:0,sa:0,sb:.1};this.midi=[];this.mods=[{type:0,k:'cut',d:.3,rate:1,sh:0},{type:0,k:'vol',d:.3,rate:4,sh:0}];
  this.pats=[...Array(8)].map(()=>newPat());this.cur=0;this.seqOn=false;this.seqType=0;this.sq={endless:[],epos:0,erate:1,sketch:Array(32).fill(-1),skLen:32,arp:{mode:0,oct:1,rate:1,gate:.6,latch:1},tom:{sides:6,rot:.35,grav:.4,size:.12,balls:[]},finger:-1,hold:new Set()};
  this.level=0;this.nv=0;this.held=new Set();this.reg=null;this.song=null;this.act=Array(16).fill(0);this.slideNext=false;this.precord=false;this.arpHeld=[];this.arpI=0;this.lastNotes=[];
  this.node.port.onmessage=e=>{if(e.data.t==='m'){this.level=e.data.v;this.nv=e.data.nv;this.nanN=e.data.nan||0;}else if(e.data.t==='nan'){const t=performance.now();if(!(t-(UI.nanT||0)<8000)){UI.nanT=t;toast((this.slot+1)+'번 악기 계산이 튀어서 잠깐 소리를 비웠습니다');}}};
  this.setModel(id,true);}
 spec(k){if(this.model.e==='rom'){if(k==='prog'){const L=this.model.rom==='gm'?GMN:M1N;return{k,l:'program',mn:0,mx:L.length-1,d:0,c:'sel',o:L};}return spec(k,'va');}return spec(k,this.e);}
 setModel(id,init,keepP){const md=MODEL[id]||MODEL.dsynth;this.model=md;this._eks=null;this.id=md.id;this.preset=-1;
  if(md.e==='rom'){this.p=Object.assign({prog:0,bright:0,rel2:1,vol:.8},md.def);this.applyRom();}
  else{this.e=md.e;this.p=Object.assign(engDefaults(md.e),md.def);this.node.port.postMessage({t:'eng',e:this.e,p:this.full()});}
  {const cur=this.chain.fx.map(f=>f.id).join(',');const auto=this.autoFx!=null&&cur===this.autoFx;if(md.fx&&(init||auto||this.chain.fx.length===0)){this.chain.load(md.fx.map(id=>({id})));this.autoFx=md.fx.join(',');}else if(auto){this.chain.load([]);this.autoFx='';}}
  if(md.midi&&init){this.midi=md.midi.map(([id,P])=>makeMfx(id,P)).filter(Boolean);}else if(init&&!md.midi){this.midi=[];}
  if(md.lsync)this.syncLfo();
  if(md.mic||md.e==='inp'){App.getMic().then(m=>{if(m&&this.model===md&&(md.e==='inp'||md.e==='tvc')){try{m.connect(this.node);}catch(e){}}});}
  if(md.samp&&!this.reg)this.setRegions(md.samp==='drum'?defaultDrumKit():defaultSample());else if(md.samp&&this.reg)this.node.port.postMessage({t:'reg',r:this.reg});
  if(md.trk){if(!this.song)this.setSong(demoMod());else this.node.port.postMessage({t:'song',s:this.song});}
  this.sendMods();}
 syncLfo(){if(this.model.lsync){this.setP('lr',App.bpm/60*this.model.lsync);}}
 setXY(x,y){const xy=this.model.xy;if(!xy)return;[x,y].forEach((v,i)=>{const s=this.spec(xy[i]);if(s){this.setP(xy[i],denorm(s,v));}});this.preset=-1;}
 getXY(){const xy=this.model.xy;if(!xy)return[.5,.5];return xy.map(k=>{const s=this.spec(k);return s?Math.max(0,Math.min(1,norm(s,this.p[k]))):.5;});}
 full(){const o=Object.assign({},this.p);o.bpm=App.bpm;return o;}
 applyRom(){const L=this.model.rom;const r=L==='gm'?gmRecipe(this.p.prog|0):m1Recipe(this.p.prog|0);this.e=r.e;const ep=Object.assign(engDefaults(r.e),r.p);if(ep.cut)ep.cut=Math.min(18000,ep.cut*Math.pow(2,this.p.bright*2));if(ep.tone)ep.tone=Math.min(16000,ep.tone*Math.pow(2,this.p.bright*1.5));ep.r=(ep.r||.3)*this.p.rel2;ep.vol=this.p.vol;ep.bpm=App.bpm;this.ep=ep;this.node.port.postMessage({t:'eng',e:r.e,p:ep});}
 setP(k,v){this.p[k]=v;if(this.model.e==='rom'){if(k==='vol'&&this.ep){this.ep.vol=v;this.node.port.postMessage({t:'p',k,v});}else this.applyRom();return;}this.node.port.postMessage({t:'p',k,v});}
 applyPreset(i){const pr=this.model.pre[i];if(!pr)return;this.preset=i;const base=Object.assign(engDefaults(this.e),this.model.def,pr[1]);if(this.model.e==='rom')return;this.p=base;this.node.port.postMessage({t:'eng',e:this.e,p:this.full()});this.sendMods();}
 setRegions(r,keep){this.reg=r;if(!keep)this.chop=null;/* 자르기(smpchop.js)가 아닌 곳에서 영역을 바꾸면 조각 정보는 버린다 */this.node.port.postMessage({t:'reg',r});}
 setSong(s){this.song=s;this.node.port.postMessage({t:'song',s});}
 setStrip(k,v){this.st[k]=v;switch(k){case 'vol':sp(this.vol.gain,v);break;case 'pan':sp(this.pan.pan,v);break;case 'lo':this.lo.gain.value=v;break;case 'mid':this.mid.gain.value=v;break;case 'hi':this.hi.gain.value=v;break;case 'sa':sp(this.sa.gain,v);break;case 'sb':sp(this.sb.gain,v);break;case 'mute':case 'solo':updateSolo();break;}}
 sendMods(){const L=[];this.mods.forEach((m,i)=>{if(!m.type)return;const s=this.spec(m.k);if(!s||s.c==='sel'||this.model.e==='rom')return;const mn=s.mn,mx=s.mx;const tp=MODT[m.type];const src=(tp==='element'||tp==='midi'||tp==='crank')?'ext':'lfo';
   const sh=tp==='tremolo'?0:tp==='random'?(m.sh>0?5:4):m.sh;L.push({k:m.k,d:m.d,rate:tp==='tremolo'?m.rate*2:m.rate,div:m.div>0?m.div:0,/* 음표 길이는 표시 그대로가 한 주기 */sh,min:s.c==='exp'?Math.max(1e-4,mn):mn,max:mx,c:s.c==='exp'?'exp':'lin',src,v:0,slot:i});});this.modsL=L;this.node.port.postMessage({t:'mods',m:L});const B=App.bref;if(B)this.node.port.postMessage({t:'beat',at:B.t,b:B.b,bpm:B.bpm});}
 /* note path */
 input(ev){let evs=[ev];for(const f of this.midi){if(f.byp)continue;const out=[];for(const e of evs){const r=f.proc(e,this);if(r)out.push(...r);}evs=out;}evs.forEach(e=>this.raw(e));}
 raw(e){const at=e.at||0;const dr=isDrum(this);let n=e.n,pd=-1;if(dr){/* GM 음 → 패드 */pd=gmPad(this,e.n);if(pd<0)return;n=36+pd;}this.node.port.postMessage({t:'ev',k:e.k,n,v:e.v,at,sl:e.sl,ac:e.ac});if(e.k==='on'){const pad=dr?pd:((e.n%16)+16)%16;const d=Math.max(0,(at-X.currentTime)*1000);setTimeout(()=>{this.act[pad]=1;},d);UI.flashNote&&UI.flashNote(this,e.n,d);UI.noteEv&&UI.noteEv(this,e.n,e.v??.8,d);}}
 noteOn(n,v,at,o){o=o||{};this.input({k:'on',n,v:v??.8,at:at||0,sl:o.sl,ac:o.ac});}
 noteOff(n,at){this.input({k:'off',n,at:at||0});}
 play(n,v,t,dur,o){this.noteOn(n,v,t,o);this.noteOff(n,t+dur);}
 live(n,v,on){if(this.seqType===6&&on){if(this.sq.hold.has(n)){this.sq.hold.delete(n);this.noteOff(n);}else{this.sq.hold.add(n);this.noteOn(n,v);}return;}if(this.seqType===6)return;
  if(this.seqType===4&&this.seqOn){arpInput(this,n,on);return;}
  if(this.seqType===2&&this.seqOn&&on){tomAdd(this,n,v);}
  if(this.seqType===1&&this.precord&&on&&!T.running){this.sq.endless.push(n);}
  if(on){this.noteOn(n,v);this.held.add(n);if(this.precord&&isRunning()&&this.seqType===0)recordStep(this,n,v);if(this.precord&&isRunning()&&this.seqType===1)this.sq.endless.push(n);}else{this.noteOff(n);this.held.delete(n);if(this.precord&&isRunning()&&this.seqType===0)recordEnd(this,n);}}
 panic(){this.node.port.postMessage({t:'panic'});this.held.clear();this.arpHeld=[];}
 soft(){this.node.port.postMessage({t:'soft'});}
 save(){return{id:this.id,p:Object.assign({},this.p),st:Object.assign({},this.st),fx:this.chain.save(),midi:this.midi.map(f=>({id:f.id,P:Object.assign({},f.P),byp:f.byp})),mods:this.mods,pats:this.pats,cur:this.cur,seqOn:this.seqOn,seqType:this.seqType,sq:Object.assign({},this.sq,{hold:[],undo:[],/* 되돌리기 기록은 저장하지 않음 */tom:Object.assign({},this.sq.tom,{balls:[]})}),reg:this.reg,chop:this.chop||null,song:this.song,preset:this.preset,gm:1,lmute:this.lmute?[...this.lmute]:[]};}
 load(o){this.reg=o.reg||null;this.chop=o.chop||null;this.song=o.song||null;this.setModel(o.id,false);this.p=Object.assign(this.p,o.p);if(this.model.e==='rom')this.applyRom();else this.node.port.postMessage({t:'eng',e:this.e,p:this.full()});this.preset=o.preset??-1;
  for(const k in o.st)this.setStrip(k,o.st[k]);this.chain.load(o.fx);this.midi=(o.midi||[]).map(q=>makeMfx(q.id,q.P,q.byp)).filter(Boolean);this.mods=o.mods||this.mods;this.pats=o.pats||this.pats;this.cur=o.cur||0;this.seqOn=!!o.seqOn;this.seqType=o.seqType||0;
  if(o.sq){Object.assign(this.sq,o.sq);this.sq.hold=new Set();this.sq.tom.balls=[];}this.lmute=new Set(o.lmute||[]);if(!o.gm&&isDrum(this))drumMigrate(this);
  /* 예전 m1(롬플러 시절) 곡: 저장된 prog 번호를 이름이 같은 전용 엔진 프리셋으로 옮긴다. 없는 이름(piano 16')은 house piano */
  if(this.model.id==='m1'&&this.model.ded&&o.p&&o.p.prog!=null&&!('om' in o.p)){const nm=M1N[o.p.prog|0];const i=Math.max(0,this.model.pre.findIndex(q=>q[0]===nm));const vol=o.p.vol;this.applyPreset(i);if(vol!=null)this.setP('vol',vol);}this.sendMods();if(this.reg)this.node.port.postMessage({t:'reg',r:this.reg});if(this.song)this.node.port.postMessage({t:'song',s:this.song});}
 dispose(){this.panic();this.chain.fx.forEach(f=>f.kill&&f.kill());try{this.node.disconnect();this.out.disconnect();this.chain.out.disconnect();}catch(e){}}}
const MODT=['off','value','tremolo','random','element','bend','midi','crank'];
function updateSolo(){const any=App.rack.some(m=>m&&m.st.solo);App.rack.forEach(m=>{if(!m)return;const on=!m.st.mute&&(!any||m.st.solo);sp(m.mute.gain,on?1:0,.01);});const ta=T.tr&&T.tr.some(t=>t.solo);(T.tr||[]).forEach((t,i)=>sp(App.tm[i].gain,(!t.mute&&(!ta||t.solo))?1:0,.01));}
/* ---------- default sounds ---------- */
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
/* ---------- mic ---------- */
App.getMic=function(){if(App.mic)return Promise.resolve(App.mic);if(App.micP)return App.micP;if(!navigator.mediaDevices)return Promise.resolve(null);
 const inDev=(typeof CFG!=='undefined'&&CFG.inDev)||'';App.micP=navigator.mediaDevices.getUserMedia({audio:Object.assign({echoCancellation:false,noiseSuppression:false,autoGainControl:false},inDev?{deviceId:{exact:inDev}}:{})}).then(s=>{App.micS=s;App.mic=X.createMediaStreamSource(s);App.micG=App.micG||G(1);App.mic.connect(App.micG);typeof devRefresh==='function'&&devRefresh();return App.mic;}).catch(e=>{UI.toast&&toast('입력 장치를 열 수 없음');App.micP=null;return null;});return App.micP;};
/* ---------- graph ---------- */
async function audioInit(){X=new (window.AudioContext||window.webkitAudioContext)({latencyHint:'interactive'});FRQ=new Float32Array(200);for(let i=0;i<200;i++)FRQ[i]=20*Math.pow(1000,i/199);
 try{if(navigator.audioSession)navigator.audioSession.type='playback';}catch(e){}
 const src=document.getElementById('wk').textContent;let ok=false;/* 시간 제한: 아티팩트 같은 iframe 안에서는 addModule이 끝나지 않고 멈출 수 있어 2.5초. 일반 페이지에서는 아이패드가 느린 망에서 660KB를 받고 컴파일하는 데 몇 초 걸릴 수 있어 20초
   (예전에는 어디서나 2.5초라, 느리면 화면 스레드 대체 엔진으로 넘어가 연주를 많이 할수록 소리가 늦어졌다) */
 let inFrame=true;try{inFrame=window.top!==window;}catch(e){}const TMO=inFrame?2500:20000;
 const tryM=u=>Promise.race([X.audioWorklet.addModule(u),new Promise((_,r)=>setTimeout(()=>r(new Error('timeout')),TMO))]);
 if(X.audioWorklet&&window.AudioWorkletNode&&!/[?&#]sp\b/.test(location.href)){if(location.protocol.startsWith('http')){try{await tryM('worklet.js?v=/*WKV*/');ok=true;}catch(e){}/* worklet.js = build.py가 wk.js와 eng/*.js를 합친 파일. ?v는 build.py가 내용 해시로 채워, 캐시에 남은 예전 worklet.js와 새 index.html이 섞이지 않게 한다 */}if(!ok){try{await tryM(URL.createObjectURL(new Blob([src],{type:'application/javascript'})));ok=true;}catch(e){}}if(!ok){try{await tryM('data:application/javascript;charset=utf-8,'+encodeURIComponent(src));ok=true;}catch(e){}}}
 if(ok)AWN=window.AudioWorkletNode;else{AWN=awShim(X);App.shim=true;console.warn('audio worklet blocked, main-thread engine');setTimeout(()=>{try{toast('오디오 엔진을 대체 모드로 돌립니다  ·  소리가 늦을 수 있어 새로 고침을 권함');}catch(e){}},2500);}
 App.rackBus=G();App.tapeSum=G();App.mIn=G();App.rackBus.connect(App.mIn);
 App.tapeStyle=G();App.tsA=SH('tape',.0);App.tsL=BQ('lowpass',20000);App.tsC=CMP({threshold:0,ratio:1,attack:.01,release:.2,knee:6});chain(App.tapeStyle,App.tsA,App.tsL,App.tsC,App.mIn);
 App.sendA=new Chain('send a');App.sendB=new Chain('send b');App.sendA.out.connect(App.rackBus);App.sendB.out.connect(App.rackBus);App.sendA.load([{id:'stdel',P:{mix:1,fb:.4}}]);App.sendB.load([{id:'cverb',P:{mix:1,room:2,decay:2.8}}]);
 App.master=new Chain('master');App.mIn.connect(App.master.in);App.mVol=G(.9);App.safe=CMP({threshold:-1,ratio:20,attack:.001,release:.08,knee:0});App.mAn=AN(2048);App.mAnL=AN(1024);App.mAnR=AN(1024);
 App.pLo=BQ('lowshelf',95,.707,1.6);App.pHi=BQ('highshelf',9500,.707,2.2);App.pMid=BQ('peaking',320,.9,-1.2);App.glue=CMP({threshold:-18,ratio:2.2,attack:.03,release:.28,knee:10});App.gMk=G(1.32);chain(App.master.out,App.pLo,App.pMid,App.pHi,App.glue,App.gMk,App.mVol,App.safe,App.mAn,X.destination);const s=SPL();App.safe.connect(s);s.connect(App.mAnL,0);s.connect(App.mAnR,1);
 /* 테이프: 트랙 8개 모두 스테레오. 입력도 트랙마다 따로(recIns[t]) 받아 여러 트랙을 동시에 녹음한다 */
 App.tape=new AWN(X,'tape',{numberOfInputs:8,numberOfOutputs:8,outputChannelCount:[2,2,2,2,2,2,2,2],channelCount:2,channelCountMode:'explicit',channelInterpretation:'speakers',processorOptions:{len:Math.floor(X.sampleRate*App.tapeSec),tn:8}});
 App.recIns=[];for(let i=0;i<8;i++){const g=G(1);if(App.tape._ins)g.connect(App.tape._ins[i]);else g.connect(App.tape,0,i);App.recIns.push(g);}App.recAn=AN(512);App.recCon=[];
 /* 바운스는 테이프 출력이 다시 테이프 입력으로 들어가는 고리라 한 블록(128표본) 지연이 있어야 한다. 그만큼 앞당겨 쓴다 */
 App.bDly=X.createDelay(.1);App.bDly.delayTime.value=128/X.sampleRate;App.mIn.connect(App.bDly);
 /* 재생 레벨은 녹음한 그대로(트랙 볼륨 1, 스테레오 팬은 밸런스라 가운데에서 감쇠 없음) */
 /* 트랙 스트립: 3밴드 EQ(Machine과 같은 BiquadFilter: 저역 셸프 120 Hz, 중역 피킹(주파수 조절), 고역 셸프 6 kHz) → 볼륨 → 팬 → 뮤트 → 센드 A/B(페이더 뒤) */
 App.tg=[];App.tp=[];App.tm=[];App.ta=[];App.teq=[];App.tsa=[];App.tsb=[];T.tr=[];for(let i=0;i<8;i++){const g=G(1),p=PAN(),m=G(1),a=AN(256),q=[BQ('lowshelf',120),BQ('peaking',1000,.8),BQ('highshelf',6000)],sa=G(0),sb=G(0);App.tape.connect(q[0],i);chain(...q,g,p,m,App.tapeSum);m.connect(a);m.connect(sa);sa.connect(App.sendA.in);m.connect(sb);sb.connect(App.sendB.in);App.tg.push(g);App.tp.push(p);App.tm.push(m);App.ta.push(a);App.teq.push(q);App.tsa.push(sa);App.tsb.push(sb);T.tr.push(Object.assign({},TRD));}
 setStyle(0);
 const np=Math.ceil(App.tapeSec*X.sampleRate/4096);T.peaks=[...Array(8)].map(()=>new Float32Array(np*8));T.len=Math.floor(X.sampleRate*App.tapeSec);
 App.tape.port.onmessage=e=>tapeMsg(e.data);
 App.click=G(App.mvol);App.click.connect(X.destination);
 App.cap=WK('cap');App.capSink=G(0);App.cap.connect(App.capSink);App.capSink.connect(X.destination);
 /* 마스터 녹음: 마스터 처리와 안전 리미터 뒤, 스피커로 나가는 소리 그대로 */App.mcap=WK('cap');App.safe.connect(App.mcap);App.mcap.connect(App.capSink);App.mcap.port.onmessage=e=>{if(e.data.t==='cap'&&e.data.r)App.onMCap&&App.onMCap(e.data.d,e.data.r);};App.cap.port.onmessage=e=>{if(e.data.t==='cap')App.onCap&&App.onCap(e.data.d);if(e.data.t==='lvl')App.capLvl=e.data.v;};
 const init=['dbox','gwangju','mokpo','damyang','juno','gokseong','sinan','dx7'];init.forEach((id,i)=>App.rack[i]=new Machine(i,id));
 App.rack[0].pats[0]=demoBeat();App.rack[1].pats[0]=demoBass();
 routeRec();schedTimer();setInterval(modTick,33);
 X.addEventListener&&X.addEventListener('statechange',()=>{});
 initMidi();App.started=true;}
function demoBeat(){const p=newPat(16);[0,4,8,12].forEach(i=>p.st[i].n.push(36));[4,12].forEach(i=>p.st[i].n.push(38));[2,6,10,14].forEach(i=>p.st[i].n.push(42));p.st[15].n.push(39);return p;}
function demoBass(){const p=newPat(16);[[0,36],[3,36],[6,43],[8,39],[11,41],[14,43]].forEach(([i,n])=>p.st[i].n.push(n));return p;}
/* 녹음 배선: 대기 중인 트랙(과 지금 고른 트랙, 입력 미터용)만 소스를 연결한다. 바뀐 연결만 끊고 잇는다(녹음 중인 다른 트랙이 끊기지 않게) */
function routeRec(){if(!App.tape)return;const want=[];
 for(let t=0;t<8;t++){if(!T.arm[t]&&t!==T.track)continue;const s=T.src[t],d=App.recIns[t];
  if(s<8){const m=App.rack[s];if(m)want.push([m.out,d]);}else if(s===8)want.push([App.rackBus,d]);else if(s===10)want.push([App.bDly,d]);
  else if(App.micG)want.push([App.micG,d]);else if(App.getMic&&T.micOk!==-1&&!App._micAsk){App._micAsk=1;App.getMic().then(m=>{App._micAsk=0;if(m){T.micOk=1;routeRec();}else{T.micOk=-1;UI.toast&&toast('마이크가 막혀 있음 · import로 녹음 파일을 가져오세요');}});}}
 want.push([App.recIns[T.track],App.recAn]);
 const has=App.recCon||[];const eq=(x,y)=>x[0]===y[0]&&x[1]===y[1];
 has.forEach(c=>{if(!want.some(w=>eq(w,c)))try{c[0].disconnect(c[1]);}catch(e){}});want.forEach(w=>{if(!has.some(c=>eq(w,c)))w[0].connect(w[1]);});App.recCon=want;
 const off=T.src.map(s=>s===9?Math.round(T.lat*X.sampleRate/1000):s===10?128:0);App.tape.port.postMessage({t:'rec',arm:T.arm.map(Boolean),mode:T.rmode,off});}
function setTrackSrc(t,s){T.src[t]=s|0;if(s===9)T.micOk=T.micOk===-1?0:T.micOk;routeRec();}
/* 예전 방식(0 머신, 1 랙 믹스, 2 라인 입력, 3 바운스)을 지금 트랙에 */
function setRecSrc(v){setTrackSrc(T.track,v===0?(App.link?T.track:App.sel):v===1?8:v===2?9:10);}
function recKey(){T.arm[T.track]=T.arm[T.track]?0:1;routeRec();}
function armAll(){const all=T.arm.every(Boolean);T.arm.fill(all?0:1);routeRec();}
function selMachine(i){App.sel=i;routeRec();}
/* ---------- tape control ---------- */
function tapeMsg(m){switch(m.t){
 case 'pos':if(T.playing&&m.time<(T.startAt||0)+0.005)break;if(T.playing){T.aPos=m.pos;T.aTime=m.time;T.spd=m.spd;if(!m.play&&!T.brakeWait){T.playing=false;T.stopPos=m.pos;if(!T.free)stopAll(true);}else if(!m.play&&T.brakeWait){T.playing=false;T.brakeWait=false;T.stopPos=m.pos;stopAll(true);}}else{T.stopPos=m.pos;}break;
 case 'pk':m.items.forEach(([t,pg,o])=>T.peaks[t].set(o,pg*8));break;case 'pkall':m.pk.forEach((a,t)=>T.peaks[t].set(a));break;
 case 'cpu':{const v=Math.max(0,m.v);App.cpuPk=Math.max(v,(App.cpuPk||0)*.8);App.cpu=App.cpu==null?v:App.cpu*.6+v*.4;App.cpuT=performance.now();if(v>.95&&!(App.cpuT-(UI.cpuWarn||0)<15000)){UI.cpuWarn=App.cpuT;toast&&toast('cpu '+Math.round(v*100)+'%  ·  소리가 끊길 수 있음');}break;}
 case 'us':T.us={u:m.u,r:m.r};break;case 'clip':T.clip=m.n;break;case 'end':T.ended=true;break;case 'tracks':App.onTracks&&App.onTracks(m);break;}}
function posAt(t){if(T.clock==='free'){return T.aPos+(t-T.aTime)*X.sampleRate;}if(!T.playing)return T.stopPos;let p=T.aPos+(t-T.aTime)*X.sampleRate*T.spd;const L=T.loop;if(L.on&&L.o>L.i&&T.aPos<L.o&&p>=L.o){p=L.i+((p-L.o)%(L.o-L.i));}return p;}
function tapePos(){return T.playing?(X.currentTime<(T.startAt||0)?T.aPos:posAt(X.currentTime)):T.stopPos;}
function isRunning(){return T.playing||T.free;}
function sendRec(){routeRec();}
function sendLoop(){App.tape.port.postMessage({t:'loop',on:T.loop.on,i:T.loop.i,o:T.loop.o});}
function startClock(at,clock,pos){T.clock=clock;T.aPos=pos;T.aTime=at;T.sUp=at-1e-4;App.rack.forEach(m=>{if(!m)return;m.epos=0;if(m.model.trk&&(m.seqOn||SONG.on))m.node.port.postMessage({t:'ev',k:'tplay',at});m.chain.fx.forEach(f=>f.sync());});[App.master,App.sendA,App.sendB].forEach(c=>c.fx.forEach(f=>f.sync()));}
function play(at0){if(!App.started)return;if(T.playing)return;T.ended=false;const at=at0||X.currentTime+0.06;T.playing=true;T.startAt=at;T.spd=T.tspd;App.tape.port.postMessage({t:'play',at,pos:Math.round(T.stopPos)});startClock(at,'tape',T.stopPos);T.free=false;}
function stop(){if(T.playing){App.tape.port.postMessage({t:'stop',brake:T.style===3});if(T.style===3&&X.currentTime>=(T.startAt||0)){T.brakeWait=true;}else{T.playing=false;T.stopPos=X.currentTime<(T.startAt||0)?T.aPos:posAt(X.currentTime);}}(T.cinN||[]).forEach(o=>{try{o.stop(0);}catch(e){}});T.cinN=null;T.free=false;stopAll();}
function stopAll(){/* 미리 걸어 둔 메트로놈 소리도 지운다 */const now=X.currentTime;CLK.forEach(o=>{try{o.stop(now);}catch(e){}});CLK.clear();App.rack.forEach(m=>{if(!m)return;m.soft();if(m.model.trk)m.node.port.postMessage({t:'ev',k:'tstop',at:0});m.slideNext=false;});}
function setSeq(m,on){m.seqOn=on;if(on){if(!isRunning())seqFree(true);}else{m.soft();if(T.free&&!App.rack.some(x=>x&&x.seqOn)&&!SONG.on)seqFree(false);}}
function seqFree(on){if(on===undefined)on=!isRunning();if(on){if(T.playing)return;T.free=true;startClock(X.currentTime+0.05,'free',0);}else{if(T.playing)stop();T.free=false;stopAll();}}
function locate(p){p=Math.max(0,Math.min(T.len-1,Math.round(p)));T.stopPos=p;App.tape.port.postMessage({t:'loc',pos:p});if(T.playing){T.aPos=p;T.aTime=X.currentTime;T.sUp=X.currentTime;}}
/* 한 마디 길이(샘플, 지금 템포). 마디 위치 자체는 timing.js의 템포 맵(barStartPos, snapBar, addBars)으로 */
function barLen(){return sl()*spb();}
function snapPos(p){return T.snap?snapBar(p):p;}
/* 편집 범위: 루프 in/out이 있으면 그 구간, 없으면 지금 마디 */
function tapeRange(){const L=T.loop,i=L.o>L.i?L.i:Math.round(barStartPos(tapePos())),o=L.o>L.i?L.o:Math.round(addBars(i,1));return[Math.round(i),Math.round(o)];}
function tapeOp(op){const[i,o]=tapeRange();const t=T.track;
 switch(op){case 'lift':App.tape.port.postMessage({t:'lift',tr:t,i,o,cut:true});break;case 'copy':App.tape.port.postMessage({t:'lift',tr:t,i,o,cut:false});break;case 'drop':App.tape.port.postMessage({t:'drop',tr:t,pos:Math.round(snapPos(tapePos()))});break;
  case 'erase':App.tape.port.postMessage({t:'erase',tr:t,i,o});break;case 'rev':App.tape.port.postMessage({t:'rev',tr:t,i,o});break;case 'undo':App.tape.port.postMessage({t:'undo'});break;case 'redo':App.tape.port.postMessage({t:'redo'});break;}}
/* 구간 편집(wk.js TapeP.edit). TE.all이면 8트랙 모두, 아니면 지금 트랙. 되돌리기는 테이프 undo와 같은 스택 */
const TE={all:0,db:-3,sh:0,nt:-.3};
function tapeEdit(op,v){const[i,o]=tapeRange();const trs=TE.all?[0,1,2,3,4,5,6,7]:[T.track];App.tape.port.postMessage({t:'ed',op,trs,i,o,v:v??(op==='gain'?TE.db:op==='norm'?TE.nt:0),sh:TE.sh});markDirty();}
const TRD={vol:1,pan:0,mute:0,solo:0,lo:0,mid:0,mf:1000,hi:0,sa:0,sb:0};
/* 테이프 트랙 스트립 값 바꾸기(v 없이 부르면 저장된 값을 다시 건다) */
function tapeStrip(t,k,v){const tr=T.tr[t];if(v!=null)tr[k]=v;v=tr[k];const q=App.teq[t];switch(k){case 'vol':sp(App.tg[t].gain,v);break;case 'pan':sp(App.tp[t].pan,v);break;case 'lo':sp(q[0].gain,v);break;case 'mid':sp(q[1].gain,v);break;case 'mf':sp(q[1].frequency,v);break;case 'hi':sp(q[2].gain,v);break;case 'sa':sp(App.tsa[t].gain,v);break;case 'sb':sp(App.tsb[t].gain,v);break;case 'mute':case 'solo':updateSolo();break;}}
function setSpeed(v){T.tspd=v;const wow=T.style===1?1:T.style===2?.4:0;App.tape&&App.tape.port.postMessage({t:'spd',v,wow});}
function setStyle(v){T.style=v;/* studio는 테이프 색 입히기를 아예 거치지 않는다(예전에는 여기서도 tanh가 걸려 있었음) */try{App.tapeSum.disconnect();}catch(e){}App.tapeSum.connect(v?App.tapeStyle:App.mIn);const S=[[0,20000,0,1],[.35,11000,-14,2.5],[.2,8500,-20,4],[.15,14000,-8,1.5]][v]||[0,20000,0,1];App.tsA.curve=curve('tape',S[0]);App.tsL.frequency.value=S[1];App.tsC.threshold.value=S[2];App.tsC.ratio.value=S[3];setSpeed(T.tspd);}
/* ---------- scheduler ---------- */
/* 스케줄러: 앞으로 0.12초 안의 칸을 미리 시각을 붙여 워크릿에 보낸다(소리 시각은 표본 단위로 정확).
   화면이 꺼지거나 다른 탭으로 가면 브라우저가 타이머를 늦추므로, 타이머는 워커에서 돌리고(덜 늦춰진다) 숨겨진 동안은 1초 앞까지 미리 보낸다 */
function schedAhead(){return document.visibilityState==='hidden'?1:.12;}
function sched(){if(!App.started||!isRunning())return;const now=X.currentTime;schedSpan(Math.max(T.sUp,now-0.02),now+schedAhead());}
function schedTimer(){let ok=false;try{const u=URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),25)'],{type:'application/javascript'}));const w=new Worker(u);w.onmessage=sched;w.onerror=()=>{if(!App.schedIv)App.schedIv=setInterval(sched,25);};App.schedW=w;ok=true;}catch(e){}
 if(!ok)App.schedIv=setInterval(sched,25);document.addEventListener('visibilitychange',()=>{try{sched();}catch(e){}});}
/* t부터 end까지 격자 칸(16분음표)을 찾아 fireStep. 칸 위치는 템포 맵(stepOfPos/posOfStep)으로 계산 */
function schedSpan(t,end){
 const spd=T.clock==='tape'?T.spd:1;if(T.clock==='tape'&&(spd<=0.05||T.brakeWait)){T.sUp=end;return;}const rate=X.sampleRate*spd;let p=posAt(t);let guard=0;
 while(guard++<64){const g1=Math.floor(stepOfPos(p)+1e-7)+1;const nb=posOfStep(g1);const tb=t+(nb-p)/rate;const lp=T.loop;
  if(T.clock==='tape'&&lp.on&&lp.o>lp.i&&p<lp.o&&nb>=lp.o){const tw=t+(lp.o-p)/rate;if(tw>end)break;t=tw;p=lp.i;const k=stepOfPos(lp.i);typeof beatRef==='function'&&beatRef(tw,k/4);midiRelocate(tw,k);if(Math.abs(k-Math.round(k))<1e-6)fireStep(Math.round(k),tw);continue;}
  if(tb>end)break;fireStep(g1,tb);t=tb;p=nb;}
 T.sUp=end;}
/* 칸 하나: 곡 끝, 템포 맵, 메트로놈(박마다, 마디 첫 박은 높은 음), 기기들 */
function fireStep(g,t){if(songEnd(g,t))return;tmFollow(g,t);const dur=stepSec(g)/(T.clock==='tape'?Math.max(.1,T.spd):1);const B=spb(),gi=((g%B)+B)%B;
 if(T.metro&&(!(typeof CFG!=='undefined'&&CFG.mRec)||T.armed)&&gi%bstep()===0)click(t,gi===0);App.rack.forEach(m=>{if(m)stepMachine(m,g,t,dur);});UI.step=g;}
const CLK=new Set();
function click(t,acc){const o=X.createOscillator(),g=X.createGain();CLK.add(o);o.onended=()=>CLK.delete(o);o.frequency.value=acc?1800:1100;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.5,t+.001);g.gain.exponentialRampToValueAtTime(.001,t+.04);o.connect(g);g.connect(App.click);o.start(t);o.stop(t+.05);return o;}
function stepMachine(m,g,t,dur){let tt=t;if(g%2===1)tt+=App.swing*dur*0.6;
 m.midi.forEach(f=>{if(!f.byp&&f.tick)f.tick(g,tt,dur,m);});
 if(m.seqType===4&&m.seqOn){arpTick(m,g,tt,dur);return;}
 const B=spb(),bar=Math.floor(g/B);
 /* 패턴 재생은 seq.js의 sqTick(속도·방향·조건·확률·래칫·마이크로·락·체인). 곡 모드: 같은 칸이 이어지면 이어서, 칸 값 8은 체인 */
 if(SONG.on&&m.seqType===0){const sb=songBar(bar),v=songPat(m,sb);if(v===SCH||(v>=0&&m.pats[v])){const g0=(bar-sb+songRun(m,sb))*B;if(v===SCH)sqTick(m,g,t,dur,null,g0,true);else sqTick(m,g,t,dur,m.pats[v],g0);return;}}
 if(m.seqType===5){if(m.sq.finger>=0)sqTick(m,g,t,dur,m.pats[m.sq.finger],0);return;}
 else if(m.seqOn){
  if(m.seqType===0){sqTick(m,g,t,dur);return;}
  else if(m.seqType===1){const E=m.sq.endless;const div=[1,2,4][m.sq.erate|0]||1;if(E.length&&g%div===0){const n=E[(m.epos++)%E.length];if(n>=0)m.play(n,.85,tt,dur*div*0.8);}return;}
  else if(m.seqType===3){const S=m.sq.sketch;const n=S[g%m.sq.skLen];if(n>=0){let k=1;while(k<8&&S[(g+k)%m.sq.skLen]===n)k++;if((g%m.sq.skLen)===0||S[(g-1+m.sq.skLen)%m.sq.skLen]!==n)m.play(n,.8,tt,dur*k*0.95);}return;}}}
/* ---------- pad roll (independent of transport) ---------- */
const ROLL=new Map();
function rollStart(id,m,n,v,div){ROLL.set(id,{m,n,v,div,next:X.currentTime+0.005,k:0});}
function rollSet(id,div,v){const r=ROLL.get(id);if(r){r.div=div;if(v!=null)r.v=v;}}
function rollStop(id){ROLL.delete(id);}
setInterval(()=>{if(!X||!ROLL.size)return;const now=X.currentTime;ROLL.forEach(r=>{let g=0;while(r.next<now+0.06&&g++<16){const len=60/App.bpm/r.div;const acc=r.k%r.div===0;r.m.play(r.n,Math.min(1,r.v*(acc?1:.75)),r.next,len*.55,{ac:acc&&r.v>.85});r.k++;r.next+=len;}});},15);
/* ---------- arp ---------- */
function arpInput(m,n,on){const A=m.sq.arp;if(on){if(A.latch&&m.held.size===0&&!m._arpAdd)m.arpHeld=[];m._arpAdd=true;if(!m.arpHeld.includes(n))m.arpHeld.push(n);m.held.add(n);}else{m.held.delete(n);if(m.held.size===0)m._arpAdd=false;if(!A.latch)m.arpHeld=m.arpHeld.filter(x=>x!==n);}}
function arpTick(m,g,t,dur){const A=m.sq.arp;const div=[2,1,.5,4][A.rate|0]||1;if(div>=1&&g%div!==0)return;const H=m.arpHeld;if(!H.length)return;let seq=[...H];if(A.mode!==5)seq.sort((a,b)=>a-b);const full=[];for(let o=0;o<(A.oct|0||1);o++)seq.forEach(n=>full.push(n+12*o));
 let list=full;if(A.mode===1)list=[...full].reverse();else if(A.mode===2)list=full.concat(full.slice(1,-1).reverse());else if(A.mode===3)list=[full[Math.floor(Math.random()*full.length)]];else if(A.mode===4)list=full.length>1?full.flatMap((n,i)=>i?[full[0],n]:[]):full;
 const n=list[(m.arpI++)%list.length];const d=dur*(div<1?.5:div)*A.gate;if(div<1){m.play(n,.8,t,d);const n2=list[(m.arpI++)%list.length];m.play(n2,.8,t+dur/2,d);}else m.play(n,.8,t,d);}
/* ---------- tombola ---------- */
function tomAdd(m,n,v){const tm=m.sq.tom;if(tm.balls.length>=12)tm.balls.shift();tm.balls.push({x:(Math.random()-.5)*.2,y:-.2,vx:(Math.random()-.5)*.4,vy:0,n,v,fl:0});}
function tomStep(m,dt){const tm=m.sq.tom;tm.ang=(tm.ang||0)+tm.rot*dt*2;const N=Math.max(3,tm.sides|0),R=0.8;
 for(const b of tm.balls){b.vy+=tm.grav*1.6*dt;b.x+=b.vx*dt;b.y+=b.vy*dt;b.fl=Math.max(0,b.fl-dt*4);
  for(let k=0;k<N;k++){const a=tm.ang+k*2*Math.PI/N+Math.PI/N;const nx=Math.cos(a),ny=Math.sin(a);const ap=R*Math.cos(Math.PI/N);const d=b.x*nx+b.y*ny;if(d>ap-tm.size*.3){const vn=b.vx*nx+b.vy*ny;if(vn>0){b.vx-=1.9*vn*nx;b.vy-=1.9*vn*ny;const tx=-ny,ty=nx;const wv=tm.rot*2*ap;b.vx+=tx*wv*.3;b.vy+=ty*wv*.3;b.x-=nx*(d-ap+tm.size*.3);b.y-=ny*(d-ap+tm.size*.3);if(Math.abs(vn)>.05){m.play(b.n,Math.min(1,.4+Math.abs(vn)*.6),0,.18);b.fl=1;}}}}}}
/* ---------- modulation (element / crank / midi) ---------- */
const SENS={tx:0,ty:0,mic:0,crank:0,cc:0,perm:false};
function modTick(){if(!App.started)return;App.rack.forEach(m=>{if(!m||!m.modsL)return;m.modsL.forEach((q,i)=>{if(q.src!=='ext')return;const tp=MODT[m.mods[q.slot].type];let v=0;if(tp==='element')v=m.mods[q.slot].sh>0?SENS.mic*2-1:SENS.tx;else if(tp==='crank')v=SENS.crank;else if(tp==='midi')v=SENS.cc*2-1;m.node.port.postMessage({t:'modv',i,v});});});
 if(App.micAn){const b=new Float32Array(256);App.micAn.getFloatTimeDomainData(b);let e=0;for(const x of b)e+=x*x;SENS.mic=Math.min(1,Math.sqrt(e/256)*6);}
 const now=performance.now()/1000;const dt=Math.min(.05,now-(App._lt||now));App._lt=now;App.rack.forEach(m=>{if(m&&m.seqType===2&&m.seqOn)tomStep(m,dt);});}
function enableElement(){if(SENS.perm)return;SENS.perm=true;const go=()=>window.addEventListener('deviceorientation',e=>{SENS.tx=Math.max(-1,Math.min(1,(e.gamma||0)/45));SENS.ty=Math.max(-1,Math.min(1,((e.beta||0)-30)/45));});
 if(window.DeviceOrientationEvent&&DeviceOrientationEvent.requestPermission)DeviceOrientationEvent.requestPermission().then(r=>{if(r==='granted')go();}).catch(()=>{});else go();
 App.getMic().then(m=>{if(m){App.micAn=AN(256);m.connect(App.micAn);}});}
function initMidi(){if(!navigator.requestMIDIAccess)return;navigator.requestMIDIAccess().then(acc=>{const bind=()=>{acc.inputs.forEach(inp=>inp.onmidimessage=e=>{const[s,a,b]=e.data;if(typeof midiIn2==='function'&&midiIn2(inp,s,a,b,e.timeStamp))return;const c=s&0xf0;const m=App.rack[App.sel];if(!m)return;if(c===0x90&&b>0)m.live(a,b/127,true);else if(c===0x80||(c===0x90&&b===0))m.live(a,0,false);else if(c===0xb0){SENS.cc=b/127;if(a===1)m.node.port.postMessage({t:'mw',v:b/127});}else if(c===0xe0){const v=((b<<7)|a)/8192-1;m.node.port.postMessage({t:'bend',v:v*2});}});typeof devRefresh==='function'&&devRefresh();};bind();acc.onstatechange=bind;App.midiIn=acc;}).catch(()=>{});}
/* ---------- midi fx ---------- */
const MFX=[
 {id:'arp',n:'arpeggiator',p:[['mode','mode',0,5,0,'sel',['up','down','up-down','random','pedal','as played']],['oct','octaves',1,4,1,'int'],['rate','rate',0,3,1,'sel',['1/8','1/16','1/32','1/4']],['gate','gate',.1,1,.6],['latch','latch',0,1,1,'sel',['off','on']]],
  make:(P,F)=>({held:[],i:0,proc(e,m){if(e.k==='on'){if(P.latch&&!F.anyHeld)this.held=[];F.anyHeld=(F.anyHeld||0)+1;if(!this.held.includes(e.n))this.held.push(e.n);return[];}F.anyHeld=Math.max(0,(F.anyHeld||1)-1);if(!P.latch)this.held=this.held.filter(x=>x!==e.n);return[];},
   tick(g,t,dur,m){const div=[2,1,.5,4][P.rate|0];if(div>=1&&g%div!==0)return;if(!isRunning()||!this.held.length)return;let s=[...this.held];if(P.mode!==5)s.sort((a,b)=>a-b);let f=[];for(let o=0;o<(P.oct|0);o++)s.forEach(n=>f.push(n+12*o));if(P.mode==1)f.reverse();else if(P.mode==2)f=f.concat(f.slice(1,-1).reverse());else if(P.mode==3)f=[f[Math.floor(Math.random()*f.length)]];else if(P.mode==4)f=f.length>1?f.flatMap((n,i)=>i?[f[0],n]:[]):f;
    const go=(tt)=>{const n=f[(this.i++)%f.length];m.raw({k:'on',n,v:.8,at:tt});m.raw({k:'off',n,at:tt+dur*Math.max(div,.5)*P.gate});};go(t);if(div<1)go(t+dur/2);}})},
 {id:'chordtrig',n:'chord trigger',p:[['type','chord',0,7,0,'sel',['maj','min','7','maj7','min7','sus4','power','add9']],['inv','inversion',0,2,0,'int'],['spread','spread oct',0,1,0,'sel',['close','open']]],make:P=>({map:{},proc(e){const C=[[0,4,7],[0,3,7],[0,4,7,10],[0,4,7,11],[0,3,7,10],[0,5,7],[0,7,12],[0,4,7,14]][P.type|0].slice();for(let k=0;k<(P.inv|0);k++){C.push(C.shift()+12);}if(P.spread>0&&C.length>2)C[1]+=12;
   if(e.k==='on'){const ns=C.map(c=>e.n+c);this.map[e.n]=ns;return ns.map(n=>Object.assign({},e,{n}));}const ns=this.map[e.n]||[e.n];delete this.map[e.n];return ns.map(n=>Object.assign({},e,{n}));}})},
 {id:'modifier',n:'modifier (ribbon > param)',p:[['tgt','target',0,3,0,'sel',['cutoff','reso','f.env','volume']],['depth','depth',-1,1,.6]],make:P=>({proc(e){return[e];},rib(v,m){const k=['cut','res','fe','vol'][P.tgt|0];const s=m.spec(k);if(!s)return;const base=m.p[k];let nv;if(s.c==='exp')nv=base*Math.pow(s.mx/s.mn,v*P.depth*0.5);else nv=base+v*P.depth*(s.mx-s.mn)*0.5;nv=Math.max(s.mn,Math.min(s.mx,nv));m.node.port.postMessage({t:'p',k,v:nv});}})},
 {id:'modulator',n:'modulator (lfo > param)',p:[['tgt','target',0,5,0,'sel',['cutoff','reso','pw','volume','pan spread','wave pos']],['rate','rate',0,5,2,'sel',['1/1','1/2','1/4','1/8','1/16','free 0.3hz']],['shape','shape',0,4,0,'sel',LFS],['depth','depth',0,1,.4]],make:(P,F)=>({proc(e){return[e];},apply(m){const k=['cut','res','o1pw','vol','spr','wp'][P.tgt|0];m.mods[1]={type:1,k,d:P.depth,rate:.3,div:P.rate<5?[4,2,1,.5,.25][P.rate|0]:0,sh:P.shape|0};m.sendMods();}})},
 {id:'nrep',n:'note repeater',p:[['n','repeats',1,8,3,'int'],['div','time',0,3,1,'sel',['1/8','1/16','1/8d','1/4']],['fb','vel decay',.2,1,.7],['tr','transpose',-12,12,0,'int']],make:P=>({proc(e){if(e.k!=='on')return[e];const d=[.5,.25,.75,1][P.div|0]*60/App.bpm;const at=e.at||X.currentTime;const out=[e];for(let k=1;k<=(P.n|0);k++){const n=e.n+P.tr*k,v=e.v*Math.pow(P.fb,k);out.push({k:'on',n,v,at:at+d*k},{k:'off',n,at:at+d*k+d*.7});}return out;}})},
 {id:'rand',n:'randomizer',p:[['pr','pitch range',0,12,2,'int'],['prob','probability',0,1,.3],['vr','velocity',0,1,.3],['sc','scale lock',0,1,1,'sel',['off','on']]],make:P=>({map:{},proc(e){if(e.k==='on'){let n=e.n;if(Math.random()<P.prob){n+=Math.round((Math.random()*2-1)*P.pr);if(P.sc>0)n=snapScale(n);}this.map[e.n]=n;return[Object.assign({},e,{n,v:Math.max(.05,Math.min(1,e.v+(Math.random()*2-1)*P.vr))})];}const n=this.map[e.n]??e.n;delete this.map[e.n];return[Object.assign({},e,{n})];}})},
 {id:'script',n:'scripter',p:[['a','param a',0,1,.5],['b','param b',0,1,.5]],code:'// e = {k:"on"|"off", n, v, at}  P.a P.b\n// return an array of events\nif (e.k=="on") return [e, {k:"on",n:e.n+7,v:e.v*P.a,at:e.at}];\nreturn [e, {k:"off",n:e.n+7,at:e.at}];',make:(P,F)=>{let fn=null;const comp=()=>{try{fn=new Function('e','P','m',F.code);}catch(err){fn=null;UI.toast&&toast('script error: '+err.message);}};comp();F.recompile=comp;return{proc(e,m){if(!fn)return[e];try{const r=fn(Object.assign({},e),P,m);return Array.isArray(r)?r:[e];}catch(err){return[e];}}};}},
 {id:'transp',n:'transposer',p:[['semi','transpose',-24,24,0,'int'],['lock','scale lock',0,1,0,'sel',['off','on']]],make:P=>({map:{},proc(e){if(e.k==='on'){let n=e.n+(P.semi|0);if(P.lock>0)n=snapScale(n);this.map[e.n]=n;return[Object.assign({},e,{n})];}const n=this.map[e.n]??e.n+(P.semi|0);delete this.map[e.n];return[Object.assign({},e,{n})];}})},
 {id:'velp',n:'velocity processor',p:[['mode','mode',0,3,0,'sel',['scale','compress','fixed','invert']],['amt','amount',0,2,1],['off','offset',-1,1,0]],make:P=>({proc(e){if(e.k!=='on')return[e];let v=e.v;switch(P.mode|0){case 0:v=v*P.amt+P.off;break;case 1:v=.5+(v-.5)*(1-P.amt*.5)+P.off;break;case 2:v=P.amt*.5;break;case 3:v=1-v+P.off;}return[Object.assign({},e,{v:Math.max(.02,Math.min(1,v))})];}})}];
const MFXD={};MFX.forEach(d=>{d.p=d.p.map(a=>({k:a[0],l:a[1],mn:a[2],mx:a[3],d:a[4],c:a[5]||'lin',o:a[6]}));MFXD[d.id]=d;});
function makeMfx(id,P,byp){const d=MFXD[id];if(!d)return null;const F={id,d,P:{},byp:!!byp,code:d.code};d.p.forEach(q=>F.P[q.k]=P&&P[q.k]!=null?P[q.k]:q.d);if(P&&P._code)F.code=P._code;const o=d.make(F.P,F);F.proc=(e,m)=>o.proc(e,m);if(o.tick)F.tick=(g,t,dur,m)=>o.tick(g,t,dur,m);F.obj=o;F.set=(k,v,m)=>{F.P[k]=v;if(o.apply&&m)o.apply(m);};return F;}
function snapScale(n){const sc=SCALES[App.scale][1];const r=((n-App.key)%12+12)%12;let best=sc[0],bd=99;sc.forEach(s=>{const d=Math.min(Math.abs(s-r),12-Math.abs(s-r));if(d<bd){bd=d;best=s;}});let out=n-r+best;if(best-r>6)out-=12;if(r-best>6)out+=12;return out;}
function scaleNote(deg,base){const sc=SCALES[App.scale][1];const L=sc.length;const o=Math.floor(deg/L);return base+App.key+sc[((deg%L)+L)%L]+12*o;}
/* ---------- autosampler ---------- */
App.autoSample=function(inst,cap){const host=App.rack.find(m=>m&&m.chain.fx.includes(inst));if(!host){toast('auto sampler는 랙 머신 체인에 넣어야 함');return;}const P=inst.P;const notes=[];for(let n=P.lo;n<=P.hi;n+=P.step)notes.push(n);let k=0;const regs=[];toast('auto sampling '+notes.length+' notes');
 const next=()=>{if(k>=notes.length){let slot=App.rack.findIndex((m,i)=>i!==host.slot&&m&&m.id==='s1000');if(slot<0)slot=(host.slot+1)%8;const m=App.rack[slot];m.dispose();App.rack[slot]=new Machine(slot,'s1000');routeRec();regs.sort((a,b)=>a.root-b.root);regs.forEach((r,i)=>{r.lo=i?Math.floor((regs[i-1].root+r.root)/2)+1:0;r.hi=i<regs.length-1?Math.floor((r.root+regs[i+1].root)/2):127;});App.rack[slot].setRegions(regs);inst.P.run=0;toast('slot '+(slot+1)+'에 sfz 멀티샘플 생성');UI.render&&UI.render();return;}
  const n=notes[k++];cap.port.onmessage=e=>{if(e.data.t!=='cap')return;let d=e.data.d;let s=0;while(s<d.length&&Math.abs(d[s])<1e-3)s++;d=d.slice(s);let mx=0;for(const x of d)mx=Math.max(mx,Math.abs(x));if(mx>0)for(let i=0;i<d.length;i++)d[i]/=mx*1.1;regs.push({d,sr:X.sampleRate,root:n,lo:n,hi:n,ls:-1,le:-1,g:1});setTimeout(next,60);};
  cap.port.postMessage({t:'cap',on:true,max:P.len+1.5});host.raw({k:'on',n,v:.85,at:0});setTimeout(()=>host.raw({k:'off',n,at:0}),P.len*1000);setTimeout(()=>cap.port.postMessage({t:'cap',on:false}),(P.len+1.2)*1000);};next();};
/* ---------- files ---------- */
async function decodeFile(f){const ab=await f.arrayBuffer();const b=await X.decodeAudioData(ab.slice(0));const n=b.length,d=new Float32Array(n);for(let c=0;c<b.numberOfChannels;c++){const ch=b.getChannelData(c);for(let i=0;i<n;i++)d[i]+=ch[i]/b.numberOfChannels;}return{d,sr:b.sampleRate,buf:b};}
function parseSfz(txt){const R=[];let grp={},cur=null;const kv=s=>{const o={};s.replace(/(\w+)=([^\s]+(?:\s(?!\w+=)[^\s<]+)*)/g,(m,k,v)=>{o[k]=v.trim();});return o;};txt=txt.replace(/\/\/.*$/gm,'');txt.split(/(?=<)/).forEach(blk=>{const m=blk.match(/^<(\w+)>([\s\S]*)/);if(!m)return;const o=kv(m[2]);if(m[1]==='group'){grp=o;}else if(m[1]==='region'){R.push(Object.assign({},grp,o));}});return R;}
const NOTEMAP={c:0,d:2,e:4,f:5,g:7,a:9,b:11};function sfzNote(v){if(v==null)return null;if(/^\d+$/.test(v))return+v;const m=String(v).toLowerCase().match(/^([a-g])(#|b)?(-?\d)$/);if(!m)return null;return NOTEMAP[m[1]]+(m[2]==='#'?1:m[2]==='b'?-1:0)+(+m[3]+1)*12;}
async function loadSamplerFiles(m,files){files=[...files];const sfz=files.find(f=>/\.sfz$/i.test(f.name));const auds=files.filter(f=>!/\.sfz$/i.test(f.name));if(sfz){const regs=parseSfz(await sfz.text());const R=[];for(const r of regs){const nm=(r.sample||'').split(/[\\/]/).pop();const f=auds.find(a=>a.name===nm);if(!f)continue;const s=await decodeFile(f);const root=sfzNote(r.pitch_keycenter)??sfzNote(r.key)??60;
   R.push({d:s.d,sr:s.sr,root,lo:sfzNote(r.lokey)??sfzNote(r.key)??0,hi:sfzNote(r.hikey)??sfzNote(r.key)??127,lv:+(r.lovel||0),hv:+(r.hivel||127),tn:+(r.tune||0),g:Math.pow(10,(+(r.volume||0))/20),ls:r.loop_start?+r.loop_start:-1,le:r.loop_end?+r.loop_end:-1,lm:(r.loop_mode||'').includes('loop_continuous')?1:0});}if(R.length){m.setRegions(R);toast('sfz '+R.length+' regions');}else toast('sfz 샘플 파일을 함께 선택하세요');return;}
 if(m.model.samp==='drum'){const R=m.reg?m.reg.slice():defaultDrumKit();let pad=App.selPad;for(const f of auds){const s=await decodeFile(f);R[pad]={d:s.d,sr:s.sr,root:36+pad,lo:36+pad,hi:36+pad,fix:true,ls:-1,le:-1};pad=(pad+1)%16;}m.setRegions(R);return;}
 const s=await decodeFile(auds[0]);m.setRegions([{d:s.d,sr:s.sr,root:m.p.root||60,lo:0,hi:127,ls:-1,le:-1}]);toast(auds[0].name);}
function parseMod(ab){const u=new Uint8Array(ab);const str=(o,n)=>String.fromCharCode(...u.slice(o,o+n)).replace(/\0.*$/,'');const tag=str(1080,4);let nch=4;if(/^\d\dCH$/.test(tag))nch=+tag.slice(0,2);else if(/^\dCHN$/.test(tag))nch=+tag[0];else if(tag==='CD81'||tag==='OKTA')nch=8;
 const smp=[];for(let i=0;i<31;i++){const o=20+i*30;const len=((u[o+22]<<8)|u[o+23])*2;let ft=u[o+24]&15;if(ft>7)ft-=16;const vol=Math.min(64,u[o+25]);const ls=((u[o+26]<<8)|u[o+27])*2,ll=((u[o+28]<<8)|u[o+29])*2;smp.push({len,ft,vol,ls,ll});}
 const len=u[950],rst=u[951]>=len?0:u[951];const ord=[...u.slice(952,952+128)];let np=0;for(let i=0;i<128;i++)np=Math.max(np,ord[i]+1);const pats=[];let off=1084;for(let p=0;p<np;p++){pats.push(u.slice(off,off+64*nch*4));off+=64*nch*4;}
 smp.forEach(s=>{const d=new Float32Array(s.len+1);for(let i=0;i<s.len&&off+i<u.length;i++){const b=u[off+i];d[i]=(b>127?b-256:b)/128;}off+=s.len;s.d=d;s.end=s.ll>2?Math.min(s.len,s.ls+s.ll):s.len;});return{nch,smp,ord:ord.slice(0,len),len,rst,pats,name:str(0,20)};}
/* ---------- save / load / export ---------- */
function idb(){return new Promise((res,rej)=>{try{const r=indexedDB.open('or4',1);r.onupgradeneeded=()=>r.result.createObjectStore('p');r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);}catch(e){rej(e);}});}
function getTracks(){return new Promise(res=>{const id=Math.random();App.onTracks=m=>{if(m.id===id)res(m.tr);};App.tape.port.postMessage({t:'get',id});});}
async function projectObj(){const tr=await getTracks();return{v:1,bpm:App.bpm,swing:App.swing,key:App.key,scale:App.scale,T:{loop:T.loop,track:T.track,rmode:T.rmode,src:T.src,tr:T.tr,style:T.style,snap:T.snap,lat:T.lat},rack:App.rack.map(m=>m?m.save():null),sa:App.sendA.save(),sb:App.sendB.save(),ms:App.master.save(),mvol:App.mVol.gain.value,song:{on:SONG.on,cells:SONG.cells,len:SONG.len,end:SONG.end},ts:App.ts,tm:App.tmap,tb:App.tb,tape:tr,up:upAll(),date:Date.now()};}
async function saveProject(slot){const o=await projectObj();
 const db=await idb();return new Promise((res,rej)=>{const tx=db.transaction('p','readwrite');tx.objectStore('p').put(o,'slot'+slot);tx.oncomplete=()=>res(true);tx.onerror=()=>rej(tx.error);});}
async function listSlots(){try{const db=await idb();return await Promise.all([1,2,3,4,'auto'].map(s=>new Promise(res=>{const r=db.transaction('p').objectStore('p').get('slot'+s);r.onsuccess=()=>res(r.result?{s,date:r.result.date,bpm:r.result.bpm}:{s});r.onerror=()=>res({s});})));}catch(e){return[1,2,3,4,'auto'].map(s=>({s}));}}
async function loadProject(slot){const db=await idb();const o=await new Promise(res=>{const r=db.transaction('p').objectStore('p').get('slot'+slot);r.onsuccess=()=>res(r.result);r.onerror=()=>res(null);});if(!o)return false;return applyProject(o);}
function applyProject(o){stop();
 App.bpm=o.bpm;App.swing=o.swing;App.key=o.key;App.scale=o.scale;Object.assign(T,{loop:o.T.loop,track:o.T.track,rmode:o.T.rmode,snap:o.T.snap,lat:o.T.lat||0});T.arm.fill(0);if(o.T.src)T.src=o.T.src.slice();o.T.tr.forEach((t,i)=>{T.tr[i]=Object.assign({},TRD,t);['vol','pan','lo','mid','mf','hi','sa','sb'].forEach(k=>tapeStrip(i,k));});setStyle(o.T.style||0);updateSolo();
 o.rack.forEach((q,i)=>{if(!q)return;if(App.rack[i])App.rack[i].dispose();App.rack[i]=new Machine(i,q.id);App.rack[i].load(q);});App.sendA.load(o.sa);App.sendB.load(o.sb);App.master.load(o.ms);App.mVol.gain.value=o.mvol??.9;Object.assign(SONG,{end:0},o.song||{});SONG.cells=[...Array(8)].map((_,i)=>{const c=(SONG.cells[i]||[]).slice(0,SMAX).map(v=>v==null?-1:v);while(c.length<64)c.push(-1);return c;});SONG.len=Math.max(1,Math.min(SMAX,SONG.len|0||16));App.ts=o.ts||[4,4];App.tmap=o.tm||[];App.tb=o.tb||o.bpm;
 /* 프로젝트에 들어 있던 내 프리셋은 이름이 겹치지 않는 것만 더한다 */if(o.up&&typeof upAll==='function'){const all=upAll();for(const id in o.up){const L=all[id]||(all[id]=[]);(o.up[id]||[]).forEach(q=>{if(q&&q.n&&!L.some(x=>x.n===q.n))L.push(q);});}upPut(all);}
 App.tape.port.postMessage({t:'set',tr:o.tape});sendLoop();sendRec();bpmChanged();scRefresh();return true;}
function bpmChanged(){App.rack.forEach(m=>{if(!m)return;m.syncLfo();if(m.model.e!=='rom')m.node.port.postMessage({t:'p',k:'bpm',v:App.bpm});m.chain.fx.forEach(f=>f.bpm());m.midi.forEach(f=>{if(f.obj.apply)f.obj.apply(m);});});[App.master,App.sendA,App.sendB].forEach(c=>c.fx.forEach(f=>f.bpm()));}
/* 16비트 스테레오 wav. 넘치면 0.98에 맞춰 줄인다 */
function wavBlob(L,R,sr){const last=L.length;let pk=0;for(let i=0;i<last;i++)pk=Math.max(pk,Math.abs(L[i]),Math.abs(R[i]));const g=pk>0.98?0.98/pk:1;const buf=new ArrayBuffer(44+last*4),v=new DataView(buf);const ws=(o,s)=>{for(let i=0;i<s.length;i++)v.setUint8(o+i,s.charCodeAt(i));};
 ws(0,'RIFF');v.setUint32(4,36+last*4,true);ws(8,'WAVE');ws(12,'fmt ');v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,2,true);v.setUint32(24,sr,true);v.setUint32(28,sr*4,true);v.setUint16(32,4,true);v.setUint16(34,16,true);ws(36,'data');v.setUint32(40,last*4,true);
 let o=44;for(let i=0;i<last;i++){v.setInt16(o,Math.max(-1,Math.min(1,L[i]*g))*32767,true);v.setInt16(o+2,Math.max(-1,Math.min(1,R[i]*g))*32767,true);o+=4;}return new Blob([buf],{type:'audio/wav'});}
/* 마스터 녹음: 처음부터 재생하면서 마스터 출력(이펙트, 마스터 체인, 랙과 테이프 모두)을 실시간으로 담는다.
   다시 부르면 멈추고 wav를 돌려준다. 테이프에 녹음된 것이 있으면 그 끝에서 2초 뒤 저절로 멈춘다 */
const MREC={on:false,t:null};
async function masterRec(done){if(MREC.on){clearTimeout(MREC.t);MREC.on=false;stop();App.mcap.port.postMessage({t:'cap',on:false});return;}
 const tr=await getTracks();let last=0;tr.forEach(list=>list.forEach(([i])=>last=Math.max(last,(i+1)*4096)));
 MREC.on=true;App.onMCap=(l,r)=>{App.onMCap=null;let e=l.length;while(e>0&&Math.abs(l[e-1])<1e-5&&Math.abs(r[e-1])<1e-5)e--;done(e?wavBlob(l.subarray(0,e),r.subarray(0,e),X.sampleRate):null);};
 stop();locate(0);App.mcap.port.postMessage({t:'cap',on:true,st:true,max:1800});setTimeout(()=>play(),80);
 if(last)MREC.t=setTimeout(()=>{if(MREC.on)masterRec(done);},(last/X.sampleRate/Math.max(.1,T.tspd||1)+2.2)*1000);}
/* 프로젝트 파일(.capsule): JSON과 Float32 등 숫자 배열을 한 파일에. 앞 8바이트 'CAPSULE1', 4바이트 JSON 길이, JSON, 4바이트 정렬, 배열 데이터 */
async function projectBlob(){const o=await projectObj();const bins=[];let off=0;
 const json=JSON.stringify(o,(k,v)=>{if(ArrayBuffer.isView(v)&&!(v instanceof DataView)){const b=new Uint8Array(v.buffer,v.byteOffset,v.byteLength).slice();const r={__ta:v.constructor.name,o:off,n:b.byteLength};bins.push(b);off+=b.byteLength;off=(off+3)&~3;if(b.byteLength%4)bins.push(new Uint8Array(4-b.byteLength%4));return r;}if(v instanceof Set)return[...v];return v;});
 const jb=new TextEncoder().encode(json);const hd=new Uint8Array(12);hd.set(new TextEncoder().encode('CAPSULE1'));new DataView(hd.buffer).setUint32(8,jb.length,true);const pad=new Uint8Array((4-(12+jb.length)%4)%4);
 return new Blob([hd,jb,pad,...bins],{type:'application/octet-stream'});}
async function projectFromBlob(blob){const a=new Uint8Array(await blob.arrayBuffer());if(new TextDecoder().decode(a.subarray(0,8))!=='CAPSULE1')throw new Error('not a capsule file');const n=new DataView(a.buffer).getUint32(8,true);const j0=12,b0=j0+n+((4-(12+n)%4)%4);
 const o=JSON.parse(new TextDecoder().decode(a.subarray(j0,j0+n)),(k,v)=>{if(v&&v.__ta){const C=self[v.__ta]||Float32Array;const b=a.slice(b0+v.o,b0+v.o+v.n);return new C(b.buffer);}return v;});return applyProject(o);}
/* 자동 저장: 2분마다, 그리고 창을 떠날 때 'auto' 칸에. 브라우저가 저장소를 지우지 않도록 persist 요청 */
App.dirty=false;function markDirty(){App.dirty=true;}
async function autoSave(){if(!App.started||!App.dirty||MREC.on)return;App.dirty=false;try{await saveProject('auto');}catch(e){App.dirty=true;}}
setInterval(autoSave,120000);document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')autoSave();});
try{navigator.storage&&navigator.storage.persist&&navigator.storage.persist();}catch(e){}
async function exportWav(){const tr=await getTracks();const sr=X.sampleRate;let last=0;tr.forEach(list=>list.forEach(([i])=>last=Math.max(last,(i+1)*4096)));if(!last)return null;const L=new Float32Array(last),R=new Float32Array(last);const any=T.tr.some(t=>t.solo);
 /* 스테레오 페이지(L R 번갈아). 팬은 StereoPannerNode의 스테레오 입력 식과 같게(가운데에서 그대로) */
 tr.forEach((list,t)=>{const st=T.tr[t];if(st.mute||(any&&!st.solo))return;const pn=st.pan,x=(pn<=0?pn+1:pn)*Math.PI/2,gl=Math.cos(x),gr=Math.sin(x),v=st.vol;
  /* EQ가 걸린 트랙은 이어진 버퍼로 펼쳐 바이쿼드를 돌린다(센드와 테이프 스타일은 내보내기에 들어가지 않음) */
  if(st.lo||st.mid||st.hi){const a=new Float32Array(last),b=new Float32Array(last);list.forEach(([i,d])=>{const o=i*4096,st2=d.length>=8192;for(let k=0;k<4096;k++){a[o+k]=st2?d[2*k]:d[k];b[o+k]=st2?d[2*k+1]:d[k];}});
   [a,b].forEach(x=>{if(st.lo)bqRun(x,'ls',120,.707,st.lo,sr);if(st.mid)bqRun(x,'pk',st.mf||1000,.8,st.mid,sr);if(st.hi)bqRun(x,'hs',6000,.707,st.hi,sr);});
   for(let k=0;k<last;k++){const l=a[k],r=b[k];if(pn<=0){L[k]+=(l+r*gl)*v;R[k]+=r*gr*v;}else{L[k]+=l*gl*v;R[k]+=(r+l*gr)*v;}}return;}
  list.forEach(([i,d])=>{const o=i*4096,st2=d.length>=8192;for(let k=0;k<4096;k++){const l=st2?d[2*k]:d[k],r=st2?d[2*k+1]:d[k];if(pn<=0){L[o+k]+=(l+r*gl)*v;R[o+k]+=r*gr*v;}else{L[o+k]+=l*gl*v;R[o+k]+=(r+l*gr)*v;}}});});
 return wavBlob(L,R,sr);}
/* RBJ 바이쿼드(Web Audio BiquadFilterNode와 같은 식, 셸프는 기울기 S=1), 제자리 처리 */
function bqRun(x,t,f,q,gd,sr){const w=2*Math.PI*f/sr,cs=Math.cos(w),sn=Math.sin(w),A=Math.pow(10,gd/40);let b0,b1,b2,a0,a1,a2;
 if(t==='pk'){const al=sn/(2*q);b0=1+al*A;b1=-2*cs;b2=1-al*A;a0=1+al/A;a1=-2*cs;a2=1-al/A;}
 else{const s=2*Math.sqrt(A)*sn/2*Math.SQRT2,u=t==='ls'?1:-1;b0=A*((A+1)-u*(A-1)*cs+s);b1=u*2*A*((A-1)-u*(A+1)*cs);b2=A*((A+1)-u*(A-1)*cs-s);a0=(A+1)+u*(A-1)*cs+s;a1=-u*2*((A-1)+u*(A+1)*cs);a2=(A+1)+u*(A-1)*cs-s;}
 b0/=a0;b1/=a0;b2/=a0;a1/=a0;a2/=a0;let z1=0,z2=0;for(let i=0;i<x.length;i++){const xi=x[i],y=b0*xi+z1;z1=b1*xi-a1*y+z2;z2=b2*xi-a2*y;x[i]=y;}}
function crc32(u){let c,t=crc32.t;if(!t){t=crc32.t=new Uint32Array(256);for(let n=0;n<256;n++){c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;t[n]=c>>>0;}}let crc=0xffffffff;for(let i=0;i<u.length;i++)crc=t[(crc^u[i])&255]^(crc>>>8);return(crc^0xffffffff)>>>0;}
async function zipOne(name,blob){const d=new Uint8Array(await blob.arrayBuffer());const nm=new TextEncoder().encode(name);const crc=crc32(d);const lh=new DataView(new ArrayBuffer(30));lh.setUint32(0,0x04034b50,true);lh.setUint16(4,20,true);lh.setUint32(14,crc,true);lh.setUint32(18,d.length,true);lh.setUint32(22,d.length,true);lh.setUint16(26,nm.length,true);
 const ch=new DataView(new ArrayBuffer(46));ch.setUint32(0,0x02014b50,true);ch.setUint16(4,20,true);ch.setUint16(6,20,true);ch.setUint32(16,crc,true);ch.setUint32(20,d.length,true);ch.setUint32(24,d.length,true);ch.setUint16(28,nm.length,true);ch.setUint32(42,0,true);
 const cdOff=30+nm.length+d.length,cdLen=46+nm.length;const e=new DataView(new ArrayBuffer(22));e.setUint32(0,0x06054b50,true);e.setUint16(8,1,true);e.setUint16(10,1,true);e.setUint32(12,cdLen,true);e.setUint32(16,cdOff,true);return new Blob([lh,nm,d,ch,nm,e],{type:'application/zip'});}
/* ---------- dice ---------- */
function rnd(a,b){return a+Math.random()*(b-a);}
function diceSpec(s,cur,amt){if(!s)return cur;amt=amt??1;if(s.c==='sel'||s.c==='int'){if(Math.random()>amt*0.7)return cur;return Math.round(rnd(s.mn,s.mx));}const n=norm(s,cur);const t=Math.max(0,Math.min(1,n+(Math.random()*2-1)*amt*0.6));return denorm(s,amt>=1?rnd(.12,.88):t);}
const NODICE=new Set(['vol','tune','root','smp','prog','bits','mode','kit','em','chip','clk','con','alg','sync2','interp','st','en']);
function diceMachine(m,keys,amt){if(m.model.e==='rom'){m.setP('prog',Math.floor(Math.random()*(m.model.rom==='gm'?128:20)));return;}keys.forEach(k=>{if(!k||NODICE.has(k)&&amt>=1&&keys.length>4)return;const s=m.spec(k);if(!s)return;m.setP(k,diceSpec(s,m.p[k],amt));});}
function dicePattern(m){const pat=m.pats[m.cur];const drum=isDrum(m);const base=App.oct*12;const G=i=>gmNote(m,i);for(let i=0;i<pat.len;i++){const st=pat.st[i];st.n=[];st.a=0;st.s=0;
  if(drum){if(i%4===0&&Math.random()<.85)st.n.push(G(0));if(i%8===4&&Math.random()<.9)st.n.push(G(2));if(i%2===0&&Math.random()<.7)st.n.push(G(5));if(Math.random()<.12)st.n.push(G([3,4,6,8,9,12,13][Math.floor(Math.random()*7)]));st.a=Math.random()<.15?1:0;}
  else if(Math.random()<.5){const deg=Math.floor(Math.random()*8)-(Math.random()<.3?7:0);st.n.push(scaleNote(deg,base));st.a=Math.random()<.2?1:0;st.s=m.model.acc&&Math.random()<.25?1:0;}}}
function diceChords(){const L=[[0,3,4,4],[0,5,3,4],[0,4,5,3],[5,3,0,4],[1,4,0,0],[0,5,1,4],[0,2,5,4],[3,4,2,5]];return L[Math.floor(Math.random()*L.length)];}
function norm(s,v){if(s.c==='exp')return Math.log(v/s.mn)/Math.log(s.mx/s.mn);if(s.c==='pow')return Math.cbrt(Math.max(0,(v-s.mn)/(s.mx-s.mn)));return(v-s.mn)/(s.mx-s.mn);}
function denorm(s,x){x=Math.max(0,Math.min(1,x));let v;if(s.c==='exp')v=s.mn*Math.pow(s.mx/s.mn,x);else if(s.c==='pow')v=s.mn+(s.mx-s.mn)*x*x*x;else v=s.mn+(s.mx-s.mn)*x;if(s.c==='int'||s.c==='sel')v=Math.round(v);return v;}
function fmtV(s,v){if(!s)return'';if(s.c==='sel')return s.o?String(s.o[Math.round(v)]??v):String(v);if(s.c==='int')return(s.k==='root'||s.k==='note')?nn(v):String(Math.round(v));const l=s.l;
 if(/cutoff|freq|cut|hz|f$|base|center|frequency|high cut|low cut|lc$|hc$|lo$|hi$|^f\./.test(s.k)||/freq|cut|hz|center|base|tone|body/.test(l)){if(s.mx>200)return hzD(v);}
 if(/ms/.test(l))return v.toFixed(v<10?1:0);if(s.c==='exp'&&s.mx<=60&&/atk|dec|rel|attack|decay|release|time|length|glide|f\.|pre/.test(s.k+l))return v<1?(v*1000).toFixed(0)+'ms':v.toFixed(2)+'s';
 if(/db|gain|threshold|ceiling|level db|lg|hg|mg|g\d/.test(l+s.k)&&s.mn<0)return(v>0?'+':'')+v.toFixed(1);if(s.mx<=1.5&&s.mn>=-1)return(v*100).toFixed(0);return Math.abs(v)<10?v.toFixed(2):v.toFixed(0);}
