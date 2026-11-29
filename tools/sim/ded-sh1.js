module.exports=T=>{const{render,note,stats,spectrum,selfOsc,pitch,base,SR,CHECK}=T;
CHECK.sh1=()=>{const bad=[];const B=o=>base('sh1','sh101',o);
 const sp=pitch('sh1',B({saw:10,sub:0,cut:10,env:0,s:10}),57,'saw 8\'');if(Math.abs(T.cents(sp.peak,220))>3)bad.push('sh1 pitch');
 for(const m of [0,1,2])pitch('sh1',B({saw:0,pls:0,sub:10,subm:m,cut:10,env:0,s:10}),57,'sub mode '+m+' (기대 '+[110,55,55][m]+'Hz)');
 const fs=[];for(const n of [45,57,69]){const r=selfOsc('sh1',B({saw:0,pls:0,sub:0,res:10,kyb:10,cut:6,env:0,s:10}),n,'note '+n);fs.push(r.f);if(r.rms<.005)bad.push('sh1 no self-osc');}
 console.log(`  self-osc key tracking ${(1200*Math.log2(fs[1]/fs[0])).toFixed(0)}c ${(1200*Math.log2(fs[2]/fs[1])).toFixed(0)}c`);
 for(const c of [0,5,10])selfOsc('sh1',B({saw:0,pls:0,sub:0,res:10,kyb:0,cut:c,env:0,s:10}),57,'cut '+c+' (기대 '+(10*Math.pow(2,c*1.0966)).toFixed(0)+'Hz)');
 /* 포르타멘토 AUTO: 떨어진 노트는 바로, 이어 친 노트만 미끄러짐 */
 const ev=[{k:'on',n:45,v:.8,at:0},{k:'off',n:45,at:.2},{k:'on',n:57,v:.8,at:.3},{k:'on',n:69,v:.8,at:.6},{k:'off',n:57,at:.61},{k:'off',n:69,at:1}];
 const R=render('sh1',B({saw:10,sub:0,cut:10,env:0,s:10,port:5,pmode:2}),ev,1.1);console.log('  porta auto 110 | 220(바로) | 440(미끄러짐):',[.1,.32,.4,.62,.66,.9].map(t=>spectrum(R.l,t*SR|0,2048,0,80).peak.toFixed(0)).join(' '));
 /* LFO 트리거 */const L=render('sh1',B({ltrg:1,slr:5,lfw:1,d:4,s:0,env:0,cut:10,a:0}),note(57,0,1.5),1.5);const g=[];for(let t=0;t<1.4;t+=.05)g.push(stats(L.l,t*SR|0,(t+.05)*SR|0).rms.toFixed(2));console.log('  lfo trig env (50ms rms):',g.join(' '));
 return bad;};};
