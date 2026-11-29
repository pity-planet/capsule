/* Bass Station II 수치 검사 */
module.exports=T=>{const{render,note,stats,spectrum,selfOsc,pitch,base,SR,CHECK}=T;
CHECK.bs2=()=>{const bad=[];const B=o=>base('bs2','bassstation',Object.assign({m2:0,msb:0,fme:0,ff:127,fq:0,fkt:0,o2f:0},o));
 let sp=pitch('bs2',B({}),57,'osc 1 saw');if(Math.abs(T.cents(sp.peak,220))>3)bad.push('bs2 pitch');
 sp=pitch('bs2',B({m1:0,m2:127,o2c:7}),57,'osc 2 coarse +7');if(Math.abs(T.cents(sp.peak,329.63))>3)bad.push('bs2 coarse');
 sp=pitch('bs2',B({m1:0,msb:127,sbo:1,sbw:2}),57,'sub -2 square (55)');if(Math.abs(T.cents(sp.peak,55))>3)bad.push('bs2 sub');
 pitch('bs2',B({o1w:0}),57,'sine');
 /* 링 모듈: 220 × 329.6 → 합·차 주파수(109.6, 549.6) */
 {const R=render('bs2',B({m1:0,mrm:127,o2c:7,o1w:0,o2w:0}),note(57,0,1),1);const s=spectrum(R.l,SR*.3|0,32768,109.63);console.log('  ring sine×sine: 109.6Hz 기준 549.6Hz(5배) dB',s.harm[4],' 220Hz(2배)',s.harm[1]);}
 /* ACID: 다이오드 래더 자기 발진 여부와 기울기, CLASSIC 자기 발진 */
 const ra=selfOsc('bs2',B({ftp:1,m1:0,fq:127,ff:70}),57,'acid res 127');
 const rc=selfOsc('bs2',B({ftp:0,m1:0,fq:127,ff:70}),57,'classic res 127');if(rc.rms<.005)bad.push('bs2 classic no self-osc');
 {const fs=[45,57,69].map(n=>selfOsc('bs2',B({ftp:0,m1:0,fq:127,ff:70,fkt:127}),n,'classic kt 127 n'+n).f);console.log(`  classic key track 127 ${(1200*Math.log2(fs[1]/fs[0])).toFixed(0)}c ${(1200*Math.log2(fs[2]/fs[1])).toFixed(0)}c`);}
 for(const [ftp,fsl,fsh,nm] of [[0,0,0,'classic lp12'],[0,1,0,'classic lp24'],[0,1,1,'classic bp24'],[0,1,2,'classic hp24'],[1,1,0,'acid']]){
  const R=render('bs2',B({ftp,fsl,fsh,ff:127*Math.log2(880/20)/10,o1r:0}),note(57,0,1),1);const h=spectrum(R.l,SR*.3|0,16384,110).harm;console.log(`  ${nm.padEnd(13)} 컷오프 880Hz, 110Hz 톱니 1·4·8배음 대비: 1 ${h[0]} 4 ${h[3]} 8 ${h[7]}`);}
 /* 오버드라이브와 디스토션: 사인 110Hz의 3배음 */
 for(const [k,v] of [['fod',0],['fod',127],['dst',127]]){const R=render('bs2',B({o1w:0,[k]:v,o1r:0}),note(57,0,1),1);console.log(`  ${k} ${v}: 사인 110Hz 2·3배음 ${spectrum(R.l,SR*.3|0,16384,110).harm.slice(1,3).join(' ')}`);}
 /* LFO1 딜레이: 처음엔 비브라토 없음 */
 {const R=render('bs2',B({lp1:20,l1s:80,l1d:80}),note(57,0,3),3);const w=t=>{const a=[];for(let j=0;j<8;j++)a.push(spectrum(R.l,(t+j*.03)*SR|0,2048).peak);return (Math.max(...a)-Math.min(...a)).toFixed(0);};console.log('  lfo1 delay 80: vibrato width Hz at .1/1/2.5s',w(.1),w(1),w(2.5));}
 return bad;};};
