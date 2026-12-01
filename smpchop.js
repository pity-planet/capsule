/* ===== 샘플러 작업: 자르기(chop), 리샘플, 샘플 편집 (smp-chop 브랜치) =====
   대상은 samp 모델(dsampler, ssampler, s1000).
   자르기: 원본은 m.chop.src에 그대로 두고, 조각마다 원본의 한 구간(subarray, 같은 버퍼)을 영역으로 만든다. 조각 i는 패드 i(음 36+i, 고정 피치)
     m.chop={src, sr, pts:[조각 시작 표본], mode:'eq'|'tr'|'man', sens}. 자른 synth sampler도 드럼처럼 패드로 연주한다(isDrum)
     영역은 m.reg에 있고 m.chop도 함께 저장된다. 같은 버퍼를 나눠 쓰므로 postMessage·IndexedDB에서는 원본 한 벌만 오간다
   리샘플: 마스터(안전 리미터 뒤), 랙 슬롯 하나의 출력, 또는 테이프 믹스(오프라인)를 N마디 담아 고른 샘플러 슬롯에 바로 넣는다
     실시간 리샘플은 cap 워크릿의 at(시작 시각)·len(길이)로 마디 경계에 표본 단위로 맞춘다
   편집: trim, normalize, reverse, fade in·out. 자른 상태면 원본을 고치고 조각 점을 옮긴다. 되돌리기는 한 단계(다시 누르면 되살림) */
const CH={div:16,sens:.5,src:-1,bars:1,fit:1,drag:-1,undo:null,rs:null};
const CHDIV=[2,4,8,16],CHSENS=[.2,.35,.5,.65,.8],CHBARS=[1,2,4,8];
/* ---------- 어택 찾기: 로그 크기 스펙트럼 변화량(spectral flux) + 적응 문턱 + 에너지로 위치 다듬기 ---------- */
function fftR(re,im){const n=re.length;for(let i=1,j=0;i<n;i++){let b=n>>1;for(;j&b;b>>=1)j^=b;j^=b;if(i<j){let t=re[i];re[i]=re[j];re[j]=t;t=im[i];im[i]=im[j];im[j]=t;}}
 for(let len=2;len<=n;len<<=1){const a=-2*Math.PI/len,wr=Math.cos(a),wi=Math.sin(a),h2=len>>1;for(let i=0;i<n;i+=len){let cr=1,ci=0;for(let k=0;k<h2;k++){const p=i+k,q=p+h2;const tr=re[q]*cr-im[q]*ci,ti=re[q]*ci+im[q]*cr;re[q]=re[p]-tr;im[q]=im[p]-ti;re[p]+=tr;im[p]+=ti;const nr=cr*wr-ci*wi;ci=cr*wi+ci*wr;cr=nr;}}}}
/* 결과: 조각 시작 표본 위치(오름차순, 최대 16개). sens 0..1, 클수록 약한 어택도 잡는다 */
function onsets(d,sr,sens){const N=1024,H=256,L=d.length;if(L<N/2)return[0];const nf=Math.floor(L/H)+1;const win=new Float64Array(N);for(let i=0;i<N;i++)win[i]=.5-.5*Math.cos(2*Math.PI*i/N);
 const re=new Float64Array(N),im=new Float64Array(N),prev=new Float64Array(N/2),fl=new Float64Array(nf);
 for(let k=0;k<nf;k++){const c=k*H-N/2;for(let i=0;i<N;i++){const j=c+i;re[i]=j>=0&&j<L?d[j]*win[i]:0;im[i]=0;}fftR(re,im);let s=0;for(let b=1;b<N/2;b++){const y=Math.log(1+100*Math.hypot(re[b],im[b]));if(k&&y>prev[b])s+=y-prev[b];prev[b]=y;}fl[k]=s;}
 let mx=0;for(const v of fl)mx=Math.max(mx,v);if(mx<=0)return[0];for(let k=0;k<nf;k++)fl[k]/=mx;
 const W=Math.max(2,Math.round(.06*sr/H)),gap=Math.max(1,Math.round(.05*sr/H)),delta=.02+.5*Math.pow(1-sens,2),mul=1+(1-sens)*.8;const cand=[];let last=-1e9;
 for(let k=1;k<nf;k++){let a=0,c=0;for(let j=Math.max(0,k-W);j<=Math.min(nf-1,k+W);j++){a+=fl[j];c++;}const thr=a/c*mul+delta;let pk=fl[k]>thr;for(let j=1;j<=2&&pk;j++)if(fl[k-j]>fl[k]||(k+j<nf&&fl[k+j]>fl[k]))pk=false;
  if(pk){if(k-last<gap){if(cand.length&&fl[k]>cand[cand.length-1].v){cand[cand.length-1]={k,v:fl[k]};last=k;}continue;}cand.push({k,v:fl[k]});last=k;}}
 /* 위치 다듬기: 32표본 블록 에너지에서 어택 직전의 바닥을 찾는다 */
 const B=32,nb=Math.ceil(L/B),en=new Float64Array(nb);for(let b=0;b<nb;b++){let s=0;for(let i=b*B;i<Math.min(L,b*B+B);i++)s+=Math.abs(d[i]);en[b]=s/B;}
 let pts=cand.map(o=>{const c=o.k*H;const b0=Math.max(0,Math.floor((c-N*.75)/B)),b1=Math.min(nb-1,Math.ceil((c+N*.75)/B));/* 프레임이 어택을 품는 범위 */let bp=b0;for(let b=b0;b<=b1;b++)if(en[b]>en[bp])bp=b;let lo=en[bp];for(let b=b0;b<bp;b++)lo=Math.min(lo,en[b]);
  const th=lo+.1*(en[bp]-lo);let b=bp;while(b>b0&&en[b-1]>th)b--;return{p:Math.max(0,b*B-B),v:o.v};});
 if(pts.length>16)pts=pts.sort((a,b)=>b.v-a.v).slice(0,16);pts=pts.map(o=>o.p).sort((a,b)=>a-b);
 const out=[];for(const p of pts)if(!out.length||p-out[out.length-1]>sr*.02)out.push(p);
 /* 첫 어택 앞에 소리가 있으면 0부터 한 조각 더(16개를 넘지 않게) */
 if(!out.length)return[0];if(out[0]<sr*.03)out[0]=0;else{let pk=0,pa=0;for(let i=0;i<L;i++)pk=Math.max(pk,Math.abs(d[i]));for(let i=0;i<out[0];i++)pa=Math.max(pa,Math.abs(d[i]));if(pa>pk*.1&&out.length<16)out.unshift(0);}
 return out;}
function chopEq(L,n){return[...Array(n)].map((_,i)=>Math.round(i*L/n));}
/* ---------- 영역 만들기 ---------- */
function smpOk(m){if(!m||!m.model.samp){toast('샘플러 슬롯(smp–d, smp–s, smp–1k)을 고르세요');return false;}return true;}
function chopApply(m){const C=m.chop,L=C.src.length,P=C.pts,dr=m.model.samp==='drum';const R=dr?(m.reg||[]).slice():[];
 P.forEach((a,i)=>{const b=i+1<P.length?P[i+1]:L,n=36+i;R[i]={d:C.src.subarray(a,b),sr:C.sr,root:n,lo:n,hi:n,fix:true,ls:-1,le:-1,sl:1};});
 if(dr)for(let i=P.length;i<16;i++)if(R[i]&&R[i].sl)R[i]=null;m.setRegions(R,1);}
/* 자를 때 재생 방식을 한 번 치기로: 드럼은 패드 in·out·pitch·mode 초기화, synth sampler는 루프 끄기 */
function chopPrep(m){const e=m.e;if(m.model.samp==='drum'){m.chop.pts.forEach((_,i)=>{[['d'+i,0],['l'+i,1],['t'+i,0],['n'+i,0]].forEach(([k,v])=>{if(m.p[k]!=null&&m.p[k]!==v)m.setP(k,v);});});return;}
 const S=e==='s1k'?{st:0,en:1,lm:4,rev:0}:{st:0,en:1,lm:0,rev:0};for(const k in S)if(m.p[k]!=null&&m.p[k]!==S[k])m.setP(k,S[k]);}
/* 편집 대상: 자른 원본, 드럼은 고른 패드, synth는 영역 하나 */
function smpTarget(m){if(m.chop)return{k:'chop',d:m.chop.src,sr:m.chop.sr};const R=m.reg||[];
 if(m.model.samp==='drum'){const r=R[App.selPad];return r&&r.d&&r.d.length?{k:'pad',i:App.selPad,r,d:r.d,sr:r.sr||X.sampleRate}:null;}
 if(R.length>1)return{k:'multi'};return R[0]&&R[0].d?{k:'one',r:R[0],d:R[0].d,sr:R[0].sr||X.sampleRate}:null;}
function smpPut(m,t,d,map){if(t.k==='chop'){const C=m.chop;C.src=d;if(map){const q=[];C.pts.map(map).forEach(p=>{p=Math.max(0,Math.min(d.length-64,Math.round(p)));if(!q.length||p-q[q.length-1]>=64)q.push(p);});C.pts=q.length?q:[0];}chopApply(m);return;}
 const r=Object.assign({},t.r,{d});if(r.ls>=0&&r.le>r.ls){if(map){const a=map(r.ls),b=map(r.le);r.ls=Math.min(a,b);r.le=Math.max(a,b);if(r.ls<0||r.le>d.length){r.ls=-1;r.le=-1;}}}
 if(t.k==='pad'){const R=m.reg.slice();R[t.i]=r;m.setRegions(R);}else m.setRegions([r]);}
/* ---------- 되돌리기(한 단계, 다시 누르면 되살림) ---------- */
function smpSnap(m,what){return{m,what,reg:m.reg?m.reg.slice():null,chop:m.chop?Object.assign({},m.chop,{pts:m.chop.pts.slice()}):null,p:Object.assign({},m.p),pats:JSON.stringify(m.pats),seqOn:m.seqOn,bpm:App.bpm};}
function smpMark(m,what){CH.undo=smpSnap(m,what);UI.undoFn=smpUndo;/* cmd+z가 이것을 먼저 되돌린다 */}
function smpUndo(){const u=CH.undo;if(!u||App.rack[u.m.slot]!==u.m){toast('되돌릴 작업이 없어요');return;}const m=u.m;const cur=smpSnap(m,u.what);
 m.reg=u.reg;m.chop=u.chop;m.node.port.postMessage({t:'reg',r:m.reg||[]});for(const k in u.p)if(m.p[k]!==u.p[k])m.setP(k,u.p[k]);m.pats=JSON.parse(u.pats);
 if(m.seqOn!==u.seqOn)setSeq(m,u.seqOn);if(App.bpm!==u.bpm){App.bpm=u.bpm;bpmChanged();}CH.undo=cur;cur.redo=!u.redo;toast((u.redo?'다시: ':'되돌림: ')+u.what);}
/* ---------- 자르기 ---------- */
function chopDo(m,mode){if(!smpOk(m))return;const t=m.chop?{d:m.chop.src,sr:m.chop.sr}:smpTarget(m);if(!t||!t.d){toast(t&&t.k==='multi'?'멀티샘플은 자를 수 없어요. 샘플 하나를 불러오세요':'자를 샘플이 없어요');return;}
 smpMark(m,mode==='eq'?'균등 자르기':'어택 자르기');const L=t.d.length;const pts=mode==='eq'?chopEq(L,CH.div):onsets(t.d,t.sr,CH.sens);
 m.chop={src:t.d,sr:t.sr,pts,mode,sens:CH.sens};chopPrep(m);chopApply(m);App.selPad=0;markDirty();
 toast(mode==='eq'?pts.length+'조각으로 똑같이 나눴어요':'어택 '+pts.length+'개를 찾아 나눴어요 (감도 '+Math.round(CH.sens*100)+')');}
function chopUndo(m){if(!smpOk(m)||!m.chop)return toast('자른 샘플이 아니에요');smpMark(m,'조각 풀기');const C=m.chop;const r={d:C.src,sr:C.sr,ls:-1,le:-1};
 if(m.model.samp==='drum'){const R=m.reg.map(q=>q&&q.sl?null:q);const p=App.selPad;R[p]=Object.assign(r,{root:36+p,lo:36+p,hi:36+p,fix:true});m.setRegions(R);}else m.setRegions([Object.assign(r,{root:m.p.root||60,lo:0,hi:127})]);toast('조각을 풀고 원본 하나로 돌렸어요');}
/* 표식 끌기: 끄는 동안은 점만 옮기고, 놓을 때 영역을 다시 만든다 */
function chopDrag(m,i,p,ph){const C=m.chop;if(!C)return;if(ph===1){smpMark(m,'조각 점 옮기기');CH.drag=i;}const P=C.pts,mg=Math.round(C.sr*.01);
 const lo=i?P[i-1]+mg:0,hi=i+1<P.length?P[i+1]-mg:C.src.length-mg;P[i]=Math.round(Math.max(lo,Math.min(hi,p)));if(ph===2){CH.drag=-1;C.mode='man';chopApply(m);markDirty();}}
function chopTap(m,i){App.selPad=i;const C=m.chop;const n=isDrum(m)?gmNote(m,i):36+i;m.raw({k:'on',n,v:.9,at:0});const len=((i+1<C.pts.length?C.pts[i+1]:C.src.length)-C.pts[i])/C.sr;setTimeout(()=>m.raw({k:'off',n,at:0}),Math.min(4000,len*1000));typeof renderPerf==='function'&&UI.perf==='smp'&&renderPerf();}
/* 조각을 차례로 치는 패턴: 원본 길이를 마디 수에 맞추고(fit이면 bpm을 맞춤) 조각 시작을 16분음 칸에 놓는다 */
function chopPattern(m){if(!smpOk(m))return;const C=m.chop;if(!C){toast('먼저 샘플을 자르세요');return;}smpMark(m,'조각 → 패턴');const dur=C.src.length/C.sr;
 if(CH.fit){let best=null;for(const bars of[1,2,4,8]){const bpm=60*4*bars/dur;if(bpm<40||bpm>300)continue;const sc=Math.abs(Math.log(bpm/App.bpm));if(!best||sc<best.sc)best={bpm,sc};}if(best){App.bpm=Math.round(best.bpm*100)/100;bpmChanged();}}
 const st=slS(),len=Math.max(1,Math.min(64,Math.round(dur/st))),pat=newPat(len),P=C.pts;let put=0;
 P.forEach((p,i)=>{const s=Math.round(p/C.sr/st);if(s>=len)return;const nx=i+1<P.length?Math.round(P[i+1]/C.sr/st):len;const q=pat.st[s];q.n.push(gmNote(m,i));q.l=Math.max(1,Math.min(16,nx-s));put++;});
 m.pats[m.cur]=pat;if(m.seqType!==0)m.seqType=0;if(!m.seqOn)setSeq(m,true);markDirty();
 toast(put+'조각 → 패턴 '+(m.cur+1)+' ('+len+'칸'+(CH.fit?', '+App.bpm+' bpm':'')+')'+(put<P.length?' · 패턴을 넘는 조각은 뺐어요':''));}
/* ---------- 편집 ---------- */
function smpEdit(m,op){if(!smpOk(m))return;const t=smpTarget(m);if(!t){toast('편집할 샘플이 없어요');return;}if(t.k==='multi'){toast('멀티샘플은 편집할 수 없어요');return;}
 const d=t.d,L=d.length;let pk=0;for(let i=0;i<L;i++)pk=Math.max(pk,Math.abs(d[i]));const NM={trim:'trim',norm:'normalize',rev:'reverse',fin:'fade in',fout:'fade out'};
 if(op==='trim'){let a=0,b=L,fx=null;const p=m.p,i=t.i;
  if(t.k==='one'&&((p.st||0)>.001||(p.en??1)<.999)){a=Math.floor((p.st||0)*L);b=Math.floor((p.en??1)*L);fx=()=>{const f=k=>{if(p[k]!=null)m.setP(k,Math.max(0,Math.min(1,(p[k]*L-a)/(b-a))));};if(m.e==='ops'){f('lst');f('lend');}m.setP('st',0);m.setP('en',1);};}
  else if(t.k==='pad'&&((p['d'+i]||0)>.001||(p['l'+i]??1)<.999)){const x0=p['d'+i]||0,x1=p['l'+i]??1;a=Math.floor(Math.min(x0,x1)*L);b=Math.floor(Math.max(x0,x1)*L);fx=()=>{m.setP('d'+i,0);m.setP('l'+i,1);};}
  else{const th=Math.max(1e-5,pk*Math.pow(10,-48/20));while(a<L&&Math.abs(d[a])<th)a++;while(b>a&&Math.abs(d[b-1])<th)b--;a=Math.max(0,a-Math.round(t.sr*.002));}
  if(b-a<64||(a===0&&b===L)){toast('잘라낼 곳이 없어요');return;}smpMark(m,'trim');if(fx)fx();smpPut(m,t,d.slice(a,b),q=>q-a);toast('trim: '+(L/t.sr).toFixed(2)+'초 → '+((b-a)/t.sr).toFixed(2)+'초');markDirty();return;}
 if(pk<1e-6){toast('소리가 없는 샘플이에요');return;}smpMark(m,NM[op]);const o=new Float32Array(L);
 if(op==='norm'){const g=.98/pk;for(let i=0;i<L;i++)o[i]=d[i]*g;smpPut(m,t,o);toast('normalize: '+(20*Math.log10(g)>=0?'+':'')+(20*Math.log10(g)).toFixed(1)+' dB');}
 else if(op==='rev'){for(let i=0;i<L;i++)o[i]=d[L-1-i];if(t.k==='chop'){const P=m.chop.pts;m.chop.pts=[0,...P.slice(1).map(p=>L-p).reverse()];}smpPut(m,t,o,t.k==='chop'?null:q=>L-q);toast('reverse: 거꾸로 뒤집었어요');}
 else{const n=Math.max(2,Math.floor(L*.25));o.set(d);for(let i=0;i<n;i++){const g=Math.sin(i/n*Math.PI/2);if(op==='fin')o[i]*=g;else o[L-1-i]*=g;}smpPut(m,t,o);toast(NM[op]+': '+(op==='fin'?'앞':'뒤')+' 1/4 구간 ('+(n/t.sr).toFixed(2)+'초)');}
 markDirty();}
/* ---------- 리샘플 ---------- */
function rsSrcName(s){return s===-1?'master':s===8?'tape':'slot '+(s+1);}
/* 받은 소리(모노)를 지금 슬롯에 새 영역으로: 드럼은 고른 패드, synth는 샘플 하나 */
function rsLoad(m,d,sr,what){let pk=0;for(let i=0;i<d.length;i++)pk=Math.max(pk,Math.abs(d[i]));if(pk<1e-4){toast('소리가 담기지 않았어요. 재생 중인 소리가 있는지 확인하세요');return false;}
 smpMark(m,'리샘플');if(m.model.samp==='drum'){const R=(m.reg||[]).slice();const p=App.selPad;R[p]={d,sr,root:36+p,lo:36+p,hi:36+p,fix:true,ls:-1,le:-1};for(const[k,v]of[['d'+p,0],['l'+p,1]])if(m.p[k]!==v)m.setP(k,v);m.setRegions(R);}
 else{m.setRegions([{d,sr,root:m.p.root||60,lo:0,hi:127,ls:-1,le:-1}]);for(const[k,v]of[['st',0],['en',1]])if(m.p[k]!=null&&m.p[k]!==v)m.setP(k,v);}
 markDirty();toast(what+' → slot '+(m.slot+1)+(m.model.samp==='drum'?' pad '+(App.selPad+1):'')+' ('+(d.length/sr).toFixed(2)+'초)');return true;}
/* 테이프 믹스: 루프 구간이 있으면 그 구간, 없으면 지금 마디부터 N마디. exportWav와 같은 팬·볼륨·뮤트·솔로 계산 */
async function rsTape(m){const tr=await getTracks();const B=barLen(),Lp=T.loop;let i0,i1;if(Lp.o>Lp.i){i0=Lp.i;i1=Lp.o;}else{i0=Math.floor(tapePos()/B)*B;i1=i0+CH.bars*B;}
 i0=Math.max(0,Math.round(i0));i1=Math.min(T.len,Math.round(i1),i0+X.sampleRate*60);const n=i1-i0;if(n<64){toast('구간이 너무 짧아요');return false;}const d=new Float32Array(n);const any=T.tr.some(t=>t.solo);
 tr.forEach((list,t)=>{const s=T.tr[t];if(s.mute||(any&&!s.solo))return;const pn=s.pan,x=(pn<=0?pn+1:pn)*Math.PI/2,gl=Math.cos(x),gr=Math.sin(x),v=s.vol;
  list.forEach(([pg,a])=>{const o=pg*4096;if(o+4096<=i0||o>=i1)return;const st2=a.length>=8192;for(let k=0;k<4096;k++){const j=o+k-i0;if(j<0||j>=n)continue;const l=st2?a[2*k]:a[k],r=st2?a[2*k+1]:a[k];const L_=pn<=0?l+r*gl:l*gl,R_=pn<=0?r*gr:r+l*gr;d[j]+=(L_+R_)*.5*v;}});});
 return rsLoad(m,d,X.sampleRate,'tape '+(Lp.o>Lp.i?'루프 구간':CH.bars+'마디'));}
/* 실시간: 소스에 cap을 잇고, 다음 마디 경계부터 N마디를 표본 단위로 담는다. 멈춰 있으면 재생을 시작하고 끝나면 멈춘다 */
function resample(done){const m=App.rack[App.sel];if(CH.rs){CH.rs.cap.port.postMessage({t:'cap',on:false});return;}if(!smpOk(m))return;
 if(CH.src===8){rsTape(m).then(ok=>{done&&done(ok);typeof renderPerf==='function'&&renderPerf();});return;}
 const node=CH.src<0?App.safe:App.rack[CH.src]&&App.rack[CH.src].out;if(!node){toast('그 슬롯은 비어 있어요');return;}
 const cap=WK('cap');node.connect(cap);cap.connect(App.capSink);let started=false,pos0=T.stopPos;if(!isRunning()){started=true;if(T.armed)seqFree(true);else play();}
 const sr=X.sampleRate,B=barLen(),spd=T.clock==='tape'?Math.max(.1,T.spd||1):1;const t0=Math.max(X.currentTime+.04,T.aTime||0);const p0=posAt(t0);const nb=Math.ceil(p0/B-1e-6)*B;const at=t0+(nb-p0)/(sr*spd);const len=Math.round(CH.bars*B/spd);
 const rs=CH.rs={cap,m,started,pos0};const fin=(d,r)=>{if(CH.rs!==rs)return;CH.rs=null;clearTimeout(rs.to);try{node.disconnect(cap);}catch(e){}try{cap.disconnect();}catch(e){}if(rs.started){stop();if(!T.free)locate(pos0);}
  let ok=false;if(d&&d.length){const o=new Float32Array(d.length);for(let i=0;i<d.length;i++)o[i]=(d[i]+(r?r[i]:d[i]))*.5;ok=rsLoad(m,o,sr,rsSrcName(CH.src)+' '+CH.bars+'마디');}else toast('리샘플을 멈췄어요');done&&done(ok);typeof renderPerf==='function'&&renderPerf();};
 cap.port.onmessage=e=>{if(e.data.t==='cap')fin(e.data.d,e.data.r);};cap.port.postMessage({t:'cap',on:true,st:true,at,len,max:len/sr+2});
 rs.to=setTimeout(()=>{if(CH.rs===rs)cap.port.postMessage({t:'cap',on:false});},(at-X.currentTime+len/sr+3)*1000);
 toast(rsSrcName(CH.src)+' '+CH.bars+'마디를 담는 중 · 다음 마디부터');typeof renderPerf==='function'&&renderPerf();}
/* ---------- 액정: 자른 샘플이면 원본 파형 위에 조각 표식(끌어서 옮김), 조각을 누르면 그 패드 ---------- */
{const _smp=SCN.smp;SCN.smp=c=>{if(!c.m.chop){_smp(c);return;}chopScene(c);};}
function chopScene(c){const{g,x,y,w,h,m}=c;const C=m.chop,d=C.src,L=d.length,P=C.pts,n=P.length;const top=y+h*.14,hh=h*.86;const X_=p=>x+p/L*w;const sel=App.selPad;
 for(let i=0;i<n;i++){const a=X_(P[i]),b=X_(i+1<n?P[i+1]:L);g.fillStyle=i===sel?'#14263a':i%2?'#0c0c0c':'#000';g.fillRect(a,top,b-a,hh);}
 g.fillStyle=LC[0];const st=Math.max(1,Math.floor(L/w/16));for(let i=0;i<w;i+=2){let mx=0;const a=Math.floor(i/w*L),b=Math.floor((i+2)/w*L);for(let k=a;k<b;k+=st)mx=Math.max(mx,Math.abs(d[k]));g.fillRect(x+i,top+hh/2-mx*hh*.46,2,Math.max(1,mx*hh*.92));}
 c.evs.forEach(e=>{const pd=isDrum(m)?gmPad(m,e.n):e.n-36;if(pd<0||pd>=n)return;const pos=P[pd]+e.age*C.sr,end=pd+1<n?P[pd+1]:L;if(pos>end)return;g.fillStyle=`rgba(255,108,48,${Math.max(0,1-e.age/4)})`;g.fillRect(X_(pos),top,2,hh);});
 const hw=Math.max(12,w*.014),fh=h*.075;
 for(let i=0;i<n;i++){const mx=X_(P[i]);g.fillStyle=CH.drag===i?'#fff':LC[3];g.fillRect(mx-1,top,2,hh);g.fillRect(mx-1,top,Math.max(hw,fh*(i>8?1.5:1)),fh);DOT(g,String(i+1),mx+fh*.15,top+fh*.85,fh*.75,'#000','left');
  UI.hits.push({x:mx-hw*.6,y:top,w:hw*1.6,h:hh,drag:(px,py,ph)=>chopDrag(m,i,(px-x)/w*L,ph)});}
 for(let i=0;i<n;i++){const a=X_(P[i]),b=X_(i+1<n?P[i+1]:L);UI.hits.push({x:a,y:top,w:b-a,h:hh,fn:()=>chopTap(m,i)});}
 const sl=(((sel+1<n?P[sel+1]:L)-(P[sel]??0))/C.sr);g.fillStyle='rgba(0,0,0,.7)';g.fillRect(x,y,w,h*.12);
 DOT(g,('CHOP '+n+' '+({eq:'EVEN',tr:'ONSET',man:'MANUAL'}[C.mode]||'')+'  SL '+(sel+1)+(sel<n?' '+sl.toFixed(2)+'S':'')+'  '+(L/C.sr).toFixed(2)+'S').slice(0,40),x+w*.02,y+h*.09,h*.06,'#9ec3ff','left');}
/* ---------- 입력 면: audio 묶음의 sampler 탭 ---------- */
function chopBarHtml(m){const s=CH.src;return`<div class="pb sep" data-a="chdiv">÷ ${CH.div}</div><div class="pb" data-a="chsens">sens ${Math.round(CH.sens*100)}</div><div class="pb ${CH.fit?'on':''}" data-a="chfit">fit bpm</div>`+
 `<div class="pb sep o" data-a="chsrc">from ${rsSrcName(s)}</div><div class="pb" data-a="chbars">${CH.bars} bar${CH.bars>1?'s':''}</div>`;}
const CHA={chdiv:()=>{CH.div=CHDIV[(CHDIV.indexOf(CH.div)+1)%CHDIV.length];},chsens:()=>{CH.sens=CHSENS[(CHSENS.indexOf(CH.sens)+1)%CHSENS.length];},chfit:()=>{CH.fit^=1;},
 chsrc:()=>{const L=[-1,0,1,2,3,4,5,6,7,8].filter(s=>s<0||s===8||App.rack[s]);CH.src=L[(L.indexOf(CH.src)+1)%L.length];},chbars:()=>{CH.bars=CHBARS[(CHBARS.indexOf(CH.bars)+1)%CHBARS.length];}};
function chopBtns(m){const ok=m&&m.model.samp,ch=ok&&m.chop,dr=ok&&m.model.samp==='drum';const tgt=ok?'slot '+(m.slot+1)+(dr?' pad '+(App.selPad+1):''):'샘플러 슬롯';
 return[['eq','÷ '+CH.div+' even','똑같이 '+CH.div+'조각, 패드 1–'+CH.div],['tr','onset','어택을 찾아 자름 (감도 '+Math.round(CH.sens*100)+')'],['pat','→ pattern',ch?'조각을 차례로 치는 패턴 '+(m.cur+1):'자른 뒤에 씀'],
  ['rs',CH.rs?'■ stop':'● resample',CH.rs?'담는 중 · 누르면 멈춤':rsSrcName(CH.src)+' '+CH.bars+'마디 → '+tgt,!!CH.rs],['unchop','unchop',ch?'조각을 풀고 원본 하나로':'자른 샘플이 없음'],['undo','undo',CH.undo?(CH.undo.redo?'다시: ':'되돌리기: ')+CH.undo.what:'되돌릴 작업 없음'],
  ['trim','trim','시작·끝 표식 또는 앞뒤 무음을 잘라냄'],['norm','normalize','최고 레벨을 0dB 가까이로'],['rev','reverse','거꾸로'],['fin','fade in','앞 1/4을 서서히 키움'],['fout','fade out','뒤 1/4을 서서히 줄임'],['load','load file','오디오 파일을 '+tgt+'에']];}
function chopBuild(add,W,H,m){/* 좁은 화면(휴대폰 세로): 4칸 3줄, 설명 글은 뺀다 */const nar=W<600;const gap=Math.max(4,W*.005),cols=nar?4:6,rows=nar?3:2,bw=(W-gap*(cols-1))/cols,bh=(H-gap*(rows-1))/rows;
 chopBtns(m).forEach(([k,t,dsc,on],i)=>{const e=add('ab'+(on?' on':''),(i%cols)*(bw+gap),Math.floor(i/cols)*(bh+gap),bw,bh,nar?`<b>${t}</b>`:`<b>${t}</b><span>${dsc}</span>`,{chb:k});});}
function chopBtn(k){const m=App.rack[App.sel];switch(k){case 'eq':chopDo(m,'eq');break;case 'tr':chopDo(m,'tr');break;case 'pat':chopPattern(m);break;case 'rs':resample();break;case 'unchop':chopUndo(m);break;case 'undo':smpUndo();break;
 case 'load':if(smpOk(m))pickFile('audio/*,.wav,.aif,.aiff',false,async fs=>{try{await loadSamplerFiles(m,fs);renderPerf();}catch(e){toast('샘플을 읽을 수 없음');}});break;default:smpEdit(m,k);}renderPerf();}
