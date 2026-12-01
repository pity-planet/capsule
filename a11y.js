/* ===== 접근성: 화면 읽기와 키보드 =====
   - 누를 수 있는 div(키, 버튼 줄, 패드, 스텝 칸)에 role=button, tabindex, 이름, 눌림 상태를 붙인다
   - 노브 4개는 role=slider: 이름과 값을 읽어 주고, 포커스한 뒤 화살표 키로 돌린다(shift는 크게)
   - 포커스한 버튼에서 enter나 space를 누르면 그 자리를 손가락으로 누른 것과 같게 처리한다
   - 액정 캔버스는 지금 모드, 모델, 템포, 위치를 글로 알려 주고, 토스트는 바로 읽힌다
   화면이 다시 그려질 때마다 붙이도록 DOM 변화를 지켜본다 */
const A11Y={sel:'#modes .k,#navk .k,#soft .k,#sdice .k,#util .k,#slots .k,#tracks .k,#trans .k,#mkey .mh,#pbar [data-a],#pfold,#surf [data-a],#surf .pad,#surf .cell,#surf .k,#surf .pb,#surf [data-n]'};
function a11yName(e){const t=(e.getAttribute('title')||e.textContent||'').replace(/\s+/g,' ').trim();if(t)return t;
 if(e.classList.contains('mh'))return e.dataset.d==='-1'?'previous model':'next model';
 if(e.id&&e.id.startsWith('t_'))return({rec:'record',play:'play',stop:'stop',loop:'loop',in:'loop in',out:'loop out',lift:'lift',drop:'drop',erase:'erase',undo:'undo',rev:'reverse',metro:'metronome'})[e.id.slice(2)]||e.id.slice(2);
 const d=e.dataset;return d.mode||d.a||(d.dms!=null?'step '+(+d.dms+1):d.dmi!=null?'pad '+(+d.dmi+1):d.n!=null?'note '+nn(+d.n):'')||'button';}
function a11yScan(){document.querySelectorAll(A11Y.sel).forEach(e=>{if(e.getAttribute('role')!=='button'){e.setAttribute('role','button');e.tabIndex=0;}
  const n=a11yName(e);if(e.getAttribute('aria-label')!==n)e.setAttribute('aria-label',n);
  const on=e.classList.contains('on')||e.classList.contains('sel');if(e.getAttribute('aria-pressed')!==String(on))e.setAttribute('aria-pressed',String(on));});
 document.querySelectorAll('.knob').forEach(kb=>{const i=+kb.dataset.i;if(kb.getAttribute('role')!=='slider'){kb.setAttribute('role','slider');kb.tabIndex=0;}
  let lab,val='';if(i>=4)lab=i===4?'page':'select';else{const q=curItems()[i];if(!q)lab='knob '+(i+1)+' (empty)';else{lab=q.l;try{val=String(q.delta?q.f():q.f?q.f(q.v()):fmtV(q.s,q.v()));}catch(err){}}}
  if(kb.getAttribute('aria-label')!==lab)kb.setAttribute('aria-label',lab);if(kb.getAttribute('aria-valuetext')!==val)kb.setAttribute('aria-valuetext',val);});
 const cv=document.getElementById('cv');if(cv){cv.setAttribute('role','img');let d=UI.mode||'';try{const m=App.rack[App.sel];if(UI.mode==='rack'&&m)d+=', slot '+(App.sel+1)+' '+m.model.name;d+=', '+bpmStr(posStr(tapePos()))+(isRunning()?', playing':', stopped');}catch(err){}if(cv.getAttribute('aria-label')!==d)cv.setAttribute('aria-label',d);}}
/* 손가락 누름과 같은 포인터 이벤트를 요소 가운데에 보낸다 */
function a11yPress(e){const r=e.getBoundingClientRect();const o={bubbles:true,cancelable:true,pointerId:77,pointerType:'mouse',isPrimary:true,button:0,buttons:1,clientX:r.left+r.width/2,clientY:r.top+r.height/2};
 e.dispatchEvent(new PointerEvent('pointerdown',o));/* 음 패드는 잠깐 누르고 있다가 뗀다 */setTimeout(()=>e.dispatchEvent(new PointerEvent('pointerup',Object.assign({},o,{buttons:0}))),150);}
window.addEventListener('keydown',ev=>{const e=document.activeElement;if(!e||e===document.body||ev.metaKey||ev.ctrlKey||ev.altKey)return;const role=e.getAttribute('role');/* 마우스·터치로 누른 뒤에는 기존 단축키(space 재생 등)가 그대로 동작하도록, 키보드로 옮긴 포커스일 때만 */let kb=true;try{kb=e.matches(':focus-visible');}catch(err){}if(!kb)return;
 if(role==='button'&&(ev.key==='Enter'||ev.key===' ')){ev.preventDefault();ev.stopImmediatePropagation();a11yPress(e);setTimeout(a11yScan,50);return;}
 if(role==='slider'&&/^Arrow(Up|Down|Left|Right)$/.test(ev.key)){ev.preventDefault();ev.stopImmediatePropagation();const s=ev.key==='ArrowUp'||ev.key==='ArrowRight'?1:-1;turn(+e.dataset.i,s*(ev.shiftKey?42:14));setTimeout(a11yScan,30);}},true);
document.addEventListener('DOMContentLoaded',()=>{const t=document.getElementById('toast');if(t){t.setAttribute('role','status');t.setAttribute('aria-live','polite');}
 let q=0;const go=()=>{if(q)return;q=requestAnimationFrame(()=>{q=0;try{a11yScan();}catch(e){}});};const dev=document.getElementById('dev');if(dev)new MutationObserver(go).observe(dev,{childList:true,subtree:true});
 setInterval(()=>{try{a11yScan();}catch(e){}},1500);go();});
