/* ===== OR–4 pedalboard: six switchable famous-style stompboxes ===== */
const PXL=(v,a,b)=>a+(b-a)*v,PXE=(v,a,b)=>a*Math.pow(b/a,v);
/* wrap an existing stomp fx: map three 0..1 knobs to its params; '_o' = output level */
function pdW(id,map,init,trim){return()=>{const f=makeFx(id);const og=G(1);const tg=G(trim||1);f.out.connect(tg);tg.connect(og);if(init)for(const k in init)f.set(k,init[k]);
 const s=map.map(([k,mn,mx,c])=>v=>{if(k==='_o'){sp(og.gain,v*mx);return;}f.set(k,c==='e'?PXE(v,mn,mx):c==='i'?Math.round(PXL(v,mn,mx)):PXL(v,mn,mx));});return{i:f.in,o:og,s};};}
const PDC={
 comp:()=>{/* OTA 컴프 (eng/fx_dyn.js cmp model 7, Dyna Comp CA3080 계열, 근사) */const c=WK('cmp',{model:7,th:-30,ratio:12,atk:3,rel:250}),o=G(1);c.connect(o);let sus=.5,lv=.5;const mk=()=>sp(o.gain,lv*2*(1+sus*2.2));
  return{i:c,o,gr:WKGR(c),s:[v=>{sus=v;c.set('th',-8-v*44);mk();},v=>{c.set('atk',PXE(v,1,80));},v=>{lv=v;mk();}]};},
 ts:()=>{const i=G(),hp=BQ('highpass',720,.5),mid=BQ('peaking',720,.8,4),pre=G(2),sh=SH('asym',.3),lp=BQ('lowpass',3000,.7),cl=BQ('lowpass',720,.5),cg=G(.5),dg=G(.5),sum=G(),o=G(.5);
  chain(i,hp,mid,pre,sh,lp,dg,sum);chain(i,cl,cg,sum);sum.connect(o);
  return{i,o,s:[v=>{sh.curve=curve('asym',.06+v*.7);pre.gain.value=1+v*6;},v=>sp(lp.frequency,PXE(v,650,7000)),v=>sp(o.gain,v*1.2)]};},
 klon:()=>{const i=G(),dry=G(.8),hp=BQ('highpass',260,.6),pre=G(1),sh=SH('tanh',.2),lp=BQ('lowpass',5200),wg=G(.45),sum=G(),tr=BQ('highshelf',1800,.7,0),o=G();
  chain(i,hp,pre,sh,lp,wg,sum);i.connect(dry);dry.connect(sum);chain(sum,tr,o);
  return{i,o,s:[v=>{sh.curve=curve('tanh',.02+v*.5);pre.gain.value=1+v*3;sp(dry.gain,.9-v*.6);},v=>sp(tr.gain,PXL(v,-9,9)),v=>sp(o.gain,v*1.3)]};},
 rat:()=>{const i=G(),hp=BQ('highpass',80),pre=G(3),pf=BQ('lowpass',9000,.6),sh=SH('hard',.4),f=BQ('lowpass',8000,.5),o=G(.35);chain(i,hp,pre,pf,sh,f,o);
  return{i,o,s:[v=>{sh.curve=curve('hard',.05+v*.9);pre.gain.value=1+v*8;sp(pf.frequency,12000/(1+v*5));},v=>sp(f.frequency,PXE(v,12000,480)),v=>sp(o.gain,v*.8)]};},
 ds1:()=>{const i=G(),hp=BQ('highpass',100),pre=G(3),sh=SH('asym',.5),sh2=SH('hard',.1),lo=BQ('lowpass',900,.7),hi=BQ('highpass',1400,.7),lg=G(.5),hg=G(.5),sum=G(),o=G(.4);
  chain(i,hp,pre,sh,sh2);sh2.connect(lo);sh2.connect(hi);lo.connect(lg);hi.connect(hg);lg.connect(sum);hg.connect(sum);sum.connect(o);
  return{i,o,s:[v=>{sh.curve=curve('asym',.1+v*.85);pre.gain.value=1+v*6;},v=>{sp(lg.gain,1-v*.8);sp(hg.gain,.2+v*.9);},v=>sp(o.gain,v*.9)]};},
 muff:()=>{const i=G(),hp=BQ('highpass',60),pre=G(2),s1=SH('tanh',.4),l1=BQ('lowpass',5000),g2=G(3),s2=SH('fuzz',.4),l2=BQ('lowpass',3200),lo=BQ('lowpass',600,.6),hi=BQ('highpass',1100,.6),lg=G(.5),hg=G(.5),sum=G(),o=G(.3);
  chain(i,hp,pre,s1,l1,g2,s2,l2);l2.connect(lo);l2.connect(hi);lo.connect(lg);hi.connect(hg);lg.connect(sum);hg.connect(sum);sum.connect(o);
  return{i,o,s:[v=>{s2.curve=curve('fuzz',.1+v*.9);pre.gain.value=1+v*5;},v=>{sp(lg.gain,1.1-v);sp(hg.gain,.1+v);},v=>sp(o.gain,v*.7)]};},
 face:()=>{const i=G(),pre=G(2),sh=SH('fuzz',.5),dc=BQ('highpass',30),lp=BQ('lowpass',4200,.6),o=G(.35);chain(i,pre,sh,dc,lp,o);let b=null;
  try{b=X.createConstantSource();b.offset.value=0;b.start();b.connect(sh);}catch(e){}
  return{i,o,s:[v=>{sh.curve=curve('fuzz',.05+v*.9);pre.gain.value=1+v*10;},v=>sp(o.gain,v*.8),v=>{if(b)sp(b.offset,v*.55);}]};},
 octa:()=>{const i=G(),hp=BQ('highpass',250),pre=G(3),sh=SH('fuzz',.5),ab=SH('abs',1),ahp=BQ('highpass',90),og=G(.5),dg=G(.7),sum=G(),lp=BQ('lowpass',6000),o=G(.35);
  chain(i,hp,pre,sh);sh.connect(dg);dg.connect(sum);chain(sh,ab,ahp,og,sum);chain(sum,lp,o);
  return{i,o,s:[v=>{sh.curve=curve('fuzz',.1+v*.85);pre.gain.value=1+v*6;},v=>{sp(og.gain,v*1.4);sp(dg.gain,1-v*.6);},v=>sp(o.gain,v*.8)]};},
 dd3:()=>{/* 디지털 딜레이(eng/fx_dly.js sdly), 대역 120 Hz~7 kHz */const i=G(),dry=G(1),w=WK('sdly',{xfb:0,lc:120,hc:7000,fb:.4}),wet=G(.6),o=G();i.connect(dry);dry.connect(o);chain(i,w,wet,o);
  return{i,o,s:[v=>{const t=PXE(v,.02,.8);w.set('tl',t);w.set('tr',t);},v=>w.set('fb',v*.88),v=>sp(wet.gain,v*1.2)]};},
 grail:()=>{/* FDN 홀 (eng/fx_verb.js). 페달처럼 원음을 안에서 섞는다 */const i=G(),dry=G(1),w=WK('verb',{alg:0,size:.7,er:.25,mod:.35,damp:.3}),wet=G(.4),o=G();i.connect(dry);dry.connect(o);chain(i,w,wet,o);
  return{i,o,s:[v=>w.set('decay',.4+v*4.6),v=>w.set('hc',PXE(v,1200,14000)),v=>{sp(wet.gain,v*1.1);sp(dry.gain,1-v*.35);}]};}};
/* n: enclosure print, sub: what it is, col: enclosure, ink: print colour, kn: knob colour, shp: box|round|wah|wide */
const PEDALS=[
 {n:'SQUASH',sub:'Dyna Comp 계열 컴프레서',col:'#d22b25',ink:'#fff',kn:'#121212',k:['sustain','attack','level'],d:[5,3,5],cat:'dyn',mk:PDC.comp},
 {n:'SCREAMER',sub:'TS-808 계열 오버드라이브',col:'#3c9a4b',ink:'#eef7ea',kn:'#141414',k:['drive','tone','level'],d:[5,5,6],cat:'drive',mk:PDC.ts},
 {n:'CENTAUR',sub:'Klon Centaur 계열 투명 드라이브',col:'#c8a549',ink:'#3a2a0e',kn:'#dcdcdc',k:['gain','treble','output'],d:[3,5,6],cat:'drive',mk:PDC.klon},
 {n:'RODENT',sub:'ProCo RAT 계열 디스토션',col:'#191919',ink:'#ececec',kn:'#2a2a2a',k:['dist','filter','volume'],d:[6,4,5],cat:'drive',mk:PDC.rat},
 {n:'DIST–1',sub:'BOSS DS-1 계열 디스토션',col:'#ee7d1e',ink:'#151515',kn:'#141414',k:['dist','tone','level'],d:[6,5,5],cat:'drive',mk:PDC.ds1},
 {n:'BIG FUZZ',sub:'Big Muff π 계열 퍼즈',col:'#d2d2d0',ink:'#c0262c',kn:'#141414',k:['sustain','tone','volume'],d:[7,5,5],cat:'fuzz',mk:PDC.muff},
 {n:'FACE',sub:'Fuzz Face 계열 게르마늄 퍼즈',col:'#b2262a',ink:'#f5f5f5',kn:'#141414',k:['fuzz','volume','bias'],d:[8,5,1],cat:'fuzz',shp:'round',mk:PDC.face},
 {n:'OCTAVIO',sub:'Octavia 계열 옥타브 업 퍼즈',col:'#2c3f8f',ink:'#f2f2f2',kn:'#d8d8d8',k:['fuzz','octave','level'],d:[7,6,5],cat:'fuzz',mk:PDC.octa},
 {n:'PHASE 9',sub:'MXR Phase 90 계열 페이저',col:'#f2861b',ink:'#141414',kn:'#141414',k:['speed','depth','mix'],d:[3,7,6],cat:'mod',mk:pdW('st-phas',[['rate',.1,8,'e'],['depth',0,1],['mix',0,1]])},
 {n:'CHORUS–2',sub:'BOSS CE-2 계열 코러스',col:'#57a8dc',ink:'#0f2a3d',kn:'#141414',k:['rate','depth','mix'],d:[3,5,6],cat:'mod',mk:pdW('st-chor',[['rate',.1,6,'e'],['depth',.5,8],['mix',0,1]])},
 {n:'MISTRESS',sub:'Electric Mistress 계열 플랜저',col:'#d9d9d6',ink:'#b0262a',kn:'#141414',k:['rate','range','color'],d:[3,5,6],cat:'mod',mk:pdW('st-flng',[['rate',.05,4,'e'],['depth',.2,4],['fb',0,.9]])},
 {n:'UNI–V',sub:'Uni-Vibe 계열 포토셀 비브',col:'#262626',ink:'#d9c38a',kn:'#c9c9c9',k:['speed','intensity','mix'],d:[4,7,7],cat:'mod',shp:'wide',mk:pdW('st-vibe',[['rate',.1,8,'e'],['depth',0,1],['mix',0,1]])},
 {n:'TREMOLO',sub:'블랙페이스 앰프 트레몰로 계열',col:'#efe5cc',ink:'#7a1c1c',kn:'#141414',k:['speed','depth','level'],d:[5,6,5],cat:'mod',mk:pdW('st-trem',[['rate',.5,15,'e'],['depth',0,1],['_o',0,2]])},
 {n:'ROTARY',sub:'Leslie 로터리 스피커 계열',col:'#6b3d22',ink:'#f2e3c5',kn:'#e8dcc0',k:['speed','drive','mix'],d:[10,2,8],cat:'mod',mk:pdW('st-rot',[['speed',0,1,'i'],['drive',0,1],['mix',0,1]],null,.26)},
 {n:'CRY',sub:'Cry Baby 계열 와우',col:'#151515',ink:'#e8e8e8',kn:'#444',k:['pedal','q','level'],d:[5,5,5],cat:'filter',shp:'wah',mk:pdW('st-wah',[['pos',0,1],['q',1,20,'e'],['level',0,2]])},
 {n:'ENV–3',sub:'Mu-Tron III 계열 엔벨롭 필터',col:'#9fb3c4',ink:'#13253a',kn:'#141414',k:['sense','q','base'],d:[6,4,3],cat:'filter',mk:pdW('st-env',[['sens',0,1],['q',1,20,'e'],['base',100,2000,'e']],{mix:1})},
 {n:'OCT–2',sub:'BOSS OC-2 계열 옥타버',col:'#e2b23c',ink:'#151515',kn:'#141414',k:['oct','range','level'],d:[7,0,5],cat:'pitch',mk:pdW('st-oct',[['amt',0,1],['oct',0,1,'i'],['_o',0,2]])},
 {n:'MEMORY',sub:'Memory Man 계열 아날로그 딜레이',col:'#bfc4c8',ink:'#1a1a1a',kn:'#141414',k:['delay','repeats','blend'],d:[5,4,4],cat:'time',shp:'wide',mk:pdW('st-dly',[['ms',40,800,'e'],['fb',0,.86],['mix',0,1]],{tone:1800})},
 {n:'DIGI DLY',sub:'BOSS DD-3 계열 디지털 딜레이',col:'#f1f1ef',ink:'#141414',kn:'#141414',k:['time','feedback','level'],d:[5,4,5],cat:'time',mk:PDC.dd3},
 {n:'SPRING',sub:'빈티지 스프링 리버브 탱크 계열',col:'#3a2a20',ink:'#efe2c2',kn:'#efe2c2',k:['dwell','mix','level'],d:[5,4,5],cat:'space',mk:pdW('st-spring',[['decay',.5,4],['mix',0,1],['_o',0,2]])},
 {n:'GRAIL',sub:'Holy Grail 계열 홀 리버브',col:'#c7cbd0',ink:'#1a1a1a',kn:'#141414',k:['decay','tone','mix'],d:[5,6,4],cat:'space',mk:PDC.grail},
 {n:'BOOST',sub:'MXR Micro Amp 계열 클린 부스트',col:'#f4f4f2',ink:'#141414',kn:'#141414',k:['gain','tone','level'],d:[3,8,6],cat:'drive',mk:pdW('st-boost',[['drive',0,1],['tone',300,12000,'e'],['level',0,1.5]])},
 {n:'BITS',sub:'로파이 비트크러셔',col:'#5b3ad1',ink:'#f0ecff',kn:'#f0ecff',k:['bits','rate','mix'],d:[5,3,7],cat:'lofi',mk:pdW('st-bit',[['bits',16,2,'i'],['down',1,30],['mix',0,1]])}];
const PBDEF=[0,1,3,8,9,17],PBON=[1,1,0,0,1,1];const PBAB={sustain:'sus',attack:'atk',level:'lvl',drive:'drv',treble:'treb',output:'out',filter:'filt',volume:'vol',octave:'oct',speed:'spd',depth:'dep',range:'rng',color:'col',intensity:'int',pedal:'pdl',sense:'sens',delay:'time',repeats:'rpt',blend:'mix',feedback:'fb',dwell:'dwl',decay:'dcy'};const PB_N=PEDALS.map(p=>p.n.toLowerCase());
function pbParams(){const P=[];for(let s=0;s<6;s++){const pd=PEDALS[PBDEF[s]];P.push(['m'+s,'pedal '+(s+1),0,PEDALS.length-1,PBDEF[s],'sel',PB_N],['on'+s,'on '+(s+1),0,1,PBON[s],'sel',['off','on']]);['a','b','c'].forEach((k,j)=>P.push([k+s,pd.k[j],0,10,pd.d[j]]));}return P;}
function pbBuild(x){const i=G(),o=G();const S=[];let prev=i;
 for(let s=0;s<6;s++){const sIn=G(),byp=G(0),wet=G(1),sOut=G(),an=AN(256);prev.connect(sIn);sIn.connect(byp);byp.connect(sOut);wet.connect(sOut);sOut.connect(an);S.push({sIn,byp,wet,sOut,an,cache:{},cur:null,m:-1,lv:0});prev=sOut;}
 prev.connect(o);
 const S2={};for(let s=0;s<6;s++){const sl=S[s];
  S2['m'+s]=v=>{v=Math.max(0,Math.min(PEDALS.length-1,Math.round(v)));if(sl.m===v)return;if(sl.cur){try{sl.sIn.disconnect(sl.cur.i);}catch(e){}try{sl.cur.o.disconnect(sl.wet);}catch(e){}}
   let c=sl.cache[v];if(!c){c=PEDALS[v].mk();sl.cache[v]=c;}sl.cur=c;sl.m=v;sl.sIn.connect(c.i);c.o.connect(sl.wet);['a','b','c'].forEach((k,j)=>{try{c.s[j](x.P[k+s]/10);}catch(e){}});};
  S2['on'+s]=v=>{const on=v>=.5;sp(sl.wet.gain,on?1:0,.008);sp(sl.byp.gain,on?0:1,.008);};
  ['a','b','c'].forEach((k,j)=>{S2[k+s]=v=>{if(sl.cur)try{sl.cur.s[j](v/10);}catch(e){}};});}
 return{i,o,s:S2,pb:S};}
fx('pboard','pedalboard · 6 stomp','pedalboard',pbParams(),pbBuild,{viz:'pboard'});
{const k=FX.findIndex(f=>f.id==='pboard'),j=FX.findIndex(f=>f.c==='pedalboard');if(j>=0&&j<k){const [d]=FX.splice(k,1);FX.splice(j,0,d);}}
/* ---- ui helpers ---- */
function pbFx(){const{f}=curFx();return f&&f.id==='pboard'?f:null;}
function pbModel(f,s,v){v=Math.max(0,Math.min(PEDALS.length-1,Math.round(v)));if((f.P['m'+s]|0)===v)return;f.set('m'+s,v);const pd=PEDALS[v];['a','b','c'].forEach((k,j)=>f.set(k+s,pd.d[j]));}
function pbToggle(f,s){f.set('on'+s,f.P['on'+s]>=.5?0:1);UI.pbStomp={s,t:performance.now()};}
function pbPick(f,s){openPick({t:(s+1)+'번 자리 페달',o:PEDALS.map(p=>({l:p.n,d:p.sub})),cur:f.P['m'+s]|0,set:i=>{pbModel(f,s,i);UI.page.fx=s;},cols:3});}
function pbPages(t,f){const P=[];for(let s=0;s<6;s++){const pd=PEDALS[f.P['m'+s]|0];const sq=k=>f.d.p.find(q=>q.k===k);
 P.push({n:(s+1)+' '+pd.n.toLowerCase(),it:[it('pedal',sq('m'+s),()=>f.P['m'+s],v=>{pbModel(f,s,v);},v=>PB_N[Math.round(v)]||''),...['a','b','c'].map((k,j)=>{const q=Object.assign({},sq(k+s),{l:pd.k[j]});return it(pd.k[j],q,()=>f.P[k+s],v=>f.set(k+s,v),v=>v.toFixed(1));})]});}return P;}
/* ---- drawing ---- */
function pbT(g,s,x,y,px,col,al,b){px=Math.max(px,(UI.dpr||1)*8.5);g.font=(b?FONTM:FONT)(px);g.fillStyle=col;g.textAlign=al||'center';g.fillText(s,x,y);g.textAlign='left';}
function pbKnob(g,x,y,r,v,kn,ink){g.fillStyle='rgba(0,0,0,.35)';Ci(g,x+r*.12,y+r*.18,r,1);g.fillStyle=kn;Ci(g,x,y,r,1);g.fillStyle='rgba(255,255,255,.12)';Ci(g,x-r*.25,y-r*.3,r*.45,1);
 const a=(-135+270*v/10)*Math.PI/180;g.strokeStyle=kn==='#141414'||kn==='#121212'||kn==='#2a2a2a'||kn==='#444'?'#f2f2f2':'#141414';g.lineWidth=Math.max(1.5,r*.18);L(g,x+Math.sin(a)*r*.25,y-Math.cos(a)*r*.25,x+Math.sin(a)*r*.9,y-Math.cos(a)*r*.9);
 g.strokeStyle=ink;g.globalAlpha=.45;g.lineWidth=1;for(let k=0;k<=10;k+=2){const b=(-135+27*k)*Math.PI/180;L(g,x+Math.sin(b)*r*1.18,y-Math.cos(b)*r*1.18,x+Math.sin(b)*r*1.36,y-Math.cos(b)*r*1.36);}g.globalAlpha=1;}
function pbWave(g,an,x,y,w,h,on,cat,col,t){g.fillStyle='#0b0b0b';rr(g,x,y,w,h,2,1);const b=UI._pbw||(UI._pbw=new Float32Array(256));an.getFloatTimeDomainData(b);let pk=0;for(let i=0;i<256;i++)pk=Math.max(pk,Math.abs(b[i]));
 g.strokeStyle=on?col:'#333';g.lineWidth=1.3;g.beginPath();const sc=pk>.001?.42/Math.max(.25,pk):0;for(let i=0;i<64;i++){const v=b[i*4]*sc;const px=x+2+i/63*(w-4),py=y+h/2-v*h;i?g.lineTo(px,py):g.moveTo(px,py);}g.stroke();
 g.globalAlpha=on?.55:.2;g.strokeStyle=col;g.lineWidth=1;const m=y+h/2;
 if(cat==='time'){for(let k=0;k<4;k++){g.globalAlpha=(on?.6:.2)*Math.pow(.6,k);Ci(g,x+w*(.2+k*.2),m,h*.16);}}
 else if(cat==='space'){const r=(t*.6)%1;for(let k=0;k<3;k++){const rr2=((r+k/3)%1);g.globalAlpha=(on?.6:.2)*(1-rr2);Ci(g,x+w/2,m,rr2*h*.48);}}
 else if(cat==='mod'){g.beginPath();for(let i=0;i<=20;i++){const px=x+i/20*w;const py=m+Math.sin(i/20*Math.PI*2+t*3)*h*.3;i?g.lineTo(px,py):g.moveTo(px,py);}g.stroke();}
 g.globalAlpha=1;return pk;}
function drawPboard(g,f,vx,vy,vw,vh,H,W){const S=f.core.pb;if(!S)return;const t=performance.now()/1000;const sel=Math.max(0,Math.min(5,UI.page.fx|0));const gap=vw*.018;const pw=(vw-gap*5)/6;const ph=Math.min(vh*.8,pw*1.75);const py=vy+vh*.02;
 const st=UI.pbStomp;
 /* patch cables */
 for(let s=0;s<5;s++){const x1=vx+s*(pw+gap)+pw,x2=x1+gap,yy=py+ph*.3;const on=f.P['on'+s]>=.5||f.P['on'+(s+1)]>=.5;g.strokeStyle=on?'#3a3a3a':'#262626';g.lineWidth=Math.max(2,H*.008);g.beginPath();g.moveTo(x1-2,yy);g.bezierCurveTo(x1+gap*.4,yy+ph*.12,x2-gap*.4,yy+ph*.12,x2+2,yy);g.stroke();
  const lv=S[s].lv;if(lv>.004){const k=(t*1.6+s*.37)%1;const bx=x1+(x2-x1)*k,by=yy+ph*.09*Math.sin(Math.PI*k);g.fillStyle='#ff6c30';Ci(g,bx,by,Math.max(1.5,H*.006),1);}}
 for(let s=0;s<6;s++){const pd=PEDALS[f.P['m'+s]|0],sl=S[s];const on=f.P['on'+s]>=.5;const x=vx+s*(pw+gap),y=py;const press=st&&st.s===s&&performance.now()-st.t<160?ph*.012:0;
  g.save();g.translate(0,press);
  const shp=pd.shp||'box';const yb=y+ph;
  /* shadow + enclosure */
  g.fillStyle='rgba(0,0,0,.45)';
  if(shp==='round'){g.beginPath();g.ellipse(x+pw/2+3,y+ph*.55+4,pw*.5,ph*.42,0,0,Math.PI*2);g.fill();g.fillStyle=pd.col;g.beginPath();g.ellipse(x+pw/2,y+ph*.55,pw*.5,ph*.42,0,0,Math.PI*2);g.fill();g.fillStyle='rgba(255,255,255,.1)';g.beginPath();g.ellipse(x+pw*.4,y+ph*.38,pw*.3,ph*.16,-.3,0,Math.PI*2);g.fill();}
  else if(shp==='wah'){g.fillStyle='rgba(0,0,0,.45)';rr(g,x+3,y+4,pw,ph,pw*.08,1);g.fillStyle='#1d1d1d';rr(g,x,y,pw,ph,pw*.08,1);const ang=(f.P['a'+s]/10-.5)*.5;const ty=y+ph*.08,th=ph*.74;
   g.fillStyle='#2c2c2c';g.beginPath();g.moveTo(x+pw*.1,ty+th*(.0+ang*.4));g.lineTo(x+pw*.9,ty+th*(.0+ang*.4));g.lineTo(x+pw*.94,ty+th);g.lineTo(x+pw*.06,ty+th);g.closePath();g.fill();
   g.strokeStyle='#3c3c3c';g.lineWidth=1;for(let k=0;k<9;k++){const yy=ty+th*(.08+ang*.35*(1-k/9))+k*th*.1;L(g,x+pw*.16,yy,x+pw*.84,yy);}
   g.fillStyle='#bfbfbf';rr(g,x+pw*.22,ty+th*.42,pw*.56,th*.14,2,1);pbT(g,pd.n,x+pw/2,ty+th*.53,pw*.13,'#a01818','center',1);
   UI.hits.push({x,y:ty,w:pw,h:th,ped:s,kn:0});}
  else{rr(g,x+3,y+4,pw,ph,pw*.07,1);g.fillStyle=pd.col;rr(g,x,y,pw,ph,pw*.07,1);g.fillStyle='rgba(255,255,255,.14)';g.fillRect(x+pw*.07,y+1,pw*.86,Math.max(1,ph*.008));g.fillStyle='rgba(0,0,0,.18)';g.fillRect(x+pw*.07,yb-ph*.012,pw*.86,ph*.012);
   if(shp==='wide'){g.fillStyle='rgba(0,0,0,.12)';g.fillRect(x+pw*.06,y+ph*.5,pw*.88,ph*.004);}
   g.fillStyle='rgba(0,0,0,.3)';[[.08,.04],[.92,.04],[.08,.97],[.92,.97]].forEach(([a,b])=>Ci(g,x+pw*a,y+ph*b,Math.max(1,pw*.018),1));}
  /* jacks */
  g.fillStyle='#8b8b8b';g.fillRect(x-Math.max(2,pw*.03),y+ph*.27,Math.max(2,pw*.03),ph*.06);g.fillRect(x+pw,y+ph*.27,Math.max(2,pw*.03),ph*.06);
  /* knobs */
  if(shp!=='wah'){const ky=shp==='round'?y+ph*.28:y+ph*.15,kr=Math.min(pw*.11,ph*.07);const kx=shp==='round'?[.25,.5,.75]:[.22,.5,.78];const kyo=shp==='round'?[.05,0,.05]:[0,0,0];
   ['a','b','c'].forEach((k,j)=>{const cx=x+pw*kx[j],cy=ky+ph*kyo[j];pbKnob(g,cx,cy,kr,f.P[k+s],pd.kn,pd.ink);pbT(g,PBAB[pd.k[j]]||pd.k[j],cx,cy+kr*2.15,pw*.085,pd.ink,'center');UI.hits.push({x:cx-pw*.14,y:cy-kr*1.6,w:pw*.28,h:kr*3.6,ped:s,kn:j});});}
  else{['b','c'].forEach((k,j)=>{const cx=x+pw*(.3+j*.4),cy=y+ph*.9;pbKnob(g,cx,cy,pw*.06,f.P[k+s],'#444','#bbb');UI.hits.push({x:cx-pw*.15,y:cy-pw*.12,w:pw*.3,h:pw*.24,ped:s,kn:j+1});});}
  /* led */
  const lx=x+pw/2,ly=shp==='round'?y+ph*.18:shp==='wah'?y+ph*.045:y+ph*.365;const lv=sl.lv;if(on){g.fillStyle=`rgba(255,40,30,${.18+Math.min(.5,lv*3)})`;Ci(g,lx,ly,pw*.07,1);}g.fillStyle=on?'#ff3b2a':'#4a1612';Ci(g,lx,ly,Math.max(2,pw*.028),1);
  /* name + window */
  if(shp!=='wah'){const ny=shp==='round'?y+ph*.6:y+ph*.47;pbT(g,pd.n,x+pw/2,ny,Math.min(pw*.15,ph*.075),pd.ink,'center',1);
   const wx=x+pw*.16,wy=ny+ph*.03,ww=pw*.68,wh=ph*.13;sl.lv=pbWave(g,sl.an,wx,wy,ww,wh,on,pd.cat,on?'#ff8a4a':'#555',t);
   const fy=shp==='round'?y+ph*.84:y+ph*.84,fr=Math.min(pw*.13,ph*.07);g.fillStyle='#5a5a5a';Ci(g,x+pw/2,fy+1.5,fr*1.08,1);g.fillStyle='#c9c9c9';Ci(g,x+pw/2,fy,fr,1);g.fillStyle='#9a9a9a';Ci(g,x+pw/2,fy,fr*.6,1);g.fillStyle='#e4e4e4';Ci(g,x+pw/2-fr*.25,fy-fr*.25,fr*.25,1);}
  else{const an=sl.an;const b=UI._pbw||(UI._pbw=new Float32Array(256));an.getFloatTimeDomainData(b);let pk=0;for(let i=0;i<256;i++)pk=Math.max(pk,Math.abs(b[i]));sl.lv=pk;}
  g.restore();
  if(s===sel){g.strokeStyle='#ff6c30';g.lineWidth=Math.max(2,H*.006);g.beginPath();g.moveTo(x,yb+vh*.04);g.lineTo(x+pw,yb+vh*.04);g.stroke();}
  UI.hits.push({x,y,w:pw,h:ph,ped:s});}
 const pd=PEDALS[f.P['m'+sel]|0];const fy=py+ph+vh*.14;T_(g,(sel+1)+'  '+pd.n.toLowerCase()+'  ·  '+pd.sub,vx,fy,H*.03,'#9a9a9a');T_(g,'탭 on/off · 길게 눌러 교체',vx+vw,fy,H*.026,'#555','right');}
