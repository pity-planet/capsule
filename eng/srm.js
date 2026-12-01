/* ---------------- Serum 스타일 (srm) ----------------
   기준: Xfer Records Serum 사용 설명서(1.x) "Oscillators", "Sub/Noise", "Filter", "Envelopes/LFO" 장
   - 웨이브테이블 발진기 A, B: WT POS, 유니슨(최대 16, DETUNE, BLEND = 가운데 보이스와 디튠 보이스의 비율), PHASE·RAND(시작 위상과 무작위 폭),
     OCT·SEMI·FINE, LEVEL. WARP 모드: Sync, Sync(Window), Bend+, Bend-, Bend+/-, PWM, Asym+, Asym-, Asym+/-, Flip, Mirror, Quantize, FM·AM·RM(다른 발진기에서)
   - SUB 발진기(사인, 둥근 사각, 삼각, 톱니, 사각, 펄스, 옥타브), NOISE 발진기
   - 발진기마다 필터로 보낼지 고르는 스위치(A, B, N, S). 필터는 하나(종류 목록, CUTOFF, RES, DRIVE, FAT, VAR, MIX)
   - ENV1 = 음량(ADHSR, 홀드 포함), ENV2·LFO는 변조 행렬로 목적지를 고르는 구조. 여기서는 자주 쓰는 목적지를 고정 노브로 둔다
   근사
   - 원래 공장 웨이브테이블 대신 이 앱의 표 18종. WARP 곡선의 정확한 모양, 노브 값의 시간·주파수 곡선
   - 변조 행렬 대신 고정 목적지(ENV2 → 컷오프·위치, LFO1 → 위치·컷오프·피치, LFO2 → 워프 양). ENV3, LFO3·4 없음
   - 필터 종류 일부(MG Low는 영지연 래더 탭, 나머지는 SVF·콤·포먼트·페이저 공용 부품). 스테레오 옆 성분은 1극 저역 통과로 근사 */
function srMul(m,a){switch(m){case 1:case 2:return 1+a*7;case 3:case 4:case 5:case 7:case 8:case 9:return 1+a*3;case 6:return 1/(1-a*.97);case 11:return 2;case 13:return 1+a*4;default:return 1;}}
/* 위상 왜곡. -1을 돌려주면 그 구간은 무음(PWM) */
function srPh(m,a,ph){switch(m){
 case 1:case 2:{const q=ph*(1+a*7);return q-Math.floor(q);}
 case 3:{const x=2*ph-1;return .5+.5*(x<0?-1:1)*Math.pow(x<0?-x:x,1/(1+3*a));}
 case 4:{const x=2*ph-1;return .5+.5*(x<0?-1:1)*Math.pow(x<0?-x:x,1+3*a);}
 case 5:{const b=(a-.5)*2,x=2*ph-1,e=b>=0?1/(1+3*b):1-3*b;return .5+.5*(x<0?-1:1)*Math.pow(x<0?-x:x,e);}
 case 6:{const q=ph/(1-a*.97);return q>=1?-1:q;}
 case 7:return Math.pow(ph,1+3*a);
 case 8:return 1-Math.pow(1-ph,1+3*a);
 case 9:{const b=(a-.5)*2;return b>=0?Math.pow(ph,1+3*b):1-Math.pow(1-ph,1-3*b);}
 default:return ph;}}
/* 발진기 하나(유니슨 묶음). R: 유니슨 비율, G: 이득, Pn: 팬. 결과 가운데는 반환, 옆은 O.s */
function srOsc(P,n,f,tb,W,m,a,o,R,G,Pn,O){const d=f*ISR;let M=0,Sd=0;
 for(let j=0;j<n;j++){let ph=P[j]+d*R[j];if(ph>=1)ph-=1;P[j]=ph;let y;
  if(m===13)y=wtcRd(tb,W,ph+a*1.5*o);
  else if(m===11){const q=ph<.5?ph*2:2-ph*2;y=wtcRd(tb,W,ph)*(1-a)+wtcRd(tb,W,q)*a;}
  else{const q=m>0&&m<10?srPh(m,a,ph):ph;y=q<0?0:wtcRd(tb,W,q);
   if(m===2)y*=.5-.5*Math.cos(2*Math.PI*ph);else if(m===10&&ph>1-a)y=-y;else if(m===12){const st=2+(1-a)*(1-a)*62;y=Math.round(y*st)/st;}
   else if(m===14)y*=1-a+a*(o*.5+.5);else if(m===15)y*=1-a+a*o;}
  y*=G[j];M+=y;Sd+=y*Pn[j];}
 O.s=Sd;return M;}
/* 화면 목록 순서 → 안쪽 워프 번호. 앞 8개는 예전 공용 wtx 엔진 번호(off, bend+, bend-, sync, mirror, pwm, quantize, fm)와 같게 두어 저장된 값이 그대로 맞는다 */
const SRWM=[0,3,4,1,11,6,12,13,2,5,7,8,9,10,14,15];
/* 필터 종류 → 공용 필터 모드, 섞기 값. 앞 6개는 예전 wtx 번호(lp12, lp24, lp18, hp12, bp12, notch)와 같은 순서 */
const SRFM=[[1,0],[2,0],[16,0],[1,1],[1,.5],[3,0],[7,1],[7,2],[7,3],[7,4],[5,0],[2,1],[2,.5],[4,0],[18,0],[9,0],[10,0],[12,0],[11,-1],[14,0]];
function srI(v,p,S){v.S=S;const ra=(p.rda??1),rb=(p.rdb??1);v.A=new Float64Array(16);v.B=new Float64Array(16);
 for(let j=0;j<16;j++){v.A[j]=((p.pha??.5)+ra*Math.random())%1;v.B[j]=((p.phb??.5)+rb*Math.random())%1;}
 v.WA={o0:0,o1:0,u:0};v.WB={o0:0,o1:0,u:0};v.O={s:0};v.ps=(p.pha??.5)%1;v.nz=0;v.oa=0;v.ob=0;v.F=new WtcF();v.sl=0;v.fb=0;
 v.e1=new WEnv();v.e2=new WEnv();v.e1.on(1);v.e2.on(1);}
function srRT(v){v.e1.on(0);v.e2.on(0);}
function srRel(v){v.e1.off();v.e2.off();}
function srR(v,p,k,S){glide(v,p,k);
 const ae=v.e1.tick(k.srE1);if(v.e1.st===0){v.dead=true;return 0;}const e2=v.e2.tick(k.srE2);
 const L1=S.lfo,L2=S.srl2;
 const nb=v.cn+(p.tune||0)+S.bend+L1*(p.vib||0)*2;
 const fa=mtof(nb+(p.oca||0)+(p.fia||0)/100),fb=mtof(nb+(p.ocb||0)+(p.fib||0)/100);
 const ma=SRWM[p.wma|0]|0,mb=SRWM[p.wmb|0]|0,aa=cl((p.wwa||0)+L2*(p.l2a||0),0,1),ab=cl((p.wwb||0)+L2*(p.l2b||0),0,1);
 let xa=0,xb=0,sa=0,sb=0;const O=v.O;
 /* B를 먼저: A의 FM·AM·RM 소스. B의 FM·AM·RM 소스는 A의 앞 표본 */
 if((p.lvb||0)>0||ma>=13){const tbB=wtcT(p.wb)[wtcL(fb*k.srXb,srMul(mb,ab))];wtcPos(v.WB,(p.pb??.5)+e2*(p.peb||0)+L1*(p.lpb||0));
  v.ob=srOsc(v.B,k.srNb,fb,tbB,v.WB,mb,ab,v.oa,k.srRb,k.srGb,k.srPb,O);xb=v.ob*p.lvb;sb=O.s*p.lvb;}else v.ob=0;
 if((p.lva??.8)>0){const tbA=wtcT(p.wa)[wtcL(fa*k.srXa,srMul(ma,aa))];wtcPos(v.WA,(p.pa??.5)+e2*(p.pea||0)+L1*(p.lpa||0));
  v.oa=srOsc(v.A,k.srNa,fa,tbA,v.WA,ma,aa,v.ob,k.srRa,k.srGa,k.srPa,O);xa=v.oa*(p.lva??.8);sa=O.s*(p.lva??.8);}else v.oa=0;
 /* SUB, NOISE */
 let sub=0;if((p.sub||0)>0){const fs=mtof(nb+12*(p.sbo??-1)),d=fs*ISR;v.ps+=d;if(v.ps>=1)v.ps-=1;const ph=v.ps;
  switch(p.sbw|0){case 0:sub=sn(ph);break;case 1:sub=th(4*sn(ph));break;case 2:sub=1-4*Math.abs(ph-.5);break;case 3:sub=sawB(ph,d);break;case 4:sub=sqB(ph,d,.5);break;default:sub=sqB(ph,d,.25);}sub*=p.sub;}
 let nz=0;if((p.nz||0)>0){const w=Math.random()*2-1,c=p.nzc??1;v.nz+=(w-v.nz)*(.02+.98*c*c);nz=v.nz*p.nz*.6;}
 const fl=(p.fla??1)>0,flb=(p.flb??1)>0,fls=(p.fls??1)>0,fln=(p.fln??1)>0;
 const xin=(fl?xa:0)+(flb?xb:0)+(fls?sub:0)+(fln?nz:0),xdr=(fl?0:xa)+(flb?0:xb)+(fls?0:sub)+(fln?0:nz);
 const sin=(fl?sa:0)+(flb?sb:0),sdr=(fl?0:sa)+(flb?0:sb);
 /* 필터 */
 const FM=SRFM[p.ft|0]||SRFM[1];
 const fc=(p.cut??3200)*Math.pow(2,e2*(p.fe||0)*7+(p.kt??.3)*(v.cn-60)/12+L1*(p.lcut||0)*3+(v.vel-.7)*(p.vc||0)*4+S.mw*2);
 const r=p.res??.2,drv=(p.drv||0)*4,fat=p.fat||0;
 let y=v.F.run(xin+tiny(),FM[0],fc,r,FM[1]<0?(p.fvr??.5):FM[1],drv+fat*.5);
 if(fat>0){v.fb+=(xin-v.fb)*k.srFat;y+=v.fb*fat*r*1.5;}
 const mx=p.fmx??1;y=xin+(y-xin)*mx;
 const a=1-Math.exp(-2*Math.PI*Math.min(fc,SR*.45)*ISR);v.sl+=(sin-v.sl)*a;const side=(v.sl*mx+sin*(1-mx))*(p.wid??.8)+sdr*(p.wid??.8);
 const g=ae*(.4+.6*v.vel)*.32;v.sd=(v.sd||0)+side*g;return (y+xdr)*g;}
Object.assign(ENG,{srm:[srI,srR,srRel,srRT]});POLY.srm=8;
/* 유니슨 표: 비율, 이득(BLEND), 팬 */
function srUni(n,det,bl,R,G,Pn){const c0=Math.floor((n-1)/2),c1=Math.ceil((n-1)/2);const gc=Math.cos(bl*Math.PI/2),go=Math.sin(bl*Math.PI/2);let pw=0;
 for(let j=0;j<n;j++){const u=n>1?(j/(n-1))*2-1:0;R[j]=Math.pow(2,u*det*.75/12);const ctr=j===c0||j===c1;G[j]=n<=2?1:ctr?gc:go;pw+=G[j]*G[j];Pn[j]=u;}
 const nm=1/Math.sqrt(Math.max(1e-6,pw));for(let j=0;j<n;j++)G[j]*=nm;return Math.pow(2,det*.75/12);}
HOOK.srm={prep(S,p,k){wtcNeed(p.wa,p.wb);
  k.srE1=wtcEK(k.srE1,p.a??.005,p.h||0,p.d??.6,p.s??.7,p.r??.4);k.srE2=wtcEK(k.srE2,p.fa??.005,0,p.fd??.5,p.fs??.3,p.fr??.4);
  if(!k.srRa){k.srRa=new Float64Array(16);k.srGa=new Float64Array(16);k.srPa=new Float64Array(16);k.srRb=new Float64Array(16);k.srGb=new Float64Array(16);k.srPb=new Float64Array(16);}
  k.srNa=cl(p.uva|0||1,1,16);k.srNb=cl(p.uvb|0||1,1,16);
  k.srXa=srUni(k.srNa,p.uda??.25,p.bla??.75,k.srRa,k.srGa,k.srPa);k.srXb=srUni(k.srNb,p.udb??.25,p.blb??.75,k.srRb,k.srGb,k.srPb);
  k.srFat=1-Math.exp(-2*Math.PI*140*ISR);k.srL2=p.l2r??2;},
 lfo(S,p,k){if(!S.srB)S.srB={ph:0};S.srl2=wtcLfo(S.srB,k.srL2||2,p.l2w|0);},
 post(S,p,k,L,R,n){dDC(S,L,R,n);}};
