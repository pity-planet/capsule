/* ---- Massive 스타일 (msv) ---- 엔진은 eng/msv.js. 발진기 A·B·C = OSC1–3. 테이블·위치·필터 컷오프 키 이름은 예전 wtx 엔진과 같게 둔다 */
(()=>{const IM=['spectrum','bend','bend +','bend -','formant'],MM=['off','ring','phase','position'],
  FT=['none','lowpass 2','lowpass 4','bandpass','highpass 2','highpass 4','bandreject','allpass','acid','daft','scream','double notch','comb'],
  INS=['off','classic tube','sine shaper','bitcrusher','sample & hold','clipper','ring mod'];
 const osc=(x,N,lv,oc)=>({['w'+x]:['osc '+N+' table',0,17,12,'sel',WTS],['p'+x]:['osc '+N+' wt-pos',0,1,.5],['wm'+x]:['osc '+N+' int mode',0,4,0,'sel',IM],['ww'+x]:['osc '+N+' intensity',0,1,1],
  ['lv'+x]:['osc '+N+' amp',0,1,lv],['rt'+x]:['osc '+N+' f1-f2',0,1,0],['oc'+x]:['osc '+N+' pitch',-36,36,oc,'int'],['mm'+x]:['osc '+N+' mod osc',0,3,0,'sel',MM]});
 const o=Object.assign(osc('a',1,.8,0),osc('b',2,0,0),osc('c',3,0,-12),{
  mop:['mod osc pitch',-36,36,0,'int'],mrm:['mod osc ring',0,1,.5],mph:['mod osc phase',0,1,.3],mpo:['mod osc position',0,1,.3],mff:['mod osc filter fm',0,1,0],
  nz:['noise amp',0,1,0],nzc:['noise color',0,1,.5],nzr:['noise f1-f2',0,1,0],fbk:['feedback amp',0,1,0],fbr:['feedback f1-f2',0,1,0],
  f1t:['filter 1 type',0,12,2,'sel',FT],cut:['filter 1 cutoff',20,20000,900,'exp'],res:['filter 1 reso',0,1,.35],
  f2t:['filter 2 type',0,12,0,'sel',FT],cut2:['filter 2 cutoff',20,20000,3000,'exp'],res2:['filter 2 reso',0,1,.2],
  fsp:['ser / par',0,1,1],fmx:['mix f1-f2',0,1,0],kt:['key track',0,1,.5],vc:['vel>cutoff',0,1,0],
  i1t:['insert 1',0,6,0,'sel',INS],i1a:['insert 1 amt',0,1,.4],i2t:['insert 2',0,6,0,'sel',INS],i2a:['insert 2 amt',0,1,.4],
  a:['amp attack',.001,10,.005,'exp'],d:['amp decay',.005,10,.6,'exp'],s:['amp level',0,1,.8],r:['amp release',.005,10,.3,'exp'],
  fa:['env 1 attack',.001,10,.005,'exp'],fd:['env 1 decay',.005,10,.3,'exp'],fs:['env 1 level',0,1,.2],fr:['env 1 release',.005,10,.3,'exp'],
  fe:['env 1>cutoff',-1,1,.3],pea:['env 1>wt-pos',-1,1,0],
  lr:['lfo rate',.05,30,2,'exp'],ls:['lfo shape',0,4,0,'sel',LFS],lpa:['lfo>wt-pos',0,1,0],lcut:['lfo>cutoff',0,1,0],vib:['lfo>pitch',0,1,0],
  uva:['unison voices',1,8,1,'int'],uda:['pitch spread',0,1,.1],usp:['wt-pos spread',0,1,0],wid:['pan spread',0,1,.6],
  mode:['voice',0,2,0,'sel',['poly','mono','legato']],gl:['glide',0,1.5,0,'pow'],tune:['tune',-24,24,0,'int']});
 dedSP('msv',o);EK.msv=Object.keys(o).filter(k=>!COM.includes(k));
 const PG=[['osc 1',['wa','pa','wma','wwa']],['osc 1 amp',['lva','rta','oca','mma']],['osc 2',['wb','pb','wmb','wwb']],['osc 2 amp',['lvb','rtb','ocb','mmb']],
  ['osc 3',['wc','pc','wmc','wwc']],['osc 3 amp',['lvc','rtc','occ','mmc']],['mod osc',['mop','mrm','mph','mpo']],['noise',['nz','nzc','nzr','mff']],['feedback',['fbk','fbr','kt','vc']],
  ['filter 1',['f1t','cut','res','fe']],['filter 2',['f2t','cut2','res2','fmx']],['routing / fx',['fsp','fmx','i1t','i1a']],['insert 2',['i2t','i2a','pea','lpa']],
  ['amp env',['a','d','s','r']],['env 1',['fa','fd','fs','fr']],['lfo',['lr','ls','lcut','vib']],['voicing',['uva','uda','usp','wid']],['perf',['mode','gl','vol','tune']]];
 const AP='웨이브테이블 데이터(앱 표 18종), intensity 곡선, 유니슨이 발진기만 겹침(필터·엔벨로프는 하나), 엔벨로프 2개·LFO 1개, 피드백·인서트 위치 고정, 노이즈 표, 필터 회로는 근사';
 const m=dedModel('massive','msv',{wa:14,pa:.5,wwa:1,wb:15,pb:.4,lvb:.6,ocb:-12,f1t:2,cut:900,res:.35,fe:.6,fd:.25,fs:.2,i1t:1,i1a:.4,mode:1,uva:2,uda:.1,vol:.8},PG,
  [['wobble',{wa:14,pa:.5,lvb:.5,f1t:2,cut:500,res:.5,lcut:.6,lr:3,fe:.2,mode:1}],
   ['reese',{wa:12,pa:.66,wb:12,pb:.66,lvb:.7,ocb:0,uva:2,uda:.25,usp:.1,f1t:2,cut:1200,res:.2,fe:.1,i1t:1,i1a:.3}],
   ['scream',{wa:14,pa:.7,wma:1,wwa:.7,lvb:0,f1t:10,cut:1200,res:.6,fe:.3,i2t:5,i2a:.5}],
   ['phase bass',{wa:12,pa:0,wwa:1,mma:2,mph:.6,mop:0,lvb:0,f1t:2,cut:700,res:.2,fe:.5,fd:.2,fs:.1,i1t:0}],
   ['ring bells',{wa:16,pa:.3,mma:1,mrm:.8,mop:6,lvb:0,mode:0,uva:1,f1t:0,a:.001,d:1.2,s:0,r:.9,i1t:0}],
   ['position grit',{wa:4,pa:.4,mma:3,mpo:.6,mop:-12,lvb:0,f1t:2,cut:2500,res:.2,mode:0}],
   ['formant talk',{wa:12,pa:.66,wma:4,wwa:.35,lpa:.4,lr:.5,lvb:0,f1t:1,cut:4000,mode:1}],
   ['spectrum sweep',{wa:12,pa:1,wma:0,wwa:.15,pea:0,lvb:0,f1t:0,lcut:0,mode:1}],
   ['comb pluck',{lva:.4,lvb:0,nz:.6,nzc:.8,f1t:12,cut:262,kt:1,res:.85,a:.001,d:.6,s:0,r:.4,mode:0,i1t:0,uva:1}],
   ['serial dual',{fsp:0,fmx:1,f1t:4,cut:300,f2t:2,cut2:2500,res2:.5,lvb:.5,mode:0}],
   ['feedback growl',{fbk:.5,f1t:2,res:.5,cut:800,lvc:.5,wc:14,i1t:2,i1a:.4}],
   ['bitcrush lead',{wa:3,pa:.4,lvb:0,i2t:3,i2a:.6,mode:2,gl:.05,f1t:1,cut:6000}],
   ['unison stab',{wa:12,pa:.66,lvb:0,uva:6,uda:.3,usp:.3,wid:1,a:.001,d:.4,s:0,r:.3,f1t:2,cut:2500,fe:.4,mode:0,i1t:0}]],AP);
 if(m){m.approx=AP;m.wxw=[0,1,1,2,3];}})();
