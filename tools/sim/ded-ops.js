/* synth sampler 수치 검사: 음정, 루프(누르는 동안 이어짐), hold loop(떼면 끝까지), 거꾸로 */
module.exports=T=>{require('./smpx-fix.js')(T,'synth');const{render,stats,spectrum,base,SR,CHECK}=T;
 CHECK.ops=()=>{const bad=[];const B=o=>base('ops','ssampler',o);
  for(const n of [48,72]){const R=render('ops',B({lm:0}),[{k:'on',n,v:.8,at:0}],.8);const f=261.63*Math.pow(2,(n-60)/12);const sp=spectrum(R.l,SR*.1|0,16384,0,f*.9,f*1.1);const c=T.cents(sp.peak,f);
   console.log(`  pitch ${n}: ${sp.peak.toFixed(2)}Hz (${c}c)`);if(Math.abs(c)>5)bad.push('ops pitch '+n);}
  const lv=(o,off)=>{const R=render('ops',B(o),[{k:'on',n:60,v:.8,at:0},{k:'off',n:60,at:off}],4);return[stats(R.l,SR*3.2|0,SR*3.4|0).rms,R.vs];};
  const a=lv({lm:0,r:.1},3.9),b=lv({lm:1,lst:.3,lend:.5,r:.1},3.9);console.log(`  3.3s 레벨: loop off ${a[0].toFixed(5)}, loop ${b[0].toFixed(4)} (샘플 2.2초)`);if(!(b[0]>a[0]*5))bad.push('ops loop');
  const c=lv({lm:2,lst:.3,lend:.5,r:4},1);console.log(`  hold loop: 1초에 떼면 끝까지 가서 멈춤, 3.3s ${c[0].toFixed(5)} 보이스 ${c[1]}`);
  const r=render('ops',B({rev:1,lm:0}),[{k:'on',n:60,v:.8,at:0}],.3);const f=render('ops',B({rev:0,lm:0}),[{k:'on',n:60,v:.8,at:0}],.3);
  console.log(`  reverse 처음 50ms rms ${stats(r.l,0,SR*.05|0).rms.toFixed(4)} (정방향 ${stats(f.l,0,SR*.05|0).rms.toFixed(4)})`);
  return bad;};};
