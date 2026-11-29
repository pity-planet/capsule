/* ===== OR–4 workflow: machine and track linked, reset with undo, grouped play tabs ===== */
App.link=true;
/* machine N records to track N while link is on */
{const sm=selMachine;selMachine=function(i){sm(i);if(App.link&&T.track!==i){T.track=i;sendRec();}};}
function wfTrackKey(i){if(App.link&&App.sel!==i){selMachine(i);UI.page.rack=0;renderPerf();}}
/* default of one knob item: the model's own value in rack, the spec default elsewhere */
function wfBase(m){if(!m)return{};if(m.model.e==='rom')return Object.assign({},m.model.def);const b=Object.assign(engDefaults(m.e),m.model.def);if(m.preset>=0&&m.model.pre[m.preset])Object.assign(b,m.model.pre[m.preset][1]);return b;}
function wfDef(q){if(!q||!q.s||q.delta)return null;if(UI.mode==='rack'){const m=App.rack[App.sel];const b=wfBase(m);if(m&&q.s.k in b&&m.spec(q.s.k))return b[q.s.k];}return q.s.d;}
resetItem=function(i){const q=curItems()[i];const d=wfDef(q);if(d==null)return;q.set(d);UI.kt={i,t:performance.now()};};
const RS={u:null,t:0};
function wfSnap(){const m=App.rack[App.sel];if(UI.mode==='rack'&&m){const p=JSON.parse(JSON.stringify(m.p)),pre=m.preset;return()=>{m.p=p;m.preset=pre;m.node.port.postMessage({t:'eng',e:m.e,p:m.full()});m.sendMods&&m.sendMods();};}
 if(UI.mode==='fx'){const{f}=curFx();if(!f)return null;const P=JSON.parse(JSON.stringify(f.P));return()=>{for(const k in P)if(k.startsWith('m'))f.set(k,P[k]);for(const k in P)if(!k.startsWith('m'))f.set(k,P[k]);};}
 const its=[];getPages().forEach(pg=>pg.it.forEach(q=>{if(q&&q.s&&!q.delta)its.push([q,q.v()]);}));return()=>its.forEach(([q,v])=>q.set(v));}
function wfReset(full){const now=performance.now();if(RS.u&&now-RS.t<4000){RS.u();RS.u=null;toast('초기화를 되돌렸습니다');return;}
 if(UI.mode==='tape'){toast('테이프는 erase와 file 메뉴의 erase track으로 지웁니다');return;}
 const undo=wfSnap();let msg='';
 if(!full){curItems().forEach((q,i)=>{const d=wfDef(q);if(d!=null)q.set(d);});msg='페이지 초기화';}
 else if(UI.mode==='rack'){const m=App.rack[App.sel];if(!m)return;if(m.model.e==='rom'){m.setP('prog',0);}else{m.p=wfBase(m);m.node.port.postMessage({t:'eng',e:m.e,p:m.full()});m.sendMods&&m.sendMods();}msg=m.model.code+' 전체 초기화';}
 else if(UI.mode==='fx'){const{f}=curFx();if(!f)return;f.d.p.filter(q=>q.k.startsWith('m')).forEach(q=>f.set(q.k,q.d));f.d.p.filter(q=>!q.k.startsWith('m')).forEach(q=>f.set(q.k,q.d));msg=(f.d.n||f.id)+' 전체 초기화';}
 else{getPages().forEach(pg=>pg.it.forEach(q=>{const d=wfDef(q);if(d!=null)q.set(d);}));msg='채널 초기화';}
 RS.u=undo;RS.t=now;toast(msg+' · 4초 안에 다시 누르면 취소');}
/* util row: fine · link · reset · ? · panic */
function wfUtil(){const ut=$('util');if(!ut||$('u_link'))return;const help=$('u_help');
 const lk=key('','<span>link</span>','',()=>{App.link=!App.link;if(App.link&&T.track!==App.sel){T.track=App.sel;sendRec();}toast(App.link?'머신과 트랙을 묶었습니다. 머신 N은 트랙 N에 녹음됩니다':'머신과 트랙을 따로 고릅니다');});lk.id='u_link';
 const rs=key('','<span>reset</span>','',()=>wfReset(false),null,()=>wfReset(true));rs.id='u_reset';ut.insertBefore(lk,help);ut.insertBefore(rs,help);
 document.querySelectorAll('#tracks [data-tr]').forEach(k=>{k.addEventListener('pointerup',()=>wfTrackKey(+k.dataset.tr));if(!k.querySelector('.tm'))k.appendChild(h('span','tm',''));});}
function wfChrome(){const l=$('u_link');if(l)l.classList.toggle('on',App.link);const r=$('u_reset');if(r)r.classList.toggle('on',!!RS.u&&performance.now()-RS.t<4000);
 document.querySelectorAll('#tracks [data-tr]').forEach(k=>{const s=k.querySelector('.tm');if(!s)return;const m=App.rack[+k.dataset.tr];const t=App.link&&m?m.model.code:'';if(s.textContent!==t)s.textContent=t;});}
/* new project */
let wfNewT=0;function wfNew(btn){const n=performance.now();if(n-wfNewT<3000){location.reload();return;}wfNewT=n;btn.textContent='한 번 더 누르면 지금 작업을 지우고 새로 시작합니다';}
