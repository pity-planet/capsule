/* ---- Roland TR-808 ---- 엔진은 eng/tr808.js. 노브는 실기 패널 그대로(0–10). TOM/CONGA, RS/CL, CP/MA는 패드를 나누고 노브를 같이 쓴다 */
(()=>{const k=(l,d)=>[l,0,10,d??5];
 dedSP('tr808',{acc:k('accent',7),bdl:k('bd level',8),bdt:k('bd tone',5),bdd:k('bd decay',5),sdl:k('sd level',8),sdt:k('sd tone',5),sds:k('sd snappy',5),
  ltt:k('lt·lc tuning'),ltl:k('lt·lc level',8),mtt:k('mt·mc tuning'),mtl:k('mt·mc level',8),htt:k('ht·hc tuning'),htl:k('ht·hc level',8),
  rsl:k('rs·cl level',8),cpl:k('cp·ma level',8),cbl:k('cb level',8),cyl:k('cy level',7),cyt:k('cy tone'),cyd:k('cy decay'),ohl:k('oh level',7),ohd:k('oh decay'),chl:k('ch level',7)});
 EK.tr808=['acc','bdl','bdt','bdd','sdl','sdt','sds','ltt','ltl','mtt','mtl','htt','htl','rsl','cpl','cbl','cyl','cyt','cyd','ohl','ohd','chl'];
 const pages=[['bass drum',['bdl','bdt','bdd','acc']],['snare',['sdl','sdt','sds','acc']],['toms · congas',['ltt','mtt','htt','acc']],['tom levels',['ltl','mtl','htl','vol']],
  ['rim · clap · bell',['rsl','cpl','cbl','acc']],['cymbal',['cyl','cyt','cyd','acc']],['hats',['ohl','ohd','chl','vol']]];
 const N=['bass drum','low conga','snare','rim shot','hand clap','closed hat','open hat','cymbal','low tom','mid tom','hi tom','cowbell','claves','maracas','mid conga','hi conga'];
 const m=dedModel('beat','tr808',{acc:7,vol:.8},pages,[['deep',{bdd:9,bdt:3}],['tight',{bdd:2,sds:8,ohd:2,cyd:2}],['bright',{bdt:8,sdt:7,cyt:8}]],
  '브리지드-T·스윙 VCA는 서비스 노트 표의 음정·감쇠·레벨에 맞춘 소신호 모델(Werner의 파동 디지털 필터 수준 아님), 클랩 톱니 간격, 카우벨 필터 중심, 톰 피치 하강 폭은 근사');
 if(m){m.drum=1;m.scene='drum';m.padN=()=>N;m.code='TR–8';m.name='tr-808';}})();
