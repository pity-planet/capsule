/* Wavestation 수치 검사 */
module.exports=T=>{const{render,note,stats,spectrum,pitch,base,SR,CHECK}=T;
CHECK.wvs=()=>{const bad=[];const US=23;const B=o=>base('wvs','wavestation',Object.assign({cut:99,kt:0,fenv:0,men:0,jx:0,jy:0,str:0,l1p:0,cb:0,fb:0,fc:0,fd:0},o));
 for(const [w,nm] of [[0,'sine'],[2,'saw'],[3,'square'],[11,'bell']]){const sp=pitch('wvs',B({wa:w}),57,'wave '+nm);if(Math.abs(T.cents(sp.peak,220))>3&&w<4)bad.push('wvs pitch '+nm);}
 /* 벡터: 조이스틱 끝점마다 한 웨이브만 들린다. A 사인, B 사인 +12, C 사인 +7, D 사인 +24 */
 const V={str:2,wa:0,wb:0,wc:0,wd:0,cb:12,cc:7,cd:24};
 for(const [x,y,nm,f] of [[-100,0,'A',220],[0,100,'B',440],[100,0,'C',329.6],[0,-100,'D',880]]){const R=render('wvs',B(Object.assign({},V,{jx:x,jy:y})),note(57,0,1),1);const s=spectrum(R.l,SR*.3|0,16384);console.log(`  joystick ${nm}: 봉우리 ${s.peak.toFixed(1)}Hz (기대 ${f})`);if(Math.abs(T.cents(s.peak,f))>5)bad.push('wvs vector '+nm);}
 {const R=render('wvs',B(Object.assign({},V,{jx:0,jy:0})),note(57,0,1),1);const s=spectrum(R.l,SR*.3|0,16384,220);console.log(`  가운데: 220/440/330/880 모두 (배음 1,2,4 ${s.harm[0]} ${s.harm[1]} ${s.harm[3]})`);}
 /* 믹스 엔벨로프: A → B → C → D → A, 시간에 따라 봉우리가 바뀐다 */
 {const R=render('wvs',B(Object.assign({},V,{men:1,mlp:0,mt1:50,mt2:50,mt3:50,mt4:50})),note(57,0,4),4);console.log('  mix env 봉우리 0/.3/.6/.9/1.2/1.6s',[0,.3,.6,.9,1.2,1.6].map(t=>spectrum(R.l,t*SR|0,4096,0,150).peak.toFixed(0)).join(' '),'(mix t 50 =',(.003*Math.pow(1e4,50/99)).toFixed(2),'s)');}
 /* 웨이브 시퀀스: 스텝 음 높이가 차례로 (0, 12, 7, 12), 길이 48 = 0.24s */
 const SQ={wa:US,nst:4,lps:1,lpe:4,lpd:1,s1w:0,s2w:0,s3w:0,s4w:0,s1p:0,s2p:12,s3p:7,s4p:24,s1d:48,s2d:48,s3d:48,s4d:48,s1x:0,s2x:0,s3x:0,s4x:0};
 {const R=render('wvs',B(SQ),note(57,0,2.2),2.2);const ps=[];for(let t=.05;t<2;t+=.12)ps.push(spectrum(R.l,t*SR|0,2048,0,100).peak.toFixed(0));console.log('  seq forward (0,+12,+7,+24 / 0.24s):',ps.join(' '));}
 {const R=render('wvs',B(Object.assign({},SQ,{lpd:2})),note(57,0,2.2),2.2);const ps=[];for(let t=.05;t<2.1;t+=.12)ps.push(spectrum(R.l,t*SR|0,2048,0,100).peak.toFixed(0));console.log('  seq back/forth (1234 4321 ...):',ps.join(' '));}
 /* 크로스페이드: 사인(스텝1) → 톱니(스텝2), xfade 48 = 0.24s. 무게중심이 서서히 */
 {const R=render('wvs',B(Object.assign({},SQ,{nst:2,lpe:2,s1w:0,s2w:2,s1p:0,s2p:0,s1d:96,s2d:96,s1x:96,s2x:96})),note(45,0,2),2);console.log('  xfade sine↔saw 무게중심',[.05,.15,.25,.35,.45,.6,.8].map(t=>spectrum(R.l,t*SR|0,2048).cen.toFixed(0)).join(' '));}
 /* 필터: 공진 없음(입력 사인 + 컷오프 근처에서 봉우리 없음), 컷오프 0 → 어둡게 */
 for(const c of [30,60,99]){const R=render('wvs',B({wa:2,cut:c}),note(45,0,1),1);const s=spectrum(R.l,SR*.3|0,16384,110);console.log(`  cutoff ${c}: 톱니 배음 ${s.harm.join(' ')}`);}
 /* 엔벨로프: L0 0 → L1 99 (t1), t1 = 50 */
 {const R=render('wvs',B({wa:0,at1:50}),note(57,0,1.5),1.5);console.log('  amp t1 50 rms at .05/.1/.2/.4s',[.05,.1,.2,.4].map(t=>stats(R.l,t*SR|0,(t+.02)*SR|0).rms.toFixed(3)).join(' '));}
 return bad;};};
