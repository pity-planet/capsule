/* ---- YMF262 OPL3 (op3): 레지스터 단위 그대로 (MULT 0–15, TL 0–63, AR/DR/SL/RR 0–15, FB 0–7, WS 0–7) ---- */
(()=>{const OF=['off','on'];const o={con:['connection',0,5,0,'sel',['2op fm','2op am','4op fm-fm','4op am-fm','4op fm-am','4op am-am']],fb:['feedback',0,7,0,'int'],
  dam:['am depth',0,1,0,'sel',['1.0 db','4.8 db']],dvb:['vib depth',0,1,0,'sel',['7 cent','14 cent']],opan:['output',0,2,0,'sel',['l+r','left','right']],arpf:['arp frames',0,8,0,'int'],
  tune:['tune',-24,24,0,'int'],mode:['voice',0,2,0,'sel',['poly','mono','legato']]};
 for(let i=1;i<=4;i++)Object.assign(o,{['m'+i]:['mult '+i,0,15,1,'sel',['.5','1','2','3','4','5','6','7','8','9','10','10','12','12','15','15']],['w'+i]:['wave '+i,0,7,0,'sel',['sine','half sine','abs sine','pulse sine','sine even','abs even','square','log saw']],
  ['tl'+i]:['level '+i,0,63,i===1?24:0,'int'],['ar'+i]:['attack '+i,0,15,15,'int'],['dr'+i]:['decay '+i,0,15,4,'int'],['sl'+i]:['sustain '+i,0,15,2,'int'],['rr'+i]:['release '+i,0,15,6,'int'],
  ['ksl'+i]:['ksl '+i,0,3,0,'sel',['0','3 db/oct','1.5 db/oct','6 db/oct']],['ksr'+i]:['ksr '+i,0,1,0,'sel',OF],['egt'+i]:['eg type '+i,0,1,1,'sel',['percussive','sustain']],['am'+i]:['trem '+i,0,1,0,'sel',OF],['vb'+i]:['vib '+i,0,1,0,'sel',OF]});
 dedSP('op3',o);EK.op3=Object.keys(o).filter(k=>k!=='tune').concat(['gl']);
 const P=(con,fb,ops,g)=>{const r=Object.assign({con,fb},g||{});ops.forEach((q,i)=>{const j=i+1;Object.assign(r,{['m'+j]:q[0],['w'+j]:q[1],['tl'+j]:q[2],['ar'+j]:q[3],['dr'+j]:q[4],['sl'+j]:q[5],['rr'+j]:q[6],['egt'+j]:q[7]??1,['ksl'+j]:q[8]||0,['ksr'+j]:0,['am'+j]:q[9]||0,['vb'+j]:q[10]||0});});return r;};
 const init=P(0,3,[[1,0,24,15,4,2,6,1],[1,0,0,15,4,2,6,1],[1,0,63,15,4,2,6,1],[1,0,0,15,4,2,6,1]]);
 const pages=[['channel',['con','fb','dam','dvb']],...[1,2,3,4].flatMap(i=>[['op'+i,['m'+i,'w'+i,'tl'+i,'ksl'+i]],['op'+i+' env',['ar'+i,'dr'+i,'sl'+i,'rr'+i]],['op'+i+' flags',['egt'+i,'ksr'+i,'am'+i,'vb'+i]]]),['perf',['opan','arpf','gl','mode']]];
 dedModel('opl3','op3',Object.assign({vol:.8},init),pages,
  [['dos piano',P(0,1,[[1,0,25,15,3,6,5,0,1],[1,0,0,15,2,8,5,0,1]])],
   ['adlib bass',P(0,5,[[0,2,18,15,5,5,6,0],[1,0,0,15,4,4,6,1]])],
   ['doom lead',P(0,6,[[2,1,22,14,3,4,6,1],[1,6,4,15,2,3,6,1]],{dvb:1})],
   ['brass',P(0,6,[[1,0,20,9,3,2,6,1,0,0,1],[1,0,0,11,2,2,6,1,0,0,1]],{dvb:1})],
   ['log saw bass',P(0,0,[[1,0,40,15,4,4,6,1],[1,7,2,15,3,6,6,1]])],
   ['4op organ',P(5,2,[[1,0,4,15,0,0,6,1],[2,0,6,15,0,0,6,1],[4,0,10,15,0,0,6,1],[1,0,2,15,0,0,6,1]])],
   ['4op e.piano',P(4,4,[[1,0,28,15,4,8,5,0,1],[1,0,2,15,2,9,5,0,1],[14,0,36,15,6,15,7,0],[1,0,4,15,2,9,5,0,1]])],
   ['4op bell',P(2,0,[[7,0,30,15,3,10,4,0],[3,0,28,15,3,10,4,0],[1,0,26,15,3,10,4,0],[1,0,0,15,2,12,4,0]])],
   ['tremolo flute',P(0,2,[[1,0,40,8,2,2,6,1,0,1,1],[1,0,0,8,2,2,6,1,0,1,1]],{dam:1,dvb:1})],
   ['arp chip',P(0,4,[[1,6,30,15,3,3,6,1],[1,1,0,15,2,3,6,1]],{arpf:1})]],
  '리듬 모드와 노트 셀렉트는 없다. 4오퍼레이터 연결에서 남는 2오퍼레이터 채널은 쓰지 않는다');
 const m=DED.opl3;if(m){m.code='OPL3';m.name='yamaha ymf262 opl3';m.xy=['tl1','fb'];}})();
