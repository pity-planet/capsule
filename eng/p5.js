/* ---------------- Sequential Prophet-5 Rev 3 (p5) ----------------
   기준: Sequential Prophet-5 Users Guide(2020, Rev4 재발매판, Rev3 모드 설명 포함), sdiy.info Prophet-5 항목(Rev3 부품표: CEM3340 VCO, CEM3320 VCF, CEM3310 EG, CA3280 VCA)
     https://sequential.com/product/prophet-5/  https://sdiy.info/wiki/Sequential_Circuits_Prophet-5
   - 5보이스, 보이스마다 VCO 2개(CEM3340). OSC A: 톱니와 가변 펄스(동시에 켤 수 있음). OSC B: 톱니, 삼각, 가변 펄스(동시에)
   - FREQUENCY는 4옥타브를 반음 단위로. OSC B FINE은 위로 거의 반음. B의 LO FREQ(LFO로 씀), KEYBOARD 끄기(건반 무시)
   - SYNC: OSC A가 OSC B에 동기된다(B가 한 주기를 시작할 때마다 A를 처음으로). 사용 설명서 그대로
   - 믹서: OSC A, OSC B, 화이트 노이즈
   - 필터: CEM3320 4극 24dB 저역 통과, RESONANCE 최대에서 자기 발진. KEYBOARD off/half/full. ENV AMOUNT 0–10
   - 엔벨로프 2개(CEM3310 ADSR). Rev3의 Curtis 엔벨로프는 SSM보다 곡선이 강하다(설명서): 어택은 목표가 피크보다 높은 RC 충전
   - POLY-MOD: 출처 FILTER ENV, OSC B(파형 선택이 그대로 반영) → 목적지 FREQ A, PW A, FILTER. 보이스마다 따로 걸린다
   - LFO: 톱니, 삼각, 사각(동시에 켤 수 있음). 삼각은 양극, 톱니와 사각은 양(+)쪽만(설명서). WHEEL-MOD SOURCE MIX로 LFO와 노이즈를 섞어
     FREQ A, FREQ B, PW A, PW B, FILTER로. INITIAL AMOUNT는 늘 걸리고 모드 휠이 더한다. 노이즈 출처는 핑크(sdiy)
   - UNISON: 5보이스를 한 음에 겹친다. 글라이드는 보이스마다. RELEASE 스위치를 끄면 두 엔벨로프의 릴리스가 가장 짧게
   - 보이스 허용 오차: 보이스 카드마다 음정·컷오프·엔벨로프 시간이 조금씩 다르다(보정 트리머 45개, sdiy). 슬롯별 고정 편차로 둔다
   - 근사: 노브 눈금 → 실제 값(컷오프 20Hz–20kHz 10옥타브, 엔벨로프 어택 1ms–10s, 디케이·릴리스 4ms–15s, LFO 0.04–20Hz,
     ENV AMOUNT 최대 8옥타브, 폴리모드 깊이: FREQ A 4옥타브/단위, FILTER 6옥타브/단위, PW A ±45%), LO FREQ 배율(1/256), 동기 경계 보정 */
const P5V=5;
function p5I(v,p,S){v.S=S;const T=abTol(S,'p5tol',P5V);v.pc=v.tn;v.fe=new ABEnv();v.ae=new ABEnv();v.fe.on();v.ae.on();
 const uni=(p.uni|0)>0;const n=uni?P5V:1;const base=uni?0:abSlot(S,'p5tol',P5V);v.u=[];
 for(let i=0;i<n;i++){const t=T[(base+i)%P5V];v.u.push({pa:Math.random(),pb:Math.random(),f:new ABLad(),t});}
 v.ts=uni?1:v.u[0].t.t;v.ug=1/Math.pow(n,.7);}
function p5RT(v){v.fe.on();v.ae.on();}
function p5Rel(v){v.fe.off();v.ae.off();}
function p5R(v,p,k,S){
 v.pc=k.p5gl>0?v.tn+k.p5gl*(v.pc-v.tn):v.tn;v.cn=v.pc;/* 글라이드: 피치 CV의 RC */
 const ts=v.ts,rl=(p.rel??1)>0;
 const fe=v.fe.tick(0,k.p5fa*ts,0,k.p5fd*ts,ab10(p.fs??5),rl?k.p5fr*ts:.004);
 const ae=v.ae.tick(0,k.p5aa*ts,0,k.p5ad*ts,ab10(p.as??10),rl?k.p5ar*ts:.004);
 if(v.ae.st===0){v.dead=true;return 0;}
 const wm=S.p5wm;/* 휠 모드 신호(LFO·노이즈 혼합 × 양) */
 const tol=ab10(p.tol??3);const kt=[0,.5,1][p.kbd|0];
 let out=0;
 for(let i=0;i<v.u.length;i++){const u=v.u[i];
  /* OSC B */
  const nb=((p.bkb??1)>0?v.pc:48)+(p.bfr||0)+ab10(p.bfi)*.9+u.t.b*tol+S.bend+((p.wfb|0)?wm*12:0);
  const fb=mtof(nb)*((p.blo|0)?1/256:1),db=fb*ISR;
  u.pb+=db;let wrap=false;if(u.pb>=1){u.pb-=1;wrap=true;}
  const pwb=cl(ab10(p.bpw??5)+((p.wpb|0)?wm*.45:0),.01,.99);
  let ob=0;if(p.bsw|0)ob+=sawB(u.pb,db);if(p.btr|0)ob+=1-4*Math.abs(u.pb-.5);if(p.bsq|0)ob+=sqB(u.pb,db,pwb);
  /* 폴리모드 합: FILTER ENV 양 × 엔벨로프 + OSC B 양 × B 출력 */
  const pm=fe*ab10(p.pmf)+ob*ab10(p.pmo);
  /* OSC A */
  const na=v.pc+(p.afr||0)+u.t.a*tol+S.bend+((p.pda|0)?pm*48:0)+((p.wfa|0)?wm*12:0);
  const fa=mtof(na),da=fa*ISR;
  u.pa+=da;if(u.pa>=1)u.pa-=Math.floor(u.pa);else if(u.pa<0)u.pa-=Math.floor(u.pa);
  if((p.sync|0)&&wrap)u.pa=u.pb*da/db;/* B가 주기를 시작한 순간 A를 처음으로(넘친 만큼은 A 속도로 환산) */
  const pwa=cl(ab10(p.apw??5)+((p.ppw|0)?pm*.45:0)+((p.wpa|0)?wm*.45:0),.01,.99);
  let oa=0;if(p.asw??1)oa+=sawB(u.pa,da);if(p.asq|0)oa+=sqB(u.pa,da,pwa);
  const nz=Math.random()*2-1;
  const mix=(oa*(p.ma??10)+ob*(p.mb||0)+nz*(p.mn||0)*.8)/10*.5+tiny();
  /* 필터 CV: 컷오프 노브, ENV AMOUNT, 건반, 폴리모드, 휠 모드, 보이스 편차 (옥타브) */
  const oc=(p.cut??5)+fe*ab10(p.fenv)*8+kt*(v.pc-48)/12+((p.pfl|0)?pm*6:0)+((p.wfl|0)?wm*3:0)+u.t.f*tol;
  const y=u.f.run(mix,20*Math.pow(2,oc),ab10(p.res)*1.04,.9);
  out+=y;}
 return out*v.ug*ae*.75;}
function p5Prep(S,p,k){k.p5fa=kn(p.fa??0,.001,10);k.p5fd=kn(p.fd??5,.004,15);k.p5fr=kn(p.fr??5,.004,15);
 k.p5aa=kn(p.aa??0,.001,10);k.p5ad=kn(p.ad??5,.004,15);k.p5ar=kn(p.ar??5,.004,15);
 k.p5gl=(p.gl||0)>0?Math.exp(-1/(kn(p.gl,.001,2)*SR)):0;k.p5lr=kn(p.lfr??5,.04,20);
 p.mode=(p.uni|0)>0?1:0;/* UNISON: 한 음(마지막 음 우선), 엔벨로프는 새 음마다 다시 */}
function p5Lfo(S,p,k){S.p5ph=(S.p5ph||0)+k.p5lr*ISR;if(S.p5ph>=1)S.p5ph-=1;const ph=S.p5ph;
 let l=0,c=0;if(p.lsw|0){l+=ph;c++;}if(p.ltr??1){l+=1-4*Math.abs(ph-.5);c++;}if(p.lsq|0){l+=ph<.5?1:0;c++;}if(c)l/=c;
 if(!S.p5pk)S.p5pk={pk:new Float64Array(7)};const pn=mgPink(S.p5pk,Math.random()*2-1)*3;
 const mx=ab10(p.wmx);const src=(1-mx)*l+mx*pn;S.p5wm=src*cl(ab10(p.lia)+S.mw,0,1);}
Object.assign(ENG,{p5:[p5I,p5R,p5Rel,p5RT]});POLY.p5=P5V;HOOK.p5={prep:p5Prep,lfo:p5Lfo,post:(S,p,k,L,R,n)=>abDC(S,'p5dc',L,R,n)};
