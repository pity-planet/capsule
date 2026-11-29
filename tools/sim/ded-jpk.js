/* JP-8000 수치 검사 */
module.exports=T=>{const{render,note,stats,spectrum,selfOsc,pitch,base,SR,CHECK}=T;
CHECK.jpk=()=>{const bad=[];const B=o=>base('jpk','jp8k',Object.assign({cut:127,res:0,fenv:0,kf:0},o));
 /* 믹스 0이면 가운데 톱니가 거의 혼자: 음정 */
 let sp=pitch('jpk',B({c1:64,c2:0}),57,'super saw mix 0');if(Math.abs(T.cents(sp.peak,220))>3)bad.push('jpk pitch supersaw');
 sp=pitch('jpk',B({w1:5,c1:0,c2:0}),57,'saw');if(Math.abs(T.cents(sp.peak,220))>3)bad.push('jpk pitch saw');
 pitch('jpk',B({w1:4,c1:0,c2:0}),57,'square 50% (짝수 배음 없음)');pitch('jpk',B({w1:6,c1:0,c2:0}),57,'triangle');
 /* 디튠 곡선: Szabo 식. 옆 톱니 6개의 실제 주파수(가장 바깥쪽 = 1 + 0.10745·curve(x)) */
 const det=x=>{let y=0;const c=[10028.7312891634,-50818.8652045924,111363.4808729368,-138150.6761080548,106649.6679158292,-53046.9642751875,17019.951858008,-3425.0836591318,404.2703938388,-24.1878824391,0.6717417634,0.0030115596];for(const a of c)y=y*x+a;return y;};
 console.log('  detune curve x=.25/.5/.75/1:',[.25,.5,.75,1].map(x=>det(x).toFixed(4)).join(' '));
 /* 실제 봉우리: 기대 주파수 ±1.5% 안에서 DFT로 가장 큰 곳 */
 const dft=(x,a,n,f)=>{let re=0,im=0;for(let i=0;i<n;i++){const w=(.5-.5*Math.cos(2*Math.PI*i/n))*x[a+i];re+=w*Math.cos(2*Math.PI*f*i/SR);im+=w*Math.sin(2*Math.PI*f*i/SR);}return Math.hypot(re,im);};
 for(const c1 of [100,127]){const R=render('jpk',B({c1,c2:127}),note(57,0,3.2),3.2);const a=SR*.4|0,n=SR*2.5|0;
  const want=[-0.11002313,-0.06288439,-0.01952356,0,0.01991221,0.06216538,0.10745242].map(o=>220*(1+det(c1/127)*o));
  const sp0=Math.min(...want.slice(1).map((w,i)=>w-want[i]))*.3;const got=want.map(f=>{let bf=f,bm=0;for(let q=f-sp0;q<=f+sp0;q+=.05){const m=dft(R.l,a,n,q);if(m>bm){bm=m;bf=q;}}return bf;});
  const err=got.map((g,i)=>Math.abs(1200*Math.log2(g/want[i])));console.log(`  ctrl1 ${c1}: 기대 ${want.map(x=>x.toFixed(2)).join(' ')}\n           측정 ${got.map(x=>x.toFixed(2)).join(' ')} (최대 오차 ${Math.max(...err).toFixed(1)}c)`);if(Math.max(...err)>5)bad.push('jpk detune curve');}
 /* 믹스 곡선: 가운데·옆 이득 */
 for(const y of [0,.5,1])console.log(`  mix ${y}: center ${(-0.55366*y+0.99785).toFixed(3)} side ${(-0.73764*y*y+1.2841*y+0.044372).toFixed(3)}`);
 /* 기본음 고역 통과: 기본음 아래 에너지(접힌 에일리어싱)를 톱니 하나(c1 0)와 비교 */
 {const R=render('jpk',B({c1:100,c2:127}),note(93,0,1.2),1.2);const a=SR*.3|0;const n=16384;const re=new Float64Array(n),im=new Float64Array(n);for(let i=0;i<n;i++)re[i]=R.l[a+i]*(.5-.5*Math.cos(2*Math.PI*i/n));
const s=spectrum(R.l,a,n,mtof(93));console.log(`  supersaw a6 (1760Hz) 무게중심 ${s.cen.toFixed(0)}Hz, 기본음 대비 배음 ${s.harm.slice(0,4).join(' ')}`);}
 /* 공진 최대: 입력 없이 자기 발진하지 않음(근사: 실기 동작 미확인) */
 const so=selfOsc('jpk',B({_mute:1,res:127,cut:64}),57,'res 127 -12db');if(so.rms>.01)bad.push('jpk unexpected self-osc');
 selfOsc('jpk',B({_mute:1,res:127,cut:64,fsl:1}),57,'res 127 -24db');
 /* NOISE 파형: 공진을 올리면 컷오프가 정한 음 높이의 사인 */
 for(const c1 of [40,64,90]){const R=render('jpk',B({w1:2,c1,c2:127}),note(57,0,1),1);const s=spectrum(R.l,SR*.3|0,16384);console.log(`  noise osc ctrl1 ${c1} reso 127: peak ${s.peak.toFixed(0)}Hz (기대 ${(40*Math.pow(2,c1/127*9)).toFixed(0)}Hz)`);}
 /* FEEDBACK OSC: 모노가 된다 */
 {const ev=[...note(48,0,1),...note(52,.1,1),...note(55,.2,1)];const R=render('jpk',B({w1:3}),ev,.5);console.log('  feedback osc 화음 3음 → 남은 보이스',R.S.vs.filter(v=>!v.dead).length,'(모노 기대 1)');if(R.S.vs.length>1)bad.push('jpk feedback not mono');
  const R2=render('jpk',B({w1:5}),ev,.5);console.log('  saw 화음 3음 → 보이스',R2.S.vs.length);}
 /* 싱크와 X-MOD: 스펙트럼 무게중심이 오른다 */
 for(const [nm,o] of [['saw',{w1:5,c1:0,bal:-64}],['sync osc2 +12',{w1:5,c1:0,w2:0,o2r:12,sync:1,bal:63}],['sync osc2 +19',{w1:5,c1:0,w2:0,o2r:19,sync:1,bal:63}],['x-mod 90',{w1:6,c1:0,w2:2,o2r:7,xm:90}]]){const R=render('jpk',B(o),note(45,0,1),1);const s=spectrum(R.l,SR*.3|0,16384,110);console.log(`  ${nm.padEnd(16)} 기본음 ${s.peak.toFixed(1)}Hz 무게중심 ${s.cen.toFixed(0)}Hz`);}
 /* 엔벨로프: 앰프 어택 127 = 10초, 64 ≈ 0.1초 */
 for(const aa of [64,127]){const R=render('jpk',B({aa}),note(57,0,11),11);const t=[.05,.1,1,5,9.9].map(t=>stats(R.l,t*SR|0,(t+.03)*SR|0).rms.toFixed(3));console.log(`  amp attack ${aa}: rms at .05/.1/1/5/9.9s ${t.join(' ')}`);}
 /* 키 팔로: 필터 cut 40에서 낮은 음과 높은 음의 무게중심 비 */
 for(const kf of [0,63]){const a=spectrum(render('jpk',B({w1:5,c1:0,cut:50,kf}),note(45,0,1),1).l,SR*.3|0,16384).cen,b=spectrum(render('jpk',B({w1:5,c1:0,cut:50,kf}),note(69,0,1),1).l,SR*.3|0,16384).cen;console.log(`  key follow ${kf}: 무게중심 a2 ${a.toFixed(0)} a4 ${b.toFixed(0)} (×${(b/a).toFixed(2)})`);}
 return bad;};};
const mtof=n=>440*Math.pow(2,(n-69)/12);
