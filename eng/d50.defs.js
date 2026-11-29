/* ---- Roland D-50 (d50): 실기 화면 단위 그대로 (0–100, 공진 0–30, 피치 ±, 스트럭처 1–7) ---- */
(()=>{const PCM=['marimba','vibraphone','xylophone','log bass','hammer','kalimba','pluck','chink','bells','nail file','pick','piano','harp','steel str','pick bass','thump','breath','steamer','flute','lips','violin bow','pizzicato',
  'drawbars','organ loop','e.piano loop','spectrum 1','spectrum 2','spectrum 3','voice loop','string loop'];
 const CH=['off','chorus 1','chorus 2','flanger 1','flanger 2','feedback chorus','tremolo','chorus tremolo','dimension'];
 const RV=['off','small hall','medium hall','large hall','chapel','box','small metal room','small room','medium room','medium large room','large room','single delay 102ms','cross delay 180ms','cross delay 224ms','cross delay 316ms','gate reverb','reverse gate'];
 const o={km:['key mode',0,2,0,'sel',['whole','dual','split']],sp:['split point',36,96,60,'int'],ls:['lower shift',-24,24,0,'int'],tb:['tone balance',0,100,50,'int'],
  rv:['reverb type',0,16,2,'sel',RV],rb:['reverb balance',0,100,40,'int'],tune:['tune',-24,24,0,'int'],mode:['voice',0,2,0,'sel',['poly','mono','legato']]};
 for(const T of ['u','l']){const N=T==='u'?'upper':'lower',X='t'+T;Object.assign(o,{[X+'st']:[N+' structure',1,7,1,'int'],[X+'bl']:[N+' balance',0,100,50,'int'],
  [X+'p1']:[N+' p-env t1',0,100,0,'int'],[X+'p2']:[N+' p-env t2',0,100,0,'int'],[X+'p3']:[N+' p-env t3',0,100,0,'int'],[X+'q0']:[N+' p-env l0',-50,50,0,'int'],[X+'q1']:[N+' p-env l1',-50,50,0,'int'],[X+'q2']:[N+' p-env l2',-50,50,0,'int'],[X+'qs']:[N+' p-env sus',-50,50,0,'int'],[X+'qe']:[N+' p-env end',-50,50,0,'int'],
  [X+'lr']:[N+' lfo rate',0,100,50,'int'],[X+'ld']:[N+' lfo delay',0,100,0,'int'],[X+'lw']:[N+' lfo wave',0,3,0,'sel',['tri','saw','squ','rnd']],[X+'pl']:[N+' pitch lfo',0,100,0,'int'],
  [X+'ct']:[N+' chorus',0,8,1,'sel',CH],[X+'cr']:[N+' chorus rate',0,100,40,'int'],[X+'cd']:[N+' chorus depth',0,100,50,'int'],[X+'cb']:[N+' chorus bal',0,100,50,'int']});
  for(const j of [1,2]){const P=T+j,M=(T==='u'?'u':'l')+j;Object.assign(o,{[P+'wf']:[M+' wg wave',0,1,1,'sel',['squ','saw']],[P+'pc']:[M+' pcm wave',0,PCM.length-1,0,'sel',PCM],[P+'co']:[M+' coarse',-24,24,0,'int'],[P+'fi']:[M+' fine',-50,50,0,'int'],
   [P+'pw']:[M+' pulse width',0,100,0,'int'],[P+'pv']:[M+' pw velo',0,100,0,'int'],[P+'pl']:[M+' pw lfo',0,100,0,'int'],
   [P+'cf']:[M+' tvf cutoff',0,100,60,'int'],[P+'rs']:[M+' tvf reso',0,30,0,'int'],[P+'kf']:[M+' tvf keyf',0,100,50,'int'],[P+'fd']:[M+' tvf env depth',0,100,40,'int'],[P+'fv']:[M+' tvf env velo',0,100,30,'int'],[P+'fl']:[M+' tvf lfo',0,100,0,'int'],
   [P+'lv']:[M+' tva level',0,100,80,'int'],[P+'vv']:[M+' tva velo',0,50,20,'int'],[P+'al']:[M+' tva lfo',0,100,0,'int'],[P+'bs']:[M+' tva sus',0,100,80,'int'],[P+'gs']:[M+' tvf sus',0,100,50,'int'],[P+'ge']:[M+' tvf end',0,100,0,'int']});
   for(let k=1;k<=5;k++){o[P+'f'+k]=[M+' tvf t'+k,0,100,k===1?0:k===5?40:35,'int'];o[P+'a'+k]=[M+' tva t'+k,0,100,k===1?0:k===5?40:30,'int'];}
   for(let k=1;k<=3;k++){o[P+'g'+k]=[M+' tvf l'+k,0,100,[100,70,55][k-1],'int'];o[P+'b'+k]=[M+' tva l'+k,0,100,[100,90,85][k-1],'int'];}}}
 dedSP('d50',o);EK.d50=Object.keys(o).filter(k=>k!=='tune').concat(['gl']);
 const pages=[['patch',['km','sp','ls','tb']],['reverb',['rv','rb','vol','tune']]];
 for(const T of ['u','l']){const X='t'+T,N=T==='u'?'upper':'lower';pages.push([N+' tone',[X+'st',X+'bl',X+'pl',X+'lw']],[N+' lfo/p-env',[X+'lr',X+'ld',X+'q0',X+'q1']],[N+' p-env',[X+'p1',X+'p2',X+'p3',X+'qs']],[N+' chorus',[X+'ct',X+'cr',X+'cd',X+'cb']]);
  for(const j of [1,2]){const P=T+j,M=T+j;pages.push([M+' wg',[P+'wf',P+'pc',P+'co',P+'fi']],[M+' pw',[P+'pw',P+'pv',P+'pl',P+'kf']],[M+' tvf',[P+'cf',P+'rs',P+'fd',P+'fv']],[M+' tvf env t',[P+'f1',P+'f2',P+'f3',P+'f4']],[M+' tvf env l',[P+'g1',P+'g2',P+'g3',P+'gs']],
   [M+' tva',[P+'lv',P+'vv',P+'al',P+'f5']],[M+' tva env t',[P+'a1',P+'a2',P+'a3',P+'a4']],[M+' tva env l',[P+'b1',P+'b2',P+'b3',P+'bs']],[M+' release',[P+'a5',P+'ge',P+'fl',null]]);}}
 pages.push(['perf',['gl','mode',null,null]]);
 /* 프리셋 짜기: 파셜·톤 값 묶음. D-50 파라미터 공간에서 새로 만든 음색(공장 음색 데이터가 아님) */
 const Pt=(P,q)=>{const r={};for(const k in q)r[P+k]=q[k];return r;};const W=n=>PCM.indexOf(n);
 const pad=(T)=>Object.assign(Pt('t'+T,{st:1,bl:50,ct:1,cr:35,cd:60,cb:50}),Pt(T+'1',{wf:1,cf:45,rs:8,fd:45,f1:45,f2:55,f3:55,g1:100,g2:70,g3:60,gs:55,a1:55,a2:50,a3:50,b1:100,b2:95,b3:90,bs:90,a5:60}),Pt(T+'2',{wf:0,pw:40,pl:40,fi:8,cf:50,rs:4,fd:30,a1:55,a5:60,bs:90}),{[('t'+T)+'lr']:30});
 const pres=[
  ['bell pad',Object.assign(pad('u'),Pt('tu',{st:3,bl:45}),Pt('u1',{pc:W('bells'),lv:85,a1:0,a5:50}),{km:1},pad('l'),Pt('tl',{st:1}),{ls:-12,tb:45,rv:3,rb:50})],
  ['breath pad',Object.assign(pad('u'),Pt('tu',{st:3}),Pt('u1',{pc:W('breath'),lv:95,a1:20}),{rv:2,rb:45})],
  ['mallet strings',Object.assign(pad('u'),Pt('tu',{st:4,bl:40}),Pt('u1',{pc:W('marimba'),lv:90}),Pt('u2',{wf:1,co:0,a1:40}),{km:1},pad('l'),{tb:55,rv:3,rb:45})],
  ['chiff flute',Object.assign(Pt('tu',{st:3,bl:55,ct:1,cr:30,cd:30,cb:30,pl:8,ld:50}),Pt('u1',{pc:W('flute'),lv:80}),Pt('u2',{wf:0,pw:0,cf:40,fd:20,rs:0,a1:18,b1:100,bs:95,a5:30}),{rv:7,rb:30})],
  ['pluck pad',Object.assign(pad('u'),Pt('tu',{st:3}),Pt('u1',{pc:W('pluck'),lv:95}),Pt('u2',{a1:50}),{rv:2,rb:45})],
  ['ring bells',Object.assign(Pt('tu',{st:2,bl:60,ct:2,cb:40}),Pt('u1',{wf:0,pw:0,cf:85,fd:0,a2:55,b2:0,b3:0,bs:0,a5:50}),Pt('u2',{wf:0,co:19,fi:12,cf:90,fd:0,a2:45,b2:0,b3:0,bs:0}),{rv:3,rb:50})],
  ['spectrum voices',Object.assign(pad('u'),Pt('tu',{st:6,bl:50,ct:8,cb:60}),Pt('u1',{pc:W('voice loop'),a1:45}),Pt('u2',{pc:W('spectrum 2'),co:12,a1:50,lv:60}),{rv:4,rb:55})],
  ['digital bass',Object.assign(Pt('tu',{st:4,bl:55,ct:0}),Pt('u1',{pc:W('pick bass'),lv:65}),Pt('u2',{wf:1,lv:60,cf:30,rs:18,fd:55,f1:0,f2:35,g2:20,g3:10,gs:5,a2:45,b2:70,b3:60,bs:55,a5:15}),{rv:0,mode:1})],
  ['sync-ish brass',Object.assign(Pt('tu',{st:1,bl:50,ct:3,cr:20,cb:30,p1:30,q0:-6}),Pt('u1',{wf:1,cf:35,rs:6,fd:60,f1:25,f2:40,g1:100,g2:60,g3:55,gs:55,a1:20,bs:90}),Pt('u2',{wf:1,fi:-10,cf:38,fd:55,f1:28,a1:22,bs:90}),{rv:8,rb:30})],
  ['gate perc',Object.assign(Pt('tu',{st:6,bl:40,ct:0}),Pt('u1',{pc:W('thump'),lv:70}),Pt('u2',{pc:W('chink'),lv:55,co:12}),{rv:15,rb:60})]];
 const m=dedModel('d50','d50',Object.assign({vol:.8},Object.fromEntries(Object.entries(o).map(([k,v])=>[k,v[3]]))),pages,pres,
  'PCM 파형은 Roland ROM 대신 이름에 맞춰 새로 합성한 어택·루프(모달 합성+잡음). 엔벨로프·LFO 시간 곡선, 컷오프 눈금, TVA 레벨 곡선, 톤마다 LFO 하나(실기 3개), 코러스·리버브 알고리즘과 리버브 17–32번 없음은 근사');
 if(m){m.fx=null;m.code='D–50';m.name='roland d-50';m.xy=['u1cf','u1rs'];}})();
