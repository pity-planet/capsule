/* ===== 박자표, 템포 맵, 곡 구조, MIDI 노트 출력과 클럭 동기 =====
   격자 한 칸(스텝)은 16분음표. 테이프는 시간(샘플) 기준이고 마디 위치는 템포 맵으로 정한다
   - App.ts=[분자,분모]: 한 마디 spb()=분자*16/분모 스텝. 6/8, 9/8, 12/8은 점4분음표가 한 박, 5/8·7/8은 8분음표가 한 박
   - App.tmap=[{bar,bpm,r}]: bar(1부터 셈) 첫머리에서 bpm으로 바뀐다. r=1이면 앞 변화점에서 이 bpm까지 고르게 바뀜(램프)
     맵이 비어 있으면 App.bpm 하나로 예전과 똑같다. 맵이 있으면 1마디 템포는 App.tb, App.bpm은 지금 위치의 템포(재생 중 갱신)
   - 외부 MIDI 클럭을 따라갈 때(App.extClk)는 맵을 쓰지 않고 들어오는 템포 하나로 간다 */
App.ts=[4,4];App.tmap=[];App.tb=120;App.extClk=false;
const TSL=[[2,4],[3,4],[4,4],[5,4],[6,4],[7,4],[5,8],[6,8],[7,8],[9,8],[12,8]];
const SMAX=256,SCH=8;/* 곡 최대 마디, 곡 칸 값 8 = 그 슬롯의 패턴 체인 */
function spb(){const s=App.ts||[4,4];return Math.max(1,Math.round(s[0]*16/s[1]));}
function bstep(){const[n,d]=App.ts||[4,4];return d===8?(n%3===0?6:2):16/d;}
function tsIdx(){return Math.max(0,TSL.findIndex(a=>a[0]===App.ts[0]&&a[1]===App.ts[1]));}
function setMeter(a){App.ts=[a[0]|0,a[1]|0];markDirty();}
function tmOn(){return App.tmap.length>0&&!App.extClk;}
/* 템포 구간 목록: s 시작 스텝, sec 시작 초, b0→b1 bpm, N 길이(스텝, 마지막은 무한) */
let _tmK='',_tmS=null;
function segT(q,x){const d=q.b1-q.b0;if(x<=0||Math.abs(d)<1e-9||!isFinite(q.N))return x*15/q.b0;return 15*q.N/d*Math.log(1+d*x/(q.N*q.b0));}
function segX(q,t){const d=q.b1-q.b0;if(t<=0||Math.abs(d)<1e-9||!isFinite(q.N))return t*q.b0/15;return q.N*q.b0/d*(Math.exp(t*d/(15*q.N))-1);}
function tmSegs(){if(!tmOn())return null;const B=spb();const k=App.tb+'|'+B+'|'+App.tmap.map(e=>e.bar+','+e.bpm+','+(e.r?1:0)).join(';');if(k===_tmK)return _tmS;
 const L=[{s:0,b0:Math.max(20,Math.min(300,+App.tb||120)),r:0}];
 App.tmap.slice().sort((a,b)=>a.bar-b.bar).forEach(e=>{const s=Math.max(0,Math.round(e.bar)-1)*B;const q={s,b0:Math.max(20,Math.min(300,+e.bpm||120)),r:s>0&&e.r?1:0};if(s===L[L.length-1].s)L[L.length-1]=q;else L.push(q);});
 let sec=0;L.forEach((q,i)=>{const nx=L[i+1];q.N=nx?nx.s-q.s:Infinity;q.b1=nx&&nx.r?nx.b0:q.b0;q.sec=sec;if(nx)sec+=segT(q,q.N);});
 _tmK=k;_tmS=L;return L;}
function segOfStep(L,x){let i=0;while(i+1<L.length&&L[i+1].s<=x)i++;return L[i];}
/* 외부 클럭으로 테이프를 돌리는 중 템포가 바뀌면 그 자리를 기준점(App.ga={t:초,x:스텝})으로 잡아 칸이 튀지 않게 한다 */
App.ga=null;
function stepToSec(x){const L=tmSegs();if(!L){const A=App.extClk&&App.ga;return A?A.t+(x-A.x)*15/App.bpm:x*15/App.bpm;}const q=segOfStep(L,x);return q.sec+segT(q,x-q.s);}
function secToStep(t){const L=tmSegs();if(!L){const A=App.extClk&&App.ga;return A?A.x+(t-A.t)*App.bpm/15:t*App.bpm/15;}let i=0;while(i+1<L.length&&L[i+1].sec<=t)i++;const q=L[i];return q.s+segX(q,t-q.sec);}
function tempoAt(x){const L=tmSegs();if(!L)return App.bpm;const q=segOfStep(L,x);if(q.b1===q.b0||!isFinite(q.N))return q.b0;return q.b0+(q.b1-q.b0)*Math.max(0,Math.min(1,(x-q.s)/q.N));}
function stepSec(g){return tmSegs()?stepToSec(g+1)-stepToSec(g):15/App.bpm;}
const _sr=()=>X?X.sampleRate:48000;
function posOfStep(x){return stepToSec(x)*_sr();}
function stepOfPos(p){return secToStep(p/_sr());}
/* 테이프 위치(샘플)와 마디 */
/* 테이프 위치는 정수 샘플이라 반올림 오차를 조금 봐준다 */
function barOfPos(p){return Math.floor(stepOfPos(p)/spb()+1e-4);}
function barStartPos(p){return posOfStep(barOfPos(p)*spb());}
function snapBar(p){return posOfStep(Math.round(stepOfPos(p)/spb())*spb());}
function addBars(p,n){return posOfStep(stepOfPos(p)+n*spb());}
function barsBetween(a,b){return(stepOfPos(b)-stepOfPos(a))/spb();}
/* 재생 중 맵을 따라 App.bpm 갱신(LFO·딜레이 동기용). 램프 구간은 박마다 */
function tmFollow(g,t){if(!tmOn())return;const L=tmSegs(),q=segOfStep(L,g);if(q.b1!==q.b0&&g%bstep()!==0&&g!==q.s)return;const b=Math.round(tempoAt(g)*10)/10;if(Math.abs(b-App.bpm)<.05)return;App.bpm=b;bpmChanged();typeof beatRef==='function'&&beatRef(t,g/4);}
/* 기본 템포 바꾸기. 시퀀서만 도는 중(free)이면 지금 칸 위치를 그대로 이어 간다(테이프는 시간 기준이라 마디가 움직임) */
function tempoBase(v){const run=X&&isRunning(),free=run&&T.free&&!T.playing,ps=run?posAt(T.sUp):0,gx=run?stepOfPos(ps):0;
 if(tmOn()){const L=tmSegs(),x=stepOfPos(tapePos()),q=segOfStep(L,x);if(q.s===0)App.tb=v;else{const B=spb();const e=App.tmap.find(e=>Math.max(0,Math.round(e.bar)-1)*B===q.s);if(e)e.bpm=v;}}
 App.bpm=v;if(free){T.aTime=T.sUp;T.aPos=posOfStep(gx);}else if(run&&App.extClk&&!tmOn())App.ga={t:ps/_sr(),x:gx};bpmChanged();markDirty();}
/* 멈췄을 때 표시 템포를 그 위치의 템포로 */
function tmShow(){if(!tmOn()||isRunning()||!X)return;const b=Math.round(tempoAt(stepOfPos(T.stopPos))*10)/10;if(Math.abs(b-App.bpm)>=.05){App.bpm=b;bpmChanged();}}
setInterval(()=>{try{tmShow();}catch(e){}},250);
/* 템포 맵 편집: UI.tmi = 고른 변화점(맵은 마디 순으로 정렬해 둔다) */
UI.tmi=0;
function tmSort(){App.tmap.sort((a,b)=>a.bar-b.bar);}
function tmCur(){return App.tmap[Math.max(0,Math.min(App.tmap.length-1,UI.tmi|0))];}
function tmAdd(){if(!App.tmap.length)App.tb=App.bpm;const x=X?stepOfPos(tapePos()):0;let bar=Math.max(2,Math.floor(x/spb())+2);while(App.tmap.some(e=>e.bar===bar))bar++;const e={bar,bpm:Math.round(tempoAt((bar-1)*spb())),r:0};App.tmap.push(e);tmSort();UI.tmi=App.tmap.indexOf(e);toast('템포 변화 '+bar+'마디 '+e.bpm+' bpm');markDirty();}
function tmDel(){const e=tmCur();if(!e){toast('지울 템포 변화가 없음');return;}App.tmap.splice(App.tmap.indexOf(e),1);UI.tmi=Math.max(0,UI.tmi-1);if(!App.tmap.length){App.bpm=App.tb;bpmChanged();}toast(e.bar+'마디 템포 변화 지움');markDirty();}
function tmStr(){return App.tmap.length?App.tmap.map(e=>(e.r?'↗':'')+e.bar+':'+e.bpm).join('  '):'none';}
/* ---------- 곡 모드 ----------
   SONG.cells[슬롯][마디] = 패턴 번호(0–7), 8은 체인, -1 비움. 필요하면 SMAX마디까지 늘어난다
   SONG.end 0 = len 마디에서 처음으로(반복), 1 = len 마디에서 멈춤 */
function songBar(bar){return SONG.end===1?bar:((bar%Math.max(1,SONG.len))+Math.max(1,SONG.len))%Math.max(1,SONG.len);}
function songPat(m,bar){const c=SONG.cells[m.slot];if(bar<0||!c||bar>=c.length)return -1;const v=c[bar];return v==null?-1:v;}
/* 같은 값이 이어진 칸의 첫 마디: 여러 마디짜리 패턴과 체인이 끊기지 않고 이어진다 */
function songRun(m,sb){const v=songPat(m,sb);let r=sb;while(r>0&&songPat(m,r-1)===v)r--;return r;}
function songSet(r,b,v){if(b<0||b>=SMAX)return;const c=SONG.cells[r];while(c.length<=b)c.push(-1);c[b]=v;if(v>=0&&b>=SONG.len)SONG.len=b+1;}
function songEnd(g,t){if(!SONG.on||SONG.end!==1)return false;if(g<SONG.len*spb())return false;
 if(!SONG._ended){SONG._ended=1;setTimeout(()=>{SONG._ended=0;if(T.playing)stop();else if(T.free)seqFree(false);},Math.max(0,(t-X.currentTime)*1000));}return true;}
/* 곡 길이와 끝 고르기(곡 막대의 'N bar' 버튼) */
if(typeof PICK!=='undefined'){const SL=[1,2,4,8,12,16,24,32,48,64,96,128,192,256];PICK.slen=()=>{const L=[...new Set([...SL,SONG.len])].sort((a,b)=>a-b);
 return{t:'곡 길이 '+SONG.len+'마디 · 끝에서 '+(SONG.end?'멈춤':'처음으로'),o:[...L.map(n=>({l:String(n)})),{l:'↻ loop',d:'끝에서 처음으로'},{l:'■ stop',d:'끝에서 멈춤'}],cur:L.indexOf(SONG.len),cols:8,
  set:i=>{if(i<L.length)SONG.len=L[i];else SONG.end=i-L.length;}};};}
/* 시퀀서 기본 길이 고르기에 지금 박자의 한 마디를 넣는다 */
if(typeof PICK!=='undefined'&&PICK.sqlen){const f=PICK.sqlen;PICK.sqlen=m=>{const o=f(m);const B=spb();const L=[...new Set([1,2,3,4,5,6,7,8,12,16,24,32,48,64,B,B*2].filter(n=>n<=64))].sort((a,b)=>a-b);
 return Object.assign(o,{o:L.map(n=>({l:String(n)+(n===B?' ·':'')})),cur:L.indexOf(m.pats[m.cur].len),set:i=>{m.pats[m.cur].len=L[i];UI.spg=0;}});};}

/* ---------- MIDI 출력 ----------
   슬롯마다 CFG.mo[슬롯]={o:포트 id, c:채널 0–15, l:1이면 안쪽 악기도 소리}. 미디 이펙트를 지난 노트가 나간다(드럼은 GM 음) */
CFG.mo=CFG.mo||{};
function midiOutList(){const L=[{id:'',n:'off'}];midiOuts().forEach(o=>L.push({id:o.id,n:o.name||'midi out'}));return L;}
function midiOutPort(id){if(!id)return null;let r=null;midiOuts().forEach(o=>{if(o.id===id)r=o;});return r;}
function moOf(slot){const c=CFG.mo[slot];if(!c||!c.o)return null;const p=midiOutPort(c.o);return p?{p,c:(c.c|0)&15,l:c.l!==0}:null;}
function moCfg(slot){return CFG.mo[slot]||(CFG.mo[slot]={o:'',c:slot,l:1});}
{const _raw=Machine.prototype.raw;Machine.prototype.raw=function(e){const o=(e.k==='on'||e.k==='off')&&moOf(this.slot);
  if(o){const n=e.n|0;if(n>=0&&n<128){const ts=e.at?midiTs(e.at):undefined;const S=this._mon||(this._mon=new Set());
    try{if(e.k==='on'){o.p.send([0x90|o.c,n,Math.max(1,Math.min(127,Math.round((e.v??.8)*127)))],ts);S.add(n);}else{o.p.send([0x80|o.c,n,0],ts);S.delete(n);}}catch(err){}}
   if(!o.l)return;}
  _raw.call(this,e);};}
/* 멈출 때: 앞질러 보낸 노트까지 덮도록 스케줄 앞당김(0.12초) 뒤에 노트 끔과 all notes off */
['soft','panic'].forEach(k=>{const f=Machine.prototype[k];Machine.prototype[k]=function(){const o=moOf(this.slot);if(o){const ts=performance.now()+150;try{(this._mon||[]).forEach(n=>o.p.send([0x80|o.c,n,0],ts));o.p.send([0xb0|o.c,123,0],ts);}catch(e){}this._mon&&this._mon.clear();}return f.call(this);};});

/* ---------- MIDI 클럭 출력: 24ppqn(16분음표 한 칸에 6번), 처음이면 start, 중간이면 SPP + continue, 루프·위치 이동 때 다시 맞춤 ---------- */
function clkOuts(){const L=midiOuts();return CFG.clkPort?L.filter(o=>o.id===CFG.clkPort):L;}
function clkSend(d,t){const ts=t!=null?midiTs(t):undefined;clkOuts().forEach(o=>{try{o.send(d,ts);}catch(e){}});}
function midiSend(d,t){if(!CFG.clk)return;clkSend(d,t);}
function sppSend(x,t){const s=Math.max(0,Math.min(0x3fff,Math.floor(x+1e-6)));midiSend([0xf2,s&127,s>>7],t);}
function midiClockStart(at,pos){if(!CFG.clk)return;const x=T.clock==='tape'?stepOfPos(pos||0):0;if(x<.01)midiSend([0xfa],at);else{sppSend(x,at);midiSend([0xfb],at);}}
function midiClockStep(t,g){if(!CFG.clk)return;const d=(g!=null?stepSec(g):slS())/(T.clock==='tape'?Math.max(.1,T.spd):1);for(let k=0;k<6;k++)midiSend([0xf8],t+k*d/6);}
function midiRelocate(t,x){if(!CFG.clk)return;midiSend([0xfc],t);sppSend(x,t);midiSend([0xfb],t);}
{const lc=locate;locate=function(p){lc(p);if(T.playing&&CFG.clk&&X){const t=X.currentTime;midiRelocate(t,stepOfPos(T.stopPos));}};}

/* ---------- MIDI 클럭 입력: 템포 따라가기, start/continue/stop, SPP로 위치 ----------
   클럭 24개(한 박)의 평균 간격으로 템포를 잡고 6개마다 갱신. 0.5초 넘게 끊기면 새로 잰다 */
const CIN={ts:[],n:0};
function clockIn(s,a,b,ts){if(!CFG.clkIn)return false;ts=ts!=null?ts:performance.now();
 if(s===0xf8){const L=CIN.ts;if(L.length&&ts-L[L.length-1]>500)L.length=0;L.push(ts);if(L.length>25)L.shift();CIN.n++;App.extClk=true;
  if(L.length>=7&&CIN.n%6===0){const d=(L[L.length-1]-L[0])/(L.length-1);const bpm=Math.round(60000/(d*24)*10)/10;if(bpm>=20&&bpm<=300&&Math.abs(bpm-App.bpm)>=.1)tempoBase(bpm);}return true;}
 if(s===0xfa){CIN.ts=[];CIN.n=0;App.extClk=true;App.ga=null;if(T.playing)stop();locate(0);play(X.currentTime+.01);return true;}
 if(s===0xfb){App.extClk=true;if(!T.playing)play(X.currentTime+.01);return true;}
 if(s===0xfc){if(T.playing)stop();else if(T.free)seqFree(false);return true;}
 if(s===0xf2){const x=(a|0)|((b|0)<<7);App.ga=null;locate(posOfStep(x));return true;}
 return false;}
function setClkIn(v){CFG.clkIn=v?1:0;if(!v){App.extClk=false;App.ga=null;CIN.ts=[];}cfgSave();}
