/* ---------------- Mono/Poly (mpl) ----------------
   기준: Sound On Sound "Korg Mono/Poly" 회고 리뷰(soundonsound.com/reviews/korg-monopoly), Wikipedia "Korg Mono/Poly",
         Music Technology 1988 기사(muzines.co.uk/articles/playing-the-game/1137), gearspace 사용자 설명
   - VCO 4개가 VCF 하나, VCA 하나, EG 두 개(VCF용, VCA용)를 함께 쓰는 파라포닉 구조
   - VCO마다 옥타브, 파형(삼각, 톱니, 펄스, PWM), 레벨. VCO 2–4는 VCO 1에 대한 디튠. 펄스 폭과 PWM 깊이는 넷이 같이 쓴다(PWM은 MG2 삼각)
   - 키 할당: UNISON(MONO, 넷이 한 음), POLY(VCO 하나가 한 음, 1→2→3→4 차례로), UNISON/SHARE(1음이면 넷, 2음이면 둘씩, 3음이면 하나씩과 하나 쉼, 4음이면 하나씩)
   - 트리거: MULTIPLE(새 음마다 EG 재시작), SINGLE(모든 건반을 뗀 뒤에만). AUTO DAMP: 건반을 떼면 그 VCO만 바로 끈다
   - EFFECTS: SYNC(싱글: VCO 2·3·4가 VCO 1에 리셋, 더블: 2←1, 4←3), X-MOD(싱글: VCO 1이 2·3·4의 주파수를 변조, 더블: 1→2, 3→4), 둘 다 동시에 가능.
     FREQ MOD: VCF EG 또는 MG1으로 슬레이브 VCO들의 음높이를 움직인다
   - VCF: 4극 24dB/oct, 자기 발진, EG INT(정·역), KBD TRACK. 화이트 노이즈
   - 근사: 옥타브 스위치 범위(16'–2'), 디튠 범위(±50센트), MG1 파형(삼각, 올림 톱니, 내림 톱니, 사각)과 속도 범위(0.1–30Hz),
     MG2 속도 범위, X-MOD 최대 깊이(±4옥타브)와 FREQ MOD 최대(+4옥타브), VCF 칩(Polysix와 같은 SSM2044로 보고 래더 모델로 대신함)과 범위,
     EG 시간 범위(1ms–10s), 1음 SHARE에서 VCO 넷의 미세한 어긋남 없음(디튠 노브만) */
const MPO=[-12,0,12,24];
function mpI(v,p,S){v.S=S;v.o=[0,1,2,3].map(()=>new AnaOsc());v.f=new AnaLad();v.e1=new AEnv();v.e2=new AEnv();v.e1.on();v.e2.on();v.hs=null;v.y1=0;
 if(!S.mpN){S.mpN=[v.n,v.n,v.n,v.n];S.mpC=[v.n,v.n,v.n,v.n];S.mpG=[0,0,0,0];S.mpA=[0,0,0,0];S.mpRR=0;}}
function mpRT(v){v.e1.on();v.e2.on();}
function mpRel(v){v.e1.off();v.e2.off();}
/* 건반 목록(S.held)이 바뀌면 VCO마다 음을 다시 정한다 */
function mpAssign(v,p,S){const H=S.held,N=S.mpN,G=S.mpG,md=p.asg|0;v.hs=H;
 if(md===0){if(H.length){const n=H[H.length-1];for(let i=0;i<4;i++){N[i]=n;G[i]=1;}}else for(let i=0;i<4;i++)G[i]=0;}
 else if(md===2){const h=H.slice(-4),c=h.length;if(c){const m=c===1?[0,0,0,0]:c===2?[0,0,1,1]:c===3?[0,1,2,-1]:[0,1,2,3];for(let i=0;i<4;i++){if(m[i]<0)G[i]=0;else{N[i]=h[m[i]];G[i]=1;}}}else for(let i=0;i<4;i++)G[i]=0;}
 else{/* POLY: 놓은 건반의 VCO는 게이트만 내리고, 새 건반은 차례로 다음 VCO에 */
  for(let i=0;i<4;i++)if(G[i]&&!H.includes(N[i]))G[i]=0;
  for(const n of H.slice(-4)){let on=false;for(let i=0;i<4;i++)if(G[i]&&N[i]===n)on=true;if(on)continue;
   let j=-1;for(let t=0;t<4;t++){const c=(S.mpRR+t)&3;if(!G[c]){j=c;break;}}if(j<0)j=S.mpRR&3;N[j]=n;G[j]=1;S.mpRR=(j+1)&3;}}}
function mpR(v,p,k,S){if(v.hs!==S.held)mpAssign(v,p,S);v.cn=S.mpN[0];
 const e1=v.e1.tick(k.mpA1,k.mpD1,(p.s1??5)/10,k.mpR1),e2=v.e2.tick(k.mpA2,k.mpD2,(p.s2??8)/10,k.mpR2);if(v.e2.st===0){v.dead=true;return 0;}
 const C=S.mpC,N=S.mpN,A=S.mpA,G=S.mpG;const dmp=(p.damp|0)===1||(p.asg|0)!==1;/* POLY가 아니면 쉬는 VCO는 곧바로 끈다 */
 const pw=.5-(p.pw||0)/10*.45,pwm=cl(pw-(p.pwm||0)/10*.4*(.5+.5*S.mpm2),.02,.98);
 const mg1=S.mpm1;const efm=(p.efm||0)/10*4*((p.efs|0)?mg1:e1);const dbl=(p.dbl|0)===1,xm=(p.xmd|0)?(p.xm||0)/10*4:0,sy=(p.syn|0)===1;
 const pm=mg1*(p.mgp||0)/10+(S.bend+(p.tune||0))/12;let mix=0;const W=[2,0,1,1];
 for(let i=0;i<4;i++){C[i]+=(N[i]-C[i])*k.gc;A[i]+=((dmp?G[i]:1)-A[i])*.01;}
 for(let i=0;i<4;i++){const w=p['w'+(i+1)]|0;const slave=dbl?(i&1)===1:i>0,src=dbl?(i&2):0;/* 슬레이브와 그 주인(싱글: VCO 1, 더블: 1→2, 3→4) */
  let oc=(C[i]+MPO[p['o'+(i+1)]??1]-69)/12+(i?(p['dt'+(i+1)]||0)/1200:0)+pm;if(slave)oc+=efm+xm*v.o[src].y;
  const dt=Math.min(.45,440*Math.pow(2,oc)*ISR);
  const y=v.o[i].run(dt,W[w],w===3?pwm:w===2?pw:.5,sy&&slave?v.o[src].wd:-1);v.o[i].y=y;mix+=y*(p['l'+(i+1)]??(i?0:10))/10*A[i];}
 mix=mix*.35+(Math.random()*2-1)*(p.nz||0)/10*.9;if(p._mute)mix=0;
 const lc=Math.log2(10)+(p.cut??5)*1.0966+e1*(p.eg||0)*.8+mg1*(p.mgc||0)*.3+(N[0]-60)/12*(p.kbd??5)/10;
 const y=v.f.run(mix+tiny(),Math.pow(2,lc),(p.res||0)/10*1.04,1,4);return y*e2*.8;}
Object.assign(ENG,{mpl:[mpI,mpR,mpRel,mpRT]});POLY.mpl=1;
HOOK.mpl={prep(S,p,k,n){p.mode=(p.trg|0)===1?1:2;/* MULTIPLE = 재트리거, SINGLE = 레가토 */
  k.mpA1=kn(p.a1??0,.001,10);k.mpD1=kn(p.d1??5,.001,10);k.mpR1=kn(p.r1??3,.001,10);k.mpA2=kn(p.a2??0,.001,10);k.mpD2=kn(p.d2??5,.001,10);k.mpR2=kn(p.r2??3,.001,10);
  k.mpM1=kn(p.mg1??5,.1,30);k.mpM2=kn(p.mg2??5,.1,30);},
 lfo(S,p,k){S.mpp1=((S.mpp1||0)+k.mpM1*ISR)%1;S.mpp2=((S.mpp2||0)+k.mpM2*ISR)%1;const a=S.mpp1,w=p.mgw|0;
  S.mpm1=w===0?1-4*Math.abs(a-.5):w===1?2*a-1:w===2?1-2*a:(a<.5?1:-1);S.mpm2=1-4*Math.abs(S.mpp2-.5);},
 post(S,p,k,L,R,n){for(let i=0;i<n;i++){const x=hp1(S,'mpdc',L[i],8);L[i]=R[i]=x;}}};
