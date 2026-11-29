/* ---- Clavia Nord Lead 1 / 2 (nl2) ---- 엔진은 eng/nl2.js. 값은 기기 표시 단위(0–127, MOD ENV 양 -64..+63) */
(()=>{const D=(l,d)=>[l,0,127,d??64,'int'],OF=['off','on'];
 dedSP('nl2',{o1w:['osc1 wave',0,3,1,'sel',['pulse','saw','triangle','sine']],o2w:['osc2 wave',0,3,1,'sel',['pulse','saw','triangle','noise']],
  o2s:['osc2 semitones',-60,60,0,'int'],o2f:['osc2 fine tune',-64,63,0,'int'],o2kt:['osc2 kbd track',0,1,1,'sel',OF],sr:['ring mod / sync',0,3,0,'sel',['off','sync','ring','sync+ring']],
  fm:D('fm amount',0),pw:D('pulse width',0),mix:D('balance (osc1/2)',0),
  ft:['filter type',0,4,1,'sel',['lp 12','lp 24','hp','bp','notch+lp']],cut:D('frequency',90),res:D('resonance',0),fenv:D('env amount',0),fvel:['velocity',0,1,0,'sel',OF],
  kt:['kbd track',0,3,0,'sel',['off','1/3','2/3','full']],dist:['distortion',0,1,0,'sel',OF],
  fa:D('f.env attack',0),fd:D('f.env decay',60),fs:D('f.env sustain',64),fr:D('f.env release',40),aa:D('amp attack',0),ad:D('amp decay',60),as:D('amp sustain',127),ar:D('amp release',30),gain:D('gain',100),
  ma:D('mod env attack',0),md:D('mod env decay',50),mamt:['mod env amount',-64,63,0,'int'],mdst:['mod env dest',0,3,0,'sel',['none','fm','pw','osc2']],
  l1w:['lfo1 wave',0,4,0,'sel',['tri','saw','square','s&h','soft rnd']],l1r:D('lfo1 rate',64),l1a:D('lfo1 amount',0),l1d:['lfo1 dest',0,4,0,'sel',['osc1+2','osc2','filter','pw','fm']],
  l2r:D('lfo2 rate',64),l2a:D('lfo2 amount',0),l2d:['lfo2 dest',0,2,0,'sel',['osc1+2','amp','filter']],
  mwd:['mod wheel dest',0,3,0,'sel',['lfo1','osc2','fm','filter']],port:D('portamento',0),uni:['unison',0,1,0,'sel',OF],udt:D('unison detune',40),
  mode:['play mode',0,2,0,'sel',['poly','mono','legato']],tune:['tune',-12,12,0]});
 EK.nl2=['o1w','o2w','o2s','o2f','o2kt','sr','fm','pw','mix','ft','cut','res','fenv','fvel','kt','dist','fa','fd','fs','fr','aa','ad','as','ar','gain','ma','md','mamt','mdst','l1w','l1r','l1a','l1d','l2r','l2a','l2d','mwd','port','uni','udt','mode'];
 const PG=[['osc 1',['o1w','fm','pw','mix']],['osc 2',['o2w','o2s','o2f','o2kt']],['mod',['sr','mdst','mamt','mwd']],['mod env',['ma','md','mamt','mdst']],['filter',['ft','cut','res','fenv']],
  ['filter 2',['kt','fvel','dist','gain']],['filter env',['fa','fd','fs','fr']],['amp env',['aa','ad','as','ar']],['lfo 1',['l1w','l1r','l1a','l1d']],['lfo 2',['l2r','l2a','l2d','port']],['perf',['mode','uni','udt','vol']]];
 const AP='노브 값의 시간·주파수 곡선, 모듈레이션 깊이, 필터 구조와 공진 최대 동작, 디스토션 곡선, 유니슨 3보이스는 근사. 모프·아르페지에이터 없음';
 const I={o1w:1,o2w:1,o2s:0,o2f:6,mix:50,ft:1,cut:90,res:15,fenv:0,kt:3,vol:.8};
 const a=dedModel('nord1','nl2',I,PG,
  [['nord bass',{o2s:-12,o2f:0,mix:40,cut:30,res:50,fenv:60,fd:50,fs:20,mode:1}],
   ['sync sweep',{o1w:1,o2w:1,o2s:12,sr:1,mix:127,mdst:3,mamt:50,md:70,cut:110,res:20,mode:2}],
   ['fm tine',{o1w:2,o2w:2,o2s:12,fm:50,mdst:1,mamt:30,md:50,mix:0,cut:120,ad:70,as:0,ar:60}],
   ['pwm strings',{o1w:0,o2w:0,o2f:10,pw:40,l1d:3,l1a:50,l1r:45,ft:0,cut:100,aa:60,ar:70}],
   ['hp lead',{ft:2,cut:50,res:60,mode:2,port:20,l1a:15,l1r:80}],
   ['bp pluck',{ft:3,cut:60,res:70,fenv:60,fd:45,fs:0,ad:55,as:0,ar:40}]],AP);
 if(a){a.code='NL–1';a.name='nord lead';}
 const b=dedModel('nord2','nl2',Object.assign({},I,{o1w:1,o2w:0,pw:30,mix:64}),PG,
  [['nl2 classic',{}],['sine fm bell',{o1w:3,o2w:2,o2s:19,fm:70,mdst:1,mamt:40,md:60,mix:0,cut:127,ad:80,as:0,ar:70}],
   ['ring bell',{o1w:1,o2w:2,o2s:7,sr:2,fm:64,mix:100,cut:110,ad:75,as:0,ar:60}],
   ['notch pad',{ft:4,cut:80,res:20,aa:60,ar:80,o2f:12,mix:64}],
   ['dist lead',{dist:1,ft:1,cut:80,res:50,mode:2,port:25,l1a:12,l1r:85,uni:1,udt:30}],
   ['unison saw',{uni:1,udt:80,o2f:0,mix:0,cut:95,res:10}],
   ['noise wind',{o2w:3,o2s:40,mix:127,ft:3,cut:70,res:100,l1d:2,l1a:60,l1r:20,l1w:4,aa:60,ar:80}],
   ['24db squelch',{ft:1,cut:25,res:110,fenv:80,fd:45,fs:0,mode:1}]],AP);
 if(b){b.code='NL–2';b.name='nord lead 2';}
 PANEL.nord.sec=[['oscillators',[['w','o1w','osc 1'],['w','o2w','osc 2'],['k','o2s','semi'],['k','o2f','fine'],['k','fm','fm'],['w','sr','ring/sync'],['k','pw','pw']]],
  ['mixer',[['k','mix','balance']]],['mod env',[['k','ma','a'],['k','md','d'],['k','mamt','amount'],['w','mdst','dest']]],
  ['filter',[['k','cut','freq'],['k','res','res'],['k','fenv','env amt'],['w','ft','type'],['w','kt','kbd'],['w','dist','dist'],['k','fa','a'],['k','fd','d'],['k','fs','s'],['k','fr','r']]],
  ['amp env',[['k','aa','a'],['k','ad','d'],['k','as','s'],['k','ar','r']]],['lfo',[['k','l1r','rate 1'],['k','l1a','amt 1'],['w','l1d','dest'],['k','l2r','rate 2'],['k','l2a','amt 2']]]];})();
