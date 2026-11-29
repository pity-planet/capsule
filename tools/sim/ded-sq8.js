/* SQ-80 / ESQ-1 수치 검사 */
module.exports=T=>{const{render,note,stats,spectrum,pitch,selfOsc,base,SR,CHECK}=T;
CHECK.sq8=()=>{const bad=[];const B=o=>base('sq8','sq80',Object.assign({ffr:127,fmb:0,fkb:0,e41:63,e42:63,e43:63,e4a:0,e4d:10},o));
 for(const w of [0,2,3,11]){const sp=pitch('sq8',B({o1w:w}),57,'wave '+w);if(Math.abs(T.cents(sp.peak,220))>3&&w!==11)bad.push('sq8 pitch '+w);}
 /* DOC 영차 유지: 26.3kHz 표본율의 영상 성분이 출력에 남는다(사인 220Hz → 26100Hz → 48kHz에서 21.9kHz로 접힘) */
 {const R=render('sq8',B({o1w:2}),note(57,0,1),1);const n=16384,a=SR*.2|0;const re=new Float64Array(n),im=new Float64Array(n);for(let i=0;i<n;i++)re[i]=R.l[a+i]*(.5-.5*Math.cos(2*Math.PI*i/n));
  /* 간단 DFT 두 지점 */const bin=f=>{let x=0,y=0;for(let i=0;i<n;i++){const ph=2*Math.PI*f*i/SR;x+=re[i]*Math.cos(ph);y+=re[i]*Math.sin(ph);}return Math.hypot(x,y);};
  const doc=7159090/8/34;const img=Math.abs(SR-(doc-220));console.log(`  doc ${doc.toFixed(0)}Hz, 영상 ${img.toFixed(0)}Hz: ${(20*Math.log10(bin(img)/bin(220))).toFixed(1)}dB (기본음 대비)`);}
 /* 필터: Q 31에서 발진 직전(울림), 컷오프 노브 단조 */
 let last=0;for(const f of [40,60,80,100]){const R=render('sq8',B({o1w:0,ffr:f}),note(45,0,.6),.6);const s=spectrum(R.l,SR*.2|0,8192);console.log(`  freq ${f}: 무게 중심 ${s.cen.toFixed(0)}Hz`);if(s.cen<last)bad.push('sq8 filter');last=s.cen;}
 {const R=render('sq8',B({o1w:2,ffr:70,fq:31}),note(45,0,.6),.6);const s=spectrum(R.l,SR*.2|0,8192,0,300);console.log(`  q31 freq70: 봉우리 ${s.peak.toFixed(0)}Hz (공칭 ${(25*Math.pow(2,70/12)).toFixed(0)}Hz)`);}
 /* 엔벨로프 시간 T 30, 40, 50 (근사 곡선: 0.002·1.17^T초) */
 for(const t of [30,40,50]){const R=render('sq8',B({o1w:2,e4a:t,e4d:0}),note(57,0,4),4);const fin=stats(R.l,SR*3.6|0,SR*3.8|0).rms;let tt=-1;for(let i=0;i<SR*3.5;i+=96)if(stats(R.l,i,i+480).rms>=fin*.95){tt=i/SR;break;}console.log(`  t1 ${t}: 95% ${(tt*1000).toFixed(0)}ms (곡선 ${(2*Math.pow(1.17,t)).toFixed(0)}ms)`);}
 /* AM: 발진기 1(사인, 7반음 위)이 2의 진폭을 바꾸면 합·차 측대역 */
 {const R=render('sq8',B({o1w:2,o1s:7,o2w:2,a1l:0,a2l:63,qam:1}),note(57,0,.6),.6);const s=spectrum(R.l,SR*.2|0,16384);console.log(`  am: 봉우리 ${s.peak.toFixed(0)}Hz 무게 중심 ${s.cen.toFixed(0)}Hz`);}
 /* SYNC: 발진기 2를 한 옥타브 위로 두고 싱크하면 주기는 발진기 1(220Hz) */
 {const s=pitch('sq8',B({o1w:0,a1l:0,o2w:0,o2o:1,o2s:5,a2l:63,qsync:1}),57,'sync osc2 +17');if(Math.max(...s.harm)>20)bad.push('sq8 sync');}
 /* 트랜지언트(SQ-80 pick): 한 번만 재생, 0.3초 뒤에는 거의 없다 */
 {const R=render('sq8',B({o1w:37}),note(60,0,1),1);const a=stats(R.l,0,SR*.05|0).rms,b=stats(R.l,SR*.4|0,SR*.5|0).rms;console.log(`  pick 트랜지언트: 처음 ${a.toFixed(4)}, 0.4s ${b.toFixed(5)}`);if(!(a>b*20))bad.push('sq8 one-shot');}
 return bad;};};
