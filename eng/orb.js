/* ---------------- orbit (orb): capsule 오리지널, 실제 기기를 본뜨지 않음 ----------------
   누른 음 하나 = 태양을 도는 행성 하나. 행성이 정해진 자리(달)를 지날 때마다 종 같은 소리가 울린다.
   - 궤도 크기: 세기가 셀수록(정원처럼 화면에서는 태양에 가까이 누를수록) 작은 궤도. 반지름 r = 1.3 - 세기
   - 공전 주기: 케플러 제3법칙 T ∝ r^1.5. period 노브가 가운데 궤도(세기 0.65)의 주기(박자 1/4 – 8)
     lock을 켜면 주기를 16분음표 배수로 맞춘다(행성끼리 박자가 어긋나지 않음)
   - 타원(ellipse): 이심률 e. 행성은 근일점(맨 위, 울리는 선)에서 빠르고 멀리서 느리다(케플러 제2법칙).
     moons가 2 이상이면 한 바퀴에 여러 번 울리고, 타원이면 그 사이 간격이 고르지 않아 저절로 스윙이 생긴다
     위치는 평균 근점 이각 M = 2πt/T에서 케플러 방정식 E - e·sinE = M을 뉴턴법으로 풀어 참 근점 이각 θ를 얻는다
   - 울림: 2연산자 FM 종(metal = 변조 비율·세기), ring = 울림 길이. 왼쪽·오른쪽은 궤도 위치(sinθ)
   - 허밍(hum): 행성이 내는 사인 음. 듣는 사람이 아래에 있다고 보고 다가오면 올라가고 멀어지면 내려간다(도플러, doppler)
   행성 위치는 32표본마다 계산하므로 울림 시각 오차는 0.7ms 이하 */
const ORB_C=32;
function orbI(v,p){v.t=0;v.cc=0;v.cnt=-1;v.pg=[];v.hp=0;v.th=0;v.rs=(Math.random()*4294967295)|0;v.T=1;v.e=0;}
function orbKep(M,e){let E=e<.8?M:Math.PI;for(let i=0;i<6;i++){const f=E-e*Math.sin(E)-M;E-=f/(1-e*Math.cos(E));}return 2*Math.atan2(Math.sqrt(1+e)*Math.sin(E/2),Math.sqrt(1-e)*Math.cos(E/2));}
/* 주기(초): 화면과 같은 식(garden.js 쪽 orbT와 같게 유지) */
function orbPeriod(p,vel){const bpm=p.bpm||120,beat=60/bpm;const r=Math.max(.25,1.3-vel);let T=beat*Math.pow(2,-2+(p.per??.5)*5)*Math.pow(r/.65,1.5);if((p.lck??1)>.5){const q=beat/4;T=Math.max(q,Math.round(T/q)*q);}return T;}
function orbPing(v,p,f,amp,pan){if(v.pg.length>=6)v.pg.shift();const mt=p.mtl??.35;const ratio=1.4+Math.round(mt*6)*.5+(mt>.85?.07:0);const ring=.05*Math.pow(2,(p.rng??.5)*6);
 v.pg.push({c:Math.random(),m:Math.random(),f,fr:f*ratio,a:amp,ix:1+mt*7,d:Math.exp(-6.9/(ring*SR)),di:Math.exp(-6.9/(ring*.35*SR)),pl:Math.cos((pan+1)*Math.PI/4),pr:Math.sin((pan+1)*Math.PI/4)});}
function orbR(v,p,k,S){const env=tpA(v,k);if(env<0)return 0;
 if(v.cc--<=0){v.cc=ORB_C-1;const nt=tpN(v,p,k,S);v.f=mtof(nt);
  v.T=orbPeriod(p,v.vel);v.e=Math.min(.85,p.ecc??.2);const orbits=Math.floor(v.t/v.T),M=2*Math.PI*(v.t/v.T-orbits);const th=orbKep(M,v.e);v.th=th;
  const mo=Math.max(1,Math.min(4,Math.round(p.mon??1)));const idx=orbits*mo+Math.floor(((th+2*Math.PI)%(2*Math.PI))*mo/(2*Math.PI)+1e-9);
  /* 손을 떼면 더 울리지 않는다 */if(idx>v.cnt&&!v.rel){const kk=idx%mo;orbPing(v,p,v.f*(kk&&mo>2&&kk%2?2:1),(kk?.62:1)*tpVel(v),Math.sin(th));}v.cnt=Math.max(v.cnt,idx);
  /* 도플러: 아래에서 듣는다. 위아래 속도 성분 ∝ -sinθ·(가까울수록 빠름) */const sp=(1+v.e*Math.cos(th))/Math.sqrt(1-v.e*v.e);v.dop=1+(p.dop??.3)*.025*Math.sin(th)*sp;v.hg=(.75-.25*Math.cos(th));}
 let l=0,r=0;for(let i=v.pg.length-1;i>=0;i--){const q=v.pg[i];q.m+=q.fr*ISR;if(q.m>=1)q.m-=1;q.c+=q.f*ISR;if(q.c>=1)q.c-=1;const s=Math.sin(2*Math.PI*(q.c+q.ix*.16*Math.sin(2*Math.PI*q.m)))*q.a;q.a*=q.d;q.ix*=q.di;l+=s*q.pl;r+=s*q.pr;if(q.a<1e-5)v.pg.splice(i,1);}
 const hum=p.hum??.15;let hm=0;if(hum>0){v.hp+=v.f*v.dop*ISR;if(v.hp>=1)v.hp-=1;hm=Math.sin(2*Math.PI*v.hp)*hum*.35*v.hg*env;}
 v.t+=ISR;const g=.8;v.sd=(l-r)*.5*g;let out=((l+r)*.5+hm)*g;
 if(v.rel&&!v.pg.length&&env<.02)v.dead=true;return out;}
Object.assign(ENG,{orb:[orbI,orbR]});POLY.orb=8;
