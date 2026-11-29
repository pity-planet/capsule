/* ===== OR–4 performance surface ===== */
const PT=['keys','launch','chord','pads','seq','song','audio','factory','text','photo'];
/* 입력 탭 네 개: keys(건반으로 음 넣기), pad(패드, 스텝 시퀀스, 곡 배치), audio(마이크·라인 입력), fun(음악 만드는 놀이와 변환기) */
const PGR=[{id:'keys',n:'keys',s:['keys','launch','chord']},{id:'pad',n:'pad',s:['pads','seq','song']},{id:'audio',n:'audio',s:['audio']},{id:'fun',n:'fun',s:['factory','text','photo']}];const PSN={keys:'piano',launch:'grid',chord:'chord',pads:'pads',seq:'seq',song:'song',audio:'input',factory:'factory',text:'text',photo:'photo'};const SQT=['pattern','endless','tombola','sketch','arp','finger','hold'];
function posStr(p){const sr=X.sampleRate;const s=p/sr;const B=barLen(),b=sl()*4;return(Math.floor(p/B)+1)+'.'+(Math.floor((p%B)/b)+1)+'  '+Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0')+'.'+String(Math.floor((s%1)*100)).padStart(2,'0');}
/* 드럼 패드 이름: 모델이 padN을 주면 그것(드럼 머신마다 다름), 샘플러는 번호 */
function padName(m,i){if(m.model.samp==='drum')return'pad '+(i+1);return(m.model.padN&&m.model.padN(m.p)[i])||DRN[i]||'pad '+(i+1);}
function isDrum(m){return m&&(m.model.drum||m.model.samp==='drum'||(m.model.e==='rom'&&m.e==='drum'));}
function renderPerf(){const m=App.rack[App.sel];const dv=$('dev');const fm=['factory','text','photo'].includes(UI.perf);if(dv.classList.contains('fac')!==fm){dv.classList.toggle('fac',fm);sizeCanvas();}const pb=$('pbar');const GR=PGR.find(g=>g.s.includes(UI.perf))||PGR[0];UI.gsub=UI.gsub||{};UI.gsub[GR.id]=UI.perf;PREF.set('perf',UI.perf);let b=PGR.map(g=>`<div class="pb tab grp ${g===GR?'on':''}" data-a="grp:${g.id}">${g.n}</div>`).join('');if(UI.fold){pb.innerHTML=b;foldBtn();return;}
 if(GR.s.length>1)b+=GR.s.map((t,i)=>`<div class="pb sub ${UI.perf===t?'on':''} ${i===0?'sep':''}" data-a="tab:${t}">${PSN[t]||t}</div>`).join('');const sc=SCALES[App.scale][0];
 const kk=`<div class="pb sep" data-a="oct-">oct −</div><div class="pb" data-a="oct+">${App.oct-1} +</div><div class="pb" data-a="key">key ${NOTE[App.key]}</div><div class="pb" data-a="scale">${sc}</div>`;
 if(UI.perf==='keys')b+=kk+`<div class="pb sep ${UI.kfold?'on':''}" data-a="kfold">fold</div><div class="pb ${UI.kglide?'on':''}" data-a="kglide">glide</div><div class="pb ${UI.klatch?'on':''}" data-a="klatch">latch</div>`;
 if(UI.perf==='launch')b+=kk+`<div class="pb sep" data-a="grow">rows +${UI.grow||3}</div>`;
 if(UI.perf==='pads')b+=['play','roll','xy'].map(p=>`<div class="pb ${UI.pmode===p?'on o':''} ${p==='play'?'sep':''}" data-a="pmode:${p}">${p}</div>`).join('')+kk;
 if(UI.perf==='seq'&&m){b+=`<div class="pb sep o" data-a="stype">${SQT[m.seqType]} ▾</div><div class="pb ${m.seqOn?'on':''}" data-a="seqon">seq ${m.seqOn?'on':'off'}</div>`;
  if(m.seqType===0)b+=`<div class="pb ${m.precord?'on':''}" data-a="prec">● rec</div>`+[0,1,2,3,4,5,6,7].map(i=>`<div class="pb ${m.cur===i?'on':''}" data-a="pat:${i}">${i+1}</div>`).join('')+`<div class="pb" data-a="len-">len −</div><div class="pb" data-a="len+">${m.pats[m.cur].len} +</div><div class="pb" data-a="rows-">▾</div><div class="pb" data-a="rows+">▴</div>`+(m.pats[m.cur].len>16?`<div class="pb" data-a="spg">page ${UI.spg+1}</div>`:'')+`<div class="pb" data-a="pdice">dice</div><div class="pb" data-a="rot">rotate</div><div class="pb" data-a="pcopy">copy → ${(m.cur+1)%8+1}</div><div class="pb" data-a="pclr">clear</div>`;
  if(m.seqType===1)b+=`<div class="pb ${m.precord?'on':''}" data-a="prec">● rec</div><div class="pb" data-a="erest">rest</div><div class="pb" data-a="edel">del</div><div class="pb" data-a="erate">${['1/16','1/8','1/4'][m.sq.erate]}</div><div class="pb" data-a="edice">dice</div><div class="pb" data-a="eclr">clear</div>`;
  if(m.seqType===2)b+=`<div class="pb" data-a="tsides">${m.sq.tom.sides} sides</div><div class="pb" data-a="trot">spin ${m.sq.tom.rot.toFixed(2)}</div><div class="pb" data-a="tgrav">gravity ${m.sq.tom.grav.toFixed(1)}</div><div class="pb" data-a="tdice">dice</div><div class="pb" data-a="tclr">clear</div>`;
  if(m.seqType===3)b+=`<div class="pb" data-a="skdice">dice</div><div class="pb" data-a="skclr">clear</div>`;
  if(m.seqType===4){const A=m.sq.arp;b+=`<div class="pb" data-a="amode">${['up','down','up-down','random','pedal','played'][A.mode]}</div><div class="pb" data-a="aoct">oct ${A.oct}</div><div class="pb" data-a="arate">${['1/8','1/16','1/32','1/4'][A.rate]}</div><div class="pb" data-a="agate">gate ${(A.gate*100)|0}</div><div class="pb ${A.latch?'on':''}" data-a="alatch">latch</div><div class="pb" data-a="aclr">clear</div>`;}
  if(m.seqType===6)b+=`<div class="pb" data-a="hclr">release all</div>`;}
 if(UI.perf==='chord')b+=`<div class="pb sep" data-a="key">key ${NOTE[App.key]}</div><div class="pb" data-a="scale">${sc}</div><div class="pb o" data-a="chq">${['triad','7th','sus4','add9','power'][UI.chq]}</div><div class="pb" data-a="cinv">inv ${UI.cinv}</div><div class="pb ${UI.cbass?'on':''}" data-a="cbass">bass</div><div class="pb ${UI.strum?'on':''}" data-a="strum">strum</div><div class="pb" data-a="cdice">dice progression</div>`+(UI.prog?`<div class="pb on" data-a="cnext">${UI.prog.map(d=>['i','ii','iii','iv','v','vi','vii'][d]).join(' ')} ▸</div>`:'');
 if(UI.perf==='song')b+=`<div class="pb sep ${SONG.on?'on':''}" data-a="son">song ${SONG.on?'on':'off'}</div><div class="pb ${SONG.brush<0?'on':''}" data-a="br:-1">✕</div>`+[0,1,2,3,4,5,6,7].map(i=>`<div class="pb ${SONG.brush===i?'on':''}" data-a="br:${i}">${i+1}</div>`).join('')+`<div class="pb" data-a="slen-">len −</div><div class="pb" data-a="slen+">${SONG.len} +</div><div class="pb" data-a="sscr">bars ${UI.sscroll+1}–${UI.sscroll+16}</div><div class="pb" data-a="sdice">dice</div>`;
 if((UI.perf==='text'||UI.perf==='photo')&&m){cvSlots();const mm=App.rack[CV.ms],mc=App.rack[CV.cs];b+=`<div class="pb sep o ${CV.pv?'on':''}" data-a="cvplay">${CV.pv?'■ 멈춤':'▶ 미리듣기'}</div><div class="pb" data-a="cvm">멜로디 → ${CV.ms+1} ${mm?mm.model.code:''}</div><div class="pb" data-a="cvc">코드 → ${CV.cs+1} ${mc?mc.model.code:''}</div><div class="pb" data-a="cvbars">${CV.bars}마디</div><div class="pb sep o" data-a="cvapply">패턴에 넣기</div><div class="pb" data-a="cvdice">${UI.perf==='text'?'예시 문장':'예시 사진'}</div>`;}
 if(UI.perf==='factory'&&m){const len=m.pats[m.cur].len;b+=`<div class="pb sep o" data-a="game">${GM.i+1}. ${GMS[GM.i].n}</div><div class="pb ${m.seqOn?'on':''}" data-a="gplay">${m.seqOn?'■ 정지':'▶ 재생'}</div><div class="pb" data-a="gundo">되돌리기</div><div class="pb" data-a="gclr">비우기</div><div class="pb" data-a="fdice">dice</div><div class="pb sep" data-a="gpat">패턴 ${m.cur+1}</div><div class="pb" data-a="glen">${+(len/16).toFixed(2)}마디</div><div class="pb" data-a="ghelp">?</div>`;}
 pb.innerHTML=b;foldBtn();pb.querySelectorAll('[data-a]').forEach(el=>{if(PICK[el.dataset.a.split(':')[0]])el.classList.add('pk');});buildSurface();}
function perfAction(a){const m=App.rack[App.sel];const[c,v]=a.split(':');switch(c){
 case 'grp':{if(UI.fold)setFold(false);const g=PGR.find(x=>x.id===v)||PGR[0];UI.perf=(UI.gsub&&UI.gsub[v])||g.s[0];if(UI.perf==='factory'&&UI.mode!=='rack')setMode('rack');break;}case 'tab':UI.perf=v;if(v==='factory'&&UI.mode!=='rack')setMode('rack');break;case 'game':gmSel(GM.i+1);break;case 'cvplay':if(CV.pv)cvStop();else cvPreview();break;case 'cvapply':cvApply();break;case 'cvm':cvSlots();CV.ms=(CV.ms+1)%8;break;case 'cvc':cvSlots();CV.cs=(CV.cs+1)%8;break;case 'cvbars':CV.bars=CV.bars%4+1;cvGen();break;case 'cvdice':if(UI.perf==='text'){const T=['광주의 밤은 빛으로 노래한다.','바다가 열리면 섬과 섬이 손을 잡는다!','오늘 점심은 뭐 먹을까?','Hello, little robot. Shall we dance?','대숲에 바람이 불면 마림바가 운다.','Every city has a song.'];CV.txt=T[Math.floor(Math.random()*T.length)];}else cvSample();cvGen();break;case 'gplay':if(m.seqOn)setSeq(m,false);else gmRun();break;case 'gundo':gmUndo();break;case 'gclr':gmClear();break;case 'fdice':facDiceSel();break;case 'gpat':m.cur=(m.cur+1)%8;break;case 'glen':{const p=m.pats[m.cur];const L=[16,32,64];gmLen(L[(L.indexOf(p.len)+1)%3]||16);break;}case 'ghelp':GM.help=!GM.help;break;case 'oct-':App.oct=Math.max(1,App.oct-1);break;case 'oct+':App.oct=Math.min(8,App.oct+1);break;case 'key':App.key=(App.key+1)%12;break;case 'scale':App.scale=(App.scale+1)%SCALES.length;break;
 case 'kfold':UI.kfold^=1;break;case 'kglide':UI.kglide^=1;break;case 'klatch':UI.klatch^=1;if(!UI.klatch){UI.lat.forEach(n=>m.live(n,0,false));UI.lat.clear();}break;case 'pmode':UI.pmode=v;break;case 'grow':UI.grow=((UI.grow||3)%5)+1;break;
 case 'stype':m.seqType=(m.seqType+1)%SQT.length;m.soft();m.sq.hold.clear();break;case 'seqon':setSeq(m,!m.seqOn);break;case 'prec':m.precord=!m.precord;if(m.precord&&!m.seqOn)setSeq(m,true);break;
 case 'pat':m.cur=+v;break;case 'len-':{const p=m.pats[m.cur];p.len=Math.max(1,p.len-1);break;}case 'len+':{const p=m.pats[m.cur];p.len=Math.min(64,p.len+1);break;}case 'spg':UI.spg=(UI.spg+1)%Math.ceil(m.pats[m.cur].len/16);break;
 case 'rows-':UI.sv=isDrum(m)?0:Math.max(-14,UI.sv-1);break;case 'rows+':UI.sv=isDrum(m)?8:Math.min(21,UI.sv+1);break;
 case 'pdice':dicePattern(m);if(!m.seqOn)setSeq(m,true);break;case 'pclr':m.pats[m.cur]=newPat(m.pats[m.cur].len);break;case 'pcopy':{const j=(m.cur+1)%8;m.pats[j]=JSON.parse(JSON.stringify(m.pats[m.cur]));m.cur=j;break;}
 case 'rot':{const p=m.pats[m.cur];const s=p.st.slice(0,p.len);s.unshift(s.pop());p.st.splice(0,p.len,...s);break;}
 case 'erest':m.sq.endless.push(-1);break;case 'edel':m.sq.endless.pop();break;case 'eclr':m.sq.endless=[];break;case 'erate':m.sq.erate=(m.sq.erate+1)%3;break;
 case 'edice':{const n=8+Math.floor(Math.random()*9);m.sq.endless=[...Array(n)].map(()=>Math.random()<.18?-1:scaleNote(Math.floor(Math.random()*9)-2,App.oct*12));if(!m.seqOn)setSeq(m,true);break;}
 case 'tsides':m.sq.tom.sides=m.sq.tom.sides>=8?3:m.sq.tom.sides+1;break;case 'trot':{const L=[0,.15,.35,.7,1.2,-.35];m.sq.tom.rot=L[(L.indexOf(m.sq.tom.rot)+1)%L.length];break;}case 'tgrav':{const L=[.1,.4,.8,1.4];m.sq.tom.grav=L[(L.indexOf(m.sq.tom.grav)+1)%L.length];break;}case 'tclr':m.sq.tom.balls=[];break;
 case 'tdice':{m.sq.tom.balls=[];for(let k=0;k<5;k++)tomAdd(m,scaleNote(Math.floor(Math.random()*10),App.oct*12),.8);m.sq.tom.sides=3+Math.floor(Math.random()*6);if(!m.seqOn)setSeq(m,true);break;}
 case 'skdice':{let d=Math.floor(Math.random()*7);m.sq.sketch=m.sq.sketch.map(()=>{if(Math.random()<.25)return -1;d=Math.max(0,Math.min(13,d+Math.round((Math.random()*2-1)*2)));return scaleNote(d,App.oct*12);});if(!m.seqOn)setSeq(m,true);break;}case 'skclr':m.sq.sketch.fill(-1);break;
 case 'amode':m.sq.arp.mode=(m.sq.arp.mode+1)%6;break;case 'aoct':m.sq.arp.oct=m.sq.arp.oct%4+1;break;case 'arate':m.sq.arp.rate=(m.sq.arp.rate+1)%4;break;case 'agate':{const L=[.2,.4,.6,.9];m.sq.arp.gate=L[(L.indexOf(m.sq.arp.gate)+1)%4];break;}case 'alatch':m.sq.arp.latch=m.sq.arp.latch?0:1;break;case 'aclr':m.arpHeld=[];break;
 case 'hclr':m.sq.hold.forEach(n=>m.noteOff(n));m.sq.hold.clear();break;
 case 'chq':UI.chq=(UI.chq+1)%5;break;case 'cinv':UI.cinv=(UI.cinv+1)%3;break;case 'cbass':UI.cbass^=1;break;case 'strum':UI.strum^=1;break;case 'cdice':UI.prog=diceChords();UI.progI=0;break;case 'cnext':UI.progI=(UI.progI+1)%4;break;
 case 'son':SONG.on=!SONG.on;if(SONG.on&&!isRunning())seqFree(true);break;case 'br':SONG.brush=+v;break;case 'slen-':SONG.len=Math.max(1,SONG.len-1);break;case 'slen+':SONG.len=Math.min(64,SONG.len+1);break;case 'sscr':UI.sscroll=(UI.sscroll+16)%64;break;
 case 'sdice':{for(let s=0;s<8;s++){for(let b=0;b<SONG.len;b++)SONG.cells[s][b]=Math.random()<(s<2?.85:.45)?(Math.random()<.5?0:1):-1;}break;}}
 renderPerf();}
function buildSurface(){const s=$('surf');s.innerHTML='';const W=s.clientWidth,H=s.clientHeight;const m=App.rack[App.sel];const gap=Math.max(4,W*.005);
 const add=(cls,x,y,w,h2,html,data)=>{const e=h('div',cls,html);e.style.cssText=`left:${x}px;top:${y}px;width:${w}px;height:${h2}px`;if(data)for(const k in data)e.dataset[k]=data[k];s.appendChild(e);return e;};
 const keyboard=(x0,y0,w,hh,oct,nw)=>{const sc=SCALES[App.scale][1];const mark=n=>{const r=((n-App.key)%12+12)%12;return r===0?' rt':sc.includes(r)?' sc':'';};
  if(UI.kfold&&!(m&&isDrum(m))){const L=sc.length;const cols=Math.min(16,L*2+1);const kw=w/cols,rh=(hh-gap)/2;for(let r=0;r<2;r++)for(let i=0;i<cols;i++){const n=scaleNote(i+(r?L:0),oct*12);add('ky'+mark(n),x0+i*kw+gap/2,y0+(r?0:rh+gap),kw-gap,rh,nn(n),{n});}return;}
  nw=nw||15;const kw=w/nw,base=oct*12,WH=[0,2,4,5,7,9,11];const uh=hh*.44,lh=hh-uh-gap;
  for(let i=0;i<nw;i++){const n=base+Math.floor(i/7)*12+WH[i%7];add('ky'+mark(n),x0+i*kw+gap/2,y0+uh+gap,kw-gap,lh,n%12===0?nn(n):'',{n});}
  for(let i=0;i<nw-1;i++){const d=i%7;if(d===2||d===6)continue;const n=base+Math.floor(i/7)*12+WH[d]+1;add('ky bl'+mark(n),x0+(i+.5)*kw+gap/2,y0,kw-gap,uh,'',{n});}};
 if(UI.perf==='keys'){const rw=Math.max(34,W*.04);const e=add('rib',0,0,rw,H,'<i></i><span>bend</span>',{rib:'bend'});e.querySelector('i').style.top=(H/2-2)+'px';keyboard(rw+gap,0,W-rw-gap,H,App.oct,W>900?15:10);}
 else if(UI.perf==='pads'){if(UI.pmode==='xy'){const cv=h('canvas');cv.id='scv';cv.dataset.xy=1;cv.style.cssText='left:0;top:0;width:100%;height:100%';cv.width=W*2;cv.height=H*2;s.appendChild(cv);return;}
  const dr=isDrum(m);const cw=(W-gap*3)/4,ch=(H-gap*3)/4;for(let i=0;i<16;i++){const c=i%4,r=3-Math.floor(i/4);const n=dr?36+i:scaleNote(i,App.oct*12);const lab=dr?padName(m,i):nn(n);
   const bands=UI.pmode==='roll'?'<span class="bands"><i>1/32</i><i>1/24</i><i>1/16</i><i>1/8</i></span>':'';add('pad'+(dr&&App.selPad===i?' sel':''),c*(cw+gap),r*(ch+gap),cw,ch,`${bands}<span>${i+1}</span><b>${lab}</b>`,{n,pad:i});}}
 else if(UI.perf==='text'||UI.perf==='photo'){cvBuild(s,W,H);}
 else if(UI.perf==='audio'){audioBuild(s,W,H);}
 else if(UI.perf==='factory'){const cv=h('canvas');cv.id='fcv';cv.style.cssText=`left:0;top:0;width:${W}px;height:${H}px;border-radius:6px;background:#000`;const d=UI.dpr||Math.min(2,window.devicePixelRatio||1);cv.width=Math.round(W*d);cv.height=Math.round(H*d);s.appendChild(cv);}
 else if(UI.perf==='launch'){const dr=isDrum(m);const cols=W>700?16:8,rows=4;const cw=(W-gap*(cols-1))/cols,ch=(H-gap*(rows-1))/rows;const sc=SCALES[App.scale][1];
  for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){const y=(rows-1-r)*(ch+gap),x=c*(cw+gap);let n,cls='lp',lab='',v;
   if(dr){n=36+c%16;v=[.42,.62,.82,1][r];lab=r===0?(m.model.samp==='drum'?String(c+1):padName(m,c%16)):'';cls+=r===3?' rt':' sc';}
   else{n=scaleNote(c+r*(UI.grow||3),(App.oct-1)*12);const pc=((n-App.key)%12+12)%12;cls+=pc===0?' rt':sc.includes(pc)?' sc':'';lab=pc===0?nn(n):'';}
   add(cls,x,y,cw,ch,`<b>${lab}</b>`,v?{n,v}:{n});}}
 else if(UI.perf==='chord'){const cw=(W-gap*3)/4,ch=(H-gap)/2;for(let i=0;i<8;i++){const c=i%4,r=Math.floor(i/4);const ns=chordNotes(i);const pr=UI.prog&&UI.prog[UI.progI]===i;add('cp'+(pr?' on':''),c*(cw+gap),r*(ch+gap),cw,ch,`${chordName(ns)}<small>${['i','ii','iii','iv','v','vi','vii','i\''][i]}</small>`,{ch:i});}}
 else if(UI.perf==='song'){const lw=W*.1,rows=8,cols=16,cw=(W-lw)/cols,ch=H/rows;for(let r=0;r<rows;r++){const mm2=App.rack[r];add('rl',0,r*ch,lw-4,ch,(r+1)+' '+(mm2?mm2.model.code:''));for(let c=0;c<cols;c++){const b=UI.sscroll+c;const v=SONG.cells[r][b];add('cell'+(v>=0?' on':'')+(c%4===0?' b4':'')+(b>=SONG.len?' out':''),lw+c*cw+1,r*ch+1,cw-2,ch-2,v>=0?`<span style="color:#fff;font-size:var(--f9);padding:3px 5px;display:block">${v+1}</span>`:'',{sc:r+','+b});}}}
 else if(UI.perf==='seq'&&m){const t=m.seqType;
  if(t===0){const pat=m.pats[m.cur],dr=isDrum(m);const lw=W*.08,acc=dr?1:2,rows=8,ch=H/(rows+acc*.55+.2),cw=(W-lw)/16;const off=UI.spg*16;
   for(let r=0;r<rows;r++){const yy=(rows-1-r)*ch;let n,lab;if(dr){n=36+(UI.sv>=8?8:0)+r;lab=padName(m,n-36);}else{n=scaleNote(r+UI.sv,App.oct*12);lab=nn(n);}add('rl',0,yy,lw,ch,lab);
    for(let c=0;c<16;c++){const i=off+c;const on=pat.st[i]&&pat.st[i].n.includes(n);add('cell'+(on?' on':'')+(c%4===0?' b4':'')+(i>=pat.len?' out':''),lw+c*cw+1,yy+1,cw-2,ch-2,'',{st:i,n});}}
   const yA=rows*ch+ch*.1;['acc','sld'].slice(0,acc).forEach((k,j)=>{add('rl',0,yA+j*ch*.55,lw,ch*.5,k==='acc'?'accent':'slide');for(let c=0;c<16;c++){const i=off+c;const on=pat.st[i]&&(k==='acc'?pat.st[i].a:pat.st[i].s);add('cell '+k+(on?' on':''),lw+c*cw+1,yA+j*ch*.55,cw-2,ch*.5-2,'',{[k]:i});}});}
  else if(t===1){const E=m.sq.endless;const cw=Math.max(40,W/16),chh=Math.min(40,H*.18);E.forEach((n,i)=>{add('chip',(i%16)*cw+2,Math.floor(i/16)*(chh+4),cw-4,chh,n<0?'—':nn(n),{ei:i});});keyboard(0,H*.42,W,H*.58,App.oct);}
  else if(t===2){const cs=Math.min(H,W*.42);const cv=h('canvas');cv.id='scv';cv.style.cssText=`left:0;top:0;width:${cs}px;height:${cs}px`;cv.width=cs*2;cv.height=cs*2;s.appendChild(cv);keyboard(cs+gap*2,0,W-cs-gap*2,H,App.oct,10);}
  else if(t===4||t===6)keyboard(0,0,W,H,App.oct,W>900?15:10);
  else if(t===3){const cv=h('canvas');cv.id='scv';cv.width=W*2;cv.height=H*2;cv.dataset.sk=1;cv.style.cssText='left:0;top:0;width:100%;height:100%';s.appendChild(cv);}
  else if(t===5){const cw=(W-gap*3)/4,ch=(H-gap)/2;for(let i=0;i<8;i++){const c=i%4,r=Math.floor(i/4);const cnt=m.pats[i].st.slice(0,m.pats[i].len).filter(q=>q.n.length).length;add('pad dark',c*(cw+gap),r*(ch+gap),cw,ch,`<span>finger ${i+1}</span><b>${cnt} steps</b>`,{fg:i});}}}}
function chordNotes(i){const deg=i===7?7:i;const q=UI.chq;let st=[0,2,4];if(q===1)st=[0,2,4,6];if(q===2)st=[0,3,4];if(q===3)st=[0,2,4,8];const base=App.oct*12;let ns=q===4?[scaleNote(deg,base),scaleNote(deg,base)+7,scaleNote(deg,base)+12]:st.map(s=>scaleNote(deg+s,base));for(let k=0;k<UI.cinv;k++)ns.push(ns.shift()+12);if(UI.cbass)ns.unshift(scaleNote(deg,base)-12);return ns;}
function chordName(ns){const root=UI.cbass?ns[0]+12:Math.min(...ns);const set=new Set(ns.map(n=>((n-root)%12+12)%12));let q='';if(set.has(3)&&set.has(6)&&!set.has(7))q='dim';else if(set.has(3))q='m';else if(set.has(5)&&!set.has(4))q='sus4';else if(!set.has(4))q='5';if(set.has(10))q+='7';if(set.has(11))q+='maj7';if(set.has(2)&&ns.length>=4&&!set.has(10))q+='add9';return NOTE[((root%12)+12)%12].toUpperCase()+q;}
/* ---------- audio: 마이크·라인 입력 ---------- */
const AIN={mon:false,an:null,mg:null,tn:{f:0,t:0}};
function ainOpen(){return App.getMic().then(mic=>{if(!mic){toast('입력 장치를 열 수 없음. 단독 창에서 열거나 load로 파일을 쓰세요');return null;}if(!AIN.an){AIN.an=AN(2048);App.micG.connect(AIN.an);AIN.mg=G(0);App.micG.connect(AIN.mg);AIN.mg.connect(App.mIn);}return mic;});}
function ainSlot(id){const m=App.rack[App.sel];m.panic();m.chain.load([]);m.setModel(id,true);m.preset=-1;m.sc=null;UI.page.rack=0;setMode('rack');toast('슬롯 '+(App.sel+1)+' → '+MODEL[id].code+'  '+MODEL[id].name);}
const ABT=[
 {id:'sample',t:()=>{const m=App.rack[App.sel];return micRec?'■ stop sampling':m&&m.model.samp?'● sample':'● sample';},d:()=>{const m=App.rack[App.sel];return micRec?'다시 누르면 녹음을 끝내고 샘플로 씀':m&&m.model.samp?(m.model.samp==='drum'?'패드 '+(App.selPad+1)+'에 녹음':m.model.code+'에 녹음, 건반으로 연주'):'이 슬롯('+(m?m.model.code:'')+')을 샘플러로 바꾼 뒤 녹음';},on:()=>micRec,
  f:()=>{const m=App.rack[App.sel];if(!m)return;if(!m.model.samp&&!micRec){ainSlot('ssampler');}ainOpen().then(x=>{if(x)micSample(App.rack[App.sel]);});}},
 {id:'load',t:()=>'load file',d:()=>{const m=App.rack[App.sel];return m&&m.model.samp?'오디오 파일이나 sfz를 '+m.model.code+'에':'샘플러 슬롯에서 씀 (wav, aif, sfz)';},f:()=>{const m=App.rack[App.sel];if(!m||!m.model.samp){toast('샘플러 슬롯을 고르거나 sample을 먼저 누르세요');return;}pickFile('audio/*,.sfz,.wav,.aif,.aiff',true,async fs=>{try{await loadSamplerFiles(m,fs);}catch(e){toast('샘플을 읽을 수 없음');}});}},
 {id:'mon',t:()=>AIN.mon?'monitor on':'monitor',d:()=>'입력을 그대로 들음 · 스피커로 들으면 하울링, 이어폰 권장',on:()=>AIN.mon,f:()=>ainOpen().then(x=>{if(!x)return;AIN.mon=!AIN.mon;sp(AIN.mg.gain,AIN.mon?1:0);})},
 {id:'tape',t:()=>T.recSrc===2?'tape ← input':'tape ← input',d:()=>T.recSrc===2?'테이프 트랙 '+(T.track+1)+'에 입력을 녹음 (rec, play)':'테이프 녹음 소스를 입력으로',on:()=>T.recSrc===2,f:()=>{setRecSrc(T.recSrc===2?0:2);}},
 {id:'voc',t:()=>'vocoder',d:()=>'목소리로 신스를 말하게 · 건반을 치면서 마이크에 말하기',on:()=>App.rack[App.sel]&&App.rack[App.sel].id==='vocoder',f:()=>{ainSlot('vocoder');ainOpen();}},
 {id:'amp',t:()=>'amp in',d:()=>'기타·라인을 이 슬롯 이펙트 체인으로',on:()=>App.rack[App.sel]&&App.rack[App.sel].id==='ampin',f:()=>{ainSlot('ampin');ainOpen();}}];
function audioBuild(s,W,H){const gap=Math.max(4,W*.005);const lw=Math.round(W*.36);const cv=h('canvas');cv.id='acv';cv.style.cssText=`position:absolute;left:0;top:0;width:${lw}px;height:${H}px;border-radius:6px;background:#000`;const d=UI.dpr||Math.min(2,window.devicePixelRatio||1);cv.width=Math.round(lw*d);cv.height=Math.round(H*d);s.appendChild(cv);
 const bx=lw+gap,bw=(W-bx-gap*2)/3,bh=(H-gap)/2;ABT.forEach((b,i)=>{const e=h('div','ab'+(b.on&&b.on()?' on':''),`<b>${b.t()}</b><span>${b.d()}</span>`);e.dataset.ab=b.id;e.style.cssText=`left:${bx+(i%3)*(bw+gap)}px;top:${Math.floor(i/3)*(bh+gap)}px;width:${bw}px;height:${bh}px`;s.appendChild(e);});
 if(App.mic)ainOpen();}
function ainTick(){const cv=$('acv');if(!cv)return;document.querySelectorAll('#surf [data-ab]').forEach(e=>{const b=ABT.find(q=>q.id===e.dataset.ab);const on=!!(b.on&&b.on());if(e.classList.contains('on')!==on)e.classList.toggle('on',on);const t=b.t(),dd=b.d();const B=e.querySelector('b'),S=e.querySelector('span');if(B.textContent!==t)B.textContent=t;if(S.textContent!==dd)S.textContent=dd;});
 const g=cv.getContext('2d'),W=cv.width,H=cv.height;g.fillStyle='#000';g.fillRect(0,0,W,H);const fs=Math.max(H*.075,(UI.dpr||1)*11);
 if(!AIN.an){T_(g,'input off',W*.06,H*.3,fs*1.6,'#ececec');T_fit(g,'아래 칸을 누르면 마이크(또는 라인 입력)를 엽니다',W*.06,H*.45,fs,W*.88,'#777');UI.hits=UI.hits||[];return;}
 const N=2048,b=AIN.buf||(AIN.buf=new Float32Array(N));AIN.an.getFloatTimeDomainData(b);let pk=0,e=0;for(let i=0;i<N;i++){pk=Math.max(pk,Math.abs(b[i]));e+=b[i]*b[i];}const rms=Math.sqrt(e/N);const db=v=>20*Math.log10(v+1e-9);AIN.pk=Math.max(pk,(AIN.pk||0)*.95);
 const mx=W*.06,mw=W*.88,my=H*.12,mh=H*.1;const n=v=>Math.max(0,Math.min(1,(db(v)+60)/60));g.fillStyle='#161616';g.fillRect(mx,my,mw,mh);g.fillStyle='#35d695';g.fillRect(mx,my,mw*n(rms),mh);g.fillStyle=AIN.pk>.95?'#e0362a':'#ececec';g.fillRect(mx+mw*n(AIN.pk)-2,my,3,mh);
 [-48,-36,-24,-12,-6,0].forEach(v=>{const x=mx+mw*(v+60)/60;g.fillStyle='#333';g.fillRect(x,my+mh,1,H*.03);T_(g,String(v),x,my+mh+H*.03+fs,fs*.8,'#555','center');});T_(g,'input  ·  '+db(AIN.pk).toFixed(1)+' db peak',mx,my-H*.03,fs,'#888');
 const fr=autoCorr(b,X.sampleRate);const now=performance.now();if(fr){AIN.tn={f:AIN.tn.f&&Math.abs(Math.log2(fr/AIN.tn.f))<.03?AIN.tn.f*.7+fr*.3:fr,t:now};}const tn=AIN.tn,live=now-tn.t<600;
 const ty=H*.62;if(tn.f&&live){const mid=69+12*Math.log2(tn.f/440);const n0=Math.round(mid),c=(mid-n0)*100;T_(g,nn(n0),mx,ty+fs*1.2,fs*2.6,'#fff','left',1);T_(g,tn.f.toFixed(1)+' hz  '+(c>0?'+':'')+c.toFixed(0)+' cent',mx+W*.3,ty+fs*.6,fs,'#aaa');
  const cy=ty+fs*1.9,cw=mw*.6,cx=mx+W*.3;g.fillStyle='#1e1e1e';g.fillRect(cx,cy,cw,H*.035);g.fillStyle='#555';g.fillRect(cx+cw/2-1,cy-H*.02,2,H*.075);g.fillStyle=Math.abs(c)<5?'#35d695':'#ff6c30';g.fillRect(cx+cw/2+c/50*cw/2-3,cy-H*.03,6,H*.095);}
 else T_(g,'tuner  ·  음을 하나 길게 내 보세요',mx,ty+fs,fs,'#555');}
/* 입력 면 접기: 접으면 위 화면이 넓어진다. 상태는 기억한다 */
function foldBtn(){const f=$('pfold');if(!f)return;f.classList.toggle('on',!!UI.fold);f.innerHTML=`<svg viewBox="0 0 24 24"><path d="${UI.fold?'M6 15l6-6 6 6':'M6 9l6 6 6-6'}"/></svg><span>${UI.fold?'show':'hide'}</span>`;}
function setFold(v){UI.fold=!!v;PREF.set('fold',UI.fold);$('dev').classList.toggle('fold',UI.fold);sizeCanvas();document.querySelectorAll('.slot b').forEach(b=>b.textContent='');UI.lastSoft='';renderPerf();}
/* touch */
function fpt(el,e){const r=el.getBoundingClientRect();return[(e.clientX-r.left)/r.width*el.width,(e.clientY-r.top)/r.height*el.height];}
function bindSurface(){const s=$('surf');const P=new Map();
 const hit=(x,y)=>{const e=document.elementFromPoint(x,y);return e&&e.closest('#surf [data-ab],#surf [data-n],#surf [data-ch],#surf [data-st],#surf [data-acc],#surf [data-sld],#surf [data-sc],#surf [data-rib],#surf [data-fg],#surf [data-ei],#surf canvas');};
 const rel=(el,e)=>{const r=el.getBoundingClientRect();return[(e.clientX-r.left)/r.width,(e.clientY-r.top)/r.height];};
 s.addEventListener('pointerdown',e=>{e.preventDefault();ensure();const el=hit(e.clientX,e.clientY);const st={el,paint:null,id:e.pointerId};P.set(e.pointerId,st);press(st,el,e);});
 s.addEventListener('pointermove',e=>{const st=P.get(e.pointerId);if(!st)return;const m=App.rack[App.sel];if(st.fac){const q=fpt(st.el,e);facMove(q[0],q[1]);return;}if(st.el&&st.el.dataset.rib){ribbon(st.el,e);return;}if(st.el&&st.el.tagName==='CANVAS'){canvasDraw(st,st.el,e,false);return;}
  if(st.roll){const[rx,ry]=rel(st.el,e);rollSet(st.id,rollDiv(ry),.5+rx*.5);return;}
  const el=hit(e.clientX,e.clientY);
  if(el===st.el&&st.note!=null&&st.key){const[,ry]=rel(el,e);const mw=Math.max(0,Math.min(1,.5+(st.ry0-ry)*1.4));m.node.port.postMessage({t:'mw',v:mw});el.querySelector('i.mw')||el.insertAdjacentHTML('beforeend','<i class="mw"></i>');el.querySelector('i.mw').style.height=(mw*100)+'%';return;}
  if(el!==st.el){if(st.note!=null&&el&&el.dataset.n!=null&&st.key&&!UI.klatch&&UI.kglide){const n2=+el.dataset.n;if(n2!==st.note){if(FAC.on&&facIn()>=0){m.live(n2,st.v,true);m.live(st.note,0,false);}else{m.noteOn(n2,st.v,0,{sl:true});m.noteOff(st.note);m.held.delete(st.note);m.held.add(n2);}st.el._held=false;st.el.classList.remove('on');st.note=n2;st.el=el;el._held=true;el.classList.add('on');}return;}
   if(st.el&&st.el.dataset.n!=null&&!st.el.dataset.st)release(st);st.el=el;if(el&&(el.dataset.n!=null||el.dataset.st!=null||el.dataset.acc!=null||el.dataset.sld!=null||el.dataset.sc!=null))press(st,el,e,true);}});
 const up=e=>{const st=P.get(e.pointerId);if(!st)return;if(st.fac){facUp();P.delete(e.pointerId);return;}release(st);if(st.el&&st.el.dataset.rib)ribbonUp(st.el);if(st.el&&st.el.dataset.fg!=null){const m=App.rack[App.sel];m.sq.finger=-1;m.soft();st.el.classList.remove('on');}if(st.el&&st.el.tagName==='CANVAS')canvasUp(st);P.delete(e.pointerId);};
 s.addEventListener('pointerup',up);s.addEventListener('pointercancel',up);
 function press(st,el,e,moving){if(!el)return;const m=App.rack[App.sel];if(!m)return;const d=el.dataset;
  if(d.ab){const b=ABT.find(q=>q.id===d.ab);if(b)b.f();setTimeout(ainTick,60);return;}
  if(el.id==='fcv'){st.fac=1;const q=fpt(el,e);facDown(q[0],q[1]);return;}
  if(d.rib){ribbon(el,e);return;}if(el.tagName==='CANVAS'){canvasDraw(st,el,e,true);return;}
  if(d.st!=null){const pat=m.pats[m.cur];const i=+d.st,n=+d.n;const stp=pat.st[i];if(st.paint===null)st.paint=!stp.n.includes(n);if(st.paint){if(!stp.n.includes(n)){if(!isDrum(m)&&(m.p.mode===1||m.p.mode===2||m.model.acc))stp.n=[];stp.n.push(n);}m.play(n,.75,0,.12);}else stp.n=stp.n.filter(x=>x!==n);refreshCells();return;}
  if(d.acc!=null||d.sld!=null){const pat=m.pats[m.cur];const i=+(d.acc??d.sld);const k=d.acc!=null?'a':'s';if(st.paint===null)st.paint=!pat.st[i][k];pat.st[i][k]=st.paint?1:0;el.classList.toggle('on',!!st.paint);return;}
  if(d.sc!=null){const[r,b]=d.sc.split(',').map(Number);SONG.cells[r][b]=SONG.brush;el.classList.toggle('on',SONG.brush>=0);el.innerHTML=SONG.brush>=0?`<span style="color:#fff;font-size:var(--f9);padding:3px 5px;display:block">${SONG.brush+1}</span>`:'';return;}
  if(d.fg!=null){m.sq.finger=+d.fg;el.classList.add('on');if(!isRunning())seqFree(true);return;}
  if(d.ei!=null){m.sq.endless.splice(+d.ei,1);renderPerf();return;}
  if(d.ch!=null){const ns=chordNotes(+d.ch);st.notes=ns;ns.forEach((n,k)=>{if(UI.strum)setTimeout(()=>m.live(n,.75,true),k*30);else m.live(n,.75,true);});el.classList.add('on');return;}
  if(d.pad!=null&&isDrum(m))App.selPad=+d.pad;
  if(d.n!=null){const n=+d.n;const isKey=el.classList.contains('ky');const[rx,ry]=rel(el,e);
   if(UI.perf==='pads'&&UI.pmode==='roll'&&d.pad!=null){st.roll=1;rollStart(st.id,m,n,.5+rx*.5,rollDiv(ry));el.classList.add('on');el._held=true;return;}
   const v=d.v?+d.v:isKey?Math.max(.25,Math.min(1,.3+ry*.8)):.85;
   if(isKey&&UI.klatch&&!moving){if(UI.lat.has(n)){UI.lat.delete(n);m.live(n,0,false);}else{UI.lat.add(n);m.live(n,v,true);}return;}
   st.note=n;st.v=v;st.key=isKey;st.ry0=ry;m.live(n,v,true);el.classList.add('on');el._held=true;if(m.seqType===4&&m.seqOn&&!isRunning())seqFree(true);}}
 function release(st){const m=App.rack[App.sel];if(!m)return;if(st.roll){rollStop(st.id);st.roll=0;if(st.el){st.el.classList.remove('on');st.el._held=false;}return;}
  if(st.notes){st.notes.forEach((n,k)=>{if(UI.strum)setTimeout(()=>m.live(n,0,false),k*30);else m.live(n,0,false);});st.notes=null;if(st.el)st.el.classList.remove('on');return;}
  if(st.note!=null){m.live(st.note,0,false);if(st.key)m.node.port.postMessage({t:'mw',v:0});if(st.el){st.el._held=false;if(m.seqType!==6)st.el.classList.remove('on');const mw=st.el.querySelector('i.mw');if(mw)mw.remove();}st.note=null;}}
 function ribbon(el,e){const r=el.getBoundingClientRect();const y=Math.max(0,Math.min(1,(e.clientY-r.top)/r.height));el.querySelector('i').style.top=(y*r.height-2)+'px';const m=App.rack[App.sel];if(m)m.node.port.postMessage({t:'bend',v:(.5-y)*4});}
 function ribbonUp(el){const r=el.getBoundingClientRect();el.querySelector('i').style.top=(r.height/2-2)+'px';const m=App.rack[App.sel];m&&m.node.port.postMessage({t:'bend',v:0});}}
function rollDiv(ry){return ry<.25?8:ry<.5?6:ry<.75?4:2;}
const XYT=new Map();
function canvasDraw(st,cv,e,first){const m=App.rack[App.sel];if(!m)return;const r=cv.getBoundingClientRect();const x=Math.max(0,Math.min(.999,(e.clientX-r.left)/r.width)),y=Math.max(0,Math.min(1,(e.clientY-r.top)/r.height));
 if(cv.dataset.xy){const deg=Math.floor(x*15);const n=scaleNote(deg,App.oct*12);const v=.4+(1-y)*.6;m.node.port.postMessage({t:'mw',v:1-y});let q=XYT.get(st.id);if(!q){q={n,trail:[]};XYT.set(st.id,q);m.live(n,v,true);}else if(q.n!==n){m.noteOn(n,v,0,{sl:true});m.noteOff(q.n);q.n=n;}q.x=x;q.y=y;q.trail.push([x,y,performance.now()]);if(q.trail.length>40)q.trail.shift();return;}
 if(cv.dataset.sk){const i=Math.max(0,Math.min(m.sq.skLen-1,Math.floor(x*m.sq.skLen)));const deg=Math.round((1-y)*13);m.sq.sketch[i]=y>.97?-1:scaleNote(deg,App.oct*12);if(first||m.sq._lastSk!==i)m.play(m.sq.sketch[i],.6,0,.08);m.sq._lastSk=i;}
 else if(m.seqType===2&&first){tomAdd(m,scaleNote(Math.floor(Math.random()*8),App.oct*12),.8);if(!m.seqOn)setSeq(m,true);}}
function canvasUp(st){const m=App.rack[App.sel];const q=XYT.get(st.id);if(q&&m){m.live(q.n,0,false);m.node.port.postMessage({t:'mw',v:0});}XYT.delete(st.id);}
function refreshCells(){const m=App.rack[App.sel];if(!m||UI.perf!=='seq'||m.seqType!==0)return;const pat=m.pats[m.cur];document.querySelectorAll('#surf [data-st]').forEach(el=>{const i=+el.dataset.st,n=+el.dataset.n;el.classList.toggle('on',!!(pat.st[i]&&pat.st[i].n.includes(n)));});}
function drawSeqCanvas(cv,m){const g=cv.getContext('2d');const W=cv.width,H=cv.height;g.fillStyle='#e9e7e2';g.fillRect(0,0,W,H);
 if(cv.dataset.xy){for(let i=0;i<15;i++){const n=scaleNote(i,App.oct*12);const r=((n-App.key)%12+12)%12;g.fillStyle=r===0?'#dedcd5':i%2?'#e9e7e2':'#e3e1db';g.fillRect(i*W/15,0,W/15,H);g.font=FONT(H*.05);g.fillStyle='#9a978f';g.fillText(nn(n),i*W/15+8,H-12);}
  const now=performance.now();XYT.forEach(q=>{q.trail.forEach(([x,y,t],k)=>{const a=1-(now-t)/600;if(a<=0)return;g.fillStyle=`rgba(239,90,34,${a*.5})`;g.beginPath();g.arc(x*W,y*H,H*.02*(k/q.trail.length+.3),0,7);g.fill();});g.fillStyle='#ef5a22';g.beginPath();g.arc(q.x*W,q.y*H,H*.06,0,7);g.fill();});
  g.font=FONT(H*.05);g.fillStyle='#8d8b86';g.fillText('xy · 좌우 음높이(스케일), 위아래 음색 · 문지르면 이어서 미끄러짐',12,H*.08);return;}
 if(cv.dataset.sk){const S=m.sq.sketch,n=m.sq.skLen,cw=W/n;for(let i=0;i<n;i++){g.fillStyle=i%4===0?'#dcdad4':'#e4e2dc';g.fillRect(i*cw,0,cw-1,H);}g.fillStyle='#18171a';const base=App.oct*12;for(let i=0;i<n;i++){if(S[i]<0)continue;let d=0;for(let k=0;k<14;k++)if(scaleNote(k,base)===S[i]){d=k;break;}g.fillRect(i*cw+2,H-(d+1)/14*H,cw-4,H/14-2);}
  if(isRunning()){g.fillStyle='#ef5a22';g.fillRect((UI.step%n)*cw,0,3,H);}g.font=FONT(H*.04);g.fillStyle='#66645f';g.fillText('sketch · 그려서 선율을 만듦 · 맨 아래는 쉼표',10,H*.06);return;}
 const tm=m.sq.tom,N=Math.max(3,tm.sides|0),R=.8,cx=W/2,cy=H/2,sc=W/2*.95;const ang=tm.ang||0;g.strokeStyle='#18171a';g.lineWidth=3;g.beginPath();for(let k=0;k<=N;k++){const a=ang+k*2*Math.PI/N;const x=cx+Math.cos(a)*R*sc,y=cy+Math.sin(a)*R*sc;k?g.lineTo(x,y):g.moveTo(x,y);}g.stroke();
 tm.balls.forEach(b=>{g.fillStyle=b.fl>0?'#ef5a22':'#18171a';g.beginPath();g.arc(cx+b.x*sc,cy+b.y*sc,tm.size*sc*.35,0,Math.PI*2);g.fill();});g.font=FONT(H*.04);g.fillStyle='#66645f';g.fillText('tombola · 건반을 누르면 공이 들어감',10,H*.06);}
/* ---------- boot ---------- */
async function powerOn(){try{await audioInit();}catch(e){toast('audio를 시작할 수 없음: '+e.message);console.error(e);return;}UI.boot=performance.now();sizeCanvas();renderPerf();setStyle(0);App.rack.forEach(m=>{if(!m)return;const dr=isDrum(m);m.setStrip('sb',dr?.08:.2);m.setStrip('sa',dr?0:.07);});ensure();}
window.addEventListener('load',()=>{buildUI();renderPerf();requestAnimationFrame(frame);powerOn();});

/* ---------- long-press pickers ---------- */
const SQD=['16칸 격자에 음을 찍는 기본 시퀀서','친 음이 줄줄이 이어져 끝없이 도는 줄','돌아가는 다각형 안에서 튀는 공이 벽에 닿을 때 소리','선을 그리면 그 모양대로 선율','누른 음을 펼쳐 치는 아르페지오','패드마다 패턴 하나, 누르는 동안 재생','건반을 눌러 켜고 다시 눌러 끄는 드론'];
const PICK={
 stype:m=>({t:'시퀀서 종류',o:SQT.map((s,i)=>({l:s,d:SQD[i]})),cur:m.seqType,set:i=>{m.seqType=i;m.soft();m.sq.hold.clear();}}),
 key:()=>({t:'으뜸음',o:NOTE.map(n=>({l:n})),cur:App.key,set:i=>{App.key=i;},cols:6}),
 scale:()=>({t:'스케일',o:SCALES.map(s=>({l:s[0]})),cur:App.scale,set:i=>{App.scale=i;},cols:4}),
 'oct+':()=>({t:'옥타브',o:[1,2,3,4,5,6,7,8].map(i=>({l:String(i-1)})),cur:App.oct-1,set:i=>{App.oct=i+1;},cols:8}),
 'oct-':()=>PICK['oct+'](),
 amode:m=>({t:'아르페지오 방향',o:['up','down','up-down','random','pedal','played'].map((l,i)=>({l,d:['낮은 음부터 위로','높은 음부터 아래로','올라갔다 내려오기','무작위 순서','맨 아래 음을 사이사이 반복','누른 순서대로'][i]})),cur:m.sq.arp.mode,set:i=>{m.sq.arp.mode=i;}}),
 aoct:m=>({t:'옥타브 범위',o:[1,2,3,4].map(i=>({l:'oct '+i})),cur:m.sq.arp.oct-1,set:i=>{m.sq.arp.oct=i+1;},cols:4}),
 arate:m=>({t:'아르페지오 빠르기',o:['1/8','1/16','1/32','1/4'].map(l=>({l})),cur:m.sq.arp.rate,set:i=>{m.sq.arp.rate=i;},cols:4}),
 agate:m=>({t:'음 길이',o:[.2,.4,.6,.9].map(v=>({l:'gate '+v*100})),cur:[.2,.4,.6,.9].indexOf(m.sq.arp.gate),set:i=>{m.sq.arp.gate=[.2,.4,.6,.9][i];},cols:4}),
 erate:m=>({t:'endless 빠르기',o:['1/16','1/8','1/4'].map(l=>({l})),cur:m.sq.erate,set:i=>{m.sq.erate=i;},cols:3}),
 tsides:m=>({t:'다각형 변 수',o:[3,4,5,6,7,8].map(n=>({l:n+' sides'})),cur:m.sq.tom.sides-3,set:i=>{m.sq.tom.sides=i+3;},cols:6}),
 trot:m=>{const L=[0,.15,.35,.7,1.2,-.35];return{t:'회전 속도',o:L.map(v=>({l:'spin '+v})),cur:L.indexOf(m.sq.tom.rot),set:i=>{m.sq.tom.rot=L[i];},cols:6};},
 tgrav:m=>{const L=[.1,.4,.8,1.4];return{t:'중력',o:L.map(v=>({l:'gravity '+v})),cur:L.indexOf(m.sq.tom.grav),set:i=>{m.sq.tom.grav=L[i];},cols:4};},
 chq:()=>({t:'화음 종류',o:['triad','7th','sus4','add9','power'].map((l,i)=>({l,d:['기본 3화음','7음을 더한 4화음','3음 대신 4음','9음을 더함','근음과 5도만'][i]})),cur:UI.chq,set:i=>{UI.chq=i;}}),
 cinv:()=>({t:'자리바꿈',o:['기본','1전위','2전위'].map(l=>({l})),cur:UI.cinv,set:i=>{UI.cinv=i;},cols:3}),
 grow:()=>({t:'줄 사이 간격',o:[1,2,3,4,5].map(i=>({l:'+'+i,d:'윗줄이 스케일로 '+i+'칸 위'})),cur:(UI.grow||3)-1,set:i=>{UI.grow=i+1;},cols:5}),
 'len+':m=>{const L=[4,8,12,16,24,32,48,64];return{t:'패턴 길이',o:L.map(v=>({l:v+'칸'})),cur:L.indexOf(m.pats[m.cur].len),set:i=>{m.pats[m.cur].len=L[i];},cols:4};},
 'len-':m=>PICK['len+'](m),
 game:()=>({t:'factory 미니게임',o:GMS.map(G=>({l:G.n,d:G.k+'  ·  '+G.how.split('.')[0]})),cur:GM.i,set:i=>{gmSel(i);},cols:3}),
 gpat:m=>({t:'패턴',o:[...Array(8)].map((_,i)=>({l:'패턴 '+(i+1)})),cur:m.cur,set:i=>{m.cur=i;},cols:8}),
 glen:m=>{const L=[16,32,64];return{t:'길이',o:L.map(v=>({l:v/16+'마디'})),cur:L.indexOf(m.pats[m.cur].len),set:i=>{gmLen(L[i]);},cols:3};},
 cvm:()=>({t:'멜로디 보낼 슬롯',o:App.rack.map((x,i)=>({l:(i+1)+'  '+(x?x.model.code:''),d:x?x.model.name:''})),cur:CV.ms,set:i=>{CV.ms=i;},cols:4}),
 cvc:()=>({t:'코드 보낼 슬롯',o:App.rack.map((x,i)=>({l:(i+1)+'  '+(x?x.model.code:''),d:x?x.model.name:''})),cur:CV.cs,set:i=>{CV.cs=i;},cols:4}),
 cvbars:()=>({t:'길이',o:[1,2,3,4].map(i=>({l:i+'마디'})),cur:CV.bars-1,set:i=>{CV.bars=i+1;cvGen();},cols:4})};
function openPick(k,btn){const m=App.rack[App.sel];const P=typeof k==='object'?k:PICK[k](m);let el=$('pick');if(!el){el=h('div','');el.id='pick';$('perf').appendChild(el);}
 const cols=P.cols||(P.o.some(o=>o.d)?2:4);el.innerHTML=`<div class="pt">${P.t}</div><div class="pg" style="grid-template-columns:repeat(${cols},1fr)">${P.o.map((o,i)=>`<div class="po ${i===P.cur?'on':''}" data-i="${i}"><b>${o.l}</b>${o.d?`<span>${o.d}</span>`:''}</div>`).join('')}</div>`;el.style.display='block';
 const close=ev=>{if(ev&&el.contains(ev.target))return;el.style.display='none';window.removeEventListener('pointerdown',close,true);};setTimeout(()=>window.addEventListener('pointerdown',close,true),0);
 el.onpointerdown=ev=>{const o=ev.target.closest('.po');if(!o)return;ev.preventDefault();P.set(+o.dataset.i);el.style.display='none';window.removeEventListener('pointerdown',close,true);renderPerf();};}
