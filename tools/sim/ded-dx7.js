module.exports=T=>{const{render,note,stats,spectrum,pitch,base,SR,CHECK}=T;
CHECK.dx7=()=>{const bad=[];const D=T.D;const B=o=>{const p=D.dxP(32,0,[{ol:99},{ol:0},{ol:0},{ol:0},{ol:0},{ol:0}]);return Object.assign(D.engDefaults('dx7'),p,o||{});};
 /* 사인 한 개: 음정, 레벨 99 / 출력 0.125 기대(Dexed 기준 캐리어 하나 = 0.125) */
 const R=render('dx7',B(),note(57,0,1),1.2);const sp=spectrum(R.l,SR*.3|0,32768,220);const st=stats(R.l,SR*.3|0,SR*.8|0);console.log(`  sine op1: ${sp.peak.toFixed(2)}Hz (${T.cents(sp.peak,220)}c), peak ${st.pk.toFixed(3)}, harm ${sp.harm.slice(0,4).join(' ')}`);if(Math.abs(T.cents(sp.peak,220))>2)bad.push('dx7 pitch');
 /* 출력 레벨 1단계 = 0.75dB */const r99=st.pk,R2=render('dx7',B({d1ol:91}),note(57,0,1),1.2),r91=stats(R2.l,SR*.3|0,SR*.8|0).pk;console.log(`  level 99→91: ${(20*Math.log10(r91/r99)).toFixed(2)}dB (기대 -6dB = 8 × 0.75)`);
 /* 엔벨로프 시간: rate 50 감쇠(L1 99 → L2 0). 99 → 0 이 걸리는 시간 */
 for(const r of [30,50,70,90]){const X=render('dx7',B({d1r2:r,d1l2:0,d1l3:0}),note(57,0,8),8);let t=0;for(let i=0;i<X.l.length;i+=480){if(stats(X.l,i,i+480).pk<.125*Math.pow(10,-60/20)){t=i/SR;break;}}console.log(`  decay rate ${r}: -60dB까지 ${t?t.toFixed(3)+'s':'8s 넘음'}`);}
 /* FM: op2(비율 1, 레벨 80) → op1 */
 const F=render('dx7',B({dalg:0,d2ol:80,d2fc:1}),note(57,0,1),1.2);const fs=spectrum(F.l,SR*.3|0,32768,220);console.log('  alg1 op2 80→op1: harm',fs.harm.join(' '));
 /* 피드백 7 단독 op6 (알고리즘 32): 톱니에 가까워진다 */
 const fb=render('dx7',B({dalg:31,dfb:7,d1ol:0,d6ol:99}),note(57,0,1),1.2);console.log('  op6 fb 7: harm',spectrum(fb.l,SR*.3|0,32768,220).harm.join(' '));
 /* 알고리즘 4 피드백 고리(OP4→OP6) 동작, NaN 없음 */
 for(const a of [3,5]){const X=render('dx7',B({dalg:a,dfb:7,d1ol:99,d2ol:80,d3ol:99,d4ol:80,d5ol:80,d6ol:80}),note(57,0,1),1.2);console.log(`  alg ${a+1} loop fb: pk ${stats(X.l).pk.toFixed(3)} nan ${X.nan}`);if(X.nan)bad.push('dx7 nan alg '+(a+1));}
 /* 피치 EG: L1 99(+4옥타브 가까이) → 50 */
 const P=render('dx7',B({pr1:99,pl1:99,pr2:40,pl2:50,pl4:50}),note(57,0,2),2);console.log('  pitch eg:',[.002,.2,.5,1.5].map(t=>spectrum(P.l,t*SR|0,2048).peak.toFixed(0)).join(' '));
 /* LFO PMD 99 PMS 7 = ±1옥타브 가까이 */
 const L=render('dx7',B({dpmd:99,dpms:7,dlr:20,dlw:4}),note(57,0,2),2);const lf=[];for(let t=.1;t<1.9;t+=.05)lf.push(spectrum(L.l,t*SR|0,1024).peak);console.log(`  lfo pmd99 pms7: ${Math.min(...lf).toFixed(0)}–${Math.max(...lf).toFixed(0)}Hz`);
 /* 보이스 종료: 릴리스 뒤 사라지는지 */
 const E=render('dx7',B({d1r4:50}),note(57,0,.3),4);console.log(`  voices after release: ${E.vs}`);if(E.vs)bad.push('dx7 voice stuck');
 /* 벨로시티 감도 7: 세게/약하게 차이 */
 const v1=render('dx7',B({d1kvs:7}),[{k:'on',n:57,v:1,at:0},{k:'off',n:57,at:.5}],.6),v2=render('dx7',B({d1kvs:7}),[{k:'on',n:57,v:.3,at:0},{k:'off',n:57,at:.5}],.6);console.log(`  kvs 7 vel 127 vs 38: ${(20*Math.log10(stats(v1.l).pk/stats(v2.l).pk)).toFixed(1)}dB`);
 return bad;};};
