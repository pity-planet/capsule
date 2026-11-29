/* ---- Oberheim Matrix-1000 / Matrix-6 (mtx) ---- 실기 단위: 0–63, VCF 주파수 0–127, 양 ±63, DETUNE ±31 */
(()=>{const OF=['off','on'],I6=l=>[l,0,63,0,'int'],B6=l=>[l,-63,63,0,'int'],WS=['off','pulse','wave','both'];
 const MS=['off','env 1','env 2','env 3','lfo 1','lfo 2','ramp 1','ramp 2','keyboard','velocity','tracking','lever 2'];
 const MD=['off','dco1 freq','dco1 pw','dco1 shape','dco2 freq','dco2 pw','dco2 shape','mix','vcf fm','vcf freq','vcf res','vca 1','vca 2','lfo1 speed','lfo1 amp','lfo2 speed','lfo2 amp','env1 attack','env1 decay','env1 amp','portamento'];
 const o={d1f:I6('dco1 freq'),d1l:B6('dco1 lfo1 fm'),d1y:['dco1 sync',0,1,0,'sel',OF],d1w:I6('dco1 pw'),d1p:B6('dco1 lfo2 pwm'),d1s:I6('dco1 shape'),d1v:['dco1 wave',0,3,2,'sel',WS],
  d2f:I6('dco2 freq'),d2l:B6('dco2 lfo1 fm'),d2d:['dco2 detune',-31,31,0,'int'],d2w:I6('dco2 pw'),d2p:B6('dco2 lfo2 pwm'),d2s:I6('dco2 shape'),d2v:['dco2 wave',0,4,2,'sel',[...WS,'noise']],
  mix:I6('mix'),ff:['vcf freq',0,127,64,'int'],fr:I6('vcf res'),fe1:B6('vcf env1'),fkb:I6('vcf kbd'),ffm:I6('vcf fm'),ffe:B6('fm env3'),
  v1:I6('vca1 volume'),v1v:B6('vca1 velocity'),va2:I6('vca2 env2'),port:I6('portamento'),
  l1sp:I6('lfo1 speed'),l1w:['lfo1 wave',0,5,0,'sel',['tri','up saw','down saw','square','random','noise']],l1t:['lfo1 trig',0,1,0,'sel',OF],l1amp:I6('lfo1 amp'),
  l2sp:I6('lfo2 speed'),l2w:['lfo2 wave',0,5,0,'sel',['tri','up saw','down saw','square','random','noise']],l2t:['lfo2 trig',0,1,0,'sel',OF],l2amp:I6('lfo2 amp'),
  r1:I6('ramp1 rate'),r2:I6('ramp2 rate'),tin:['track input',0,3,0,'sel',['keyboard','lfo 1','env 1','velocity']],t1:I6('track 1'),t2:I6('track 2'),t3:I6('track 3'),t4:I6('track 4'),t5:I6('track 5')};
 for(let i=1;i<=3;i++){Object.assign(o,{['e'+i+'dl']:I6('env'+i+' delay'),['e'+i+'a']:I6('env'+i+' attack'),['e'+i+'d']:I6('env'+i+' decay'),['e'+i+'s']:I6('env'+i+' sustain'),['e'+i+'r']:I6('env'+i+' release'),['e'+i+'amp']:I6('env'+i+' amp')});}
 for(let i=1;i<=4;i++){Object.assign(o,{['m'+i+'s']:['mod '+i+' source',0,MS.length-1,0,'sel',MS],['m'+i+'a']:B6('mod '+i+' amount'),['m'+i+'d']:['mod '+i+' dest',0,MD.length-1,0,'sel',MD]});}
 dedSP('mtx',o);EK.mtx=Object.keys(o);
 const E=(i,dl,a,d,s,r,amp)=>({['e'+i+'dl']:dl,['e'+i+'a']:a,['e'+i+'d']:d,['e'+i+'s']:s,['e'+i+'r']:r,['e'+i+'amp']:amp});
 const I=Object.assign({d1f:12,d1v:2,d1s:0,d1w:31,d2f:12,d2v:2,d2s:0,d2w:31,d2d:3,mix:31,ff:64,fr:0,fe1:30,fkb:32,v1:63,v1v:0,va2:63,l1sp:30,l1amp:63,l2sp:25,l2amp:63,r1:30,r2:30,t1:0,t2:16,t3:32,t4:48,t5:63,vol:.8},
  E(1,0,0,30,32,20,63),E(2,0,0,30,63,20,63),E(3,0,0,30,0,20,63));
 const m=dedModel('matrix','mtx',I,
  [['dco1',['d1f','d1v','d1s','d1w']],['dco1 mod',['d1l','d1p','d1y','mix']],['dco2',['d2f','d2v','d2s','d2w']],['dco2 mod',['d2d','d2l','d2p','port']],
   ['vcf',['ff','fr','fe1','fkb']],['vcf fm',['ffm','ffe','v1v','va2']],['env1',['e1a','e1d','e1s','e1r']],['env2',['e2a','e2d','e2s','e2r']],['env3',['e3a','e3d','e3s','e3r']],
   ['env delay/amp',['e1dl','e2dl','e3dl','e1amp']],['lfo1',['l1sp','l1w','l1t','l1amp']],['lfo2',['l2sp','l2w','l2t','l2amp']],['ramp/track',['r1','r2','tin','t3']],['track pts',['t1','t2','t4','t5']],
   ['matrix 1',['m1s','m1a','m1d','v1']],['matrix 2',['m2s','m2a','m2d','e2amp']],['matrix 3',['m3s','m3a','m3d','e3amp']],['matrix 4',['m4s','m4a','m4d','vol']]],
  [['brass',Object.assign({d2d:4,ff:40,fr:8,fe1:40,fkb:40,d1l:1,d2l:1,l1sp:38,m1s:6,m1a:6,m1d:9},E(1,0,14,32,40,22,63),E(2,0,10,30,58,22,63))],
   ['strings',Object.assign({d1v:1,d2v:1,d1w:24,d2w:40,d1p:10,d2p:-10,l2sp:20,d2d:6,ff:62,fr:4,fe1:8,l1sp:34,d1l:1,d2l:1,l1amp:30},E(1,0,30,40,50,36,63),E(2,0,28,30,63,36,63))],
   ['sync sweep',Object.assign({d1y:1,d1f:24,d2f:12,ff:90,fr:10,fe1:10,m1s:1,m1a:40,m1d:1},E(1,0,0,36,0,24,63),E(2,0,0,40,55,20,63))],
   ['pwm bass',Object.assign({d1f:0,d2f:0,d1v:1,d2v:2,d2s:0,d1p:20,l2sp:18,ff:30,fr:20,fe1:44,fkb:48,v1v:20},E(1,0,0,26,10,16,63),E(2,0,0,30,50,14,63))],
   ['vcf fm growl',Object.assign({d2f:5,ffm:30,ffe:25,ff:46,fr:30,fe1:20},E(1,0,0,30,20,20,63),E(2,0,0,30,63,20,63),E(3,0,5,34,10,20,63))],
   ['ramp swell',Object.assign({d2d:7,ff:40,fe1:0,m1s:6,m1a:50,m1d:9,m2s:7,m2a:30,m2d:14,d1l:4,l1sp:36,l1amp:0,r1:40,r2:44},E(2,0,20,30,63,34,63))],
   ['track keys',Object.assign({tin:0,t1:63,t2:40,t3:20,t4:30,t5:63,m1s:10,m1a:40,m1d:9,ff:36,fr:14,fe1:24},E(1,0,0,30,10,22,63),E(2,0,0,34,0,24,63))],
   ['random sh',Object.assign({l2w:4,l2sp:44,m1s:5,m1a:35,m1d:9,ff:50,fr:40,fe1:0})],
   ['delay vibrato lead',Object.assign({port:20,ff:70,fr:16,fe1:16,d1l:3,d2l:3,l1sp:40,l1amp:0,r1:42,m1s:6,m1a:63,m1d:14},E(1,0,0,30,40,20,63))]],
  '시간·속도 눈금, 목적지별 양 환산, DCO FREQ와 DETUNE 단위, 매트릭스 칸 수(실기 10칸)는 근사');
 m.code='MTX–1000';m.name='matrix-1000';})();
