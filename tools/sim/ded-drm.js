/* 드럼 머신 수치 검사: 기계별 패드 16개의 레벨, 길이, 주 주파수 */
module.exports=T=>{const{render,stats,spectrum,base,SR,CHECK}=T;
CHECK.drm=()=>{const bad=[];for(let mc=0;mc<4;mc++){const p=Object.assign(T.D.engDefaults('drm'),{kit:mc,vol:.8});const row=[];
 for(let pad=0;pad<16;pad++){const R=render('drm',p,[{k:'on',n:36+pad,v:.8,at:0},{k:'off',n:36+pad,at:.05}],5);const st=stats(R.l);let end=0;for(let i=R.l.length-480;i>0;i-=480){if(stats(R.l,i,i+480).pk>st.pk*.001){end=(i+480)/SR;break;}}
  const sp=spectrum(R.l,0,8192);row.push(`${pad}:${st.pk.toFixed(2)}/${end.toFixed(2)}s/${sp.peak.toFixed(0)}Hz`);if(st.pk<.02||st.pk>1.2||R.nan)bad.push(`drm ${mc} pad ${pad} pk ${st.pk.toFixed(3)}`);if(R.vs)bad.push(`drm ${mc} pad ${pad} voice left`);}
 console.log('  '+['808','909','cr78','sdsv'][mc]+' '+row.join(' '));}
 /* 하이햇 초크: 열린 햇 뒤 닫힌 햇 */
 const p=Object.assign(T.D.engDefaults('drm'),{kit:0});const R=render('drm',p,[{k:'on',n:42,v:.8,at:0},{k:'on',n:41,v:.8,at:.1}],.6);console.log('  choke: open hat rms after closed hat at .3s',stats(R.l,.3*SR|0,.4*SR|0).rms.toFixed(4));
 return bad;};};
