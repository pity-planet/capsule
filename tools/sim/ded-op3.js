/* OPL3 수치 검사 */
module.exports=T=>{const{render,note,stats,spectrum,pitch,base,SR,CHECK}=T;
CHECK.op3=()=>{const bad=[];const B=o=>base('op3','opl3',o);
 /* 음정: F-number 정수. 220Hz → 블록 3, F-num = round(220·2^20/49716/8) = 580 → 219.93Hz */
 const fn=Math.round(220*1048576/49716/8),want=fn*49716*8/1048576;
 const sp=pitch('op3',B({tl1:63}),57,'sine carrier');console.log(`  fnum ${fn} → ${want.toFixed(2)}Hz`);if(Math.abs(T.cents(sp.peak,want))>3)bad.push('op3 pitch');
 /* 변조 깊이: TL1 0(최대)에서 2op FM 스펙트럼이 넓어야 한다(±4주기). TL1 24, 40 비교 */
 for(const tl of [0,12,24,40,63]){const R=render('op3',B({tl1:tl,fb:0}),note(57,0,.6),.6);const s=spectrum(R.l,SR*.15|0,8192,220);console.log(`  tl1 ${tl}: 무게 중심 ${s.cen.toFixed(0)}Hz 배음 ${s.harm.slice(0,6).join(' ')}`);}
 /* 파형 8가지: 반파 정류는 직류와 짝수 배음, 사각은 홀수 배음, 로그 톱니 */
 for(let w=0;w<8;w++){const R=render('op3',B({tl1:63,w2:w}),note(57,0,.6),.6);const s=spectrum(R.l,SR*.15|0,8192,220);console.log(`  wave ${w}: 배음 ${s.harm.join(' ')}`);}
 /* 엔벨로프 시간: 디케이 레이트 → 감쇠 기울기. DR 4, SL 15(93dB), 타악형. ymfm 식 기대: 레이트 16 → 1023 단위에 2^(11-4)·... */
 for(const dr of [3,5,7]){/* 220Hz: 블록 3, fnum 580(bit9=1) → 키코드 7, KSR 끔이면 7>>2 = 1이 레이트에 더해진다 */const rate=4*dr+1;const per=Math.pow(2,11-(rate>>2));const avg=[4,5,6,7][rate&3]/8;const dbps=avg/per*O3FSj*0.09375;
  const Tm=Math.min(1,30/dbps);const R=render('op3',B({tl1:63,dr2:dr,sl2:15,egt2:0}),note(57,0,3),3);const a=stats(R.l,SR*.1|0,SR*.12|0).rms,b=stats(R.l,SR*(.1+Tm)|0,SR*(.12+Tm)|0).rms;
  const m=20*Math.log10(b/a)/Tm;console.log(`  dr ${dr}: ${m.toFixed(1)}dB/s (ymfm 식 ${(-dbps).toFixed(1)}dB/s)`);if(Math.abs(m+dbps)>dbps*.08)bad.push('op3 decay rate '+dr);}
 /* 어택: AR 15는 즉시, AR 8은 지수 곡선 */
 for(const ar of [15,10,6]){const R=render('op3',B({tl1:63,ar2:ar}),note(57,0,1.5),1.5);const fin=stats(R.l,SR*1.2|0,SR*1.3|0).rms;let t=-1;for(let i=0;i<SR;i+=48)if(stats(R.l,i,i+240).rms>fin*.9){t=i/SR;break;}console.log(`  ar ${ar}: 90% ${(t*1000).toFixed(1)}ms`);}
 /* 비브라토 14센트, AM 4.8dB */
 {const R=render('op3',B({tl1:63,vb2:1,dvb:1}),note(81,0,1.2),1.2);const fs=[];for(let i=0;i<12;i++)fs.push(spectrum(R.l,(.2+i*.0137)*SR|0,4096).peak);const mn=Math.min(...fs),mx=Math.max(...fs);console.log(`  vib 14c: 봉우리 ${mn.toFixed(1)}–${mx.toFixed(1)}Hz (${(1200*Math.log2(mx/mn)).toFixed(1)}센트 폭)`);}
 {const R=render('op3',B({tl1:63,am2:1,dam:1}),note(57,0,1.2),1.2);const lv=[];for(let i=0;i<30;i++)lv.push(stats(R.l,(.2+i*.03)*SR|0,(.22+i*.03)*SR|0).rms);console.log(`  am 4.8db: 깊이 ${(20*Math.log10(Math.max(...lv)/Math.min(...lv))).toFixed(2)}dB`);}
 /* 4op: 채널 6개 */
 {const ev=[];for(let i=0;i<8;i++)ev.push(...note(48+i*2,i*.02,1));const R=render('op3',B({con:2}),ev,.4);console.log(`  4op 8음: 남은 보이스 ${R.S.vs.filter(v=>!v.dead).length} (기대 6)`);}
 return bad;};};
const O3FSj=49716;
