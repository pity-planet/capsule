/* ---- AY-3-8910 / YM2149 (ay8): 레지스터 단위 그대로 (TP·NP·EP 정수, 볼륨 0–15, R13 모양 0–15) ---- */
(()=>{const OF=['off','on'];
 const SH=['0 \\___','1 \\___','2 \\___','3 \\___','4 /___','5 /___','6 /___','7 /___','8 \\\\\\\\','9 \\___','10 \\/\\/','11 \\^^^','12 ////','13 /^^^','14 /\\/\\','15 /___'];
 dedSP('ay8',{chip:['chip',0,1,0,'sel',['ay-3-8910','ym2149']],clk:['clock',0,3,1,'sel',['1.0mhz cpc','1.7734 zx128','1.7898 msx','2.0mhz st']],
  ton:['tone',0,1,1,'sel',OF],non:['noise',0,1,0,'sel',OF],np:['noise period',0,31,1,'int'],lvl:['volume',0,15,15,'int'],
  hwe:['env mode (m)',0,1,0,'sel',['fixed vol','hw env']],esh:['env shape r13',0,15,8,'sel',SH],emd:['env period',0,1,1,'sel',['register ep','tone x ratio']],
  ep:['ep register',1,65535,600,'exp'],er:['env ratio',0,5,0,'sel',['1','2','4','8','16','32']],
  a:['soft attack',.001,4,.001,'exp'],d:['soft decay',.005,6,.3,'exp'],s:['soft sustain',0,1,1],r:['soft release',.005,6,.08,'exp'],vsen:['velocity',0,1,.5],
  frm:['driver frame',0,1,0,'sel',['50 hz','60 hz']],arpf:['arp frames',0,8,0,'int'],ster:['stereo',0,2,0,'sel',['mono','abc','acb']],vib:['vibrato',0,1,0],tune:['tune',-24,24,0,'int'],
  mode:['voice',0,2,0,'sel',['poly','mono','legato']]});
 EK.ay8=['chip','clk','ton','non','np','lvl','hwe','esh','emd','ep','er','a','d','s','r','vsen','frm','arpf','ster','vib','gl','mode'];
 dedModel('psg','ay8',{chip:0,clk:1,ton:1,non:0,np:1,lvl:15,hwe:0,esh:8,emd:1,er:0,a:.001,d:.3,s:1,r:.08,ster:1,vol:.8},
  [['chip',['chip','clk','ster','vol']],['mixer',['ton','non','np','lvl']],['hw envelope',['hwe','esh','emd','er']],['env reg',['ep','frm','arpf','vsen']],['soft env',['a','d','s','r']],['perf',['vib','gl','mode','tune']]],
  [['msx square',{chip:0,clk:2}],['zx arp chord',{clk:1,arpf:1,d:.6,s:.6}],['atari buzz bass',{chip:1,clk:3,hwe:1,esh:8,emd:1,er:0,mode:1}],['sync buzzer lead',{chip:1,clk:3,hwe:1,esh:10,emd:1,er:1,mode:2,gl:.05,vib:.15}],
   ['tri buzz',{hwe:1,esh:14,emd:1,er:1}],['env pluck',{hwe:1,esh:0,emd:0,ep:900,r:.3}],['noise snare',{ton:0,non:1,np:3,a:.001,d:.12,s:0,r:.05}],['hat',{ton:0,non:1,np:0,d:.04,s:0,r:.03}],
   ['tone+noise kick',{ton:1,non:1,np:20,d:.09,s:0,r:.05}],['cpc fade lead',{clk:0,d:1.5,s:.4,r:.4,frm:0}]],
  '엔벨로프 발생기를 보이스마다 따로 둔다(실기는 칩에 하나). 출력 아날로그 필터는 커플링만');
 const m=DED.psg;if(m){m.code='AY–3';m.name='ay-3-8910 / ym2149';m.xy=['np','lvl'];}})();
