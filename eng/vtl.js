/* ---------------- Vital 스타일 (vtl) ----------------
   기준: Vital 사용 설명서(Matt Tytel, vital.audio) "Oscillators", "Filters", "Envelopes/LFOs" 장과 공개 소스(GPLv3) 구조
   - 발진기마다 FRAME(웨이브테이블 위치), SPECTRAL MORPH, WAVE MORPH(DISTORTION), 유니슨(VOICES, DETUNE, STACK STYLE), LEVEL, 목적지(필터 1, 필터 2, 둘 다, 직접)
   - 스펙트럴 모프: 프레임을 주파수 영역(배음 진폭·위상)으로 바꿔 고친 뒤 다시 파형으로. Vocode, Formant Scale, Harmonic Stretch, Smear, Random Amplitudes,
     Low Pass, High Pass, Phase Disperse, Shepard Tone, Spectral Time Skew. 소리마다 블록(128표본)마다 다시 만들고 앞 블록과 겹쳐 잇는다
   - 다시 만들 때 나이퀴스트를 넘는 배음을 버려 대역을 제한한다(실기도 같은 방식)
   - 웨이브 모프(시간 영역): Sync, Formant(창 씌운 싱크), Quantize, Bend, Squeeze, Pulse Width, FM ← 다른 발진기, RM ← 다른 발진기
   - 스택 스타일: Normal, Center Drop 12·24, Octave, 2x Octave, Power Chord, 2x Power Chord, Major, Minor, Harmonic, Odd Harmonic
   - 필터 2개: 모델 Analog, Dirty, Ladder, Digital, Diode, Formant, Comb, Phaser. BLEND = LP → BP → HP 연속, 필터 1 → 필터 2 직렬 스위치
   근사
   - 프레임은 256표본(배음 128개까지, 실기 2048표본), 원래 공장 웨이브테이블 대신 앱 표 18종, 스펙트럴 모프의 정확한 곡선, Inharmonic Stretch 없음
   - 유니슨 최대 16이지만 프레임 하나를 같이 읽어 보이스마다 다른 프레임(FRAME SPREAD)은 없음, 스택에서 가장 높은 보이스 기준으로 배음 상한을 정함
   - 필터 회로(공용 SVF·래더·다이오드·콤·포먼트·페이저), 변조 행렬 대신 고정 목적지, 스테레오 옆 성분 필터는 1극 근사 */
const VTSP=[],VTRE=new Float64Array(256),VTIM=new Float64Array(256),VTC={r:0,i:0};
const VTRN=(()=>{const r=rng(9173),a=new Float32Array(129);for(let i=0;i<129;i++)a[i]=r();return a;})();
/* 표 t의 프레임 16개를 배음 1–128의 복소 진폭으로(256점 역변환에 맞춘 크기) */
function vtSpec(t){t=cl(t|0,0,17);if(VTSP[t])return VTSP[t];const T=wtcT(t)[0];const re=new Float64Array(1024),im=new Float64Array(1024);const R=new Float32Array(16*129),I=new Float32Array(16*129);
 for(let f=0;f<16;f++){for(let i=0;i<1024;i++){re[i]=T[f*1025+i];im[i]=0;}fft(re,im,false);for(let h=1;h<=128;h++){R[f*129+h]=re[h]*.25;I[f*129+h]=im[h]*.25;}}
 return VTSP[t]={R,I};}
/* 프레임 보간된 배음 x(소수 가능)를 VTC에 */
function vtAt(S,o0,o1,u,x){if(x<1||x>128){VTC.r=0;VTC.i=0;return;}const j=x|0,f=x-j,j2=j<128?j+1:j;const R=S.R,I=S.I;
 const a=R[o0+j]+(R[o1+j]-R[o0+j])*u,b=I[o0+j]+(I[o1+j]-I[o0+j])*u;if(f===0){VTC.r=a;VTC.i=b;return;}
 const c=R[o0+j2]+(R[o1+j2]-R[o0+j2])*u,d=I[o0+j2]+(I[o1+j2]-I[o0+j2])*u;VTC.r=a+(c-a)*f;VTC.i=b+(d-b)*f;}
/* 스펙트럴 모프를 적용해 새 프레임을 O.cur에 만든다(앞 프레임은 O.prev로) */
function vtGen(O,t,pos,sm,a,H){const S=vtSpec(t),re=VTRE,im=VTIM;re.fill(0);im.fill(0);H=Math.max(1,Math.min(127,H|0));
 const fp=cl(pos,0,1)*15,f0=Math.min(14,fp|0),u=fp-f0,o0=f0*129,o1=o0+129;
 switch(sm){
 case 1:{const s=Math.pow(2,2*a);for(let h=1;h<=H;h++){vtAt(S,o0,o1,u,h);const r0=VTC.r,i0=VTC.i,m0=Math.hypot(r0,i0);vtAt(S,o0,o1,u,h/s);const m1=Math.hypot(VTC.r,VTC.i);
   if(m0>1e-6){re[h]=r0*m1/m0;im[h]=i0*m1/m0;}else{re[h]=0;im[h]=-m1;}}break;}/* vocode: 배음 자리는 두고 포먼트(진폭 윤곽)만 올림 */
 case 2:{const s=Math.pow(2,-2*a);for(let h=1;h<=H;h++){vtAt(S,o0,o1,u,h/s);re[h]=VTC.r;im[h]=VTC.i;}break;}/* formant scale: 스펙트럼 전체를 늘임 */
 case 3:{const e=1+a*.6;for(let h=1;h<=128;h++){const d=Math.round(Math.pow(h,e));if(d>H)break;vtAt(S,o0,o1,u,h);re[d]+=VTC.r;im[d]+=VTC.i;}break;}/* harmonic stretch */
 case 4:{let acc=0;for(let h=1;h<=H;h++){vtAt(S,o0,o1,u,h);const m=Math.hypot(VTC.r,VTC.i);acc=acc*a+m*(1-a);const g=m>1e-6?acc/m:0;re[h]=VTC.r*g;im[h]=VTC.i*g;if(m<=1e-6)im[h]=-acc;}break;}/* smear */
 case 5:{for(let h=1;h<=H;h++){vtAt(S,o0,o1,u,h);const g=1-a+a*2*VTRN[h];re[h]=VTC.r*g;im[h]=VTC.i*g;}break;}
 case 6:{const c=1+(1-a)*(1-a)*127;for(let h=1;h<=H;h++){const g=h<=c?1:Math.max(0,1-(h-c));if(g<=0)break;vtAt(S,o0,o1,u,h);re[h]=VTC.r*g;im[h]=VTC.i*g;}break;}
 case 7:{const c=a*a*128;for(let h=1;h<=H;h++){const g=h>=c?1:Math.max(0,1-(c-h));if(g>0){vtAt(S,o0,o1,u,h);re[h]=VTC.r*g;im[h]=VTC.i*g;}}break;}
 case 8:{for(let h=1;h<=H;h++){vtAt(S,o0,o1,u,h);const th_=a*Math.PI*h*h/16,c=Math.cos(th_),s=Math.sin(th_);re[h]=VTC.r*c-VTC.i*s;im[h]=VTC.r*s+VTC.i*c;}break;}/* phase disperse */
 case 9:{for(let h=1;h<=H;h++){vtAt(S,o0,o1,u,h);let r=VTC.r*(1-a),i=VTC.i*(1-a);if(!(h&1)){vtAt(S,o0,o1,u,h>>1);r+=VTC.r*a;i+=VTC.i*a;}re[h]=r;im[h]=i;}break;}/* shepard: 한 옥타브 위 프레임을 섞음 */
 case 10:{for(let h=1;h<=H;h++){const q=cl(pos+a*(h-1)/127,0,1)*15,g0=Math.min(14,q|0);vtAt(S,g0*129,g0*129+129,q-g0,h);re[h]=VTC.r;im[h]=VTC.i;}break;}/* spectral time skew */
 default:{for(let h=1;h<=H;h++){vtAt(S,o0,o1,u,h);re[h]=VTC.r;im[h]=VTC.i;}}}
 for(let h=1;h<=H;h++){re[256-h]=re[h];im[256-h]=-im[h];}fft(re,im,true);
 const tmp=O.prev;O.prev=O.cur;O.cur=tmp;const B=O.cur;for(let i=0;i<256;i++)B[i]=re[i];B[256]=re[0];O.xc=0;}
function vtRd(B,ph){ph-=Math.floor(ph);const x=ph*256,i=x|0;return B[i]+(B[i+1]-B[i])*(x-i);}
function vtMul(m,a){return m===1||m===2?1+a*7:m===4||m===5?1+a*3:m===6?1/(1-a*.97):m===7?1+a*4:1;}
/* 웨이브 모프(시간 영역). -1이면 무음 */
function vtPh(m,a,ph){switch(m){
 case 1:case 2:{const q=ph*(1+a*7);return q-Math.floor(q);}
 case 3:{const N=Math.pow(2,2+(1-a)*6);return Math.floor(ph*N)/N;}
 case 4:return Math.pow(ph,1+3*a);
 case 5:{const x=2*ph-1;return .5+.5*(x<0?-1:1)*Math.pow(x<0?-x:x,1/(1+3*a));}
 case 6:{const q=ph/(1-a*.97);return q>=1?-1:q;}
 default:return ph;}}
function vtOsc(O,n,f,m,a,o,R,G,Pn,Q){const d=f*ISR,P=O.P,c=O.xc<1?O.xc:1,B=O.cur,A=O.prev;let M=0,Sd=0;
 for(let j=0;j<n;j++){let ph=P[j]+d*R[j];if(ph>=1)ph-=Math.floor(ph);P[j]=ph;let q=m===7?ph+a*1.5*o:m>0&&m<7?vtPh(m,a,ph):ph;let y=0;
  if(q>=0){y=c<1?vtRd(A,q)+(vtRd(B,q)-vtRd(A,q))*c:vtRd(B,q);if(m===2)y*=.5-.5*Math.cos(2*Math.PI*ph);else if(m===8)y*=1-a+a*o;}
  y*=G[j];M+=y;Sd+=y*Pn[j];}
 if(O.xc<1)O.xc+=1/128;Q.s=Sd;return M;}
function vtO(p){return{P:wtcU(16,null),cur:new Float32Array(257),prev:new Float32Array(257),xc:1,out:0,k0:-1,k1:0,k2:0,k3:0,k4:0};}
/* 바뀐 것이 있을 때만 프레임을 다시 만든다(위치·양은 1e-4 단위) */
function vtUpd(O,t,pos,sm,a,H){const h=H<1?0:Math.min(127,H|0),q=Math.round(pos*1e4),r=Math.round(a*1e4);if(O.k0===t&&O.k1===q&&O.k2===sm&&O.k3===r&&O.k4===h)return;
 O.k0=t;O.k1=q;O.k2=sm;O.k3=r;O.k4=h;if(h<1){const tmp=O.prev;O.prev=O.cur;O.cur=tmp;O.cur.fill(0);O.xc=0;return;}vtGen(O,t,pos,sm,a,h);}
/* 필터 모델 → 공용 필터 모드: [12dB, 24dB], 포화 */
const VTFM=[[1,2,.3],[1,2,1.6],[8,8,.4],[1,2,0],[15,15,.6],[11,11,0],[9,10,0],[12,12,0]];
function vtF(F,x,md,st,fc,r,b,drv){const M=VTFM[md]||VTFM[0];const m=st?M[1]:M[0];const bb=m===11?b:m===7?4:b;return F.run(x,m,fc,r,bb,M[2]+drv*4);}
function vtI(v,p,S){v.S=S;v.A=vtO(p);v.B=vtO(p);v.Q={s:0};v.F1=new WtcF();v.F2=new WtcF();v.sl=0;v.nz=0;v.t=0;v.e1=new WEnv();v.e2=new WEnv();v.e1.on(1);v.e2.on(1);}
function vtRT(v){v.e1.on(0);v.e2.on(0);}
function vtRel(v){v.e1.off();v.e2.off();}
function vtR(v,p,k,S){glide(v,p,k);
 const ae=v.e1.tick(k.vtE1);if(v.e1.st===0){v.dead=true;return 0;}const e2=v.e2.tick(k.vtE2);
 const L1=S.lfo,L2=S.vtl2;const nb=v.cn+(p.tune||0)+S.bend+L1*(p.vib||0)*2;
 const fa=mtof(nb+(p.oca||0)),fb=mtof(nb+(p.ocb||0));
 const ma=p.wma|0,mb=p.wmb|0,aa=cl(p.wwa||0,0,1),ab=cl(p.wwb||0,0,1);
 /* 블록마다 프레임을 다시 만든다(위치·모프 양·배음 상한이 바뀌었을 때만) */
 if((v.t++&127)===0){
  const sa=cl((p.saa||0)+L2*(p.l2s||0),0,1),sb=cl((p.sab||0)+L2*(p.l2s||0),0,1);
  const pa=(p.pa??.4)+e2*(p.pea||0)+L1*(p.lpa||0),pb=(p.pb??.5)+e2*(p.peb||0)+L1*(p.lpb||0);
  const Ha=.5*SR/(fa*k.vtXa*vtMul(ma,aa)),Hb=.5*SR/(fb*k.vtXb*vtMul(mb,ab));
  if((p.lva??.7)>0||mb===7||mb===8)vtUpd(v.A,p.wa|0,pa,p.sma|0,sa,Ha);
  if((p.lvb||0)>0||ma===7||ma===8)vtUpd(v.B,p.wb|0,pb,p.smb|0,sb,Hb);}
 const Q=v.Q;let xa=0,xb=0,sa_=0,sb_=0;
 if((p.lva??.7)>0||mb===7||mb===8){v.A.out=vtOsc(v.A,k.vtNa,fa,ma,aa,v.B.out,k.vtRa,k.vtGa,k.vtPa,Q);xa=v.A.out*(p.lva??.7);sa_=Q.s*(p.lva??.7);}
 if((p.lvb||0)>0||ma===7||ma===8){v.B.out=vtOsc(v.B,k.vtNb,fb,mb,ab,v.A.out,k.vtRb,k.vtGb,k.vtPb,Q);xb=v.B.out*(p.lvb||0);sb_=Q.s*(p.lvb||0);}
 let nz=0;if((p.nz||0)>0){v.nz+=(Math.random()*2-1-v.nz)*.5;nz=v.nz*p.nz*.7;}
 /* 목적지: 0 필터 1, 1 필터 2, 2 둘 다, 3 직접 */
 const da=p.dsa|0,db=p.dsb|0,dn=p.dsn|0;
 const in1=(da===0||da===2?xa:0)+(db===0||db===2?xb:0)+(dn===0||dn===2?nz:0),in2=(da===1||da===2?xa:0)+(db===1||db===2?xb:0)+(dn===1||dn===2?nz:0);
 const dir=(da===3?xa:0)+(db===3?xb:0)+(dn===3?nz:0);
 const kt=(p.kt??.3)*(v.cn-60)/12,vc=(v.vel-.7)*(p.vc||0)*4;
 const c1=(p.cut??5000)*Math.pow(2,e2*(p.fe||0)*7+kt+L1*(p.lcut||0)*3+vc+S.mw*2),c2=(p.cut2??2000)*Math.pow(2,e2*(p.fe2||0)*7+kt+L2*(p.l2c||0)*3+vc);
 const y1=vtF(v.F1,in1+tiny(),p.f1m|0,p.f1s|0,c1,p.res??.15,p.f1b||0,p.drv||0);
 const y2=vtF(v.F2,in2+((p.fser|0)?y1:0)+tiny(),p.f2m|0,p.f2s|0,c2,p.res2??.15,p.f2b||0,p.dr2||0);
 const y=((p.fser|0)?0:y1)+y2+dir;
 const sd=sa_*(da<3?1:0)+sb_*(db<3?1:0),a=1-Math.exp(-2*Math.PI*Math.min(c1,SR*.45)*ISR);v.sl+=(sd-v.sl)*a;
 const side=(v.sl+sa_*(da===3?1:0)+sb_*(db===3?1:0))*(p.wid??.8);
 const g=ae*(.4+.6*v.vel)*.34;v.sd=(v.sd||0)+side*g;return y*g;}
Object.assign(ENG,{vtl:[vtI,vtR,vtRel,vtRT]});POLY.vtl=8;
/* 스택 스타일별 반음 위치 */
const VTST=[[0],[0],[0],[0,12],[0,12,24],[0,7,12],[0,7,12,19,24],[0,4,7,12],[0,3,7,12]];
function vtUni(n,det,st,R,G,Pn){let mx=1;const g=1/Math.sqrt(n),c=(n-1)/2;
 for(let j=0;j<n;j++){const u=n>1?(j/(n-1))*2-1:0;let s=u*det*.75;
  if(st===1||st===2){if(Math.abs(j-c)<.6)s-=st===1?12:24;}else if(st>=3&&st<=8){const T=VTST[st];s+=T[j%T.length];}else if(st===9)s+=12*Math.log2(j+1);else if(st===10)s+=12*Math.log2(2*j+1);
  R[j]=Math.pow(2,s/12);if(R[j]>mx)mx=R[j];G[j]=g;Pn[j]=u;}return mx;}
HOOK.vtl={prep(S,p,k){wtcNeed(p.wa,p.wb);
  k.vtE1=wtcEK(k.vtE1,p.a??.005,0,p.d??.6,p.s??.7,p.r??.4);k.vtE2=wtcEK(k.vtE2,p.fa??.005,0,p.fd??.5,p.fs??.3,p.fr??.4);
  if(!k.vtRa){k.vtRa=new Float64Array(16);k.vtGa=new Float64Array(16);k.vtPa=new Float64Array(16);k.vtRb=new Float64Array(16);k.vtGb=new Float64Array(16);k.vtPb=new Float64Array(16);}
  k.vtNa=cl(p.uva|0||1,1,16);k.vtNb=cl(p.uvb|0||1,1,16);k.vtXa=vtUni(k.vtNa,p.uda??.2,p.sta|0,k.vtRa,k.vtGa,k.vtPa);k.vtXb=vtUni(k.vtNb,p.udb??.2,p.stb|0,k.vtRb,k.vtGb,k.vtPb);k.vtL2=p.l2r??1;},
 lfo(S,p,k){if(!S.vtB)S.vtB={ph:0};S.vtl2=wtcLfo(S.vtB,k.vtL2||1,p.l2w|0);},
 post(S,p,k,L,R,n){dDC(S,L,R,n);}};
