/* ---------------- tape synths: dna (tdn) ----------------
   기준: OP-1 설명서 "cpu id noise synthesis", 노브 filter, wave number, wave modifier, noise.
     2013년 OS 업데이트 발표(Sonic Charge의 Magnus Lidström과 함께 만듦): 기기마다 다른 Blackfin 프로세서 64비트 ID에서 파형을 만든다.
     거친 팩스 소리부터 화음이 되는 음색까지
   - "CPU ID": 이 앱에서는 고정된 64비트 값 하나(TDN_ID). 실기처럼 기기마다 다르게 하지는 않는다(저장한 곡이 어디서나 같게)
   - wave number(0–99): ID와 번호로 xorshift를 씨 삼아 데이터 바이트를 뽑고, 바이트마다 일정 길이로 유지한 계단 파형 한 주기(256표본)를 만든다.
     계단 수는 번호에 따라 4, 8, 16, 32, 64. FFT로 직류를 빼고 배음 제한 4단계(96, 32, 12, 4배음)를 미리 만들어 음높이에 맞춰 고른다
   - wave modifier: 앞 절반은 다음 번호 파형으로 섞기, 뒤 절반은 읽는 위치의 비트를 XOR로 뒤섞기(데이터를 다르게 읽음)
   - noise: 음높이 16배로 갱신하는 LFSR 잡음 섞기 + 주기마다 확률적으로 다른 파형 조각을 읽기(공격적인 데이터 소리)
   - filter: 2극 저역 통과(60Hz–18kHz, 키 팔로 1/2, 공진 고정)
   - 근사: 파형 생성 방식 전체(실기 알고리즘은 공개되지 않음), 계단 수, modifier와 noise의 동작, 필터 종류 */
const TDN_ID=[0x5f3759df,0x1b873593];const TDN_H=[96,32,12,4];const TDN={};
function tdnWave(n){n=((n|0)%100+100)%100;if(TDN[n])return TDN[n];let s=(TDN_ID[0]^Math.imul(n+1,0x9e3779b9))|0,t=TDN_ID[1]^Math.imul(n+7,0x85ebca6b);
 const rnd=()=>{s^=s<<13;s^=s>>>17;s^=s<<5;t=(t+0x6d2b79f5)|0;return(((s^t)>>>0)&255)/127.5-1;};
 const steps=[4,8,16,32,64][n%5],N=256,raw=new Float64Array(N);let b=0;for(let i=0;i<N;i++){if(i%(N/steps)===0)b=rnd();raw[i]=b;}
 const mips=TDN_H.map(H=>{const re=Float64Array.from(raw),im=new Float64Array(N);fft(re,im,false);for(let i=0;i<N;i++){const h=i<=N/2?i:N-i;if(h===0||h>H){re[i]=0;im[i]=0;}}fft(re,im,true);
  let pk=1e-9;for(let i=0;i<N;i++)pk=Math.max(pk,Math.abs(re[i]));const o=new Float32Array(N+1);for(let i=0;i<N;i++)o[i]=re[i]/pk;o[N]=o[0];return o;});
 return TDN[n]=mips;}
function tdnRd(T,x){const i=x|0,f=x-i;return T[i]+(T[i+1]-T[i])*f;}
function tdnI(v){v.ph=Math.random();v.f=new VSVF();v.nc=0;v.nh=0;v.jo=0;v.rs=(Math.random()*4294967295)|0;v.cc=0;v.g=.1;v.mi=0;v.lf=0;}
function tdnR(v,p,k,S){const e=tpA(v,k);if(e<0)return 0;const nt=tpN(v,p,k,S);const f0=mtof(nt),d=f0*ISR;
 if(v.cc--<=0){v.cc=15;const mh=.45*SR/f0;let mi=0;while(mi<3&&TDN_H[mi]>mh)mi++;v.mi=mi;
  v.g=Math.tan(Math.PI*cl(60*Math.pow(2,(p.nfl??.6)*8.2+(nt-60)/24),20,SR*.45)*ISR);}
 const wn=p.nwn|0,md=p.nwm??0,nz=p.nnz??0;
 let ph=v.ph+d;if(ph>=1){ph-=1;v.jo=Math.random()<nz*.6?Math.floor(Math.random()*256):0;}v.ph=ph;
 let ix=(ph*256+v.jo)%256;
 if(md>.5){const m=Math.floor((md-.5)*2*31.99)+1;ix=(((ix|0)>>3)^m)<<3|(ix&7);ix+=(ph*256)%1;ix%=256;}
 const A=tdnWave(wn)[v.mi];let x=tdnRd(A,ix);
 if(md>0){const u=Math.min(1,md*2);if(u>0){const B=tdnWave(wn+1)[v.mi];x=x*(1-u)+tdnRd(B,ix)*u;}}
 if(nz>0){v.nc+=d*16;if(v.nc>=1){v.nc-=Math.floor(v.nc);v.nh=tpRnd(v);}x=x*(1-nz*.7)+v.nh*nz;}
 const y=v.f.run(x,v.g,.9);
 return y*e*tpVel(v)*.4;}
Object.assign(ENG,{tdn:[tdnI,tdnR]});POLY.tdn=8;
