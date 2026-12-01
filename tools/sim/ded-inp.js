/* 라인 입력 앰프 수치 검사: 입력(기타 비슷한 뜯기)을 넣고 모델별 레벨·배음 왜곡, 게인에 따른 변화, 게이트 */
module.exports=T=>{require('./smpx-fix.js')(T,'input');const{render,stats,spectrum,base,SR,CHECK}=T;
 CHECK.inp=()=>{const bad=[];const B=o=>base('inp','ampin',o);
  for(const amod of [0,1,2,3])for(const gain of [.2,.8]){const R=render('inp',B({amod,gain}),[],2);const st=stats(R.l,SR*.2|0);const sp=spectrum(R.l,SR*.1|0,16384,82.4);
   console.log(`  amp ${amod} gain ${gain}: pk ${st.pk.toFixed(3)} rms ${st.rms.toFixed(3)} 무게중심 ${sp.cen.toFixed(0)}Hz${R.nan?' NaN':''}`);if(R.nan)bad.push('inp nan');if(st.pk>1.5)bad.push('inp loud');if(st.rms<.003)bad.push('inp quiet '+amod);}
  const c=render('inp',B({cab:3}),[],1);console.log(`  di(캐비닛 없음) 무게중심 ${spectrum(c.l,SR*.1|0,16384).cen.toFixed(0)}Hz`);
  return bad;};};
