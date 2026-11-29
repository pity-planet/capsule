/* defs.js(웹 신스 파라미터 정의)를 읽어 C++ 헤더 plugin/dsp/defs_gen.h를 만든다.
   node plugin/tools/export_defs.js
   - 전용 엔진 6종의 파라미터(이름, 범위, 기본값, 곡선, 선택지), 모델 기본값, 프리셋을 그대로 옮긴다
   - 프리셋 값 = engDefaults(e) + 모델 def + 프리셋 (웹 앱과 tools/sim/ded.js와 같은 순서) */
const fs=require('fs'),path=require('path'),vm=require('vm');
const ROOT=path.join(__dirname,'../..');
const D={console,Math};vm.createContext(D);
vm.runInContext(fs.readFileSync(path.join(ROOT,'defs.js'),'utf8')+';this.M=M;this.EK=EK;this.engDefaults=engDefaults;this.spec=spec;',D);
const MODELS=[['tb303','tb3'],['mini','mgd'],['juno','jn6'],['sh101','sh1'],['ms20','ms2'],['dx7','dx7']];
const q=s=>JSON.stringify(String(s));
const num=x=>{if(!Number.isFinite(x))throw new Error('bad num '+x);const s=String(x);return /[.e]/.test(s)?s:s+'.0';};
let out=`/* 자동 생성: plugin/tools/export_defs.js 가 defs.js에서 만든다. 손으로 고치지 않는다. */
#pragma once
#include "params.h"
namespace caps {
`;
const json={models:[]};
MODELS.forEach(([id,e])=>{const md=D.M.find(m=>m.id===id);
 /* 파라미터 목록: EK 순서, 그다음 공통 tune, vol. dx7은 perf 페이지의 mode(보이스)도 */
 const keys=[...D.EK[e]];for(const k of ['tune','vol'])if(!keys.includes(k))keys.push(k);if(e==='dx7'&&!keys.includes('mode'))keys.push('mode');
 const sp=keys.map(k=>{const s=D.spec(k,e);if(!s)throw new Error('no spec '+e+':'+k);return s;});
 const base=Object.assign(D.engDefaults(e),md.def);
 const full=pr=>{const p=Object.assign({},base,pr);for(const k in p)if(!keys.includes(k)&&!['lr','ls'].includes(k))console.warn('skip key',e,k);return keys.map((k,i)=>p[k]!=null?+p[k]:sp[i].d);};
 const pres=[['init',{}],...md.pre];
 json.models.push({id,e,name:md.name,code:md.code,keys,presets:pres.map(([n,pr])=>({n,v:full(pr)}))});
 const E=e.toUpperCase();
 out+=`\n/* ---- ${md.name} (${e}) ---- */\nnamespace ${E} { enum : int { ${keys.map(k=>'k_'+k).join(', ')}, N }; }\n`;
 out+=`static const ParamSpec ${E}_SPEC[]={\n`+sp.map(s=>{const opts=s.o?s.o.map(String):[];return ` {${q(s.k)},${q(s.l)},${num(s.mn)},${num(s.mx)},${num(s.d)},${q(s.c)},${opts.length},{${opts.map(q).join(',')}}}`;}).join(',\n')+'};\n';
 out+=`static const char* const ${E}_PRESET_NAMES[]={${pres.map(p=>q(p[0])).join(',')}};\n`;
 out+=`static const double ${E}_PRESETS[][${keys.length}]={\n`+pres.map(([n,pr])=>' {'+full(pr).map(num).join(',')+'}').join(',\n')+'};\n';
 out+=`static const ModelDef ${E}_MODEL={${q(id)},${q(e)},${q(md.name)},${q(md.code)},${q(md.approx||'')},${keys.length},${E}_SPEC,${pres.length},${E}_PRESET_NAMES,&${E}_PRESETS[0][0]};\n`;
});
out+=`\nstatic const ModelDef* const MODELS[]={${MODELS.map(([,e])=>'&'+e.toUpperCase()+'_MODEL').join(',')}};\nstatic const int NMODELS=${MODELS.length};\n} // namespace caps\n`;
fs.writeFileSync(path.join(__dirname,'../dsp/defs_gen.h'),out);
/* wk.js의 상수 표(DX7, 래더 보정)를 그대로 옮겨 plugin/dsp/tables_gen.h를 만든다 */
{const W={console,Math,Float32Array,Float64Array,sampleRate:48000,currentTime:0,AudioWorkletProcessor:class{constructor(){this.port={};}},registerProcessor(){}};vm.createContext(W);
 vm.runInContext(fs.readFileSync(path.join(ROOT,'wk.js'),'utf8')+';this.T={DXVEL,DXLL,DXEXP,DXST,DXLFO,DXPR,DXPL,DXPMS,DXAMS,LWS,LWA,MGR,DXA};',W);
 const T=W.T;let h=`/* 자동 생성: plugin/tools/export_defs.js 가 wk.js의 표를 옮긴다. 손으로 고치지 않는다. */\n#pragma once\nnamespace caps {\n`;
 const arr=(n,a,t)=>{h+=`static const ${t} ${n}[${a.length}]={${a.map(x=>t==='int'?String(x):num(x)).join(',')}};\n`;};
 for(const k of ['DXVEL','DXLL','DXEXP','DXST','DXPR','DXPL','DXPMS','MGR'])arr(k,T[k],'int');
 for(const k of ['DXLFO','DXAMS','LWS','LWA'])arr(k,T[k],'double');
 h+=`/* DX7 알고리즘 32개: m[op] = 그 오퍼레이터를 변조하는 오퍼레이터(0 기준), c = 캐리어, fb = [출력 op, 입력 op] */\nstruct DXAlg{int nm[6];int m[6][6];int nc;int c[6];int fb[2];bool isC[6];};\nstatic const DXAlg DXA[32]={\n`;
 h+=T.DXA.map(a=>` {{${a.m.map(x=>x.length).join(',')}},{${a.m.map(x=>'{'+[...x,0,0,0,0,0,0].slice(0,6).join(',')+'}').join(',')}},${a.c.length},{${[...a.c,0,0,0,0,0,0].slice(0,6).join(',')}},{${a.fb.join(',')}},{${a.isC.map(b=>b?'true':'false').join(',')}}}`).join(',\n')+'};\n} // namespace caps\n';
 fs.writeFileSync(path.join(__dirname,'../dsp/tables_gen.h'),h);}
console.log('ok',json.models.map(m=>m.e+':'+m.keys.length+' params, '+m.presets.length+' presets').join('; '));
