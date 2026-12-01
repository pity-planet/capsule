/* ===================== 샘플러·롬플러·트래커·드럼·현·앰프 전용 엔진 파라미터 (eng-smp 브랜치) =====================
   엔진: s1k(s1000), ops(ssampler), opd(dsampler), scv(scanvas), km1(m1), ptk(tracker), dbx(dbox), bchp(beatchip), kps(pluck), inp(ampin)
   옛 프로젝트와 맞도록 예전 키 이름(st, en, lm, lst, cut, res, bits, prog, bright, rel2, smp, sync, sep, interp, damp, fbk, pos, col, bod, ig, t#·d#·l#·n#)은 그대로 쓴다 */
(()=>{const T=(l,d)=>[l,.001,8,d??.01,'exp'],TR=(l,d)=>[l,.005,10,d??.3,'exp'],ENV=(e,a,d,s,r,pre)=>({a:T((pre||'')+'attack',a),d:TR((pre||'')+'decay',d),s:[(pre||'')+'sustain',0,1,s],r:TR((pre||'')+'release',r)});
 const MODE=['voice',0,3,0,'sel',['poly','mono','legato','duo']],GL=['glide',0,1.5,0,'pow'],TU=['tune',-24,24,0,'int'];
 /* ---- Akai S1000 ---- */
 dedSP('s1k',Object.assign({st:['start',0,1,0],en:['end',0,1,1],lm:['playback',0,4,0,'sel',['as sample','loop in rel','loop until rel','no loop','to end']],lst:['loop start',0,1,.5],
  lxf:['loop xfade',0,1,0],rev:['reverse',0,1,0,'sel',['off','on']],vxf:['vel xfade',0,1,0,'sel',['off','on']],root:['root',0,127,60,'int'],
  cut:['filter',30,18000,18000,'exp'],res:['q (s3000)',0,1,0],fty:['filter type',0,1,0,'sel',['s1000 18db','s3000 12db q']],vc:['vel>filter',0,1,.2],kt:['key follow',0,1,.3],fe:['env2>filter',-1,1,0],
  fa:T('env2 attack',.005),fd:TR('env2 decay',.4),fs:['env2 sustain',0,1,.5],fr:TR('env2 release',.4),lr:['lfo speed',.05,20,5,'exp'],vib:['lfo>pitch',0,1,0],ldl:['lfo delay',0,4,0],lcut:['lfo>filter',0,1,0],
  vs:['vel>amp',0,1,.5],bits:['bits',4,16,16,'int'],tune:TU,mode:MODE,gl:GL},ENV('s1k',.002,.4,.8,.3,'env1 ')));
 SPX['s1k:a']=T('env1 attack',.002);
 EK.s1k=['st','en','lm','lst','lxf','rev','vxf','root','cut','res','fty','vc','kt','fe','fa','fd','fs','fr','a','d','s','r','lr','vib','ldl','lcut','vs','bits','mode','gl'];
 {const m=dedModel('s1000','s1k',{root:60,a:.002,r:.3,cut:18000},[['sample',['st','en','lm','lst']],['loop · keygroup',['lxf','rev','vxf','root']],['filter',['cut','fty','res','kt']],['env 2',['fa','fd','fs','fr']],
   ['filter mod',['fe','vc','lcut','bits']],['env 1',['a','d','s','r']],['lfo',['lr','vib','ldl','vs']],['perf',['tune','mode','gl','vol']]],
  [['piano',{a:.002,d:2,s:.5,r:.6}],['pad loop',{lm:1,lxf:.5,a:.6,r:1.5}],['filter sweep',{cut:500,fe:.6,fa:.3,fd:1.2,fs:.2}],['vel xfade',{vxf:1}],['12 bit',{bits:12,cut:9000}],['one shot',{lm:4}],['vibrato lead',{vib:.35,lr:5.5,ldl:.5,mode:2,gl:.05}]],
  '보간 커널(8탭 싱크, 6단계 데시메이션), 내부 44.1kHz 대신 앱 표본율, ENV·LFO 시간 눈금, 크로스페이드 보이스 수는 근사');if(m)m.xy=['cut','fe'];}
 /* ---- 테이프 신스 synth sampler ---- */
 dedSP('ops',Object.assign({st:['start',0,1,0],en:['end',0,1,1],lst:['loop in',0,1,.4],lend:['loop out',0,1,1],rev:['reverse',0,1,0,'sel',['off','on']],gain:['gain',-12,12,0],
  lm:['loop',0,2,1,'sel',['off','loop','hold loop']],root:['root',0,127,60,'int'],tune:TU,mode:MODE,gl:GL},ENV('ops',.005,.4,1,.4)));
 EK.ops=['st','en','lst','lend','rev','gain','lm','root','a','d','s','r','mode','gl'];
 {const m=dedModel('ssampler','ops',{root:60,lm:1,lst:.4,lend:1,a:.005,s:1,r:.4},[['sample',['st','lst','lend','en']],['play',['lm','rev','gain','root']],['envelope',['a','d','s','r']],['perf',['tune','mode','gl','vol']]],
  [['one shot',{lm:0}],['pad loop',{lm:1,lst:.3,lend:.7,a:.5,r:1.2}],['hold loop',{lm:2,lst:.2,lend:.5}],['reverse',{rev:1,lm:0}],['chop',{st:.1,en:.3,lm:0,a:.001,d:.15,s:0,r:.05}]],
  '루프 경계 크로스페이드(64표본)와 선형 보간은 근사');if(m)m.xy=['lst','lend'];}
 /* ---- 테이프 신스 drum sampler ---- */
 {const o={gain:['gain',-12,12,0],cut:['tone',200,18000,18000,'exp'],res:['reso',0,1,0],bits:['bits',4,16,16,'int'],tune:TU};const PM=['to end','loop','once','to end rev','loop rev','once rev'];
  for(let i=0;i<16;i++){const n='pad '+(i+1)+' ';o['t'+i]=[n+'pitch',-24,24,0];o['d'+i]=[n+'in',0,1,0];o['l'+i]=[n+'out',0,1,1];o['n'+i]=[n+'mode',0,5,0,'sel',PM];}
  dedSP('opd',Object.assign(o,ENV('opd',.001,.3,1,.3)));EK.opd=['gain','cut','res','bits','a','d','s','r',...[...Array(16).keys()].flatMap(i=>['t'+i,'d'+i,'l'+i,'n'+i])];
  const rv={};for(let i=0;i<16;i++)rv['n'+i]=3;
  dedModel('dsampler','opd',{a:.001,d:.3,s:1,r:.3},[['kit',['gain','cut','bits','vol']],['pad',null],['envelope',['a','d','s','r']]],
   [['tight',{d:.15,s:0,r:.05}],['crunch',{bits:8,cut:6000,gain:4}],['reverse kit',rv],['pitched down',{tune:-7}]],'실기는 24건반에 샘플 하나를 나눠 씀(여기는 패드 16개, 패드마다 샘플), 파트별 레벨 없음, 선형 보간');}
 /* ---- GM/GS 사운드 모듈 ---- */
 {const RT=['room 1','room 2','room 3','hall 1','hall 2','plate','delay','pan delay'],CT=['chorus 1','chorus 2','chorus 3','chorus 4','fb chorus','flanger','short delay','short dly fb'];const O=(l)=>[l,-64,63,0,'int'];
  dedSP('scv',{prog:['program',0,128,0,'sel',GMN.slice(0,128).concat(['drum set'])],bright:['tvf cutoff',-1,1,0],res:O('tvf reso'),atk:O('env attack'),dcy:O('env decay'),rel2:['env release',.2,3,1],
   vibr:O('vib rate'),vibd:O('vib depth'),vibdl:O('vib delay'),rev:['reverb send',0,127,40,'int'],cho:['chorus send',0,127,0,'int'],rvt:['reverb type',0,7,4,'sel',RT],cht:['chorus type',0,7,2,'sel',CT],mode:MODE,gl:GL,tune:TU});
  EK.scv=['prog','bright','res','atk','dcy','rel2','vibr','vibd','vibdl','rev','cho','rvt','cht','mode','gl'];
  const P=[0,4,16,24,33,40,48,56,65,73,80,88,99,105,114,118].map(i=>[GMN[i],{prog:i}]);P.push(['drum set',{prog:128,rev:30}],['strings hall',{prog:48,rev:80,cho:30}],['e.piano chorus',{prog:4,cho:70,cht:2}],['organ rotary-ish',{prog:17,cho:90,cht:3}]);
  const m=dedModel('scanvas','scv',{prog:0,bright:0,rel2:1,rev:40,cho:0,rvt:4,cht:2},[['program',['prog','rev','cho','vol']],['sound ctrl',['bright','res','atk','dcy']],['vibrato',['vibr','vibd','vibdl','rel2']],['effects',['rvt','cht','mode','tune']]],P,
   'ROM 웨이브가 없어 소스를 합성(악기마다 파셜 1–2개), 리버브·코러스 매크로 수치, TVF 2극');if(m){m.xy=['bright','rel2'];m.rom='gm';}}
 /* ---- Korg M1 ---- */
 {const MS=['piano','e.piano 1','e.piano 2','clav','organ 1','organ 2','pipe organ','strings','pizzicato','brass','trumpet','flute','pan flute','choir','voice','slap bass','fretless','pick bass','syn bass','guitar',
   'koto','kalimba','marimba','vibe','bell','glass','digi pad','saw','square','pulse','sine','noise','orch hit','fx bell'];const Q=(l,d)=>[l,0,99,d??0,'int'];const OC=["16'","8'","4'"];
  const FX=['off','hall','room','plate','early ref','delay','pan delay','chorus','ensemble','flanger','exciter','overdrive'];
  dedSP('km1',{om:['osc mode',0,2,0,'sel',['single','double','drum kit']],ms1:['osc1 multisound',0,33,0,'sel',MS],ms2:['osc2 multisound',0,33,7,'sel',MS],obal:['osc balance',0,100,50,'int'],
   oc1:['osc1 octave',0,2,1,'sel',OC],oc2:['osc2 octave',0,2,1,'sel',OC],oint:['osc2 interval',-12,12,0,'int'],odt:['osc2 detune',-50,50,0,'int'],pes:['pitch eg start',-99,99,0,'int'],pat:Q('pitch eg time'),
   vfc:Q('vdf cutoff',60),vfe:Q('vdf eg int',50),vfk:Q('vdf kbd track',40),vfv:Q('vdf vel sens',30),fat:Q('vdf attack'),fdt:Q('vdf decay',50),fsl:Q('vdf sustain',40),frt:Q('vdf release',40),
   aat:Q('vda attack'),adt:Q('vda decay',50),asl:Q('vda sustain',80),art:Q('vda release',40),aal:Q('vda attack lvl',99),abp:Q('vda break pt',90),ast:Q('vda slope',50),avv:Q('vda vel sens',30),
   mgw:['mg wave',0,3,0,'sel',['triangle','saw','square','sine']],mgf:Q('mg freq',50),mgd:Q('mg delay'),mgp:Q('mg pitch'),mgv:Q('mg vdf'),
   e1t:['effect 1',0,11,1,'sel',FX],e1l:['fx1 balance',0,100,30,'int'],e2t:['effect 2',0,11,7,'sel',FX],e2l:['fx2 balance',0,100,25,'int'],mode:MODE,gl:GL,tune:TU});
  EK.km1=['om','ms1','ms2','obal','oc1','oc2','oint','odt','pes','pat','vfc','vfe','vfk','vfv','fat','fdt','fsl','frt','aat','adt','asl','art','aal','abp','ast','avv','mgw','mgf','mgd','mgp','mgv','e1t','e1l','e2t','e2l','mode','gl'];
  const i=n=>MS.indexOf(n);
  const P=[['house piano',{om:1,ms1:i('piano'),ms2:i('e.piano 2'),obal:35,vfc:75,vfe:30,adt:60,asl:40,art:35,e1t:2,e1l:25,e2t:7}],['piano 16\'',{om:1,ms1:i('piano'),ms2:i('piano'),oc2:0,obal:40,vfc:78,asl:30,adt:65,e1t:1}],
   ['e.piano dx',{ms1:i('e.piano 2'),vfc:80,vfe:20,asl:50,adt:60,e2t:7,e2l:35}],['organ 2',{ms1:i('organ 2'),vfc:85,vfe:0,aat:0,asl:99,art:10,e1t:2,e2t:8,e2l:40}],
   ['lore pad',{om:1,ms1:i('digi pad'),ms2:i('choir'),odt:8,vfc:55,vfe:40,fat:60,fdt:70,aat:60,art:65,mgf:30,mgv:30,e1t:1,e1l:45,e2t:8}],['universe',{om:1,ms1:i('glass'),ms2:i('digi pad'),oint:7,vfc:65,aat:45,art:70,mgp:5,e1t:1,e1l:50,e2t:7}],
   ['strings',{om:1,ms1:i('strings'),ms2:i('strings'),odt:9,vfc:65,aat:40,art:55,mgp:4,mgd:50,e1t:1,e1l:40,e2t:8,e2l:30}],['pizz',{ms1:i('pizzicato'),vfc:70,asl:0,adt:45,art:30,e1t:2}],
   ['slap bass',{ms1:i('slap bass'),oc1:0,vfc:72,vfe:35,fdt:40,asl:60,art:15,e1t:0,e2t:0}],['fretless',{ms1:i('fretless'),oc1:0,vfc:60,asl:80,art:20,mgp:3,mgd:55,e1t:2,e1l:15,e2t:7}],
   ['synth bass',{om:1,ms1:i('saw'),ms2:i('square'),oc1:0,oc2:0,odt:7,vfc:30,vfe:75,fdt:35,fsl:10,asl:80,art:10,e1t:0,e2t:0}],['brass',{om:1,ms1:i('brass'),ms2:i('trumpet'),odt:6,vfc:50,vfe:60,fat:25,fdt:45,fsl:40,aat:15,e1t:1,e1l:30}],
   ['pan flute',{ms1:i('pan flute'),vfc:70,aat:20,mgp:5,mgd:50,e1t:1,e1l:40,e2t:5,e2l:20}],['kalimba',{ms1:i('kalimba'),vfc:80,asl:0,adt:55,e1t:1,e1l:35}],
   ['choir',{om:1,ms1:i('choir'),ms2:i('voice'),odt:6,vfc:60,aat:50,art:60,e1t:1,e1l:50,e2t:8}],['bell pad',{om:1,ms1:i('bell'),ms2:i('digi pad'),vfc:75,aat:10,art:70,e1t:1,e1l:50,e2t:7}],
   ['koto',{ms1:i('koto'),vfc:78,asl:0,adt:60,e1t:2,e1l:25}],['marimba',{ms1:i('marimba'),vfc:80,asl:0,adt:50,e1t:2,e1l:25}],['big hit',{om:1,ms1:i('orch hit'),ms2:i('brass'),vfc:90,asl:0,adt:40,e1t:1,e1l:45}],
   ['m1 kit',{om:2,vfc:95,vfe:0,asl:99,art:30,e1t:2,e1l:20,e2t:0}]];
  const m=dedModel('m1','km1',Object.assign({},P[0][1]),[['oscillator',['om','ms1','ms2','obal']],['osc tune',['oc1','oc2','oint','odt']],['vdf',['vfc','vfe','vfk','vfv']],['vdf eg',['fat','fdt','fsl','frt']],
   ['vda eg',['aat','adt','asl','art']],['vda eg 2',['aal','abp','ast','avv']],['mg',['mgf','mgd','mgp','mgv']],['pitch eg',['pes','pat','mgw','gl']],['effects',['e1t','e1l','e2t','e2l']],['perf',['mode','tune','vol']]],P,
   'ROM 멀티사운드는 합성 소스, EG·컷오프 눈금, VDF 2극, VDF EG를 네 값으로 줄임, 이펙트 33종 중 11종만');if(m){m.xy=['vfc','vfe'];m.rom='m1';}}
 /* ---- ProTracker ---- */
 dedSP('ptk',Object.assign({smp:['sample',1,31,1,'int'],sync:SP.sync2,sep:['stereo',0,1,.6],interp:['output',0,1,0,'sel',['paula','linear']],amg:['amiga',0,1,0,'sel',['a500','a1200']],
  led:['led filter',0,2,2,'sel',['off','on','song e0x']],tune:TU},ENV('ptk',.001,.4,1,.1)));
 EK.ptk=['smp','sync','sep','interp','amg','led','a','d','s','r'];
 dedModel('tracker','ptk',{smp:1,sync:0,sep:.6,interp:0,amg:0,led:2,a:.001,s:1,r:.1},[['tracker',['smp','sync','sep','interp']],['paula',['amg','led','tune','vol']],['amp',['a','d','s','r']]],
  [['a500 led on',{led:1}],['a1200 clean',{amg:1,led:0}],['mono',{sep:0}],['hard pan',{sep:1}],['linear',{interp:1}]],'파인튠 주기 표는 공식으로 계산(실제 표와 1 정도 차이), EFx와 표본 교체 타이밍 버릇은 뺌');
 /* ---- 드럼: dbox(d-box), beatchip ---- */
 {const o={tune:TU,dec:['decay',.2,3,1],tone:['tone',500,16000,16000,'exp'],drv:['drive',0,1,0],p2:['osc2 pitch',-24,24,0],w2:['osc2 wave',-1,1,0],e2:['osc2 env',.1,4,1,'exp']};
  for(let i=0;i<16;i++){o['t'+i]=[DRN[i]+' pitch',-24,24,0];o['d'+i]=[DRN[i]+' env',.1,4,1,'exp'];o['l'+i]=[DRN[i]+' wave',0,2,1];o['n'+i]=[DRN[i]+' x-mod',-1,1,0];}
  dedSP('dbx',o);EK.dbx=['tune','dec','tone','drv','p2','w2','e2',...[...Array(16).keys()].flatMap(i=>['t'+i,'d'+i,'l'+i,'n'+i])];
  const m=dedModel('dbox','dbx',{tune:0,dec:1,tone:16000},[['dbox',['tune','dec','tone','vol']],['pad',null],['shift',['p2','w2','e2','drv']]],
   [['deep',{dec:1.5,tone:9000}],['tight',{dec:.5,drv:.2}],['metal',{w2:.5,n5:.4,n6:.4,n7:.4}],['crunch',{drv:.6,tone:7000}],['fm toms',{n8:.6,n9:.6,n10:.6}],['square kit',{l0:1.6,l2:1.6,l8:1.7,l9:1.7,l10:1.7}]],
   '패드별 기본 소리, 파형 잇기, 피치 스윕 수치는 설명서에 없어 정함. 실기는 24건반(여기 패드 16개)');if(m){m.drum=1;m.scene='drum';}}
 {const o={kit:['machine',0,3,2,'sel',['lm-1','dmx','chip','sp-12']],tune:TU,dec:['decay',.1,1,1],tone:['tone',500,16000,16000,'exp'],drv:['drive',0,1,0]};
  for(let i=0;i<16;i++){o['t'+i]=[DRN[i]+' tune',-24,24,0];o['d'+i]=[DRN[i]+' decay',.1,1,1];o['l'+i]=[DRN[i]+' level',0,1.5,1];o['n'+i]=[DRN[i]+' pan',-1,1,0];}
  dedSP('bchp',o);EK.bchp=['kit','tune','dec','tone','drv',...[...Array(16).keys()].flatMap(i=>['t'+i,'d'+i,'l'+i,'n'+i])];
  const m=dedModel('beatchip','bchp',{kit:2},[['kit',['kit','tune','dec','tone']],['pad',null],['out',['drv','vol']]],
   [['lm-1',{kit:0}],['dmx',{kit:1}],['chip',{kit:2}],['sp-12',{kit:3}],['sp-12 slow',{kit:3,tune:-5}],['crunch',{drv:.5,tone:7000}]],
   'ROM 소리는 합성, 기계별 클록(lm-1 약 28kHz, dmx 약 25kHz)과 재구성 필터 차단은 근사');if(m){m.drum=1;m.scene='drum';}}
 /* ---- 확장 카플러스-스트롱 ---- */
 dedSP('kps',Object.assign({damp:['bright',0,1,.4],fbk:['sustain',.9,.9995,.996],pos:['pluck pos',.05,1,.3],col:['pick dir',0,1,.5],bod:['body',200,16000,6000,'exp'],stf:['stiffness',0,1,0],dyn:['dynamics',0,1,.5],
  tune:TU,mode:MODE,gl:GL},ENV('kps',.001,1,1,.35)));
 EK.kps=['damp','fbk','pos','col','bod','stf','dyn','a','d','s','r','mode','gl'];
 dedModel('pluck','kps',{a:.001,d:1,s:1,r:.35},[['string',['damp','fbk','pos','col']],['tone',['stf','dyn','bod','vol']],['amp',['a','d','s','r']]],
  [['nylon',{damp:.2,col:.3,bod:3500}],['steel',{damp:.7,col:.8,fbk:.998}],['koto',{pos:.12,damp:.6,fbk:.993}],['harp',{damp:.45,fbk:.9985,bod:5000}],['piano wire',{stf:.6,damp:.6,fbk:.998,pos:.12}],['soft touch',{dyn:1,col:.2}]],
  '몸통 공진 대신 1극 저역 통과, 피치 벤드는 음을 칠 때만 반영');
 /* ---- 라인 입력 기타 앰프 ---- */
 dedSP('inp',Object.assign({ig:['input gain',0,4,1],gate:['gate',0,1,0],amod:['amp',0,3,0,'sel',['clean','crunch','lead','class a']],gain:['gain',0,1,.5],bass:K10('bass'),mid:K10('middle'),treb:K10('treble'),
  pres:K10('presence'),mvol:K10('master'),sag:K10('sag'),cab:['cabinet',0,3,1,'sel',['1x12 open','2x12','4x12','off (di)']]},ENV('inp',.001,.3,1,.05)));
 EK.inp=['ig','gate','amod','gain','bass','mid','treb','pres','mvol','sag','cab','a','d','s','r'];
 {const m=dedModel('ampin','inp',{ig:1,a:.001,s:1,r:.05},[['input',['ig','gate','amod','cab']],['preamp',['gain','bass','mid','treb']],['power',['mvol','pres','sag','vol']]],
  [['clean',{amod:0,gain:.3}],['crunch',{amod:1,gain:.6}],['lead',{amod:2,gain:.8,gate:.4,mid:6}],['class a chime',{amod:3,gain:.5,treb:7}],['di (no cab)',{cab:3}]],
  '3극관 정적 곡선, 단별 이득·필터 값, 블로킹 시간 상수, 캐비닛(IR 대신 필터)');if(m)m.fx=undefined;}
 /* GM 액정(SCN.sc)은 롬 엔진일 때만 악기 이름을 보인다. ui 파일을 건드리지 않고 전용 엔진(scv)도 이름이 보이도록 감싼다 */
 if(typeof queueMicrotask==='function')queueMicrotask(()=>{if(typeof SCN==='undefined'||!SCN.sc)return;const o=SCN.sc;
  SCN.sc=c=>{const m=c.m;if(m&&m.model&&m.model.e==='scv'){const mm=Object.create(m);mm.model=Object.assign(Object.create(m.model),{e:'rom'});return o(Object.assign({},c,{m:mm}));}return o(c);};});
})();
