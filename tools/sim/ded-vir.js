/* Virus B / TI 수치 검사 */
module.exports=T=>{const{render,note,stats,spectrum,selfOsc,pitch,base,SR,CHECK}=T;
CHECK.vir=()=>{const bad=[];const B=(o,id)=>base('vir',id||'virus',Object.assign({cut:127,res:0,fenv:0,kf:0,bal:-64,o2dt:0},o));
 /* SHAPE: 0 웨이브(사인), 64 톱니, 127 펄스(PW 0 = 50%) */
 let sp=pitch('vir',B({o1sh:64}),57,'shape 64 saw');if(Math.abs(T.cents(sp.peak,220))>3)bad.push('vir pitch');
 pitch('vir',B({o1sh:0,o1ws:0}),57,'shape 0 wave sine');pitch('vir',B({o1sh:0,o1ws:1}),57,'shape 0 wave triangle');
 pitch('vir',B({o1sh:127,o1pw:0}),57,'shape 127 pulse 50%');pitch('vir',B({o1sh:127,o1pw:90}),57,'shape 127 pulse pw 90');
 pitch('vir',B({o1sh:0,o1ws:20}),57,'spectral wave 21');
 sp=pitch('vir',B({subv:127,ovol:-64+1}),57,'osc vol -63 (거의 무음)');
 pitch('vir',B({bal:-64,o1sh:64,subv:127}),57,'saw + sub(110Hz 기대)');
 /* 필터 자기 발진: 오실레이터 끄고(osc vol -64) 공진 127 */
 const fs=[];for(const n of [45,57,69]){const r=selfOsc('vir',B({ovol:-64,res:127,cut:60,kf:63}),n,'note '+n+' kf 63');fs.push(r.f);if(r.rms<.005)bad.push('vir no self-osc');}
 console.log(`  self-osc key follow: ${(1200*Math.log2(fs[1]/fs[0])).toFixed(0)}c ${(1200*Math.log2(fs[2]/fs[1])).toFixed(0)}c / 옥타브 (kf 63 ≈ 100%)`);
 for(const r of [100,120])selfOsc('vir',B({ovol:-64,res:r,cut:60}),57,'res '+r);
 for(const m of [4,5,6,7]){const r=selfOsc('vir',B({ovol:-64,f1m:m,res:127,cut:60},'virusti'),57,'analog '+(m-3)+'p res 127');}
 /* 라우팅: 톱니 110Hz, cut 50에서 무게중심. ser4(밸런스 0) < ser4(-64, 2극만)  ser6 가장 어둡다 */
 for(const [nm,o] of [['ser4 bal -64 (f1만)',{rout:0,fbal:-64}],['ser4 bal 0 (2+2극)',{rout:0,fbal:0}],['ser4 bal 63 (f2만)',{rout:0,fbal:63}],['ser6 bal 0',{rout:1,fbal:0}],['par4 bal 0',{rout:2,fbal:0}],['ser4 f2 hp',{rout:0,fbal:0,f2m:1,cut2:-20}]]){
  const R=render('vir',B(Object.assign({o1sh:64,cut:50},o)),note(45,0,1),1);const s=spectrum(R.l,SR*.3|0,16384,110);console.log(`  ${nm.padEnd(20)} 무게중심 ${s.cen.toFixed(0)}Hz 배음 ${s.harm.join(' ')}`);}
 /* 포화: OSC VOL 오른쪽 = 포화 이득. 홀수 배음 증가 */
 for(const [sat,ov] of [[0,0],[2,0],[2,63],[4,63],[6,63]]){const R=render('vir',B({o1sh:0,o1ws:0,sat,ovol:ov}),note(45,0,1),1);const s=spectrum(R.l,SR*.3|0,16384,110);console.log(`  sat ${sat} osc vol ${ov}: 사인 입력 배음 ${s.harm.slice(0,5).join(' ')} rms ${stats(R.l,SR*.3|0,SR*.9|0).rms.toFixed(3)}`);}
 /* FM과 싱크 */
 for(const [nm,o] of [['fm 0',{bal:63,o2sh:0,o2ws:0}],['fm 60 pos tri',{bal:63,o2sh:0,o2ws:0,fm:60}],['sync +7',{bal:63,o2st:7,sync:1}]]){const R=render('vir',B(o),note(45,0,1),1);const s=spectrum(R.l,SR*.3|0,16384,110);console.log(`  ${nm.padEnd(14)} 봉우리 ${s.peak.toFixed(0)}Hz 무게중심 ${s.cen.toFixed(0)}Hz`);}
 /* HyperSaw: 밀도 1이면 톱니 하나, 음정 */
 sp=pitch('vir',B({o1md:1,hden:1},'virusti'),57,'hypersaw density 1');if(Math.abs(T.cents(sp.peak,220))>3)bad.push('vir hypersaw pitch');
 for(const d of [1,3.5,9]){const R=render('vir',B({o1md:1,hden:d,hspr:100},'virusti'),note(57,0,1),1);console.log(`  hypersaw density ${d}: rms ${stats(R.l,SR*.3|0,SR*.9|0).rms.toFixed(3)}`);}
 /* 서스테인 타임: -64면 서스테인에서 내려간다 */
 for(const ast of [0,-40,40]){const R=render('vir',B({as:64,ast}),note(57,0,3),3);console.log(`  amp sus time ${ast}: rms at .5/1.5/2.8s ${[.5,1.5,2.8].map(t=>stats(R.l,t*SR|0,(t+.05)*SR|0).rms.toFixed(3)).join(' ')}`);}
 /* 유니슨: 좌우 상관이 1보다 낮아진다 */
 for(const u of [1,4]){const R=render('vir',B({uni:u,udt:40,upan:127}),note(57,0,1.5),1.5);let sl=0,sr=0,lr=0;for(let i=SR*.3|0;i<SR*1.4;i++){sl+=R.l[i]*R.l[i];sr+=R.r[i]*R.r[i];lr+=R.l[i]*R.r[i];}console.log(`  unison ${u}: L/R 상관 ${(lr/Math.sqrt(sl*sr)).toFixed(3)} rms ${stats(R.l).rms.toFixed(3)}`);}
 /* 엔벨로프: 어택 127 = 20초 쪽, 64 ≈ 0.15초 */
 const A=render('vir',B({aa:64}),note(57,0,1),1);console.log('  amp attack 64: rms at .02/.1/.3s',[.02,.1,.3].map(t=>stats(A.l,t*SR|0,(t+.02)*SR|0).rms.toFixed(3)).join(' '));
 return bad;};};
