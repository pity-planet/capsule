/* ---- tape synths: phase (tph) ---- */
(()=>{dedSP('tph',{pps:['phase shift',0,1,.3],pda:['distortion amount',0,1,.3],ppf:['phase filter',0,1,.2],ppt:['phase tilt',0,1,0]});EK.tph=['pps','pda','ppf','ppt',...TP_EK];
 tpModel('phase','tph',{pps:.3,pda:.3,ppf:.2,ppt:0,a:.005,d:.5,s:.6,r:.4},[['phase',['pps','pda','ppf','ppt']]],
  [['pure sine',{pps:0,pda:0,ppf:0}],['cz brass',{pps:.5,pda:.4,a:.05}],['reso',{ppf:.8,pda:.6,pps:.2}],['pulse burst',{pps:.9,pda:.1}],['tilted',{ppt:.5,pps:.2}],
   ['bass',{pps:.6,pda:.7,mode:1,d:.3,s:.5,r:.1}]],
  '위상 왜곡 함수의 정확한 꼴, tilt 범위, 음량 보상은 청취 분석에 맞춘 근사',['pps','pda']);})();
