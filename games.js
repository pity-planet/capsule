/* ---------- factory: ten music mini games. each one writes into the selected instrument's current pattern ---------- */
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
function gmBg(g,W,H,top,bot){const gr=g.createLinearGradient(0,0,0,H);gr.addColorStop(0,top);gr.addColorStop(1,bot);g.fillStyle=gr;g.fillRect(0,0,W,H);}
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
/* ============ the ten games ============ */
const GMS=[];
/* 1. mole drums */
GMS.push({id:'mole',n:'두더지 드럼',k:'리듬',how:'구멍을 박자에 맞춰 두드리면 두더지가 그 자리에 숨습니다. 숨은 두더지는 매 마디 그 박에 튀어나옵니다. 구멍을 길게 누르면 그 줄을 비웁니다.',
 init(S){S.pop=[-9,-9,-9,-9];S.hitT=[-9,-9,-9,-9];S.combo=0;S.lk=-1;S.fx=[];},
 draw(g,W,H,S,D){gmBg(g,W,H,'#14200f','#0a0d07');const now=performance.now()/1000;const p=gmP();const LN=gmLanes();const names=isDrum(gmM())?['킥','스네어','하이햇','클랩']:['낮은 1','낮은 5','3','5'];
  if(isRunning()){const k=Math.floor(gmSF());if(k!==S.lk){S.lk=k;LN.forEach((n,i)=>{if(p.st[k]&&p.st[k].n.includes(n))S.pop[i]=now;});}}
  const top=H*.2,hh=H*.52,cw=W/4;for(let i=0;i<4;i++){const cx=cw*(i+.5),cy=top+hh*.78;const hr=cw*.32;
   g.fillStyle='#3a2a16';g.beginPath();g.ellipse(cx,cy+hh*.05,hr*1.15,hr*.42,0,0,Math.PI*2);g.fill();g.fillStyle='#050505';g.beginPath();g.ellipse(cx,cy,hr,hr*.32,0,0,Math.PI*2);g.fill();
   const a=now-S.pop[i],up=a<.42?Math.sin(a/.42*Math.PI):0;const bonk=now-S.hitT[i]<.35;
   if(up>0){g.save();g.beginPath();g.rect(cx-hr*1.2,top-hh,hr*2.4,cy-top+hh);g.clip();const my=cy-up*hh*.62;g.fillStyle=['#8a5a3a','#9a6a46','#7a4e30','#a5764e'][i];rr(g,cx-hr*.55,my-hr*.5,hr*1.1,hr*1.4,hr*.5,1);
    g.fillStyle='#f2d6b8';g.beginPath();g.ellipse(cx,my+hr*.15,hr*.32,hr*.24,0,0,Math.PI*2);g.fill();g.fillStyle='#ff8aa0';Ci(g,cx,my+hr*.05,hr*.09,1);
    g.fillStyle='#000';if(bonk){g.strokeStyle='#000';g.lineWidth=D*2;L(g,cx-hr*.28,my-hr*.18,cx-hr*.12,my-hr*.06);L(g,cx-hr*.28,my-hr*.06,cx-hr*.12,my-hr*.18);L(g,cx+hr*.12,my-hr*.18,cx+hr*.28,my-hr*.06);L(g,cx+hr*.12,my-hr*.06,cx+hr*.28,my-hr*.18);}else{Ci(g,cx-hr*.2,my-hr*.12,hr*.07,1);Ci(g,cx+hr*.2,my-hr*.12,hr*.07,1);}g.restore();
    if(bonk){for(let k=0;k<5;k++){const an=now*6+k*1.26;g.fillStyle=FYE;Ci(g,cx+Math.cos(an)*hr*.6,cy-up*hh*.62-hr*.8+Math.sin(an)*hr*.15,D*3,1);}}}
   g.fillStyle='rgba(255,255,255,.08)';rr(g,cx-hr*1.15,top+hh*1.02,hr*2.3,H*.07,D*5,1);T_(g,names[i],cx,top+hh*1.02+H*.05,H*.045,'#e9e9e9','center',1);
   gmHit('lane',cx-cw*.48,top-hh*.1,cw*.96,hh*1.25,{i});}
  /* hammer that follows the last hit */const lh=S.hitT.indexOf(Math.max(...S.hitT));const ha=now-Math.max(...S.hitT);if(ha<.25){const cx=cw*(lh+.5),cy=top+hh*.45;g.save();g.translate(cx+cw*.25,cy);g.rotate(-.9+ha*4);g.fillStyle='#c9a77a';g.fillRect(-D*3,0,D*6,hh*.5);g.fillStyle=FCO;rr(g,-cw*.12,-hh*.08,cw*.24,hh*.16,D*4,1);g.restore();}
  if(S.combo>1)T_(g,S.combo+' 콤보',W*.97,H*.17,H*.06,FYE,'right',1);},
 down(x,y,q,S){if(!q||q.k!=='lane')return;const i=q.i;GM.dr={lp:setTimeout(()=>{gmSnap();const p=gmP(),n=gmLanes()[i];for(let s=0;s<p.len;s++)p.st[s].n=p.st[s].n.filter(z=>z!==n);toast('그 줄을 비웠습니다');GM.dr=null;},520)};
  const n=gmLanes()[i];const now=performance.now()/1000;S.hitT[i]=now;S.pop[i]=Math.max(S.pop[i],now-.08);const {s,live}=gmQ();const st=gmP().st[s];
  if(st.n.includes(n)){S.combo++;if(live)gmPlay(n,.95);}else{gmSnap();st.n.push(n);S.combo=0;if(live)gmPlay(n,.9);}gmRun();},
 up(){if(GM.dr&&GM.dr.lp)clearTimeout(GM.dr.lp);},
 dice(S){gmSnap();const p=gmP();const L=gmLanes();p.len=16;for(let s=0;s<16;s++){p.st[s].n=p.st[s].n.filter(n=>!L.includes(n));if(s%4===0&&Math.random()<.85)p.st[s].n.push(L[0]);if(s%8===4)p.st[s].n.push(L[1]);if(s%2===0&&Math.random()<.8||Math.random()<.2)p.st[s].n.push(L[2]);if(Math.random()<.08)p.st[s].n.push(L[3]);}gmRun();}});
/* 2. spider web euclid */
GMS.push({id:'web',n:'거미줄 리듬',k:'리듬',how:'거미줄 고리마다 이슬 개수를 −, + 로 정하면 16칸에 고르게 퍼집니다. 고리를 따라 손가락을 돌리면 이슬이 함께 돕니다.',
 init(S){S.r=[{k:4,o:0},{k:2,o:4},{k:7,o:0}];},
 write(S){const p=gmP();const L=gmLanes();p.len=16;for(let s=0;s<16;s++)p.st[s].n=p.st[s].n.filter(n=>!L.slice(0,3).includes(n));S.r.forEach((r,j)=>{for(let h=0;h<r.k;h++){const s=(Math.floor(h*16/r.k)+r.o)%16;p.st[s].n.push(L[j]);}});gmRun();},
 draw(g,W,H,S,D){gmBg(g,W,H,'#0c0f1a','#05060b');const cx=W*.36,cy=H*.47,R=H*.38;const sf=gmSF();const ang=k=>-Math.PI/2+k/16*Math.PI*2;
  g.strokeStyle='rgba(255,255,255,.18)';g.lineWidth=D;for(let k=0;k<16;k++){L(g,cx,cy,cx+Math.cos(ang(k))*R*1.05,cy+Math.sin(ang(k))*R*1.05);}
  const names=isDrum(gmM())?['킥','스네어','하이햇']:['낮은 1','낮은 5','3'];const cols=[FCO,FCY,FLI];
  S.r.forEach((r,j)=>{const rad=R*(1-j*.28);g.strokeStyle='rgba(255,255,255,.28)';g.beginPath();for(let k=0;k<=16;k++){const a=ang(k);k?g.lineTo(cx+Math.cos(a)*rad,cy+Math.sin(a)*rad):g.moveTo(cx+Math.cos(a)*rad,cy+Math.sin(a)*rad);}g.stroke();
   for(let h=0;h<r.k;h++){const s=(Math.floor(h*16/r.k)+r.o)%16;const a=ang(s);const lit=isRunning()&&Math.floor(sf)===s;g.fillStyle=cols[j];g.globalAlpha=lit?1:.75;Ci(g,cx+Math.cos(a)*rad,cy+Math.sin(a)*rad,(lit?D*9:D*6),1);g.globalAlpha=1;if(lit){g.strokeStyle=cols[j];Ci(g,cx+Math.cos(a)*rad,cy+Math.sin(a)*rad,D*14,0);}}
   const bx=W*.7,by=H*(.18+j*.24);g.fillStyle=cols[j];Ci(g,bx,by+H*.03,D*6,1);T_(g,names[j]+'  '+r.k+' / 16',bx+D*14,by+H*.05,H*.055,'#fff','left',1);
   [['−',-1],['+',1]].forEach(([s,d],q)=>{const x=bx+W*(.13+q*.08),w=W*.065,h=H*.13;g.fillStyle='#1d1f2a';rr(g,x,by-H*.025,w,h,D*6,1);T_(g,s,x+w/2,by+H*.07,H*.07,'#fff','center',1);gmHit('k',x,by-H*.025,w,h,{j,d});});
   gmHit('ring',cx-rad-R*.12,cy-rad-R*.12,(rad+R*.12)*2,(rad+R*.12)*2,{j,rad});});
  /* spider */const a=ang(sf);const sx=cx+Math.cos(a)*R*1.05,sy=cy+Math.sin(a)*R*1.05;g.strokeStyle='#ddd';g.lineWidth=D*1.5;for(let k=0;k<4;k++){const la=a+(k-1.5)*.5;const wig=Math.sin(performance.now()/90+k)*.15;L(g,sx,sy,sx+Math.cos(la+wig+1.2)*D*16,sy+Math.sin(la+wig+1.2)*D*16);L(g,sx,sy,sx+Math.cos(la-wig-1.2)*D*16,sy+Math.sin(la-wig-1.2)*D*16);}
  g.fillStyle='#111';g.strokeStyle='#ddd';Ci(g,sx,sy,D*8,1);Ci(g,sx,sy,D*8,0);g.fillStyle=FCO;Ci(g,sx+Math.cos(a)*D*4,sy+Math.sin(a)*D*4,D*2,1);},
 down(x,y,q,S){if(!q)return;if(q.k==='k'){gmSnap();const r=S.r[q.j];r.k=Math.max(0,Math.min(16,r.k+q.d));this.write(S);gmPlay(gmLanes()[q.j],.9);}else if(q.k==='ring'){gmSnap();GM.dr={ring:q.j,a0:null};}},
 move(x,y,S,W,H){if(!GM.dr||GM.dr.ring==null)return;const cx=W*.36,cy=H*.47;const a=Math.atan2(y-cy,x-cx);if(GM.dr.a0==null){GM.dr.a0=a;return;}let d=a-GM.dr.a0;if(d>Math.PI)d-=Math.PI*2;if(d<-Math.PI)d+=Math.PI*2;const st=Math.round(d/(Math.PI*2/16));if(st){const r=S.r[GM.dr.ring];r.o=((r.o+st)%16+16)%16;GM.dr.a0+=st*Math.PI*2/16;this.write(S);}},
 dice(S){gmSnap();S.r=[{k:[3,4,5][Math.floor(Math.random()*3)],o:0},{k:[2,3][Math.floor(Math.random()*2)],o:4},{k:5+Math.floor(Math.random()*8),o:Math.floor(Math.random()*3)}];this.write(S);}});
/* 3. call and response claps */
const CLAPLIB=[[0,4,8,12],[0,4,8,10,12],[0,3,6,8,12],[0,2,4,8,12,14],[0,3,6,10,12],[0,4,6,10,12,15],[0,3,7,10,13],[0,2,3,6,8,11,12,14],[0,1,4,6,8,11,13],[0,3,5,8,10,12,14,15],[0,2,5,7,10,12,13],[0,1,3,5,8,9,11,14]];
GMS.push({id:'clap',n:'박수 따라하기',k:'리듬',how:'선생님이 한 마디 박수를 치면, 다음 마디에 큰 손바닥을 눌러 그대로 따라 치세요. 맞히면 그 리듬이 패턴에 들어가고 다음 문제로 넘어갑니다.',
 init(S){S.lv=0;S.your=[];S.bar=-1;S.res=null;S.stars=0;S.tch=-9;S.you=-9;},
 note(){const L=gmLanes();return isDrum(gmM())?L[3]:L[2];},
 step(g,t,dur,S){const bar=Math.floor(g/16),k=g%16;if(bar!==S.bar){/* bar change */if(S.bar>=0&&S.bar%2===1)this.judge(S);S.bar=bar;if(bar%2===1)S.your=[];}
  if(bar%2===0&&CLAPLIB[S.lv%CLAPLIB.length].includes(k)){const m=gmM();m.play(this.note(),.95,t,dur*.6);S.tch=performance.now()/1000+(t-X.currentTime);}},
 judge(S){const want=CLAPLIB[S.lv%CLAPLIB.length];const got=[...new Set(S.your)];const hit=want.filter(s=>got.includes(s)).length,extra=got.filter(s=>!want.includes(s)).length;const sc=(hit-extra*.5)/want.length;
  if(sc>=.75){S.res={ok:1,t:performance.now()/1000};S.stars++;gmSnap();const p=gmP();p.len=16;const n=this.note();for(let s=0;s<16;s++){p.st[s].n=p.st[s].n.filter(z=>z!==n);if(got.includes(s))p.st[s].n.push(n);}S.lv++;}else S.res={ok:0,t:performance.now()/1000};},
 draw(g,W,H,S,D){gmBg(g,W,H,'#1f1410','#0c0807');const now=performance.now()/1000;const run=isRunning();const bar=S.bar;const myTurn=run&&bar%2===1;const want=CLAPLIB[S.lv%CLAPLIB.length];
  T_(g,'문제 '+(S.lv+1)+'  ·  별 '+S.stars,W*.97,H*.12,H*.055,FYE,'right',1);
  /* teacher */const ta=now-S.tch;const tclap=ta>=0&&ta<.15;const tx=W*.2,ty=H*.72;gmBot(g,tx,ty,H*.42,'#f2e3c6',tclap?-.2:-.9,0,1,tclap?Math.PI+.2:Math.PI+.9);if(tclap){g.fillStyle=FYE;for(let k=0;k<6;k++){const an=k*1.05;g.fillRect(tx+H*.1+Math.cos(an)*H*.08,ty-H*.25+Math.sin(an)*H*.08,D*4,D*4);}}
  T_(g,myTurn?'이제 따라 쳐요':run?'잘 들어요':'▶ 재생을 누르면 시작',tx,H*.2,H*.06,myTurn?FLI:'#fff','center',1);
  /* rhythm dots */const x0=W*.33,w=W*.36,y1=H*.3;for(let s=0;s<16;s++){const x=x0+w*s/15;g.fillStyle=s%4===0?'#3a3a3a':'#222';g.fillRect(x-D,y1-H*.06,D*2,H*.12);const has=want.includes(s);if(has){g.globalAlpha=myTurn?.25:1;g.fillStyle=FYE;Ci(g,x,y1,D*7,1);g.globalAlpha=1;}if(S.your.includes(s)){g.fillStyle=FLI;Ci(g,x,y1+H*.1,D*6,1);}}
  if(run){const k=gmSF()%16;g.fillStyle='#fff';g.fillRect(x0+w*k/15-D,y1-H*.09,D*2,H*.24);}T_(g,'선생님',x0-D*10,y1+H*.02,H*.045,'#bdbdbd','right');T_(g,'나',x0-D*10,y1+H*.12,H*.045,'#bdbdbd','right');
  /* big palm */const px=W*.82,py=H*.55,pr=H*.24;const ya=now-S.you;g.fillStyle=ya<.12?FLI:myTurn?'#f2e3c6':'#6a5a4a';Ci(g,px,py,pr*(ya<.12?.94:1),1);for(let k=0;k<4;k++){rr(g,px-pr*.7+k*pr*.38,py-pr*1.25,pr*.3,pr*.7,pr*.15,1);}rr(g,px+pr*.75,py-pr*.3,pr*.55,pr*.28,pr*.14,1);
  T_(g,'짝',px,py+H*.03,H*.09,'#2a1a10','center',1);gmHit('palm',px-pr*1.3,py-pr*1.4,pr*2.6,pr*2.6);
  if(S.res&&now-S.res.t<1.6){T_(g,S.res.ok?'맞았어요! 패턴에 넣었습니다':'아까워요, 한 번 더',W*.5,H*.62,H*.075,S.res.ok?FLI:FCO,'center',1);}},
 down(x,y,q,S){if(!q||q.k!=='palm')return;S.you=performance.now()/1000;gmPlay(this.note(),.9,.15);if(!isRunning()){gmRun();return;}if(S.bar%2===1){S.your.push(Math.round(gmSF())%16);}},
 dice(S){S.lv=Math.floor(Math.random()*CLAPLIB.length);toast('문제 '+(S.lv+1));}});
/* 4. flower garden progression */
GMS.push({id:'garden',n:'꽃밭 화음',k:'화성',how:'화단을 누르면 씨앗 일곱 개가 둘러 나옵니다. 씨앗을 고르면 그 마디의 화음 꽃이 핍니다. 꿀벌이 마디마다 꽃을 찾아가 화음을 울립니다. 가운데 버튼은 3화음, 7화음, sus4를 바꿉니다.',
 init(S){S.pl=[{deg:0,q:0},{deg:5,q:0},{deg:3,q:0},{deg:4,q:0}];S.wh=null;S.q=0;},
 write(S){gmWriteChords(S.pl);},
 draw(g,W,H,S,D){gmBg(g,W,H,'#173048','#0c1a10');const now=performance.now()/1000;const run=isRunning()&&gmM().seqOn;const bar=Math.floor(gmSF()/16);
  g.fillStyle='#183a1e';g.fillRect(0,H*.62,W,H*.38);for(let k=0;k<40;k++){g.fillStyle='rgba(120,200,90,.25)';g.fillRect((k*97)%W,H*.62+((k*37)%30)*D,D*2,D*6);}
  const n=S.pl.length;S.pl.forEach((c,i)=>{const cx=W*(.12+i*.76/(n-1)),gy=H*.66;g.fillStyle='#5a3a1e';g.beginPath();g.ellipse(cx,gy,W*.08,H*.05,0,0,Math.PI*2);g.fill();T_(g,(i+1)+'마디',cx,gy+H*.13,H*.045,'#cfe7c0','center');
   if(c&&c.deg>=0){const fn=chordFn(c.deg);const col=FNCOL[fn];const sway=Math.sin(now*2+i)*.05+(run&&bar===i?Math.sin(now*12)*.08:0);const top=gy-H*.32;g.strokeStyle='#5fa04a';g.lineWidth=D*3;g.beginPath();g.moveTo(cx,gy);g.quadraticCurveTo(cx+W*.02,gy-H*.15,cx+Math.sin(sway)*W*.05,top);g.stroke();
    const fx=cx+Math.sin(sway)*W*.05;const pet=c.q===1?6:c.q===2?4:5;const pr=H*(run&&bar===i?.085:.07);for(let k=0;k<pet;k++){const a=k/pet*Math.PI*2+now*.3;g.fillStyle=col;g.beginPath();g.ellipse(fx+Math.cos(a)*pr,top+Math.sin(a)*pr,pr*.7,pr*.42,a,0,Math.PI*2);g.fill();}g.fillStyle='#fff3c4';Ci(g,fx,top,pr*.55,1);
    T_(g,roman(c.deg),fx,top+H*.025,H*.06,'#2a2010','center',1);T_(g,degName(c.deg)+(c.q===1?'7':c.q===2?'sus4':''),cx,gy-H*.38-pr,H*.05,'#fff','center',1);T_(g,FNWORD[fn],cx,gy+H*.19,H*.04,col,'center');}
   else T_(g,'+ 씨앗',cx,gy-H*.08,H*.05,'#cfe7c0','center',1);
   gmHit('plot',cx-W*.1,H*.2,W*.2,H*.55,{i});});
  /* bee */const bi=run?bar%n:0;const bx=W*(.12+bi*.76/(n-1))+Math.sin(now*3)*W*.02,by=H*.22+Math.sin(now*5)*H*.02;g.fillStyle=FYE;g.beginPath();g.ellipse(bx,by,D*14,D*10,0,0,Math.PI*2);g.fill();g.fillStyle='#111';g.fillRect(bx-D*4,by-D*10,D*4,D*20);g.fillRect(bx+D*5,by-D*9,D*3,D*18);g.fillStyle='rgba(255,255,255,.7)';g.beginPath();g.ellipse(bx-D*3,by-D*14,D*8,D*5,-.4+Math.sin(now*40)*.3,0,Math.PI*2);g.fill();
  /* seed wheel */if(S.wh){const{i}=S.wh;const cx=W*(.12+i*.76/(n-1)),cy=H*.42,R=H*.28;g.fillStyle='rgba(0,0,0,.75)';Ci(g,cx,cy,R*1.35,1);for(let d=0;d<7;d++){const a=-Math.PI/2+d/7*Math.PI*2;const x=cx+Math.cos(a)*R,y=cy+Math.sin(a)*R;const fn=chordFn(d);g.fillStyle=FNCOL[fn];Ci(g,x,y,H*.075,1);T_(g,roman(d),x,y+H*.02,H*.05,'#111','center',1);gmHit('seed',x-H*.08,y-H*.08,H*.16,H*.16,{d});}
   g.fillStyle='#2a2a2a';Ci(g,cx,cy,H*.09,1);T_(g,['3화음','7화음','sus4'][S.q],cx,cy+H*.02,H*.045,'#fff','center',1);gmHit('q',cx-H*.09,cy-H*.09,H*.18,H*.18);}},
 down(x,y,q,S){if(S.wh){if(q&&q.k==='seed'){gmSnap();S.pl[S.wh.i]={deg:q.d,q:S.q};this.write(S);const ch=chordOf(q.d,S.q);ch.forEach(n=>gmPlay(n,.7,.6));S.wh=null;}else if(q&&q.k==='q'){S.q=(S.q+1)%3;}else S.wh=null;return;}
  if(q&&q.k==='plot'){S.wh={i:q.i};}},
 dice(S){gmSnap();const P=[[0,5,3,4],[0,3,4,0],[5,3,0,4],[0,4,5,3],[1,4,0,0],[0,2,3,4],[5,4,3,4]];const pick=P[Math.floor(Math.random()*P.length)];S.pl=pick.map(d=>({deg:d,q:Math.random()<.3?1:0}));this.write(S);},
 clear(S){S.pl=[null,null,null,null];}});
/* 5. tonnetz hive */
GMS.push({id:'hive',n:'벌집 화음길',k:'화성',how:'벌집 칸 하나가 화음 하나입니다. 꿀벌이 앉은 칸과 맞닿은 칸만 누를 수 있고, 맞닿은 화음끼리는 음이 하나만 바뀌어 부드럽게 이어집니다. 네 칸을 지나면 네 마디 진행이 됩니다.',
 init(S){S.path=[];S.cur=null;},
 tri(i,j,up){const p=((App.key+7*i+4*j)%12+12)%12;return up?{r:p,q:'',ns:[p,(p+7)%12,(p+4)%12]}:{r:(p+4)%12,q:'m',ns:[(p+7)%12,(p+4)%12,(p+11)%12]};},
 write(S){const p=gmP();const bars=Math.max(1,S.path.length);p.len=Math.min(64,bars*16);for(let i=0;i<64;i++)p.st[i]={n:[],a:0,s:0};let prev=null;S.path.forEach((t,b)=>{const T3=this.tri(t.i,t.j,t.up);const base=(App.oct-1)*12;let v=T3.ns.map(pc=>{let n=base+pc;if(n<base+App.key-2)n+=12;return n;});v.sort((a,b)=>a-b);
   if(prev){/* closest voicing */let best=v,bd=1e9;for(const sh of [-12,0,12]){const c=v.map(n=>n+sh);const d=c.reduce((a,n,k)=>a+Math.abs(n-prev[k]),0);if(d<bd){bd=d;best=c;}}v=best;}prev=v;const st=p.st[b*16];st.n=v;st.l=16;st.v=.72;});gmRun();},
 adj(a,b){if(!a)return true;const nsA=this.tri(a.i,a.j,a.up).ns,nsB=this.tri(b.i,b.j,b.up).ns;return nsA.filter(x=>nsB.includes(x)).length===2;},
 draw(g,W,H,S,D){gmBg(g,W,H,'#2a1a05','#120b02');const now=performance.now()/1000;const cx=W*.46,cy=H*.48,u=Math.min(W*.09,H*.2);const run=isRunning()&&gmM().seqOn;const bar=Math.floor(gmSF()/16);
  if(!S.cur){const minor=fdeg(scaleNote(0,48),2)-scaleNote(0,48)===3;S.cur=minor?{i:0,j:-1,up:false}:{i:0,j:0,up:true};S.path=[S.cur];}
  const V=(i,j)=>[cx+(i+j*.5)*u,cy-j*.866*u];const sc=SCALES[App.scale][1];
  for(let j=-2;j<=2;j++)for(let i=-5;i<=4;i++)for(const up of [true,false]){const pts=up?[V(i,j),V(i+1,j),V(i,j+1)]:[V(i+1,j),V(i,j+1),V(i+1,j+1)];const mx=(pts[0][0]+pts[1][0]+pts[2][0])/3,my=(pts[0][1]+pts[1][1]+pts[2][1])/3;if(mx<W*.04||mx>W*.86||my<H*.06||my>H*.78)continue;
   const t={i,j,up};const T3=this.tri(i,j,up);const isCur=S.cur&&S.cur.i===i&&S.cur.j===j&&S.cur.up===up;const pi=S.path.findIndex(q=>q.i===i&&q.j===j&&q.up===up);const can=!isCur&&this.adj(S.cur,t);const inKey=T3.ns.every(pc=>sc.includes(((pc-App.key)%12+12)%12));
   g.beginPath();g.moveTo(...pts[0]);g.lineTo(...pts[1]);g.lineTo(...pts[2]);g.closePath();g.fillStyle=isCur?(run&&pi===bar%S.path.length?'#ffe27a':FYE):pi>=0?'#b07a1a':can?'#5a3a0e':inKey?'#2e1f08':'#1a1206';g.fill();g.strokeStyle='#7a5418';g.lineWidth=D*1.2;g.stroke();
   if(isCur||can||pi>=0)T_(g,NOTE[T3.r].toUpperCase()+T3.q,mx,my+u*.1,u*.2,isCur?'#2a1a05':'#ffe9b0','center',1);if(pi>=0){T_(g,String(pi+1),mx,my-u*.14,u*.15,'#2a1a05','center',1);}
   if(can)gmHit('tri',mx-u*.25,my-u*.22,u*.5,u*.44,{t});}
  for(let j=-2;j<=3;j++)for(let i=-5;i<=5;i++){const[x,y]=V(i,j);if(x<W*.02||x>W*.88||y<H*.03||y>H*.8)continue;const pc=((App.key+7*i+4*j)%12+12)%12;const ink=sc.includes(((pc-App.key)%12+12)%12);g.fillStyle=ink?'#ffe9b0':'#6a5020';Ci(g,x,y,D*3,1);}
  /* bee on the current cell */const c=S.cur;const pts=c.up?[V(c.i,c.j),V(c.i+1,c.j),V(c.i,c.j+1)]:[V(c.i+1,c.j),V(c.i,c.j+1),V(c.i+1,c.j+1)];const bx=(pts[0][0]+pts[1][0]+pts[2][0])/3+Math.sin(now*4)*D*4,by=(pts[0][1]+pts[1][1]+pts[2][1])/3-u*.34;g.fillStyle=FYE;g.beginPath();g.ellipse(bx,by,D*11,D*8,0,0,Math.PI*2);g.fill();g.fillStyle='#111';g.fillRect(bx-D*3,by-D*8,D*3,D*16);g.fillStyle='rgba(255,255,255,.7)';g.beginPath();g.ellipse(bx,by-D*11,D*7,D*4,Math.sin(now*40)*.3,0,Math.PI*2);g.fill();
  /* path list */const lx=W*.88;T_(g,'진행',lx,H*.12,H*.05,'#ffe9b0','left',1);S.path.forEach((t,k)=>{const T3=this.tri(t.i,t.j,t.up);const on=run&&k===bar%S.path.length;T_(g,(k+1)+'. '+NOTE[T3.r].toUpperCase()+T3.q,lx,H*(.22+k*.1),H*.055,on?FYE:'#fff','left',1);});},
 down(x,y,q,S){if(!q||q.k!=='tri')return;gmSnap();S.cur=q.t;S.path.push(q.t);if(S.path.length>4)S.path.shift();this.write(S);const T3=this.tri(q.t.i,q.t.j,q.t.up);T3.ns.forEach(pc=>gmPlay((App.oct-1)*12+pc+(pc<App.key?12:0),.7,.6));},
 dice(S){gmSnap();let c=S.cur||{i:0,j:0,up:true};S.path=[c];for(let k=0;k<3;k++){const opts=[];for(let j=c.j-1;j<=c.j+1;j++)for(let i=c.i-1;i<=c.i+1;i++)for(const up of [true,false]){const t={i,j,up};if((t.i!==c.i||t.j!==c.j||t.up!==c.up)&&this.adj(c,t))opts.push(t);}c=opts[Math.floor(Math.random()*opts.length)];S.path.push(c);}S.cur=c;this.write(S);},
 clear(S){S.path=S.cur?[S.cur]:[];}});
/* 6. chord cards */
GMS.push({id:'cards',n:'화음 카드',k:'화성',how:'손에 든 카드 세 장 가운데 하나를 고르면 다음 마디 칸에 놓입니다. 카드는 앞 화음에 잘 이어지는 것들로 나옵니다. 긴장(V) 다음 안정(I)으로 끝내면 종지 별을 받습니다.',
 init(S){S.sl=[null,null,null,null];S.at=0;S.hand=[];S.deal=1;S.star=-9;S.stars=0;},
 dealHand(S){const prev=S.at>0?S.sl[S.at-1]:null;let pool;if(prev==null)pool=[0,0,5,3];else{const f=chordFn(prev.deg);pool=f==='T'?[3,1,4,5,2]:f==='S'?[4,6,0,1]:[0,5,0,3];}pool=pool.filter(d=>!prev||d!==prev.deg);const h=[];while(h.length<3){const d=pool[Math.floor(Math.random()*pool.length)];if(!h.includes(d))h.push(d);if(h.length<3&&pool.every(x=>h.includes(x)))h.push([0,3,4,5].find(x=>!h.includes(x)));}S.hand=h;S.deal=performance.now()/1000;},
 write(S){gmWriteChords(S.sl.map(c=>c||null));},
 draw(g,W,H,S,D){gmBg(g,W,H,'#0f2a1f','#071510');const now=performance.now()/1000;if(!S.hand.length)this.dealHand(S);const run=isRunning()&&gmM().seqOn;const bar=Math.floor(gmSF()/16);
  g.fillStyle='#0b3a26';rr(g,W*.03,H*.06,W*.94,H*.3,D*10,1);for(let i=0;i<4;i++){const x=W*(.06+i*.225),y=H*.09,w=W*.2,h=H*.24;const c=S.sl[i];g.strokeStyle=i===S.at?FYE:'#2f6a4c';g.lineWidth=D*2;g.setLineDash(c?[]:[D*5,D*4]);rr(g,x,y,w,h,D*8,0);g.setLineDash([]);
   if(c){const fn=chordFn(c.deg);g.fillStyle=run&&bar===i?'#fff':'#f3efe2';rr(g,x,y,w,h,D*8,1);g.fillStyle=FNCOL[fn];g.fillRect(x,y,w,D*6);T_(g,roman(c.deg),x+w/2,y+h*.55,h*.38,'#111','center',1);T_(g,degName(c.deg),x+w/2,y+h*.88,h*.16,'#555','center');}
   else T_(g,(i+1)+'마디',x+w/2,y+h*.6,h*.16,'#4a8a68','center');gmHit('slot',x,y,w,h,{i});}
  if(now-S.star<1.6){T_(g,'★ 종지! 안정으로 잘 끝났어요',W*.5,H*.44,H*.06,FYE,'center',1);}
  T_(g,'별 '+S.stars,W*.95,H*.44,H*.05,FYE,'right',1);
  S.hand.forEach((d,k)=>{const fn=chordFn(d);const a=Math.min(1,(now-S.deal)*4);const w=W*.2,h=H*.36;const x=W*(.17+k*.24)+(1-a)*W*.3,y=H*.48+(1-a)*H*.2;g.save();g.translate(x+w/2,y+h/2);g.rotate((k-1)*.06);g.fillStyle='#fbf7ea';rr(g,-w/2,-h/2,w,h,D*10,1);g.fillStyle=FNCOL[fn];rr(g,-w/2,-h/2,w,h*.22,D*10,1);
   T_(g,FNWORD[fn],0,-h/2+h*.15,h*.11,'#111','center',1);T_(g,roman(d),0,h*.1,h*.3,'#111','center',1);T_(g,degName(d),0,h*.36,h*.11,'#555','center');g.restore();gmHit('card',x,y,w,h,{d});});},
 down(x,y,q,S){if(!q)return;if(q.k==='slot'){S.at=q.i;this.dealHand(S);return;}if(q.k==='card'){gmSnap();S.sl[S.at]={deg:q.d,q:0};chordOf(q.d,0).forEach(n=>gmPlay(n,.7,.7));const i=S.at;if(i>0&&S.sl[i-1]&&chordFn(S.sl[i-1].deg)==='D'&&q.d===0){S.star=performance.now()/1000;S.stars++;}S.at=Math.min(3,S.sl.findIndex(c=>!c)<0?3:S.sl.findIndex(c=>!c));this.write(S);this.dealHand(S);}},
 dice(S){gmSnap();S.sl=[null,null,null,null];S.at=0;for(let i=0;i<4;i++){this.dealHand(S);S.sl[i]={deg:i===3?0:S.hand[0],q:0};S.at=i+1;}S.at=3;this.write(S);this.dealHand(S);},
 clear(S){S.sl=[null,null,null,null];S.at=0;this.dealHand(S);}});
/* 7. constellation melody */
GMS.push({id:'stars',n:'별자리 멜로디',k:'멜로디',how:'밤하늘 칸을 누르면 별이 떠서 그 자리 음이 됩니다. 별을 오른쪽으로 끌면 음이 길어지고, 별을 다시 누르면 사라집니다. 혜성이 지나가며 별을 차례로 울립니다.',
 rows:10,
 geo(W,H){const p=gmP();const cols=Math.min(32,p.len);return{x:W*.05,y:H*.08,w:W*.9,h:H*.66,cols};},
 draw(g,W,H,S,D){gmBg(g,W,H,'#0b1030','#02030a');const now=performance.now()/1000;const p=gmP();const G=this.geo(W,H);const cw=G.w/G.cols,rh=G.h/this.rows;const base=App.oct*12;
  for(let k=0;k<70;k++){const x=(k*131)%W,y=(k*71)%(H*.8);g.fillStyle='rgba(255,255,255,'+(.15+.15*Math.sin(now*2+k))+')';g.fillRect(x,y,D*1.5,D*1.5);}
  g.fillStyle='#f3efe0';Ci(g,W*.92,H*.12,H*.06,1);g.fillStyle='#0b1030';Ci(g,W*.935,H*.105,H*.055,1);
  for(let c=0;c<G.cols;c++)for(let r=0;r<this.rows;r++){g.fillStyle=c%4===0?'rgba(255,255,255,.12)':'rgba(255,255,255,.05)';Ci(g,G.x+(c+.5)*cw,G.y+(r+.5)*rh,D*1.5,1);}
  const pts=[];for(let s=0;s<G.cols;s++){const st=p.st[s];if(!st.n.length)continue;const d=gmDeg(st.n[0]);const r=this.rows-1-Math.max(0,Math.min(this.rows-1,d));pts.push({s,r,l:st.l||1,n:st.n[0]});}
  g.strokeStyle='rgba(160,200,255,.35)';g.lineWidth=D*1.2;for(let k=1;k<pts.length;k++)L(g,G.x+(pts[k-1].s+.5)*cw,G.y+(pts[k-1].r+.5)*rh,G.x+(pts[k].s+.5)*cw,G.y+(pts[k].r+.5)*rh);
  const sf=gmSF();pts.forEach(q=>{const x=G.x+(q.s+.5)*cw,y=G.y+(q.r+.5)*rh;const near=isRunning()&&Math.abs(sf-q.s)<.6;const sz=D*(5+q.l*1.3)*(near?1.6:1);if(q.l>1){g.strokeStyle=fcol(q.n);g.globalAlpha=.6;g.lineWidth=D*3;L(g,x,y,x+(q.l-1)*cw,y);g.globalAlpha=1;}
   g.fillStyle=fcol(q.n);g.beginPath();for(let k=0;k<10;k++){const a=-Math.PI/2+k*Math.PI/5;const rr2=k%2?sz*.45:sz;g.lineTo(x+Math.cos(a)*rr2,y+Math.sin(a)*rr2);}g.closePath();g.fill();});
  for(let r=0;r<this.rows;r++){T_(g,nn(scaleNote(this.rows-1-r,base)),G.x-D*4,G.y+(r+.62)*rh,rh*.42,'#6a7aa0','right');}
  if(isRunning()&&gmM().seqOn&&sf<G.cols){const x=G.x+sf*cw;const gr=g.createLinearGradient(x-cw*3,0,x,0);gr.addColorStop(0,'rgba(255,255,255,0)');gr.addColorStop(1,'rgba(255,255,255,.35)');g.fillStyle=gr;g.fillRect(x-cw*3,G.y,cw*3,G.h);g.fillStyle='#fff';Ci(g,x,G.y-D*6,D*5,1);}
  gmHit('sky',G.x,G.y,G.w,G.h);},
 down(x,y,q,S,W,H){if(!q||q.k!=='sky')return;const G=this.geo(W,H);const c=Math.floor((x-G.x)/(G.w/G.cols)),r=Math.floor((y-G.y)/(G.h/this.rows));const p=gmP();const d=this.rows-1-r;const n=scaleNote(d,App.oct*12);const st=p.st[c];gmSnap();
  if(st.n.length&&gmDeg(st.n[0])===d){st.n=[];delete st.l;GM.dr=null;return;}st.n=[n];st.l=1;GM.dr={c,x0:x};gmPlay(n,.85);gmRun();},
 move(x,y,S,W,H){if(!GM.dr||GM.dr.c==null)return;const G=this.geo(W,H);const cw=G.w/G.cols;const l=Math.max(1,Math.min(16,1+Math.round((x-GM.dr.x0)/cw)));const st=gmP().st[GM.dr.c];if(st.n.length)st.l=l;},
 dice(S){gmSnap();const p=gmP();if(p.len<16)p.len=16;let d=Math.floor(Math.random()*5);for(let s=0;s<p.len;s++){p.st[s]={n:[],a:0,s:0};}for(let s=0;s<p.len;){const l=[1,2,2,4][Math.floor(Math.random()*4)];if(Math.random()<.8){d=Math.max(0,Math.min(9,d+Math.round((Math.random()*2-1)*2.2)));p.st[s].n=[scaleNote(d,App.oct*12)];p.st[s].l=l;}s+=l;}gmRun();}});
/* 8. bouncing ball */
GMS.push({id:'bounce',n:'통통 공',k:'멜로디',how:'왼쪽 아래 새총을 뒤로 당겼다 놓으세요. 공이 발판에 튈 때마다 그 발판의 음이 박자에 맞춰 패턴에 들어갑니다. dice는 발판 배치를 바꿉니다.',
 init(S){S.ball=null;S.pl=this.layout();S.aim=null;S.trail=[];S.flash=[];},
 layout(){const o=[];for(let d=0;d<7;d++){o.push({x:.18+Math.random()*.62,y:.2+(6-d)*.075+Math.random()*.03,w:.1+Math.random()*.05,d});}return o;},
 draw(g,W,H,S,D){gmBg(g,W,H,'#1a0f2a','#07040e');const now=performance.now()/1000;const dt=Math.min(.04,UI.dt||.016);const A=H*.78;
  S.pl.forEach((p,k)=>{const n=scaleNote(p.d,App.oct*12);const fl=now-(S.flash[k]||-9)<.2;g.fillStyle=fl?'#fff':fcol(n);rr(g,p.x*W,p.y*A,p.w*W,D*7,D*3,1);T_(g,nn(n),(p.x+p.w/2)*W,p.y*A-D*5,H*.04,'#bdbdbd','center');});
  /* slingshot */const sx=W*.07,sy=A*.86;g.strokeStyle='#c9a77a';g.lineWidth=D*4;L(g,sx,sy+H*.1,sx,sy);L(g,sx,sy,sx-D*10,sy-D*14);L(g,sx,sy,sx+D*10,sy-D*14);
  if(S.aim){g.strokeStyle='#e9e9e9';g.lineWidth=D*1.5;L(g,sx-D*10,sy-D*14,S.aim.x,S.aim.y);L(g,sx+D*10,sy-D*14,S.aim.x,S.aim.y);g.fillStyle=FCO;Ci(g,S.aim.x,S.aim.y,D*8,1);g.setLineDash([D*4,D*4]);g.strokeStyle='rgba(255,255,255,.4)';L(g,sx,sy-D*14,sx+(sx-S.aim.x)*2,sy-D*14+(sy-S.aim.y)*2);g.setLineDash([]);}
  gmHit('sling',0,A*.6,W*.2,H*.4);
  const b=S.ball;if(b){b.vy+=2.2*dt;const nx=b.x+b.vx*dt,ny=b.y+b.vy*dt;if(nx<.01||nx>.99)b.vx*=-.9;
   S.pl.forEach((p,k)=>{if(b.vy>0&&b.y<=p.y&&ny>=p.y&&nx>=p.x-.01&&nx<=p.x+p.w+.01){b.vy=-Math.max(.55,b.vy*.86);S.flash[k]=now;const n=scaleNote(p.d,App.oct*12);const q=gmQ();const st=gmP().st[q.s];if(b.first){gmSnap();b.first=0;}st.n=[n];delete st.l;if(q.live)gmPlay(n,.85);b.hits++;}});
   b.x=Math.max(.01,Math.min(.99,nx));b.y=ny;S.trail.push([b.x,b.y]);if(S.trail.length>30)S.trail.shift();if(b.y>1.1||now-b.t0>8||b.hits>24){S.ball=null;}
   g.fillStyle='rgba(255,79,0,.3)';S.trail.forEach(([x,y],k)=>Ci(g,x*W,y*A,D*(2+k*.15),1));g.fillStyle=FCO;Ci(g,b.x*W,b.y*A,D*8,1);g.fillStyle='#fff';Ci(g,b.x*W-D*2,b.y*A-D*2,D*2.5,1);}},
 down(x,y,q,S){if(q&&q.k==='sling'){S.aim={x,y};GM.dr={sling:1};}},
 move(x,y,S){if(S.aim)S.aim={x,y};},
 up(S,W,H){if(!S.aim)return;const A=H*.78;const sx=W*.07,sy=A*.86;const vx=(sx-S.aim.x)/W*3.2,vy=(sy-S.aim.y)/A*3.2;S.ball={x:sx/W,y:(sy-H*.02)/A,vx,vy,t0:performance.now()/1000,hits:0,first:1};S.trail=[];S.aim=null;if(!isRunning())gmRun();else gmRun();},
 dice(S){S.pl=this.layout();toast('발판을 새로 놓았습니다');}});
/* 9. stair runner */
GMS.push({id:'runner',n:'계단 달리기',k:'멜로디',how:'주자가 박자에 맞춰 달립니다. 화면 위쪽을 누르면 한 칸 오르고, 아래쪽을 누르면 내려가고, 가운데는 같은 높이로 밟습니다. 누르고 있으면 음이 길어집니다.',
 init(S){S.d=4;S.jump=-9;S.hold=null;},
 draw(g,W,H,S,D){gmBg(g,W,H,'#2a1414','#0d0606');const now=performance.now()/1000;const p=gmP();const sf=gmSF();const cw=W/12;const rx=W*.28;const gy=H*.8,rh=H*.065;
  g.fillStyle='rgba(255,255,255,.06)';g.fillRect(0,0,W,H*.33);g.fillRect(0,H*.47,W,H*.33);T_(g,'▲ 올라가기',W*.97,H*.08,H*.045,'#bdbdbd','right');T_(g,'▼ 내려가기',W*.97,H*.76,H*.045,'#bdbdbd','right');T_(g,'― 같은 높이',W*.97,H*.42,H*.045,'#bdbdbd','right');
  for(let k=-4;k<9;k++){const s=Math.floor(sf)+k;const si=((s%p.len)+p.len)%p.len;const st=p.st[si];const x=rx+(s-sf)*cw;g.fillStyle=si%4===0?'#3a2020':'#241414';g.fillRect(x,gy,cw-D,D*3);
   if(st.n.length){const d=gmDeg(st.n[0]);const y=gy-(d+1)*rh;g.fillStyle=fcol(st.n[0]);g.fillRect(x,y,cw*(st.l||1)-D*2,gy-y);g.fillStyle='rgba(0,0,0,.25)';g.fillRect(x,y+rh*.4,cw*(st.l||1)-D*2,gy-y-rh*.4);T_(g,nn(st.n[0]),x+D*4,y-D*4,H*.04,'#bdbdbd');
    if(Math.abs(s-sf)<.5&&isRunning()){g.fillStyle=FYE;Ci(g,x+cw/2,y-H*.08,D*5,1);}}}
  const ja=now-S.jump;const jy=ja<.25?Math.sin(ja/.25*Math.PI)*H*.08:0;const ry=gy-(S.d+1)*rh-jy;const run=Math.sin(now*14);gmBot(g,rx+cw*.4,ry,H*.16,'#f2e3c6',-.6+run*.6,run,1,Math.PI+.6-run*.6);
  gmHit('zone',0,0,W*.9,H*.82);},
 down(x,y,q,S,W,H){if(!q)return;const z=y<H*.33?1:y>H*.47?-1:0;S.d=Math.max(0,Math.min(11,S.d+z*(y<H*.12||y>H*.7?2:1)));S.jump=performance.now()/1000;const n=scaleNote(S.d,App.oct*12-12+12);const qq=gmQ();const st=gmP().st[qq.s];gmSnap();st.n=[n];st.l=1;if(qq.live)gmPlay(n,.85);S.hold={s:qq.s,t:performance.now()};gmRun();},
 up(S){if(S.hold){const l=Math.max(1,Math.min(8,Math.round((performance.now()-S.hold.t)/1000/gmSD())));const st=gmP().st[S.hold.s];if(st.n.length)st.l=l;S.hold=null;}},
 dice(S){GMS[6].dice(S);}});
/* 10. fishing bass */
GMS.push({id:'fish',n:'낚시터 베이스',k:'멜로디',how:'물고기를 누르면 낚여서 지금 박에 베이스 음이 들어갑니다. 깊이 사는 물고기일수록 낮은 음이고, 큰 물고기일수록 길게 울립니다.',
 init(S){S.f=[];S.catch=[];S.t=0;},
 spawn(S){const d=Math.floor(Math.random()*7);const sz=[1,1,2,2,4][Math.floor(Math.random()*5)];const dir=Math.random()<.5?1:-1;S.f.push({x:dir>0?-.05:1.05,d,sz,dir,sp:.05+Math.random()*.08,ph:Math.random()*6});},
 draw(g,W,H,S,D){const now=performance.now()/1000;const dt=Math.min(.05,UI.dt||.016);g.fillStyle='#bcd7e6';g.fillRect(0,0,W,H*.16);const gr=g.createLinearGradient(0,H*.16,0,H);gr.addColorStop(0,'#1b5a7a');gr.addColorStop(1,'#04121c');g.fillStyle=gr;g.fillRect(0,H*.16,W,H*.84);
  g.strokeStyle='rgba(255,255,255,.35)';g.lineWidth=D*1.5;g.beginPath();for(let x=0;x<=W;x+=D*8)g.lineTo(x,H*.16+Math.sin(x/W*20+now*2)*D*2);g.stroke();
  /* boat and fisher */const bx=W*.5,by=H*.15;g.fillStyle='#7a4a24';g.beginPath();g.moveTo(bx-W*.08,by-H*.02);g.lineTo(bx+W*.08,by-H*.02);g.lineTo(bx+W*.06,by+H*.03);g.lineTo(bx-W*.06,by+H*.03);g.fill();gmBot(g,bx,by-H*.02,H*.1,'#f2e3c6',-1.2,0,1);g.strokeStyle='#c9a77a';g.lineWidth=D*2;L(g,bx+H*.03,by-H*.09,bx+W*.12,by-H*.14);
  S.t+=dt;if(S.f.length<9&&Math.random()<dt*1.6)this.spawn(S);const base=(App.oct-2)*12;
  for(let d=0;d<7;d++){const y=H*(.24+(6-d)*.1);T_(g,nn(scaleNote(d,base)),W*.015,y+D*4,H*.035,'rgba(255,255,255,.35)');}
  S.f=S.f.filter(f=>f.x>-.1&&f.x<1.1&&!f.got);S.f.forEach(f=>{f.x+=f.dir*f.sp*dt;const y=H*(.24+(6-f.d)*.1)+Math.sin(now*2+f.ph)*D*4;const x=f.x*W;const s=H*(.03+f.sz*.012);const n=scaleNote(f.d,base);g.fillStyle=fcol(n);g.beginPath();g.ellipse(x,y,s*1.6,s,0,0,Math.PI*2);g.fill();
   g.beginPath();g.moveTo(x-f.dir*s*1.4,y);g.lineTo(x-f.dir*s*2.4,y-s*.8);g.lineTo(x-f.dir*s*2.4,y+s*.8);g.fill();g.fillStyle='#000';Ci(g,x+f.dir*s*.9,y-s*.2,s*.18,1);gmHit('fish',x-s*2.2,y-s*1.4,s*4.4,s*2.8,{f});});
  S.catch=S.catch.filter(c=>now-c.t<.7);S.catch.forEach(c=>{const a=(now-c.t)/.7;g.strokeStyle='#e9e9e9';g.lineWidth=D;L(g,bx+W*.12,by-H*.14,c.x,c.y-(c.y-by)*a);g.fillStyle=c.col;Ci(g,c.x+(bx-c.x)*a,c.y-(c.y-by)*a,D*7,1);});
  for(let k=0;k<12;k++){const x=(k*173+now*20)%W,y=H-((now*40+k*57)%(H*.8));g.strokeStyle='rgba(255,255,255,.25)';Ci(g,x,y,D*2,0);}},
 down(x,y,q,S){if(!q||q.k!=='fish')return;const f=q.f;f.got=1;const n=scaleNote(f.d,(App.oct-2)*12);const qq=gmQ();gmSnap();const st=gmP().st[qq.s];st.n=[n];st.l=f.sz;if(qq.live)gmPlay(n,.9,f.sz*gmSD());S.catch.push({x,y,t:performance.now()/1000,col:fcol(n)});gmRun();},
 dice(S){gmSnap();const p=gmP();p.len=16;const base=(App.oct-2)*12;for(let s=0;s<16;s++)p.st[s]={n:[],a:0,s:0};const R=[[0,0,4,0,0,3,4,4],[0,2,4,5,4,2,0,0],[0,0,5,5,3,3,4,4]][Math.floor(Math.random()*3)];for(let k=0;k<8;k++){p.st[k*2].n=[scaleNote(R[k],base)];p.st[k*2].l=k%2?1:2;}gmRun();}});
/* ============ frame, input, hooks ============ */
function gmCur(){return GMS[GM.i];}
function gmSel(i){GM.i=(i+GMS.length)%GMS.length;GM.S={_init:1};const G=gmCur();if(G.init)G.init(GM.S);GM.dr=null;}
function drawFacSurface(){const cv=document.getElementById('fcv');if(!cv)return;const g=cv.getContext('2d');const W=cv.width,H=cv.height;const D=UI.dpr||1;g.setTransform(1,0,0,1,0,0);GM.hits=[];const G=gmCur();if(!GM.S._init){GM.S._init=1;if(G.init)G.init(GM.S);}
 const gh=H*.84;try{g.save();G.draw(g,W,gh,GM.S,D);g.restore();}catch(e){console.error(e);g.restore();}
 g.fillStyle='#050505';g.fillRect(0,gh,W,H-gh);gmRoll(g,W*.01,gh+H*.015,W*.98,H-gh-H*.03,D);
 /* title card */const tw=W*.5;g.fillStyle='rgba(0,0,0,.55)';rr(g,W*.01,H*.01,tw,H*.09,D*6,1);T_(g,(GM.i+1)+'. '+G.n,W*.02,H*.065,H*.042,'#fff','left',1);g.fillStyle={리듬:FCO,화성:FCY,멜로디:FLI}[G.k];rr(g,W*.02+g.measureText((GM.i+1)+'. '+G.n).width+D*10,H*.03,H*.11,H*.045,D*4,1);T_(g,G.k,W*.02+g.measureText((GM.i+1)+'. '+G.n).width+D*10+H*.055,H*.064,H*.03,'#111','center',1);
 const words=G.how;const lines=[];let cur='';const mw=W*.36;g.font=FONT(Math.max(H*.03,D*11.5));for(const ch of words){if(g.measureText(cur+ch).width>mw&&ch===' '){lines.push(cur);cur='';}else cur+=ch;}lines.push(cur);
 if(GM.help){g.fillStyle='rgba(0,0,0,.75)';rr(g,W*.01,H*.11,mw+W*.02,H*.045*lines.length+H*.03,D*6,1);lines.forEach((l,k)=>T_(g,l.trim(),W*.02,H*.15+k*H*.045,H*.03,'#e9e9e9'));}
 gmHit('help',W*.01,H*.01,tw,H*.09);}
function facDown(px,py){const cv=document.getElementById('fcv');const W=cv.width,H=cv.height*.84;const q=gmFind(px,py);if(q&&q.k==='help'){GM.help=!GM.help;return;}GM.help=false;const G=gmCur();if(G.down)G.down(px,py,q,GM.S,W,H);}
function facMove(px,py){const cv=document.getElementById('fcv');if(!cv)return;const G=gmCur();if(G.move)G.move(px,py,GM.S,cv.width,cv.height*.84);}
function facUp(){const cv=document.getElementById('fcv');const G=gmCur();if(G.up)G.up(GM.S,cv?cv.width:1,cv?cv.height*.84:1);if(GM.dr&&GM.dr.lp)clearTimeout(GM.dr.lp);GM.dr=null;}
function facStep(g,t,dur){if(UI.perf!=='factory')return;const G=gmCur();if(G.step)G.step(g,t,dur,GM.S);}
function facDiceSel(){const G=gmCur();if(G.dice)G.dice(GM.S);}
function facSave(){return{gi:GM.i};}function facLoad(o){if(o&&o.gi!=null)gmSel(o.gi);}
gmSel(0);
