/* ---------------- AY-3-8910 / YM2149 (ay8) ----------------
   기준: General Instrument AY-3-8910 데이터시트, Yamaha YM2149 데이터시트, Peter Sovietov의 ayumi(MIT, https://github.com/true-grue/ayumi)
   의 측정 DAC 표와 카운터 구조, MAME ay8910.cpp 설명.
   wk.js의 psg 엔진과 달라진 점(감사 결과):
   - 칩을 내부 틱(클럭/8) 단위로 돌린다. 표본마다 4–5틱을 돌려 평균(상자 필터)으로 줄인다. 예전에는 표본마다 위상 하나라 높은 음에서 접힘이 심했다
   - 톤 주기 TP는 12비트 정수(클럭/(16·TP)). 높은 음에서 실기처럼 음정이 계단으로 어긋난다
   - 노이즈: 17비트 LFSR, 되먹임 bit0 xor bit3, 16·NP 클럭마다 한 번 민다. 노이즈 발생기는 칩 하나에 하나라 보이스가 같은 노이즈를 쓴다
   - 하드웨어 엔벨로프: R13 모양 16가지 전부(예전 6가지). 주기 레지스터 EP(16비트), 한 바퀴 256·EP 클럭. 톤 주기에 묶는 모드(버저 베이스)는
     EP = round(TP·비율/16)으로 정수 레지스터 값을 써서 실기처럼 맥놀이가 생긴다. 예전은 톤 주파수를 실수로 나눠 맥놀이가 없었다
   - 볼륨: ayumi의 측정 DAC 표(AY 16단, YM 32단). 고정 볼륨은 YM에서 2v+1 칸. 예전 AY 표는 출처 불명, YM 표는 1.5dB 등간격이었다
   - 소프트 엔벨로프: 음악 드라이버처럼 프레임(50/60Hz)마다 4비트 볼륨 레지스터를 바꾼다(실기 곡에서 들리는 계단식 페이드)
   - 칩 아르페지오: 트래커처럼 프레임마다 다음 음으로
   - 채널 3개(칩 하나). 스테레오는 mono, ABC(ZX 펜타곤, CPC), ACB
   근사: 보이스마다 엔벨로프 발생기를 따로 둔다(실기는 칩 하나에 하나라 세 채널이 공유). 출력 아날로그 필터는 20Hz 커플링만 */
const AYDAC=[0,0,0.00999465934234,0.00999465934234,0.0144502937362,0.0144502937362,0.0210574502174,0.0210574502174,0.0307011520562,0.0307011520562,0.0455481803616,0.0455481803616,0.0644998855573,0.0644998855573,0.107362478065,0.107362478065,0.126588845655,0.126588845655,0.20498970016,0.20498970016,0.292210269322,0.292210269322,0.372838941024,0.372838941024,0.492530708782,0.492530708782,0.635324635691,0.635324635691,0.805584802014,0.805584802014,1,1];
const YMDAC=[0,0,0.00465400167849,0.00772106507973,0.0109559777218,0.0139620050355,0.0169985503929,0.0200198367285,0.024368657969,0.029694056611,0.0350652323186,0.0403906309606,0.0485389486534,0.0583352407111,0.0680552376593,0.0777752346075,0.0925154497597,0.111085679408,0.129747463188,0.148485542077,0.17666895552,0.211551079576,0.246387426566,0.281101701381,0.333730067903,0.400427252613,0.467383840696,0.53443198291,0.635172045472,0.75800717174,0.879926756695,1];
/* R13 모양: [첫 구간, 둘째 구간], 0 내려감 1 올라감 2 위에 머묾 3 아래에 머묾 (ayumi 표) */
const AYSH=[[0,3],[0,3],[0,3],[0,3],[1,3],[1,3],[1,3],[1,3],[0,0],[0,3],[0,1],[0,2],[1,1],[1,2],[1,0],[1,3]];
const AYCLK=[1e6,1773400,1789773,2e6];
function ayEnvReset(v){v.eseg=0;ayEnvSeg(v);}
function ayEnvSeg(v){const h=AYSH[v.esh][v.eseg];v.ev=(h===0||h===2)?31:0;}
function ayI(v,p,S){v.S=S;v.tc=0;v.tb=0;v.ec=0;v.esh=(p.esh|0)&15;ayEnvReset(v);v.st=1;v.se=0;v.dc=0;v.dcx=0;aySoft(v,p,1/((p.frm|0)?60:50));v.frv=v.se;/* 드라이버가 건반을 받은 프레임에 첫 볼륨을 쓴다 */
 /* 채널 배정: 칩 채널 A, B, C를 돌아가며. 스테레오 배치 */
 const ch=S.ayCh=((S.ayCh??-1)+1)%3;v.ch=ch;const st=p.ster|0;const pos=st===0?0:st===1?[-1,0,1][ch]:[-1,1,0][ch];const a=(pos*.8+1)*Math.PI/4;v.pl=Math.cos(a);v.pr=Math.sin(a);}
function ayRel(v){v.st=4;}
function ayRT(v){v.st=1;v.esh=(v.S&&v.S.p?v.S.p.esh|0:v.esh)&15;ayEnvReset(v);}
/* 소프트 엔벨로프(드라이버): 0..1. 프레임마다만 레지스터에 쓰인다 */
function aySoft(v,p,dt){switch(v.st){case 1:v.se+=dt/Math.max(.001,p.a??.002);if(v.se>=1){v.se=1;v.st=2;}break;
 case 2:{const s=p.s??1;v.se-=dt*(1-s)/Math.max(.001,p.d??.3);if(v.se<=s){v.se=s;v.st=3;}break;}
 case 4:v.se-=dt/Math.max(.001,p.r??.1);if(v.se<=0){v.se=0;v.st=0;}break;}}
function ayR(v,p,k,S){glide(v,p,k);
 const H=S.ayH;if(!H)return 0;
 /* 칩 아르페지오: 누른 보이스 중 가장 오래된 것이 음을 돌아가며 내고, 나머지는 쉰다 */
 let note=v.cn;if((p.arpf|0)>0&&!v.rel){const hv=H.held;if(hv.length>1){if(hv[0]!==v)return 0;note=hv[H.arpI%hv.length].n+(v.cn-v.n);}}
 aySoft(v,p,ISR);if(H.frame)v.frv=v.se;/* 레지스터 갱신은 프레임마다 */
 if(v.st===0){v.dead=true;return 0;}
 const ym=(p.chip|0)===1,dac=ym?YMDAC:AYDAC,clk=H.clk;
 const f=mtof(note+(p.tune||0)+S.lfo*(p.vib||0)*.5+S.bend);let TP=Math.round(clk/(16*f));TP=TP<1?1:TP>4095?4095:TP;
 let EP;if((p.emd|0)===0)EP=Math.max(1,Math.min(65535,Math.round(p.ep??500)));else EP=Math.max(1,Math.min(65535,Math.round(TP*[1,2,4,8,16,32][p.er|0]/16)));
 const hwe=(p.hwe|0)>0,vsen=1-(p.vsen??.5)*(1-v.vel);const fix=Math.round(cl((p.lvl??15)*v.frv*vsen,0,15));
 const toff=(p.ton??1)>0?0:1,noff=(p.non|0)>0?0:1;const nt=H.nt,NB=H.nb;let sum=0;
 for(let t=0;t<nt;t++){
  /* 톤: 틱(클럭/8)마다 카운터, TP에 닿으면 뒤집는다 → 주기 16·TP 클럭 */
  if(++v.tc>=TP){v.tc=0;v.tb^=1;}
  /* 엔벨로프: 틱마다, EP에 닿으면 32단 중 한 칸 */
  if(hwe&&++v.ec>=EP){v.ec=0;const h=AYSH[v.esh][v.eseg];if(h===0){if(--v.ev<0){v.eseg^=1;ayEnvSeg(v);}}else if(h===1){if(++v.ev>31){v.eseg^=1;ayEnvSeg(v);}}}
  const bit=(v.tb|toff)&(NB[t]|noff);
  sum+=bit?dac[hwe?v.ev:fix*2+1]:0;}
 let y=nt?sum/nt:0;if(hwe&&v.frv<=0&&v.st!==1)y=0;/* M 비트 모드: 드라이버가 뗀 뒤 소프트 엔벨로프가 끝나면 볼륨 0을 쓴다 */
 v.dc=y-v.dcx+.9974*v.dc;v.dcx=y;/* 출력 커플링 약 20Hz */
 return v.dc*.5;}
Object.assign(ENG,{ay8:[ayI,ayR,ayRel,ayRT]});POLY.ay8=3;
HOOK.ay8={prep(S,p,k,n){if(!S.ayH)S.ayH={acc:0,lf:1,nc:0,nb:new Uint8Array(16),nt:0,fr:0,frame:0,arpI:0,arpC:0,held:[],clk:0};const H=S.ayH;H.clk=AYCLK[p.clk??1]||AYCLK[1];
  H.held=S.vs.filter(x=>!x.rel&&!x.dead&&!x.kill);},
 lfo(S,p){const H=S.ayH;if(!H)return;
  /* 이번 표본의 칩 틱 수와, 틱마다의 노이즈 비트(칩 하나에 노이즈 하나) */
  H.acc+=H.clk/8*ISR;const nt=Math.min(16,H.acc|0);H.acc-=nt;H.nt=nt;const NP=Math.max(1,p.np|0)*2;
  for(let t=0;t<nt;t++){if(++H.nc>=NP){H.nc=0;const b=(H.lf^(H.lf>>3))&1;H.lf=(H.lf>>1)|(b<<16);}H.nb[t]=H.lf&1;}
  /* 드라이버 프레임 */
  H.fr+=(p.frm|0?60:50)*ISR;H.frame=0;if(H.fr>=1){H.fr-=1;H.frame=1;if((p.arpf|0)>0&&++H.arpC>=(p.arpf|0)){H.arpC=0;H.arpI++;}}}};
