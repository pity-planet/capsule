/* ---- Korg microKORG (mkg) ---- 엔진은 eng/mkg.js. 값은 기기 표시 단위(사용 설명서의 범위 그대로) */
(()=>{const D=(l,d)=>[l,0,127,d??64,'int'],B=(l,d)=>[l,-63,63,d||0,'int'],OF=['off','on'];
 const SRC=['filter eg','amp eg','lfo 1','lfo 2','velocity','kbd track','pitch bend','mod wheel'],DST=['pitch','osc2 tune','osc1 ctrl 1','noise level','cutoff','amp','pan','lfo2 freq'];
 const o={mode:['voice assign',0,2,0,'sel',['poly','mono multi','mono single']],uni:['unison',0,1,0,'sel',OF],udt:['unison detune',0,99,10,'int'],
  tr:['transpose',-24,24,0,'int'],tune:['tune',-50,50,0,'int'],port:D('portamento',0),vib:B('vibrato int',0),
  o1w:['osc1 wave',0,6,0,'sel',['saw','square','triangle','sine','vox','dwgs','noise']],c1:D('control 1',0),c2:D('control 2',0),dwg:['dwgs',0,63,0,'sel',MKDN0()],
  o2w:['osc2 wave',0,2,0,'sel',['saw','square','triangle']],omod:['osc mod',0,3,0,'sel',['off','ring','sync','ringsync']],o2s:['semitone',-24,24,0,'int'],o2t:B('tune',0),
  m1:D('osc1 level',127),m2:D('osc2 level',0),mn:D('noise level',0),
  ft:['filter type',0,3,0,'sel',['-24db lpf','-12db lpf','-12db bpf','-12db hpf']],cut:D('cutoff',80),res:D('resonance',20),feg:B('filter eg int',0),fkt:B('filter key track',0),
  fa:D('eg1 attack',0),fd:D('eg1 decay',64),fs:D('eg1 sustain',64),fr:D('eg1 release',40),egr:['eg reset',0,1,0,'sel',OF],
  lvl:D('amp level',110),dist:['distortion',0,1,0,'sel',OF],aa:D('eg2 attack',0),ad:D('eg2 decay',64),as:D('eg2 sustain',127),ar:D('eg2 release',30),
  l1w:['lfo1 wave',0,3,0,'sel',['saw','square1','triangle','s&h']],l1f:D('lfo1 freq',60),l1k:['lfo1 key sync',0,2,0,'sel',['off','timbre','voice']],
  l2w:['lfo2 wave',0,3,2,'sel',['saw','square2','sine','s&h']],l2f:D('lfo2 freq',60),l2k:['lfo2 key sync',0,2,0,'sel',['off','timbre','voice']]};
 for(let i=1;i<=4;i++){o['ps'+i]=['patch'+i+' source',0,7,[2,3,0,7][i-1],'sel',SRC];o['pd'+i]=['patch'+i+' dest',0,7,[0,4,1,4][i-1],'sel',DST];o['pi'+i]=B('patch'+i+' int',0);}
 function MKDN0(){return ['synsine1','synsine2','synsine3','synsine4','synsine5','synsine6','synsine7','synbass1','synbass2','synbass3','synbass4','synbass5','synbass6','synbass7',
  'synwave1','synwave2','synwave3','synwave4','synwave5','synwave6','synwave7','synwave8','synwave9','5thwave1','5thwave2','5thwave3','digi1','digi2','digi3','digi4','digi5','digi6','digi7','digi8',
  'endless','e.piano1','e.piano2','e.piano3','e.piano4','organ1','organ2','organ3','organ4','organ5','organ6','organ7','clav1','clav2','guitar1','guitar2','guitar3','bass1','bass2','bass3','bass4','bass5',
  'bell1','bell2','bell3','bell4','voice1','voice2','voice3','voice4'].map((n,i)=>(i+1)+' '+n);}
 dedSP('mkg',o);EK.mkg=Object.keys(o).filter(k=>k!=='tune');
 const PG=[['voice',['mode','uni','udt','port']],['pitch',['tr','tune','vib','port']],['osc 1',['o1w','c1','c2','dwg']],['osc 2',['o2w','omod','o2s','o2t']],['mixer',['m1','m2','mn','dist']],
  ['filter',['ft','cut','res','feg']],['filter 2',['fkt','egr','lvl','vol']],['filter eg',['fa','fd','fs','fr']],['amp eg',['aa','ad','as','ar']],['lfo 1',['l1w','l1f','l1k','vib']],['lfo 2',['l2w','l2f','l2k','vib']],
  ['patch 1',['ps1','pd1','pi1',null]],['patch 2',['ps2','pd2','pi2',null]],['patch 3',['ps3','pd3','pi3',null]],['patch 4',['ps4','pd4','pi4',null]]];
 const m=dedModel('microkorg','mkg',{o1w:0,m1:127,m2:0,ft:0,cut:80,res:20,feg:0,aa:0,ad:64,as:127,ar:30,vib:20,vol:.8},PG,
  [['analog saw',{o2w:0,o2t:6,m2:100,cut:85,res:30,feg:30,fd:60,fs:60}],
   ['saw octave morph',{c1:0,c2:90,l1w:2,l1f:50,cut:100,feg:10}],
   ['pwm strings',{o1w:1,c1:30,c2:60,l1w:2,l1f:45,aa:60,ar:70,ft:1,cut:95}],
   ['tri fold lead',{o1w:2,c1:60,c2:40,l1f:70,mode:2,port:20,cut:110}],
   ['x-mod metal',{o1w:3,c1:70,o2w:0,o2s:7,o2t:10,cut:110,ad:70,as:0,ar:60,pi1:0}],
   ['vox choir',{o1w:4,c1:50,c2:30,ft:2,cut:85,res:40,aa:60,ar:80}],
   ['dwgs e.piano',{o1w:5,dwg:35,ad:80,as:0,ar:60,cut:110}],
   ['dwgs organ',{o1w:5,dwg:40,as:127,ar:10,cut:127}],
   ['endless',{o1w:5,dwg:34,aa:40,ar:60,cut:127}],
   ['noise reso pitch',{o1w:6,c1:24,c2:120,cut:127}],
   ['sync lead',{o1w:0,o2w:0,omod:2,o2s:12,m1:0,m2:127,ps3:0,pd3:1,pi3:40,fd:60,mode:2,port:15,cut:110}],
   ['ring bell',{o2w:1,omod:1,o2s:24,o2t:20,m1:30,m2:127,ad:80,as:0,ar:70,cut:120}],
   ['unison bass',{uni:1,udt:20,o2w:0,m2:100,cut:40,res:60,feg:45,fd:55,fs:20,ft:0}],
   ['dist lead',{dist:1,m2:90,o2t:8,cut:95,res:40,mode:2}],
   ['patch wah',{ps2:3,pd2:4,pi2:50,l2f:50,res:80,cut:60,ft:1}]],
  'DWGS·Vox 파형 데이터, 노브 값의 시간·주파수 곡선, 크로스 모듈·패치 세기 범위, 필터 구조와 공진 최대 동작, 디스토션 곡선은 근사. 레이어·보코더·아르페지에이터 없음');
 if(m){m.code='MKG–1';m.name='microkorg';}
 PANEL.microkorg.sec=[['osc 1',[['w','o1w','wave'],['k','c1','ctrl 1'],['k','c2','ctrl 2']]],['osc 2',[['w','o2w','wave'],['w','omod','mod'],['k','o2s','semi'],['k','o2t','tune']]],
  ['mixer',[['k','m1','osc 1'],['k','m2','osc 2'],['k','mn','noise']]],['filter',[['w','ft','type'],['k','cut','cutoff'],['k','res','reso'],['k','feg','eg int'],['k','fkt','key trk']]],
  ['amp eg',[['k','aa','a'],['k','ad','d'],['k','as','s'],['k','ar','r']]],['lfo',[['k','l1f','freq 1'],['k','l2f','freq 2'],['k','vib','vib']]]];})();
