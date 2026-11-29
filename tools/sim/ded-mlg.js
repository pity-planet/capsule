/* minilogue 수치 검사: SHAPE, 싱크·링·크로스 모드, 필터 2/4극, 보이스 모드, 딜레이 */
module.exports=T=>{const{render,note,stats,spectrum,selfOsc,pitch,base,SR,CHECK}=T;
const mtof=n=>440*Math.pow(2,(n-69)/12);
function lines(x,a,fs){const n=16384;const out=fs.map(f=>{let s=0,c=0;for(let i=0;i<n;i++){const w=2*Math.PI*f*i/SR,h=.5-.5*Math.cos(2*Math.PI*i/n);s+=x[a+i]*h*Math.sin(w);c+=x[a+i]*h*Math.cos(w);}return Math.hypot(s,c);});const mx=Math.max(...out);return out.map(v=>(20*Math.log10(v/mx+1e-9)).toFixed(0));}
CHECK.mlg=()=>{const bad=[];const B=o=>base('mlg','minilogue',Object.assign({cut:1023,res:0,eg:0,m1:1023,m2:0,aa:0,as:1023,o2p:0,dr:0,vm:0},o));
 const sp=pitch('mlg',B(),57,'vco1 saw 8\'');if(Math.abs(T.cents(sp.peak,220))>3)bad.push('mlg pitch');
 pitch('mlg',B({m1:0,m2:1023,o2o:2,o2p:700}),57,"vco2 4' +700c (기대 659)");
 for(const w of [0,1,2])for(const s of [0,512,1023]){const R=render('mlg',B({o1w:w,o1s:s}),note(57,0,1),1);console.log(`  ${['square','tri','saw'][w]} shape ${s}: 배음 ${spectrum(R.l,SR*.3|0,32768,220).harm.join(' ')}`);}
 for(const s of [0,1]){const R=render('mlg',B({syn:s,m1:0,m2:1023,o2p:500}),note(57,0,1),1);console.log(`  sync ${s}: 220Hz 기준 배음 ${spectrum(R.l,SR*.3|0,32768,220).harm.join(' ')}`);}
 {const R=render('mlg',B({rng:1,o1w:1,o2w:1,m1:0,m2:1023,o2p:700}),note(57,0,1),1);console.log(`  ring (tri 220 × tri 330): 110 220 330 550Hz ${lines(R.l,SR*.3|0,[110,220,330,550]).join(' ')}dB`);}
 for(const x of [0,400,1023]){const R=render('mlg',B({xm:x,m1:0,m2:1023,o1w:1}),note(57,0,1),1);console.log(`  cross mod ${x}: centroid ${spectrum(R.l,SR*.3|0,16384).cen.toFixed(0)}Hz nan ${R.nan}`);if(R.nan)bad.push('mlg xmod nan');}
 /* 필터 기울기와 공진(자기 발진 없음) */
 for(const f of [0,1]){const R=render('mlg',B({ft:f,cut:428}),note(45,0,1),1);const h=spectrum(R.l,SR*.3|0,16384,110).harm;console.log(`  ${['2','4'][f]}-pole, 컷오프 약 220Hz: 4배음 ${h[3]} 8배음 ${h[7]}dB`);}
 for(const f of [0,1]){const r=selfOsc('mlg',B({_mute:1,res:1023,ft:f,cut:500}),57,`${['2','4'][f]}-pole res max (계속 울지 않음)`);if(r.rms>.005)bad.push('mlg self-osc');}
 for(const r of [0,500,1000]){const R=render('mlg',B({cut:500,res:r,ft:1}),note(45,0,1),1);console.log(`  res ${r}: rms ${stats(R.l,SR*.3|0,SR*.9|0).rms.toFixed(3)} (공진을 올리면 저역이 준다)`);}
 /* 키 트래킹: 공진 높여 봉우리 */
 for(const kt of [0,1,2]){const fs=[48,72].map(n=>{const R=render('mlg',B({m1:0,nz:1023,res:950,ft:1,cut:500,kt}),note(n,0,1),1);return spectrum(R.l,SR*.3|0,16384,0,50).peak;});console.log(`  key track ${['0','50','100'][kt]}%: 2옥타브 위 봉우리 비 ${(1200*Math.log2(fs[1]/fs[0])).toFixed(0)}c (기대 ${[0,1200,2400][kt]}c)`);}
 /* 피치 EG +2400 → VCO2 */
 {const R=render('mlg',B({m1:0,m2:1023,peg:2400,ea:0,ed:600,es:0}),note(57,0,1.5),1.5);console.log('  pitch eg +2400: Hz at .01 .1 .3 .8s',[.01,.1,.3,.8].map(t=>spectrum(R.l,t*SR|0,2048).peak.toFixed(0)).join(' '));}
 /* 보이스 모드: 3음 C4 E4 G4 */
 const ch=[60,64,67].map((n,i)=>[{k:'on',n,v:.8,at:i*.02},{k:'off',n,at:1}]).flat();
 for(const vm of [0,1,2]){const R=render('mlg',B({vm,vmd:300}),ch,1.2);console.log(`  ${['poly','duo','unison'][vm]}: c4 e4 g4 ${lines(R.l,SR*.4|0,[mtof(60),mtof(64),mtof(67)]).join(' ')}dB 보이스 ${R.vs}`);}
 {const R=render('mlg',B({vm:3,vmd:1023}),note(57,0,1),1.2);console.log(`  mono sub 1023: 220 110 55Hz ${lines(R.l,SR*.3|0,[220,110,55]).join(' ')}dB`);}
 {const R=render('mlg',B({vm:4,vmd:5*1023/14+10}),note(60,0,1),1.2);console.log(`  chord m7 (c4): c eb g bb ${lines(R.l,SR*.3|0,[mtof(60),mtof(63),mtof(67),mtof(70)]).join(' ')}dB`);}
 /* 딜레이: 짧은 음 뒤 메아리 */
 {const R=render('mlg',B({dr:2,dt:600,df:500,ad:300,as:0,ar:300}),note(57,0,.05),2);const g=[];for(let t=0;t<1.6;t+=.1)g.push(stats(R.l,t*SR|0,(t+.1)*SR|0).pk.toFixed(2));console.log(`  delay time 600 (${(.01*Math.pow(100,600/1023)).toFixed(3)}s): 0.1s마다 pk`,g.join(' '));}
 const P=render('mlg',B({cut:700}),[...note(48,0,.3),...note(52,0,.3),...note(55,0,.3),...note(60,0,.3)],2);console.log(`  4음 화음: pk ${stats(P.l).pk.toFixed(3)} 남은 보이스 ${P.vs}`);if(P.vs)bad.push('mlg voice left');
 return bad;};};
