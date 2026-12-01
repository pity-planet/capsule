/* drum sampler 수치 검사: 패드 음정(+12 = 길이 절반), in/out 구간, 재생 모드, 같은 패드 다시 치면 앞 소리 끊김 */
module.exports=T=>{require('./smpx-fix.js')(T,'drum');const{render,stats,base,SR,CHECK}=T;
 CHECK.opd=()=>{const bad=[];const B=o=>base('opd','dsampler',o);
  const len=R=>{for(let i=R.l.length-48;i>0;i-=48)if(stats(R.l,i,i+48).pk>1e-3)return(i+48)/SR;return 0;};
  const a=render('opd',B({}),[{k:'on',n:37,v:.8,at:0},{k:'off',n:37,at:.01}],1),b=render('opd',B({t1:12}),[{k:'on',n:37,v:.8,at:0},{k:'off',n:37,at:.01}],1);
  console.log(`  pad 2 길이 ${len(a).toFixed(3)}s, +12반음 ${len(b).toFixed(3)}s (기대 절반)`);if(Math.abs(len(b)/len(a)-.5)>.1)bad.push('opd pitch');
  const c=render('opd',B({d1:.5,l1:1}),[{k:'on',n:37,v:.8,at:0}],1);console.log(`  in .5: 길이 ${len(c).toFixed(3)}s`);
  const lp=render('opd',B({n1:1}),[{k:'on',n:37,v:.8,at:0},{k:'off',n:37,at:1.5}],2);console.log(`  loop 모드 1.2s rms ${stats(lp.l,SR*1.2|0,SR*1.3|0).rms.toFixed(4)}`);if(stats(lp.l,SR*1.2|0,SR*1.3|0).rms<1e-3)bad.push('opd loop');
  const on=render('opd',B({n1:2,r:.01}),[{k:'on',n:37,v:.8,at:0},{k:'off',n:37,at:.05}],.5);console.log(`  once 모드: 떼고 뒤 rms ${stats(on.l,SR*.1|0,SR*.2|0).rms.toFixed(5)}`);
  const ch=render('opd',B({}),[{k:'on',n:36,v:.8,at:0},{k:'on',n:36,v:.8,at:.02}],.2);console.log(`  같은 패드 두 번: 남은 보이스 최대 1개여야 함 → ${ch.vs}`);if(ch.vs>1)bad.push('opd choke');
  return bad;};};
