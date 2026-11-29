/* ===== OR–4 definitions: params, machines, presets ===== */
const WAVES=['saw','pulse','tri','sine','wave','noise','phase','step'];
const WTS=['sweep','formant','pwm','sync','fold','vocal','organ','digital','sq80','harm','dna','stair','basic','harmonix','growl','hollow','glass','chord'];const WARPS=['off','bend +','bend -','sync','mirror','pwm','quantize','fm from b'];
const FTS=['lp12','lp24','lp18','hp12','bp12','notch'];
const LFS=['sine','tri','saw','square','s&h'];
const NOTE=['c','c#','d','d#','e','f','f#','g','g#','a','a#','b'];
const nn=n=>NOTE[((n%12)+12)%12]+(Math.floor(n/12)-1);
/* spec: [label,min,max,def,curve,opts] curve: lin exp int sel pow */
const SP={
 o1w:['osc1',0,7,0,'sel',WAVES],o1pw:['pw1',.03,.97,.5],ssv:['voices',1,9,1,'int'],ssd:['detune',0,1,.3],
 o2w:['osc2',0,7,0,'sel',WAVES],o2pw:['pw2',.03,.97,.5],o2s:['semi',-24,24,0,'int'],o2f:['fine',-50,50,7],o2m:['osc2 lvl',0,1,.5],o1m:['osc1 lvl',0,1,.8],
 o3w:['osc3',0,7,0,'sel',WAVES],o3s:['semi3',-24,24,-12,'int'],o3m:['osc3 lvl',0,1,0],sub:['sub',0,1,0],nz:['noise',0,1,0],fm:['fm',0,1,0],ring:['ring',0,1,0],sync:['sync',0,1,0,'sel',['off','on']],
 wt:['table',0,11,0,'sel',WTS],wp:['pos',0,1,0],wenv:['pos env',-1,1,0],wlfo:['pos lfo',0,1,0],
 ft:['filter',0,5,1,'sel',FTS],cut:['cutoff',30,18000,2400,'exp'],res:['reso',0,1,.2],drv:['drive',0,1,0],kt:['key trk',0,1,.3],
 fe:['f.env',-1,1,.3],fa:['f.atk',.001,8,.005,'exp'],fd:['f.dec',.005,8,.4,'exp'],fs:['f.sus',0,1,.2],fr:['f.rel',.005,8,.4,'exp'],
 a:['attack',.001,8,.005,'exp'],d:['decay',.005,8,.4,'exp'],s:['sustain',0,1,.7],r:['release',.005,10,.35,'exp'],
 hpf:['hpf',10,2000,10,'exp'],gl:['glide',0,1.5,0,'pow'],mode:['voice',0,3,0,'sel',['poly','mono','legato','duo']],
 vib:['vibrato',0,1,0],lr:['lfo rate',.05,30,5,'exp'],ls:['lfo shape',0,4,0,'sel',LFS],lpw:['pwm',0,.45,0],lcut:['lfo>cut',0,1,0],lamp:['trem',0,1,0],
 pm:['poly mod',-24,24,0],vc:['vel>cut',0,1,.3],acc:['accent',0,1,0],drift:['drift',0,1,.15],spr:['spread',0,1,.3],
 atk:['attack pcm',0,5,0,'sel',['off','breath','mallet','bell','chiff','pluck']],atl:['pcm lvl',0,1,.5],atd:['pcm dec',.01,2,.15,'exp'],bits:['bits',4,16,16,'int'],
 penv:['pitch env',-48,48,0],tele:['teleport',0,1,0],vol:['volume',0,1.5,.8],tune:['tune',-24,24,0,'int'],
 alg:['algorithm',0,7,0,'sel',['1 serial','2 pair+3','3 pairs','4 two trios','5 3>1','6 1>5','7 pair+4','8 additive']],fb:['feedback',0,1,.2],vs:['vel sens',0,1,.5],det:['detune',0,10,0],
 con:['connect',0,5,0,'sel',['2op fm','2op add','4op fm-fm','4op am-fm','4op fm-am','4op am-am']],ofb:['feedback',0,7,0,'int'],egt:['eg type',0,1,0,'sel',['sustain','percussive']],
 vibr:['vibrato',0,2,0,'sel',['off','7c','14c']],trem:['tremolo',0,2,0,'sel',['off','1db','4.8db']],
 wf:['wave',0,7,1,'sel',['tri','saw','pulse','noise','tri+saw','tri+pls','saw+pls','t+s+p']],pw:['pulse w',.02,.98,.5],sa:['attack',0,15,1,'int'],sd:['decay',0,15,6,'int'],ss:['sustain',0,15,10,'int'],sr:['release',0,15,6,'int'],
 mr:['mod ratio',0,7,1,'sel',['.5','1','1.5','2','3','4','5','7']],fmode:['filter',0,5,1,'sel',['off','lp','bp','hp','notch','lp+bp']],fc:['cutoff',0,2047,900,'int'],fres:['reso',0,15,6,'int'],chip:['chip',0,1,0,'sel',['6581','8580']],arp:['chip arp',0,60,0],
 pchip:['chip',0,1,0,'sel',['ay-3-8910','ym2149']],clk:['clock',0,2,1,'sel',['1.0mhz','1.77mhz','2.0mhz']],ton:['tone',0,1,1,'sel',['off','on']],non:['noise',0,1,0,'sel',['off','on']],np:['noise per',0,31,6,'int'],
 hwe:['hw env',0,6,0,'sel',['off','saw \\','saw /','tri \\/','tri /\\','decay','attack']],er:['env ratio',0,5,1,'sel',['1','2','4','8','16','32']],lvl:['level',0,15,15,'int'],
 b1:["16'",0,8,8,'int'],b2:["5 1/3'",0,8,8,'int'],b3:["8'",0,8,8,'int'],b4:["4'",0,8,0,'int'],b5:["2 2/3'",0,8,0,'int'],b6:["2'",0,8,0,'int'],b7:["1 3/5'",0,8,0,'int'],b8:["1 1/3'",0,8,0,'int'],b9:["1'",0,8,0,'int'],
 perc:['perc',0,2,0,'sel',['off','2nd','3rd']],pvol:['perc vol',0,1,0,'sel',['normal','soft']],pdec:['perc dec',0,1,0,'sel',['fast','slow']],click:['click',0,1,.4],leak:['leakage',0,1,.15],vc2:['vib/cho',0,6,0,'sel',['off','v1','v2','v3','c1','c2','c3']],
 em:['model',0,2,0,'sel',['tine mk1','tine mk2','reed 200a']],hard:['hammer',0,1,.5],bell:['bell',0,1,.4],bark:['bark',0,1,.4],dec:['decay',.2,3,1],tone:['tone',500,16000,7000,'exp'],
 damp:['bright',0,1,.4],fbk:['sustain',.9,.9995,.996],pos:['pluck pos',.05,1,.3],col:['color',0,1,.5],bod:['body',200,16000,6000,'exp'],
 kit:['kit',0,3,0,'sel',['808','909','chip','lofi']],dec2:['decay',.2,3,1],
 root:['root',0,127,60,'int'],st:['start',0,1,0],en:['end',0,1,1],lm:['loop',0,2,0,'sel',['off','fwd','ping']],lst:['loop st',0,1,.5],rev:['reverse',0,1,0,'sel',['off','on']],
 smp:['sample',1,31,1,'int'],sync2:['tempo',0,1,0,'sel',['mod','project']],sep:['stereo',0,1,.6],interp:['interp',0,1,0,'sel',['amiga','linear']],
 ig:['input gain',0,4,1],
 wa:['table a',0,17,12,'sel',WTS],wb:['table b',0,17,12,'sel',WTS],pa:['pos a',0,1,.5],pb:['pos b',0,1,.5],wma:['warp a',0,7,0,'sel',WARPS],wmb:['warp b',0,7,0,'sel',WARPS],wwa:['warp amt a',0,1,0],wwb:['warp amt b',0,1,0],
 uva:['unison a',1,8,1,'int'],uvb:['unison b',1,8,1,'int'],uda:['detune a',0,1,.2],udb:['detune b',0,1,.2],lva:['level a',0,1,.8],lvb:['level b',0,1,0],oca:['oct a',-24,24,0,'int'],ocb:['semi b',-24,24,0,'int'],fib:['fine b',-50,50,0],pea:['env>pos a',-1,1,0],peb:['env>pos b',-1,1,0],lpa:['lfo>pos a',0,1,0],lpb:['lfo>pos b',0,1,0],wid:['width',0,1,.7],
 mdl:['model',0,3,0,'sel',['string','bowed','modal','blown']],mat:['material',0,9,0,'sel',['wood','metal','glass','bell','stone','gong','skin','tine','steel pan','ceramic']],dmp:['decay',.05,12,2,'exp'],brth:['breath',0,1,.1],bow:['bow',0,1,0],buzz:['buzz',0,1,0],inh:['stiffness',0,1,0],bodm:['body mix',0,1,.4],air:['air',0,1,0],prog:['program',0,128,0,'int'],bright:['bright',-1,1,0],rel2:['release',.2,3,1],
};
/* per-key overrides when keys collide */
const SPX={'piano:pos':['strike pos',.05,.4,.12],'piano:nz':['hammer noise',0,1,.3],'piano:r':['damper',.05,3,.35,'exp'],'acou:hard':['exciter',0,1,.5],'acou:pos':['position',.05,1,.3],'acou:bod':['body',60,8000,600,'exp'],'opl:fb':SP.ofb,'psg:chip':SP.pchip,'organ:vc':SP.vc2,'drum:dec':SP.dec2,'trk:sync':SP.sync2,'smp:tune':['tune',-24,24,0,'int']};
for(let i=1;i<=6;i++){SP['r'+i]=['ratio '+i,0,20,1,'sel',[.5,1,1.5,2,2.5,3,3.5,4,4.5,5,6,7,8,9,10,11,12,13,14,15,16].map(String)];SP['l'+i]=['level '+i,0,1,.6];SP['d'+i]=['decay '+i,.01,10,.8,'exp'];SP['s'+i]=['sus '+i,0,1,.3];}
for(let i=1;i<=4;i++){SP['m'+i]=['mult '+i,0,15,1,'sel',['.5','1','2','3','4','5','6','7','8','9','10','10','12','12','15','15']];SP['w'+i]=['wave '+i,0,7,0,'sel',['sine','half','abs','quarter','even','abs even','square','log saw']];SP['tl'+i]=['atten '+i,0,63,i===1?18:0,'int'];SP['ar'+i]=['ar '+i,0,15,13,'int'];SP['dr'+i]=['dr '+i,0,15,5,'int'];SP['sl'+i]=['sl '+i,0,15,4,'int'];SP['rr'+i]=['rr '+i,0,15,6,'int'];}
const DRN=['kick','boom','snare','rim','clap','c.hat','o.hat','ride','tom l','tom m','tom h','bell','clave','shake','conga','zap'];
for(let i=0;i<16;i++){SPX['drum:t'+i]=[DRN[i]+' pitch',-24,24,0];SPX['drum:d'+i]=[DRN[i]+' decay',.1,4,1,'exp'];SPX['drum:l'+i]=[DRN[i]+' level',0,1.5,1];SPX['drum:n'+i]=[DRN[i]+' pan',-1,1,0];}
function spec(k,e){const s=SPX[e+':'+k]||SP[k];if(!s)return null;return{k,l:s[0],mn:s[1],mx:s[2],d:s[3],c:s[4]||'lin',o:s[5]};}

const VAK=['o1w','o1pw','ssv','ssd','o2w','o2pw','o2s','o2f','o2m','o1m','o3w','o3s','o3m','sub','nz','fm','ring','sync','wt','wp','wenv','wlfo','ft','cut','res','drv','kt','fe','fa','fd','fs','fr','a','d','s','r','hpf','gl','mode','vib','lr','ls','lpw','lcut','lamp','pm','vc','acc','drift','spr','atk','atl','atd','bits','penv','tele'];
const COM=['vol','tune','lr','ls'];
const EK={va:VAK,fm6:['alg','fb','vs','det','a','r','vib','gl','mode',...[1,2,3,4,5,6].flatMap(i=>['r'+i,'l'+i,'d'+i,'s'+i])],
 opl:['con','fb','egt','vibr','trem','arp','gl','mode',...[1,2,3,4].flatMap(i=>['m'+i,'w'+i,'tl'+i,'ar'+i,'dr'+i,'sl'+i,'rr'+i])],
 sid:['wf','pw','sa','sd','ss','sr','ring','sync','mr','fmode','fc','fres','chip','arp','lpw','vib','lcut','gl','mode','a','d','s','r'],
 psg:['chip','clk','ton','non','np','hwe','er','lvl','a','d','s','r','arp','vib','gl','mode'],
 organ:['b1','b2','b3','b4','b5','b6','b7','b8','b9','perc','pvol','pdec','click','leak','drv','vc'],
 ep:['em','hard','bell','bark','dec','r','tone','gl','mode'],pluck:['damp','fbk','pos','col','bod','a','d','s','r'],
 drum:['kit','tune','dec','tone','drv',...[...Array(16).keys()].flatMap(i=>['t'+i,'d'+i,'l'+i,'n'+i])],
 smp:['root','st','en','lm','lst','rev','bits','cut','res','a','d','s','r','gl','mode'],
 trk:['smp','sync','sep','interp','a','d','s','r'],inp:['ig','a','d','s','r'],piano:['hard','dec','det','inh','pos','tone','nz','r','spr','gl','mode'],wtx:['wa','pa','wma','wwa','uva','uda','lva','oca','wb','pb','wmb','wwb','uvb','udb','lvb','ocb','fib','pea','peb','lpa','lpb','wid','sub','nz','ft','cut','res','drv','kt','fe','fa','fd','fs','fr','a','d','s','r','vib','gl','mode','spr','lcut','vc'],acou:['mdl','mat','hard','dmp','pos','bod','bodm','brth','bow','buzz','inh','air','sub','tele','a','d','s','r','vib','gl','mode','spr']};
function engDefaults(e){const o={};[...EK[e],...COM].forEach(k=>{const s=spec(k,e);if(s)o[k]=s.d;});if(e==='organ'){o.b4=0;}if(e==='opl')o.fb=3;if(e==='drum'){o.tone=16000;o.dec=1;o.drv=0;}if(e==='smp'||e==='trk'){o.cut=18000;}if(e==='psg')o.chip=0;if(e==='sid'){o.a=.01;o.d=.3;o.s=.7;o.r=.3;}
 if(e==='va')Object.assign(o,{ssv:1});return o;}
const VAP=[['osc',['o1w','o2w','o2s','o2f']],['mix',['o1m','o2m','sub','nz']],['filter',['ft','cut','res','drv']],['f.env',['fe','fa','fd','fs']],['amp',['a','d','s','r']],['lfo',['lr','ls','vib','lcut']],['perf',['mode','gl','spr','vol']]];
/* machine models */
const M=[];
function mm(id,code,name,cat,e,def,pages,extra){const o=Object.assign({id,code,name,cat,e,def:def||{},pages:pages||VAP,pre:[]},extra||{});M.push(o);return o;}
const pre=(m,list)=>{m.pre=list;};
/* ---- tape-synth engines (op style) ---- */
let m;
m=mm('cluster','CLS–1','cluster','tape synths','va',{o1w:0,ssv:7,ssd:.45,ft:0,cut:3800,res:.15,a:.12,r:1.2,spr:.8,o2m:0},[['cluster',['ssv','ssd','spr','cut']],['tone',['ft','res','fe','o1w']],['amp',['a','d','s','r']],['lfo',['lr','ls','vib','lcut']],['perf',['mode','gl','drift','vol']]]);
pre(m,[['wide pad',{ssv:9,ssd:.55,a:.6,r:2}],['unison lead',{ssv:5,ssd:.25,mode:2,gl:.06,cut:6000,a:.005}],['dark choir',{ssv:7,o1w:4,wt:5,wp:.4,cut:1600,a:.4}]]);
m=mm('digital','DGT–1','digital','tape synths','va',{o1w:4,wt:7,wp:.2,o2m:0,ft:1,cut:5000,res:.3,wenv:.5,fe:.2,bits:10},[['digital',['wt','wp','wenv','bits']],['filter',['cut','res','fe','drv']],['amp',['a','d','s','r']],['lfo',['lr','ls','wlfo','vib']],['perf',['mode','gl','spr','vol']]]);
pre(m,[['glass',{wt:9,wenv:.8,fd:.6,bits:12}],['crunch',{wt:11,bits:6,drv:.5}],['ppg sweep',{wt:0,wenv:.9,fd:1.2}]]);
m=mm('dna','DNA–1','dna','tape synths','va',{o1w:4,wt:10,wp:.5,wlfo:.6,lr:7,ls:4,nz:.08,o2m:.3,o2w:5,ft:4,cut:1800,res:.5,fe:.3},[['dna',['wp','wlfo','nz','lr']],['filter',['ft','cut','res','fe']],['amp',['a','d','s','r']],['mod',['ls','o2m','drv','vib']],['perf',['mode','gl','spr','vol']]]);
pre(m,[['cpu noise',{wlfo:1,lr:18,nz:.2}],['data drone',{a:1.2,r:2,wlfo:.3,lr:.5}]]);
m=mm('drwave','DRW–8','dr. wave','tape synths','va',{o1w:7,wp:.2,o2w:1,o2s:12,o2m:.25,bits:6,ft:0,cut:9000,res:.1,lpw:.3,lr:3,vib:.05},[['wave',['o1w','wp','wenv','bits']],['osc2',['o2w','o2s','o2m','lpw']],['filter',['cut','res','fe','fd']],['amp',['a','d','s','r']],['perf',['lr','vib','mode','vol']]]);
pre(m,[['nes lead',{o1w:1,o1pw:.25,bits:5,mode:2}],['8bit bell',{o1w:7,wenv:.7,fd:.2,s:.2}]]);
m=mm('dsynth','DSY–2','dsynth','tape synths','va',{o1w:0,o2w:1,o2f:10,o2m:.6,ft:1,cut:1600,res:.35,fe:.45,fd:.5});
pre(m,[['classic bass',{mode:1,cut:500,fe:.6,fd:.25,s:0,o2s:-12}],['brass',{a:.06,fe:.4,fa:.08,cut:900}],['soft keys',{fd:.8,s:.3,cut:2000,fe:.2}]]);
m=mm('fm4','FM–4','fm','tape synths','fm6',{alg:1,r1:1,r2:13,l2:.45,d2:.3,s2:0,r3:1,r4:1,l4:.35,d4:1,r5:0,l5:0,l6:0,l1:.8,l3:.6,a:.002,r:.5},[['fm',['alg','fb','l2','l4']],['ratio',['r1','r2','r3','r4']],['decay',['d1','d2','d3','d4']],['sus',['s1','s2','s3','s4']],['perf',['a','r','vs','vol']]]);
pre(m,[['e.piano',{}],['bell',{alg:2,r2:7,l2:.5,d1:3,d3:3,r4:3.5}],['metal',{alg:0,fb:.7,r2:5,r3:3}]]);
m=mm('phase','PHS–1','phase','tape synths','va',{o1w:6,wp:.4,wenv:.5,o2w:6,o2s:-12,o2m:.3,ft:0,cut:12000,res:0,fe:0,fd:.5},[['phase',['wp','wenv','o2m','o2s']],['env',['fa','fd','fs','fr']],['amp',['a','d','s','r']],['filter',['cut','res','ft','drv']],['perf',['lr','wlfo','mode','vol']]]);
pre(m,[['cz brass',{wp:.2,wenv:.7,fa:.05,fd:.6,fs:.4}],['reso sweep',{wenv:1,fd:1.5,fs:0}]]);
m=mm('pulse','PLS–1','pulse','tape synths','va',{o1w:1,o1pw:.35,lpw:.3,lr:.8,o2w:1,o2f:-8,o2m:.4,ft:1,cut:2200,res:.25},[['pulse',['o1pw','lpw','lr','o2m']],['filter',['cut','res','fe','fd']],['amp',['a','d','s','r']],['tone',['sub','nz','drift','spr']],['perf',['mode','gl','vib','vol']]]);
pre(m,[['pwm strings',{a:.4,r:1.2,lpw:.4,lr:.5}],['hollow bass',{mode:1,o1pw:.15,cut:700,sub:.5}]]);
m=mm('string','STR–1','string','tape synths','pluck',{},[['string',['damp','fbk','pos','col']],['body',['bod','a','r','vol']]]);
pre(m,[['nylon',{damp:.2,col:.3,bod:3500}],['steel',{damp:.7,col:.8,fbk:.998}],['koto',{pos:.12,damp:.6,fbk:.993}],['harp',{damp:.45,fbk:.9985,bod:5000}]]);
m=mm('voltage','VLT–1','voltage','tape synths','va',{o1w:0,o2w:2,o2f:-14,o2m:.5,drift:.8,ft:1,drv:.5,cut:1400,res:.45,fe:.4,lcut:.1,lr:.3},[['voltage',['drift','o2f','drv','lcut']],['filter',['cut','res','fe','fd']],['amp',['a','d','s','r']],['osc',['o1w','o2w','o2m','sub']],['perf',['mode','gl','lr','vol']]]);
pre(m,[['warm cv',{}],['unstable',{drift:1,lr:.1,lcut:.3}]]);
m=mm('dimension','DIM–1','dimension','tape synths','va',{o1w:0,ssv:2,ssd:.2,o2w:1,o2f:5,o2m:.4,spr:1,ft:1,cut:2600,res:.2,a:.03,r:.8},[['dimension',['spr','ssd','o2f','drift']],['filter',['cut','res','fe','fd']],['amp',['a','d','s','r']],['osc',['o1w','o2w','o2m','sub']],['perf',['mode','gl','vib','vol']]],{fx:['jchor']});
pre(m,[['stereo poly',{}],['wide brass',{a:.05,fe:.5,fa:.06,cut:900}]]);
m=mm('ssampler','SMP–S','synth sampler','tape synths','smp',{root:60,lm:1,lst:.4,a:.005,r:.4},[['sample',['st','en','lm','lst']],['tone',['cut','res','bits','rev']],['amp',['a','d','s','r']],['perf',['root','tune','mode','vol']]],{samp:'synth'});
m=mm('dsampler','SMP–D','drum sampler','tape synths','smp',{root:60,a:.001,d:.3,s:1,r:.3},[['kit',['cut','res','bits','vol']],['amp',['a','d','s','r']]],{samp:'drum'});
m=mm('dbox','DBX–1','dbox','tape synths','drum',{kit:0},null,{drum:1});
m=mm('vocoder','VOC–1','vocoder','tape synths','va',{o1w:0,o2w:1,o2s:-12,o2m:.5,nz:.15,ssv:3,ssd:.2,ft:3,cut:80,res:0,a:.01,r:.3},[['carrier',['o1w','o2w','o2s','nz']],['ensemble',['ssv','ssd','spr','o2m']],['amp',['a','d','s','r']],['perf',['mode','gl','vib','vol']]],{fx:['vocod'],mic:1});
m=mm('ampin','AMP–1','amp (line in)','tape synths','inp',{ig:1,a:.001,s:1,r:.05},[['input',['ig','vol']]],{fx:['amp'],mic:1,live:1});
/* ---- virtual analog ---- */
m=mm('virus','VIR–C','virus a/b/c style','virtual analog','va',{o1w:0,o2w:1,o2f:9,ssv:5,ssd:.35,cut:1800,res:.35,fe:.45,spr:.6},[['osc',['o1w','o2w','o2s','o2m']],['hypersaw',['ssv','ssd','fm','sync']],['filter',['ft','cut','res','drv']],['f.env',['fe','fa','fd','fs']],['amp',['a','d','s','r']],['lfo',['lr','ls','lcut','vib']],['perf',['kt','spr','gl','mode']]],{fx:['chor']});
pre(m,[['hypersaw lead',{ssv:9,ssd:.5,cut:5000,fe:.2,mode:2,gl:.05}],['trance pad',{ssv:7,a:.8,r:1.6,cut:1600,fe:.1}],['acid virus',{ssv:1,ft:2,res:.8,fe:.7,fd:.2,s:0,fs:0,mode:2}],['sync lead',{ssv:1,sync:1,o2s:12,pm:14,fe:.3}]]);
m=mm('virusti','VIR–TI','virus ti style','virtual analog','va',{o1w:4,wt:7,wp:.3,wenv:.4,o2w:0,ssv:3,ssd:.3,ft:1,cut:2200,res:.3,fe:.3},[['wave',['wt','wp','wenv','wlfo']],['osc',['o1w','o2w','o2s','o2m']],['hypersaw',['ssv','ssd','fm','sync']],['filter',['ft','cut','res','drv']],['f.env',['fe','fa','fd','fs']],['amp',['a','d','s','r']],['perf',['lr','spr','gl','mode']]]);
pre(m,[['wave pad',{a:.6,r:1.5,wlfo:.4,lr:.3}],['digital pluck',{fd:.25,s:0,fs:0,wenv:.8}]]);
m=mm('nord1','NRD–1','nord lead 1 style','virtual analog','va',{o1w:1,o2w:0,sync:1,o2s:7,pm:12,ft:1,cut:3000,res:.3,fe:.3},[['osc',['o1w','o2w','o2s','o2f']],['mod',['fm','ring','sync','pm']],['filter',['ft','cut','res','drv']],['f.env',['fe','fa','fd','fs']],['amp',['a','d','s','r']],['lfo',['lr','ls','vib','lpw']],['perf',['mode','gl','spr','vol']]]);
pre(m,[['sync scream',{pm:20,fd:.3}],['fm bell',{sync:0,fm:.5,o2s:19,s:.2,d:1}],['ring mod',{sync:0,ring:.8,o1m:.3,o2s:5}]]);
m=mm('nord2','NRD–2X','nord lead 2/2x style','virtual analog','va',{o1w:0,o2w:1,o2f:6,ssv:2,ssd:.2,ft:1,cut:2400,res:.3,fe:.35,spr:.5,lpw:.15,lr:.6},M[M.length-1].pages);
pre(m,[['detune strings',{a:.3,r:1,fe:.1}],['pwm pad',{o1w:1,lpw:.3,a:.5}],['bass',{mode:1,cut:600,s:0,fd:.25}]]);
m=mm('jp8k','JP–8K','jp-8000 supersaw style','virtual analog','va',{o1w:0,ssv:7,ssd:.45,o2m:.3,ft:0,cut:6000,res:.1,fe:.1,spr:.6},[['supersaw',['ssv','ssd','o2m','o2s']],['filter',['ft','cut','res','drv']],['f.env',['fe','fa','fd','fs']],['amp',['a','d','s','r']],['lfo',['lr','ls','lcut','vib']],['perf',['mode','gl','spr','vol']]],{fx:['chor','stdel']});
pre(m,[['trance lead',{ssv:7,ssd:.6,mode:2}],['hoover-ish',{ssv:7,ssd:.8,o2s:-12,pm:-12,fe:.4}],['saw pad',{a:.5,r:1.6,cut:3000}]]);
m=mm('microq','MQ–1','microq style','virtual analog','va',{o1w:4,wt:0,wp:.3,o2w:0,o2m:.4,ft:1,cut:2200,res:.35,wenv:.4},M.find(x=>x.id==='virusti').pages);
pre(m,[['sweep pad',{a:.4,r:1.4,wenv:.6,fd:1.5}],['bass',{mode:1,cut:500,fe:.5,s:0}]]);
m=mm('mwxt','MW–XT','microwave xt style','virtual analog','va',{o1w:4,o2w:4,wt:7,wp:.2,wenv:.7,o2m:.4,o2f:12,ft:1,cut:3500,res:.25,fe:.2},M.find(x=>x.id==='virusti').pages);
pre(m,[['ppg style',{wt:0,wenv:.9}],['vocal wave',{wt:5,wlfo:.5,lr:.4}],['organ wave',{wt:6,wenv:.3}]]);
m=mm('matrix','MTX–1K','matrix-1000 style','virtual analog','va',{o1w:1,o1pw:.4,o2w:0,o2f:4,lpw:.15,lr:.7,ft:1,cut:1600,res:.2,drift:.1,fe:.3});
pre(m,[['lush pad',{a:.6,r:1.6,lpw:.25}],['brass',{a:.05,fa:.08,fe:.5,cut:700}]]);
m=mm('obxd','OBX–D','ob-xd style','virtual analog','va',{o1w:0,o2w:1,o2f:12,ft:0,cut:1800,res:.25,fe:.35,spr:.7,drift:.5});
pre(m,[['jump brass',{a:.02,fa:.03,fe:.5,cut:900,res:.1}],['poly pad',{a:.5,r:1.4,fe:.15}],['sem bass',{mode:1,cut:500,res:.5,s:0,fd:.3}]]);
m=mm('mini','MIN–D','minimoog model d style','virtual analog','va',{mode:1,o1w:0,o2w:0,o2f:6,o3w:0,o3s:-12,o3m:.5,ft:1,drv:.4,cut:900,res:.35,fe:.45,fd:.35,fs:.3,gl:.04},[['osc',['o1w','o2w','o3w','o2s']],['mix',['o1m','o2m','o3m','nz']],['filter',['cut','res','drv','kt']],['contour',['fe','fa','fd','fs']],['amp',['a','d','s','r']],['perf',['gl','mode','vib','lr']]]);
pre(m,[['fat bass',{cut:400,res:.3,fe:.5,o3s:-12}],['lead',{cut:2000,res:.5,mode:2,vib:.1}],['funk',{fd:.15,fs:0,res:.6,cut:300,fe:.8}]]);
m=mm('juno','JUN–6','juno-106 / 60 style','virtual analog','va',{o1w:0,o2w:1,o2s:0,o2f:0,o2m:.5,lpw:.2,lr:.6,sub:.3,ft:1,cut:2200,res:.15,hpf:10,fe:.2,spr:.2},[['dco',['o1m','o2m','o2pw','lpw']],['source',['sub','nz','hpf','lr']],['vcf',['cut','res','fe','kt']],['env',['fa','fd','fs','fr']],['vca',['a','d','s','r']],['perf',['mode','gl','vib','vol']]],{fx:['jchor']});
pre(m,[['strings',{a:.4,r:1.2,o1m:.8,o2m:0}],['hoover pwm',{o1m:0,o2m:.9,lpw:.4}],['bass',{mode:1,cut:500,sub:.8,s:.3}],['keys',{fd:.6,s:.2,fe:.4}]]);
m=mm('jupiter','JUP–8','jupiter-8 style','virtual analog','va',{o1w:0,o2w:1,o2s:-12,o2m:.5,fm:0,ft:1,cut:2400,res:.2,fe:.35,spr:.5,drift:.25},[['vco',['o1w','o2w','o2s','o2f']],['mod',['fm','sync','pm','o2m']],['vcf',['ft','cut','res','kt']],['env',['fe','fa','fd','fs']],['vca',['a','d','s','r']],['lfo',['lr','ls','vib','lcut']],['perf',['mode','gl','spr','vol']]],{fx:['ens']});
pre(m,[['big brass',{a:.04,fa:.05,fe:.5}],['cross mod',{fm:.4,o2s:7}],['pad',{a:.6,r:1.8,fe:.1}]]);
m=mm('prophet','PRO–5','prophet-5 style','virtual analog','va',{o1w:0,o2w:1,pm:7,ft:1,cut:1700,res:.3,fe:.4,drift:.3});
pre(m,[['poly mod',{pm:18,sync:1,fe:.3}],['brass',{pm:0,a:.04,fe:.5}],['clav',{fd:.15,s:0,fs:0,o1w:1,o1pw:.15}]]);
m=mm('polysix','PLY–6','polysix style','virtual analog','va',{o1w:0,sub:.4,o2m:0,ft:1,cut:1800,res:.2,fe:.3,lpw:.2},null,{fx:['ens']});
m=mm('monopoly','MNP–4','mono/poly style','virtual analog','va',{mode:1,o1w:0,o2w:1,o2f:-7,o3w:2,o3s:12,o3m:.4,sub:.3,ft:1,cut:1400,res:.3},[['osc',['o1w','o2w','o3w','o3s']],['mix',['o1m','o2m','o3m','sub']],['filter',['cut','res','fe','fd']],['amp',['a','d','s','r']],['perf',['mode','gl','sync','vol']]]);
m=mm('tb303','TB–3','tb-303 style','virtual analog','va',{mode:2,o1w:0,o2m:0,ft:2,cut:600,res:.75,fe:.6,fa:.001,fd:.25,fs:0,a:.002,d:.4,s:.6,r:.03,acc:.7,drv:.3,vc:0,drift:0,spr:0},[['303',['o1w','cut','res','fe']],['decay',['fd','acc','drv','tune']],['amp',['a','d','s','r']]],{acc:1,fx:['tdel']});
pre(m,[['acid squelch',{res:.88,fe:.8,cut:400}],['square bass',{o1w:1,res:.5,cut:500}],['rubber',{fd:.6,res:.6}]]);
m=mm('odyssey','ODY–26','odyssey / 2600 style','virtual analog','va',{mode:3,o1w:0,o2w:1,o2s:7,ring:.3,nz:.05,ft:1,cut:1500,res:.5,ls:4,lr:6,lcut:.3,drift:.2});
m=mm('d50','LA–50','d-50 style la synthesis','hybrid & rompler','va',{atk:3,atl:.7,atd:.35,o1w:0,ssv:2,ssd:.15,o2m:0,ft:0,cut:3000,res:.1,a:.15,r:1.2},[['pcm attack',['atk','atl','atd','o1w']],['synth',['ssv','ssd','cut','res']],['env',['fe','fa','fd','fs']],['amp',['a','d','s','r']],['perf',['spr','lr','vib','vol']]],{fx:['chor','cverb']});
pre(m,[['bell pad',{atk:3,a:.3}],['breath pad',{atk:1,atl:.8,a:.5}],['mallet strings',{atk:2,atl:.9}],['chiff flute',{atk:4,o1w:2,ssv:1}],['pluck pad',{atk:5,atl:.8}]]);
m=mm('sq80','SQ–80','sq-80 / esq-1 style','hybrid & rompler','va',{o1w:4,wt:8,wp:.3,o2w:4,o2m:.4,o2f:8,bits:8,ft:1,drv:.25,cut:2200,res:.3,fe:.3},M.find(x=>x.id==='virusti').pages);
/* ---- fm / keys ---- */
m=mm('dx7','FM–7','dx7 style 6-op fm','fm & keys','fm6',{alg:2,a:.002,r:.6},[['fm',['alg','fb','vs','det']],['op1',['r1','l1','d1','s1']],['op2',['r2','l2','d2','s2']],['op3',['r3','l3','d3','s3']],['op4',['r4','l4','d4','s4']],['op5',['r5','l5','d5','s5']],['op6',['r6','l6','d6','s6']],['perf',['a','r','vib','vol']]]);
const dxEp={alg:2,r1:1,l1:.85,d1:2.5,s1:.1,r2:14,l2:.32,d2:.35,s2:0,r3:1,l3:.7,d3:2,s3:.1,r4:1,l4:.4,d4:1.2,s4:0,r5:1,l5:.5,d5:2,s5:.1,r6:1,l6:.2,d6:1,s6:0,fb:.2};
Object.assign(m.def,dxEp);
pre(m,[['tine e.piano',dxEp],['fm bass',{alg:0,r1:1,l1:.9,d1:.8,s1:.4,r2:1,l2:.6,d2:.25,s2:.1,r3:1,l3:.4,d3:.3,s3:0,r4:0,l4:0,r5:0,l5:0,r6:0,l6:0}],['tubular bell',{alg:2,r1:1,l1:.8,d1:5,s1:0,r2:3.5,l2:.5,d2:4,r3:1,l3:.7,d3:5,s3:0,r4:3.5,l4:.4,d4:4,r5:2,l5:.4,d5:4,r6:7,l6:.25,d6:2}],['brass',{alg:0,r1:1,l1:.9,d1:3,s1:.8,r2:1,l2:.6,d2:2,s2:.6,r3:1,l3:.5,d3:2,s3:.5,r4:1,l4:.3,d4:1,s4:.3,a:.06}],['organ',{alg:7,l1:.7,l2:.5,l3:.4,l4:.3,l5:.2,l6:.2,r1:.5,r2:1,r3:2,r4:3,r5:4,r6:8,d1:10,d2:10,d3:10,d4:10,d5:10,d6:10,s1:1,s2:1,s3:1,s4:1,s5:1,s6:1}]]);
m=mm('b3','TW–3','b3 tonewheel style','fm & keys','organ',{b1:8,b2:8,b3:8,b4:0,click:.4,leak:.15,drv:.25,perc:1,vc:6},[['drawbar 1',['b1','b2','b3','b4']],['drawbar 2',['b5','b6','b7','b8']],['perc',['b9','perc','pdec','pvol']],['tone',['click','leak','drv','vc']]],{fx:['rotor']});
pre(m,[['888000000 jazz',{b1:8,b2:8,b3:8,b4:0,b5:0,b6:0,b7:0,b8:0,b9:0,perc:2}],['full organ',{b1:8,b2:8,b3:8,b4:8,b5:8,b6:8,b7:8,b8:8,b9:8,perc:0}],['gospel',{b1:8,b2:8,b3:8,b4:8,b5:0,b6:0,b7:0,b8:0,b9:8,perc:1}],['soft flute',{b1:0,b2:0,b3:8,b4:6,b5:0,b6:0,b7:0,b8:0,b9:0,perc:0,drv:0}],['rock',{b1:8,b2:8,b3:8,b4:6,b5:0,b6:0,b7:0,b8:0,b9:0,drv:.7}]]);
m=mm('wurli','RD–200','wurlitzer 200a style','fm & keys','ep',{em:2,hard:.5,bell:.3,bark:.5,dec:1,tone:7000},[['reed',['hard','bell','bark','dec']],['tone',['tone','r','em','vol']]],{fx:['trem']});
pre(m,[['classic',{}],['barky',{bark:.9,hard:.8}],['mellow',{bark:.2,tone:3500}]]);
m=mm('rhodes','TN–73','rhodes mk i / ii style','fm & keys','ep',{em:0,hard:.5,bell:.45,bark:.45,dec:1,tone:8000},[['tine',['hard','bell','bark','dec']],['tone',['tone','r','em','vol']]],{fx:['trem','phase']});
pre(m,[['mk1 suitcase',{em:0}],['mk2 bright',{em:1,bell:.7,hard:.7}],['dark ballad',{tone:2500,bark:.2,hard:.3}]]);
/* ---- chips ---- */
m=mm('opl3','OPL–3','opl3 / sb16 style fm','sound chips','opl',{con:0,fb:3,m1:1,m2:1,w1:0,w2:0,tl1:18,tl2:0,ar1:14,dr1:5,sl1:4,rr1:6,ar2:13,dr2:4,sl2:3,rr2:6},[['algorithm',['con','fb','egt','vibr']],['op1',['m1','w1','tl1','ar1']],['op1 env',['dr1','sl1','rr1','trem']],['op2',['m2','w2','tl2','ar2']],['op2 env',['dr2','sl2','rr2','arp']],['op3',['m3','w3','tl3','ar3']],['op3 env',['dr3','sl3','rr3','gl']],['op4',['m4','w4','tl4','ar4']],['op4 env',['dr4','sl4','rr4','vol']]]);
pre(m,[['dos piano',{con:0,m1:1,m2:1,w1:0,w2:0,tl1:22,egt:1,dr1:4,dr2:3,sl2:6}],['adlib bass',{m1:0,m2:1,w1:2,tl1:14,fb:5,egt:1}],['doom lead',{w1:1,w2:6,tl1:16,fb:6,m1:2}],['4op organ',{con:5,w1:0,w2:0,w3:0,w4:0,m1:1,m2:2,m3:4,m4:1,tl1:4,tl2:6,tl3:10,tl4:2,ar1:15,ar2:15,ar3:15,ar4:15,sl1:0,sl2:0,sl3:0,sl4:0}]]);
m=mm('sid','SID–64','c64 sid 6581/8580 style','sound chips','sid',{wf:2,pw:.4,sa:1,sd:8,ss:8,sr:6,fmode:1,fc:900,fres:8,chip:0},[['wave',['wf','pw','lpw','lr']],['adsr',['sa','sd','ss','sr']],['mod',['ring','sync','mr','arp']],['filter',['fmode','fc','fres','chip']],['perf',['vib','lcut','mode','vol']]]);
pre(m,[['hubbard bass',{wf:2,pw:.3,lpw:.2,lr:3,sd:5,ss:5,fc:500}],['arp chord',{arp:50,wf:2,pw:.5}],['sync lead',{wf:1,sync:1,mr:3,fc:1400}],['noise drum',{wf:3,sd:4,ss:0,fmode:0}],['ring bell',{wf:0,ring:1,mr:5,sd:9,ss:0}]]);
m=mm('psg','PSG–Y','ay-3-8910 / ym2149 style','sound chips','psg',{chip:0,clk:1,lvl:15},[['chip',['chip','clk','ton','non']],['envelope',['hwe','er','np','lvl']],['soft env',['a','d','s','r']],['perf',['arp','vib','mode','vol']]]);
pre(m,[['msx square',{}],['atari buzz bass',{hwe:1,er:1,chip:1,mode:1}],['chip arp',{arp:40}],['tri buzz',{hwe:3,er:2}],['noise snare',{ton:0,non:1,np:3,d:.12,s:0}]]);
/* ---- rompler ---- */
m=mm('scanvas','GM–88','sound canvas style gm','hybrid & rompler','rom',{prog:0,bright:0,rel2:1},[['program',['prog','bright','rel2','vol']]],{rom:'gm'});
m=mm('m1','WS–1','m1 style workstation','hybrid & rompler','rom',{prog:0,bright:0,rel2:1},[['program',['prog','bright','rel2','vol']]],{rom:'m1'});
/* ---- samplers ---- */
m=mm('s1000','SMP–1K','s1000 style sampler + sfz','samplers','smp',{root:60,a:.002,r:.3},[['sample',['st','en','lm','lst']],['tone',['cut','res','bits','rev']],['amp',['a','d','s','r']],['perf',['root','tune','mode','vol']]],{samp:'synth'});
m=mm('tracker','TRK–4','tracker core (mod)','samplers','trk',{smp:1,sync:0,sep:.6,interp:0,a:.001,s:1,r:.1},[['tracker',['smp','sync','sep','interp']],['amp',['a','d','s','r']]],{trk:1});
/* ---- drums & strings ---- */
m=mm('beat','BT–16','drum machine 808/909/chip','drums','drum',{kit:0},null,{drum:1});
m=mm('beat909','BT–09','drum machine 909 kit','drums','drum',{kit:1},null,{drum:1});
m=mm('pluck','PLK–1','plucked string','drums','pluck',{},M.find(x=>x.id==='string').pages);



/* ---- iconic synths ---- */
const IVP=[['osc',['o1w','o2w','o2s','o2f']],['mix',['o1m','o2m','sub','nz']],['filter',['ft','cut','res','drv']],['f.env',['fe','fa','fd','fs']],['amp',['a','d','s','r']],['lfo',['lr','ls','vib','lcut']],['perf',['mode','gl','spr','vol']]];
m=mm('microkorg','MKG–1','microkorg style','virtual analog','va',{o1w:0,o2w:1,o2f:7,o2m:.5,ft:1,cut:2600,res:.2,fe:.3,fd:.5,fs:.3,a:.005,d:.6,s:.8,r:.3,drift:.1,spr:.3,lr:3},IVP,{fx:['chor','stdel']});
pre(m,[['synth lead',{mode:1,o2f:12,cut:3200,res:.3,vib:.1,lr:5.5,gl:.04}],['brass stab',{cut:800,fe:.55,fa:.03,fd:.4,fs:.4,a:.03,d:.5,s:.7}],['warm pad',{a:.6,r:1.6,o2f:9,cut:1800,fe:.1}],['pwm bass',{o1w:1,lpw:.2,lr:.5,mode:1,sub:.6,o2m:0,cut:500,res:.3,fe:.4,fd:.25,fs:.2,a:.002,d:.3,s:.8,r:.1}],['bell keys',{ring:.5,o2s:12,o2w:3,cut:5000,fe:0,a:.001,d:1,s:.1,r:.8}],['formant motion',{o1w:4,wt:5,wp:.4,wlfo:.5,lr:.3,o2m:.2,cut:3000}],['trance gate',{lamp:.9,ls:3,lr:8,cut:3000,a:.01,s:1}],['hard sync',{sync:1,pm:12,fe:.5,o2m:.8,o1m:0,o2s:7,mode:1}],['noise sweep',{nz:.8,o1m:0,o2m:0,cut:400,res:.7,fe:.8,fa:2,fd:3,fs:0,a:1,r:2}]]);
m=mm('ms20','MS–20','ms-20 style','virtual analog','va',{vol:1.15,mode:1,o1w:0,o2w:1,o2s:-12,o2m:.5,ft:1,drv:.6,res:.55,hpf:120,cut:1400,fe:.45,fd:.3,fs:.3,a:.002,d:.4,s:.7,r:.2,drift:.2},IVP,{});
pre(m,[['ms bass',{cut:500,res:.6,fe:.5,fd:.25}],['scream lead',{res:.85,drv:.9,cut:1800,fe:.6,gl:.05,vib:.08}],['hp sweep',{ft:3,cut:600,res:.7,fe:.6,fd:.6,hpf:10}],['ring sfx',{ring:.8,o2s:7,cut:4000,penv:12,fd:.3}],['wah lead',{lcut:.5,lr:4,res:.7,cut:900}],['growl',{drv:1,res:.7,cut:300,fe:.7,fd:.2}]]);
m=mm('sh101','SH–1','sh-101 style','virtual analog','va',{vol:1.15,mode:1,o1w:0,o1m:.8,o2m:0,sub:.6,ft:1,cut:800,res:.4,fe:.5,fd:.25,fs:.2,a:.002,d:.3,s:.8,r:.1,drift:.05},IVP,{});
pre(m,[['101 bass',{}],['sub bass',{o1m:.3,sub:1,cut:400,res:.2}],['squelch',{res:.8,fe:.7,fd:.15,fs:0}],['pwm lead',{o1w:1,lpw:.3,lr:2,cut:2600,res:.2,gl:.05,vib:.08,sub:.2}],['zap',{penv:36,fd:.08,fs:0,o1w:1,res:.5}],['noise hat',{nz:1,o1m:0,sub:0,ft:3,cut:6000,res:.1,fe:0,a:.001,d:.06,s:0,r:.05}],['arp blip',{o1w:1,o1pw:.2,cut:1200,res:.5,fe:.5,fd:.1,fs:0,a:.001,d:.12,s:0,r:.08,mode:0}]]);
m=mm('alphajuno','AJU–2','alpha juno style','virtual analog','va',{vol:1.15,mode:2,gl:.25,o1w:1,o2w:0,o2f:14,o2m:.8,lpw:.35,lr:1.6,sub:.5,penv:-5,fe:0,fa:.001,fd:.12,fs:0,cut:4500,res:.1,spr:.7},IVP,{fx:['jchor']});
pre(m,[['hoover',{}],['rave stab',{mode:0,penv:0,cut:1400,res:.4,fe:.5,fd:.2,fs:0,d:.3,s:0,r:.2}],['alpha brass',{mode:0,penv:0,cut:800,fe:.55,fa:.05,fd:.6,fs:.5,a:.04}],['pwm strings',{mode:0,penv:0,gl:0,a:.6,r:1.5,cut:2600,lpw:.25,lr:.7}],['wobble bass',{mode:1,penv:0,o1w:1,lpw:.4,lr:.3,sub:.8,cut:500,res:.5,fe:.5,fd:.3}],['house organ',{mode:0,penv:0,gl:0,o1w:1,o1pw:.5,o2w:1,o2s:12,o2f:0,cut:3500,a:.002,d:1,s:1,r:.05}]]);
m=mm('minilogue','MLG–4','minilogue style','virtual analog','va',{o1w:0,o2w:1,o2f:9,o2m:.5,ft:0,cut:2000,res:.3,fe:.35,fd:.5,fs:.3,a:.01,r:.4,drift:.2},IVP,{fx:['stdel']});
pre(m,[['poly sweep',{fe:.5,fa:.5,fd:2,fs:.3,a:.3,r:1.2}],['duo lead',{mode:3,cut:3000,res:.35,vib:.08}],['unison bass',{mode:1,o2f:18,cut:500,res:.4,fe:.5,fd:.25}],['pluck',{cut:700,res:.5,fe:.6,fd:.15,fs:0,a:.001,d:.25,s:0,r:.25}],['delay pad',{a:.8,r:2,cut:1500}],['cross mod',{fm:.4,o2s:12,cut:4000,res:.1}]]);
m=mm('cs80','CS–8','cs-80 style','virtual analog','va',{o1w:0,o2w:1,o2f:6,o2m:.7,ft:1,cut:900,res:.15,fe:.5,fa:.12,fd:1,fs:.6,a:.1,d:1,s:.9,r:1.2,vib:.12,lr:5.2,drift:.3,spr:.8,hpf:60},IVP,{fx:['cverb']});
pre(m,[['blade brass',{hpf:200,cut:1100,fe:.55,fa:.15,r:2.5,vib:.15}],['soft strings',{a:.8,cut:2400,fe:.05,r:2,o2w:0,o2f:10}],['crystal bells',{o1w:3,o2w:2,o2s:24,fe:0,a:.001,d:2,s:0,r:2,vib:0}],['brass stab',{a:.02,fa:.02,fd:.3,fs:.2,d:.4,s:.5,r:.4}],['slow sweep',{fa:2,fd:3,fe:.5,cut:500,a:.8,r:2.5}]]);
m=mm('solina','SLN–1','string ensemble style','virtual analog','va',{o1w:0,o2w:0,o2s:12,o2m:.6,ft:0,cut:3200,res:0,fe:0,a:.35,d:1,s:1,r:.9,hpf:150,spr:.5},[['strings',['o1m','o2m','hpf','cut']],['env',['a','r','spr','vol']],['lfo',['lr','vib','lcut','ls']]],{fx:['ens','sverb']});
pre(m,[['full ensemble',{}],['violin',{o1m:.2,o2m:.9,hpf:400,cut:4500}],['viola',{o1m:.7,o2m:.5,hpf:250}],['cello',{o1m:1,o2m:0,hpf:60,cut:2000,a:.25}],['bright',{cut:7000,hpf:500}]]);
m=mm('bassstation','BST–2','bass station style','virtual analog','va',{vol:1.15,mode:1,ft:1,drv:.5,o1w:0,o2w:1,o2s:-12,o2m:.5,cut:600,res:.5,fe:.55,fd:.25,fs:.2,acc:.5,sub:.4,a:.002,d:.3,s:.8,r:.1},IVP,{});
pre(m,[['station bass',{}],['acid',{mode:2,res:.8,fe:.7,fd:.18,fs:0,acc:.8}],['reese',{o2w:0,o2s:0,o2f:15,cut:900,res:.2,drv:.6,fe:.1}],['sub boom',{o1w:3,o2m:0,sub:.8,cut:300,res:0,fe:0}],['squelch lead',{mode:2,o2s:0,o2f:7,res:.75,cut:1500,gl:.06}],['sync bass',{sync:1,o2s:7,pm:10,fe:.6}]]);
m=mm('sub37','SUB–3','sub 37 style','virtual analog','va',{vol:1.15,mode:1,ft:1,drv:.55,o1w:0,o2w:1,o2f:5,o2m:.6,sub:.6,cut:500,res:.35,fe:.55,fd:.35,fs:.3,a:.002,d:.4,s:.8,r:.15,drift:.15,gl:.03},IVP,{});
pre(m,[['thick bass',{}],['lead',{cut:1600,res:.4,o2s:12,vib:.1,gl:.06,sub:.2}],['arp',{mode:0,cut:900,res:.5,fe:.6,fd:.15,fs:0,d:.2,s:0}],['duo lead',{mode:3,o2s:7,cut:2400}],['filter fm',{fm:.3,o2s:0,res:.6,cut:700}]]);
m=mm('wavestation','WST–1','wavestation style','virtual analog','va',{o1w:4,wt:6,wp:.2,wlfo:.6,lr:.15,o2w:4,o2m:.5,o2f:7,ft:0,cut:5000,res:.1,a:.6,r:2,spr:.9},[['vector',['wt','wp','wlfo','wenv']],['mix',['o1m','o2m','o2f','o2s']],['filter',['cut','res','fe','fd']],['amp',['a','d','s','r']],['perf',['lr','spr','vib','vol']]],{fx:['chor','cverb']});
pre(m,[['vector pad',{}],['glass motion',{wt:9,wlfo:.8,lr:.3}],['digital choir',{wt:5,wp:.5,wlfo:.4}],['harmonic sweep',{wt:9,wenv:.8,fd:3,fe:0}],['organ drift',{wt:6,wlfo:.2,a:.05,r:.6}]]);
/* more presets for the classic models */
const morePre=(id,list)=>{const x=M.find(q=>q.id===id);if(x)x.pre=x.pre.concat(list);};
morePre('juno',[['brass section',{o1m:.9,o2m:0,sub:.2,cut:900,res:.1,fe:.45,fa:.05,fd:.8,fs:.5,a:.05,d:.8,s:.8,r:.3}],['juno bass',{mode:1,o1m:.8,o2m:.3,sub:.8,cut:380,res:.35,fe:.55,fd:.25,fs:.1,a:.002,d:.3,s:.6,r:.08}],['chord stab',{o1m:.7,o2m:.5,sub:.2,cut:900,res:.5,fe:.6,fd:.18,fs:0,a:.001,d:.25,s:0,r:.2}],['pwm keys',{o1m:0,o2m:.8,lpw:.2,lr:1.2,cut:1800,fe:.3,fd:.5,fs:.2,a:.002,d:1.2,s:.3,r:.4}],['sub bass',{mode:1,o1m:0,o2m:0,sub:1,cut:600,res:0,fe:.1,a:.003,d:.4,s:1,r:.1}],['noise sweep',{nz:.8,o1m:0,o2m:0,cut:400,res:.7,fe:.8,fa:2,fd:3,fs:0,a:1,r:2}],['arp pluck',{o1m:.8,o2m:.2,cut:700,res:.45,fe:.5,fd:.15,fs:0,a:.001,d:.2,s:0,r:.15}],['soft pad',{hpf:120,o1m:.5,o2m:.5,lpw:.15,cut:1500,a:1.2,r:2}]]);
morePre('jupiter',[['big strings',{o1w:0,o2w:0,o2f:12,o2m:.9,cut:3000,res:.05,fe:.05,a:.7,d:1,s:1,r:1.6,lr:.4,vib:.05,spr:.8}],['sync lead',{sync:1,o2s:12,pm:10,fe:.4,fd:.6,mode:2,gl:.05,cut:4000,res:.2}],['hard bass',{mode:1,o1w:1,o2w:0,o2s:-12,o2m:.7,cut:500,res:.4,fe:.6,fd:.2,fs:.1,a:.002,d:.3,s:.7,r:.1}],['pwm pad',{o1w:1,o2w:1,o2f:7,lpw:.3,lr:.6,cut:2000,a:.8,r:1.8}],['arp',{o1w:0,o2w:1,o2s:12,o2m:.4,cut:900,res:.5,fe:.6,fd:.12,fs:0,a:.001,d:.15,s:0,r:.12}],['unison lead',{mode:2,o2f:15,cut:3500,res:.25,vib:.12,gl:.08}]]);
morePre('prophet',[['sync sweep',{sync:1,pm:18,fe:.5,fd:1.2,fs:.2,cut:2600,res:.25,o2m:.9}],['pluck',{o1w:1,o1pw:.2,o2m:.3,o2w:0,o2s:12,cut:800,res:.4,fe:.6,fd:.2,fs:0,a:.001,d:.3,s:0,r:.3}],['poly strings',{o1w:0,o2w:0,o2f:9,cut:2200,res:.05,fe:.1,a:.5,r:1.4,drift:.35,lr:.3,lcut:.05}],['bass',{mode:1,o1w:1,o1pw:.35,o2w:0,o2s:-12,cut:450,res:.3,fe:.5,fd:.25,fs:.2}],['bells',{fm:.35,o2s:19,cut:6000,a:.001,d:1.8,s:0,r:1.5}],['lead',{mode:1,gl:.06,o2f:10,cut:2500,res:.3,vib:.1,lr:5.5}],['pad 1984',{o1w:1,o1pw:.3,lpw:.15,o2w:0,o2f:7,cut:1600,res:.2,fe:.2,fa:1,fd:2,fs:.6,a:.9,r:2}]]);
morePre('obxd',[['ob strings',{o2f:14,cut:2800,res:.1,a:.5,r:1.5,fe:.1,spr:.8}],['ob bass',{mode:1,o2s:-12,cut:600,res:.5,fe:.5,fd:.3}],['bandpass pad',{ft:4,cut:900,res:.4,a:.8,r:2}],['sync lead',{sync:1,pm:12,mode:2,gl:.05,cut:3500}],['pwm brass',{o1w:1,o2w:1,lpw:.2,cut:900,fe:.5,fa:.1}],['unison stab',{spr:1,o2f:25,cut:1400,res:.3,fe:.6,fd:.2,fs:0,a:.001,d:.3,s:0,r:.3}]]);
morePre('mini',[['classic bass',{o1w:0,o2w:0,o2f:5,o3w:1,o3s:-12,o3m:.6,cut:300,res:.3,drv:.5,fe:.55,fd:.3,fs:.3,a:.002,d:.3,s:.8,r:.1,mode:1}],['70s lead',{o2f:7,o3s:12,o3m:.4,cut:1400,res:.45,fe:.5,fd:.4,fs:.6,gl:.07,vib:.12,lr:5.8,drv:.3}],['reso pluck',{cut:400,res:.75,fe:.7,fd:.15,fs:0,a:.001,d:.2,s:0,r:.1}],['flute',{o1w:2,o2m:0,o3m:0,nz:.05,cut:2500,res:0,fe:.1,a:.08,d:.5,s:.8,r:.25,vib:.15}],['kick bass',{o1w:3,o2m:0,o3m:0,penv:24,fe:0,fd:.08,fs:0,cut:2000,a:.001,d:.4,s:0,r:.2}],['growl',{drv:1,res:.6,cut:500,fe:.4,lr:4,lcut:.3,mode:1}]]);
morePre('tb303',[['classic 303',{cut:500,res:.7,fe:.55,fd:.2,acc:.8}],['dark rumble',{cut:220,res:.5,fe:.3,fd:.5}],['screamer',{res:.92,fe:.85,drv:.7}],['plastic',{o1w:1,res:.6,cut:700,fe:.4,fd:.12}],['bubble',{res:.8,fd:.08,fe:.9,cut:300}]]);
morePre('odyssey',[['odyssey lead',{o1w:1,o1pw:.3,o2w:0,o2s:12,sync:1,pm:7,mode:2,gl:.05,cut:3000,res:.4}],['ring bells',{ring:.8,o1m:0,o2m:0,o2s:7,cut:5000,a:.001,d:1,s:0,r:1}],['sample hold',{ls:4,lr:7,lcut:.5,res:.7,cut:900}],['zap',{penv:36,fd:.1,fs:0,res:.8}],['bass',{mode:1,o2s:-12,cut:600,res:.3,fe:.5,fd:.3}],['noise wind',{nz:.8,o1m:0,o2m:0,ft:4,cut:800,res:.7,ls:0,lr:.2,lcut:.6,a:1,r:2}],['duo harmony',{mode:3,o2s:0,cut:2000}]]);
morePre('polysix',[['polysix strings',{o1w:0,sub:.3,cut:2600,a:.6,r:1.6,fe:.05}],['pwm pad',{o1w:1,lpw:.3,lr:.8,cut:1800,a:.8,r:2}],['organ',{o1w:1,o1pw:.5,sub:.5,cut:3000,fe:0,a:.002,d:1,s:1,r:.05}],['poly brass',{cut:700,fe:.5,fa:.05,fd:.8,fs:.6,a:.04}],['chord stab',{cut:1000,res:.45,fe:.6,fd:.2,fs:0,d:.3,s:0}],['bass',{mode:1,sub:.8,cut:400,res:.3,fe:.5,fd:.3}]]);
morePre('monopoly',[['mono fat',{mode:1,o2f:-9,o3s:0,o3f:9,cut:900,res:.3,drv:.4}],['arp chord',{mode:0,cut:1200,res:.4,fe:.5,fd:.2,fs:0,d:.3,s:0}],['sync lead',{sync:1,o2s:12,mode:2,gl:.05,cut:3000}],['bass',{mode:1,cut:450,res:.35,fe:.5,fd:.25}],['chorus pad',{mode:0,a:.6,r:1.5,cut:2000,spr:.8}]]);
morePre('jp8k',[['supersaw stab',{fe:.6,fd:.2,fs:0,d:.3,s:0,cut:900,res:.3}],['saw bass',{ssv:3,ssd:.2,mode:1,cut:500,fe:.5,fd:.25}],['wide pad',{ssv:7,ssd:.5,a:.8,r:2,cut:3000}],['airy lead',{ssd:.3,gl:.05,vib:.1,cut:5000,mode:2}]]);
morePre('virus',[['virus bass',{o1w:0,o2w:1,o2s:-12,cut:500,res:.45,drv:.5,fe:.5,fd:.25,mode:1,ssv:1}],['hyper pad',{ssv:7,ssd:.5,a:.7,r:2,cut:2500}],['pluck',{cut:800,res:.4,fe:.6,fd:.15,fs:0,d:.25,s:0}],['formant',{ft:4,cut:1100,res:.6,lcut:.3,lr:.5}]]);
morePre('nord1',[['nord bass',{mode:1,o1w:0,o2w:1,o2s:-12,sync:0,pm:0,cut:600,res:.35,fe:.5,fd:.3}],['pluck',{sync:0,pm:0,cut:900,res:.45,fe:.6,fd:.18,fs:0,d:.3,s:0}],['sync sweep',{sync:1,pm:24,fe:.6,fd:1.4}]]);
morePre('nord2',[['organ',{o1w:1,o1pw:.5,o2w:1,o2s:12,cut:4000,fe:0,a:.002,s:1,r:.05}],['brass',{cut:800,fe:.5,fa:.05,fd:.8,fs:.6}]]);
morePre('microq',[['digital pluck',{wt:7,wenv:.6,fd:.2,fs:0,d:.3,s:0}],['ppg choir',{wt:5,wp:.6,wlfo:.4,a:.5,r:1.5}]]);
morePre('matrix',[['matrix strings',{o1w:0,o2w:0,o2f:9,a:.6,r:1.5,cut:2400}],['bass',{mode:1,o2s:-12,cut:500,res:.3,fe:.5,fd:.3}],['sync brass',{sync:1,pm:8,cut:1200,fe:.5}]]);
morePre('virusti',[['ti bass',{mode:1,o1w:0,o2w:1,o2s:-12,cut:500,res:.45,drv:.5,fe:.5}],['ti pad',{a:.8,r:2,ssv:5,ssd:.4}]]);
/* ---- pianos ---- */
const PNP=[['hammer',['hard','tone','nz','pos']],['strings',['dec','det','inh','r']],['perf',['spr','mode','tune','vol']]];
m=mm('grand','GRD–9','concert grand piano','piano','piano',{hard:.55,dec:1,det:1.2,inh:.5,pos:.12,tone:12000,nz:.25,r:.35,spr:.6,vol:.9},PNP,{fx:['cverb'],scene:'piano',xy:['hard','tone']});
pre(m,[['concert',{}],['bright pop',{hard:.8,tone:16000,dec:.8}],['soft ballad',{hard:.3,tone:6000,nz:.15}],['dark jazz',{hard:.45,tone:4500,det:1.6}],['long hall',{dec:1.6,r:.8}],['staccato',{r:.08,dec:.7}]]);
m=mm('upright','UPR–1','upright piano','piano','piano',{hard:.65,dec:.6,det:2.4,inh:.9,pos:.14,tone:8500,nz:.45,r:.25,spr:.3,vol:.9},PNP,{fx:['sverb'],scene:'piano',xy:['hard','det']});
pre(m,[['home upright',{}],['honky-tonk',{det:8,tone:7000,hard:.75}],['old school',{det:3.5,tone:5000,nz:.6}],['bright upright',{hard:.85,tone:11000}]]);
m=mm('felt','FLT–1','felt piano','piano','piano',{hard:.12,dec:.9,det:1,inh:.4,pos:.1,tone:2600,nz:.75,r:.6,spr:.5,vol:1.1},PNP,{fx:['tdel','cverb'],scene:'piano',xy:['hard','tone']});
pre(m,[['felt',{}],['muted lullaby',{tone:1500,hard:.05,nz:.9}],['warm felt',{tone:3600,hard:.22}],['tape felt',{det:3,tone:2200}]]);
m=mm('cp70','CP–70','electric grand style','piano','piano',{hard:.75,dec:.45,det:3,inh:1,pos:.16,tone:9000,nz:.35,r:.18,spr:.4,vol:.9},PNP,{fx:['chor'],scene:'piano',xy:['hard','det']});
pre(m,[['electric grand',{}],['80s ballad',{det:4,tone:11000}],['dry',{det:1.5,dec:.35}]]);
/* ---- industry wavetable synths ---- */
const WXP=[['osc a',['wa','pa','wma','wwa']],['unison a',['uva','uda','lva','oca']],['osc b',['wb','pb','wmb','wwb']],['unison b',['uvb','udb','lvb','ocb']],['filter',['ft','cut','res','drv']],['f.env',['fe','fa','fd','fs']],['amp',['a','d','s','r']],['mod',['pea','peb','lpa','lr']],['perf',['sub','wid','gl','vol']]];
const WXD=o=>Object.assign({ft:1,cut:3000,res:.2,fe:.3,fa:.005,fd:.5,fs:.3,a:.005,d:.6,s:.7,r:.4,wid:.7,kt:.3},o);
const wx=(id,code,name,def,th,fx,pre_)=>{const m=mm(id,code,name,'wavetable','wtx',WXD(def),WXP,{fx,wxth:th,scene:'wtx',xy:['pa','cut']});if(pre_)pre(m,pre_);return m;};
wx('serum','SRM–1','serum style wavetable',{wa:12,pa:.66,uva:5,uda:.25,lva:.8,wb:14,pb:.3,lvb:.4,wma:1,wwa:.2,cut:3200,wid:.8},{bg:'#1b2129',grid:'#2b3642',a:'#3fb8ff',b:'#ff9b3d',tx:'#c8d6e5',style:'3d'},['chor','cverb'],[['wide saw',{pa:.66,uva:7,uda:.35}],['growl bass',{wa:14,pa:.7,wma:7,wwa:.6,mode:1,cut:900,fe:.6,fd:.25,s:.5}],['glass keys',{wa:16,pa:.4,uva:1,a:.002,d:.8,s:.2,r:.6}]]);
wx('vital','VTL–3','vital style spectral warp',{wa:13,pa:.4,wma:4,wwa:.5,lpa:.3,lr:.25,uva:3,uda:.15,wb:16,pb:.5,lvb:.35,ocb:12,ft:0,cut:5000,res:.15},{bg:'#0e0d14',grid:'#24202f',a:'#a37bff',b:'#ffb347',tx:'#d9d2f0',style:'spectral'},['phase','sverb'],[['mirror pad',{wma:4,wwa:.8,a:.6,r:1.5}],['harmonic pluck',{wa:13,pa:.2,pea:.6,fd:.3,s:0}],['sync lead',{wma:3,wwa:.5,mode:2,gl:.05}]]);
wx('massive','MSV–2','massive style',{wa:14,pa:.5,wma:7,wwa:.3,wb:15,pb:.4,lvb:.6,ocb:-12,uva:2,uda:.1,cut:900,res:.35,drv:.5,fe:.6,fd:.25,mode:1},{bg:'#2a2a2a',grid:'#3a3a3a',a:'#ff9a2b',b:'#8fd3ff',tx:'#d0d0d0',style:'flat'},['dist2','stdel'],[['wobble',{lpa:.8,lr:3,cut:700}],['reese',{wa:15,wb:15,ocb:0,fib:18,uva:2}],['scream',{wwa:.8,drv:.8,res:.5}]]);
wx('pigments','PGM–4','pigments style',{wa:16,pa:.2,pea:.6,fd:.8,wb:12,pb:0,ocb:-12,lvb:.4,uva:3,uda:.1,ft:0,cut:6000,a:.02,r:1.4},{bg:'#141218',grid:'#262230',a:'#ff5ea8',b:'#5ee2ff',tx:'#eee',style:'color'},['chor','cverb'],[['prism bells',{wa:16,pea:.8,a:.002,s:0,d:1.2}],['soft pad',{a:.8,r:2,uva:5,uda:.3}],['chord stab',{wa:17,oca:-24,d:.3,s:0}]]);
wx('wtable','WTB–11','ableton wavetable style',{wa:12,pa:.35,wb:13,pb:.6,lvb:.5,wma:5,wwa:.3,uva:4,uda:.2,ft:0,cut:4000,res:.25},{bg:'#363636',grid:'#454545',a:'#ffb000',b:'#5fd2c4',tx:'#ddd',style:'2d'},['echo'],[['classic',{wma:0,uva:1}],['shimmer pad',{uva:8,uda:.4,a:.5,r:1.6}],['pwm bass',{wma:5,wwa:.7,mode:1,cut:800}]]);
wx('sylenth','SYL–1','sylenth1 style',{wa:12,pa:.66,uva:8,uda:.35,wb:12,pb:.99,ocb:-12,lvb:.5,uvb:4,udb:.2,cut:5200,res:.15,fe:.2,a:.01,r:.6},{bg:'#aeb7c1',grid:'#9aa3ad',a:'#2f8cff',b:'#1d5fb8',tx:'#1a2633',style:'lcd'},['stdel','cverb'],[['trance lead',{uva:8,uda:.4,cut:6000}],['pluck',{d:.25,s:0,fe:.6,fd:.2}],['hoover',{wa:12,pa:.66,wb:12,pb:.66,ocb:-12,mode:2,gl:.15}]]);
wx('spire','SPR–4','spire style',{wa:17,pa:0,oca:-24,uva:7,uda:.3,wb:12,pb:.66,lvb:.3,cut:4500,a:.01,r:.8},{bg:'#0d0f0e',grid:'#1c2420',a:'#31ff8a',b:'#ffe14a',tx:'#bfe8cf',style:'led'},['chor','tdel'],[['chord hit',{wa:17,d:.4,s:0}],['hypersaw',{wa:12,pa:.66,oca:0,uva:8,uda:.45}],['minor stab',{pa:1,d:.3,s:0}]]);
/* ===== 전남광주 23 : regional instruments ===== */
function rg(id,name,sub,e,def,pages,scene,xy,extra){return mm(id,name,name+' · '+sub,'전남광주',e,def,pages,Object.assign({scene,xy,region:1},extra||{}));}
const PA=(a,b,c)=>[[a[0],a[1]],[b[0],b[1]],[c[0],c[1]]];
const RGA={cut:'hard',res:'bodm',fe:'bow',fd:'dmp',drv:'buzz',nz:'brth',o2m:'air',o1m:'air',ssd:'inh',ssv:'mat',wp:'pos',o2s:'sub',o2f:'sub',ring:'buzz',fm:'inh',bits:'buzz',lcut:'bow',lamp:'vib',atl:'brth',penv:'pos',wlfo:'vib',ft:'mat',sub:'sub',tele:'tele',o1pw:'pos',o1w:'mat',
 d1:'dmp',d2:'dmp',d3:'dmp',d5:'dmp',d6:'dmp',l2:'hard',l3:'bodm',l4:'air',l5:'bodm',l6:'air',r2:'inh',r3:'inh',r4:'pos',r5:'inh',r6:'inh',fb:'buzz',alg:'mat',det:'inh',vs:'hard',damp:'hard',fbk:'dmp',col:'bodm',bod:'bod',pos:'pos',lr:'lr',ls:'ls'};
const AP=(a,b)=>[[a[0],a[1]],[b[0],b[1]],['엔벨롭',['a','d','s','r']],['연주',['mode','vib','spr','vol']]];
const AC=(o)=>Object.assign({s:1,a:.002,d:1,r:.9},o);
rg('gwangju','광주','빛 프리즘 · 유리 하모니카','acou',AC({vol:1.3,mdl:2,mat:2,bow:.55,hard:.3,dmp:6,pos:.3,bodm:.2,bod:900,air:.35,a:.25,r:2.5,spr:.9}),AP(['유리',['bow','hard','dmp','air']],['프리즘',['mat','pos','inh','bodm']]),'light',['bow','air'],{fx:['cverb']});
rg('mokpo','목포','항구의 뱃고동 · 브라스 혼','acou',AC({mdl:3,mat:2,hard:.4,brth:.08,bodm:.4,bod:300,sub:.5,vib:.05,a:.12,s:.9,r:.8}),AP(['뱃고동',['hard','sub','brth','vib']],['선체',['bod','bodm','buzz','air']]),'harbor',['hard','vib'],{fx:['cverb']});
rg('yeosu','여수','밤바다 불빛 · 스틸 핸드팬','acou',AC({vol:1.2,mdl:2,mat:8,hard:.4,dmp:3.5,pos:.35,bodm:.3,bod:500,air:.15,r:2,spr:.8}),AP(['핸드팬',['hard','dmp','pos','air']],['울림통',['bod','bodm','inh','mat']]),'nightsea',['pos','dmp'],{fx:['chor','mother']});
rg('suncheon','순천','갈대와 흑두루미 · 갈대 피리','acou',AC({mdl:3,mat:0,brth:.35,hard:.5,pos:.5,bodm:.2,bod:1200,vib:.1,a:.08,s:.9,r:.5}),AP(['바람',['brth','hard','pos','vib']],['갈대',['bod','bodm','buzz','air']]),'reeds',['brth','hard'],{fx:['sverb']});
rg('naju','나주','송전선의 전류 · 활로 켜는 전선','acou',AC({mdl:1,bow:.6,hard:.7,dmp:10,pos:.15,buzz:.25,bodm:.3,bod:400,a:.15,s:.9,r:1}),AP(['전류',['bow','buzz','hard','pos']],['철탑',['bod','bodm','dmp','air']]),'power',['bow','buzz']);
rg('gwangyang','광양','제철소의 불꽃 · 강철판 타악','acou',AC({vol:1.4,mdl:2,mat:5,hard:.9,dmp:2.5,inh:.4,buzz:.15,pos:.4,bodm:.2,bod:600,r:1.5}),AP(['쇳물',['hard','buzz','inh','dmp']],['강판',['mat','pos','bod','bodm']]),'steel',['hard','buzz'],{fx:['cverb']});
rg('damyang','담양','대숲 · 대나무 마림바','acou',AC({mdl:2,mat:0,hard:.6,dmp:1.2,pos:.3,bodm:.6,bod:350,r:.8}),AP(['대나무',['hard','dmp','pos','inh']],['울림관',['bod','bodm','air','mat']]),'bamboo',['hard','dmp'],{fx:['ens']});
rg('gokseong','곡성','증기기관차 · 증기 기적','acou',AC({vol:0.6,mdl:3,mat:0,brth:.6,hard:.8,buzz:.2,sub:.3,pos:.3,a:.05,s:.9,r:.4}),AP(['기관',['brth','hard','buzz','sub']],['기적',['pos','bod','bodm','air']]),'train',['brth','hard'],{lsync:2});
rg('gurye','구례','산사의 범종 · 맥놀이 종','acou',AC({vol:0.7,mdl:2,mat:3,hard:.3,dmp:9,pos:.4,sub:.4,bodm:.2,bod:120,r:4}),AP(['범종',['hard','dmp','pos','sub']],['여운',['inh','bodm','air','mat']]),'bell',['dmp','inh'],{fx:['quant']});
rg('goheung','고흥','나로 로켓 · 활로 켜는 징','acou',AC({vol:1.5,mdl:2,mat:5,bow:.8,hard:.2,dmp:7,a:.6,r:2.5,pos:.45,air:.2}),AP(['발사',['bow','hard','air','dmp']],['징',['mat','pos','inh','bodm']]),'rocket',['bow','air'],{fx:['mother']});
rg('boseong','보성','녹차밭 바람 · 청공 대금','acou',AC({vol:0.6,mdl:3,mat:0,brth:.3,buzz:.45,hard:.45,vib:.12,pos:.4,a:.1,s:.9,r:.6}),AP(['찻잎',['brth','buzz','hard','vib']],['관대',['pos','bod','bodm','air']]),'tea',['buzz','brth'],{fx:['chor','sverb']});
rg('hwasun','화순','고인돌 · 돌 편경','acou',AC({mdl:2,mat:4,hard:.7,dmp:1.6,pos:.4,bodm:.4,bod:250,r:1}),AP(['돌',['hard','dmp','pos','inh']],['울림',['bod','bodm','air','mat']]),'dolmen',['hard','bod']);
rg('jangheung','장흥','정남진 나침반 · 칼림바 오르골','acou',AC({mdl:2,mat:7,hard:.55,dmp:3,pos:.25,bodm:.5,bod:700,air:.1,r:1.5}),AP(['방위',['hard','dmp','pos','air']],['상자',['bod','bodm','inh','mat']]),'compass',['pos','dmp']);
rg('gangjin','강진','청자 빛 · 도자기 사발','acou',AC({mdl:2,mat:9,hard:.5,dmp:2.2,pos:.4,bodm:.5,bod:450,r:1.4}),AP(['유약',['hard','dmp','pos','bow']],['가마',['bod','bodm','inh','air']]),'celadon',['hard','dmp'],{fx:['cverb']});
rg('haenam','해남','땅끝의 파도 · 첼로','acou',AC({mdl:1,bow:.5,hard:.5,dmp:8,pos:.2,bodm:.6,bod:220,a:.3,s:.9,r:1.2,spr:.6}),AP(['활',['bow','hard','pos','dmp']],['울림통',['bod','bodm','buzz','air']]),'tide',['bow','bod']);
rg('yeongam','영암','서킷의 엔진 · 슬라이드 스틸 기타','acou',AC({mdl:0,mode:1,gl:.12,hard:.5,dmp:4,pos:.15,bodm:.35,bod:700}),AP(['줄',['hard','dmp','pos','inh']],['슬라이드',['gl','buzz','bodm','bod']]),'circuit',['hard','gl']);
rg('muan','무안','백련지 물방울 · 워터폰','acou',AC({mdl:2,mat:1,bow:.5,inh:.6,dmp:5,hard:.4,pos:.3,r:2}),AP(['물방울',['bow','inh','hard','dmp']],['수면',['mat','pos','bodm','air']]),'lotus',['inh','bow'],{fx:['mother']});
rg('hampyeong','함평','나비의 날갯짓 · 하프','acou',AC({mdl:0,hard:.35,dmp:3,pos:.4,bodm:.5,bod:500,air:.2,spr:1,r:1.5}),AP(['날갯짓',['hard','dmp','pos','air']],['공명판',['bod','bodm','inh','buzz']]),'butterfly',['pos','air']);
rg('yeonggwang','영광','굴비 그네 · 가야금','acou',AC({mdl:0,hard:.55,dmp:2.2,pos:.2,bodm:.55,bod:380,buzz:.05,vib:.15,lr:5}),AP(['가야금',['hard','dmp','pos','vib']],['울림',['bod','bodm','buzz','inh']]),'gulbi',['dmp','pos'],{midi:[['nrep',{n:2,div:2,fb:.55,tr:0}]]});
rg('jangseong','장성','홍길동의 축지법 · 해금','acou',AC({mdl:1,bow:.55,hard:.75,dmp:4,pos:.1,buzz:.15,bodm:.5,bod:700,vib:.15,tele:.5,a:.05,s:.9,r:.5}),AP(['축지법',['tele','bow','hard','vib']],['울림통',['bod','bodm','buzz','pos']]),'gildong',['tele','bow'],{fx:['stdel']});
rg('wando','완도','해조류 숲 · 베이스 클라리넷','acou',AC({mdl:3,mat:1,hard:.4,brth:.1,bodm:.3,bod:300,sub:.2,a:.06,s:.9,r:.5}),AP(['물속',['hard','brth','sub','vib']],['관',['bod','bodm','buzz','air']]),'seaweed',['hard','brth'],{fx:['chor']});
rg('jindo','진도','바닷길 열림 · 아쟁','acou',AC({mdl:1,bow:.7,hard:.4,dmp:9,pos:.25,bodm:.55,bod:180,buzz:.1,a:.4,s:.9,r:1.5,spr:.7}),AP(['바닷길',['bow','hard','pos','buzz']],['울림통',['bod','bodm','dmp','air']]),'parting',['bow','bodm'],{fx:['cverb']});
rg('sinan','신안','1004개의 섬 · 첼레스타','acou',AC({vol:1.25,mdl:2,mat:1,hard:.6,dmp:1.8,pos:.3,bodm:.3,bod:900,air:.2,spr:.9}),AP(['섬',['hard','dmp','pos','air']],['건반',['mat','bod','bodm','inh']]),'islands',['pos','hard'],{midi:[['nrep',{n:5,div:1,fb:.7,tr:5}]],fx:['sverb']});
M.forEach(x=>{if(x.region)x.alias=RGA;});

M.forEach(x=>{if(x.drum){x.pages=[['kit',['kit','tune','dec','tone']],['pad',null],['out',['drv','vol','lr','ls']]];}});
['dbox','beat','beat909'].forEach(id=>{pre(M.find(x=>x.id===id),[['808 classic',{kit:0,dec:1,tone:16000,drv:0}],['909 punch',{kit:1,drv:.3}],['chip kit',{kit:2}],['lofi dust',{kit:3,tone:6000,drv:.4}],['tight',{dec:.5,drv:.2}]]);});
M.forEach(x=>{if(!x.scene){x.scene=x.drum?'drum':x.samp?'smp':x.trk?'trk':x.e==='fm6'?'fm':x.e==='organ'?'organ':x.e==='ep'?'ep':(x.e==='sid'||x.e==='psg'||x.e==='opl')?'chip':x.e==='pluck'?'pluck':x.e==='inp'?'inp':x.e==='rom'?'rom':'va';}if(!x.xy)x.xy=x.e==='fm6'?['fb','l2']:x.e==='pluck'?['damp','fbk']:x.e==='organ'?['drv','click']:x.e==='ep'?['bark','tone']:x.e==='sid'?['fc','fres']:x.e==='psg'?['np','vib']:x.e==='opl'?['tl1','fb']:x.e==='drum'?['tone','drv']:x.e==='smp'?['cut','res']:x.e==='rom'?['bright','rel2']:x.e==='va'?['cut','res']:null;});
const MODEL={};M.forEach(x=>MODEL[x.id]=x);
const CATS=['전남광주',...new Set(M.map(x=>x.cat).filter(c=>c!=='전남광주'))];

/* ===== GM / M1 rompler recipes (synthesised, no rom samples) ===== */
const GMN=['acoustic grand','bright piano','electric grand','honky-tonk','e.piano 1','e.piano 2','harpsichord','clavinet','celesta','glockenspiel','music box','vibraphone','marimba','xylophone','tubular bells','dulcimer','drawbar organ','perc organ','rock organ','church organ','reed organ','accordion','harmonica','bandoneon','nylon guitar','steel guitar','jazz guitar','clean guitar','muted guitar','overdrive gtr','distortion gtr','harmonics','acoustic bass','finger bass','pick bass','fretless bass','slap bass 1','slap bass 2','synth bass 1','synth bass 2','violin','viola','cello','contrabass','tremolo str','pizzicato','harp','timpani','strings','slow strings','synth str 1','synth str 2','choir aahs','voice oohs','synth voice','orchestra hit','trumpet','trombone','tuba','muted trumpet','french horn','brass section','synth brass 1','synth brass 2','soprano sax','alto sax','tenor sax','baritone sax','oboe','english horn','bassoon','clarinet','piccolo','flute','recorder','pan flute','blown bottle','shakuhachi','whistle','ocarina','square lead','saw lead','calliope','chiff lead','charang','voice lead','fifths lead','bass+lead','new age pad','warm pad','polysynth','choir pad','bowed pad','metallic pad','halo pad','sweep pad','rain','soundtrack','crystal','atmosphere','brightness','goblin','echoes','sci-fi','sitar','banjo','shamisen','koto','kalimba','bagpipe','fiddle','shanai','tinkle bell','agogo','steel drums','woodblock','taiko','melodic tom','synth drum','reverse cymbal','fret noise','breath noise','seashore','bird tweet','telephone','helicopter','applause','gunshot','standard kit'];
function V(o){return{e:'va',p:o};}
function gmRecipe(i){const f=Math.floor(i/8),j=i%8;const ep=(o)=>({e:'ep',p:o}),fm=(o)=>({e:'fm6',p:o}),pl=(o)=>({e:'pluck',p:o}),og=(o)=>({e:'organ',p:o});
 if(i===128)return{e:'drum',p:{kit:0}};
 switch(f){
 case 0:if(j<=3)return{e:'piano',p:[{hard:.55,dec:1,det:1.2,tone:12000},{hard:.85,dec:.8,tone:16000},{hard:.75,dec:.45,det:3,inh:1,tone:9000},{hard:.7,det:8,tone:7000,dec:.6}][j]};if(j===4)return ep({em:0});if(j===5)return fm(Object.assign({},dxEp));if(j===6)return pl({damp:.9,col:1,fbk:.995,pos:.1,bod:9000});if(j===7)return V({o1w:1,o1pw:.15,o2m:0,ft:3,cut:300,res:.4,a:.001,d:.4,s:0,r:.2,fe:.3});
  return fm({alg:2,r1:1,l1:.85,d1:3-j*.3,s1:0,r2:j===1?3:2,l2:.3+j*.05,d2:.6,s2:0,r3:1,l3:.6,d3:2.5,s3:0,r4:1,l4:.3,d4:1,r5:1,l5:.5,d5:2,s5:0,r6:j===3?1.01:4,l6:.15,d6:.5,a:.001,r:.5,det:j===3?8:1});
 case 1:{const r=[[3.5,4],[7,3],[5,9],[4,2],[4,1],[4,3],[3.5,.5],[2,6]][j];return fm({alg:2,r1:1,l1:.8,d1:[3,2,2.5,4,.6,.4,6,1.5][j],s1:0,r2:r[0],l2:.45,d2:[1,.5,.6,2,.15,.1,3,.4][j],s2:0,r3:1,l3:.5,d3:2,s3:0,r4:r[1],l4:.3,d4:1,r5:1,l5:0,r6:1,l6:0,a:.001,r:.8});}
 case 2:{if(j<4){const D=[[8,8,8,0,0,0,0,0,0],[8,8,8,0,0,0,0,0,0],[8,8,8,8,0,0,0,0,0],[8,6,8,8,6,8,0,6,8]][j];const o={perc:j===1?2:0,drv:j===2?.6:.1,vc:j===3?0:6};D.forEach((v,k)=>o['b'+(k+1)]=v);return og(o);}
  return V({o1w:1,o1pw:[.3,.4,.2,.35][j-4],o2w:0,o2f:[3,12,4,8][j-4],o2m:.4,ft:0,cut:[2500,3000,2200,2600][j-4],res:.1,fe:0,a:.03,r:.15,vib:j===6?.15:.05,lr:5.5});}
 case 3:{if(j===5||j===6)return V({o1w:0,o2w:1,o2m:.4,ft:1,cut:j===6?2500:1800,res:.3,drv:.8,fe:.3,fd:.6,s:.6,a:.002,r:.3});return pl({damp:[.2,.6,.3,.55,.4,0,0,.9][j],fbk:j===4?.97:[.996,.998,.995,.997,.97,.996,.996,.999][j],col:[.3,.8,.4,.6,.5,1,1,1][j],pos:j===7?.5:.3,bod:[3500,7000,3000,6000,2500,8000,8000,12000][j]});}
 case 4:{if(j<5)return pl({damp:[.2,.35,.6,.4,.9][j],fbk:.994,col:[.3,.4,.7,.5,1][j],pos:j===4?.12:.25,bod:[1500,2000,3500,1800,4000][j]});if(j===5)return V({o1w:2,o2m:0,ft:1,cut:1200,res:.2,gl:.08,mode:1,a:.02,r:.2});
  return V({o1w:j===7?1:0,o2w:0,o2f:j===6?0:8,o2m:.5,ft:1,cut:j===6?900:600,res:.6,fe:.6,fd:.25,fs:0,s:.5,mode:1,a:.001,r:.1});}
 case 5:{if(j===5)return pl({damp:.4,fbk:.97,col:.4,bod:3000});if(j===6)return pl({damp:.45,fbk:.9985,col:.4,pos:.4,bod:6000});if(j===7)return fm({alg:0,r1:1,l1:.9,d1:1.2,s1:0,r2:1.5,l2:.4,d2:.2,s2:0,r3:0,l3:0,l4:0,l5:0,l6:0});
  return V({o1w:0,ssv:j===4?3:1,o2m:0,ft:0,cut:[3500,3000,2200,1600,3000][j],res:.1,a:.15,r:.3,vib:.12,lr:5.5,nz:.02});}
 case 6:{if(j===7)return V({o1w:0,o2w:1,ssv:3,ssd:.4,o2m:.5,ft:1,cut:6000,a:.001,d:.3,s:0,r:.3,fe:.2,fd:.15});if(j===4||j===5||j===6){const t=[5,5,5][j-4];return V({o1w:4,wt:t,wp:[.1,.6,.4][j-4],o2m:0,ssv:3,ssd:.25,ft:0,cut:4000,a:.3,r:.8,vib:.08});}
  return V({o1w:0,ssv:j<2?7:5,ssd:.35,o2m:0,ft:1,cut:j===1?2500:3500,res:.1,a:j===1?.8:.25,r:1,spr:.7});}
 case 7:return V({o1w:0,o2w:0,o2f:j===5?12:5,o2m:j>=5?.5:.2,ft:1,cut:[1800,1300,900,1500,1400,1700,1600,1800][j],res:.15,fe:.45,fa:.06,fd:.6,fs:.5,a:.04,r:.25,vib:.05});
 case 8:return V({o1w:j<4?1:2,o1pw:.35,o2w:4,wt:1,wp:.3,o2m:.25,ft:0,cut:[2600,2200,1800,1500,2500,2000,1400,2000][j],res:.25,a:.04,r:.2,vib:.1,nz:.04});
 case 9:return V({o1w:j===0?2:3,o2m:0,ft:0,cut:[7000,6000,4000,4500,3500,3000,9000,4000][j],res:.05,a:.05,r:.2,vib:.12,atk:j===3||j===7?4:1,atl:.4,atd:.12,nz:j===4?.2:.03});
 case 10:{const L=[{o1w:1,o1pw:.5,o2m:0},{o1w:0,o2w:0,o2f:8},{o1w:3,o2w:3,o2s:12,o2m:.4},{o1w:2,atk:4,atl:.6},{o1w:0,drv:.7,o2w:1},{o1w:4,wt:5,wp:.4},{o1w:0,o2w:0,o2s:7,o2m:.6},{o1w:0,sub:.6}][j];return V(Object.assign({ft:1,cut:3500,res:.25,fe:.3,mode:2,gl:.03,a:.005,r:.2},L));}
 case 11:{const L=[{o1w:4,wt:9,wenv:.5},{o1w:0,ssv:5,ssd:.3,cut:1600},{o1w:0,o2w:1,o2f:10,cut:2500,fe:.3},{o1w:4,wt:5,wp:.5,ssv:3},{o1w:4,wt:1,wlfo:.4,lr:.3},{o1w:4,wt:7,wp:.6},{o1w:4,wt:0,ssv:3,ssd:.4},{o1w:0,ssv:5,lcut:.5,lr:.15}][j];return V(Object.assign({ft:1,cut:2200,res:.25,a:.6,r:1.8,spr:.8},L));}
 case 12:{const L=[{o1w:5,ft:4,cut:3000,res:.6,lcut:.5,ls:4,lr:8},{o1w:4,wt:6,atk:3},{o1w:4,wt:9,atk:3,atl:.8},{o1w:4,wt:1,ssv:5},{o1w:4,wt:7,wp:.9},{o1w:4,wt:10,wlfo:.6,lr:.5},{o1w:2,atk:3},{o1w:4,wt:3,wenv:.8}][j];return V(Object.assign({ft:0,cut:5000,res:.2,a:.3,r:2,spr:.8},L));}
 case 13:{if(j===4)return V({o1w:1,o2w:1,o2s:-12,o2f:3,o2m:.5,o3m:.4,o3s:7,ft:1,cut:1600,a:.05,r:.2,vib:.1});if(j===5||j===7)return V({o1w:1,o1pw:.2,o2m:0,ft:4,cut:2000,res:.4,a:.05,r:.2,vib:.1});return pl({damp:[.9,.6,.8,.75,.5][j]||.5,fbk:[.9985,.99,.993,.993,.996][j]||.995,col:.8,pos:j===0?.08:j===3?.12:.2,bod:8000});}
 case 14:{if(j===4)return{e:'drum',p:{kit:0}};if(j===7)return V({o1w:5,ft:3,cut:500,res:.2,a:2,d:.1,s:1,r:.05});return fm({alg:2,r1:1,l1:.8,d1:[.6,.3,1,.08,.2,.3,.3,1][j],s1:0,r2:[5,2.5,3,7,1,1,1,1][j],l2:.4,d2:.15,s2:0,r3:1,l3:0,r4:1,l4:0,r5:0,l5:0,r6:0,l6:0});}
 default:return V({o1w:5,o2m:0,ft:4,cut:[2000,3000,600,5000,1200,300,1500,800][j],res:.6,a:[.01,.05,.8,.02,.01,.5,.4,.001][j],r:1,lcut:.6,ls:4,lr:[30,5,.2,12,8,15,20,1][j]});}}
const M1N=['house piano','piano 16\'','e.piano dx','organ 2','lore pad','universe','strings','pizz','slap bass','fretless','synth bass','brass','pan flute','kalimba','choir','bell pad','koto','marimba','big hit','m1 kit'];
function m1Recipe(i){const g=[0,0,5,16,92,91,48,45,36,35,38,61,75,108,52,98,107,12,55,128][i]??0;const r=gmRecipe(g);if(i===0){r.p=Object.assign({},r.p,{r2:3,l2:.45,d1:1.4,d3:1.2});}if(i===4)r.p=Object.assign({},r.p,{wlfo:.5,lr:.25});if(i===5)r.p=Object.assign({},r.p,{atk:3,atl:.6});if(i===18)r.p=Object.assign({},r.p,{ssv:7,cut:9000,d:.25,s:0});return r;}
/* ===== hardware front panels (layout follows each instrument's sections) ===== */
const PANEL={
 juno:{th:['#1b1b1c','#e8e6df','#d8d6cf','#ef5a22'],sec:[['lfo',[['s','lr','rate'],['s','vib','pitch']]],['dco',[['s','lpw','pwm'],['s','o2m','pulse'],['s','o1m','saw'],['s','sub','sub'],['s','nz','noise']]],['hpf',[['s','hpf','freq']]],['vcf',[['s','cut','freq'],['s','res','res'],['s','fe','env'],['s','lcut','lfo'],['s','kt','kybd']]],['vca',[['s','vol','level']]],['env',[['s','a','a'],['s','d','d'],['s','s','s'],['s','r','r']]]]},
 mini:{th:['#2a1d14','#e9e3d6','#111','#f2f0e8'],wood:1,sec:[['controllers',[['k','tune','tune'],['k','gl','glide'],['k','vib','mod']]],['oscillator bank',[['w','o1w','osc 1'],['w','o2w','osc 2'],['k','o2s','2 freq'],['w','o3w','osc 3'],['k','o3s','3 freq']]],['mixer',[['k','o1m','osc 1'],['k','o2m','osc 2'],['k','o3m','osc 3'],['k','nz','noise']]],['modifiers',[['k','cut','cutoff'],['k','res','emphasis'],['k','fe','contour'],['k','fa','attack'],['k','fd','decay'],['k','fs','sustain']]],['output',[['k','vol','volume'],['k','drv','drive']]]]},
 jupiter:{th:['#151515','#e6e6e6','#cfcfcf','#e7752b'],sec:[['lfo',[['s','lr','rate'],['w','ls','wave']]],['vco-1',[['w','o1w','wave'],['s','fm','x-mod']]],['vco-2',[['w','o2w','wave'],['s','o2s','range'],['s','o2f','fine'],['w','sync','sync']]],['vcf',[['s','cut','cutoff'],['s','res','res'],['s','fe','env'],['s','kt','key']]],['env-1',[['s','fa','a'],['s','fd','d'],['s','fs','s'],['s','fr','r']]],['env-2',[['s','a','a'],['s','d','d'],['s','s','s'],['s','r','r']]]]},
 prophet:{th:['#2b1f17','#efe9dc','#111','#e0d6bd'],wood:1,sec:[['poly-mod',[['k','pm','filt env'],['k','fm','osc b']]],['osc a',[['w','o1w','shape'],['k','o1pw','pw'],['w','sync','sync']]],['osc b',[['k','o2s','freq'],['k','o2f','fine'],['w','o2w','shape']]],['mixer',[['k','o1m','osc a'],['k','o2m','osc b'],['k','nz','noise']]],['filter',[['k','cut','cutoff'],['k','res','res'],['k','fe','env amt'],['k','kt','kbd']]],['filter env',[['k','fa','a'],['k','fd','d'],['k','fs','s'],['k','fr','r']]],['amp env',[['k','a','a'],['k','d','d'],['k','s','s'],['k','r','r']]]]},
 obx:{th:['#1d1d22','#eaeaea','#c9c9c9','#4a8dff'],sec:[['control',[['k','gl','glide'],['k','drift','detune']]],['oscillators',[['w','o1w','osc 1'],['w','o2w','osc 2'],['k','o2s','pitch'],['k','o2f','detune'],['w','sync','sync']]],['mixer',[['k','o1m','osc 1'],['k','o2m','osc 2'],['k','nz','noise']]],['filter',[['k','cut','cutoff'],['k','res','reso'],['k','fe','env'],['w','ft','mode']]],['envelopes',[['k','fa','f.a'],['k','fd','f.d'],['k','a','a'],['k','r','r']]],['lfo',[['k','lr','rate'],['k','lcut','filter']]]]},
 virus:{th:['#7a0f12','#f3e6e6','#2a2a2a','#ffffff'],sec:[['oscillators',[['w','o1w','osc 1'],['w','o2w','osc 2'],['k','o2s','semi'],['k','o2m','balance']]],['hypersaw',[['k','ssv','voices'],['k','ssd','detune'],['k','fm','fm'],['w','sync','sync']]],['filters',[['k','cut','cutoff'],['k','res','reso'],['k','fe','env amt'],['w','ft','mode'],['k','drv','sat']]],['envelopes',[['k','fa','f.atk'],['k','fd','f.dec'],['k','a','atk'],['k','r','rel']]],['lfo',[['k','lr','rate'],['k','lcut','amount']]]]},
 nord:{th:['#c41f1f','#f5f5f5','#1d1d1d','#ffffff'],sec:[['oscillators',[['w','o1w','osc 1'],['w','o2w','osc 2'],['k','o2s','semi'],['k','o2f','fine'],['k','fm','fm'],['w','sync','sync']]],['mixer',[['k','o1m','osc 1'],['k','o2m','osc 2'],['k','ring','ring']]],['mod env',[['k','pm','amount'],['k','fa','a'],['k','fd','d']]],['filter',[['k','cut','freq'],['k','res','res'],['k','fe','env amt'],['w','ft','type']]],['amp env',[['k','a','a'],['k','d','d'],['k','s','s'],['k','r','r']]],['lfo',[['k','lr','rate'],['k','vib','amount']]]]},
 jp8k:{th:['#1f2630','#e6edf5','#a9b8c9','#5ab0ff'],sec:[['lfo 1',[['s','lr','rate'],['s','lcut','filter']]],['oscillator',[['w','o1w','wave'],['s','ssd','ctrl 1'],['s','ssv','voices'],['s','o2m','osc 2']]],['filter',[['w','ft','type'],['s','cut','cutoff'],['s','res','reso'],['s','fe','env'],['s','kt','key']]],['filter env',[['s','fa','a'],['s','fd','d'],['s','fs','s'],['s','fr','r']]],['amp',[['s','a','a'],['s','d','d'],['s','s','s'],['s','r','r']]]]},
 tb303:{th:['#c9cbcd','#1c1c1c','#1c1c1c','#d8242a'],sec:[['',[['w','o1w','waveform'],['k','tune','tuning'],['k','cut','cut off freq'],['k','res','resonance'],['k','fe','env mod'],['k','fd','decay'],['k','acc','accent'],['k','vol','volume']]]]},
 odyssey:{th:['#121212','#f1f1f1','#d8d8d8','#f39b1e'],sec:[['vco-1',[['s','o1pw','pw'],['w','o1w','wave']]],['vco-2',[['s','o2s','coarse'],['s','o2f','fine'],['w','sync','sync']]],['mixer',[['s','nz','noise'],['s','ring','ring'],['s','o1m','vco-1'],['s','o2m','vco-2']]],['vcf',[['s','cut','freq'],['s','res','res'],['s','fe','env'],['s','lcut','s/h']]],['hpf',[['s','hpf','freq']]],['ar/adsr',[['s','a','a'],['s','d','d'],['s','s','s'],['s','r','r']]]]},
 mq:{th:['#262626','#e8e8e8','#b0b0b0','#9ae64a'],sec:[['osc',[['w','o1w','osc 1'],['w','wt','table'],['k','wp','wave'],['k','wenv','env>wave']]],['filter',[['k','cut','cutoff'],['k','res','reso'],['k','fe','env'],['w','ft','type']]],['env',[['k','fa','a'],['k','fd','d'],['k','a','amp a'],['k','r','amp r']]],['lfo',[['k','lr','speed'],['k','wlfo','lfo>wave']]]]},
 poly6:{th:['#1a1a1a','#e9e4d8','#d9d2c0','#c8a24a'],wood:1,sec:[['vco',[['w','o1w','wave'],['k','o1pw','pw'],['k','lpw','pwm'],['k','sub','sub']]],['vcf',[['k','cut','cutoff'],['k','res','res'],['k','fe','eg int'],['k','kt','kbd']]],['eg',[['k','a','a'],['k','d','d'],['k','s','s'],['k','r','r']]],['mod',[['k','lr','freq'],['k','vib','vco'],['k','lcut','vcf']]]]},
 monopoly:{th:['#191919','#e9e4d8','#d9d2c0','#c8a24a'],wood:1,sec:[['vco 1-4',[['w','o1w','vco 1'],['w','o2w','vco 2'],['w','o3w','vco 3'],['k','o2f','detune']]],['mixer',[['k','o1m','1'],['k','o2m','2'],['k','o3m','3'],['k','sub','4']]],['vcf',[['k','cut','cutoff'],['k','res','peak'],['k','fe','eg int']]],['eg',[['k','a','a'],['k','d','d'],['k','s','s'],['k','r','r']]]]},
 rhodes:{th:['#151515','#d9d9d9','#e2e2e2','#cf2b2b'],sec:[['suitcase',[['k','vol','volume'],['k','hard','hammer'],['k','bell','tine'],['k','bark','pickup'],['k','tone','treble'],['k','dec','sustain'],['w','em','model']]]]},
 wurli:{th:['#d9cfc0','#2a241d','#2a241d','#b0332a'],sec:[['200a',[['k','vol','volume'],['k','hard','attack'],['k','bark','reed bark'],['k','bell','click'],['k','tone','tone'],['k','dec','decay']]]]}};
const PMAP={juno:'juno',mini:'mini',jupiter:'jupiter',prophet:'prophet',obxd:'obx',virus:'virus',virusti:'virus',nord1:'nord',nord2:'nord',jp8k:'jp8k',tb303:'tb303',odyssey:'odyssey',microq:'mq',mwxt:'mq',polysix:'poly6',monopoly:'monopoly',rhodes:'rhodes',wurli:'wurli'};
M.forEach(x=>{if(PMAP[x.id]){x.panel=PANEL[PMAP[x.id]];x.scene='panel';}});

Object.assign(PANEL,{
 microkorg:{th:['#2e2b28','#e8e2d6','#151515','#f0f0f0'],wood:1,ks:'korg',dz:.82,sec:[['osc 1',[['w','o1w','wave'],['k','o1m','level']]],['osc 2',[['w','o2w','wave'],['k','o2s','semi'],['k','o2f','tune'],['k','o2m','level']]],['filter',[['w','ft','type'],['k','cut','cutoff'],['k','res','reso'],['k','fe','eg int']]],['amp eg',[['k','a','a'],['k','d','d'],['k','s','s'],['k','r','r']]],['lfo',[['k','lr','freq'],['k','vib','pitch']]]]},
 ms20:{th:['#1a1a1a','#e9e9e9','#121212','#f3f3f3'],ks:'korg',sec:[['vco 1',[['w','o1w','wave'],['k','tune','scale']]],['vco 2',[['k','o2s','pitch'],['k','o2m','level'],['k','ring','ring']]],['hpf',[['k','hpf','cutoff']]],['lpf',[['k','cut','cutoff'],['k','res','peak'],['k','drv','drive']]],['eg',[['k','fe','eg int'],['k','fa','a'],['k','fd','d'],['k','fs','s']]],['mg',[['k','lr','freq'],['k','lcut','vcf']]]]},
 sh101:{th:['#3d4044','#e9ecef','#d0d4d8','#e0362a'],caps:['#e0362a','#e9ecef','#3b82c4','#e9ecef','#e0362a','#3b82c4'],sec:[['vco',[['s','o1pw','pw'],['s','lpw','pwm']]],['source mix',[['s','o1m','saw'],['s','sub','sub'],['s','nz','noise']]],['vcf',[['s','cut','freq'],['s','res','res'],['s','fe','env'],['s','kt','kybd']]],['env',[['s','a','a'],['s','d','d'],['s','s','s'],['s','r','r']]],['mod',[['s','lr','rate'],['s','vib','vco']]]]},
 alphajuno:{th:['#141414','#e8e8e8','#bdbdbd','#ef5a22'],sec:[['dco',[['w','o1w','wave'],['k','lpw','pwm'],['k','sub','sub'],['k','nz','noise']]],['vcf',[['k','cut','cutoff'],['k','res','reso'],['k','fe','env']]],['env',[['k','fa','t1'],['k','fd','t2'],['k','a','a'],['k','r','r']]],['alpha',[['k','gl','porta'],['k','penv','bend']]]]},
 minilogue:{th:['#2b2b2b','#e9e9e9','#d6d6d6','#f2f2f2'],ks:'korg',sec:[['vco 1',[['w','o1w','wave'],['k','o1pw','shape']]],['vco 2',[['w','o2w','wave'],['k','o2s','pitch'],['k','fm','cross']]],['mixer',[['k','o1m','vco 1'],['k','o2m','vco 2'],['k','nz','noise']]],['filter',[['w','ft','2/4 pole'],['k','cut','cutoff'],['k','res','reso'],['k','fe','eg int']]],['amp eg',[['k','a','a'],['k','d','d'],['k','s','s'],['k','r','r']]]]},
 cs80:{th:['#5c3a24','#f0e6d0','#e8dcc0','#c0262c'],wood:1,caps:['#e8dcc0','#c0262c','#2f6fd6','#f2c230','#2a8a4a','#e8dcc0'],sec:[['vco',[['s','o1m','saw'],['s','o2m','square'],['s','o2f','detune']]],['vcf',[['s','hpf','hpf'],['s','cut','lpf'],['s','res','res']]],['eg',[['s','fa','il'],['s','fd','ad'],['s','fs','al'],['s','r','release']]],['vca',[['s','a','attack'],['s','d','decay'],['s','s','level']]],['lfo',[['s','lr','speed'],['s','vib','vco']]]]},
 solina:{th:['#2a2a2a','#f0e8d8','#e8e0d0','#d8242a'],sec:[['ensemble',[['s','o1m','viola'],['s','o2m','violin'],['s','hpf','cello cut'],['s','cut','tone']]],['env',[['s','a','crescendo'],['s','r','sustain']]]]},
 bassstation:{th:['#1f1f22','#e8e8e8','#2a2a2a','#9ae64a'],sec:[['osc',[['w','o1w','osc 1'],['w','o2w','osc 2'],['k','o2s','range'],['k','sub','sub']]],['filter',[['k','cut','freq'],['k','res','reso'],['k','drv','overdrive'],['k','fe','mod env']]],['env',[['k','fd','decay'],['k','acc','accent'],['k','a','a'],['k','r','r']]]]},
 sub37:{th:['#141414','#e9e3d6','#111','#f2f0e8'],wood:1,ks:'moog',sec:[['oscillators',[['w','o1w','osc 1'],['w','o2w','osc 2'],['k','o2f','beat']]],['mixer',[['k','o1m','osc 1'],['k','o2m','osc 2'],['k','sub','sub'],['k','nz','noise']]],['filter',[['k','cut','cutoff'],['k','res','reso'],['k','drv','drive'],['k','fe','eg amt']]],['envelopes',[['k','fa','f a'],['k','fd','f d'],['k','a','a'],['k','r','r']]],['glide',[['k','gl','time']]]]},
 wavestation:{th:['#1a1d22','#cfd8e3','#9aa7b8','#7fd0ff'],dress:'mq',dz:.6,sec:[['vector',[['w','wt','wave seq'],['k','wp','position'],['k','wlfo','motion'],['k','wenv','env']]],['mix',[['k','o1m','a'],['k','o2m','b'],['k','o2f','detune']]],['filter',[['k','cut','cutoff'],['k','res','reso']]],['amp',[['k','a','a'],['k','r','r']]]]}});
['microkorg','ms20','sh101','alphajuno','minilogue','cs80','solina','bassstation','sub37','wavestation'].forEach(id=>{const x=M.find(q=>q.id===id);if(x){x.panel=PANEL[id];x.scene='panel';}});
const SPECIAL={dx7:'dx',matrix:'matrix',scanvas:'sc',m1:'lcdsynth',d50:'lcdsynth',sq80:'lcdsynth',b3:'organ',s1000:'smp'};
M.forEach(x=>{if(SPECIAL[x.id])x.scene=SPECIAL[x.id];});

const FMA=[ /* mods[i]: list of modulators for op i (0-based); car */
 {m:[[1],[2],[3],[4],[5],[]],c:[0]},
 {m:[[1],[],[3],[4],[5],[]],c:[0,2]},
 {m:[[1],[],[3],[],[5],[]],c:[0,2,4]},
 {m:[[1],[2],[],[4],[5],[]],c:[0,3]},
 {m:[[1,2,3],[],[],[],[5],[]],c:[0,4]},
 {m:[[5],[5],[5],[5],[5],[]],c:[0,1,2,3,4]},
 {m:[[1],[],[],[],[],[]],c:[0,2,3,4,5]},
 {m:[[],[],[],[],[],[]],c:[0,1,2,3,4,5]}];
FMA.forEach(a=>{a.isC=[0,1,2,3,4,5].map(i=>a.c.includes(i));});

/* ===================== 전용 엔진 (회로 재현) 파라미터 =====================
   실제 패널 단위: 아날로그 기기는 0–10, DX7은 0–99. wk.js의 같은 이름 엔진과 짝을 이룬다.
   ded: 모델 선택 화면에 "회로 재현" 표시. approx: 근사로 만든 부분 (화면에 표시) */
const DED={};
function dedSP(e,o){for(const k in o)SPX[e+':'+k]=o[k];}
const K10=(l,d)=>[l,0,10,d??5];
/* ---- DX7 ---- */
const DXCV=['-lin','-exp','+exp','+lin'];
(()=>{const o={dalg:['algorithm',0,31,0,'sel',[...Array(32).keys()].map(i=>String(i+1))],dfb:['feedback',0,7,0,'int'],dosc:['osc sync',0,1,1,'sel',['off','on']],
  dlr:['lfo speed',0,99,35,'int'],dld:['lfo delay',0,99,0,'int'],dpmd:['lfo pmd',0,99,0,'int'],damd:['lfo amd',0,99,0,'int'],dlks:['lfo sync',0,1,1,'sel',['off','on']],
  dlw:['lfo wave',0,5,0,'sel',['triangle','saw down','saw up','square','sine','s/hold']],dpms:['p mod sens',0,7,3,'int'],dtr:['transpose',-24,24,0,'int'],
  dac:['dac',0,1,1,'sel',['clean','12 bit']]};
 for(let i=1;i<=4;i++){o['pr'+i]=['pitch eg r'+i,0,99,99,'int'];o['pl'+i]=['pitch eg l'+i,0,99,50,'int'];}
 for(let i=1;i<=6;i++){const d='d'+i;Object.assign(o,{[d+'on']:['op'+i+' on',0,1,1,'sel',['off','on']],[d+'ol']:['op'+i+' level',0,99,i===1?99:0,'int'],[d+'fm']:['op'+i+' mode',0,1,0,'sel',['ratio','fixed']],
  [d+'fc']:['op'+i+' coarse',0,31,1,'int'],[d+'ff']:['op'+i+' fine',0,99,0,'int'],[d+'dt']:['op'+i+' detune',0,14,7,'sel',[...Array(15).keys()].map(x=>(x>7?'+':'')+(x-7))],
  [d+'bp']:['op'+i+' break pt',0,99,39,'sel',[...Array(100).keys()].map(x=>nn(x+9))]/* 화면 표기는 DX7식(c3 = 가운데 도) */,[d+'ld']:['op'+i+' l depth',0,99,0,'int'],[d+'rd']:['op'+i+' r depth',0,99,0,'int'],
  [d+'lc']:['op'+i+' l curve',0,3,0,'sel',DXCV],[d+'rc']:['op'+i+' r curve',0,3,0,'sel',DXCV],[d+'krs']:['op'+i+' rate scl',0,7,0,'int'],[d+'kvs']:['op'+i+' vel sens',0,7,0,'int'],[d+'ams']:['op'+i+' amp mod',0,3,0,'int']});
  for(let j=1;j<=4;j++){o[d+'r'+j]=['op'+i+' rate '+j,0,99,99,'int'];o[d+'l'+j]=['op'+i+' level '+j,0,99,j===4?0:99,'int'];}}
 dedSP('dx7',o);EK.dx7=Object.keys(o).concat(['gl']);})();
/* 모델을 전용 엔진으로 바꾼다: 엔진, 기본값, 페이지, 프리셋을 새로 쓰고 회로 재현 표시를 붙인다 */
function dedModel(id,e,def,pages,pres,info){const m=M.find(x=>x.id===id);if(!m)return null;m.e=e;m.def=def;m.pages=pages;m.pre=[];m.ded=1;m.approx=info||'';pre(m,pres);DED[id]=m;return m;}
/* ---- TB-303 ---- */
dedSP('tb3',{wave:['waveform',0,1,0,'sel',['saw','square']],cut:K10('cut off freq'),res:K10('resonance'),envmod:K10('env mod'),dec:K10('decay'),acc:K10('accent'),
 tune:['tuning',-12,12,0],mode:['voice',1,2,1,'sel',['mono','mono','legato']]});
EK.tb3=['wave','cut','res','envmod','dec','acc','mode'];
dedModel('tb303','tb3',{mode:1,wave:0,cut:5,res:5,envmod:5,dec:5,acc:5,vol:.8},[['303',['wave','tune','cut','res']],['env',['envmod','dec','acc','vol']]],
 [['acid squelch',{cut:3,res:9,envmod:7,dec:4,acc:8}],['square bass',{wave:1,cut:4,res:4,envmod:3,dec:3,acc:5}],['rubber',{cut:2.5,res:7,envmod:8,dec:7,acc:6}],
  ['dark rumble',{cut:1,res:5,envmod:3,dec:6,acc:4}],['screamer',{cut:6,res:10,envmod:9,dec:3,acc:10}],['plastic',{wave:1,cut:6,res:6,envmod:4,dec:1,acc:7}],['deep sub',{cut:0,res:2,envmod:2,dec:8,acc:3}]],
 '액센트 스윕(연속 액센트 누적)은 근사');
PANEL.tb303.sec=[['',[['w','wave','waveform'],['k','tune','tuning'],['k','cut','cut off freq'],['k','res','resonance'],['k','envmod','env mod'],['k','dec','decay'],['k','acc','accent'],['k','vol','volume']]]];
/* ---- Minimoog Model D ---- */
(()=>{const RG=['lo',"32'","16'","8'","4'","2'"],OF=['off','on'];
 dedSP('mgd',{o1r:['osc 1 range',0,5,3,'sel',RG],o2r:['osc 2 range',0,5,3,'sel',RG],o3r:['osc 3 range',0,5,3,'sel',RG],
  o1w:['osc 1 wave',0,5,2,'sel',['tri','tri/saw','saw','square','wide','narrow']],o2w:['osc 2 wave',0,5,2,'sel',['tri','tri/saw','saw','square','wide','narrow']],o3w:['osc 3 wave',0,5,2,'sel',['tri','rev saw','saw','square','wide','narrow']],
  o2f:['osc 2 freq',-7,7,0],o3f:['osc 3 freq',-7,7,0],o3k:['osc 3 control',0,1,1,'sel',OF],
  m1:K10('osc 1',10),m2:K10('osc 2',0),m3:K10('osc 3',0),mn:K10('noise',0),nzc:['noise',0,1,0,'sel',['white','pink']],fbk:K10('ext in loop',0),
  cut:K10('cutoff'),emp:K10('emphasis',0),ca:K10('contour amt',5),kc:['kbd control',0,3,0,'sel',['off','1','2','1+2']],fmod:['filter mod',0,1,0,'sel',OF],omod:['osc mod',0,1,0,'sel',OF],
  fa:K10('f attack',0),fd:K10('f decay',5),fs:K10('f sustain',5),lda:K10('l attack',0),ldd:K10('l decay',5),lds:K10('l sustain',10),
  dsw:['decay',0,1,0,'sel',OF],gsw:['glide',0,1,0,'sel',OF],gl:K10('glide time',3),mm:K10('mod mix',0),mwd:K10('mod wheel',0),
  tune:['tune',-12,12,0],mode:['trigger',1,2,2,'sel',['poly','multi','single']]});
 EK.mgd=['o1r','o1w','o2r','o2w','o2f','o3r','o3w','o3f','o3k','m1','m2','m3','mn','nzc','fbk','cut','emp','ca','kc','fmod','omod','fa','fd','fs','lda','ldd','lds','dsw','gsw','gl','mm','mwd','mode'];
 const I={o1r:3,o1w:2,o2r:3,o2w:2,o2f:.12,o3r:2,o3w:2,o3f:-.1,o3k:1,m1:10,m2:8,m3:0,mn:0,cut:4,emp:2,ca:5,kc:1,fa:0,fd:4,fs:6,lda:0,ldd:5,lds:10,mode:2,vol:.8};
 dedModel('mini','mgd',I,[['controllers',['tune','gsw','gl','mm']],['osc 1',['o1r','o1w','m1','omod']],['osc 2',['o2r','o2w','o2f','m2']],['osc 3',['o3r','o3w','o3f','m3']],
  ['mixer',['mn','nzc','fbk','o3k']],['filter',['cut','emp','ca','kc']],['f.contour',['fa','fd','fs','fmod']],['loudness',['lda','ldd','lds','dsw']],['perf',['mwd','mode','vol','dsw']]],
  [['fat bass',{o1r:2,o2r:2,o2f:.15,o3r:1,o3w:2,m3:7,cut:2.5,emp:3,ca:6,fd:3,fs:3,ldd:4,lds:8}],
   ['70s lead',{o2f:7,m2:6,m3:0,cut:5,emp:5,ca:4,fa:1,fd:5,fs:7,gsw:1,gl:4,o3r:0,o3w:0,o3k:0,o3f:3,omod:1,mwd:1.5}],
   ['funk bass',{o1r:2,o2r:2,o2w:3,cut:2,emp:6,ca:7,fd:2,fs:0,ldd:3,lds:6}],
   ['overload',{m1:10,m2:10,m3:10,o3w:3,fbk:6,cut:4,emp:3,ca:4}],
   ['brass',{o2f:.2,m3:6,o3w:2,fa:3,fd:5,fs:6,ca:6,cut:3,lda:2,dsw:1}],
   ['flute',{o1w:0,m2:0,mn:2,nzc:1,cut:5,emp:1,ca:2,fa:2,lda:2,ldd:6,lds:9,o3r:0,o3w:0,o3k:0,o3f:5,omod:1,mwd:1}],
   ['self-osc whistle',{m1:0,m2:0,m3:0,emp:10,kc:3,cut:3,ca:0,lds:10,gsw:1,gl:3}],
   ['noise wind',{m1:0,m2:0,mn:10,nzc:1,cut:3,emp:7,mm:10,fmod:1,mwd:4,o3k:0,o3r:0,lda:5,ldd:8,lds:10,dsw:1}]],
  '넓은/좁은 사각 폭, 삼각+톱니 모양, OSC2·3 FREQUENCY 범위는 근사');
 PANEL.mini.sec=[['ctrl',[['k','tune','tune'],['k','gl','glide'],['k','mm','mix']]],['oscillators',[['w','o1r','r1'],['w','o1w','w1'],['w','o2r','r2'],['k','o2f','f2'],['w','o2w','w2'],['w','o3r','r3'],['k','o3f','f3'],['w','o3w','w3']]],
  ['mixer',[['k','m1','1'],['k','m2','2'],['k','m3','3'],['k','mn','nz'],['k','fbk','ext']]],['filter',[['k','cut','cut'],['k','emp','emph'],['k','ca','amt'],['k','fa','a'],['k','fd','d'],['k','fs','s']]],['loudness',[['k','lda','a'],['k','ldd','d'],['k','lds','s']]],['out',[['k','vol','vol']]]];})();
/* ---- Juno-106 ---- */
(()=>{const OF=['off','on'];
 dedSP('jn6',{jlr:K10('lfo rate'),jld:K10('lfo delay',0),dlfo:K10('dco lfo',0),pw:K10('pwm',0),pwm:['pwm mode',0,1,0,'sel',['lfo','man']],rng:['range',0,2,1,'sel',["16'","8'","4'"]],
  sq:['pulse',0,1,0,'sel',OF],sw:['saw',0,1,1,'sel',OF],sub:K10('sub osc',0),nz:K10('noise',0),hpf:['hpf',0,3,1,'sel',['0 boost','1 flat','2','3']],
  cut:K10('vcf freq',6),res:K10('vcf res',0),env:K10('vcf env',3),pol:['env polarity',0,1,0,'sel',['+','-']],flfo:K10('vcf lfo',0),kyb:K10('vcf kybd',0),
  vca:['vca mode',0,1,0,'sel',['env','gate']],lvl:K10('vca level',8),a:K10('attack',0),d:K10('decay',5),s:K10('sustain',7),r:K10('release',3),
  cho:['chorus',0,3,1,'sel',['off','i','ii','i+ii']]});
 EK.jn6=['jlr','jld','dlfo','pw','pwm','rng','sq','sw','sub','nz','hpf','cut','res','env','pol','flfo','kyb','vca','lvl','a','d','s','r','cho'];
 const m=dedModel('juno','jn6',{sw:1,sq:0,sub:0,cut:6,res:0,env:3,a:0,d:5,s:7,r:3,cho:1,hpf:1,lvl:8,jlr:5,vol:.8},
  [['dco',['rng','sw','sq','sub']],['pwm',['pw','pwm','nz','dlfo']],['vcf',['cut','res','env','pol']],['vcf mod',['flfo','kyb','hpf','cho']],['env',['a','d','s','r']],['lfo',['jlr','jld','vca','lvl']],['perf',['vol','tune','cho','hpf']]],
  [['brass',{cut:3.5,res:1.5,env:5,a:1.5,d:4.5,s:6,r:3,kyb:5}],['strings',{sq:1,pw:3,pwm:0,jlr:4,cut:6,env:1,a:4,d:6,s:8,r:5,cho:2}],
   ['pwm pad',{sw:0,sq:1,pw:6,pwm:0,jlr:3,sub:5,cut:7,env:1,a:3,s:9,r:6,cho:2}],['bass',{sub:8,cut:2.5,res:3,env:5,d:3,s:2,r:1,cho:0,hpf:0,kyb:4}],
   ['organ i+ii',{sw:0,sq:1,pw:0,pwm:1,sub:5,cut:8,env:0,s:10,r:1,cho:3}],['pluck',{cut:2.5,res:4,env:6,d:5,s:0,r:4,kyb:6}],
   ['whistle',{sw:0,res:10,kyb:10,cut:6,env:0,s:10}],['noise surf',{sw:0,nz:8,cut:5,res:6,flfo:4,jlr:1,a:3,s:10,r:7,cho:2}],
   ['delay vibrato lead',{sq:1,pw:2,pwm:1,jlr:6,jld:5,dlfo:2,cut:5,res:3,env:3,s:8,r:2,cho:1}]],
  'HPF 주파수, 엔벨로프 곡선, LFO 딜레이 모양, 코러스 수치(Juno-60 측정값)는 근사');
 m.fx=null;
 PANEL.juno.sec=[['lfo',[['s','jlr','rate'],['s','jld','delay']]],['dco',[['s','dlfo','lfo'],['s','pw','pwm'],['w','pwm','l/m'],['w','rng','range'],['w','sq','pulse'],['w','sw','saw'],['s','sub','sub'],['s','nz','noise']]],
  ['hpf',[['s','hpf','freq']]],['vcf',[['s','cut','freq'],['s','res','res'],['w','pol','pol'],['s','env','env'],['s','flfo','lfo'],['s','kyb','kybd']]],['vca',[['w','vca','e/g'],['s','lvl','level']]],
  ['env',[['s','a','a'],['s','d','d'],['s','s','s'],['s','r','r']]],['chorus',[['w','cho','mode']]]];})();
/* ---- SH-101 ---- */
(()=>{const OF=['off','on'];
 dedSP('sh1',{rng:['range',0,3,1,'sel',["16'","8'","4'","2'"]],vmod:K10('vco mod',0),pw:K10('pulse width',0),pwms:['pwm source',0,2,1,'sel',['lfo','man','env']],
  pls:K10('pulse',10),saw:K10('saw',0),sub:K10('sub',0),subm:['sub mode',0,2,0,'sel',['1 oct','2 oct','2 oct 25%']],nz:K10('noise',0),
  cut:K10('vcf freq',5),res:K10('vcf res',0),env:K10('vcf env',5),fmod:K10('vcf mod',0),kyb:K10('kybd',5),vca:['vca',0,1,0,'sel',['env','gate']],
  a:K10('attack',0),d:K10('decay',4),s:K10('sustain',5),r:K10('release',2),ltrg:['lfo trig',0,1,0,'sel',OF],mode:['env trigger',1,2,1,'sel',['','gate+trig','gate']],
  lfw:['lfo wave',0,3,0,'sel',['tri','square','random','noise']],slr:K10('lfo rate',5),port:K10('portamento',0),pmode:['porta mode',0,2,0,'sel',['off','on','auto']],tune:['tune',-.5,.5,0]});
 EK.sh1=['rng','vmod','pw','pwms','pls','saw','sub','subm','nz','cut','res','env','fmod','kyb','vca','a','d','s','r','ltrg','mode','lfw','slr','port','pmode'];
 dedModel('sh101','sh1',{rng:1,pls:0,saw:10,sub:6,subm:0,cut:4,res:3,env:5,kyb:5,a:0,d:5,s:3,r:3,mode:1,vol:.8},
  [['vco',['rng','vmod','pw','pwms']],['source',['pls','saw','sub','subm']],['vcf',['cut','res','env','fmod']],['vcf2',['kyb','nz','vca','mode']],['env',['a','d','s','r']],['lfo',['lfw','slr','ltrg','tune']],['porta',['port','pmode','vol',null]]],
  [['101 bass',{}],['sub bass',{saw:3,sub:10,cut:2,res:1,env:3}],['squelch',{res:8,env:7,d:4.5,s:0,cut:2}],['pwm lead',{saw:0,pls:10,pw:5,pwms:0,slr:4,cut:7,res:2,env:2,s:8,port:3,pmode:2,vmod:.5}],
   ['zap',{saw:0,pls:10,pw:3,pwms:2,cut:3,res:7,env:9,d:3.5,s:0,r:3}],['noise hat',{saw:0,sub:0,nz:10,cut:8,res:1,env:0,a:0,d:3.5,s:0,r:3,kyb:0}],
   ['arp blip',{saw:0,pls:10,pw:6,pwms:1,cut:4,res:5,env:5,d:4,s:0,r:3}],['lfo trig seq',{ltrg:1,slr:6,lfw:1,d:4,s:0,res:6,env:6,cut:3}],
   ['random filter',{fmod:6,lfw:2,slr:6,res:7,cut:4,env:0,s:10}]],
  'VCO MOD·VCF MOD 최대 깊이와 엔벨로프 곡선은 근사');
 PANEL.sh101.sec=[['modulator',[['s','slr','rate'],['w','lfw','wave']]],['vco',[['s','vmod','mod'],['w','rng','range'],['s','pw','pw'],['w','pwms','pwm']]],['source mixer',[['s','pls','pulse'],['s','saw','saw'],['s','sub','sub'],['w','subm','sub'],['s','nz','noise']]],
  ['vcf',[['s','cut','freq'],['s','res','res'],['s','env','env'],['s','fmod','mod'],['s','kyb','kybd']]],['vca',[['w','vca','env/gate']]],['env',[['w','mode','trig'],['s','a','a'],['s','d','d'],['s','s','s'],['s','r','r']]]];})();
/* ---- MS-20 ---- */
(()=>{const SC=["32'","16'","8'","4'"],B5=l=>[l,-5,5,0];
 dedSP('ms2',{v1w:['vco1 wave',0,3,1,'sel',['tri','saw','pulse','noise']],v1pw:K10('pw',0),v1s:['vco1 scale',0,3,2,'sel',SC],v2w:['vco2 wave',0,3,0,'sel',['saw','square','narrow','ring']],
  v2s:['vco2 scale',0,3,2,'sel',SC],v2p:['vco2 pitch',-12,12,0],m1:K10('vco1 level',8),m2:K10('vco2 level',0),fm1:K10('fm mg',0),fm2:K10('fm eg1',0),
  hcut:K10('hpf cutoff',0),hpk:K10('hpf peak',0),mgh:B5('hpf mg'),egh:B5('hpf eg2'),lcut:K10('lpf cutoff',7),lpk:K10('lpf peak',0),mgl:B5('lpf mg'),egl:B5('lpf eg2'),
  e1d:K10('eg1 delay',0),e1a:K10('eg1 attack',0),e1r:K10('eg1 release',3),e2h:K10('eg2 hold',0),e2a:K10('eg2 attack',0),e2d:K10('eg2 decay',5),e2s:K10('eg2 sustain',7),e2r:K10('eg2 release',3),
  mgw:K10('mg wave',5),mgf:K10('mg freq',5),port:K10('portamento',0),tune:['master tune',-1,1,0],mode:['trigger',1,2,1,'sel',['','retrig','legato']]});
 EK.ms2=['v1w','v1pw','v1s','v2w','v2s','v2p','m1','m2','fm1','fm2','hcut','hpk','mgh','egh','lcut','lpk','mgl','egl','e1d','e1a','e1r','e2h','e2a','e2d','e2s','e2r','mgw','mgf','port','mode'];
 dedModel('ms20','ms2',{v1w:1,v2w:0,v2p:-.08,m1:8,m2:6,hcut:1,hpk:0,lcut:5,lpk:5,egl:3,e2a:0,e2d:4,e2s:6,e2r:2,mode:1,vol:.8},
  [['vco1',['v1w','v1pw','v1s','m1']],['vco2',['v2w','v2s','v2p','m2']],['fm',['fm1','fm2','port','tune']],['hpf',['hcut','hpk','mgh','egh']],['lpf',['lcut','lpk','mgl','egl']],
   ['eg1',['e1d','e1a','e1r','mode']],['eg2',['e2a','e2d','e2s','e2r']],['mg',['mgw','mgf','e2h','vol']]],
  [['ms bass',{v1s:1,v2s:1,lcut:3,lpk:6,egl:4,e2d:3,e2s:3}],['scream lead',{lcut:5,lpk:9,hpk:6,hcut:3,egl:2,port:2,fm1:.4,mgf:6}],['hp sweep',{hcut:2,hpk:8,egh:4,lcut:10,lpk:0,e2d:6,e2s:2}],
   ['ring sfx',{v2w:3,v2p:7,m1:0,m2:10,lcut:8,fm2:4,e1a:3,e1r:4}],['wah lead',{mgl:3,mgw:5,mgf:5,lpk:8,lcut:5}],['growl',{v1w:2,v1pw:5,m2:8,lpk:8,hpk:5,hcut:2,lcut:3,egl:4,e2d:2,e2s:2}],
   ['eg1 delay vibrato',{fm1:.5,mgf:6,e1d:6,e1a:5,lcut:6,lpk:3,e2s:8}],['self-osc dual peak',{m1:0,m2:0,hpk:10,lpk:10,hcut:4,lcut:6,e2s:10}]],
  'FM 최대 깊이, 포르타멘토 최대, 좁은 펄스 폭, 필터 포화 곡선은 근사');
 PANEL.ms20.sec=[['vco 1',[['w','v1w','wave'],['k','v1pw','pw'],['w','v1s','scale']]],['vco 2',[['w','v2w','wave'],['w','v2s','scale'],['k','v2p','pitch']]],['mixer',[['k','m1','vco 1'],['k','m2','vco 2']]],
  ['hpf',[['k','hcut','cutoff'],['k','hpk','peak'],['k','mgh','mg'],['k','egh','eg2']]],['lpf',[['k','lcut','cutoff'],['k','lpk','peak'],['k','mgl','mg'],['k','egl','eg2']]],
  ['eg 1',[['k','e1d','delay'],['k','e1a','a'],['k','e1r','r']]],['eg 2',[['k','e2h','hold'],['k','e2a','a'],['k','e2d','d'],['k','e2s','s'],['k','e2r','r']]],['mg',[['k','mgw','wave'],['k','mgf','freq']]]];})();
/* ---- DX7 ---- 프리셋은 DX7 파라미터 공간에서 새로 짠 음색(공장 음색 데이터를 옮긴 것이 아님) */
function dxP(alg,fb,ops,g){const p=Object.assign({dalg:alg-1,dfb:fb,dosc:1,dlr:35,dld:0,dpmd:0,damd:0,dlks:1,dlw:0,dpms:3,dtr:0,pr1:99,pr2:99,pr3:99,pr4:99,pl1:50,pl2:50,pl3:50,pl4:50},g||{});
 ops.forEach((o,k)=>{const d='d'+(k+1);o=o||{};const r=o.r||[99,99,99,99],l=o.l||[99,99,99,0];for(let j=0;j<4;j++){p[d+'r'+(j+1)]=r[j];p[d+'l'+(j+1)]=l[j];}
  Object.assign(p,{[d+'ol']:o.ol??0,[d+'fm']:o.fm||0,[d+'fc']:o.fc??1,[d+'ff']:o.ff||0,[d+'dt']:(o.dt||0)+7,[d+'bp']:o.bp??39,[d+'ld']:o.ld||0,[d+'rd']:o.rd||0,[d+'lc']:o.lc??0,[d+'rc']:o.rc??0,[d+'krs']:o.krs||0,[d+'kvs']:o.kvs||0,[d+'ams']:o.ams||0,[d+'on']:1});});return p;}
(()=>{const ep=dxP(5,6,[{ol:98,r:[96,25,25,67],l:[99,75,0,0],kvs:2,krs:3},{ol:58,fc:14,r:[95,50,35,78],l:[99,75,0,0],kvs:7,krs:3,rd:40,rc:0},{ol:99,dt:1,r:[95,20,20,50],l:[99,95,0,0],kvs:2,krs:3},
   {ol:89,r:[95,29,20,50],l:[99,95,0,0],kvs:6,krs:3},{ol:99,dt:-1,r:[95,20,20,50],l:[99,95,0,0],kvs:0,krs:3},{ol:79,r:[95,29,20,50],l:[99,95,0,0],kvs:6,krs:3}]);
 const m=dedModel('dx7','dx7',Object.assign({vol:.8},ep),
  [['voice',['dalg','dfb','dosc','dtr']],['op # osc',['d#fm','d#fc','d#ff','d#dt']],['op # out',['d#ol','d#kvs','d#ams','d#on']],['op # rate',['d#r1','d#r2','d#r3','d#r4']],['op # level',['d#l1','d#l2','d#l3','d#l4']],
   ['op # scale',['d#bp','d#ld','d#rd','d#krs']],['op # curve',['d#lc','d#rc','d#kvs','d#ol']],['pitch eg rate',['pr1','pr2','pr3','pr4']],['pitch eg level',['pl1','pl2','pl3','pl4']],
   ['lfo',['dlw','dlr','dld','dlks']],['lfo mod',['dpmd','damd','dpms','dac']],['perf',['vol','tune','gl','mode']]],
  [['tine e.piano',ep],
   ['fm bass',dxP(16,7,[{ol:99,fc:0,r:[99,40,30,70],l:[99,85,70,0],kvs:2},{ol:85,fc:0,r:[99,70,40,70],l:[99,60,0,0],kvs:4},{ol:78,fc:1,r:[99,55,30,70],l:[99,50,0,0],kvs:3},{ol:70,fc:1,r:[99,40,30,70],l:[99,70,0,0]},{ol:72,fc:1,r:[99,60,30,70],l:[99,60,0,0]},{ol:62,fc:3,r:[99,70,30,70],l:[99,40,0,0]}])],
   ['brass',dxP(22,7,[{ol:99,r:[72,76,99,71],l:[99,88,96,0],kvs:2},{ol:80,r:[62,51,29,71],l:[82,95,96,0],kvs:2},{ol:98,r:[77,76,82,71],l:[99,98,98,0],kvs:1},{ol:98,dt:1,r:[77,36,41,71],l:[99,98,98,0],kvs:1},{ol:98,dt:-1,r:[77,36,41,71],l:[99,98,98,0],kvs:1},{ol:86,r:[49,99,28,68],l:[98,98,91,0],kvs:2}],
    {pr1:84,pr2:95,pr3:95,pr4:60,pl1:49,pl2:50,pl3:50,pl4:50})],
   ['tubular bell',dxP(5,0,[{ol:95,r:[95,33,71,25],l:[99,0,32,0],kvs:2},{ol:75,fc:3,ff:50,r:[98,12,71,28],l:[99,0,32,0],kvs:3},{ol:95,dt:2,r:[95,33,71,25],l:[99,0,32,0],kvs:2},{ol:78,fc:3,ff:50,dt:2,r:[98,12,71,28],l:[99,0,32,0],kvs:3},{ol:80,fc:1,fm:1,ff:0,r:[95,40,71,25],l:[99,0,32,0]},{ol:62,fc:7,r:[95,50,71,25],l:[99,0,32,0]}])],
   ['drawbar organ',dxP(32,0,[0.5,1,2,3,4,8].map((f,k)=>({ol:[92,94,90,82,78,74][k],fc:f===.5?0:f,r:[99,80,99,82],l:[99,99,99,0]})))],
   ['marimba',dxP(7,0,[{ol:99,r:[99,55,30,55],l:[99,0,0,0],kvs:3,krs:4},{ol:80,fc:4,r:[99,80,40,60],l:[99,0,0,0],kvs:6,krs:4},{ol:90,r:[99,50,30,55],l:[99,0,0,0],kvs:3,krs:4},{ol:70,fc:3,r:[99,80,40,60],l:[99,0,0,0],kvs:5},{ol:60,fc:10,r:[99,85,40,60],l:[99,0,0,0],kvs:5},{ol:0}])],
   ['strings',dxP(2,0,[{ol:99,r:[45,24,20,41],l:[99,85,70,0],kvs:1},{ol:72,r:[75,71,17,49],l:[82,92,62,0],kvs:2},{ol:99,dt:3,r:[45,24,20,41],l:[99,85,70,0],kvs:1},{ol:70,dt:-2,r:[75,71,17,49],l:[82,92,62,0]},{ol:66,fc:2,r:[75,71,17,49],l:[82,92,62,0]},{ol:60,fc:1,r:[75,71,17,49],l:[82,92,62,0]}],{dlr:30,dld:40,dpmd:6,dpms:4})],
   ['clav',dxP(3,6,[{ol:99,r:[99,50,40,80],l:[99,70,0,0],kvs:3},{ol:85,fc:3,r:[99,60,40,80],l:[99,60,0,0],kvs:5},{ol:75,fc:5,r:[99,70,40,80],l:[99,50,0,0],kvs:4},{ol:99,dt:2,r:[99,50,40,80],l:[99,70,0,0],kvs:3},{ol:80,fc:1,r:[99,60,40,80],l:[99,60,0,0],kvs:4},{ol:70,fc:7,r:[99,70,40,80],l:[99,50,0,0]}])],
   ['pitch eg zap',dxP(1,7,[{ol:99,r:[99,60,40,60],l:[99,0,0,0]},{ol:90,r:[99,60,40,60],l:[99,0,0,0]},{ol:0},{ol:0},{ol:0},{ol:0}],{pr1:70,pr2:99,pr3:99,pr4:99,pl1:20,pl2:50,pl3:50,pl4:99})]],
  'DAC 양자화와 모듈레이션 휠 범위는 근사');
 m.scene='dx';})();

/* 이름과 표시: 회로 재현 모델은 실제 기기 이름으로 */
[['tb303','TB–3','tb-303'],['mini','MIN–D','minimoog model d'],['juno','JUN–6','juno-106'],['sh101','SH–1','sh-101'],['ms20','MS–20','ms-20'],['dx7','DX–7','dx7']].forEach(([id,c,n])=>{const m=DED[id];if(m){m.code=c;m.name=n;}});
