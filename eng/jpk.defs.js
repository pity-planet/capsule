/* ---- Roland JP-8000 (jpk) ---- 엔진은 eng/jpk.js. 값은 기기 표시 단위(0–127, 양극은 -63..63) */
(()=>{const D=(l,d)=>[l,0,127,d??64,'int'],B=(l,d)=>[l,-63,63,d||0,'int'];
 dedSP('jpk',{w1:['osc1 wave',0,6,0,'sel',['super saw','tri mod','noise','feedback','square','saw','triangle']],c1:D('ctrl 1',64),c2:D('ctrl 2',64),
  w2:['osc2 wave',0,3,0,'sel',['saw','square','triangle','noise']],o2r:['osc2 range',-24,24,0,'int'],o2f:['fine/wide',-50,50,0,'int'],sync:['osc sync',0,1,0,'sel',['off','on']],
  xm:D('x-mod depth',0),bal:['osc balance',-64,63,-64,'int'],pdp:B('pitch env depth'),pa:D('pitch env a',0),pd:D('pitch env d',40),pdst:['pitch env dest',0,1,0,'sel',['osc1+2','osc2']],
  ft:['filter type',0,2,2,'sel',['hpf','bpf','lpf']],fsl:['slope',0,1,0,'sel',['-12db','-24db']],cut:D('cutoff',90),res:D('resonance',0),kf:B('key follow',32),fenv:B('env depth',0),
  fa:D('f.env a',0),fd:D('f.env d',64),fs:D('f.env s',64),fr:D('f.env r',40),aa:D('amp a',0),ad:D('amp d',64),as:D('amp s',127),ar:D('amp r',40),lvl:D('level',100),
  l1w:['lfo1 wave',0,3,0,'sel',['tri','saw','square','s&h']],l1r:D('lfo1 rate',64),l1fd:D('lfo1 fade',0),l1p:B('lfo1 pitch'),l1f:B('lfo1 filter'),l1a:B('lfo1 amp'),
  l2r:D('lfo2 rate',64),l2d:B('lfo2 depth'),l2dst:['lfo2 dest',0,2,0,'sel',['pitch','filter','amp']],port:D('portamento',0),
  mode:['voice',0,2,0,'sel',['poly','mono','legato']],tune:['tune',-12,12,0]});
 EK.jpk=['w1','c1','c2','w2','o2r','o2f','sync','xm','bal','pdp','pa','pd','pdst','ft','fsl','cut','res','kf','fenv','fa','fd','fs','fr','aa','ad','as','ar','lvl','l1w','l1r','l1fd','l1p','l1f','l1a','l2r','l2d','l2dst','port','mode'];
 const I={w1:0,c1:70,c2:80,w2:0,bal:-64,ft:2,fsl:0,cut:96,res:10,kf:32,fenv:0,fa:0,fd:64,fs:64,fr:40,aa:0,ad:64,as:127,ar:45,lvl:100,vol:.8};
 const m=dedModel('jp8k','jpk',I,[['osc 1',['w1','c1','c2','bal']],['osc 2',['w2','o2r','o2f','sync']],['osc common',['xm','pdp','pa','pd']],['filter',['ft','fsl','cut','res']],
   ['filter mod',['kf','fenv','l1f','l2d']],['filter env',['fa','fd','fs','fr']],['amp env',['aa','ad','as','ar']],['lfo 1',['l1w','l1r','l1fd','l1p']],['lfo 2',['l2r','l2d','l2dst','l1a']],
   ['perf',['lvl','mode','port','vol']]],
  [['trance lead',{c1:56,c2:100,cut:100,res:20,fenv:10,fd:50,fs:90,ar:50,mode:2,port:12,l1p:3,l1r:80,l1fd:60}],
   ['supersaw pad',{c1:80,c2:110,aa:70,ad:90,ar:90,cut:85,res:5,fa:60,fenv:15,fs:80,fr:90,l1f:6,l1r:30}],
   ['hoover',{c1:110,c2:127,pdp:-40,pa:0,pd:58,pdst:0,cut:110,res:15,mode:2,port:30,l1p:6,l1r:70}],
   ['detune off (1 saw)',{c1:0,c2:0,cut:110}],
   ['saw stab',{c1:64,c2:90,cut:40,res:40,fenv:45,fd:45,fs:0,ad:50,as:0,ar:40}],
   ['tri mod pad',{w1:1,c1:50,c2:40,l1r:35,aa:60,ar:80,cut:100}],
   ['feedback lead',{w1:3,c1:60,c2:90,cut:90,res:30,port:10}],
   ['noise sweep',{w1:2,c1:70,c2:120,cut:127,l1w:0,l1r:20,l1f:0,aa:30,ar:80}],
   ['pwm strings',{w1:4,c1:30,c2:70,l1r:45,aa:50,ar:70,cut:95,res:5}],
   ['x-mod bell',{w1:6,c1:0,w2:2,o2r:19,xm:90,bal:-64,cut:120,ad:70,as:0,ar:70}],
   ['sync lead',{w1:5,c1:0,w2:0,o2r:12,sync:1,bal:63,pdp:30,pa:0,pd:55,pdst:1,cut:110,res:20,mode:2}],
   ['acid 24db',{c1:20,c2:30,fsl:1,cut:35,res:110,fenv:40,fd:40,fs:0,mode:1,ad:60,as:90}]],
  '디지털 내부 표본율, 필터 구조, 노브 값의 시간·주파수 곡선, TRIANGLE/SAW 모양과 FEEDBACK OSC 지연 길이, 피치 엔벨로프·LFO 범위는 근사(슈퍼 톱니 디튠·믹스 곡선은 Szabo 실측식)');
 if(m){m.code='JP–8K';m.name='jp-8000';}
 PANEL.jp8k.sec=[['lfo 1',[['w','l1w','wave'],['s','l1r','rate'],['s','l1fd','fade']]],['lfo 2',[['s','l2r','rate'],['s','l2d','depth'],['w','l2dst','dest']]],
  ['osc 1',[['w','w1','wave'],['s','c1','ctrl 1'],['s','c2','ctrl 2']]],['osc 2',[['w','w2','wave'],['w','sync','sync'],['s','o2r','range'],['s','o2f','fine']]],
  ['osc common',[['s','bal','balance'],['s','xm','x-mod'],['s','pdp','p.env'],['s','pa','a'],['s','pd','d']]],
  ['filter',[['w','ft','type'],['w','fsl','slope'],['s','cut','cutoff'],['s','res','reso'],['s','kf','key'],['s','fenv','env'],['s','fa','a'],['s','fd','d'],['s','fs','s'],['s','fr','r']]],
  ['amp',[['s','lvl','level'],['s','aa','a'],['s','ad','d'],['s','as','s'],['s','ar','r']]]];})();
