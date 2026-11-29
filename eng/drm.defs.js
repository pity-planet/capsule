/* ---- 드럼 머신 (회로 재현): TR-808, TR-909, CR-78, SDS-V ---- 엔진은 eng/drm.js */
(()=>{const MN=['tr-808','tr-909','cr-78','sds-v'];
 const o={kit:['machine',0,3,0,'sel',MN],tune:['tune',-12,12,0],dec:['decay',.2,3,1,'exp'],tone:['tone',0,1,.5],snp:['snappy',0,1,.6],acc:['accent',0,1,.5],drv:['drive',0,1,0]};
 for(let i=0;i<16;i++){o['t'+i]=['pad '+(i+1)+' tune',-24,24,0];o['d'+i]=['pad '+(i+1)+' decay',.1,4,1,'exp'];o['l'+i]=['pad '+(i+1)+' level',0,1.5,1];o['n'+i]=['pad '+(i+1)+' pan',-1,1,0];}
 dedSP('drm',o);EK.drm=['kit','tune','dec','tone','snp','acc','drv',...[...Array(16).keys()].flatMap(i=>['t'+i,'d'+i,'l'+i,'n'+i])];
 const pages=[['kit',['kit','tune','dec','tone']],['pad',null],['out',['snp','acc','drv','vol']]];
 const padN=p=>(typeof DRMN!=='undefined'?DRMN:null)||null;
 const names=[['bass drum','bd long','snare','rim shot','hand clap','closed hat','open hat','cymbal','low tom','mid tom','hi tom','cowbell','claves','maracas','hi conga','low conga'],
  ['bass drum','bd long','snare','rim shot','hand clap','closed hat','open hat','ride','low tom','mid tom','hi tom','crash','rim 2','clap 2','tom l 2','tom h 2'],
  ['bass drum','bd long','snare','rim shot','guiro','closed hat','open hat','cymbal','low bongo','hi bongo','conga','cowbell','tambourine','maracas','metal beat','accent bd'],
  ['bass drum','bd deep','snare','rim','clap','closed hat','open hat','cymbal','tom 1','tom 2','tom 3','tom 4','zap','snare 2','tom 5','sweep']];
 const set=(m,k)=>{m.pages=pages;m.scene='drum';m.drum=1;m.padN=p=>names[(p.kit|0)&3];return m;};
 const AP='CR-78·SDS-V는 공개 회로 해석이 적어 소리 구조만 따른 근사, 909 하이햇·심벌은 원래 PCM 대신 합성음을 6비트로 줄인 근사';
 const a=dedModel('beat','drm',{kit:0,vol:.8},pages,[['808 deep',{tune:-2,d0:1.6}],['808 tight',{dec:.6,snp:.8}]],AP);if(a){set(a,0);a.code='TR–8';a.name='tr-808';}
 const b=dedModel('beat909','drm',{kit:1,vol:.8},pages,[['909 punch',{tone:.8,drv:.2}],['909 long',{d0:1.8,dec:1.3}]],AP);if(b){set(b,1);b.code='TR–9';b.name='tr-909';}
 const c=mm('cr78','CR–78','cr-78','drums','drm',{kit:2,vol:.8},pages,{drum:1});c.ded=1;c.approx=AP;DED.cr78=c;set(c,2);MODEL.cr78=c;
 const d=mm('sdsv','SDS–V','simmons sds-v','drums','drm',{kit:3,vol:.8},pages,{drum:1});d.ded=1;d.approx=AP;DED.sdsv=d;set(d,3);MODEL.sdsv=d;
 /* 예전 범용 드럼 엔진의 칩·로파이 키트는 따로 남긴다 */
 const e=mm('beatchip','BT–8B','chip / lofi drums','drums','drum',{kit:2},[['kit',['kit','tune','dec','tone']],['pad',null],['out',['drv','vol','lr','ls']]],{drum:1});e.scene='drum';MODEL.beatchip=e;})();
