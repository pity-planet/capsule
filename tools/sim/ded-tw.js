/* Hammond B-3 + Leslie 수치 검사 */
module.exports=T=>{const{render,note,stats,spectrum,pitch,base,SR,CHECK,P}=T;
CHECK.tw=()=>{const bad=[];const B=o=>base('tw','b3',Object.assign({lsl:0,vc:0,perc:0,leak:0,drv:0,click:0},o));
 /* 톤휠 주파수: 기어비 그대로. A4 = 휠 46: 20·88/64·32 = 880? 8' 가운데 A(MIDI 69) → 휠 13+33 = 46 → 440Hz */
 const D0={b1:0,b2:0,b3:8,b4:0,b5:0,b6:0,b7:0,b8:0,b9:0};
 for(const n of [60,64,67,69]){const sp=pitch('tw',B(D0),n,'8\' only');const w=13+(n-36);const k=w-1;const f=20*[85/104,71/82,67/73,105/108,103/100,84/77,74/64,98/80,96/74,88/64,67/46,108/70][k%12]*2*Math.pow(2,Math.floor(k/12));
  console.log(`    휠 ${w} 기어비 ${f.toFixed(3)}Hz, 평균율 대비 ${(1200*Math.log2(f/(440*Math.pow(2,(n-69)/12)))).toFixed(2)}c`);if(Math.abs(T.cents(sp.peak,f))>2)bad.push('tw wheel freq '+n);}
 /* 폴드백: 1' 드로바로 높은 C(MIDI 96)를 치면 휠 13+60+36 = 109 → 97 → 85(4189Hz)로 접힌다 */
 {const sp=pitch('tw',B({b1:0,b2:0,b3:0,b9:8}),96,'1\' top c (폴드백)');console.log(`    기대 ${(20*192*84/77).toFixed(1)}Hz`);if(Math.abs(sp.peak-20*192*84/77)>3)bad.push('tw foldback');}
 /* 드로바 3dB 단계 */
 for(const d of [8,7,4]){const R=render('tw',B({b1:0,b2:0,b3:d}),note(57,0,.5),.5);console.log(`  8' = ${d}: rms ${stats(R.l,SR*.1|0,SR*.4|0).rms.toFixed(4)}`);}
 /* 퍼커션 싱글 트리거: 떨어진 음은 매번, 레가토로 이어 친 두 번째 음은 퍼커션이 거의 없다 */
 {const P3=B({b1:0,b2:0,b3:0,perc:2,pdec:0});/* 드로바를 모두 내려 퍼커션만 듣는다 */const sep=render('tw',P3,[...note(60,0,.3),...note(64,.5,.3)],1);const leg=render('tw',P3,[{k:'on',n:60,v:.8,at:0},{k:'on',n:64,v:.8,at:.5},{k:'off',n:60,at:.55},{k:'off',n:64,at:.8}],1);
  const h=(R,t)=>{const s=spectrum(R.l,(t+.01)*SR|0,4096);return stats(R.l,(t+.005)*SR|0,(t+.05)*SR|0).rms;};
  const a=h(sep,.5),b=h(leg,.5),base0=stats(render('tw',B({b1:8,b2:8,b3:8}),note(64,0,.3),.4).l,SR*.005|0,SR*.05|0).rms;
  console.log(`  perc 두 번째 음 첫 50ms rms: 떼고 침 ${a.toFixed(4)}, 레가토 ${b.toFixed(4)}, 퍼커션 끔 ${base0.toFixed(4)}`);if(!(a>b*1.15))bad.push('tw perc single trigger');}
 /* 퍼커션 켜면 1' 소리가 없다 */
 {const a=render('tw',B({b1:0,b2:0,b3:0,b9:8,perc:0}),note(60,0,.4),.5),b=render('tw',B({b1:0,b2:0,b3:0,b9:8,perc:1,pdec:1}),note(60,0,.4),.5);const s=spectrum(b.l,SR*.1|0,8192);
  console.log(`  1' 단독: 퍼커션 끔 rms ${stats(a.l,SR*.1|0,SR*.35|0).rms.toFixed(4)}, 켬(2nd) 봉우리 ${s.peak.toFixed(0)}Hz (1' 2093Hz 대신 4' 523Hz)`);if(Math.abs(s.peak-523)>15)bad.push('tw perc cancels 1\'');}
 /* 키 클릭: 접점 바운스가 만드는 고역 성분. click 0 / 1의 첫 5ms 무게 중심 */
 for(const c of [0,1]){const R=render('tw',B({b1:0,b2:0,b3:8,click:c}),note(48,0,.3),.4);const s=spectrum(R.l,0,512);console.log(`  click ${c}: 첫 10ms 무게 중심 ${s.cen.toFixed(0)}Hz`);}
 /* 비브라토 V3: 6.87Hz로 음높이가 흔들린다 */
 {const R=render('tw',B({b1:0,b2:0,b3:8,vc:3}),note(81,0,1.5),1.5);const fs=[];for(let i=0;i<14;i++)fs.push(spectrum(R.l,(.3+i*.0104)*SR|0,2048).peak);console.log(`  v3: 봉우리 ${Math.min(...fs).toFixed(0)}–${Math.max(...fs).toFixed(0)}Hz`);}
 /* Leslie: 트레몰로에서 좌우 진폭이 6.7Hz 근처로 흔들리고, 코랄은 느리다. 가속 시간 */
 for(const sp of [1,2]){const R=render('tw',base('tw','b3',{lsl:1,lsp:sp,vc:0,perc:0,drv:0,b4:8}),note(69,0,4),4);const env=[];const N=Math.floor(SR*.005);for(let i=SR*2.5|0;i<SR*3.9;i+=N)env.push(stats(R.l,i,i+N).rms);
  const m=env.reduce((a,b)=>a+b)/env.length;let cr=0;for(let i=1;i<env.length;i++)if((env[i-1]-m)*(env[i]-m)<0)cr++;console.log(`  leslie ${sp===2?'tremolo':'chorale'}: 왼쪽 진폭 흔들림 약 ${(cr/2/1.4).toFixed(2)}Hz`);}
 return bad;};};
