/* 엔진별 CPU: 모델마다 4음 화음을 2초 렌더해 실시간 대비 비율을 잰다(node, 코어 하나).
   아이패드 미니(A15)는 이 맥(M 계열)보다 대략 1.5–2배 느리다고 보고 판단한다 */
const T=require('./ded.js');const{render,D,SR}=T;
const rows=[];const only=process.argv[2];
for(const m of D.M){if(m.e==='rom'||m.e==='inp'||m.e==='trk'||m.e==='smp')continue;if(only&&m.e!==only&&m.id!==only)continue;
 const p=Object.assign(D.engDefaults(m.e),m.def);const ev=m.drum?[36,38,42,46].map((n,i)=>({k:'on',n,v:.9,at:i*.02})):[48,55,60,64].map(n=>({k:'on',n,v:.8,at:0}));
 render(m.e,p,ev,.2);/* JIT 예열 */const t0=process.hrtime.bigint();render(m.e,p,ev,2);const dt=Number(process.hrtime.bigint()-t0)/1e9;rows.push([m.id,m.e,dt/2*100]);}
rows.sort((a,b)=>b[2]-a[2]);rows.forEach(r=>console.log(r[0].padEnd(14),r[1].padEnd(10),r[2].toFixed(1)+'%'));
