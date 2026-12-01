/* ---------------- tape synths: pulse (tpl) ----------------
   기준: OP-1 설명서 "square wave engine"(초판 "dual pulsetrain oscillator"), 노브 filter, amplitude, second pulse, modulation.
     op-101 청취 분석: 한 주기에 펄스가 둘, 둘의 크기와 상대 위치로 톱니와 사각 사이 음색. 음이 시작한 뒤 부드러워지고 작아지는 고정 감쇠(뜯는 느낌).
     filter: 저역 통과(키 팔로가 약함). amplitude: 감쇠 뒤 남는 크기, 절반을 넘으면 밝아짐(클리핑).
     second pulse: 최소면 두 펄스가 겹쳐 톱니, 올리면 둘째 펄스가 늦어져 PWM 같은 스윕, 최대(반 주기)면 한 옥타브 위.
     modulation: 가운데가 0인 양극 LFO, 가운데서 멀수록 빠르고 깊다. 음수는 둘째 펄스 위치, 양수는 둘째 펄스 크기(트레몰로 → AM)
   - 펄스열 적분 = 톱니: 출력 = (톱니(φ) + a₂·톱니(φ - q)) / (1 + |a₂|). q = 0이면 톱니, q = 0.5, a₂ = 1이면 한 옥타브 위 톱니. 두 톱니 모두 polyBLEP
   - 고정 감쇠: 음 시작에서 1 → amplitude(앞 절반 기준)로 0.25초 시정수. 컷오프도 감쇠를 따라 내려간다
   - amplitude 절반 이상: tanh 구동(최대 6배)
   - modulation LFO: 사인, 속도 0.4·2^(6.5·|m|)Hz(0.4–36Hz), 깊이 |m|. 음수: q ± 0.2·깊이, 양수: a₂ = 1 + 깊이·LFO
   - 필터: 2극 SVF 저역 통과, 공진 고정, 키 팔로 1/2
   - 근사: 감쇠 시간, 필터 범위, LFO 속도 범위와 모양 */
function tplI(v){v.ph=Math.random();v.lf=0;v.t=0;v.f=new VSVF();v.cc=0;v.g=.1;}
function tplR(v,p,k,S){const e=tpA(v,k);if(e<0)return 0;const nt=tpN(v,p,k,S);const f0=mtof(nt),d=f0*ISR;
 const am=p.pam??.5,mo=p.pmo||0,dp=Math.abs(mo);v.t+=ISR;const pe=Math.exp(-v.t/.25),sus=Math.min(1,am*2),lv=sus+(1-sus)*pe;
 let q=(p.p2p??.3)*.5,a2=1;if(dp>.02){v.lf+=.4*Math.pow(2,6.5*dp)*ISR;if(v.lf>=1)v.lf-=1;const l=sn(v.lf);if(mo<0)q=cl(q+l*dp*.2,0,.5);else a2=1+dp*l;}
 if(v.cc--<=0){v.cc=15;v.g=Math.tan(Math.PI*cl(220*Math.pow(2,(nt-57)/24+(p.pfl??.6)*7.5-2.5)*(.6+.8*pe),20,SR*.45)*ISR);}
 let ph=v.ph+d;if(ph>=1)ph-=1;v.ph=ph;let q2=ph-q;if(q2<0)q2+=1;
 let x=(2*ph-1-blep(ph,d)+a2*(2*q2-1-blep(q2,d)))/(1+Math.abs(a2));
 if(am>.5){const dr=1+(am-.5)*10;x=th(x*dr)/th(dr);}
 const y=v.f.run(x*lv,v.g,1.3);
 return y*e*tpVel(v)*.4;}
Object.assign(ENG,{tpl:[tplI,tplR]});POLY.tpl=10;
