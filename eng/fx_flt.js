/* ===== 필터: TPT 래더·SVF 오토필터, 엔벨로프 필터(Mu-Tron III), 와우(Cry Baby) =====
 V. Zavalishin, "The Art of VA Filter Design" 2판: 4극 래더는 영지연 되먹임을 선형으로 풀고 입력단만 tanh로 포화(근사),
 2극은 Simper SVF(fx_0lib.js). 컷오프는 4표본마다 다시 계산 */
class FzLad{constructor(){this.s=new Float64Array(4);}
 run(x,g,k,d){const G=g/(1+g),b=1/(1+g),s=this.s;const S=G*G*G*b*s[0]+G*G*b*s[1]+G*b*s[2]+b*s[3],G4=G*G*G*G;const y4=(G4*x+S)/(1+k*G4);let u=x-k*y4;u=Math.tanh(u*d)/d;
  for(let i=0;i<4;i++){const v=(u-s[i])*G,y=v+s[i];s[i]=y+v;u=y;}return u;}
 z(){fzZ(this.s);}}
Object.assign(FXM,{
 /* type 0 lp24 래더, 1 lp12, 2 bp, 3 hp (SVF), 4 와우
  컷오프 = cut * 2^(ldep*2*LFO + edep*12*엔벨로프), 엔벨로프는 피크 검출(공격 2 ms, 해제 rel)
  와우(Dunlop Cry Baby GCB95, ElectroSmash 분석 참고): 350 Hz~2.2 kHz 공진 대역통과에 저역을 조금 섞은 근사, pos가 페달 위치 */
 flt:class{constructor(){this.p={type:0,cut:1200,res:4,lhz:1,ldep:0,edep:0,drv:0,rel:.08,pos:-1,auto:0,mix:1};this.l=[new FzLad(),new FzLad()];this.f=[new FzSVF(),new FzSVF()];this.lf=new FzLFO(0);this.e=0;this.g=0;this.k=0;this.ad=[new FzADAA(),new FzADAA()];}
  run(iL,iR,L,R,n){const p=this.p,t=p.type|0,Q=cl(p.res,.3,30),ld=cl(p.ldep,0,1),ed=cl(p.edep,-1,1),dr=1+cl(p.drv,0,1)*6,aA=fzK(.002),aR=fzK(Math.max(.01,p.rel||.08));
   const kL=4*Math.min(1.06,Math.max(0,(Q-.5)/12)),comp=1+kL*.3;const wah=t===4,wp=p.pos;
   for(let i=0;i<n;i++){const x=(iL[i]+iR[i])*.5,a=Math.abs(x);this.e+=(a-this.e)*(a>this.e?aA:aR);this.lf.tick(p.lhz||1);
    if((i&3)===0){let fc;if(wah&&wp>=0&&!p.auto)fc=350*Math.pow(2200/350,cl(wp,0,1));else fc=cl(p.cut,20,20000)*Math.pow(2,ld*2*this.lf.sin()+ed*12*Math.min(.5,this.e));fc=cl(fc,20,SR*.45);
     this.g=Math.tan(Math.PI*fc*ISR);if(t){for(const f of this.f)f.set(fc,wah?Q:Q);}}
    for(let c=0;c<2;c++){let v=c?iR[i]:iL[i];if(dr>1)v=this.ad[c].run(0,v*dr,0)/Math.sqrt(dr);/* 입력 드라이브: tanh + ADAA(fx_drv.js) */let y;
     if(t===0)y=this.l[c].run(v,this.g,kL,1.2)*comp;else{const F=this.f[c];F.run(v);y=t===1?F.lp:t===2?F.bp*F.k:t===3?F.hp:F.bp*F.k*2.2+F.lp*.3;}
     if(c)R[i]=y;else L[i]=y;}}
   for(const q of this.l)q.z();for(const q of this.f)q.z();}}
});
