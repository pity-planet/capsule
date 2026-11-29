/* Mono/Poly 수치 검사: 파라포닉 할당, 싱크·크로스 모드, 트리거 */
module.exports=T=>{const{render,note,stats,spectrum,selfOsc,pitch,base,SR,CHECK}=T;
/* 주파수 f 근처 성분 크기(dB, 신호 최대 성분 기준) */
function lines(x,a,fs){const n=32768,re=new Float64Array(n),im=new Float64Array(n);for(let i=0;i<n;i++)re[i]=(x[a+i]||0)*(.5-.5*Math.cos(2*Math.PI*i/n));
 /* DFT를 원하는 주파수에서만 */const out=fs.map(f=>{let s=0,c=0;for(let i=0;i<n;i+=1){const w=2*Math.PI*f*i/SR;s+=re[i]*Math.sin(w);c+=re[i]*Math.cos(w);}return Math.hypot(s,c);});const mx=Math.max(...out);return out.map(v=>(20*Math.log10(v/mx+1e-9)).toFixed(0));}
const mtof=n=>440*Math.pow(2,(n-69)/12);
CHECK.mpl=()=>{const bad=[];const B=o=>base('mpl','monopoly',Object.assign({cut:10,eg:0,s2:10,a2:0,res:0,o1:1,o2:1,o3:1,o4:1,dt2:0,dt3:0,dt4:0,w1:1,w2:1,w3:1,w4:1,l1:10,l2:0,l3:0,l4:0},o));
 const sp=pitch('mpl',B(),57,'vco1 saw 8\'');if(Math.abs(T.cents(sp.peak,220))>3)bad.push('mpl pitch');
 pitch('mpl',B({l1:0,l4:10,o4:2}),57,"vco4 4' (기대 440)");
 /* 키 할당: C4 E4 G4(60 64 67)를 차례로 누른다. 모든 VCO 레벨 10 */
 const all={l1:10,l2:10,l3:10,l4:10};const ch=[{k:'on',n:60,v:.8,at:0},{k:'on',n:64,v:.8,at:.05},{k:'on',n:67,v:.8,at:.1},{k:'off',n:60,at:1},{k:'off',n:64,at:1},{k:'off',n:67,at:1}];
 for(const a of [0,1,2]){const R=render('mpl',B(Object.assign({asg:a},all)),ch,1.2);console.log(`  ${['unison','poly','share'][a]} 3음: c4 e4 g4 성분 ${lines(R.l,SR*.3|0,[mtof(60),mtof(64),mtof(67)]).join(' ')}dB 보이스 ${R.vs}`);}
 const two=[{k:'on',n:60,v:.8,at:0},{k:'on',n:67,v:.8,at:.05},{k:'off',n:60,at:1},{k:'off',n:67,at:1}];
 {const R=render('mpl',B(Object.assign({asg:2,dt2:10,dt3:0,dt4:10},all)),two,1.2);console.log(`  share 2음(VCO 2·4 디튠 +10c): c4 g4 ${lines(R.l,SR*.3|0,[mtof(60),mtof(67)]).join(' ')}dB`);}
 /* AUTO DAMP: POLY에서 E4만 떼면 그 성분이 사라진다 */
 for(const d of [0,1]){const ev=[{k:'on',n:60,v:.8,at:0},{k:'on',n:64,v:.8,at:.05},{k:'off',n:64,at:.4},{k:'off',n:60,at:1.4}];const R=render('mpl',B(Object.assign({asg:1,damp:d},all)),ev,1.4);console.log(`  poly auto damp ${['off','on'][d]}: e4 뗀 뒤 c4 e4 ${lines(R.l,SR*.6|0,[mtof(60),mtof(64)]).join(' ')}dB`);}
 /* 싱크(싱글): VCO2 4'+3반음이 VCO1에 리셋 → 220Hz 배음 구조 */
 for(const s of [0,1]){const R=render('mpl',B({syn:s,l1:0,l2:10,o2:2,dt2:30}),note(57,0,1),1);const h=spectrum(R.l,SR*.3|0,32768,220).harm;console.log(`  sync ${s}: 220Hz 기준 배음 ${h.join(' ')}`);}
 /* 크로스 모드: VCO1(8' 삼각) → VCO2 */
 for(const x of [0,3,6]){const R=render('mpl',B({xmd:1,xm:x,w1:0,l1:0,l2:10}),note(57,0,1),1);console.log(`  x-mod ${x}: centroid ${spectrum(R.l,SR*.3|0,16384).cen.toFixed(0)}Hz nan ${R.nan}`);if(R.nan)bad.push('mpl xmod nan');}
 /* 트리거: 첫 음을 누른 채 두 번째 음. MULTIPLE은 EG2가 다시 시작 */
 for(const t of [0,1]){const ev=[{k:'on',n:57,v:.8,at:0},{k:'on',n:60,v:.8,at:.6},{k:'off',n:57,at:1},{k:'off',n:60,at:1}];const R=render('mpl',B({trg:t,d2:5,s2:0}),ev,1.1);console.log(`  trigger ${['single','multiple'][t]}: rms .55s ${stats(R.l,.55*SR|0,.59*SR|0).rms.toFixed(4)} .62s ${stats(R.l,.62*SR|0,.66*SR|0).rms.toFixed(4)}`);}
 /* 자기 발진과 키 트래킹 */
 const fs=[];for(const n of [45,57,69]){const r=selfOsc('mpl',B({_mute:1,res:10,kbd:10,cut:5}),n,'note '+n);fs.push(r.f);if(r.rms<.005||r.nan)bad.push('mpl no self-osc');}
 console.log(`  self-osc kbd 10: ${(1200*Math.log2(fs[1]/fs[0])).toFixed(0)}c ${(1200*Math.log2(fs[2]/fs[1])).toFixed(0)}c`);
 return bad;};};
