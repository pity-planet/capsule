/* ---------------- tape synths: dr wave (tdw) ----------------
   기준: OP-1 설명서 "raw 8-bit style engine"(초판 "frequency domain synthesis"), 노브 wave type and length, filter, phase, chorus.
     op-101 청취 분석: 파형 → 필터 → 다시 표본화 → 코러스.
     wave type & length: 톱니 → 사각 → 삼각으로 바뀌며 세 바퀴를 돈다. 첫 바퀴는 표본 줄임 없음, 둘째 바퀴에서 표본 줄임이 커져
       경계에서 한 주기에 2–3표본, 셋째 바퀴에서 다시 사라진다.
     filter: 공진이 고정된 필터. 올리면 저역 통과가 사인에서 원래 파형까지 열리고, 더 올리면 고역 통과가 저음을 깎아 거의 무음까지.
     phase: 읽는 속도. 한쪽은 한 번만 훑고 멈춰 펄스 폭처럼, 다른 쪽은 되감아 반복해 오실레이터 싱크처럼.
     chorus: 음정을 흔든 사본을 섞는 LFO 속도(끔 → 약 1–2Hz), 깊이 고정, 건반마다 LFO 재시작
   - 파형: 순수 계산(톱니, 사각, 삼각을 섞음). 표본 줄임 = 한 주기를 N칸(256 → 3)으로 나눠 칸마다 값 유지
   - 8비트: 출력 직전에 256단계로 양자화
   - 2배 오버샘플 후 4차 저역 통과로 내림(앨리어싱은 8비트 성격으로 일부 남김)
   - 순서: 설명과 달리 표본 줄임(위상 칸 나누기)이 필터 앞에 온다. 칸 나누기를 위상에서 하므로 결과가 같은 성격이라 근사로 둔다
   - 근사: 바퀴 구간, 표본 줄임 곡선, 필터 범위와 공진, phase 배율(최대 8배), 코러스 지연(5±3ms)과 최대 속도 3Hz */
const tdwW=(r,s)=>{const sw=2*r-1,sq=r<.5?1:-1,tr=1-4*Math.abs(r-.5);return s<.5?sw*(1-2*s)+sq*2*s:sq*(2-2*s)+tr*(2*s-1);};
function tdwI(v){v.ph=0;v.f=new VSVF();v.dc=new Dec2();v.cb=new Float32Array(1024);v.cw=0;v.lp=0;v.cc=0;v.g=.1;v.hp=0;}
function tdwR(v,p,k,S){const e=tpA(v,k);if(e<0)return 0;const nt=tpN(v,p,k,S);const f0=mtof(nt),d=f0*ISR*.5;
 const u=cl(p.wtl??.1,0,.9999)*3,lap=Math.floor(u),fr=u-lap,srr=lap===0?0:lap===1?fr:1-fr;const N=Math.max(3,Math.round(256*Math.pow(2,-srr*6.5)));
 if(v.cc--<=0){v.cc=15;const fl=p.wfl??.45;if(fl<.5){v.hp=0;v.g=Math.tan(Math.PI*cl(f0*Math.pow(2,fl/.5*7.5),20,SR*.9)*ISR*.5);}
  else{v.hp=1;v.g=Math.tan(Math.PI*cl(f0*Math.pow(2,(fl-.5)/.5*5-2),20,SR*.9)*ISR*.5);}}
 const x=p.wph||0,sc=1+Math.abs(x)*7;let y=0;
 for(let o=0;o<2;o++){let ph=v.ph+d;if(ph>=1)ph-=1;v.ph=ph;let r=ph*sc,z=1;if(x<0){if(r>=1){r=0;z=0;}}else r-=Math.floor(r);
  if(N<256)r=Math.floor(r*N)/N;let w=tdwW(r,fr)*z;v.f.run(w,v.g,1.1);w=v.hp?v.f.hp:v.f.lp;y=v.dc.run(w);}
 y=Math.round(y*127)/127;
 const ch=p.wch??.3;if(ch>.01){v.lp+=ch*ch*3*ISR;const ms=5+3*Math.cos(2*Math.PI*v.lp);v.cb[v.cw]=y;let rp=v.cw-ms*.001*SR;if(rp<0)rp+=1024;const i0=rp|0,f=rp-i0;
  const wet=v.cb[i0&1023]+(v.cb[(i0+1)&1023]-v.cb[i0&1023])*f;v.cw=(v.cw+1)&1023;const g=e*tpVel(v)*.38;v.sd=(y-wet)*.25*g;return(y+wet)*.5*g;}
 return y*e*tpVel(v)*.38;}
Object.assign(ENG,{tdw:[tdwI,tdwR]});POLY.tdw=8;
