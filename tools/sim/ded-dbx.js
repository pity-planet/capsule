/* d-box 수치 검사: 패드마다 레벨·길이·주파수(ded-dkit), 패드 노브(pitch, env, wave, x-mod)가 소리를 바꾸는지 */
module.exports=T=>{require('./ded-dkit.js')(T,'dbx','dbox',p=>{const{render,stats,spectrum,SR}=T;const bad=[];
 const hit=o=>render('dbx',Object.assign({},p,o),[{k:'on',n:36,v:.8,at:0}],1);const a=hit({}),b=hit({t0:12}),c=hit({l0:1.8}),d=hit({n0:.8}),e=hit({d0:.3});
 const pk=R=>spectrum(R.l,SR*.06|0,8192,0,20,2000).peak,len=R=>{for(let i=R.l.length-48;i>0;i-=48)if(stats(R.l,i,i+48).pk>1e-3)return(i+48)/SR;return 0;};
 console.log(`  kick 주파수 ${pk(a).toFixed(0)}Hz, pitch +12 ${pk(b).toFixed(0)}Hz, 길이 ${len(a).toFixed(2)}s → env .3 ${len(e).toFixed(2)}s, 무게중심 기본 ${spectrum(a.l,0,8192).cen.toFixed(0)} wave↑ ${spectrum(c.l,0,8192).cen.toFixed(0)} x-mod ${spectrum(d.l,0,8192).cen.toFixed(0)}`);
 if(Math.abs(pk(b)/pk(a)-2)>.15)bad.push('dbx pitch');return bad;});};
