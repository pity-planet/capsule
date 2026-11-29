/* ARP Odyssey 수치 검사: 듀오포닉, 링(XOR), S/H, 필터 두 리비전, 엔벨로프 */
module.exports=T=>{const{render,note,stats,spectrum,selfOsc,pitch,base,SR,CHECK}=T;
const mtof=n=>440*Math.pow(2,(n-69)/12);
function lines(x,a,fs){const n=16384;const out=fs.map(f=>{let s=0,c=0;for(let i=0;i<n;i++){const w=2*Math.PI*f*i/SR,h=.5-.5*Math.cos(2*Math.PI*i/n);s+=x[a+i]*h*Math.sin(w);c+=x[a+i]*h*Math.cos(w);}return Math.hypot(s,c);});const mx=Math.max(...out);return out.map(v=>(20*Math.log10(v/mx+1e-9)).toFixed(0));}
const t40=x=>{const q=stats(x,0,480).pk;for(let i=0;i<x.length;i+=480)if(stats(x,i,i+480).pk<q*.01)return i/SR;return -1;};
CHECK.ody=()=>{const bad=[];const B=o=>base('ody','odyssey',Object.assign({cut:10,fe:0,fk:0,vca:1,s:10,a:0,res:0,m1:10,m2:0,o2f:0,hpf:0},o));
 const sp=pitch('ody',B(),57,'vco-1 saw');if(Math.abs(T.cents(sp.peak,220))>3)bad.push('ody pitch');
 const q=pitch('ody',B({m1s:1}),57,'vco-1 square (짝수 배음 없음)');pitch('ody',B({m1s:1,pw1:10}),57,'vco-1 pw 10 (5%)');
 /* 듀오포닉: A3(57)과 E4(64)를 함께. VCO-1 → 낮은 음, VCO-2 → 높은 음 */
 const two=[{k:'on',n:57,v:.8,at:0},{k:'on',n:64,v:.8,at:.05},{k:'off',n:57,at:1},{k:'off',n:64,at:1}];
 for(const [l1,l2] of [[10,0],[0,10]]){const R=render('ody',B({m1:l1,m2:l2}),two,1.2);console.log(`  duo: vco-1 ${l1} vco-2 ${l2} → a3 e4 성분 ${lines(R.l,SR*.3|0,[mtof(57),mtof(64)]).join(' ')}dB`);}
 {const R=render('ody',B({m2:10}),note(57,0,1),1.2);console.log(`  한 음: 두 VCO 같은 음 a3 e4 ${lines(R.l,SR*.3|0,[mtof(57),mtof(64)]).join(' ')}dB  보이스 ${R.vs}`);}
 /* 링(XOR): VCO-1 220Hz 사각, VCO-2 330Hz 사각 → XOR에는 110Hz 주기(최대공약수)와 합·차 성분 */
 {const R=render('ody',B({m0:10,m0s:1,m1:0,o2c:7,o2f:.02}),note(57,0,1),1);console.log(`  xor: 110 220 330 550 660Hz ${lines(R.l,SR*.3|0,[110,220,330,550,660]).join(' ')}dB`);}
 /* 필터 */
 for(const rv of [0,1]){const fs=[];for(const c of [2,5,8]){const r=selfOsc('ody',B({_mute:1,res:10,rev:rv,cut:c}),60,`rev ${['i','iii'][rv]} cut ${c} (기대 ${(16*Math.pow(2,c*.9966)).toFixed(0)})`);fs.push(r.f);if(r.rms<.005||r.nan)bad.push('ody no self-osc rev '+rv+' cut '+c);}}
 for(const rv of [0,1]){const R=render('ody',B({cut:3.79,rev:rv}),note(45,0,1),1);const h=spectrum(R.l,SR*.3|0,16384,110).harm;console.log(`  rev ${['i 12dB','iii 24dB'][rv]}: 컷오프 약 220Hz에서 4배음 ${h[3]} 8배음 ${h[7]}dB`);}
 const fs=[];for(const n of [48,60,72]){const r=selfOsc('ody',B({_mute:1,res:10,cut:5,fk:10}),n,'kybd cv 10 note '+n);fs.push(r.f);}console.log(`  kybd tracking ${(1200*Math.log2(fs[1]/fs[0])).toFixed(0)}c ${(1200*Math.log2(fs[2]/fs[1])).toFixed(0)}c`);
 /* 싱크 */
 for(const s of [0,1]){const R=render('ody',B({syn:s,m1:0,m2:10,o2c:16}),note(57,0,1),1);console.log(`  sync ${s}: 220Hz 기준 배음 ${spectrum(R.l,SR*.3|0,32768,220).harm.join(' ')}`);}
 /* S/H: 노이즈를 LFO 7(약 5Hz)로 잡아 VCO-1 피치에 2옥타브 */
 {const R=render('ody',B({f1b:10,f1bs:0,sh2:10,sh2s:0,shc:0,lfr:7}),note(57,0,2),2);const ps=[];for(let t=.1;t<1.9;t+=.1)ps.push(spectrum(R.l,t*SR|0,2048).peak.toFixed(0));console.log('  s/h → pitch (0.1s마다 Hz):',ps.join(' '));}
 /* 엔벨로프 시간: ADSR 디케이 10 = 8s, AR 릴리스 10 = 8s, 어택 10 = 5s */
 for(const d of [0,5,10]){const R=render('ody',B({d,s:0}),note(57,0,9),9);console.log(`  adsr decay ${d}: -40dB ${t40(R.l).toFixed(3)}s (노브 ${(.01*Math.pow(800,d/10)).toFixed(3)})`);}
 {const R=render('ody',B({vca:0,arr:10}),note(57,0,.2),9);const st=stats(R.l,0,.2*SR|0).pk;let t=-1;for(let i=.2*SR|0;i<R.l.length;i+=480)if(stats(R.l,i,i+480).pk<st*.01){t=i/SR-.2;break;}console.log(`  ar release 10: -40dB ${t.toFixed(2)}s (기대 8s) 남은 보이스 ${R.vs}`);}
 {const R=render('ody',B({a:10}),note(57,0,6),6);console.log('  adsr attack 10: rms 1/3/5s',[1,3,5].map(t=>stats(R.l,t*SR|0,(t+.05)*SR|0).rms.toFixed(3)).join(' '));}
 /* LFO 반복 트리거 */
 {const R=render('ody',B({adt:1,lfr:5,d:3,s:0}),note(57,0,2),2.2);const g=[];for(let t=0;t<1.5;t+=.05)g.push(stats(R.l,t*SR|0,(t+.05)*SR|0).rms.toFixed(2));console.log('  lfo repeat (50ms rms):',g.join(' '));}
 /* 포르타멘토 */
 {const ev=[{k:'on',n:45,v:.8,at:0},{k:'off',n:45,at:.3},{k:'on',n:57,v:.8,at:.31},{k:'off',n:57,at:1.5}];const R=render('ody',B({gl:.3}),ev,1.6);console.log('  portamento 110→220Hz:',[.3,.4,.5,.7,1.2].map(t=>spectrum(R.l,t*SR|0,2048,0,80).peak.toFixed(0)).join(' '));}
 return bad;};};
