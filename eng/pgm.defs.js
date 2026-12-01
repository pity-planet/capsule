/* ---- Pigments 스타일 (pgm) ---- 엔진은 eng/pgm.js. 엔진 1 = Wavetable(키 wa, pa …), 엔진 2 = Analog(키 a1w …). 레벨·옥타브·필터 키 이름은 예전 wtx 엔진과 같게 둔다 */
(()=>{const MT=['fm lin','fm exp','phase mod','ring mod'],AW=['saw','square','triangle','sine'],UM=['classic','super','chord'],
  FT=['multimode','sem','mini','jup-8','comb','phaser','formant'],LW=['sine','tri','saw','square','s&h','s&g'];
 const o={wa:['wt table',0,17,16,'sel',WTS],pa:['wt position',0,1,.3],wma:['wt mod type',0,3,0,'sel',MT],wwa:['wt mod amount',0,1,0],mdc:['modulator coarse',-24,48,0,'int'],
  pda:['phase distortion',0,1,0],wfa:['wavefold',0,1,0],uva:['wt unison',1,8,1,'int'],uda:['wt detune',0,1,.1],umo:['unison mode',0,2,0,'sel',UM],
  lva:['engine 1 volume',0,1,.8],oca:['engine 1 coarse',-36,36,0,'int'],e1f:['engine 1 filter mix',0,1,0],
  a1w:['osc 1 wave',0,3,0,'sel',AW],a2w:['osc 2 wave',0,3,0,'sel',AW],a3w:['osc 3 wave',0,3,3,'sel',AW],a2s:['osc 2 coarse',-24,24,0,'int'],a2d:['osc 2 fine',-50,50,7],a3s:['osc 3 coarse',-36,24,-12,'int'],
  apw:['pulse width',.05,.95,.5],asy:['osc 2 sync',0,1,0,'sel',['off','on']],afm:['osc 3 > fm',0,1,0],a1v:['osc 1 vol',0,1,.8],a2v:['osc 2 vol',0,1,0],a3v:['osc 3 vol',0,1,0],anz:['noise vol',0,1,0],
  lvb:['engine 2 volume',0,1,0],ocb:['engine 2 coarse',-36,36,0,'int'],e2f:['engine 2 filter mix',0,1,0],
  f1t:['filter 1 type',0,6,0,'sel',FT],cut:['filter 1 cutoff',20,20000,6000,'exp'],res:['filter 1 reso',0,1,.2],f1m:['filter 1 mode',0,1,0],drv:['filter 1 drive',0,1,0],
  f2t:['filter 2 type',0,6,1,'sel',FT],cut2:['filter 2 cutoff',20,20000,2000,'exp'],res2:['filter 2 reso',0,1,.2],f2m:['filter 2 mode',0,1,0],
  frt:['filter routing',0,1,0,'sel',['parallel','series']],kt:['key track',0,1,.3],vc:['vel>cutoff',0,1,0],
  a:['vca attack',.001,10,.02,'exp'],d:['vca decay',.005,10,.6,'exp'],s:['vca sustain',0,1,.7],r:['vca release',.005,10,1.2,'exp'],
  fa:['env 2 attack',.001,10,.005,'exp'],fd:['env 2 decay',.005,10,.8,'exp'],fs:['env 2 sustain',0,1,.3],fr:['env 2 release',.005,10,.5,'exp'],
  fe:['env 2>cutoff 1',-1,1,.3],fe2:['env 2>cutoff 2',-1,1,0],pea:['env 2>position',-1,1,0],
  lr:['lfo 1 rate',.05,30,1,'exp'],ls:['lfo 1 shape',0,4,0,'sel',LFS],lpa:['lfo 1>position',0,1,0],lcut:['lfo 1>cutoff 1',0,1,0],vib:['lfo 1>pitch',0,1,0],
  l2r:['lfo 2 rate',.05,30,1,'exp'],l2w:['lfo 2 shape',0,5,1,'sel',LW],l2a:['lfo 2>mod amt',-1,1,0],l2c:['lfo 2>cutoff 2',0,1,0],
  wid:['stereo width',0,1,.7],mode:['voice',0,2,0,'sel',['poly','mono','legato']],gl:['glide',0,1.5,0,'pow'],tune:['tune',-24,24,0,'int']};
 dedSP('pgm',o);EK.pgm=Object.keys(o).filter(k=>!COM.includes(k));
 const PG=[['wavetable',['wa','pa','lva','oca']],['wt modulation',['wma','wwa','mdc','pda']],['wt fold / unison',['wfa','uva','uda','umo']],
  ['analog osc',['a1w','a2w','a3w','apw']],['analog pitch',['a2s','a2d','a3s','asy']],['analog mix',['a1v','a2v','a3v','anz']],['analog engine',['lvb','ocb','afm','e2f']],
  ['filter 1',['f1t','cut','res','f1m']],['filter 2',['f2t','cut2','res2','f2m']],['routing',['frt','e1f','drv','kt']],
  ['vca env',['a','d','s','r']],['env 2',['fa','fd','fs','fr']],['env 2 mod',['fe','fe2','pea','vc']],['lfo 1',['lr','ls','lpa','lcut']],['lfo 2',['l2r','l2w','l2a','l2c']],['perf',['mode','gl','wid','vol']]];
 const AP='웨이브테이블 데이터(앱 표 18종), 위상 왜곡·웨이브폴드 곡선, 모듈레이터는 보이스마다 사인 하나, analog 엔진 유니슨·osc3 싱크 없음, sample·harmonic·utility 엔진 없음, 필터 모델(공용 부품), 고정 변조 목적지는 근사';
 /* wb·pb는 화면 표시용: 아날로그 엔진을 기본 파형 표의 톱니로 그린다 */
 const m=dedModel('pigments','pgm',{wa:16,pa:.2,pea:.6,fd:.8,fs:.3,lva:.8,lvb:.4,ocb:-12,a1w:0,uva:3,uda:.1,f1t:0,cut:6000,res:.2,a:.02,r:1.2,wb:12,pb:.66,vol:.8},PG,
  [['prism bells',{wa:16,pea:.8,wma:0,wwa:.25,mdc:19,a:.002,s:0,d:1.2,r:1,lvb:0}],
   ['soft pad',{a:.8,r:1.5,uva:5,uda:.3,lvb:.3,cut:3500,pea:0}],
   ['chord stab',{wa:17,oca:-24,d:.3,s:0,r:.4,lvb:0,pea:.3}],
   ['fm keys',{wa:12,pa:0,wma:0,wwa:.45,mdc:12,a:.002,d:1,s:.3,r:.6,lvb:0,uva:1,pea:0,fe:.2}],
   ['pd bass',{wa:12,pa:.66,pda:.7,uva:1,mode:1,f1t:2,cut:600,res:.3,fe:.5,fd:.3,fs:.1,lvb:.5,a1w:1,ocb:-12,pea:0,r:.3,a:.003}],
   ['fold lead',{wa:12,pa:0,wfa:.6,l2a:0,uva:2,uda:.08,mode:2,gl:.05,lvb:0,pea:.4,fd:.6,r:.4}],
   ['analog brass',{lva:0,lvb:.9,ocb:0,a1w:0,a2w:0,a2d:8,a2v:.8,f1t:3,f1m:1,cut:900,fe:.5,fa:.05,fd:.6,fs:.5,a:.03,r:.4}],
   ['fm sync',{lva:0,lvb:.9,ocb:0,asy:1,a1v:0,a2w:0,a2s:7,a2v:.9,afm:.35,a3s:-12,f1t:0,cut:5000,mode:1,r:.4}],
   ['super pad',{wa:12,pa:.66,umo:1,uva:7,uda:.45,a:.6,r:1.4,lvb:0,cut:4000,pea:0}],
   ['chord unison',{wa:12,pa:.66,umo:2,uva:3,uda:.1,lvb:0,d:.5,s:.2,r:.5,pea:0}],
   ['series formant',{frt:1,f1t:1,f1m:0,cut:3000,f2t:6,f2m:.3,cut2:1000,res2:.5,wa:12,pa:.66,lvb:0,pea:0,lpa:0}],
   ['comb pluck',{lva:.2,lvb:.6,ocb:0,a1v:0,anz:.6,f1t:4,cut:262,kt:1,res:.85,a:.001,d:.6,s:0,r:.4,pea:0}],
   ['phaser pad',{e1f:1,e2f:1,f2t:5,cut2:800,res2:.7,l2c:.6,l2r:.2,a:.5,r:1.3,uva:4,uda:.2}],
   ['ring mod fx',{wa:9,pa:.5,wma:3,wwa:.8,mdc:7,lvb:0,uva:1,l2a:.3,l2r:4,l2w:4}]],AP);
 if(m){m.approx=AP;m.wxw=[0,0,0,0];}})();
