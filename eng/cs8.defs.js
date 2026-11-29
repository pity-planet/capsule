/* ---- Yamaha CS-80 (회로 재현) ---- 엔진은 eng/cs8.js. 슬라이더 0–10, 채널 I(…1)과 II(…2) */
(()=>{const o={};const N=['i','ii'];
 for(const i of [1,2]){const c=N[i-1]+' ';Object.assign(o,{['ft'+i]:[c+'feet',0,3,1,'sel',["16'","8'","4'","2'"]],['sw'+i]:K10(c+'saw',i===1?10:0),['sq'+i]:K10(c+'square',i===1?0:8),['pw'+i]:K10(c+'pw',0),
  ['pwm'+i]:K10(c+'pwm',0),['pws'+i]:K10(c+'pwm speed',5),['nz'+i]:K10(c+'noise',0),['hp'+i]:K10(c+'hpf',0),['hr'+i]:K10(c+'hpf res',0),['lp'+i]:K10(c+'lpf',6),['lr'+i]:K10(c+'lpf res',1),
  ['il'+i]:K10(c+'il',3),['al'+i]:K10(c+'al',5),['fa'+i]:K10(c+'f attack',3),['fd'+i]:K10(c+'f decay',6),['fr'+i]:K10(c+'f release',5),['sn'+i]:K10(c+'sine',0),
  ['va'+i]:K10(c+'attack',2),['vd'+i]:K10(c+'decay',6),['vs'+i]:K10(c+'sustain',8),['vr'+i]:K10(c+'release',5),['lv'+i]:K10(c+'level',8),['tb'+i]:K10(c+'touch brill',3),['tl'+i]:K10(c+'touch level',2)});}
 Object.assign(o,{mix:K10('mix i/ii',5),det:['ii detune',-1,1,.06],bri:['brilliance',-5,5,0],res:K10('resonance',0),
  sow:['sub osc wave',0,4,0,'sel',['sine','saw','inv saw','square','noise']],sos:K10('sub osc speed',5),sov:K10('sub osc vco',0),sof:K10('sub osc vcf',0),soa:K10('sub osc vca',0),
  rmd:K10('ring mod depth',0),rms:K10('ring mod speed',5),rma:K10('ring mod attack',3),rmdc:K10('ring mod decay',5),rmed:K10('ring speed env',0),gl:['portamento',0,1.5,0,'pow'],tune:['tune',-12,12,0]});
 dedSP('cs8',o);EK.cs8=Object.keys(o).filter(x=>x!=='tune');
 const I={sw1:10,sq1:0,sq2:8,sw2:0,pw2:3,ft1:1,ft2:1,lp1:5.5,lp2:6,lr1:1,lr2:1,il1:2,al1:5,il2:2,al2:4,fa1:4,fa2:4,fd1:6,fd2:6,va1:3,va2:3,vs1:8,vs2:8,vr1:5,vr2:5,mix:5,det:.06,vol:.8};
 const pg=c=>[[c+' vco',['ft'+c,'sw'+c,'sq'+c,'nz'+c]],[c+' pw',['pw'+c,'pwm'+c,'pws'+c,'sn'+c]],[c+' filter',['hp'+c,'hr'+c,'lp'+c,'lr'+c]],[c+' f.env',['il'+c,'al'+c,'fa'+c,'fd'+c]],[c+' vca',['va'+c,'vd'+c,'vs'+c,'vr'+c]],[c+' touch',['fr'+c,'lv'+c,'tb'+c,'tl'+c]]];
 const m=dedModel('cs80','cs8',I,[['mix',['mix','det','bri','res']],...pg(1),...pg(2),['sub osc',['sow','sos','sov','sof']],['ring mod',['rmd','rms','rmed','soa']],['ring env',['rma','rmdc','gl','vol']]],
  [['blade brass',{sw1:10,sw2:10,sq2:0,det:.08,lp1:3.5,lp2:3.8,lr1:2,lr2:2,il1:3,al1:7,fa1:5.5,fd1:7,il2:3,al2:7,fa2:6,fd2:7,va1:4,va2:4,vr1:6.5,vr2:6.5,sov:.15,sos:5.5,tb1:4,tb2:4}],
   ['soft strings',{sw1:10,sw2:0,sq2:8,pw2:4,pwm2:6,pws2:4,det:.1,lp1:6.5,lp2:6.5,lr1:0,lr2:0,il1:0,al1:1,il2:0,al2:1,va1:6.5,va2:6.5,vs1:9,vs2:9,vr1:7,vr2:7,hp1:3,hp2:3}],
   ['crystal bells',{sw1:0,sq1:0,sn1:10,sw2:0,sq2:0,sn2:10,ft2:3,det:.04,va1:0,vd1:7,vs1:0,vr1:6,va2:0,vd2:6,vs2:0,vr2:5.5,rmd:4,rms:7,mix:4}],
   ['ring sweep',{rmd:9,rms:3,rmed:8,rma:2,rmdc:7,sw1:10,sw2:10,sq2:0,lp1:7,lp2:7}],
   ['brass stab',{sw1:10,sw2:10,sq2:0,lp1:3,lp2:3,il1:2,al1:7,fa1:2,fd1:5,il2:2,al2:7,fa2:2,fd2:5,va1:1,vd1:5,vs1:5,vr1:4,va2:1,vd2:5,vs2:5,vr2:4,tb1:5,tb2:5}],
   ['slow sweep pad',{sw1:10,sq2:8,pw2:5,pwm2:5,lp1:2,lp2:2.5,lr1:5,lr2:5,il1:0,al1:7,fa1:9.5,fd1:9.5,il2:0,al2:6,fa2:9.5,fd2:9.5,va1:7,va2:7,vr1:8,vr2:8}],
   ['hpf whistle',{sw1:10,sw2:0,sq2:0,mix:0,hp1:5,hr1:8,lp1:8,lr1:6,il1:2,al1:3,fa1:5,fd1:7}],
   ['vibrato lead',{sw1:10,sw2:10,sq2:0,det:.12,sov:.25,sos:6,lp1:5,lp2:5,lr1:3,lr2:3,gl:.05,va1:2,va2:2}],
   ['noise wind',{sw1:0,nz1:10,sw2:0,sq2:0,nz2:10,lp1:4,lp2:6,lr1:8,lr2:8,sof:5,sos:1,sow:0,va1:6,va2:6,vs1:10,vs2:10,vr1:7,vr2:7,il1:0,al1:0,il2:0,al2:0}]],
  '필터(포화 있는 2극 SVF, 자기 발진 여부 미확인), 컷오프 범위와 엔벨로프 폭, PWM·SUB OSC·링 모듈레이터 범위와 깊이, 터치 깊이는 근사. 애프터터치 없음');
 if(m){m.code='CS–80';m.name='yamaha cs-80';}
 PANEL.cs80.sec=[['vco i',[['s','sw1','saw'],['s','sq1','sq'],['s','pw1','pw']]],['vcf i',[['s','hp1','hpf'],['s','lp1','lpf'],['s','lr1','res'],['s','il1','il'],['s','al1','al'],['s','fa1','a'],['s','fd1','d']]],['vca i',[['s','va1','a'],['s','vd1','d'],['s','vs1','s'],['s','vr1','r']]],
  ['vco ii',[['s','sw2','saw'],['s','sq2','sq'],['s','pw2','pw']]],['vcf ii',[['s','hp2','hpf'],['s','lp2','lpf'],['s','lr2','res'],['s','il2','il'],['s','al2','al'],['s','fa2','a'],['s','fd2','d']]],['vca ii',[['s','va2','a'],['s','vd2','d'],['s','vs2','s'],['s','vr2','r']]],
  ['ring',[['s','rmd','mod'],['s','rms','spd']]]];})();
