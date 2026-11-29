/* ---- Ensoniq SQ-80 / ESQ-1 (sq8): 실기 화면 단위 그대로 (OCT -3..5, SEMI 0..11, FINE 0..31, 레벨·변조 0..63/±63, FREQ 0..127, Q 0..31, T 0..63) ---- */
(()=>{const OF=['off','on'];const SRC=['lfo1','lfo2','lfo3','env1','env2','env3','env4','vel','vel2','kbd','kbd2','wheel','pedal','xctrl','press','off'];
 const WN=['saw','bell','sine','square','pulse','noise 1','noise 2','noise 3','bass','piano','el pno','voice 1','voice 2','kick','reed','organ','synth 1','synth 2','synth 3','formt 1','formt 2','formt 3','formt 4','formt 5','pulse 2','sqr 2','4 octs','prime','bass 2','e pno 2','octave','oct+5',
  'triang','clav','brass','string','breath','pick','mallet','chiff','thump','snare'];
 const o={ffr:['filter freq',0,127,80,'int'],fq:['filter q',0,31,0,'int'],fkb:['filter keybd',0,63,32,'int'],fma:['filt mod1',0,15,4,'sel',SRC],fmb:['filt amt1',-63,63,30,'int'],fmc:['filt mod2',0,15,15,'sel',SRC],fmd:['filt amt2',-63,63,0,'int'],
  pan:['pan',0,15,8,'int'],qsync:['sync',0,1,0,'sel',OF],qam:['am',0,1,0,'sel',OF],qcyc:['osc restart',0,1,1,'sel',OF],tune:['tune',-24,24,0,'int'],mode:['voice',0,2,0,'sel',['poly','mono','legato']]};
 for(let i=1;i<=3;i++){const P='o'+i,A='a'+i;Object.assign(o,{[P+'w']:['osc'+i+' wave',0,WN.length-1,0,'sel',WN],[P+'o']:['osc'+i+' oct',-3,5,0,'int'],[P+'s']:['osc'+i+' semi',0,11,0,'int'],[P+'f']:['osc'+i+' fine',0,31,0,'int'],
  [P+'a']:['osc'+i+' mod1',0,15,15,'sel',SRC],[P+'b']:['osc'+i+' amt1',-63,63,0,'int'],[P+'c']:['osc'+i+' mod2',0,15,15,'sel',SRC],[P+'d']:['osc'+i+' amt2',-63,63,0,'int'],
  [A+'l']:['dca'+i+' level',0,63,i===1?63:0,'int'],[A+'e']:['dca'+i,0,1,1,'sel',OF],[A+'a']:['dca'+i+' mod',0,15,15,'sel',SRC],[A+'b']:['dca'+i+' amt',-63,63,0,'int']});}
 for(let j=1;j<=4;j++){const E='e'+j;Object.assign(o,{[E+'1']:['env'+j+' l1',-63,63,63,'int'],[E+'2']:['env'+j+' l2',-63,63,j===4?50:40,'int'],[E+'3']:['env'+j+' l3',-63,63,j===4?40:20,'int'],
  [E+'a']:['env'+j+' t1',0,63,0,'int'],[E+'b']:['env'+j+' t2',0,63,30,'int'],[E+'c']:['env'+j+' t3',0,63,30,'int'],[E+'d']:['env'+j+' t4',0,63,25,'int'],[E+'v']:['env'+j+' lv',0,63,20,'int'],[E+'w']:['env'+j+' t1v',0,63,0,'int'],[E+'k']:['env'+j+' tk',0,63,0,'int']});}
 for(let j=1;j<=3;j++){const L='l'+j;Object.assign(o,{[L+'f']:['lfo'+j+' freq',0,63,30,'int'],[L+'w']:['lfo'+j+' wave',0,3,0,'sel',['tri','saw','sqr','noise']],[L+'r']:['lfo'+j+' reset',0,1,0,'sel',OF],[L+'h']:['lfo'+j+' human',0,1,0,'sel',OF],
  [L+'1']:['lfo'+j+' l1',0,63,0,'int'],[L+'d']:['lfo'+j+' delay',0,63,0,'int'],[L+'2']:['lfo'+j+' l2',0,63,63,'int'],[L+'m']:['lfo'+j+' mod',0,15,15,'sel',SRC]});}
 dedSP('sq8',o);EK.sq8=Object.keys(o).filter(k=>k!=='tune').concat(['gl']);
 const pages=[...[1,2,3].flatMap(i=>[['osc'+i,['o'+i+'w','o'+i+'o','o'+i+'s','o'+i+'f']],['osc'+i+' mod',['o'+i+'a','o'+i+'b','o'+i+'c','o'+i+'d']],['dca'+i,['a'+i+'l','a'+i+'e','a'+i+'a','a'+i+'b']]]),
  ['filter',['ffr','fq','fkb','pan']],['filter mod',['fma','fmb','fmc','fmd']],
  ...[1,2,3,4].flatMap(j=>[['env'+j+' level',['e'+j+'1','e'+j+'2','e'+j+'3','e'+j+'v']],['env'+j+' time',['e'+j+'a','e'+j+'b','e'+j+'c','e'+j+'d']],['env'+j+' scale',['e'+j+'w','e'+j+'k',null,null]]]),
  ...[1,2,3].flatMap(j=>[['lfo'+j,['l'+j+'f','l'+j+'w','l'+j+'r','l'+j+'h']],['lfo'+j+' level',['l'+j+'1','l'+j+'d','l'+j+'2','l'+j+'m']]]),['mode',['qsync','qam','qcyc','mode']],['perf',['gl','tune','vol',null]]];
 const W=n=>WN.indexOf(n);const P=g=>g;
 const pres=[
  ['sq pad',{o1w:W('formt 2'),o2w:W('saw'),o2f:6,a2l:52,o3w:W('voice 1'),o3o:-1,a3l:45,ffr:72,fq:6,fmb:24,e1a:40,e1b:40,e1c:40,e1d:38,e4a:38,e4b:40,e4c:40,e4d:40,e41:63,e42:58,e43:55,l1f:22,l11:0,l1d:30,l12:10,o1a:0,o1b:3,o2a:0,o2b:3}],
  ['digital bass',{o1w:W('bass 2'),o1o:-1,o2w:W('saw'),o2o:-1,o2f:4,a2l:55,ffr:58,fq:12,fmb:40,e1a:0,e1b:24,e1c:30,e12:10,e13:0,e4b:30,e42:40,e43:30,e4d:18,mode:1}],
  ['bell',{o1w:W('bell'),o2w:W('sine'),o2o:2,a2l:48,ffr:110,fmb:10,e4a:0,e4b:44,e42:30,e4c:44,e43:0,e4d:44,e4k:20}],
  ['organ',{o1w:W('organ'),o2w:W('octave'),o2o:1,a2l:50,ffr:100,fmb:0,e4a:2,e4b:10,e42:63,e43:63,e4d:10,l1f:38,l12:4,o1a:0,o1b:2,o2a:0,o2b:2}],
  ['vox choir',{o1w:W('voice 1'),o2w:W('voice 2'),o2f:9,a2l:58,o3w:W('formt 3'),a3l:40,ffr:84,fq:4,fmb:15,e1a:34,e4a:36,e4b:40,e42:60,e43:58,e4d:40,l1f:24,l1d:28,l12:6,o1a:0,o1b:2,o2a:0,o2b:2}],
  ['sync lead',{o1w:W('saw'),o2w:W('saw'),o2o:1,o2a:4,o2b:40,a2l:60,a1l:0,qsync:1,ffr:92,fq:8,fmb:16,e2a:20,e21:63,e22:0,e23:0,e2b:40,mode:2,gl:.04}],
  ['am bell',{o1w:W('sine'),o1o:1,o1s:7,o2w:W('el pno'),a1l:0,a2l:63,qam:1,ffr:100,e4b:42,e43:0,e4c:42,e4d:40}],
  ['pick pluck (sq-80)',{o1w:W('pick'),o2w:W('pulse 2'),a2l:50,ffr:76,fq:10,fmb:30,e1b:28,e12:0,e13:0,e4b:36,e42:20,e43:0,e4c:36,e4d:30}],
  ['chiff flute (sq-80)',{o1w:W('chiff'),o2w:W('sine'),a2l:58,o3w:W('breath'),a3l:30,ffr:95,fmb:8,e4a:14,e4b:30,e42:60,e43:55,e4d:28,l1f:30,l1d:30,l12:5,o2a:0,o2b:2}],
  ['mallet keys (sq-80)',{o1w:W('mallet'),o2w:W('e pno 2'),a2l:52,ffr:88,fmb:22,e1b:30,e12:0,e13:0,e4b:38,e42:24,e43:0,e4c:40,e4d:36}],
  ['noise sweep',{o1w:W('noise 1'),ffr:40,fq:24,fmb:63,e1a:44,e1b:44,e11:63,e12:0,e13:0,e4a:30,e43:63,e4d:40}]];
 const m=dedModel('sq80','sq8',{vol:.8,o1w:0,a1l:63,ffr:80,fq:0,fkb:32,fma:4,fmb:30,e4a:0,e4b:30,e41:63,e42:50,e43:40,e4c:30,e4d:25},pages,pres,
  '파형은 실기 ROM 대신 이름·설명에 맞춰 새로 합성한 8비트 한 주기(SQ-80 추가 파형은 일부). 엔벨로프·LFO 시간 곡선, FREQ 단위, Q 최대, 변조량 단위는 근사');
 if(m){m.code='SQ–80';m.name='ensoniq sq-80 / esq-1';m.xy=['ffr','fq'];}})();
