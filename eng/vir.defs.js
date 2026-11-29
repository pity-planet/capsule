/* ---- Access Virus B / TI (vir) ---- 엔진은 eng/vir.js. 값은 기기 표시 단위(0–127, 양극 -64..+63) */
(()=>{const D=(l,d)=>[l,0,127,d??64,'int'],B=(l,d)=>[l,-64,63,d||0,'int'],WV=['sine','triangle',...[...Array(62).keys()].map(i=>'wave '+(i+3))],SM=['lp','hp','bp','bs'];
 dedSP('vir',{o1sh:D('osc1 shape',64),o1ws:['osc1 wave sel',0,63,0,'sel',WV],o1pw:D('osc1 pw',0),o1st:['osc1 semitone',-48,48,0,'int'],
  o1md:['osc1 model',0,1,0,'sel',['classic','hypersaw']],hden:['density',1,9,5],hspr:D('spread',60),hsb:D('hypersub',0),
  o2sh:D('osc2 shape',64),o2ws:['osc2 wave sel',0,63,0,'sel',WV],o2pw:D('osc2 pw',0),o2st:['osc2 semitone',-48,48,0,'int'],o2dt:D('osc2 detune',0),
  fm:D('fm amount',0),fmm:['fm mode',0,3,0,'sel',['pos tri','tri','wave','noise']],sync:['sync',0,1,0,'sel',['off','on']],e2p:B('fenv>osc2 pitch'),e2fm:B('fenv>fm'),
  o3m:['osc3 mode',0,5,0,'sel',['off','osc2 slave','saw','pulse','sine','triangle']],o3st:['osc3 semitone',-48,48,-12,'int'],o3dt:D('osc3 detune',0),o3v:D('osc3 volume',0),
  subv:D('sub osc',0),subw:['sub shape',0,1,0,'sel',['square','triangle']],nzv:D('noise',0),nzc:B('noise color'),ringv:D('ring mod',0),bal:B('osc balance'),ovol:B('osc volume'),
  cut:D('cutoff',80),cut2:B('cutoff 2'),res:D('resonance',20),res2:D('resonance 2',20),fenv:D('env amount',30),fen2:D('env amount 2',30),kf:B('key follow',32),
  f1m:['filter 1 mode',0,7,0,'sel',[...SM,'analog 1p','analog 2p','analog 3p','analog 4p']],f2m:['filter 2 mode',0,3,0,'sel',SM],rout:['routing',0,3,0,'sel',['ser 4','ser 6','par 4','split']],
  fbal:B('filter balance',-64),sat:['saturation',0,7,0,'sel',['off','light','soft','medium','hard','digital','shaper','rectifier']],pol1:['env pol 1',0,1,0,'sel',['pos','neg']],pol2:['env pol 2',0,1,0,'sel',['pos','neg']],
  fa:D('f.env attack',0),fd:D('f.env decay',60),fs:D('f.env sustain',64),fst:B('f.env sus time'),fr:D('f.env release',40),
  aa:D('amp attack',0),ad:D('amp decay',60),as:D('amp sustain',127),ast:B('amp sus time'),ar:D('amp release',40),
  l1r:D('lfo1 rate',64),l1w:['lfo1 shape',0,5,1,'sel',['sine','tri','saw','square','s&h','s&g']],l1o1:B('lfo1>osc1'),l1o2:B('lfo1>osc2'),l1pw:B('lfo1>pw'),l1res:B('lfo1>reso'),
  l2r:D('lfo2 rate',64),l2w:['lfo2 shape',0,5,0,'sel',['sine','tri','saw','square','s&h','s&g']],l2c1:B('lfo2>cutoff 1'),l2c2:B('lfo2>cutoff 2'),l2sh:B('lfo2>shape'),l2fm:B('lfo2>fm'),l2pan:B('lfo2>pan'),
  l3r:D('lfo3 rate',70),l3a:D('lfo3>pitch',0),l3fd:D('lfo3 fade',0),uni:['unison',1,4,1,'int'],udt:D('uni detune',30),upan:D('uni pan',64),port:D('portamento',0),
  mode:['key mode',0,2,0,'sel',['poly','mono','legato']],tune:['tune',-12,12,0]});
 EK.vir=['o1sh','o1ws','o1pw','o1st','o1md','hden','hspr','hsb','o2sh','o2ws','o2pw','o2st','o2dt','fm','fmm','sync','e2p','e2fm','o3m','o3st','o3dt','o3v','subv','subw','nzv','nzc','ringv','bal','ovol',
  'cut','cut2','res','res2','fenv','fen2','kf','f1m','f2m','rout','fbal','sat','pol1','pol2','fa','fd','fs','fst','fr','aa','ad','as','ast','ar','l1r','l1w','l1o1','l1o2','l1pw','l1res','l2r','l2w','l2c1','l2c2','l2sh','l2fm','l2pan','l3r','l3a','l3fd','uni','udt','upan','port','mode'];
 const PG=[['osc 1',['o1sh','o1ws','o1pw','o1st']],['osc 2',['o2sh','o2ws','o2st','o2dt']],['osc 2 mod',['fm','fmm','sync','e2p']],['osc 3 / sub',['o3m','o3st','o3v','subv']],
  ['mixer',['bal','ovol','nzv','ringv']],['filters',['cut','res','fenv','kf']],['filter 2',['cut2','res2','fen2','f2m']],['routing',['f1m','rout','fbal','sat']],
  ['filter env',['fa','fd','fs','fr']],['amp env',['aa','ad','as','ar']],['sustain time',['fst','ast','pol1','pol2']],['lfo 1',['l1r','l1w','l1o1','l1pw']],['lfo 2',['l2r','l2w','l2c1','l2sh']],
  ['lfo 2 b / 3',['l2fm','l2pan','l3r','l3a']],['unison',['uni','udt','upan','l3fd']],['perf',['mode','port','vol','tune']]];
 const AP='스펙트럴 웨이브 데이터, 포화 곡선, 노브 값의 시간·주파수 곡선, FM 깊이, HyperSaw 디튠 폭, 유니슨 최대 4보이스, SPLIT 입력 배분은 근사';
 const I={o1sh:64,o2sh:64,o2dt:20,bal:0,cut:80,res:20,fenv:30,kf:32,fbal:-64,aa:0,ad:60,as:127,ar:40,vol:.8};
 const a=dedModel('virus','vir',I,PG,
  [['virus bass',{o2st:-12,bal:-20,cut:35,res:50,fenv:70,fd:45,fs:20,ovol:30,sat:2,mode:1,subv:60}],
   ['sync lead',{o1st:-12,o2sh:64,sync:1,bal:50,e2p:30,fd:55,fs:40,cut:95,res:30,mode:2,port:15,l3a:8,l3fd:60}],
   ['pwm pad',{o1sh:127,o1pw:40,o2sh:127,o2pw:20,l1pw:30,l1r:40,aa:70,ar:80,cut:75,fenv:10}],
   ['spectral bell',{o1sh:0,o1ws:13,o2sh:0,o2ws:25,o2st:19,fm:30,cut:110,ad:75,as:0,ar:70}],
   ['fm growl',{fm:70,fmm:2,o2st:7,e2fm:30,cut:60,res:40,fenv:50,fd:50,fs:30,sat:3,ovol:40,mode:1}],
   ['ser6 + hp',{rout:1,f2m:1,cut2:-40,res:60,cut:60,fenv:50,fd:50,fbal:0}],
   ['par4 phase',{rout:2,f1m:2,f2m:2,cut2:20,res:90,res2:90,l2c1:30,l2c2:-30,l2r:30,fbal:0,cut:70,fenv:0}],
   ['unison saw',{uni:4,udt:40,upan:110,cut:90,ar:60}],
   ['self-osc whistle',{bal:-64,o1sh:64,ovol:-64,res:127,kf:63,cut:70,fenv:0}],
   ['ring sfx',{ringv:110,bal:0,ovol:-30,o2st:7,o2dt:40,cut:100,l1o2:20,l1r:90}]],AP);
 if(a){a.code='VIR–B';a.name='virus b';}
 const b=dedModel('virusti','vir',Object.assign({},I,{o1md:1,hden:5,hspr:60,f1m:7,res:30,cut:75}),[['hypersaw',['o1md','hden','hspr','hsb']],...PG],
  [['hypersaw lead',{hden:7,hspr:70,cut:95,res:25,fenv:20,mode:2,port:10,l3a:6,l3fd:60}],
   ['hypersaw pad',{hden:9,hspr:85,aa:70,ar:90,cut:80,uni:2,udt:20,upan:100}],
   ['ti bass',{o1md:0,o2st:-12,bal:-20,cut:35,res:60,fenv:70,fd:45,fs:20,mode:1,ovol:30,subv:60}],
   ['analog 4p squelch',{o1md:0,f1m:7,res:110,cut:40,fenv:75,fd:40,fs:0,mode:1}],
   ['analog 2p sweep',{o1md:0,f1m:5,res:90,cut:50,l2c1:40,l2r:20}],
   ['hypersub stab',{hden:5,hsb:90,cut:60,fenv:60,fd:40,fs:0,ad:45,as:0}]],AP);
 if(b){b.code='VIR–TI';b.name='virus ti';}
 PANEL.virus.sec=[['oscillators',[['k','o1sh','shape 1'],['w','o1ws','wave 1'],['k','o2sh','shape 2'],['k','o2st','semi'],['k','o2dt','detune'],['k','fm','fm'],['w','sync','sync']]],
  ['mixer',[['k','bal','balance'],['k','subv','sub'],['k','nzv','noise'],['k','ringv','ring'],['k','ovol','osc vol']]],
  ['filters',[['k','cut','cutoff'],['k','cut2','cut 2'],['k','res','reso'],['k','fenv','env amt'],['k','kf','key'],['w','f1m','mode'],['w','rout','routing'],['k','fbal','bal']]],
  ['envelopes',[['k','fa','f.a'],['k','fd','f.d'],['k','fs','f.s'],['k','aa','a'],['k','ad','d'],['k','as','s'],['k','ar','r']]],['lfo',[['k','l1r','rate 1'],['k','l1o1','osc'],['k','l2r','rate 2'],['k','l2c1','cutoff']]]];})();
