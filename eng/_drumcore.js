/* ===================== 드럼 머신 공통 부품 =====================
   기계별 엔진(tr808, tr909, cr78, sdsv)이 같이 쓰는 회로 단위와 패드 처리.
   패드 16개는 36번 노트부터, 역할 순서(킥, 붐, 스네어, 림, 클랩, 닫힌 햇, 열린 햇, 라이드, 톰 셋, 벨, 클라베, 셰이커, 콩가, 잽)를 유지한다.
   기계에 없는 소리의 패드는 비워 둔다(소리를 지어내지 않는다). */
/* 2극 공진기(브리지드-T 등 "울리는" 회로의 소신호 근사): 입력 x, 주파수 f, 감쇠 t60(-60dB까지 초) */
class DKRes{constructor(){this.y1=0;this.y2=0;}reset(){this.y1=this.y2=0;}
 run(x,f,t60){const w=2*Math.PI*Math.min(f,SR*.45)*ISR,r=Math.exp(-6.9078/(Math.max(.001,t60)*SR));const y=x*Math.sin(w)+2*r*Math.cos(w)*this.y1-r*r*this.y2;this.y2=this.y1;this.y1=y;return y;}}
/* TPT 상태 변수 필터(저역·대역·고역 동시) */
class DKSvf{constructor(){this.a=0;this.b=0;this.lp=0;this.bp=0;this.hp=0;}
 run(x,f,q){const g=Math.tan(Math.PI*Math.min(f,SR*.45)*ISR),k=1/Math.max(.05,q);const v1=(this.a+g*(x-this.b))/(1+g*(g+k));const v2=this.b+g*v1;this.a=2*v1-this.a;this.b=2*v2-this.b;this.lp=v2;this.bp=v1;this.hp=x-k*v1-v2;return v2;}}
/* 1극 저역·고역 */
class DKOne{constructor(){this.z=0;this.x1=0;}lp(x,f){const a=1-Math.exp(-2*Math.PI*f*ISR);this.z+=(x-this.z)*a;return this.z;}hp(x,f){const a=Math.exp(-2*Math.PI*f*ISR);const y=a*(this.z+x-this.x1);this.x1=x;this.z=y;return y;}}
/* 핑크 잡음(Paul Kellet) */
class DKPink{constructor(){this.b=new Float64Array(7);}run(){const w=Math.random()*2-1,b=this.b;b[0]=.99886*b[0]+w*.0555179;b[1]=.99332*b[1]+w*.0750759;b[2]=.969*b[2]+w*.153852;b[3]=.8665*b[3]+w*.3104856;b[4]=.55*b[4]+w*.5329522;b[5]=-.7616*b[5]-w*.016898;const o=b[0]+b[1]+b[2]+b[3]+b[4]+b[5]+b[6]+w*.5362;b[6]=w*.115926;return o*.11;}}
/* 사각파 발진기 묶음(금속음) */
class DKSq{constructor(fs){this.f=fs;this.p=new Float64Array(fs.length).map(()=>Math.random());}
 run(m){let s=0;const n=this.f.length;for(let j=0;j<n;j++){this.p[j]+=this.f[j]*m*ISR;if(this.p[j]>=1)this.p[j]-=1;s+=this.p[j]<.5?1:-1;}return s/n;}}
const dkE=(ts,t60)=>Math.exp(-6.9078*ts/Math.max(1e-4,t60));/* 지수 감쇠, t60 초 */
const dkPan=(v,pn)=>{v.pl=Math.cos((pn+1)*Math.PI/4);v.pr=Math.sin((pn+1)*Math.PI/4);};
/* 기계 등록: K = {name, pads:[패드별 {id, init(v,p,S), run(v,p,S,ts) -> 표본, choke:'그룹'(선택), open:true(초크 대상)}], gain}
   패드가 null이면 그 노트는 소리가 없다 */
const DKITS={};
function dkRegister(e,K){DKITS[e]=K;
 const init=(v,p,S)=>{const pad=((v.n-36)%16+16)%16,P=K.pads[pad];if(!P){v.dead=true;return;}v.pad=pad;v.P=P;v.t=0;v.S=S;v.pk=0;
  v.acc=v.ac?1:0;v.g=1;dkPan(v,0);if(P.init)P.init(v,p,S);
  /* 초크: 같은 그룹의 '열린' 소리를 끊는다(예: 닫힌 햇이 열린 햇을) */
  if(P.choke){S.dkCh=S.dkCh||{};const o=S.dkCh[P.choke];if(o&&!o.dead&&o!==v&&o.P.open)o.kill=1;S.dkCh[P.choke]=v;}};
 const run=(v,p,k,S)=>{const ts=v.t++*ISR;let s=v.P.run(v,p,S,ts)*v.g*(K.gain||.5);
  v.pk=Math.max(Math.abs(s),v.pk*.9995);if(ts>.03&&v.pk<1e-4)v.dead=true;if(ts>10)v.dead=true;return s;};
 Object.assign(ENG,{[e]:[init,run,()=>{},null]});POLY[e]=24;}
