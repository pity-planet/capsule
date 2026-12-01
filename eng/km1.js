/* ===================== Korg M1 워크스테이션 (km1): AI(Advanced Integrated) 합성 =====================
   기준: Korg M1 Owner's Manual / Reference Guide(프로그램 파라미터 구조)
   - 프로그램: OSC 모드(SINGLE: 발진기 1개, DOUBLE: 2개, DRUM KIT: 키마다 드럼 소리), 발진기마다 멀티사운드(PCM) 선택, 옥타브(16'·8'·4'),
     OSC2 인터벌(반음)과 디튠(센트), 두 발진기 레벨
   - 피치 EG: 시작 레벨, 어택 시간(시작 레벨에서 원래 음높이로)
   - VDF(디지털 저역 통과, 공진 없음): 컷오프 0–99, EG 강도, 키보드 트래킹, 벨로시티 감도, VDF EG
   - VDA: VDA EG와 벨로시티 감도. EG 모양: 0 → 어택 레벨(AT) → 브레이크 포인트(DT) → 서스테인 레벨(ST, 슬로프) → 릴리스(RT)
   - MG(LFO): 파형, 속도, 지연, 피치·VDF 강도
   - 이펙트 프로세서 2대(직렬): 리버브·초기 반사·딜레이·코러스·앙상블·플랜저·익사이터·오버드라이브 계열, 밸런스(원음/효과)
   - 동시 발음 16 (DOUBLE은 실기에서 8)
   근사: ROM 멀티사운드는 합성 소스(eng/_rom.js, GM 소스 재사용), EG·컷오프 눈금, VDF 기울기(2극), VDF EG를 4개 값으로 줄임,
        이펙트 33종 가운데 11종만, 알고리즘 수치 */
const M1MS=[['piano',0,0],['e.piano 1',4,0],['e.piano 2',5,0],['clav',7,0],['organ 1',16,0],['organ 2',17,0],['pipe organ',19,0],['strings',48,0],['pizzicato',45,0],['brass',61,0],
 ['trumpet',56,0],['flute',73,0],['pan flute',75,0],['choir',52,0],['voice',53,0],['slap bass',36,0],['fretless',35,0],['pick bass',34,0],['syn bass',38,0],['guitar',25,0],
 ['koto',107,0],['kalimba',108,0],['marimba',12,0],['vibe',11,0],['bell',14,0],['glass',98,2],['digi pad',88,0],['saw',81,0],['square',80,0],['pulse',91,0],['sine',79,0],['noise',122,0],['orch hit',55,0],['fx bell',112,0]];
/* 소스만 빌린다: 엔벨로프·필터는 VDF·VDA가 맡으므로 TVA는 열어 두고(서스테인 1) 원래 샘플의 자연 감쇠(모달 부분음)는 남긴다 */
/* scv.js(GMI)가 이 파일보다 뒤에 읽히므로 처음 쓸 때 만든다 */let M1S_=null;const m1Src=()=>M1S_||(M1S_=M1MS.map(([nm,gi,pi])=>{const I=GMI[gi];const P=I.p[Math.min(pi,I.p.length-1)];return Object.assign({},P,{a:.0005,d:30,s:1,r:30,fc:20000,fe:0,lv:1,det:0,oct:0,tr:null});}));
const M1DK=[[36,35],[37,36],[38,37],[39,38],[40,40],[41,39],[42,42],[43,44],[44,46],[45,41],[46,45],[47,47],[48,48],[49,50],[50,49],[51,51],[52,56],[53,54],[54,75],[55,57],[56,64],[57,63],[58,69],[59,55]];/* 드럼 킷 모드: 건반 → GM 타악기(근사 배치) */
const m1T=v=>v<=0?0:.002*Math.pow(10000,cl(v,0,99)/99);/* 0–99 → 초 */
function m1Env(e,at,al,dt,bp,st,sl){e.st=0;e.v=0;e.c=[at,al,dt,bp,st,sl];e.t=0;e.fr=0;}
function m1EnvT(e,rel,rt){const c=e.c;if(rel){if(e.st<9){e.st=9;e.rk=Math.exp(-6.9/Math.max(1,rt*SR));}e.v*=e.rk;return e.v;}
 switch(e.st){case 0:e.v+=c[1]/Math.max(1,c[0]*SR);if(c[0]<=0||e.v>=c[1]){e.v=c[1];e.st=1;e.fr=e.v;e.t=0;}break;
  case 1:{const T=c[2]*SR;e.t++;e.v=T<=0?c[3]:e.fr+(c[3]-e.fr)*Math.min(1,e.t/T);if(e.t>=T){e.st=2;e.fr=e.v;e.t=0;}break;}
  case 2:{const T=c[4]*SR;e.t++;e.v=T<=0?c[5]:e.fr+(c[5]-e.fr)*Math.min(1,e.t/T);if(e.t>=T){e.st=3;}break;}
  default:e.v=c[5];}return e.v;}
function km1I(v,p,S){const om=p.om|0;v.ps=[];v.dk=0;
 if(om===2){const m=M1DK.find(x=>x[0]===((v.n-36)%24+24)%24+36);const d=m&&GMDR[m[1]];if(!d){v.dead=true;return;}romVI(v,{p:d[1]},{n:v.n,ta:1,td:1,tr:1});v.dk=1;}
 else{const P=[];const add=(ms,oc,int,det,lv)=>{const SRC=m1Src(),s=SRC[cl(ms|0,0,SRC.length-1)];P.push(Object.assign({},s,{oct:(s.oct||0)+((oc??1)|0)-1/* 0 16', 1 8', 2 4' */,det:(s.det||0)+int*100+det,lv}));};
  const b=(p.obal??50)/100;add(p.ms1,p.oc1,0,0,om===1?1-b*.5:1);if(om===1)add(p.ms2,p.oc2,p.oint|0,p.odt||0,b);romVI(v,{p:P},{n:v.n,ta:1,td:1,tr:1});}
 /* VDA·VDF EG */const vv=v.vel;v.ae={};v.fe={};
 m1Env(v.ae,m1T(p.aat),(p.aal??99)/99,m1T(p.adt),(p.abp??90)/99,m1T(p.ast),(p.asl??80)/99);
 m1Env(v.fe,m1T(p.fat),1,m1T(p.fdt),((p.fsl??40)+99)/198,m1T(p.fdt)*1.5,(p.fsl??40)/99);
 v.va=1-(p.avv??30)/99*(1-vv);v.vf=new SVF();v.t=0;v.mgph=0;
 v.fc0=30*Math.pow(2,(p.vfc??60)/99*9.2)*Math.pow(2,((p.vfk??40)/99)*(v.n-60)/12)*Math.pow(2,(p.vfv??30)/99*2.5*(vv-.75));}
function km1R(v,p,k,S){glide(v,p,k);v.t++;const ts=v.t*ISR;
 const ae=m1EnvT(v.ae,v.rel,m1T(p.art??40)),fe=m1EnvT(v.fe,v.rel,m1T(p.frt??40));if(v.rel&&ae<1e-4){v.dead=true;return 0;}
 /* MG: 지연 뒤 서서히 */let mg=0;const md=(p.mgd??0)>0?m1T(p.mgd):0;if(ts>md){const f=.05*Math.pow(400,(p.mgf??50)/99);v.mgph+=f*ISR;v.mgph-=Math.floor(v.mgph);const w=p.mgw|0,ph=v.mgph;
  mg=(w===0?1-4*Math.abs(ph-.5):w===1?2*ph-1:w===2?(ph<.5?1:-1):Math.sin(2*Math.PI*ph))*Math.min(1,(ts-md)/.25);}
 const pe=(p.pes||0)/99*12*(p.pat>0?Math.exp(-ts/m1T(p.pat)):0);
 const pm=mg*((p.mgp||0)/99*1+S.mw*.6)+pe;
 let x=romVR(v,k,v.dk?0:S.bend,v.dk?0:pm,S);if(v.dead&&!v.rel){v.dead=false;}
 const fc=v.fc0*Math.pow(2,(p.vfe??50)/99*6*(fe-.5)+mg*(p.mgv||0)/99*2);if(fc<SR*.42){v.vf.run(x,gtan(fc),1.414);x=v.vf.lp;}
 return x*ae*v.va*.6;}
const M1FX=[null,[0,1,2.2,5500,20],[0,.5,1,7000,5],[0,.7,1.8,9000,0],[0,.25,.35,8000,0],[2,300,.35],[2,330,.45,1],[1,9,.5,2.2,.1],[1,14,.8,4,.2],[1,2,.2,1.6,.8],[3],[4]];
HOOK.km1={prep(S,p,k){if(!S.m1F)S.m1F=[new RomFx(),new RomFx()];[1,2].forEach(j=>{const F=S.m1F[j-1],t=p['e'+j+'t']|0;if(F.key===t)return;F.key=t;const d=M1FX[t];if(!d){F.kind=-1;return;}F.kind=d[0];
  if(d[0]===0)F.rv.set(d[1],d[2],d[3],d[4]);else if(d[0]===1)F.ch.set(d[1],d[2],d[3],d[4]);else if(d[0]===2)F.ch.set(d[1],0,0,d[2],d[3]);});},
 post(S,p,k,L,R,n){const F=S.m1F;if(!F)return;for(let j=0;j<2;j++){const f=F[j];if(f.kind<0)continue;const b=(p['e'+(j+1)+'l']??30)/100;
  for(let i=0;i<n;i++){const o=f.run(L[i],R[i]);if(f.kind>=3){L[i]+=o[0]*b;R[i]+=o[1]*b;}else{L[i]=L[i]*(1-b*.5)+o[0]*b;R[i]=R[i]*(1-b*.5)+o[1]*b;}}}}};
Object.assign(ENG,{km1:[km1I,km1R,null,null]});POLY.km1=16;
