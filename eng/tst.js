/* ---------------- tape synths: string (tst) ----------------
   기준: OP-1 설명서 "physical modeling of a string instrument"(초판 "waveguide string model"), 노브 tension, decay, detune, impulse.
     op-101 청취 분석: 잡음 폭발로 고리 지연선을 울리고 지날 때마다 저역 통과로 깎는 Karplus-Strong.
     tension: 고리 저역 통과의 세기. 낮으면 길고 밝고 지글거림, 높으면 짧고 먹먹함. decay: 처음 잡음 폭발의 길이(짧으면 뜯기, 길면 활·입김).
     detune: 실제로는 줄의 두 지점을 읽어 더하는 위상 차. 최대(반 주기)면 기본음이 지워져 한 옥타브 위처럼. impulse: 잡음 색(분홍 쪽 → 흰 쪽, 손가락 → 손톱).
     음마다 레벨이 조금씩 무작위
   - 지연선 길이 = 주기 - 고리 필터의 위상 지연(1극 저역 통과, 32표본마다 다시 계산) → 음정이 맞는다. 선형 보간 읽기, 피치 벤드·글라이드 따라감
   - 고리: y ← g·LP(y) + 들뜸. LP 계수 b = 1 - 0.85·tension, 손실 g는 T60 = 6·2^(-3.3·tension)초가 되게 주파수마다 계산
   - 들뜸: 잡음 × 직선 감쇠(길이 2ms·2^(8·decay), 2ms–0.5s), 1극 저역 통과 400Hz·2^(5.6·impulse)로 색. 길이에 따라 크기 정규화
   - 출력 = (탭1 + 탭2)/2, 탭2는 detune × 반 주기 앞
   - 근사: 손실·필터 수치, 들뜸 길이 범위와 정규화, 음별 무작위 폭(±20%) */
function tstI(v,p){const f=mtof(v.n+(p.tune||0));const L=1<<Math.ceil(Math.log2(SR/f*2.2+16));v.L=L;v.b=new Float32Array(L);v.w=0;v.lp=0;v.cc=0;v.N=SR/f;v.gl=.999;v.bc=.5;
 v.t=0;v.ex=.002*Math.pow(2,(p.sdc??.2)*8);v.xl=0;v.rl=.8+.4*Math.random();v.rs=(Math.random()*4294967295)|0;}
function tstRd(v,dl){let r=v.w-dl;while(r<0)r+=v.L;const i=r|0,f=r-i,M=v.L-1;return v.b[i&M]+(v.b[(i+1)&M]-v.b[i&M])*f;}
function tstR(v,p,k,S){const e=tpA(v,k);if(e<0)return 0;const nt=tpN(v,p,k,S);
 if(v.cc--<=0){v.cc=31;const f=mtof(nt),tn=p.stn??.4;const b=1-.85*tn,w=2*Math.PI*f*ISR,a=1-b;
  const pd=Math.atan2(a*Math.sin(w),1-a*Math.cos(w))/w;/* 1극 저역 통과 y += b(x - y)의 위상 지연(표본) */
  v.N=cl(SR/f-pd,2,v.L-4);v.bc=b;const T60=6*Math.pow(2,-3.3*tn);const Hm=b/Math.hypot(1-a*Math.cos(w),a*Math.sin(w));v.gl=Math.min(.99999,Math.pow(10,-3/(T60*f))/Hm);
  v.xa=1-Math.exp(-2*Math.PI*Math.min(SR*.45,400*Math.pow(2,(p.sim??.6)*5.6))*ISR);}
 v.t+=ISR;let x=0;if(v.t<v.ex){const n=tpRnd(v);v.xl+=(n-v.xl)*v.xa;x=v.xl*(1-v.t/v.ex)/Math.sqrt(1+v.ex*200)*(.6+.8*Math.sqrt(v.xa));}
 const y=tstRd(v,v.N);v.lp+=(y-v.lp)*v.bc;v.b[v.w]=v.lp*v.gl+x;v.w=(v.w+1)&(v.L-1);
 const dt=p.sdt||0;const o=dt>0?(y+tstRd(v,v.N*(1-.5*dt)))*.5:y;
 const out=tpDC(v,o)*e*v.rl*tpVel(v)*1.1;
 /* 줄이 다 울리고 나면(-90dB 아래) 보이스를 지운다 */const ao=Math.abs(out);v.pk=ao>(v.pk||0)?ao:(v.pk||0)*.9997;if(v.t>v.ex+.05&&v.pk<3e-5)v.dead=true;
 return out;}
Object.assign(ENG,{tst:[tstI,tstR]});POLY.tst=10;
