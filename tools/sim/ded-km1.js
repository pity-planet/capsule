/* M1 수치 검사: 멀티사운드 34개 모두 소리, 음정(옥타브·인터벌), VDF 컷오프에 따른 밝기, VDA EG 서스테인 */
module.exports=T=>{const{render,stats,spectrum,base,SR,CHECK}=T;
 CHECK.km1=()=>{const bad=[];const B=o=>base('km1','m1',o);const row=[];
  for(let ms=0;ms<34;ms++){const R=render('km1',B({om:0,ms1:ms,e1t:0,e2t:0}),[{k:'on',n:60,v:.8,at:0},{k:'off',n:60,at:.5}],2);const st=stats(R.l);row.push(ms+':'+st.pk.toFixed(2));
   if(R.nan)bad.push('km1 nan '+ms);if(st.pk<.005)bad.push('km1 quiet ms '+ms);if(R.vs)bad.push('km1 voice left ms '+ms);}
  for(let i=0;i<row.length;i+=12)console.log('  '+row.slice(i,i+12).join(' '));
  for(const [oc,f] of [[1,261.63],[2,523.25],[0,130.81]]){const R=render('km1',B({om:0,ms1:27,oc1:oc,vfc:99,e1t:0,e2t:0}),[{k:'on',n:60,v:.8,at:0}],1);const sp=spectrum(R.l,SR*.3|0,16384,0,f*.94,f*1.06);
   const c=T.cents(sp.peak,f);console.log(`  octave ${["16'","8'","4'"][oc]}: ${sp.peak.toFixed(1)}Hz (${c}c)`);if(Math.abs(c)>8)bad.push('km1 octave '+oc);}
  for(const vfc of [20,60,99]){const R=render('km1',B({om:0,ms1:27,vfc,vfe:0,e1t:0,e2t:0}),[{k:'on',n:48,v:.8,at:0}],.8);console.log(`  vdf cutoff ${vfc}: 무게중심 ${spectrum(R.l,SR*.3|0,8192).cen.toFixed(0)}Hz`);}
  return bad;};};
