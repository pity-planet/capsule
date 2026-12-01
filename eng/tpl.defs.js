/* ---- tape synths: pulse (tpl) ---- */
(()=>{dedSP('tpl',{pfl:['filter',0,1,.6],pam:['amplitude',0,1,.5],p2p:['second pulse',0,1,.3],pmo:['modulation',-1,1,0]});EK.tpl=['pfl','pam','p2p','pmo',...TP_EK];
 tpModel('pulse','tpl',{pfl:.6,pam:.5,p2p:.3,pmo:0,a:.005,d:.5,s:.7,r:.3},[['pulse',['pfl','pam','p2p','pmo']]],
  [['pwm strings',{pmo:-.3,a:.4,r:1.2,pam:.8}],['hollow bass',{mode:1,p2p:.5,pfl:.4,pam:.4,r:.1}],['pluck',{pam:.1,pfl:.7,d:.5,s:0}],['octave saw',{p2p:1}],
   ['am texture',{pmo:.8,pam:.7}],['tremolo keys',{pmo:.35,p2p:.2}]],
  '고정 감쇠 시간, 필터 범위, LFO 속도 범위와 모양은 근사',['p2p','pfl']);})();
