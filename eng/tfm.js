/* ---------------- tape synths: fm (tfm) ----------------
   기준: OP-1 설명서 "frequency modulation synthesis made easy"(초판 "four operator FM synthesis"), 노브 fm amount, frequency, topology, detune.
     op-101 청취 분석: 사인 오퍼레이터 네 개. fm amount는 기준(base) 오퍼레이터를 뺀 세 오퍼레이터의 레벨(위치에 따라 변조 깊이 또는 출력 음량),
     최소면 기준 오퍼레이터의 순수 사인. frequency는 세 오퍼레이터 주파수비 묶음 102개 중 하나(계층식으로 바뀜).
     topology는 왼쪽 끝 직렬, 오른쪽 끝 병렬. detune은 오퍼레이터끼리 어긋나게 해 비화성음이나 맥놀이
   - 오퍼레이터 0(기준) 1 2 3. 변조는 위 번호 → 아래 번호로만 흐른다. 맨 위(3)에 약한 자기 되먹임(fm amount × 0.25)
   - 토폴로지 8개: 0 3→2→1→0, 1 3→2→0·1→0, 2 (2+3)→1→0, 3 1→0과 3→2 두 쌍, 4 3→(0,1,2), 5 2→1→0 + 3, 6 1→0 + 2 + 3, 7 넷 다 병렬
   - 변조 지수 = fm amount^1.3 × 4 × (0.4 + 0.6 × 엔벨로프). 캐리어가 된 1–3은 fm amount를 음량으로
   - 주파수비 묶음: (op1, op2, op3) = B[i/6], C[i%6], D[(i + i/6)%6] (B 17개 × C 6개 = 102)
   - detune: 센트 어긋남(+9, -13, +21 × detune) + 절반 넘으면 Hz 단위 어긋남(비화성)
   - 근사: 주파수비 표(실기 표는 공개되지 않음), 토폴로지 목록, 지수 범위, 엔벨로프가 지수에 걸리는 정도, 되먹임 양 */
const TFM_B=[1,2,3,4,5,6,7,8,.5,1.5,2.5,3.5,9,10,11,13,14],TFM_C=[1,2,3,.5,4,7],TFM_D=[1,2,.5,3,4,1.5];
const TFM_R=[...Array(102).keys()].map(i=>[1,TFM_B[Math.floor(i/6)],TFM_C[i%6],TFM_D[(i+Math.floor(i/6))%6]]);
/* m[i]: 오퍼레이터 i를 변조하는 오퍼레이터, c: 캐리어 */
const TFM_T=[{m:[[1],[2],[3],[]],c:[0]},{m:[[1,2],[],[3],[]],c:[0]},{m:[[1],[2,3],[],[]],c:[0]},{m:[[1],[],[3],[]],c:[0,2]},
 {m:[[3],[3],[3],[]],c:[0,1,2]},{m:[[1],[2],[],[]],c:[0,3]},{m:[[1],[],[],[]],c:[0,2,3]},{m:[[],[],[],[]],c:[0,1,2,3]}];
TFM_T.forEach(t=>{t.isC=[0,1,2,3].map(i=>t.c.includes(i));t.g=1/Math.sqrt(t.c.length);});
const TFM_DC=[0,9,-13,21],TFM_DH=[0,1.3,-2.1,3.7];
function tfmI(v){v.ph=new Float64Array(4);v.o=new Float64Array(4);v.fb=0;v.cc=0;v.inc=new Float64Array(4);}
function tfmR(v,p,k,S){const e=tpA(v,k);if(e<0)return 0;const nt=tpN(v,p,k,S);
 const T=TFM_T[cl(p.fto|0,0,7)],R=TFM_R[cl(p.ffr|0,0,101)],a=p.fma??.4,dt=p.fdt||0;
 if(v.cc--<=0){v.cc=15;const f0=mtof(nt),DC=TFM_DC,DH=TFM_DH;const hz=dt>.5?(dt-.5)*2:0;
  for(let i=0;i<4;i++)v.inc[i]=Math.max(0,(f0*R[i]*Math.pow(2,DC[i]*dt/1200)+DH[i]*hz*3)*ISR);}
 const I=Math.pow(a,1.3)*4*(.4+.6*e)/(2*Math.PI);/* sn()의 위상 단위는 주기 */
 const ph=v.ph,o=v.o;let out=0;
 for(let i=3;i>=0;i--){let m=0;const ms=T.m[i];for(let j=0;j<ms.length;j++)m+=o[ms[j]];
  if(i===3)m+=v.fb*a*.16;
  ph[i]+=v.inc[i];if(ph[i]>=1)ph[i]-=1;const s=sn(ph[i]+m);
  o[i]=s*I;if(T.isC[i])out+=i===0?s:s*a;if(i===3)v.fb=(v.fb+s)*.5;}
 return tpDC(v,out)*T.g*e*tpVel(v)*.36;}
Object.assign(ENG,{tfm:[tfmI,tfmR]});POLY.tfm=10;
