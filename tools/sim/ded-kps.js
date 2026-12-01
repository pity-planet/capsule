/* 확장 카플러스-스트롱 수치 검사: 조율(강성·밝기를 바꿔도 기본음), 강성이 배음을 늘리는지, 세기별 밝기(동적 레벨), 감쇠 */
module.exports=T=>{const{render,stats,spectrum,base,SR,CHECK}=T;
 CHECK.kps=()=>{const bad=[];const B=o=>base('kps','pluck',o);
  for(const stf of [0,.6])for(const damp of [.2,.8])for(const n of [40,57,69,84]){const R=render('kps',B({stf,damp,fbk:.999}),[{k:'on',n,v:.8,at:0}],1);const f=440*Math.pow(2,(n-69)/12);
   const sp=spectrum(R.l,SR*.2|0,32768,0,f*.94,f*1.06);const c=T.cents(sp.peak,f);if(Math.abs(c)>5){bad.push(`kps pitch n${n} stf${stf} damp${damp} ${c}c`);}
   if(n===57)console.log(`  stf ${stf} bright ${damp} note ${n}: ${sp.peak.toFixed(2)}Hz (${c}c)`);}
  for(const stf of [0,.8]){const n=45,f=110;const R=render('kps',B({stf,damp:.9,fbk:.999}),[{k:'on',n,v:.8,at:0}],1);const sp=spectrum(R.l,SR*.1|0,32768,0,f*7.6,f*8.6);console.log(`  stf ${stf}: 8번째 부분음 ${(sp.peak/f).toFixed(3)}배`);}
  for(const v of [.2,1]){const R=render('kps',B({dyn:1}),[{k:'on',n:57,v,at:0}],.5);console.log(`  vel ${v}: pk ${stats(R.l).pk.toFixed(3)} 무게중심 ${spectrum(R.l,SR*.02|0,8192).cen.toFixed(0)}Hz`);}
  return bad;};};
