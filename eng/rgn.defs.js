/* ---- 전남광주 27 지역 악기 (rgn) ---- 엔진은 eng/rgn.js, 장면은 regions.js
   광주 5개 구(동구, 서구, 남구, 북구, 광산구)와 전남 22개 시·군. 지역마다 핵심 합성 방식이 다르고(eng/rgn.js 머리말),
   노브 이름표는 그 방식의 이름이다. 노브마다 장면의 요소 하나가 함께 움직인다(regions.js 지역마다 표).
   역할(role): pad, lead, pluck, keys, bass, fx. 모델 목록에서 지역 이름 뒤에 역할이 붙어 역할로 찾아볼 수 있다.
   예전 모델 id는 그대로 두고(프로젝트가 참조), 광주 하나였던 'gwangju'는 동구로 연결한다. */
(()=>{
 /* 모델 목록이 이름 뒤 설명을 split(' · ')[1]로 읽는다. 지역 이름 뒤에 역할이 오도록 */
 class RgName extends String{constructor(s,r){super(s);this.role=r;}split(s,l){return s===' · '?[String(this),this.role||'']:String.prototype.split.call(String(this),s,l);}}
 const Q=(l,d)=>[l,0,1,d];
 /* [id, 이름, 역할, [쪽 이름, [[키, 이름표, 기본값]×4]]×2, [r 이름표, r 기본, spc 이름표, spc 기본, wid 이름표, vol 이름표], 추가 기본값, 프리셋] */
 const T=[
 ['gj_dong','Dong-gu','pad',['light',[['q1','color',.35],['q2','morph',.35],['q3','lines',.25],['q4','sparkle',.2]]],['prism',[['q5','prism',.5],['q6','stretch',.15],['q7','blur',.3],['q8','dawn',.4]]],['release',2.2,'plaza',.55,'spread','lanterns'],{},
  [['warm dawn',{q1:.15,q8:.8,q2:.2}],['balmer lines',{q3:.85,q1:.5,q4:.4}],['cold glass',{q1:.85,q6:.5,q7:.5,q5:.8}]]],
 ['gj_seo','Seo-gu','pad',['grains',[['q1','density',.55],['q2','size',.5],['q3','glass',.45],['q4','spray',.35]]],['prism',[['q5','prism',.45],['q6','drift',.15],['q7','scatter',.3],['q8','freeze',0]]],['release',1.6,'skyline',.5,'spread','night glow'],{},
  [['glass rain',{q1:.75,q2:.2,q3:.8,q4:.6}],['frozen tower',{q8:.9,q1:.45,q7:.6}],['soft cloud',{q2:.85,q3:.15,q1:.6,q7:.15}]]],
 ['gj_nam','Nam-gu','keys',['record',[['q1','table',.2],['q2','wow',.3],['q3','bits',.2],['q4','crackle',.3]]],['prism',[['q5','prism',.3],['q6','flutter',.25],['q7','fade',.45],['q8','horn',.5]]],['release',.4,'alley',.45,'spread','street lamps'],{},
  [['music box',{q1:0,q7:.1,q8:.3,q4:.15}],['old singer',{q1:.6,q7:.2,q8:.8,q2:.45}],['broken tape',{q2:.8,q6:.7,q3:.6,q4:.6}]]],
 ['gj_buk','Buk-gu','pluck',['complex osc',[['q1','strike',.8],['q2','fold',.35],['q3','index',.35],['q4','sustain',0]]],['prism',[['q5','prism',.4],['q6','ratio',.3],['q7','decay',.4],['q8','symmetry',.5]]],['release',.4,'hall',.45,'spread','spotlights'],{},
  [['bongo',{q7:.2,q2:.2,q3:.5}],['folded bell',{q2:.8,q6:.6,q7:.6,q8:.7}],['held gate',{q4:.6,q7:.5,q2:.5}]]],
 ['gj_gwangsan','Gwangsan-gu','fx',['pass-by',[['q1','speed',.5],['q2','distance',.15],['q3','air',.35],['q4','jet',.3]]],['prism',[['q5','prism',.3],['q6','horn',.5],['q7','cycle',.3],['q8','two-tone',.35]]],['release',.6,'platform',.45,'spread','signal lights'],{},
  [['ktx riser',{q1:.8,q7:.3,q2:.1}],['jet over',{q4:.8,q6:.2,q2:.5,q1:.6}],['two-tone horn',{q8:.8,q1:.35}]]],
 ['mokpo','Mokpo','lead',['reeds',[['q1','buoy bell',.15],['q2','musette',.45],['q3','brightness',.5],['q4','bellows shake',.15]]],['bellows',[['q5','attack',.2],['q6','pressure',.55],['q7','air',.1],['q8','bass reed',.2]]],['release',.3,'harbor air',.4,'spread','lighthouse'],{},
  [['dry reed',{q1:0,q2:0,q4:0,q8:0}],['musette waltz',{q2:.85,q4:.35}],['buoy bell',{q1:.8,q2:.3,q5:.5}],['bandoneon',{q2:.15,q8:.7,q3:.35}]]],
 ['yeosu','Yeosu','keys',['pan',[['q1','mallet',.5],['q2','shimmer',.45],['q3','interval',.45],['q4','swell',.35]]],['night sea',[['q5','sparkle',.5],['q6','beat',.35],['q7','overtones',.45],['q8','tide',.3]]],['release',.8,'night air',.5,'spread','moon'],{},
  [['dry pan',{q2:0,q4:.1}],['octave sea',{q2:.75,q3:.5,q4:.6}],['fifth glow',{q2:.6,q3:.05,q8:.6,q5:.7}]]],
 ['suncheon','Suncheon','lead',['syrinx',[['q1','pressure',.55],['q2','chirp',.35],['q3','breath',.2],['q4','trill',0]]],['song',[['q5','vibrato',.3],['q6','syrinx',.2],['q7','song',.15],['q8','duet',0]]],['release',.25,'wetland',.4,'spread','sun'],{},
  [['pure whistle',{q6:0,q7:0,q3:.1}],['warbler',{q7:.8,q4:.4,q2:.6}],['crane duet',{q6:.8,q8:.6,q1:.8,q5:.2}]]],
 ['naju','Naju','bass',['hum',[['q1','corona',.25],['q2','line',.3],['q3','insulator',.1],['q4','sway',.15]]],['grid',[['q5','load',.45],['q6','harmonics',.35],['q7','phases',.25],['q8','sub',.5]]],['release',.15,'plain',.35,'spread','pear flowers'],{},
  [['clean hum',{q1:0,q5:.15,q8:.8,q6:.1}],['corona buzz',{q1:.8,q5:.8,q6:.7}],['singing line',{q2:.8,q3:.4,q7:.6}]]],
 ['gwangyang','Gwangyang','bass',['furnace',[['q1','heat',.4],['q2','pour',.55],['q3','ratio',.3],['q4','tone',.45]]],['press',[['q5','grit',.45],['gl','glide',.08],['q7','press',.35],['q8','beam',.4]]],['release',.15,'mill hall',.4,'spread','molten glow'],{mode:2},
  [['clean steel',{q1:.1,q5:.1,q7:.2}],['molten',{q1:.75,q2:.7,q5:.6}],['stamping plate',{q3:.55,q7:.85,q8:.7}]]],
 ['damyang','Damyang','pluck',['grove',[['q1','mallet',.5],['q2','ring',.45],['q3','hollow',.55],['q4','knock',.3]]],['forest',[['q5','brightness',.5],['q6','twin stalks',.2],['q7','roll',0],['q8','big tube',.2]]],['release',.5,'forest air',.45,'spread','fireflies'],{},
  [['dry bamboo',{q2:.2,q3:.3,q4:.6}],['deep tubes',{q3:.9,q8:.6,q2:.7}],['bamboo roll',{q7:.5,q1:.3}]]],
 ['gokseong','Gokseong','fx',['whistle',[['q1','pressure',.5],['q2','brass',.45],['q3','steam',.3],['q4','chug',.6]]],['train',[['q5','departure',.4],['q6','puff',.5],['q7','chime',.6],['q8','valve',.3]]],['release',.4,'valley',.5,'spread','headlight'],{},
  [['leaving station',{q5:.9,q4:.8,q7:.4}],['chime whistle',{q4:0,q7:.85,q8:.6}],['steady run',{q5:0,q4:.75,q3:.5}]]],
 ['gurye','Gurye','pad',['bell',[['q1','strike',.5],['q2','drone',.6],['q3','hum',.5],['q4','thud',.2]]],['eaves',[['q5','shimmer',.4],['q6','beat',.4],['q7','partials',.3],['q8','wind bells',.1]]],['release',3,'mountain air',.6,'spread','lanterns'],{},
  [['dawn bell',{q1:.8,q2:.4,q3:.7}],['endless drone',{q1:.2,q2:.9,q5:.6}],['temple wind',{q8:.6,q6:.7}]]],
 ['goheung','Goheung','lead',['rocket',[['q1','launch',.5],['q2','vibrato',.35],['q3','tone',.3],['q4','bubbles',.35]]],['orbit',[['q5','blip',.3],['q6','boing',.45],['q7','glide',.35],['q8','landing',.35]]],['release',.25,'sky',.45,'spread','beacon'],{mode:2},
  [['toy rocket',{q1:.8,q6:.8,q4:.6,q8:.7}],['space theremin',{q1:.15,q6:.1,q2:.6,q7:.7,q4:.1}],['bubble jet',{q4:.9,q3:.6,q5:.7}]]],
 ['boseong','Boseong','keys',['tea',[['q1','dcw',.5],['q2','window',.3],['q3','decay',.35],['q4','breath',.2]]],['cups',[['q5','detune',.3],['q6','drift',.2],['q7','octave',.15],['q8','sustain',.3]]],['release',.5,'valley',.4,'spread','sky'],{},
  [['saw resonance',{q2:0,q1:.6}],['trapezoid keys',{q2:1,q1:.4,q3:.6}],['tea steam',{q4:.6,q6:.5,q8:.6,q3:.8}]]],
 ['hwasun','Hwasun','bass',['stone',[['q1','knock',.5],['q2','drone',.65],['q3','sub',.45],['q4','grit',.3]]],['field',[['q5','tone',.4],['q6','flicker',.1],['q7','echo',0],['q8','drop',.4]]],['release',.2,'field air',.3,'spread','sun'],{},
  [['pure sub',{q4:0,q1:.2,q5:.25}],['boulder',{q1:.9,q8:.8,q4:.5}],['stone row',{q7:.7,q2:.3,q1:.8}]]],
 ['jangheung','Jangheung','pad',['compass',[['q1','heading',.2],['q2','swing',.75],['q3','settle',.6],['q4','spin',.1]]],['sea',[['q5','tone',.5],['q6','twin',.35],['q7','jitter',.1],['q8','center',.1]]],['release',1.5,'sea air',.45,'spread','sky'],{},
  [['north star',{q1:0,q2:.2,q4:0}],['spinning needle',{q4:.6,q6:.7}],['sunset west',{q1:.75,q2:.8,q3:.8}]]],
 ['gangjin','Gangjin','keys',['bowl',[['q1','mallet',.4],['q2','ring',.55],['q3','thickness',.4],['q4','crackle',.2]]],['inlay',[['q5','glaze',.4],['q6','beat',.4],['q7','rub',0],['q8','octave bowl',.15]]],['release',2.5,'kiln room',.5,'spread','fire'],{},
  [['struck bowl',{q7:0,q1:.6}],['singing bowl',{q7:.7,q1:.15,q2:.9}],['thick celadon',{q3:.8,q6:.6}]]],
 ['haenam','Haenam','fx',['wind',[['q1','waves',.5],['q2','resonance',.5],['q3','harmonics',.45],['q4','spray',.3]]],['tide',[['q5','tide',.4],['q6','pebbles',.3],['q7','gusts',.4],['q8','beam',.2]]],['release',1.5,'sea cave',.5,'spread','beacon'],{},
  [['whistling cape',{q2:.9,q1:.2,q8:.5}],['storm surf',{q1:.9,q4:.7,q7:.8,q2:.2}],['calm tide',{q1:.6,q5:.1,q7:.1,q6:.6}]]],
 ['yeongam','Yeongam','pluck',['string',[['q1','pluck',.55],['q2','sustain',.45],['q3','echo',.3],['q4','echo time',.35]]],['ornament',[['q5','vibrato',.2],['q6','pick noise',.2],['q7','bend',0],['q8','interval',.4]]],['release',.6,'valley',.45,'spread','lanterns'],{},
  [['plain string',{q3:0,q5:0}],['mountain echo',{q3:.7,q8:.1,q4:.7}],['nonghyeon',{q5:.7,q7:.3,q3:.2}]]],
 ['muan','Muan','pluck',['drops',[['q1','drop height',.5],['q2','depth',.35],['q3','rain',.1],['q4','chirp',.4]]],['lotus',[['q5','splash',.2],['q6','lily pad',.3],['q7','scatter',.2],['q8','echo',.25]]],['release',.6,'pond air',.55,'spread','lotus glow'],{},
  [['single drops',{q3:0,q8:0}],['rain shower',{q3:.8,q5:.4,q7:.5}],['deep pond',{q2:.9,q1:.3,q8:.6}]]],
 ['hampyeong','Hampyeong','pluck',['wings',[['q1','arp',.45],['q2','shimmer',.5],['q3','sparkle',.3],['q4','dew',.35]]],['flight',[['q5','wingbeat',.4],['q6','flap depth',.6],['q7','flight',.4],['q8','nectar',.5]]],['release',.6,'spring air',.5,'spread','sun'],{},
  [['flutter',{q1:0,q5:.8,q6:.9}],['canola arp',{q1:.9,q4:.5,q5:.55}],['dewdrops',{q4:.8,q3:.7,q8:.2}]]],
 ['yeonggwang','Yeonggwang','lead',['voice',[['q1','voice',.55],['q2','overtone',.45],['q3','focus',.6],['q4','melody',0]]],['throat',[['q5','vowel',.4],['q6','sweep',.3],['q7','growl',0],['q8','breath',.1]]],['release',.35,'temple air',.4,'spread','sun'],{},
  [['sygyt whistle',{q3:.9,q2:.6,q1:.7}],['overtone song',{q4:.9,q6:.35}],['kargyraa',{q7:.8,q2:.15,q3:.4,q5:.7}]]],
 ['jangseong','Jangseong','pad',['leaves',[['q1','leaves',.45],['q2','pad',.6],['q3','drift',.4],['q4','gusts',.35]]],['temple',[['q5','crunch',.4],['q6','ring',.5],['q7','air',.2],['q8','reflection',.2]]],['release',1.8,'lake air',.45,'spread','lanterns'],{},
  [['dry leaves',{q2:.15,q1:.7,q5:.7}],['singing maples',{q2:.9,q6:.9,q1:.35}],['autumn storm',{q4:.9,q7:.6,q1:.8}]]],
 ['wando','Wando','fx',['sonar',[['q1','ping',.3],['q2','depth',.45],['q3','ring mod',.25],['q4','chirp',.2]]],['fleet',[['q5','echo',.45],['q6','distance',.4],['q7','bubbles',.2],['q8','fleet',0]]],['release',.8,'open sea',.5,'spread','beacon fire'],{},
  [['clean ping',{q3:0,q4:0,q5:.3}],['deep search',{q2:.85,q5:.75,q6:.8,q4:.6}],['fleet call',{q8:.8,q3:.5}]]],
 ['jindo','Jindo','pad',['ink',[['q1','spread',.7],['q2','bloom',.45],['q3','diffusion',.6],['q4','ink',.45]]],['water',[['q5','water',.5],['q6','swirl',.25],['q7','paper',.1],['q8','drop',.2]]],['release',2.2,'pond air',.5,'spread','lanterns'],{},
  [['slow bloom',{q2:.9,q3:.8}],['dark ink',{q4:.8,q5:.25,q6:.5}],['clear water',{q4:.2,q5:.85,q3:.4,q8:.6}]]],
 ['sinan','Sinan','lead',['swarm',[['q1','swarm',.35],['q2','warmth',.5],['q3','salt',.3],['q4','drift',.4]]],['1004',[['q5','clusters',.5],['q6','octaves',.2],['q7','crystal',.15],['q8','breathe',.2]]],['release',.9,'sea air',.5,'spread','sky'],{},
  [['tight swarm',{q1:.1,q4:.2,q3:.1}],['salt flats',{q3:.8,q7:.6,q1:.5}],['angel choir',{q5:.9,q6:.6,q8:.6,q2:.3}]]]];
 const cat='전남광주';const gi=M.findIndex(x=>x.id==='gwangju');const neu=[];
 T.forEach(([id,name,role,pa,pb,sp,ext,pres])=>{const e='rg_'+id;const o={};
  [...pa[1],...pb[1]].forEach(([k,l,d])=>{o[k]=k==='gl'?[l,0,1.5,d,'pow']:Q(l,d);});
  o.r=[sp[0],.05,10,sp[1],'exp'];o.spc=[sp[2],0,1,sp[3]];o.wid=[sp[4],0,1,.5];o.vol=[sp[5],0,1.5,.8];dedSP(e,o);
  EK[e]=['q1','q2','q3','q4','q5','q6','q7','q8','r','spc','wid','a','d','s','mode','gl'];
  const def=Object.assign({},...[...pa[1],...pb[1]].map(([k,,d])=>({[k]:d})),{r:sp[1],spc:sp[3],wid:.5,vol:.8},ext);
  const pages=[[pa[0],pa[1].map(x=>x[0])],[pb[0],pb[1].map(x=>x[0])],['space',['r','spc','wid','vol']]];
  let m=MODEL[id];if(!m){m=mm(id,name,name,cat,e,def,pages);M.pop();neu.push(m);MODEL[id]=m;}
  Object.assign(m,{code:name,name:new RgName(name,role),role,cat,e,def,pages,scene:'rg_'+id,xy:[pa[1][0][0],pa[1][1][0]],region:1,vec:id.startsWith('gj_')?1:0,alias:null,fx:undefined,midi:undefined,lsync:undefined});m.pre=[];pre(m,pres);});
 /* 광주 하나였던 자리에 5개 구를 넣고, 예전 id 'gwangju'는 동구로 연결(예전 프로젝트가 열리도록) */
 const old=M[gi];M.splice(gi,1,...neu);if(old&&old.id==='gwangju')MODEL.gwangju=MODEL.gj_dong;
})();
