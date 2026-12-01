/* ===== 설정 화면(액정 안 'set' 모드): 템포, 탭 템포, 프리카운트, 메트로놈, 오디오 입출력 장치, MIDI 입력·채널·클럭 출력
   그리고 박자 기준(App.bref): 악기 LFO를 마디에 맞물리게 하는 공용 시계 =====
   - 액정 오른쪽 위 bpm 글자를 누르면 열린다(file 메뉴의 settings로도). 노브 4개로 값, 액정 아래 키로 tap, ÷2, ×2
   - 설정은 이 브라우저에 기억한다(PREF 'cfg') */
const CFG=Object.assign({cin:1,cinWhen:0,mRec:0,outDev:'',inDev:'',mon:0,midiIn:'',midiCh:0,clk:0},PREF.get('cfg',{}));
function cfgSave(){PREF.set('cfg',CFG);}
const DEV={out:[{id:'',n:'system default'}],in:[{id:'',n:'system default'}],midi:[{id:'',n:'all inputs'}],mo:[{id:'',n:'off'}],sink:false};

/* ---------- 박자 기준 ----------
   App.bref = {t: AudioContext 시각, b: 그 시각의 박 위치, bpm}. 재생을 시작하거나 루프가 되감길 때, bpm이 바뀔 때 새로 잡는다.
   멈춰 있을 때도 같은 bpm으로 계속 흐르므로 정지 상태에서도 LFO가 박자에 맞는다 */
App.bref={t:0,b:0,bpm:App.bpm};
function beatNow(t){const B=App.bref;return B.b+(t-B.t)*B.bpm/60;}
function beatRef(t,b){if(!X)return;if(t==null)t=X.currentTime;if(b==null)b=beatNow(t);App.bref={t,b,bpm:App.bpm};App.rack.forEach(m=>{if(m&&m.node)m.node.port.postMessage({t:'beat',at:t,b,bpm:App.bpm});});}
{const sc=startClock;startClock=function(at,clock,pos){sc(at,clock,pos);beatRef(at,clock==='tape'?stepOfPos(pos)/4:0);midiClockStart(at,pos);};}
{const bc=bpmChanged;bpmChanged=function(){bc();beatRef();};}
{const st=stop;stop=function(){const was=isRunning();st();if(was)midiSend([0xfc]);};}
{const sf=seqFree;seqFree=function(on){const was=isRunning();sf(on);if(was&&!isRunning())midiSend([0xfc]);};}
{const fs=fireStep;fireStep=function(g,t){if(SONG.on&&SONG.end===1&&g>=SONG.len*spb()){fs(g,t);return;}fs(g,t);midiClockStep(t,g);};}
/* 템포 맵이 있으면 지금 위치에 걸린 템포(1마디면 기본 템포)를 바꾼다(timing.js tempoBase) */
function setBpm(v){const nb=Math.max(40,Math.min(240,Math.round(v*10)/10));if(nb===App.bpm)return;tempoBase(nb);}
function bpmStr(tp){return App.bpm.toFixed(1)+' bpm  '+String(tp).split('  ')[0];}

/* ---------- 탭 템포: 마지막 탭들의 간격 평균(2초 넘게 쉬면 새로 셈) ---------- */
const TAP={t:[]};
function tapTempo(){const n=performance.now();if(TAP.t.length&&n-TAP.t[TAP.t.length-1]>2000)TAP.t=[];TAP.t.push(n);if(TAP.t.length>6)TAP.t.shift();TAP.flash=n;
 if(TAP.t.length>=2){const d=(TAP.t[TAP.t.length-1]-TAP.t[0])/(TAP.t.length-1);setBpm(60000/d);}}

/* ---------- 프리카운트 ----------
   녹음 대기 중(또는 '매번')이면 play를 눌렀을 때 정한 마디 수만큼 메트로놈을 먼저 치고, 그 박에 정확히 맞춰 테이프와 시퀀서가 들어간다 */
function wantCountIn(){return CFG.cin>0&&(CFG.cinWhen===1||T.armed);}
{const p0=play;play=function(at0){if(!App.started||T.playing)return;if(at0||!wantCountIn()){p0(at0);return;}
 /* 박자표를 따른다: 3/4면 한 마디에 3번, 6/8이면 점4분음표로 2번 */const nb=spb()/bstep(),x0=stepOfPos(T.stopPos),beat=stepSec(x0)*bstep(),n=CFG.cin*nb,t0=X.currentTime+0.08;const nodes=[];for(let k=0;k<n;k++)nodes.push(click(t0+k*beat,k%nb===0));
 p0(t0+n*beat);T.cinN=nodes;T.cinT0=t0;T.cinBeats=n;T.cinBeat=beat;T.cinNb=nb;};}
function drawCountIn(g,W,H,Ly){if(!T.playing||!T.cinN||!X||X.currentTime>=(T.startAt||0))return;const beat=T.cinBeat||60/App.bpm,nb=T.cinNb||4;const left=Math.ceil((T.startAt-X.currentTime)/beat-1e-6);const k=T.cinBeats-left;if(k<0)return;
 const R=Math.min(Ly.sw,Ly.sh)*.32,cx=W/2,cy=Ly.sy+Ly.sh*.5;g.fillStyle='rgba(0,0,0,.78)';g.fillRect(Ly.sx,Ly.sy,Ly.sw,Ly.sh);
 const fr=1-((X.currentTime-T.cinT0)/beat-k);g.strokeStyle='#e0362a';g.lineWidth=Math.max(2,R*.05);g.beginPath();g.arc(cx,cy,R,-Math.PI/2,-Math.PI/2+Math.PI*2*Math.max(0,Math.min(1,fr)));g.stroke();
 g.font=FONTM(R*1.05);g.fillStyle='#ececec';g.textAlign='center';g.fillText(String(((left-1)%nb)+1),cx,cy+R*.36);g.textAlign='left';
 T_(g,(T.armed?'rec':'play')+'  ·  count-in',cx,cy+R+Ly.u*.06,Ly.u*.045,'#e0362a','center');}

/* ---------- MIDI 출력 장치 ---------- */
function midiOuts(){const a=App.midiIn;if(!a||!a.outputs)return[];const L=[];a.outputs.forEach(o=>L.push(o));return L;}
function midiTs(t){return performance.now()+(t-X.currentTime)*1000;}
/* midiSend, midiClockStart, midiClockStep, SPP, 클럭 입력은 timing.js */
/* MIDI 입력 거르기: 고른 장치와 채널만 받는다. true면 버림 */
function midiInHook(inp,s){if(CFG.midiIn&&inp.id!==CFG.midiIn)return true;if(CFG.midiCh&&s<0xf0&&(s&15)!==CFG.midiCh-1)return true;return false;}

/* ---------- 오디오 장치 ---------- */
let _devT=0;
async function devRefresh(){try{DEV.sink=!!(X&&X.setSinkId);let L=[];if(navigator.mediaDevices&&navigator.mediaDevices.enumerateDevices)L=await navigator.mediaDevices.enumerateDevices();
  const o=L.filter(d=>d.kind==='audiooutput'&&d.deviceId!=='default'),i=L.filter(d=>d.kind==='audioinput'&&d.deviceId!=='default');
  DEV.out=[{id:'',n:'system default'},...o.map((d,k)=>({id:d.deviceId,n:d.label||'output '+(k+1)}))];DEV.in=[{id:'',n:'system default'},...i.map((d,k)=>({id:d.deviceId,n:d.label||'input '+(k+1)}))];}catch(e){}
 const mi=[{id:'',n:'all inputs'}];if(App.midiIn)App.midiIn.inputs.forEach(p=>mi.push({id:p.id,n:p.name||'midi in'}));DEV.midi=mi;DEV.mo=midiOutList();}
function devIdx(list,id){return Math.max(0,list.findIndex(d=>d.id===id));}
function setOutDev(i){const d=DEV.out[i]||DEV.out[0];CFG.outDev=d.id;cfgSave();clearTimeout(_devT);_devT=setTimeout(()=>{if(!X||!X.setSinkId){toast('이 브라우저는 출력 장치를 바꿀 수 없음(크롬에서 됨)');return;}X.setSinkId(d.id).then(()=>toast('out · '+d.n)).catch(()=>toast('출력 장치를 바꿀 수 없음'));},350);}
function setInDev(i){const d=DEV.in[i]||DEV.in[0];CFG.inDev=d.id;cfgSave();clearTimeout(_devT);_devT=setTimeout(()=>{
  /* 열려 있던 입력을 닫고 새 장치로 다시 연다. micG는 그대로라 녹음·튜너·보코더 연결이 유지된다 */
  try{App.mic&&App.mic.disconnect();}catch(e){}try{App.micS&&App.micS.getTracks().forEach(t=>t.stop());}catch(e){}App.mic=null;App.micP=null;App.micS=null;
  App.getMic().then(m=>{if(!m)return;toast('in · '+d.n);App.rack.forEach(r=>{if(r&&r.model.e==='inp')try{m.connect(r.node);}catch(e){}});setMonitor(CFG.mon);routeRec();});},350);}
function setMonitor(v){CFG.mon=v?1:0;cfgSave();if(!App.monG){App.monG=G(0);App.monG.connect(App.rackBus);}sp(App.monG.gain,CFG.mon?1:0,.02);if(CFG.mon){App.getMic().then(m=>{if(m&&App.micG&&!App._monOn){App.micG.connect(App.monG);App._monOn=1;}});}}

/* ---------- 화면 ---------- */
function openSetup(){if(UI.mode!=='setup')UI.prevMode=UI.mode;UI.mode='setup';UI.page.setup=UI.page.setup|0;devRefresh();closeOv&&closeOv();}
function closeSetup(){UI.mode=UI.prevMode&&UI.prevMode!=='setup'?UI.prevMode:'rack';}
function setupPages(){const sel=(l,k,list,get,set)=>it(l,S(k,0,Math.max(0,list.length-1),0,'sel',list.map(d=>d.n)),get,set);
 return[
 {n:'tempo',it:[{l:'bpm',delta:d=>setBpm(App.bpm+d*(App.fine?.1:1)),f:()=>App.bpm.toFixed(1)},
  it('swing',S('sw',0,.6,0),()=>App.swing,v=>App.swing=v,v=>(v*100).toFixed(0)+'%'),
  it('metro',S('mt',0,2,0,'sel',['off','on','rec only']),()=>T.metro?(CFG.mRec?2:1):0,v=>{T.metro=v>0;CFG.mRec=v===2?1:0;cfgSave();}),
  it('click vol',S('mv',0,1,.5),()=>T.mvol,v=>{T.mvol=v;App.click.gain.value=v;},v=>(v*100).toFixed(0))]},
 {n:'count-in',it:[it('count-in',S('cb',0,3,1,'sel',['off','1 bar','2 bars','4 bars']),()=>Math.max(0,[0,1,2,4].indexOf(CFG.cin)),v=>{CFG.cin=[0,1,2,4][v|0];cfgSave();}),
  it('when',S('cw',0,1,0,'sel',['rec armed','every play']),()=>CFG.cinWhen,v=>{CFG.cinWhen=v|0;cfgSave();}),
  it('rec mode',S('rm',0,1,0,'sel',['replace','overdub']),()=>T.rmode,v=>{T.rmode=v;sendRec();}),
  it('seq rec timing',S('rq',0,1,0,'sel',['as played','quantize']),()=>CFG.recq|0,v=>{CFG.recq=v|0;cfgSave();}),
  it('in latency',S('lat',0,200,0,'int'),()=>T.lat,v=>{T.lat=v;sendRec();},v=>v+'ms')]},
 {n:'audio',it:[sel('output','od',DEV.out,()=>devIdx(DEV.out,CFG.outDev),v=>setOutDev(v|0)),sel('input','id',DEV.in,()=>devIdx(DEV.in,CFG.inDev),v=>setInDev(v|0)),
  it('monitor',S('mon',0,1,0,'sel',['off','on']),()=>CFG.mon,v=>setMonitor(v)),null]},
 {n:'midi',it:[sel('midi in','mi',DEV.midi,()=>devIdx(DEV.midi,CFG.midiIn),v=>{CFG.midiIn=(DEV.midi[v|0]||DEV.midi[0]).id;cfgSave();}),
  it('channel',S('ch',0,17,0,'sel',['omni',...[...Array(16)].map((_,i)=>String(i+1)),'multi']),()=>CFG.midiCh,v=>{CFG.midiCh=v|0;cfgSave();}),
  it('clock in',S('ci',0,1,0,'sel',['off','follow']),()=>CFG.clkIn|0,v=>setClkIn(v|0)),
  it('cc learn',S('cl',0,2,0,'sel',['off','next cc','clear all']),()=>CFG.learn|0,v=>{v|=0;if(v===2){CFG.ccmap={};CFG.learn=0;toast('cc 연결을 모두 지움');}else{CFG.learn=v;if(v)toast('노브를 하나 돌린 뒤 컨트롤러의 노브를 움직이세요');}cfgSave();})]},
 /* 고른 슬롯의 노트를 MIDI 출력으로: 포트, 채널, local(안쪽 악기도 소리 낼지) */
 {n:'midi out',it:[{l:'slot',delta:d=>{UI.moSlot=(((UI.moSlot??App.sel)+d)%8+8)%8;},f:()=>{const i=UI.moSlot??App.sel,m=App.rack[i];return(i+1)+' '+(m?m.model.code:'');}},
  sel('port','mop',DEV.mo,()=>devIdx(DEV.mo,(CFG.mo[UI.moSlot??App.sel]||{}).o),v=>{moCfg(UI.moSlot??App.sel).o=(DEV.mo[v|0]||DEV.mo[0]).id;cfgSave();}),
  it('channel',S('moc',0,15,0,'int'),()=>(CFG.mo[UI.moSlot??App.sel]||{c:UI.moSlot??App.sel}).c|0,v=>{moCfg(UI.moSlot??App.sel).c=v|0;cfgSave();},v=>String((v|0)+1)),
  it('local',S('mol',0,1,1,'sel',['off','on']),()=>(CFG.mo[UI.moSlot??App.sel]||{l:1}).l===0?0:1,v=>{moCfg(UI.moSlot??App.sel).l=v|0;cfgSave();})]},
 /* 클럭 출력: 24ppqn, 처음이면 start, 중간이면 SPP + continue */
 {n:'clock',it:[it('clock out',S('co',0,1,0,'sel',['off','on']),()=>CFG.clk,v=>{CFG.clk=v|0;cfgSave();}),
  sel('clock port','cop',[{id:'',n:'all outputs'},...DEV.mo.slice(1)],()=>devIdx([{id:''},...DEV.mo.slice(1)],CFG.clkPort||''),v=>{CFG.clkPort=([{id:''},...DEV.mo.slice(1)][v|0]||{id:''}).id;cfgSave();}),
  it('clock in',S('ci',0,1,0,'sel',['off','follow']),()=>CFG.clkIn|0,v=>setClkIn(v|0)),null]},
 /* 박자표와 곡 끝 */
 {n:'meter',it:[it('time sig',S('ts',0,TSL.length-1,2,'sel',TSL.map(a=>a.join('/'))),()=>tsIdx(),v=>setMeter(TSL[v|0])),
  it('song',S('son',0,1,0,'sel',['off','on']),()=>SONG.on?1:0,v=>{SONG.on=!!v;if(SONG.on&&!isRunning())seqFree(true);}),
  {l:'song len',delta:d=>{SONG.len=Math.max(1,Math.min(SMAX,SONG.len+d));},f:()=>SONG.len+' bar'},
  it('song end',S('se',0,1,0,'sel',['loop','stop']),()=>SONG.end|0,v=>{SONG.end=v|0;})]},
 /* 템포 맵: 아래 키 + change / delete. 고른 변화점의 마디, bpm, 램프 */
 {n:'tempo map',it:[{l:'change',delta:d=>{const n=App.tmap.length;if(n)UI.tmi=Math.max(0,Math.min(n-1,(UI.tmi|0)+d));},f:()=>App.tmap.length?((UI.tmi|0)+1)+' / '+App.tmap.length:'none'},
  {l:'at bar',delta:d=>{const e=tmCur();if(!e)return;e.bar=Math.max(1,Math.min(999,e.bar+d));tmSort();UI.tmi=App.tmap.indexOf(e);markDirty();},f:()=>{const e=tmCur();return e?'bar '+e.bar:'none';}},
  {l:'bpm',delta:d=>{const e=tmCur();if(!e)return;e.bpm=Math.max(40,Math.min(240,Math.round((e.bpm+d*(App.fine?.1:1))*10)/10));markDirty();},f:()=>{const e=tmCur();return e?e.bpm.toFixed(1):'none';}},
  {l:'ramp',delta:d=>{const e=tmCur();if(!e)return;e.r=d>0?1:0;markDirty();},f:()=>{const e=tmCur();return e?(e.r?'ramp in':'jump'):'none';}}]}];}
/* 닫기는 왼쪽 모드 키나 액정 오른쪽 위 bpm을 다시 누르면 된다 */
function setupSoftDefs(){const p=getPages()[UI.page.setup|0];if(p&&p.n==='tempo map')return[['+ change','tadd'],['delete','tdel'],['tap','stap'],['− 1','sm1'],['+ 1','sp1']];return[['tap','stap'],['− 1','sm1'],['+ 1','sp1'],['÷ 2','shalf'],['× 2','sdbl']];}
function setupSoft(a){switch(a){case 'stap':tapTempo();break;case 'sm1':setBpm(Math.round(App.bpm)-1);break;case 'sp1':setBpm(Math.round(App.bpm)+1);break;case 'shalf':setBpm(App.bpm/2);break;case 'sdbl':setBpm(App.bpm*2);break;case 'tadd':tmAdd();break;case 'tdel':tmDel();break;}}
/* 액정: 왼쪽은 큰 bpm(누르면 탭 템포)과 박 표시, 오른쪽은 지금 설정 */
function drawSetup(g,W,H,Ly){const x0=Ly.sx,y0=Ly.sy,w=Ly.sw,h=Ly.sh,u=Ly.u;const lw=w*.46;
 const bq=bstep()/4,nb=Math.min(12,spb()/bstep()),bt=X?beatNow(X.currentTime)/bq:0,bi=((Math.floor(bt)%nb)+nb)%nb,bf=bt-Math.floor(bt);
 const sh=Math.min(h*.42,lw*.2);const s=App.bpm.toFixed(1);g.font=FONTM(sh);T_(g,s,x0+lw*.5,y0+h*.18+sh,sh,'#ececec','center',1);
 T_(g,'bpm  ·  tap here',x0+lw*.5,y0+h*.18+sh+u*.07,u*.04,'#777','center');
 const r=Math.min(lw*.04,h*.05);for(let k=0;k<nb;k++){const on=k===bi;g.fillStyle=on?(k===0?'#ff6c30':'#ececec'):'#2a2a2a';if(on)g.globalAlpha=.35+.65*(1-bf);Ci(g,x0+lw*.5+(k-(nb-1)/2)*r*Math.min(3.4,lw*.9/(nb*r)),y0+h*.82,r,1);g.globalAlpha=1;}
 if(TAP.flash&&performance.now()-TAP.flash<160){g.strokeStyle='#ff6c30';g.lineWidth=2;rr(g,x0+lw*.06,y0+h*.06,lw*.88,h*.66,u*.02,0);g.stroke();}
 UI.hits.push({x:x0,y:y0,w:lw,h:h*.74,fn:tapTempo});
 g.fillStyle='#222';g.fillRect(x0+lw,y0+h*.06,1,h*.88);
 const fs=Math.max(u*.04,(UI.dpr||1)*11.5),lh=fs*1.75,rx=x0+lw+w*.04,rw=w-lw-w*.06;let y=y0+h*.08+fs;
 const di=(l,v,c)=>{T_fit(g,l,rx,y,fs,rw*.3,'#777','left');T_fit(g,v,rx+rw*.3,y,fs,rw*.7,c||'#ececec','left');y+=lh;};
 di('count-in',CFG.cin?(CFG.cin+(CFG.cin>1?' bars':' bar')+'  ·  '+(CFG.cinWhen?'every play':'when rec armed')):'off',CFG.cin?'#ff6c30':null);
 di('metro',T.metro?(CFG.mRec?'rec only':'on'):'off');
 di('swing',(App.swing*100).toFixed(0)+'%');
 di('meter',App.ts.join('/')+(SONG.on?'  ·  song '+SONG.len+' bar '+(SONG.end?'stop':'loop'):''));
 di('tempo',App.extClk&&CFG.clkIn?'external clock':tmStr(),App.tmap.length?'#ff6c30':null);
 di('out',(DEV.out[devIdx(DEV.out,CFG.outDev)]||{n:'?'}).n+(DEV.sink?'':'  (fixed)'));
 di('in',(DEV.in[devIdx(DEV.in,CFG.inDev)]||{n:'?'}).n+(CFG.mon?'  ·  monitor':''));
 di('midi',(DEV.midi[devIdx(DEV.midi,CFG.midiIn)]||{n:'?'}).n+'  ·  '+(CFG.midiCh===17?'multi (ch 1–8 → slot 1–8)':CFG.midiCh?'ch '+CFG.midiCh:'omni')+(Object.keys(CFG.ccmap||{}).length?'  ·  cc '+Object.keys(CFG.ccmap).length:'')+(CFG.clk?'  ·  clock out':'')+(CFG.clkIn?'  ·  clock in':''));
 if(X){const lat=((X.baseLatency||0)+(X.outputLatency||0))*1000;di('engine',(App.shim?'fallback (main thread, slow)  ·  ':'')+(X.sampleRate/1000).toFixed(1)+' kHz  ·  '+(lat>0?lat.toFixed(0)+' ms':'—')+(App.cpu!=null?'  ·  cpu '+Math.round(App.cpu*100)+'% (peak '+Math.round((App.cpuPk||0)*100)+'%, 근사)':''),App.shim||App.cpu>.7?'#ff6c30':null);}}

/* ---------- 악기 LFO 박자 동기 ----------
   mod 1, 2의 rate 노브를 왼쪽으로 돌리면 음표 길이(8마디 ~ 1/32, 점, 셋잇단), 오른쪽 끝을 넘기면 자유 Hz.
   음표 길이로 두면 위상이 전송 위치에서 계산돼 마디 첫 박에 맞물린다 */
const MDIV=[['8 bar',32],['4 bar',16],['2 bar',8],['1/1',4],['1/2d',3],['1/2',2],['1/4d',1.5],['1/2t',4/3],['1/4',1],['1/8d',.75],['1/4t',2/3],['1/8',.5],['1/8t',1/3],['1/16',.25],['1/16t',1/6],['1/32',.125]];
const MHZ=40;/* 자유 Hz 칸 수(0.02–30Hz, 로그) */
function modRateIdx(q){if(q.div>0){let b=0,e=1e9;MDIV.forEach(([l,d],i)=>{const x=Math.abs(Math.log(d/q.div));if(x<e){e=x;b=i;}});return b;}return MDIV.length+Math.round(Math.log(Math.max(.02,q.rate||1)/.02)/Math.log(1500)*(MHZ-1));}
function modRateSet(q,i){i=Math.max(0,Math.min(MDIV.length+MHZ-1,i));if(i<MDIV.length){q.div=MDIV[i][1];}else{q.div=0;q.rate=.02*Math.pow(1500,(i-MDIV.length)/(MHZ-1));}}
function modRateIt(m,q){return{l:'rate',delta:d=>{modRateSet(q,modRateIdx(q)+d);m.sendMods();},f:()=>q.div>0?MDIV[modRateIdx(q)][0]:(q.rate||1).toFixed(2)+'hz'};}

/* 시작할 때: 장치 목록, 저장해 둔 출력 장치, 모니터 */
{const st=setInterval(()=>{if(!App.started)return;clearInterval(st);devRefresh();beatRef(X.currentTime,0);if(CFG.outDev&&X.setSinkId)X.setSinkId(CFG.outDev).catch(()=>{});if(CFG.mon)setMonitor(1);
 try{navigator.mediaDevices&&navigator.mediaDevices.addEventListener&&navigator.mediaDevices.addEventListener('devicechange',devRefresh);}catch(e){}},200);}
