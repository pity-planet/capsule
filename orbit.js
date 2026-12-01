/* ===== orbit: orbit 악기 전용 연주 화면 =====
   가운데 태양, 위쪽 주황 선이 울리는 선. 둘레 15칸이 지금 스케일의 음(시계 방향).
   - 누른 자리의 방향 = 음, 태양에서 거리 = 궤도 크기(가까울수록 작고 빠르다). 누르는 동안 행성이 돌며 선을 지날 때마다 울린다
   - 바의 hold를 켜면 손을 떼도 계속 돈다. 돌고 있는 행성을 다시 누르면 멈춘다. clear는 모두 멈춤
   - 행성 위치는 엔진(eng/orb.js)과 같은 식: 주기 T ∝ r^1.5(lock이면 16분음표 배수), 케플러 방정식으로 타원 위 위치 */
const ORB={pl:[],t:new Map(),hold:false,fx:[]};
function orbKepU(M,e){let E=e<.8?M:Math.PI;for(let i=0;i<6;i++){const f=E-e*Math.sin(E)-M;E-=f/(1-e*Math.cos(E));}return 2*Math.atan2(Math.sqrt(1+e)*Math.sin(E/2),Math.sqrt(1-e)*Math.cos(E/2));}
function orbT(p,vel){const beat=60/(App.bpm||120);const r=Math.max(.25,1.3-vel);let T=beat*Math.pow(2,-2+(p.per??.5)*5)*Math.pow(r/.65,1.5);if((p.lck??1)>.5){const q=beat/4;T=Math.max(q,Math.round(T/q)*q);}return T;}
/* 화면이 가로로 길면 궤도면을 비스듬히 본 것처럼 세로로 눌러(sq) 넓게 쓴다 */function orbGeo(W,H){const sq=W/H>1.6?.5:1;return{cx:W/2,cy:H*.52,R:Math.min(W*.44,H*.42/sq),sq};}
/* 행성의 지금 위치: θ(근일점=위에서 시계 방향), 화면 좌표, 몇 번째 울림인지 */
function orbPos(p,pl,now,G){const T=orbT(p,pl.vel),e=Math.min(.85,p.ecc??.2),t=Math.max(0,now-pl.t0);const k=Math.floor(t/T),th=orbKepU(2*Math.PI*(t/T-k),e);
 const r=Math.max(.25,1.3-pl.vel),a=G.R*(r/1.05)/(1+e*.45),d=a*(1-e*e)/(1+e*Math.cos(th));const mo=Math.max(1,Math.min(4,Math.round(p.mon??1)));
 return{th,e,a,x:G.cx+d*Math.sin(th),y:G.cy-d*Math.cos(th)*(G.sq||1),idx:k*mo+Math.floor(((th+2*Math.PI)%(2*Math.PI))*mo/(2*Math.PI)+1e-9),mo};}
function orbitTouch(st,cv,x,y,first,m){if(!first)return;const W=cv.width,H=cv.height,G=orbGeo(W,H);const px=x*W,py=y*H,dx=px-G.cx,dy=(py-G.cy)/G.sq;const now=performance.now()/1000;
 /* hold 중 돌고 있는 행성을 누르면 멈춘다. 태양을 누르면 모두 멈춘다 */
 if(Math.hypot(dx,dy)<G.R*.12){orbClear(m);return;}
 if(ORB.hold){const hit=ORB.pl.find(pl=>!pl.te&&pl.own&&(()=>{const q=orbPos(m.p,pl,now,G);return Math.hypot(q.x-px,q.y-py)<W*.035;})());if(hit){m.live(hit.n,0,false);hit.te=now;return;}}
 let an=Math.atan2(dx,-dy);if(an<0)an+=2*Math.PI;const deg=Math.min(14,Math.floor(an/(2*Math.PI)*15));const n=scaleNote(deg,App.oct*12);
 const dn=Math.max(.15,Math.min(1,Math.hypot(dx,dy)/G.R));const vel=Math.max(.25,Math.min(1,1.3-(.3+.75*(dn-.15)/.85)));
 ORB.pl.filter(pl=>pl.n===n&&!pl.te).forEach(pl=>{pl.te=now;});m.live(n,0,false);
 const pl={n,vel,t0:now,te:null,own:1,last:-1};ORB.pl.push(pl);ORB.t.set(st.id,pl);m.live(n,vel,true);}
function orbitUp(st,m){const pl=ORB.t.get(st.id);ORB.t.delete(st.id);if(!pl||ORB.hold||pl.te)return;m.live(pl.n,0,false);pl.te=performance.now()/1000;}
function orbClear(m){const now=performance.now()/1000;ORB.pl.forEach(pl=>{if(!pl.te){if(pl.own)m.live(pl.n,0,false);pl.te=now;}});}
function drawOrbit(cv,m){const g=cv.getContext('2d');const W=cv.width,H=cv.height,P=m.p,G=orbGeo(W,H);const now=performance.now()/1000;g.fillStyle='#e9e7e2';g.fillRect(0,0,W,H);
 /* 둘레의 음 칸 */g.font=FONT(H*.036);for(let i=0;i<15;i++){const a=(i+.5)/15*2*Math.PI,n=scaleNote(i,App.oct*12),rt=((n-App.key)%12+12)%12===0;const rx=G.cx+Math.sin(a)*G.R*1.1,ry=G.cy-Math.cos(a)*G.R*1.1*G.sq;g.fillStyle=rt?'#ef5a22':'#9a978f';g.textAlign='center';g.fillText(nn(n),rx,ry+H*.012);
  const b=i/15*2*Math.PI;g.strokeStyle='#d6d3cc';g.lineWidth=Math.max(1,W*.0008);g.beginPath();g.moveTo(G.cx+Math.sin(b)*G.R*.16,G.cy-Math.cos(b)*G.R*.16*G.sq);g.lineTo(G.cx+Math.sin(b)*G.R*1.05,G.cy-Math.cos(b)*G.R*1.05*G.sq);g.stroke();}g.textAlign='left';
 /* 시퀀서·MIDI 음은 잠깐 도는 행성으로 */(m.evq||[]).forEach(e=>{if(e.oseen)return;e.oseen=1;if(ORB.pl.some(pl=>pl.n===e.n&&!pl.te&&pl.own))return;ORB.pl.push({n:e.n,vel:e.v||.7,t0:now,te:now+Math.min(1.5,orbT(P,e.v||.7)*.9),own:0,last:-1});});
 const flash=ORB.fx.reduce((a,f)=>Math.max(a,1-(now-f.t)/.25),0);
 g.strokeStyle='#ef5a22';g.globalAlpha=.35+.65*Math.max(0,flash);g.lineWidth=Math.max(1.5,W*.0016)*(1+Math.max(0,flash));g.beginPath();g.moveTo(G.cx,G.cy);g.lineTo(G.cx,G.cy-G.R*1.05*G.sq);g.stroke();g.globalAlpha=1;
 g.fillStyle='#ef5a22';g.beginPath();g.arc(G.cx,G.cy,Math.min(G.R*.05,H*.035)*(1+.25*Math.max(0,flash)),0,7);g.fill();
 ORB.pl=ORB.pl.filter(pl=>{const f=pl.te?1-(now-pl.te)/.9:1;if(f<=0)return false;const q=orbPos(P,pl,now,G);
  g.globalAlpha=Math.max(0,f);g.strokeStyle='#b9b6ae';g.lineWidth=Math.max(1,W*.0009);g.beginPath();for(let i=0;i<=72;i++){const th=i/72*2*Math.PI,d=q.a*(1-q.e*q.e)/(1+q.e*Math.cos(th));const xx=G.cx+d*Math.sin(th),yy=G.cy-d*Math.cos(th)*G.sq;if(i)g.lineTo(xx,yy);else g.moveTo(xx,yy);}g.stroke();
  /* 달(울리는 자리) */for(let k=0;k<q.mo;k++){const th=k/q.mo*2*Math.PI,d=q.a*(1-q.e*q.e)/(1+q.e*Math.cos(th));g.fillStyle=k?'#7d7a73':'#ef5a22';g.beginPath();g.arc(G.cx+d*Math.sin(th),G.cy-d*Math.cos(th)*G.sq,W*.0028,0,7);g.fill();}
  if(q.idx>pl.last&&!pl.te){if(pl.last>=0||q.idx===0)ORB.fx.push({x:q.x,y:q.y,t:now,k:q.idx%q.mo});pl.last=q.idx;}
  g.fillStyle='#2b2a27';g.beginPath();g.arc(q.x,q.y,W*(.0035+.005*pl.vel),0,7);g.fill();g.globalAlpha=1;return true;});
 ORB.fx=ORB.fx.filter(f=>{const a=(now-f.t)/.6;if(a>=1)return false;g.strokeStyle=f.k?'#7d7a73':'#ef5a22';g.globalAlpha=1-a;g.lineWidth=Math.max(1,W*.0012);g.beginPath();g.arc(f.x,f.y,W*(.01+a*.04),0,7);g.stroke();g.globalAlpha=1;return true;});
 if(ORB.pl.length>40)ORB.pl.splice(0,ORB.pl.length-40);
 if(!ORB.pl.length){g.font=FONT(H*.045);g.fillStyle='#8d8b86';g.fillText('orbit · 누른 방향이 음, 태양에 가까울수록 작고 빠른 궤도 · hold로 띄워 두기 · 태양을 누르면 멈춤',12,H*.06);}}
SURF.orbit={touch:orbitTouch,up:orbitUp,has:id=>ORB.t.has(id),draw:drawOrbit,label:'orbit: tap a direction for the note, nearer the sun for a faster orbit; each pass over the top line rings',
 bar:m=>`<div class="pb ${ORB.hold?'on':''}" data-a="orbhold">hold</div><div class="pb" data-a="orbclr">clear</div>`};
SFA.orbhold=m=>{ORB.hold=!ORB.hold;if(!ORB.hold)orbClear(m);};SFA.orbclr=m=>orbClear(m);
/* 액정: 누르고 있는 음과 막 친 음의 궤도 */
SCN.orbit=c=>{const{g,x,y,w,h,m,t}=c;const P=m.p;const G={cx:x+w/2,cy:y+h*.5,R:Math.min(w*.4,h*.38/.55),sq:.55};const held=m.held||new Set(),seen=new Set();
 g.strokeStyle='#ff6c30';g.lineWidth=1;g.beginPath();g.moveTo(G.cx,G.cy);g.lineTo(G.cx,G.cy-G.R*1.1*G.sq);g.stroke();g.fillStyle='#ff6c30';Ci(g,G.cx,G.cy,h*.025,1);
 c.evs.slice().sort((a,b)=>a.age-b.age).forEach((e,i)=>{if(seen.has(e.n))return;seen.add(e.n);const on=held.has(e.n);if(!on&&e.age>1.2)return;const pl={vel:e.v||.7,t0:t-e.age};const q=orbPos(P,pl,t,G);
  g.globalAlpha=on?1:Math.max(0,1-e.age/1.2);g.strokeStyle='#333';g.beginPath();for(let k=0;k<=48;k++){const th=k/48*2*Math.PI,d=q.a*(1-q.e*q.e)/(1+q.e*Math.cos(th));const xx=G.cx+d*Math.sin(th),yy=G.cy-d*Math.cos(th)*G.sq;if(k)g.lineTo(xx,yy);else g.moveTo(xx,yy);}g.stroke();
  g.fillStyle=LC[e.n%4];Ci(g,q.x,q.y,h*(.012+.014*pl.vel),1);g.globalAlpha=1;});
 T_(g,'T '+orbT(P,.65).toFixed(2)+' s  ·  e '+(P.ecc??.2).toFixed(2),x+w*.02,y+h*.95,h*.045,'#7a7a7a');T_(g,'orbit · capsule original',x+w*.98,y+h*.95,h*.045,'#7a7a7a','right');};
