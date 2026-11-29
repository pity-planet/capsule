/* ---- Roland TR-909 ---- 엔진은 eng/tr909.js. 노브는 실기 패널 그대로(0–10) */
(()=>{const k=(l,d)=>[l,0,10,d??5];
 dedSP('tr909',{acc:k('total accent',7),bdt:k('bd tune',5),bdl:k('bd level',8),bda:k('bd attack',5),bdd:k('bd decay',5),sdt:k('sd tune',5),sdl:k('sd level',8),sdto:k('sd tone',5),sdsn:k('sd snappy',6),
  ltt:k('lt tune'),ltl:k('lt level',8),ltd:k('lt decay'),mtt:k('mt tune'),mtl:k('mt level',8),mtd:k('mt decay'),htt:k('ht tune'),htl:k('ht level',8),htd:k('ht decay'),
  rsl:k('rim level',7),hcl:k('clap level',7),chl:k('ch level',7),chd:k('ch decay',4),ohl:k('oh level',7),ohd:k('oh decay',4),crl:k('crash level',6),crt:k('crash tune'),rdl:k('ride level',6),rdt:k('ride tune')});
 EK.tr909=['acc','bdt','bdl','bda','bdd','sdt','sdl','sdto','sdsn','ltt','ltl','ltd','mtt','mtl','mtd','htt','htl','htd','rsl','hcl','chl','chd','ohl','ohd','crl','crt','rdl','rdt'];
 const pages=[['bass drum',['bdt','bdl','bda','bdd']],['snare',['sdt','sdl','sdto','sdsn']],['low tom',['ltt','ltl','ltd','acc']],['mid tom',['mtt','mtl','mtd','acc']],['hi tom',['htt','htl','htd','acc']],
  ['rim · clap',['rsl','hcl','acc','vol']],['hats',['chl','chd','ohl','ohd']],['cymbals',['crl','crt','rdl','rdt']]];
 const N=['bass drum','','snare','rim shot','hand clap','closed hat','open hat','ride','low tom','mid tom','hi tom','crash','','','',''];
 const m=dedModel('beat909','tr909',{acc:7,vol:.8},pages,[['techno',{bdd:8,bda:8,bdt:4,sdto:4,chd:3,acc:9}],['house',{bdd:6,bdt:6,sdt:4,sdsn:7,ohd:5}],['tight',{bdd:2,bda:3,sdto:1,chd:1,ohd:2}]],
  '하이햇·심벌의 원음(ROM 녹음)은 쓸 수 없어 금속성 합성음으로 대신함. 재생 구조(6비트, 클럭, 감쇠)는 실기대로');
 if(m){m.drum=1;m.scene='drum';m.padN=()=>N;m.code='TR–9';m.name='tr-909';}})();
