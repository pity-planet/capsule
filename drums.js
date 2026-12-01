/* ===== 타악기: GM 표준 드럼 맵 =====
   드럼 머신·드럼 샘플러의 패드 16개를 General MIDI 타악기 음 번호(35–81)에 맞춘다.
   패턴, 피아노롤, MIDI 입력, 컴퓨터 키보드는 모두 GM 음 번호로 주고받고, 엔진에 보낼 때만 패드 번호(36+패드)로 바꾼다.
   그래서 외부 MIDI 건반이나 다른 DAW의 GM 드럼 패턴이 그대로 맞는다. 맵에 없는 음은 소리 내지 않는다. */
const GMDR={35:'acoustic bass drum',36:'bass drum 1',37:'side stick',38:'acoustic snare',39:'hand clap',40:'electric snare',41:'low floor tom',42:'closed hi-hat',43:'high floor tom',44:'pedal hi-hat',45:'low tom',46:'open hi-hat',47:'low-mid tom',48:'hi-mid tom',49:'crash cymbal 1',50:'high tom',51:'ride cymbal 1',52:'chinese cymbal',53:'ride bell',54:'tambourine',55:'splash cymbal',56:'cowbell',57:'crash cymbal 2',58:'vibraslap',59:'ride cymbal 2',60:'hi bongo',61:'low bongo',62:'mute hi conga',63:'open hi conga',64:'low conga',65:'high timbale',66:'low timbale',67:'high agogo',68:'low agogo',69:'cabasa',70:'maracas',71:'short whistle',72:'long whistle',73:'short guiro',74:'long guiro',75:'claves',76:'hi wood block',77:'low wood block',78:'mute cuica',79:'open cuica',80:'mute triangle',81:'open triangle'};
/* 패드 이름 → GM 후보(앞쪽이 우선). 순서가 중요: 더 구체적인 이름을 먼저 */
const GMK=[[/long guiro|guiro long/,[74]],[/guiro/,[73]],[/cowbell/,[56]],[/^bell|ride bell/,[53]],[/rim|side/,[37]],[/clap/,[39]],
 [/pedal/,[44]],[/open|o\.hat|^oh/,[46]],[/closed|c\.hat|hi-hat|hihat|^ch/,[42]],[/ride/,[51,59]],[/crash/,[49,57]],[/splash/,[55]],[/china|chinese/,[52]],[/cymbal|^cym/,[49,51,57]],
 [/low conga/,[64]],[/mid conga/,[63]],[/hi conga|high conga/,[62,63]],[/conga/,[63,64,62]],[/low bongo/,[61]],[/hi bongo|high bongo/,[60]],[/bongo/,[60,61]],
 [/low tom|tom l\b|tom 1|floor/,[41,43,45]],[/mid tom|tom m\b|tom 2/,[47,45,48]],[/hi tom|high tom|tom h\b|tom 3/,[50,48]],[/tom/,[45,47,48,43]],
 [/snare|^sd/,[38,40]],[/boom|808 bass/,[35,36]],[/bass drum|kick|^bd|^bass$/,[36,35]],
 [/clave/,[75]],[/maraca|shake|shaker/,[70]],[/tamb/,[54]],[/cabasa/,[69]],[/agogo/,[67,68]],[/timbale/,[65,66]],[/wood/,[76,77]],[/triangle/,[81,80]],[/cuica/,[79,78]],[/whistle/,[72,71]],[/metallic|zap|fx/,[81,80,58]]];
/* 이름이 없는 패드용 기본 배치(일반적인 16패드 GM 배치) */
const GMDEF=[36,35,38,37,39,42,46,51,41,47,50,49,75,70,63,81];
const _drm=new Map();
function drumRaw(m,i){if(m.model.samp==='drum'||(m.model.e==='rom'))return DRN[i]||'';return(m.model.padN&&m.model.padN(m.p)[i])||DRN[i]||'';}
function drumMap(m){const names=[...Array(16)].map((_,i)=>drumRaw(m,i));const key=m.model.id+'|'+names.join(',');let r=_drm.get(key);if(r)return r;
 const p2g=Array(16).fill(-1),used=new Set();
 names.forEach((nm,i)=>{const s=(nm||'').toLowerCase();if(!s)return;const k=GMK.find(([rx])=>rx.test(s));if(!k)return;const n=k[1].find(x=>!used.has(x));if(n!=null){p2g[i]=n;used.add(n);}});
 for(let i=0;i<16;i++)if(p2g[i]<0){let n=GMDEF[i];if(used.has(n))n=[...Array(47)].map((_,j)=>35+j).find(x=>!used.has(x));p2g[i]=n;used.add(n);}
 const g2p=new Map(p2g.map((n,i)=>[n,i]));r={p2g,g2p,names};_drm.set(key,r);return r;}
function gmNote(m,i){return drumMap(m).p2g[((i%16)+16)%16];}
function gmPad(m,n){const p=drumMap(m).g2p.get(n);return p==null?-1:p;}
/* 패드 이름 옆에 붙일 GM 이름(짧게) */
function gmName(n){return GMDR[n]||String(n);}
/* 예전 프로젝트(드럼 음이 36+패드였던 것)를 GM 음으로 옮긴다 */
function drumMigrate(m){const f=n=>n>=36&&n<52?gmNote(m,n-36):n;m.pats.forEach(p=>p.st.forEach(st=>{st.n=st.n.map(f);['nl','nv'].forEach(q=>{if(st[q]){const o={};for(const k in st[q])o[f(+k)]=st[q][k];st[q]=o;}});}));if(m.sq&&m.sq.endless)m.sq.endless=m.sq.endless.map(n=>n<0?n:f(n));}

/* ===== 드럼 머신 스텝 모드: pad 탭의 step =====
   위 두 줄: 악기 16개(누르면 고르고 소리, 길게 누르면 그 줄 뮤트). 아래 줄: 고른 악기의 16스텝(누르면 켜고 끔)
   acc를 켜면 스텝을 누를 때 액센트를 켜고 끈다. 패턴이 16칸보다 길면 pg로 넘긴다 */
const DM={acc:false};
function dmLane(m){return isDrum(m)?gmNote(m,App.selPad):scaleNote(App.selPad,App.oct*12);}
function dmBuild(add,W,H,m){const gap=Math.max(4,W*.005);const pat=m.pats[m.cur];const dr=isDrum(m);const top=H*.56,cw=W/8,ch=(top-gap)/2;
 for(let i=0;i<16;i++){const c=i%8,r=Math.floor(i/8);const n=dr?gmNote(m,i):scaleNote(i,App.oct*12);const mu=m.lmute&&m.lmute.has(n);
  const lab=dr?`<b>${padName(m,i)}</b><span>${n} ${gmName(n).split(' ').slice(-2).join(' ')}</span>`:`<b>${nn(n)}</b><span>&nbsp;</span>`;
  add('pad dmi'+(App.selPad===i?' sel':'')+(mu?' mu':''),c*cw+gap/2,r*(ch+gap),cw-gap,ch,lab,{dmi:i,n});}
 const sw=W/16,sy=top+gap,sh=H-sy;const off=UI.spg*16;const ln=dmLane(m);
 for(let c=0;c<16;c++){const i=off+c;const st=pat.st[i];const on=st&&st.n.includes(ln);
  add('cell dms'+(on?' on':'')+(on&&st.a?' ac':'')+(i%bstep()===0?' b4':'')+(i>=pat.len?' out':''),c*sw+gap/2,sy,sw-gap,sh,`<i>${i%bstep()===0?(i/bstep()+1):''}</i>`,{dms:i});}}
function dmStep(m,i){const pat=m.pats[m.cur];if(i>=pat.len)return;const st=pat.st[i];const ln=dmLane(m);sqSnap(m);
 if(DM.acc){if(st.n.includes(ln))st.a=st.a?0:1;return;}
 if(st.n.includes(ln)){st.n=st.n.filter(x=>x!==ln);if(st.nl)delete st.nl[ln];if(st.nv)delete st.nv[ln];}else{st.n.push(ln);m.play(ln,.8,0,.1);}}
function dmMute(m,n){m.lmute=m.lmute||new Set();if(m.lmute.has(n))m.lmute.delete(n);else m.lmute.add(n);}
function dmBarHtml(m){const p=m.pats[m.cur];const pb=(a,l,on,o)=>`<div class="pb${on?' on':''}${o?' o':''}" data-a="${a}">${l}</div>`;
 return pb('prseq','seq '+(m.seqOn&&m.seqType===0?'on':'off'),m.seqOn&&m.seqType===0)+pb('sqpat','P'+(m.cur+1),0,1)+pb('sqlen',p.len+' st',0,1)+(p.len>16?pb('spg','pg '+(UI.spg+1)):'')
  +pb('dmacc','accent',DM.acc)+pb('dmclr','clear lane')+(m.lmute&&m.lmute.size?pb('dmunm','unmute '+m.lmute.size,0,1):'')+pb('sqfill','fill',App.fill)+pb('sqtools','tools',0,1);}
const DMA={dmacc:()=>{DM.acc=!DM.acc;},dmclr:m=>{sqSnap(m);const ln=dmLane(m);m.pats[m.cur].st.forEach(s=>{s.n=s.n.filter(x=>x!==ln);});},dmunm:m=>{m.lmute&&m.lmute.clear();}};
/* 재생 칸 표시 */
function dmTick(m){const idx=isRunning()&&m.seqOn&&m.playPat===m.cur&&m.playIdx!=null?m.playIdx:-1;if(UI._dmph===idx)return;UI._dmph=idx;document.querySelectorAll('#surf .dms.ph').forEach(e=>e.classList.remove('ph'));if(idx>=0){const e=document.querySelector(`#surf [data-dms="${idx}"]`);if(e)e.classList.add('ph');}}
