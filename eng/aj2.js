/* ---------------- Alpha Juno-2 (aj2) ----------------
   기준: Alpha Juno 음색 파라미터 36개 표(github.com/jakehandy/alpha-ipad web/js/juno.js의 APR 톤 블록 순서와 범위),
         Wikipedia "Roland Alpha Juno"(보이스 6개, DCO 하나 + 서브, 펄스 3종·톱니 5종·서브 6종, 톱니에도 PWM, 4극 VCF, T1–T4 L1–L3 엔벨로프, 삼각 LFO, 속도 조절 코러스),
         KVR 포럼 "Roland Alpha Juno-2 pwm sawtooth"(t=420194: 램프를 한 옥타브 위 PWM 펄스로 잘라 0으로 만드는 초퍼, +3옥타브 펄스로 자르는 경우, 메인 사각은 펄스 폭과 무관)
   - 파라미터는 실기 단위: 대부분 0–127, 파형 번호, ENV MODE 0–3, KEY FOLLOW 0–15, RANGE 4' 8' 16' 32'
   - DCO 하나: 램프(톱니) 하나에서 펄스·사각·서브를 모두 만들고 초퍼로 잘라 파형을 만든다(모든 파형이 같은 위상)
   - ENV MODE: 0 정, 1 역, 2 정+다이내믹스, 3 역+다이내믹스. VCA는 0 ENV, 1 GATE, 2 ENV+다이내믹스, 3 GATE+다이내믹스
   - 엔벨로프: 0에서 L1까지 T1, L2까지 T2, L3까지 T3(누르는 동안 L3), 떼면 T4에 0으로. KEY FOLLOW는 높은 음일수록 짧게
   - VCF: IR3109 4극(같은 래더 모델), 공진 최대에서 자기 발진. HPF 0–3(0 저역 부스트, 1 평탄, 2·3 하이패스)
   - 코러스: BBD 두 줄, 삼각 LFO 하나를 반대 위상으로(Juno 계열 회로 구성), 속도 0–127
   - 근사: 파형 번호가 각각 무엇인지(공개 자료에 그림만 있어 초퍼 구조로 추정한 것)
       펄스 1 사각, 2 PWM 펄스, 3 PWM 펄스 + 한 옥타브 위 사각 / 톱니 1 램프, 2 램프×PWM 펄스, 3 램프×한 옥타브 위 사각, 4 램프×한 옥타브 위 PWM 펄스(후버), 5 램프×3옥타브 위 사각 /
       서브 0 -1옥타브 사각, 1 -1옥타브 25% 펄스, 2 -1옥타브 사각×기본 사각, 3 -1옥타브 사각×한 옥타브 위 사각, 4 -2옥타브 사각, 5 -2옥타브 25% 펄스.
     PWM RATE 0일 때 엔벨로프로 폭을 움직인다고 둠, 시간·속도 단위 환산(엔벨로프 2ms–10s, LFO 0.1–30Hz, 딜레이 0–3s, PWM LFO 0.1–20Hz, 코러스 0.1–10Hz),
     DCO LFO 최대 ±1옥타브, DCO ENV 최대 ±2옥타브, VCF ENV 최대 10옥타브, KEY FOLLOW 15 = 100%, 다이내믹스 깊이, 코러스 지연(1.66–5.35ms, Juno-60 측정값) */
function ajI(v,p,S){v.S=S;v.R=new AnaOsc();v.P=new AnaOsc();v.P2=new AnaOsc();v.Q2=new AnaOsc();v.Q8=new AnaOsc();v.SQ=new AnaOsc();v.SB=new AnaOsc(0);v.sc=0;v.f=new AnaLad();
 v.st=1;v.e=0;v.t=0;v.ga=0;v.kn=-1;v.dy=.3+.7*cl(v.vel,0,1);}
function ajRT(v){v.st=1;v.t=0;v.dy=.3+.7*cl(v.vel,0,1);}
function ajRel(v){v.st=4;}
/* 엔벨로프: 1 T1(직선), 2 T2, 3 T3(지수, 1%에서 다음 단계), 3에서 L3 유지, 4 T4 */
function ajEnv(v,p,k){const kf=v.kf;
 switch(v.st){case 1:v.e+=(p.l1??127)/127/Math.max(1,k.ajT1*kf*SR);if(v.e>=(p.l1??127)/127){v.e=(p.l1??127)/127;v.st=2;}break;
  case 2:{const L=(p.l2??64)/127;v.e=L+(v.e-L)*Math.exp(-4.6/Math.max(1,k.ajT2*kf*SR));if(Math.abs(v.e-L)<.004)v.st=3;break;}
  case 3:{const L=(p.l3??64)/127;v.e=L+(v.e-L)*Math.exp(-4.6/Math.max(1,k.ajT3*kf*SR));break;}
  case 4:v.e*=Math.exp(-4.6/Math.max(1,k.ajT4*kf*SR));break;}
 return v.e;}
function ajR(v,p,k,S){glide(v,p,k);const n=v.cn;if(v.kn!==n){v.kn=n;v.kf=anaKf(1,n,(p.ekf||0)/15);}
 const e=ajEnv(v,p,k);const am=p.aem|0;v.ga+=((v.st===4?0:1)-v.ga)*.05;
 if(v.st===4&&e<1e-4&&(am&1?v.ga<1e-4:true)){v.dead=true;return 0;}
 v.t++;const T=k.ajDl;const dly=T<=0?1:cl((v.t*ISR-T*.5)/(T*.5),0,1);const lfo=S.ajl*dly;
 const em=m=>{const d=(m&2)?v.dy:1;return((m&1)?-e:e)*d;};
 /* DCO: 피치(옥타브 단위) */
 const oc=(n+(p.tune||0)+S.bend*(p.bnd??2)/2-69)/12+[1,0,-1,-2][p.rng??1]+lfo*(p.dlfo||0)/127+em(p.dem|0)*2*(p.denv||0)/127;
 const dt=Math.min(.2,440*Math.pow(2,oc)*ISR);
 const pd=(p.pw||0)/127*.45,pr=p.pwr|0;const pw=cl(.5-pd*(pr?(.5+.5*S.ajpw):Math.abs(e)),.03,.97);
 const R=v.R.run(dt,0,.5,-1),wd=v.R.wd;/* 램프가 되돌아갈 때 다른 파형을 모두 같은 위상으로 맞춘다 */
 const P=v.P.run(dt,1,pw,wd);if(wd>=0)v.sc=(v.sc+1)&3;
 const ps=p.pls|0,sw=p.saw|0,sb=p.sub|0;let o=0;
 const need2=ps===3||sw===3||sw===4||sb===3;const P2=need2?v.P2.run(dt*2,1,sw===4||ps===3?pw:.5,wd):0,Q2=need2&&(sw===3||sb===3||ps===3)?v.Q2.run(dt*2,1,.5,wd):0;
 const SQ=ps===1||sb===2?v.SQ.run(dt,1,.5,wd):0;/* 메인 사각: 펄스 폭과 무관 */
 if(ps===1)o+=SQ;else if(ps===2)o+=P;else if(ps===3)o+=(P+Q2)*.6;
 const ch=x=>.5+.5*x;/* 초퍼: 펄스가 낮으면 램프를 0으로 */
 if(sw===1)o+=R;else if(sw===2)o+=R*ch(P);else if(sw===3)o+=R*ch(Q2)*1.4;else if(sw===4)o+=R*ch(P2)*1.4;else if(sw===5)o+=R*ch(v.Q8.run(dt*8,1,.5,wd))*1.4;
 if((p.subl||0)>0){const dv=sb>=4?4:2;let sd=-1;if(wd>=0&&(v.sc%dv)===0)sd=wd;
  let s=v.SB.run(dt/dv,1,(sb===1||sb===5)?.25:.5,sd);if(sb===2)s*=ch(SQ);else if(sb===3)s*=ch(Q2);o+=s*(p.subl/3);}
 o+=(Math.random()*2-1)*(p.nzl||0)/3*.6;if(p._mute)o=0;
 const lc=Math.log2(10)+(p.cut??80)/127*11+em(p.fem|0)*(p.fenv||0)/127*10+lfo*(p.flfo||0)/127*3+(n-60)/12*(p.fkf||0)/15;
 const y=v.f.run(o*.4+tiny(),Math.pow(2,lc),(p.res||0)/127*1.04,1,4);
 const a=am&1?v.ga:e;const amp=a*((am&2)?v.dy:1)*(p.lvl??100)/127;return y*amp*.75;}
Object.assign(ENG,{aj2:[ajI,ajR,ajRel,ajRT]});POLY.aj2=6;
HOOK.aj2={prep(S,p,k,n){const t=x=>kn(x/12.7,.002,10);k.ajT1=t(p.t1??0);k.ajT2=t(p.t2??60);k.ajT3=t(p.t3??60);k.ajT4=t(p.t4??50);
  k.ajLr=kn((p.lfr??64)/12.7,.1,30);k.ajDl=(p.lfd||0)/127*3;k.ajPr=kn((p.pwr||0)/12.7,.1,20);k.ajCr=kn((p.chr??60)/12.7,.1,10);
  k.ajH=Math.exp(-2*Math.PI*[0,0,180,600][p.hpf??1]*ISR);k.ajB=1-Math.exp(-2*Math.PI*90*ISR);},
 lfo(S,p,k){S.ajph=((S.ajph||0)+k.ajLr*ISR)%1;S.ajl=1-4*Math.abs(S.ajph-.5);S.ajpp=((S.ajpp||0)+k.ajPr*ISR)%1;S.ajpw=1-4*Math.abs(S.ajpp-.5);},
 post(S,p,k,L,R,n){if(!S.ajc){S.ajc=[new AnaBBD(9000,12),new AnaBBD(9000,12)];S.ajq=0;S.ajlo=0;S.ajhx=0;S.ajhy=0;}const hp=p.hpf??1,cho=(p.cho??1)|0;
  for(let i=0;i<n;i++){let x=hp1(S,'ajdc',L[i]*1.4142,10);/* 보이스 합(모노). 출력 커플링 */
   if(hp===0){S.ajlo+=(x-S.ajlo)*k.ajB;x+=S.ajlo*1.2;}else if(hp>=2){const y=k.ajH*(S.ajhy+x-S.ajhx);S.ajhx=x;S.ajhy=y;x=y;}
   if(cho){S.ajq=(S.ajq+k.ajCr*ISR)%1;const m=1-4*Math.abs(S.ajq-.5);const a=S.ajc[0].run(x,3.505+1.845*m),b=S.ajc[1].run(x,3.505-1.845*m);L[i]=(x+a)*.5;R[i]=(x+b)*.5;}
   else L[i]=R[i]=x*.7071;}}};
