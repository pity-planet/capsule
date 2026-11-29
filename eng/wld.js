/* ---------------- Waldorf microQ / Microwave XT (wld) ----------------
   기준: Sound On Sound "Getting Creative With Waldorf Microwave Synths"(웨이브테이블 구조, 8비트 웨이브, 웨이브 엔벨로프, Quality 페이지),
        Sound On Sound "Waldorf Micro Q" 리뷰(발진기 3개, 필터 2개 직렬/병렬, LP/BP/HP/노치 12·24dB와 콤, 엔벨로프 4개, LFO 3개)
   - 웨이브테이블: 표 하나에 웨이브 64개. 앞 60개는 사용자 웨이브(키 웨이브 사이를 모양 보간으로 채움), 위 4개는 고정 아날로그 파형(PPG와 같은 삼각, 펄스, 사각, 톱니)
   - 웨이브는 8비트. 표 위치(STARTWAVE + 변조)는 보간하지 않고 계단으로 바뀐다. 계단 변조를 걸면 음색도 계단으로 바뀐다
   - Microwave XT: 발진기 2개(OSC2는 OSC1에 싱크), 필터는 디지털(LP/BP/HP 24dB, 둘째 필터는 6dB HP), 필터·앰프 ADSR, 루프가 되는 웨이브 엔벨로프, LFO 2개
   - microQ: 발진기 3개(펄스·톱니·삼각·사인 또는 웨이브테이블), OSC2를 OSC3에 싱크, 필터 2개 직렬/병렬(LP·BP·HP·노치 12/24dB, 콤 +/-), 링 모듈레이터
   - Quality: 출력 양자화(12비트 기본, 8비트, 깨끗함)
   근사
   - 원래 PPG·Waldorf 웨이브 데이터 대신 이 앱의 웨이브테이블 생성기(wtFrame)로 60개를 만들어 8비트로 줄임
   - 웨이브 재생은 128표본 웨이브를 보간 없이(0차 유지) 2배 오버샘플로 읽고, 높은 음은 배음을 줄인 표로 바꾼다. 웨이브 전환은 주기 시작에서
   - 웨이브 엔벨로프는 8단 대신 4단(루프 2–3단), microQ의 ADS1DS2R 대신 ADSR, 필터 구조(TPT SVF, 콤은 지연 되먹임), 노브 값 → 시간·주파수 곡선 */
const WLDT=[];const WLDN=128;
/* 표 t(wtFrame 종류)의 64개 웨이브를 배음 상한별(64, 32, 16, 8, 4)로 만들고 8비트로 */
function wldBuild(t){if(WLDT[t])return WLDT[t];const H=[64,32,16,8,4],out=H.map(()=>[]);const re=new Float64Array(WTN),im=new Float64Array(WTN);
 for(let w=0;w<64;w++){let base;
  if(w<60){base=wtFrame(t,w/59,w);}else{base=new Float64Array(WTN);for(let i=0;i<WTN;i++){const x=i/WTN;base[i]=w===60?1-4*Math.abs(x-.5):w===61?(x<.25?1:-1):w===62?(x<.5?1:-1):2*x-1;}}
  re.set(base);im.fill(0);fft(re,im,false);const sr=re.slice(),si=im.slice();let norm=1;
  H.forEach((h,L)=>{const r2=new Float64Array(WLDN),i2=new Float64Array(WLDN);for(let k=1;k<=Math.min(h,WLDN/2-1);k++){r2[k]=sr[k];i2[k]=si[k];r2[WLDN-k]=sr[WTN-k];i2[WLDN-k]=si[WTN-k];}
   fft(r2,i2,true);const s=WLDN/WTN;if(L===0){let m=0;for(let i=0;i<WLDN;i++)m=Math.max(m,Math.abs(r2[i]*s));norm=m>0?1/m:1;}
   const a=new Float32Array(WLDN);for(let i=0;i<WLDN;i++)a[i]=Math.round(cl(r2[i]*s*norm,-1,1)*127)/127;out[L].push(a);});}
 return WLDT[t]=out;}
const WLTB=[0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15];
function wldRead(T,w,ph,f2){/* f2: 2배 표본율에서 주파수 → 배음 상한 고르기 */let L=0;const mh=SR/Math.max(1,f2);while(L<4&&[64,32,16,8,4][L]>mh)L++;return T[L][w][(ph*WLDN)|0];}
function wlI(v,p,S){v.S=S;v.ph=[Math.random(),Math.random(),Math.random()];v.wv=[0,0];v.fe=new DEnv();v.ae=new DEnv();v.fe.on(1);v.ae.on(1);v.pc=v.tn;v.t=0;
 v.a1=new VSVF();v.a2=new SVF();v.b1=new VSVF();v.b2=new SVF();v.cb=[new Float32Array(4096),new Float32Array(4096)];v.cw=0;v.dec=new Dec2();v.we=0;v.ws=0;v.wt=0;v.sw_=[0,0,0];}
function wlRT(v){v.fe.on(1);v.ae.on(1);v.ws=0;v.wt=0;}/* 엔벨로프는 늘 0에서 다시(SOS 리뷰) */
function wlRel(v){v.fe.off();v.ae.off();v.ws=4;v.wt=0;v.w0=v.we;}
/* 필터 하나: 종류 0 lp24, 1 lp12, 2 bp24, 3 bp12, 4 hp24, 5 hp12, 6 notch24, 7 notch12, 8 comb+, 9 comb-, 10 hp6, 11 bypass */
function wlF(v,i,x,t,fc,r){if(t===11)return x;const g=gtan(fc);const A=i?v.b1:v.a1,Bq=i?v.b2:v.a2;
 if(t===10){return hp1(v,'h6'+i,x,fc);}
 if(t>=8){const buf=v.cb[i],N=4096,D=Math.min(N-2,Math.max(2,SR/fc));let rp=v.cw-D;if(rp<0)rp+=N;const j=rp|0,fr=rp-j;const d=buf[j]+(buf[(j+1)%N]-buf[j])*fr;const y=x+(t===8?1:-1)*r*.98*d;buf[v.cw]=th(y);return y*(1-r*.5);}
 const s24=t%2===0&&t<8,k=s24?.765*(1-1.02*r):2*Math.pow(1-r,1.4)-.004;A.run(x,g,k);const pick=(f)=>t<2?f.lp:t<4?f.bp:t<6?f.hp:f.lp+f.hp;let y=pick(A);
 if(s24){Bq.run(y,g,1.848);y=pick(Bq);}return y;}
function wlR(v,p,k,S){
 v.pc=(p.port||0)>0?v.tn+k.wlPo*(v.pc-v.tn):v.tn;v.cn=v.pc;v.t++;
 const fe=v.fe.tick(k.wlFa,k.wlFd,k.wlFs,k.wlFr,0),ae=v.ae.tick(k.wlAa,k.wlAd,k.wlAs,k.wlAr,0);
 if(v.ae.st===0){v.dead=true;return 0;}
 /* 웨이브 엔벨로프: 0 → L1(T1) → L2(T2) → L3(T3), 루프면 L3에서 다시 L2로. 건반을 떼면 T4 동안 L4로 */
 {const st=v.ws;if(st<4){const T=k.wlWt[st]||1e-4;v.wt+=ISR;const from=st===0?0:p['wl'+st]/127,to=(p['wl'+(st+1)]??0)/127;
   if(st<3){v.we=from+(to-from)*Math.min(1,v.wt/T);if(v.wt>=T){v.ws++;v.wt=0;}}else{v.we=p.wl3/127;if((p.wlp|0)&&v.wt>0){v.ws=1;v.wt=0;}}}
  else{const T=k.wlWt[3];v.wt+=ISR;v.we=v.w0+((p.wl4??0)/127-v.w0)*Math.min(1,v.wt/T);}}
 const L1=S.wll1,L2=S.wll2;
 const nb=v.pc+(p.tune||0)+S.bend+L1*(p.l1p||0)/64*12;
 const f=[mtof(nb+(p.o1s||0)),mtof(nb+(p.o2s||0)+(p.o2d||0)/64*.5),mtof(nb+(p.o3s||0))];
 const wm=v.we*(p.wenv||0)/64*64+L1*(p.wlfo||0)/64*32;/* 웨이브 위치 변조(웨이브 단위) */
 const sw=[(p.sw1??0)+wm,(p.sw2??0)+wm];
 const T1=wldBuild(WLTB[(p.wt1|0)&15]),T2=wldBuild(WLTB[(p.wt2|0)&15]);
 const md=[p.w1|0,p.w2|0,p.w3|0],gm=[(p.m1??127)/127,(p.m2||0)/127,(p.m3||0)/127],rg=(p.ring||0)/127,nz=(p.nz||0)/127,pw=cl(.5-(p.pw||0)/127*.47+L2*(p.l2pw||0)/64*.4,.03,.97);
 const ss=p.ssrc|0;let x=0;
 for(let i=0;i<2;i++){const o=[0,0,0];
  for(let j=2;j>=0;j--){if(j===2&&!gm[2]&&ss!==1)continue;const d=f[j]/(2*SR);let q=v.ph[j]+d;let wrap=false;if(q>=1){q-=1;wrap=true;}
   if(j===1){const sj=ss===1?2:0;if((p.sync|0)&&v.sw_[sj])q=v.ph[sj]*f[1]/f[sj];}
   v.ph[j]=q;v.sw_[j]=wrap;const m=md[j];
   if(m===0&&j<2){if(wrap||!v.wv[j]&&v.t<3)v.wv[j]=cl(Math.floor(sw[j]),0,63);o[j]=wldRead(j?T2:T1,v.wv[j],q,f[j]);}/* 계단: 주기 시작에서 웨이브를 바꾼다 */
   else{const mm=j===2?m:m-1;o[j]=mm===0?(q<pw?1:-1):mm===1?2*q-1:mm===2?1-4*Math.abs(q-.5):Math.sin(2*Math.PI*q);}}
  x=v.dec.run(o[0]*gm[0]+o[1]*gm[1]+o[2]*gm[2]+o[0]*o[1]*rg+(Math.random()*2-1)*nz*.6);}
 x*=.45;
 /* Quality: 출력 양자화 */const qb=[0,12,8][p.qual??1];if(qb){const s=1<<(qb-1);x=Math.round(x*s)/s;}
 if(p._mute)x=0;x+=tiny();if((p.drv||0)>0){const dg=1+(p.drv/127)*8;x=th(x*dg)/Math.sqrt(dg);}
 /* 필터 2개: 직렬/병렬 */
 const kt=(v.pc-60)/12;const fc1=20*Math.pow(2,(p.cut1??90)/127*10+kt*(p.kt1??32)/64+fe*(p.fe1||0)/64*7+L1*(p.l1c||0)/64*3);
 const fc2=20*Math.pow(2,(p.cut2??127)/127*10+kt*(p.kt1??32)/64+fe*(p.fe2||0)/64*7+L2*(p.l2c||0)/64*3);
 const y1=wlF(v,0,x,p.f1t|0,fc1,(p.res1||0)/127);let y;
 if((p.frt|0)===0)y=wlF(v,1,y1,p.f2t??11,fc2,(p.res2||0)/127);else y=(y1+wlF(v,1,x,p.f2t??11,fc2,(p.res2||0)/127))*.7;
 v.cw=(v.cw+1)%4096;
 return y*ae*(1+L2*(p.l2a||0)/64*.5)*(.55+.45*v.vel)*(p.vlm??110)/127*.6;}
Object.assign(ENG,{wld:[wlI,wlR,wlRel,wlRT]});POLY.wld=10;
HOOK.wld={prep(S,p,k){
  k.wlFa=dAi((p.fa||0)<=0?1e-4:dX(p.fa,.002,20));k.wlFd=dEc(dX(p.fd??60,.004,30));k.wlFs=(p.fs??64)/127;k.wlFr=dEc(dX(p.fr??40,.004,30));
  k.wlAa=dAi((p.aa||0)<=0?1e-4:dX(p.aa,.002,20));k.wlAd=dEc(dX(p.ad??60,.004,30));k.wlAs=(p.as??127)/127;k.wlAr=dEc(dX(p.ar??40,.004,30));
  k.wlWt=[1,2,3,4].map(i=>(p['we'+i]||0)<=0?1e-4:dX(p['we'+i],.002,20));
  k.wlPo=Math.exp(-1/(dX(p.port||0,.002,3)*SR));k.wlL1r=dX(p.l1r??60,.03,50);k.wlL2r=dX(p.l2r??60,.03,50);},
 post(S,p,k,L,R,n){dDC(S,L,R,n);},
 lfo(S,p,k){if(!S.wlA){S.wlA={ph:0};S.wlB={ph:0};}lfoAdv(S.wlA,k.wlL1r);lfoAdv(S.wlB,k.wlL2r);S.wll1=lfoS(p.l1w|0,S.wlA);S.wll2=lfoS(p.l2w|0,S.wlB);
  if((p.l1w|0)===4)S.wll1=S.wlA.sh||0;}};
