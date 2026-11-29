/* Minimoog 수치 검사 */
module.exports=T=>{const{render,note,stats,spectrum,selfOsc,pitch,base,SR,CHECK}=T;
CHECK.mgd=()=>{const bad=[];const B=o=>base('mgd','mini',o);
 const sp=pitch('mgd',B({o1r:3,m2:0,cut:10,emp:0,ca:0}),57,'osc1 8\' saw');if(Math.abs(T.cents(sp.peak,220))>5)bad.push('mgd pitch');
 for(const r of [1,2,4,5])pitch('mgd',B({o1r:r,m2:0,cut:10,emp:0,ca:0}),57,'range '+["lo","32'","16'","8'","4'","2'"][r]);
 /* 자기 발진: 믹서 0, EMPHASIS 10, 키보드 컨트롤 1+2 */
 const fs=[];for(const n of [45,57,69]){const r=selfOsc('mgd',B({m1:0,m2:0,emp:10,kc:3,cut:4,ca:0}),n,'note '+n+' kbd 1+2');fs.push(r.f);if(r.rms<.01||r.nan)bad.push('mgd no self-osc '+n);}
 console.log(`  self-osc key tracking: ${(1200*Math.log2(fs[1]/fs[0])).toFixed(0)}c, ${(1200*Math.log2(fs[2]/fs[1])).toFixed(0)}c per octave (기대 약 1200c)`);
 for(const e of [7,9])selfOsc('mgd',B({m1:0,m2:0,emp:e,kc:3,cut:4,ca:0}),57,'emphasis '+e);
 /* 믹서 오버로드: 입력을 키울 때 출력이 얼마나 덜 커지는지(압축)와 두 발진기 상호변조로 본다 */
 const pk=o=>{const R=render('mgd',B(Object.assign({o1w:2,o2w:2,o2f:7,o3w:2,o3f:4,o3r:3,o3k:1,cut:10,emp:0,ca:0},o)),note(45,0,1),1);return T.stats(R.l,SR*.3|0,SR*.9|0).rms;};
 const r1=pk({m1:2,m2:0,m3:0}),r10=pk({m1:10,m2:0,m3:0}),r5=pk({m1:5,m2:5,m3:5}),r30=pk({m1:10,m2:10,m3:10}),rx=pk({m1:10,m2:10,m3:10,fbk:8});
 console.log(`  mixer: 1개 2→10 rms ×${(r10/r1).toFixed(2)} (선형 5), 5 셋 ${r5.toFixed(3)} → 10 셋 ${r30.toFixed(3)} ×${(r30/r5).toFixed(2)} (선형 2), ext 8 ${rx.toFixed(3)}`);if(!(r30/r5<1.8))bad.push('mgd mixer not saturating');
 /* 컷오프 9옥타브: 노브 0, 5, 10 자기 발진 주파수 */
 for(const c of [0,5,10])selfOsc('mgd',B({m1:0,m2:0,emp:10,kc:0,cut:c,ca:0}),57,'cutoff knob '+c+' (기대 '+(40*Math.pow(2,c*.9)).toFixed(0)+'Hz 부근)');
 /* 낮은 음 우선과 싱글 트리거 */
 const ev=[{k:'on',n:57,v:.8,at:0},{k:'on',n:45,v:.8,at:.3},{k:'on',n:69,v:.8,at:.6},{k:'off',n:45,at:.9},{k:'off',n:57,at:1.2},{k:'off',n:69,at:1.5}];
 const R=render('mgd',B({m2:0,cut:10,ca:0,emp:0,gsw:0}),ev,1.7);const ps=[.1,.4,.7,1,1.3].map(t=>spectrum(R.l,t*SR|0,8192,0,80).peak.toFixed(0));console.log('  low note priority 220,110,110(69 눌러도),220,440 기대:',ps.join(' '));
 /* 글라이드 스위치 + 노브 */
 const G=render('mgd',B({m2:0,cut:10,ca:0,gsw:1,gl:5}),[{k:'on',n:45,v:.8,at:0},{k:'off',n:45,at:.3},{k:'on',n:57,v:.8,at:.31},{k:'off',n:57,at:1}],1.1);
 console.log('  glide 110→220 (노브 5 ≈ 32ms 시간 상수):',[.3,.33,.36,.42,.6].map(t=>spectrum(G.l,t*SR|0,2048,0,80).peak.toFixed(0)).join(' '));
 return bad;};};
