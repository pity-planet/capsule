/* ===== syx 불러오기: DX7 32음색 벌크 덤프, Juno-106 패치 메시지 =====
   DX7: F0 43 0n 09 20 00, 압축 음색 128바이트 × 32 = 4096바이트, 체크섬, F7 (Yamaha DX7 사용 설명서의 MIDI 데이터 형식)
   Juno-106: F0 41 30(또는 31) 0n pp, 파라미터 16바이트, 스위치 2바이트, F7. 메시지가 이어 붙은 파일도 읽는다 */
function dxUnpack(b,o){/* b: 바이트 배열, o: 음색 시작 위치. 돌려주는 값은 dx7 엔진 파라미터 */
 const p={};for(let op=0;op<6;op++){const q=o+op*17,d='d'+(6-op);/* 데이터는 op6부터 저장된다 */
  for(let j=0;j<4;j++){p[d+'r'+(j+1)]=b[q+j]&127;p[d+'l'+(j+1)]=b[q+4+j]&127;}
  p[d+'bp']=b[q+8]&127;p[d+'ld']=b[q+9]&127;p[d+'rd']=b[q+10]&127;p[d+'lc']=b[q+11]&3;p[d+'rc']=(b[q+11]>>2)&3;
  p[d+'krs']=b[q+12]&7;p[d+'dt']=(b[q+12]>>3)&15;p[d+'ams']=b[q+13]&3;p[d+'kvs']=(b[q+13]>>2)&7;p[d+'ol']=b[q+14]&127;
  p[d+'fm']=b[q+15]&1;p[d+'fc']=(b[q+15]>>1)&31;p[d+'ff']=b[q+16]&127;p[d+'on']=1;}
 const g=o+102;for(let j=0;j<4;j++){p['pr'+(j+1)]=b[g+j]&127;p['pl'+(j+1)]=b[g+4+j]&127;}
 p.dalg=b[g+8]&31;p.dfb=b[g+9]&7;p.dosc=(b[g+9]>>3)&1;p.dlr=b[g+10]&127;p.dld=b[g+11]&127;p.dpmd=b[g+12]&127;p.damd=b[g+13]&127;
 p.dlks=b[g+14]&1;p.dlw=Math.min(5,(b[g+14]>>1)&7);p.dpms=(b[g+14]>>4)&7;p.dtr=(b[g+15]&63)-24;
 /* 범위를 벗어난 값은 실제 기기처럼 잘라 낸다 */
 for(const k in p){const s=spec(k,'dx7');if(s)p[k]=Math.max(s.mn,Math.min(s.mx,p[k]));}
 let nm='';for(let j=0;j<10;j++){const c=b[o+118+j]&127;nm+=c>=32&&c<127?String.fromCharCode(c):' ';}return{name:nm.trim().toLowerCase()||'voice',p};}
function parseDX7(b){/* 32음색 벌크. 헤더가 없는 4096바이트 덩어리도 받는다 */
 let o=-1;for(let i=0;i+5<b.length;i++){if(b[i]===0xF0&&b[i+1]===0x43&&(b[i+2]&0xF0)===0&&b[i+3]===9){o=i+6;break;}}
 if(o<0&&b.length>=4096)o=b.length===4096?0:-1;if(o<0||o+4096>b.length)return null;
 let sum=0;for(let i=0;i<4096;i++)sum+=b[o+i];const ck=(-sum)&127;const bad=o>=6&&b[o+4096]!==ck;
 const L=[];for(let v=0;v<32;v++)L.push(dxUnpack(b,o+v*128));L.bad=bad;return L;}
function jnUnpack(d){/* d: 18바이트 (파라미터 16 + 스위치 2) */
 const t=x=>Math.round((x&127)/127*100)/10;const s1=d[16],s2=d[17];
 return{jlr:t(d[0]),jld:t(d[1]),dlfo:t(d[2]),pw:t(d[3]),nz:t(d[4]),cut:t(d[5]),res:t(d[6]),env:t(d[7]),flfo:t(d[8]),kyb:t(d[9]),lvl:t(d[10]),a:t(d[11]),d:t(d[12]),s:t(d[13]),r:t(d[14]),sub:t(d[15]),
  rng:s1&1?0:s1&2?1:s1&4?2:1,sq:(s1>>3)&1,sw:(s1>>4)&1,cho:(s1>>5)&1?0:((s1>>6)&1?1:2),/* bit5 = 코러스 꺼짐, bit6 = 1이면 I, 0이면 II */
  pwm:(s2&1)?1:0,vca:(s2>>1)&1,pol:(s2>>2)&1,hpf:3-((s2>>3)&3)};}/* 스위치2: bit0 PWM 수동, bit1 VCA 게이트, bit2 VCF 극성 -, bit3–4 HPF 반전 (Charles Savoie, rec.music.makers.synth 1994) */
function parseJuno(b){/* 패치 번호 pp: bit6 = 뱅크 a/b, bit3–5 = 그룹 1–8, bit0–2 = 번호 1–8 */
 const L=[];for(let i=0;i+23<=b.length;i++){if(b[i]===0xF0&&b[i+1]===0x41&&(b[i+2]===0x30||b[i+2]===0x31)&&(b[i+3]&0xF0)===0&&b[i+23]===0xF7){const pp=b[i+4];
  const nm=b[i+2]===0x31?'manual '+(L.length+1):'abcd'[(pp>>6)&1]+(((pp>>3)&7)+1)+((pp&7)+1);L.push({name:'syx '+nm,p:jnUnpack(b.slice(i+5,i+23))});i+=23;}}
 return L;}
/* 지금 고른 머신에 불러오기. 음색은 그 모델의 프리셋 목록 뒤에 붙고 첫 음색이 바로 적용된다 */
function syxImport(m){pickFile('.syx,.SYX,.mid,application/octet-stream',false,async fs=>{const b=new Uint8Array(await fs[0].arrayBuffer());
 const e=m.model.e;let L=null,tgt=null;
 if(e==='dx7'||(e!=='jn6'&&b.length>=4096&&b.indexOf(0x43)>=0&&parseDX7(b))){L=parseDX7(b);tgt='dx7';}
 if(!L||!L.length){L=parseJuno(b);tgt='jn6';}
 if(!L||!L.length){toast('dx7 32음색 또는 juno-106 패치 syx가 아님');return;}
 if(m.model.e!==tgt){const id=tgt==='dx7'?'dx7':'juno';m.panic();m.chain.load([]);m.setModel(id,true);}
 const md=m.model;md.pre=md.pre.filter(x=>!x.syx);const at=md.pre.length;L.forEach(x=>{const pr=[x.name,x.p];pr.syx=1;md.pre.push(pr);});
 m.applyPreset(at);toast(fs[0].name+': '+L.length+'개 음색'+(L.bad?' (체크섬 불일치, 그대로 읽음)':''));renderPerf&&renderPerf();});}
