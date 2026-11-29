/* ===== piano screen: the inside of the instrument, strings shake with the notes you play ===== */
SCN.piano=c=>{const{g,x,y,w,h,m,t}=c;const P=m.p;const up=m.model.id==='upright',felt=m.model.id==='felt',ep=m.model.id==='cp70';
 g.fillStyle=ep?'#1b1b1b':'#120d09';g.fillRect(x,y,w,h);
 /* case and cast iron plate */const px=x+w*.04,py=y+h*.08,pw=w*.92,ph=h*.72;g.fillStyle=ep?'#2a2a2a':'#2a1a10';rr(g,px-6,py-6,pw+12,ph+12,10,1);g.fillStyle=ep?'#6b6b6b':'#b8923e';rr(g,px,py,pw,ph,8,1);
 g.fillStyle=ep?'#5a5a5a':'#9c7a30';for(let i=0;i<5;i++){Ci(g,px+pw*(.15+i*.18),py+ph*.82,ph*.07,1);}
 /* soundboard grain */g.strokeStyle='rgba(0,0,0,.12)';for(let i=0;i<14;i++)L(g,px+pw*i/14,py,px+pw*(i/14+.08),py+ph);
 /* strings */const N=44;const tun=c.hot('tune')||0;const lit=new Float32Array(N);c.evs.forEach(e=>{const k=Math.round((e.n-21)/88*(N-1));if(k>=0&&k<N)lit[k]=Math.max(lit[k],Math.exp(-e.age*(1.2/(P.dec||1)))*e.v);});
 const det=P.det||1;for(let i=0;i<N;i++){const u=i/(N-1);const sx=px+pw*(.06+u*.88);const top=py+ph*(.06+u*.25);const bot=py+ph*.93;const a=lit[i];const sh=a*w*.004*Math.sin(t*90+i);
  const reps=i<8?1:i<20?2:3;for(let r=0;r<reps;r++){const off=(r-(reps-1)/2)*Math.max(1,w*.0016)*(1+det*.15);g.strokeStyle=a>.02?`rgba(255,${190+a*60},${120+a*80},${.55+a*.45})`:(i<14?'#c48a4a':'#d9d2c4');g.lineWidth=i<14?Math.max(1.5,w*.0028):1;
   g.beginPath();g.moveTo(sx+off,top);g.quadraticCurveTo(sx+off+sh*(r%2?1:-1),(top+bot)/2,sx+off,bot);g.stroke();}
  /* dampers lift for sounding strings */const dy=top-ph*.05-(a>.02?ph*.04:0);g.fillStyle=felt?'#9b8f7a':'#1a1a1a';g.fillRect(sx-w*.006,dy,w*.012,ph*.035);}
 /* hammers row: colour follows the hammer hardness */const hd=P.hard||.5;const hcol=`rgb(${Math.round(240-hd*120)},${Math.round(230-hd*150)},${Math.round(210-hd*170)})`;
 for(let i=0;i<N;i++){const u=i/(N-1);const sx=px+pw*(.06+u*.88);const hy=py+ph*.96;const a=lit[i];g.fillStyle=hcol;rr(g,sx-w*.006,hy-(a>.5?ph*.05:0),w*.012,ph*.05,2,1);}
 c.tag('hard',px+pw*.5,py+ph*.97,'hammer');
 /* lid: opening follows tone */const tn=c.n('tone');g.save();g.translate(px+pw,py);g.rotate(-tn*.25);g.fillStyle='rgba(10,8,6,.85)';g.fillRect(-pw*(.05+tn*.0),-h*.05,pw*.05,h*.02);g.restore();c.tag('tone',px+pw*.98,py+ph*.1,'lid');
 c.tag('dec',px+pw*.3,py+ph*.5,'sustain');c.tag('det',px+pw*.6,py+ph*.4,'unison');c.tag('inh',px+pw*.15,py+ph*.3,'stiffness');c.tag('nz',px+pw*.5,py+ph*.9,'hammer noise');c.tag('r',px+pw*.75,py+ph*.15,'damper');
 /* keyboard strip */const ky=y+h*.86,kh=h*.12;const NK=52;for(let i=0;i<NK;i++){const kx=x+w*.02+i*w*.96/NK;const n=21+[0,2,3,5,7,8,10][i%7]+12*Math.floor(i/7);const on=c.evs.some(e=>e.age<.25&&Math.abs(e.n-n)<1);g.fillStyle=on?'#ff6c30':'#ece8de';g.fillRect(kx+.5,ky,w*.96/NK-1,kh);}
 PTX(g,{ff:'yamaha',uc:1},m.model.code,x+w*.98,y+h*.06,h*.045,'#b8923e','right');};
