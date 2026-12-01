/* ===== flock: flock 악기 전용 연주 화면 =====
   하늘에 새 떼. 가로 15칸이 지금 스케일의 음, 손가락이 떼가 날아갈 자리.
   - 누르면 그 음에 새 떼가 날아들고, 손가락이 높을수록 꽉 모인다(모드 휠 = cohesion). 낮으면 흩어져 반짝이는 소리
   - 옆으로 끌면 떼가 이웃 음으로 날아가며 미끄러진다(glide). 떼면 흩어져 사라진다
   - perch와 chord가 있으면 새들이 화음 음의 칸으로 갈라져 앉는다(한 칸 ≈ 스케일 한 음 ≈ 171센트로 그림, 근사)
   - 시퀀서·MIDI 음은 잠깐 날아오는 작은 떼 */
const FLK={fl:[],t:new Map()};
const FLK_CHU=[[0],[0,1200],[0,700],[0,300,700],[0,400,700],[0,500,700],[0,200,300,500,700],[0,400,700,1100],[0,700,1200,1900]];
function flkNew(x,y,n,small){const b=[];for(let i=0;i<10;i++){const a=Math.random()*6.283,r=.15+Math.random()*.3;b.push({x:x+Math.cos(a)*r,y:y+Math.sin(a)*r*.6,vx:0,vy:0,wx:Math.random()*2-1,wy:Math.random()*2-1,tx:Math.random()*2-1,ty:Math.random()*2-1,fp:Math.random()*6.283});}
 return{x,y,n,b,te:null,small:!!small,w:0};}
function flockTouch(st,cv,x,y,first,m){const deg=Math.min(14,Math.floor(x*15));const n=scaleNote(deg,App.oct*12);let q=FLK.t.get(st.id);
 if(!q){q=flkNew(x,y,n);FLK.fl.push(q);FLK.t.set(st.id,q);m.live(n,.8,true);}
 else if(q.n!==n){m.noteOn(n,.8,0,{sl:true});m.noteOff(q.n);q.n=n;}
 q.x=x;q.y=y;q.w=Math.max(0,Math.min(1,1-y));let w=0;FLK.t.forEach(f=>{w=Math.max(w,f.w);});m.node.port.postMessage({t:'mw',v:w});}
function flockUp(st,m){const q=FLK.t.get(st.id);FLK.t.delete(st.id);if(!q)return;m.live(q.n,0,false);q.te=performance.now()/1000;q.b.forEach(b=>{const a=Math.random()*6.283;b.vx+=Math.cos(a)*.8;b.vy+=Math.sin(a)*.5-.3;});let w=0;FLK.t.forEach(f=>{w=Math.max(w,f.w);});m.node.port.postMessage({t:'mw',v:w});}
/* 새 한 마리: 날개 두 장(V자), 날갯짓으로 각도가 바뀐다 */
function flkBird(g,x,y,vx,vy,s,fp,col){const an=Math.atan2(vy,vx||1e-6),fl=.55+.45*Math.sin(fp);g.strokeStyle=col;g.beginPath();
 g.moveTo(x+Math.cos(an+Math.PI-fl)*s,y+Math.sin(an+Math.PI-fl)*s);g.lineTo(x,y);g.lineTo(x+Math.cos(an+Math.PI+fl)*s,y+Math.sin(an+Math.PI+fl)*s);g.stroke();}
function flkStep(q,P,W,H,dt,now){const coh=q.te?0:Math.max(P.coh??.5,q.w),wnd=(P.wnd??.4)*(q.te?2.2:1),per=P.per??.6;const CH=FLK_CHU[Math.max(0,Math.min(8,Math.round(P.chd??0)))];
 const tau=.06+(P.agl??.4)*.9,kk=1/(tau*tau),damp=2/tau,cw=1/15/171;
 q.b.forEach((b,i)=>{if(Math.random()<dt*(.6+wnd*2)){b.tx=Math.random()*2-1;b.ty=Math.random()*2-1;}b.wx+=(b.tx-b.wx)*Math.min(1,dt*1.5);b.wy+=(b.ty-b.wy)*Math.min(1,dt*1.5);
  const gx=q.x+CH[i%CH.length]*per*cw+b.wx*wnd*.07*(1-coh)+b.wx*.016,gy=q.y+b.wy*wnd*.14*(1-coh)+b.wy*.06;
  if(q.te){b.vy-=dt*.4;b.vx*=1-dt*.5;}else{b.vx+=((gx-b.x)*kk-b.vx*damp)*dt;b.vy+=((gy-b.y)*kk-b.vy*damp)*dt;}b.x+=b.vx*dt;b.y+=b.vy*dt;b.fp+=dt*(8+Math.min(1,Math.hypot(b.vx,b.vy)*3)*18);});}
function drawFlock(cv,m){const g=cv.getContext('2d');const W=cv.width,H=cv.height,P=m.p;const now=performance.now()/1000,dt=Math.min(.05,UI.dt||.016);g.fillStyle='#e9e7e2';g.fillRect(0,0,W,H);
 for(let i=0;i<15;i++){const n=scaleNote(i,App.oct*12);const r=((n-App.key)%12+12)%12;if(r===0||i%2){g.fillStyle=r===0?'#e1dfd8':'#e5e3dd';g.fillRect(i*W/15,0,W/15,H);}g.font=FONT(H*.042);g.fillStyle='#9a978f';g.fillText(nn(n),i*W/15+8,H*.97);}
 /* 위쪽일수록 꽉 모임 */g.font=FONT(H*.036);g.fillStyle='#b4b1a9';g.fillText('tight',W-W*.05,H*.06);g.fillText('loose',W-W*.05,H*.9);
 (m.evq||[]).forEach(e=>{if(e.fseen)return;e.fseen=1;if([...FLK.t.values()].some(q=>q.n===e.n))return;const x=(gdnX(e.n)),q=flkNew(x,.45,e.n,1);q.w=.5;q.te=null;q.auto=now+.5;FLK.fl.push(q);});
 const s=Math.max(6,W*.011);g.lineWidth=Math.max(1.5,W*.0016);g.lineCap='round';
 FLK.fl=FLK.fl.filter(q=>{if(q.auto&&!q.te&&now>q.auto)q.te=now;const f=q.te?1-(now-q.te)/1.1:1;if(f<=0)return false;flkStep(q,P,W,H,dt,now);g.globalAlpha=Math.max(0,f);
  q.b.forEach((b,i)=>flkBird(g,b.x*W,b.y*H,b.vx,b.vy,s*(q.small?.7:1),b.fp,i===0?'#ef5a22':'#2b2a27'));
  if(!q.te&&!q.small){g.strokeStyle='#ef5a22';g.globalAlpha=.4;g.beginPath();g.arc(q.x*W,q.y*H,W*.01,0,7);g.stroke();
   /* 화음 자리(perch) 표시 */const CH=FLK_CHU[Math.max(0,Math.min(8,Math.round(P.chd??0)))],per=P.per??.6;if(CH.length>1&&per>.05){g.strokeStyle='#b4b1a9';g.globalAlpha=.8;CH.forEach(c=>{const px=(q.x+c*per/15/171)*W;g.beginPath();g.moveTo(px,q.y*H+H*.07);g.lineTo(px,q.y*H+H*.1);g.stroke();});}}g.globalAlpha=1;return true;});
 if(FLK.fl.length>24)FLK.fl.splice(0,FLK.fl.length-24);g.lineCap='butt';
 if(!FLK.fl.length){g.font=FONT(H*.05);g.fillStyle='#8d8b86';g.fillText('flock · 누른 자리로 새 떼가 날아듭니다 · 높이 누를수록 꽉 모임 · 옆으로 끌면 따라 날아감',12,H*.08);}}
SURF.flock={touch:flockTouch,up:flockUp,has:id=>FLK.t.has(id),draw:drawFlock,label:'flock: touch where the flock should fly; higher is tighter, lower scatters; drag sideways to glide'};
/* 액정: 울리는 음마다 작은 새 떼 */
SCN.flock=c=>{const{g,x,y,w,h,m,t}=c;const P=m.p;const S=c.S(()=>({f:new Map()}));const held=m.held||new Set(),seen=new Set();const dt=Math.min(.05,c.dt||.016);
 c.evs.slice().sort((a,b)=>a.age-b.age).forEach(e=>{if(seen.has(e.n))return;seen.add(e.n);const on=held.has(e.n);if(!on&&e.age>1.4)return;let q=S.f.get(e.n);
  const fx=.08+.84*Math.max(0,Math.min(1,(e.n-40)/44));if(!q||q.t0<t-e.age-.01){q=flkNew(fx,.5,e.n,1);q.t0=t-e.age;S.f.set(e.n,q);}q.x=fx;q.y=.45;q.w=.4;q.te=on?null:(q.te||t);flkStep(q,P,w,h,dt,t);
  g.globalAlpha=on?1:Math.max(0,1-e.age/1.4);g.lineWidth=1.2;q.b.forEach((b,i)=>flkBird(g,x+b.x*w,y+b.y*h,b.vx,b.vy,h*.025,b.fp,i===0?'#ff6c30':LC[(e.n+i)%4]));g.globalAlpha=1;});
 S.f.forEach((q,n)=>{if(!seen.has(n))S.f.delete(n);});
 T_(g,'cohesion '+(P.coh??.5).toFixed(2)+'  ·  '+['unison','octave','fifth','minor','major','sus4','cluster','maj7','stack'][Math.round(P.chd??0)],x+w*.02,y+h*.95,h*.045,'#7a7a7a');T_(g,'flock · capsule original',x+w*.98,y+h*.95,h*.045,'#7a7a7a','right');};
