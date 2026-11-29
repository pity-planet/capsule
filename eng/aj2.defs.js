/* ---- Alpha Juno-2 (회로 재현) ---- 엔진은 eng/aj2.js. 값은 실기 단위(0–127, 파형 번호, 모드 0–3) */
(()=>{const B=(l,d)=>[l,0,127,d??0,'int'],EM=['0 +','1 -','2 + dyn','3 - dyn'];
 const o={dem:['dco env mode',0,3,0,'sel',EM],fem:['vcf env mode',0,3,0,'sel',EM],aem:['vca env mode',0,3,0,'sel',['0 env','1 gate','2 env dyn','3 gate dyn']],
  pls:['pulse wave',0,3,0,'int'],saw:['saw wave',0,5,1,'int'],sub:['sub wave',0,5,0,'int'],rng:['dco range',0,3,1,'sel',["4'","8'","16'","32'"]],subl:['sub level',0,3,0,'int'],nzl:['noise level',0,3,0,'int'],
  hpf:['hpf',0,3,1,'int'],cho:['chorus',0,1,1,'sel',['off','on']],chr:B('chorus rate',60),dlfo:B('dco lfo'),denv:B('dco env'),pw:B('pw/pwm',0),pwr:B('pwm rate',0),
  cut:B('vcf cutoff',80),res:B('vcf resonance',20),fenv:B('vcf env',50),flfo:B('vcf lfo'),fkf:['vcf key follow',0,15,8,'int'],lvl:B('vca level',100),
  lfr:B('lfo rate',64),lfd:B('lfo delay'),t1:B('env t1',0),l1:B('env l1',127),t2:B('env t2',60),l2:B('env l2',80),t3:B('env t3',60),l3:B('env l3',64),t4:B('env t4',50),ekf:['env key follow',0,15,0,'int'],
  bnd:['bend range',0,12,2,'int'],mode:['key mode',0,1,0,'sel',['poly','mono']],gl:['portamento',0,1.5,0,'pow']};
 dedSP('aj2',o);EK.aj2=Object.keys(o);
 const I={pls:0,saw:1,sub:0,subl:0,rng:1,cut:80,res:20,fenv:50,fkf:8,t1:0,l1:127,t2:60,l2:80,t3:60,l3:64,t4:50,lvl:100,cho:1,chr:60,hpf:1,vol:.8};
 const m=dedModel('alphajuno','aj2',I,
  [['dco',['pls','saw','sub','rng']],['dco 2',['subl','nzl','pw','pwr']],['dco mod',['dlfo','denv','dem','bnd']],['vcf',['cut','res','fenv','fkf']],['vcf mod',['flfo','fem','hpf','aem']],
   ['env time',['t1','t2','t3','t4']],['env level',['l1','l2','l3','ekf']],['lfo',['lfr','lfd','lvl','vol']],['chorus',['cho','chr','mode','gl']]],
  [['hoover',{mode:1,gl:.12,pls:3,saw:4,sub:4,subl:2,pw:90,pwr:55,cut:95,res:10,fenv:0,cho:1,chr:75,t1:0,l1:127,t2:0,l2:127,t3:0,l3:127,t4:40,dlfo:6,lfr:70,lfd:40}],
   ['pwm saw pad',{saw:2,pls:2,pw:70,pwr:40,cut:72,res:10,fenv:25,t1:55,t2:70,l2:110,t3:70,l3:100,t4:70,cho:1,chr:45}],
   ['rave stab',{pls:2,saw:4,pw:60,pwr:0,cut:60,res:40,fenv:70,t1:0,t2:72,l2:40,t3:68,l3:0,t4:55,cho:1,chr:80,dem:0,denv:10}],
   ['brass',{saw:1,pls:0,cut:50,res:15,fenv:70,fem:2,t1:35,t2:60,l2:90,t3:60,l3:80,t4:50,aem:2}],
   ['sub bass',{saw:1,sub:0,subl:3,rng:2,cut:45,res:35,fenv:55,t1:0,t2:50,l2:30,t3:50,l3:20,t4:30,cho:0,fkf:10,mode:1}],
   ['square organ',{pls:1,saw:0,sub:2,subl:2,cut:110,fenv:0,t1:0,l1:127,t2:0,l2:127,t3:0,l3:127,t4:20,aem:1,cho:1,chr:90}],
   ['saw 5 buzz',{saw:5,cut:85,res:30,fenv:30,t2:70,l2:70,t3:70,l3:60}],
   ['noise sweep',{saw:0,nzl:3,cut:40,res:100,fenv:80,t1:80,t2:90,l2:60,t3:90,l3:30,t4:80,cho:1}],
   ['velocity pluck',{saw:2,pw:50,cut:40,res:50,fenv:90,fem:2,aem:2,t1:0,t2:74,l2:0,t3:0,l3:0,t4:62,ekf:6,fkf:12,cho:1}],
   ['delayed vibrato lead',{mode:1,gl:.05,saw:4,pw:40,pwr:30,cut:85,res:30,fenv:20,dlfo:12,lfr:80,lfd:80,l3:110,t3:40,cho:1,chr:50}]],
  '파형 번호의 실제 모양(공개 자료는 그림뿐, 초퍼 구조로 추정), PWM RATE 0의 동작, 시간·속도 단위 환산, 변조 최대 깊이, KEY FOLLOW 눈금, 다이내믹스 깊이, 코러스 지연은 근사');
 if(m){m.fx=null;m.code='AJ–2';m.name='alpha juno-2';}
 PANEL.alphajuno.sec=[['dco',[['w','pls','pulse'],['w','saw','saw'],['w','sub','sub'],['w','rng','range'],['k','subl','sub'],['k','nzl','noise'],['k','pw','pw'],['k','pwr','rate']]],
  ['vcf',[['k','cut','cutoff'],['k','res','reso'],['k','fenv','env'],['k','flfo','lfo'],['k','fkf','key'],['w','hpf','hpf']]],['env',[['k','t1','t1'],['k','l1','l1'],['k','t2','t2'],['k','l2','l2'],['k','t3','t3'],['k','l3','l3'],['k','t4','t4']]],
  ['lfo',[['k','lfr','rate'],['k','lfd','delay']]],['chorus',[['w','cho','on'],['k','chr','rate']]]];})();
