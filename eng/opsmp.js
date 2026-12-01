/* ===================== 테이프 신스(OP-1풍)의 샘플러 두 가지: ops(synth sampler), opd(drum sampler) =====================
   기준: teenage engineering OP-1 사용 설명서(원판 guides/op-1/original: 5장 synthesizer mode, 6장 drum mode, 18.1 엔진 목록)
   ops "teenage sample player": start, loop in, loop out, end, (shift) reverse on/off, loop in·out 미세 조정, gain. 샘플 하나를 건반 전체에 옮겨 연주, 엔벨로프는 T2 ADSR
   opd "teenage percussion sample player": 키마다 파트(in, out 지점), note/pitch, 방향(shift), 재생 모드 PLAY TO END · LOOP · PLAY ONCE, 레벨(shift)
     같은 키를 다시 치면 앞 소리를 끊는다
   근사: 루프 경계 64표본 크로스페이드와 선형 보간(실기 방식 미공개), 실기 드럼 샘플러는 24건반·샘플 하나(12초)를 나눠 쓰지만
        여기서는 앱의 패드 16개와 패드별 샘플(불러온 파일)을 쓴다. 노브 하나에 방향과 재생 모드를 같이 둔다(mode 노브), 파트별 레벨은 없다 */
/* ---- synth sampler ---- */
function opsI(v,p,S){const R=S.reg||[];let r=null;for(const x of R)if(v.n>=x.lo&&v.n<=x.hi){r=x;break;}if(!r){let b=1e9;for(const x of R){const d=Math.abs((x.root??60)-v.n);if(d<b){b=d;r=x;}}}
 if(!r){v.dead=true;return;}const L=r.d.length;const a=Math.floor(cl(p.st??0,0,1)*L),b=Math.max(a+2,Math.min(L-1,Math.floor(cl(p.en??1,0,1)*L)));
 let li=Math.floor(cl(p.lst??.4,0,1)*L),lo=Math.floor(cl(p.lend??1,0,1)*L);if(li>lo)[li,lo]=[lo,li];li=cl(li,a,b);lo=cl(lo,a,b);
 const rev=p.rev>0;v.r=r;v.a=a;v.b=b;v.li=li;v.lo=lo;v.dir=rev?-1:1;v.pos=rev?b-1:a;v.lm=p.lm|0;v.lp=v.lm>0&&lo-li>64;v.X=Math.min(64,(lo-li)>>1);}
function opsRel(v){if(v.lm===2)v.lp=false;}
function opsRd(v,d,x){/* 루프 중이면 루프 끝 앞 X표본을 루프 시작 앞과 섞는다 */let i=x|0,f=x-i;const g=j=>{if(v.lp&&v.dir>0&&j>=v.lo)j-=v.lo-v.li;if(v.lp&&v.dir<0&&j<v.li)j+=v.lo-v.li;if(j<0||j>=d.length)return 0;let s=d[j];
  if(v.lp&&v.X>0){if(v.dir>0&&j>=v.lo-v.X&&j<v.lo&&j-(v.lo-v.li)>=0){const w=(j-(v.lo-v.X))/v.X;s=s*(1-w)+d[j-(v.lo-v.li)]*w;}}return s;};
 const a=g(i);return a+(g(i+1)-a)*f;}
function opsR(v,p,k,S){glide(v,p,k);const e=v.env.tick(k.ae);if(v.env.st===0){v.dead=true;return 0;}const r=v.r;
 const rate=Math.pow(2,(v.cn-(r.root??60)+(p.tune||0)+(r.tn||0)/100+S.bend)/12)*(r.sr||SR)*ISR;const s=opsRd(v,r.d,v.pos);v.pos+=rate*v.dir;
 if(v.dir>0){if(v.lp&&v.pos>=v.lo)v.pos-=v.lo-v.li;else if(v.pos>=v.b){v.dead=true;}}else{if(v.lp&&v.pos<v.li)v.pos+=v.lo-v.li;else if(v.pos<=v.a)v.dead=true;}
 return s*e*(r.g??1)*Math.pow(10,(p.gain||0)/20)*vel(v)*.8;}
Object.assign(ENG,{ops:[opsI,opsR,opsRel,null]});POLY.ops=16;
/* ---- drum sampler ---- */
function opdI(v,p,S){const R=S.reg||[];const pad=((v.n-36)%16+16)%16;let r=null;for(const x of R)if(x&&v.n>=x.lo&&v.n<=x.hi){r=x;break;}if(!r)r=R[pad];if(!r||!r.d||!r.d.length){v.dead=true;return;}
 v.pad=pad;for(const o of S.vs)if(o!==v&&o.pad===pad&&!o.dead)o.kill=o.kill||1;/* 같은 키는 하나만 */
 const L=r.d.length,x0=cl(p['d'+pad]??0,0,1),x1=cl(p['l'+pad]??1,0,1);let a=Math.floor(Math.min(x0,x1)*L),b=Math.floor(Math.max(x0,x1)*L);b=Math.min(b,L-1);if(b-a<2){a=0;b=L-1;}
 const md=p['n'+pad]|0;v.r=r;v.a=a;v.b=b;v.m=md%3;v.dir=md>=3?-1:1;v.pos=v.dir>0?a:b-1;v.rate=Math.pow(2,((p['t'+pad]||0)+(p.tune||0))/12)*(r.sr||SR)*ISR;}
function opdRel(v){if(v.m===0&&v.r){v.env.st=2;v.rel=false;}}/* PLAY TO END: 떼도 끝까지 */
function opdR(v,p,k,S){const e=v.env.tick(k.ae);if(v.env.st===0){v.dead=true;return 0;}const d=v.r.d;const i=v.pos|0,f=v.pos-i;const s=d[i]+((d[i+1]??d[i])-d[i])*f;
 v.pos+=v.rate*Math.pow(2,S.bend/12)*v.dir;
 if(v.dir>0&&v.pos>=v.b){if(v.m===1)v.pos=v.a+(v.pos-v.b);else{v.dead=true;}}else if(v.dir<0&&v.pos<=v.a){if(v.m===1)v.pos=v.b-1-(v.a-v.pos);else v.dead=true;}
 return s*e*(v.r.g??1)*vel(v)*.8;}
HOOK.opd={post(S,p,k,L,R,n){const g=Math.pow(10,(p.gain||0)/20),q=Math.pow(2,cl(p.bits??16,4,16)-1),cut=p.cut??18000;if(!S.opdF)S.opdF=[new SVF(),new SVF()];const F=S.opdF,G=gtan(cut),K=2-2*(p.res||0)*.98;
 for(let i=0;i<n;i++){let a=L[i]*g,b=R[i]*g;if(q<32767){a=Math.round(a*q)/q;b=Math.round(b*q)/q;}if(cut<17500){F[0].run(a,G,K);F[1].run(b,G,K);a=F[0].lp;b=F[1].lp;}L[i]=a;R[i]=b;}}};
Object.assign(ENG,{opd:[opdI,opdR,opdRel,null]});POLY.opd=16;
