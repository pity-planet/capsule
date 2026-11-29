/* AY-3-8910 / YM2149 수치 검사 */
module.exports=T=>{const{render,note,stats,spectrum,pitch,base,SR,CHECK}=T;
CHECK.ay8=()=>{const bad=[];const B=o=>base('ay8','psg',Object.assign({ster:0},o));
 /* 음정: 220Hz는 TP = round(1773400/(16·220)) = 504 → 219.91Hz */
 const sp=pitch('ay8',B({}),57,'square a3');const want=1773400/(16*504);console.log(`  기대 ${want.toFixed(2)}Hz (TP 504)`);if(Math.abs(T.cents(sp.peak,want))>3)bad.push('ay8 pitch');
 /* 높은 음은 12비트 주기 정수라 계단이 생긴다: c8 = 4186Hz → TP 26 → 4263Hz */
 const hi=pitch('ay8',B({}),108,'c8 (계단)');console.log(`  기대 ${(1773400/(16*26)).toFixed(0)}Hz`);
 /* 사각파 홀수 배음: 2배음은 매우 작고 3배음은 약 -9.5dB */
 if(!(sp.harm[1]<-30&&Math.abs(sp.harm[2]+9.5)<2))bad.push('ay8 square harmonics');
 /* 하드웨어 엔벨로프 톱니(모양 8): EP=600 → 1773400/(256·600) = 11.55Hz 주기 */
 {const R=render('ay8',B({hwe:1,esh:8,emd:0,ep:600}),note(57,0,1.5),1.6);let mx=0,mn=1,prev=0,ups=0;const env=[];
  /* 50ms마다 rms로 엔벨로프를 본다 */for(let i=0;i<30;i++){env.push(stats(R.l,(.2+i*.01)*SR|0,(.21+i*.01)*SR|0).rms);}
  let jumps=0;for(let i=1;i<env.length;i++)if(env[i]>env[i-1]*3)jumps++;console.log(`  env saw ep600: 0.2–0.5s 사이 되감김 ${jumps}번 (기대 약 ${(0.3*1773400/(256*600)).toFixed(1)})`);if(Math.abs(jumps-3.46)>1.6)bad.push('ay8 env period');}
 /* 버저 베이스: 톤×비율 모드. 모양 8, 비율 1 → 엔벨로프 톱니가 톤 주기와 같은 주기로(기본음이 그대로) */
 {const R=render('ay8',B({chip:1,clk:3,hwe:1,esh:8,emd:1,er:0,ton:0}),note(45,0,1),1);const s=spectrum(R.l,SR*.3|0,16384,110,40);const TP=Math.round(2e6/(16*110)),EP=Math.round(TP/16);
  console.log(`  buzzer: TP ${TP} EP ${EP} → 엔벨로프 ${(2e6/(256*EP)).toFixed(2)}Hz, 측정 봉우리 ${s.peak.toFixed(2)}Hz 배음 ${s.harm.join(' ')}`);if(Math.abs(s.peak-2e6/(256*EP))>1)bad.push('ay8 buzzer');}
 /* 노이즈: 17비트 LFSR 한 바퀴 131071 */
 {let lf=1,n=0;do{const b=(lf^(lf>>3))&1;lf=(lf>>1)|(b<<16);n++;}while(lf!==1&&n<300000);console.log(`  lfsr 주기 ${n} (기대 131071)`);if(n!==131071)bad.push('ay8 lfsr');}
 {const R=render('ay8',B({ton:0,non:1,np:1}),note(57,0,.5),.6);const s=spectrum(R.l,SR*.1|0,8192);console.log(`  noise np1 무게 중심 ${s.cen.toFixed(0)}Hz`);}
 /* DAC 단계: 볼륨 15 → 14는 AY 약 -1.8dB, 8 → 7은 약 -1.5dB, YM 엔벨로프는 32단 */
 for(const[c,l]of[[0,15],[0,14],[0,8],[0,7],[1,15],[1,14]]){const R=render('ay8',B({chip:c,lvl:l}),note(57,0,.4),.5);console.log(`  ${c?'ym':'ay'} vol ${l}: rms ${stats(R.l,SR*.1|0,SR*.35|0).rms.toFixed(4)}`);}
 /* 채널 3개: 네 번째 음은 가장 오래된 음을 뺏는다 */
 {const ev=[...note(48,0,1),...note(52,.05,1),...note(55,.1,1),...note(60,.15,1)];const R=render('ay8',B({}),ev,.5);console.log(`  4음 동시: 남은 보이스 ${R.S.vs.filter(v=>!v.dead).length} (기대 3)`);}
 /* 아르페지오: 프레임(50Hz)마다 음이 바뀐다 */
 {const ev=[...note(48,0,1),...note(52,0,1),...note(55,0,1)];const R=render('ay8',B({arpf:1}),ev,1);const fr=[0,1,2,3,4,5].map(i=>spectrum(R.l,(.3+i*.02+.004)*SR|0,512).peak.toFixed(0));console.log('  arp 20ms 창 봉우리',fr.join(' '));}
 return bad;};};
