/* TB-303 수치 검사 */
module.exports=T=>{const{render,note,stats,spectrum,selfOsc,pitch,base,SR,CHECK}=T;
CHECK.tb3=()=>{const bad=[];const B=o=>base('tb3','tb303',o);
 /* 음정: A3, 필터 열고 엔벨로프 최소 */
 const sp=pitch('tb3',B({cut:10,res:0,envmod:0,dec:10}),57,'saw');if(Math.abs(T.cents(sp.peak,220))>3)bad.push('tb3 pitch');
 pitch('tb3',B({wave:1,cut:10,res:0,envmod:0,dec:10}),57,'square');
 /* 컷오프 노브: 공진 0에서 스펙트럼 무게 중심이 단조 증가하는지 */
 let last=0;for(const c of [0,2.5,5,7.5,10]){const R=render('tb3',B({cut:c,res:0,envmod:0}),note(45,0,1),1);const s=spectrum(R.l,SR*.2|0,16384);console.log(`  cutoff knob ${c} centroid ${s.cen.toFixed(0)}Hz`);if(s.cen<last)bad.push('tb3 cutoff not monotonic');last=s.cen;}
 /* 공진 최대: TB-303 필터는 거의 발진 직전까지 가지만 스스로 계속 울지는 않는다(실기 특성). 입력 없이 남는 레벨을 본다 */
 for(const c of [2,5,8]){const r=selfOsc('tb3',B({_mute:1,cut:c,res:10,envmod:0}),45,'cut '+c+' res 10');if(r.nan)bad.push('tb3 selfosc NaN');}
 /* 공진 주파수가 컷오프를 따라가는지: 위 자기 발진 검사에서 잡음 바닥이 울리는 봉우리와 노브의 명목 컷오프(314–2394Hz 지수)를 비교 */
 for(const c of [2,5,8])console.log(`  cut ${c} nominal ${(314*Math.pow(2394/314,c/10)).toFixed(0)}Hz`);
 /* 액센트: 같은 노트에서 액센트가 더 크고 밝아야 한다 */
 const n0=render('tb3',B({acc:10}),note(45,0,.3),.5),n1=render('tb3',B({acc:10}),note(45,0,.3,{ac:1}),.5);
 const a0=stats(n0.l,0,SR*.2|0),a1=stats(n1.l,0,SR*.2|0),c0=spectrum(n0.l,0,8192).cen,c1=spectrum(n1.l,0,8192).cen;
 console.log(`  accent off rms ${a0.rms.toFixed(3)} cen ${c0.toFixed(0)} / on rms ${a1.rms.toFixed(3)} cen ${c1.toFixed(0)}`);if(!(a1.rms>a0.rms*1.3&&c1>c0))bad.push('tb3 accent');
 /* 액센트 스윕: 연속 액센트 4번의 컷오프(무게 중심)가 공진이 높을수록 더 오르는지 */
 for(const r of [0,10]){const ev=[];for(let i=0;i<4;i++)ev.push(...note(45,i*.125,.06,{ac:1}));const R=render('tb3',B({acc:10,res:r,cut:3,envmod:5}),ev,.6);const cs=[0,1,2,3].map(i=>spectrum(R.l,(i*.125+.005)*SR|0,2048).cen.toFixed(0));console.log(`  accent run res ${r}: centroid ${cs.join(' → ')}`);}
 /* 슬라이드: 45→57, 슬라이드 노트는 60ms 안에 대부분 도달 */
 const ev=[{k:'on',n:45,v:.8,at:0},{k:'on',n:57,v:.8,at:.3,sl:1},{k:'off',n:45,at:.31},{k:'off',n:57,at:.8}];const R=render('tb3',B({mode:1,cut:10,res:0,envmod:0}),ev,.9);
 const fr=[.25,.3,.31,.32,.34,.38].map(t=>spectrum(R.l,t*SR|0,2048).peak.toFixed(0));console.log('  slide 110→220Hz, 창 43ms, .25/.30/.31/.32/.34/.38s:',fr.join(' '));
 /* 앰프: 게이트 동안 1.23초 시간 상수로 줄어든다 */
 const L=render('tb3',B({cut:10,res:0,envmod:0}),note(45,0,2),2.2);const e1=stats(L.l,.2*SR|0,.3*SR|0).rms,e2=stats(L.l,1.43*SR|0,1.53*SR|0).rms;console.log(`  veg: rms 0.25s ${e1.toFixed(3)} 1.48s ${e2.toFixed(3)} ratio ${(e2/e1).toFixed(2)} (open303 식: VEG e^-t/1.23 + 0.45·MEG 이므로 약 0.30)`);
 return bad;};};
