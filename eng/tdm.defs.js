/* ---- tape synths: dimension (tdm) ---- */
(()=>{dedSP('tdm',{mwf:['waveform',0,1,.5],mmo:['modulation',0,1,.3],mwd:['spread',0,1,.8],mch:['ensemble',0,1,.5]});EK.tdm=['mwf','mmo','cut','res','mwd','mch','fe',...TP_EK];
 tpModel('dimension','tdm',{mwf:.5,mmo:.3,cut:2600,res:.2,mwd:.8,mch:.5,fe:.3,a:.03,d:.5,s:.7,r:.8},[['dimension',['mwf','mmo','cut','res']],['stereo',['mwd','mch','fe','lr']]],
  [['stereo poly',{}],['wide brass',{a:.05,fe:.5,cut:900}],['square lead',{mwf:.75,mode:2,gl:.05,mch:.2}],['sine pad',{mwf:0,mmo:.6,a:.8,r:2,mch:.8}],['pwm',{mwf:.9,mmo:.7}],
   ['mono bass',{mode:1,mwd:0,mch:0,cut:500,res:.4,fe:.6,d:.3,s:.4,r:.1}]],
  'OP-1 field 설명서는 노브 이름만 공개. 좌우 발진기 쌍 구조, LFO·디튠 수치, 앙상블 지연·속도는 근사',['mwf','cut']);})();
