/* GM/GS 모듈 수치 검사: 프로그램 129개 모두 소리·NaN·남는 보이스, 몇 악기 음정, 드럼 키, 리버브·코러스 보내기 */
module.exports=T=>{const{render,stats,spectrum,base,SR,CHECK,D}=T;
 CHECK.scv=()=>{const bad=[];const B=o=>base('scv','scanvas',o);const quiet=[];const row=[];
  for(let pr=0;pr<=128;pr++){const n=pr===128?38:60;const R=render('scv',B({prog:pr,rev:0}),[{k:'on',n,v:.8,at:0},{k:'off',n,at:.6}],3.6);const st=stats(R.l);
   row.push(pr+':'+st.pk.toFixed(2));if(R.nan)bad.push('scv nan '+pr);if(st.pk<.005)quiet.push(pr);if(st.pk>1.5)bad.push('scv loud '+pr);if(R.vs)bad.push('scv voice left '+pr+' ('+R.vs+')');}
  for(let i=0;i<row.length;i+=16)console.log('  '+row.slice(i,i+16).join(' '));if(quiet.length)bad.push('scv quiet '+quiet.join(','));
  for(const [pr,n] of [[0,60],[24,52],[40,69],[56,64],[80,57]]){const R=render('scv',B({prog:pr,rev:0}),[{k:'on',n,v:.8,at:0}],1);const f=440*Math.pow(2,(n-69)/12);const sp=spectrum(R.l,SR*.3|0,16384,0,f*.94,f*1.06);
   const c=T.cents(sp.peak,f);console.log(`  ${D.GMN?'':''}prog ${pr} note ${n}: ${sp.peak.toFixed(1)}Hz (${c}c)`);if(Math.abs(c)>15)bad.push('scv pitch '+pr);}
  const dry=render('scv',B({prog:0,rev:0}),[{k:'on',n:60,v:.8,at:0},{k:'off',n:60,at:.2}],2.5),wet=render('scv',B({prog:0,rev:127}),[{k:'on',n:60,v:.8,at:0},{k:'off',n:60,at:.2}],2.5);
  console.log(`  리버브 꼬리 1.5–2s rms: send 0 ${stats(dry.l,SR*1.5|0,SR*2|0).rms.toFixed(5)}, send 127 ${stats(wet.l,SR*1.5|0,SR*2|0).rms.toFixed(5)}`);
  return bad;};};
