/* ===================== 웨이브테이블 전용 엔진 공용 부품: srm(Serum), vtl(Vital), msv(Massive), pgm(Pigments), awt(Ableton Wavetable), syl(Sylenth1), spr(Spire) =====================
   이름은 모두 wtc로 시작한다(다른 엔진 파일과 겹치지 않게).
   - 표: wk.js buildWT가 만든 18종 표(프레임 16개, 1024표본). 배음 상한 128, 64, 32, 16, 8, 4의 여섯 단(밉맵)이 있어 높은 음에서도 대역이 제한된다
   - 위상 왜곡(싱크, 벤드 등)으로 배음이 늘어나는 만큼 단을 더 낮춰 고른다(wtcL의 m)
   - WEnv: 어택(직선) · 홀드 · 디케이 · 서스테인(기울기 단계 선택) · 릴리스, 디케이와 릴리스는 설정 시간에 -60dB
   - WtcF: 여러 엔진이 같이 쓰는 필터 묶음. 엔진마다 자기 종류 목록을 이 모드 번호에 대응시킨다
   원래 제품들의 내부 계수는 공개되지 않아 모두 근사다(엔진마다 표시) */
function wtcT(t){t=cl(t|0,0,17);if(!WT[t])buildWT(t);return WT[t];}
/* 배음 상한 단: f = 가장 높은 기본 주파수(Hz), m = 위상 왜곡으로 늘어나는 배음 배수 */
function wtcL(f,m){const mh=.5*SR/Math.max(1,f*(m||1));let L=0;while(L<5&&WTL[L]>mh)L++;return L;}
/* 프레임 위치(0–1) → 두 프레임 오프셋과 보간 비율. W는 {o0,o1,u}를 다시 쓴다(표본마다 객체를 만들지 않음) */
function wtcPos(W,pos){const fp=(pos<0?0:pos>1?1:pos)*15;const f0=fp>=15?14:fp|0;W.o0=f0*1025;W.o1=W.o0+1025;W.u=fp-f0;}
/* 표 한 단(tb)에서 위상 ph(0–1)를 두 프레임 보간으로 읽는다 */
function wtcRd(tb,W,ph){ph-=Math.floor(ph);const x=ph*1024,i=x|0,fr=x-i,a0=W.o0+i,a1=W.o1+i;const a=tb[a0]+(tb[a0+1]-tb[a0])*fr,b=tb[a1]+(tb[a1+1]-tb[a1])*fr;return a+(b-a)*W.u;}
function wtcU(n,r){const a=new Float64Array(n);for(let i=0;i<n;i++)a[i]=r==null?Math.random():r;return a;}
/* 유니슨 위치 -1..1. JP-8000 슈퍼소우 측정 간격(Szabo 2010)으로 불규칙하게 퍼뜨리는 밀도(dn 0..1)를 섞을 수 있다 */
const WTCSS=[-1,-.5716,-.1775,0,.181,.565,.9767];
function wtcUP(n,i,dn){const u=n>1?(i/(n-1))*2-1:0;if(!dn||n<3)return u;const x=(i/(n-1))*6,j=Math.min(5,x|0),f=x-j;const s=WTCSS[j]+(WTCSS[j+1]-WTCSS[j])*f;return u+(s-u)*dn;}
/* 엔벨로프. K = wtcEK(...)로 블록마다 만든 계수 */
class WEnv{constructor(){this.v=0;this.st=0;this.t=0;}
 on(rs){if(rs)this.v=0;this.st=1;this.t=0;}
 off(){if(this.st&&this.st<5)this.st=5;}
 tick(K){switch(this.st){
  case 1:this.v+=K.ai;if(this.v>=1){this.v=1;this.st=K.hn>0?2:3;this.t=0;}break;
  case 2:if(++this.t>=K.hn)this.st=3;break;
  case 3:this.v=K.s+(this.v-K.s)*K.dc;if(Math.abs(this.v-K.s)<1e-4)this.st=4;break;
  case 4:if(K.sk>0)this.v=K.sl+(this.v-K.sl)*K.sk;else this.v=K.s;break;
  case 5:this.v*=K.rc;if(this.v<2e-4){this.v=0;this.st=0;}break;}return this.v;}}
/* a, h, d, r 초, s 0–1. sl·st: 서스테인 뒤 기울기(Spire SLL·SLT) */
function wtcEK(K,a,h,d,s,r,sl,st){K=K||{};K.ai=1/Math.max(1,(a||0)*SR);K.hn=(h||0)*SR|0;K.dc=Math.exp(-6.9/Math.max(1,(d||.001)*SR));K.s=s??1;K.rc=Math.exp(-6.9/Math.max(1,(r||.001)*SR));
 K.sl=sl??K.s;K.sk=st>0?Math.exp(-4.6/Math.max(1,st*SR)):0;return K;}
/* LFO 하나(엔진 안쪽 두 번째 LFO용): st={ph}, 모양은 _dspva.js lfoS(0 사인 1 삼각 2 톱니 3 사각 4 S&H 5 S&G) */
function wtcLfo(st,hz,w){lfoAdv(st,hz);return lfoS(w,st);}
/* 모음 포먼트(Peterson·Barney 성인 남성 F1–F3): a e i o u */
const WTCVG=[1,.7,.45];const WTCV=[[730,1090,2440],[530,1840,2480],[270,2290,3010],[570,840,2410],[300,870,2240]];
/* ---- 필터 묶음 ----
   모드: 0 통과, 1 SVF 12dB(b: 0 LP → .5 BP → 1 HP), 2 SVF 24dB(같은 섞기), 3 노치, 4 피크(벨), 5 LP 6dB, 6 HP 6dB,
   7 래더 LP(b: 극 수 1–4), 8 래더 극 섞기(b: 0 LP4 → .5 BP4 → 1 HP4), 9 콤 +, 10 콤 -, 11 포먼트(b: 모음 a→u), 12 페이저(4단 올패스 + 되먹임),
   13 올패스 2단, 14 이중 노치, 15 다이오드 래더(18dB, 비대칭 포화), 16 LP 18dB, 17 스크림(포화가 루프 안에 있는 BP), 18 노치 24dB, 19 모프(b: LP→BP→HP→노치)
   r: 공진 0–1(1 근처에서 자기 발진), sat: 0이면 선형, 크면 상태 포화가 세짐 */
class WtcF{constructor(){this.a=new VSVF();this.b=new VSVF();this.c=new VSVF();this.z=new ZLad();this.p1=0;this.p2=0;this.cb=null;this.cw=0;this.ap=null;this.fb=0;this.F=[this.a,this.b,this.c];}
 svf(F,x,g,k,b){F.run(x,g,k);return b<=.5?F.lp+(F.bp-F.lp)*b*2:F.bp+(F.hp-F.bp)*(b-.5)*2;}
 comb(x,fc,r,sg){if(!this.cb)this.cb=new Float32Array(4096);const B=this.cb,D=Math.min(4094,Math.max(2,SR/fc));let rp=this.cw-D;if(rp<0)rp+=4096;const j=rp|0,f=rp-j;const d=B[j]+(B[(j+1)&4095]-B[j])*f;
  const y=x+sg*r*.97*d;B[this.cw]=th(y);this.cw=(this.cw+1)&4095;return y*(1-r*.45);}
 run(x,m,fc,r,b,sat){if(m===0)return x;fc=fc<15?15:fc>SR*.45?SR*.45:fc;r=r<0?0:r>1?1:r;
  if(sat>0)x=th(x*(1+sat))/(1+sat*.5);
  switch(m){
  case 1:{const g=gtan(fc);return this.svf(this.a,x,g,2-2*r,b);}
  case 2:{const g=gtan(fc);const y=this.svf(this.a,x,g,.765*(1-1.02*r)+.0005,b);return this.svf(this.b,y,g,1.848,b);}
  case 3:{const g=gtan(fc);this.a.run(x,g,2-1.9*r);return this.a.lp+this.a.hp;}
  case 4:{const g=gtan(fc);this.a.run(x,g,Math.max(.08,1.2-1.1*r));return x+this.a.bp*(1+r*3);}
  case 5:{const a=1-Math.exp(-2*Math.PI*fc*ISR);this.p1+=(x-this.p1)*a;return this.p1;}
  case 6:{const a=1-Math.exp(-2*Math.PI*fc*ISR);this.p1+=(x-this.p1)*a;return x-this.p1;}
  case 7:{const k=r*4.05;this.z.run(x,gtan(fc),k,sat>0?1+sat:0);const n=cl(b|0,1,4);return this.z.y[n-1]*(1+k*.45);}
  case 8:{const k=r*4.05;this.z.run(x,gtan(fc),k,sat>0?1+sat:0);const lp=this.z.y[3],bp=this.z.bp4(),hp=this.z.hp4();return (b<=.5?lp+(bp-lp)*b*2:bp+(hp-bp)*(b-.5)*2)*(1+k*.45);}
  case 9:return this.comb(x,fc,r,1);
  case 10:return this.comb(x,fc,r,-1);
  case 11:{const p=cl(b,0,1)*4,i=Math.min(3,p|0),u=p-i,sc=fc/1000;const k=.18-.14*r;let y=0;
   const F=this.F;for(let j=0;j<3;j++){const f=(WTCV[i][j]+(WTCV[i+1][j]-WTCV[i][j])*u)*sc;F[j].run(x,gtan(f),k);y+=F[j].bp*WTCVG[j];}return y*.9;}
  case 12:case 13:{if(!this.ap)this.ap=new Float64Array(8);const A=this.ap,ns=m===12?4:2;const t=Math.tan(Math.PI*fc*ISR),c=(t-1)/(t+1);let y=x+(m===12?this.fb*r*.9:0);
   for(let j=0;j<ns;j++){const o=c*y+A[j];A[j]=y-c*o;y=o;}this.fb=y;return m===12?(x+y)*.5:y;}
  case 14:{const g1=gtan(fc*.7),g2=gtan(fc*1.4);this.a.run(x,g1,2-1.8*r);const y=this.a.lp+this.a.hp;this.b.run(y,g2,2-1.8*r);return this.b.lp+this.b.hp;}
  case 15:{const k=r*3.4,g=gtan(fc),G=g/(1+g);let u=x-k*this.p2;u=u>0?th(u*1.3)/1.3:th(u*.9)/.9;const s=this.z.s;
   for(let j=0;j<3;j++){const v=(u-s[j])*G;const o=v+s[j];s[j]=o+v;u=j<2?th(o*1.1)/1.1:o;}this.p2=u;return u*(1+k*.25);}
  case 16:{const g=gtan(fc);this.a.run(x,g,2-2*r);const a=1-Math.exp(-2*Math.PI*fc*ISR);this.p1+=(this.a.lp-this.p1)*a;return this.p1;}
  case 17:{const g=gtan(fc);this.a.run(th((x+this.a.bp*r*1.6)*1.8),g,.5);return this.a.bp*1.3;}
  case 18:{const g=gtan(fc);this.a.run(x,g,2-1.9*r);const y=this.a.lp+this.a.hp;this.b.run(y,g,1.4);return this.b.lp+this.b.hp;}
  case 19:{const g=gtan(fc);this.a.run(x,g,2-2*r);const L=this.a.lp,B=this.a.bp,H=this.a.hp,N=L+H,p=cl(b,0,1)*3,i=p|0,u=p-i;
   return i===0?L+(B-L)*u:i===1?B+(H-B)*u:i===2?H+(N-H)*u:N;}
  }return x;}}
/* 블록마다: 표가 아직 없으면 만든다(처음 한 번만 비용) */
function wtcNeed(...ts){for(const t of ts)if(t!=null&&!WT[cl(t|0,0,17)])buildWT(cl(t|0,0,17));}
/* 피치 변화 없는 사인 */
const wtcS=ph=>sn(ph);
