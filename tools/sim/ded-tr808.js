/* TR-808 수치 검사: 서비스 노트 14쪽 기준값 표(음정, 1/10 감쇠, 보통/액센트 출력 비)와 비교 */
module.exports=T=>{require('./ded-dkit.js')(T,'tr808','beat',p=>{const{render,stats,spectrum,SR}=T;const bad=[];
 const hit=(pad,o,ac)=>render('tr808',Object.assign({},p,{acc:10},o||{}),[{k:'on',n:36+pad,v:.8,at:0,ac:ac?1:0},{k:'off',n:36+pad,at:.05}],2.5);
 const t20=R=>{const pk=stats(R.l).pk;for(let i=R.l.length-48;i>0;i-=48)if(stats(R.l,i,i+48).pk>pk*.1)return (i+48)/SR;return 0;};
 /* [패드, 이름, 음정, 1/10 감쇠ms, 보통Vpp, 액센트Vpp, 노브] */
 const tab=[[0,'bd',56,300,3.5,10],[2,'sd',0,60,3,10],[8,'lt',90,200,3.5,12],[9,'mt',135,130,3,11],[10,'ht',185,100,3.5,12],[1,'lc',185,180,3.5,12],[14,'mc',280,100,3,10],[15,'hc',400,80,3.5,12],
  [12,'cl',2500,25,2.5,8],[3,'rs',0,10,3,10],[13,'ma',0,25,3,5],[4,'cp',0,100,6,0],[11,'cb',0,50,3.5,12],[7,'cy',0,800,3.5,7],[6,'oh',0,450,3.5,7],[5,'ch',0,50,3,6]];
 const lv={bdl:10,sdl:10,ltl:10,mtl:10,htl:10,rsl:10,cpl:10,cbl:10,cyl:10,ohl:10,chl:10};const ref=stats(hit(0,lv).l).pk/3.5;
 for(const [pad,id,f,d,vn,va] of tab){const R=hit(pad,lv),A=hit(pad,lv,1);const pk=stats(R.l).pk,pa=stats(A.l).pk;const sp=f?spectrum(R.l,(id==='bd'?.03:.005)*SR|0,8192,0,f*.5):null;
  console.log(`  ${id.padEnd(3)} ${f?('f '+sp.peak.toFixed(0)+'Hz (표 '+f+')').padEnd(20):''.padEnd(20)} 1/10 ${(t20(R)*1000).toFixed(0).padStart(4)}ms (표 ${d})  보통 ${(pk/ref).toFixed(1)}V (표 ${vn})  액센트 ${(pa/ref).toFixed(1)}V (표 ${va||'-'})`);
  if(f&&Math.abs(1200*Math.log2(sp.peak/f))>60)bad.push('tr808 '+id+' pitch '+sp.peak.toFixed(0));}
 for(const d of [0,10]){const R=hit(0,{bdd:d});console.log(`  bd decay ${d}: 1/10 ${(t20(R)*1000).toFixed(0)}ms (표 ${d?800:50})`);}
 for(const d of [0,10]){const R=hit(6,{ohd:d});console.log(`  oh decay ${d}: 1/10 ${(t20(R)*1000).toFixed(0)}ms (표 ${d?600:90})`);}
 for(const d of [0,10]){const R=hit(7,{cyd:d});console.log(`  cy decay ${d}: 1/10 ${(t20(R)*1000).toFixed(0)}ms (표 ${d?1200:350})`);}
 /* BD 공격과 한숨: 처음 4ms 높은 주파수, 이후 기본보다 조금 높았다가 내려옴(액센트일수록 큼) */
 for(const ac of [0,1]){const R=hit(0,{bdd:10},ac);const zc=[];let last=0;for(let i=1;i<R.l.length*.3;i++)if(R.l[i-1]<0&&R.l[i]>=0){zc.push(i);}
  const fr=[];for(let j=1;j<Math.min(zc.length,14);j++)fr.push((SR/(zc[j]-zc[j-1])).toFixed(1));console.log(`  bd ${ac?'accent':'normal'} 주기별 주파수: ${fr.join(' ')}`);}
 /* 초크 */const C=render('tr808',p,[{k:'on',n:42,v:.8,at:0},{k:'on',n:41,v:.8,at:.1}],.6);console.log('  choke: oh after ch rms',stats(C.l,.25*SR|0,.35*SR|0).rms.toFixed(5));
 return bad;});};
