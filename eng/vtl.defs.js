/* ---- Vital 스타일 (vtl) ---- 엔진은 eng/vtl.js. 화면 단위는 Hz, 초, 0–1 비율. 테이블·위치·레벨·필터 키 이름은 예전 wtx 엔진과 같게 둔다 */
(()=>{const SM=['none','vocode','formant scale','harm stretch','smear','random amps','low pass','high pass','phase disperse','shepard tone','time skew'],
  WM=o=>['none','sync','formant','quantize','bend','squeeze','pulse width','fm < '+o,'rm < '+o],
  ST=['normal','center drop 12','center drop 24','octave','2x octave','power chord','2x power','major','minor','harmonic','odd harmonic'],
  DS=['filter 1','filter 2','both','direct'],FM=['analog','dirty','ladder','digital','diode','formant','comb','phaser'],SL=['12 db','24 db'],LW=['sine','tri','saw','square','s&h','s&g'];
 const osc=(x,N,o,dt,lv)=>({['w'+x]:['osc '+N+' table',0,17,12,'sel',WTS],['p'+x]:['osc '+N+' frame',0,1,.5],['sm'+x]:['osc '+N+' spectral',0,10,0,'sel',SM],['sa'+x]:['osc '+N+' spec amt',0,1,0],
  ['wm'+x]:['osc '+N+' wave morph',0,8,0,'sel',WM(o)],['ww'+x]:['osc '+N+' morph amt',0,1,0],['uv'+x]:['osc '+N+' voices',1,16,1,'int'],['ud'+x]:['osc '+N+' detune',0,1,.2],
  ['st'+x]:['osc '+N+' stack',0,10,0,'sel',ST],['lv'+x]:['osc '+N+' level',0,1,lv],['oc'+x]:['osc '+N+' transpose',-48,48,0,'int'],['ds'+x]:['osc '+N+' dest',0,3,dt,'sel',DS]});
 const o=Object.assign(osc('a',1,'osc 2',0,.7),osc('b',2,'osc 1',0,0),{nz:['noise',0,1,0],dsn:['noise dest',0,3,0,'sel',DS],
  f1m:['filter 1 model',0,7,0,'sel',FM],f1s:['filter 1 style',0,1,1,'sel',SL],cut:['filter 1 cutoff',20,20000,5000,'exp'],res:['filter 1 reso',0,1,.15],f1b:['filter 1 blend',0,1,0],drv:['filter 1 drive',0,1,0],
  f2m:['filter 2 model',0,7,3,'sel',FM],f2s:['filter 2 style',0,1,0,'sel',SL],cut2:['filter 2 cutoff',20,20000,2000,'exp'],res2:['filter 2 reso',0,1,.15],f2b:['filter 2 blend',0,1,0],dr2:['filter 2 drive',0,1,0],
  fser:['filter 1 > 2',0,1,0,'sel',['off','on']],kt:['key track',0,1,.3],vc:['vel>cutoff',0,1,0],
  a:['env 1 attack',.001,10,.005,'exp'],d:['env 1 decay',.005,10,.6,'exp'],s:['env 1 sustain',0,1,.7],r:['env 1 release',.005,10,.4,'exp'],
  fa:['env 2 attack',.001,10,.005,'exp'],fd:['env 2 decay',.005,10,.5,'exp'],fs:['env 2 sustain',0,1,.3],fr:['env 2 release',.005,10,.4,'exp'],
  fe:['env 2>cutoff 1',-1,1,.3],fe2:['env 2>cutoff 2',-1,1,0],pea:['env 2>frame 1',-1,1,0],peb:['env 2>frame 2',-1,1,0],
  lr:['lfo 1 rate',.05,30,1,'exp'],ls:['lfo 1 shape',0,4,0,'sel',LFS],lpa:['lfo 1>frame 1',0,1,0],lpb:['lfo 1>frame 2',0,1,0],lcut:['lfo 1>cutoff 1',0,1,0],vib:['lfo 1>pitch',0,1,0],
  l2r:['lfo 2 rate',.05,30,1,'exp'],l2w:['lfo 2 shape',0,5,1,'sel',LW],l2s:['lfo 2>spectral',-1,1,0],l2c:['lfo 2>cutoff 2',0,1,0],
  wid:['stereo spread',0,1,.8],mode:['voice',0,2,0,'sel',['poly','mono','legato']],gl:['glide',0,1.5,0,'pow'],tune:['tune',-24,24,0,'int']});
 dedSP('vtl',o);EK.vtl=Object.keys(o).filter(k=>!COM.includes(k));
 const PG=[['osc 1',['wa','pa','sma','saa']],['osc 1 morph',['wma','wwa','lva','oca']],['osc 1 unison',['uva','uda','sta','dsa']],
  ['osc 2',['wb','pb','smb','sab']],['osc 2 morph',['wmb','wwb','lvb','ocb']],['osc 2 unison',['uvb','udb','stb','dsb']],
  ['filter 1',['f1m','cut','res','f1b']],['filter 1 b',['f1s','drv','kt','fser']],['filter 2',['f2m','cut2','res2','f2b']],['filter 2 b',['f2s','dr2','nz','dsn']],
  ['env 1',['a','d','s','r']],['env 2',['fa','fd','fs','fr']],['env 2 mod',['fe','fe2','pea','peb']],['lfo 1',['lr','ls','lpa','lcut']],['lfo 1 b / 2',['vib','lpb','l2r','l2w']],
  ['lfo 2 mod',['l2s','l2c','vc','wid']],['perf',['mode','gl','vol','tune']]];
 const AP='프레임 256표본(배음 128), 웨이브테이블 데이터(앱 표 18종), 스펙트럴 모프 곡선, frame spread·inharmonic stretch 없음, 필터 회로(공용 부품), 변조 행렬 대신 고정 목적지는 근사';
 const m=dedModel('vital','vtl',{wa:13,pa:.4,sma:3,saa:.2,lpa:.3,lr:.25,uva:3,uda:.15,wb:16,pb:.5,lvb:.35,ocb:12,f1m:0,f1s:1,cut:5000,res:.15,fe:.3,fd:.5,fs:.3,a:.005,d:.6,s:.7,r:.4,wid:.8,vol:.8},PG,
  [['mirror pad',{wma:5,wwa:.5,sma:8,saa:.4,a:.6,r:1.4,uva:5,uda:.2,lvb:.2,cut:3500}],
   ['harmonic pluck',{wa:13,pa:.2,pea:.6,fd:.3,fs:0,s:0,d:.5,r:.35,lvb:0,sma:0}],
   ['sync lead',{wma:1,wwa:.5,sma:0,mode:2,gl:.05,lvb:0,uva:2,uda:.1,cut:8000}],
   ['shepard rise',{wa:12,pa:.66,sma:9,saa:.5,l2s:.5,l2w:2,l2r:.15,lvb:0,uva:4,uda:.2,a:.3,r:1.2}],
   ['vocode sweep',{wa:5,pa:.3,sma:1,saa:.3,l2s:.3,l2r:.25,l2w:0,lvb:0,cut:7000}],
   ['comb bass',{wa:12,pa:.66,sma:0,lvb:0,uva:1,f1m:6,f1s:0,cut:262,kt:1,res:.75,mode:1,fe:0}],
   ['power stack',{wa:12,pa:.66,sma:0,uva:6,uda:.08,sta:5,lvb:0,cut:4000,res:.2}],
   ['dirty growl',{wa:14,pa:.5,sma:4,saa:.5,lvb:0,f1m:1,res:.6,cut:600,fe:.5,fd:.3,drv:.5,mode:1,lpa:.4,lr:2}],
   ['phaser pad',{wa:16,pa:.4,dsa:1,dsb:1,f2m:7,cut2:900,res2:.8,l2c:.6,l2r:.2,a:.5,r:1.3,uva:4,uda:.2}],
   ['skew keys',{wa:0,pa:.3,sma:10,saa:.6,lvb:0,uva:1,a:.002,d:.9,s:.3,r:.5}],
   ['random spectra',{wa:7,pa:.5,sma:5,saa:.8,lvb:0,uva:3,cut:9000}],
   ['formant filter',{wa:12,pa:.66,sma:0,lvb:0,uva:3,f1m:5,f1b:.2,cut:1000,res:.5}]],AP);
 /* 웨이브테이블 화면: 웨이브 모프를 예전 워프 그림 번호로(0 없음, 3 싱크, 5 pwm, 6 양자화, 1 벤드) */
 if(m){m.approx=AP;m.wxw=[0,3,3,6,1,1,5,7,0];}})();
