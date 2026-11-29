/* ---- 전기 피아노 (ep2): Rhodes Mark I/II, Wurlitzer 200A. 노브는 0–1(보이싱 조정 나사·해머 팁 같은 정비 항목), 앰프 노브는 실기 이름 ---- */
(()=>{dedSP('ep2',{em:['model',0,2,0,'sel',['rhodes mk i','rhodes mk ii','wurli 200a']],hard:['hammer tip',0,1,.5],bell:['bell / strike',0,1,.4],bark:['pickup gap',0,1,.45],
  voic:['voicing',0,1,.5],dec:['sustain',.3,2,1],r:['damper',.04,1,.18,'exp'],tone:['treble',800,16000,8000,'exp'],drv:['preamp drive',0,1,.2],
  trm:['tremolo depth',0,1,0],trr:['tremolo rate',.5,9,4,'exp'],tune:['tune',-24,24,0,'int']});
 EK.ep2=['em','hard','bell','bark','voic','dec','r','tone','drv','trm','trr'];
 const PG=[['hammer',['hard','bell','bark','voic']],['amp',['tone','drv','trm','trr']],['keys',['dec','r','em','vol']]];
 const rh=dedModel('rhodes','ep2',{em:0,hard:.5,bell:.4,bark:.45,voic:.5,dec:1,r:.18,tone:7000,drv:.2,trm:0,trr:4,vol:.8},PG,
  [['stage 73',{}],['suitcase tremolo',{trm:.6,trr:4.5}],['bell tines',{bell:.8,hard:.75,voic:.35}],['barky rock',{bark:.85,voic:.75,drv:.6,hard:.65}],
   ['mellow ballad',{bark:.25,bell:.2,hard:.25,tone:3200,voic:.3}],['mk ii bright',{em:1,hard:.8,bell:.6,tone:9000}],['soft centered',{voic:.95,bark:.4,bell:.25,hard:.3}]],
  '모드 비율·감쇠 곡선, 픽업 함수 모양(해석식), 앰프는 1극 필터와 포화로 근사');
 const wu=dedModel('wurli','ep2',{em:2,hard:.5,bell:.35,bark:.5,voic:.5,dec:1,r:.12,tone:6000,drv:.3,trm:0,vol:.8},PG,
  [['200a',{}],['vibrato 200a',{trm:.55}],['barky',{bark:.9,voic:.7,drv:.6,hard:.7}],['mellow',{bark:.25,tone:3000,hard:.3,bell:.2}],['supertramp',{bark:.7,drv:.5,bell:.45,trm:.25}],['dark keys',{tone:2200,bark:.4,dec:1.3}]],
  '리드 모드 비율·감쇠 곡선, 정전 픽업 함수 모양(로렌츠 근사), 앰프와 트레몰로 회로는 단순화');
 [rh,wu].forEach(m=>{if(m)m.fx=null;});if(rh){rh.code='MK–I';rh.name='rhodes mark i';}if(wu){wu.code='200A';wu.name='wurlitzer 200a';}
 PANEL.rhodes.sec=[['suitcase',[['k','vol','volume'],['k','tone','treble'],['k','trm','vibrato'],['k','trr','rate'],['k','drv','drive']]],['action',[['k','hard','hammer'],['k','bell','bell'],['k','bark','pickup'],['k','voic','voicing'],['k','dec','sustain'],['w','em','model']]]];
 PANEL.wurli.sec=[['200a',[['k','vol','volume'],['k','trm','vibrato'],['k','tone','tone'],['k','drv','drive']]],['action',[['k','hard','attack'],['k','bark','reed bark'],['k','bell','click'],['k','voic','voicing'],['k','dec','decay']]]];})();
