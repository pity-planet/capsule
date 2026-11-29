/* ---- Oberheim OB-Xa / OB-X (obx) ---- 패널 단위: 노브 0–10, 발진기 레인지는 피트, OSC 2 FREQUENCY는 반음 */
(()=>{const OF=['off','on'];
 dedSP('obx',{o1r:['osc 1 range',0,5,2,'sel',["32'","16'","8'","4'","2'","1'"]],o1s:['osc 1 saw',0,1,1,'sel',OF],o1p:['osc 1 pulse',0,1,0,'sel',OF],
  o2f:['osc 2 freq',-12,36,0,'int'],o2d:['osc 2 detune',-1,1,0],o2s:['osc 2 saw',0,1,1,'sel',OF],o2p:['osc 2 pulse',0,1,0,'sel',OF],pw:K10('pulse width',0),
  sync:['sync',0,1,0,'sel',OF],oen:['env → osc 2',0,1,0,'sel',OF],oea:K10('osc 2 env amt',5),xm:K10('x-mod (ob-x)',0),
  ft:['filter',0,2,1,'sel',['ob-xa 2 pole','ob-xa 4 pole','ob-x svf']],cut:K10('frequency',5),res:K10('resonance',0),fmod:K10('modulation',5),kbd:['kbd',0,1,1,'sel',OF],
  f1m:['filter ← osc 1',0,1,0,'sel',OF],f2m:['filter ← osc 2',0,2,0,'sel',['off','half','full']],fnz:['filter ← noise',0,1,0,'sel',OF],
  fa:K10('filter attack',0),fd:K10('filter decay',5),fs:K10('filter sustain',5),fr:K10('filter release',5),aa:K10('amp attack',0),ad:K10('amp decay',5),as:K10('amp sustain',10),ar:K10('amp release',5),
  lr:K10('lfo rate',5),lw:['lfo wave',0,3,0,'sel',['tri','sine','square','s&h']],ldp:K10('lfo depth',0),l1:['depth → osc 1',0,1,0,'sel',OF],l2:['depth → osc 2',0,1,0,'sel',OF],lf:['depth → filter',0,1,0,'sel',OF],
  lpw:K10('lfo pwm',0),p1:['pwm → osc 1',0,1,0,'sel',OF],p2:['pwm → osc 2',0,1,0,'sel',OF],
  gl:K10('glide',0),uni:['unison',0,1,0,'sel',OF],det:K10('voice detune',3),tune:['master tune',-1,1,0]});
 EK.obx=['o1r','o1s','o1p','o2f','o2d','o2s','o2p','pw','sync','oen','oea','xm','ft','cut','res','fmod','kbd','f1m','f2m','fnz','fa','fd','fs','fr','aa','ad','as','ar','lr','lw','ldp','l1','l2','lf','lpw','p1','p2','gl','uni','det'];
 const I={o1r:2,o1s:1,o2s:1,o2f:0,o2d:.12,ft:1,cut:5,res:1,fmod:4,kbd:1,fa:0,fd:5,fs:5,fr:5,aa:0,ad:5,as:10,ar:4,lr:5,det:3,vol:.8};
 const m=dedModel('obxd','obx',I,
  [['osc 1',['o1r','o1s','o1p','pw']],['osc 2',['o2f','o2d','o2s','o2p']],['osc mod',['sync','oen','oea','xm']],['filter',['ft','cut','res','fmod']],['filter mod',['kbd','f1m','f2m','fnz']],
   ['filter env',['fa','fd','fs','fr']],['amp env',['aa','ad','as','ar']],['lfo',['lr','lw','ldp','lpw']],['lfo dest',['l1','l2','lf','p1']],['perf',['gl','uni','det','p2']],['out',['vol','tune',null,null]]],
  [['jump brass',{o2d:.15,cut:3.5,res:1,fmod:5,fa:1,fd:4.5,fs:5,aa:.5,ad:5,as:9,ar:3.5}],
   ['sync scream',{sync:1,oen:1,oea:6,o2f:7,o1s:1,cut:6.5,res:2,fmod:3,fd:6,fs:2,gl:1.5}],
   ['12db strings',{ft:0,o1p:1,o1s:0,o2p:1,o2s:0,pw:3,lpw:4,p1:1,p2:1,lr:3.5,cut:6,res:3,fmod:1,aa:4,ar:6}],
   ['unison stab',{uni:1,det:6,o2f:7,cut:4,res:2,fmod:6,fd:4,fs:0,ad:4.5,as:0,ar:3}],
   ['ob-x svf pad',{ft:2,o2d:.25,cut:4.5,res:6,fmod:3,fa:5,fd:7,fs:4,aa:5,as:9,ar:5.5,lr:2,ldp:1.5,lf:1}],
   ['x-mod bell',{xm:5,o2f:19,o1s:0,o1p:1,pw:0,cut:7,fmod:0,ad:6.5,as:0,ar:6}],
   ['osc fm filter',{f2m:2,o2f:7,cut:4,res:4,fmod:3,fd:5,fs:3}],
   ['s&h bubbles',{lw:3,lr:7,ldp:6,lf:1,cut:4.5,res:7,fmod:1}],
   ['bass',{o1r:1,o2f:-12,o2d:.1,o1p:1,pw:2,cut:2.5,res:3,fmod:5,fd:4,fs:2,ad:4.5,as:6,ar:2}]],
  '노브 눈금과 실제 값, 2극 모드 공진 구조, ENV → OSC 2 깊이, X-MOD 방향, 노이즈 경로는 근사');
 m.code='OB–Xa';m.name='ob-xa';
 PANEL.obx.sec=[['control',[['k','gl','glide'],['k','det','detune'],['w','uni','unison']]],['modulation',[['k','lr','rate'],['w','lw','wave'],['k','ldp','depth'],['k','lpw','pwm']]],
  ['osc 1',[['w','o1r','range'],['w','o1s','saw'],['w','o1p','pulse'],['k','pw','pw']]],['osc 2',[['k','o2f','freq'],['k','o2d','detune'],['w','o2s','saw'],['w','o2p','pulse'],['w','sync','sync'],['w','oen','env']]],
  ['filter',[['w','ft','type'],['k','cut','freq'],['k','res','res'],['k','fmod','mod'],['w','kbd','kbd'],['w','f2m','osc 2']]],
  ['filter env',[['k','fa','a'],['k','fd','d'],['k','fs','s'],['k','fr','r']]],['amp env',[['k','aa','a'],['k','ad','d'],['k','as','s'],['k','ar','r']]]];})();
