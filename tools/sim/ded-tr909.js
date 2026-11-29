/* TR-909 수치 검사: 공통 패드 검사 + 실측값 비교 */
module.exports=T=>{require('./ded-dkit.js')(T,'tr909','beat909',p=>{const{render,stats,spectrum,SR}=T;const bad=[];
 const hit=(pad,o,ac)=>render('tr909',Object.assign({},p,o||{}),[{k:'on',n:36+pad,v:.8,at:0,ac:ac?1:0},{k:'off',n:36+pad,at:.05}],2);
 const t20=(R)=>{const pk=stats(R.l).pk;for(let i=R.l.length-240;i>0;i-=240)if(stats(R.l,i,i+240).pk>pk*.1)return (i+240)/SR;return 0;};
 /* BD 끝 음높이(실측 49–53Hz)와 DECAY에 따른 -20dB 시간(실측 105–288ms) */
 for(const d of [0,5,10]){const R=hit(0,{bdd:d});const sp=spectrum(R.l,.08*SR|0,8192);console.log(`  bd decay ${d}: -20dB ${(t20(R)*1000).toFixed(0)}ms, 끝 음높이 ${sp.peak.toFixed(1)}Hz`);}
 for(const t of [0,10]){const R=hit(0,{bdt:t,bdd:10});console.log(`  bd tune ${t}: 4ms/20ms 부근 음높이 ${[.004,.02].map(x=>spectrum(R.l,x*SR|0,1024).peak.toFixed(0)).join('/')}Hz`);}
 /* SD 음높이: TUNE 0/5/10 → 116/173/231Hz */
 for(const t of [0,5,10]){const R=hit(2,{sdt:t,sdsn:0});const sp=spectrum(R.l,.02*SR|0,4096,0,80);console.log(`  sd tune ${t}: ${sp.peak.toFixed(0)}Hz (실측 ${[116,173,231][t/5]})`);}
 for(const to of [0,10]){const R=hit(2,{sdto:to,sdsn:10});console.log(`  sd tone ${to}: -20dB ${(t20(R)*1000).toFixed(0)}ms (실측 잡음 85–222ms)`);}
 /* 톰 음높이 LT/MT/HT TUNE 5 → 91/114/134Hz 부근(초반 제외) */
 for(const [pad,id] of [[8,'lt'],[9,'mt'],[10,'ht']]){const R=hit(pad);console.log(`  ${id}: ${spectrum(R.l,.08*SR|0,8192,0,40).peak.toFixed(0)}Hz, -20dB ${(t20(R)*1000).toFixed(0)}ms`);}
 /* 액센트: TOTAL 10에서 약 +7dB */
 const a0=stats(hit(0,{acc:10}).l).pk,a1=stats(hit(0,{acc:10},1).l).pk;console.log(`  accent bd: ${(20*Math.log10(a1/a0)).toFixed(1)}dB (실측 약 +6.5–7)`);
 /* 하이햇: CH decay 0/10, OH decay 0/10 -20dB 시간 */
 for(const [pad,o,lab] of [[5,{chd:0},'ch 0'],[5,{chd:10},'ch 10'],[6,{ohd:0},'oh 0'],[6,{ohd:10},'oh 10']]){const R=hit(pad,o);console.log(`  ${lab}: -20dB ${(t20(R)*1000).toFixed(0)}ms`);}
 /* 크래시 TUNE 0/10 길이 1.17s/0.6s */
 for(const t of [0,10]){const R=hit(11,{crt:t});let e=0;for(let i=R.l.length-240;i>0;i-=240)if(stats(R.l,i,i+240).pk>1e-4){e=(i+240)/SR;break;}console.log(`  crash tune ${t}: 길이 ${e.toFixed(2)}s`);}
 return bad;});};
