/* ---------------- tape synths: dsynth (tds) ----------------
   기준: OP-1 설명서 "dual oscillator", 노브 waveform, waveform, envelope, filter cutoff frequency,
     shift를 누른 채 env crossfader, frequency, envelope modulation, cross modulation.
     설명서에는 노브 이름만 있어 각 노브가 하는 일은 이름대로 설계했다(근사)
   - 발진기 두 개. waveform 노브는 사인 → 삼각 → 톱니 → 사각 → 좁은 펄스를 잇는다(이웃 두 파형을 섞음).
     _ana.js의 AnaOsc(불연속점마다 polyBLEP, 하드 싱크 리셋도 대역 제한)를 파형마다 하나씩 두 개 돌려 섞는다
   - frequency: 발진기 2 음정 -24..+24반음(연속). envelope modulation: 엔벨로프가 발진기 2 음정을 ±24반음 움직임(싱크 스윕)
   - cross modulation: 앞 절반은 발진기 1 → 2 선형 FM(지수 최대 3), 뒤 절반은 2를 1에 하드 싱크하고 링 변조(1 × 2)를 섞는다
   - env crossfader(-1..1): 0이면 두 발진기 반반, 양수면 엔벨로프가 높을 때 발진기 1, 낮아지면 발진기 2로(음수는 반대)
   - envelope: 엔벨로프 → 컷오프 깊이(-1..1, ±6옥타브). OP-1은 엔벨로프가 하나라 진폭 ADSR을 같이 쓴다
   - 필터: 4극 래더(ZLad), 공진은 res, 키 팔로 1/2
   - 근사: 노브 기능 해석 전체, FM 지수, 깊이 범위 */
const TDS_W=[3,2,0,1,1];/* AnaOsc 파형 번호: 사인, 삼각, 톱니, 펄스, 좁은 펄스 */
function tdsI(v){const a=Math.random(),b=Math.random();v.a1=new AnaOsc(a);v.b1=new AnaOsc(a);v.a2=new AnaOsc(b);v.b2=new AnaOsc(b);v.f=new ZLad();v.o1=0;v.cc=0;v.g=.1;}
function tdsR(v,p,k,S){const e=tpA(v,k);if(e<0)return 0;const nt=tpN(v,p,k,S);const f1=mtof(nt),d1=f1*ISR;
 const xm=p.sxm||0;let d2=f1*Math.pow(2,((p.sfr||0)+(p.sem||0)*e*24)/12)*ISR;
 if(xm<.5)d2*=Math.max(.05,1+xm*6*v.o1);
 const w1=cl(p.sw1??.5,0,1)*4,i1=Math.min(3,w1|0),u1=w1-i1,w2=cl(p.sw2??.75,0,1)*4,i2=Math.min(3,w2|0),u2=w2-i2;
 const pw1=i1===3?.5-.4*u1:.5,pw2=i2===3?.5-.4*u2:.5;
 const A=v.a1.run(d1,TDS_W[i1],.5,-1),B=v.b1.run(d1,TDS_W[i1+1],i1+1===4?pw1:.5,-1);const sd=xm>=.5?v.a1.wd:-1;
 const o1=i1===3?B:A*(1-u1)+B*u1;
 const C=v.a2.run(d2,TDS_W[i2],.5,sd),D=v.b2.run(d2,TDS_W[i2+1],i2+1===4?pw2:.5,sd);const o2=i2===3?D:C*(1-u2)+D*u2;v.o1=o1;
 const xf=p.sxf||0,m2=cl(.5+xf*(.5-e),0,1);let x=o1*(1-m2)+o2*m2;if(xm>.5)x=x*(1.5-xm)+o1*o2*(xm-.5)*1.6;
 if(v.cc--<=0){v.cc=7;v.g=Math.tan(Math.PI*cl((p.cut||1600)*Math.pow(2,(p.sen??.4)*e*6+(nt-60)/24),20,SR*.45)*ISR);}
 const r=p.res??.3;const y=v.f.run(tpDC(v,x)*.6,v.g,r*3.8,0)*(1+r*.6);
 return y*e*tpVel(v)*.75;}
Object.assign(ENG,{tds:[tdsI,tdsR]});POLY.tds=8;
