/* ---- Novation Bass Station II (bs2) ---- 화면 단위: 0–127, 양 ±63, COARSE ±12반음, FINE ±100센트 */
(()=>{const OF=['off','on'],W=['sine','tri','saw','pulse'],RG=["16'","8'","4'","2'"],LW=['tri','saw','square','s&h'],U=(l,d)=>[l,0,127,d??0,'int'],B=l=>[l,-63,63,0,'int'];
 dedSP('bs2',{o1w:['osc 1 wave',0,3,2,'sel',W],o1r:['osc 1 range',0,3,1,'sel',RG],o1c:['osc 1 coarse',-12,12,0,'int'],o1f:['osc 1 fine',-100,100,0,'int'],o1pw:U('osc 1 pw',64),
  o2w:['osc 2 wave',0,3,2,'sel',W],o2r:['osc 2 range',0,3,1,'sel',RG],o2c:['osc 2 coarse',-12,12,0,'int'],o2f:['osc 2 fine',-100,100,0,'int'],o2pw:U('osc 2 pw',64),sync:['sync 1-2',0,1,0,'sel',OF],
  lp1:B('lfo1 → pitch'),mp:B('mod env → pitch'),lpw:B('lfo2 → pw'),mpw:B('mod env → pw'),
  sbo:['sub octave',0,1,0,'sel',['-1','-2']],sbw:['sub wave',0,2,2,'sel',['sine','narrow','square']],
  m1:U('osc 1',127),m2:U('osc 2'),msb:U('sub osc'),mn:U('noise'),mrm:U('ring mod'),
  ftp:['filter type',0,1,0,'sel',['classic','acid']],fsl:['slope',0,1,1,'sel',['12db','24db']],fsh:['shape',0,2,0,'sel',['lp','bp','hp']],
  ff:U('frequency',64),fq:U('resonance'),fod:U('overdrive'),fme:B('mod env depth'),fl2:B('lfo2 depth'),fkt:U('key track',64),fom:U('osc filter mod'),
  aa:U('amp attack'),ad:U('amp decay',64),as:U('amp sustain',127),ar:U('amp release',30),ma:U('mod attack'),md:U('mod decay',64),ms:U('mod sustain',64),mr:U('mod release',30),
  l1s:U('lfo1 speed',64),l1w:['lfo1 wave',0,3,0,'sel',LW],l1d:U('lfo1 delay'),l2s:U('lfo2 speed',40),l2w:['lfo2 wave',0,3,0,'sel',LW],l2d:U('lfo2 delay'),
  gl:U('glide'),dst:U('distortion'),tune:['tune',-1,1,0],mode:['trigger',1,2,1,'sel',['','multi','single']]});
 EK.bs2=['o1w','o1r','o1c','o1f','o1pw','o2w','o2r','o2c','o2f','o2pw','sync','lp1','mp','lpw','mpw','sbo','sbw','m1','m2','msb','mn','mrm','ftp','fsl','fsh','ff','fq','fod','fme','fl2','fkt','fom',
  'aa','ad','as','ar','ma','md','ms','mr','l1s','l1w','l1d','l2s','l2w','l2d','gl','dst','mode'];
 const I={o1w:2,o2w:3,o2f:8,m1:127,m2:90,msb:70,ff:50,fq:30,fme:30,md:50,ms:20,mr:30,ad:64,as:110,ar:25,fkt:64,mode:1,vol:.8};
 const m=dedModel('bassstation','bs2',I,
  [['osc 1',['o1w','o1r','o1c','o1pw']],['osc 2',['o2w','o2r','o2c','o2f']],['osc mod',['sync','lp1','mp','o2pw']],['pw mod',['lpw','mpw','o1f','sbo']],['mixer',['m1','m2','msb','sbw']],['mixer 2',['mn','mrm','fod','dst']],
   ['filter',['ftp','ff','fq','fme']],['filter 2',['fsl','fsh','fkt','fl2']],['amp env',['aa','ad','as','ar']],['mod env',['ma','md','ms','mr']],['lfo 1',['l1s','l1w','l1d','fom']],['lfo 2',['l2s','l2w','l2d','gl']],['perf',['mode','tune','vol',null]]],
  [['acid line',{ftp:1,o2w:2,m2:0,msb:0,ff:48,fq:110,fme:58,md:70,ms:0,ad:60,as:70,gl:30,fod:30,mode:2}],
   ['classic sub',{m2:0,msb:127,sbw:0,ff:35,fq:10,fme:20,md:45,ms:30}],
   ['ring growl',{o2c:7,mrm:100,m2:40,ff:55,fq:50,fod:60,fme:25,dst:30}],
   ['sync lead',{sync:1,o2r:2,o2c:5,m1:0,m2:127,mp:0,ff:80,fq:30,fme:15,gl:20,l1s:70,lp1:2,l1d:60}],
   ['bp wah',{fsh:1,fsl:0,ff:50,fq:90,fl2:30,l2s:50,m2:80,msb:40}],
   ['hp pluck',{fsh:2,ff:40,fq:70,fme:-30,md:45,ms:0,ad:55,as:0,ar:40}],
   ['pwm bass',{o1w:3,o2w:3,lpw:30,l2s:35,o1pw:64,o2pw:64,m2:100,ff:45,fq:40,fme:25,md:50,ms:20}],
   ['distorted acid',{ftp:1,ff:40,fq:115,fme:60,md:65,ms:0,dst:90,fod:60,ad:55,as:60}],
   ['self-osc classic',{m1:0,m2:0,msb:0,fq:127,ff:70,fkt:127,fme:0,vol:1.2}]],
  '0–127 눈금과 실제 값, CLASSIC 필터 구조(상태 변수 2단), 오버드라이브·디스토션 곡선, 서브 좁은 펄스 폭은 근사');
 m.code='BS–II';m.name='bass station ii';
 PANEL.bassstation.sec=[['osc 1',[['w','o1w','wave'],['w','o1r','range'],['k','o1c','coarse'],['k','o1pw','pw']]],['osc 2',[['w','o2w','wave'],['w','o2r','range'],['k','o2c','coarse'],['k','o2f','fine'],['w','sync','sync']]],
  ['mixer',[['k','m1','osc 1'],['k','m2','osc 2'],['k','msb','sub'],['k','mn','noise'],['k','mrm','ring']]],
  ['filter',[['w','ftp','type'],['w','fsl','slope'],['w','fsh','shape'],['k','ff','freq'],['k','fq','res'],['k','fod','drive'],['k','fme','env']]],
  ['envelopes',[['k','aa','a'],['k','ad','d'],['k','as','s'],['k','ar','r'],['k','md','mod d']]],['lfo',[['k','l1s','1'],['k','l2s','2']]],['fx',[['k','dst','dist'],['k','gl','glide']]]];})();
