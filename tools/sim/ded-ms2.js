module.exports=T=>{const{render,note,stats,spectrum,selfOsc,pitch,base,SR,CHECK}=T;
CHECK.ms2=()=>{const bad=[];const B=o=>base('ms2','ms20',o);
 const sp=pitch('ms2',B({m2:0,lcut:10,lpk:0,hcut:0,egl:0,e2s:10}),57,'vco1 saw 8\'');if(Math.abs(T.cents(sp.peak,220))>3)bad.push('ms2 pitch');
 pitch('ms2',B({m1:0,m2:10,v2p:12,lcut:10,lpk:0,egl:0,e2s:10}),57,'vco2 +12 (기대 440)');
 for(const c of [2,5,8]){const a=selfOsc('ms2',B({m1:0,m2:0,lpk:10,lcut:c,egl:0,e2s:10}),57,'lpf peak 10 cut '+c+' (기대 '+(50*Math.pow(300,c/10)).toFixed(0)+')');if(a.rms<.005)bad.push('ms2 lpf no self-osc');}
 for(const c of [3,6]){const a=selfOsc('ms2',B({m1:0,m2:0,hpk:10,hcut:c,lcut:10,egl:0,e2s:10}),57,'hpf peak 10 cut '+c+' (기대 '+(50*Math.pow(300,c/10)).toFixed(0)+')');if(a.rms<.005)bad.push('ms2 hpf no self-osc');}
 for(const k of [6,8,9])selfOsc('ms2',B({m1:0,m2:0,lpk:k,lcut:5,egl:0,e2s:10}),57,'lpf peak '+k);
 /* HPF가 저역을 깎는지: 톱니 110Hz */
 for(const h of [0,4,7]){const R=render('ms2',B({m2:0,hcut:h,lcut:10,egl:0,e2s:10}),note(45,0,1),1);const s=spectrum(R.l,SR*.3|0,16384,110);console.log(`  hpf ${h}: 기본음 대비 4배음 ${s.harm[3]}dB`);}
 /* EG1 딜레이: fm2로 피치에 걸고, 딜레이 동안 피치 변화 없음 */
 const R=render('ms2',B({fm2:5,e1d:5,e1a:3,m2:0,lcut:10,egl:0,e2s:10}),note(57,0,2),2);const kd=(.001*Math.pow(10000,.5)).toFixed(2);console.log(`  eg1 delay 5(≈${kd}s) → pitch:`,[.05,.08,.12,.3,.8].map(t=>spectrum(R.l,t*SR|0,2048).peak.toFixed(0)).join(' '));
 /* MG 파형 노브 */
 return bad;};};
