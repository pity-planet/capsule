/* OB-Xa 수치 검사 */
module.exports=T=>{const{render,note,stats,spectrum,selfOsc,pitch,base,SR,CHECK}=T;
CHECK.obx=()=>{const bad=[];const B=o=>base('obx','obxd',Object.assign({det:0,o2d:0,o2s:0,fmod:0,cut:10,res:0,kbd:0},o));
 let sp=pitch('obx',B({}),57,'osc 1 saw 8\'');if(Math.abs(T.cents(sp.peak,220))>3)bad.push('obx pitch');
 sp=pitch('obx',B({o1r:1}),57,'osc 1 16\' (110)');if(Math.abs(T.cents(sp.peak,110))>3)bad.push('obx range');
 sp=pitch('obx',B({o1s:0,o2s:1,o2f:7}),57,'osc 2 +7 (329.6)');if(Math.abs(T.cents(sp.peak,329.63))>3)bad.push('obx osc2');
 /* 동기: OSC 2(+7)가 OSC 1에 동기되면 기본음은 OSC 1 */
 sp=pitch('obx',B({o1s:0,o2s:1,o2f:7,sync:1}),45,'sync osc2 to osc1 (110)');if(Math.abs(T.cents(sp.peak,110))>5)bad.push('obx sync');
 /* 4극: 자기 발진, 2극과 SVF: 자기 발진 없음 */
 for(const [ft,nm] of [[1,'4 pole'],[0,'2 pole'],[2,'ob-x svf']]){const r=selfOsc('obx',B({o1s:0,res:10,cut:5,ft,kbd:1}),57,nm);
  if(ft===1&&r.rms<.005)bad.push('obx no self-osc 4p');if(ft!==1&&r.rms>.003)bad.push('obx self-osc '+nm);}
 {const fs=[];for(const n of [45,57,69])fs.push(selfOsc('obx',B({o1s:0,res:10,cut:5,ft:1,kbd:1}),n,'kbd n'+n).f);console.log(`  kbd tracking ${(1200*Math.log2(fs[1]/fs[0])).toFixed(0)}c ${(1200*Math.log2(fs[2]/fs[1])).toFixed(0)}c`);}
 /* 기울기: 컷오프 1옥타브 위 배음 감쇠. 2극 약 -12dB, 4극 약 -24dB (110Hz 톱니, 컷오프 440Hz 부근) */
 for(const ft of [0,1,2]){const R=render('obx',B({ft,cut:4.45,res:0,o1r:1}),note(57,0,1),1);const s=spectrum(R.l,SR*.3|0,16384,110);console.log(`  ft ${['2p','4p','svf'][ft]}: 4·8·16배음(110Hz 기준) ${s.harm[3]} ${s.harm[7]} dB`);}
 /* ENV → OSC 2 + SYNC: 무게 중심이 시간에 따라 내려간다 */
 {const R=render('obx',B({o1s:0,o2s:1,sync:1,oen:1,oea:6,fd:6,fs:0}),note(45,0,1.5),1.5);console.log('  env→osc2 sync centroid Hz .02/.3/1.2s:',[.02,.3,1.2].map(t=>spectrum(R.l,t*SR|0,4096).cen.toFixed(0)).join(' '));}
 /* 유니즌 8보이스, voice detune 6 */
 {const R=render('obx',B({uni:1,det:6}),note(45,0,1.5),1.5);console.log('  unison 8 rms',stats(R.l,SR*.3|0,SR*1.3|0).rms.toFixed(3),'vs single',stats(render('obx',B({}),note(45,0,1.5),1.5).l,SR*.3|0,SR*1.3|0).rms.toFixed(3));}
 return bad;};};
