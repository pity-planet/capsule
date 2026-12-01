/* ===================== GM/GS 사운드 모듈 (scv): Roland Sound Canvas 계열 =====================
   기준: General MIDI System Level 1(1991, 악기 128종과 타악기 키 배치 35–81), Roland GS 형식 해설(SC-55 사용 설명서의 NRPN 표와 이펙트 매크로)
   - 파트 하나: 프로그램 체인지로 악기를 고르고, 악기는 파셜 1–2개(웨이브 → TVF → TVA, 피치 엔벨로프, 비브라토)
   - GS 사운드 컨트롤(NRPN): 비브라토 속도·깊이·지연(01 08–0A), TVF 컷오프·공진(01 20–21), 엔벨로프 어택·디케이·릴리스(01 63, 64, 66). 값은 악기 기본값에 더하는 오프셋
   - 이펙트: 파트마다 리버브 보내기(CC91, 기본 40)와 코러스 보내기(CC93, 기본 0). 리버브 매크로 8종(Room 1–3, Hall 1–2, Plate, Delay, Panning Delay, 기본 Hall 2),
     코러스 매크로 8종(Chorus 1–4, Feedback Chorus, Flanger, Short Delay, Short Delay FB, 기본 Chorus 3)
   - 프로그램 129번(값 128)은 드럼 세트: GM 타악기 키 배치, 하이햇 세 키(42, 44, 46)는 서로 끊는다(배타 그룹)
   - 동시 발음 24
   근사: ROM 웨이브가 없어 소스를 합성(eng/_rom.js), 매크로별 리버브 시간·코러스 지연·깊이 수치, 파셜 구성, TVF 기울기(2극으로 둠) */
const GMI=(()=>{const L=romL,M=romM,N=romN,H=RH,F=RF;const I=[];const add=(p,vb)=>I.push({p:Array.isArray(p)?p:[p],vb});
 const pno=(o)=>M([[1,1,5],[2,.55,3.6],[3,.38,2.6],[4,.26,1.9],[5,.2,1.4],[6,.14,1.1],[7,.1,.8],[8,.07,.6],[9,.05,.5],[10,.04,.4]],Object.assign({B:.00035,a:.001,d:20,s:1,r:.35,fc:5200,kf:.8,an:[.12,.006,2500,.8],ks:.6},o));
 const mal=(md,o)=>M(md,Object.assign({a:.001,d:20,s:1,r:.4,an:[.2,.004,4000,.8],ks:.4},o));
 const pl=(o)=>M([[1,1,1.6],[2,.7,1.1],[3,.5,.8],[4,.35,.6],[5,.25,.45],[6,.18,.35],[7,.12,.3],[8,.08,.25]],Object.assign({a:.001,d:20,s:1,r:.25,fc:4000,kf:.6,an:[.25,.004,3000,1],ks:.5},o));
 const bw=(fm,o)=>L(H.saw,fm,Object.assign({a:.12,d:1,s:1,r:.35,fc:7000,kf:.3,tl:2},o));
 /* 0 피아노 */
 add(pno());add(pno({fc:9000,an:[.18,.005,4000,.8]}));add([pno({fc:3500,B:.0008,d:12}),L(H.saw,null,{lv:.12,fc:2500,a:.001,d:2,s:0,r:.3})]);add([pno({det:-8}),pno({det:9,lv:.8})]);
 add(M([[1,1,2.8],[2,.12,1.2],[3,.05,.6],[7.1,.18,.08],[14.3,.06,.03]],{fc:6000,kf:.3,r:.4,an:[.06,.003,1800,1]}));/* 로즈식 */
 add(M([[1,1,2.2],[2,.3,1],[14,.35,.12],[3,.08,.5]],{fc:9000,r:.35}));/* FM 일렉트릭 피아노 */
 add(M([[1,.8,1.2],[2,.9,.9],[3,.8,.7],[4,.7,.5],[5,.6,.4],[6,.5,.35],[8,.4,.25],[10,.3,.2]],{fc:9000,r:.1,an:[.35,.003,5000,1]}));/* 하프시코드 */
 add(M([[1,.7,.9],[2,.9,.7],[3,.8,.5],[4,.6,.4],[5,.5,.3],[6,.4,.25]],{fc:2600,q:1.5,fe:1.5,fd:.12,r:.08,an:[.2,.002,3000,1]}));/* 클라비넷 */
 /* 1 크로매틱 타악기 */
 add(mal([[1,1,1.2],[4,.3,.3],[10,.1,.08]]));add(mal([[1,1,1.5],[2.76,.5,.6],[5.4,.3,.3]],{oct:1}));add(mal([[1,1,1],[3.9,.4,.3],[9.1,.12,.1]],{oct:1}));
 add(mal([[1,1,2.2],[4,.35,.6],[10,.12,.15]],{tr:[5,.25]}));add(mal([[1,1,.4],[3.93,.45,.06],[9.2,.15,.02]]));add(mal([[1,1,.2],[3,.5,.05],[6.2,.2,.02]],{oct:1}));
 add(mal([[1,1,3],[2.76,.6,2],[5.4,.4,1.2],[8.93,.25,.7],[13.3,.12,.4]],{an:[.1,.005,2000,1]}));add(pl({fc:7000,an:[.35,.003,5000,1.5],det:4}));
 /* 2 오르간 */
 const og=(D,o)=>L(H.org(D),null,Object.assign({a:.004,d:1,s:1,r:.03,an:[.06,.004,3000,1]},o));
 add(og([8,8,8,0,0,0,0,0,0]));add([og([8,0,8,0,0,0,0,0,0]),M([[3,.6,.25]],{lv:.5,r:.05})]);add(og([8,6,8,8,6,8,0,6,8],{dr:2.2}));
 add(og([6,8,8,7,6,5,0,4,4],{a:.08,r:.6,fc:6000}));add(L(H.rd,F.acc,{a:.06,r:.15,fc:4500,tl:3}));add([L(H.rd,F.acc,{a:.04,r:.12,det:-7}),L(H.rd,F.acc,{a:.04,r:.12,det:7,lv:.8})]);
 add(L(H.rd,F.nas,{a:.04,r:.08,fc:5000,an:[.1,.05,2000,1]}),[5.5,.25,.2]);add([L(H.rd,F.acc,{a:.05,r:.15,det:-5}),L(H.rd,F.acc,{a:.05,r:.15,det:5,oct:-1,lv:.6})]);
 /* 3 기타 */
 add(pl({fc:2600,kf:.4}));add(pl({fc:6000,B:.0002}));add(pl({fc:1800,r:.2}));add(pl({fc:3800,d:10}));add(pl({fc:1500,d:.35,s:0,r:.05}));
 add(L(H.sat,null,{a:.003,d:3,s:.5,r:.15,fc:3000,dr:4,fe:1,fd:.3}));add(L(H.saw,null,{a:.003,d:4,s:.6,r:.15,fc:2600,dr:9}));add(M([[2,1,1.4],[4,.3,.6],[6,.15,.3]],{an:[.1,.003,4000,1]}));
 /* 4 베이스 */
 add(pl({fc:900,d:6,an:[.3,.008,800,1]}));add(pl({fc:1400,an:[.25,.006,1500,1]}));add(pl({fc:2200,an:[.45,.003,3000,1]}));add(L(H.tri,null,{a:.02,d:3,s:.6,r:.15,fc:1500,vb:1}),[5,.15,.6]);
 add(pl({fc:3200,an:[.6,.002,2500,1]}));add(pl({fc:4200,an:[.7,.002,3500,1],B:.0004}));
 add(L(H.saw,null,{a:.002,d:.5,s:.3,r:.08,fc:300,q:2,fe:3,fd:.18}));add(L(H.sq,null,{a:.002,d:.4,s:.5,r:.08,fc:500,q:1.6,fe:2.5,fd:.25}));
 /* 5 현 */
 add(bw(F.str,{fc:6000}),[5.5,.18,.3]);add(bw(F.vla,{fc:5000}),[5.3,.18,.3]);add(bw(F.vc,{fc:4000}),[5,.16,.3]);add(bw(F.vc,{fc:2500,oct:-1}),[5,.14,.3]);
 add(bw(F.str,{tr:[7,.6]}));add(M([[1,1,.4],[2,.5,.25],[3,.3,.15]],{fc:3000,r:.15}));add(M([[1,1,1.6],[2,.4,.9],[3,.2,.5],[4,.1,.3]],{fc:4000,an:[.08,.004,2000,1]}));
 add(M([[1,1,1.8],[1.5,.6,1.1],[2,.4,.9],[2.5,.3,.6]],{fix:0,an:[.3,.03,300,1]}));
 /* 6 합주 */
 add([bw(F.str,{det:-6,a:.15}),bw(F.str,{det:6,a:.15,lv:.8})]);add([bw(F.str,{det:-6,a:.6,r:.8}),bw(F.str,{det:6,a:.6,r:.8,lv:.8})]);
 add([L(H.saw,null,{a:.08,r:.6,fc:3500,det:-9}),L(H.saw,null,{a:.08,r:.6,fc:3500,det:9})]);add([L(H.saw,null,{a:.4,r:1,fc:2000,det:-12}),L(H.sq,null,{a:.4,r:1,fc:2200,det:12,lv:.6})]);
 add(L(H.saw,F.aah,{a:.25,r:.6,fc:5000,tl:4}),[5,.12,.4]);add(L(H.saw,F.ooh,{a:.2,r:.5,fc:3500,tl:6}),[5,.1,.4]);add([L(H.saw,F.aah,{a:.15,r:.5,fc:3000,tl:5,det:-5}),L(H.sq,F.ooh,{a:.15,r:.5,fc:3000,tl:5,det:5,lv:.5})]);
 add([M([[1,1,.25],[2,.8,.2],[3,.6,.15],[4,.5,.12],[5,.4,.1]],{an:[.5,.06,1500,.7],r:.2}),M([[1.5,.6,.2],[3,.4,.15]],{lv:.6})]);
 /* 7 금관 */
 const br=(fm,o)=>L(H.saw,fm,Object.assign({a:.03,d:1,s:1,r:.15,fc:1400,kf:.5,fe:1.4,fd:.12,q:.8},o));
 add(br(F.tpt,{fc:2000}),[5.5,.12,.5]);add(br(F.tbn,{fc:1200}),[5,.1,.5]);add(br(F.tbn,{fc:700,oct:-1}));add(br(F.nas,{fc:2800,fe:.5}));add(br(F.hrn,{fc:900,a:.06,fe:.8}));
 add([br(F.brs,{det:-7}),br(F.brs,{det:7,lv:.8})]);add([L(H.saw,null,{a:.02,r:.2,fc:900,fe:2.2,fd:.25,det:-8}),L(H.saw,null,{a:.02,r:.2,fc:900,fe:2.2,fd:.25,det:8})]);
 add([L(H.saw,null,{a:.15,r:.3,fc:700,fe:1.8,fd:.6,det:-6}),L(H.sq,null,{a:.15,r:.3,fc:700,fe:1.8,fd:.6,det:6,lv:.7})]);
 /* 8 리드(목관 리드) */
 const rd=(hs,fm,o)=>L(hs,fm,Object.assign({a:.03,r:.1,fc:4000,kf:.3,an:[.06,.05,2500,.8],tl:2},o));
 add(rd(H.saw,F.sax,{fc:5000}),[5,.12,.4]);add(rd(H.saw,F.sax,{fc:4000}),[5,.12,.4]);add(rd(H.saw,F.sax,{fc:3000}),[5,.12,.4]);add(rd(H.saw,F.sax,{fc:2000,oct:-1}),[5,.1,.4]);
 add(rd(H.saw,F.obo,{fc:4500}),[5.5,.08,.4]);add(rd(H.saw,F.obo,{fc:3000}),[5.5,.08,.4]);add(rd(H.saw,F.bsn,{fc:2000}),[5,.07,.4]);add(rd(H.rd,F.cla,{fc:3500}),[5,.06,.5]);
 /* 9 관(파이프) */
 const fl=(o)=>L(h=>h===1?1:h===2?.25:h===3?.08:0,null,Object.assign({a:.05,r:.12,an:[.15,.12,2500,.6],fc:8000},o));
 add(fl({oct:1}),[5.5,.12,.3]);add(fl({}),[5,.12,.3]);add(fl({an:[.08,.04,3000,.8]}));add(fl({an:[.35,.25,1800,.5]}));add(fl({an:[.5,.4,900,.6],a:.12}));add(fl({an:[.4,.2,1500,.6]}),[5,.2,.2]);add(L(H.sin,null,{a:.02,r:.1,oct:1}),[6,.2,.2]);add(L(H.sin,null,{a:.03,r:.1}));
 /* 10 신스 리드 */
 const ld=(hs,o)=>L(hs,null,Object.assign({a:.003,r:.12,fc:6000,kf:.3},o));
 add(ld(H.sq));add(ld(H.saw));add([fl({}),ld(H.saw,{lv:.3,fc:2000})]);add([ld(H.sq,{an:[.3,.03,3000,1]})]);add(ld(H.saw,{dr:4,fc:3500}));add(L(H.saw,F.aah,{a:.02,r:.2,fc:5000}));
 add([ld(H.saw),ld(H.saw,{det:700,lv:.8})]);add([ld(H.saw),ld(H.saw,{oct:-1,lv:.8})]);
 /* 11 신스 패드 */
 const pd=(hs,fm,o)=>L(hs,fm,Object.assign({a:.5,d:2,s:.9,r:1.2,fc:3000},o));
 add([pd(H.tri,null,{det:-5}),M([[1,.5,2],[2.76,.3,1]],{lv:.5,r:1})]);add([pd(H.saw,null,{det:-8,fc:1500}),pd(H.saw,null,{det:8,fc:1500})]);add([pd(H.saw,null,{a:.02,det:-10,fc:2400,fe:1,fd:.6}),pd(H.sq,null,{a:.02,det:10,fc:2400,fe:1,fd:.6})]);
 add(pd(H.saw,F.aah,{fc:4000}));add(pd(H.saw,F.str,{fc:3000}));add([pd(H.pl,null,{fc:5000}),pd(H.pl,null,{det:1200,lv:.4})]);add([pd(H.saw,F.ooh,{det:-6}),pd(H.tri,null,{det:6,oct:1,lv:.4})]);
 add([pd(H.saw,null,{fc:500,fe:3,fd:2.5,q:2,det:-6}),pd(H.saw,null,{fc:500,fe:3,fd:2.5,q:2,det:6})]);
 /* 12 신스 효과 */
 add([pd(H.tri,null,{}),M([[3.1,.5,.2],[5.7,.4,.15]],{an:[.3,.05,4000,1],lv:.5})]);add([pd(H.saw,F.str,{}),pd(H.tri,null,{oct:1,lv:.3})]);add([M([[1,1,2],[2.76,.5,1.5],[5.4,.3,1]],{}),pd(H.tri,null,{lv:.4})]);
 add([pd(H.saw,F.aah,{}),pl({lv:.5})]);add(pd(H.saw,null,{fc:9000}));add(pd(H.sq,null,{fc:800,q:3,fe:2,fd:3}),[3,.4,.5]);add([pd(H.tri,null,{}),M([[1,.6,.5]],{lv:.5})]);add(pd(H.pl,null,{fc:2000,q:2.5}),[7,.6,0]);
 /* 13 민속 */
 add(M([[1,1,1.6],[2,.8,1.2],[3,.7,1],[4,.6,.9],[5,.6,.8],[6,.5,.7],[7,.4,.6]],{fc:6000,an:[.35,.01,3000,2],pe:[.3,.02]}));add(pl({fc:5500,d:6,an:[.4,.003,4000,1]}));add(pl({fc:4500,an:[.6,.003,2000,1.5]}));add(pl({fc:5000,an:[.3,.004,3000,1]}));
 add(mal([[1,1,.8],[5.9,.4,.08],[12.3,.15,.03]]));add([L(H.rd,F.nas,{a:.05,r:.1,fc:5000}),L(H.saw,null,{oct:-1,lv:.4,fc:1500,a:.05,r:.1})]);add(bw(F.str,{fc:4000,a:.04}),[6,.2,.2]);add(rd(H.saw,F.nas,{fc:4500}),[6,.2,.3]);
 /* 14 타악기형 */
 add(mal([[1,1,.9],[2.76,.6,.5],[5.4,.4,.3]],{oct:1}));add(mal([[1,1,.4],[2.5,.4,.2]],{oct:1}));add(mal([[1,1,1.2],[2,.5,.8],[3,.4,.5],[4.1,.3,.3]]));add(mal([[1,1,.08],[2.6,.4,.04]],{an:[.5,.002,2000,2]}));
 add(M([[1,1,.6],[1.6,.4,.3]],{pe:[3,.03],an:[.5,.02,400,1]}));add(M([[1,1,.4]],{pe:[2,.05]}));add(M([[1,1,.3]],{pe:[12,.06],an:[.2,.01,2000,1]}));add(N({an:[1,2,6000,.7],nt:1,a:1.5,d:.1,s:0,r:.05}));
 /* 15 효과음 */
 add(N({an:[.6,.04,2500,2],a:.001,d:.1,s:0,r:.05}));add(N({an:[.6,.3,1200,.6],a:.15,r:.2}));add(N({an:[.8,9,800,.5],a:1.5,r:1.5,nt:2,tr:[.15,.8]}));add(L(H.sin,null,{oct:2,tr:[18,.8],pe:[5,.05]}),[12,1.5,0]);
 add(L(H.sq,null,{oct:1,tr:[20,1]}));add(N({an:[.9,9,300,.5],nt:2,tr:[22,.9],a:.2}));add(N({an:[.8,9,2500,.4],a:.6,r:1.2,tr:[13,.5]}));add(N({an:[1,.4,1200,.4],nt:2,a:.001,d:.6,s:0,r:.3,pe:[0,1]}));
 return I;})();
/* 드럼 세트: GM 타악기 키 → 소리. 형식 [이름, 파셜, 배타 그룹] */
const GMDR=(()=>{const M=romM,N=romN;const kick=(f,d)=>M([[1,1,d]],{fix:f,pe:[24,.025],an:[.5,.004,3000,1],d:d*2,s:1,r:.1,ks:0});
 const sn=(f,nz)=>[M([[1,1,.12],[1.6,.5,.08]],{fix:f,pe:[3,.01],an:[nz,.15,2500,.6],r:.1,ks:0})];
 const tom=f=>M([[1,1,.35],[1.5,.3,.15]],{fix:f,pe:[5,.05],an:[.2,.01,1500,1],r:.15,ks:0});
 const hat=(d)=>N({an:[1,d,8000,.6],nt:1,r:.05});const cym=(d,f)=>[N({an:[.9,d,f,.5],nt:1,r:.3}),M([[1,.4,d*.5],[1.48,.3,d*.4],[2.1,.2,d*.3]],{fix:f*.4,lv:.25,ks:0})];
 const T={};const set=(k,n,p,x)=>T[k]=[n,Array.isArray(p)?p:[p],x||0];
 set(35,'kick 2',kick(48,.35));set(36,'kick 1',kick(55,.28));set(37,'side stick',M([[1,1,.03],[2.3,.5,.02]],{fix:1700,an:[.5,.008,2500,2],ks:0}));set(38,'snare 1',sn(185,.9));set(39,'hand clap',N({an:[1,.12,1200,1.6],r:.1}));
 set(40,'snare 2',sn(220,1));set(41,'low floor tom',tom(82));set(42,'closed hh',hat(.04),1);set(43,'hi floor tom',tom(98));set(44,'pedal hh',hat(.06),1);set(45,'low tom',tom(115));set(46,'open hh',hat(.45),1);
 set(47,'low mid tom',tom(135));set(48,'hi mid tom',tom(155));set(49,'crash 1',cym(1.4,5000));set(50,'hi tom',tom(180));set(51,'ride 1',cym(1.8,3500));set(52,'chinese',cym(1,3000));set(53,'ride bell',M([[1,1,.8],[2.4,.5,.4],[3.9,.3,.3]],{fix:800,ks:0}));
 set(54,'tambourine',N({an:[.9,.18,7000,1.2],nt:1}));set(55,'splash',cym(.7,6000));set(56,'cowbell',M([[1,1,.25],[1.48,.8,.2]],{fix:560,fc:2500,ks:0}));set(57,'crash 2',cym(1.6,4500));set(58,'vibraslap',N({an:[.8,.8,3000,4],tr:[30,.9]}));set(59,'ride 2',cym(1.6,3000));
 set(60,'hi bongo',M([[1,1,.12]],{fix:420,pe:[2,.01],ks:0}));set(61,'low bongo',M([[1,1,.15]],{fix:300,pe:[2,.01],ks:0}));set(62,'mute hi conga',M([[1,1,.05]],{fix:340,ks:0}));set(63,'open hi conga',M([[1,1,.25]],{fix:340,pe:[1.5,.01],ks:0}));
 set(64,'low conga',M([[1,1,.3]],{fix:230,pe:[1.5,.01],ks:0}));set(65,'hi timbale',M([[1,1,.3],[2.3,.4,.2]],{fix:520,an:[.3,.02,3000,1],ks:0}));set(66,'low timbale',M([[1,1,.35],[2.3,.4,.2]],{fix:380,an:[.3,.02,2500,1],ks:0}));
 set(67,'hi agogo',M([[1,1,.4],[2.7,.4,.2]],{fix:900,ks:0}));set(68,'low agogo',M([[1,1,.4],[2.7,.4,.2]],{fix:660,ks:0}));set(69,'cabasa',N({an:[.8,.08,6000,1],nt:1}));set(70,'maracas',N({an:[.8,.05,7000,1],nt:1}));
 set(71,'short whistle',romL(RH.sin,null,{fix:2300,a:.01,d:.12,s:0,r:.03}));set(72,'long whistle',romL(RH.sin,null,{fix:2300,a:.01,d:.5,s:0,r:.05}));set(73,'short guiro',N({an:[.8,.1,3000,2],tr:[60,.9]}));set(74,'long guiro',N({an:[.8,.35,3000,2],tr:[45,.9]}));
 set(75,'claves',M([[1,1,.05]],{fix:2500,ks:0}));set(76,'hi wood block',M([[1,1,.06],[2.6,.3,.03]],{fix:1100,ks:0}));set(77,'low wood block',M([[1,1,.07],[2.6,.3,.03]],{fix:800,ks:0}));
 set(78,'mute cuica',M([[1,1,.08]],{fix:600,pe:[5,.03],ks:0}));set(79,'open cuica',M([[1,1,.25]],{fix:450,pe:[-4,.08],ks:0}));set(80,'mute triangle',M([[1,1,.08],[2.9,.4,.05]],{fix:4500,ks:0}),2);set(81,'open triangle',M([[1,1,1],[2.9,.4,.7]],{fix:4500,ks:0}),2);
 return T;})();
/* GS 매크로: 리버브 [크기, 시간초, 감쇠Hz, 프리딜레이ms, 출력] / 딜레이형은 [-1, 지연ms, 되먹임, 0, 출력, 팬] */
const GSREV=[[.45,.7,5000,4,.5],[.5,1,6500,6,.5],[.6,1.4,4500,10,.5],[.9,1.9,5500,15,.45],[1,2.6,5000,20,.45],[.7,1.8,9000,2,.45],[-1,280,.35,0,.4,0],[-1,320,.45,0,.4,1]];
/* 코러스 매크로 [지연ms, 속도Hz, 깊이ms, 되먹임] */
const GSCHO=[[9,.45,1.6,0],[8,1.1,2.4,.05],[8,.45,2.4,.08],[6,1.1,2,.16],[12,.3,3,.5],[2,.15,1.6,.85],[110,0,0,0],[110,0,0,.6]];
function scvI(v,p,S){const pr=cl(p.prog|0,0,128);let I;v.dr=0;
 if(pr===128){const d=GMDR[v.n];if(!d){v.dead=true;return;}I={p:d[1]};v.dr=1;if(d[2]){S.scvX=S.scvX||{};const o=S.scvX[d[2]];if(o&&!o.dead&&o!==v)o.kill=1;S.scvX[d[2]]=v;}}else I=GMI[pr];
 v.I=I;const t=x=>Math.pow(2,(x||0)/32);/* GS 오프셋 -64..63 → 시간 배율 약 1/4–4배 */
 romVI(v,I,{n:v.n,cut:(p.bright||0)*2+(p.res2||0)*0,ta:t(p.atk),td:t(p.dcy),tr:(p.rel2??1)*(v.dr?1:1),vsf:1.2});
 const q0=(p.res||0)/64;if(q0)v.ps.forEach(q=>{q.P=Object.assign({},q.P,{q:q.P.q*Math.pow(2,q0*2.5)});});
 v.vt=0;v.pan=0;}
function scvR(v,p,k,S){glide(v,p,k);v.vt++;const vb=v.I.vb;let pm=0;
 if(!v.dr){/* 비브라토: 악기 기본값 + GS NRPN 오프셋, 모듈레이션 휠은 깊이 */const rate=(vb?vb[0]:5.5)*Math.pow(2,(p.vibr||0)/48),dep=(vb?vb[1]:0)*Math.pow(2,(p.vibd||0)/24)+S.mw*.5,dl=(vb?vb[2]:.3)*Math.pow(2,(p.vibdl||0)/24);
  const ts=v.vt*ISR;if(dep>0&&ts>dl){pm=dep*Math.min(1,(ts-dl)/.3)*Math.sin(2*Math.PI*rate*ts);}}
 const y=romVR(v,k,v.dr?0:S.bend,pm,S);return y*vel(v)*.55;}
HOOK.scv={prep(S,p,k){const rv=p.rvt|0,ch=p.cht|0;if(!S.scvF){S.scvF={rv:new RomRev(),dl:new RomCho(),ch:new RomCho(),kr:-1,kc:-1};}const F=S.scvF;
  if(F.kr!==rv){F.kr=rv;const m=GSREV[rv]||GSREV[4];if(m[0]>0)F.rv.set(m[0],m[1],m[2],m[3]);else F.dl.set(m[1],0,0,m[2],m[5]);}
  if(F.kc!==ch){F.kc=ch;const m=GSCHO[ch]||GSCHO[2];F.ch.set(m[0],m[1],m[2],m[3]);}},
 post(S,p,k,L,R,n){const F=S.scvF;if(!F)return;const sr=(p.rev??40)/127,sc=(p.cho??0)/127;const m=GSREV[p.rvt|0]||GSREV[4];const dly=m[0]<0,rl=m[4]*1.4,cl_=.9;
  if(sr<=0&&sc<=0)return;for(let i=0;i<n;i++){const a=L[i],b=R[i],x=(a+b)*.5;let l=a,r=b;
   if(sc>0){const c=F.ch.run(x*sc);l+=c[0]*cl_;r+=c[1]*cl_;}
   if(sr>0){const o=dly?F.dl.run(x*sr):F.rv.run(x*sr);l+=o[0]*rl;r+=o[1]*rl;}L[i]=l;R[i]=r;}}};
Object.assign(ENG,{scv:[scvI,scvR,null,null]});POLY.scv=24;
