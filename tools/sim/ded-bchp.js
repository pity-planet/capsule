/* 칩·로파이 드럼 수치 검사: 패드별(ded-dkit), 기계별 비트·압신 잡음 바닥, 튠이 클록을 바꿔 길이도 바뀌는지 */
module.exports=T=>{require('./ded-dkit.js')(T,'bchp','beatchip',p=>{const{render,stats,spectrum,SR}=T;const bad=[];
 const len=R=>{for(let i=R.l.length-48;i>0;i-=48)if(stats(R.l,i,i+48).pk>1e-3)return(i+48)/SR;return 0;};
 for(let kit=0;kit<4;kit++){const R=render('bchp',Object.assign({},p,{kit}),[{k:'on',n:36,v:.8,at:0}],1.2),U=render('bchp',Object.assign({},p,{kit,tune:12}),[{k:'on',n:36,v:.8,at:0}],1.2);
  console.log(`  ${['lm-1','dmx','chip','sp-12'][kit]}: kick pk ${stats(R.l).pk.toFixed(2)} 길이 ${len(R).toFixed(3)}s, tune +12 길이 ${len(U).toFixed(3)}s, 무게중심 ${spectrum(R.l,0,8192).cen.toFixed(0)}Hz`);
  if(Math.abs(len(U)/len(R)-.5)>.15)bad.push('bchp clock '+kit);}
 return bad;});};
