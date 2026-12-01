/* ===================== 라인 입력 기타 앰프 (inp 엔진을 전용 엔진으로 바꿈) =====================
   앱은 모델 엔진이 'inp'일 때만 마이크·라인 입력을 이 노드에 연결하므로 엔진 이름은 그대로 두고 내용을 바꾼다.
   기준: D. Yeh, J. Abel, J. O. Smith, "Discretization of the '59 Fender Bassman tone stack"(DAFx-06, 톤 스택은 eng/fx_amp.js의 FzTS 재사용),
   J. Pakarinen, D. Yeh, "A Review of Digital Techniques for Modeling Vacuum-Tube Guitar Amplifiers"(CMJ 2009: 3극관 단의 비대칭 포화, 그리드 전류로
   결합 콘덴서가 충전되어 바이어스가 밀리는 블로킹 왜곡, 전원 새그, 푸시풀 파워앰프, 캐비닛 필터)
   사슬: 노이즈 게이트 → 입력 결합(고역 통과) → 3극관 단 N개(4배 오버샘플, 단마다 결합 고역 통과·밀러 저역 통과, 그리드 전류 바이어스 이동)
        → 톤 스택(bass, mid, treble) → 파워앰프(대칭 포화, 새그, 프레즌스) → 캐비닛 → 직류 차단
   소리가 입력에 따라 달라진다: 세게 치면 블로킹으로 잠깐 눌렸다가 돌아오고, 새그로 어택이 부드러워진다
   모델: clean(펜더식 2단), crunch(마샬식 3단), lead(하이게인 4단, 단 사이 고역 통과를 높여 저역을 조임), class a(NFB 없는 비대칭 파워앰프)
   근사: 3극관 정적 곡선(회로 방정식을 풀지 않음), 단별 이득·필터 값, 블로킹 시간 상수, 캐비닛(IR 대신 필터 세 개) */
function ampI(v){}
function ampR(v,p,k,S){const e=v.env.tick(k.ae);if(v.env.st===0){v.dead=true;return 0;}return 0;}
/* [단 이득 dB...], 바이어스, 단 사이 고역Hz, 저역Hz, 톤 스택, 파워 포화, 새그, 파워 비대칭, 프레즌스 기본 dB, 출력 맞춤 */
const AMPM=[[[18,12],.18,25,12000,'fender',.6,.2,0,2,1],[[22,18,6],.3,60,9000,'marshall',.9,.3,0,3,2.6],[[26,22,20,14],.35,130,7000,'marshall',1,.2,0,3,1.9],[[20,16],.25,40,11000,'fender',.8,.45,.25,5,.8]];/* 마지막 값: 모델 사이 음량 맞춤 */
/* 캐비닛: [저역 공진Hz, 이득dB, 고역 차단Hz, 중역 Hz, 이득dB] */
const AMPC=[[110,3,5200,2400,3],[95,4,4800,2000,2.5],[85,5,4200,1600,4],null];
const ampT=u=>u>=0?th(u*1.4)/1.4:th(u*.8)/.8;/* 3극관: 양의 쪽(그리드 전류)이 먼저 눌린다 */
HOOK.inp={prep(S,p,k){if(!S.amp)S.amp={os:new FzOS4(),ts:new FzTS(),ih:new FzOP(),dc:new FzOP().set(8),hp:[0,1,2,3].map(()=>new FzOP()),lp:[0,1,2,3].map(()=>new FzOP()),bs:[0,0,0,0],
  c1:new FzBQ(),c2:new FzBQ(),c3:new FzBQ(),pr:new FzBQ(),env:0,ge:0,gg:0,key:''};const A=S.amp;
 const mi=cl(p.amod|0,0,3),M=AMPM[mi];const key=[mi,p.bass,p.mid,p.treb,p.pres,p.cab].join('|');if(key===A.key)return;A.key=key;
 A.ih.set(30);for(let s=0;s<4;s++){A.hp[s].set(M[2]/4);A.lp[s].set(M[3]/4);}/* 4배 영역 */
 A.ts.set(M[4],cl((p.treb??5)/10,0,1),cl((p.mid??5)/10,0,1),cl((p.bass??5)/10,0,1));
 {const w=2*Math.PI*1000*ISR;const H=c=>{let re=0,im=0;for(let j=0;j<4;j++){re+=c[j]*Math.cos(-w*j);im+=c[j]*Math.sin(-w*j);}return Math.hypot(re,im);};A.mk=Math.min(8,H([1,A.ts.a[1],A.ts.a[2],A.ts.a[3]])/Math.max(1e-6,H(A.ts.b)));}
 A.pr.set('hs',3500,.7,M[8]+((p.pres??5)-5)*1.6);const C=AMPC[cl(p.cab|0,0,3)];A.cab=!!C;if(C){A.c1.set('peak',C[0],1.4,C[1]);A.c2.set('lp',C[2],.8);A.c3.set('peak',C[3],1,C[4]);}},
 post(S,p,k,L,R,n){const A=S.amp;if(!A)return;const M=AMPM[cl(p.amod|0,0,3)],N=M[0].length,b=M[1],ps=M[5],sg=M[6]*((p.sag??5)/5),asy=M[7];
  const g0=Math.pow(10,(cl(p.gain??.5,0,1)*24-6)/20),G=M[0].map(d=>Math.pow(10,d/20)),mv=Math.pow(10,(((p.mvol??5)/10)*18-6)/20);
  const gt=(p.gate||0)>0?Math.pow(10,(-80+(p.gate||0)*50)/20):0,ga=1-Math.exp(-1/(.002*SR)),gr=1-Math.exp(-1/(.08*SR));const bk=1-Math.exp(-1/(.03*4*SR));/* 블로킹 회복 30ms */
  const y=A.y||(A.y=new Float64Array(4));
  for(let i=0;i<n;i++){let x=(L[i]+R[i])*.7071;
   /* 게이트 */if(gt>0){const a=Math.abs(x);A.ge+=(a-A.ge)*(a>A.ge?ga:gr);const tg=A.ge>gt?1:A.ge>gt*.5?A.gg:0;A.gg+=(tg-A.gg)*(tg>A.gg?.01:.0005);x*=A.gg;}
   x=A.ih.hp(x)*g0;const u=A.os.up(x);
   for(let j=0;j<4;j++){let v=u[j];for(let s=0;s<N;s++){const bs=A.bs[s];let g=v*G[s]*.06+b+bs;/* 그리드 전류: 양의 그리드가 결합 콘덴서를 충전해 바이어스를 아래로 민다 */if(g>0)A.bs[s]-=g*.002;A.bs[s]*=1-bk;
     v=(ampT(g)-ampT(b))*1.2;v=A.lp[s].lp(A.hp[s].hp(v));}y[j]=v;}
   let o=A.os.dn(y[0],y[1],y[2],y[3]);o=A.ts.run(o)*A.mk;
   /* 파워앰프: 새그는 출력 엔벨로프가 커질수록 여유를 줄인다 */const hd=1/(1+sg*A.env);const pw=o*mv*(1+ps);o=(Math.tanh(pw/hd+asy*pw*pw*.2)*hd);A.env+=(Math.abs(o)-A.env)*(Math.abs(o)>A.env?.002:.0002);
   o=A.pr.run(o);if(A.cab)o=A.c2.run(A.c3.run(A.c1.run(o)));o=A.dc.hp(o)*.35*M[9];L[i]=o;R[i]=o;}
  A.os.z();A.c1.z();A.c2.z();A.c3.z();A.pr.z();}};
Object.assign(ENG,{inp:[ampI,ampR,null,null]});POLY.inp=1;
