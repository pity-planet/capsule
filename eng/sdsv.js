/* ===================== Simmons SDS-V (sdsv) =====================
   기준(원본): 공장 모듈 회로도와 블록 도표(archive.org simmons-sds-v-schematics), SDS-V 사용 설명서.
   - 드럼 모듈 하나 = VCO(1458, 삼각파 + RC 저역) + 잡음(2N5172) → SSM2044 4극 저역 필터 → CA3080 VCA 둘, 그리고 클릭 엔벨로프가 잡음을 여는 세 번째 VCA
   - 엔벨로프 셋: 높은 이득(약하게 쳐도 꽉 참), 낮은 이득(세게 칠 때만), 클릭(스파이크). 베이스·스네어의 벤드는 높은 이득 쪽이라 세기와 무관,
     톰의 벤드는 낮은 이득 쪽이라 세게 칠수록 음이 더 높이서 시작한다(설명서 "Harder hits send the pitch higher")
   - 잡음 필터 컷오프 = NOISE PITCH, 처음에 밝다가 소리가 줄며 어두워진다(필터 스윕, 스네어는 0). 스네어만 VCO에 변조 발진기
   - 앞면 노브(위에서부터): noise pitch, tone pitch, bend(아래로만), decay(전체 길이), noise/tone, click/drum
   - 하이햇·심벌 모듈은 아날로그 잡음만이 아니라 EPROM에 든 디지털 심벌 녹음을 돌린다(tone = 재생 속도, noise/tone = 잡음과 녹음 비율, sweep·bend는 양방향, bell/cymbal)
   근사(원본 자료에 부품값이 없어 확인 못 함): 음높이 범위(베이스 30–440Hz, 스네어·톰 100–880Hz, 로 톰 30–880Hz)와 벤드 폭 약 3옥타브는
   역설계 에뮬레이션(VSDSX) 문서 값, 감쇠·스윕 시간 범위, 스네어 변조 발진기 속도와 깊이, EPROM 심벌 원음(8비트 합성음으로 대신, 앞뒤 왕복 재생) */
(()=>{
const K=v=>(v??5)/10,kn2=(v,a,b)=>a*Math.pow(b/a,K(v));
const MOD={b:{lo:30,hi:440,sw:1,snare:0,tomBend:0},s:{lo:100,hi:880,sw:0,snare:1,tomBend:0},t1:{lo:30,hi:880,sw:1,snare:0,tomBend:1},t2:{lo:100,hi:880,sw:1,snare:0,tomBend:1},t3:{lo:100,hi:880,sw:1,snare:0,tomBend:1}};
function drum(id){const M=MOD[id],q=k=>id+k;return{init(v,p){v.ph=0;v.mp=0;v.f1=new DKSvf();v.f2=new DKSvf();v.lp=new DKOne();v.vel=cl(v.vel??.8,0,1);
  /* 엔벨로프 세기: 높은 이득은 약하게 쳐도 거의 가득, 낮은 이득은 세게 칠 때만 */v.hg=Math.min(1,v.vel*2.2);v.lg=v.vel*v.vel;},
 run(v,p,S,ts){const dec=kn2(p[q('dc')],.05,2.5);const env=Math.exp(-ts/(dec/6.9*1.0));
  const bendEnv=Math.exp(-ts/(dec*.18))*(M.tomBend?v.lg:v.hg);const f=kn2(p[q('tp')],M.lo,M.hi)*Math.pow(2,3*K(p[q('bd')])*bendEnv)*(M.snare?1+.012*Math.sin(2*Math.PI*35*ts):1);
  v.ph+=f*ISR;if(v.ph>=1)v.ph-=1;const tone=v.lp.lp(1-4*Math.abs(v.ph-.5),f*3);/* 삼각파 + RC 저역 */
  const fc=kn2(p[q('np')],150,12000)*Math.pow(2,M.sw*2.5*env);const w=Math.random()*2-1;v.f1.run(w,fc,M.snare?1.6:.7);v.f2.run(v.f1.lp,fc,M.snare?1.6:.7);const nz=v.f2.lp*1.6;
  const nt=K(p[q('nt')]),body=(tone*(1-nt)+nz*nt)*env*v.hg;
  const clickEnv=Math.exp(-ts/.0015);const cd=K(p[q('ck')]);const click=nz*clickEnv*2.5;
  return (body*(1-cd*.5)+click*cd)*1.1;}};}
/* 하이햇·심벌 모듈: 8비트 원음을 앞뒤로 왕복 재생(555 클럭) + 잡음, 양방향 스윕과 벤드 */
function rnd(seed){let s=seed>>>0;return()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};}
const CYM=(()=>{const N=4096,r=rnd(55),b=new Float32Array(N),P=[];for(let i=0;i<40;i++)P.push({f:300+r()*90,ph:r(),a:.3+r()*.7});/* 주기 단위로 감는 짧은 녹음이라 표본 위치 기준 주파수 */
 for(let n=0;n<N;n++){let s=0;for(const q of P)s+=q.a*sn(q.ph+q.f*n/N*7);b[n]=s/40*2+(r()*2-1)*.35;}let m=0;for(const x of b)m=Math.max(m,Math.abs(x));for(let n=0;n<N;n++)b[n]=Math.round(b[n]/m*127)/127;return b;})();
function cym(id,closed){const q=k=>id+k;return{choke:closed!=null?'hh':null,open:closed===false,init(v,p){v.pi=0;v.dir=1;v.f=new DKSvf();v.h=new DKOne();v.vel=cl(v.vel??.8,0,1);},
 run(v,p,S,ts){const dec=closed?.06:kn2(p[q('dc')],.15,4);const env=Math.exp(-ts*6.9/dec);const sw=((p[q('sw')]??0))/5,bd=((p[q('bd')]??0))/5;
  const clk=kn2(p[q('tp')],8000,40000)*Math.pow(2,bd*(1-env)*-1);v.pi+=v.dir*clk*ISR;if(v.pi>=CYM.length-1){v.pi=CYM.length-1;v.dir=-1;}if(v.pi<=0){v.pi=0;v.dir=1;}
  const smp=CYM[v.pi|0];const nt=K(p[q('nt')]);const x=smp*(1-nt)+(Math.random()*2-1)*nt;
  const fc=5000*Math.pow(2,sw*2.5*(env-.5));v.f.run(x,fc,.8);const bl=K(p[q('bl')]);const y=v.h.hp(v.f.lp*(1-bl)+v.f.bp*bl*2.2,600);return y*env*(.4+.6*v.vel)*1.3;}};}
const pads=new Array(16).fill(null);pads[0]=drum('b');pads[2]=drum('s');pads[8]=drum('t1');pads[9]=drum('t2');pads[10]=drum('t3');
pads[5]=cym('h',true);pads[6]=cym('h',false);pads[7]=cym('c',null);
dkRegister('sdsv',{pads,gain:.6});})();
