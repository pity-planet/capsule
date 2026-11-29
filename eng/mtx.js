/* ---------------- Oberheim Matrix-1000 / Matrix-6 (mtx) ----------------
   기준: Oberheim Matrix-6 사용 설명서 파라미터 표(Matrix-1000은 같은 보이스 구조와 패치 형식), Matrix-6/1000 보이스 칩 CEM3396 데이터시트 개요
   - 6보이스. DCO 2개(디지털 제어 발진기라 음정 흔들림 없음). 파라미터는 실기 단위: 대부분 0–63, VCF 주파수 0–127, 양은 ±63
   - DCO: FREQ(반음), WAVE SHAPE 0 = 톱니 … 63 = 삼각(중간은 비대칭 삼각), PULSE WIDTH(31 근처 = 사각), WAVE SELECT off/pulse/wave/both,
     DCO2는 noise 추가, DCO2 DETUNE ±31. SYNC: DCO1이 DCO2에 하드 동기(파라미터가 DCO1 쪽에 있음)
   - 고정 경로(설명서의 전용 파라미터): LFO1 → DCO1·2 FREQ, LFO2 → DCO1·2 PW, ENV1 → VCF FREQ, DCO1 → VCF FM(오디오), ENV3 → VCF FM 양,
     ENV2 → VCA2, 벨로시티 → VCA1, 키보드 → VCF
   - VCF: CEM3396 안의 4극 저역 통과(CEM3320 계열 구조). 공진 63에서 자기 발진. VCA1(볼륨) × VCA2(ENV2)
   - 엔벨로프 3개 DADSR + AMPLITUDE. LFO 2개(보이스마다): 삼각, 올라가는 톱니, 내려가는 톱니, 사각, 랜덤(S&H), 노이즈, 트리거(건반마다 위상 초기화)
   - 램프 2개(건반을 누르면 0에서 1로 올라가는 직선), 트래킹 제너레이터(입력을 5점 꺾은선으로 바꿈)
   - 모듈레이션 매트릭스: 실기는 10칸(출처 20, 목적지 32). 여기서는 4칸, 출처 11가지, 목적지 20가지로 줄였다
   - 근사: 시간·속도 눈금(엔벨로프 어택 1ms–20s, 디케이·릴리스 2ms–26s, LFO 0.05–41Hz, 램프 2ms–26s, 포르타멘토 최대 6s),
     목적지별 양 환산(DCO 주파수 1단위 = 0.5반음, VCF 1단위 = 2반음), DCO FREQ 12 = 건반 음높이, DETUNE 1단위 = 2센트,
     매트릭스 칸 수, 싱크는 하드만, 엔벨로프 트리거 모드·LFO 샘플 파형 없음 */
const MXS=['off','env 1','env 2','env 3','lfo 1','lfo 2','ramp 1','ramp 2','keyboard','velocity','tracking','lever 2'];
const MXD=['off','dco1 freq','dco1 pw','dco1 shape','dco2 freq','dco2 pw','dco2 shape','mix','vcf fm','vcf freq','vcf res','vca 1','vca 2','lfo1 speed','lfo1 amp','lfo2 speed','lfo2 amp','env1 attack','env1 decay','env1 amp','portamento'];
const mxT=(v,a,b)=>a*Math.pow(b/a,cl(v,0,63)/63);/* 0–63 → a..b 지수 */
function mxI(v,p,S){v.pc=v.tn;v.e=[new ABEnv(),new ABEnv(),new ABEnv()];v.e.forEach(e=>e.on());v.p1=0;v.p2=0;v.f=new ABLad();
 v.l=[0,1].map(i=>({ph:(p["l"+(i+1)+"t"]|0)?0:Math.random(),sh:0}));v.lv=[0,0];v.rp=[0,0];v.md=new Float64Array(MXD.length);v.ft=abTol(S,"mxtol",6)[abSlot(S,"mxtol",6)].f*.3;/* 보이스 카드마다 필터 컷오프 편차(±0.075옥타브, DCO라 음정 편차는 없음) */}
function mxRT(v,p){v.e.forEach(e=>e.on());v.rp=[0,0];if(v.pp){for(let i=0;i<2;i++)if((v.pp['l'+(i+1)+'t']|0))v.l[i].ph=0;}}
function mxRel(v){v.e.forEach(e=>e.off());}
function mxLfo(L,w,sp){L.ph+=sp*ISR;if(L.ph>=1){L.ph-=1;L.sh=Math.random()*2-1;}const ph=L.ph;
 return w===0?1-4*Math.abs(ph-.5):w===1?2*ph-1:w===2?1-2*ph:w===3?(ph<.5?1:-1):w===4?L.sh:Math.random()*2-1;}
function mxR(v,p,k,S){v.pp=p;const md=v.md;
 /* 포르타멘토 */
 const pt=(p.port||0)+md[20];v.pc=pt>0?v.tn+Math.exp(-1/(mxT(pt,.001,6)*SR))*(v.pc-v.tn):v.tn;v.cn=v.pc;
 /* 엔벨로프 */
 const ev=[0,0,0];for(let i=0;i<3;i++){const q='e'+(i+1);const at=(p[q+'a']||0)+(i===0?md[17]:0),dc=(p[q+'d']??30)+(i===0?md[18]:0);
  ev[i]=v.e[i].tick(mxT(p[q+'dl']||0,.001,20)*((p[q+'dl']||0)>0?1:0),mxT(at,.001,20),0,mxT(dc,.002,26),cl((p[q+'s']??63)/63,0,1),mxT(p[q+'r']??20,.002,26))*cl(((p[q+'amp']??63)+(i===0?md[19]:0))/63,0,1);}
 if(v.e[1].st===0){v.dead=true;return 0;}/* VCA2를 여는 ENV2가 끝나면 보이스도 끝 */
 /* LFO, 램프, 트래킹 */
 for(let i=0;i<2;i++){const q='l'+(i+1);const sp=mxT((p[q+'sp']??30)+md[13+2*i],.05,41);v.lv[i]=mxLfo(v.l[i],p[q+'w']|0,sp)*cl(((p[q+'amp']??63)+md[14+2*i])/63,0,1);}
 for(let i=0;i<2;i++){const r=p['r'+(i+1)]||0;v.rp[i]=Math.min(1,v.rp[i]+ISR/mxT(r,.002,26));}
 const kb=cl((v.pc-36)/60,0,1);const ti=p.tin|0;const tx=cl(ti===0?kb:ti===1?.5+.5*v.lv[0]:ti===2?ev[0]:v.vel,0,1);
 const tp=[p.t1??0,p.t2??16,p.t3??32,p.t4??48,p.t5??63];const tq=tx*4,tj=Math.min(3,tq|0);const trk=(tp[tj]+(tp[tj+1]-tp[tj])*(tq-tj))/63;
 /* 매트릭스 */
 const src=[0,ev[0],ev[1],ev[2],v.lv[0],v.lv[1],v.rp[0],v.rp[1],kb*2-1,v.vel,trk,S.mw];md.fill(0);
 for(let i=1;i<=4;i++){const d=p['m'+i+'d']|0,s=p['m'+i+'s']|0;if(d&&s)md[d]+=src[s]*(p['m'+i+'a']||0);}
 /* DCO */
 const nb=v.pc+S.bend+(p.tune||0);
 const n1=nb+(p.d1f??12)-12+(v.lv[0]*(p.d1l||0)+md[1])*.5,n2=nb+(p.d2f??12)-12+(p.d2d||0)*.02+(v.lv[0]*(p.d2l||0)+md[4])*.5;
 const f1=mtof(n1),f2=mtof(n2),dt1=f1*ISR,dt2=f2*ISR;
 v.p2+=dt2;let wrap=false;if(v.p2>=1){v.p2-=1;wrap=true;}v.p1+=dt1;if(v.p1>=1)v.p1-=1;if((p.d1y|0)&&wrap)v.p1=v.p2*dt1/dt2;
 const pw1=cl(((p.d1w??31)+v.lv[1]*(p.d1p||0)+md[2])/63,.02,.98),pw2=cl(((p.d2w??31)+v.lv[1]*(p.d2p||0)+md[5])/63,.02,.98);
 const r1=1-.5*cl(((p.d1s||0)+md[3])/63,0,1),r2=1-.5*cl(((p.d2s||0)+md[6])/63,0,1);
 const w1=p.d1v??2,w2=p.d2v??2;let o1=0,o2=0;
 if(w1&1)o1+=sqB(v.p1,dt1,pw1);if(w1&2)o1+=abAsym(v.p1,dt1,r1);
 if(w2===4)o2=Math.random()*2-1;else{if(w2&1)o2+=sqB(v.p2,dt2,pw2);if(w2&2)o2+=abAsym(v.p2,dt2,r2);}
 const mx=cl(((p.mix??31)+md[7])/63,0,1);const x=(o1*(1-mx)+o2*mx)*.5+tiny();
 /* VCF */
 const fm=cl(((p.ffm||0)+ev[2]*(p.ffe||0)+md[8])/63,0,1);
 const u=(p.ff??64)+ev[0]*(p.fe1||0)*2+md[9]*2+(p.fkb??32)/63*(v.pc-60)+fm*o1*24;
 const y=v.f.run(x,15*Math.pow(2,u/12+v.ft),cl(((p.fr||0)+md[10])/63,0,1)*1.04,.9);
 /* VCA1 × VCA2 */
 const a1=cl(((p.v1??63)+(p.v1v||0)*(v.vel-1)+md[11])/63,0,1),a2=cl(((p.va2??63)*ev[1]+md[12])/63,0,1);
 return y*a1*a2*.7;}
Object.assign(ENG,{mtx:[mxI,mxR,mxRel,mxRT]});POLY.mtx=6;HOOK.mtx={post:(S,p,k,L,R,n)=>abDC(S,'mxdc',L,R,n)};
