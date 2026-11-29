/* ---- Sequential Prophet-5 Rev 3 (p5) ---- 패널 단위: 노브 0–10, FREQUENCY는 반음, 스위치 off/on */
(()=>{const OF=['off','on'];
 dedSP('p5',{afr:['osc a freq',-24,24,0,'int'],asw:['osc a saw',0,1,1,'sel',OF],asq:['osc a pulse',0,1,0,'sel',OF],apw:K10('osc a pw',5),sync:['sync',0,1,0,'sel',OF],
  bfr:['osc b freq',-24,24,0,'int'],bfi:K10('osc b fine',0),bsw:['osc b saw',0,1,1,'sel',OF],btr:['osc b tri',0,1,0,'sel',OF],bsq:['osc b pulse',0,1,0,'sel',OF],bpw:K10('osc b pw',5),
  blo:['lo freq',0,1,0,'sel',OF],bkb:['osc b kbd',0,1,1,'sel',OF],
  ma:K10('mixer osc a',10),mb:K10('mixer osc b',0),mn:K10('mixer noise',0),
  cut:K10('cutoff',5),res:K10('resonance',0),fenv:K10('env amount',5),kbd:['keyboard',0,2,0,'sel',['off','half','full']],
  fa:K10('filter attack',0),fd:K10('filter decay',5),fs:K10('filter sustain',5),fr:K10('filter release',5),
  aa:K10('amp attack',0),ad:K10('amp decay',5),as:K10('amp sustain',10),ar:K10('amp release',5),
  pmf:K10('pm filt env',0),pmo:K10('pm osc b',0),pda:['pm freq a',0,1,0,'sel',OF],ppw:['pm pw a',0,1,0,'sel',OF],pfl:['pm filter',0,1,0,'sel',OF],
  lfr:K10('lfo freq',5),lsw:['lfo saw',0,1,0,'sel',OF],ltr:['lfo tri',0,1,1,'sel',OF],lsq:['lfo square',0,1,0,'sel',OF],lia:K10('lfo init amt',0),
  wmx:K10('source mix',0),wfa:['wm freq a',0,1,0,'sel',OF],wfb:['wm freq b',0,1,0,'sel',OF],wpa:['wm pw a',0,1,0,'sel',OF],wpb:['wm pw b',0,1,0,'sel',OF],wfl:['wm filter',0,1,0,'sel',OF],
  gl:K10('glide',0),uni:['unison',0,1,0,'sel',OF],rel:['release',0,1,1,'sel',OF],tol:K10('voice tolerance',3),tune:['master tune',-1,1,0]});
 EK.p5=['afr','asw','asq','apw','sync','bfr','bfi','bsw','btr','bsq','bpw','blo','bkb','ma','mb','mn','cut','res','fenv','kbd','fa','fd','fs','fr','aa','ad','as','ar',
  'pmf','pmo','pda','ppw','pfl','lfr','lsw','ltr','lsq','lia','wmx','wfa','wfb','wpa','wpb','wfl','gl','uni','rel','tol'];
 const I={afr:0,asw:1,asq:0,apw:5,bfr:0,bfi:1.5,bsw:1,mb:8,ma:10,cut:5,res:1,fenv:4,kbd:1,fa:0,fd:5,fs:5,fr:5,aa:0,ad:5,as:10,ar:4,ltr:1,lfr:5,tol:3,rel:1,vol:.8};
 const m=dedModel('prophet','p5',I,
  [['osc a',['afr','asw','asq','apw']],['osc b',['bfr','bfi','bsw','btr']],['osc b 2',['bsq','bpw','blo','bkb']],['mixer',['ma','mb','mn','sync']],
   ['filter',['cut','res','fenv','kbd']],['filter env',['fa','fd','fs','fr']],['amp env',['aa','ad','as','ar']],['poly-mod',['pmf','pmo','pda','ppw']],
   ['lfo',['lfr','ltr','lsw','lsq']],['wheel-mod',['lia','wmx','wfa','wfb']],['wheel-mod 2',['wpa','wpb','wfl','pfl']],['perf',['gl','uni','rel','tol']],['out',['vol','tune',null,null]]],
  [['sync sweep',{sync:1,afr:12,pmf:5,pda:1,ma:10,mb:0,cut:7,res:1,fenv:2,fd:6,fs:0,ad:7,as:8}],
   ['poly brass',{afr:0,bfr:0,bfi:2,asw:1,bsw:1,mb:9,cut:3,res:1,fenv:5,fa:2.5,fd:5,fs:6,aa:1.5,ad:5,as:9,ar:4}],
   ['fm bell',{asw:0,asq:1,apw:5,bfr:19,bsw:0,btr:1,mb:0,pmo:5,pda:1,cut:8,fenv:0,aa:0,ad:6.5,as:0,ar:6.5,kbd:2}],
   ['pwm strings',{asw:0,asq:1,apw:3.5,bsq:1,bsw:0,bpw:3.5,bfi:2,mb:9,cut:5.5,res:0,fenv:1,aa:4,ar:6,lfr:3,lia:3,wpa:1,wpb:1}],
   ['unison bass',{uni:1,afr:-12,bfr:-12,bfi:1,asq:1,mb:10,cut:3,res:3,fenv:5,fd:4,fs:2,ad:4,as:7,ar:2,gl:2,tol:5}],
   ['clav pluck',{asw:0,asq:1,apw:2,mb:0,cut:3.5,res:3,fenv:6,fd:3.5,fs:0,ad:4,as:0,ar:3,kbd:2}],
   ['filter env pm',{pmf:4,pfl:1,cut:4,res:6,fenv:3,fd:5,fs:2,mb:6}],
   ['lo freq b wobble',{blo:1,bfr:12,bkb:0,btr:1,bsw:0,mb:0,pmo:3,pfl:1,cut:4.5,res:6,fenv:2}],
   ['self-osc whistle',{ma:0,mb:0,res:10,kbd:2,cut:6,fenv:0,as:10}],
   ['noise wind',{ma:0,mb:0,mn:10,cut:5,res:7,wmx:0,lfr:1.5,lia:5,wfl:1,aa:4,ar:5}]],
  '노브 눈금과 실제 값(컷오프, 엔벨로프 시간, LFO 범위, 폴리모드 깊이), LO FREQ 배율, 보이스 허용 오차 크기는 근사');
 m.code='P–5';m.name='prophet-5';
 PANEL.prophet.sec=[['poly-mod',[['k','pmf','filt env'],['k','pmo','osc b'],['w','pda','freq a'],['w','ppw','pw a'],['w','pfl','filter']]],
  ['lfo',[['k','lfr','freq'],['w','lsw','saw'],['w','ltr','tri'],['w','lsq','sq']]],['wheel-mod',[['k','lia','amt'],['k','wmx','mix'],['w','wfa','fa'],['w','wfb','fb'],['w','wpa','pa'],['w','wpb','pb'],['w','wfl','flt']]],
  ['osc a',[['k','afr','freq'],['w','asw','saw'],['w','asq','sq'],['k','apw','pw'],['w','sync','sync']]],
  ['osc b',[['k','bfr','freq'],['k','bfi','fine'],['w','bsw','saw'],['w','btr','tri'],['w','bsq','sq'],['k','bpw','pw'],['w','blo','lo'],['w','bkb','kbd']]],
  ['mixer',[['k','ma','a'],['k','mb','b'],['k','mn','nz']]],['filter',[['k','cut','cutoff'],['k','res','res'],['k','fenv','env'],['w','kbd','kbd']]],
  ['filter env',[['k','fa','a'],['k','fd','d'],['k','fs','s'],['k','fr','r']]],['amp env',[['k','aa','a'],['k','ad','d'],['k','as','s'],['k','ar','r']]],
  ['',[['k','gl','glide'],['w','uni','unison'],['w','rel','release'],['k','vol','vol']]]];})();
