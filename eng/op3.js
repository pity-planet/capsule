/* ---------------- Yamaha YMF262 OPL3 (op3) ----------------
   기준: YMF262 응용 매뉴얼(레지스터 정의, 4오퍼레이터 연결 4가지, 파형 8가지), Aaron Giles의 ymfm(BSD-3, https://github.com/aaronsgiles/ymfm)의
   다이에서 읽은 구조: 엔벨로프 증가표, 카운터 시프트 규칙, 로그 사인과 지수 표, LFO 카운터. Nuked OPL3의 출력 비트 폭 설명.
   wk.js의 opl 엔진과 달라진 점(감사 결과):
   - 칩 표본율 49716Hz(14.31818MHz/288)로 돌리고 출력 표본율로 선형 보간. 칩 자체의 접힘 특성이 그대로 남는다
   - 음높이: F-number 10비트·블록 3비트 정수로 바꿔 쓴다(실기 드라이버처럼). 위상 20비트, 파형 인덱스 10비트
   - 오퍼레이터: 로그 사인 표(256칸, 4.8 고정소수) + 엔벨로프 감쇠를 더한 뒤 지수 표로 되돌린다. 출력 13비트
   - 변조 깊이: 앞 오퍼레이터 출력(±4084)을 10비트 위상에 그대로 더한다 = 최대 ±4주기. 예전 엔진은 ±1주기라 FM이 4배 약했다
   - 피드백: (직전 두 출력 합) >> (9 - FB)
   - 파형 7(로그 톱니): 반주기 동안 감쇠가 위상×8로 늘어나 2^-16까지. 예전은 2^-10(기울기 틀림)
   - 엔벨로프: 10비트 감쇠(0.094dB 단위), 실효 레이트 = 4·R + KSR값(블록·F-number 상위 비트), 64단 증가표, 어택은 att += (~att·inc)>>4의 지수 곡선,
     디케이·릴리스는 dB 직선. SL 15 = 93dB. 예전 엔진은 RC 곡선과 데이터시트 시간만 흉내 냈다
   - EG 타입(지속/타악), KSR, KSL(0, 3, 1.5, 6dB/옥타브), AM, VIB를 오퍼레이터마다(예전은 채널 전체 하나)
   - LFO: AM 삼각 210·64 표본 주기(3.7Hz), 깊이 1.0/4.8dB. 비브라토 8단 패턴(8192 표본, 6.1Hz), F-number 상위 3비트에 비례, 7/14센트
   - 채널 수: 2오퍼레이터 18채널, 4오퍼레이터 연결이면 6채널. 출력 좌우 선택(CHA/CHB)
   근사: 리듬 모드와 노트 셀렉트(NTS)는 없다. 4오퍼레이터에서 남는 2오퍼레이터 채널 6개는 쓰지 않는다 */
const O3FS=49716;
const O3SIN=new Uint16Array(256),O3EXP=new Uint16Array(256);
for(let i=0;i<256;i++){O3SIN[i]=Math.round(-Math.log2(Math.sin((i+.5)*Math.PI/512))*256);O3EXP[i]=Math.round((Math.pow(2,i/256)-1)*1024);}
const O3INC=[0,0,0x10101010,0x10101010,0x10101010,0x10101010,0x11101110,0x11101110,...Array(40).fill(0).map((_,i)=>[0x10101010,0x10111010,0x11101110,0x11111110][i&3]),
 0x11111111,0x21112111,0x21212121,0x22212221,0x22222222,0x42224222,0x42424242,0x44424442,0x44444444,0x84448444,0x84848484,0x88848884,0x88888888,0x88888888,0x88888888,0x88888888];
const O3MUL=[.5,1,2,3,4,5,6,7,8,9,10,10,12,12,15,15];
const O3KSL=[0,24,32,37,40,43,45,47,48,50,51,52,53,54,55,56],O3KSH=[0,2,1,3];
const O3CON=[[[0,1]],[[0],[1]],[[0,1,2,3]],[[0],[1,2,3]],[[0,1],[2,3]],[[0],[1,2],[3]]];
const O3PM=[8,4,0,-4,-8,-4,0,4];
function o3abs(x){if(x&0x100)x=~x;return O3SIN[x&0xff];}
/* 파형: 10비트 인덱스 → 감쇠(4.8) | 부호(0x8000). 0x1000 이상은 0 */
function o3wave(w,i){switch(w){
 case 0:return o3abs(i)|((i&0x200)?0x8000:0);
 case 1:return(i&0x200)?0x1fff:o3abs(i);
 case 2:return o3abs(i);
 case 3:return(i&0x100)?0x1fff:o3abs(i&0xff);
 case 4:return(i&0x200)?0x1fff:(o3abs((i<<1)&0x1ff)|((i&0x100)?0x8000:0));
 case 5:return(i&0x200)?0x1fff:o3abs((i<<1)&0x1ff);
 case 6:return(i&0x200)?0x8000:0;
 default:return(i&0x200)?((((i^0x3ff)&0x1ff)<<3)|0x8000):((i&0x1ff)<<3);}}
function o3vol(a){const l=a&0x7fff;if(l>=0x1000)return 0;const v=((O3EXP[(l&0xff)^0xff]|0x400)<<1)>>(l>>8);return(a&0x8000)?-v:v;}
function o3fnum(f){let b=Math.max(0,Math.ceil(Math.log2(f*1048576/O3FS/1023)));if(b>7)b=7;const fn=Math.min(1023,Math.round(f*1048576/O3FS/Math.pow(2,b)));return[fn,b];}
function o3I(v,p,S){v.S=S;v.op=[];for(let i=0;i<4;i++)v.op.push({ph:0,att:0x3ff,st:0,out:0,pr:0});v.y0=0;v.y1=0;v.fb0=0;v.fb1=0;v.q=0;o3Key(v,p,true);
 const pn=p.opan|0;v.pl=pn===2?0:pn===1?1:.7071;v.pr=pn===1?0:pn===2?1:.7071;}
function o3eff(r,ksrv){return r===0?0:Math.min(63,r*4+ksrv);}
function o3Key(v,p,on){for(let i=0;i<4;i++){const o=v.op[i];if(on){o.st=0;/* 어택 레이트 62 이상은 바로 0 */const[fn,bl]=o3fnum(mtof(v.n+(p.tune||0)));const kc=(bl<<1)|((fn>>9)&1);const ksr=(p['ksr'+(i+1)]|0)?kc:kc>>2;
  if(o3eff(p['ar'+(i+1)]|0,ksr)>=62){o.att=0;o.st=1;}}else o.st=3;}}
function o3Rel(v,p){o3Key(v,p,false);}
function o3RT(v){v.op.forEach(o=>{o.st=0;});}
/* 칩 표본 하나 */
function o3Tick(v,p,H,t,fn,bl){const con=O3CON[p.con|0]||O3CON[0];const nops=(p.con|0)>=2?4:2;const ec=H.ec[t],amr=H.am[t],pmc=H.pm[t];
 const am=amr>>((p.dam|0)?7:9);const pm=O3PM[(pmc>>10)&7]>>((p.dvb|0)?0:1);
 const kc=(bl<<1)|((fn>>9)&1);const ksl0=Math.max(0,O3KSL[fn>>6]-8*(7-bl));
 let out=0;
 for(let ci=0;ci<con.length;ci++){const ch=con[ci];let prev=0;
  for(let q=0;q<ch.length;q++){const i=ch[q];if(i>=nops)continue;const o=v.op[i],j=i+1;
   /* 엔벨로프 */
   if(o.st===0&&o.att===0)o.st=1;if(o.st===1&&o.att>=((p['sl'+j]|0)===15?31:(p['sl'+j]|0))<<5)o.st=2;
   const ksrv=(p['ksr'+j]|0)?kc:kc>>2;const R=o.st===0?(p['ar'+j]|0):o.st===1?(p['dr'+j]|0):o.st===2?((p['egt'+j]??1)|0?0:(p['rr'+j]|0)):(p['rr'+j]|0);
   const rate=o3eff(R,ksrv),sh=rate>>2;const c=(ec&0x3fff)*Math.pow(2,sh);
   if(c%2048===0&&!(o.st===0&&rate>=62)){const idx=Math.floor(c/Math.pow(2,sh<=11?11:sh))&7;const inc=(O3INC[rate]>>>(4*idx))&15;
    if(inc){if(o.st===0)o.att+=((-o.att-1)*inc)>>4;else o.att+=inc;if(o.att<0)o.att=0;if(o.att>0x3ff)o.att=0x3ff;}}
   /* 위상: F-number(12비트 분수에 비브라토) << 블록 × 배수 */
   let f12=fn<<2;if((p['vb'+j]|0))f12=(f12+((pm*((fn>>7)&7))>>1))&0xfff;o.ph=(o.ph+((f12*Math.pow(2,bl))/4)*O3MUL[p['m'+j]|0])%1048576;
   let mod=prev;
   if(i===0){const fb=p.fb|0;mod=fb?(v.fb0+v.fb1)/Math.pow(2,9-fb):0;mod=Math.floor(mod);}
   const env=Math.min(0x3ff,o.att+((p['tl'+j]|0)<<3)+(((p['ksl'+j]|0)?ksl0<<O3KSH[p['ksl'+j]|0]:0))+((p['am'+j]|0)?am:0));
   const idx10=((o.ph>>10)+mod)&0x3ff;const y=o.att>=0x380?0:o3vol(o3wave(p['w'+j]|0,idx10)+(env<<2));
   if(i===0){v.fb1=v.fb0;v.fb0=y;}prev=y;if(q===ch.length-1)out+=y;}}
 return out;}
function o3R(v,p,k,S){const H=S.o3H;if(!H)return 0;glide(v,p,k);
 let note=v.cn;if((p.arpf|0)>0&&!v.rel){const hv=H.held;if(hv.length>1){if(hv[0]!==v)return 0;note=hv[H.arpI%hv.length].n+(v.cn-v.n);}}
 const[fn,bl]=o3fnum(mtof(note+(p.tune||0)+S.bend));
 for(let t=0;t<H.nc;t++){v.y0=v.y1;v.y1=o3Tick(v,p,H,t,fn,bl);}
 /* 끝: 모든 캐리어가 조용해지면(감쇠 0x380 이상) */
 if(v.rel){const con=O3CON[p.con|0]||O3CON[0];const nops=(p.con|0)>=2?4:2;let alive=false;for(const ch of con){const i=ch[ch.length-1];if(i<nops&&v.op[i].att<0x380)alive=true;}if(!alive){v.dead=true;return 0;}}
 return(v.y0+(v.y1-v.y0)*H.fr)/4096*.3;}
/* 사운드 카드 출력 커플링(약 10Hz): 반파 사인 등의 직류를 뺀다 */
function o3Post(S,p,k,L,R,n){const H=S.o3H;if(!H)return;for(let i=0;i<n;i++){const x=L[i],y=R[i];H.dl=x-H.lx+.9987*H.dl;H.lx=x;H.dr=y-H.rx+.9987*H.dr;H.rx=y;L[i]=H.dl;R[i]=H.dr;}}
Object.assign(ENG,{op3:[o3I,o3R,o3Rel,o3RT]});POLY.op3=18;
HOOK.op3={prep(S,p){if(!S.o3H)S.o3H={acc:0,ec:new Uint32Array(4),am:new Uint16Array(4),pm:new Uint16Array(4),nc:0,fr:0,c:0,amc:0,pmc:0,held:[],arpI:0,arpC:0,frm:0,dl:0,lx:0,dr:0,rx:0};
  POLY.op3=(p.con|0)>=2?6:18;/* 4오퍼레이터 연결이면 채널 6개 */S.o3H.held=S.vs.filter(x=>!x.rel&&!x.dead&&!x.kill);},
 lfo(S,p){const H=S.o3H;if(!H)return;H.acc+=O3FS*ISR;const nc=H.acc|0;H.acc-=nc;H.nc=nc;H.fr=H.acc;
  for(let t=0;t<nc;t++){H.c=(H.c+1)>>>0;H.amc=(H.amc+1)%13440;H.pmc=(H.pmc+1)&8191;H.ec[t]=H.c;H.am[t]=H.amc<6720?H.amc:13503-H.amc;H.pm[t]=H.pmc;}
  H.frm+=50*ISR;if(H.frm>=1){H.frm-=1;if((p.arpf|0)>0&&++H.arpC>=(p.arpf|0)){H.arpC=0;H.arpI++;}}},post:o3Post};
