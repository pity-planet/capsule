/* ---------- factory: 패턴을 만드는 도구 다섯 개(유클리드 리듬, 폴리리듬, 빈틈 채우기, 톤네츠, 성부 잇기). 모두 고른 악기의 지금 패턴에 쓴다 ---------- */
const FCO='#FF4F00',FCY='#00A3FF',FLI='#88FF00',FYE='#ffc21a',FPI='#ff7ab6';
/* legacy hooks the rest of the app still calls */
const FAC={on:false,run:false,srcN:new Map(),held:new Map(),g:[],sel:-1,load:0};
function facIn(){return -1;}function facFeed(){}function facAllOff(){}function facLayout(){}function facBelt(){}function facTick(){}
function facPages(){return[{n:'factory',it:[null,null,null,null]}];}function facSoft(){return[];}function facSoftAct(){}function facSelStep(){}function drawFactory(){}
/* helpers */
function qn(){return 60/App.bpm;}
function fspd(){return T.clock==='tape'&&T.playing?Math.max(.1,T.spd):1;}
function fbeat(t){try{if(isRunning())return posAt(t)/(sl()*4);}catch(e){}return t/qn();}
function fscaleSnap(n){const sc=SCALES[App.scale][1];const pc=((n-App.key)%12+12)%12;if(sc.includes(pc))return n;for(let d=1;d<12;d++){if(sc.includes(((pc-d)%12+12)%12))return n-d;if(sc.includes((pc+d)%12))return n+d;}return n;}
function fdeg(n,k){const sc=SCALES[App.scale][1],L=sc.length;const pc=((n-App.key)%12+12)%12;const i=sc.indexOf(pc);if(i<0)return null;const j=i+k;return n-sc[i]+sc[((j%L)+L)%L]+12*Math.floor(j/L);}
function fclamp(n){return Math.max(0,Math.min(127,Math.round(n)));}
function fcol(n){const sc=SCALES[App.scale][1];const pc=((n-App.key)%12+12)%12;const i=sc.indexOf(pc);return i<0?'#777':['#FF4F00','#ffffff','#00A3FF','#88FF00','#ffc21a','#ff7ab6','#b48cff','#9a9a9a'][i%8];}
function gmDeg(n){const base=App.oct*12;let best=0,bd=99;for(let d=-14;d<=21;d++){const v=Math.abs(scaleNote(d,base)-n);if(v<bd){bd=v;best=d;}}return best;}
function chordOf(deg,q,oct){const root=scaleNote(deg,(oct??App.oct-1)*12);if(q===2)return[root,root+5,root+7];const o=[root,fdeg(root,2),fdeg(root,4)];if(q===1)o.push(fdeg(root,6));return o.map(x=>x??root);}
function degName(deg){const root=scaleNote(deg,48);const t=fdeg(root,2)-root,f=fdeg(root,4)-root;return NOTE[root%12].toUpperCase()+(t===3?(f===6?'dim':'m'):'');}
function roman(deg){const root=scaleNote(deg,48);const t=fdeg(root,2)-root,f=fdeg(root,4)-root;const R=['i','ii','iii','iv','v','vi','vii'][((deg%7)+7)%7];return t===4?R.toUpperCase():R+(f===6?'°':'');}
function chordFn(deg){const d=((deg%7)+7)%7;return[0,2,5].includes(d)?'T':[1,3].includes(d)?'S':'D';}
const FNCOL={T:FLI,S:FCY,D:FCO};const FNWORD={T:'안정',S:'이동',D:'긴장'};
/* pattern access */
const GM={i:0,S:{},undo:[],ins:0,hits:[],dr:null};
function gmM(){return App.rack[App.sel];}
function gmP(){const m=gmM();return m.pats[m.cur];}
function gmSnap(){GM.undo.push(JSON.stringify(gmP()));if(GM.undo.length>40)GM.undo.shift();}
function gmUndo(){const s=GM.undo.pop();if(s){const m=gmM();m.pats[m.cur]=JSON.parse(s);toast('되돌렸습니다');}}
function gmClear(){gmSnap();const m=gmM();m.pats[m.cur]=newPat(gmP().len);GM.ins=0;const G=GMS[GM.i];if(G.clear)G.clear(GM.S);}
function gmRun(){const m=gmM();if(m.seqType!==0){m.seqType=0;m.soft();}if(!m.seqOn)setSeq(m,true);}
function gmSD(){return qn()/4/fspd();}
function gmSF(){const p=gmP();if(isRunning())return((fbeat(X.currentTime)*4)%p.len+p.len)%p.len;return GM.ins%p.len;}
function gmLen(n){const p=gmP();if(p.len!==n){gmSnap();p.len=n;}}
/* quantized write position for a live tap; returns {s, live} where live says whether to sound it now */
function gmQ(){const p=gmP();if(!isRunning()){const s=GM.ins%p.len;GM.ins=(GM.ins+1)%p.len;return{s,live:true};}const sf=gmSF();const s=Math.round(sf)%p.len;let ahead=s-sf;if(ahead<-p.len/2)ahead+=p.len;const live=!(ahead>0&&X.currentTime+ahead*gmSD()>=T.sUp);return{s,live};}
function gmPlay(n,v,len){const m=gmM();if(!m)return;m.noteOn(fclamp(n),v||.85);m.noteOff(fclamp(n),X.currentTime+(len||.2));}
function gmLanes(){const m=gmM();if(isDrum(m))return[36,38,41,40];const b=App.oct*12;return[scaleNote(0,b-12),scaleNote(4,b-12),scaleNote(7,b),scaleNote(9,b)];}
function gmWriteChords(list){/* list: per bar {deg,q} or null */const bars=list.length;const p=gmP();p.len=Math.min(64,bars*16);for(let i=0;i<64;i++)p.st[i]={n:[],a:0,s:0};list.forEach((c,i)=>{if(!c||c.deg==null||c.deg<0)return;const st=p.st[i*16];st.n=chordOf(c.deg,c.q||0);st.l=16;st.v=.72;});gmRun();}
/* shared look */
function gmBg(g,W,H,top){g.fillStyle=top;g.fillRect(0,0,W,H);}
function gmBot(g,x,y,s,col,arm,leg,face,arm2){/* metronome object, no figures */g.fillStyle=col;g.beginPath();g.moveTo(x-s*.22,y);g.lineTo(x+s*.22,y);g.lineTo(x+s*.08,y-s*.9);g.lineTo(x-s*.08,y-s*.9);g.closePath();g.fill();
 g.fillStyle='rgba(0,0,0,.35)';g.fillRect(x-s*.12,y-s*.3,s*.24,s*.06);const a=(arm==null?0:Math.sin(arm))*.5;g.strokeStyle='#111';g.lineWidth=Math.max(1.5,s*.05);L(g,x,y-s*.2,x+Math.sin(a)*s*.75,y-s*.2-Math.cos(a)*s*.75);g.fillStyle='#111';Ci(g,x+Math.sin(a)*s*.5,y-s*.2-Math.cos(a)*s*.5,s*.06,1);}
function gmHit(k,x,y,w,h,o){GM.hits.push(Object.assign({k,x,y,w,h},o||{}));}
function gmFind(px,py){for(let i=GM.hits.length-1;i>=0;i--){const q=GM.hits[i];if(px>=q.x&&px<=q.x+q.w&&py>=q.y&&py<=q.y+q.h)return q;}return null;}
/* the strip at the bottom: what is in the pattern right now */
function gmRoll(g,x,y,w,h,D){const p=gmP();const len=p.len;g.fillStyle='rgba(0,0,0,.55)';rr(g,x,y,w,h,D*5,1);let lo=127,hi=0;for(let i=0;i<len;i++)p.st[i].n.forEach(n=>{lo=Math.min(lo,n);hi=Math.max(hi,n);});if(lo>hi){lo=48;hi=72;}lo-=2;hi+=2;
 for(let b=0;b<=len;b+=4){g.fillStyle=b%16===0?'#3a3a3a':'#222';g.fillRect(x+w*b/len,y,b%16===0?D*1.5:D*.8,h);}
 for(let i=0;i<len;i++){const st=p.st[i];st.n.forEach(n=>{const yy=y+h-(n-lo)/(hi-lo)*h;const ww=Math.max(D*3,w*(st.l||1)/len-D);g.fillStyle=fcol(n);g.fillRect(x+w*i/len,yy-D*1.5,ww,D*3);});}
 if(isRunning()&&gmM().seqOn){g.fillStyle='#fff';g.fillRect(x+w*gmSF()/len-D,y,D*2,h);}
 T_(g,'패턴 '+(gmM().cur+1)+'  ·  '+(len/16).toFixed(len%16?2:0)+'마디',x+D*8,y+h*.42,h*.36,'#bdbdbd');}
/* ============ 도구 ============ */
const GMS=[];
/* 유클리드 리듬: 고리마다 친 수를 정하면 16칸에 가장 고르게 퍼진다(Bjorklund와 같은 집합). 고리를 돌리면 시작점이 옮겨 간다 */
GMS.push({id:'web',n:'유클리드 리듬',k:'리듬',how:'고리 세 개가 각각 한 소리입니다. 오른쪽 −, + 로 한 마디 16칸에 칠 수를 정하면 가장 고르게 퍼집니다(3이면 트레시요, 5면 친킬로). 고리를 손가락으로 돌리면 시작 칸이 옮겨 갑니다.',
 init(S){S.r=[{k:4,o:0},{k:2,o:4},{k:7,o:0}];},
 write(S){const p=gmP();const L=gmLanes();p.len=16;for(let s=0;s<16;s++)p.st[s].n=p.st[s].n.filter(n=>!L.slice(0,3).includes(n));S.r.forEach((r,j)=>{for(let h=0;h<r.k;h++){const s=(Math.floor(h*16/r.k)+r.o)%16;p.st[s].n.push(L[j]);}});gmRun();},
 draw(g,W,H,S,D){gpBg(g,W,H,D);const cx=W*.36,cy=H*.5,R=H*.4;const sf=gpSF();const ang=k=>-Math.PI/2+k/16*Math.PI*2;
  g.strokeStyle=GP.faint;g.lineWidth=D;for(let k=0;k<16;k++){L(g,cx+Math.cos(ang(k))*R*.3,cy+Math.sin(ang(k))*R*.3,cx+Math.cos(ang(k))*R*1.06,cy+Math.sin(ang(k))*R*1.06);}
  for(let k=0;k<16;k+=4)gpT(g,String(k/4+1),cx+Math.cos(ang(k))*R*1.16,cy+Math.sin(ang(k))*R*1.16+H*.02,H*.045,GP.mid,'center');
  const names=isDrum(gmM())?['kick','snare','hat']:['low 1','low 5','3rd'];const cols=[GP.red,GP.ink,GP.mid];
  S.r.forEach((r,j)=>{const rad=R*(1-j*.26);g.strokeStyle=GP.mid;g.lineWidth=D;Ci(g,cx,cy,rad);
   for(let h=0;h<r.k;h++){const s=(Math.floor(h*16/r.k)+r.o)%16;const a=ang(s);const lit=sf>=0&&Math.floor(sf)===s;g.fillStyle=cols[j];Ci(g,cx+Math.cos(a)*rad,cy+Math.sin(a)*rad,lit?D*9:D*6,1);}
   const bx=W*.68,by=H*(.2+j*.25);g.fillStyle=cols[j];Ci(g,bx,by+H*.03,D*6,1);gpT(g,names[j]+'   '+r.k+' / 16',bx+D*14,by+H*.05,H*.055,GP.ink);
   [['−',-1],['+',1]].forEach(([s,d],q)=>{const x=bx+W*(.16+q*.075),w=W*.06,h=H*.13;g.fillStyle=GP.ink;rr(g,x,by-H*.025,w,h,D*4,1);gpT(g,s,x+w/2,by+H*.07,H*.07,GP.bg,'center');gmHit('k',x,by-H*.025,w,h,{j,d});});
   gmHit('ring',cx-rad-R*.12,cy-rad-R*.12,(rad+R*.12)*2,(rad+R*.12)*2,{j,rad});});
  if(sf>=0){const a=ang(sf);g.strokeStyle=GP.red;g.lineWidth=D*1.5;L(g,cx,cy,cx+Math.cos(a)*R*1.06,cy+Math.sin(a)*R*1.06);}g.fillStyle=GP.ink;Ci(g,cx,cy,D*3,1);},
 down(x,y,q,S){if(!q)return;if(q.k==='k'){gmSnap();const r=S.r[q.j];r.k=Math.max(0,Math.min(16,r.k+q.d));this.write(S);gmPlay(gmLanes()[q.j],.9);}else if(q.k==='ring'){gmSnap();GM.dr={ring:q.j,a0:null};}},
 move(x,y,S,W,H){if(!GM.dr||GM.dr.ring==null)return;const cx=W*.36,cy=H*.5;const a=Math.atan2(y-cy,x-cx);if(GM.dr.a0==null){GM.dr.a0=a;return;}let d=a-GM.dr.a0;if(d>Math.PI)d-=Math.PI*2;if(d<-Math.PI)d+=Math.PI*2;const st=Math.round(d/(Math.PI*2/16));if(st){const r=S.r[GM.dr.ring];r.o=((r.o+st)%16+16)%16;GM.dr.a0+=st*Math.PI*2/16;this.write(S);}},
 dice(S){gmSnap();S.r=[{k:[3,4,5][Math.floor(Math.random()*3)],o:0},{k:[2,3][Math.floor(Math.random()*2)],o:4},{k:5+Math.floor(Math.random()*8),o:Math.floor(Math.random()*3)}];this.write(S);}});
/* 톤네츠: 신리만 변환(P, L, R)으로 이웃 화음을 잇는다 */
GMS.push({id:'hive',n:'톤네츠',k:'화성',how:'삼각형 하나가 3화음 하나이고 꼭짓점이 음입니다. 지금 화음과 변을 맞댄 칸만 고를 수 있고, 그 화음끼리는 음 하나만 움직여(P, L, R 변환) 부드럽게 이어집니다. 네 칸을 고르면 네 마디 진행이 패턴에 들어갑니다. 진한 칸은 지금 조 안의 화음입니다.',
 init(S){S.path=[];S.cur=null;},
 tri(i,j,up){const p=((App.key+7*i+4*j)%12+12)%12;return up?{r:p,q:'',ns:[p,(p+7)%12,(p+4)%12]}:{r:(p+4)%12,q:'m',ns:[(p+7)%12,(p+4)%12,(p+11)%12]};},
 write(S){const p=gmP();const bars=Math.max(1,S.path.length);p.len=Math.min(64,bars*16);for(let i=0;i<64;i++)p.st[i]={n:[],a:0,s:0};let prev=null;S.path.forEach((t,b)=>{const T3=this.tri(t.i,t.j,t.up);const base=(App.oct-1)*12;let v=T3.ns.map(pc=>{let n=base+pc;if(n<base+App.key-2)n+=12;return n;});v.sort((a,b)=>a-b);
   if(prev){/* closest voicing */let best=v,bd=1e9;for(const sh of [-12,0,12]){const c=v.map(n=>n+sh);const d=c.reduce((a,n,k)=>a+Math.abs(n-prev[k]),0);if(d<bd){bd=d;best=c;}}v=best;}prev=v;const st=p.st[b*16];st.n=v;st.l=16;st.v=.72;});gmRun();},
 adj(a,b){if(!a)return true;const nsA=this.tri(a.i,a.j,a.up).ns,nsB=this.tri(b.i,b.j,b.up).ns;return nsA.filter(x=>nsB.includes(x)).length===2;},
 draw(g,W,H,S,D){gpBg(g,W,H,D);const now=performance.now()/1000;const cx=W*.46,cy=H*.48,u=Math.min(W*.09,H*.2);const run=isRunning()&&gmM().seqOn;const bar=Math.floor(gmSF()/16);
  if(!S.cur){const minor=fdeg(scaleNote(0,48),2)-scaleNote(0,48)===3;S.cur=minor?{i:0,j:-1,up:false}:{i:0,j:0,up:true};S.path=[S.cur];}
  const V=(i,j)=>[cx+(i+j*.5)*u,cy-j*.866*u];const sc=SCALES[App.scale][1];
  for(let j=-2;j<=2;j++)for(let i=-5;i<=4;i++)for(const up of [true,false]){const pts=up?[V(i,j),V(i+1,j),V(i,j+1)]:[V(i+1,j),V(i,j+1),V(i+1,j+1)];const mx=(pts[0][0]+pts[1][0]+pts[2][0])/3,my=(pts[0][1]+pts[1][1]+pts[2][1])/3;if(mx<W*.04||mx>W*.86||my<H*.06||my>H*.78)continue;
   const t={i,j,up};const T3=this.tri(i,j,up);const isCur=S.cur&&S.cur.i===i&&S.cur.j===j&&S.cur.up===up;const pi=S.path.findIndex(q=>q.i===i&&q.j===j&&q.up===up);const can=!isCur&&this.adj(S.cur,t);const inKey=T3.ns.every(pc=>sc.includes(((pc-App.key)%12+12)%12));
   g.beginPath();g.moveTo(...pts[0]);g.lineTo(...pts[1]);g.lineTo(...pts[2]);g.closePath();g.fillStyle=isCur?(run&&pi===bar%S.path.length?GP.red:GP.ink):pi>=0?'#6b6964':can?'#c9c7bf':inKey?'#e2e0d9':GP.bg;g.fill();g.strokeStyle=GP.faint;g.lineWidth=D*1.2;g.stroke();
   if(isCur||can||pi>=0)gpTn(g,keyNote(T3.r)+T3.q,mx,my+u*.1,u*.2,isCur||pi>=0?GP.bg:GP.ink,'center');if(pi>=0){gpTn(g,String(pi+1),mx,my-u*.14,u*.13,isCur?GP.bg:'#d9d7d0','center');}
   if(can)gmHit('tri',mx-u*.25,my-u*.22,u*.5,u*.44,{t});}
  for(let j=-2;j<=3;j++)for(let i=-5;i<=5;i++){const[x,y]=V(i,j);if(x<W*.02||x>W*.88||y<H*.03||y>H*.8)continue;const pc=((App.key+7*i+4*j)%12+12)%12;const ink=sc.includes(((pc-App.key)%12+12)%12);g.fillStyle=ink?GP.ink:GP.mid;Ci(g,x,y,D*2.5,1);}
  /* path list */const lx=W*.88;gpTn(g,'진행',lx,H*.14,H*.045,GP.mid);S.path.forEach((t,k)=>{const T3=this.tri(t.i,t.j,t.up);const on=run&&k===bar%S.path.length;gpTn(g,(k+1)+'  '+keyNote(T3.r)+T3.q,lx,H*(.24+k*.1),H*.055,on?GP.red:GP.ink);});},
 down(x,y,q,S){if(!q||q.k!=='tri')return;gmSnap();S.cur=q.t;S.path.push(q.t);if(S.path.length>4)S.path.shift();this.write(S);const T3=this.tri(q.t.i,q.t.j,q.t.up);T3.ns.forEach(pc=>gmPlay((App.oct-1)*12+pc+(pc<App.key?12:0),.7,.6));},
 dice(S){gmSnap();let c=S.cur||{i:0,j:0,up:true};S.path=[c];for(let k=0;k<3;k++){const opts=[];for(let j=c.j-1;j<=c.j+1;j++)for(let i=c.i-1;i<=c.i+1;i++)for(const up of [true,false]){const t={i,j,up};if((t.i!==c.i||t.j!==c.j||t.up!==c.up)&&this.adj(c,t))opts.push(t);}c=opts[Math.floor(Math.random()*opts.length)];S.path.push(c);}S.cur=c;this.write(S);},
 clear(S){S.path=S.cur?[S.cur]:[];}});
/* ============ frame, input, hooks ============ */
function gmCur(){return GMS[GM.i];}
function gmSel(i){GM.i=(i+GMS.length)%GMS.length;GM.S={_init:1};const G=gmCur();if(G.init)G.init(GM.S);GM.dr=null;}
function drawFacSurface(){const cv=document.getElementById('fcv');if(!cv)return;const g=cv.getContext('2d');const W=cv.width,H=cv.height;const D=UI.dpr||1;g.setTransform(1,0,0,1,0,0);GM.hits=[];const G=gmCur();if(!GM.S._init){GM.S._init=1;if(G.init)G.init(GM.S);}
 const gh=H*.84;try{g.save();G.draw(g,W,gh,GM.S,D);g.restore();}catch(e){console.error(e);g.restore();}
 g.fillStyle='#050505';g.fillRect(0,gh,W,H-gh);gmRoll(g,W*.01,gh+H*.015,W*.98,H-gh-H*.03,D);
 /* 제목: 도구 이름과 분류, 누르면 설명 */const tw=W*.5;T_(g,G.n,W*.015,H*.07,H*.045,GP.ink,'left',1);const nw=g.measureText(G.n).width;T_(g,G.k+'  ·  ?',W*.015+nw+D*14,H*.07,H*.034,GP.mid);
 const words=G.how;const lines=[];let cur='';const mw=W*.36;g.font=FONT(Math.max(H*.03,D*11.5));for(const ch of words){if(g.measureText(cur+ch).width>mw&&ch===' '){lines.push(cur);cur='';}else cur+=ch;}lines.push(cur);
 if(GM.help){g.fillStyle=GP.ink;rr(g,W*.01,H*.11,mw+W*.02,H*.045*lines.length+H*.03,D*4,1);lines.forEach((l,k)=>T_(g,l.trim(),W*.02,H*.15+k*H*.045,H*.03,'#e9e9e9'));}
 gmHit('help',W*.01,H*.01,tw,H*.09);}
function facDown(px,py){const cv=document.getElementById('fcv');const W=cv.width,H=cv.height*.84;const q=gmFind(px,py);if(q&&q.k==='help'){GM.help=!GM.help;return;}GM.help=false;const G=gmCur();if(G.down)G.down(px,py,q,GM.S,W,H);}
function facMove(px,py){const cv=document.getElementById('fcv');if(!cv)return;const G=gmCur();if(G.move)G.move(px,py,GM.S,cv.width,cv.height*.84);}
function facUp(){const cv=document.getElementById('fcv');const G=gmCur();if(G.up)G.up(GM.S,cv?cv.width:1,cv?cv.height*.84:1);if(GM.dr&&GM.dr.lp)clearTimeout(GM.dr.lp);GM.dr=null;}
function facStep(g,t,dur){if(UI.perf!=='factory')return;const G=gmCur();if(G.step)G.step(g,t,dur,GM.S);}
function facDiceSel(){const G=gmCur();if(G.dice)G.dice(GM.S);}
function facSave(){return{gi:GM.i};}function facLoad(o){if(o&&o.gi!=null)gmSel(o.gi);}
gmSel(0);
