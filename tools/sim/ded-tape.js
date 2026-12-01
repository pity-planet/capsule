/* tape synths 전용 엔진(tcl tdg tdn tdw tds tfm tph tpl tst tvl tdm tvc) 수치 검사. ded-<엔진>.js가 이 파일을 부른다 */
module.exports=T=>{const{render,note,stats,spectrum,base,SR,CHECK,P}=T;
const mt=n=>440*Math.pow(2,(n-69)/12);
/* 기본음 근처(±20%)에서 가장 큰 봉우리로 음정, 배음 레벨(dB, 기본음 기준) */
function f0(e,id,o,n,label,tol){const R=render(e,base(e,id,o),note(n,0,1.2),1.3);const a=SR*.5|0;const sp=spectrum(R.l,a,32768,mt(n),mt(n)*.8,mt(n)*1.2);const c=T.cents(sp.peak,mt(n));
 console.log(`  pitch ${label.padEnd(26)} note ${n} ${sp.peak.toFixed(2)}Hz (${c}c) harm ${sp.harm.join(' ')}`);return{c,bad:tol!=null&&Math.abs(c)>tol,harm:sp.harm,R};}
const rmsAt=(x,t,d)=>stats(x,t*SR|0,(t+(d||.05))*SR|0).rms;
const corr=R=>{let a=0,b=0,c=0;for(let i=SR*.3|0;i<R.l.length;i++){a+=R.l[i]*R.l[i];b+=R.r[i]*R.r[i];c+=R.l[i]*R.r[i];}return c/Math.sqrt(a*b+1e-20);};
CHECK.tcl=()=>{const bad=[];const r=f0('tcl','cluster',{cwn:1,csp:0,cun:0,cut:9000},57,'1 osc, no spread',3);if(r.bad)bad.push('tcl pitch');
 f0('tcl','cluster',{},57,'default (떠도는 디튠)');
 /* 발진기 수를 바꿔도 음량이 비슷(정규화) */
 const lv=[1,3,6].map(n=>stats(render('tcl',base('tcl','cluster',{cwn:n,cut:9000}),note(57,0,1),1.1).l,SR*.4|0,SR*.9|0).rms);console.log('  rms 1/3/6 osc',lv.map(x=>x.toFixed(3)).join(' '));
 if(Math.max(...lv)/Math.min(...lv)>2)bad.push('tcl norm');
 /* wave envelope: 왼쪽은 처음이 밝고, 오른쪽은 나중이 밝다(무게 중심) */
 for(const we of [-.9,.9]){const R=render('tcl',base('tcl','cluster',{cwe:we,cut:1500,a:.002}),note(45,0,2),2.1);const c1=spectrum(R.l,SR*.02|0,4096).cen,c2=spectrum(R.l,SR*1.5|0,4096).cen;
  console.log(`  wave env ${we}: 무게 중심 0.02s ${c1.toFixed(0)}Hz → 1.5s ${c2.toFixed(0)}Hz`);if(we<0?c1<c2*1.3:c2<c1*1.3)bad.push('tcl wenv '+we);}
 return bad;};
CHECK.tdg=()=>{const bad=[];if(f0('tdg','digital',{ddg:0,doc:-1,ddr:-.01},57,'wave .35, sub -1oct',3).bad)bad.push('tdg pitch');
 for(const[o,l]of[[{ddr:-.5},'ring off'],[{ddr:.5},'ring on'],[{dws:1},'wave shaper max'],[{ddg:1},'digitalness max']]){const R=render('tdg',base('tdg','digital',o),note(57,0,1),1.1);const sp=spectrum(R.l,SR*.3|0,8192);console.log(`  ${l.padEnd(18)} 무게 중심 ${sp.cen.toFixed(0)}Hz rms ${stats(R.l).rms.toFixed(3)}`);}
 return bad;};
CHECK.tdn=()=>{const bad=[];const c=[];for(const w of [0,1,2,3,4,23,50]){const r=f0('tdn','dna',{nwn:w,nnz:0,nwm:0,nfl:1},57,'wave '+w,3);if(r.bad)bad.push('tdn pitch '+w);c.push(r.harm.join(','));}
 if(new Set(c).size<5)bad.push('tdn waves alike');return bad;};
CHECK.tdw=()=>{const bad=[];if(f0('tdw','drwave',{wch:0,wfl:.5},57,'saw, no chorus',3).bad)bad.push('tdw pitch');
 f0('tdw','drwave',{wch:0,wfl:.5,wtl:.5},57,'wave/length .5 (표본 줄임)');f0('tdw','drwave',{wch:0,wfl:.5,wph:.6},57,'phase +.6 (싱크)');
 /* 필터: 0.5 위로 올리면 고역 통과가 저음을 깎는다 */
 const a=stats(render('tdw',base('tdw','drwave',{wch:0,wfl:.5}),note(45,0,1),1).l).rms,b=stats(render('tdw',base('tdw','drwave',{wch:0,wfl:.95}),note(45,0,1),1).l).rms;
 console.log('  filter .5 / .95 rms',a.toFixed(3),b.toFixed(3));if(b>a*.6)bad.push('tdw hp');return bad;};
CHECK.tds=()=>{const bad=[];if(f0('tds','dsynth',{sfr:0,cut:9000,sen:0},57,'two saws unison',3).bad)bad.push('tds pitch');
 f0('tds','dsynth',{sxm:.8,sfr:7,cut:9000,sen:0},57,'sync (osc2 +7)');f0('tds','dsynth',{sxm:.4,sfr:12,cut:9000,sen:0,sw1:0,sw2:0},57,'fm sine 1:2');return bad;};
CHECK.tfm=()=>{const bad=[];const r=f0('tfm','fm4',{fma:0},57,'fm amount 0 (사인)',2);if(r.bad||r.harm.slice(1).some(h=>h>-40))bad.push('tfm sine');
 for(let t=0;t<8;t++)f0('tfm','fm4',{fma:.5,fto:t,ffr:6,fdt:0},57,'topology '+t);return bad;};
CHECK.tph=()=>{const bad=[];const r=f0('tph','phase',{pps:0,pda:0,ppf:0,ppt:0},57,'all 0 (사인)',2);if(r.harm.slice(1).some(h=>h>-40))bad.push('tph sine');
 for(const[o,l]of[[{pps:.8,pda:0,ppf:0},'shift .8'],[{pps:0,pda:1,ppf:0},'distortion 1'],[{pps:.3,pda:.3,ppf:.9},'phase filter .9'],[{pps:0,pda:0,ppf:0,ppt:.8},'tilt .8']])f0('tph','phase',o,57,l);return bad;};
CHECK.tpl=()=>{const bad=[];if(f0('tpl','pulse',{p2p:0,pfl:1},57,'second pulse 0 (톱니)',3).bad)bad.push('tpl pitch');
 const r=f0('tpl','pulse',{p2p:1,pfl:1},45,'second pulse 1 (옥타브 위)');console.log('    기본음 대비 2배음',r.harm[1],'dB');if(!(r.harm[1]>15))bad.push('tpl octave');
 const R=render('tpl',base('tpl','pulse',{pam:.1,s:1}),note(57,0,2),2);console.log('  amplitude .1 감쇠: rms 0.05s / 1s',rmsAt(R.l,.05).toFixed(3),rmsAt(R.l,1).toFixed(3));if(rmsAt(R.l,1)>rmsAt(R.l,.05)*.5)bad.push('tpl decay');return bad;};
CHECK.tst=()=>{const bad=[];for(const n of [40,52,57,69,81]){if(f0('tst','string',{},n,'string',5).bad)bad.push('tst pitch '+n);}
 const r=f0('tst','string',{sdt:1},57,'detune 1');console.log('    2배음 - 기본음',r.harm[1],'dB');if(!(r.harm[1]>10))bad.push('tst detune');
 const d=[.1,.9].map(t=>{const R=render('tst',base('tst','string',{stn:t}),note(57,0,3),3);return rmsAt(R.l,1.5)/rmsAt(R.l,.05);});console.log('  tension .1/.9: 1.5초 뒤 남은 비율',d.map(x=>x.toFixed(3)).join(' '));if(d[1]>=d[0])bad.push('tst tension');
 const c=[.05,.95].map(i=>spectrum(render('tst',base('tst','string',{sim:i,stn:.1}),note(57,0,1),1).l,SR*.02|0,4096).cen);console.log('  impulse .05/.95 무게 중심',c.map(x=>x.toFixed(0)).join(' '));if(c[1]<=c[0])bad.push('tst impulse');return bad;};
CHECK.tvl=()=>{const bad=[];if(f0('tvl','voltage',{vdt:0,vgn:0,vmo:0},57,'detune 0',5).bad)bad.push('tvl pitch');f0('tvl','voltage',{},57,'default (떠도는 음정)');
 const R=render('tvl',base('tvl','voltage',{vgn:1}),note(57,0,1),1.1);const sp=spectrum(R.l,SR*.3|0,32768,50,40,60);console.log('  ground noise 1: 50Hz 근처 봉우리',sp.peak.toFixed(1)+'Hz');return bad;};
CHECK.tdm=()=>{const bad=[];if(f0('tdm','dimension',{mmo:0,cut:9000},57,'modulation 0',3).bad)bad.push('tdm pitch');
 const a=corr(render('tdm',base('tdm','dimension',{mwd:0,mch:0}),note(57,0,1),1.1)),b=corr(render('tdm',base('tdm','dimension',{}),note(57,0,1),1.1));
 console.log('  좌우 상관: spread 0 + ensemble 0',a.toFixed(3),' 기본',b.toFixed(3));if(a<.999||b>.97)bad.push('tdm stereo');return bad;};
/* 보코더: 입력을 직접 넣어 대역이 따라가는지 */
function voc(p,inp,dur,notes){const S=new P.synth();S.msg({t:'eng',e:'tvc',p:Object.assign({bpm:120},p)});for(const n of notes||[48,55,60])S.msg({t:'ev',k:'on',n,v:.85,at:0});
 const nb=Math.ceil(dur*SR/128),L=new Float32Array(128),R=new Float32Array(128),out=new Float32Array(nb*128);
 for(let b=0;b<nb;b++){global.currentTime=b*128/SR;const ib=inp?inp.subarray(b*128,b*128+128):null;S.process(ib?[[ib]]:[[]],[[L,R]]);out.set(L,b*128);}global.currentTime=0;return out;}
CHECK.tvc=()=>{const bad=[];const B=base('tvc','vocoder',{vmx:0,vsb:0});const N=Math.ceil(SR*1.5/128)*128;/* 블록(128) 배수 */
 /* 무음 입력이면 거의 무음(내장 모듈레이터는 입력이 아예 없을 때만) */
 const z=voc(B,new Float32Array(N),1.5);const zs=stats(z,SR*.3|0).pk;console.log('  입력 0: pk',zs.toExponential(2));if(zs>1e-3)bad.push('tvc silent');
 /* 좁은 대역 입력: 출력 무게 중심이 입력 대역을 따른다 */
 const cen=[];for(const fc of [400,2500]){const x=new Float32Array(N);let ph=0;for(let i=0;i<N;i++){ph+=fc/SR;x[i]=.3*Math.sin(2*Math.PI*ph)*(1+.3*Math.sin(2*Math.PI*3*i/SR));}
  const y=voc(B,x,1.5);const sp=spectrum(y,SR*.5|0,16384);cen.push(sp.peak);console.log(`  입력 사인 ${fc}Hz: 출력 최대 봉우리 ${sp.peak.toFixed(0)}Hz rms ${stats(y,SR*.3|0).rms.toFixed(3)}`);}
 if(!(cen[0]<900&&cen[1]>1500))bad.push('tvc tracking');
 /* formant +1옥타브: 400Hz 입력이 800Hz 근처로 */
 {const x=new Float32Array(N);for(let i=0;i<N;i++)x[i]=.3*Math.sin(2*Math.PI*400*i/SR);const sp=spectrum(voc(Object.assign({},B,{vfo:1}),x,1.5),SR*.5|0,16384);console.log('  formant +1: 출력 봉우리',sp.peak.toFixed(0)+'Hz');if(sp.peak<550)bad.push('tvc formant');}
 /* 입력이 없을 때: 내장 모듈레이터 */
 {const y=voc(B,null,1.5);console.log('  입력 없음(내장 모음): rms',stats(y,SR*.3|0).rms.toFixed(3));}
 return bad;};
};
