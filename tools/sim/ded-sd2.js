/* SID 수치 검사 */
module.exports=T=>{const{render,note,stats,spectrum,pitch,base,SR,CHECK}=T;
CHECK.sd2=()=>{const bad=[];const B=o=>base('sd2','sid',Object.assign({fmode:0},o));
 /* 음정: 16비트 주파수 레지스터 정수 */
 const sp=pitch('sd2',B({wf:1}),57,'saw a3');const Fn=Math.round(220*16777216/985248);const want=Fn*985248/16777216;console.log(`  Fn ${Fn} → ${want.toFixed(3)}Hz`);if(Math.abs(T.cents(sp.peak,want))>3)bad.push('sd2 pitch');
 pitch('sd2',B({wf:0}),57,'tri (홀수 배음 -19dB, -28dB)');pitch('sd2',B({wf:2,pw:2048}),57,'pulse 50%');
 /* ADSR 시간: 어택 2(16ms), 디케이 표는 3배. 어택 8 = 100ms에 255 */
 for(const a of [2,8,10]){const R=render('sd2',B({wf:1,sa:a,sd:0,ss:15,sr:0}),note(45,0,1.5),1.6);let t=-1;const fin=stats(R.l,SR*1.2|0,SR*1.3|0).rms;for(let i=0;i<SR*1.2;i+=48){if(stats(R.l,i,i+480).rms>=fin*.95){t=i/SR;break;}}
  console.log(`  attack ${a}: 95% 도달 ${(t*1000+5).toFixed(0)}ms (데이터시트 ${[2,8,16,24,38,56,68,80,100,250,500,800,1000,3000,5000,8000][a]}ms)`);}
 /* 디케이 지수 구간: 디케이 9(750ms)에서 반감 지점 */
 {const R=render('sd2',B({wf:1,sa:0,sd:9,ss:0}),note(45,0,2),2);const lv=[.05,.2,.4,.75].map(t=>stats(R.l,t*SR|0,(t+.02)*SR|0).rms.toFixed(4));console.log('  decay 9 rms .05/.2/.4/.75s',lv.join(' '));}
 /* ADSR 지연 버그: 릴리스 9(주기 977)로 0까지 내린 뒤 어택 0(주기 9)으로 다시 켜면 비율 카운터가 9를 지나쳐 있어 0x7fff까지 돌아야 한다(최대 33ms) */
 {const ev=[];for(let i=0;i<6;i++)ev.push(...note(45,i*1.3,.05));const R=render('sd2',B({wf:1,sa:0,sd:0,ss:15,sr:9}),ev,7.9);const st=[];for(let i=0;i<6;i++){const a=(i*1.3)*SR|0;let d=-1;for(let j=a;j<a+SR*.06;j+=12){if(Math.abs(R.l[j])>.01){d=(j-a)/SR*1000;break;}}st.push(d.toFixed(1));}
  console.log('  재트리거 시작 지연 ms',st.join(' '));if(!st.some(x=>+x>3))bad.push('sd2 adsr delay bug missing');}
 /* 6581 엔벨로프 직류 이동(툭): 톱니 평균(0x800)과 DAC 영점(0x380)의 차이가 엔벨로프를 따라 움직인다. 첫 15ms 평균 */
 for(const c of [0,1]){const R=render('sd2',B({chip:c,wf:1,sa:0,sd:0,ss:15}),note(45,0,.3),.5);console.log(`  ${c?'8580':'6581'} 게이트 직후 직류(15ms 평균): ${stats(R.l,0,SR*.015|0).dc.toFixed(4)}`);}
 /* 필터: 6581과 8580의 FC 곡선 */
 for(const c of [0,1])for(const fc of [0,512,1024,1536,2047]){const f=c?30+fc*5.8:220+17780*Math.pow(fc/2047,3.2);const R=render('sd2',base('sd2','sid',{chip:c,wf:3,fmode:1,fc,fres:0,sa:0,ss:15}),note(100,0,.6),.6);const s=spectrum(R.l,SR*.1|0,16384);console.log(`  ${c?'8580':'6581'} fc ${fc}: 공칭 ${f.toFixed(0)}Hz 무게 중심 ${s.cen.toFixed(0)}Hz`);}
 /* 공진 15에서 노이즈가 컷오프 근처에 모이는지 */
 {const R=render('sd2',base('sd2','sid',{chip:1,wf:3,fmode:2,fc:300,fres:15,sa:0,ss:15}),note(60,0,.6),.6);const s=spectrum(R.l,SR*.1|0,16384,0,200);console.log(`  8580 bp fc300 res15: 봉우리 ${s.peak.toFixed(0)}Hz (공칭 ${30+300*5.8}Hz)`);}
 /* 결합 파형: 6581은 8580보다 작다 */
 for(const c of [0,1]){const R=render('sd2',B({chip:c,wf:4}),note(57,0,.5),.5);const R2=render('sd2',B({chip:c,wf:1}),note(57,0,.5),.5);console.log(`  ${c?'8580':'6581'} saw+tri rms ${stats(R.l,SR*.1|0).rms.toFixed(4)} (saw ${stats(R2.l,SR*.1|0).rms.toFixed(4)})`);}
 /* 노이즈 LFSR 주기 2^23-1 */
 {let l=0x7ffff8,n=0;const s0=l;do{l=((l<<1)|(((l>>22)^(l>>17))&1))&0x7fffff;n++;}while(l!==s0&&n<9e6);console.log(`  lfsr 주기 ${n} (기대 8388607)`);if(n!==8388607)bad.push('sd2 lfsr');}
 /* 싱크: 정수 비율이면 아무 변화가 없으므로 1.5배로. 주기는 소스(음높이 110Hz)를 따라야 한다: 기본음 대비 다른 배음이 20dB 넘게 크면 안 된다 */
 {const s=pitch('sd2',B({wf:1,sync:1,mods:1,mr:2}),45,'sync 비율 1.5배 (기본 110Hz)');if(Math.max(...s.harm)>20)bad.push('sd2 sync period');}
 return bad;};};
