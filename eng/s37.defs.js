/* ---- Moog Sub 37 (s37) ---- 패널 단위: 노브 0–10, EG AMOUNT -5..+5, OSC 2 FREQUENCY ±7반음, 옥타브는 피트 */
(()=>{const OF=['off','on'],OC=["16'","8'","4'","2'"],LW=['tri','square','saw','ramp','s&h'];
 dedSP('s37',{o1o:['osc 1 octave',0,3,1,'sel',OC],o1w:K10('osc 1 wave',3.33),o2o:['osc 2 octave',0,3,1,'sel',OC],o2w:K10('osc 2 wave',3.33),o2f:['osc 2 freq',-7,7,0],o2b:['osc 2 beat',-5,5,0],sync:['hard sync',0,1,0,'sel',OF],
  m1:K10('osc 1',10),ms:K10('sub osc',0),m2:K10('osc 2',0),mn:K10('noise',0),mfb:K10('feedback',0),
  cut:K10('cutoff',5),res:K10('resonance',0),mdr:K10('multidrive',0),slp:['slope',0,3,3,'sel',['6db','12db','18db','24db']],kbt:K10('kb track',5),feg:['eg amount',-5,5,2],
  fdl:K10('f delay',0),fa:K10('f attack',0),fh:K10('f hold',0),fd:K10('f decay',5),fs:K10('f sustain',5),fr:K10('f release',3),
  adl:K10('a delay',0),aa:K10('a attack',0),ah:K10('a hold',0),ad:K10('a decay',5),as:K10('a sustain',10),ar:K10('a release',3),
  l1r:K10('lfo 1 rate',5),l1s:['lfo 1 wave',0,4,0,'sel',LW],l1p:K10('mod 1 pitch',0),l1f:K10('mod 1 filter',0),l1g:K10('mod 1 wave',0),l1w:['mod 1 wheel',0,1,1,'sel',OF],
  l2r:K10('lfo 2 rate',3),l2s:['lfo 2 wave',0,4,0,'sel',LW],l2p:K10('mod 2 pitch',0),l2f:K10('mod 2 filter',0),l2g:K10('mod 2 wave',0),l2w:['mod 2 wheel',0,1,0,'sel',OF],
  gl:K10('glide',0),duo:['duo',0,1,0,'sel',OF],tune:['master tune',-1,1,0],mode:['kb ctrl',1,2,1,'sel',['','multi trig','legato']]});
 EK.s37=['o1o','o1w','o2o','o2w','o2f','o2b','sync','m1','ms','m2','mn','mfb','cut','res','mdr','slp','kbt','feg','fdl','fa','fh','fd','fs','fr','adl','aa','ah','ad','as','ar',
  'l1r','l1s','l1p','l1f','l1g','l1w','l2r','l2s','l2p','l2f','l2g','l2w','gl','duo','mode'];
 const I={o1o:1,o1w:3.33,o2o:1,o2w:3.33,o2f:0,o2b:.6,m1:10,ms:5,m2:8,cut:4,res:2,mdr:2,slp:3,kbt:5,feg:2,fd:5,fs:4,fr:3,ad:5,as:10,ar:3,l1r:5,l1w:1,l1p:1,mode:1,vol:.8};
 const m=dedModel('sub37','s37',I,
  [['osc 1',['o1o','o1w','sync','m1']],['osc 2',['o2o','o2w','o2f','o2b']],['mixer',['ms','m2','mn','mfb']],['filter',['cut','res','mdr','slp']],['filter 2',['kbt','feg','gl','duo']],
   ['filter eg',['fa','fd','fs','fr']],['filter eg 2',['fdl','fh','adl','ah']],['amp eg',['aa','ad','as','ar']],
   ['mod 1',['l1r','l1s','l1p','l1f']],['mod 1 b',['l1g','l1w','l2g','l2w']],['mod 2',['l2r','l2s','l2p','l2f']],['perf',['mode','tune','vol',null]]],
  [['sub bass',{o1o:0,o2o:0,ms:8,m2:6,o2b:.4,cut:3,res:1,mdr:3,feg:2.5,fd:4,fs:2,ad:6,as:8}],
   ['acid 24',{o2w:3.33,m2:0,ms:0,cut:3.5,res:7,feg:3,fd:3.5,fs:0,ad:5,as:6,mdr:5,gl:2}],
   ['6db brass',{slp:0,cut:3,res:0,feg:3,fa:3,fd:5,fs:6,aa:2,ad:5,as:9,o2b:1}],
   ['sync lead',{sync:1,o2o:2,o2f:5,m1:0,m2:10,cut:6,res:2,feg:1.5,gl:2,l1s:0,l1r:6,l1p:.6}],
   ['duo fifths',{duo:1,m2:10,o2w:5,cut:5,res:3,feg:1.5,gl:1.5}],
   ['feedback growl',{mfb:7,mdr:6,cut:3.5,res:4,feg:2,fd:4,fs:3}],
   ['pulse wave lfo',{o1w:8,o2w:8,l2g:4,l2r:3,l2w:0,cut:5,res:2,feg:1}],
   ['hold pluck',{fh:3,fd:3,fs:0,feg:3.5,ah:3,ad:4,as:0,ar:3,cut:3,res:4}],
   ['self-osc',{m1:0,ms:0,m2:0,res:10,cut:5,kbt:5,feg:0,vol:1.3}]],
  '웨이브 노브 모양, 엔벨로프·LFO 노브 범위, EG AMOUNT 환산, MULTIDRIVE 곡선, FEEDBACK 이득, 모드 버스 단순화는 근사');
 m.code='SUB 37';m.name='sub 37';
 PANEL.sub37.sec=[['mod 1',[['k','l1r','rate'],['w','l1s','wave'],['k','l1p','pitch'],['k','l1f','filter']]],['oscillators',[['w','o1o','oct 1'],['k','o1w','wave 1'],['w','o2o','oct 2'],['k','o2w','wave 2'],['k','o2f','freq'],['w','sync','sync'],['w','duo','duo']]],
  ['mixer',[['k','m1','osc 1'],['k','ms','sub'],['k','m2','osc 2'],['k','mn','noise'],['k','mfb','fb']]],['filter',[['k','cut','cutoff'],['k','res','res'],['k','mdr','drive'],['w','slp','slope'],['k','kbt','kb'],['k','feg','eg amt']]],
  ['filter eg',[['k','fa','a'],['k','fd','d'],['k','fs','s'],['k','fr','r']]],['amp eg',[['k','aa','a'],['k','ad','d'],['k','as','s'],['k','ar','r']]],['glide',[['k','gl','time']]]];})();
