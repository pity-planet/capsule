/* Sub 37 수치 검사 */
module.exports=T=>{const{render,note,stats,spectrum,selfOsc,pitch,base,SR,CHECK}=T;
CHECK.s37=()=>{const bad=[];const B=o=>base('s37','sub37',Object.assign({ms:0,m2:0,o2b:0,feg:0,cut:10,res:0,mdr:0,l1p:0},o));
 let sp=pitch('s37',B({}),57,'osc 1 saw (wave 3.33)');if(Math.abs(T.cents(sp.peak,220))>3)bad.push('s37 pitch');
 pitch('s37',B({o1w:0}),57,'wave 0 삼각');pitch('s37',B({o1w:6.67}),57,'wave 6.67 사각');pitch('s37',B({o1w:10}),57,'wave 10 좁은 펄스');
 sp=pitch('s37',B({m1:0,ms:10}),57,'sub (110)');if(Math.abs(T.cents(sp.peak,110))>3)bad.push('s37 sub');
 sp=pitch('s37',B({m1:0,m2:10,o2f:7}),57,'osc 2 +7');if(Math.abs(T.cents(sp.peak,329.63))>3)bad.push('s37 osc2');
 /* 기울기: 4배음 감쇠가 6/12/18/24dB로 커진다 */
 for(const s of [0,1,2,3]){const R=render('s37',B({slp:s,cut:Math.log2(440/20),kbt:0}),note(45,0,1),1);const h=spectrum(R.l,SR*.3|0,16384,110).harm;console.log(`  slope ${[6,12,18,24][s]}dB: 8배음(880Hz) ${h[7]} dB, 4배음 ${h[3]} dB`);}
 const fs=[];for(const n of [45,57,69]){const r=selfOsc('s37',B({m1:0,res:10,cut:5,kbt:5}),n,'kb track 5 n'+n);fs.push(r.f);if(r.rms<.005)bad.push('s37 no self-osc');}
 console.log(`  kb track 5 (1:1) ${(1200*Math.log2(fs[1]/fs[0])).toFixed(0)}c ${(1200*Math.log2(fs[2]/fs[1])).toFixed(0)}c`);
 {const f=[45,57].map(n=>selfOsc('s37',B({m1:0,res:10,cut:4,kbt:10}),n,'kb track 10 n'+n).f);console.log(`  kb track 10 (2:1) ${(1200*Math.log2(f[1]/f[0])).toFixed(0)}c`);}
 /* 듀오: 두 건반(57, 64) → OSC 1은 220Hz, OSC 2는 329.6Hz */
 {const R=render('s37',B({duo:1,m2:10,mode:1}),[{k:'on',n:57,v:.8,at:0},{k:'on',n:64,v:.8,at:.05},{k:'off',n:64,at:1},{k:'off',n:57,at:1}],1.2);
  const s=spectrum(R.l,SR*.3|0,32768,329.63/3);console.log('  duo 57+64: 220Hz, 329.6Hz 성분(없는 109.9Hz 기준 dB)',s.harm[1],s.harm[2]);if(s.harm[1]<20||s.harm[2]<20)bad.push('s37 duo');
  const a=stats(R.l,SR*.3|0,SR*.9|0).rms;const R1=render('s37',B({duo:0,m2:10,mode:1}),[{k:'on',n:57,v:.8,at:0},{k:'on',n:64,v:.8,at:.05},{k:'off',n:64,at:1},{k:'off',n:57,at:1}],1.2);
  const z=spectrum(R1.l,SR*.3|0,32768);console.log('  mono (duo off): peak',z.peak.toFixed(1),'Hz');}
 /* DAHDSR: 딜레이 5 ≈ 0.32s 동안 무음, 홀드 */
 {const R=render('s37',B({adl:5}),note(57,0,1),1);console.log('  amp delay 5 (≈.32s): rms at .1/.25/.45s',[.1,.25,.45].map(t=>stats(R.l,t*SR|0,(t+.02)*SR|0).rms.toFixed(3)).join(' '));}
 {const R=render('s37',B({ah:5,ad:2,as:0}),note(57,0,1.5),1.5);console.log('  amp hold 5 (≈.32s) decay 2: rms at .1/.3/.5s',[.1,.3,.5].map(t=>stats(R.l,t*SR|0,(t+.02)*SR|0).rms.toFixed(3)).join(' '));}
 /* MULTIDRIVE: 3배음(홀수) 증가 */
 for(const d of [0,5,10]){const R=render('s37',B({o1w:0,mdr:d}),note(45,0,1),1);console.log(`  multidrive ${d}: 삼각 110Hz 3·5배음 ${spectrum(R.l,SR*.3|0,16384,110).harm.slice(2,5).join(' ')}`);}
 return bad;};};
