/* CR-78 수치 검사: 공장 교정표(주파수, -20dB 감쇠, 출력 레벨 비)와 비교 */
module.exports=T=>{require('./ded-dkit.js')(T,'cr78','cr78',p=>{const{render,stats,spectrum,SR}=T;const bad=[];
 const hit=(pad,o)=>render('cr78',Object.assign({},p,o||{}),[{k:'on',n:36+pad,v:.8,at:0},{k:'off',n:36+pad,at:.05}],1.5);
 const t20=R=>{const pk=stats(R.l).pk;for(let i=R.l.length-48;i>0;i-=48)if(stats(R.l,i,i+48).pk>pk*.1)return (i+48)/SR;return 0;};
 const tab=[[0,'bd',62.5,100,.4],[3,'rs',1480,5,.8],[12,'cl',2630,18,.15],[10,'hb',600,40,.15],[9,'lb',400,40,.15],[8,'lc',208,150,.3],[5,'hh',0,60,.4],[13,'ma',0,20,.4],[7,'cy',0,350,.4],[15,'mb',0,50,.35],[14,'tb',0,220,.25],[11,'cb',0,60,.2]];
 const ref=stats(hit(3).l).pk;
 for(const [pad,id,f,d,L] of tab){const R=hit(pad);const sp=spectrum(R.l,0,4096,0,f?f*.5:0);const pk=stats(R.l).pk;
  console.log(`  ${id.padEnd(3)} ${f?('f '+sp.peak.toFixed(0)+'Hz (표 '+f+')').padEnd(22):''.padEnd(22)} -20dB ${(t20(R)*1000).toFixed(0).padStart(4)}ms (표 ${d})  레벨비 ${(pk/ref).toFixed(2)} (표 ${(L/.8).toFixed(2)})`);
  if(f&&Math.abs(1200*Math.log2(sp.peak/f))>50)bad.push('cr78 '+id+' pitch');}
 /* BALANCE: 0에서 BD만, 10에서 고음 쪽만 */
 const b0=stats(hit(0,{bal:10}).l).pk,b1=stats(hit(5,{bal:0}).l).pk;console.log(`  balance 10에서 bd ${b0.toFixed(3)}, balance 0에서 hh ${b1.toFixed(3)}`);
 return bad;});};
