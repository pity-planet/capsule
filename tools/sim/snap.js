/* 최적화 전후 비교: 난수를 고정하고 모델 프리셋을 렌더해 저장(save) 또는 비교(cmp). node tools/sim/snap.js save|cmp 엔진... */
let seed=12345;Math.random=()=>{seed=(seed*1103515245+12345)&0x7fffffff;return seed/0x7fffffff;};
const fs=require('fs'),path=require('path');const T=require('./ded.js');const mode=process.argv[2],engs=process.argv.slice(3);const F=path.join(__dirname,'out','snap.json');
const db=mode==='cmp'&&fs.existsSync(F)?JSON.parse(fs.readFileSync(F)):{};let worst=0;
for(const m of T.D.M){if(!engs.includes(m.e))continue;[['init',{}],...m.pre].forEach(([nm,pr],i)=>{seed=777+i;const p=Object.assign(T.D.engDefaults(m.e),m.def,pr);
 const ev=[48,55,60,64].map((n,j)=>({k:'on',n,v:.8,at:j*.05})).concat([48,55,60,64].map(n=>({k:'off',n,at:.8})));const R=T.render(m.e,p,ev,1.2);const key=m.id+'/'+nm;
 const a=Array.from(R.l.filter((x,j)=>j%7===0)).map(x=>+x.toFixed(7));
 if(mode==='save')db[key]=a;else{const b=db[key];let d=0;for(let j=0;j<a.length;j++)d=Math.max(d,Math.abs(a[j]-b[j]));worst=Math.max(worst,d);if(d>1e-6)console.log('  diff',key,d.toExponential(2));}});}
if(mode==='save'){fs.mkdirSync(path.dirname(F),{recursive:true});fs.writeFileSync(F,JSON.stringify(db));console.log('saved',Object.keys(db).length);}else console.log('max diff',worst.toExponential(2));
