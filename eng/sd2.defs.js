/* ---- SID 6581/8580 (sd2): 레지스터 단위 그대로 (PW 12비트, ADSR 0–15, FC 11비트, RES 0–15, 볼륨 0–15) ---- */
(()=>{const OF=['off','on'];
 dedSP('sd2',{chip:['chip',0,1,0,'sel',['6581','8580']],sclk:['clock',0,1,0,'sel',['pal','ntsc']],
  wf:['waveform',0,7,2,'sel',['tri','saw','pulse','noise','tri+saw','tri+pls','saw+pls','t+s+p']],pw:['pulse width',0,4095,2048,'int'],
  pwm:['pw sweep depth',0,2047,0,'int'],pwr:['pw sweep rate',.05,8,1,'exp'],
  sa:['attack',0,15,0,'int'],sd:['decay',0,15,9,'int'],ss:['sustain',0,15,10,'int'],sr:['release',0,15,6,'int'],
  ring:['ring mod',0,1,0,'sel',OF],sync:['sync',0,1,0,'sel',OF],mods:['mod source',0,1,1,'sel',['prev voice','ratio (v3 off)']],mr:['mod ratio',0,7,1,'sel',['.5','1','1.5','2','3','4','5','7']],
  fmode:['filter',0,7,1,'sel',['off','lp','bp','hp','lp+bp','notch','bp+hp','lp+bp+hp']],fc:['cutoff fc',0,2047,1024,'int'],fres:['resonance',0,15,6,'int'],fsw:['fc sweep/frame',-64,64,0,'int'],
  svol:['volume',0,15,15,'int'],arpf:['arp frames',0,8,0,'int'],vib:['vibrato',0,1,0],tune:['tune',-24,24,0,'int'],mode:['voice',0,2,0,'sel',['poly','mono','legato']]});
 EK.sd2=['chip','sclk','wf','pw','pwm','pwr','sa','sd','ss','sr','ring','sync','mods','mr','fmode','fc','fres','fsw','svol','arpf','vib','gl','mode'];
 dedModel('sid','sd2',{chip:0,sclk:0,wf:2,pw:1600,sa:0,sd:9,ss:10,sr:6,fmode:1,fc:1100,fres:6,mods:1,mr:1,vol:.8},
  [['wave',['wf','pw','pwm','pwr']],['adsr',['sa','sd','ss','sr']],['mod',['ring','sync','mods','mr']],['filter',['fmode','fc','fres','fsw']],['chip',['chip','sclk','svol','arpf']],['perf',['vib','gl','mode','vol']]],
  [['hubbard bass',{wf:2,pw:1200,pwm:900,pwr:1.5,sa:0,sd:7,ss:6,sr:4,fc:700,fres:9,mode:1}],['arp chord',{wf:2,pw:2048,arpf:1,sd:8,ss:8,fmode:0}],
   ['sync lead',{wf:1,sync:1,mods:1,mr:4,fmode:1,fc:1400,fres:4,mode:2,gl:.04,vib:.15}],['noise drum',{wf:3,sa:0,sd:6,ss:0,sr:6,fmode:0}],
   ['ring bell',{wf:0,ring:1,mods:1,mr:6,sd:10,ss:0,sr:10,fmode:0}],['filter sweep',{wf:1,fmode:1,fc:1800,fres:12,fsw:-14,sd:10,ss:8}],
   ['8580 saw+tri',{chip:1,wf:4,fmode:0,sd:9,ss:9}],['6581 saw+tri',{chip:0,wf:4,fmode:0,sd:9,ss:9}],['8580 pwm pad',{chip:1,wf:2,pw:2048,pwm:1500,pwr:.4,sa:9,sd:9,ss:12,sr:10,fmode:1,fc:900,fres:5}],
   ['adsr bug stab',{wf:1,sa:0,sd:4,ss:0,sr:12,fmode:0}]],
  '결합 파형(이웃 비트 모델), 6581 필터 곡선(칩마다 다름, 거듭제곱 근사)과 포화, 실기 배선 모드의 링·싱크 소스 타이밍(1표본 이내)은 근사');
 const m=DED.sid;if(m){m.code='SID';m.name='mos 6581 / 8580 sid';m.xy=['fc','fres'];}})();
