/* ---- tape synths: voltage (tvl) ---- */
(()=>{dedSP('tvl',{vmo:['modulation',0,1,.25],vgn:['ground noise',0,1,.15],vpf:['phase filter',0,1,.55],vdt:['detune',0,1,.3]});EK.tvl=['vmo','vgn','vpf','vdt',...TP_EK];
 tpModel('voltage','tvl',{vmo:.25,vgn:.15,vpf:.55,vdt:.3,a:.005,d:.5,s:.7,r:.35},[['voltage',['vmo','vgn','vpf','vdt']]],
  [['warm cv',{}],['unstable',{vdt:1,vgn:.3}],['hum bass',{vgn:.6,mode:1,vpf:.4,r:.12}],['electric lead',{vmo:.6,vgn:.4,mode:2,gl:.05,vpf:.75}],['dark phase pad',{vpf:.3,a:.6,r:1.5}]],
  'OP-1 설명서는 노브 이름만 공개. 발진기 구성, 험 주파수(50Hz), 포화 곡선, 필터 수치 등 해석 전체가 근사',['vdt','vpf']);})();
