/* D-50 수치 검사 */
module.exports=T=>{const{render,note,stats,spectrum,pitch,base,SR,CHECK}=T;
CHECK.d50=()=>{const bad=[];const B=o=>base('d50','d50',Object.assign({rv:0,tuct:0,tlct:0,u1fd:0,u2fd:0,u1cf:100,u2cf:100,tubl:0},o));
 const sp=pitch('d50',B({}),57,'wg saw');if(Math.abs(T.cents(sp.peak,220))>3)bad.push('d50 pitch');
 pitch('d50',B({u1wf:0}),57,'wg squ (홀수 배음)');
 /* TVF: 컷오프 단조, 공진 */
 let last=0;for(const c of [20,40,60,80]){const R=render('d50',B({u1cf:c}),note(45,0,.6),.6);const s=spectrum(R.l,SR*.2|0,8192);console.log(`  cutoff ${c}: 무게 중심 ${s.cen.toFixed(0)}Hz`);if(s.cen<last)bad.push('d50 tvf');last=s.cen;}
 {const R=render('d50',B({u1cf:55,u1rs:30,u1kf:0}),note(45,0,.6),.6);const s=spectrum(R.l,SR*.2|0,8192,0,300);console.log(`  reso 30 cutoff 55: 봉우리 ${s.peak.toFixed(0)}Hz (공칭 ${(30*Math.pow(2,.55*9.4)).toFixed(0)}Hz)`);}
 /* PCM 파셜은 TVF를 지나지 않는다: 스트럭처 3(P+S)에서 파셜1 컷오프를 바꿔도 같다 */
 {const a=render('d50',B({tust:3,u1pc:11,u1cf:10}),note(57,0,.4),.4),b=render('d50',B({tust:3,u1pc:11,u1cf:100}),note(57,0,.4),.4);const d=Math.abs(stats(a.l).rms-stats(b.l).rms);console.log(`  pcm 파셜 컷오프 무관: rms 차 ${d.toFixed(5)}`);if(d>1e-3)bad.push('d50 pcm through tvf');}
 /* 링 모듈레이터(스트럭처 2): 파셜2 자리에 곱. 220Hz × 7반음 위 사각 → 합·차 성분 */
 {const R=render('d50',B({tust:2,tubl:100,u1wf:0,u2wf:0,u2co:7}),note(57,0,.5),.5);const s=spectrum(R.l,SR*.15|0,16384);console.log(`  ring: 봉우리 ${s.peak.toFixed(0)}Hz (차 ${(220*Math.pow(2,7/12)-220).toFixed(0)} / 합 ${(220*Math.pow(2,7/12)+220).toFixed(0)}Hz 근처)`);}
 /* TVA 엔벨로프 시간: T1 = 40, 60, 80 */
 for(const t of [40,60,80]){const R=render('d50',B({u1a1:t,u1b1:100,u1a2:0,u1a3:0,u1a4:0,u1bs:100}),note(57,0,6),6);const fin=stats(R.l,SR*5.5|0,SR*5.6|0).rms;let tt=-1;for(let i=0;i<SR*5.4;i+=96)if(stats(R.l,i,i+480).rms>=fin*.9){tt=i/SR;break;}console.log(`  tva t1 ${t}: 90% ${(tt*1000).toFixed(0)}ms (곡선 ${(1.2*Math.pow(1.105,t)).toFixed(0)}ms)`);}
 /* 키 모드: dual은 두 톤, split은 아래 로어만 */
 for(const km of [0,1,2]){const R=render('d50',B({km,sp:60,tlbl:0}),note(48,0,.4),.4);console.log(`  key mode ${km} c3: rms ${stats(R.l).rms.toFixed(4)}`);}
 /* 코러스: 좌우 상관 */
 for(const ct of [0,1,8]){const R=render('d50',B({tuct:ct,tucb:60,tucd:70}),note(57,0,1.5),1.5);let sl=0,sr=0,lr=0;for(let i=SR*.3|0;i<SR*1.4;i++){sl+=R.l[i]**2;sr+=R.r[i]**2;lr+=R.l[i]*R.r[i];}console.log(`  chorus ${ct}: L/R 상관 ${(lr/Math.sqrt(sl*sr)).toFixed(3)}`);}
 /* 리버브: 꼬리 */
 for(const rv of [0,2,12,15]){const R=render('d50',B({rv,rb:80,u1a5:5}),note(57,0,.3),1.5);console.log(`  reverb ${rv}: 떼고 0.5s 뒤 rms ${stats(R.l,SR*.8|0,SR*.9|0).rms.toFixed(5)}`);}
 return bad;};};
