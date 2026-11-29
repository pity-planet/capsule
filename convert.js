/* ---------- text / photo -> melody + chords, by fixed rules ---------- */
const CV={txt:'광주의 밤은 빛으로 노래한다. 우리는 어디로 갈까?',ms:-1,cs:-1,bars:2,mel:[],ch:[],syl:[],img:null,imgC:null,cols:[],warn:'',pv:null,ending:'.'};
const JUNG_DEG=[4,5,6,6,2,3,3,4,1,4,5,3,2,0,2,3,5,1,0,2,7];
const STRONG_CHO=[1,4,8,10,13,14,15,16,17];const RES_JONG=[4,8,16,21];
const CHO='ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ',JUNG='ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ',JONG=' ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ';
function cvSlots(){if(CV.ms<0)CV.ms=App.sel;if(CV.cs<0){let j=-1;for(let k=1;k<8;k++){const i=(CV.ms+k)%8;const m=App.rack[i];if(m&&!isDrum(m)){j=i;break;}}CV.cs=j<0?CV.ms:j;}}
/* text: syllables -> notes */
function cvTextSyl(txt){const out=[];let wordStart=true;const words=txt.split(/(\s+)/);
 for(const w of words){if(/^\s+$/.test(w)){wordStart=true;continue;}
  let i=0;while(i<w.length){const ch=w[i];const code=ch.charCodeAt(0);
   if(code>=0xAC00&&code<=0xD7A3){const x=code-0xAC00;const cho=Math.floor(x/588),jung=Math.floor((x%588)/28),jong=x%28;out.push({t:ch,deg:JUNG_DEG[jung],dur:jong===0?2:RES_JONG.includes(jong)?4:2,stac:jong!==0&&!RES_JONG.includes(jong),acc:STRONG_CHO.includes(cho)||wordStart,soft:cho===11,jamo:CHO[cho]+JUNG[jung]+(jong?JONG[jong]:''),why:'모음 '+JUNG[jung]+(jong?' · 받침 '+JONG[jong]:'')});wordStart=false;i++;continue;}
   if(/[a-z]/i.test(ch)){let j=i;while(j<w.length&&/[a-z']/i.test(w[j]))j++;const word=w.slice(i,j);const lw=word.toLowerCase();const parts=lw.match(/[^aeiouy]*[aeiouy]+(?:[^aeiouy]+$)?/g)||[lw];let pos=0;
    parts.forEach((p,k)=>{const v=(p.match(/[aeiouy]/)||['a'])[0];const tail=(p.match(/[^aeiouy]+$/)||[''])[0].length;const nextC=k<parts.length-1?(parts[k+1].match(/^[^aeiouy]*/)||[''])[0].length:0;const cc=tail+nextC;
     out.push({t:word.slice(pos,pos+p.length),deg:{a:4,e:2,i:6,o:1,u:0,y:5}[v],dur:cc>=2?4:2,stac:cc===1,acc:k===0&&(wordStart||/[A-Z]/.test(word[0])),jamo:p,why:'모음 '+v+' · 자음 '+cc});pos+=p.length;});wordStart=false;i=j;continue;}
   if(/[0-9]/.test(ch)){out.push({t:ch,deg:+ch%8,dur:2,acc:false,jamo:ch,why:'숫자 '+ch});i++;continue;}
   if(ch===','||ch==='、'){out.push({t:ch,rest:2,why:'쉼표'});wordStart=true;i++;continue;}
   if('.?!。'.includes(ch)){out.push({t:ch,end:ch,why:ch==='?'?'물음표: 5음으로 열어 둠':ch==='!'?'느낌표: 세게, 높게':'마침표: 으뜸음으로 끝맺음'});wordStart=true;i++;continue;}
   i++;}}
 return out;}
function cvFromText(){const syl=cvTextSyl(CV.txt);const total=CV.bars*16;const mel=[];let s=0,prev=2;CV.warn='';CV.ending='.';
 for(let k=0;k<syl.length;k++){const q=syl[k];q.s=null;if(q.rest){s+=q.rest;continue;}
  if(q.end){CV.ending=q.end;const last=mel[mel.length-1];if(last){const target=q.end==='?'?4:q.end==='!'?Math.min(9,gmDeg(last.n)+2):0;let d=target;while(d-prev>4)d-=7;while(prev-d>4)d+=7;last.n=scaleNote(d,App.oct*12);last.l=Math.max(last.l,4);s=Math.max(s,last.s+last.l);if(q.end==='!')last.v=1;q.s=last.s;}continue;}
  if(s>=total){CV.warn='글이 길어서 앞부분만 '+CV.bars+'마디에 넣었습니다';break;}
  let d=q.deg;while(d-prev>4)d-=7;while(prev-d>4)d+=7;d=Math.max(-3,Math.min(10,d));prev=d;const l=Math.min(q.stac?1:q.dur,total-s);
  mel.push({s,n:scaleNote(d,App.oct*12),l,v:q.acc?.98:q.soft?.62:.78,k});q.s=s;s+=q.dur;}
 CV.syl=syl;CV.mel=mel;CV.ch=cvHarm(mel,CV.ending);}
/* harmony: for each bar the diatonic triad that holds most melody time */
function cvHarm(mel,ending){const out=[];let prevDeg=null;for(let b=0;b<CV.bars;b++){const ns=mel.filter(e=>e.s>=b*16&&e.s<(b+1)*16);let best=0,bs=-1e9;
  for(const d of [0,1,2,3,4,5]){const pcs=chordOf(d,0).map(n=>n%12);let sc=0;ns.forEach(e=>{if(pcs.includes(e.n%12))sc+=e.l;});if(b===0&&d===0)sc+=2;if(b===CV.bars-1){if(ending==='?'&&d===4)sc+=4;else if(ending!=='?'&&d===0)sc+=4;}if(d===prevDeg)sc-=.6;if(b===CV.bars-2&&d===4)sc+=.8;if(sc>bs){bs=sc;best=d;}}
  out.push({deg:best,q:0});prevDeg=best;}return out;}
/* photo */
function cvLoadImage(file){const url=URL.createObjectURL(file);const im=new Image();im.onload=()=>{CV.img=im;const c=document.createElement('canvas');c.width=96;c.height=60;const g=c.getContext('2d');const r=Math.max(96/im.width,60/im.height);g.drawImage(im,(96-im.width*r)/2,(60-im.height*r)/2,im.width*r,im.height*r);CV.imgC=g.getImageData(0,0,96,60);cvGen();renderPerf();};im.src=url;}
function cvSample(){/* a built-in picture: sunset over hills */const c=document.createElement('canvas');c.width=96;c.height=60;const g=c.getContext('2d');const gr=g.createLinearGradient(0,0,0,60);gr.addColorStop(0,'#1b2a6a');gr.addColorStop(.55,'#ff7a3a');gr.addColorStop(1,'#2a1030');g.fillStyle=gr;g.fillRect(0,0,96,60);g.fillStyle='#ffe28a';g.beginPath();g.arc(60,30,8,0,7);g.fill();
 g.fillStyle='#1a1430';g.beginPath();g.moveTo(0,60);for(let x=0;x<=96;x+=4)g.lineTo(x,40+Math.sin(x*.12)*6+Math.sin(x*.05)*5);g.lineTo(96,60);g.fill();for(let k=0;k<14;k++){g.fillStyle='#fff';g.fillRect((k*37)%96,(k*11)%18,1,1);}
 CV.imgC=g.getImageData(0,0,96,60);const im=new Image();im.src=c.toDataURL();CV.img=im;cvGen();}
function rgbHsv(r,g,b){r/=255;g/=255;b/=255;const mx=Math.max(r,g,b),mn=Math.min(r,g,b),d=mx-mn;let h=0;if(d){if(mx===r)h=((g-b)/d)%6;else if(mx===g)h=(b-r)/d+2;else h=(r-g)/d+4;h*=60;if(h<0)h+=360;}return[h,mx?d/mx:0,mx];}
function cvFromPhoto(){if(!CV.imgC){CV.mel=[];CV.ch=[];CV.cols=[];return;}const D=CV.imgC.data,IW=96,IH=60;const cols=CV.bars*8,rows=10;const mel=[];CV.cols=[];let last=null;
 for(let c=0;c<cols;c++){const x0=Math.floor(c*IW/cols),x1=Math.floor((c+1)*IW/cols);let best=-1,bv=-1,hs=0,ss=0,vs=0,cnt=0,hx=0,hy=0;const rb=[];
  for(let r=0;r<rows;r++){const y0=Math.floor(r*IH/rows),y1=Math.floor((r+1)*IH/rows);let v=0,n=0;for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){const i=(y*IW+x)*4;const[h,s,vv]=rgbHsv(D[i],D[i+1],D[i+2]);v+=vv;n++;ss+=s;vs+=vv;cnt++;hx+=Math.cos(h*Math.PI/180)*s;hy+=Math.sin(h*Math.PI/180)*s;}v/=n;rb.push(v);if(v>bv){bv=v;best=r;}}
  const sat=ss/cnt,bright=vs/cnt;const hue=(Math.atan2(hy,hx)*180/Math.PI+360)%360;const contrast=Math.max(...rb)-Math.min(...rb);CV.cols.push({row:best,bv,sat,bright,hue,hs:Math.hypot(hx,hy)/cnt});
  if(bv<.14){last=null;continue;}const d=rows-1-best;const n=scaleNote(d,App.oct*12);const v=Math.min(1,.4+.6*Math.max(sat,contrast));
  if(last&&last.n===n&&Math.abs(bv-last.bv)<.05&&last.l<4){last.l+=2;last.bv=bv;continue;}last={s:c*2,n,l:2,v,bv,k:c};mel.push(last);}
 CV.mel=mel;CV.ch=[];for(let b=0;b<CV.bars;b++){const C=CV.cols.slice(b*8,b*8+8);let hx=0,hy=0,ss=0,br=0;C.forEach(q=>{hx+=Math.cos(q.hue*Math.PI/180)*q.sat;hy+=Math.sin(q.hue*Math.PI/180)*q.sat;ss+=q.sat;br+=q.bright;});ss/=C.length;br/=C.length;const hue=(Math.atan2(hy,hx)*180/Math.PI+360)%360;
  let deg;if(ss<.15)deg=br>.5?0:5;else deg=hue<30||hue>=345?0:hue<50?4:hue<75?3:hue<160?1:hue<200?5:hue<260?2:4;CV.ch.push({deg,q:br<.35?1:0,hue,ss,br});}}
function cvGen(){cvSlots();if(UI.perf==='photo')cvFromPhoto();else cvFromText();}
function cvPreview(){cvStop();cvSlots();const sd=qn()/4;const t0=X.currentTime+.12;const mm=App.rack[CV.ms],mc=App.rack[CV.cs];CV.pv={t0,len:CV.bars*16*sd,sd};
 CV.mel.forEach(e=>{mm.noteOn(e.n,e.v,t0+e.s*sd);mm.noteOff(e.n,t0+(e.s+e.l)*sd*.96);});CV.ch.forEach((c,b)=>{if(!c)return;chordOf(c.deg,c.q).forEach(n=>{mc.noteOn(n,.55,t0+b*16*sd);mc.noteOff(n,t0+(b+1)*16*sd-.02);});});}
function cvStop(){if(CV.pv){[CV.ms,CV.cs].forEach(i=>{const m=App.rack[i];if(m)m.panic();});CV.pv=null;}}
function cvApply(){cvStop();cvSlots();const L=CV.bars*16;const mm=App.rack[CV.ms],mc=App.rack[CV.cs];const pm=newPat(L);CV.mel.forEach(e=>{const st=pm.st[e.s];st.n=[e.n];st.l=e.l;st.v=e.v;});
 if(CV.ms===CV.cs){CV.ch.forEach((c,b)=>{const st=pm.st[b*16];chordOf(c.deg,c.q).forEach(n=>{if(!st.n.includes(n))st.n.push(n);});st.l=Math.max(st.l||1,16);});mm.pats[mm.cur]=pm;}
 else{mm.pats[mm.cur]=pm;const pc=newPat(L);CV.ch.forEach((c,b)=>{const st=pc.st[b*16];st.n=chordOf(c.deg,c.q);st.l=16;st.v=.7;});mc.pats[mc.cur]=pc;}
 [mm,mc].forEach(m=>{if(m.seqType!==0){m.seqType=0;m.soft();}if(!m.seqOn)setSeq(m,true);});toast('멜로디는 '+(CV.ms+1)+'번, 코드는 '+(CV.cs+1)+'번 슬롯 패턴에 넣고 재생합니다');}
/* ---------- surface ---------- */
function cvBuild(s,W,H){cvSlots();const lw=Math.round(W*.3);const pan=h('div','cvpan');pan.style.cssText=`position:absolute;left:0;top:0;width:${lw}px;height:${H}px`;s.appendChild(pan);
 if(UI.perf==='text'){pan.innerHTML=`<textarea id="cvt" spellcheck="false" placeholder="아무 문장이나 적어 보세요"></textarea><div class="cvh">한글이든 영어든 적는 대로 바로 음악이 됩니다.</div>`;const ta=pan.querySelector('#cvt');ta.value=CV.txt;ta.addEventListener('input',()=>{CV.txt=ta.value;cvGen();});ta.addEventListener('pointerdown',e=>e.stopPropagation());}
 else{pan.innerHTML=`<label class="cvbtn">사진 불러오기<input type="file" accept="image/*" id="cvf"></label><div class="cvthumb" id="cvth"></div><div class="cvbtn alt" id="cvs">예시 사진</div><div class="cvh">밝은 곳을 따라 멜로디가, 색을 따라 코드가 만들어집니다.</div>`;
  pan.querySelector('#cvf').addEventListener('change',e=>{const f=e.target.files[0];if(f)cvLoadImage(f);});pan.querySelector('#cvs').addEventListener('pointerdown',e=>{e.stopPropagation();cvSample();renderPerf();});if(CV.img){const th=pan.querySelector('#cvth');th.appendChild(CV.img.cloneNode());}
  pan.addEventListener('pointerdown',e=>e.stopPropagation());if(!CV.imgC)cvSample();}
 const cv=h('canvas');cv.id='ccv';const d=UI.dpr||Math.min(2,window.devicePixelRatio||1);cv.style.cssText=`position:absolute;left:${lw+8}px;top:0;width:${W-lw-8}px;height:${H}px;border-radius:6px;background:#000`;cv.width=Math.round((W-lw-8)*d);cv.height=Math.round(H*d);s.appendChild(cv);cvGen();}
function drawConvert(){const cv=document.getElementById('ccv');if(!cv)return;const g=cv.getContext('2d');const W=cv.width,H=cv.height,D=UI.dpr||1;g.setTransform(1,0,0,1,0,0);g.fillStyle='#050505';g.fillRect(0,0,W,H);const fs=Math.max(H*.045,D*11.5);
 const total=CV.bars*16;const now=X.currentTime;const ph=CV.pv?(now-CV.pv.t0)/CV.pv.sd:-1;if(CV.pv&&ph>total+1)CV.pv=null;
 const x0=W*.03,w=W*.94;const isT=UI.perf==='text';
 /* source row */const sy=H*.05,sh=H*.3;
 if(isT){g.fillStyle='#0d0d0d';rr(g,x0,sy,w,sh,D*6,1);CV.syl.forEach((q,k)=>{if(q.s==null)return;const x=x0+w*q.s/total;if(x>x0+w)return;const bw=Math.max(D*10,w*(q.rest||q.dur||2)/total-D*2);const on=ph>=q.s&&ph<q.s+(q.dur||2);g.fillStyle=q.rest?'#141414':on?'#fff':'#1d1d1d';rr(g,x,sy+sh*.08,bw,sh*.5,D*4,1);
   T_(g,q.t,x+bw/2,sy+sh*.42,Math.min(sh*.28,bw*.8),on?'#000':q.acc?FCO:'#e9e9e9','center',1);T_(g,q.jamo||'',x+bw/2,sy+sh*.75,sh*.15,'#7a7a7a','center');if(q.end)T_(g,q.why,x+D*4,sy+sh*.95,sh*.13,FCY);});}
 else if(CV.img){const ih=sh,iw=w;g.save();rr(g,x0,sy,iw,ih,D*6,0);g.clip();const im=CV.img;const r=Math.max(iw/im.width,ih/im.height);g.drawImage(im,x0+(iw-im.width*r)/2,sy+(ih-im.height*r)/2,im.width*r,im.height*r);g.restore();
  const cols=CV.bars*8,rows=10;g.strokeStyle='rgba(255,255,255,.15)';g.lineWidth=D;for(let c=0;c<=cols;c++)L(g,x0+iw*c/cols,sy,x0+iw*c/cols,sy+ih);for(let r=0;r<=rows;r++)L(g,x0,sy+ih*r/rows,x0+iw,sy+ih*r/rows);
  g.strokeStyle=FCO;g.lineWidth=D*2.5;g.beginPath();let st=0;CV.cols.forEach((q,c)=>{const x=x0+iw*(c+.5)/cols,y=sy+ih*(q.row+.5)/rows;if(q.bv<.14){st=0;return;}st?g.lineTo(x,y):g.moveTo(x,y);st=1;});g.stroke();
  CV.cols.forEach((q,c)=>{if(q.bv<.14)return;const x=x0+iw*(c+.5)/cols,y=sy+ih*(q.row+.5)/rows;g.fillStyle=FCO;Ci(g,x,y,D*4,1);});if(ph>=0){g.fillStyle='rgba(255,255,255,.35)';g.fillRect(x0+iw*ph/total,sy,D*3,ih);}}
 /* melody roll */const ry=H*.4,rh=H*.3;g.fillStyle='#0b0b0b';rr(g,x0,ry,w,rh,D*6,1);let lo=127,hi=0;CV.mel.forEach(e=>{lo=Math.min(lo,e.n);hi=Math.max(hi,e.n);});if(lo>hi){lo=55;hi=79;}lo-=2;hi+=2;
 for(let b=0;b<=total;b+=4){g.fillStyle=b%16===0?'#3a3a3a':'#1d1d1d';g.fillRect(x0+w*b/total,ry,b%16===0?D*1.5:D,rh);}
 CV.mel.forEach(e=>{const x=x0+w*e.s/total,y=ry+rh-(e.n-lo)/(hi-lo)*rh;const on=ph>=e.s&&ph<e.s+e.l;g.fillStyle=on?'#fff':fcol(e.n);rr(g,x,y-D*4,Math.max(D*4,w*e.l/total-D*2),D*8,D*2,1);if(w*e.l/total>fs*1.6)T_(g,nn(e.n),x+D*3,y-D*7,fs*.7,'#9a9a9a');});
 if(ph>=0){g.fillStyle='#fff';g.fillRect(x0+w*ph/total-D,ry,D*2,rh);}
 /* chords row */const cy=H*.73,ch=H*.11;CV.ch.forEach((c,b)=>{const x=x0+w*b/CV.bars+D*2,bw=w/CV.bars-D*4;const on=ph>=b*16&&ph<(b+1)*16;const col=isT?FNCOL[chordFn(c.deg)]:`hsl(${c.hue||0},${Math.round((c.ss||0)*100)}%,45%)`;g.fillStyle=on?'#fff':'#141414';rr(g,x,cy,bw,ch,D*5,1);g.fillStyle=col;g.fillRect(x,cy,D*6,ch);
  T_(g,roman(c.deg)+'   '+degName(c.deg)+(c.q?'7':''),x+D*14,cy+ch*.65,ch*.42,on?'#000':'#fff','left',1);});
 /* rules */const rules=isT?['글자 하나가 음 하나','모음이 높이: ㅏㅑㅣ 높게, ㅜㅡㅓ 낮게','받침이 길이: ㄴㄹㅁㅇ 길게, ㄱㄷㅂ 짧게 끊기','센소리와 낱말 첫 글자는 세게','쉼표는 쉼, 마침표는 으뜸음, 물음표는 5음','마디마다 멜로디를 가장 많이 품은 화음']:['왼쪽에서 오른쪽이 시간 (한 칸 8분음표)','칸마다 가장 밝은 높이가 음 높이','같은 밝기가 이어지면 음을 길게','어두운 칸은 쉼표','채도와 대비가 세기','마디의 색이 코드: 빨강 I, 노랑 IV, 초록 ii, 하늘 vi, 파랑 iii, 보라 V / 어두우면 7th'];
 const ly=H*.9;rules.forEach((r,k)=>{T_(g,(k+1)+'. '+r,x0+(k%3)*w/3,ly+Math.floor(k/3)*fs*1.15,fs*.78,'#8a8a8a');});
 if(CV.warn)T_(g,CV.warn,x0,H*.38,fs*.8,FCO);
 const mm=App.rack[CV.ms],mc=App.rack[CV.cs];T_(g,'멜로디 → '+(CV.ms+1)+' '+(mm?mm.model.code:'')+'    코드 → '+(CV.cs+1)+' '+(mc?mc.model.code:''),x0+w,H*.38,fs*.8,'#bdbdbd','right');}
