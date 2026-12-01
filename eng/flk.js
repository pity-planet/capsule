/* ---------------- flock (flk): capsule 오리지널, 실제 기기를 본뜨지 않음 ----------------
   음 하나 = 새 10마리 떼. 새마다 음높이(센트)와 좌우 자리가 있고 떼를 지어 날아다닌다.
   - 목표 자리: 새 i의 목표 = 화음 칸(chord)의 i번째 음 × perch + 저마다 떠도는 값 × (1 - cohesion)
     cohesion이 높으면 한 음으로 꽉 모여 굵은 유니즌, 낮으면 반짝이는 무리 소리. perch를 올리면 화음 자리에 내려앉는다
   - 떠돎(wander): 새마다 천천히 바뀌는 무작위 값(최대 ±4반음). 모드 휠(flock 화면에서 손가락 높이)이 cohesion을 올린다
   - 날기: 목표를 용수철처럼 따라가며(agility = 걸리는 시간) 서로 6센트 안으로 붙으면 밀어낸다. 빨리 날수록 날갯짓(flap)으로 소리가 떨린다
   - 처음에는 scatter만큼 흩어진 곳에서 날아 들어오고, 손을 떼면 흩어지며 사라진다
   - 소리: 새마다 둥근 삼각파(사인에 가까움)와 polyBLEP 톱니를 feather로 섞고, tone 저역 통과. 좌우 자리는 spread
   새 위치는 32표본마다 계산하고 주파수와 좌우 크기는 그 사이에 그대로 둔다 */
const FLK_N=10,FLK_C=32;
const FLK_CH=[[0],[0,1200],[0,700],[0,300,700],[0,400,700],[0,500,700],[0,200,300,500,700],[0,400,700,1100],[0,700,1200,1900]];
function flkI(v,p){const N=FLK_N;v.x=new Float64Array(N);v.y=new Float64Array(N);v.vx=new Float64Array(N);v.vy=new Float64Array(N);v.wo=new Float64Array(N);v.wt=new Float64Array(N);v.yo=new Float64Array(N);
 v.ph=new Float64Array(N);v.fp=new Float64Array(N);v.dt=new Float64Array(N);v.gl=new Float64Array(N);v.gr=new Float64Array(N);v.am=new Float64Array(N);
 const sc=(p.sca??.5)*900;for(let i=0;i<N;i++){v.x[i]=(Math.random()*2-1)*sc;v.y[i]=Math.random()*2-1;v.ph[i]=Math.random();v.fp[i]=Math.random()*6.283;v.wt[i]=Math.random()*2-1;v.wo[i]=v.wt[i];}
 v.cc=0;v.t=0;v.lm=0;v.ls=0;}
function flkR(v,p,k,S){const env=tpA(v,k);if(env<0)return 0;const N=FLK_N;
 if(v.cc--<=0){v.cc=FLK_C-1;const dt=FLK_C*ISR;const nt=tpN(v,p,k,S);const f0=mtof(nt);
  const coh=v.rel?0:Math.max(p.coh??.5,Math.min(1,S.mw||0)),wnd=(p.wnd??.4)*(v.rel?2.2:1),per=p.per??.6;const CH=FLK_CH[Math.max(0,Math.min(FLK_CH.length-1,Math.round(p.chd??0)))];
  const tau=.03+(p.agl??.4)*1.2,kk=1/(tau*tau),damp=2/tau,spr=p.spr??.7;
  for(let i=0;i<N;i++){if(Math.random()<dt*(.6+wnd*2)){v.wt[i]=Math.random()*2-1;}v.wo[i]+=(v.wt[i]-v.wo[i])*Math.min(1,dt*1.5);
   const tx=CH[i%CH.length]*per+v.wo[i]*wnd*400*(1-coh);let ax=(tx-v.x[i])*kk-v.vx[i]*damp;
   for(let j=0;j<N;j++){if(j===i)continue;const d=v.x[i]-v.x[j];if(d>-6&&d<6)ax+=(d>=0?1:-1)*(6-Math.abs(d))*kk*.8;}
   v.vx[i]+=ax*dt;v.x[i]+=v.vx[i]*dt;if(v.x[i]>3600)v.x[i]=3600;if(v.x[i]<-3600)v.x[i]=-3600;
   const ty=((i/(N-1))*2-1)*spr*(.35+.65*(1-coh))+v.wo[(i+3)%N]*.4*wnd;v.vy[i]+=((ty-v.y[i])*kk*.5-v.vy[i]*damp)*dt;v.y[i]=Math.max(-1,Math.min(1,v.y[i]+v.vy[i]*dt));
   const f=f0*Math.pow(2,v.x[i]/1200);v.dt[i]=f<SR*.45?f*ISR:0;
   const sp=Math.min(1,Math.abs(v.vx[i])/1500);v.fp[i]+=dt*(4+sp*14)*6.283;v.am[i]=1-(p.flp??.3)*sp*(.5+.5*Math.sin(v.fp[i]));
   const pn=v.y[i];v.gl[i]=Math.cos((pn+1)*Math.PI/4);v.gr[i]=Math.sin((pn+1)*Math.PI/4);}
  v.fc=1-Math.exp(-2*Math.PI*Math.min(SR*.45,250*Math.pow(2,(p.ton??.6)*6.5)*(.7+.6*v.vel))*ISR);}
 const fth=p.fth??.35;let L=0,R=0;
 for(let i=0;i<N;i++){const d=v.dt[i];if(!d)continue;let ph=v.ph[i]+d;if(ph>=1)ph-=1;v.ph[i]=ph;
  /* 둥근 삼각파 */const tr=1-4*Math.abs(ph-.5);const si=tr*(1.5-.5*tr*tr);
  /* polyBLEP 톱니 */let sw=2*ph-1;if(ph<d){const t=ph/d;sw-=t+t-t*t-1;}else if(ph>1-d){const t=(ph-1)/d;sw-=t*t+t+t+1;}
  const s=(si*(1-fth)+sw*fth*.8)*v.am[i];L+=s*v.gl[i];R+=s*v.gr[i];}
 const mid=(L+R)*.5,sd=(L-R)*.5;v.lm+=(mid-v.lm)*v.fc;v.ls+=(sd-v.ls)*v.fc;
 const g=env*tpVel(v)*.2;v.sd=v.ls*g;v.t+=ISR;return v.lm*g;}
Object.assign(ENG,{flk:[flkI,flkR]});POLY.flk=8;
