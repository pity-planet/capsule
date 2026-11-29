/* ===================== Roland CR-78 CompuRhythm (cr78) =====================
   기준: Roland CR-78 Service Notes(1979, 음원 보드 VG-11A 회로도와 15쪽 공장 교정표), 사용 설명서.
   공장 교정표의 주파수, 감쇠(첫 봉우리에서 1/10, 즉 -20dB까지), 출력 레벨(Vpp)을 그대로 쓴다.
   - BD 62.5Hz 100ms, SD 톤 340Hz, RS 1480Hz 5ms, 클라베 2630Hz 18ms, 하이 봉고 600Hz 40ms, 로 봉고 400Hz 40ms, 로 콩가 208Hz 150ms
     (BD·봉고·콩가·SD 톤은 트랜지스터 하나짜리 위상 이동 "링잉" 발진기, RS·클라베는 700mH 코일 LC 탱크를 다이오드 펄스로 울림)
   - HH·CY·마라카스: 금속음 발진기가 없다. 잡음 → 공용 VCA → 45mH∥0.0068µF 탱크(약 9.1kHz) → 고역 통과. 엔벨로프만 다르다
     HH 0.018µF·1.5M(60ms), 마라카스 0.0082µF·1M(20ms), CY 빠른 0.0082µF·470k + 느린 0.12µF·4.7M 꼬리(350ms). 열린 하이햇은 없다
   - SD 잡음: 0.018µF·1.5M 엔벨로프, 10.5kHz 저역 뒤 강한 고역 통과. 톤은 약 20ms, 잡음 꼬리가 뒤를 잇는다
   - 메탈릭 비트: CMOS 사각파 셋(6170·5620·4080Hz) → VCA(50ms) → 약 5.6kHz 탱크
   - 카우벨: 자유 발진 800·555Hz 위상 이동 발진기 → VCA(60ms) → 탱크(C550 값이 흐려 3.5kHz로 읽음, 근사)
   - 귀로: 잡음을 125Hz(높음)·77Hz(낮음) 사각파로 잘라 약 6.1kHz 탱크로. 게이트 길이는 회로도에서 확인 못 해 근사(높음 70ms, 낮음 140ms)
   - 탬버린: 잡음 → VCA(220ms) → 탱크("1R" 코일 값이 부품표에 없어 중심 주파수는 근사 7kHz)
   - 패널: VOLUME, BALANCE(아래로 BD쪽, 위로 고음 타악기쪽), ACCENT(마스터 VCA를 액센트 스텝에서 올림, 음색별이 아님),
     ADD VOICE(탬버린, 귀로, 메탈릭 비트 크기). 내부 트리머(BD·봉고·콩가 음높이·감쇠, VR60 HH/CY/M 레벨, VR61 SD 레벨)도 페이지로 둔다 */
(()=>{
const K=v=>(v??5)/10,trim=(v,span)=>Math.pow(2,((v??5)-5)/5*span);/* 내부 트리머: 5 = 공장값, 양끝 ±span 옥타브 */
const t60=t20=>t20*3;/* 교정표의 -20dB 시간을 -60dB 시간으로 */
const lev=Vpp=>Vpp/.8;/* 교정표 출력 레벨, RS 0.8Vpp를 1로 */

/* 링잉 발진기: 공진기 + 트리거가 결합 커패시터를 지나며 생기는 첫 스파이크 */
function ring(v,f,t20,ts,spike){const x=v.t===1?1:0;let y=v.r.run(x,f,t60(t20));if(spike)y+=spike*Math.exp(-ts/.0006)*(ts<.003?1:0);return y;}
const P={};
const rv=(f0,t20,L,fk,dk,grp,spike)=>({init(v){v.r=new DKRes();v.grp=grp;},run(v,p,S,ts){return ring(v,f0*trim(p[fk],.5),t20*trim(p[dk],1),ts,spike)*lev(L)*(grp==='bd'?S.crBd:S.crHi);}});
P.bd=rv(62.5,.1,.4,'bdf','bdd','bd',.35);
P.lc=rv(208,.15,.3,'lcf','lcd','bd');/* 콩가는 BALANCE의 BD 쪽 묶음 */
P.lb=rv(400,.04,.15,'lbf','lbd','hi');P.hb=rv(600,.04,.15,'hbf','hbd','hi');
P.rs={init(v){v.r=new DKRes();},run(v,p,S,ts){return v.r.run(v.t===1?1:0,1480,t60(.005))*lev(.8)*S.crHi;}};
P.cl={init(v){v.r=new DKRes();},run(v,p,S,ts){return v.r.run(v.t===1?1:0,2630,t60(.018))*lev(.15)*S.crHi;}};
P.sd={init(v){v.r=new DKRes();v.f=new DKOne();v.h1=new DKOne();v.h2=new DKOne();},run(v,p,S,ts){const tone=v.r.run(v.t===1?1:0,340,t60(.02))*.9;
 const n=v.h2.hp(v.h1.hp(v.f.lp(Math.random()*2-1,10500),6400),6400);return (tone+n*Math.exp(-ts/.027)*1.6)*lev(.4)*trim(p.sdl,1)*S.crHi;}};
/* 잡음 금속음(HH, CY, 마라카스): 공용 9.1kHz 탱크 */
const met=(env,L,g)=>({init(v){v.b=new DKSvf();v.h1=new DKOne();v.h2=new DKOne();},run(v,p,S,ts){v.b.run(Math.random()*2-1,9100,2.5);const y=v.h2.hp(v.h1.hp(v.b.bp,3000),3000);return y*env(ts)*lev(L)*g*trim(p.hhl,1)*S.crHi;}});/* g: 교정표 레벨에 맞춘 잡음 크기 보정 */
P.hh=met(ts=>Math.exp(-ts/.027),.4,1.07);P.ma=met(ts=>Math.exp(-ts/.0082),.4,1.2);P.cy=met(ts=>.8*Math.exp(-ts/.0039)+.2*Math.exp(-ts/.33),.4,1.4);/* CY 꼬리: 0.12µF·4.7M 공칭에서 교정표 350ms에 맞춤 */
P.mb={init(v){v.o=new DKSq([6170,5620,4080]);v.b=new DKSvf();},run(v,p,S,ts){v.b.run(v.o.run(1),5600,2);return v.b.bp*Math.exp(-ts/(.05/2.303))*lev(.35)*.4*K(p.mbl)*2*S.crHi;}};
P.cb={init(v){v.b=new DKSvf();},run(v,p,S,ts){const x=Math.sin(2*Math.PI*800*ts+S.crCb1)*.6+Math.sin(2*Math.PI*555*ts+S.crCb2)*.4;/* 자유 발진: 위상이 노트마다 다르다 */
 v.b.run(x,3500,.9);return (v.b.bp*.7+x*.3)*Math.exp(-ts/(.06/2.303))*lev(.2)*2.5*S.crHi;}};
const gu=(rate,gate)=>({init(v){v.b=new DKSvf();},run(v,p,S,ts){const ch=ts<gate&&((ts*rate)%1)<.5?1:0;v.b.run((Math.random()*2-1)*ch,6100,2.2);if(ts>gate+.03)v.dead=true;return v.b.bp*lev(.3)*.6*K(p.gul)*2*S.crHi;}});
P.gu=gu(125,.07);P.gul=gu(77,.14);
P.tb={init(v){v.b=new DKSvf();},run(v,p,S,ts){v.b.run(Math.random()*2-1,7000,2.5);return v.b.bp*Math.exp(-ts/(.22/2.303))*lev(.25)*.45*K(p.tbl)*2*S.crHi;}};
/* 패드 배치(역할 순서): 0 BD, 2 SD, 3 RS, 4 귀로(짧게), 5 HH, 7 CY, 8 로 콩가, 9 로 봉고, 10 하이 봉고, 11 카우벨, 12 클라베, 13 마라카스, 14 탬버린, 15 메탈릭 비트, 1 귀로(길게). 6(열린 햇)은 CR-78에 없어 비움 */
const pads=new Array(16).fill(null);[[0,'bd'],[1,'gul'],[2,'sd'],[3,'rs'],[4,'gu'],[5,'hh'],[7,'cy'],[8,'lc'],[9,'lb'],[10,'hb'],[11,'cb'],[12,'cl'],[13,'ma'],[14,'tb'],[15,'mb']].forEach(([i,k])=>pads[i]=P[k]);
dkRegister('cr78',{pads,gain:.75});
/* BALANCE(50k B, 와이퍼 접지)와 ACCENT(마스터 VCA): 블록마다 계산. 액센트는 그 노트가 액센트일 때 보이스 게인으로 */
HOOK.cr78={prep(S,p){const b=K(p.bal);S.crBd=Math.min(1,2*(1-b));S.crHi=Math.min(1,2*b);if(S.crCb1==null){S.crCb1=Math.random()*6.28;S.crCb2=Math.random()*6.28;}S.crCb1=(S.crCb1+2*Math.PI*800*128*ISR)%6.2832;S.crCb2=(S.crCb2+2*Math.PI*555*128*ISR)%6.2832;}};
const ini=ENG.cr78[0];ENG.cr78[0]=(v,p,S)=>{ini(v,p,S);if(!v.dead&&v.ac)v.g=Math.pow(10,K(p.acc)*6/20);};/* ACCENT 최대 약 +6dB(근사) */
})();
