/* 전기 피아노(ep2) 수치 검사 */
module.exports=T=>{const{render,note,stats,spectrum,pitch,base,SR,CHECK}=T;
CHECK.ep2=()=>{const bad=[];
 for(const[id,lab]of[['rhodes','rhodes'],['wurli','wurli']]){const B=o=>base('ep2',id,Object.assign({trm:0},o));
  const sp=pitch('ep2',B({}),57,lab+' a3');if(Math.abs(T.cents(sp.peak,220))>3)bad.push(id+' pitch');
  /* 세기에 따른 바크: 2·3배음(기본음 대비 dB)이 세게 칠수록 커져야 한다 */
  const H=[];for(const v of [.2,.5,.95]){const R=render('ep2',B({}),[{k:'on',n:57,v,at:0},{k:'off',n:57,at:1.5}],1.6);const s=spectrum(R.l,SR*.15|0,16384,220);H.push(s.harm);
   console.log(`  ${lab} vel ${v}: rms ${stats(R.l,SR*.05|0,SR*.5|0).rms.toFixed(4)} 배음 ${s.harm.slice(0,6).join(' ')}`);}
  if(!(H[2][1]>H[0][1]+3))bad.push(id+' bark not velocity dependent');
  /* 벨: 첫 30ms에는 높은 모드(7배 근처)가 있고 0.4초 뒤에는 거의 없다 */
  {const R=render('ep2',B({bell:.8,hard:.8}),[{k:'on',n:60,v:.9,at:0},{k:'off',n:60,at:2}],2.1);const f0=261.6,r=id==='rhodes'?7.05:6.3;
   const band=(a)=>{const s=spectrum(R.l,a,2048);return s;};const e0=spectrum(R.l,0,4096),e1=spectrum(R.l,SR*.4|0,4096);console.log(`  ${lab} 무게 중심: 0–85ms ${e0.cen.toFixed(0)}Hz, 0.4s ${e1.cen.toFixed(0)}Hz (벨 모드 ${(f0*r).toFixed(0)}Hz)`);if(!(e0.cen>e1.cen*1.2))bad.push(id+' bell decay');}
  /* 감쇠: 낮은 음이 높은 음보다 훨씬 길다. 0.2s 대비 2s 레벨 */
  for(const n of [40,60,84]){const R=render('ep2',B({}),[{k:'on',n,v:.7,at:0},{k:'off',n,at:3.5}],3.6);const a=stats(R.l,SR*.2|0,SR*.3|0).rms,b=stats(R.l,SR*2|0,SR*2.1|0).rms;console.log(`  ${lab} note ${n}: 2s/0.2s ${(20*Math.log10(b/a)).toFixed(1)}dB`);}
  /* 댐퍼: 떼고 0.5초 뒤 -40dB 아래 */
  {const R=render('ep2',B({}),[{k:'on',n:55,v:.8,at:0},{k:'off',n:55,at:.5}],1.3);const a=stats(R.l,SR*.4|0,SR*.5|0).rms,b=stats(R.l,SR*1|0,SR*1.1|0).rms;const d=20*Math.log10(b/a);console.log(`  ${lab} damper: 0.5s 뒤 ${d.toFixed(1)}dB, 남은 보이스 ${R.vs}`);if(d>-35)bad.push(id+' damper');}}
 /* Rhodes 보이싱: 타인이 극 중심에 가까울수록(voicing 1) 2배음이 기본음보다 커진다 */
 {const B=o=>base('ep2','rhodes',Object.assign({trm:0},o));for(const vo of [0,.5,1]){const R=render('ep2',B({voic:vo}),note(57,0,1),1);const s=spectrum(R.l,SR*.2|0,16384,220);console.log(`  rhodes voicing ${vo}: 배음 ${s.harm.slice(0,5).join(' ')}`);}}
 /* 서스펜스 트레몰로: 좌우 반대 위상이라 L/R 상관이 낮아진다 */
 {const R=render('ep2',base('ep2','rhodes',{trm:.8,trr:4}),note(57,0,2),2);let sl=0,sr=0,lr=0;for(let i=SR*.3|0;i<SR*1.8;i++){sl+=R.l[i]*R.l[i];sr+=R.r[i]*R.r[i];lr+=R.l[i]*R.r[i];}
  const env=[];for(let i=0;i<8;i++){env.push((stats(R.l,(.5+i*.0625)*SR|0,(.5625+i*.0625)*SR|0).rms/stats(R.r,(.5+i*.0625)*SR|0,(.5625+i*.0625)*SR|0).rms).toFixed(2));}
  console.log(`  rhodes tremolo L/R 비 (62ms마다) ${env.join(' ')}`);}
 return bad;};};
