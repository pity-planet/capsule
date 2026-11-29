/* ---- Simmons SDS-V ---- 엔진은 eng/sdsv.js. 모듈마다 앞면 노브 6개(설명서 순서) */
(()=>{const k=(l,d)=>[l,0,10,d??5],b5=l=>[l,-5,5,0];const o={},EKs=[];
 const D={b:['bass',{np:3,tp:3,bd:4,dc:4,nt:3,ck:5}],s:['snare',{np:6,tp:5,bd:2,dc:4,nt:6,ck:4}],t1:['tom 1',{np:4,tp:3,bd:6,dc:5,nt:2,ck:4}],t2:['tom 2',{np:4,tp:4,bd:6,dc:5,nt:2,ck:4}],t3:['tom 3',{np:4,tp:5,bd:6,dc:5,nt:2,ck:4}]};
 for(const id in D){const [n,d]=D[id];Object.assign(o,{[id+'np']:k(n+' noise pitch',d.np),[id+'tp']:k(n+' tone pitch',d.tp),[id+'bd']:k(n+' bend',d.bd),[id+'dc']:k(n+' decay',d.dc),[id+'nt']:k(n+' noise/tone',d.nt),[id+'ck']:k(n+' click/drum',d.ck)});EKs.push(...['np','tp','bd','dc','nt','ck'].map(x=>id+x));}
 for(const [id,n] of [['h','hi-hat'],['c','cymbal']]){Object.assign(o,{[id+'sw']:b5(n+' sweep'),[id+'tp']:k(n+' tone'),[id+'bd']:b5(n+' bend'),[id+'dc']:k(n+' decay',5),[id+'nt']:k(n+' noise/tone',4),[id+'bl']:k(n+' bell/cymbal',3)});EKs.push(...['sw','tp','bd','dc','nt','bl'].map(x=>id+x));}
 dedSP('sdsv',o);EK.sdsv=EKs;
 const pg=(id,n,ks)=>[[n,ks.slice(0,4).map(x=>id+x)],[n+' 2',ks.slice(4).map(x=>id+x).concat(['vol'])]];
 const DK=['np','tp','bd','dc','nt','ck'],CK=['sw','tp','bd','dc','nt','bl'];
 const pages=[...pg('b','bass',DK),...pg('s','snare',DK),...pg('t1','tom 1',DK),...pg('t2','tom 2',DK),...pg('t3','tom 3',DK),...pg('h','hi-hat',CK),...pg('c','cymbal',CK)];
 const N=['bass','','snare','','','hi-hat closed','hi-hat open','cymbal','tom 1','tom 2','tom 3','','','','',''];
 const m=dedModel('sdsv','sdsv',{vol:.8},pages,[['80s toms',{t1bd:9,t2bd:9,t3bd:9,t1dc:6,t2dc:6,t3dc:6,t1nt:1,t2nt:1,t3nt:1}],['tight kit',{bdc:2,sdc:2,t1dc:3,t2dc:3,t3dc:3}],['noisy snare',{snt:9,snp:8,sck:7}]],
  '부품값이 공개 자료에 없어 음높이 범위·벤드 폭(역설계 문서 값), 감쇠·스윕 시간, 스네어 변조, EPROM 심벌 원음은 근사. 모듈 구조와 노브는 원본 회로도·설명서대로');
 if(m){m.drum=1;m.scene='drum';m.padN=()=>N;m.code='SDS–V';m.name='simmons sds-v';}})();
