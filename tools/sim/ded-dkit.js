/* 드럼 머신 공통 수치 검사: 패드마다 레벨, 길이(-60dB), 주 주파수, NaN, 남는 보이스. 빈 패드는 무음이어야 한다
   기계별 검사 파일(ded-tr808.js 등)이 이 함수를 불러 쓰고, 기계 고유 검사를 덧붙인다 */
module.exports=(T,e,modelId,extra)=>{const{render,stats,spectrum,base,SR,CHECK}=T;
 CHECK[e]=()=>{const bad=[];const p=base(e,modelId);const row=[];
  for(let pad=0;pad<16;pad++){const R=render(e,p,[{k:'on',n:36+pad,v:.8,at:0},{k:'off',n:36+pad,at:.05}],6);const st=stats(R.l);
   let end=0;for(let i=R.l.length-480;i>0;i-=480){if(stats(R.l,i,i+480).pk>st.pk*.001){end=(i+480)/SR;break;}}
   const sp=st.pk>0?spectrum(R.l,0,8192):{peak:0};row.push(`${pad}:${st.pk.toFixed(2)}/${end.toFixed(2)}s/${sp.peak.toFixed(0)}Hz`);
   if(R.nan)bad.push(`${e} pad ${pad} NaN`);if(R.vs)bad.push(`${e} pad ${pad} voice left`);if(st.pk>1.2)bad.push(`${e} pad ${pad} loud ${st.pk.toFixed(2)}`);}
  for(let i=0;i<16;i+=4)console.log('  '+row.slice(i,i+4).join('  '));
  if(extra){const r=extra(p);if(r&&r.length)bad.push(...r);}
  return bad;};};
