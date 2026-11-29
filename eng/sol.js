/* ---------------- ARP / Eminent Solina String Ensemble (sol) ----------------
   기준: Wikipedia ARP String Ensemble(12음 발생기 + 옥타브 분주, 49건반 완전 폴리, BBD 3줄 코러스와 LFO 2개, SE-I/II 모노, SE-III/IV 스테레오),
     KVR "solina ensemble effect" 토론(JCJR: 분주 사각파를 음·옥타브마다 수동 소자로 다듬은 오목한 축전기 방전꼴 톱니, 모든 음을 섞은 뒤 코러스 하나,
     brok landers: 코러스 LFO는 사각을 저역 통과한 사인 비슷한 꼴),
     Florian Anwander "Roland string choruses"(같은 계열 RS-202: BBD 3줄, 6.25Hz와 0.66Hz LFO가 짝을 이뤄 서로 120°씩 어긋난 3상)
     https://en.wikipedia.org/wiki/ARP_String_Ensemble  https://www.kvraudio.com/forum/viewtopic.php?p=2620101  http://www.florian-anwander.de/roland_string_choruses/
   - 음 발생: 마스터 클럭을 정수로 나눈 최상위 옥타브 12음(탑 옥타브 분주 IC, MK50240 계열 분주비 239–451, 클럭 2.00024MHz. Solina에 실제로 쓰인 칩 번호는 확인 못 함)을 다시 2진 분주.
     같은 음이름은 모든 옥타브가 한 발진기에서 나오므로 위상이 묶여 있다(보이스끼리 맥놀이 없음). 분주비 때문에 평균율에서 몇 센트 어긋난다
   - 파형: 분주 사각파가 바뀔 때마다 축전기를 채우고 한 주기 동안 저항으로 방전하는 오목한 톱니(JCJR 설명). 트럼펫·호른은 사각파 쪽
   - 레지스터(탭): 바이올린, 비올라, 트럼펫, 호른은 건반 전체, 첼로·콘트라베이스는 아래쪽 베이스 구간만. 보이스는 레지스터별 버스로 모여
     공통 음색 필터를 지난 뒤(분주식 오르간 구조) 한 앙상블로 들어간다
   - 엔벨로프: 건반마다 키잉 회로. CRESCENDO(어택), SUSTAIN(릴리스) 슬라이더
   - 앙상블: BBD 3줄을 느린 LFO와 빠른 LFO의 합으로 변조, 각 줄은 120°씩 어긋난 위상. 출력은 세 줄의 합(원음 없음). SE-I/II는 모노,
     스테레오 선택 시 세 줄을 왼쪽·가운데·오른쪽으로(SE-III/IV를 흉내, 근사)
   - 근사: 레지스터별 피트와 음색 필터 값, 베이스 구간 경계(c4 아래), 방전 시정수(주기의 0.35배), 엔벨로프 시간 범위(어택 10ms–3s, 릴리스 50ms–5s),
     BBD 지연(중심 6ms, 느린 ±1.5ms, 빠른 ±0.25ms)과 BBD 대역(9kHz), LFO 수치는 Solina 실측이 아니라 RS-202 값 */
const SOLDIV=[239,451,426,402,379,358,338,319,301,284,268,253];/* c c# d d# e f f# g g# a a# b. 2MHz/239 = 8369Hz = MIDI 120, 나머지는 MIDI 109–119 */
const SOLCLK=2000240;
/* 레지스터 → 버스: 0 위 8' 톱니, 1 위 4' 톱니, 2 위 8' 사각, 3 아래 8' 톱니, 4 아래 16' 톱니 */
function solI(v,p,S){v.e=new ABEnv();v.e.on();const n=v.n|0;v.pc=((n%12)+12)%12;v.oct=(v.pc===0?120:108+v.pc)-n;/* 최상위 음에서 몇 반음 아래인지(12의 배수) */
 v.lo=n<(p.split??60);v.h=[0,0,0,0,0];}
function solRel(v){v.e.off();}function solRT(v){v.e.on();}
/* 분주 출력 위상: 최상위 음 위상 P를 2^k로 나눈다 */
function solPh(S,pc,k){const x=S.solP[pc]*SOLP2[k+2];return x-Math.floor(x);}
const SOLP2=new Float64Array(16).map((_,i)=>Math.pow(2,-(i-2)));/* 2^-k, k = -2..13 */
/* 축전기 방전 톱니: 주기 시작에 1로 충전, 이후 exp(-φ/a). 계단 크기만큼 polyBLEP, 직류 제거 */
const SOLA=.35,SOLE=Math.exp(-1/SOLA),SOLM=SOLA*(1-SOLE);
const SOLX=new Float32Array(1025).map((_,i)=>Math.exp(-i/1024/SOLA));/* 방전 곡선 표 */
function solSaw(ph,dt){const x=ph*1024,i=x|0;const e=SOLX[i]+(SOLX[i+1]-SOLX[i])*(x-i);return(e-SOLM+(1-SOLE)*.5*blep(ph,dt))*2/(1-SOLE);}
function solR(v,p,k,S){const e=v.e.tick(0,k.solA,0,1,1,k.solR);if(v.e.st===0){v.dead=true;return 0;}
 const B=S.solB,i=S.solI;if(!B||i<0)return 0;const pc=v.pc,k8=v.oct/12;const g=e*(.55+.45*v.vel)*.045;
 const f8=SOLCLK/SOLDIV[pc]*SOLP2[k8+2]*k.solT;/* 8' 음 */
 const up=(p.vln|0)||(p.vla|0)||(p.trp|0)||(p.hrn|0);
 if(up){if((p.vln|0)||(p.vla|0))B[0][i]+=solSaw(solPh(S,pc,k8),f8*ISR)*g;
  if(p.vln|0)B[1][i]+=solSaw(solPh(S,pc,k8-1),2*f8*ISR)*g;
  if((p.trp|0)||(p.hrn|0)){B[2][i]+=sqB(solPh(S,pc,k8),f8*ISR,.5)*g;}}
 if(v.lo){if(p.cel|0)B[3][i]+=solSaw(solPh(S,pc,k8),f8*ISR)*g;if(p.cbs|0)B[4][i]+=solSaw(solPh(S,pc,k8+1),.5*f8*ISR)*g;}
 return 0;}
/* RBJ 쿡북 2차(저역, 고역, 대역, 피킹) */
class SolBQ{constructor(t,f,q,db){const w=2*Math.PI*f/SR,c=Math.cos(w),s=Math.sin(w),al=s/(2*q);let b0,b1,b2,a0,a1,a2;
 if(t==='lp'){b0=(1-c)/2;b1=1-c;b2=b0;a0=1+al;a1=-2*c;a2=1-al;}else if(t==='hp'){b0=(1+c)/2;b1=-(1+c);b2=b0;a0=1+al;a1=-2*c;a2=1-al;}
 else if(t==='bp'){b0=al;b1=0;b2=-al;a0=1+al;a1=-2*c;a2=1-al;}else{const A=Math.pow(10,db/40);b0=1+al*A;b1=-2*c;b2=1-al*A;a0=1+al/A;a1=-2*c;a2=1-al/A;}
 this.b0=b0/a0;this.b1=b1/a0;this.b2=b2/a0;this.a1=a1/a0;this.a2=a2/a0;this.x1=this.x2=this.y1=this.y2=0;}
 run(x){const y=this.b0*x+this.b1*this.x1+this.b2*this.x2-this.a1*this.y1-this.a2*this.y2;this.x2=this.x1;this.x1=x;this.y2=this.y1;this.y1=y;return y;}}
function solPrep(S,p,k,n){k.solA=kn(p.cre??2,.01,3);k.solR=kn(p.sus??4,.05,5);k.solT=Math.pow(2,(p.tune||0)/12);
 if(!S.solB){S.solB=[0,1,2,3,4].map(()=>new Float32Array(128));S.solP=new Float64Array(12);for(let j=0;j<12;j++)S.solP[j]=Math.random()*1024;
  S.solF={vln:[new SolBQ('hp',300,.7),new SolBQ('pk',2600,1.2,6),new SolBQ('lp',7000,.7)],vla:[new SolBQ('hp',150,.7),new SolBQ('lp',3000,.7),new SolBQ('lp',3000,.7)],
   trp:[new SolBQ('bp',1300,1.2),new SolBQ('lp',5000,.7)],hrn:[new SolBQ('hp',100,.7),new SolBQ('lp',900,.7)],cel:[new SolBQ('hp',60,.7),new SolBQ('lp',1800,.7)],cbs:[new SolBQ('lp',700,.7),new SolBQ('lp',700,.7)]};
  S.solD=[0,1,2].map(()=>({b:new Float32Array(2048),w:0}));S.solIn=[new SolBQ('lp',9000,.7),new SolBQ('lp',9000,.7)];S.solOut=[0,1,2].map(()=>new SolBQ('lp',9000,.7));S.solLs=0;S.solLf=0;}
 for(const b of S.solB)b.fill(0);S.solI=-1;}
function solLfo(S,p,k){S.solI++;const P=S.solP;if(!P)return;for(let j=0;j<12;j++){P[j]+=SOLCLK/SOLDIV[j]*k.solT*ISR;if(P[j]>=1024)P[j]-=1024;}}
function solPost(S,p,k,L,R,n){const B=S.solB,F=S.solF;if(!B)return;const ens=(p.ens??1)>0,st=(p.out|0)===1,G=p.lvl??1;
 const run=(fl,x)=>{for(const f of fl)x=f.run(x);return x;};
 for(let i=0;i<n;i++){let x=0;
  if(p.vln|0)x+=run(F.vln,B[0][i]+B[1][i]*.8)*1.1;if(p.vla|0)x+=run(F.vla,B[0][i]);
  if(p.trp|0)x+=run(F.trp,B[2][i])*1.6;if(p.hrn|0)x+=run(F.hrn,B[2][i])*1.2;
  if(p.cel|0)x+=run(F.cel,B[3][i]);if(p.cbs|0)x+=run(F.cbs,B[4][i])*1.3;
  x*=G;
  if(!ens){L[i]=R[i]=x;continue;}
  /* 앙상블: 느린(0.66Hz)·빠른(6.25Hz) 3상 LFO로 BBD 3줄 */
  S.solLs+=.66*ISR;if(S.solLs>=1)S.solLs-=1;S.solLf+=6.25*ISR;if(S.solLf>=1)S.solLf-=1;
  const xi=S.solIn[1].run(S.solIn[0].run(x));let l=0,r=0;
  for(let j=0;j<3;j++){const D=S.solD[j];D.b[D.w]=xi;const ph=j/3;const ms=6+1.5*sn(S.solLs+ph)*(p.dep??1)+.25*sn(S.solLf+ph)*(p.dep??1);
   let rp=D.w-ms*.001*SR;if(rp<0)rp+=2048;const i0=rp|0,fr=rp-i0;const y=S.solOut[j].run(D.b[i0&2047]+(D.b[(i0+1)&2047]-D.b[i0&2047])*fr);D.w=(D.w+1)&2047;
   if(st){l+=y*(j===0?1:j===1?.7071:0);r+=y*(j===2?1:j===1?.7071:0);}else{l+=y*.7071;r+=y*.7071;}}
  L[i]=l*.8;R[i]=r*.8;}}
Object.assign(ENG,{sol:[solI,solR,solRel,solRT]});POLY.sol=49;HOOK.sol={prep:solPrep,lfo:solLfo,post:solPost};
