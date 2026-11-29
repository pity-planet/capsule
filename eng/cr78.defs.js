/* ---- Roland CR-78 ---- 엔진은 eng/cr78.js. 앞면 컨트롤과 내부 트리머(5 = 공장 교정값) */
(()=>{const k=(l,d)=>[l,0,10,d??5];
 dedSP('cr78',{bal:k('balance'),acc:k('accent',5),tbl:k('tambourine',6),gul:k('guiro',6),mbl:k('metallic beat',6),
  bdf:k('bd pitch trim'),bdd:k('bd decay trim'),lcf:k('conga pitch trim'),lcd:k('conga decay trim'),lbf:k('lo bongo pitch'),lbd:k('lo bongo decay'),hbf:k('hi bongo pitch'),hbd:k('hi bongo decay'),
  hhl:k('hh·cy·m level trim'),sdl:k('sd level trim')});
 EK.cr78=['bal','acc','tbl','gul','mbl','bdf','bdd','lcf','lcd','lbf','lbd','hbf','hbd','hhl','sdl'];
 const pages=[['panel',['vol','bal','acc','tbl']],['add voice',['tbl','gul','mbl','acc']],['trim bd',['bdf','bdd','sdl','hhl']],['trim conga',['lcf','lcd','lbf','lbd']],['trim bongo',['hbf','hbd','bal','vol']]];
 const N=['bass drum','guiro long','snare','rim shot','guiro','hi-hat','','cymbal','low conga','low bongo','high bongo','cowbell','claves','maracas','tambourine','metallic beat'];
 const m=dedModel('cr78','cr78',{vol:.8},pages,[['balance low',{bal:3}],['balance high',{bal:7}],['deep bd',{bdf:3,bdd:7}]],
  '귀로 게이트 길이, 탬버린 탱크 주파수, 카우벨 탱크 값(회로도에서 흐림), 액센트 양은 근사. 나머지는 공장 교정표 값');
 if(m){m.drum=1;m.scene='drum';m.padN=()=>N;m.code='CR–78';m.name='cr-78';}})();
