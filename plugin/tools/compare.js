/* JS(wk.js, tools/sim/ded.js) 와 C++(plugin/build/render) 비교
   node plugin/tools/compare.js [--sr 48000]
   - 모든 모델, 모든 프리셋을 같은 악구(36, 48, 43 액센트, 55)로 렌더해 peak, rms(dB 차), 음정(57번 음의 가장 큰 봉우리), NaN, 남은 보이스를 비교
   - 기본: JS의 Math.random을 C++와 같은 xorshift32로 바꿔 같은 난수 열로 비교한다(표본 단위로 거의 같아야 함)
   - --random: JS는 원래 Math.random. 초기 위상과 잡음이 달라 peak는 1~2dB, 가장 큰 봉우리는 배음이 바뀔 수 있다 */
const path=require('path'),fs=require('fs'),os=require('os'),{execFileSync}=require('child_process');
const ai=process.argv.indexOf('--sr');if(ai>0)process.env.SR=process.argv[ai+1];
const T=require(path.join(__dirname,'../../tools/sim/ded.js'));const{render,note,stats,spectrum,D,SR}=T;
const MODELS=['tb303','mini','juno','sh101','ms20','dx7'];
const PH=[...note(36,0,.35),...note(48,.5,.35),...note(43,1,.35,{ac:1}),...note(55,1.5,.6)];
const BIN=path.join(__dirname,'../build/render');const cpp=JSON.parse(execFileSync(BIN,['--all','--json','--sr',String(SR)],{maxBuffer:1<<26}).toString());
/* --seed: JS의 Math.random을 C++ Rng(xorshift32, 같은 시드)로 바꿔 같은 난수 열을 쓰게 한다. 렌더마다 처음으로 */
const SEEDED=!process.argv.includes('--random');let rs=0;const reseed=()=>{rs=0x2545F491;};
if(SEEDED)Math.random=()=>{rs^=rs<<13;rs>>>=0;rs^=rs>>>17;rs^=rs<<5;rs>>>=0;return rs/4294967296;};
const db=(a,b)=>20*Math.log10((a+1e-12)/(b+1e-12));
const rows=[];let bad=0;
for(const id of MODELS){const md=D.M.find(m=>m.id===id);const list=[['init',{}],...md.pre];
 list.forEach(([nm,pr],i)=>{const p=Object.assign(D.engDefaults(md.e),md.def,pr);
  reseed();const R=render(md.e,p,PH,4);const st=stats(R.l);const tail=stats(R.l,R.l.length-SR*.1|0);
  reseed();const Q=render(md.e,p,note(57,0,1.2),1.3);const f=spectrum(Q.l,SR*.1|0,16384).peak;
  const c=cpp.find(x=>x.id===id&&x.preset===i);
  /* 표본 단위 최대 차 (왼쪽 채널 전체) */
  const raw=path.join(os.tmpdir(),'caps_cmp.raw');execFileSync(BIN,['-m',id,'-p',String(i),'--sr',String(SR),'--raw',raw]);const b=new Float32Array(fs.readFileSync(raw).buffer.slice(0));
  let md2=0;for(let j=0;j<R.l.length;j++)md2=Math.max(md2,Math.abs(b[j]-R.l[j]));
  const dpk=db(c.pk,st.pk),drms=db(c.rms,st.rms),cents=1200*Math.log2(c.f/f);
  const okLvl=Math.abs(dpk)<=1.5&&Math.abs(drms)<=1;const okF=Math.abs(cents)<=10;
  const flag=(c.nan||R.nan?' NaN':'')+(okLvl?'':' level')+(okF?'':' pitch')+(c.vs>0&&c.tail<1e-4?' stuck':'');if(flag)bad++;
  rows.push([id+' / '+nm,st.pk,c.pk,dpk,st.rms,c.rms,drms,f,c.f,cents,R.vs+'/'+c.vs,flag,md2]);});}
const pad=(s,n)=>String(s).padEnd(n),num=(x,d)=>x.toFixed(d);
console.log(`sr ${SR}  ${SEEDED?'같은 난수 열':'JS는 Math.random 그대로'}  (dB = C++ 대비 JS, 음정 = 57번 음 가장 큰 봉우리)`);
console.log(pad('model / preset',32)+pad('pk js',8)+pad('pk c++',8)+pad('dB',7)+pad('rms js',8)+pad('rms c++',8)+pad('dB',7)+pad('f js',10)+pad('f c++',10)+pad('cent',6)+pad('vs',6)+pad('max|d|',10)+'flag');
for(const r of rows)console.log(pad(r[0],32)+pad(num(r[1],3),8)+pad(num(r[2],3),8)+pad(num(r[3],2),7)+pad(num(r[4],4),8)+pad(num(r[5],4),8)+pad(num(r[6],2),7)+pad(num(r[7],1),10)+pad(num(r[8],1),10)+pad(num(r[9],0),6)+pad(r[10],6)+pad(r[12].toExponential(1),10)+r[11]);
console.log(bad?`differ: ${bad}`:'all within tolerance');process.exitCode=bad?1:0;
