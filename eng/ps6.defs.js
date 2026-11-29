/* ---- Polysix (회로 재현) ---- 엔진은 eng/ps6.js. 노브는 실기처럼 0–10 */
(()=>{
 dedSP('ps6',{oct:['octave',0,2,1,'sel',["16'","8'","4'"]],wav:['waveform',0,2,0,'sel',['saw','pw','pwm']],pw:K10('pw/pwm',5),pws:K10('pwm speed',5),sub:['sub osc',0,2,0,'sel',['off','1 oct','2 oct']],
  mgf:K10('mg freq',5),mgdl:K10('mg delay',0),mgl:K10('mg level',0),mgd:['mg dest',0,2,0,'sel',['vco','vcf','vca']],
  cut:K10('cutoff',5),res:K10('resonance',0),eg:K10('eg int',4),pol:['eg polarity',0,1,0,'sel',['+','-']],kbd:K10('kbd track',3),
  a:K10('attack',0),d:K10('decay',5),s:K10('sustain',5),r:K10('release',3),vca:['vca mode',0,1,0,'sel',['eg','gate']],att:['attenuator',0,10,5,'sel',['-10db','-8db','-6db','-4db','-2db','0db','+2db','+4db','+6db','+8db','+10db']],
  fx:['effects',0,3,1,'sel',['off','chorus','phase','ensemble']],fxs:K10('speed/intensity',5),asg:['key mode',0,1,0,'sel',['poly','unison']],gl:['portamento',0,1.5,0,'pow'],tune:['tune',-.5,.5,0]});
 EK.ps6=['oct','wav','pw','pws','sub','mgf','mgdl','mgl','mgd','cut','res','eg','pol','kbd','a','d','s','r','vca','att','fx','fxs','asg','gl'];
 const m=dedModel('polysix','ps6',{oct:1,wav:0,sub:0,cut:5,res:1,eg:4,kbd:3,a:0,d:5,s:5,r:3,fx:1,fxs:4,vol:.8},
  [['vco',['oct','wav','pw','pws']],['sub',['sub','tune','asg','gl']],['mg',['mgf','mgdl','mgl','mgd']],['vcf',['cut','res','eg','kbd']],['eg',['a','d','s','r']],['vca',['vca','att','pol','vol']],['effects',['fx','fxs',null,null]]],
  [['strings',{oct:1,cut:6,res:0,eg:1,a:4,d:6,s:8,r:5,fx:3,fxs:7}],
   ['pwm pad',{wav:2,pw:6,pws:3,cut:5.5,eg:2,a:4.5,d:6,s:8,r:6,fx:1,fxs:3}],
   ['organ',{wav:1,pw:0,sub:1,cut:7,eg:0,a:0,s:10,r:1,vca:1,fx:2,fxs:6}],
   ['poly brass',{cut:3.5,res:1,eg:6,a:2,d:5,s:6,r:3.5,kbd:5,fx:1,fxs:2}],
   ['chord stab',{cut:3.5,res:4,eg:6,d:5.8,s:0,r:5,kbd:5,fx:0}],
   ['unison bass',{asg:1,oct:0,sub:1,cut:2.5,res:3,eg:5,d:4,s:3,r:2,fx:0,kbd:4}],
   ['phase sweep',{wav:1,pw:4,cut:6,eg:1,a:3,s:9,r:5,fx:2,fxs:2}],
   ['delayed vibrato lead',{wav:1,pw:3,mgf:6,mgdl:5,mgl:1.2,mgd:0,cut:5.5,res:3,eg:3,s:8,fx:1,fxs:3}],
   ['filter wobble',{oct:0,sub:2,mgf:4,mgl:6,mgd:1,cut:3,res:6,eg:0,s:10,fx:0}],
   ['self-osc whistle',{res:10,kbd:6.7,cut:5.2,eg:0,s:10,fx:3,fxs:5}]],
  'PW·PWM SPEED·MG 범위, VCF 범위와 EG INT 최대, 서브 레벨, 이펙트 LFO 속도와 ENSEMBLE 지연, SSM2044를 래더 모델로 대신함, 유니즌 디튠은 근사');
 if(m){m.fx=null;m.code='PS–6';m.name='polysix';}
 PANEL.poly6.sec=[['vco',[['w','oct','oct'],['w','wav','wave'],['k','pw','pw'],['k','pws','spd'],['w','sub','sub']]],['mg',[['k','mgf','freq'],['k','mgdl','dly'],['k','mgl','lvl'],['w','mgd','dst']]],
  ['vcf',[['k','cut','cut'],['k','res','res'],['k','eg','eg'],['k','kbd','kbd']]],['eg',[['k','a','a'],['k','d','d'],['k','s','s'],['k','r','r']]],['vca',[['w','vca','mode'],['w','att','att']]],['effects',[['w','fx','fx'],['k','fxs','spd']]]];})();
