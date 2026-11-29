/* syx 왕복 검사: 프리셋을 DX7 32음색 벌크(4104바이트)와 Juno-106 패치 메시지로 묶었다가 syx.js로 다시 읽어 값이 같은지 본다 */
const fs=require('fs'),path=require('path'),vm=require('vm');const D={console,Math,String};vm.createContext(D);
vm.runInContext(['defs.js','syx.js'].map(f=>fs.readFileSync(path.join(__dirname,'../..',f),'utf8')).join('\n')+';this.M=M;this.parseDX7=parseDX7;this.parseJuno=parseJuno;',D);
function dxPack(p,name){const b=new Array(128).fill(0);for(let op=0;op<6;op++){const q=op*17,d='d'+(6-op);for(let j=0;j<4;j++){b[q+j]=p[d+'r'+(j+1)];b[q+4+j]=p[d+'l'+(j+1)];}
 b[q+8]=p[d+'bp'];b[q+9]=p[d+'ld'];b[q+10]=p[d+'rd'];b[q+11]=p[d+'lc']|(p[d+'rc']<<2);b[q+12]=p[d+'krs']|(p[d+'dt']<<3);b[q+13]=p[d+'ams']|(p[d+'kvs']<<2);b[q+14]=p[d+'ol'];b[q+15]=p[d+'fm']|(p[d+'fc']<<1);b[q+16]=p[d+'ff'];}
 for(let j=0;j<4;j++){b[102+j]=p['pr'+(j+1)];b[106+j]=p['pl'+(j+1)];}b[110]=p.dalg;b[111]=p.dfb|(p.dosc<<3);b[112]=p.dlr;b[113]=p.dld;b[114]=p.dpmd;b[115]=p.damd;b[116]=p.dlks|(p.dlw<<1)|(p.dpms<<4);b[117]=p.dtr+24;
 for(let j=0;j<10;j++)b[118+j]=(name.toUpperCase()+'          ').charCodeAt(j);return b;}
const dx=D.M.find(m=>m.id==='dx7');const voices=[];for(let i=0;i<32;i++){const pr=dx.pre[i%dx.pre.length];voices.push([pr[0],pr[1]]);}
let data=[];voices.forEach(([n,p])=>data.push(...dxPack(p,n)));let sum=0;data.forEach(x=>sum+=x);const syx=Uint8Array.from([0xF0,0x43,0,9,0x20,0,...data,(-sum)&127,0xF7]);
console.log('dx7 bulk bytes',syx.length);const L=D.parseDX7(syx);let bad=0;
L.forEach((v,i)=>{const src=voices[i][1];for(const k in v.p){if(src[k]!==undefined&&src[k]!==v.p[k]){bad++;if(bad<6)console.log(' mismatch',i,k,src[k],v.p[k]);}}});
console.log('dx7 voices',L.length,'checksum bad',L.bad,'mismatches',bad,'first name',L[0].name);
/* Juno-106: 값 0–127이 패널 0–10으로, 스위치 비트 */
const j=[0xF0,0x41,0x30,0,0x05, 64,0,0,127,0,90,30,60,0,0,100,0,40,70,30,50, 0b0011010, 0b00011010,0xF7];/* 8', pulse, saw, 코러스 켜짐, II / PWM LFO, VCA 게이트, 극성 +, hpf 비트 11 = 0 */
const J=D.parseJuno(Uint8Array.from(j));console.log('juno',J.length,J[0]&&J[0].name,JSON.stringify(J[0]&&J[0].p));
process.exitCode=bad||L.bad||J.length!==1?1:0;
