/* ---- tape synths: dsynth (tds) ---- */
(()=>{dedSP('tds',{sw1:['waveform 1',0,1,.5],sw2:['waveform 2',0,1,.75],sen:['envelope',-1,1,.4],sxf:['env crossfader',-1,1,0],sfr:['frequency',-24,24,.1],sem:['envelope mod',-1,1,0],sxm:['cross mod',0,1,0]});
 EK.tds=['sw1','sw2','sen','cut','sxf','sfr','sem','sxm','res',...TP_EK];
 tpModel('dsynth','tds',{sw1:.5,sw2:.75,sen:.4,cut:1600,sxf:0,sfr:.1,sem:0,sxm:0,res:.35,a:.005,d:.5,s:.6,r:.3},[['dsynth',['sw1','sw2','sen','cut']],['shift',['sxf','sfr','sem','sxm']],['filter / lfo',['res','lr','ls','tune']]],
  [['classic bass',{mode:1,cut:500,sen:.6,d:.25,s:.3,sfr:-12,r:.1}],['sync lead',{sxm:.8,sem:.4,sfr:5,cut:4000,mode:2,gl:.04}],['brass',{a:.06,sen:.5,cut:900,sw1:.5,sw2:.5,sfr:.12}],
   ['soft keys',{d:.8,s:.3,cut:2000,sen:.2,sw1:.25,sw2:.35}],['fm bell',{sw1:0,sw2:0,sxm:.45,sfr:19,cut:9000,sen:0,d:1.2,s:0,r:1}],['crossfade pad',{sxf:1,a:.5,r:1.5,sw1:.5,sw2:.9,sfr:12}]],
  'OP-1 설명서는 노브 이름만 공개. 노브 기능 해석, 크로스 변조(FM 다음 싱크·링), 깊이 범위는 근사',['sw2','cut']);})();
