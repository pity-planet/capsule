/* ---- Waldorf microQ / Microwave XT (wld) ---- 엔진은 eng/wld.js. 값은 기기 표시 단위(0–127, 양극 -64..+63, STARTWAVE 0–63) */
(()=>{const D=(l,d)=>[l,0,127,d??64,'int'],B=(l,d)=>[l,-64,63,d||0,'int'],TB=WTS.slice(0,16),
  FT=['lp 24','lp 12','bp 24','bp 12','hp 24','hp 12','notch 24','notch 12','comb +','comb -','hp 6','bypass'],
  OW=['wavetable','pulse','saw','triangle','sine'],LW=['sine','tri','saw','square','s&h','s&g'];
 const o={w1:['osc1 mode',0,4,0,'sel',OW],wt1:['osc1 wavetable',0,15,0,'sel',TB],sw1:['osc1 startwave',0,63,0,'int'],o1s:['osc1 semitone',-24,24,0,'int'],
  w2:['osc2 mode',0,4,0,'sel',OW],wt2:['osc2 wavetable',0,15,0,'sel',TB],sw2:['osc2 startwave',0,63,0,'int'],o2s:['osc2 semitone',-24,24,0,'int'],o2d:B('osc2 detune'),
  w3:['osc3 wave',0,3,0,'sel',['pulse','saw','triangle','sine']],o3s:['osc3 semitone',-24,24,-12,'int'],sync:['sync',0,1,0,'sel',['off','on']],ssrc:['sync to',0,1,0,'sel',['osc1','osc3']],pw:D('pulse width',0),
  m1:D('osc1 level',127),m2:D('osc2 level',0),m3:D('osc3 level',0),ring:D('ring mod',0),nz:D('noise',0),drv:D('drive',0),qual:['quality',0,2,1,'sel',['clean','12 bit','8 bit']],
  wenv:B('wave env amount'),wlfo:B('lfo1>wave'),we1:D('wave env t1',30),wl1:D('wave env l1',127),we2:D('wave env t2',60),wl2:D('wave env l2',40),we3:D('wave env t3',60),wl3:D('wave env l3',80),
  we4:D('wave env t4',40),wl4:D('wave env l4',0),wlp:['wave env loop',0,1,0,'sel',['off','on']],
  f1t:['filter1 type',0,11,0,'sel',FT],cut1:D('cutoff 1',90),res1:D('resonance 1',10),fe1:B('env>cutoff 1',20),kt1:B('keytrack',32),
  f2t:['filter2 type',0,11,11,'sel',FT],cut2:D('cutoff 2',127),res2:D('resonance 2',0),fe2:B('env>cutoff 2'),frt:['routing',0,1,0,'sel',['serial','parallel']],
  fa:D('f.env attack',0),fd:D('f.env decay',60),fs:D('f.env sustain',64),fr:D('f.env release',40),aa:D('amp attack',0),ad:D('amp decay',60),as:D('amp sustain',127),ar:D('amp release',40),vlm:D('volume',110),
  l1r:D('lfo1 speed',60),l1w:['lfo1 shape',0,5,0,'sel',LW],l1p:B('lfo1>pitch'),l1c:B('lfo1>cutoff 1'),l2r:D('lfo2 speed',60),l2w:['lfo2 shape',0,5,1,'sel',LW],l2pw:B('lfo2>pw'),l2c:B('lfo2>cutoff 2'),l2a:B('lfo2>amp'),
  port:D('glide',0),mode:['voice',0,2,0,'sel',['poly','mono','legato']],tune:['tune',-12,12,0]};
 dedSP('wld',o);EK.wld=Object.keys(o).filter(k=>k!=='tune');
 const PG=[['osc 1',['w1','wt1','sw1','o1s']],['osc 2',['w2','wt2','sw2','o2s']],['osc 2b / 3',['o2d','sync','w3','o3s']],['mixer',['m1','m2','m3','ring']],['mixer 2',['nz','pw','drv','qual']],
  ['wave mod',['wenv','wlfo','wlp','ssrc']],['wave env 1',['we1','wl1','we2','wl2']],['wave env 2',['we3','wl3','we4','wl4']],['filter 1',['f1t','cut1','res1','fe1']],['filter 2',['f2t','cut2','res2','fe2']],
  ['filter mod',['kt1','frt','l1c','l2c']],['filter env',['fa','fd','fs','fr']],['amp env',['aa','ad','as','ar']],['lfo 1',['l1r','l1w','l1p','wlfo']],['lfo 2',['l2r','l2w','l2pw','l2a']],['perf',['vlm','mode','port','vol']]];
 const AP='웨이브테이블 데이터(앱 생성기로 새로 만들어 8비트로 줄임), 웨이브 엔벨로프 4단, ADSR, 필터 구조, 노브 값의 시간·주파수 곡선은 근사';
 const a=dedModel('microq','wld',{w1:0,wt1:2,sw1:10,w2:0,wt2:2,sw2:20,o2d:6,m1:110,m2:90,f1t:0,cut1:85,res1:20,fe1:25,fd:60,fs:50,wenv:20,vol:.8},PG,
  [['ppg sweep',{wt1:0,wt2:0,sw1:0,sw2:0,wenv:50,we1:70,wl1:127,we2:80,wl2:30,cut1:110}],
   ['stepped lfo',{wt1:7,sw1:20,m2:0,wlfo:30,l1w:4,l1r:70,cut1:110}],
   ['3 osc bass',{wt1:12,sw1:40,w2:2,o2s:-12,m3:80,w3:1,o3s:-12,cut1:40,res1:50,fe1:45,fd:45,fs:20,mode:1}],
   ['vocal pad',{wt1:5,wt2:5,sw1:10,sw2:30,o2d:10,wlfo:20,l1r:30,aa:60,ar:80,cut1:100}],
   ['comb pluck',{f1t:8,cut1:70,res1:110,fe1:20,ad:60,as:0,ar:50}],
   ['sync wave',{wt1:3,sw1:30,w2:0,wt2:3,sw2:40,o2s:12,sync:1,ssrc:0,m1:0,m2:127,wenv:40,cut1:110}],
   ['ring metal',{w1:0,wt1:9,sw1:30,w2:4,o2s:7,ring:110,m1:40,m2:0,ad:70,as:0,ar:60,cut1:120}],
   ['8-bit grit',{qual:2,wt1:7,sw1:45,cut1:127,drv:40}]],AP);
 if(a){a.code='MQ–1';a.name='microq';}
 const b=dedModel('mwxt','wld',{w1:0,wt1:7,sw1:12,w2:0,wt2:7,sw2:24,o2s:12,o2d:0,m1:110,m2:70,m3:0,f1t:0,cut1:95,res1:15,fe1:20,f2t:10,cut2:10,wenv:45,we1:50,wl1:127,we2:70,wl2:20,vol:.8},PG,
  [['xt classic',{}],['xt loop wave',{wlp:1,we2:40,we3:40,wl2:20,wl3:100,wenv:50}],
   ['xt bell',{wt1:9,wt2:13,sw1:40,sw2:50,o2s:19,m2:60,ad:80,as:0,ar:70,cut1:120,fe1:0}],
   ['xt bass',{wt1:12,sw1:30,o2s:-12,m2:90,cut1:40,res1:50,fe1:45,fd:45,fs:20,mode:1,wenv:20}],
   ['xt strings',{wt1:2,wt2:2,sw1:20,sw2:22,o2s:0,o2d:8,wlfo:15,l1r:40,aa:60,ar:80,wenv:0}]],AP);
 if(b){b.code='MW–XT';b.name='microwave xt';}
 PANEL.mq.sec=[['osc',[['w','w1','mode 1'],['w','wt1','table'],['k','sw1','wave'],['k','wenv','env>wave'],['k','sw2','wave 2'],['k','m2','osc 2']]],
  ['filter',[['k','cut1','cutoff'],['k','res1','reso'],['k','fe1','env'],['w','f1t','type']]],['env',[['k','fa','a'],['k','fd','d'],['k','aa','amp a'],['k','ar','amp r']]],['lfo',[['k','l1r','speed'],['k','wlfo','lfo>wave']]]];})();
