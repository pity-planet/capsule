/* ---- Sylenth1 스타일 (syl) ---- 엔진은 eng/syl.js. 웨이브테이블이 아닌 가상 아날로그라서 화면은 웨이브테이블 대신 패널(파트 A·B, 필터, 엔벨로프)로 그린다.
   발진기 o1 = A1, o2 = A2, o3 = B1, o4 = B2. 필터·엔벨로프 키(cut, res, a, d, s, r, fe …)는 예전 wtx 엔진과 같은 단위 */
(()=>{const WV=['sine','triangle','saw','pulse','hpulse','qpulse','trisaw','noise'],OF=['off','on'],FT=['bypass','lowpass','bandpass','highpass'],SL=['12 db','24 db'],LW=['sine','tri','saw','square','s&h','s&g'],NM=['a1','a2','b1','b2'];
 const o={};
 NM.forEach((N,i)=>{const x='o'+(i+1);Object.assign(o,{[x+'w']:['osc '+N+' wave',0,7,2,'sel',WV],[x+'o']:['osc '+N+' octave',-3,3,0,'int'],[x+'n']:['osc '+N+' note',-7,7,0,'int'],[x+'f']:['osc '+N+' fine',-100,100,0],
  [x+'v']:['osc '+N+' volume',0,1,i?0:.8],[x+'u']:['osc '+N+' voices',1,8,1,'int'],[x+'d']:['osc '+N+' detune',0,1,.2],[x+'s']:['osc '+N+' stereo',0,1,.5],
  [x+'p']:['osc '+N+' phase',0,1,0],[x+'r']:['osc '+N+' retrig',0,1,0,'sel',OF],[x+'i']:['osc '+N+' inv',0,1,0,'sel',OF],[x+'a']:['osc '+N+' pan',-1,1,0]});});
 Object.assign(o,{fia:['filter a input',0,2,0,'sel',['a','a+b','none']],fta:['filter a type',0,3,1,'sel',FT],sla:['filter a slope',0,1,1,'sel',SL],cut:['filter a cutoff',20,20000,5200,'exp'],res:['filter a reso',0,1,.15],dra:['filter a drive',0,1,0],
  fib:['filter b input',0,2,0,'sel',['b','a+b','none']],ftb:['filter b type',0,3,1,'sel',FT],slb:['filter b slope',0,1,1,'sel',SL],cut2:['filter b cutoff',20,20000,5200,'exp'],res2:['filter b reso',0,1,.15],drb:['filter b drive',0,1,0],
  fcc:['control cutoff',-1,1,0],fcr:['control reso',-1,1,0],kt:['keytrack',0,1,.3],wrm:['warm drive',0,1,0,'sel',OF],mxa:['mix a',0,1,.8],mxb:['mix b',0,1,.8],
  a:['amp a attack',.001,10,.01,'exp'],d:['amp a decay',.005,10,.6,'exp'],s:['amp a sustain',0,1,.8],r:['amp a release',.005,10,.6,'exp'],
  ba:['amp b attack',.001,10,.01,'exp'],bd:['amp b decay',.005,10,.6,'exp'],bs:['amp b sustain',0,1,.8],br:['amp b release',.005,10,.6,'exp'],
  fa:['mod env 1 attack',.001,10,.005,'exp'],fd:['mod env 1 decay',.005,10,.5,'exp'],fs:['mod env 1 sustain',0,1,.3],fr:['mod env 1 release',.005,10,.4,'exp'],fe:['mod env 1>cutoff',-1,1,.2],
  ga:['mod env 2 attack',.001,10,.005,'exp'],gd:['mod env 2 decay',.005,10,.3,'exp'],gs:['mod env 2 sustain',0,1,0],gr:['mod env 2 release',.005,10,.3,'exp'],m2p:['mod env 2>pitch',-24,24,0],m2c:['mod env 2>cutoff b',-1,1,0],
  lr:['lfo 1 rate',.05,30,4,'exp'],ls:['lfo 1 wave',0,4,0,'sel',LFS],lcut:['lfo 1>cutoff',0,1,0],vib:['lfo 1>pitch',0,1,0],
  l2r:['lfo 2 rate',.05,30,4,'exp'],l2w:['lfo 2 wave',0,5,1,'sel',LW],l2v:['lfo 2>volume',0,1,0],l2ph:['lfo 2>a2 phase',0,1,0],
  mode:['mono/legato',0,2,0,'sel',['poly','mono','legato']],gl:['portamento',0,1.5,0,'pow'],tune:['tune',-24,24,0,'int']});
 dedSP('syl',o);EK.syl=Object.keys(o).filter(k=>!COM.includes(k));
 const PG=[];NM.forEach((N,i)=>{const x='o'+(i+1);PG.push(['osc '+N,[x+'w',x+'o',x+'n',x+'v']],['osc '+N+' unison',[x+'u',x+'d',x+'s',x+'f']],['osc '+N+' phase',[x+'p',x+'r',x+'i',x+'a']]);});
 PG.push(['filter a',['fta','cut','res','dra']],['filter b',['ftb','cut2','res2','drb']],['filter input',['fia','fib','sla','slb']],['filter control',['fcc','fcr','kt','wrm']],
  ['amp env a',['a','d','s','r']],['amp env b',['ba','bd','bs','br']],['mod env 1',['fa','fd','fs','fr']],['mod env 2',['ga','gd','gs','gr']],['mod dest',['fe','m2p','m2c','mxb']],
  ['lfo 1',['lr','ls','lcut','vib']],['lfo 2',['l2r','l2w','l2v','l2ph']],['perf',['mode','gl','mxa','vol']]);
 const AP='필터(영지연 래더 + 입력 포화, warm drive는 2배 오버샘플), 12dB는 2단 탭, 모드 엔벨로프·LFO의 고정 목적지, 노브 값의 시간·주파수 곡선, 디튠 폭, 트라이소우 모양, 스테레오 옆 성분 필터는 근사';
 const I={o1w:2,o1u:8,o1d:.35,o1v:.8,o3w:3,o3o:-1,o3u:4,o3d:.2,o3v:.5,fta:1,cut:5200,res:.15,ftb:1,cut2:5200,res2:.15,fe:.2,a:.01,r:.6,ba:.01,br:.6,vol:.8};
 const m=dedModel('sylenth','syl',I,PG,
  [['trance lead',{o1u:8,o1d:.4,cut:6000,cut2:6000,mode:2,gl:.04}],
   ['pluck',{d:.25,s:0,bd:.25,bs:0,r:.3,br:.3,fe:.6,fd:.2,fs:0,cut:1200,cut2:1200}],
   ['hoover',{o1w:2,o1u:4,o1d:.5,o2w:2,o2o:-1,o2v:.6,o2u:4,o2d:.5,o3v:0,m2p:-3,ga:.001,gd:.35,mode:2,gl:.15,cut:4000}],
   ['supersaw pad',{o1u:8,o1d:.5,o2w:2,o2u:8,o2d:.6,o2v:.6,o2n:7,o3v:0,a:.6,r:1.4,ba:.6,br:1.4,cut:3000,res:.1}],
   ['pwm trick',{o1w:2,o1u:1,o1r:1,o1p:0,o2w:2,o2u:1,o2v:.8,o2i:1,o2r:1,o2p:.3,l2ph:.4,l2r:.4,l2w:0,o3v:0,cut:3500}],
   ['square bass',{o1w:3,o1o:-1,o1u:1,o3v:0,mode:1,cut:600,res:.3,fe:.5,fd:.25,fs:.1}],
   ['warm drive bass',{o1w:2,o1o:-1,o1u:2,o1d:.15,o3v:0,wrm:1,dra:.6,mode:1,cut:900,res:.4,fe:.4,fd:.3,fs:.2}],
   ['bandpass arp',{fta:2,ftb:2,cut:1500,cut2:2500,res:.5,res2:.5,d:.2,s:0,bd:.2,bs:0,r:.2,br:.2,lcut:.3,lr:.5}],
   ['a+b layer',{fia:1,fib:2,o2w:4,o2v:.5,o2o:1,o3w:6,o3v:.6,cut:3000,res:.35,fe:.3}],
   ['trisaw keys',{o1w:6,o1u:2,o1d:.15,o3w:0,o3o:1,o3v:.3,o3u:1,d:.9,s:.3,r:.5,bd:.9,bs:.3,br:.5,cut:4000}],
   ['noise sweep',{o1w:7,o1u:1,o3v:0,fta:2,res:.7,lcut:.8,lr:.3,cut:1500,a:.3,r:1}]],AP);
 if(m){m.approx=AP;m.panel=PANEL.sylenth={th:['#a7b0ba','#172230','#22272e','#e9f1fa'],dress:'mq',dz:.7,
  sec:[['part a',[['w','o1w','a1 wave'],['k','o1u','voices'],['k','o1d','detune'],['k','o2v','a2 vol']]],['part b',[['w','o3w','b1 wave'],['k','o3u','voices'],['k','o3v','b1 vol'],['k','o4v','b2 vol']]],
   ['filter a',[['w','fta','type'],['k','cut','cutoff'],['k','res','reso'],['k','dra','drive']]],['filter b',[['w','ftb','type'],['k','cut2','cutoff'],['k','res2','reso']]],
   ['filter control',[['k','fcc','cutoff'],['k','fcr','reso'],['k','kt','keytrack'],['w','wrm','warm']]],['amp env a',[['k','a','a'],['k','d','d'],['k','s','s'],['k','r','r']]],['mixer',[['k','mxa','mix a'],['k','mxb','mix b']]]]};m.scene='panel';m.xy=['cut','res'];}})();
