/* ---------- 선으로 그리는 도구: 성부 잇기, 폴리리듬, 빈틈 채우기 ---------- */
const GP={bg:'#eeede8',ink:'#161616',red:'#e2402a',mid:'#9a978f',faint:'#d9d7d0'};
function gpBg(g,W,H,D){g.fillStyle=GP.bg;g.fillRect(0,0,W,H);g.fillStyle=GP.faint;const s=Math.max(14,W/48);for(let x=s;x<W;x+=s)for(let y=s;y<H;y+=s)g.fillRect(x,y,D,D);}
function gpT(g,s,x,y,px,col,al){px=Math.max(px,(UI.dpr||1)*9);g.font=FONTM(px);g.fillStyle=col||GP.ink;g.textAlign=al||'left';g.fillText(String(s).toUpperCase(),x,y);g.textAlign='left';}
function gpTn(g,s,x,y,px,col,al){px=Math.max(px,(UI.dpr||1)*9);g.font=FONTM(px);g.fillStyle=col||GP.ink;g.textAlign=al||'left';g.fillText(String(s),x,y);g.textAlign='left';}
function gpSF(){return isRunning()&&gmM().seqOn?gmSF():-1;}
function gpLaneName(i){return isDrum(gmM())?['kick','snare','hat','clap'][i]:['low 1','low 5','3rd','5th'][i];}
/* clear the lanes this game owns and write a list of hits {s,n,v,l} */
function gpWrite(lanes,hits){const p=gmP();for(let s=0;s<p.len;s++)p.st[s].n=p.st[s].n.filter(n=>!lanes.includes(n));hits.forEach(h=>{if(h.s<0||h.s>=p.len)return;const st=p.st[h.s];if(!st.n.includes(h.n))st.n.push(h.n);if(h.v!=null)st.v=h.v;if(h.l)st.l=h.l;});gmRun();}
function gpHitDist(x,y,list,r){let b=null,bd=r;list.forEach((o,i)=>{const d=Math.hypot(o.x-x,o.y-y);if(d<bd){bd=d;b=i;}});return b;}
function gpFlash(S,key){(S.fl||(S.fl={}))[key]=performance.now()/1000;}
function gpLit(S,key,dur){return S.fl&&S.fl[key]!=null?Math.max(0,1-(performance.now()/1000-S.fl[key])/(dur||.3)):0;}

/* 14. chord flow: one note opens into a chord, every voice slides to the next chord on its own line */
GMS.push({id:'flow',n:'성부 잇기',k:'화성',how:'마디마다 세로 줄 하나가 그 마디 화음의 뿌리음입니다. 줄을 위아래로 끌어 화음을 바꾸고, 아래 이름표를 누르면 3화음, 7화음, sus4가 돌아갑니다. 각 성부는 다음 화음의 가장 가까운 음으로 이어지고(보이스 리딩), 그 선이 그대로 패턴에 적힙니다.',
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
GMS.push({id:'poly',n:'폴리리듬',k:'리듬',how:'바퀴마다 다각형이 한 마디에 한 바퀴 돕니다. 꼭짓점이 맨 위를 지날 때 소리가 납니다. 가운데 숫자를 누르면 꼭짓점 수가 바뀌고, 꼭짓점을 누르면 켜고 끕니다. 아래 칩은 소리 종류입니다.',
 init(S){S.r=[{n:3,d:0,off:[]},{n:4,d:2,off:[]},{n:5,d:1,off:[1,3]}];},
 write(S){const L=gmLanes();const len=gmP().len;const h=[];for(let bar=0;bar<len;bar+=16)S.r.forEach(r=>{for(let k=0;k<r.n;k++){if(r.off.includes(k))continue;h.push({s:bar+Math.round(k*16/r.n),n:L[r.d],v:k===0?1:.8});}});gpWrite(L,h);},
 draw(g,W,H,S,D){gpBg(g,W,H,D);const sf=gpSF();const ph=sf>=0?(sf%16)/16:((performance.now()/1000/qn()/4)%1);const n=S.r.length;const cw=W/n;const R=Math.min(cw*.36,H*.33);
  S.r.forEach((r,i)=>{const cx=cw*(i+.5),cy=H*.45;g.strokeStyle=GP.faint;g.lineWidth=D;Ci(g,cx,cy,R);g.strokeStyle=GP.mid;L(g,cx,cy-R*1.15,cx,cy-R*.9);
   const pts=[];for(let k=0;k<r.n;k++){const a=-Math.PI/2+(k/r.n-ph)*Math.PI*2;pts.push([cx+Math.cos(a)*R,cy+Math.sin(a)*R]);}
   g.strokeStyle=GP.ink;g.lineWidth=D*1.4;g.beginPath();pts.forEach(([x,y],k)=>k?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.stroke();
   pts.forEach(([x,y],k)=>{const on=!r.off.includes(k);const kph=((k/r.n-ph)%1+1)%1;const top=kph<.03||kph>.985;if(top&&on)gpFlash(S,'r'+i);g.fillStyle=on?(top?GP.red:GP.ink):GP.bg;g.strokeStyle=GP.ink;g.lineWidth=D*1.3;Ci(g,x,y,D*6,1);Ci(g,x,y,D*6);gmHit('v',x-D*12,y-D*12,D*24,D*24,{i,vk:k});});
   const lit=gpLit(S,'r'+i,.25);g.fillStyle=lit>0?GP.red:GP.ink;g.font=FONTM(H*.16);g.textAlign='center';g.fillText(r.n,cx,cy+H*.055);g.textAlign='left';gmHit('n',cx-R*.4,cy-R*.4,R*.8,R*.8,{i});
   const by=H*.86;g.strokeStyle=GP.ink;rr(g,cx-cw*.2,by,cw*.4,H*.09,D*3);gpT(g,gpLaneName(r.d),cx,by+H*.062,H*.032,GP.ink,'center');gmHit('lane',cx-cw*.2,by,cw*.4,H*.09,{i});});
  gpT(g,S.r.map(r=>r.n).join(' : '),W*.98,H*.17,H*.05,GP.ink,'right');gpT(g,'polyrhythm',W*.98,H*.08,H*.03,GP.mid,'right');},
 down(x,y,q,S){if(!q)return;gmSnap();if(q.k==='n'){const r=S.r[q.i];r.n=r.n>=9?2:r.n+1;r.off=r.off.filter(k=>k<r.n);}else if(q.k==='v'){const r=S.r[q.i];const k=q.vk;r.off=r.off.includes(k)?r.off.filter(z=>z!==k):[...r.off,k];}else if(q.k==='lane'){S.r[q.i].d=(S.r[q.i].d+1)%4;gmPlay(gmLanes()[S.r[q.i].d],.85);}this.write(S);},
 dice(S){gmSnap();const N=[[3,4],[3,4,5],[2,3],[4,5],[3,5,7],[4,6]][Math.floor(Math.random()*6)];S.r=N.map((n,i)=>({n,d:[0,2,1][i]??3,off:Math.random()<.4?[1]:[]}));this.write(S);}});
/* 16. gap field: listens to another machine's pattern and fills its gaps with small sounds */
GMS.push({id:'field',n:'빈틈 채우기',k:'리듬',how:'위 칸에서 들을 머신을 고르면 그 머신의 패턴이 검은 막대로 보입니다. 비어 있는 칸마다 작은 소리가 뿌려집니다. 밀도 막대를 좌우로 끌고, 재료 칩을 눌러 소리 성격을 바꿉니다. 씨앗을 누르면 다시 뿌립니다.',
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
/* 도구 순서: 리듬 셋, 화성 둘 */
{const O=['web','poly','field','hive','flow'];GMS.sort((a,b)=>O.indexOf(a.id)-O.indexOf(b.id));}
