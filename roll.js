/* ===== 피아노롤: pad 탭 안 roll =====
   지금 슬롯의 지금 패턴(m.pats[m.cur])을 그대로 편집한다. 스텝 시퀀서와 같은 데이터라 어느 쪽에서 고쳐도 같이 바뀐다.
   음 길이는 음마다 st.nl[음] = 스텝 수(없으면 스텝 길이 st.l, 그것도 없으면 게이트)
   - 빈 칸을 누르면 음을 넣고, 누른 채 오른쪽으로 끌면 길어진다
   - 음을 끌면 옮기고, 음의 오른쪽 끝을 끌면 길이를 바꾼다. 음을 눌렀다 바로 떼면 지운다
   - 왼쪽 건반 줄을 위아래로 끌면 음역이 움직이고, 누르면 그 음이 난다 */
const PR={top:0,rows:18,len:1,g:null,hov:null,vm:false};
const prVel=(st,n)=>st.nv&&st.nv[n]!=null?st.nv[n]:st.v!=null?st.v:(st.a?1:.78);
const prLen=(st,n)=>(st.nl&&st.nl[n])||st.l||1;
const prMono=m=>!isDrum(m)&&(m.p.mode===1||m.p.mode===2||m.model.acc);
/* 줄 목록: 드럼은 패드 16개(위가 높은 번호), 선율은 반음 단위로 top부터 아래로 */
function prRows(m){if(isDrum(m))return[...Array(16)].map((_,i)=>gmNote(m,15-i));if(!PR.top){const ns=[];m.pats[m.cur].st.forEach(s=>s.n.forEach(n=>ns.push(n)));const c=ns.length?Math.round((Math.max(...ns)+Math.min(...ns))/2):App.oct*12+6;PR.top=Math.min(127,Math.max(PR.rows-1,c+(PR.rows>>1)));}return[...Array(PR.rows)].map((_,i)=>PR.top-i);}
function prGeo(cv,m){const W=cv.clientWidth,H=cv.clientHeight,pat=m.pats[m.cur];const kw=Math.max(40,Math.min(64,W*.055)),rh=14;const rows=prRows(m);const cols=Math.max(16,pat.len);return{W,H,kw,rh,rows,cols,cw:(W-kw)/cols,rH:(H-rh)/rows.length,pat};}
function prAt(G,x,y){const c=Math.floor((x-G.kw)/G.cw),r=Math.floor((y-G.rh)/G.rH);return{c,r,n:G.rows[r]};}
/* 그 자리를 덮고 있는 음(시작 스텝 i, 음 n) */
function prHit(G,c,n){for(let i=Math.min(c,G.pat.len-1);i>=0;i--){const st=G.pat.st[i];if(st.n.includes(n)&&i+prLen(st,n)>c)return i;if(c-i>64)break;}return -1;}
function prSetLen(st,n,L){if(L>1||st.l){st.nl=st.nl||{};st.nl[n]=L;}else if(st.nl){delete st.nl[n];if(!Object.keys(st.nl).length)delete st.nl;}}
function prDel(st,n){st.n=st.n.filter(x=>x!==n);['nl','nv'].forEach(q=>{if(st[q]){delete st[q][n];if(!Object.keys(st[q]).length)delete st[q];}});}
function prAdd(m,st,n,L){if(prMono(m))st.n.slice().forEach(x=>prDel(st,x));if(!st.n.includes(n))st.n.push(n);prSetLen(st,n,L);}
function prDown(stt,cv,e){const m=App.rack[App.sel];if(!m)return;const r=cv.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;const G=prGeo(cv,m);
 if(x<G.kw){const a=prAt(G,x,y);stt.pr={k:'scr',y0:y,top0:PR.top,n:a.n,moved:false};if(a.n!=null){m.live(a.n,.8,true);}return;}
 if(y<G.rh)return;const a=prAt(G,x,y);if(a.n==null||a.c<0||a.c>=G.pat.len)return;
 const i=prHit(G,a.c,a.n);
 if(i>=0&&PR.vm){/* vel 모드: 음을 누르고 위아래로 끌면 그 음의 세기 */const st=G.pat.st[i];stt.pr={k:'vel',i,n:a.n,y0:y,v0:prVel(st,a.n),moved:false};PR.g={i,n:a.n};return;}
 if(i>=0){const st=G.pat.st[i];const L=prLen(st,a.n);const xe=G.kw+(i+L)*G.cw;const edge=x>xe-Math.max(10,G.cw*.35);stt.pr={k:edge?'len':'mov',i,n:a.n,dc:a.c-i,moved:false,snap:false};PR.g={i,n:a.n};m.play(a.n,.75,0,.12);return;}
 sqSnap(m);const st=G.pat.st[a.c];prAdd(m,st,a.n,PR.len);stt.pr={k:'len',i:a.c,n:a.n,moved:true,snap:true,neu:true};PR.g={i:a.c,n:a.n};m.play(a.n,.75,0,.12);}
function prMove(stt,cv,e){const q=stt.pr;if(!q)return;const m=App.rack[App.sel];if(!m)return;const r=cv.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;const G=prGeo(cv,m);
 if(q.k==='scr'){if(isDrum(m))return;const d=Math.round((y-q.y0)/G.rH);if(d){q.moved=true;PR.top=Math.max(PR.rows-1,Math.min(127,q.top0+d));}return;}
 const a=prAt(G,x,y);const st=G.pat.st[q.i];if(!st||!st.n.includes(q.n))return;
 if(q.k==='vel'){const v=Math.max(.05,Math.min(1,Math.round((q.v0+(q.y0-y)/Math.max(80,G.H*.4))*100)/100));if(!q.moved){sqSnap(m);q.moved=true;}(st.nv||(st.nv={}))[q.n]=v;PR.vt=v;return;}
 if(q.k==='len'){const L=Math.max(1,Math.min(64,a.c-q.i+1));if(L!==prLen(st,q.n)){if(!q.snap){sqSnap(m);q.snap=true;}prSetLen(st,q.n,L);q.moved=true;}return;}
 /* 옮기기 */const ni=Math.max(0,Math.min(G.pat.len-1,a.c-q.dc));const nn2=a.n==null?q.n:Math.max(0,Math.min(127,a.n));
 if(ni===q.i&&nn2===q.n)return;if(!q.snap){sqSnap(m);q.snap=true;}const L=prLen(st,q.n);prDel(st,q.n);prAdd(m,G.pat.st[ni],nn2,L);if(nn2!==q.n)m.play(nn2,.7,0,.1);q.i=ni;q.n=nn2;q.moved=true;PR.g={i:ni,n:nn2};}
function prUp(stt){const q=stt.pr;if(!q)return;const m=App.rack[App.sel];
 if(q.k==='scr'){if(q.n!=null&&m)m.live(q.n,0,false);}
 else if(q.k==='vel'){const st=m&&m.pats[m.cur].st[q.i];if(st&&m)m.play(q.n,prVel(st,q.n),0,.12);PR.vt=null;}
 else if(m){const st=m.pats[m.cur].st[q.i];if(!q.moved&&st){sqSnap(m);prDel(st,q.n);PR.g=null;}else if(st&&st.n.includes(q.n))PR.len=prLen(st,q.n);}
 stt.pr=null;}
/* 그리기: 화면 갱신마다(ui2 frame) 부른다 */
function drawRoll(cv,m){const d=2;const G=prGeo(cv,m);if(cv.width!==Math.round(G.W*d)||cv.height!==Math.round(G.H*d)){cv.width=Math.round(G.W*d);cv.height=Math.round(G.H*d);}
 const g=cv.getContext('2d');g.setTransform(d,0,0,d,0,0);const{W,H,kw,rh,rows,cols,cw,rH,pat}=G;const dr=isDrum(m);const sc=SCALES[App.scale][1];
 g.fillStyle='#e9e7e2';g.fillRect(0,0,W,H);
 /* 줄 바탕: 검은 건반 줄은 어둡게, 조 밖의 음은 더 어둡게 */
 rows.forEach((n,r)=>{const y=rh+r*rH;const pc=((n%12)+12)%12,rel=((n-App.key)%12+12)%12;const blk=[1,3,6,8,10].includes(pc);
  g.fillStyle=dr?(r%2?'#e4e2dc':'#eae8e3'):(!sc.includes(rel)?'#d6d4ce':blk?'#e0ded8':'#ecebe6');g.fillRect(kw,y,W-kw,rH);
  g.fillStyle=dr?'#f3f2ee':blk?'#2a2a2c':'#f3f2ee';g.fillRect(0,y+.5,kw-3,rH-1);
  g.fillStyle=dr||!blk?'#66645f':'#bdbbb5';g.font=`${Math.min(11,rH*.62)}px ${getComputedStyle(document.body).fontFamily}`;g.textBaseline='middle';g.textAlign='right';
  const lab=dr?padName(m,gmPad(m,n))+' '+n:(pc===0||rH>=13?nn(n):'');if(lab)g.fillText(lab,kw-8,y+rH/2);
  if(!dr&&rel===0){g.fillStyle='#ef5a22';g.fillRect(kw-3,y,2,rH);}});
 /* 세로선: 스텝, 박, 마디(박자표를 따름: 4/4면 4·16스텝, 3/4면 4·12, 6/8이면 6·12) */
 const BB=spb(),bs=bstep();for(let c=0;c<=cols;c++){const x=kw+c*cw;g.fillStyle=c%BB===0?'#9c9a94':c%bs===0?'#bdbbb5':'#d3d1cb';g.fillRect(Math.round(x)-(c%BB===0?.5:0),rh,c%BB===0?1.2:.6,H-rh);}
 for(let r=0;r<=rows.length;r++){g.fillStyle='rgba(0,0,0,.06)';g.fillRect(kw,rh+r*rH,W-kw,.5);}
 if(pat.len<cols){g.fillStyle='rgba(221,219,212,.75)';g.fillRect(kw+pat.len*cw,rh,(cols-pat.len)*cw,H-rh);}
 /* 위 눈금: 마디 번호 */
 g.fillStyle='#dddbd4';g.fillRect(0,0,W,rh);g.fillStyle='#8d8b86';g.font=`10px ${getComputedStyle(document.body).fontFamily}`;g.textAlign='left';g.textBaseline='middle';
 for(let c=0;c<cols;c+=bs)g.fillText(c%BB===0?String(c/BB+1):'·',kw+c*cw+3,rh/2);
 g.textAlign='right';g.fillText('P'+(m.cur+1)+'  new '+PR.len+' st',W-4,rh/2);
 /* 음 */
 const idx=new Map(rows.map((n,r)=>[n,r]));let above=0,below=0;
 for(let i=0;i<pat.len;i++){const st=pat.st[i];if(!st.n.length)continue;
  st.n.forEach(n=>{const r=idx.get(n);if(r==null){if(n>rows[0])above++;else below++;return;}const L=Math.min(prLen(st,n),pat.len-i);const x=kw+i*cw+1,y=rh+r*rH+1,w=Math.max(3,L*cw-2),hh=rH-2;
   const sel=PR.g&&PR.g.i===i&&PR.g.n===n;g.fillStyle=sel?'#ef5a22':st.a?'#3a2a24':'#2a2a2c';const vel=prVel(st,n);g.globalAlpha=.45+.55*Math.min(1,vel);g.beginPath();g.roundRect?g.roundRect(x,y,w,hh,2):g.rect(x,y,w,hh);g.fill();g.globalAlpha=1;
   g.fillStyle='rgba(255,255,255,.55)';g.fillRect(x+w-3,y+3,1.2,Math.max(1,hh-6));/* 오른쪽 끝 손잡이 */
   if(PR.vm&&hh>=9){/* 세기 막대 */g.fillStyle='#ef5a22';g.fillRect(x+1,y+hh-2,Math.max(2,(w-4)*vel),2);if(sel&&PR.vt!=null){g.fillStyle='#18171a';g.textAlign='left';g.fillText(Math.round(vel*127),x+w+4,y+hh/2);g.textAlign='right';}}
   if(st.p!=null&&st.p<1){g.strokeStyle='#fff';g.setLineDash([2,2]);g.strokeRect(x+1.5,y+1.5,w-3,hh-3);g.setLineDash([]);}});}
 /* 보이지 않는 음이 위나 아래에 있으면 건반 줄 끝에 표시 */
 g.fillStyle='#ef5a22';if(above){g.beginPath();g.moveTo(kw/2-5,rh+8);g.lineTo(kw/2+5,rh+8);g.lineTo(kw/2,rh+3);g.fill();}if(below){g.beginPath();g.moveTo(kw/2-5,H-8);g.lineTo(kw/2+5,H-8);g.lineTo(kw/2,H-3);g.fill();}
 /* 재생 위치 */
 if(isRunning()&&m.seqOn&&m.seqType===0&&m.playPat===m.cur&&m.playIdx!=null){const x=kw+m.playIdx*cw;g.fillStyle='rgba(239,90,34,.16)';g.fillRect(x,rh,cw,H-rh);g.fillStyle='#ef5a22';g.fillRect(x,0,2,H);}}
function prBarHtml(m){const pb=(a,l,on,o)=>`<div class="pb${on?' on':''}${o?' o':''}" data-a="${a}">${l}</div>`;
 return pb('prseq',m.seqOn&&m.seqType!==0?SQT[m.seqType]+' on':'seq '+(m.seqOn&&m.seqType===0?'on':'off'),m.seqOn)+pb('prec','● rec',m.precord)+pb('sqpat','P'+(m.cur+1),0,1)+pb('sqlen',m.pats[m.cur].len+' st',0,1)
  +(isDrum(m)?'':pb('pr-','▾')+pb('pr+','▴')+pb('prz',PR.rows+' rows'))+pb('prl','new '+PR.len+' st')+pb('prv','vel',PR.vm)+pb('prq','quantize')+pb('prclr','clear')+pb('sqtools','tools',0,1);}
const PRA={'pr-':()=>{PR.top=Math.max(PR.rows-1,PR.top-12);},'pr+':()=>{PR.top=Math.min(127,PR.top+12);},
 prz:()=>{const Z=[12,18,24,36];const c=PR.top-(PR.rows>>1);PR.rows=Z[(Z.indexOf(PR.rows)+1)%Z.length];PR.top=Math.min(127,Math.max(PR.rows-1,c+(PR.rows>>1)));},
 prv:()=>{PR.vm=!PR.vm;toast(PR.vm?'세기: 음을 누르고 위아래로 끌기':'세기 편집 끔');},
 prl:()=>{const L=[1,2,3,4,6,8,16];PR.len=L[(L.indexOf(PR.len)+1)%L.length]||1;},
 /* 퀀타이즈: 마이크로 타이밍을 지운다(스텝 격자 위로) */
 prq:m=>{sqSnap(m);m.pats[m.cur].st.forEach(s=>{delete s.o;});toast('타이밍 맞춤');},
 prclr:m=>{sqSnap(m);m.pats[m.cur].st.forEach(s=>{s.n=[];delete s.nl;});PR.g=null;toast('패턴 '+(m.cur+1)+' 비움 · undo로 되돌림');}};
