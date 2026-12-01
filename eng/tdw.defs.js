/* ---- tape synths: dr wave (tdw) ---- */
(()=>{dedSP('tdw',{wtl:['wave type & length',0,1,.1],wfl:['filter',0,1,.45],wph:['phase',-1,1,0],wch:['chorus',0,1,.3]});EK.tdw=['wtl','wfl','wph','wch',...TP_EK];
 tpModel('drwave','tdw',{wtl:.1,wfl:.45,wph:0,wch:.3,a:.005,d:.4,s:.7,r:.3},[['dr wave',['wtl','wfl','wph','wch']]],
  [['nes lead',{wtl:.18,wfl:.5,wch:0,mode:2}],['8bit bell',{wtl:.6,wfl:.38,d:.6,s:.1,r:.6}],['crushed bass',{wtl:.5,wfl:.3,mode:1,wch:0,r:.1}],
   ['sync sweep',{wph:.6,wfl:.48}],['thin pulse',{wph:-.5,wtl:0}],['hollow hp',{wfl:.7,wch:.6}]],
  '바퀴 구간, 표본 줄임 곡선, 필터 범위·공진, phase 배율, 코러스 수치는 근사. 표본 줄임이 필터 앞에 온다',['wtl','wfl']);})();
