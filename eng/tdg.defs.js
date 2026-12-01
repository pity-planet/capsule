/* ---- tape synths: digital (tdg) ---- */
(()=>{dedSP('tdg',{dws:['wave shaper',0,1,.35],doc:['octave',-3,3,-1,'int'],ddr:['detune / ring',-1,1,-.2],ddg:['digitalness',0,1,.3]});EK.tdg=['dws','doc','ddr','ddg',...TP_EK];
 tpModel('digital','tdg',{dws:.35,doc:-1,ddr:-.2,ddg:.3,a:.005,d:.4,s:.7,r:.3},[['digital',['dws','doc','ddr','ddg']]],
  [['ring bell',{ddr:.6,doc:1,dws:.2,ddg:.2,d:1,s:0,r:.8}],['ripping lead',{dws:.62,ddg:.55,mode:2,gl:.04}],['sub bass',{doc:-2,ddr:-.05,dws:.15,ddg:.1,mode:1,r:.12}],
   ['noise crush',{dws:.95,ddg:.9}],['soft tri',{dws:0,ddg:.05,doc:-1,ddr:-.02}],['ring octave down',{ddr:.3,doc:-2,dws:.45,ddg:.4}]],
  '파형 구간 경계, 디튠 폭 곡선, digitalness의 구동·비트·표본 줄임·필터 수치와 순서는 근사',['dws','ddg']);})();
