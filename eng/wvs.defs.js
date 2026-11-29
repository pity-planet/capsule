/* ---- Korg Wavestation (wvs) ---- 엔진은 eng/wvs.js. 값은 기기 표시 단위(0–99, 믹스 점 ±100%, 스텝 길이 1–499) */
(()=>{const WN=['sine','triangle','saw','square','pwm','organ','vocal ah','vocal oo','formant','digital 1','digital 2','bell','glass','hollow','harmonix','growl','sync','fold','stair','chord','sq80 a','sq80 b','noise'];
 const D=(l,d)=>[l,0,99,d??50,'int'],SRC=[...WN,'user seq'],WS=['wave',0,WN.length-1,0,'sel',WN];
 const o={str:['structure',0,2,2,'sel',['single','dual','quad']],tune:['tune',-12,12,0]};
 for(const c of 'abcd'){const C=c.toUpperCase();o['w'+c]=['wave '+C,0,WN.length,0,'sel',SRC];o['c'+c]=['coarse '+C,-24,24,0,'int'];o['f'+c]=['fine '+C,-50,50,0,'int'];o['l'+c]=D('level '+C,99);}
 Object.assign(o,{jx:['joystick x',-100,100,0,'int'],jy:['joystick y',-100,100,0,'int'],jmw:['mod wheel → y',0,1,0,'sel',['off','on']],men:['mix env',0,1,0,'sel',['off','on']],
  mlp:['mix env loop',0,3,0,'sel',['off','0–3','1–3','2–3']]});
 for(let i=0;i<=4;i++){o['mx'+i]=['mix p'+i+' x',-100,100,[-100,0,100,0,-100][i],'int'];o['my'+i]=['mix p'+i+' y',-100,100,[0,100,0,-100,0][i],'int'];}
 for(let i=1;i<=4;i++)o['mt'+i]=D('mix t'+i,40);
 Object.assign(o,{nst:['seq steps',1,8,4,'int'],lps:['loop start',1,8,1,'int'],lpe:['loop end',1,8,4,'int'],lpd:['loop',0,2,1,'sel',['off','forward','back/forth']]});
 for(let i=1;i<=8;i++){o['s'+i+'w']=['step '+i+' wave',0,WN.length-1,[2,5,9,11,3,6,12,14][i-1],'sel',WN];o['s'+i+'d']=['step '+i+' dur',1,499,48,'int'];o['s'+i+'x']=['step '+i+' xfade',0,499,0,'int'];o['s'+i+'p']=['step '+i+' pitch',-24,24,0,'int'];}
 Object.assign(o,{cut:D('cutoff',80),kt:D('key track',50),fenv:['env1 → filter',-99,99,0,'int'],e1p:['env1 → pitch',-99,99,0,'int'],
  al0:D('amp l0',0),al1:D('amp l1',99),al2:D('amp l2',85),al3:D('amp l3',80),at1:D('amp t1',0),at2:D('amp t2',40),at3:D('amp t3',50),at4:D('amp t4',45),
  el0:D('env1 l0',0),el1:D('env1 l1',99),el2:D('env1 l2',60),el3:D('env1 l3',40),et1:D('env1 t1',0),et2:D('env1 t2',45),et3:D('env1 t3',55),et4:D('env1 t4',45),
  l1r:D('lfo1 rate',40),l1w:['lfo1 shape',0,4,0,'sel',['triangle','square','saw up','saw down','random']],l1d:D('lfo1 delay',0),l1p:D('lfo1 → pitch',0),
  l2r:D('lfo2 rate',30),l2c:D('lfo2 → filter',0),l2a:D('lfo2 → amp',0),port:D('portamento',0),mode:['voice',0,2,0,'sel',['poly','mono','legato']]});
 dedSP('wvs',o);EK.wvs=Object.keys(o).filter(k=>k!=='tune');
 /* 페이지 탭이 넘치지 않게 묶음. 파인 튠, P0·P4, 엔벨로프 일부 레벨은 프리셋 값으로 둔다 */
 const PG=[['patch',['str','jx','jy','jmw']],['waves',['wa','wb','wc','wd']],['pitch',['ca','cb','cc','cd']],['level',['la','lb','lc','ld']],
  ['mix env',['men','mlp','mt1','mt2']],['mix 2',['mt3','mt4','mx1','my1']],['mix 3',['mx2','my2','mx3','my3']],['wave seq',['nst','lps','lpe','lpd']],
  ...[1,3,5,7].map(i=>['step '+i+'·'+(i+1),['s'+i+'w','s'+i+'d','s'+(i+1)+'w','s'+(i+1)+'d']]),['xfade 1–4',['s1x','s2x','s3x','s4x']],['xfade 5–8',['s5x','s6x','s7x','s8x']],
  ['step pitch 1–4',['s1p','s2p','s3p','s4p']],['step pitch 5–8',['s5p','s6p','s7p','s8p']],['filter',['cut','kt','fenv','e1p']],['amp env',['al1','at1','at3','at4']],['env 1',['el1','et1','et3','et4']],
  ['lfo',['l1r','l1w','l1d','l1p']],['perf',['l2r','l2c','mode','vol']]];
 const US=WN.length;
 const m=dedModel('wavestation','wvs',{str:2,wa:2,wb:6,wc:11,wd:13,cb:0,fb:-6,fc:6,cut:85,men:1,mlp:2,mt1:55,mt2:55,mt3:55,mt4:55,al0:0,at1:30,at4:60,vol:.8},PG,
  [['vector pad',{wa:4,wb:6,wc:12,wd:5,mt1:65,mt2:65,mt3:65,mlp:1,at1:55,at4:70,cut:80,l1p:5,l1r:45}],
   ['wave seq rhythm',{str:0,wa:US,nst:8,lps:1,lpe:8,lpd:1,s1d:24,s2d:24,s3d:24,s4d:24,s5d:24,s6d:24,s7d:24,s8d:24,s1p:0,s2p:12,s3p:7,s4p:12,s5p:0,s6p:10,s7p:7,s8p:3,at1:0,at4:35,men:0,cut:90}],
   ['timbre seq',{str:0,wa:US,nst:6,lps:1,lpe:6,lpd:2,s1d:60,s2d:60,s3d:60,s4d:60,s5d:60,s6d:60,s1x:60,s2x:60,s3x:60,s4x:60,s5x:60,s6x:60,men:0,at1:40,at4:60}],
   ['dual xfade',{str:1,wa:2,wb:7,men:0,jmw:1,cut:85}],
   ['glass bells',{wa:12,wb:11,wc:14,wd:0,cb:12,cc:19,men:1,mlp:0,mt1:40,mt2:50,mt3:60,mt4:60,al3:0,at3:70,at4:70,cut:95}],
   ['digital choir',{wa:6,wb:7,wc:8,wd:6,cd:12,fd:5,men:1,mlp:1,mt1:70,mt2:70,mt3:70,at1:55,at4:70,cut:75,l1p:4}],
   ['seq + vector',{wa:US,wb:5,wc:US,wd:13,cc:7,nst:4,lpd:1,s1d:40,s2d:40,s3d:40,s4d:40,s1x:20,s2x:20,s3x:20,s4x:20,mlp:1}]],
  '원래 PCM 웨이브 대신 생성한 한 주기 파형, 스텝 길이 1단위 = 5ms, 노브 값의 시간·주파수 곡선, 필터·엔벨로프·LFO가 패치에 하나(실기는 웨이브마다), 사용자 시퀀스 하나를 공유, 조이스틱은 휠과 화면 값으로 대신함');
 if(m){m.code='WST–1';m.name='wavestation';}
 PANEL.wavestation.sec=[['vector',[['w','str','struct'],['k','jx','x'],['k','jy','y'],['w','men','mix env']]],['waves',[['w','wa','a'],['w','wb','b'],['w','wc','c'],['w','wd','d']]],
  ['filter',[['k','cut','cutoff'],['k','fenv','env 1']]],['amp',[['k','at1','t1'],['k','at4','t4']]]];})();
