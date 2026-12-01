/* ===================== Akai S1000 (s1k) =====================
   기준: Akai S1000 사용 설명서의 프로그램·키그룹 구조, Sound On Sound / Audio Masterclass의 S2800·S3000 리뷰(S1000과 비교: "18dB/옥타브 고정 Q 필터가
   12dB/옥타브 공진 필터로 바뀌었다", 키그룹당 샘플 4개를 벨로시티 구역 4개로), 사양 목록("32옥타브(1센트 단위) 보간·데시메이션, 24비트 연산")
   - 16비트 샘플, 동시 발음 16
   - 피치: 고정 출력 표본율에서 위상 누산기로 읽고 보간한다. 올려 읽을 때는 데시메이션(보간 커널의 차단 주파수를 1/배율로 낮춤)
   - 키그룹: 건반 범위 + 벨로시티 구역(최대 4, sfz lovel/hivel). VEL XFADE를 켜면 이웃 구역 사이를 벨로시티로 크로스페이드
   - 재생 모드: AS SAMPLE(샘플의 루프 설정), LOOP IN RELEASE, LOOP UNTIL RELEASE, NO LOOPING, PLAY TO SAMPLE END(건반을 떼도 끝까지)
   - 루프 크로스페이드: 루프 끝 앞 구간을 루프 시작 앞 구간과 섞는다(실기는 샘플 편집, 여기서는 재생 때 계산)
   - 필터: 18dB/옥타브 저역 통과, 공진 없음(1극 + Q 1 2극 = 3차 버터워스). s3000 모드는 12dB/옥타브 공진형(비교용)
   - 엔벨로프 2개(ENV1 = 앰프 ADSR, ENV2 = 필터 ADSR), LFO 1개(삼각, 속도·깊이·지연, 모듈레이션 휠이 깊이를 더함), 벨로시티 → 음량·필터, 키 팔로
   근사: 보간 커널(8탭 해닝 창 싱크, 차단 6단계)은 공개 자료가 없어 정함. 내부 44.1kHz 대신 앱의 표본율로 계산. ENV·LFO 시간 눈금. 크로스페이드가 켜진 보이스는 실기에서 2보이스를 쓴다 */
const S1K_BD=[1,.8,.63,.5,.4,.32],S1K_PH=128;
const S1K_K=S1K_BD.map(c=>{const a=new Float32Array(S1K_PH*8);for(let ph=0;ph<S1K_PH;ph++){const fr=ph/S1K_PH;let s=0;for(let j=0;j<8;j++){const x=j-3-fr;const h=Math.abs(x)<1e-9?c:Math.sin(Math.PI*c*x)/(Math.PI*x);const w=.5+.5*Math.cos(Math.PI*x/4.5);a[ph*8+j]=h*w;s+=h*w;}for(let j=0;j<8;j++)a[ph*8+j]/=s;}return a;});
/* 키그룹·벨로시티 구역 고르기: [[구역, 이득]...] */
function s1kPick(R,n,vel,xf){const vv=vel*127;const C=R.filter(x=>n>=x.lo&&n<=x.hi);
 if(!C.length){let b=1e9,r=null;for(const x of R){const d=Math.abs(x.root-n);if(d<b){b=d;r=x;}}return r?[[r,1]]:[];}
 const lv=x=>x.lv||0,hv=x=>x.hv??127;const Z=C.filter(x=>vv>=lv(x)&&vv<=hv(x));
 if(!xf||C.length<2)return[[Z[0]||C[0],1]];
 const zs=C.slice().sort((a,b)=>lv(a)+hv(a)-lv(b)-hv(b)),c=zs.map(x=>(lv(x)+hv(x))/2);
 if(vv<=c[0])return[[zs[0],1]];if(vv>=c[c.length-1])return[[zs[zs.length-1],1]];
 for(let i=0;i<c.length-1;i++)if(vv>=c[i]&&vv<=c[i+1]){const w=(vv-c[i])/Math.max(1,c[i+1]-c[i]);return[[zs[i],Math.cos(w*Math.PI/2)],[zs[i+1],Math.sin(w*Math.PI/2)]];}
 return[[C[0],1]];}
function s1kZone(r,g,p,single){const L=r.d.length;const st=single?Math.floor(cl(p.st??0,0,1)*L):0,en=single?Math.max(st+2,Math.min(L-1,Math.floor(cl(p.en??1,0,1)*L))):L-1;
 let m=p.lm|0;const smpL=r.ls>=0&&r.le>r.ls+2;const useS=smpL&&(!single||m===0);
 if(m===0)m=(r.lm|0)&&smpL?1:3;/* AS SAMPLE: 샘플에 루프가 있으면 LOOP IN RELEASE */
 const ls=useS?r.ls:Math.floor(st+(en-st)*cl(p.lst??.5,0,.98)),le=useS?Math.min(r.le,en):en;
 const rev=p.rev>0;const z={d:r.d,sr:r.sr||SR,root:r.root??60,tn:(r.tn||0)/100,fix:r.fix,g:g*(r.g??1),st,en,ls,le,m,lp:!rev&&(m===1||m===2)&&le-ls>2,dir:rev?-1:1,pos:rev?en-1:st,done:0};
 z.X=z.lp?Math.min(Math.floor(cl(p.lxf||0,0,1)*.5*(le-ls)),ls):0;return z;}
function s1kTap(z,j){const d=z.d;if(z.lp&&j>=z.le)j-=z.le-z.ls;if(j<0||j>=d.length)return 0;let x=d[j];
 if(z.X>0&&z.lp&&j>=z.le-z.X&&j<z.le){const w=(j-(z.le-z.X))/z.X;x=x*(1-w)+d[j-(z.le-z.ls)]*w;}return x;}
function s1kI(v,p,S){const R=S.reg||[];const Z=R.length?s1kPick(R,v.n,v.vel,p.vxf>0):[];if(!Z.length){v.dead=true;return;}const single=R.length===1;
 v.z=Z.map(([r,g])=>s1kZone(r,g,p,single));v.e2=new Env();v.e2.on(true);v.f1=0;v.sv=new SVF();v.t=0;v.lph=0;}
function s1kRel(v){if(!v.z)return;v.e2.off();let te=false;for(const z of v.z){if(z.m===2)z.lp=false;if(z.m===4)te=true;}if(te){v.env.st=2;v.rel=false;}}
function s1kR(v,p,k,S){glide(v,p,k);const e=v.env.tick(k.ae);if(v.env.st===0){v.dead=true;return 0;}const e2=v.e2.tick(k.s1e2);v.t++;
 v.lph+=k.s1lr;if(v.lph>=1)v.lph-=1;const lfo=(1-4*Math.abs(v.lph-.5))*(k.s1ld>0?Math.min(1,v.t/k.s1ld):1);
 const pm=lfo*((p.vib||0)+S.mw*.5)*.5;let out=0,live=0;
 for(const z of v.z){if(z.done)continue;live++;const rate=(z.fix?1:Math.pow(2,(v.cn-z.root+(p.tune||0)+z.tn+S.bend+pm)/12))*z.sr*ISR;
  const K=S1K_K[rate<=1.1?0:rate<1.4?1:rate<1.8?2:rate<2.3?3:rate<2.9?4:5];const i=Math.floor(z.pos),o=(((z.pos-i)*S1K_PH)|0)*8;let y=0;
  for(let t=0;t<8;t++)y+=K[o+t]*s1kTap(z,i-3+t);out+=y*z.g;
  z.pos+=rate*z.dir;if(z.dir>0){if(z.lp&&z.pos>=z.le)z.pos-=z.le-z.ls;else if(z.pos>=z.en)z.done=1;}else if(z.pos<=z.st)z.done=1;}
 if(!live){v.dead=true;return 0;}
 /* 16비트 데이터 경로(bits 노브로 더 거칠게) */out=Math.round(out*k.s1q)/k.s1q;
 const fty=p.fty|0;let fc=(p.cut??18000)*Math.pow(2,(p.kt||0)*(v.cn-60)/12+(p.fe||0)*e2*7+(p.vc||0)*3*(v.vel-1)+(p.lcut||0)*lfo*2);
 if(fc<SR*.45&&(fc<17000||fty)){const g=gtan(fc);if(fty===0){const G=g/(1+g);const u=(out-v.f1)*G,y1=u+v.f1;v.f1=y1+u;v.sv.run(y1,g,1);out=v.sv.lp;}else{v.sv.run(out,g,2-2*(p.res||0)*.98);out=v.sv.lp;}}
 return out*e*(1-(p.vs??.5)*(1-v.vel))*.8;}
HOOK.s1k={prep(S,p,k){k.s1e2=ek(p.fa??.005,p.fd??.4,p.fs??.5,p.fr??.4,k.s1e2);k.s1lr=(p.lr??5)*ISR;k.s1ld=(p.ldl||0)*SR;k.s1q=Math.pow(2,cl(p.bits??16,4,16)-1);}};
Object.assign(ENG,{s1k:[s1kI,s1kR,s1kRel,null]});POLY.s1k=16;
