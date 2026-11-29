/* ---- ARP Odyssey (회로 재현) ---- 엔진은 eng/ody.js. 슬라이더 0–10 */
(()=>{const OF=['off','on'],o={o1c:['vco-1 coarse',-36,36,0],o1f:['vco-1 fine',-1,1,0],o1k:['vco-1 kybd',0,1,0,'sel',['kybd','lf']],
  f1a:K10('vco-1 fm a',0),f1as:['vco-1 fm a src',0,1,0,'sel',['lfo sine','lfo square']],f1b:K10('vco-1 fm b',0),f1bs:['vco-1 fm b src',0,1,0,'sel',['s/h','adsr']],
  pw1:K10('vco-1 pw',0),pm1:K10('vco-1 pwm',0),pm1s:['vco-1 pwm src',0,1,0,'sel',['lfo','adsr']],
  o2c:['vco-2 coarse',-36,36,0],o2f:['vco-2 fine',-1,1,0],syn:['sync',0,1,0,'sel',OF],
  f2a:K10('vco-2 fm a',0),f2as:['vco-2 fm a src',0,1,0,'sel',['lfo sine','lfo square']],f2b:K10('vco-2 fm b',0),f2bs:['vco-2 fm b src',0,1,0,'sel',['s/h','adsr']],
  pw2:K10('vco-2 pw',0),pm2:K10('vco-2 pwm',0),pm2s:['vco-2 pwm src',0,1,0,'sel',['lfo','adsr']],
  m0:K10('noise/ring',0),m0s:['mixer 1',0,1,0,'sel',['noise','ring mod']],m1:K10('vco-1',10),m1s:['mixer 2',0,1,0,'sel',['saw','square']],m2:K10('vco-2',0),m2s:['mixer 3',0,1,0,'sel',['saw','square']],
  nzc:['noise',0,1,0,'sel',['white','pink']],sh1:K10('s/h vco-1',0),sh1s:['s/h in 1',0,1,0,'sel',['vco-1 saw','vco-1 square']],sh2:K10('s/h in 2',10),sh2s:['s/h in 2 src',0,1,0,'sel',['noise','vco-2 square']],
  shc:['s/h trigger',0,1,0,'sel',['lfo','kybd']],lag:K10('s/h lag',0),lfr:K10('lfo speed',5),hpf:K10('hpf',0),
  cut:K10('vcf freq',6),res:K10('vcf res',0),rev:['vcf',0,1,1,'sel',['rev i 4023 12db','rev iii 4075 24db']],
  fk:K10('vcf fm 1',10),fks:['vcf fm 1 src',0,1,0,'sel',['kybd cv','s/h mixer']],fm:K10('vcf fm 2',0),fms:['vcf fm 2 src',0,1,0,'sel',['s/h','lfo sine']],fe:K10('vcf fm 3',4),fes:['vcf fm 3 src',0,1,0,'sel',['adsr','ar']],
  a:K10('adsr attack',0),d:K10('adsr decay',5),s:K10('adsr sustain',7),r:K10('adsr release',3),adt:['adsr trigger',0,1,0,'sel',['kybd','lfo repeat']],
  ara:K10('ar attack',0),arr:K10('ar release',3),art:['ar trigger',0,1,0,'sel',['kybd','lfo repeat']],vca:['vca',0,1,0,'sel',['ar','adsr']],gain:K10('vca gain',0),
  gl:['portamento',0,1.5,0,'pow'],tune:['tune',-1,1,0]};
 dedSP('ody',o);EK.ody=Object.keys(o).filter(x=>x!=='tune');
 const I={m1:10,m2:8,m2s:0,o2c:0,o2f:.1,cut:6,res:2,fe:4,fk:10,a:0,d:5,s:6,r:3,ara:0,arr:3,vca:0,rev:1,vol:.8};
 const m=dedModel('odyssey','ody',I,
  [['vco-1',['o1c','o1f','o1k','m1']],['vco-1 mod',['f1a','f1as','f1b','f1bs']],['vco-1 pw',['pw1','pm1','pm1s','m1s']],['vco-2',['o2c','o2f','syn','m2']],['vco-2 mod',['f2a','f2as','f2b','f2bs']],['vco-2 pw',['pw2','pm2','pm2s','m2s']],
   ['noise/ring',['m0','m0s','nzc','hpf']],['s/h',['sh1','sh1s','sh2','sh2s']],['s/h 2',['shc','lag','lfr',null]],['vcf',['cut','res','rev','fk']],['vcf mod',['fks','fm','fms','fe']],['adsr',['a','d','s','r']],['ar',['ara','arr','art','adt']],['vca',['vca','gain','fes','gl']],['out',['vol','tune',null,null]]],
  [['sync lead',{syn:1,m1:0,m2:10,o2c:12,f2b:3,f2bs:1,d:6,s:3,cut:7,res:3,fe:3,gl:.05,f1a:.15,f2a:.15,lfr:6}],
   ['duo strings',{m1s:1,m2s:1,pw1:3,pw2:3,pm1:5,pm2:5,lfr:4,m2:10,o2f:.08,cut:6,res:1,fe:2,a:4,s:9,r:5,vca:1}],
   ['ring bells',{m0:10,m0s:1,m1:0,m2:0,o2c:7,cut:8,res:1,fe:0,ara:0,arr:6,vca:0,m1s:1,m2s:1}],
   ['sample & hold',{sh2:10,sh2s:0,shc:0,lfr:7,fm:6,fms:0,res:7,cut:5.2,fe:0,vca:1,s:10,r:3}],
   ['s/h pitch',{f1b:4,f1bs:0,f2b:4,f2bs:0,lfr:6,m2:0,res:3,cut:6,vca:1,s:10}],
   ['bass',{o1c:-12,o2c:-12,o2f:.12,m2:9,rev:1,cut:3,res:3,fe:6,d:4.5,s:2,r:2,vca:1}],
   ['rev i squelch',{rev:0,cut:3,res:8,fe:6,d:5,s:1,vca:1}],
   ['zap',{f1b:6,f1bs:1,m2:0,d:4,s:0,cut:6,res:5,fe:4,vca:1,r:3}],
   ['noise wind',{m0:10,m0s:0,nzc:1,m1:0,m2:0,res:8,cut:4,fm:5,fms:1,lfr:2,fe:0,vca:1,a:6,s:10,r:6}],
   ['lfo repeat',{adt:1,lfr:5,vca:1,d:4,s:0,cut:4,res:5,fe:5,r:3}],
   ['x-or growl',{m0:10,m0s:1,m1:5,m1s:1,m2:0,o2c:-5,o2f:.2,cut:4,res:4,fe:5,d:5,s:4,vca:1}]],
  'LFO 속도 범위, HPF 기울기·범위, S/H LAG 범위, VCF 변조 최대 깊이, 4075·4023 필터를 래더·SVF 모델로 대신함, COARSE 범위는 근사. Rev I 2극 필터는 스위치로 고른다');
 if(m){m.code='ODY–3';m.name='arp odyssey';}
 PANEL.odyssey.sec=[['vco-1',[['s','o1c','crs'],['s','o1f','fine'],['s','f1a','fm a'],['s','f1b','fm b'],['s','pw1','pw'],['s','pm1','pwm']]],['vco-2',[['s','o2c','crs'],['s','o2f','fine'],['w','syn','sync'],['s','f2a','fm a'],['s','f2b','fm b'],['s','pw2','pw']]],
  ['mixer',[['s','m0','nz/rm'],['s','m1','1'],['s','m2','2']]],['s/h',[['s','sh1','in 1'],['s','sh2','in 2'],['s','lfr','lfo']]],['hpf',[['s','hpf','hpf']]],['vcf',[['s','cut','freq'],['s','res','res'],['s','fk','fm 1'],['s','fm','fm 2'],['s','fe','fm 3']]],
  ['adsr',[['s','a','a'],['s','d','d'],['s','s','s'],['s','r','r']]],['ar',[['s','ara','a'],['s','arr','r']]],['vca',[['w','vca','env'],['s','gain','gain']]]];})();
