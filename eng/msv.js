/* ---------------- Massive 스타일 (msv) ----------------
   기준: Native Instruments Massive 사용 설명서 "Oscillator Section", "Filter Section", "Routing", "Insert FX", "Voicing" 장
   - 웨이브테이블 발진기 3개: PITCH, WT-POSITION, INTENSITY와 그 모드(Spectrum = 높은 배음을 줄임(낮추면 사인에 가까움), Bend = 표 읽는 속도를 바꿔
     양 끝을 누르고 가운데를 늘이거나 반대로, Bend+·Bend- = 한쪽만, Formant = 음높이는 두고 포먼트만 옮김), AMP, F1–F2 라우팅 페이더
   - 모듈레이션 발진기: 사인 하나, PITCH(건반 추적). 발진기마다 RING(링 모듈레이션), PHASE(위상 변조, FM처럼), POSITION(WT 위치를 오디오 속도로), FILTER FM
   - 노이즈(COLOR, AMP, F1–F2 라우팅), 피드백(필터 뒤 신호를 필터 입력으로, AMP, F1–F2 라우팅)
   - 필터 2개: 직렬–병렬 페이더(SER/PAR), MIX(F1 ↔ F2). 종류 Lowpass 2·4, Bandpass, Highpass 2·4, Bandreject, Allpass, Acid, Daft, Scream, Double Notch, Comb
   - 인서트 FX 2개(필터 앞, 필터 뒤): Classic Tube, Sine Shaper, Bitcrusher, Sample & Hold, Clipper, Ring Mod
   - 보이싱: 유니슨 보이스, 피치 퍼짐, WT 위치 퍼짐, 팬 퍼짐
   근사
   - 원래 웨이브테이블(약 85종) 대신 앱 표 18종. Spectrum은 밉맵 단 사이를 섞어 배음 수를 줄이는 방식, Bend·Formant 곡선 모양
   - 유니슨은 발진기만 겹치고 필터·엔벨로프는 보이스 하나(실기는 보이스 전체를 복제). 엔벨로프 4개 대신 2개(진폭, 변조), LFO 1개 + 고정 목적지
   - 피드백 소스는 필터 뒤 고정, 인서트 위치 고정, 노이즈는 표가 아니라 색을 바꾼 백색 잡음. 필터 회로는 공용 부품 */
/* 스펙트럼 모드: 배음 상한 h(1–128) → 밉맵 단(0 = 128, 5 = 4, 6 = 사인) */
function mvRd(T,W,ph,lf){const l0=lf|0,u=lf-l0;if(l0>=6)return sn(ph);const a=wtcRd(T[l0],W,ph);if(u<=0)return a;const b=l0+1>=6?sn(ph):wtcRd(T[l0+1],W,ph);return a+(b-a)*u;}
function mvPh(m,I,ph){if(m===1||m===2||m===3){const b=m===1?(I-.5)*2:m===2?I:-I;const x=2*ph-1,e=b>=0?1/(1+3*b):1-3*b;return .5+.5*(x<0?-1:1)*Math.pow(x<0?-x:x,e);}
 if(m===4){const q=ph*Math.pow(2,I*3);return q-Math.floor(q);}return ph;}
/* 발진기 하나: X = {P 위상, W 프레임(유니슨별)}, 반환 가운데, Q.s 옆 */
function mvOsc(X,n,f,T,Lmin,m,I,pos,usp,mo,mm,k,Q){const d=f*ISR;let M=0,Sd=0;
 /* 스펙트럼: Intensity가 배음 수를 정한다(1이면 원래대로) */
 let lf=Lmin;if(m===0){const H=1+I*I*127;lf=Math.max(Lmin,Math.log2(128/H));}else if(m===4)lf=Math.max(Lmin,Math.min(5,Lmin+I*3));else if(m>0)lf=Math.max(Lmin,Math.min(5,wtcL(f,1+3*Math.abs(m===1?(I-.5)*2:I))));
 const pm=mm===2?k.mvPh*mo:0,pp=mm===3?k.mvPo*mo*.5:0,rg=mm===1?k.mvRm:0;
 for(let j=0;j<n;j++){let ph=X.P[j]+d*k.mvR[j];if(ph>=1)ph-=1;X.P[j]=ph;const W=X.W[usp>0?j:0];if(j===0||usp>0)wtcPos(W,pos+pp+usp*k.mvU[j]*.5);
  let q=ph+pm;q-=Math.floor(q);if(m>0)q=mvPh(m,I,q);let y=mvRd(T,W,q,lf);if(m===4)y*=.5-.5*Math.cos(2*Math.PI*ph);
  if(rg>0)y*=1-rg+rg*mo;y*=k.mvG[j];M+=y;Sd+=y*k.mvU[j];}
 Q.s=Sd;return M;}
const MVFM=[[0,0],[1,0],[2,0],[1,.5],[1,1],[2,1],[3,0],[13,0],[15,0],[7,2],[17,0],[14,0],[9,0]];
function mvIns(v,i,t,a,x,mo){switch(t){
 case 1:{const g=1+a*8;return th(x*g+a*.2)/Math.sqrt(g)-th(a*.2)/Math.sqrt(g);}/* classic tube: 비대칭 포화 */
 case 2:{const g=1+a*5;return Math.sin(cl(x*g,-8,8)*Math.PI/2)*.7;}/* sine shaper */
 case 3:{const b=Math.pow(2,15-a*13);return Math.round(x*b)/b;}
 case 4:{const N=1+a*a*60;if(++v.shc[i]>=N){v.shc[i]=0;v.shv[i]=x;}return v.shv[i];}
 case 5:{const c=1-a*.85;return (x>c?c:x<-c?-c:x)/Math.sqrt(c);}
 case 6:return x*(1-a+a*mo);
 default:return x;}}
function mvX(){return{P:wtcU(8,null),W:Array.from({length:8},()=>({o0:0,o1:0,u:0}))};}
function mvI(v,p,S){v.S=S;v.X=[mvX(),mvX(),mvX()];v.mp=0;v.Q={s:0};v.F1=new WtcF();v.F2=new WtcF();v.fb1=0;v.fb2=0;v.sl=0;v.nz=0;v.nl=0;v.shc=[0,0,0];v.shv=[0,0,0];
 v.e1=new WEnv();v.e2=new WEnv();v.e1.on(1);v.e2.on(1);}
function mvRT(v){v.e1.on(0);v.e2.on(0);}
function mvRel(v){v.e1.off();v.e2.off();}
const MVK=['a','b','c'].map(K=>({lv:'lv'+K,oc:'oc'+K,w:'w'+K,wm:'wm'+K,ww:'ww'+K,p:'p'+K,rt:'rt'+K,mm:'mm'+K}));
function mvR(v,p,k,S){glide(v,p,k);
 const ae=v.e1.tick(k.mvE1);if(v.e1.st===0){v.dead=true;return 0;}const e2=v.e2.tick(k.mvE2);
 const L1=S.lfo;const nb=v.cn+(p.tune||0)+S.bend+L1*(p.vib||0)*2;
 /* 모듈레이션 발진기(사인) */
 v.mp+=mtof(nb+(p.mop||0))*ISR;if(v.mp>=1)v.mp-=1;const mo=sn(v.mp);
 const Q=v.Q;let i1=0,i2=0,sd=0;const pm=e2*(p.pea||0)+L1*(p.lpa||0);
 for(let o=0;o<3;o++){const K=MVK[o],lv=p[K.lv]??(o?0:.8);if(lv<=0)continue;const f=mtof(nb+(p[K.oc]||0));const T=wtcT(p[K.w]);
  const y=mvOsc(v.X[o],k.mvN,f,T,wtcL(f*k.mvXr),p[K.wm]|0,cl(p[K.ww]??1,0,1),(p[K.p]??.5)+pm,p.usp||0,mo,p[K.mm]|0,k,Q)*lv;const rt=p[K.rt]||0;
  i1+=y*(1-rt);i2+=y*rt;sd+=Q.s*lv;}
 if((p.nz||0)>0){const w=Math.random()*2-1,c=p.nzc??.5;v.nz+=(w-v.nz)*(.03+.97*c);v.nl+=(v.nz-v.nl)*.02;const y=(c<.5?v.nz:v.nz-v.nl*(c-.5)*1.6)*p.nz*.6,rt=p.nzr||0;i1+=y*(1-rt);i2+=y*rt;}
 /* 피드백(필터 뒤, 1표본 늦게) */
 if((p.fbk||0)>0){const fb=th((v.fb1+v.fb2)*p.fbk*1.5),rt=p.fbr||0;i1+=fb*(1-rt);i2+=fb*rt;}
 if((p.i1t|0)>0){i1=mvIns(v,0,p.i1t|0,p.i1a??.5,i1,mo);i2=mvIns(v,2,p.i1t|0,p.i1a??.5,i2,mo);}
 const kt=(p.kt??.5)*(v.cn-60)/12,ff=(p.mff||0)*mo*2,ev=e2*(p.fe||0)*7+L1*(p.lcut||0)*3+kt+(v.vel-.7)*(p.vc||0)*4+S.mw*2;
 const M1=MVFM[p.f1t|0]||MVFM[2],M2=MVFM[p.f2t|0]||MVFM[0];
 const y1=v.F1.run(i1+tiny(),M1[0],(p.cut??900)*Math.pow(2,ev+ff),p.res??.35,M1[1],M1[0]===7?1:0);
 const sp=p.fsp??1;/* 0 = 직렬(F1 → F2), 1 = 병렬 */
 const y2=v.F2.run(i2+y1*(1-sp)+tiny(),M2[0],(p.cut2??3000)*Math.pow(2,ev),p.res2??.2,M2[1],M2[0]===7?1:0);
 const mx=p.fmx||0;let y=y1*(1-mx)+y2*mx;v.fb1=y1;v.fb2=y2;
 if((p.i2t|0)>0)y=mvIns(v,1,p.i2t|0,p.i2a??.5,y,mo);
 const fc=(p.cut??900)*Math.pow(2,ev),a=1-Math.exp(-2*Math.PI*Math.min(fc*2,SR*.45)*ISR);v.sl+=(sd-v.sl)*a;
 const g=ae*(.4+.6*v.vel)*.3;v.sd=(v.sd||0)+v.sl*(p.wid??.6)*g;return y*g;}
Object.assign(ENG,{msv:[mvI,mvR,mvRel,mvRT]});POLY.msv=8;
HOOK.msv={prep(S,p,k){wtcNeed(p.wa,p.wb,p.wc);
  k.mvE1=wtcEK(k.mvE1,p.a??.005,0,p.d??.6,p.s??.8,p.r??.3);k.mvE2=wtcEK(k.mvE2,p.fa??.005,0,p.fd??.3,p.fs??.2,p.fr??.3);
  if(!k.mvR){k.mvR=new Float64Array(8);k.mvG=new Float64Array(8);k.mvU=new Float64Array(8);}
  const n=cl(p.uva|0||1,1,8),det=p.uda??.1;k.mvN=n;const g=1/Math.sqrt(n);for(let j=0;j<n;j++){const u=n>1?(j/(n-1))*2-1:0;k.mvR[j]=Math.pow(2,u*det*.75/12);k.mvG[j]=g;k.mvU[j]=u;}
  k.mvXr=Math.pow(2,det*.75/12);k.mvPh=(p.mph||0)*1.2;k.mvPo=p.mpo||0;k.mvRm=p.mrm||0;},
 post(S,p,k,L,R,n){dDC(S,L,R,n);}};
