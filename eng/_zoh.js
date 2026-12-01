/* ===================== 계단식 DAC 재생(영차 유지) 공용 부품: ptk(Amiga Paula), bchp(초기 PCM 드럼 머신) =====================
   보간 없이 표본마다 다음 클록까지 값을 유지하는 DAC(가변 클록 또는 주기 레지스터)를 그대로 흉내 낸다.
   계단 모서리는 2점 polyBLEP로 대역 제한해서 앱의 표본율에서 엉뚱한 접힘(비배음 앨리어싱)이 생기지 않게 한다.
   원래 DAC 출력에 있는 영상 성분(클록 주파수 근처의 거울 성분)은 남는다: 이것이 이 기기들의 소리 성격이고, 뒤의 아날로그 필터가 일부만 걸러 낸다 */
class ZohCh{constructor(){this.d=null;this.i=0;this.fr=0;this.cur=0;this.cy=0;this.on=false;this.ls=-1;this.end=0;this.y=0;}
 /* d: 데이터, i0: 시작 표본, end: 끝(포함 안 함), ls: 루프 시작(없으면 -1, 끝에 닿으면 ls로) */
 start(d,i0,end,ls){this.d=d;this.i=i0|0;this.fr=0;this.end=Math.min(end,d.length);this.ls=ls;this.on=this.i<this.end;const nv=this.on?d[this.i]:0;this.cy+=0;this.step(nv,0);}
 step(nv,t){/* t: 이번 출력 간격 안에서 모서리가 난 위치(0–1). 이번 표본과 다음 표본에 잔차를 나눈다 */const h=nv-this.cur;if(h!==0){this.y+=h*(1-t)*(1-t)*.5;this.cy-=h*t*t*.5;}this.cur=nv;}
 /* inc: 출력 표본 하나 동안 지나는 원본 표본 수. lin: 선형 보간(비교용) */
 run(inc,lin){this.y=this.cur+this.cy;this.cy=0;if(!this.on){if(this.cur!==0)this.step(0,0);return this.y;}
  if(lin){const d=this.d;const j=this.i+1>=this.end?(this.ls>=0?this.ls:-1):this.i+1;const nx=j<0?0:d[j];this.y=this.cur+(nx-this.cur)*this.fr;}
  let p=this.fr+inc;let t=(1-this.fr)/inc;
  while(p>=1){p-=1;this.i++;if(this.i>=this.end){if(this.ls>=0&&this.end-this.ls>1)this.i=this.ls;else{this.on=false;if(!lin)this.step(0,cl(t,0,1));else this.cur=0;break;}}
   const nv=this.d[this.i];if(lin)this.cur=nv;else this.step(nv,cl(t,0,1));t+=1/inc;}
  this.fr=p;return this.y;}}
