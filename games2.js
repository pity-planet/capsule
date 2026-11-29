/* ---------- six line-drawing input games: relay, gravity, gears, chord flow, polyrhythm wheels, gap field ---------- */
const GP={bg:'#eeede8',ink:'#161616',red:'#e2402a',mid:'#9a978f',faint:'#d9d7d0'};
function gpBg(g,W,H,D){g.fillStyle=GP.bg;g.fillRect(0,0,W,H);g.fillStyle=GP.faint;const s=Math.max(14,W/48);for(let x=s;x<W;x+=s)for(let y=s;y<H;y+=s)g.fillRect(x,y,D,D);}
function gpT(g,s,x,y,px,col,al){px=Math.max(px,(UI.dpr||1)*9);g.font=FONTM(px);g.fillStyle=col||GP.ink;g.textAlign=al||'left';g.fillText(String(s).toUpperCase(),x,y);g.textAlign='left';}
function gpSF(){return isRunning()&&gmM().seqOn?gmSF():-1;}
function gpLaneName(i){return isDrum(gmM())?['kick','snare','hat','clap'][i]:['low 1','low 5','3rd','5th'][i];}
/* clear the lanes this game owns and write a list of hits {s,n,v,l} */
function gpWrite(lanes,hits){const p=gmP();for(let s=0;s<p.len;s++)p.st[s].n=p.st[s].n.filter(n=>!lanes.includes(n));hits.forEach(h=>{if(h.s<0||h.s>=p.len)return;const st=p.st[h.s];if(!st.n.includes(h.n))st.n.push(h.n);if(h.v!=null)st.v=h.v;if(h.l)st.l=h.l;});gmRun();}
function gpHitDist(x,y,list,r){let b=null,bd=r;list.forEach((o,i)=>{const d=Math.hypot(o.x-x,o.y-y);if(d<bd){bd=d;b=i;}});return b;}
function gpFlash(S,key){(S.fl||(S.fl={}))[key]=performance.now()/1000;}
function gpLit(S,key,dur){return S.fl&&S.fl[key]!=null?Math.max(0,1-(performance.now()/1000-S.fl[key])/(dur||.3)):0;}

/* 11. relay: circles are drums, a hit runs down each line to the next circle */
GMS.push({id:'relay',n:'릴레이 드럼',k:'리듬',how:'빈 곳을 누르면 선택한 원에서 선이 뻗어 새 원이 생깁니다. 선이 길수록 소리가 늦게 도착합니다. 원을 다시 누르면 북 종류가 바뀌고, 길게 누르면 지웁니다. 원은 끌어서 옮깁니다.',
 init(S){S.nd=[{x:.1,y:.55,d:0,p:-1},{x:.34,y:.3,d:1,p:0},{x:.34,y:.78,d:2,p:0},{x:.58,y:.55,d:0,p:1},{x:.8,y:.3,d:3,p:3}];S.sel=0;S.U=.055;this.sched(S);},
 sched(S){const out=[];const len=gmP().len;const arr=new Array(S.nd.length).fill(-1);arr[0]=0;const q=[0];while(q.length){const i=q.shift();S.nd.forEach((c,j)=>{if(c.p===i){const a=S.nd[i];const st=Math.max(1,Math.round(Math.hypot((c.x-a.x)*1.6,c.y-a.y)/S.U));arr[j]=arr[i]+st;q.push(j);}});}
  S.arr=arr;for(let bar=0;bar<len;bar+=16)arr.forEach((t,i)=>{if(t>=0&&bar+t<len&&t<16)out.push({s:bar+t,i});});return out;},
 write(S){const L=gmLanes();const h=this.sched(S).map(o=>({s:o.s,n:L[S.nd[o.i].d],v:o.i===0?1:.82}));gpWrite(L,h);},
 draw(g,W,H,S,D){gpBg(g,W,H,D);const P=o=>[o.x*W,o.y*H];const sf=gpSF();const bt=sf>=0?sf%16:-1;const R=Math.min(W,H)*.045;
  S.nd.forEach((c,j)=>{if(c.p<0)return;const a=S.nd[c.p];const [x1,y1]=P(a),[x2,y2]=P(c);g.strokeStyle=GP.ink;g.lineWidth=D*1.2;L(g,x1,y1,x2,y2);const st=Math.max(1,(S.arr||[])[j]-(S.arr||[])[c.p]);
   for(let k=1;k<st;k++){const u=k/st;g.fillStyle=GP.mid;Ci(g,x1+(x2-x1)*u,y1+(y2-y1)*u,D*1.6,1);}gpT(g,st+'',(x1+x2)/2+D*6,(y1+y2)/2-D*6,H*.032,GP.mid);
   if(bt>=0&&S.arr){const t0=S.arr[c.p],t1=S.arr[j];if(bt>=t0&&bt<=t1){const u=(bt-t0)/Math.max(1,t1-t0);g.fillStyle=GP.red;Ci(g,x1+(x2-x1)*u,y1+(y2-y1)*u,D*4.5,1);}}});
  S.nd.forEach((c,j)=>{const [x,y]=P(c);const hit=bt>=0&&S.arr&&Math.floor(bt)===S.arr[j];if(hit)gpFlash(S,'n'+j);const lit=gpLit(S,'n'+j,.35);const r=R*[1.15,.9,.65,.8][c.d];
   if(lit>0){g.strokeStyle=GP.red;g.lineWidth=D;for(let k=0;k<12;k++){const a=k/12*Math.PI*2;L(g,x+Math.cos(a)*r*1.25,y+Math.sin(a)*r*1.25,x+Math.cos(a)*r*(1.25+lit*.8),y+Math.sin(a)*r*(1.25+lit*.8));}}
   g.fillStyle=j===0?GP.ink:c.d===1?GP.red:GP.bg;g.strokeStyle=c.d===1?GP.red:GP.ink;g.lineWidth=D*1.5;Ci(g,x,y,r,1);Ci(g,x,y,r);if(c.d===3){Ci(g,x,y,r*.55);}if(c.d===2){g.fillStyle=GP.ink;Ci(g,x,y,r*.25,1);}
   if(lit>0){g.fillStyle=`rgba(226,64,42,${lit*.6})`;Ci(g,x,y,r,1);}if(j===S.sel){g.strokeStyle=GP.red;g.setLineDash([D*3,D*3]);Ci(g,x,y,r*1.6);g.setLineDash([]);}
   gpT(g,gpLaneName(c.d),x+r*1.4,y+r*1.3,H*.03,GP.mid);gmHit('node',x-r*1.3,y-r*1.3,r*2.6,r*2.6,{j});});
  gpT(g,'relay · '+S.nd.length+' drums',W*.02,H*.97,H*.032,GP.mid);},
 down(x,y,q,S,W,H){const now=performance.now();if(q&&q.k==='node'){const j=q.j;GM.dr={j,x,y,t:now,mv:0,lp:setTimeout(()=>{if(j>0){gmSnap();const kill=new Set([j]);let ch=true;while(ch){ch=false;S.nd.forEach((c,i)=>{if(!kill.has(i)&&kill.has(c.p)){kill.add(i);ch=true;}});}
    const map=[];const keep=S.nd.filter((c,i)=>{if(kill.has(i))return false;map[i]=map.length;return true;});S.nd=keep.map(c=>Object.assign({},c,{p:c.p<0?-1:map[c.p]??0}));S.sel=0;this.write(S);}if(GM.dr)GM.dr.done=1;},520)};return;}
  if(S.nd.length>=16){toast('원은 16개까지');return;}gmSnap();S.nd.push({x:x/W,y:y/H,d:(S.nd[S.sel].d+1)%4,p:S.sel});S.sel=S.nd.length-1;this.write(S);gmPlay(gmLanes()[S.nd[S.sel].d],.85);},
 move(x,y,S,W,H){const d=GM.dr;if(!d||d.j==null)return;if(Math.hypot(x-d.x,y-d.y)>H*.03){d.mv=1;clearTimeout(d.lp);}if(d.mv){S.nd[d.j].x=Math.max(.03,Math.min(.97,x/W));S.nd[d.j].y=Math.max(.06,Math.min(.94,y/H));}},
 up(S){const d=GM.dr;if(!d||d.j==null)return;clearTimeout(d.lp);if(d.done)return;if(d.mv){gmSnap();this.write(S);return;}if(S.sel===d.j){gmSnap();S.nd[d.j].d=(S.nd[d.j].d+1)%4;this.write(S);}S.sel=d.j;gmPlay(gmLanes()[S.nd[d.j].d],.85);},
 dice(S){gmSnap();const n=4+Math.floor(Math.random()*6);S.nd=[{x:.08,y:.5,d:0,p:-1}];for(let i=1;i<n;i++){const p=Math.floor(Math.random()*i);const a=S.nd[p];const ang=(Math.random()-.5)*2.4;const r=.12+Math.random()*.2;S.nd.push({x:Math.max(.05,Math.min(.95,a.x+Math.cos(ang)*r*.7)),y:Math.max(.08,Math.min(.92,a.y+Math.sin(ang)*r)),d:Math.floor(Math.random()*4),p});}S.sel=0;this.write(S);}});

/* 12. gravity wells: particles fall into wells and each capture is a note */
GMS.push({id:'gravity',n:'중력 우물',k:'멜로디',how:'빈 곳을 누르면 우물이 생깁니다. 높이가 음높이입니다. 왼쪽에서 8분음표마다 입자가 날아가다 우물에 빠지면 그 음이 울립니다. 기록을 켜면 패턴에 적힙니다. 우물은 끌어서 옮기고 길게 눌러 지웁니다.',
 init(S){S.w=[{x:.42,y:.3,m:1},{x:.6,y:.65,m:1.4},{x:.8,y:.45,m:.8}];S.p=[];S.rec=false;S.le=-1;S.lt=0;},
 deg(S,w){return Math.round((1-w.y)*10)-2;},
 note(S,w){return scaleNote(this.deg(S,w),App.oct*12);},
 emit(S){const a=(Math.random()-.5)*.5;S.p.push({x:.03,y:.5+(Math.random()-.5)*.5,vx:.32*Math.cos(a),vy:.32*Math.sin(a),tr:[],age:0});},
 draw(g,W,H,S,D){gpBg(g,W,H,D);const now=performance.now()/1000;const dt=Math.min(.05,now-(S.lt||now));S.lt=now;
  const sf=gpSF();if(sf>=0){const e=Math.floor(sf/2);if(e!==S.le){S.le=e;this.emit(S);}}else if(now-(S.free||0)>qn()/2){S.free=now;this.emit(S);}
  S.p.forEach(p=>{p.age+=dt;S.w.forEach(w=>{const dx=w.x-p.x,dy=(w.y-p.y)*H/W,d2=dx*dx+dy*dy+.002;const f=.018*w.m/d2;p.vx+=dx/Math.sqrt(d2)*f*dt;p.vy+=dy/Math.sqrt(d2)*f*dt*W/H;});p.x+=p.vx*dt;p.y+=p.vy*dt;p.tr.push([p.x,p.y]);if(p.tr.length>40)p.tr.shift();
   S.w.forEach((w,i)=>{if(!p.dead&&Math.hypot((w.x-p.x)*W,(w.y-p.y)*H)<H*.035*(.7+w.m*.4)){p.dead=1;const n=this.note(S,w);gpFlash(S,'w'+i);if(S.rec){const qq=gmQ();const st=gmP().st[qq.s];if(!st.n.includes(n)){st.n.push(n);st.l=w.m>1.2?2:1;}if(qq.live)gmPlay(n,.8,.2);gmRun();}else gmPlay(n,.8,.2);}});});
  S.p=S.p.filter(p=>!p.dead&&p.age<6&&p.x>-.1&&p.x<1.1&&p.y>-.2&&p.y<1.2);
  for(let k=0;k<=10;k++){const yy=H*(1-(k+2)/10.5);g.strokeStyle=GP.faint;g.lineWidth=1;L(g,W*.06,yy,W,yy);}
  S.p.forEach(p=>{g.strokeStyle=GP.ink;g.lineWidth=D;g.beginPath();p.tr.forEach(([x,y],i)=>i?g.lineTo(x*W,y*H):g.moveTo(x*W,y*H));g.stroke();g.fillStyle=GP.ink;Ci(g,p.x*W,p.y*H,D*2.2,1);});
  S.w.forEach((w,i)=>{const x=w.x*W,y=w.y*H,r=H*.035*(.7+w.m*.4);const lit=gpLit(S,'w'+i,.4);for(let k=3;k>=1;k--){g.strokeStyle=k===1?GP.ink:GP.mid;g.lineWidth=D;Ci(g,x,y,r*k*.9);}g.fillStyle=lit>0?GP.red:GP.ink;Ci(g,x,y,r*(.45+lit*.4),1);
   const n=this.note(S,w);gpT(g,nn(n)+'  m '+w.m.toFixed(1),x+r*1.3,y-r*1.1,H*.03,GP.mid);gmHit('well',x-r*1.4,y-r*1.4,r*2.8,r*2.8,{i});});
  g.strokeStyle=GP.ink;g.lineWidth=D*1.5;L(g,W*.02,H*.25,W*.02,H*.75);gpT(g,'emit 1/8',W*.025,H*.22,H*.03,GP.mid);
  const bx=W*.82,by=H*.05,bw=W*.16,bh=H*.1;g.fillStyle=S.rec?GP.red:GP.bg;g.strokeStyle=S.rec?GP.red:GP.ink;g.lineWidth=D*1.2;rr(g,bx,by,bw,bh,D*3,1);rr(g,bx,by,bw,bh,D*3);gpT(g,S.rec?'● 기록 중':'○ 기록',bx+bw/2,by+bh*.66,H*.04,S.rec?'#fff':GP.ink,'center');gmHit('rec',bx,by,bw,bh);},
 down(x,y,q,S,W,H){if(q&&q.k==='rec'){S.rec=!S.rec;if(S.rec){gmSnap();gmRun();}return;}if(q&&q.k==='well'){const i=q.i;GM.dr={i,x,y,mv:0,lp:setTimeout(()=>{S.w.splice(i,1);if(GM.dr)GM.dr.done=1;},520)};return;}
  if(S.w.length>=8)return;S.w.push({x:x/W,y:y/H,m:1});gmPlay(this.note(S,S.w[S.w.length-1]),.85);},
 move(x,y,S,W,H){const d=GM.dr;if(!d||d.i==null)return;if(Math.hypot(x-d.x,y-d.y)>H*.03){d.mv=1;clearTimeout(d.lp);}if(d.mv&&S.w[d.i]){S.w[d.i].x=Math.max(.08,Math.min(.97,x/W));S.w[d.i].y=Math.max(.05,Math.min(.95,y/H));}},
 up(S){const d=GM.dr;if(!d||d.i==null)return;clearTimeout(d.lp);if(d.done||d.mv||!S.w[d.i])return;const w=S.w[d.i];w.m=w.m>=1.8?.6:w.m+.4;gmPlay(this.note(S,w),.85);},
 dice(S){S.w=[];const n=3+Math.floor(Math.random()*4);for(let i=0;i<n;i++)S.w.push({x:.25+Math.random()*.7,y:.1+Math.random()*.8,m:.6+Math.random()*1.2});}});

/* 13. gear floor: a gear with T teeth hits every T steps */
GMS.push({id:'gears',n:'톱니 바닥',k:'리듬',how:'왼쪽 큰 톱니가 한 마디에 한 바퀴 돕니다. 톱니 하나가 16분음표 하나라서, 이 하나인 톱니는 T칸마다 칩니다. 톱니를 누르면 이 수가 바뀌고, 빈 곳을 누르면 선택한 톱니에 새 톱니가 물립니다. 아래 칩을 누르면 소리가 바뀝니다.',
 TE:[3,4,5,6,7,8,12,16],
 init(S){S.g=[{x:.15,y:.55,t:16,d:0,p:-1},{x:0,y:0,t:6,d:1,p:0,a:-.3},{x:0,y:0,t:4,d:2,p:1,a:.4}];S.sel=2;},
 rad(t){return .06+t*.0135;},
 place(S){const asp=S.asp||.4;S.g.forEach((c,i)=>{if(c.p<0)return;const a=S.g[c.p];const d=this.rad(a.t)+this.rad(c.t)+.006;const at=ang=>{const x=a.x+Math.cos(ang)*d*asp,y=a.y+Math.sin(ang)*d;let bad=(x-this.rad(c.t)*asp<.02||x+this.rad(c.t)*asp>.98||y-this.rad(c.t)<.14||y+this.rad(c.t)>.92)?1:0;
   for(let k=0;k<i;k++){if(k===c.p)continue;const o=S.g[k];if(Math.hypot((o.x-x)/asp,o.y-y)<this.rad(o.t)+this.rad(c.t)+.02)bad+=2;}return{x,y,bad};};
  let best=null;for(let s=0;s<24;s++){const ang=c.a+(s%2?1:-1)*Math.ceil(s/2)*Math.PI/12;const r=at(ang);if(!best||r.bad<best.bad){best=r;best.ang=ang;best.p=c.p;}if(r.bad===0)break;}
  if(best.bad>0){for(let q=0;q<i&&best.bad>0;q++){if(q===c.p)continue;const sv=c.p;c.p=q;const a2=S.g[q];const d2=this.rad(a2.t)+this.rad(c.t)+.006;for(let s=0;s<24;s++){const ang=s*Math.PI/12;const x=a2.x+Math.cos(ang)*d2*asp,y=a2.y+Math.sin(ang)*d2;let bad=(x-this.rad(c.t)*asp<.02||x+this.rad(c.t)*asp>.98||y-this.rad(c.t)<.14||y+this.rad(c.t)>.92)?1:0;for(let k=0;k<i;k++){if(k===q)continue;const o=S.g[k];if(Math.hypot((o.x-x)/asp,o.y-y)<this.rad(o.t)+this.rad(c.t)+.02)bad+=2;}if(bad<best.bad){best={x,y,bad,ang,p:q};}if(bad===0)break;}c.p=sv;}}
  c.x=best.x;c.y=best.y;c.a=best.ang;c.p=best.p;});},
 dir(S,i){let s=1,c=S.g[i];while(c.p>=0){s=-s;c=S.g[c.p];}return s;},
 write(S){const L=gmLanes();const len=gmP().len;const h=[];S.g.forEach((c,i)=>{if(i===0)return;for(let s=0;s<len;s+=c.t)h.push({s,n:L[c.d],v:.9});});for(let s=0;s<len;s+=16)h.push({s,n:L[S.g[0].d],v:1});gpWrite(L,h);},
 gear(g,x,y,r,t,ang,D,lit,sel){const ri=r*.82;g.beginPath();for(let k=0;k<t*2;k++){const a0=ang+k/(t*2)*Math.PI*2,a1=ang+(k+1)/(t*2)*Math.PI*2;const rr2=k%2?ri:r;g.lineTo(x+Math.cos(a0+.04)*rr2,y+Math.sin(a0+.04)*rr2);g.lineTo(x+Math.cos(a1-.04)*rr2,y+Math.sin(a1-.04)*rr2);}g.closePath();g.fillStyle=GP.bg;g.fill();g.strokeStyle=sel?GP.red:GP.ink;g.lineWidth=D*1.3;g.stroke();
  Ci(g,x,y,r*.55);Ci(g,x,y,r*.1,1);for(let k=0;k<4;k++){const a=ang+k*Math.PI/2;L(g,x+Math.cos(a)*r*.12,y+Math.sin(a)*r*.12,x+Math.cos(a)*r*.55,y+Math.sin(a)*r*.55);}
  const px=x+Math.cos(ang-Math.PI/2)*r*.68,py=y+Math.sin(ang-Math.PI/2)*r*.68;g.fillStyle=lit>0?GP.red:GP.ink;Ci(g,px,py,Math.max(D*2.5,r*.08),1);},
 draw(g,W,H,S,D){gpBg(g,W,H,D);S.asp=H/W;this.place(S);const sf=gpSF();const pos=sf>=0?sf:(performance.now()/1000/qn()*4)%gmP().len;
  S.g.forEach((c,i)=>{const r=this.rad(c.t)*H;const x=c.x*W,y=c.y*H;const ang=this.dir(S,i)*pos/c.t*Math.PI*2;const per=i===0?16:c.t;const hit=Math.floor(pos)%per===0&&(pos%1)<.35;const lit=hit?1:0;
   this.gear(g,x,y,r,c.t,ang,D,lit,i===S.sel);g.strokeStyle=lit?GP.red:GP.mid;g.lineWidth=D*1.2;L(g,x,y-r*1.02,x,y-r*1.25);g.fillStyle=lit?GP.red:GP.ink;Ci(g,x,y-r*1.27,D*2.2,1);
   gpT(g,(i===0?16:c.t)+'t',x,y-r*.2,H*.03,GP.mid,'center');gmHit('gear',x-r,y-r,r*2,r*2,{i});const cy=y+r*.36;const cw2=Math.max(r*.9,W*.05);g.fillStyle=GP.bg;g.strokeStyle=GP.ink;g.lineWidth=D;rr(g,x-cw2/2,cy-H*.022,cw2,H*.04,D*3,1);rr(g,x-cw2/2,cy-H*.022,cw2,H*.04,D*3);gpT(g,gpLaneName(c.d),x,cy+H*.008,H*.022,GP.ink,'center');
   gmHit('chip',x-cw2/2,cy-H*.022,cw2,H*.04,{i});});
  gpT(g,'driver 16t = 1 bar',W*.02,H*.97,H*.03,GP.mid);const ratios=S.g.slice(1).map(c=>'16:'+c.t).join('  ');gpT(g,ratios,W*.98,H*.97,H*.03,GP.mid,'right');},
 down(x,y,q,S,W,H){if(q&&q.k==='chip'){gmSnap();S.g[q.i].d=(S.g[q.i].d+1)%4;this.write(S);gmPlay(gmLanes()[S.g[q.i].d],.85);return;}
  if(q&&q.k==='gear'){const i=q.i;GM.dr={i,lp:setTimeout(()=>{if(i>0){gmSnap();const kill=new Set([i]);let ch=true;while(ch){ch=false;S.g.forEach((c,k)=>{if(!kill.has(k)&&kill.has(c.p)){kill.add(k);ch=true;}});}const map=[];const keep=S.g.filter((c,k)=>{if(kill.has(k))return false;map[k]=map.length;return true;});S.g=keep.map(c=>Object.assign({},c,{p:c.p<0?-1:map[c.p]??0}));S.sel=0;this.write(S);}if(GM.dr)GM.dr.done=1;},520)};return;}
  if(S.g.length>=9)return;const a=S.g[S.sel];const ang=Math.atan2(y/H-a.y,(x/W-a.x)/S.asp);gmSnap();S.g.push({x:0,y:0,t:this.TE[Math.floor(Math.random()*5)],d:(a.d+1)%4,p:S.sel,a:ang});S.sel=S.g.length-1;this.write(S);},
 up(S){const d=GM.dr;if(!d||d.i==null)return;clearTimeout(d.lp);if(d.done)return;const c=S.g[d.i];if(!c)return;if(S.sel===d.i&&d.i>0){gmSnap();const k=this.TE.indexOf(c.t);c.t=this.TE[(k+1)%this.TE.length];this.write(S);}S.sel=d.i;},
 dice(S){gmSnap();S.g=[{x:.15,y:.55,t:16,d:0,p:-1}];const n=2+Math.floor(Math.random()*4);for(let i=1;i<=n;i++){const p=Math.floor(Math.random()*i);S.g.push({t:this.TE[Math.floor(Math.random()*this.TE.length)],d:1+Math.floor(Math.random()*3),p,a:(Math.random()-.5)*1.6});}S.sel=0;this.write(S);}});

/* 14. chord flow: one note opens into a chord, every voice slides to the next chord on its own line */
GMS.push({id:'flow',n:'화음 가지',k:'화성',how:'마디마다 세로 줄이 하나씩 있습니다. 줄을 위아래로 끌면 그 마디 화음의 뿌리가 바뀝니다. 아래 이름표를 누르면 3화음, 7화음, sus4가 돌아갑니다. 성부는 가장 가까운 음으로 이어지고, 그 이음새가 그대로 패턴에 적힙니다.',
 init(S){S.c=[{deg:0,q:0},{deg:5,q:0},{deg:3,q:1},{deg:4,q:0}];S.V=this.voice(S);},
 voice(S){let prev=null;return S.c.map(c=>{let tones=chordOf(c.deg,c.q===2?2:c.q,App.oct-1);if(c.q===2)tones=[tones[0],tones[0]+5,tones[0]+7];if(!prev){prev=tones;return tones;}
  const out=tones.map(t=>{let best=t,bd=99;for(let o=-24;o<=24;o+=12){const v=t+o;const d=Math.min(...prev.map(p=>Math.abs(p-v)));if(d<bd){bd=d;best=v;}}return best;}).sort((a,b)=>a-b);prev=out;return out;});},
 write(S,silent){const V=this.voice(S);S.V=V;const p=gmP();p.len=Math.min(64,S.c.length*16);for(let i=0;i<64;i++)p.st[i]={n:[],a:0,s:0};V.forEach((v,i)=>{const st=p.st[i*16];st.n=v.slice();st.l=16;st.v=.72;});gmRun();},
 draw(g,W,H,S,D){gpBg(g,W,H,D);const V=S.V||this.voice(S);const n=S.c.length;const x0=W*.1,x1=W*.96,cw=(x1-x0)/n;let lo=127,hi=0;V.forEach(v=>v.forEach(t=>{lo=Math.min(lo,t);hi=Math.max(hi,t);}));lo-=3;hi+=3;const Y=t=>H*.12+(1-(t-lo)/(hi-lo))*H*.66;
  const sf=gpSF();const cur=sf>=0?Math.floor(sf/16):-1;const root=V[0][0];
  const maxv=Math.max(...V.map(v=>v.length));for(let k=0;k<maxv;k++){g.strokeStyle=GP.ink;g.lineWidth=D*(k===0?2.4:1.6);g.beginPath();g.moveTo(W*.02,Y(root));g.lineTo(x0-cw*.15,Y(root));
   let px=x0-cw*.15,py=Y(root);V.forEach((v,i)=>{const t=v[Math.min(k,v.length-1)];const cx=x0+cw*(i+.5),cy=Y(t);g.bezierCurveTo(px+cw*.35,py,cx-cw*.35,cy,cx-cw*.2,cy);g.lineTo(cx+cw*.2,cy);px=cx+cw*.2;py=cy;});
   g.bezierCurveTo(px+cw*.3,py,x1-cw*.2,Y(V[n-1][0]),x1,Y(V[n-1][0]));g.stroke();}
  V.forEach((v,i)=>{const cx=x0+cw*(i+.5);g.strokeStyle=i===cur?GP.red:GP.faint;g.lineWidth=D;L(g,cx,H*.08,cx,H*.82);v.forEach(t=>{g.fillStyle=i===cur?GP.red:GP.ink;Ci(g,cx,Y(t),D*4,1);gpT(g,nn(t),cx+D*7,Y(t)-D*4,H*.026,GP.mid);});
   const c=S.c[i];const lab=roman(c.deg)+(c.q===1?'7':c.q===2?'sus4':'');g.strokeStyle=GP.ink;g.lineWidth=D*1.2;rr(g,cx-cw*.4,H*.86,cw*.8,H*.1,D*3);gpT(g,lab,cx,H*.925,H*.042,i===cur?GP.red:GP.ink,'center');gpT(g,degName(c.deg),cx,H*.955,H*.024,GP.mid,'center');
   gmHit('col',cx-cw*.5,H*.05,cw,H*.78,{i});gmHit('q',cx-cw*.4,H*.86,cw*.8,H*.1,{i});});
  g.fillStyle=GP.ink;Ci(g,W*.02,Y(root),D*5,1);gpT(g,'one note',W*.02,Y(root)+H*.06,H*.026,GP.mid);},
 down(x,y,q,S,W,H){if(!q)return;if(q.k==='q'){gmSnap();S.c[q.i].q=(S.c[q.i].q+1)%3;this.write(S);this.aud(S,q.i);return;}if(q.k==='col'){GM.dr={i:q.i,y0:y,d0:S.c[q.i].deg};}},
 move(x,y,S,W,H){const d=GM.dr;if(!d||d.i==null)return;const nd=Math.max(-3,Math.min(10,d.d0+Math.round((d.y0-y)/(H*.07))));if(nd!==S.c[d.i].deg){S.c[d.i].deg=nd;this.write(S);this.aud(S,d.i);}},
 up(S){if(GM.dr&&GM.dr.i!=null){gmSnap();this.write(S);}},
 aud(S,i){const v=(S.V||this.voice(S))[i];v.forEach(n=>gmPlay(n,.6,.4));},
 clear(S){S.c=S.c.map(()=>({deg:0,q:0}));},
 dice(S){gmSnap();const P=[[0,5,3,4],[0,4,5,3],[5,3,0,4],[0,3,4,4],[1,4,0,0],[0,5,1,4],[3,4,2,5]];const pr=P[Math.floor(Math.random()*P.length)];S.c=pr.map(d=>({deg:d,q:Math.random()<.25?1:0}));this.write(S);}});

/* 15. polyrhythm wheels: polygons turn once per bar, each vertex crossing the top is a hit */
GMS.push({id:'poly',n:'폴리리듬 바퀴',k:'리듬',how:'바퀴마다 다각형이 한 마디에 한 바퀴 돕니다. 꼭짓점이 맨 위를 지날 때 소리가 납니다. 가운데 숫자를 누르면 꼭짓점 수가 바뀌고, 꼭짓점을 누르면 켜고 끕니다. 아래 칩은 소리 종류입니다.',
 init(S){S.r=[{n:3,d:0,off:[]},{n:4,d:2,off:[]},{n:5,d:1,off:[1,3]}];},
 write(S){const L=gmLanes();const len=gmP().len;const h=[];for(let bar=0;bar<len;bar+=16)S.r.forEach(r=>{for(let k=0;k<r.n;k++){if(r.off.includes(k))continue;h.push({s:bar+Math.round(k*16/r.n),n:L[r.d],v:k===0?1:.8});}});gpWrite(L,h);},
 draw(g,W,H,S,D){gpBg(g,W,H,D);const sf=gpSF();const ph=sf>=0?(sf%16)/16:((performance.now()/1000/qn()/4)%1);const n=S.r.length;const cw=W/n;const R=Math.min(cw*.36,H*.33);
  S.r.forEach((r,i)=>{const cx=cw*(i+.5),cy=H*.45;g.strokeStyle=GP.faint;g.lineWidth=D;Ci(g,cx,cy,R);g.strokeStyle=GP.mid;L(g,cx,cy-R*1.15,cx,cy-R*.9);
   const pts=[];for(let k=0;k<r.n;k++){const a=-Math.PI/2+(k/r.n-ph)*Math.PI*2;pts.push([cx+Math.cos(a)*R,cy+Math.sin(a)*R]);}
   g.strokeStyle=GP.ink;g.lineWidth=D*1.4;g.beginPath();pts.forEach(([x,y],k)=>k?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.stroke();
   pts.forEach(([x,y],k)=>{const on=!r.off.includes(k);const kph=((k/r.n-ph)%1+1)%1;const top=kph<.03||kph>.985;if(top&&on)gpFlash(S,'r'+i);g.fillStyle=on?(top?GP.red:GP.ink):GP.bg;g.strokeStyle=GP.ink;g.lineWidth=D*1.3;Ci(g,x,y,D*6,1);Ci(g,x,y,D*6);gmHit('v',x-D*12,y-D*12,D*24,D*24,{i,vk:k});});
   const lit=gpLit(S,'r'+i,.25);g.fillStyle=lit>0?GP.red:GP.ink;g.font=FONTM(H*.16);g.textAlign='center';g.fillText(r.n,cx,cy+H*.055);g.textAlign='left';gmHit('n',cx-R*.4,cy-R*.4,R*.8,R*.8,{i});
   const by=H*.86;g.strokeStyle=GP.ink;rr(g,cx-cw*.2,by,cw*.4,H*.09,D*3);gpT(g,gpLaneName(r.d),cx,by+H*.062,H*.032,GP.ink,'center');gmHit('lane',cx-cw*.2,by,cw*.4,H*.09,{i});});
  gpT(g,S.r.map(r=>r.n).join(' : '),W*.02,H*.08,H*.05,GP.ink);gpT(g,'polyrhythm',W*.98,H*.08,H*.03,GP.mid,'right');},
 down(x,y,q,S){if(!q)return;gmSnap();if(q.k==='n'){const r=S.r[q.i];r.n=r.n>=9?2:r.n+1;r.off=r.off.filter(k=>k<r.n);}else if(q.k==='v'){const r=S.r[q.i];const k=q.vk;r.off=r.off.includes(k)?r.off.filter(z=>z!==k):[...r.off,k];}else if(q.k==='lane'){S.r[q.i].d=(S.r[q.i].d+1)%4;gmPlay(gmLanes()[S.r[q.i].d],.85);}this.write(S);},
 dice(S){gmSnap();const N=[[3,4],[3,4,5],[2,3],[4,5],[3,5,7],[4,6]][Math.floor(Math.random()*6)];S.r=N.map((n,i)=>({n,d:[0,2,1][i]??3,off:Math.random()<.4?[1]:[]}));this.write(S);}});
/* 16. gap field: listens to another machine's pattern and fills its gaps with small sounds */
GMS.push({id:'field',n:'빈틈 채우기',k:'멜로디',how:'위 칸에서 들을 머신을 고르면 그 머신의 패턴이 검은 막대로 보입니다. 비어 있는 칸마다 작은 소리가 뿌려집니다. 밀도 막대를 좌우로 끌고, 재료 칩을 눌러 소리 성격을 바꿉니다. 씨앗을 누르면 다시 뿌립니다.',
 FAM:[['gravel',4,7,.35],['dew string',2,4,.6],['wood knock',-2,1,.5],['leaf rustle',3,9,.3]],
 init(S){S.src=(App.sel+App.rack.length-1)%App.rack.length;S.den=.45;S.fam=[1,0,1,0];S.seed=1;this.write(S,true);},
 gaps(S){const sm=App.rack[S.src];const len=gmP().len;const g=[];if(!sm)return g;const sp=sm.pats[sm.cur];for(let s=0;s<len;s++){const st=sp.st[s%sp.len];const busy=st.n.length>0||(s>0&&(()=>{for(let b=1;b<4;b++){const q=sp.st[(s-b+sp.len)%sp.len];if(q.n.length&&(q.l||1)>b)return true;}return false;})());if(!busy)g.push(s);}return g;},
 write(S,dry){const p=gmP();const r=rng0(S.seed*7919+11);const fams=this.FAM.filter((f,i)=>S.fam[i]);if(!fams.length)return;const G=this.gaps(S);if(!dry)for(let s=0;s<p.len;s++)p.st[s]={n:[],a:0,s:0};S.fill=[];
  G.forEach(s=>{if(r()>S.den)return;const f=fams[Math.floor(r()*fams.length)];const deg=f[1]+Math.floor(r()*(f[2]-f[1]+1));const n=scaleNote(deg,App.oct*12);const v=Math.round((.25+r()*f[3])*100)/100;if(!dry){const st=p.st[s];st.n=[n];st.v=v;st.l=f[0]==='dew string'?2:1;}S.fill.push({s,f:f[0],v,n});});if(!dry)gmRun();},
 draw(g,W,H,S,D){gpBg(g,W,H,D);const len=gmP().len;const x0=W*.04,x1=W*.96,cw=(x1-x0)/len;const sm=App.rack[S.src];const sp=sm?sm.pats[sm.cur]:null;const sf=gpSF();
  const by=H*.24,bh=H*.18;g.strokeStyle=GP.ink;g.lineWidth=D;g.strokeRect(x0,by,x1-x0,bh);if(sp)for(let s=0;s<len;s++){const st=sp.st[s%sp.len];if(st.n.length){g.fillStyle=GP.ink;g.fillRect(x0+s*cw+1,by+bh*.15,Math.max(D*2,cw*(st.l||1)-2),bh*.7);}}
  const fy=H*.47,fh=H*.2;g.strokeRect(x0,fy,x1-x0,fh);(S.fill||[]).forEach(o=>{const x=x0+o.s*cw;const yy=fy+fh*(1-o.v);const on=sf>=0&&Math.floor(sf)===o.s;g.fillStyle=on?GP.red:GP.bg;g.strokeStyle=GP.red;g.lineWidth=D*1.2;g.fillRect(x+cw*.15,yy-cw*.3,cw*.7,cw*.6);g.strokeRect(x+cw*.15,yy-cw*.3,cw*.7,cw*.6);
   if(on)gpT(g,o.f+' '+o.v.toFixed(2),x,yy-cw*.5,H*.03,GP.red);});
  if(sf>=0){g.strokeStyle=GP.red;g.lineWidth=D*1.5;L(g,x0+sf*cw,by-H*.02,x0+sf*cw,fy+fh+H*.02);}
  for(let b=0;b<=len;b+=4){g.fillStyle=b%16?GP.mid:GP.ink;g.fillRect(x0+b*cw,fy+fh,1,H*.015);}
  /* source chips */const n=App.rack.length;const sw=(x1-x0)/n;App.rack.forEach((m,i)=>{const x=x0+i*sw;const on=i===S.src;g.fillStyle=on?GP.ink:GP.bg;g.strokeStyle=GP.ink;g.lineWidth=D;rr(g,x+2,H*.12,sw-4,H*.08,D*3,1);rr(g,x+2,H*.12,sw-4,H*.08,D*3);gpT(g,(i+1)+' '+(m?m.model.code:''),x+sw/2,H*.172,H*.028,on?GP.bg:(i===App.sel?GP.mid:GP.ink),'center');if(i!==App.sel)gmHit('src',x,H*.12,sw,H*.08,{i});});
  gpT(g,'listening · '+(sm?sm.model.code:''),x0,H*.225,H*.026,GP.mid);gpT(g,'filled gaps',x0,fy-H*.01,H*.026,GP.mid);
  const dy=H*.75,dw=W*.34;g.strokeStyle=GP.ink;L(g,x0,dy+H*.04,x0+dw,dy+H*.04);g.fillStyle=GP.red;Ci(g,x0+dw*S.den,dy+H*.04,D*7,1);gpT(g,'density '+S.den.toFixed(2),x0,dy,H*.03,GP.ink);gmHit('den',x0-D*10,dy,dw+D*20,H*.09);
  this.FAM.forEach((f,i)=>{const x=W*.42+i*W*.115;g.fillStyle=S.fam[i]?GP.ink:GP.bg;rr(g,x,dy,W*.105,H*.09,D*3,1);g.strokeStyle=GP.ink;rr(g,x,dy,W*.105,H*.09,D*3);gpT(g,f[0],x+W*.0525,dy+H*.058,H*.025,S.fam[i]?GP.bg:GP.ink,'center');gmHit('fam',x,dy,W*.105,H*.09,{i});});
  const sx=W*.88;g.strokeStyle=GP.red;rr(g,sx,dy,W*.08,H*.09,D*3);gpT(g,'seed '+S.seed,sx+W*.04,dy+H*.058,H*.026,GP.red,'center');gmHit('seed',sx,dy,W*.08,H*.09);},
 down(x,y,q,S,W,H){if(!q)return;if(q.k==='src'){gmSnap();S.src=q.i;this.write(S);}else if(q.k==='fam'){gmSnap();S.fam[q.i]=S.fam[q.i]?0:1;this.write(S);}else if(q.k==='seed'){gmSnap();S.seed++;this.write(S);}else if(q.k==='den'){GM.dr={den:1,x0:W*.04,w:W*.34};this.move(x,y,S,W,H);}},
 move(x,y,S,W,H){const d=GM.dr;if(!d||!d.den)return;S.den=Math.max(0,Math.min(1,(x-d.x0)/d.w));},
 up(S){if(GM.dr&&GM.dr.den){gmSnap();this.write(S);}},
 dice(S){gmSnap();S.den=.3+Math.random()*.6;S.fam=this.FAM.map(()=>Math.random()<.5?1:0);if(!S.fam.some(Boolean))S.fam[1]=1;S.seed=1+Math.floor(Math.random()*99);this.write(S);}});
function rng0(s){s=Math.max(1,Math.floor(s))%2147483647;return()=>{s=(s*16807)%2147483647;return s/2147483647;};}
