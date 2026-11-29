/* Matrix-1000 수치 검사 */
module.exports=T=>{const{render,note,stats,spectrum,selfOsc,pitch,base,SR,CHECK}=T;
CHECK.mtx=()=>{const bad=[];const B=o=>base('mtx','matrix',Object.assign({d2d:0,mix:0,ff:127,fe1:0,fkb:0,fr:0},o));
 let sp=pitch('mtx',B({}),57,'dco1 saw');if(Math.abs(T.cents(sp.peak,220))>3)bad.push('mtx pitch');
 sp=pitch('mtx',B({d1s:63}),57,'dco1 shape 63 (삼각: 홀수 배음만)');
 if(sp.harm[1]>-30)bad.push('mtx tri even harmonics');
 pitch('mtx',B({d1s:32}),57,'dco1 shape 32 (비대칭)');
 sp=pitch('mtx',B({mix:63,d2f:19}),57,'dco2 freq 19 (+7)');if(Math.abs(T.cents(sp.peak,329.63))>3)bad.push('mtx dco2');
 sp=pitch('mtx',B({mix:63,d2d:31}),57,'dco2 detune +31');console.log('   detune +31 =',T.cents(sp.peak,220),'cents');
 sp=pitch('mtx',B({d1y:1,d1f:19,d2f:12,mix:0}),45,'sync dco1 → dco2 (110)');if(Math.abs(T.cents(sp.peak,110))>5)bad.push('mtx sync');
 const r=selfOsc('mtx',B({d1v:0,d2v:0,fr:63,ff:70,fkb:63}),57,'res 63');if(r.rms<.005)bad.push('mtx no self-osc');
 {const fs=[45,57,69].map(n=>selfOsc('mtx',B({d1v:0,d2v:0,fr:63,ff:70,fkb:63}),n,'kbd 63 n'+n).f);console.log(`  vcf kbd 63 tracking ${(1200*Math.log2(fs[1]/fs[0])).toFixed(0)}c ${(1200*Math.log2(fs[2]/fs[1])).toFixed(0)}c`);}
 /* 매트릭스: ENV1 → DCO1 FREQ 40, 음높이가 내려온다 */
 {const R=render('mtx',B({m1s:1,m1a:40,m1d:1,e1d:30,e1s:0}),note(57,0,1.5),1.5);console.log('  matrix env1→dco1 freq: peak Hz at .01/.1/.5/1.2s',[.01,.1,.5,1.2].map(t=>spectrum(R.l,t*SR|0,2048,0,100).peak.toFixed(0)).join(' '));}
 /* 램프: LFO1 양을 램프로 키우면 비브라토가 커진다 */
 {const R=render('mtx',B({d1l:4,l1amp:0,l1sp:40,r1:42,m1s:6,m1a:63,m1d:14}),note(57,0,3),3);const w=t=>{const a=[];for(let j=0;j<8;j++)a.push(spectrum(R.l,(t+j*.03)*SR|0,2048).peak);return (Math.max(...a)-Math.min(...a)).toFixed(0);};console.log('  ramp→lfo1 amp vibrato width Hz at .1/1/2.5s',w(.1),w(1),w(2.5));}
 /* 트래킹: 키보드 → 5점 → VCF. 낮은 음 열림, 가운데 닫힘 */
 {const c=[36,60,84].map(n=>{const R=render('mtx',B({tin:0,t1:63,t2:20,t3:0,t4:20,t5:63,m1s:10,m1a:40,m1d:9,ff:40}),note(n,0,.6),.6);return spectrum(R.l,SR*.2|0,8192).cen.toFixed(0);});console.log('  tracking v-curve centroid Hz at c2/c4/c6:',c.join(' '));}
 /* 엔벨로프: 어택 63 ≈ 20s의 앞부분, 딜레이 */
 {const R=render('mtx',B({e2dl:40,e2a:0}),note(57,0,1),1);const t0=[.3,.5,.7].map(t=>stats(R.l,t*SR|0,(t+.02)*SR|0).rms.toFixed(3));console.log('  env2 delay 40 (≈ 0.53s): rms at .3/.5/.7s',t0.join(' '));}
 {const R=render('mtx',B({e2dl:40,e2a:0}),note(57,0,1),1);console.log('  rms at .5s',stats(R.l,.5*SR|0,.52*SR|0).rms.toFixed(3));}
 return bad;};};
