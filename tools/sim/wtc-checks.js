/* 웨이브테이블 전용 엔진 7종(srm, vtl, msv, pgm, awt, syl, spr) 수치 검사. ded-<엔진>.js가 이 파일을 부른다.
   - 음정: 유니슨 1, 변조를 끈 기본 소리의 봉우리가 3센트 안
   - 앨리어싱: 높은 음(C7)에서 배음 자리가 아닌 곳의 에너지 비율(밉맵·대역 제한이 되면 작다)
   - 모드 훑기: 워프·모프·필터 종류·발진기 모드를 하나씩 바꿔 NaN, 무음, 과한 레벨이 없는지
   - 엔진별 특징: 스펙트럴 모프 저역 통과는 무게 중심을 낮춤, Massive Spectrum은 낮추면 사인에 가까움, Sylenth 파형 배음, Spire ctrl a 톱니↔사각 등
   소리를 듣는 것이 아니라 수치만 본다 */
module.exports=(T,E)=>{const{render,note,stats,spectrum,pitch,base,SR,CHECK,D}=T;const mtof=n=>440*Math.pow(2,(n-69)/12);
 const ID={srm:'serum',vtl:'vital',msv:'massive',pgm:'pigments',awt:'wtable',syl:'sylenth',spr:'spire'}[E];
 /* 깨끗한 기본값: 유니슨 1, 필터 열림, 변조 없음 */
 const CLEAN={srm:{uva:1,lvb:0,wma:0,ft:0,cut:20000,res:0,fe:0,lpa:0,vib:0,wa:12,pa:.66,sub:0,nz:0},
  vtl:{uva:1,lvb:0,wma:0,sma:0,f1m:3,cut:20000,res:0,fe:0,lpa:0,wa:12,pa:.66,nz:0},
  msv:{uva:1,lvb:0,lvc:0,wma:0,wwa:1,f1t:0,f2t:0,fe:0,i1t:0,i2t:0,wa:12,pa:.66,nz:0,fbk:0},
  pgm:{uva:1,lvb:0,wma:0,wwa:0,pda:0,wfa:0,f1t:0,f1m:0,cut:20000,res:0,fe:0,pea:0,wa:12,pa:.66},
  awt:{umo:0,lvb:0,wma:0,f1o:0,f2o:0,wa:12,pa:.66,sub:0},
  syl:{o1u:1,o1w:2,o3v:0,fta:0,ftb:0,fe:0},
  spr:{su1:1,sv2:0,sm1:0,sa1:0,sb1:0,f1t:0,cut:20000,f2t:0,cut2:20000,res:0,res2:0,fe:0}}[E];
 const B=o=>base(E,ID,Object.assign({mode:0,vol:.8},CLEAN,o||{}));
 function hold(p,n,dur){return render(E,p,note(n,0,dur||1),dur||1);}
 function alias(p,n){const R=hold(p,n,1);const f0=mtof(n),N=16384,a=SR*.4|0;const re=new Float64Array(N),im=new Float64Array(N);for(let i=0;i<N;i++)re[i]=(R.l[a+i]||0)*(.5-.5*Math.cos(2*Math.PI*i/N));
  fftT(re,im);let tot=0,har=0;for(let i=2;i<N/2;i++){const m=re[i]*re[i]+im[i]*im[i];tot+=m;const h=i*SR/N/f0,dh=Math.abs(h-Math.round(h))*f0;if(Math.round(h)>=1&&dh<SR/N*3)har+=m;}return 1-har/(tot||1);}
 function fftT(re,im){const n=re.length;for(let i=1,j=0;i<n;i++){let b=n>>1;for(;j&b;b>>=1)j^=b;j^=b;if(i<j){[re[i],re[j]]=[re[j],re[i]];[im[i],im[j]]=[im[j],im[i]];}}
  for(let len=2;len<=n;len<<=1){const an=-2*Math.PI/len,wr=Math.cos(an),wi=Math.sin(an);for(let i=0;i<n;i+=len){let cr=1,ci=0;for(let j=0;j<len/2;j++){const a=i+j,b=a+len/2;const br=re[b]*cr-im[b]*ci,bi=re[b]*ci+im[b]*cr;re[b]=re[a]-br;im[b]=im[a]-bi;re[a]+=br;im[a]+=bi;const t=cr*wr-ci*wi;ci=cr*wi+ci*wr;cr=t;}}}}
 function sweep(key,N,over,lab,bad,n){const out=[];for(let i=0;i<N;i++){const R=hold(B(Object.assign({},over,{[key]:i})),n||45,.8);const st=stats(R.l,SR*.1|0);
   const f=R.nan?'NaN':st.pk<.003?'quiet':st.pk>1.5?'loud':'';if(f)bad.push(E+' '+lab+' '+i+' '+f);out.push(st.pk.toFixed(2)+(f?'!':''));}
  console.log(`  ${lab} 훑기 (최대 레벨): ${out.join(' ')}`);}
 const cen=(p,n)=>{const R=hold(p,n||45,.8);return spectrum(R.l,SR*.3|0,8192).cen;};
 CHECK[E]=()=>{const bad=[];
  for(const n of [45,69]){const sp=pitch(E,B(),n,'clean saw '+n);if(Math.abs(T.cents(sp.peak,mtof(n)))>3)bad.push(E+' pitch '+n);}
  const al=alias(B(),96);console.log(`  앨리어싱(C7 2093Hz, 배음 밖 에너지 비율) ${(al*100).toFixed(2)}%`);if(al>.05)bad.push(E+' alias '+al.toFixed(3));
  switch(E){
  case 'srm':{sweep('wma',16,{wwa:.5,lvb:.5,pb:0},'warp a',bad);sweep('ft',20,{cut:1500,res:.5,fvr:.5},'filter',bad);
   for(const w of [3,5,8]){const a=alias(B({wma:w,wwa:.6}),84);console.log(`  워프 ${w} 앨리어싱(C6) ${(a*100).toFixed(2)}%`);}
   const r0=stats(hold(B({uva:5,uda:.5,bla:0}),57).l).rms,r1=stats(hold(B({uva:5,uda:.5,bla:1}),57).l).rms;console.log(`  blend 0 / 1 rms ${r0.toFixed(3)} / ${r1.toFixed(3)} (0은 가운데 보이스만)`);break;}
  case 'vtl':{sweep('sma',11,{saa:.6},'spectral morph',bad);sweep('wma',9,{wwa:.5,lvb:.4},'wave morph',bad);sweep('f1m',8,{cut:1200,res:.5},'filter model',bad);sweep('sta',11,{uva:4,uda:.1},'stack',bad);
   const c0=cen(B({sma:6,saa:0})),c1=cen(B({sma:6,saa:.85}));console.log(`  spectral low pass 무게중심 ${c0.toFixed(0)} → ${c1.toFixed(0)}Hz`);if(!(c1<c0*.6))bad.push('vtl spectral lp');
   {const R=hold(B({wa:12,pa:0,sma:9,saa:1}),45);const s=spectrum(R.l,SR*.3|0,16384);console.log(`  shepard 100% 사인: 봉우리 ${s.peak.toFixed(1)}Hz (원래 110Hz, 한 옥타브 위면 220)`);if(Math.abs(s.peak-220)>3)bad.push('vtl shepard');}
   {const R=hold(B({wa:12,pa:.66,sma:3,saa:.6}),45);const s=spectrum(R.l,SR*.3|0,16384,110);console.log(`  harmonic stretch 배음 ${s.harm.join(' ')}`);}
   const al2=alias(B({sma:8,saa:.7,wma:1,wwa:.5}),96);console.log(`  phase disperse + sync 앨리어싱(C7) ${(al2*100).toFixed(2)}%`);break;}
  case 'msv':{sweep('wma',5,{wwa:.6},'intensity mode',bad);sweep('f1t',13,{cut:1200,res:.5},'filter 1',bad);sweep('i1t',7,{i1a:.6},'insert 1',bad);sweep('mma',4,{mop:7},'mod osc',bad);
   const s0=spectrum(hold(B({wa:12,pa:1,wma:0,wwa:0}),45).l,SR*.3|0,16384,110),s1=spectrum(hold(B({wa:12,pa:1,wma:0,wwa:1}),45).l,SR*.3|0,16384,110);
   console.log(`  spectrum 사각 intensity 0: 배음 ${s0.harm.join(' ')}`);console.log(`  spectrum 사각 intensity 1: 배음 ${s1.harm.join(' ')}`);if(!(s0.harm[2]<-25))bad.push('msv spectrum min not sine');
   {const R=hold(B({fbk:1,f1t:2,res:1,cut:800}),45,1.5);console.log(`  피드백 최대 + 공진 최대: 최대 ${stats(R.l).pk.toFixed(2)}${R.nan?' NaN':''}`);if(R.nan||stats(R.l).pk>1.5)bad.push('msv feedback');}break;}
  case 'pgm':{sweep('wma',4,{wwa:.5,mdc:7},'wt mod type',bad);sweep('f1t',7,{cut:1200,res:.5,f1m:.3},'filter 1',bad);sweep('umo',3,{uva:5,uda:.3},'unison mode',bad);
   {const s=spectrum(hold(B({lva:0,lvb:.8,ocb:0,a1w:0}),45).l,SR*.3|0,16384,110);console.log(`  analog 톱니 배음(이론 0 -6 -9.5 -12 -14 -15.6) ${s.harm.slice(0,6).join(' ')}`);if(Math.abs(s.harm[1]+6)>1.5)bad.push('pgm analog saw');}
   {const s=spectrum(hold(B({lva:0,lvb:.8,ocb:0,a1v:0,a2v:.8,a2s:7,a2d:0,asy:1}),45).l,SR*.3|0,16384,110);console.log(`  osc2 싱크(osc1 110Hz, osc2 +7반음): 봉우리 ${s.peak.toFixed(1)}Hz 배음 ${s.harm.slice(0,5).join(' ')} (기본음이 110Hz에 고정)`);}
   const a=alias(B({pda:.8}),84);console.log(`  위상 왜곡 .8 앨리어싱(C6) ${(a*100).toFixed(2)}%`);break;}
  case 'awt':{sweep('wma',4,{wwa:.5,wxa:.5},'osc effect',bad);sweep('umo',7,{uva:6,uda:.5},'unison mode',bad);sweep('f1c',5,{f1o:1,cut:900,res:.6,drv:.3},'circuit lp',bad);sweep('f1t',5,{f1o:1,cut:900,res:.5,f1m:.5},'filter type',bad);
   sweep('frt',3,{f1o:1,f2o:1,lvb:.6,cut:800,cut2:3000,f2t:1},'routing',bad);
   {const R=render(E,B({umo:4,uva:4,uda:.5}),note(57,0,.05),.05);const R2=render(E,B({umo:1,uva:4,uda:.5}),note(57,0,.05),.05);console.log(`  phase sync 첫 20ms 최대 ${stats(R.l,0,SR*.02|0).pk.toFixed(3)} / classic ${stats(R2.l,0,SR*.02|0).pk.toFixed(3)} (같은 위상이면 더 큼)`);}break;}
  case 'syl':{const W=['sine','triangle','saw','pulse','hpulse','qpulse','trisaw','noise'];
   for(let w=0;w<7;w++){const s=spectrum(hold(B({o1w:w}),45).l,SR*.3|0,16384,110);console.log(`  ${W[w].padEnd(8)} 배음 ${s.harm.slice(0,6).join(' ')}`);
    if(w===2&&Math.abs(s.harm[1]+6)>1.5)bad.push('syl saw');if(w===3&&s.harm[1]>-25)bad.push('syl square even');}
   sweep('fta',4,{cut:1200,res:.5},'filter a type',bad);
   for(const wr of [0,1]){const R=hold(B({fta:1,cut:600,res:.6,dra:1,wrm:wr}),45);const s=spectrum(R.l,SR*.3|0,16384,110);console.log(`  drive 1 warm ${wr}: 배음 ${s.harm.slice(0,6).join(' ')}${R.nan?' NaN':''}`);if(R.nan)bad.push('syl warm');}
   {const sp=pitch(E,B({o1o:1,o1n:-5}),45,'octave +1 note -5');if(Math.abs(T.cents(sp.peak,mtof(52)))>3)bad.push('syl octave/note');}
   {const R=hold(B({o1w:2,o1u:1,o1r:1,o1p:0,o2w:2,o2u:1,o2v:.8,o2i:1,o2r:1,o2p:.25}),45);const s=spectrum(R.l,SR*.3|0,16384,110);console.log(`  톱니 - 뒤집은 톱니(위상 .25) = 25% 펄스: 배음 ${s.harm.slice(0,6).join(' ')} (4번째가 크게 줄어야 함)`);}break;}
  case 'spr':{sweep('sm1',7,{sa1:.5,sb1:.3},'osc mode',bad);sweep('f1t',20,{cut:1200,res:.5},'filter 1',bad);sweep('umo',10,{su1:4,sd1:.1},'uni mode',bad);
   for(const a of [0,1]){const s=spectrum(hold(B({sa1:a}),45).l,SR*.3|0,16384,110);console.log(`  classic ctrl a ${a}: 배음 ${s.harm.slice(0,6).join(' ')}`);if(a===1&&s.harm[1]>-25)bad.push('spr ctrl a square');}
   {const s=spectrum(hold(B({sm1:2,sa1:.3,sb1:.5}),45).l,SR*.3|0,16384,110);console.log(`  fm (b .5 = 모듈레이터 4배): 배음 ${s.harm.join(' ')}`);}
   {const R=render(E,B({s:.8,slt:.5,sll:.1,d:.05}),note(45,0,2),2);console.log(`  slope: 0.3초 ${stats(R.l,SR*.3|0,SR*.35|0).rms.toFixed(3)} → 1.5초 ${stats(R.l,SR*1.5|0,SR*1.55|0).rms.toFixed(3)} (sll 쪽으로 줄어듦)`);}break;}}
  return bad;};};
