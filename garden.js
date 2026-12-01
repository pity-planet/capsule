/* ===== garden: bloom 전용 연주 화면 =====
   keys 탭에서 bloom을 고르면 건반 대신 정원이 나온다(바의 garden 버튼으로 건반과 바꿈).
   - 가로 15칸 = 지금 스케일의 음(옥타브 버튼을 따름). 누른 자리에 씨앗이 심기고 손가락까지 줄기가 자란다
   - 누른 높이 = 세기(높을수록 밝게 핀다). 누른 채 위로 올리면 바람(모드 휠)이 세져 꽃이 흔들리고 소리가 떨린다
   - 옆으로 끌면 이웃 음으로 미끄러지며 새 줄기가 뻗는다. 손을 떼면 시들며 꽃가루가 떨어진다
   - 꽃잎은 소리의 배음과 같은 시각에 핀다(엔진 eng/blm.js의 grow, tilt, life 식을 그대로 씀)
   - 시퀀서와 MIDI로 들어온 음도 그 칸에 작은 꽃으로 핀다 */
const GDN={pl:[],pol:[],t:new Map()};
const GDN_COLS=15;
function gdnGrow(p){return .02*Math.pow(2,(p.grw??.3)*8.6);}
/* k번째 꽃잎(배음)의 지금 크기 0–1: 엔진과 같은 식 */
function gdnPetal(p,k,age,vel){const N=12,grow=gdnGrow(p),lif=p.lif??.6,life=lif>=.99?1e9:.15*Math.pow(2,lif*6);const born=grow*Math.pow((k-1)/(N-1),1.3),rise=grow*.25+.004;if(age<=born)return 0;const u=age-born;
 const tilt=(p.tlt??.45)*2-((vel??.8)-.6)*.6;let a=Math.min(1,u/rise)*Math.exp(-u/(life/(1+.18*k)));a*=Math.pow(k,-tilt*2.2*.5);if(k%2===0)a*=1-(p.shp??0)*.92;return a;}
function gdnX(n){/* 음 → 칸 가운데(0–1). 스케일 밖 음은 가장 가까운 칸 */let best=0,bd=1e9;for(let i=0;i<GDN_COLS;i++){const d=Math.abs(scaleNote(i,App.oct*12)-n);if(d<bd){bd=d;best=i;}}
 if(bd>6){const o=Math.round((n-scaleNote(7,App.oct*12))/12)*12;return gdnX(n-o);}return(best+.5)/GDN_COLS;}
/* 오리지널 악기 전용 화면 목록. 모델의 surf 이름으로 찾는다: build 없이 캔버스 하나, touch(누름·끌기), up(뗌), has(이 손가락이 내 것인지), draw(매 프레임), bar(바에 붙일 버튼 html), label(화면 읽기용 설명) */
const SURF={},SFA={};/* SFA: 전용 화면 바 버튼 동작 */
function surfCanvas(s,W,H,name){const cv=h('canvas');cv.id='scv';cv.dataset.surf=name;cv.width=W*2;cv.height=H*2;cv.style.cssText='left:0;top:0;width:100%;height:100%';cv.setAttribute('role','img');cv.setAttribute('aria-label',SURF[name].label||name);s.appendChild(cv);}
function gdnMw(m){let w=0;GDN.t.forEach(q=>{w=Math.max(w,q.w||0);});m.node.port.postMessage({t:'mw',v:w});}
function gardenTouch(st,cv,x,y,first,m){const deg=Math.min(GDN_COLS-1,Math.floor(x*GDN_COLS));const n=scaleNote(deg,App.oct*12);let q=GDN.t.get(st.id);const now=performance.now()/1000;
 if(!q){const v=.35+(1-y)*.65;q={n,v,y0:y,w:0,pl:null};GDN.t.set(st.id,q);m.live(n,v,true);q.pl={x:(deg+.5)/GDN_COLS,y,n,v,t0:now,te:null,seed:Math.random()*9,big:1};GDN.pl.push(q.pl);}
 else if(q.n!==n){m.noteOn(n,q.v,0,{sl:true});m.noteOff(q.n);q.n=n;if(q.pl)q.pl.te=now;q.pl={x:(deg+.5)/GDN_COLS,y,n,v:q.v,t0:now-.15,te:null,seed:Math.random()*9,big:1};GDN.pl.push(q.pl);}
 q.w=Math.max(0,Math.min(1,(q.y0-y)*2.2));if(q.pl)q.pl.y=y;gdnMw(m);}
function gardenUp(st,m){const q=GDN.t.get(st.id);if(!q)return;GDN.t.delete(st.id);m.live(q.n,0,false);if(q.pl)q.pl.te=performance.now()/1000;gdnMw(m);}
/* 줄기 하나: 땅에서 끝점까지 휘는 선, 잎 두 장, 꽃잎 12장 */
function gdnPlant(g,W,H,P,pl,now,wind,fade){const gy=H*.9,age=now-pl.t0,grow=gdnGrow(P);const hh=(gy-Math.max(H*.12,pl.y*H))*Math.min(1,age/(grow*.5+.12))*(pl.big||.5);
 const x0=pl.x*W,sway=Math.sin(now*1.4+pl.seed)*W*.006*(1+wind*5)+Math.sin(now*3.1+pl.seed*2)*W*.002*wind*4;const tx=x0+sway,ty=gy-hh;
 g.globalAlpha=fade;g.strokeStyle='#2b2a27';g.lineWidth=Math.max(1.5,W*.0016);g.beginPath();g.moveTo(x0,gy);g.quadraticCurveTo(x0,gy-hh*.55,tx,ty);g.stroke();
 const lf=Math.min(1,age/(grow*.4+.1))*W*.012;[[.32,-1],[.55,1]].forEach(([f,sd])=>{const lx=x0+(tx-x0)*f*f,ly=gy-hh*f;g.beginPath();g.moveTo(lx,ly);g.quadraticCurveTo(lx+sd*lf,ly-lf*.9,lx+sd*lf*1.6,ly-lf*.3);g.stroke();});
 const age2=pl.te?pl.te-pl.t0+(now-pl.te)*.3:age;const R=Math.min(W*.05,H*.17)*(pl.big||.5);
 for(let k=1;k<=12;k++){const a=gdnPetal(P,k,age2,pl.v);if(a<.01)continue;const an=-Math.PI/2+(k-1)/12*Math.PI*2+Math.sin(now*2+k+pl.seed)*.08*wind;const L=R*(.4+Math.sqrt(a)*.9);
  g.strokeStyle=k===1?'#ef5a22':k%2?'#2b2a27':'#7d7a73';g.lineWidth=Math.max(1,W*.0012)*(k===1?2:1);g.beginPath();g.moveTo(tx+Math.cos(an)*R*.22,ty+Math.sin(an)*R*.22);g.lineTo(tx+Math.cos(an)*L,ty+Math.sin(an)*L);g.stroke();}
 g.fillStyle='#ef5a22';g.beginPath();g.arc(tx,ty,R*.2*(.6+.4*pl.v),0,7);g.fill();g.globalAlpha=1;return[tx,ty];}
function drawGarden(cv,m){const g=cv.getContext('2d');const W=cv.width,H=cv.height,P=m.p;const now=performance.now()/1000;g.fillStyle='#e9e7e2';g.fillRect(0,0,W,H);
 for(let i=0;i<GDN_COLS;i++){const n=scaleNote(i,App.oct*12);const r=((n-App.key)%12+12)%12;if(r===0||i%2){g.fillStyle=r===0?'#e1dfd8':'#e5e3dd';g.fillRect(i*W/GDN_COLS,0,W/GDN_COLS,H);}g.font=FONT(H*.042);g.fillStyle='#9a978f';g.fillText(nn(n),i*W/GDN_COLS+8,H*.97);}
 g.strokeStyle='#b9b6ae';g.lineWidth=Math.max(1,W*.001);g.beginPath();g.moveTo(0,H*.9);g.lineTo(W,H*.9);g.stroke();
 /* 시퀀서·MIDI 음은 작은 꽃으로 */(m.evq||[]).forEach(e=>{if(e.gseen)return;e.gseen=1;let mine=false;GDN.t.forEach(q=>{if(q.n===e.n)mine=true;});if(mine)return;GDN.pl.push({x:gdnX(e.n),y:.55-Math.min(.3,(e.v||.7)*.3),n:e.n,v:e.v||.7,t0:now,te:now+.25,seed:Math.random()*9,big:.55});});
 let wind=(P.wnd??.25);GDN.t.forEach(q=>{wind=Math.max(wind,(P.wnd??.25)+q.w*.6);});
 const rel=Math.max(.4,P.r??.9);
 GDN.pl=GDN.pl.filter(pl=>{const f=pl.te?1-(now-pl.te)/rel:1;if(f<=0)return false;const[tx,ty]=gdnPlant(g,W,H,P,pl,now,wind,Math.max(0,f));
  /* 시드는 동안 꽃가루가 떨어진다 */if(pl.te&&!pl.dropped){pl.dropped=1;const c=Math.round(2+(P.pol??.3)*14*pl.v);for(let i=0;i<c;i++)GDN.pol.push({x:tx,y:ty,vx:(Math.random()-.5)*W*.06,vy:-Math.random()*H*.15,t:now,o:Math.random()<.5});}return true;});
 if(GDN.pl.length>60)GDN.pl.splice(0,GDN.pl.length-60);
 const dt=Math.min(.05,UI.dt||.016),fall=.3+(P.fal??.3);GDN.pol=GDN.pol.filter(q=>{const a=now-q.t;if(a>2.2||q.y>H*.9)return false;q.vy+=H*.35*fall*dt;q.vx+=Math.sin(now*3+q.t*7)*W*.02*wind*dt;q.x+=q.vx*dt;q.y+=q.vy*dt;g.globalAlpha=1-a/2.2;g.fillStyle=q.o?'#ef5a22':'#2b2a27';g.beginPath();g.arc(q.x,q.y,Math.max(1.5,W*.0018),0,7);g.fill();g.globalAlpha=1;return true;});
 if(!GDN.pl.length){g.font=FONT(H*.05);g.fillStyle='#8d8b86';g.fillText('garden · 누른 자리에 음이 자랍니다 · 누른 채 올리면 바람 · 떼면 꽃가루',12,H*.08);}}
/* 액정: 지금 울리는 음들의 꽃. 가운데는 기본음, 바깥 꽃잎이 배음(시간에 따라 피고 진다) */
SCN.bloom=c=>{const{g,x,y,w,h,m,t}=c;const P=m.p;g.strokeStyle='#2a2a2a';g.lineWidth=1;g.beginPath();g.moveTo(x,y+h*.86);g.lineTo(x+w,y+h*.86);g.stroke();
 const held=m.held||new Set(),lim=Math.max(1.5,(P.r??.9)+gdnGrow(P)*.6+.8),seen=new Set();const ev=c.evs.slice().sort((a,b)=>a.age-b.age).filter(e=>{if(seen.has(e.n))return false;seen.add(e.n);return held.has(e.n)||e.age<lim;}).slice(0,10);const wind=(P.wnd??.25)+(c.xy?0:0);
 ev.forEach((e,i)=>{const px=x+w*(.08+.84*Math.max(0,Math.min(1,(e.n-40)/44))),py=y+h*(.42+((e.n*7)%5)*.06);const R=Math.min(w*.07,h*.26)*(.55+.45*(e.v||.7));const f=held.has(e.n)?1:Math.max(0,1-Math.max(0,e.age-gdnGrow(P)*.6-.8)/Math.max(.3,P.r??.9));
  g.globalAlpha=f;g.strokeStyle='#3a3a3a';g.beginPath();g.moveTo(px,y+h*.86);g.quadraticCurveTo(px,py+R,px+Math.sin(t*1.3+e.n)*w*.006*(1+wind*4),py);g.stroke();
  for(let k=1;k<=12;k++){const a=gdnPetal(P,k,e.age,e.v);if(a<.01)continue;const an=-Math.PI/2+(k-1)/12*Math.PI*2+Math.sin(t*2+k)*.06*wind;g.strokeStyle=k===1?'#ff6c30':LC[k%4];g.lineWidth=k===1?2.2:1.2;g.beginPath();g.moveTo(px+Math.cos(an)*R*.2,py+Math.sin(an)*R*.2);g.lineTo(px+Math.cos(an)*R*(.35+Math.sqrt(a)*.9),py+Math.sin(an)*R*(.35+Math.sqrt(a)*.9));g.stroke();}
  g.fillStyle='#ff6c30';Ci(g,px,py,R*.12,1);g.globalAlpha=1;});
 T_(g,'grow '+gdnGrow(P).toFixed(2)+' s',x+w*.02,y+h*.95,h*.045,'#7a7a7a');T_(g,'bloom · capsule original',x+w*.98,y+h*.95,h*.045,'#7a7a7a','right');};

SURF.garden={touch:gardenTouch,up:gardenUp,has:id=>GDN.t.has(id),draw:drawGarden,label:'garden: tap to plant a note, raise for wind, release to scatter pollen'};
