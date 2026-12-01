/* ---- Spire 스타일 (spr) ---- 엔진은 eng/spr.js. 발진기 4개(sm1 …). 모드마다 ctrl a·b가 하는 일이 다르다(엔진 머리말).
   화면은 웨이브테이블 대신 패널(발진기 모드와 ctrl a·b, 필터, 엔벨로프). 필터·엔벨로프 키(cut, res, a, d, s, r …)는 예전 wtx 엔진과 같은 단위 */
(()=>{const MD=['classic','noise','fm','amsync','sawpwm','hardfm','vowel'],UM=['off','1 oct','2 oct','3 oct','cmaj','cm','cmaj7','c7','cmmaj7','cm7'],
  WV=[];WTS.forEach(t=>{for(let f=1;f<=4;f++)WV.push(t+' '+f);});
  const FT=['perfecto lp4','perfecto bp4','perfecto hp4','perfecto peak','acido lp1','acido lp2','acido lp3','acido lp4','infecto lp2','infecto bp2','infecto hp2','infecto notch',
   'scorpio red lp2','scorpio red lp4','scorpio blk lp2','scorpio blk lp4','scorpio blk hp','scorpio blk bp','combo +','combo -'];
 const o={};
 for(let i=1;i<=4;i++)Object.assign(o,{['sm'+i]:['osc '+i+' mode',0,6,0,'sel',MD],['sa'+i]:['osc '+i+' ctrl a',0,1,0],['sb'+i]:['osc '+i+' ctrl b',0,1,0],['sx'+i]:['osc '+i+' wt mix',0,1,0],
  ['st'+i]:['osc '+i+' wave',0,WV.length-1,48,'sel',WV],['sn'+i]:['osc '+i+' pitch',-48,48,0,'int'],['sv'+i]:['osc '+i+' level',0,1,i===1?.8:0],['su'+i]:['osc '+i+' voices',1,9,1,'int'],['sd'+i]:['osc '+i+' detune',0,1,.2]});
 Object.assign(o,{dns:['density',0,1,0],wid:['wide',0,1,.6],umo:['uni mode',0,9,0,'sel',UM],
  f1t:['filter 1',0,19,0,'sel',FT],cut:['cut 1',20,20000,4500,'exp'],res:['res 1',0,1,.2],f2t:['filter 2',0,19,0,'sel',FT],cut2:['cut 2',20,20000,12000,'exp'],res2:['res 2',0,1,.1],
  fin:['filter input',0,1,0],fbl:['filter balance',0,1,1],par:['par',0,1,0,'sel',['off','on']],kt:['keytrack',0,1,.3],vc:['vel>cut',0,1,0],
  a:['env 1 att',.001,10,.01,'exp'],d:['env 1 dec',.005,10,.6,'exp'],s:['env 1 sus',0,1,.8],slt:['env 1 slt',0,10,0,'pow'],sll:['env 1 sll',0,1,.8],r:['env 1 rel',.005,10,.8,'exp'],
  fa:['env 2 att',.001,10,.005,'exp'],fd:['env 2 dec',.005,10,.4,'exp'],fs:['env 2 sus',0,1,.2],fr:['env 2 rel',.005,10,.4,'exp'],fe:['env 2>cutoff',-1,1,.3],eca:['env 2>ctrl a',-1,1,0],
  lr:['lfo 1 rate',.05,30,2,'exp'],ls:['lfo 1 form',0,4,0,'sel',LFS],lcut:['lfo 1>cutoff',0,1,0],vib:['lfo 1>pitch',0,1,0],lca:['lfo 1>ctrl a',0,1,0],
  mode:['voice',0,2,0,'sel',['poly','mono','legato']],gl:['portamento',0,1.5,0,'pow'],tune:['tune',-24,24,0,'int']});
 dedSP('spr',o);EK.spr=Object.keys(o).filter(k=>!COM.includes(k));
 const PG=[];for(let i=1;i<=4;i++)PG.push(['osc '+i,['sm'+i,'sa'+i,'sb'+i,'sx'+i]],['osc '+i+' b',['st'+i,'sn'+i,'sv'+i,'su'+i]]);
 PG.push(['unison detune',['sd1','sd2','sd3','sd4']],['unison',['dns','wid','umo','vc']],['filter 1',['f1t','cut','res','fe']],['filter 2',['f2t','cut2','res2','kt']],['filter routing',['par','fin','fbl','gl']],
  ['env 1',['a','d','s','r']],['env 1 slope',['slt','sll','eca','lca']],['env 2',['fa','fd','fs','fr']],['lfo 1',['lr','ls','lcut','vib']],['perf',['mode','gl','vol','tune']]);
 const AP='웨이브(앱 표 18종 × 4), sawpwm 4종·amsync 진폭 변조·vowel 포먼트 이동 모양, 필터 회로(공용 부품), density·wide·uni mode 공통, 엔벨로프 2개·LFO 1개의 고정 목적지는 근사';
 const I={sm1:0,sa1:0,su1:7,sd1:.3,sv1:.8,sm2:0,sa2:1,sn2:-12,sv2:.3,f1t:0,cut:4500,res:.2,a:.01,r:.8,vol:.8};
 const m=dedModel('spire','spr',I,PG,
  [['chord hit',{umo:4,su1:3,sd1:.08,sv2:0,d:.4,s:0,r:.4,cut:5000,fe:.4,fd:.3,fs:0}],
   ['hypersaw',{su1:9,sd1:.45,sv2:.3,su2:5,sd2:.3,dns:.8,cut:7000,wid:1}],
   ['minor stab',{umo:5,su1:3,sd1:.08,sa1:1,sv2:0,d:.3,s:0,r:.3,cut:3500,fe:.5,fd:.25,fs:0}],
   ['fm bell',{sm1:2,sa1:.5,sb1:.5,su1:1,sv2:0,a:.001,d:1.2,s:0,r:1,cut:12000,fe:0}],
   ['amsync lead',{sm1:3,sa1:.3,sb1:.5,su1:3,sd1:.1,sv2:0,mode:2,gl:.05,cut:7000}],
   ['sawpwm pad',{sm1:4,sa1:0,sb1:.4,su1:3,sd1:.2,sv2:0,a:.5,r:1.3,lca:0,cut:3500}],
   ['hardfm growl',{sm1:5,sa1:.6,sb1:.3,st1:56,su1:2,sd1:.1,sv2:.5,mode:1,f1t:7,cut:700,res:.4,fe:.5,fd:.3,fs:.2,eca:.3}],
   ['vowel talk',{sm1:6,sa1:.5,sb1:.2,su1:2,sd1:.1,sv2:0,lca:.5,lr:.5,cut:8000,mode:2}],
   ['noise sweep',{sm1:1,sa1:.25,sb1:.6,su1:1,sv1:.8,sv2:0,eca:.5,fa:1,fd:1,fs:.2,a:.3,r:1}],
   ['dual osc bass',{sv2:.7,sn2:-12,sa2:1,su1:1,su2:1,mode:1,f1t:13,cut:600,res:.35,fe:.5,fd:.25,fs:.1}],
   ['parallel comb',{par:1,fin:.5,fbl:.5,f2t:18,cut2:262,res2:.8,kt:1,su1:2,sv2:0,a:.001,d:.7,s:0,r:.4}],
   ['octave stack',{umo:2,su1:3,sd1:.05,sv2:0,cut:6000}],
   ['slope pluck',{s:.7,slt:1.2,sll:0,d:.2,r:.4,su1:4,sd1:.2,sv2:0,cut:3000,fe:.3}],
   ['wt mix keys',{sx1:.7,st1:36,su1:2,sd1:.1,sv2:0,a:.002,d:.9,s:.3,r:.5,cut:6000}]],AP);
 if(m){m.approx=AP;m.panel=PANEL.spire={th:['#16191b','#cfe3d6','#2d3338','#31ff8a'],dress:'mq',dz:.7,
  sec:[['osc 1',[['w','sm1','mode'],['k','sa1','ctrl a'],['k','sb1','ctrl b'],['k','sx1','wt mix']]],['osc 2',[['w','sm2','mode'],['k','sa2','ctrl a'],['k','sb2','ctrl b'],['k','sv2','level']]],
   ['unison',[['k','su1','voices'],['k','sd1','detune'],['k','dns','density'],['k','wid','wide']]],['filter 1',[['w','f1t','type'],['k','cut','cut'],['k','res','res']]],
   ['filter 2',[['w','f2t','type'],['k','cut2','cut'],['k','fbl','balance']]],['env 1',[['k','a','att'],['k','d','dec'],['k','s','sus'],['k','r','rel']]],['lfo',[['k','lr','rate'],['k','lca','>ctrl a']]]]};m.scene='panel';m.xy=['sa1','cut'];}})();
