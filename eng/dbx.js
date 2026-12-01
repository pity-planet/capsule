/* ===================== 테이프 신스(OP-1풍)의 드럼 신스 (dbx): d-box =====================
   기준: teenage engineering OP-1 사용 설명서(원판) 6.7 "d-box drum engine": 드럼 소리를 만들기 좋은 2발진기 신스, 키마다 다른 소리.
   인코더 blue = pitch, green = waveform, white = envelope, orange = cross mod, shift를 누르면 둘째 발진기(와 필터 컷오프)
   - 패드마다(키마다) 기본 소리가 있고 패드 페이지의 네 노브(pitch, wave, envelope, cross mod)가 그 패드만 바꾼다
   - 발진기 1: 사인 → 삼각 → 톱니 → 사각 → 잡음을 잇는 파형, 피치 스윕(시작이 높고 빠르게 내려옴), 앰프 감쇠
   - 발진기 2: 발진기 1에 대한 비율, 파형, 감쇠. cross mod는 발진기 2 → 발진기 1 위상 변조와 링 변조
   - shift 페이지: 발진기 2 음높이·파형·엔벨로프(모든 패드에 더함), 드라이브. 출력 저역 필터(tone)
   - 닫힌 햇이 열린 햇을 끊는다
   근사: 패드별 기본 소리 값, 파형 잇기 방식, 피치 스윕 깊이·시간은 설명서에 수치가 없어 정함. 실기는 24건반, 여기서는 앱의 패드 16개 */
/* [f1Hz, 파형1, 스윕(옥타브), 스윕초, 감쇠초, 비율2, 파형2, 감쇠2, 레벨2, 크로스, 고역Hz, 박수(1)] */
const DBX=[[52,0,2.6,.028,.42,1.5,4,.012,.35,0,20],[40,0,1.6,.06,1.1,2,0,.2,.12,.05,20],[190,1,.7,.02,.13,1.7,4,.2,.95,.12,140],[1700,3,.25,.004,.028,.28,3,.03,.6,.3,380],
 [1150,4,0,.01,.22,1,4,.18,0,0,700,1],[7200,4,0,.01,.05,1.47,3,.05,.45,.6,6500],[7200,4,0,.01,.42,1.47,3,.4,.45,.6,6500],[3300,3,0,.01,1.3,1.41,3,1,.5,.8,2800],
 [88,0,.6,.08,.36,1.5,4,.02,.08,.05,30],[128,0,.6,.08,.3,1.5,4,.02,.08,.05,40],[178,0,.6,.07,.25,1.5,4,.02,.08,.05,50],[545,3,0,.01,.3,1.48,3,.3,.6,.15,260],
 [2500,0,.1,.003,.045,2.7,0,.03,.3,.1,800],[6000,4,0,.01,.09,1,4,.09,0,0,4200],[330,0,.25,.02,.19,1.6,0,.08,.15,.05,100],[90,0,5,.045,.17,3.1,1,.1,.3,.35,30]];
function dbxW(w,ph,v){/* 파형 0–4를 이웃끼리 섞는다 */const i=Math.min(3,Math.floor(w)),f=w-i;const a=dbxB(i,ph,v),b=f>0?dbxB(i+1,ph,v):0;return a*(1-f)+b*f;}
function dbxB(i,ph,v){switch(i){case 0:return sn(ph);case 1:return 1-4*Math.abs(ph-.5);case 2:return 2*ph-1;case 3:return ph<.5?1:-1;default:return v.nz;}}
function dbxI(v,p,S){const pad=((v.n-36)%16+16)%16,D=DBX[pad];v.pad=pad;v.D=D;v.t=0;v.p1=0;v.p2=0;v.nz=0;v.hp=new SVF();
 const t=(p['t'+pad]||0)+(p.tune||0);v.f1=D[0]*Math.pow(2,t/12);v.f2=v.f1*D[5]*Math.pow(2,(p.p2||0)/12);
 const wl=p['l'+pad]??1;v.w1=wl<=1?D[1]*wl:D[1]+(4-D[1])*(wl-1);v.w2=cl(D[6]+(p.w2||0)*4,0,4);v.x=cl(D[9]+(p['n'+pad]||0),0,1);
 const dm=(p['d'+pad]??1)*(p.dec??1);v.k1=Math.exp(-6.9/Math.max(1,D[4]*dm*SR));v.k2=Math.exp(-6.9/Math.max(1,D[7]*dm*(p.e2??1)*SR));v.a1=1;v.a2=1;
 v.g=(v.ac?1.25:1);if(pad===5&&S.dbxOH&&!S.dbxOH.dead)S.dbxOH.kill=1;if(pad===6)S.dbxOH=v;v.hg=gtan(D[10]);}
function dbxR(v,p,k,S){const D=v.D,ts=v.t++*ISR;const sw=D[2]?Math.pow(2,D[2]*Math.exp(-ts/D[3])):1;
 v.nz=Math.random()*2-1;v.p2+=v.f2*sw*ISR;v.p2-=Math.floor(v.p2);const o2=dbxW(v.w2,v.p2,v)*v.a2;
 v.p1+=v.f1*sw*ISR;v.p1-=Math.floor(v.p1);let ph=v.p1+v.x*1.2*o2;ph-=Math.floor(ph);const o1=dbxW(v.w1,ph,v);
 let s=o1*(1-v.x*.5)+o1*o2*v.x*.5+o2*D[8];
 let a=v.a1;if(D[11]){/* 박수: 짧은 터짐 셋 뒤 꼬리 */const b=ts<.03?Math.exp(-((ts%.01)/.0025)):0;a=Math.max(b,ts>.03?v.a1*.8:0);}
 v.a1*=v.k1;v.a2*=v.k2;v.hp.run(s,v.hg,1);s=v.hp.hp*a;if(v.a1<1e-4&&ts>.03)v.dead=true;return s*v.g*vel(v)*.6;}
HOOK.dbx={post(S,p,k,L,R,n){const dr=p.drv||0,c=p.tone??16000;if(!S.dbxF)S.dbxF=[new SVF(),new SVF()];const F=S.dbxF,g=gtan(c);
 for(let i=0;i<n;i++){let a=L[i],b=R[i];if(dr>0){a=th(a*(1+dr*6))/(1+dr);b=th(b*(1+dr*6))/(1+dr);}if(c<17000){F[0].run(a,g,1.4);F[1].run(b,g,1.4);a=F[0].lp;b=F[1].lp;}L[i]=a;R[i]=b;}}};
Object.assign(ENG,{dbx:[dbxI,dbxR,null,null]});POLY.dbx=24;
