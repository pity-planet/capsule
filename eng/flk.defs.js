/* ---- flock (flk): capsule 오리지널 악기. 엔진은 eng/flk.js, 전용 화면은 flock.js ---- */
(()=>{dedSP('flk',{coh:['cohesion',0,1,.5],wnd:['wander',0,1,.4],agl:['agility',0,1,.4],sca:['scatter',0,1,.5],
  chd:['chord',0,8,0,'sel',['unison','octave','fifth','minor','major','sus4','cluster','maj7','stack']],per:['perch',0,1,.6],spr:['spread',0,1,.7],flp:['flap',0,1,.3],fth:['feather',0,1,.35],ton:['tone',0,1,.6]});
 EK.flk=['coh','wnd','agl','sca','chd','per','spr','flp','fth','ton',...TP_EK];
 const m=mm('flock','FLK–1','flock','capsule originals','flk',{coh:.5,wnd:.4,agl:.4,sca:.5,chd:0,per:.6,spr:.7,flp:.3,fth:.35,ton:.6,a:.05,d:1,s:1,r:1.2,vol:.8,gl:.12},
  [['flock',['coh','wnd','agl','sca']],['perch',['chd','per','spr','flp']],['voice',['fth','ton']],TP_ENV,TP_PLAY],{scene:'flock',surf:'flock',orig:1,xy:['coh','wnd'],fx:null});
 MODEL.flock=m;if(!CATS.includes(m.cat))CATS.push(m.cat);
 pre(m,[['starlings',{}],
  ['murmuration',{coh:.25,wnd:.8,agl:.6,sca:.9,chd:0,per:.3,fth:.5,a:.4,r:2}],
  ['swallow chord',{coh:.7,wnd:.25,agl:.25,chd:3,per:1,fth:.3,ton:.55}],
  ['gull unison',{coh:.95,wnd:.15,agl:.15,sca:.3,chd:0,fth:.85,ton:.7,flp:.1}],
  ['dawn chorus',{coh:.4,wnd:.6,agl:.35,chd:8,per:.8,fth:.15,ton:.8,flp:.6,a:.6,r:2.5}],
  ['crow bass',{coh:.85,wnd:.2,agl:.2,sca:.2,chd:1,per:1,fth:.9,ton:.35,a:.01,d:.5,s:.7,r:.3}],
  ['night swarm',{coh:.1,wnd:1,agl:.8,sca:1,chd:6,per:.5,fth:.6,ton:.45,flp:.8,a:1,r:3}]]);})();
