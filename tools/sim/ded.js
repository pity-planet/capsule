/* 전용 엔진 오프라인 검증 (tb3, mgd, jn6, sh1, ms2, dx7)
   node tools/sim/ded.js <엔진> [--wav]
   - 모델 프리셋마다 짧은 악구를 렌더해 최대 레벨, rms, NaN, 릴리스 뒤 남은 보이스를 본다
   - 엔진별 CHECK: 필터 자기 발진(오실레이터 끄고 공진 최대), 음정, 엔벨로프 시간 등 수치 확인
   - --wav: out/ded_*.wav 저장. 스펙트로그램은 spec_ded.py
   소리를 듣는 것이 아니라 수치만 본다. 최종 판단은 귀로 한다. */
const fs=require('fs'),path=require('path'),vm=require('vm');
global.sampleRate=+(process.env.SR||48000);global.currentTime=0;
global.AudioWorkletProcessor=class{constructor(){this.port={postMessage(){},onmessage:null};}};
const P={};global.registerProcessor=(n,c)=>P[n]=c;
/* wk.js와 eng/*.js(엔진 확장)를 빌드와 같은 순서로 이어 붙여 실행 */
{const R=path.join(__dirname,'../..');const fl=fs.existsSync(path.join(R,'eng'))?fs.readdirSync(path.join(R,'eng')).filter(f=>f.endsWith('.js')&&!f.endsWith('.defs.js')).sort().map(f=>path.join(R,'eng',f)):[];
 const src=[path.join(R,'wk.js'),...fl].map(f=>fs.readFileSync(f,'utf8')).join('\n');new Function('sampleRate','currentTime','AudioWorkletProcessor','registerProcessor',src.replace(/\bcurrentTime\b/g,'globalThis.currentTime'))(sampleRate,0,global.AudioWorkletProcessor,global.registerProcessor);}
const D={console,Math};vm.createContext(D);
vm.runInContext([path.join(__dirname,'../../defs.js'),...(fs.existsSync(path.join(__dirname,'../../eng'))?fs.readdirSync(path.join(__dirname,'../../eng')).filter(f=>f.endsWith('.defs.js')).sort().map(f=>path.join(__dirname,'../../eng',f)):[])].map(f=>fs.readFileSync(f,'utf8')).join('\n')+';this.M=M;this.engDefaults=engDefaults;this.spec=spec;this.dxP=typeof dxP!=="undefined"?dxP:null;',D);
const SR=sampleRate;const OUT=path.join(__dirname,'out');

function render(e,p,evs,dur){const S=new P.synth();S.msg({t:'eng',e,p:Object.assign({bpm:120},p)});
 for(const ev of evs)S.msg(Object.assign({t:'ev'},ev));const nb=Math.ceil(dur*SR/128),L=new Float32Array(128),R=new Float32Array(128);
 const l=new Float32Array(nb*128),r=new Float32Array(nb*128);let nan=false;
 for(let b=0;b<nb;b++){global.currentTime=b*128/SR;S.process([[]],[[L,R]]);for(let i=0;i<128;i++){if(!Number.isFinite(L[i])||!Number.isFinite(R[i]))nan=true;l[b*128+i]=L[i];r[b*128+i]=R[i];}}
 global.currentTime=0;return{l,r,nan,vs:S.vs.length,S};}
const note=(n,t,d,o)=>[Object.assign({k:'on',n,v:.85,at:t},o||{}),{k:'off',n,at:t+d}];
function stats(x,a,b){a=a||0;b=b||x.length;let pk=0,s=0,dc=0;for(let i=a;i<b;i++){const v=x[i];pk=Math.max(pk,Math.abs(v));s+=v*v;dc+=v;}const n=b-a;return{pk,rms:Math.sqrt(s/n),dc:dc/n};}
function fft(re,im){const n=re.length;for(let i=1,j=0;i<n;i++){let bit=n>>1;for(;j&bit;bit>>=1)j^=bit;j^=bit;if(i<j){[re[i],re[j]]=[re[j],re[i]];[im[i],im[j]]=[im[j],im[i]];}}
 for(let len=2;len<=n;len<<=1){const a=-2*Math.PI/len,wr=Math.cos(a),wi=Math.sin(a);for(let i=0;i<n;i+=len){let cr=1,ci=0;for(let j=0;j<len/2;j++){const ur=re[i+j],ui=im[i+j],vr=re[i+j+len/2]*cr-im[i+j+len/2]*ci,vi=re[i+j+len/2]*ci+im[i+j+len/2]*cr;re[i+j]=ur+vr;im[i+j]=ui+vi;re[i+j+len/2]=ur-vr;im[i+j+len/2]=ui-vi;const t=cr*wr-ci*wi;ci=cr*wi+ci*wr;cr=t;}}}}
/* 스펙트럼: 가장 큰 봉우리(포물선 보간), 무게 중심, 배음 레벨(dB, 기본음 기준) */
function spectrum(x,a,n,f0,fmin,fmax){n=n||16384;const re=new Float64Array(n),im=new Float64Array(n);for(let i=0;i<n;i++){const w=.5-.5*Math.cos(2*Math.PI*i/n);re[i]=(x[a+i]||0)*w;}fft(re,im);
 const m=new Float64Array(n/2);const i0=Math.max(1,Math.round((fmin||0)*n/SR));let bi=i0,num=0,den=0;for(let i=1;i<n/2;i++){m[i]=Math.hypot(re[i],im[i]);if(i>=i0&&(!fmax||i*SR/n<=fmax)&&m[i]>m[bi])bi=i;num+=i*m[i];den+=m[i];}
 const y0=m[bi-1],y1=m[bi],y2=m[bi+1]||0;const d=(y0-y2)/(2*(y0-2*y1+y2)||1);const peak=(bi+d)*SR/n;const cen=num/(den||1)*SR/n;
 let harm=null;if(f0){harm=[];const ref=bandMax(m,f0,n);for(let h=1;h<=8;h++)harm.push(+(20*Math.log10((bandMax(m,f0*h,n)+1e-12)/(ref+1e-12))).toFixed(1));}
 return{peak,cen,harm};}
function bandMax(m,f,n){const c=Math.round(f*n/SR);let v=0;for(let i=Math.max(1,c-3);i<=Math.min(m.length-1,c+3);i++)v=Math.max(v,m[i]);return v;}
function wav(name,l,r){fs.mkdirSync(OUT,{recursive:true});const N=l.length,b=Buffer.alloc(44+N*4);b.write('RIFF',0);b.writeUInt32LE(36+N*4,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(2,22);b.writeUInt32LE(SR,24);b.writeUInt32LE(SR*4,28);b.writeUInt16LE(4,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(N*4,40);
 for(let i=0;i<N;i++){b.writeInt16LE(Math.max(-32767,Math.min(32767,Math.round(l[i]*30000))),44+i*4);b.writeInt16LE(Math.max(-32767,Math.min(32767,Math.round(r[i]*30000))),46+i*4);}fs.writeFileSync(path.join(OUT,name+'.wav'),b);}
const ftom=f=>69+12*Math.log2(f/440);
const cents=(f,ref)=>Math.round(1200*Math.log2(f/ref));
/* 모델 프리셋 렌더: 엔진을 쓰는 모델의 기본값과 프리셋 전부 */
function presets(e,phrase,dur,saveWav){const bad=[];const ms=D.M.filter(m=>m.e===e);
 for(const md of ms){const list=[['init',{}],...md.pre];list.forEach(([nm,pr],i)=>{const p=Object.assign(D.engDefaults(e),md.def,pr);const R=render(e,p,phrase,dur);const st=stats(R.l);const tail=stats(R.l,R.l.length-SR*.1|0);
  /* 끝에 보이스가 남았는데 소리가 거의 없으면 안 죽는 보이스(버그), 소리가 들리면 긴 릴리스(정보) */
  const flag=R.nan?'NaN':st.pk<.005?'quiet':st.pk>1.5?'loud':R.vs>0&&tail.pk<1e-4?'stuck voice '+R.vs:'';const info=R.vs>0&&!flag?'  (긴 릴리스, 끝 레벨 '+tail.pk.toFixed(4)+')':'';if(flag)bad.push(md.id+'/'+nm+' '+flag);
  console.log(`  ${(md.id+' / '+nm).padEnd(34)} pk ${st.pk.toFixed(3)} rms ${st.rms.toFixed(3)} dc ${st.dc.toFixed(4)} vs ${R.vs}${flag?'  <<< '+flag:''}${info}`);
  if(saveWav)wav('ded_'+md.id+'_'+String(i).padStart(2,'0'),R.l,R.r);});}
 return bad;}
module.exports={render,note,stats,spectrum,wav,presets,ftom,cents,D,SR,P};

/* ---------- 엔진별 검사 ---------- */
const CHECK={};
function base(e,id,over){const md=D.M.find(m=>m.id===id);return Object.assign(D.engDefaults(e),md?md.def:{},over||{});}
/* 자기 발진: 오실레이터 입력 없이 공진만 최대로 올렸을 때 남는 사인파의 레벨과 주파수 */
function selfOsc(e,p,n,label){const R=render(e,p,note(n,0,1.6),1.8);const a=SR*1|0;const st=stats(R.l,a,a+16384);const sp=spectrum(R.l,a,16384);
 console.log(`  self-osc ${label.padEnd(24)} rms ${st.rms.toFixed(4)} peak ${sp.peak.toFixed(1)}Hz${R.nan?' NaN':''}`);return{rms:st.rms,f:sp.peak,nan:R.nan};}
function pitch(e,p,n,label){const R=render(e,p,note(n,0,1.2),1.3);const a=SR*.5|0;const sp=spectrum(R.l,a,32768,mtof(n));const st=stats(R.l,a,a+32768);
 console.log(`  pitch ${label.padEnd(27)} note ${n} want ${mtof(n).toFixed(2)}Hz peak ${sp.peak.toFixed(2)}Hz (${cents(sp.peak,mtof(n))}c) rms ${st.rms.toFixed(3)} harm ${sp.harm.join(' ')}`);return sp;}
const mtof=n=>440*Math.pow(2,(n-69)/12);
module.exports.selfOsc=selfOsc;module.exports.pitch=pitch;module.exports.base=base;module.exports.CHECK=CHECK;
const PH=[...note(36,0,.35),...note(48,.5,.35),...note(43,1,.35,{ac:1}),...note(55,1.5,.6)];
if(require.main===module){const e=process.argv[2];const w=process.argv.includes('--wav');
 const chk=path.join(__dirname,'ded-'+e+'.js');if(fs.existsSync(chk))require(chk)(module.exports);
 console.log('['+e+'] presets');const bad=presets(e,PH,4,w);
 if(CHECK[e]){console.log('['+e+'] checks');const r=CHECK[e]();if(r&&r.length)bad.push(...r);}
 console.log(bad.length?'BAD\n '+bad.join('\n '):'OK');process.exitCode=bad.length?1:0;}
