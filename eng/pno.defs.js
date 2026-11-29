/* ---- 피아노 (물리 모델): 그랜드, 업라이트, 펠트, CP-70 ---- 엔진은 eng/pno.js */
(()=>{dedSP('pno',{typ:['instrument',0,3,0,'sel',['grand','upright','felt','cp-70']],hard:['hammer',0,1,.5],dec:['sustain',.2,2,1],det:['unison detune',0,4,1],inh:['stiffness',0,1,.5],
  pos:['strike pos',.05,.3,.12],tone:['brightness',0,1,.6],nz:['mechanics',0,1,.3],r:['damper',.05,2,.3,'exp'],spr:['stereo',0,1,.5],bod:['soundboard',0,1,.5]});
 EK.pno=['typ','hard','dec','det','inh','pos','tone','nz','r','spr','bod','gl','mode'];
 const pages=[['hammer',['hard','pos','tone','nz']],['string',['dec','det','inh','r']],['body',['bod','spr','typ','vol']]];
 const AP='현 사이 결합, 사운드보드(FDN), 해머 비선형은 근사';
 [['grand',0,{hard:.55,dec:1,det:.8,inh:.5,pos:.12,tone:.6,nz:.25,r:.3,spr:.6,bod:.5},'concert grand'],['upright',1,{hard:.65,dec:.8,det:1.8,inh:.7,pos:.14,tone:.5,nz:.4,r:.22,spr:.3,bod:.6},'upright'],
  ['felt',2,{hard:.15,dec:.9,det:1,inh:.45,pos:.1,tone:.3,nz:.7,r:.45,spr:.5,bod:.4},'felt piano'],['cp70',3,{hard:.7,dec:.5,det:2.5,inh:.8,pos:.16,tone:.7,nz:.3,r:.2,spr:.4,bod:0},'cp-70 electric grand']].forEach(([id,ty,d,nm])=>{
  const m=dedModel(id,'pno',Object.assign({typ:ty,vol:.9},d),pages,[['soft',{hard:Math.max(.05,d.hard-.3)}],['bright',{hard:Math.min(1,d.hard+.25),tone:Math.min(1,d.tone+.3)}]],AP);if(m){m.name=nm;m.scene='piano';}});})();
