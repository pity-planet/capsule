/* ---- Korg minilogue (회로 재현) ---- 엔진은 eng/mlg.js. 노브는 실기처럼 0–1023 */
(()=>{const OF=['off','on'],OC=["16'","8'","4'","2'"],WV=['square','triangle','saw'],Q=(l,d)=>[l,0,1023,d??0,'int'];
 const o={o1o:['vco1 octave',0,3,1,'sel',OC],o1w:['vco1 wave',0,2,2,'sel',WV],o1p:['vco1 pitch',-1200,1200,0,'int'],o1s:Q('vco1 shape'),
  o2o:['vco2 octave',0,3,1,'sel',OC],o2w:['vco2 wave',0,2,2,'sel',WV],o2p:['vco2 pitch',-1200,1200,0,'int'],o2s:Q('vco2 shape'),
  xm:Q('cross mod depth'),peg:['pitch eg int',-4800,4800,0,'int'],syn:['sync',0,1,0,'sel',OF],rng:['ring',0,1,0,'sel',OF],
  m1:Q('vco1 level',1023),m2:Q('vco2 level',0),nz:Q('noise'),cut:Q('cutoff',600),res:Q('resonance'),eg:['eg int',-100,100,0,'int'],ft:['filter type',0,1,0,'sel',['2-pole','4-pole']],
  kt:['key track',0,2,2,'sel',['0%','50%','100%']],vf:['velocity',0,2,0,'sel',['0%','50%','100%']],
  aa:Q('amp attack'),ad:Q('amp decay',512),as:Q('amp sustain',1023),ar:Q('amp release',300),ea:Q('eg attack'),ed:Q('eg decay',512),es:Q('eg sustain',512),er:Q('eg release',300),
  lw:['lfo wave',0,2,1,'sel',WV],lem:['lfo eg mod',0,2,0,'sel',['off','rate','int']],lr:Q('lfo rate',512),li:Q('lfo int'),lt:['lfo target',0,2,0,'sel',['cutoff','shape','pitch']],lks:['lfo key sync',0,1,0,'sel',OF],
  vm:['voice mode',0,4,0,'sel',['poly','duo','unison','mono','chord']],vmd:Q('voice mode depth'),
  dh:Q('delay hi pass'),dt:Q('delay time',500),df:Q('delay feedback',400),dr:['delay routing',0,2,0,'sel',['bypass','pre filter','post filter']],
  av:['amp velocity',0,127,0,'int'],gl:['portamento',0,1.5,0,'pow'],tune:['tune',-12,12,0]};
 dedSP('mlg',o);EK.mlg=Object.keys(o).filter(x=>x!=='tune');
 const I={o1w:2,o2w:2,o2p:9,m1:1023,m2:700,cut:520,res:250,eg:40,ft:0,ea:0,ed:550,es:300,er:350,aa:0,ad:600,as:900,ar:400,vol:.8};
 const m=dedModel('minilogue','mlg',I,
  [['vco 1',['o1o','o1w','o1p','o1s']],['vco 2',['o2o','o2w','o2p','o2s']],['vco 2 mod',['xm','peg','syn','rng']],['mixer',['m1','m2','nz','ft']],['filter',['cut','res','eg','kt']],
   ['amp eg',['aa','ad','as','ar']],['eg',['ea','ed','es','er']],['lfo',['lw','lr','li','lt']],['lfo 2',['lem','lks','vf','av']],['voice',['vm','vmd','gl','vol']],['delay',['dh','dt','df','dr']]],
  [['poly sweep',{ft:1,cut:300,res:300,eg:70,ea:500,ed:750,es:300,er:600,aa:350,as:1023,ar:600,o2p:7}],
   ['duo lead',{vm:1,vmd:500,ft:1,cut:600,res:350,eg:30,ed:500,es:500,lt:2,lr:600,li:40}],
   ['unison bass',{vm:2,vmd:300,o1o:0,o2o:0,ft:1,cut:300,res:400,eg:50,ed:450,es:100,ad:500,as:700,ar:200}],
   ['mono sub',{vm:3,vmd:800,o1o:1,ft:1,cut:450,res:300,eg:40,ed:500,es:200}],
   ['chord stab m7',{vm:4,vmd:400,ft:0,cut:450,res:350,eg:60,ed:520,es:0,ad:560,as:0,ar:450,dr:2,dt:420,df:420,dh:200}],
   ['sync sweep',{syn:1,m1:0,m2:1023,o2o:2,peg:2400,ed:600,es:0,cut:800,ft:1}],
   ['cross mod bell',{xm:500,o1w:1,o2w:1,o2o:2,o2p:0,m1:0,m2:1023,cut:900,eg:0,ad:650,as:0,ar:650}],
   ['ring metal',{rng:1,o2o:2,o2p:300,m1:0,m2:1023,cut:850,ad:620,as:0,ar:600}],
   ['pwm pad',{o1w:0,o2w:0,o1s:500,o2s:300,lt:1,lr:350,li:500,cut:600,eg:20,aa:500,as:1023,ar:650,dr:1,dt:600,df:500,dh:300}],
   ['fold tri',{o1w:1,o1s:700,o2w:1,o2s:400,o2p:5,lt:1,lr:300,li:300,cut:900,eg:0}],
   ['delay pluck',{ft:1,cut:350,res:500,eg:60,ed:480,es:0,ad:520,as:0,ar:500,dr:2,dt:600,df:600,dh:150,vf:2,av:60}]],
  '삼각·톱니 SHAPE 모양, 사각 폭 범위, CROSS MOD 방식과 깊이, 필터 모델(자기 발진 없음), 노브 0–1023의 시간·주파수 환산, LFO·VELOCITY 깊이는 근사. DELAY·ARP·SIDE CHAIN 보이스 모드와 POLY INVERT는 없음');
 if(m){m.fx=null;m.code='MLG–4';m.name='minilogue';}
 PANEL.minilogue.sec=[['vco 1',[['w','o1o','oct'],['w','o1w','wave'],['k','o1p','pitch'],['k','o1s','shape']]],['vco 2',[['w','o2o','oct'],['w','o2w','wave'],['k','o2p','pitch'],['k','o2s','shape']]],
  ['vco 2 mod',[['k','xm','cross'],['k','peg','eg'],['w','syn','sync'],['w','rng','ring']]],['mixer',[['k','m1','1'],['k','m2','2'],['k','nz','nz']]],['filter',[['k','cut','cut'],['k','res','res'],['k','eg','eg'],['w','ft','pole']]],
  ['amp eg',[['k','aa','a'],['k','ad','d'],['k','as','s'],['k','ar','r']]],['eg',[['k','ea','a'],['k','ed','d'],['k','es','s'],['k','er','r']]],['lfo',[['k','lr','rate'],['k','li','int']]],['delay',[['k','dt','time'],['k','df','fb']]]];})();
