/* ===== 패턴 시퀀서 강화 =====
   스텝마다: 노트들 n, 액센트 a, 슬라이드 s, 길이 l(스텝), 벨로시티 v, 확률 p(0–1), 조건 c, 래칫 r(1–4), 마이크로 타이밍 o(-0.5–0.5 스텝), 파라미터 락 pl{키:값}
   패턴마다: 길이 len, 속도 spd(SQSPD 인덱스), 방향 dir. 기기마다: 패턴 체인 sq.chain, 되돌리기 sq.undo
   예전 프로젝트의 스텝(n, a, s, l, v만 있음)은 그대로 재생된다 */
const SQSPD=[.25,.5,.75,1,1.5,2],SQSPDN=['1/4','1/2','3/4','1','3/2','2'];
const SQDIR=['fwd','rev','ping','rnd'];
const SQCOND=['always','1:2','2:2','1:3','2:3','3:3','1:4','2:4','3:4','4:4','fill','not fill','first','not first','prev','not prev'];
App.fill=false;
/* 방향에 따라 k번째 스텝의 칸 번호 */
function sqIdx(k,len,dir){const i=((k%len)+len)%len;if(dir===1)return len-1-i;if(dir===2){const c=Math.max(1,2*len-2),j=((k%c)+c)%c;return j<len?j:c-j;}if(dir===3){let x=Math.imul(k+1,2654435761)>>>0;x^=x>>>15;return x%len;}return i;}
/* 조건: 반복 횟수 it(0부터), fill 버튼, 처음 한 번, 같은 트랙의 바로 앞 조건 스텝 결과 */
function sqCond(m,c,it){if(!c)return true;const s=SQCOND[c]||'always';
 if(s.includes(':')){const[a,b]=s.split(':').map(Number);return it%b===a-1;}
 switch(s){case 'fill':return App.fill;case 'not fill':return!App.fill;case 'first':return it===0;case 'not first':return it>0;case 'prev':return!!m._prev;case 'not prev':return!m._prev;}return true;}
/* 스텝 하나 재생: 조건·확률·래칫·마이크로 타이밍·파라미터 락 */
function sqPlayStep(m,st,it,tt,sdur){
 const pl=st&&st.pl,had=m._pl||{};const now=X.currentTime;
 /* 앞 스텝에서 락이 걸렸고 이번 스텝에는 없는 키는 원래 값으로 */
 for(const k in had)if(!pl||!(k in pl)){m.node.port.postMessage({t:'pa',k,v:m.p[k],at:Math.max(now,tt)});}
 m._pl={};
 if(!st||!st.n.length){m.slideNext=false;return;}
 const ns=m.lmute&&m.lmute.size?st.n.filter(n=>!m.lmute.has(n)):st.n;if(!ns.length){m.slideNext=false;return;}
 if(st.c){const ok=sqCond(m,st.c,it);const s=SQCOND[st.c];if(s!=='prev'&&s!=='not prev')m._prev=ok;if(!ok){m.slideNext=false;return;}}
 if(st.p!=null&&st.p<1&&Math.random()>=st.p){m.slideNext=false;if(st.c)m._prev=false;return;}
 let t0=tt+(st.o||0)*sdur;if(t0<now)t0=now;
 if(pl)for(const k in pl){m.node.port.postMessage({t:'pa',k,v:pl[k],at:t0});m._pl[k]=1;}
 const sl2=m.slideNext;const r=Math.max(1,Math.min(4,st.r|0||1));const vel=st.v!=null?st.v:(st.a?1:.78);
 const d=st.l?sdur*st.l*.96:st.s?sdur*1.05+.01:sdur*(m.gate||.55);
 const nv=n=>st.nv&&st.nv[n]!=null?st.nv[n]:vel;
 if(r===1)ns.forEach(n=>m.play(n,nv(n),t0,st.nl&&st.nl[n]?sdur*st.nl[n]*.96:d,{sl:sl2,ac:st.a}));
 else for(let j=0;j<r;j++){const tj=t0+j*sdur/r;ns.forEach(n=>m.play(n,Math.max(.1,nv(n)*(1-.12*j)),tj,sdur/r*.8,{ac:st.a&&j===0}));}
 m.slideNext=!!st.s;}
/* 격자 한 칸(g)에 해당하는 이 기기의 스텝들. 패턴 속도가 1이 아니면 한 칸에 0개, 1개 또는 여러 개 */
/* sch: 곡 모드의 체인 칸. 체인을 gBase(그 칸들이 시작하는 칸)부터 센다 */
function sqTick(m,g,t,dur,fixed,gBase,sch){
 const first=m.cur,ch=m.sq.chain&&m.sq.chain.length&&(!fixed||sch)?m.sq.chain:null;
 const p0=fixed||m.pats[ch?ch[0]:first];const spd=SQSPD[p0.spd??3];
 if(m._lg==null||g!==m._lg+1){m._k0=Math.floor((g-(gBase||0))*spd+1e-9);m._prev=false;}m._lg=g;
 const gg=g-(gBase||0);const k0=Math.floor(gg*spd+1e-9),k1=Math.floor((gg+1)*spd+1e-9);
 for(let k=k0;k<k1;k++){const sdur=dur/spd;let tt=t+(k/spd-gg)*dur;const kk=k-(fixed||sch?0:m._k0);if(kk%2===1)tt+=App.swing*sdur*.6;
  let pat=p0,pi=ch?ch[0]:first,local=kk;
  if(ch){const tot=ch.reduce((a,i)=>a+m.pats[i].len,0)||1;let r=((kk%tot)+tot)%tot;for(const i of ch){const L=m.pats[i].len;if(r<L){pat=m.pats[i];pi=i;local=r+Math.floor(kk/tot)*L;break;}r-=L;}m.playPat=pi;}else m.playPat=fixed?-1:first;
  const len=Math.max(1,pat.len),idx=sqIdx(local,len,pat.dir|0),it=Math.floor(local/len);m.playIdx=idx;
  sqPlayStep(m,pat.st[idx],it,tt,sdur);}}
/* ---- 녹음: 벨로시티, 길이(손을 뗄 때), 세게 친 음은 액센트. 녹음을 켤 때마다 되돌리기 지점 ---- */
function sqSnap(m){const u=m.sq.undo||(m.sq.undo=[]);u.push({i:m.cur,p:JSON.stringify(m.pats[m.cur])});if(u.length>16)u.shift();}
function sqUndo(m){const u=m.sq.undo;if(!u||!u.length){toast('되돌릴 것이 없음');return;}const s=u.pop();m.pats[s.i]=JSON.parse(s.p);m.cur=s.i;toast('패턴 '+(s.i+1)+' 되돌림');}
function recordStep(m,n,v){if(!m._recPass){sqSnap(m);m._recPass=true;}const p=posAt(X.currentTime);const pat=m.pats[m.cur];const spd=SQSPD[pat.spd??3];
 const gf=stepOfPos(p)*spd,g=Math.round(gf);const idx=sqIdx(g,pat.len,pat.dir|0);const st=pat.st[idx];const was=st.n.length;if(!st.n.includes(n))st.n.push(n);
 /* 세기는 음마다(st.nv), 비어 있던 스텝이면 누른 시각의 어긋남(스텝의 ±0.5)을 st.o에 남긴다. quantize로 지울 수 있다 */
 (st.nv||(st.nv={}))[n]=Math.round((v??.8)*100)/100;if(v>.95)st.a=1;if(!was&&!CFG.recq)st.o=Math.round((gf-g)*100)/100;
 (m._rec||(m._rec={}))[n]={st,t:X.currentTime};}
function recordEnd(m,n){const r=m._rec&&m._rec[n];if(!r)return;delete m._rec[n];const pat=m.pats[m.cur];const sd=stepSec(Math.floor(stepOfPos(posAt(r.t))))/SQSPD[pat.spd??3];const k=Math.round((X.currentTime-r.t)/sd);if(k>=2){(r.st.nl||(r.st.nl={}))[n]=Math.min(64,k);}}
/* ---- 패턴 도구 ---- */
function sqRange(m){const p=m.pats[m.cur];return{p,s:p.st.slice(0,p.len)};}
function sqShift(m,d){sqSnap(m);const{p,s}=sqRange(m);if(d>0)s.unshift(s.pop());else s.push(s.shift());p.st.splice(0,p.len,...s);}
function sqTrans(m,d){sqSnap(m);const{s}=sqRange(m);const dr=isDrum(m);s.forEach(st=>{const f=n=>dr?n:Math.max(0,Math.min(127,n+d));['nl','nv'].forEach(q=>{if(st[q]){const o={};for(const k in st[q])o[f(+k)]=st[q][k];st[q]=o;}});st.n=st.n.map(f);});}
function sqRev(m){sqSnap(m);const{p,s}=sqRange(m);s.reverse();p.st.splice(0,p.len,...s);}
function sqDouble(m){sqSnap(m);const p=m.pats[m.cur];const L=p.len;if(L>32){toast('64칸이 최대');return;}for(let i=0;i<L;i++)p.st[i+L]=JSON.parse(JSON.stringify(p.st[i]));p.len=L*2;}
function sqHuman(m){sqSnap(m);const{s}=sqRange(m);s.forEach(st=>{if(!st.n.length)return;st.o=Math.round((Math.random()-.5)*.16*100)/100;st.v=Math.round(Math.max(.3,Math.min(1,(st.v??.78)+(Math.random()-.5)*.25))*100)/100;});}
/* 유클리드 리듬(Bjorklund): len 칸에 k번을 고르게. 드럼은 고른 패드 줄, 선율은 으뜸음 줄에 */
function euclid(k,n){const out=[];for(let i=0;i<n;i++)out.push(((i*k)%n)<k?1:0);return out;}
function sqEuclid(m,k){sqSnap(m);const{s}=sqRange(m);const n=isDrum(m)?gmNote(m,App.selPad):scaleNote(0,App.oct*12);const e=euclid(k,s.length);s.forEach((st,i)=>{st.n=st.n.filter(x=>x!==n);if(e[i])st.n.push(n);});}
/* ---- 스텝 편집 페이지(노브 4개 × 2): 고른 스텝의 벨로시티·확률·래칫·마이크로, 길이·조건·패턴 속도·방향 ---- */
function sqSel(m){const p=m.pats[m.cur];const i=Math.max(0,Math.min(p.len-1,UI.selStep|0));return{p,i,st:p.st[i]};}
function seqPages(m){if(!m||m.seqType!==0)return[];const S_=(l,mn,mx,d,c,o)=>S(l,mn,mx,d,c,o);const g=()=>sqSel(m);
 return[{n:'step',it:[it('velocity',S_('sv',.05,1,.78),()=>g().st.v??(g().st.a?1:.78),v=>{const st=g().st;st.v=Math.round(v*100)/100;delete st.nv;/* 스텝 세기를 바꾸면 음별 세기는 지운다 */},v=>(v*100|0)+''),
   it('chance',S_('sp',0,1,1),()=>g().st.p??1,v=>{g().st.p=Math.round(v*100)/100;},v=>(v*100|0)+'%'),
   it('ratchet',S_('sr',1,4,1,'int'),()=>g().st.r||1,v=>{g().st.r=v|0;},v=>'×'+(v|0)),
   it('nudge',S_('so',-.5,.5,0),()=>g().st.o||0,v=>{g().st.o=Math.round(v*100)/100;},v=>(v>0?'+':'')+(v*100|0)+'%')]},
  {n:'step+',it:[it('length',S_('sl',0,16,0,'int'),()=>g().st.l||0,v=>{g().st.l=v|0;},v=>v?(v|0)+' st':'gate'),
   it('condition',S_('sc',0,SQCOND.length-1,0,'sel',SQCOND),()=>g().st.c||0,v=>{g().st.c=v|0;}),
   it('speed',S_('ss',0,5,3,'sel',SQSPDN),()=>g().p.spd??3,v=>{g().p.spd=v|0;}),
   it('direction',S_('sd',0,3,0,'sel',SQDIR),()=>g().p.dir|0,v=>{g().p.dir=v|0;})]}];}
/* 파라미터 락: lock을 켜고 스텝을 고른 채 노브를 돌리면 그 스텝에만 값이 걸린다(소리는 바로 미리 듣기) */
function sqLock(m,k,v){const{st}=sqSel(m);(st.pl||(st.pl={}))[k]=v;m.node.port.postMessage({t:'pa',k,v,at:0});}
function sqUnlock(m){const{st}=sqSel(m);delete st.pl;m.node.port.postMessage({t:'eng',e:m.e,p:m.full()});}
/* ---- 시퀀서 막대 버튼 동작 ---- */
const SQA={sqlen:m=>setTimeout(()=>openPick('sqlen'),0),sqpat:m=>setTimeout(()=>openPick('sqpat'),0),sqedit:m=>{if(!UI.sqEdit){UI.sqEdit=1;UI.sqLock=0;}else if(!UI.sqLock)UI.sqLock=1;else{UI.sqEdit=0;UI.sqLock=0;}},sqlock:m=>{UI.sqLock^=1;if(UI.sqLock)UI.sqEdit=1;},sqfill:()=>{App.fill=!App.fill;},
 sqspd:m=>{const p=m.pats[m.cur];p.spd=((p.spd??3)+1)%SQSPD.length;},sqdir:m=>{const p=m.pats[m.cur];p.dir=((p.dir|0)+1)%SQDIR.length;},
 sqshl:m=>sqShift(m,-1),sqshr:m=>sqShift(m,1),'sqtr-':m=>sqTrans(m,-1),'sqtr+':m=>sqTrans(m,1),sqrev:sqRev,sqdbl:sqDouble,sqhum:sqHuman,squndo:sqUndo,
 sqcadd:m=>{const c=m.sq.chain||(m.sq.chain=[]);if(c.length<16)c.push(m.cur);toast('체인: '+c.map(i=>i+1).join(' → '));},sqcclr:m=>{m.sq.chain=[];toast('체인 비움');},
 squnlock:m=>sqUnlock(m)};
/* 시퀀서 막대: 녹음, 패턴 1–8, 길이, 스텝 편집·락·fill, 속도·방향, 체인, 도구 메뉴. 줄 이동(▾▴)은 선율 악기만 */
function seqBarHtml(m){if(m.seqType!==0)return'';const p=m.pats[m.cur],c=m.sq.chain||[];const pb=(a,l,on,o,nw)=>`<div class="pb${on?' on':''}${o?' o':''}${nw?' nw':''}" data-a="${a}">${l}</div>`;
 const tag=((p.spd??3)!==3?' ×'+SQSPDN[p.spd]:'')+((p.dir|0)?['','←','↔','?'][p.dir]:'');/* 속도·방향은 step+ 노브 페이지, 바뀌었으면 패턴 버튼에 표시 */
 return pb('prec','● rec',m.precord)+pb('sqpat','P'+(m.cur+1)+tag+(m.playPat>=0&&m.playPat!==m.cur&&isRunning()?' ▸'+(m.playPat+1):''),0,1)+pb('sqlen',p.len+' st',0,1)+(p.len>16?pb('spg','pg'+(UI.spg+1),0,0,1):'')+(isDrum(m)?'':pb('rows-','▾',0,0,1)+pb('rows+','▴',0,0,1))
  +`<div class="pb sep${UI.sqEdit?' on':''}${UI.sqLock?' o':''}" data-a="sqedit">${UI.sqLock?'lock':'step'}</div>`+pb('sqfill','fill',App.fill)/* step 버튼: 끔 → 스텝 편집 → 파라미터 락 → 끔 */
  +pb('sqcadd',c.length?'ch '+c.map(i=>i+1).join(''):'chain +',c.length)+(c.length?pb('sqcclr','×',0,0,1):'')+pb('sqtools','tools',0,1);}
/* 도구 고르기 창 */
if(typeof PICK!=='undefined'){
 PICK.sqtools=m=>({t:'패턴 도구',o:[{l:'undo',d:'녹음·도구 전으로'},{l:'dice',d:'무작위 패턴'},{l:'copy → '+((m.cur+1)%8+1),d:'다음 칸에 복사'},{l:'clear',d:'패턴 비우기'},{l:'← shift',d:'한 칸 앞으로'},{l:'shift →',d:'한 칸 뒤로'},{l:'transpose −',d:'반음 내림'},{l:'transpose +',d:'반음 올림'},{l:'reverse',d:'거꾸로'},{l:'double',d:'길이 두 배로 복사'},{l:'humanize',d:'타이밍·세기를 조금씩'},{l:'euclid …',d:'고른 줄에 고르게 찍기'},{l:'unlock step',d:'고른 스텝의 파라미터 락 지우기'}],cur:-1,cols:3,
  set:i=>{const f=[()=>sqUndo(m),()=>{sqSnap(m);dicePattern(m);if(!m.seqOn)setSeq(m,true);},()=>{const j=(m.cur+1)%8;m.pats[j]=JSON.parse(JSON.stringify(m.pats[m.cur]));m.cur=j;},()=>{sqSnap(m);m.pats[m.cur]=newPat(m.pats[m.cur].len);},()=>sqShift(m,-1),()=>sqShift(m,1),()=>sqTrans(m,-1),()=>sqTrans(m,1),()=>sqRev(m),()=>sqDouble(m),()=>sqHuman(m),()=>setTimeout(()=>openPick('sqeuc'),0),()=>sqUnlock(m)][i];f&&f();}});
 PICK.sqpat=m=>({t:'패턴 (체인 안에 든 것은 ·)',o:[0,1,2,3,4,5,6,7].map(i=>({l:(i+1)+((m.sq.chain||[]).includes(i)?' ·':''),d:m.pats[i].st.slice(0,m.pats[i].len).filter(q=>q.n.length).length+' steps · '+m.pats[i].len})),cur:m.cur,cols:4,set:i=>{m.cur=i;}});
 PICK.sqlen=m=>({t:'패턴 길이',o:[1,2,3,4,5,6,7,8,12,16,24,32,48,64].map(n=>({l:String(n)})),cur:[1,2,3,4,5,6,7,8,12,16,24,32,48,64].indexOf(m.pats[m.cur].len),cols:7,set:i=>{m.pats[m.cur].len=[1,2,3,4,5,6,7,8,12,16,24,32,48,64][i];UI.spg=0;}});
 PICK.sqeuc=m=>({t:'유클리드: 몇 번 칠까 ('+m.pats[m.cur].len+'칸)',o:[2,3,4,5,6,7,8,9,10,11,12,13].map(k=>({l:k+' / '+m.pats[m.cur].len})),cur:-1,cols:6,set:i=>sqEuclid(m,i+2)});}
