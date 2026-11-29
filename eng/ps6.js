/* ---------------- Polysix (ps6) ----------------
   기준: Korg Polysix 사용 설명서와 사양표(manualslib.com/manual/631589, 5·9·10·11·14–16·23쪽),
         이펙트 회로 해석(asahi-net.or.jp/~wz4k-tnk/MY/ps6fx.html: MN3004 BBD, NE571 컴팬더, 4069 인버터 LFO 3개)
   - 보이스 6개. VCO 1개: 옥타브 16' 8' 4', 파형 톱니 / PW / PWM. PW·PWM 노브 하나(PW 모드에서는 폭, PWM 모드에서는 깊이), PWM SPEED는 PWM 전용 LFO
   - 서브 발진기 OFF / 1옥타브 아래 / 2옥타브 아래(분주한 사각파). 튠 ±50센트
   - MG: 약 30초 한 주기(0.033Hz)–50Hz, 딜레이 최대 약 8초(모든 건반을 뗐다가 다시 누르면 처음부터), 목적지 VCO / VCF / VCA 중 하나
   - VCF: SSM2044 4극 24dB/oct, 공진 최대에서 자기 발진, EG INT(정·역), KBD TRACK 0–150%
   - EG(ADSR 하나): 어택·디케이·릴리스 각 약 1ms–15s. VCA 모드 EG / GATE, 감쇠기 -10dB–+10dB 11단
   - 이펙트(모노): CHORUS, PHASE, ENSEMBLE. 노브 하나: CHORUS·PHASE는 속도(빨라질수록 깊이가 자동으로 줄어든다), ENSEMBLE은 세기
     BBD 클럭에서 구한 지연: PHASE 0.5–2.6ms(되먹임 없음, 실제로는 플랜저), CHORUS 2.1–4.3ms. ENSEMBLE은 BBD 세 줄
   - 키 모드 POLY, UNISON(6보이스를 한 음에, 조금씩 어긋나게). CHORD MEMORY는 없음
   - 근사: PW 범위(50%–8%), PWM SPEED 범위(0.2–15Hz), MG 깊이(VCO ±1옥타브, VCF ±3옥타브, VCA 100%), MG 파형(삼각),
     VCF 범위(10Hz–20kHz)와 EG INT 최대(8옥타브), 서브 레벨(고정 0.7), 이펙트 LFO 속도와 ENSEMBLE 지연·속도(BBD 클럭 숫자가 공개 자료에서 불완전),
     SSM2044를 트랜지스터 래더 모델로 대신함, 유니즌 디튠(±7센트) */
const PSO=[-12,0,12];
function psI(v,p,S){v.S=S;v.e=new AEnv();v.e.on();v.ga=0;const N=(p.asg|0)===1?6:1;v.u=[];
 for(let i=0;i<N;i++)v.u.push({o:new AnaOsc(),so:new AnaOsc(0),f:new AnaLad(),sc:0,dc:N>1?(i/(N-1)*2-1)*7:0,dr:{}});}
function psRT(v){v.e.on();}function psRel(v){v.e.off();}
function psR(v,p,k,S){glide(v,p,k);const n=v.cn;
 const env=v.e.tick(k.psA,k.psD,(p.s??5)/10,k.psR);const gate=(p.vca|0)===1;v.ga+=((v.e.st===4||v.e.st===0?0:1)-v.ga)*.05;
 if(v.e.st===0&&(!gate||v.ga<1e-4)){v.dead=true;return 0;}
 const mg=S.psl*S.psD*(p.mgl||0)/10,dst=p.mgd|0;const wv=p.wav|0;
 const pw=wv===0?.5:wv===1?.5-(p.pw||0)/10*.42:.5-(p.pw||0)/10*.42*(.5+.5*S.pspw);
 const ev=(p.pol|0)?-env:env;const lc=Math.log2(10)+(p.cut??5)*1.0966+ev*(p.eg||0)*.8+(dst===1?mg*3:0)+(n-60)/12*(p.kbd??3)/10*1.5;
 const fc=Math.pow(2,lc),r=(p.res||0)/10*1.04,sb=p.sub|0;let out=0;const N=v.u.length;
 for(let i=0;i<N;i++){const u=v.u[i];const dr=anaDrift(u.dr,2)+u.dc;
  const dt=Math.min(.45,mtof(n+PSO[p.oct??1]+(p.tune||0)+S.bend+(dst===0?mg*12:0)+dr*.01)*ISR);
  let x=u.o.run(dt,wv===0?0:1,pw,-1);
  /* 서브: 분주기. VCO가 되돌아간 횟수를 세어 2분주(1옥타브)·4분주(2옥타브) 사각을 같은 위상으로 만든다(대역 제한 발진기를 분주 시점에 리셋) */
  if(sb){const dv=sb===1?2:4;let sd=-1;if(u.o.wd>=0){u.sc=(u.sc+1)%dv;if(u.sc===0)sd=u.o.wd;}x+=u.so.run(dt/dv,1,.5,sd)*.7;}
  if(p._mute)x=0;out+=u.f.run(x*.45+tiny(),fc,r,1,4);}
 let amp=gate?v.ga:env;if(dst===2)amp*=1-(.5-.5*S.psl)*S.psD*(p.mgl||0)/10;/* VCA: 트레몰로, 최대에서 100% */
 return out*amp*k.psAt*(N>1?1.3/Math.sqrt(N):.75);}
Object.assign(ENG,{ps6:[psI,psR,psRel,psRT]});POLY.ps6=6;
HOOK.ps6={prep(S,p,k,n){p.mode=(p.asg|0)===1?1:0;
  k.psA=kn(p.a??0,.001,15);k.psD=kn(p.d??5,.001,15);k.psR=kn(p.r??3,.001,15);k.psAt=Math.pow(10,((p.att??5)-5)*2/20);
  k.psMr=kn(p.mgf??5,.033,50);k.psPr=kn(p.pws??5,.2,15);
  /* MG 딜레이: 모든 건반을 떼면 처음으로. 앞 절반 대기, 뒤 절반 서서히(근사) */
  const on=S.vs.some(v=>!v.rel&&!v.dead);S.psdt=on?(S.psdt||0)+n*ISR:0;const T=(p.mgdl||0)/10*8;S.psD=T<=0?1:cl((S.psdt-T*.5)/(T*.5),0,1);},
 lfo(S,p,k){S.psph=((S.psph||0)+k.psMr*ISR)%1;S.psl=1-4*Math.abs(S.psph-.5);S.pspp=((S.pspp||0)+k.psPr*ISR)%1;S.pspw=1-4*Math.abs(S.pspp-.5);},
 post(S,p,k,L,R,n){const fx=p.fx|0,sp=(p.fxs??5)/10;
  if(!S.psb){S.psb=[new AnaBBD(8000,12),new AnaBBD(8000,12),new AnaBBD(8000,12)];S.psq=[0,.333,.667];S.pse=0;}
  for(let i=0;i<n;i++){let x=(L[i]+R[i])*.7071;x=hp1(S,"psdc",x,10);/* 출력 커플링: 펄스의 직류 성분을 뺀다 */let y=x;
   if(fx===1||fx===2){/* CHORUS·PHASE: BBD 한 줄. 노브를 올리면 빨라지고 깊이는 준다 */
    const rt=kn(sp*10,.1,8);S.psq[0]=(S.psq[0]+rt*ISR)%1;const tri=1-4*Math.abs(S.psq[0]-.5),sine=tri*(1.5-.5*tri*tri);const dep=1-.75*sp;
    const lo=fx===1?2.1:.51,hi=fx===1?4.3:2.56,mid=(lo+hi)/2,half=(hi-lo)/2*dep;y=(x+S.psb[0].run(x,mid+half*sine))*.5;}
   else if(fx===3){/* ENSEMBLE: BBD 세 줄, 위상 120°씩 어긋난 느린 LFO + 공통 빠른 LFO. 노브는 세기 */
    const dep=sp;let s=0;S.pse=(S.pse+6*ISR)%1;
    for(let j=0;j<3;j++){S.psq[j]=(S.psq[j]+[.6,.71,.83][j]*ISR)%1;const m=Math.sin(2*Math.PI*S.psq[j]);s+=S.psb[j].run(x,5+dep*(2.5*m+.35*Math.sin(2*Math.PI*(S.pse+j/3))));}
    y=(x+s*.6)*.6;}
   L[i]=R[i]=y*.7071;}}};
