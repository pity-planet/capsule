/* ---- Ableton Wavetable 스타일 (awt) ---- 엔진은 eng/awt.js. 테이블·위치·레벨·필터 키 이름은 예전 wtx 엔진과 같게 둔다 */
(()=>{const EM=['none','fm','classic','modern'],FT=['lowpass','highpass','bandpass','notch','morph'],FC=['clean','osr','ms2','smp','prd'],SL=['12 db','24 db'],OF=['off','on'],
  UM=['none','classic','shimmer','noise','phase sync','position spread','random note'],LW=['sine','tri','saw','square','s&h','s&g'];
 const osc=(x,N,lv,ps)=>({['w'+x]:['osc '+N+' wavetable',0,17,12,'sel',WTS],['p'+x]:['osc '+N+' position',0,1,ps],['wm'+x]:['osc '+N+' effect',0,3,0,'sel',EM],
  ['ww'+x]:['osc '+N+' fx 1 (tune/pw/warp)',0,1,0],['wx'+x]:['osc '+N+' fx 2 (amt/sync/fold)',0,1,0],['lv'+x]:['osc '+N+' gain',0,1,lv],['oc'+x]:['osc '+N+' semi',-36,36,0,'int'],['fi'+x]:['osc '+N+' detune',-50,50,0]});
 const flt=(x,N,c,on,t)=>({['f'+x+'o']:['filter '+N,0,1,on,'sel',OF],['f'+x+'t']:['filter '+N+' type',0,4,t,'sel',FT],['f'+x+'c']:['filter '+N+' circuit',0,4,0,'sel',FC],['f'+x+'s']:['filter '+N+' slope',0,1,1,'sel',SL],['f'+x+'m']:['filter '+N+' morph',0,1,0]});
 const o=Object.assign(osc('a',1,.8,.35),osc('b',2,0,.6),{sub:['sub gain',0,1,0],sbt:['sub tone',0,1,0],sbo:['sub octave',0,2,1,'sel',['0','-1','-2']]},
  flt(1,1,0,1,0),{cut:['filter 1 freq',20,20000,4000,'exp'],res:['filter 1 res',0,1,.25],drv:['filter 1 drive',0,1,0]},
  flt(2,2,0,0,1),{cut2:['filter 2 freq',20,20000,2000,'exp'],res2:['filter 2 res',0,1,.2],dr2:['filter 2 drive',0,1,0],
  frt:['filter routing',0,2,0,'sel',['serial','parallel','split']],kt:['key track',0,1,.3],vc:['vel>freq',0,1,0],
  umo:['unison',0,6,1,'sel',UM],uva:['unison voices',2,8,2,'int'],uda:['unison amount',0,1,.2],
  a:['amp attack',.001,10,.005,'exp'],d:['amp decay',.005,10,.6,'exp'],s:['amp sustain',0,1,.7],r:['amp release',.005,10,.4,'exp'],
  fa:['env 2 attack',.001,10,.005,'exp'],fd:['env 2 decay',.005,10,.5,'exp'],fs:['env 2 sustain',0,1,.3],fr:['env 2 release',.005,10,.4,'exp'],
  fe:['env 2>filter 1',-1,1,.3],pea:['env 2>osc 1 pos',-1,1,0],peb:['env 2>osc 2 pos',-1,1,0],
  lr:['lfo 1 rate',.05,30,1,'exp'],ls:['lfo 1 shape',0,4,0,'sel',LFS],lpa:['lfo 1>osc 1 pos',0,1,0],lpb:['lfo 1>osc 2 pos',0,1,0],lcut:['lfo 1>filter 1',0,1,0],vib:['lfo 1>pitch',0,1,0],
  l2r:['lfo 2 rate',.05,30,1,'exp'],l2w:['lfo 2 shape',0,5,1,'sel',LW],l2e:['lfo 2>osc effect',-1,1,0],l2c:['lfo 2>filter 2',0,1,0],
  wid:['stereo',0,1,.8],mode:['voice',0,2,0,'sel',['poly','mono','legato']],gl:['glide',0,1.5,0,'pow'],tune:['tune',-24,24,0,'int']});
 dedSP('awt',o);EK.awt=Object.keys(o).filter(k=>!COM.includes(k));
 const PG=[['osc 1',['wa','pa','wma','lva']],['osc 1 effect',['wwa','wxa','oca','fia']],['osc 2',['wb','pb','wmb','lvb']],['osc 2 effect',['wwb','wxb','ocb','fib']],
  ['sub',['sub','sbt','sbo','frt']],['filter 1',['f1t','cut','res','drv']],['filter 1 b',['f1c','f1s','f1m','f1o']],['filter 2',['f2t','cut2','res2','dr2']],['filter 2 b',['f2c','f2s','f2m','f2o']],
  ['unison',['umo','uva','uda','wid']],['amp env',['a','d','s','r']],['env 2',['fa','fd','fs','fr']],['env 2 mod',['fe','pea','peb','kt']],['lfo 1',['lr','ls','lpa','lcut']],['lfo 1 b / 2',['vib','lpb','l2r','l2w']],
  ['lfo 2 mod',['l2e','l2c','vc','gl']],['perf',['mode','vol','tune','gl']]];
 const AP='웨이브테이블 데이터(앱 표 18종), pw·warp·fold 곡선과 fm tune 범위, 회로(osr·ms2·smp·prd) 포화 모양, 엔벨로프 3과 곡선 없음, 고정 변조 목적지는 근사';
 const m=dedModel('wtable','awt',{wa:12,pa:.35,wb:13,pb:.6,lvb:.5,wma:2,wwa:.3,umo:1,uva:4,uda:.2,f1t:0,f1s:1,cut:4000,res:.25,fe:.3,a:.005,d:.6,s:.7,r:.4,vol:.8},PG,
  [['classic',{wma:0,umo:0}],
   ['shimmer pad',{umo:2,uva:8,uda:.4,a:.5,r:1.4,cut:5000}],
   ['pwm bass',{wma:2,wwa:.7,l2e:.25,l2r:.5,l2w:1,mode:1,cut:800,umo:0,lvb:0,sub:.5}],
   ['fm bell',{wa:12,pa:0,wma:1,wwa:.5,wxa:.5,lvb:0,umo:0,a:.001,d:1.2,s:0,r:1,cut:9000}],
   ['modern fold',{wma:3,wwa:.3,wxa:.5,lvb:0,umo:1,uva:3,uda:.15,cut:6000}],
   ['sync lead',{wma:2,wwa:0,wxa:.5,lvb:0,umo:1,uva:2,uda:.1,mode:2,gl:.05,cut:7000}],
   ['prd bass',{f1c:4,f1s:1,cut:400,res:.6,fe:.5,fd:.25,fs:.1,sub:.5,mode:1,umo:0,lvb:0}],
   ['ms2 squelch',{f1c:2,res:.8,cut:700,fe:.6,fd:.3,fs:.1,drv:.4,mode:1,umo:0,lvb:0}],
   ['split morph',{frt:2,f2o:1,f1t:0,cut:2500,f2t:4,f2m:.6,cut2:1200,res2:.4,lvb:.6,umo:1}],
   ['noise unison',{umo:3,uva:6,uda:.5,lvb:0,cut:5000}],
   ['position spread',{wa:16,pa:.5,umo:5,uva:6,uda:.6,lvb:0,a:.3,r:1.2}],
   ['random note keys',{umo:6,uva:4,uda:.5,lvb:0,a:.002,d:.8,s:.3,r:.5}]],AP);
 if(m){m.approx=AP;m.wxw=[0,7,5,1];}})();
