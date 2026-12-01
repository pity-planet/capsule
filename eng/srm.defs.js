/* ---- Serum 스타일 (srm) ---- 엔진은 eng/srm.js. 화면 단위는 원래 제품처럼 Hz, 초, 0–1 비율.
   키 이름(wa, pa, wma, cut, ft …)과 앞쪽 번호는 예전 공용 wtx 엔진과 같게 두어 저장된 프로젝트와 웨이브테이블 화면이 그대로 맞는다 */
(()=>{const SRW=['off','bend +','bend -','sync','mirror','pwm','quantize','fm (b)','sync win','bend +/-','asym +','asym -','asym +/-','flip','am (b)','rm (b)'],
  SRWB=SRW.map(x=>x.replace('(b)','(a)')),
  SRF=['low 12','low 24','low 18','high 12','band 12','notch 12','mg low 6','mg low 12','mg low 18','mg low 24','low 6','high 24','band 24','peak 12','notch 24','comb +','comb -','phaser','formant','dbl notch'],
  OF=['off','on'],LW=['sine','tri','saw','square','s&h','s&g'];
 const osc=(x,L,W)=>({['w'+x]:['osc '+L+' table',0,17,12,'sel',WTS],['p'+x]:[L+' wt pos',0,1,.66],['wm'+x]:[L+' warp',0,15,0,'sel',W],['ww'+x]:[L+' warp amt',0,1,0],
  ['uv'+x]:[L+' unison',1,16,1,'int'],['ud'+x]:[L+' detune',0,1,.25],['bl'+x]:[L+' blend',0,1,.75],['lv'+x]:[L+' level',0,1,L==='a'?.75:0],
  ['oc'+x]:[L+' semi',-36,36,0,'int'],['fi'+x]:[L+' fine',-100,100,0],['ph'+x]:[L+' phase',0,1,.5],['rd'+x]:[L+' rand',0,1,1]});
 const o=Object.assign(osc('a','a',SRW),osc('b','b',SRWB),{
  sub:['sub level',0,1,0],sbw:['sub shape',0,5,0,'sel',['sine','round rect','triangle','saw','square','pulse']],sbo:['sub octave',-3,1,-1,'int'],nz:['noise',0,1,0],nzc:['noise color',0,1,1],
  fla:['a > filter',0,1,1,'sel',OF],flb:['b > filter',0,1,1,'sel',OF],fls:['sub > filter',0,1,1,'sel',OF],fln:['noise > filter',0,1,1,'sel',OF],
  ft:['filter type',0,19,1,'sel',SRF],cut:['cutoff',20,20000,3200,'exp'],res:['res',0,1,.2],drv:['drive',0,1,0],fat:['fat',0,1,0],fvr:['var',0,1,.5],fmx:['filter mix',0,1,1],kt:['key track',0,1,.3],vc:['vel>cutoff',0,1,0],
  a:['env1 attack',.001,10,.005,'exp'],h:['env1 hold',0,4,0,'pow'],d:['env1 decay',.005,10,.6,'exp'],s:['env1 sustain',0,1,.7],r:['env1 release',.005,10,.4,'exp'],
  fa:['env2 attack',.001,10,.005,'exp'],fd:['env2 decay',.005,10,.5,'exp'],fs:['env2 sustain',0,1,.3],fr:['env2 release',.005,10,.4,'exp'],
  fe:['env2>cutoff',-1,1,.3],pea:['env2>a pos',-1,1,0],peb:['env2>b pos',-1,1,0],
  lr:['lfo1 rate',.05,30,2,'exp'],ls:['lfo1 shape',0,4,0,'sel',LFS],lpa:['lfo1>a pos',0,1,0],lpb:['lfo1>b pos',0,1,0],lcut:['lfo1>cutoff',0,1,0],vib:['lfo1>pitch',0,1,0],
  l2r:['lfo2 rate',.05,30,2,'exp'],l2w:['lfo2 shape',0,5,1,'sel',LW],l2a:['lfo2>a warp',-1,1,0],l2b:['lfo2>b warp',-1,1,0],
  wid:['unison width',0,1,.8],mode:['voice',0,2,0,'sel',['poly','mono','legato']],gl:['porta',0,1.5,0,'pow'],tune:['tune',-24,24,0,'int']});
 dedSP('srm',o);EK.srm=Object.keys(o).filter(k=>!COM.includes(k));
 const PG=[['osc a',['wa','pa','wma','wwa']],['a unison',['uva','uda','bla','lva']],['a pitch',['oca','fia','pha','rda']],
  ['osc b',['wb','pb','wmb','wwb']],['b unison',['uvb','udb','blb','lvb']],['b pitch',['ocb','fib','phb','rdb']],
  ['sub / noise',['sub','sbw','sbo','nz']],['filter',['ft','cut','res','drv']],['filter 2',['fat','fvr','fmx','kt']],['filter route',['fla','flb','fls','fln']],
  ['env 1',['a','d','s','r']],['env 2',['fa','fd','fs','fr']],['env 2 mod',['fe','pea','peb','h']],['lfo 1',['lr','ls','lpa','lcut']],['lfo 1 b / 2',['vib','lpb','l2r','l2w']],
  ['lfo 2 mod',['l2a','l2b','vc','nzc']],['perf',['mode','gl','wid','vol']]];
 const AP='웨이브테이블 데이터(앱 표 18종), 워프 곡선 모양, 노브 값의 시간·주파수 곡선, 변조 행렬 대신 고정 목적지(env3·lfo3·4 없음), 필터 회로(SVF·래더·콤 공용 부품), 스테레오 옆 성분 필터는 근사';
 const m=dedModel('serum','srm',{wa:12,pa:.66,uva:5,uda:.25,bla:.75,lva:.75,wb:14,pb:.3,lvb:.4,wma:1,wwa:.2,ft:1,cut:3200,res:.2,fe:.3,fd:.5,fs:.3,a:.005,d:.6,s:.7,r:.4,wid:.8,vol:.8},PG,
  [['wide saw',{pa:.66,uva:7,uda:.35,bla:.8,lvb:0,wma:0,ft:9,cut:6000}],
   ['growl bass',{wa:14,pa:.7,wma:7,wwa:.6,wb:12,pb:0,lvb:0,uva:1,mode:1,ft:9,cut:900,res:.3,fe:.6,fd:.25,fs:.2,s:.5,lpa:.25,lr:3}],
   ['glass keys',{wa:16,pa:.4,uva:1,lvb:0,a:.002,d:.8,s:.2,r:.6,cut:5000}],
   ['reese',{wa:12,pa:.66,wb:12,pb:.66,lvb:.75,uva:2,uda:.12,uvb:2,udb:.18,fib:-9,wma:0,ft:9,cut:1100,res:.25,mode:1,sub:.4}],
   ['sync lead',{wma:3,wwa:.35,l2a:.4,l2r:.3,l2w:1,lvb:0,mode:2,gl:.06,cut:7000,uva:3,uda:.15}],
   ['pwm pad',{wa:12,pa:1,wma:5,wwa:.3,l2a:.3,l2r:.4,l2w:0,lvb:0,a:.6,r:1.3,uva:4,uda:.2,cut:3500}],
   ['mirror pluck',{wa:17,pa:.3,wma:4,wwa:.6,lvb:0,uva:3,a:.001,d:.35,s:0,r:.3,fe:.4,fd:.2,fs:0,cut:1500}],
   ['formant vox',{wa:5,pa:.4,wma:0,lvb:0,uva:3,lpa:.4,lr:.4,ft:18,fvr:.3,cut:1000,res:.6}],
   ['comb pluck',{lva:.3,lvb:0,uva:1,wma:0,nz:.6,ft:15,cut:262,res:.85,kt:1,a:.001,d:.6,s:0,r:.4}],
   ['quantize bits',{wa:7,pa:.5,wma:6,wwa:.7,lvb:0,uva:2,cut:9000}],
   ['sub bass',{lva:.35,pa:0,wma:0,lvb:0,uva:1,sub:.9,sbw:1,sbo:-1,mode:1,ft:9,cut:500,res:.1}],
   ['am bell',{wa:16,pa:.2,wma:15,wwa:.8,wb:12,pb:0,ocb:19,lvb:0,uva:1,a:.001,d:1.2,s:0,r:1,cut:9000}]],AP);
 if(m)m.approx=AP;})();
