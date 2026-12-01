/* ---- orbit (orb): capsule 오리지널 악기. 엔진은 eng/orb.js, 전용 화면은 orbit.js ---- */
(()=>{dedSP('orb',{per:['period',0,1,.5],lck:['lock',0,1,1,'sel',['off','on']],ecc:['ellipse',0,.85,.2],mon:['moons',1,4,1,'int'],mtl:['metal',0,1,.35],rng:['ring',0,1,.5],hum:['hum',0,1,.15],dop:['doppler',0,1,.3]});
 EK.orb=['per','lck','ecc','mon','mtl','rng','hum','dop',...TP_EK];
 const m=mm('orbit','ORB–1','orbit','capsule originals','orb',{per:.5,lck:1,ecc:.2,mon:1,mtl:.35,rng:.5,hum:.15,dop:.3,a:.005,d:1,s:1,r:1.5,vol:.8},
  [['orbit',['per','ecc','mon','lck']],['bell',['mtl','rng','hum','dop']],TP_ENV,TP_PLAY],{scene:'orbit',surf:'orbit',orig:1,xy:['per','ecc'],fx:null});
 MODEL.orbit=m;if(!CATS.includes(m.cat))CATS.push(m.cat);
 pre(m,[['solar system',{}],
  ['clockwork',{per:.35,ecc:0,mon:4,mtl:.6,rng:.25,hum:0}],
  ['comet swing',{per:.55,ecc:.65,mon:3,mtl:.3,rng:.45,hum:.1}],
  ['gamelan moons',{per:.6,ecc:.3,mon:2,mtl:.9,rng:.7,hum:.05}],
  ['kalimba planets',{per:.4,ecc:.1,mon:2,mtl:.05,rng:.3,hum:0}],
  ['free drift',{lck:0,per:.5,ecc:.4,mon:2,rng:.6,hum:.3,dop:.8}],
  ['deep space',{per:.8,ecc:.5,mon:1,mtl:.15,rng:.9,hum:.45,dop:1,a:.4,r:3}]]);})();
