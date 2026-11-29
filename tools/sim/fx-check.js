/* 이펙트 DSP 오프라인 검사
   node tools/sim/fx-check.js [모드...]
   wk.js와 eng/*.js를 빌드 순서대로 붙여 FXM[모드]를 직접 돌린다.
   검사 항목: NaN·무한대·폭주, 극단 파라미터 안정성, 기본값 게인(+6 dB 넘는 점프 금지), 섞기 0 원음,
   리버브 RT60, 딜레이 시간, 모듈레이션 속도, 컴프레서 정적 곡선, 리미터 천장, 오버샘플러 응답·앨리어싱.
   수치 검사일 뿐이고 음질 판단은 귀로 한다. */
const fs=require('fs'),path=require('path');
global.sampleRate=+(process.env.SR||48000);global.currentTime=0;
global.AudioWorkletProcessor=class{constructor(){this.port={postMessage(){},onmessage:null};}};
const PR={};global.registerProcessor=(n,c)=>PR[n]=c;
{const R=path.join(__dirname,'../..');const fl=fs.readdirSync(path.join(R,'eng')).filter(f=>f.endsWith('.js')&&!f.endsWith('.defs.js')).sort().map(f=>path.join(R,'eng',f));
 const src=[path.join(R,'wk.js'),...fl].map(f=>fs.readFileSync(f,'utf8')).join('\n')+'\n;globalThis.FXM=FXM;globalThis.FZ={FzOS4,FzDio,FzBQ,FzTS};';
 new Function('sampleRate','currentTime','AudioWorkletProcessor','registerProcessor',src.replace(/\bcurrentTime\b/g,'globalThis.currentTime'))(sampleRate,0,global.AudioWorkletProcessor,global.registerProcessor);}
const SR=sampleRate,FXM=globalThis.FXM;
const only=process.argv.slice(2);
let FAIL=[],NOTE=[];
const db=x=>20*Math.log10(Math.max(1e-12,x));
const rms=(a,s=0,e=a.length)=>{let q=0;for(let i=s;i<e;i++)q+=a[i]*a[i];return Math.sqrt(q/Math.max(1,e-s));};
const peak=(a,s=0,e=a.length)=>{let m=0;for(let i=s;i<e;i++)m=Math.max(m,Math.abs(a[i]));return m;};
function mk(mode,p){const C=FXM[mode];if(!C)throw new Error('no mode '+mode);const d=new C();d.msgs=[];d.port={postMessage:m=>d.msgs.push(m)};d.pc=0;if(p)Object.assign(d.p,p);return d;}
/* 128 샘플 블록으로 처리. inR 없으면 모노 */
function proc(d,inL,inR,set){const n=inL.length,L=new Float32Array(n),R=new Float32Array(n),B=128;inR=inR||inL;let bad=false;
 for(let o=0;o<n;o+=B){const m=Math.min(B,n-o);const l=new Float32Array(m),r=new Float32Array(m);if(set)set(o,d);d.run(inL.subarray(o,o+m),inR.subarray(o,o+m),l,r,m);L.set(l,o);R.set(r,o);}
 for(let i=0;i<n;i++)if(!isFinite(L[i])||!isFinite(R[i])){bad=true;break;}return{L,R,bad};}
const sine=(f,a,sec)=>{const n=Math.round(sec*SR),x=new Float32Array(n);for(let i=0;i<n;i++)x[i]=a*Math.sin(2*Math.PI*f*i/SR);return x;};
const noise=(a,sec,seed)=>{let s=seed||12345;const n=Math.round(sec*SR),x=new Float32Array(n);for(let i=0;i<n;i++){s=(s*1103515245+12345)>>>0;x[i]=a*((s/4294967296)*2-1)*1.732;}return x;};
const imp=(sec,a)=>{const x=new Float32Array(Math.round(sec*SR));x[0]=a||1;return x;};
/* 음악 비슷한 시험 신호: 톱니 화음 + 타악 잡음 */
function music(sec,a){const n=Math.round(sec*SR),x=new Float32Array(n);let s=7;for(let i=0;i<n;i++){const t=i/SR;let v=0;for(const f of[110,164.8,220,277.2])v+=((t*f)%1)*2-1;v*=.18;const bt=t%.5;s=(s*1103515245+12345)>>>0;v+=((s/4294967296)*2-1)*Math.exp(-bt*30)*.6;x[i]=v*a;}return x;}
function ok(c,msg){if(!c)FAIL.push(msg);return c;}
function note(s){NOTE.push(s);console.log('  '+s);}
/* 공통: 안정성(기본·극단), 게인 */
function common(name,mode,base,ext,opt){opt=opt||{};const r=proc(mk(mode,base),music(3,.25));const inR=rms(music(3,.25));
 ok(!r.bad,name+' NaN');const o=rms(r.L,SR,3*SR),g=db(o)-db(inR);const pk=peak(r.L);
 note(name+': 기본 게인 '+g.toFixed(1)+' dB, 최대 '+pk.toFixed(2));ok(g<(opt.gmax??6)&&g>(opt.gmin??-24),name+' 게인 '+g.toFixed(1));
 /* 극단값 조합 */
 const keys=Object.keys(ext);let worst=0,badx=null;
 for(let t=0;t<(opt.nx||12);t++){const p=Object.assign({},base);keys.forEach((k,j)=>{const[a,b]=ext[k];p[k]=((t>>(j%4))&1)^(j>3&&t%3===0)?b:a;});if(t===0)keys.forEach(k=>p[k]=ext[k][1]);if(t===1)keys.forEach(k=>p[k]=ext[k][0]);
  const x=t%2?noise(.5,2,t+3):music(2,.7);const q=proc(mk(mode,p),x);const pk2=Math.max(peak(q.L),peak(q.R));if(q.bad||pk2>(opt.pmax||16)){badx=JSON.stringify(p);}worst=Math.max(worst,pk2);}
 ok(!badx,name+' 극단값 불안정 '+badx);note(name+': 극단값 최대 '+worst.toFixed(2));
 /* 꼬리 무음 뒤 디노멀·잔류 */
 const t2=new Float32Array(SR*4);t2.set(music(.5,.5));const q=proc(mk(mode,base),t2);const tail=Math.max(peak(q.L,SR*3.9),peak(q.R,SR*3.9));if(!opt.tail)ok(!q.bad&&tail<(opt.tailmax||.05),name+' 꼬리 '+tail);}
/* 리버브 RT60: 500 Hz~2 kHz 대역 임펄스 응답의 쉬로더 적분, -5~-25 dB 기울기(T20) */
function rt60(d,sec){const x=imp(sec,1);const r=proc(d,x);const y=new Float64Array(r.L.length);const h=new FZ.FzBQ().set('bp',1000,.7),h2=new FZ.FzBQ().set('bp',1000,.7);for(let i=0;i<y.length;i++)y[i]=h2.run(h.run((r.L[i]+r.R[i])*.5));
 const e=new Float64Array(y.length);let s=0;for(let i=y.length-1;i>=0;i--){s+=y[i]*y[i];e[i]=s;}const e0=e[0];let a=-1,b=-1;for(let i=0;i<y.length;i++){const v=10*Math.log10(e[i]/e0);if(a<0&&v<-5)a=i;if(b<0&&v<-25){b=i;break;}}
 if(a<0||b<0)return Infinity;return(b-a)/SR*3;}
/* 처음 임계값을 넘는 지점 */
function first(a,th){for(let i=0;i<a.length;i++)if(Math.abs(a[i])>th)return i;return -1;}
/* 영교차 기반 순간 주기 열의 자기상관으로 변조 속도 추정 */
/* 자기상관에서 주기 고르기: 최대값의 85% 이상인 첫 국소 최대 (배수 주기를 잘못 고르지 않게) */
function pickLag(ser,L0,L1){const n=ser.length;let m=0;for(const v of ser)m+=v;m/=n;const x=ser.map(v=>v-m);const C=[];let best=0;
 for(let l=0;l<=L1+1;l++){let c=0;for(let j=0;j+l<n;j++)c+=x[j]*x[j+l];C[l]=c/(n-l);if(l>=L0&&l<=L1&&C[l]>best)best=C[l];}
 for(let l=Math.max(1,L0);l<=L1;l++)if(C[l]>=best*.85&&C[l]>=C[l-1]&&C[l]>=C[l+1]){/* 포물선 보간 */const a=C[l-1],b=C[l],c=C[l+1],d=(a-c)/(2*(a-2*b+c)||1);return l+(isFinite(d)?d:0);}return 0;}
/* 영교차 기반 순간 주기 열의 자기상관으로 변조 속도 추정 */
function modRate(y,lo,hi){const z=[];for(let i=1;i<y.length;i++)if(y[i-1]<=0&&y[i]>0){const f=y[i-1]/(y[i-1]-y[i]);z.push(i-1+f);}
 const fr=Math.round(SR/400);const n=Math.floor(y.length/fr);const ser=new Float64Array(n);let k=0;for(let j=0;j<n;j++){const t=(j+.5)*fr;while(k<z.length-2&&z[k+1]<t)k++;ser[j]=z[k+1]-z[k];}
 const l=pickLag(ser,Math.floor(400/hi),Math.min(n/2|0,Math.ceil(400/lo)));return l?400/l:0;}
/* 레벨 엔벨로프 주기(AM)로 속도 추정 */
function amRate(y,lo,hi){const fr=Math.round(SR/400),n=Math.floor(y.length/fr),e=new Float64Array(n);for(let j=0;j<n;j++)e[j]=rms(y,j*fr,(j+1)*fr);
 const l=pickLag(e,Math.floor(400/hi),Math.min(n/2|0,Math.ceil(400/lo)));return l?400/l:0;}
const want=m=>!only.length||only.includes(m);
/* ===== 검사 목록 ===== */
const T={};
T.os=()=>{console.log('[오버샘플러]');const O=new FZ.FzOS4();const f=[100,1000,10000,18000,20000];const res=[];
 for(const fq of f){const x=sine(fq,.5,.5);let mx=0;for(let i=0;i<x.length;i++){const u=O.up(x[i]);const y=O.dn(u[0],u[1],u[2],u[3]);if(i>SR*.2)mx=Math.max(mx,Math.abs(y));}res.push(fq+'Hz '+db(mx/.5).toFixed(2)+'dB');if(fq<=18000)ok(Math.abs(db(mx/.5))<.2,'os 통과대역 '+fq);}
 note('통과대역 '+res.join(', '));
 /* 15 kHz 사인을 강하게 자르면 45 kHz 고조파가 3 kHz로 접힌다. 4배에서는 걸러져야 한다 */
 const a=(fq,os)=>{const n=SR,x=sine(fq,.9,1),y=new Float64Array(n);const O2=new FZ.FzOS4();for(let i=0;i<n;i++){if(os){const u=O2.up(x[i]);y[i]=O2.dn(Math.tanh(u[0]*8),Math.tanh(u[1]*8),Math.tanh(u[2]*8),Math.tanh(u[3]*8));}else y[i]=Math.tanh(x[i]*8);}
  let re=0,im=0;const f2=3000;for(let i=SR/2;i<n;i++){re+=y[i]*Math.cos(2*Math.PI*f2*i/SR);im+=y[i]*Math.sin(2*Math.PI*f2*i/SR);}let r1=0,i1=0;for(let i=SR/2;i<n;i++){r1+=y[i]*Math.cos(2*Math.PI*fq*i/SR);i1+=y[i]*Math.sin(2*Math.PI*fq*i/SR);}return db(Math.hypot(re,im)/Math.hypot(r1,i1));};
 const n1=a(15000,0),n4=a(15000,1);note('15 kHz tanh(8x) 접힘(3 kHz) 1배 '+n1.toFixed(1)+' dB, 4배 '+n4.toFixed(1)+' dB');ok(n4<n1-18,'os 앨리어싱 감소 부족');};
T.dio=()=>{console.log('[다이오드 ODE]');const D=new FZ.FzDio('si',1e3,10e-9,1/1e3);let mx=0,bad=false;for(let i=0;i<SR*4*.1;i++){const v=D.run(5*Math.sin(2*Math.PI*100*i/(SR*4)));if(!isFinite(v))bad=true;mx=Math.max(mx,Math.abs(v));}
 note('1N914 분로 클리퍼 5 V 입력 최대 '+mx.toFixed(3)+' V');ok(!bad&&mx>.5&&mx<.9,'다이오드 클리핑 전압 '+mx);};
T.verb=()=>{console.log('[verb: FDN 홀 / Dattorro 플레이트]');
 for(const alg of[0,1]){const nm=alg?'plate':'hall';common(nm,'verb',{alg,size:.6,decay:2.5,damp:.35,mod:.3,er:.3},{size:[0,1],decay:[.1,60],damp:[0,.95],mod:[0,1],er:[0,1],diff:[0,1],shim:[0,1],lo:[.2,2],freeze:[0,1]},{tail:1,pmax:12});
  for(const dc of[1,2.5,6]){const t=rt60(mk('verb',{alg,size:.6,decay:dc,damp:0,mod:0,er:0,pre:0}),Math.min(14,dc*2.2+1));note(nm+' decay '+dc+' s -> RT60(1 kHz) '+t.toFixed(2)+' s');ok(Math.abs(t/dc-1)<.3,nm+' RT60 '+dc+' -> '+t.toFixed(2));}
  const ff=proc(mk('verb',{alg,freeze:1,decay:2}),new Float32Array(SR));ok(!ff.bad,nm+' freeze');}
 const t1=rt60(mk('verb',{alg:0,decay:3,damp:.8,mod:0,er:0,pre:0}),8);note('hall decay 3, damp .8 -> RT60(1 kHz) '+t1.toFixed(2)+' (고역 감쇠로 짧아짐)');
 /* 시머: 피치 시프트 되먹임이 폭주하지 않는지 */const s=proc(mk('verb',{alg:0,shim:1,decay:20}),music(6,.5));note('shimmer 최대 '+peak(s.L).toFixed(2));ok(!s.bad&&peak(s.L)<8,'shimmer 폭주');};
T.spring=()=>{console.log('[spring]');common('spring','spring',{decay:2,tone:.5,drip:.5},{decay:[.5,5],tone:[0,1],drip:[0,1],dwell:[0,1]},{tail:1});
 for(const dc of[1,2,4]){const t=rt60(mk('spring',{decay:dc,tone:.5,drip:.5}),dc*2.5+1);note('spring decay '+dc+' -> RT60 '+t.toFixed(2));ok(Math.abs(t/dc-1)<.35,'spring RT60 '+dc+' '+t);}
 /* 처프: 임펄스 첫 도착 뒤 고역이 늦게 오는지(분산) */const r=proc(mk('spring',{decay:2,tone:0}),imp(.07));const lo=new FZ.FzBQ().set('bp',500,2),hi=new FZ.FzBQ().set('bp',2500,2);let pl=0,ph=0,il=0,ih=0;for(let i=0;i<r.L.length;i++){const a=Math.abs(lo.run(r.L[i])),b=Math.abs(hi.run(r.L[i]));if(a>pl){pl=a;il=i;}if(b>ph){ph=b;ih=i;}}
 note('spring 첫 도착 500 Hz '+(il/SR*1000).toFixed(1)+' ms, 2.5 kHz '+(ih/SR*1000).toFixed(1)+' ms');ok(ih>il,'spring 분산 방향');};
/* 딜레이: 첫 메아리 시간과 되먹임 비 */
function echoAt(mode,p,sec){const r=proc(mk(mode,p),imp(sec,1));const y=r.L;const pk=peak(y);const i0=first(y,pk*.5);let j=i0,m=0;for(let k=i0;k<Math.min(y.length,i0+400);k++)if(Math.abs(y[k])>m){m=Math.abs(y[k]);j=k;}return{t:j/SR,a:m,y,R:r.R};}
T.dly=()=>{console.log('[딜레이]');
 common('sdly','sdly',{tl:.3,tr:.4,fb:.35,xfb:.2,lc:150,hc:8000},{tl:[.001,6],tr:[.001,6],fb:[0,.9],xfb:[0,.9],lc:[20,2000],hc:[1000,18000],pp:[0,1]},{tail:1,gmin:-30});
 for(const t of[.01,.25,1.2]){const e=echoAt('sdly',{tl:t,tr:t,fb:0,lc:20,hc:20000},t+.2);note('sdly '+(t*1000)+' ms -> '+(e.t*1000).toFixed(2)+' ms');ok(Math.abs(e.t-t)*SR<1.5,'sdly 시간 '+t);}
 {const r=proc(mk('sdly',{tl:.1,tr:.1,fb:.5,lc:20,hc:20000}),imp(.35));const a1=peak(r.L,.1*SR-3,.1*SR+3),a2=peak(r.L,.2*SR-3,.2*SR+3);note('sdly fb .5 두번째/첫번째 '+(a2/a1).toFixed(3));ok(Math.abs(a2/a1-.5)<.02,'sdly 되먹임 비');}
 {const r=proc(mk('sdly',{tl:.1,tr:.1,fb:.6,pp:1,lc:20,hc:20000}),imp(.35));const l1=peak(r.L,.1*SR-3,.1*SR+3),r1=peak(r.R,.1*SR-3,.1*SR+3),r2=peak(r.R,.2*SR-3,.2*SR+3);note('ping-pong 100ms L '+l1.toFixed(2)+' R '+r1.toFixed(2)+', 200ms R '+r2.toFixed(2));ok(l1>.4&&r1<.01&&r2>.2,'핑퐁');}
 /* 템포 동기: 120bpm 1/8 점음표 = 0.375 s (화면 쪽 syncT 계산 결과를 초로 받는다) */
 common('tape','tape',{t:.4,fb:.45,wow:.3,flut:.3,sat:.3,lp:3500},{t:[.03,2],fb:[0,1],wow:[0,1],flut:[0,1],sat:[0,1],lp:[500,12000],heads:[0,4]},{tail:1,pmax:6});
 for(const t of[.05,.4,1.5]){const e=echoAt('tape',{t,fb:0,wow:0,flut:0,sat:0,lp:12000},t+.3);note('tape '+(t*1000)+' ms -> '+(e.t*1000).toFixed(2)+' ms');ok(Math.abs(e.t/t-1)<.01,'tape 시간 '+t);}
 {const e=echoAt('tape',{t:.2,fb:0,wow:0,flut:0,sat:0,lp:12000,heads:4},.8);const y=e.y;const at=k=>{let m=0;for(let q=Math.round(k*.2*SR)-50;q<Math.round(k*.2*SR)+300;q++)m=Math.max(m,Math.abs(y[q]));return m;};note('tape 헤드 1+2+3: '+[1,2,3].map(k=>at(k).toFixed(2)).join(', '));ok(at(1)>.1&&at(2)>.1&&at(3)>.1,'tape 헤드');}
 /* 와우: 1 kHz 사인의 주파수 흔들림 속도 */{const r=proc(mk('tape',{t:.1,fb:0,wow:1,flut:0,sat:0,lp:12000}),sine(1000,.3,8));const rr=modRate(r.L.subarray(SR),.3,3);note('tape 와우 속도 '+rr.toFixed(2)+' Hz (설정 0.55 Hz 사인 80% + 0.9 Hz 무작위)');ok(rr>.3&&rr<1.2,'tape 와우 '+rr);}
 {const r=proc(mk('tape',{t:.2,fb:1,sat:1}),music(4,.8));note('tape 자기 발진(fb 1, sat 1) 최대 '+peak(r.L).toFixed(2));ok(!r.bad&&peak(r.L)<3,'tape 폭주');}
 common('bbd','bbd',{t:.3,fb:.4,tone:2200,mod:.15},{t:[.02,1.2],fb:[0,1],tone:[500,6000],mod:[0,1]},{tail:1,pmax:6});
 for(const t of[.04,.3,.8]){const e=echoAt('bbd',{t,fb:0,mod:0,tone:6000},t+.2);note('bbd '+(t*1000)+' ms -> '+(e.t*1000).toFixed(2)+' ms');ok(Math.abs(e.t/t-1)<.02,'bbd 시간 '+t);}
 /* BBD 대역: 지연이 길면 클록이 낮아져 어두워진다 */{const bw=t=>{const r=proc(mk('bbd',{t,fb:0,mod:0,tone:12000,bw:12000}),noise(.2,1.5));const h=new FZ.FzBQ().set('hp',4000,.7);let e=0,a=0;for(let i=SR;i<r.L.length;i++){const v=h.run(r.L[i]);e+=v*v;a+=r.L[i]*r.L[i];}return 10*Math.log10(e/a);};const b1=bw(.05),b2=bw(.8);note('bbd 4 kHz 위 비율 50 ms '+b1.toFixed(1)+' dB, 800 ms '+b2.toFixed(1)+' dB');ok(b2<b1-10,'bbd 클록 대역');}
 common('taps','taps',{n:4,b:.25,pat:0,fb:.3,spread:.8,cut:6000},{n:[1,8],b:[.02,1.5],pat:[0,5],fb:[0,.9],spread:[0,1],cut:[300,16000]},{tail:1});
 {const e=echoAt('taps',{n:1,b:.25,fb:0,cut:20000},.5);note('taps 250 ms -> '+(e.t*1000).toFixed(2)+' ms');ok(Math.abs(e.t-.25)*SR<3,'taps 시간');}};
/* 모듈레이션: 변조 속도(영교차 주파수 흔들림 또는 레벨 흔들림의 주기) */
T.mod=()=>{console.log('[모듈레이션]');
 const ext={rate:[.05,10],depth:[.2,10],fb:[-.9,.9],voices:[1,6],base:[1,40],bbd:[0,1],ens:[0,1]};
 common('chorus','chor',{voices:2,base:12,depth:3,rate:.6,bbd:1},ext);common('ensemble','chor',{voices:3,base:14,depth:2.5,rate:.4,bbd:1,ens:1},ext);common('juno','chor',{juno:1,dry:1},{juno:[1,3]});
 for(const[nm,p,want]of[['chorus 0.6 Hz',{voices:1,base:12,depth:3,rate:.6,bbd:1},.6],['chorus 3 Hz clean',{voices:1,base:8,depth:2,rate:3,bbd:0},3],['juno I',{juno:1},.513],['juno II',{juno:2},.863]]){
  const r=proc(mk('chor',p),sine(800,.3,6));const rr=modRate(r.L.subarray(SR),want/3,want*3);note(nm+' 변조 '+rr.toFixed(3)+' Hz (목표 '+want+')');ok(Math.abs(rr/want-1)<.08,nm+' 속도 '+rr);}
 {const r=proc(mk('chor',{juno:3}),sine(800,.3,3));const rr=modRate(r.L.subarray(SR),4,20);note('juno I+II 변조 '+rr.toFixed(2)+' Hz (목표 9.75)');ok(Math.abs(rr/9.75-1)<.1,'juno I+II');}
 common('flanger','flng',{rate:.25,depth:1.8,fb:.6,time:2.5},{rate:[.02,6],depth:[.1,5],fb:[-.95,.95],time:[.5,10],tz:[0,1],bbd:[0,1],dry:[0,1]});
 /* 플랜저 노치: 흰 잡음을 고정 지연(rate 0)으로 통과시켜 1/(2d) 위치가 파이는지 */
 {const d=1;const r=proc(mk('flng',{rate:0,depth:0,fb:0,time:d,dry:1}),noise(.3,2));const q=(f)=>{const b=new FZ.FzBQ().set('bp',f,8);let e=0;for(let i=SR/2;i<r.L.length;i++){const v=b.run(r.L[i]);e+=v*v;}return e;};const notch=q(500/d),pk=q(1000/d);note('flanger 1 ms 노치 500 Hz / 봉우리 1 kHz 차 '+(10*Math.log10(pk/notch)).toFixed(1)+' dB');ok(pk/notch>10,'flanger 노치');}
 {const r=proc(mk('flng',{rate:.5,depth:2,fb:0,tz:1}),sine(800,.3,5));const rr=amRate(r.L.subarray(SR),.2,2);note('flanger tz 쓸기(레벨) '+rr.toFixed(2)+' Hz (설정 0.5, 영점 통과 시 한 주기에 두 번 상쇄 가능)');ok(rr>.4&&rr<1.1,'tz 속도');
  /* 통과 영점: 지연 차가 0일 때 원음과 같으므로 레벨이 원음과 같은 순간이 있어야 한다 */let mx=0;for(let i=SR;i<r.L.length;i++)mx=Math.max(mx,Math.abs(r.L[i]));note('tz 최대 레벨 '+mx.toFixed(3)+' (원음 0.3)');ok(mx>.28,'tz 영점');}
 const pex={rate:[.02,10],depth:[0,1],fb:[0,1],center:[100,3000],stages:[2,12],type:[0,3]};
 for(const ty of[0,1,2,3])common('phaser t'+ty,'phas',{stages:4,rate:.5,depth:.7,center:400,fb:.4,type:ty},pex);
 for(const[ty,rt]of[[0,.5],[1,1.2],[3,2]]){const r=proc(mk('phas',{type:ty,rate:rt,depth:.8,stages:4}),sine(500,.3,8));const rr=amRate(r.L.subarray(SR),rt/1.8,rt*1.8);note('phaser type '+ty+' 쓸기 '+rr.toFixed(2)+' Hz (목표 '+rt+')');ok(Math.abs(rr/rt-1)<.12,'phaser 속도 '+ty);}
 {const r=proc(mk('phas',{type:0,rate:.5,depth:0,center:1000,stages:4}),noise(.3,2));const q=(f)=>{const b=new FZ.FzBQ().set('bp',f,6);let e=0;for(let i=SR/2;i<r.L.length;i++){const v=b.run(r.L[i]);e+=v*v;}return e;};note('phaser 4단 고정 1 kHz: 노치 414 Hz가 봉우리 1 kHz보다 '+(10*Math.log10(q(1000)/q(414))).toFixed(1)+' dB 낮음 (이론상 각 단 45도)');ok(q(414)<q(1000)*.1,'phaser 노치');}
 common('scanner','vib',{type:5,rate:6.9},{type:[0,5],rate:[4,9]});
 {const r=proc(mk('vib',{type:2,rate:6.9}),sine(1000,.3,3));const rr=modRate(r.L.subarray(SR/2),3,15);note('scanner V3 '+rr.toFixed(2)+' Hz (목표 6.9)');ok(Math.abs(rr/6.9-1)<.08,'scanner 속도');}
 common('rotary','rot',{speed:1,drive:.2},{speed:[0,2],drive:[0,1]});
 {const r=proc(mk('rot',{speed:1,drive:0}),sine(3000,.3,6));const rr=amRate(r.L.subarray(3*SR),3,12);note('rotary 혼 fast 레벨 흔들림 '+rr.toFixed(2)+' Hz (목표 6.7)');ok(Math.abs(rr/6.7-1)<.1,'rotary 혼 속도');
  const d=mk('rot',{speed:0,drive:0});const x=sine(200,.3,8);const y=proc(d,x,null,(o,dd)=>{if(o===SR*2)dd.p.speed=1;}).L;const r1=amRate(y.subarray(2*SR,3*SR),2,10),r2=amRate(y.subarray(6*SR),2,10);note('rotary 드럼 가속: 전환 1초 뒤 '+r1.toFixed(2)+' Hz, 4초 뒤 '+r2.toFixed(2)+' Hz (목표 5.7)');ok(r2>5&&r1<r2,'rotary 드럼 가속');}
 common('trem','trem',{rate:5,depth:.5},{rate:[.1,20],depth:[0,1],shape:[0,2],stereo:[0,1],opto:[0,1]},{gmin:-12});
 {const r=proc(mk('trem',{rate:4.5,depth:1,shape:0}),sine(500,.3,4));const rr=amRate(r.L,1,15);note('trem '+rr.toFixed(2)+' Hz (목표 4.5)');ok(Math.abs(rr/4.5-1)<.05,'trem 속도');}};
/* 다이내믹스: 정적 곡선, 공격 시간, 리미터 천장, 멀티밴드 평탄도, 디에서 */
T.dyn=()=>{console.log('[다이내믹스]');
 const cex={model:[0,7],th:[-60,0],ratio:[1,20],atk:[.1,200],rel:[10,2000],mk:[0,24],schp:[0,300]};
 for(let m=0;m<8;m++)common('comp m'+m,'cmp',{model:m,th:-20,ratio:4,atk:5,rel:120,mk:0},cex,{gmin:-20});
 const NM=['platinum digital','studio vca','studio fet','classic vca','vintage vca','vintage fet','vintage opto','ota'];
 for(const m of[0,1,2,6]){const rmsD=[1,4,6].includes(m);const W=[3,6,2,4,8,1,12,10][m];const rows=[];let worst=0;
  for(const lin of[-40,-30,-24,-16,-10,-4,0]){const a=Math.pow(10,lin/20);const d=mk('cmp',{model:m,th:-20,ratio:4,atk:1,rel:40,mk:0});const r=proc(d,sine(1000,a,m===6?6:1.5));const out=db(peak(r.L,r.L.length-SR*.2));
   const lv=rmsD?lin-3.01:lin;const over=(x=>{const q=x-(-20);if(2*q<-W)return 0;if(2*Math.abs(q)<=W){const z=q+W/2;return z*z/(2*W);}return q;})(lv);const exp=lin-over*(1-1/4);rows.push(lin+'>'+out.toFixed(1));
   const e=Math.abs(out-exp);worst=Math.max(worst,e);}
  note(NM[m]+' 정적 곡선(th -20, 4:1) 입력>출력 dB: '+rows.join(' ')+' / 이론과 최대 차 '+worst.toFixed(2)+' dB');ok(worst<(m===6||m===2?1.2:.6),NM[m]+' 곡선 오차 '+worst);}
 /* GR 보고 */{const d=mk('cmp',{model:0,th:-20,ratio:4,atk:1,rel:40});proc(d,sine(1000,1,1));const g=d.msgs.filter(q=>q.t==='gr').pop();note('GR 보고 '+(g&&g.v.toFixed(1))+' dB (이론 -15)');ok(g&&Math.abs(g.v+15)<1,'GR 보고');}
 /* 공격: -40 dB에서 -4 dB로 계단, GR이 63%에 이르는 시간 */
 for(const at of[1,10,50]){const d=mk('cmp',{model:0,th:-30,ratio:10,atk:at,rel:200,knee:0});const x=new Float32Array(SR);for(let i=0;i<SR;i++)x[i]=(i<SR/2?.01:.63)*Math.sin(2*Math.PI*1000*i/SR);
  const r=proc(d,x);const f=SR/2;const fin=db(peak(r.L,SR-2000))-db(.63);let t=-1;for(let k=f;k<SR;k+=24){const g=db(peak(r.L,k,k+48))-db(.63);if(g<fin*.632){t=(k-f)/SR*1000;break;}}note('공격 '+at+' ms -> 63% 도달 '+t.toFixed(1)+' ms');ok(t>0&&Math.abs(t/at-1)<.25||(at<2&&t<3),'공격 시간 '+at);}
 /* 옵토 두 단계 해제: 압축 뒤 50 ms에 감소량 상당 부분이 풀리고, 1초 뒤에도 일부 남는다 */
 {const d=mk('cmp',{model:6,th:-30,ratio:4,atk:10,rel:60});const x=new Float32Array(SR*4);for(let i=0;i<x.length;i++)x[i]=(i<SR*2?.7:.05)*Math.sin(2*Math.PI*500*i/SR);const r=proc(d,x);const g=k=>db(peak(r.L,k,k+480))-db(i=>0)-0;
  const lvl=k=>db(peak(r.L,k,k+480));const ref=db(.05);const g0=lvl(2*SR-2400)-db(.7),g1=lvl(2*SR+SR*.15)-ref,g2=lvl(3*SR)-ref,g3=lvl(4*SR-600)-ref;note('opto 해제: 압축 중 '+g0.toFixed(1)+' dB, 150 ms 뒤 '+g1.toFixed(1)+', 1초 뒤 '+g2.toFixed(1)+', 2초 뒤 '+g3.toFixed(1));ok(g1>g0*.55&&g2<g3-.2,'opto 두 단계');}
 common('limiter','lim',{gain:0,ceil:-1,rel:50,la:1.5},{gain:[0,24],ceil:[-12,0],rel:[10,1000],la:[.2,10],soft:[0,1]},{gmin:-20});
 for(const so of[0,1]){const d=mk('lim',{gain:20,ceil:-1,rel:50,la:so?5:1.5,soft:so});const r=proc(d,music(3,.8));const pk=Math.max(peak(r.L),peak(r.R));note((so?'adaptive':'limiter')+' +20 dB 입력 최대 '+db(pk).toFixed(2)+' dBFS (천장 -1)');ok(pk<=Math.pow(10,-1/20)+1e-6,'리미터 천장');
  const q=proc(mk('lim',{gain:0,ceil:-1,la:so?5:1.5,soft:so}),sine(1000,.3,.5));const la=Math.round((so?5:1.5)*SR/1000);let e=0;const x=sine(1000,.3,.5);for(let i=SR*.1;i<x.length;i++)e=Math.max(e,Math.abs(q.L[i]-x[i-la]));note('  천장 아래 신호는 그대로(지연 '+la+' 표본) 최대 차 '+e.toExponential(1));ok(e<1e-4,'리미터 투명');}
 common('multipressor','mband',{th:-24,ratio:3},{th:[-60,0],ratio:[1,20],g0:[-12,12],g3:[-12,12],atk:[.5,100],rel:[20,1000]},{gmin:-20});
 {const res=[];let w=0;for(const f of[60,200,700,1200,3000,6000,12000]){const r=proc(mk('mband',{th:0,ratio:1}),sine(f,.3,.5));const g=db(peak(r.L,SR*.3)/.3);res.push(f+':'+g.toFixed(2));w=Math.max(w,Math.abs(g));}note('multipressor 압축 없음 주파수 응답 '+res.join(' '));ok(w<.15,'multipressor 평탄');}
 common('deesser','dess',{freq:6500,th:-30},{freq:[2000,14000],th:[-60,0],mon:[0,1]},{gmin:-20});
 {const a=proc(mk('dess',{freq:6500,th:-30}),sine(10000,.3,.5)),b=proc(mk('dess',{freq:6500,th:-30}),sine(800,.3,.5));const ga=db(peak(a.L,SR*.3)/.3),gb=db(peak(b.L,SR*.3)/.3);note('deesser 10 kHz '+ga.toFixed(1)+' dB (LR4 저역 쪽 새는 몫 -16.5 dB가 한계), 800 Hz '+gb.toFixed(1)+' dB');ok(ga<-10&&Math.abs(gb)<.5,'deesser');}};
/* 디스토션·페달: 안정성, 게인, 앨리어싱(4배 vs 1배 추정), 회로 특성 */
/* 고르첼: 정확한 주파수 한 점의 에너지 */
function tone(y,f,s0){let a=0,b=0;const w=2*Math.PI*f/SR;for(let i=s0||0;i<y.length;i++){const v=y[i]*(.5-.5*Math.cos(2*Math.PI*(i-(s0||0))/(y.length-(s0||0))));a+=v*Math.cos(w*i);b+=v*Math.sin(w*i);}return a*a+b*b;}
function bandE(y,f,q,s0){const b=new FZ.FzBQ().set('bp',f,q||4);let e=0;for(let i=s0||0;i<y.length;i++){const v=b.run(y[i]);if(i>=(s0||0))e+=v*v;}return e;}
/* 정현파 응답에서 고조파가 아닌 성분(앨리어싱) 비율: 입력 f0의 배수 주변을 지운 나머지 에너지 / 전체 (DFT) */
function inharm(y,f0){const N=16384,s0=y.length-N;const re=new Float64Array(N/2),mag=new Float64Array(N/2);for(let k=1;k<N/2;k+=1){let a=0,b=0;const w=2*Math.PI*k/N;if(k%4)continue;for(let i=0;i<N;i+=1){const v=y[s0+i]*(.5-.5*Math.cos(2*Math.PI*i/N));a+=v*Math.cos(w*i);b+=v*Math.sin(w*i);}mag[k]=a*a+b*b;}
 let tot=0,bad=0;for(let k=4;k<N/2;k+=4){const f=k*SR/N;if(f>18000)break;tot+=mag[k];const h=f/f0,d=Math.abs(h-Math.round(h))*f0;if(d>60)bad+=mag[k];}return 10*Math.log10(bad/tot+1e-15);}
T.drv=()=>{console.log('[드라이브]');const NM=['tanh','asym diode','si diode','fuzz','tube','tape','xfmr','fold','oct','console'];
 for(let t=0;t<10;t++)common('drv '+NM[t],'drv',{type:t,drive:.5,tone:8000,level:1},{drive:[0,1],tone:[300,12000],hp:[20,2000],level:[0,3],bias:[0,.6],tilt:[-1,1]},{nx:6,pmax:14});
 /* 다이오드 상미분방정식 출력이 다이오드 전압 근처에서 멈추는지, 앨리어싱이 낮은지 */
 for(const[t,dr,lim]of[[0,.5,-60],[3,.5,-55],[2,.5,-35],[2,1,-15],[3,1,-30]]){const r=proc(mk('drv',{type:t,drive:dr,tone:20000,level:1}),sine(3100,.5,1));const ih=inharm(r.L,3100);note('drv '+NM[t]+' drive '+dr+', 3.1 kHz 사인: 비고조파(앨리어싱) '+ih.toFixed(1)+' dB');ok(ih<lim,'drv 앨리어싱 '+t+' '+ih);}
 {const x=sine(3100,.5,1),y=new Float32Array(x.length);for(let i=0;i<x.length;i++)y[i]=Math.tanh(x[i]*fzD(46));const ih=inharm(y,3100);note('비교: 오버샘플 없는 tanh(같은 이득) 비고조파 '+ih.toFixed(1)+' dB');}
 const ped=['ts808','klon','rat','ds-1','big muff','fuzz face','octavia'];
 for(let m=0;m<7;m++){common('ped '+ped[m],'ped',{m,a:.5,b:.5,c:.5},{a:[0,1],b:[0,1],c:[0,1]},{nx:6,pmax:8,gmin:-18});}
 /* TS808 중역 혹: 작은 신호(-40 dBFS)에서 100 Hz는 거의 그대로, 1 kHz는 크게 증폭 */
 {const g=f=>{const r=proc(mk('ped',{m:0,a:.3,b:.5,c:.5}),sine(f,.01,.6));return db(peak(r.L,SR*.4)/.01);};const a=g(100),b=g(1000);note('ts808 작은 신호 이득 100 Hz '+a.toFixed(1)+' dB, 1 kHz '+b.toFixed(1)+' dB');ok(b-a>8,'ts808 중역 혹');}
 /* RAT filter: 노브를 올리면 어두워진다 */{const c=b=>{const r=proc(mk('ped',{m:2,a:.7,b,c:.5}),sine(220,.2,1));let h=0;for(let k=14;k<28;k++)h+=tone(r.L,220*k,SR/2);return 10*Math.log10(h/tone(r.L,660,SR/2));};const a=c(0),b=c(1);note('rat 3~6 kHz 고조파/660 Hz 비: filter 0 '+a.toFixed(1)+' dB, filter 1 '+b.toFixed(1)+' dB');ok(b<a-10,'rat filter');}
 /* Octavia: 옥타브 위 성분 */{const r=proc(mk('ped',{m:6,a:.6,b:1,c:.5}),sine(220,.3,1));const e2=tone(r.L,440,SR/2),e1=tone(r.L,220,SR/2);note('octavia 440/220 Hz 비 '+(10*Math.log10(e2/e1)).toFixed(1)+' dB');ok(e2>e1*.5,'octavia 옥타브');}
 /* Fuzz Face bias: 낮추면 비대칭(짝수 고조파) 변화 */{const ev=c=>{const r=proc(mk('ped',{m:5,a:.8,b:.5,c}),sine(200,.3,1));return 10*Math.log10(tone(r.L,400,SR/2)/tone(r.L,200,SR/2));};const e0=ev(0),e5=ev(.5),e1=ev(1);note('fuzz face 2차/1차: bias 0 '+e0.toFixed(1)+' dB, 0.5 '+e5.toFixed(1)+' dB, 1 '+e1.toFixed(1)+' dB');ok(Math.max(e0,e5,e1)-Math.min(e0,e5,e1)>3,'fuzz face bias');}
 common('pdist','pdst',{amt:.5,cut:600},{amt:[0,1],cut:[50,5000]});
 common('exciter','drv',{exc:1,type:1,f:4500,drive:.5,col:.3},{f:[1000,12000],drive:[0,1],col:[0,1]});};
const fzD=d=>Math.pow(10,d/20);
/* 필터: 컷오프 위치, 공진 봉우리, 자기 발진 안정성, LFO·엔벨로프 쓸기 */
T.flt=()=>{console.log('[필터]');
 for(const t of[0,1,2,3,4])common('flt t'+t,'flt',{type:t,cut:1200,res:4,ldep:.3,lhz:1,edep:.3,pos:t===4?.5:-1},{type:[0,4],cut:[30,16000],res:[.5,25],ldep:[0,1],lhz:[.05,20],edep:[-1,1],drv:[0,1]},{nx:8,pmax:10,gmin:-30});
 const resp=(p,f)=>{const r=proc(mk('flt',p),sine(f,.05,.4));return db(peak(r.L,SR*.25)/.05);};
 {const a=resp({type:0,cut:1000,res:.5},250),b=resp({type:0,cut:1000,res:.5},4000);note('lp24 1 kHz: 250 Hz '+a.toFixed(1)+' dB, 4 kHz '+b.toFixed(1)+' dB (24 dB/옥타브면 약 -48)');ok(Math.abs(a)<1.5&&b<-38,'lp24 기울기');}
 {const a=resp({type:1,cut:1000,res:.707},250),b=resp({type:1,cut:1000,res:.707},4000);note('lp12 1 kHz: 250 Hz '+a.toFixed(1)+' dB, 4 kHz '+b.toFixed(1)+' dB (약 -24)');ok(Math.abs(a)<.5&&b<-20&&b>-28,'lp12 기울기');}
 {const pk=resp({type:1,cut:1000,res:8},1000);note('lp12 Q 8 봉우리 '+pk.toFixed(1)+' dB (이론 18)');ok(Math.abs(pk-18)<1.5,'svf Q');}
 {const r=proc(mk('flt',{type:0,cut:800,res:25}),noise(.01,2));note('lp24 최대 공진 잡음 입력 최대 '+peak(r.L).toFixed(2));ok(!r.bad&&peak(r.L)<3,'래더 공진');}
 {const g=pos=>{let best=0,bf=0;for(let f=200;f<4000;f*=1.08){const v=resp({type:4,pos,res:8},f);if(v>best){best=v;bf=f;}}return bf;};const a=g(0),b=g(1);note('wah 봉우리: 발 뒤 '+a.toFixed(0)+' Hz, 발 앞 '+b.toFixed(0)+' Hz (350~2200)');ok(a<450&&b>1700,'wah 범위');}
 {const r=proc(mk('flt',{type:2,cut:1000,res:6,ldep:1,lhz:2}),noise(.3,6));const h=new FZ.FzBQ().set('bp',1000,4);const y=new Float32Array(r.L.length);for(let i=0;i<y.length;i++)y[i]=h.run(r.L[i]);const rr=amRate(y.subarray(SR),.8,5);note('autofilter LFO 2 Hz -> '+rr.toFixed(2)+' Hz');ok(Math.abs(rr/2-1)<.12,'autofilter LFO');}};
/* 앰프: 톤 스택 아날로그 식과 쌍선형 결과 비교, 노브 응답, 안정성 */
T.amp=()=>{console.log('[앰프]');
 const ana=(T_,f)=>{const[,b1,b2,b3,a0,a1,a2,a3]=T_.an;const w=2*Math.PI*f;const nr=-b2*w*w,ni=b1*w-b3*w*w*w,dr=a0-a2*w*w,di=a1*w-a3*w*w*w;return 20*Math.log10(Math.hypot(nr,ni)/Math.hypot(dr,di));};
 const dig=(T_,f)=>{const w=2*Math.PI*f/SR;let nr=0,ni=0,dr=1,di=0;for(let k=0;k<4;k++){nr+=T_.b[k]*Math.cos(w*k);ni-=T_.b[k]*Math.sin(w*k);}for(let k=1;k<4;k++){dr+=T_.a[k]*Math.cos(w*k);di-=T_.a[k]*Math.sin(w*k);}return 20*Math.log10(Math.hypot(nr,ni)/Math.hypot(dr,di));};
 for(const kind of['fender','marshall']){const t=new FZ.FzTS().set(kind,.5,.5,.5);let w=0;const rows=[];for(const f of[50,100,300,500,1000,3000,8000]){const a=ana(t,f),d=dig(t,f);w=Math.max(w,Math.abs(a-d)*(f<5000?1:0));rows.push(f+':'+d.toFixed(1));}
  note(kind+' 톤 스택(모두 중간) dB '+rows.join(' ')+' / 아날로그와 최대 차(5 kHz 아래) '+w.toFixed(2));ok(w<.5,'톤 스택 쌍선형 '+kind);
  const m0=new FZ.FzTS().set(kind,.5,0,.5),m1=new FZ.FzTS().set(kind,.5,1,.5),b0=new FZ.FzTS().set(kind,.5,.5,0),b1=new FZ.FzTS().set(kind,.5,.5,1);note(kind+' mid 0->1 @500 Hz '+dig(m0,500).toFixed(1)+' -> '+dig(m1,500).toFixed(1)+' dB, bass 0->1 @80 Hz '+dig(b0,80).toFixed(1)+' -> '+dig(b1,80).toFixed(1)+' dB');ok(dig(m1,500)>dig(m0,500)+4&&dig(b1,80)>dig(b0,80)+5,'톤 스택 노브 '+kind);}
 for(let m=0;m<8;m++)common('amp m'+m,'amp',{model:m,gain:.5,bass:0,mid:0,treb:0,pres:.3,cab:0,level:.7},{gain:[0,1],bass:[-12,12],mid:[-12,12],treb:[-12,12],pres:[0,1],cab:[0,4],level:[0,1.5]},{nx:6,pmax:6,gmin:-24});
 {const ih=inharm(proc(mk('amp',{model:3,gain:1,cab:4}),sine(1733,.3,1)).L,1733);note('hi-gain gain 1, 1.73 kHz 사인 비고조파 '+ih.toFixed(1)+' dB');ok(ih<-30,'amp 앨리어싱');}};
/* 처리 부하: 실시간 대비 CPU 비율 (이 컴퓨터 node 기준, 브라우저는 다를 수 있음) */
T.perf=()=>{console.log('[부하]');const L=[['verb',{alg:0}],['verb',{alg:1}],['spring',{}],['tape',{}],['bbd',{}],['sdly',{}],['taps',{}],['chor',{voices:2,bbd:1}],['chor',{voices:3,bbd:1,ens:1}],['chor',{juno:1,dry:1}],['flng',{bbd:1}],['phas',{stages:12}],['rot',{drive:.3}],['vib',{}],['trem',{}],['cmp',{}],['lim',{}],['mband',{}],['dess',{}],['drv',{type:2}],['drv',{type:0}],['ped',{m:0}],['ped',{m:4}],['flt',{type:0}],['amp',{model:3}]];
 const x=music(4,.3);const rows=[];for(const[m,p]of L){const d=mk(m,p);proc(d,x.subarray(0,SR/2));const t0=process.hrtime.bigint();proc(d,x);const ms=Number(process.hrtime.bigint()-t0)/1e6;const pc=ms/4000*100;rows.push(m+(p.alg?'/plate':p.type!=null?'/t'+p.type:p.m!=null?'/m'+p.m:'')+' '+pc.toFixed(1)+'%');ok(pc<15,'부하 '+m+' '+pc.toFixed(1));}
 note(rows.join(', '));};
for(const k in T)if(want(k)){try{T[k]();}catch(e){FAIL.push(k+' 예외 '+e.stack);}}
console.log('\nFAIL',JSON.stringify(FAIL,null,1));process.exitCode=FAIL.length?1:0;
module.exports={T,mk,proc,common,ok,note,sine,noise,imp,music,rms,peak,db,rt60,first,modRate,amRate};
