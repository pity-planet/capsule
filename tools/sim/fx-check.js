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
 const src=[path.join(R,'wk.js'),...fl].map(f=>fs.readFileSync(f,'utf8')).join('\n')+'\n;globalThis.FXM=FXM;globalThis.FZ={FzOS4,FzDio,FzBQ};';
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
function modRate(y,lo,hi){const z=[];for(let i=1;i<y.length;i++)if(y[i-1]<=0&&y[i]>0){const f=y[i-1]/(y[i-1]-y[i]);z.push(i-1+f);}
 const fr=Math.round(SR/200);const n=Math.floor(y.length/fr);const ser=new Float64Array(n);let k=0;for(let j=0;j<n;j++){const t=(j+.5)*fr;while(k<z.length-2&&z[k+1]<t)k++;ser[j]=z[k+1]-z[k];}
 let m=0;for(const v of ser)m+=v;m/=n;for(let j=0;j<n;j++)ser[j]-=m;let best=0,bl=0;const L0=Math.floor(200/hi),L1=Math.min(n/2,Math.ceil(200/lo));let c0=0;for(let j=0;j<n;j++)c0+=ser[j]*ser[j];
 for(let l=L0;l<=L1;l++){let c=0;for(let j=0;j+l<n;j++)c+=ser[j]*ser[j+l];c/=(n-l);if(c>best){best=c;bl=l;}}return bl?200/bl:0;}
/* 레벨 엔벨로프 주기(AM)로 속도 추정 */
function amRate(y,lo,hi){const fr=Math.round(SR/200),n=Math.floor(y.length/fr),e=new Float64Array(n);for(let j=0;j<n;j++)e[j]=rms(y,j*fr,(j+1)*fr);let m=0;for(const v of e)m+=v;m/=n;for(let j=0;j<n;j++)e[j]-=m;
 let best=0,bl=0;for(let l=Math.floor(200/hi);l<=Math.min(n/2,Math.ceil(200/lo));l++){let c=0;for(let j=0;j+l<n;j++)c+=e[j]*e[j+l];c/=(n-l);if(c>best){best=c;bl=l;}}return bl?200/bl:0;}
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
for(const k in T)if(want(k)){try{T[k]();}catch(e){FAIL.push(k+' 예외 '+e.stack);}}
console.log('\nFAIL',JSON.stringify(FAIL,null,1));process.exitCode=FAIL.length?1:0;
module.exports={T,mk,proc,common,ok,note,sine,noise,imp,music,rms,peak,db,rt60,first,modRate,amRate};
