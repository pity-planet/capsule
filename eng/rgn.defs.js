/* ---- 전남광주 27 지역 악기 (rgn) ---- 엔진은 eng/rgn.js, 장면은 regions.js
   광주 5개 구(동구, 서구, 남구, 북구, 광산구)와 전남 22개 시·군. 노브 이름은 그 노브가 움직이는 장면 요소 이름이다.
   예전 모델 id 22개는 그대로 두고(프로젝트가 참조), 광주 하나였던 'gwangju'는 동구로 연결한다. */
(()=>{
 /* 모델 목록이 이름 뒤 설명을 split(' · ')[1]로 읽는다. 지역 이름만 보이도록 뒤 칸을 비운 문자열 */
 class RgName extends String{split(s,l){return s===' · '?[String(this),'']:String.prototype.split.call(String(this),s,l);}}
 const Q=(l,d)=>[l,0,1,d];
 /* [id, 이름, [쪽 이름, [[키, 이름표, 기본값]×4]]×2, [r 이름표, r 기본, spc 이름표, spc 기본, wid 이름표, vol 이름표], 추가 기본값, 프리셋] */
 const T=[
 ['gj_dong','Dong-gu',['fountain',[['q1','fountain',.55],['q2','clock tower',.3],['q3','skylight',.5],['q4','drops',.2]]],['prism',[['q5','prism',.45],['q6','ripples',.35],['q7','mist',.25],['q8','dawn',.35]]],['afterglow',1.6,'plaza',.55,'spread','lanterns'],{},
  [['still water',{q1:.4,q6:.1,q7:.1,q8:.6}],['bright jets',{q1:.85,q3:.8,q4:.5,q8:.1}],['deep prism',{q5:.9,q6:.6}]]],
 ['gj_seo','Seo-gu',['towers',[['q1','office lights',.5],['q2','antenna',.5],['q3','glass facade',.55],['q4','crane',.25]]],['prism',[['q5','prism',.4],['q6','traffic',.3],['q7','rain',.15],['q8','convention roof',.5]]],['afterglow',1.2,'skyline',.5,'spread','night glow'],{},
  [['soft rods',{q1:.3,q3:.3,q8:.7}],['bright cone',{q1:.75,q3:.9,q6:.55}],['rain on glass',{q7:.6,q5:.6}]]],
 ['gj_nam','Nam-gu',['clocks',[['q1','clock hammers',.5],['q2','clock hands',.45],['q3','clocks',.35],['q4','tin cans',.2]]],['prism',[['q5','prism',.35],['q6','chime glints',.35],['q7','pendulums',.25],['q8','brass',.5]]],['afterglow',2.5,'alley',.5,'spread','street lamps'],{},
  [['old wall clock',{q1:.35,q2:.7,q3:.2,q7:.5}],['junk chimes',{q3:.8,q4:.6,q8:.8}],['prism bells',{q5:.85,q6:.6}]]],
 ['gj_buk','Buk-gu',['gallery',[['q1','mallets',.45],['q2','ridge',.5],['q3','fan depth',.45],['q4','bow',0]]],['prism',[['q5','prism',.4],['q6','fan speed',.35],['q7','pedal',.6],['q8','pipes',.55]]],['afterglow',.4,'hall',.5,'spread','spotlights'],{},
  [['dry vibes',{q3:0,q6:0,q7:0}],['motor on',{q3:.7,q6:.6}],['bowed gallery',{q4:.8,q1:.2,q5:.7}]]],
 ['gj_gwangsan','Gwangsan-gu',['station',[['q1','ktx',.5],['q2','runway',.4],['q3','wind',.3],['q4','plane',.2]]],['prism',[['q5','prism',.4],['q6','bottles',.5],['q7','flags',.2],['q8','twin bottle',0]]],['afterglow',.5,'platform',.5,'spread','signal lights'],{},
  [['soft breath',{q1:.3,q3:.5,q6:.7}],['bright bottle',{q1:.8,q2:.8,q8:.4}],['airy prism',{q3:.7,q5:.8,q4:.4}]]],
 ['mokpo','Mokpo',['harbor',[['q1','buoy',.25],['q2','boats',.45],['q3','bridge lights',.5],['q4','waves',.25]]],['bridge',[['q5','sunrise',.2],['q6','cable car',.55],['q7','sea fog',.1],['q8','yudalsan',.2]]],['afterglow',.35,'harbor air',.45,'spread','lighthouse'],{},
  [['dry reed',{q1:0,q2:0,q4:0,q8:0}],['musette waltz',{q2:.85,q4:.35}],['buoy bell',{q1:.8,q2:.3,q5:.5}],['bandoneon',{q2:.15,q8:.7,q3:.35}]]],
 ['yeosu','Yeosu',['night sea',[['q1','fireworks',.5],['q2','reflections',.5],['q3','dolsan bridge',.5],['q4','buoys',.2]]],['harbor',[['q5','stars',.5],['q6','ripples',.35],['q7','odongdo',.3],['q8','big-o',.15]]],['afterglow',.8,'night air',.55,'spread','moon'],{},
  [['soft mallets',{q1:.25,q5:.3,q8:.3}],['tenor pan',{q1:.6,q3:.7,q6:.5}],['shimmer sea',{q8:.6,q7:.6,q2:.8}]]],
 ['suncheon','Suncheon',['bay',[['q1','reeds',.55],['q2','sunset',.45],['q3','rustle',.3],['q4','cranes',.35]]],['wetland',[['q5','tide',.2],['q6','reed plumes',.2],['q7','boat',.45],['q8','flock',0]]],['afterglow',.25,'wetland',.4,'spread','sun'],{},
  [['soft piri',{q1:.35,q2:.3,q4:.25}],['festival piri',{q1:.8,q2:.7,q6:.4,q7:.6}],['two piri',{q8:.7,q4:.5}]]],
 ['naju','Naju',['wind',[['q1','wind',.35],['q2','power lines',.5],['q3','insulators',.5],['q4','gusts',.4]]],['orchard',[['q5','dusk',.3],['q6','pear trees',.3],['q7','cables',.5],['q8','tower hum',.3]]],['afterglow',1.2,'plain',.6,'spread','pear blossoms'],{},
  [['low hum',{q1:.1,q8:.7}],['high whistle',{q1:.8,q3:.7}],['storm',{q4:.9,q1:.6,q7:.8}]]],
 ['gwangyang','Gwangyang',['steelworks',[['q1','furnace',.5],['q2','ladle',.2],['q3','steel plates',.3],['q4','plum blossoms',.4]]],['bridge',[['q5','smoke',.25],['gl','crane',.12],['q7','sparks',.15],['q8','yi sun-sin bridge',.4]]],['afterglow',.6,'mill hall',.6,'spread','molten glow'],{mode:2},
  [['pure saw',{q2:0,q3:0,q7:.05,q4:.3}],['singing saw',{q4:.7,gl:.3}],['bent steel',{q2:.7,q3:.6,q8:.8}]]],
 ['damyang','Damyang',['grove',[['q1','strikes',.5],['q2','grove',.45],['q3','hollow',.55],['q4','knock',.3]]],['forest',[['q5','sunbeams',.5],['q6','twin stalks',.2],['q7','rain',0],['q8','metasequoia',.2]]],['afterglow',.5,'forest air',.45,'spread','fireflies'],{},
  [['dry bamboo',{q2:.2,q3:.3,q4:.6}],['deep tubes',{q3:.9,q8:.6,q2:.7}],['bamboo roll',{q7:.5,q1:.3}]]],
 ['gokseong','Gokseong',['train',[['q1','boiler',.5],['q2','brass',.45],['q3','steam',.35],['q4','tracks',.25]]],['station',[['q5','signal',.15],['q6','whistle puff',.5],['q7','chime',.0],['q8','valve',.35]]],['afterglow',.3,'valley',.55,'spread','headlight'],{},
  [['single pipe',{q7:0,q3:.2}],['chime whistle',{q7:.8,q8:.6}],['steam organ',{q2:.8,q3:.15,q6:.2}]]],
 ['gurye','Gurye',['temple',[['q1','striker log',.5],['q2','jirisan',.5],['q3','bell size',.5],['q4','thud',.3]]],['eaves',[['q5','moonlight',.4],['q6','beat',.4],['q7','strike point',.3],['q8','wind bells',.15]]],['afterglow',6,'mountain air',.6,'spread','lanterns'],{},
  [['dawn bell',{q1:.7,q2:.8,q3:.7}],['small bell',{q1:.2,q2:.3,q5:.7,q7:.7}],['temple wind',{q8:.6,q6:.7}]]],
 ['goheung','Goheung',['launch',[['q1','rocket',.5],['q2','orbit',.45],['q3','coils',.5],['q4','stars',.5]]],['pad',[['q5','ignition',.3],['q6','launch pad',.4],['q7','satellites',.2],['q8','rumble',.2]]],['afterglow',1.5,'sky',.55,'spread','beacon'],{},
  [['laser',{q3:.9,q4:.8,q6:.1}],['thunder',{q3:.4,q4:.2,q6:.8,q8:.7}],['twin springs',{q7:.8}]]],
 ['boseong','Boseong',['tea fields',[['q1','sunlight',.5],['q2','terraces',.45],['q3','tea level',.25],['q4','steam',.2]]],['cups',[['q5','glaze',.5],['q6','ripples',.3],['q7','cups',.2],['q8','mist',.2]]],['afterglow',.6,'valley',.4,'spread','sky'],{},
  [['empty cups',{q3:0,q1:.7}],['full cups',{q3:.75,q2:.3}],['tea house',{q7:.6,q4:.5,q8:.4}]]],
 ['hwasun','Hwasun',['dolmens',[['q1','capstone',.5],['q2','shadows',.45],['q3','earth',.3],['q4','dust',.3]]],['field',[['q5','sunset',.4],['q6','fireflies',.2],['q7','dolmens',.2],['q8','hill',.2]]],['afterglow',.6,'field air',.4,'spread','sun'],{},
  [['ringing stone',{q1:.7,q2:.8,q4:.1}],['heavy rock',{q3:.8,q8:.7,q5:.1}],['stone row',{q7:.7,q6:.5}]]],
 ['jangheung','Jangheung',['compass',[['q1','needle',.6],['q2','beam',.45],['q3','tower',.4],['q4','ticks',.3]]],['sea',[['q5','sun',.4],['q6','twin needle',.2],['q7','spring',.15],['q8','anchor',0]]],['afterglow',.6,'sea air',.35,'spread','sky'],{},
  [['tiny box',{q3:.8,q2:.3}],['twin comb',{q6:.7,q2:.6}],['winding down',{q7:.7,q8:1}]]],
 ['gangjin','Gangjin',['vase',[['q1','kiln sparks',.4],['q2','glow',.55],['q3','vase',.4],['q4','crackle',.2]]],['inlay',[['q5','glaze',.4],['q6','cranes',.4],['q7','clouds',0],['q8','kiln',.15]]],['afterglow',2.5,'kiln room',.5,'spread','fire'],{},
  [['struck bowl',{q7:0,q1:.6}],['singing bowl',{q7:.7,q1:.15,q2:.9}],['thick celadon',{q3:.8,q6:.6}]]],
 ['haenam','Haenam',['cape',[['q1','waves',.55],['q2','horizon',.45],['q3','tower',.35],['q4','rocks',.4]]],['tide',[['q5','tide',.25],['q6','pebbles',.25],['q7','sunset',.15],['q8','lighthouse',.2]]],['afterglow',.8,'sea cave',.45,'spread','beacon'],{},
  [['soft stick',{q1:.3,q4:.2,q6:.1}],['sanjo strike',{q1:.8,q4:.7,q5:.4,q7:.3}],['drone strings',{q8:.7,q2:.7}]]],
 ['yeongam','Yeongam',['wolchulsan',[['q1','peaks',.45],['q2','moonlight',.45],['q3','cloud bridge',.4],['q4','pavilion',.45]]],['sanjo',[['q5','mist',.35],['q6','pines',.2],['q7','moon',0],['q8','stars',.25]]],['afterglow',.7,'valley',.45,'spread','lanterns'],{},
  [['plain silk',{q5:0,q7:0}],['sanjo nonghyeon',{q5:.7,q7:.2}],['bright plucks',{q1:.8,q3:.2,q4:.7}]]],
 ['muan','Muan',['pond',[['q1','drop height',.5],['q2','pond depth',.4],['q3','rain',.25],['q4','ripples',.35]]],['lotus',[['q5','splash',.2],['q6','lily pads',.3],['q7','dragonflies',.2],['q8','lotus',.25]]],['afterglow',1,'pond air',.6,'spread','lotus glow'],{},
  [['single drops',{q3:0,q8:0}],['rain shower',{q3:.9,q5:.4}],['deep pond',{q2:.9,q1:.3,q8:.6}]]],
 ['hampyeong','Hampyeong',['blossoms',[['q1','blossoms',.45],['q2','sunshine',.55],['q3','field',.35],['q4','dew',.25]]],['wings',[['q5','wings',0],['q6','hills',.5],['q7','flight',0],['q8','nectar',.1]]],['afterglow',2,'spring air',.5,'spread','sun'],{},
  [['concert harp',{q1:.5,q6:.6}],['bisbigliando',{q5:.7}],['glissando',{q7:.8,q2:.7}]]],
 ['yeonggwang','Yeonggwang',['port',[['q1','fish',.55],['q2','mouth',.35],['q3','scales',.3],['q4','gulls',.25]]],['racks',[['q5','racks',.45],['q6','swing',0],['q7','big fish',0],['q8','boats',.2]]],['afterglow',.3,'temple air',.45,'spread','sun'],{},
  [['dry moktak',{q2:.1,q4:.6}],['temple roll',{q6:.6,q8:.4}],['deep moktak',{q7:.8,q2:.7}]]],
 ['jangseong','Jangseong',['lake',[['q1','maples',.5],['q2','sky',.45],['q3','boat',.4],['q4','bridge sway',.35]]],['temple',[['q5','falling leaves',.25],['q6','temple',.4],['q7','wind',.15],['q8','reflection',.2]]],['afterglow',.3,'lake air',.4,'spread','lanterns'],{},
  [['gentle haegeum',{q1:.35,q4:.25}],['wailing',{q1:.75,q4:.7,q7:.3}],['resonant',{q8:.7,q6:.7}]]],
 ['wando','Wando',['cheonghaejin',[['q1','sails',.5],['q2','sunlight',.4],['q3','shells',.5],['q4','swell',.2]]],['fleet',[['q5','fort flags',.3],['q6','storm clouds',.1],['q7','spray',.2],['q8','fleet',0]]],['afterglow',.4,'open sea',.55,'spread','beacon fire'],{},
  [['call of the fleet',{q8:.7,q1:.7}],['soft shell',{q1:.3,q2:.25}],['storm horn',{q6:.7,q7:.5,q1:.8}]]],
 ['jindo','Jindo',['sea road',[['q1','sea walls',.5],['q2','sky',.4],['q3','path',.4],['q4','waves',.35]]],['moon gong',[['q5','tide',.3],['q6','moon',.25],['q7','spray',.25],['q8','moon ripples',.3]]],['afterglow',.5,'strait air',.5,'spread','torches'],{},
  [['ajaeng only',{q6:0}],['sitgimgut',{q6:.7,q8:.6,q7:.4}],['soft ajaeng',{q1:.3,q2:.2,q7:.1}]]],
 ['sinan','Sinan',['islands',[['q1','islands',.45],['q2','sunset',.45],['q3','salt pans',.5],['q4','ferry',.15]]],['1004 bridge',[['q5','bridge cables',.4],['q6','twin towers',.2],['q7','salt crystals',.25],['q8','angels',.15]]],['afterglow',.6,'sea air',.5,'spread','sky'],{},
  [['soft celesta',{q1:.25,q7:0}],['crystal salt',{q7:.8,q5:.6}],['angel choir',{q8:.7,q6:.5}]]]];
 const cat='전남광주';const gi=M.findIndex(x=>x.id==='gwangju');const neu=[];
 T.forEach(([id,name,pa,pb,sp,ext,pres])=>{const e='rg_'+id;const o={};
  [...pa[1],...pb[1]].forEach(([k,l,d])=>{o[k]=k==='gl'?[l,0,1.5,d,'pow']:Q(l,d);});
  o.r=[sp[0],.05,10,sp[1],'exp'];o.spc=[sp[2],0,1,sp[3]];o.wid=[sp[4],0,1,.5];o.vol=[sp[5],0,1.5,.8];dedSP(e,o);
  EK[e]=['q1','q2','q3','q4','q5','q6','q7','q8','r','spc','wid','a','d','s','mode','gl'];
  const def=Object.assign({},...[...pa[1],...pb[1]].map(([k,,d])=>({[k]:d})),{r:sp[1],spc:sp[3],wid:.5,vol:.8},ext);
  const pages=[[pa[0],pa[1].map(x=>x[0])],[pb[0],pb[1].map(x=>x[0])],['space',['r','spc','wid','vol']]];
  let m=MODEL[id];if(!m){m=mm(id,name,name,cat,e,def,pages);M.pop();neu.push(m);MODEL[id]=m;}
  Object.assign(m,{code:name,name:new RgName(name),cat,e,def,pages,scene:'rg_'+id,xy:[pa[1][0][0],pa[1][1][0]],region:1,alias:null,fx:undefined,midi:undefined,lsync:undefined});pre(m,pres);});
 /* 광주 하나였던 자리에 5개 구를 넣고, 예전 id 'gwangju'는 동구로 연결(예전 프로젝트가 열리도록) */
 const old=M[gi];M.splice(gi,1,...neu);if(old&&old.id==='gwangju')MODEL.gwangju=MODEL.gj_dong;
})();
