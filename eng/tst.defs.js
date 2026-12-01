/* ---- tape synths: string (tst) ---- */
(()=>{dedSP('tst',{stn:['tension',0,1,.4],sdc:['decay',0,1,.2],sdt:['detune',0,1,0],sim:['impulse',0,1,.6]});EK.tst=['stn','sdc','sdt','sim',...TP_EK];
 tpModel('string','tst',{stn:.4,sdc:.2,sdt:0,sim:.6,a:.001,d:1,s:1,r:.6},[['string',['stn','sdc','sdt','sim']]],
  [['nylon',{stn:.55,sim:.3}],['steel',{stn:.2,sim:.9}],['koto',{stn:.3,sdt:.25,sim:.8}],['harp',{stn:.35,sim:.5,r:1.5}],['bowed',{sdc:.9,stn:.3,a:.1}],['octave string',{sdt:1}]],
  '고리 손실·필터 수치, 들뜸 길이 범위와 정규화, 음별 무작위 폭은 근사',['stn','sdt']);})();
