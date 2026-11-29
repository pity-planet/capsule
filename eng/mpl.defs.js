/* ---- Mono/Poly (회로 재현) ---- 엔진은 eng/mpl.js. 노브는 0–10 */
(()=>{const OF=['off','on'],OC=["16'","8'","4'","2'"],WV=['tri','saw','pulse','pwm'],o={};
 for(let i=1;i<=4;i++){o['o'+i]=['vco'+i+' octave',0,3,1,'sel',OC];o['w'+i]=['vco'+i+' wave',0,3,1,'sel',WV];o['l'+i]=K10('vco'+i+' level',i===1?10:8);if(i>1)o['dt'+i]=['vco'+i+' detune',-50,50,0];}
 Object.assign(o,{pw:K10('pulse width',3),pwm:K10('pwm (mg2)',3),mg1:K10('mg1 freq',5),mgw:['mg1 wave',0,3,0,'sel',['tri','saw up','saw down','square']],mg2:K10('mg2 freq',4),
  mgp:K10('mg1 > pitch',0),mgc:K10('mg1 > vcf',0),syn:['sync',0,1,0,'sel',OF],xmd:['x-mod',0,1,0,'sel',OF],dbl:['effects mode',0,1,0,'sel',['single','double']],xm:K10('x-mod int',3),
  efm:K10('freq mod int',0),efs:['freq mod src',0,1,0,'sel',['vcf eg','mg1']],asg:['key assign',0,2,0,'sel',['unison','poly','share']],trg:['trigger',0,1,1,'sel',['single','multiple']],damp:['auto damp',0,1,1,'sel',OF],
  nz:K10('noise',0),cut:K10('cutoff',5),res:K10('peak',0),eg:['eg int',-10,10,4],kbd:K10('kbd track',5),
  a1:K10('vcf attack',0),d1:K10('vcf decay',5),s1:K10('vcf sustain',4),r1:K10('vcf release',3),a2:K10('vca attack',0),d2:K10('vca decay',5),s2:K10('vca sustain',8),r2:K10('vca release',3),
  gl:['portamento',0,1.5,0,'pow'],tune:['tune',-12,12,0]});
 dedSP('mpl',o);EK.mpl=Object.keys(o).filter(x=>x!=='tune');
 const I={o1:1,o2:1,o3:0,o4:2,w1:1,w2:1,w3:1,w4:1,l1:10,l2:8,l3:8,l4:6,dt2:7,dt3:-5,dt4:3,cut:4.5,res:2,eg:4,kbd:5,a2:0,d2:5,s2:8,r2:3,asg:0,trg:1,vol:.8};
 const m=dedModel('monopoly','mpl',I,
  [['vco 1',['o1','w1','l1','tune']],['vco 2',['o2','w2','l2','dt2']],['vco 3',['o3','w3','l3','dt3']],['vco 4',['o4','w4','l4','dt4']],['pw',['pw','pwm','mg2','nz']],
   ['effects',['syn','xmd','dbl','xm']],['freq mod',['efm','efs','mgp','mgc']],['mg1',['mg1','mgw','gl','vol']],['vcf',['cut','res','eg','kbd']],['vcf eg',['a1','d1','s1','r1']],['vca eg',['a2','d2','s2','r2']],['assign',['asg','trg','damp',null]]],
  [['unison fat lead',{dt2:9,dt3:-8,dt4:4,o3:1,o4:1,cut:5.5,res:2,eg:3,gl:.05,mgp:.2,mg1:5.5}],
   ['poly chords',{asg:1,o1:1,o2:1,o3:1,o4:1,dt2:0,dt3:0,dt4:0,l1:10,l2:10,l3:10,l4:10,cut:4,res:3,eg:4,d1:5,s1:2,a2:0,d2:6,s2:7,r2:4,trg:1}],
   ['share pad',{asg:2,o1:1,o2:1,o3:1,o4:1,dt2:6,dt3:-6,dt4:2,l2:10,l3:10,l4:10,w1:3,w2:3,w3:3,w4:3,pw:2,pwm:5,mg2:3,cut:5,eg:2,a1:4,a2:4,d2:6,s2:9,r2:5,trg:0}],
   ['sync sweep',{syn:1,o2:0,o3:0,o4:0,o1:2,l1:0,l2:10,l3:6,l4:4,efm:6,efs:0,a1:0,d1:6,s1:2,cut:6,eg:2}],
   ['x-mod bell',{xmd:1,xm:4,o1:1,o2:2,o3:3,o4:1,w1:0,cut:7,eg:1,d2:6,s2:0,r2:6,l1:4}],
   ['double sync',{syn:1,dbl:1,o1:1,o2:0,o3:0,o4:0,l1:0,l3:0,l2:10,l4:10,dt4:9,efm:4,efs:1,mg1:3,cut:6}],
   ['bass',{o1:0,o2:0,o3:0,o4:1,w4:2,dt2:6,dt3:-6,cut:2.5,res:4,eg:5,d1:4,s1:1,d2:4.5,s2:5,r2:2,kbd:4}],
   ['pwm strings',{asg:1,w1:3,w2:3,w3:3,w4:3,o1:1,o2:1,o3:1,o4:1,dt2:0,dt3:0,dt4:0,l2:10,l3:10,l4:10,pw:1,pwm:6,mg2:3.5,cut:6,eg:1,a2:4,d2:6,s2:9,r2:5,trg:1}],
   ['noise wind',{l1:0,l2:0,l3:0,l4:0,nz:10,res:7,cut:4,mgc:4,mg1:2,eg:0,a2:5,s2:10,r2:6}]],
  'VCO 옥타브·디튠 범위, MG 파형과 속도 범위, X-MOD·FREQ MOD 최대 깊이, VCF 칩(래더 모델)과 범위, EG 시간 범위는 근사');
 if(m){m.code='MP–4';m.name='mono/poly';}
 PANEL.monopoly.sec=[['vco 1-4',[['w','o1','1'],['w','o2','2'],['w','o3','3'],['w','o4','4'],['w','w1','w1'],['w','w2','w2'],['w','w3','w3'],['w','w4','w4']]],['mixer',[['k','l1','1'],['k','l2','2'],['k','l3','3'],['k','l4','4'],['k','nz','nz']]],
  ['effects',[['w','syn','sync'],['w','xmd','xmod'],['w','dbl','mode'],['k','xm','int'],['k','efm','fm']]],['vcf',[['k','cut','cut'],['k','res','peak'],['k','eg','eg']]],['eg 1',[['k','a1','a'],['k','d1','d'],['k','s1','s'],['k','r1','r']]],['eg 2',[['k','a2','a'],['k','d2','d'],['k','s2','s'],['k','r2','r']]],['assign',[['w','asg','key'],['w','trg','trig']]]];})();
