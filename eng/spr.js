/* ---------------- Spire 스타일 (spr) ----------------
   기준: Reveal Sound Spire 사용 설명서(영문 1.x), Wikipedia "Spire (synthesizer)"(발진기 모드 7종)
   - 발진기 4개. 모드마다 CTRL A·B가 하는 일이 다르다
     Classic: A = 톱니 ↔ 사각, B = 펄스 폭과 파형 시작점 / Noise: A = 컷오프(왼쪽 절반 LP, 오른쪽 절반 HP), B = 공진, 건반 추적
     FM: DX7식 위상 변조(사인 모듈레이터), A = 깊이, B = 모듈레이터 주파수 / AMSync: 싱크 + 진폭 변조, A = 톱니 ↔ 사각, B = 슬레이브 주파수
     SawPWM: A = SawPW 파형 4종, B = 펄스 폭과 시작점 / HardFM: 모듈레이터를 반송파에 하드 싱크 / Vowel: A = 모음 a–e–i–o–u
   - WT MIX: 고른 웨이브(WAVE)를 섞는다(FM은 모듈레이터 높이로)
   - 유니슨(발진기마다): VOICES 최대 9, DETUNE, DENSITY(불규칙 간격, 오른쪽 끝 7보이스가 슈퍼소우에 가까움), WIDE, 모드(1–3 옥타브, 화음 Cmaj, Cm, Cmaj7, C7, CmMaj7, Cm7)
   - 필터 2개: Perfecto(LP4, BP4, HP4, Peak), Acido(LP1–4), Infecto(LP2, BP2, HP2, Notch), Scorpio(Red LP2·LP4, Black LP2·LP4·HP·BP), Combo(+, -)
     라우팅: PAR 꺼짐 + INPUT 왼쪽 + BALANCE 오른쪽 = 직렬, PAR 켬 + 가운데 = 병렬
   - 엔벨로프 4개: ATT, DEC, SUS, SLT(서스테인 뒤 기울기 시간), SLL(기울기 끝 레벨), REL. 엔벨로프 1은 진폭
   근사
   - 웨이브와 공장 웨이브테이블 대신 앱 표 18종(표 × 프레임 4개 = 72 웨이브), SawPWM 4종과 AMSync 진폭 변조 모양, Vowel의 포먼트 이동
   - 필터 모델 이름은 같지만 회로는 공용 SVF·래더·다이오드·콤(스테레오 콤은 모노와 같음), LINK 없음, DENSITY·WIDE·유니슨 모드는 4개 발진기 공통
   - 엔벨로프 2개(진폭, 변조)와 LFO 1개의 고정 목적지, 노브 값의 시간·주파수 곡선 */
const SPK=[1,2,3,4].map(i=>({m:'sm'+i,a:'sa'+i,b:'sb'+i,x:'sx'+i,t:'st'+i,n:'sn'+i,v:'sv'+i,u:'su'+i,d:'sd'+i}));
const SPCH=[[0],[0,12],[0,12,24],[0,12,24,36],[0,4,7],[0,3,7],[0,4,7,11],[0,4,7,10],[0,3,7,11],[0,3,7,10]];
/* 웨이브 번호 → 표, 프레임 위치 */
function spWv(W,st){wtcPos(W,(st&3)/3);return cl(st>>2,0,17);}
function spOsc(X,K,p,f,ca,cb,R,U,Q){const md=p[K.m]|0,n=cl(p[K.u]|0||1,1,9),xm=cl(p[K.x]||0,0,1),wd=p.wid??.6;
 const tb=spWv(X.W,p[K.t]|0),g=1/Math.sqrt(n);let M=0,Sd=0;
 /* Noise: 유니슨 없이 필터 하나 */
 if(md===1){const w=Math.random()*2-1,fc=ca<.5?20*Math.pow(1000,ca*2):20*Math.pow(1000,(ca-.5)*2),kf=fc*f/261.6;X.F.run(w,gtan(Math.min(kf,SR*.45)),2-1.9*cb);Q.s=0;return (ca<.5?X.F.lp:X.F.hp)*.8;}
 const T=wtcT(tb);
 for(let j=0;j<n;j++){const u=U[j];const fj=f*R[j],d=fj*ISR;let ph=X.P[j]+d;if(ph>=1)ph-=1;X.P[j]=ph;let y;
  switch(md){
  case 2:{const r=Math.pow(2,cb*4);let mp=X.M[j]+d*r;if(mp>=1)mp-=Math.floor(mp);X.M[j]=mp;y=sn(ph+ca*2*sn(mp));if(xm>0)y+=(wtcRd(T[wtcL(fj*r)],X.W,mp)-y)*xm;break;}
  case 3:{const r=1+cb*7;let q=ph*r;q-=Math.floor(q);const dq=d*r;y=(sawB(q,dq)*(1-ca)+sqB(q,dq,.5)*ca)*(1-ph)*1.6;if(xm>0)y+=(wtcRd(T[wtcL(fj*r)],X.W,q)*(1-ph)*1.6-y)*xm;break;}
  case 4:{const pw=.025+cb*.95,t=Math.min(3,ca*4|0);let q=ph+pw;if(q>=1)q-=1;const a=sawB(ph,d),b=sawB(q,d);
   y=t===0?(a-b)*.6:t===1?(a+b)*.5:t===2?a*(ph<pw?1:-.5):a-.5*sawB((ph*2)%1,d*2);if(xm>0)y+=(wtcRd(T[wtcL(fj)],X.W,ph)-y)*xm;break;}
  case 5:{const r=Math.pow(2,cb*4);let q=ph*r;q-=Math.floor(q);const mo=wtcRd(T[wtcL(fj*r)],X.W,q);y=sn(ph+ca*mo);if(xm>0)y+=(mo-y)*xm*.5;break;}
  case 6:{const V=WT[5];const rs=1+cb*3;let q=ph*rs;q-=Math.floor(q);wtcPos(X.V,ca);y=wtcRd(V[wtcL(fj*rs)],X.V,q)*(cb>0?.5-.5*Math.cos(2*Math.PI*ph):1);if(xm>0)y+=(wtcRd(T[wtcL(fj)],X.W,ph)-y)*xm;break;}
  default:{let q=ph+cb*.5;if(q>=1)q-=1;y=sawB(q,d)*(1-ca)+sqB(ph,d,.5-cb*.45)*ca;if(xm>0)y+=(wtcRd(T[wtcL(fj)],X.W,ph)-y)*xm;}}
  y*=g;M+=y;Sd+=y*u*wd;}
 Q.s=Sd;return M;}
/* 필터 목록 → 공용 필터 [모드, 섞기, 포화] */
const SPFM=[[2,0,0],[2,.5,0],[2,1,0],[4,0,0],[7,1,.8],[7,2,.8],[7,3,.8],[7,4,.8],[1,0,.3],[1,.5,.3],[1,1,.3],[3,0,.3],[1,0,1.2],[2,0,1.2],[7,2,1.5],[15,0,0],[8,1,.6],[8,.5,.6],[9,0,0],[10,0,0]];
function spX(){return{P:wtcU(9,null),M:wtcU(9,0),W:{o0:0,o1:0,u:0},V:{o0:0,o1:0,u:0},F:new VSVF()};}
function spI(v,p,S){v.S=S;v.X=[spX(),spX(),spX(),spX()];v.Q={s:0};v.F1=new WtcF();v.F2=new WtcF();v.sl=0;v.e1=new WEnv();v.e2=new WEnv();v.e1.on(1);v.e2.on(1);}
function spRT(v){v.e1.on(0);v.e2.on(0);}
function spRel(v){v.e1.off();v.e2.off();}
function spR(v,p,k,S){glide(v,p,k);
 const ae=v.e1.tick(k.spE1);if(v.e1.st===0){v.dead=true;return 0;}const e2=v.e2.tick(k.spE2);
 const L1=S.lfo;const nb=v.cn+(p.tune||0)+S.bend+L1*(p.vib||0)*2;const am=e2*(p.eca||0)+L1*(p.lca||0);
 const Q=v.Q;let x=0,sd=0;
 for(let i=0;i<4;i++){const K=SPK[i],lv=p[K.v]??(i?0:.8);if(lv<=0)continue;const f=mtof(nb+(p[K.n]||0));
  x+=spOsc(v.X[i],K,p,f,cl((p[K.a]??0)+am,0,1),cl(p[K.b]??0,0,1),k.spR[i],k.spU[i],Q)*lv;sd+=Q.s*lv;}
 /* 필터 라우팅 */
 const fin=p.fin||0,fbl=p.fbl??1,par=(p.par|0)>0;
 const ev=e2*(p.fe||0)*7+(p.kt??.3)*(v.cn-60)/12+L1*(p.lcut||0)*3+(v.vel-.7)*(p.vc||0)*4+S.mw*2;
 const M1=SPFM[p.f1t|0]||SPFM[0],M2=SPFM[p.f2t|0]||SPFM[0];const c1=(p.cut??4500)*Math.pow(2,ev),c2=(p.cut2??12000)*Math.pow(2,ev);
 const y1=v.F1.run(x*(1-fin)+tiny(),M1[0],c1,p.res??.2,M1[1],M1[2]);
 const y2=v.F2.run(x*fin+(par?0:y1)+tiny(),M2[0],c2,p.res2??.1,M2[1],M2[2]);
 const y=y1*(1-fbl)+y2*fbl;
 const a=1-Math.exp(-2*Math.PI*Math.min(Math.min(c1,c2),SR*.45)*ISR);v.sl+=(sd-v.sl)*a;
 const g=ae*(.4+.6*v.vel)*.3;v.sd=(v.sd||0)+v.sl*g;return y*g;}
Object.assign(ENG,{spr:[spI,spR,spRel,spRT]});POLY.spr=8;
HOOK.spr={prep(S,p,k){if(!k.spR){k.spR=[0,1,2,3].map(()=>new Float64Array(9));k.spU=[0,1,2,3].map(()=>new Float64Array(9));}
  /* 유니슨 비율: DETUNE(발진기마다) × DENSITY 간격 + 유니슨 모드(옥타브·화음) */
  const dn=p.dns||0,ch=SPCH[p.umo|0]||SPCH[0];for(let i=0;i<4;i++){const K=SPK[i],n=cl(p[K.u]|0||1,1,9),dt=p[K.d]??.2;for(let j=0;j<n;j++){const u=wtcUP(n,j,dn);k.spU[i][j]=u;k.spR[i][j]=Math.pow(2,(u*dt*.75+ch[j%ch.length])/12);}}for(let i=1;i<=4;i++)if((p['sv'+i]??(i>1?0:.8))>0)wtcNeed((p['st'+i]|0)>>2);wtcNeed(5);
  k.spE1=wtcEK(k.spE1,p.a??.01,0,p.d??.6,p.s??.8,p.r??.8,p.sll??(p.s??.8),p.slt||0);k.spE2=wtcEK(k.spE2,p.fa??.005,0,p.fd??.4,p.fs??.2,p.fr??.4);},
 post(S,p,k,L,R,n){dDC(S,L,R,n);}};
