/* ---- Jupiter-8 (회로 재현) ---- 엔진은 eng/jp8.js. 슬라이더는 실기처럼 0–10 */
(()=>{const OF=['off','on'],RG=["16'","8'","4'","2'"];
 dedSP('jp8',{lfr:K10('lfo rate'),lfd:K10('lfo delay',0),lfw:['lfo wave',0,3,0,'sel',['tri','saw','square','random']],
  vml:K10('vco mod lfo',0),vme:K10('vco mod env-1',0),vmd:['vco mod dest',0,2,1,'sel',['vco-1','vco-1&2','vco-2']],
  pwa:K10('pwm',0),pws:['pwm source',0,2,1,'sel',['env-1','man','lfo']],
  xm:K10('cross mod',0),rg1:['vco-1 range',0,3,1,'sel',RG],w1:['vco-1 wave',0,3,1,'sel',['tri','saw','pulse','square']],
  syn:['sync',0,1,0,'sel',OF],rg2:['vco-2 range',0,3,1,'sel',RG],f2:['vco-2 fine',-50,50,0],lf2:['vco-2 low freq',0,1,0,'sel',['normal','low freq']],w2:['vco-2 wave',0,3,1,'sel',['sine','saw','pulse','noise']],
  mix:K10('source mix',5),hpf:K10('hpf',0),cut:K10('vcf freq',5),res:K10('vcf res',0),slp:['vcf slope',0,1,1,'sel',['-12db','-24db']],
  env:K10('vcf env mod',4),ens:['vcf env',0,1,0,'sel',['env-1','env-2']],flfo:K10('vcf lfo mod',0),kyb:K10('vcf key follow',5),
  vlfo:K10('vca lfo mod',0),lvl:K10('vca level',8),
  a1:K10('env-1 attack',0),d1:K10('env-1 decay',5),s1:K10('env-1 sustain',4),r1:K10('env-1 release',4),kf1:['env-1 key follow',0,1,0,'sel',OF],pol:['env-1 polarity',0,1,0,'sel',['normal','invert']],
  a2:K10('env-2 attack',0),d2:K10('env-2 decay',5),s2:K10('env-2 sustain',8),r2:K10('env-2 release',3),kf2:['env-2 key follow',0,1,0,'sel',OF],
  asg:['assign',0,2,0,'sel',['poly','solo','unison']],gl:['portamento',0,1.5,0,'pow'],tune:['tune',-12,12,0]});
 EK.jp8=['lfr','lfd','lfw','vml','vme','vmd','pwa','pws','xm','rg1','w1','syn','rg2','f2','lf2','w2','mix','hpf','cut','res','slp','env','ens','flfo','kyb','vlfo','lvl','a1','d1','s1','r1','kf1','pol','a2','d2','s2','r2','kf2','asg','gl'];
 const I={w1:1,w2:1,f2:6,mix:5,cut:5,res:1,env:4,slp:1,a1:0,d1:5,s1:4,r1:4,a2:0,d2:5,s2:8,r2:3,lvl:8,lfr:5,vol:.8};
 const m=dedModel('jupiter','jp8',I,
  [['lfo',['lfr','lfd','lfw','vlfo']],['vco mod',['vml','vme','vmd','pol']],['pwm',['pwa','pws','xm','hpf']],['vco-1',['rg1','w1','mix','tune']],['vco-2',['syn','rg2','f2','w2']],
   ['vcf',['cut','res','slp','kyb']],['vcf mod',['env','ens','flfo','lf2']],['env-1',['a1','d1','s1','r1']],['env-2',['a2','d2','s2','r2']],['assign',['asg','gl','kf1','kf2']],['out',['lvl','vol','tune',null]]],
  [['brass',{cut:3.5,res:1,env:5,a1:1.5,d1:5,s1:5,r1:4,a2:1,d2:5,s2:8,r2:4,f2:8}],
   ['sync lead',{syn:1,rg2:2,vme:5,vmd:2,mix:10,cut:6,res:2,env:3,d1:5,s1:2,asg:1,gl:.06,lfr:6,lfd:5,vml:.3}],
   ['strings',{f2:10,lfr:5,vml:.35,lfd:5,vmd:1,cut:6,env:1,hpf:3,a2:5,d2:6,s2:9,r2:6,kf2:1}],
   ['pwm pad',{w1:2,w2:2,pws:2,pwa:6,lfr:3,f2:5,cut:5.5,res:1,env:2,a1:4,d1:7,s1:5,a2:5,d2:7,s2:9,r2:6}],
   ['cross mod bell',{xm:6,w1:0,w2:0,rg2:3,mix:0,cut:8,env:0,kyb:8,a2:0,d2:6,s2:0,r2:6,kf2:1}],
   ['unison bass',{asg:2,w2:2,rg2:0,mix:5,cut:2.5,res:3,env:5,d1:4,s1:0,d2:4.5,s2:6,r2:2}],
   ['12db pluck',{slp:0,res:6,cut:3,env:6,d1:5.5,s1:0,d2:6.5,s2:0,r2:5,kyb:7}],
   ['low freq x-mod',{lf2:1,w2:0,rg2:3,xm:2,mix:0,cut:6,res:2,env:2,a2:2,s2:9,r2:5}],
   ['noise sweep',{w2:3,mix:10,res:8,cut:3,env:4,a1:6,d1:7,s1:0,r1:6,a2:3,s2:10,r2:6}],
   ['env-1 inverted pad',{pol:1,ens:0,cut:8,env:3,a1:5,d1:6,s1:6,a2:4,s2:9,r2:6,f2:7}]],
  'VCO MOD·CROSS MOD 최대 깊이, LOW FREQ 주파수, HPF·VCF 범위, -12dB 모드 공진 경로, 엔벨로프 키 팔로 양, 유니즌 디튠은 근사');
 if(m){m.fx=null;m.code='JP–8';m.name='jupiter-8';}
 PANEL.jupiter.sec=[['lfo',[['s','lfr','rate'],['s','lfd','dly'],['w','lfw','wave']]],['vco mod',[['s','vml','lfo'],['s','vme','env'],['w','vmd','dst'],['s','pwa','pwm']]],
  ['vco-1',[['s','xm','xm'],['w','rg1','rng'],['w','w1','wave']]],['vco-2',[['w','syn','sync'],['w','rg2','rng'],['s','f2','fine'],['w','w2','wave']]],['mix',[['s','mix','src'],['s','hpf','hpf']]],
  ['vcf',[['s','cut','freq'],['s','res','res'],['w','slp','slp'],['s','env','env'],['s','flfo','lfo'],['s','kyb','key']]],['vca',[['s','lvl','lvl']]],
  ['env-1',[['s','a1','a'],['s','d1','d'],['s','s1','s'],['s','r1','r']]],['env-2',[['s','a2','a'],['s','d2','d'],['s','s2','s'],['s','r2','r']]]];})();
