/* ---------------- MOS 6581 / 8580 SID (sd2) ----------------
   기준: MOS 6581 데이터시트(1982), Commodore 64 Programmer's Reference Guide 부록, Dag Lem의 reSID 문서와 주석에 적힌 측정 사실
   (ADSR 비율 카운터 주기, 지수 감쇠 구간, ADSR 지연 버그, 6581과 8580의 파형 DAC 영점 차이), Bob Yannes 인터뷰.
   코드는 새로 썼다(reSID 소스는 옮기지 않음).
   wk.js의 sid 엔진과 달라진 점(감사 결과):
   - 발진기: 24비트 누산기를 칩 클럭(PAL 985248Hz / NTSC 1022727Hz)마다 더한다. 표본마다 약 20사이클을 돌려 평균한다(예전: 표본마다 한 번, 접힘 큼)
   - 주파수 레지스터 16비트 정수: Fout = Fn·클럭/2^24 (예전: 실수 주파수)
   - 삼각파 = 누산기 bit23으로 접은 값, 링 모듈레이션은 bit23을 소스 보이스 bit23과 xor. 펄스 폭은 12비트 레지스터
   - 노이즈: 23비트 LFSR(탭 22, 17), 누산기 bit19가 올라갈 때마다 민다. 출력 8비트는 LFSR 비트 22,20,16,13,11,7,4,2
   - 결합 파형: 예전은 단순 AND(너무 크고 거칠다). 여기서는 출력 비트가 이웃 비트에 끌려 내려가는 아날로그 현상을 이웃 가중 평균과 문턱으로 근사해
     6581은 얇고 작게, 8580은 더 크게 나온다(실측 표 대신 모델: 근사)
   - ADSR: 15비트 비율 카운터, 주기 표 9…31251 사이클, 8비트 엔벨로프 카운터, 감쇠·릴리스는 지수 근사 구간(255/93/54/26/14/6)
     서스테인은 레벨×17. 게이트를 켜면 엔벨로프는 0이 아니라 지금 값에서 어택을 시작한다
   - ADSR 지연 버그: 비율 카운터는 새 주기보다 이미 크면 0x7fff까지 돌아야 맞는다(최대 약 33ms). 채널 상태를 노트 사이에 유지하므로 실기처럼 생긴다
   - 6581 파형 DAC 영점(0x380)이 가운데가 아니라 엔벨로프가 움직이면 직류가 같이 움직여 '툭' 소리가 난다. 8580은 영점이 가운데
   - 필터: 칩에 하나(3보이스 공유)인 2적분기 상태 변수 필터. 예전은 보이스마다 필터. 모드 비트 LP/BP/HP 조합, 공진 Q = 0.707 + res/15
     8580 컷오프는 FC에 거의 비례(30Hz–12kHz). 6581은 FC 아래쪽이 200Hz대에 머물다 위에서 급히 오르는 곡선(칩마다 다름, 거듭제곱 곡선 근사)
     6581은 적분기가 포화한다(tanh 근사)
   - 마스터 볼륨 4비트, C64 보드의 출력 RC(저역 약 16kHz, 고역 약 16Hz)
   - 채널 3개. 링·싱크 소스는 실기 배선(보이스 1←3, 2←1, 3←2) 또는 '비율' 모드(보이스 3을 3OFF로 끄고 변조용으로만 쓰는 기법을 보이스마다 따로 둔 근사)
   - 드라이버 동작: PWM 스윕, 필터 스윕, 아르페지오는 음악 드라이버처럼 프레임(PAL 50Hz, NTSC 60Hz)마다 레지스터를 바꾼다 */
const SDRATE=[9,32,63,95,149,220,267,313,392,977,1954,3126,3907,11720,19532,31251];
const SDCLK=[985248,1022727];
const SDWF=[1,2,4,8,3,5,6,7];
/* 결합 파형 표: [칩][파형 비트 3..7][4096]. 인덱스는 누산기 상위 12비트(삼각파 접기 전) */
const SDCW=[[],[]];
(()=>{/* lam: 이웃 영향 거리(비트), al: 이웃 비중, th: 문턱, ps: 펄스가 높을 때 끌어올리는 힘. 6581은 결합 파형이 톱니 대비 rms 약 0.2(얇고 작다), 8580은 약 1로 맞췄다 */
 const P=[{lam:1.1,al:.65,th:.85,ps:.75},{lam:1.9,al:.5,th:.62,ps:1}];
 for(let c=0;c<2;c++){const q=P[c];for(const wf of [3,5,6,7]){const t=new Uint16Array(4096);
  for(let i=0;i<4096;i++){const tri=((i&0x800)?(~i<<1):(i<<1))&0xffe,saw=i;const bits=[];let cnt=0;
   for(let b=0;b<12;b++){let s=0;cnt=0;if(wf&1){s+=(tri>>b)&1;cnt++;}if(wf&2){s+=(saw>>b)&1;cnt++;}if(wf&4){s+=q.ps;cnt++;}bits.push(s/cnt);}
   let o=0;for(let b=0;b<12;b++){let ws=0,acc=0;for(let j=0;j<12;j++){if(j===b)continue;const w=Math.exp(-Math.abs(b-j)/q.lam);ws+=w;acc+=w*bits[j];}
    const v=bits[b]*(1-q.al)+q.al*acc/ws;if(v>=q.th&&bits[b]>0)o|=1<<b;}t[i]=o;}SDCW[c][wf]=t;}}})();
function sdCh(){return{acc:0,lf:0x7ffff8,b19:0,env:0,rc:0,ec:0,ep:1,st:2,hz:true,gate:0,owner:null,mac:0,out:0};}
function sdI(v,p,S){const H=sdH(S);v.S=S;
 /* 채널 고르기: 쉬는 채널(주인이 없거나 떼어졌거나 죽은) 중 가장 먼저, 없으면 가장 오래된 주인 것 */
 let best=-1,ba=1e18;for(let i=0;i<3;i++){const o=H.ch[i].owner;const free=!o||o.dead||o.kill;const sc=free?-1e9+i:(o.rel?-1e6:0)+o.age;if(sc<ba){ba=sc;best=i;}}
 const c=H.ch[best];if(c.owner&&c.owner!==v)c.owner.dead=true;c.owner=v;v.ci=best;v.c=c;v.mac=0;v.q=0;
 /* 게이트 켬: 상태만 어택으로, 카운터들은 그대로(지연 버그와 엔벨로프 연속) */
 c.gate=1;c.st=0;c.hz=false;
 if(!S.vs.some(x=>!x.rel&&!x.dead&&x!==v))H.fc=p.fc??1024;/* 필터 스윕은 새 악구(다른 건반이 없을 때)에서 다시 */}
function sdRel(v){if(v.c&&v.c.owner===v){v.c.gate=0;v.c.st=2;}}
function sdRT(v){if(v.c&&v.c.owner===v){v.c.gate=1;v.c.st=0;v.c.hz=false;}}
function sdH(S){if(!S.sdH)S.sdH={ch:[sdCh(),sdCh(),sdCh()],bus:new Float32Array(128),i:-1,fl:0,fb:0,fc:1024,fr:0,frame:0,arpI:0,arpC:0,held:[],lp:0,hp:0,hx:0,pwc:0,pwm:0,cyc:20,cacc:0};return S.sdH;}
function sdR(v,p,k,S){const H=sdH(S);const c=v.c;if(!c||c.owner!==v){v.dead=true;return 0;}glide(v,p,k);
 let note=v.cn;let mute=false;if((p.arpf|0)>0&&!v.rel){const hv=H.held;if(hv.length>1){if(hv[0]!==v)mute=true;else note=hv[H.arpI%hv.length].n+(v.cn-v.n);}}
 const clk=SDCLK[p.sclk|0],cyc=H.cyc;
 let Fn=Math.min(65535,Math.round(mtof(note+(p.tune||0)+S.lfo*(p.vib||0)*.5+S.bend)*16777216/clk));
 const wf=SDWF[p.wf|0]??2,chip=(p.chip|0)?1:0;const pw=cl(Math.round((p.pw??2048)+H.pwm),0,4095);
 const ring=(p.ring|0)>0,sync=(p.sync|0)>0,ratio=(p.mods|0)===1;
 let Fm=0,src=null;if(ratio){const r=[.5,1,1.5,2,3,4,5,7][p.mr|0];
  /* 싱크: 들리는 발진기를 비율만큼 올리고 숨은 소스가 음높이(실기에서 소스 보이스가 음정, 싱크된 보이스가 음색). 링만: 소스를 비율만큼 */
  if(sync){Fm=Fn;Fn=Math.min(65535,Math.round(Fn*r));}else Fm=Math.min(65535,Math.round(Fn*r));}else src=H.ch[(v.ci+2)%3];
 const per=[SDRATE[p.sa|0],SDRATE[p.sd|0],SDRATE[p.sr|0]],sus=(p.ss|0)*17;const tb=SDCW[chip][wf];const wz=chip?0x800:0x380;
 let sum=0;
 for(let t=0;t<cyc;t++){
  /* 변조 소스 누산기(비율 모드는 자기 그림자 발진기, 실기 모드는 앞 채널. 앞 채널은 같은 표본 안에서 이미 돌았거나 곧 돈다: 1표본 이내 어긋남은 근사) */
  let smsb=0,sover=false;if(ratio){const m0=v.mac;v.mac=(m0+Fm)&0xffffff;smsb=v.mac&0x800000;sover=!(m0&0x800000)&&smsb;}else{smsb=src.acc&0x800000;sover=src.ov;}
  const a0=c.acc;let a=(a0+Fn)&0xffffff;if(sync&&sover)a=0;c.acc=a;c.ov=!(a0&0x800000)&&(a&0x800000);
  /* 노이즈: bit19가 0→1 */
  const b19=a&0x80000;if(b19&&!c.b19){const l=c.lf;c.lf=((l<<1)|(((l>>22)^(l>>17))&1))&0x7fffff;}c.b19=b19;
  let out;const hi=a>>>12;
  if(wf===8){const l=c.lf;out=(((l>>22)&1)<<11)|(((l>>20)&1)<<10)|(((l>>16)&1)<<9)|(((l>>13)&1)<<8)|(((l>>11)&1)<<7)|(((l>>7)&1)<<6)|(((l>>4)&1)<<5)|(((l>>2)&1)<<4);}
  else{const msb=ring?((a^smsb)&0x800000):(a&0x800000);
   if(wf===1)out=((msb?~a:a)>>>11)&0xffe;else if(wf===2)out=hi;else if(wf===4)out=hi>=pw?0xfff:0;
   else{const idx=ring&&(wf&1)?((hi&0x7ff)|(msb?0x800:0)):hi;out=tb[idx];if((wf&4)&&hi<pw)out=0;}}
  /* ADSR 비율 카운터(15비트). 지금 주기보다 크면 넘쳐서 돌아와야 맞는다 */
  const rp=per[c.st];if(++c.rc&0x8000)c.rc=(c.rc+1)&0x7fff;
  if(c.rc===rp){c.rc=0;
   if(c.st===0||++c.ec===c.ep){c.ec=0;if(!c.hz){
    if(c.st===0){c.env=(c.env+1)&0xff;if(c.env===0xff)c.st=1;}else if(c.st===1){if(c.env!==sus)c.env=(c.env-1)&0xff;}else c.env=(c.env-1)&0xff;
    const e=c.env;if(e===0xff)c.ep=1;else if(e===0x5d)c.ep=2;else if(e===0x36)c.ep=4;else if(e===0x1a)c.ep=8;else if(e===0x0e)c.ep=16;else if(e===0x06)c.ep=30;else if(e===0){c.ep=1;c.hz=true;}}}}
  sum+=(out-wz)*c.env;}
 const x=mute?0:sum/cyc/(2048*255)*.55;
 if(v.rel&&c.env===0&&c.st===2){if(++v.q>SR*.05)v.dead=true;}else v.q=0;
 /* 필터로 가는 보이스는 칩 필터 버스로, 나머지는 바로 */
 if((p.fmode|0)>0){H.bus[H.i]+=x;return 0;}
 return x*.7071;}
/* 블록 후처리: 공유 필터, 마스터 볼륨, 보드 RC */
function sdPost(S,p,k,L,R,n){const H=sdH(S);const chip=p.chip|0;const fm=p.fmode|0;const mode=[0,1,2,4,3,5,6,7][fm];
 const fc=cl(H.fc,0,2047);const f=chip?30+fc*5.8:220+17780*Math.pow(fc/2047,3.2);const g=Math.tan(Math.PI*Math.min(f,SR*.45)*ISR);const kq=1/(.707+(p.fres|0)/15);
 const vol=(p.svol??15)/15;const sat=chip?0:1;let lp=H.fl,bp=H.fb;
 for(let i=0;i<n;i++){let x=H.bus[i];H.bus[i]=0;
  if(fm>0){/* TPT 상태 변수 필터. 6581은 적분기 상태가 포화 */
   const hpv=(x-(kq+g)*bp-lp)/(1+g*(kq+g));const b1=g*hpv+bp;const l1=g*b1+lp;bp=sat?Math.tanh(b1*1.4+g*hpv)/1.4:b1+g*hpv;lp=sat?Math.tanh((l1+g*b1)*1.2)/1.2:l1+g*b1;
   x=((mode&1)?l1:0)+((mode&2)?b1:0)+((mode&4)?hpv:0);}
  x=x*.7071*vol;L[i]+=x;R[i]+=x;
  /* C64 보드 출력: 저역 약 16kHz, 고역(커플링) 약 16Hz */
  let y=(L[i]+R[i])*.5;H.lp+=(y-H.lp)*k.sdLp;H.hp=.99791*(H.hp+H.lp-H.hx);H.hx=H.lp;L[i]=R[i]=H.hp;}
 H.fl=lp;H.fb=bp;}
Object.assign(ENG,{sd2:[sdI,sdR,sdRel,sdRT]});POLY.sd2=3;
HOOK.sd2={prep(S,p,k,n){const H=sdH(S);H.i=-1;H.held=S.vs.filter(x=>!x.rel&&!x.dead&&!x.kill);k.sdLp=1-Math.exp(-2*Math.PI*16000*ISR);H.clk=SDCLK[p.sclk|0];if(H.fc===undefined)H.fc=p.fc??1024;},
 lfo(S,p){const H=sdH(S);H.i++;H.cacc=(H.cacc||0)+H.clk*ISR;H.cyc=H.cacc|0;H.cacc-=H.cyc;
  /* 드라이버 프레임: PAL 50Hz, NTSC 60Hz */
  H.fr+=((p.sclk|0)?60:50)*ISR;if(H.fr>=1){H.fr-=1;
   if((p.arpf|0)>0&&++H.arpC>=(p.arpf|0)){H.arpC=0;H.arpI++;}
   /* PWM 스윕: 레지스터 단위 삼각 */
   const d=p.pwm||0;if(d>0){H.pwc+=(p.pwr??1)/((p.sclk|0)?60:50);H.pwm=d*(1-4*Math.abs((H.pwc%1)-.5));}else H.pwm=0;
   /* 필터 스윕: 프레임마다 FC에 더한다 */
   const sw=p.fsw||0;if(sw)H.fc=cl(H.fc+sw,0,2047);else H.fc=p.fc??1024;}},
 post:sdPost};
