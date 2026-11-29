/* CS-80 수치 검사: 두 채널, IL/AL 필터 엔벨로프, 터치, 링 모듈레이터, 서브 오실레이터 */
module.exports=T=>{const{render,note,stats,spectrum,selfOsc,pitch,base,SR,CHECK}=T;
const t40=x=>{const q=stats(x,0,480).pk;for(let i=0;i<x.length;i+=480)if(stats(x,i,i+480).pk<q*.01)return i/SR;return -1;};
CHECK.cs8=()=>{const bad=[];const B=o=>base('cs8','cs80',Object.assign({mix:0,lp1:10,lp2:10,hp1:0,hp2:0,il1:0,al1:0,il2:0,al2:0,va1:0,va2:0,vs1:10,vs2:10,lv1:10,lv2:10,tb1:0,tb2:0,res:0,lr1:0,lr2:0},o));
 const sp=pitch('cs8',B(),57,'ch i saw 8\'');if(Math.abs(T.cents(sp.peak,220))>3)bad.push('cs8 pitch');
 const s2=pitch('cs8',B({mix:10,sw2:10,sq2:0,det:0,ft2:2}),57,"ch ii saw 4' (기대 440)");if(Math.abs(T.cents(s2.peak,440))>3)bad.push('cs8 ch2 pitch');
 pitch('cs8',B({sw1:0,sq1:10,pw1:0}),57,'ch i square pw 0 = 50%');pitch('cs8',B({sw1:0,sq1:10,pw1:10}),57,'ch i pw 10 = 90%');
 pitch('cs8',B({sw1:0,sn1:10,lp1:0}),57,'ch i sine (lpf 0이어도 들림)');
 /* 필터 엔벨로프: LPF 4, IL 6 AL 8, A 5 D 6 R 5. 무게 중심의 시간 변화(시작 낮음 → 어택 위 → 슬라이더 자리 → 떼면 IL로) */
 {const R=render('cs8',B({lp1:4,il1:6,al1:8,fa1:5,fd1:6,fr1:5,vr1:7}),note(45,0,2),3);console.log('  f.env 무게 중심 Hz at 0 .05 .15 .4 1 1.9 / 뗀 뒤 2.1 2.4s:',[0,.05,.15,.4,1,1.9,2.1,2.4].map(t=>spectrum(R.l,t*SR|0,2048).cen.toFixed(0)).join(' '));}
 /* 공진: 최대에서도 계속 울지 않음(근사), HPF 공진 */
 selfOsc('cs8',B({_mute:1,lr1:10,res:10,lp1:5}),57,'lpf res max (계속 울지 않음)');
 for(const r of [0,5,10]){const R=render('cs8',B({lp1:4.5,lr1:r}),note(45,0,1),1);const s=spectrum(R.l,SR*.3|0,16384,110);console.log(`  lpf res ${r}: 무게 중심 ${s.cen.toFixed(0)}Hz 배음 ${s.harm.join(' ')}`);}
 for(const h of [0,4,7]){const R=render('cs8',B({hp1:h}),note(45,0,1),1);console.log(`  hpf ${h}: 기본음 대비 4배음 ${spectrum(R.l,SR*.3|0,16384,110).harm[3]}dB`);}
 /* 터치: 레벨 5 + 터치 레벨 5, 세기 1 vs .3. 터치 브릴리언스는 무게 중심 */
 {const a=render('cs8',B({lv1:5,tl1:5,tb1:5,lp1:4}),[{k:'on',n:57,v:1,at:0},{k:'off',n:57,at:.5}],.6),b=render('cs8',B({lv1:5,tl1:5,tb1:5,lp1:4}),[{k:'on',n:57,v:.3,at:0},{k:'off',n:57,at:.5}],.6);
  console.log(`  touch: 세기 1 vs .3 = ${(20*Math.log10(stats(a.l).pk/stats(b.l).pk)).toFixed(1)}dB, 무게 중심 ${spectrum(a.l,SR*.2|0,8192).cen.toFixed(0)} / ${spectrum(b.l,SR*.2|0,8192).cen.toFixed(0)}Hz`);}
 /* 엔벨로프 시간(사양: 어택 1ms–1s, 디케이 10ms–10s) */
 for(const d of [0,5,10]){const R=render('cs8',B({vd1:d,vs1:0}),note(57,0,11),11);console.log(`  vca decay ${d}: -40dB ${t40(R.l).toFixed(3)}s (노브 ${(.01*Math.pow(1000,d/10)).toFixed(3)})`);}
 {const R=render('cs8',B({va1:10}),note(57,0,2),2);console.log('  vca attack 10: rms .25/.5/1/1.5s',[.25,.5,1,1.5].map(t=>stats(R.l,t*SR|0,(t+.05)*SR|0).rms.toFixed(3)).join(' '));}
 /* 링 모듈레이터: 사인 220Hz(채널 I 사인만) × 속도 → 측파대 */
 for(const d of [0,10]){const R=render('cs8',B({sw1:0,sn1:10,rmd:d,rms:5}),note(57,0,1),1);const rf=Math.sqrt(1000);const s=spectrum(R.l,SR*.3|0,32768);console.log(`  ring mod ${d} (속도 ${rf.toFixed(0)}Hz): 봉우리 ${s.peak.toFixed(0)}Hz (기대 ${d?(220-rf).toFixed(0)+' 또는 '+(220+rf).toFixed(0):'220'})`);}
 {const R=render('cs8',B({sw1:0,sn1:10,rmd:10,rms:3,rmed:10,rma:4,rmdc:6}),note(57,0,2),2);console.log('  ring speed env: 봉우리 Hz at .05 .2 .5 1 1.5s',[.05,.2,.5,1,1.5].map(t=>spectrum(R.l,t*SR|0,4096,0,30).peak.toFixed(0)).join(' '));}
 /* 서브 오실레이터 → VCO */
 {const R=render('cs8',B({sov:5,sos:3,sow:0}),note(57,0,2),2);const ps=[];for(let t=.1;t<1.9;t+=.1)ps.push(spectrum(R.l,t*SR|0,2048).peak.toFixed(0));console.log('  sub osc → vco (0.1s):',ps.join(' '));}
 const P=render('cs8',B({mix:5,sq2:8,lp1:6,lp2:6}),[...note(48,0,.3),...note(52,0,.3),...note(55,0,.3),...note(60,0,.3),...note(64,0,.3),...note(67,0,.3),...note(71,0,.3),...note(72,0,.3)],3);console.log(`  8음 화음: pk ${stats(P.l).pk.toFixed(3)} 남은 보이스 ${P.vs}`);if(P.vs)bad.push('cs8 voice left');
 return bad;};};
