/* ===================== tape synths 전용 엔진 공용 부품 =====================
   tcl cluster, tdg digital, tdn dna, tdw dr wave, tds dsynth, tfm fm, tph phase, tpl pulse, tst string, tvl voltage, tdm dimension, tvc vocoder
   기준: teenage engineering OP-1 / OP-1 field 사용 설명서의 엔진별 설명과 노브 네 개(파랑, 황토, 회색, 주황)의 이름,
     op-101.blogspot.com(2011)의 엔진별 청취 분석. 내부 수치는 공개되지 않아 모두 근사다(엔진 파일마다 표시).
   OP-1 구조를 따라 모든 엔진이 같은 ADSR(T2, 공용 a d s r)을 진폭에 쓰고, 엔진 노브 네 개는 엔진마다 다르다. */
/* 음높이(반음): 글라이드, 튠, 비브라토(공용 LFO), 피치 벤드 */
function tpN(v,p,k,S){glide(v,p,k);return v.cn+v.ofs+(p.tune||0)+S.lfo*(p.vib||0)+S.bend;}
/* 진폭 엔벨로프. 끝나면(릴리스 중 -80dB 아래) 보이스를 지우고 -1 */
function tpA(v,k){const e=v.env.tick(k.ae);if(v.env.st===0||(v.env.st===4&&e<1e-4)){v.dead=true;return -1;}return e;}
const tpVel=v=>.55+.45*v.vel;
/* 연속 파형 노브(0–1): 사인 → 삼각 → 톱니 → 사각 → 좁은 펄스. 이웃한 두 파형을 섞고 마지막 구간은 펄스 폭을 줄인다.
   톱니·펄스는 polyBLEP. 삼각과 사인은 위상을 맞춰 0에서 올라가게 둔다 */
function tpMw(ph,dt,w){const u=w*4;if(u<1){const t=ph+.25,tr=1-4*Math.abs(t-Math.floor(t)-.5);return sn(ph)*(1-u)+tr*u;}
 if(u<2){const a=u-1,t=ph+.25,tr=1-4*Math.abs(t-Math.floor(t)-.5);let q=ph+.5;q-=Math.floor(q);return tr*(1-a)+(2*q-1-blep(q,dt))*a;}
 if(u<3){const a=u-2;let q=ph+.5;q-=Math.floor(q);return(2*q-1-blep(q,dt))*(1-a)+sqB(ph,dt,.5)*a;}
 const pw=.5-.4*Math.min(1,u-3);return sqB(ph,dt,pw)+(1-2*pw)*.9;/* 좁아질수록 생기는 직류를 대략 뺀다 */}
/* 2배 오버샘플용 4차 저역 통과(0.45·SR)가 _dspva.js의 Dec2. 보이스마다 하나씩 */
/* 백색 잡음(보이스별 xorshift32, Math.random보다 싸고 결정적) */
function tpRnd(v){let x=v.rs|0||0x9e3779b9;x^=x<<13;x^=x>>>17;x^=x<<5;v.rs=x;return(x>>>0)/2147483648-1;}
/* 1극 직류 차단(약 10Hz). 상태는 v[key] */
function tpDC(v,x){const y=x-(v.dcx||0)+.9987*(v.dcy||0);v.dcx=x;v.dcy=y;return y;}
