/* ---------------- tape synths: vocoder (tvc) ----------------
   기준: OP-1 field 설명서, 노브 waveform, formant, bands, mix. 마이크·라인 입력을 모듈레이터로, 건반으로 치는 내장 발진기를 캐리어로 쓴다.
     채널 보코더 구조는 Dudley(1939) 이후의 표준형(분석 필터 뱅크 → 엔벨로프 추종 → 합성 필터 뱅크의 VCA), 무성음은 잡음으로 바꾼다
   - 캐리어(보이스): waveform 노브의 사인 → 삼각 → 톱니 → 사각 → 좁은 펄스(공용 tpMw) 세 개를 ±7센트로 벌려 겹침. 진폭 ADSR
   - 분석: 입력을 대역 통과 2차 × 2단(4차)으로 나눈다. 대역 수 8–32(bands), 100Hz–8kHz 로그 간격, 이웃 대역과 -3dB 근처에서 만나도록 Q
   - 엔벨로프 추종: 정류 후 어택 2ms, 릴리스(release, 기본 25ms) 1극
   - 합성: 캐리어를 같은 구조의 필터 뱅크(formant 노브로 중심 주파수를 ±1옥타브 옮김)에 통과시켜 대역별 엔벨로프를 곱한다.
     짝수 대역은 왼쪽, 홀수 대역은 오른쪽으로 조금 치우침
   - 무성음: 입력의 4kHz 위 에너지 비율로 무성음을 판정해 그만큼 흰 잡음을 캐리어에 섞고(건반을 누르고 있을 때만), 입력의 고역을 직접 조금 흘린다(sibilance)
   - mix: 입력 원음을 섞는 양
   - 입력이 연결되지 않았을 때(마이크 권한 없음, 오프라인 검사): 내장 모음 모듈레이터(120Hz 펄스열 → 포먼트 셋, 아·에·이·오·우를 천천히 돎)를 대신 쓴다.
     실기 동작이 아니라 소리가 끊기지 않게 하려는 이 앱의 보충
   - 근사: OP-1 field 보코더의 대역 수·범위·추종 시간(공개되지 않음), 무성음 판정 방식, 좌우 배치 */
class TvcBP{constructor(){this.b0=0;this.a1=0;this.a2=0;this.x1=0;this.x2=0;this.y1=0;this.y2=0;}
 set(f,q){const w=2*Math.PI*Math.min(f,SR*.45)/SR,al=Math.sin(w)/(2*q),a0=1+al;this.b0=al/a0;this.a1=-2*Math.cos(w)/a0;this.a2=(1-al)/a0;return this;}
 run(x){const y=this.b0*(x-this.x2)-this.a1*this.y1-this.a2*this.y2;this.x2=this.x1;this.x1=x;this.y2=this.y1;this.y1=y;return y;}}
const TVC_MAX=32;
/* 모음 포먼트(Hz): 아 에 이 오 우 (Peterson & Barney 1952 남성 평균에 가까운 값) */
const TVC_V=[[730,1090,2440],[530,1840,2480],[270,2290,3010],[570,840,2410],[300,870,2240]];
function tvcI(v){v.p=[Math.random(),Math.random(),Math.random()];}
function tvcR(v,p,k,S){const e=tpA(v,k);if(e<0)return 0;const nt=tpN(v,p,k,S);const f0=mtof(nt)*ISR,w=p.vwf??.5,P=v.p;let x=0;
 for(let j=0;j<3;j++){const d=f0*(j===0?1:j===1?1.00405:.99597);P[j]+=d;if(P[j]>=1)P[j]-=1;x+=tpMw(P[j],d,w);}
 return x*.4*e*tpVel(v);}
/* 대역 계수: 대역 수나 formant가 바뀔 때만 다시 계산 */
function tvcSet(S,N,fs){const V=S.tvc;V.N=N;V.fs=fs;const lo=100,hi=8000,r=Math.pow(hi/lo,1/(N-1)),q=1.15/(Math.sqrt(r)-1/Math.sqrt(r));const sh=Math.pow(2,fs);
 for(let j=0;j<N;j++){const f=lo*Math.pow(r,j);V.a1[j].set(f,q);V.a2[j].set(f,q);V.s1[j].set(f*sh,q);V.s2[j].set(f*sh,q);V.gn[j]=Math.sqrt(q)*.9;}}
function tvcPost(S,p,k,L,R,n){if(!S.tvc){const mk=()=>[...Array(TVC_MAX)].map(()=>new TvcBP());S.tvc={a1:mk(),a2:mk(),s1:mk(),s2:mk(),ev:new Float64Array(TVC_MAX),gn:new Float64Array(TVC_MAX),N:0,fs:9,
  hp:new TvcBP().set(6000,.7),hpE:0,allE:0,cE:0,rs:0x2545f491,
  im:{ph:0,t:0,fm:[new TvcBP(),new TvcBP(),new TvcBP()],cc:0,lp:0}};}
 const V=S.tvc,N=cl(p.vbn|0||20,8,TVC_MAX),fs=cl(p.vfo||0,-1,1);if(N!==V.N||fs!==V.fs)tvcSet(S,N,fs);
 const inp=S.inp,ig=p.vig??1,rel=1-Math.exp(-1/((p.vrl??25)*.001*SR)),att=1-Math.exp(-1/(.002*SR)),sib=p.vsb??.5,mx=p.vmx??.1;
 const fA=1-Math.exp(-1/(.005*SR)),fR=1-Math.exp(-1/(.06*SR));
 const ev=V.ev,A1=V.a1,A2=V.a2,S1=V.s1,S2=V.s2,G=V.gn;
 for(let i=0;i<n;i++){
  let m;if(inp)m=inp[i]*ig;else m=tvcInt(V.im);
  const c=L[i]*1.4142;/* 보이스 합(SynthP가 0.7071로 나눠 좌우에 넣음) */
  /* 무성음 판정 */
  const h=V.hp.run(m),ah=Math.abs(h),am=Math.abs(m);V.hpE+=(ah-V.hpE)*(ah>V.hpE?fA:fR);V.allE+=(am-V.allE)*(am>V.allE?fA:fR);
  const ac=Math.abs(c);V.cE+=(ac-V.cE)*(ac>V.cE?fA:fR);
  const uv=cl(V.hpE/(V.allE+1e-5)*2.5-.35,0,1);
  let s=V.rs;s^=s<<13;s^=s>>>17;s^=s<<5;V.rs=s;const nz=(s>>>0)/2147483648-1;
  const cx=c+nz*uv*sib*Math.min(1,V.cE*3)*.6;
  let l=0,r=0;
  for(let j=0;j<N;j++){const a=Math.abs(A2[j].run(A1[j].run(m)));ev[j]+=(a-ev[j])*(a>ev[j]?att:rel);
   const y=S2[j].run(S1[j].run(cx))*ev[j]*G[j];if(j&1){l+=y*.6;r+=y;}else{l+=y;r+=y*.6;}}
  const dry=m*mx+h*sib*.25;L[i]=l*4+dry;R[i]=r*4+dry;}}
/* 내장 모음 모듈레이터: 120Hz 톱니(1극 저역 통과로 성대음처럼) → 포먼트 셋 */
function tvcInt(M){M.t+=ISR;if(M.cc--<=0){M.cc=63;const u=(M.t*.35)%5,i=Math.floor(u),f=u-i,a=TVC_V[i],b=TVC_V[(i+1)%5];for(let j=0;j<3;j++)M.fm[j].set(a[j]+(b[j]-a[j])*f,8+j*2);}
 M.ph+=120*ISR;if(M.ph>=1)M.ph-=1;M.lp+=(2*M.ph-1-M.lp)*.15;const x=M.lp;const amp=.55+.45*sn(M.t*2.5);
 return(M.fm[0].run(x)+M.fm[1].run(x)*.7+M.fm[2].run(x)*.4)*amp*1.5;}
Object.assign(ENG,{tvc:[tvcI,tvcR]});POLY.tvc=8;HOOK.tvc={post:tvcPost};
