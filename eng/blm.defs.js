/* ---- bloom (blm): capsule 오리지널 악기. 엔진은 eng/blm.js, 전용 연주 화면은 garden.js ---- */
(()=>{dedSP('blm',{grw:['grow',0,1,.3],lif:['life',0,1,.6],tlt:['tilt',0,1,.45],bnd:['bend',0,1,.15],shp:['petal',0,1,0],wnd:['wind',0,1,.25],pol:['pollen',0,1,.3],fal:['fall',0,1,.3],sub:['root',0,1,.2],spr:['spread',0,1,.5]});
 EK.blm=['grw','lif','tlt','bnd','shp','wnd','pol','fal','sub','spr',...TP_EK];
 const m=mm('bloom','BLM–1','bloom','capsule originals','blm',{grw:.3,lif:.6,tlt:.45,bnd:.15,shp:0,wnd:.25,pol:.3,fal:.3,sub:.2,spr:.5,a:.01,d:1,s:1,r:.9,vol:.8},
  [['grow',['grw','lif','tlt','bnd']],['air',['shp','wnd','pol','fal']],['root',['sub','spr']],TP_ENV,TP_PLAY],{scene:'bloom',surf:'garden',orig:1,xy:['grw','wnd'],fx:null});
 MODEL.bloom=m;if(!CATS.includes(m.cat))CATS.push(m.cat);
 pre(m,[['first light',{grw:.75,lif:1,tlt:.5,bnd:.05,wnd:.3,pol:.15,a:.3,r:1.6,sub:.15}],
  ['glass seeds',{grw:.05,lif:.35,tlt:.25,bnd:.55,wnd:.1,pol:.45,fal:.15,a:.001,d:1.2,s:0,r:.8,sub:0}],
  ['night garden',{grw:.6,lif:.85,tlt:.7,bnd:.2,shp:.5,wnd:.6,pol:.3,fal:.5,a:.5,r:2,sub:.3}],
  ['dandelion',{grw:.3,lif:.5,tlt:.35,bnd:.1,wnd:.35,pol:.9,fal:.7,r:1.5}],
  ['sun chord',{grw:.15,lif:.4,tlt:.4,bnd:.08,wnd:.2,pol:.2,fal:.2,a:.003,d:.7,s:.3,r:.5,sub:.1}],
  ['moss bass',{grw:.12,lif:.45,tlt:.85,bnd:0,shp:.3,wnd:.05,pol:0,sub:.8,a:.002,d:.6,s:.6,r:.2}],
  ['hollow reed',{grw:.25,lif:.9,tlt:.4,shp:1,wnd:.2,pol:.05,a:.05,r:.6}],
  ['storm',{grw:.4,lif:.8,tlt:.3,bnd:.4,wnd:1,pol:.6,fal:1,r:1.2}]]);})();
