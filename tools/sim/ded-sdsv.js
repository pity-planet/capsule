/* SDS-V 수치 검사: 공통 패드 검사 + 벤드 방향·세기 의존(톰만), 음높이 범위 */
module.exports=T=>{require('./ded-dkit.js')(T,'sdsv','sdsv',p=>{const{render,stats,spectrum,SR}=T;const bad=[];
 const hit=(pad,o,v)=>render('sdsv',Object.assign({},p,o||{}),[{k:'on',n:36+pad,v:v??.8,at:0},{k:'off',n:36+pad,at:.05}],2);
 for(const [pad,id] of [[0,'b'],[8,'t1'],[2,'s']]){for(const vv of [.3,1]){const R=hit(pad,{[id+'nt']:0,[id+'ck']:0,[id+'bd']:8},vv);console.log(`  ${id} vel ${vv}: 5ms/60ms/200ms 음높이 ${[.005,.06,.2].map(t=>spectrum(R.l,t*SR|0,2048,0,25).peak.toFixed(0)).join('/')}Hz`);}}
 for(const t of [0,10]){const R=hit(0,{bbd:0,bnt:0,bck:0,btp:t});console.log(`  bass tone pitch ${t}: ${spectrum(R.l,.05*SR|0,8192,0,20).peak.toFixed(0)}Hz (근사 범위 30–440)`);}
 return bad;});};
