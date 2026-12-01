/* ---- tape synths: cluster (tcl) ---- */
(()=>{dedSP('tcl',{cwn:['wave number',1,6,5,'int'],cwe:['wave envelope',-1,1,0],csp:['spread',0,1,.45],cun:['unitor',0,1,.3]});EK.tcl=['cwn','cwe','csp','cun','cut','res',...TP_EK];
 tpModel('cluster','tcl',{cwn:5,cwe:0,csp:.45,cun:.3,cut:3800,res:.15,a:.12,d:.4,s:.8,r:1.2},[['cluster',['cwn','cwe','csp','cun']],['filter / lfo',['cut','res','lr','ls']]],
  [['wide pad',{cwn:6,csp:.6,cun:.2,a:.6,r:2}],['supersaw lead',{cwn:6,csp:.35,cun:.4,mode:2,gl:.06,cut:7000,a:.005,r:.3}],['string machine',{cwn:4,csp:.25,cun:.15,cut:2500,cwe:.4,a:.35,r:1.4}],
   ['filter drop',{cwe:-.8,cut:900,res:.4,a:.005,d:.5,s:.6,r:.4}],['slow bloom',{cwe:.9,cut:1500,a:.3,r:2}],['thick bass',{cwn:3,csp:.2,mode:1,cut:700,res:.3,cwe:-.5,a:.003,d:.3,s:.7,r:.15}],
   ['settling detune',{csp:0,cun:.1,cwn:4,a:.01}]],
  'OP-1 설명서는 노브 이름만 공개. 디튠 폭, 떠도는 속도, wave envelope 스윕 깊이·시간, 필터 종류는 청취 분석에 맞춘 근사',['csp','cut']);})();
