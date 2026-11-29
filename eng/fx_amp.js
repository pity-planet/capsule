/* ===== 앰프 시뮬레이터: 3극관 프리앰프 + 톤 스택 + 푸시풀 파워앰프 + 캐비닛 필터 =====
 톤 스택: D. Yeh, J. Smith, "Discretization of the '59 Fender Bassman tone stack", DAFx-06
 3차 아날로그 전달함수 계수를 노브(t, m, l)에서 바로 계산하고 쌍선형 변환한다. 부품값은 Fender Bassman 5F6-A, Marshall 1959
 3극관 단은 비대칭 포화 곡선(진공관 근사, Pakarinen·Yeh 2009 리뷰의 정적 곡선 방식)으로, 회로를 풀지는 않는다.
 캐비닛은 IR이 아니라 필터 근사 */
const FZ_TS={fender:[250e3,1e6,25e3,56e3,250e-12,20e-9,20e-9],marshall:[220e3,1e6,22e3,33e3,470e-12,22e-9,22e-9]};
class FzTS{constructor(){this.b=new Float64Array(4);this.a=new Float64Array(4);this.z=new Float64Array(3);}
 /* t 고역, m 중역, l 저역 (0~1) */
 set(kind,t,m,l,fs){const[R1,R2,R3,R4,C1,C2,C3]=FZ_TS[kind]||FZ_TS.fender;l=l*l;/* 저역 포트는 로그 테이퍼 */
  const b1=t*C1*R1+m*C3*R3+l*(C1*R2+C2*R2)+(C1*R3+C2*R3);
  const b2=t*(C1*C2*R1*R4+C1*C3*R1*R4)-m*m*(C1*C3*R3*R3+C2*C3*R3*R3)+m*(C1*C3*R1*R3+C1*C3*R3*R3+C2*C3*R3*R3)+l*(C1*C2*R1*R2+C1*C2*R2*R4+C1*C3*R2*R4)+l*m*(C1*C3*R2*R3+C2*C3*R2*R3)+(C1*C2*R1*R3+C1*C2*R3*R4+C1*C3*R3*R4);
  const b3=l*m*(C1*C2*C3*R1*R2*R3+C1*C2*C3*R2*R3*R4)-m*m*(C1*C2*C3*R1*R3*R3+C1*C2*C3*R3*R3*R4)+m*(C1*C2*C3*R1*R3*R3+C1*C2*C3*R3*R3*R4)+t*C1*C2*C3*R1*R3*R4-t*m*C1*C2*C3*R1*R3*R4+t*l*C1*C2*C3*R1*R2*R4;
  const a0=1,a1=(C1*R1+C1*R3+C2*R3+C2*R4+C3*R4)+m*C3*R3+l*(C1*R2+C2*R2);
  const a2=m*(C1*C3*R1*R3-C2*C3*R3*R4+C1*C3*R3*R3+C2*C3*R3*R3)+l*m*(C1*C3*R2*R3+C2*C3*R2*R3)-m*m*(C1*C3*R3*R3+C2*C3*R3*R3)+l*(C1*C2*R2*R4+C1*C2*R1*R2+C1*C3*R2*R4+C2*C3*R2*R4)+(C1*C2*R1*R4+C1*C3*R1*R4+C1*C2*R3*R4+C1*C2*R1*R3+C1*C3*R3*R4+C2*C3*R3*R4);
  const a3=l*m*(C1*C2*C3*R1*R2*R3+C1*C2*C3*R2*R3*R4)-m*m*(C1*C2*C3*R1*R3*R3+C1*C2*C3*R3*R3*R4)+m*(C1*C2*C3*R3*R3*R4+C1*C2*C3*R1*R3*R3-C1*C2*C3*R1*R3*R4)+l*C1*C2*C3*R1*R2*R4+C1*C2*C3*R1*R3*R4;
  this.an=[0,b1,b2,b3,a0,a1,a2,a3];const c=2*(fs||SR),c2=c*c,c3=c2*c;
  const B0=-b1*c-b2*c2-b3*c3,B1=-b1*c+b2*c2+3*b3*c3,B2=b1*c+b2*c2-3*b3*c3,B3=b1*c-b2*c2+b3*c3;
  const A0=-a0-a1*c-a2*c2-a3*c3,A1=-3*a0-a1*c+a2*c2+3*a3*c3,A2=-3*a0+a1*c+a2*c2-3*a3*c3,A3=-a0+a1*c-a2*c2+a3*c3;
  this.b[0]=B0/A0;this.b[1]=B1/A0;this.b[2]=B2/A0;this.b[3]=B3/A0;this.a[1]=A1/A0;this.a[2]=A2/A0;this.a[3]=A3/A0;return this;}
 run(x){const b=this.b,a=this.a,z=this.z;const y=b[0]*x+z[0];z[0]=b[1]*x-a[1]*y+z[1];z[1]=b[2]*x-a[2]*y+z[2];z[2]=b[3]*x-a[3]*y;return y;}}
/* 모델: [단 수, 기본 이득 dB, gain 1일 때 더하는 dB, 바이어스, 단 사이 고역통과 Hz, 단 사이 저역통과 Hz, 톤 스택, 파워앰프 포화 세기, 새그] */
const FZ_AMP=[[1,6,22,.25,30,12000,'fender',.6,.15],/* clean (Fender식) */[2,10,30,.3,60,9000,'fender',.9,.25],/* crunch */[2,14,34,.35,90,8000,'marshall',1,.3],/* british (Marshall식) */
 [3,18,42,.35,160,7000,'marshall',1,.2],/* hi-gain: 단 사이 고역통과를 높여 저역을 조인다 */[2,8,28,.25,45,10000,'fender',.8,.35],/* boutique */
 [2,8,24,.2,30,8000,'fender',.7,.3],/* bass tube */[2,10,30,.3,80,9000,'marshall',.9,.15],/* bass modern */[1,6,20,.2,25,7000,'fender',.6,.35]/* bass vintage */];
const FZ_CAB=[[5200,2400,3],[6000,2000,2],[4500,1800,4],[8000,3000,1],[18000,1000,0],[4200,800,3],[5500,1500,2],[3500,600,4],[9000,1200,1],[18000,1000,0]];
Object.assign(FXM,{
 amp:class{constructor(){this.p={model:0,gain:.5,bass:0,mid:0,treb:0,pres:.3,cab:0,level:.7,bass_:0};this.o1=new FzOS4();this.o2=new FzOS4();this.hp=new FzOP().set(90);this.ts=new FzTS();this.k='';this.ih=[0,1,2].map(()=>new FzOPf(FZ_FS4));this.il=[0,1,2].map(()=>new FzOPf(FZ_FS4));
   this.c1=new FzBQ();this.c2=new FzBQ();this.c3=new FzBQ().set('hp',85,.707);this.pr=new FzBQ();this.env=0;this.dc=new FzOP().set(10);this.mk=0;}
  run(iL,iR,L,R,n){const p=this.p,mi=cl(p.model|0,0,7),M=FZ_AMP[mi];const key=mi+'|'+p.bass+'|'+p.mid+'|'+p.treb+'|'+p.pres+'|'+p.cab;
   if(key!==this.k){this.k=key;const t=cl((p.treb+12)/24,0,1),m=cl((p.mid+12)/24,0,1),l=cl((p.bass+12)/24,0,1);this.ts.set(M[6],t,m,l);
    /* 톤 스택 손실 보정: 1 kHz에서 0 dB 근처가 되도록 */const w=2*Math.PI*1000*ISR;const H=(cf)=>{let re=0,im=0;for(let k=0;k<4;k++){re+=cf[k]*Math.cos(-w*k);im+=cf[k]*Math.sin(-w*k);}return[re,im];};const nb=H(this.ts.b),da=H([1,this.ts.a[1],this.ts.a[2],this.ts.a[3]]);this.mk=Math.hypot(da[0],da[1])/Math.max(1e-6,Math.hypot(nb[0],nb[1]));this.mk=Math.min(this.mk,8);
    for(let s=0;s<3;s++){this.ih[s].set(M[4]);this.il[s].set(M[5]);}const C=FZ_CAB[cl(p.cab|0,0,4)+(mi>=5?5:0)];this.c1.set('lp',C[0],.7);this.c2.set('peak',C[1],1.2,C[2]);this.pr.set('hs',5000,.707,cl(p.pres,0,1)*9);}
   const N=M[0],gs=fzDb((M[1]+cl(p.gain,0,1)*M[2])/N),b=M[3],pw=M[7],sg=M[8],lv=cl(p.level,0,1.5);
   for(let i=0;i<n;i++){let x=this.hp.hp((iL[i]+iR[i])*.5);const u=this.o1.up(x);const y=this.y4||(this.y4=new Float64Array(4));
    for(let k=0;k<4;k++){let v=u[k];for(let s=0;s<N;s++){v=(fzTube(v*gs+b)-fzTube(b))*.9;v=this.il[s].lp(this.ih[s].hp(v));}y[k]=v;}
    let v=this.o1.dn(y[0],y[1],y[2],y[3]);v=this.ts.run(v)*this.mk;
    /* 파워앰프: 푸시풀이라 대칭 포화, 전원 새그(엔벨로프가 커지면 여유가 줄어든다) */
    const hd=1/(1+sg*this.env);const w2=this.o2.up(v*(1+pw*2));for(let k=0;k<4;k++){y[k]=Math.tanh(w2[k]/hd)*hd;}let o=this.o2.dn(y[0],y[1],y[2],y[3]);this.env+=(Math.abs(o)-this.env)*(Math.abs(o)>this.env?.002:.0002);
    o=this.pr.run(o);o=this.c3.run(this.c2.run(this.c1.run(o)));o=this.dc.hp(o)*lv*.16;L[i]=o;R[i]=o;}
   this.o1.z();this.o2.z();this.c1.z();this.c2.z();this.c3.z();this.pr.z();}}
});
