/* ===== 테이프 구간 편집 면 (입력 줄의 tape 탭) =====
 범위는 루프 in/out을 그대로 쓴다(lift·erase와 같은 범위). 면에서 끌면 범위를 고르고, 다른 트랙 줄까지 끌면 8트랙 모두가 대상이 된다.
 실제 처리는 app.js tapeEdit → wk.js TapeP.edit, 되돌리기는 테이프 undo와 같은 스택 */
PT.push('tedit');PGR.push({id:'tape',n:'tape',s:['tedit']});PSN.tedit='edit';
const TESH=['lin','sq','s'];
function teBarHtml(){const[i,o]=tapeRange();const bt=sl()*4;return`<div class="pb sep ${TE.all?'on o':''}" data-a="te:all">${TE.all?'all trk':'trk '+(T.track+1)}</div><div class="pb" data-a="te:sel">${((o-i)/bt).toFixed(1)} beat</div>`+
 `<div class="pb sep" data-a="te:fin">fade in</div><div class="pb" data-a="te:fout">fade out</div><div class="pb" data-a="te:sh">curve ${TESH[TE.sh]}</div>`+
 `<div class="pb sep" data-a="te:dbm">−</div><div class="pb" data-a="te:gain">gain ${TE.db>0?'+':''}${TE.db} db</div><div class="pb" data-a="te:dbp">+</div><div class="pb" data-a="te:norm">normalize</div>`+
 `<div class="pb sep" data-a="te:rev">reverse</div><div class="pb" data-a="te:ins">insert</div><div class="pb" data-a="te:del">delete</div><div class="pb sep" data-a="te:undo">undo ${T.us.u}</div>`;}
const TEA={te(v){switch(v){case 'all':TE.all^=1;break;case 'sel':{/* 범위가 없으면 지금 마디로 */const[i,o]=tapeRange();T.loop.i=i;T.loop.o=o;sendLoop();break;}
 case 'sh':TE.sh=(TE.sh+1)%3;break;case 'dbm':TE.db=Math.max(-24,TE.db-1);break;case 'dbp':TE.db=Math.min(24,TE.db+1);break;case 'undo':tapeOp('undo');setTimeout(renderPerf,80);break;
 default:tapeEdit(v);UI.undoFn=()=>{tapeOp('undo');setTimeout(renderPerf,80);};/* cmd+z가 이 편집을 되돌린다 */toast((TE.all?'all tracks':'track '+(T.track+1))+' · '+({fin:'fade in',fout:'fade out',gain:'gain '+TE.db+' db',norm:'normalize',rev:'reverse',ins:'insert time',del:'delete time'}[v]||v));setTimeout(renderPerf,80);}}};
/* 면: 8트랙 줄. 보이는 구간은 LCD 줌과 같은 길이, 재생 위치가 화면을 벗어나면 넘어간다 */
const TEV={s:0,drag:null};
function teBuild(s,W,H){const cv=h('canvas');cv.id='tec';cv.style.cssText=`position:absolute;left:0;top:0;width:${W}px;height:${H}px;border-radius:6px;background:#000;touch-action:none`;const d=UI.dpr||Math.min(2,window.devicePixelRatio||1);cv.width=Math.round(W*d);cv.height=Math.round(H*d);s.appendChild(cv);
 const pos=e=>{const r=cv.getBoundingClientRect();const x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height;const win=T.zoom*barLen();const p=TEV.s+x*win,t=Math.max(0,Math.min(7,Math.floor((y-.17)/.83*8)));const bt=sl()*4;return{p:Math.max(0,Math.min(T.len-1,T.snap?Math.round(p/bt)*bt:p)),t};};
 cv.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();ensure();try{cv.setPointerCapture(e.pointerId);}catch(_){}const q=pos(e);TEV.drag={a:q.p,t:q.t,moved:0};T.track=q.t;sendRec();});
 cv.addEventListener('pointermove',e=>{const D=TEV.drag;if(!D)return;e.stopPropagation();const q=pos(e);if(Math.abs(q.p-D.a)>sl()*.5){D.moved=1;T.loop.i=Math.round(Math.min(D.a,q.p));T.loop.o=Math.round(Math.max(D.a,q.p));sendLoop();}if(q.t!==D.t)D.span=1;if(D.moved)TE.all=D.span?1:0;});
 const up=e=>{const D=TEV.drag;if(!D)return;e.stopPropagation();TEV.drag=null;if(!D.moved){TE.all=0;locate(D.a);}renderPerf();};cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);}
function teTick(){const cv=$('tec');if(!cv)return;const g=cv.getContext('2d'),W=cv.width,H=cv.height;g.fillStyle='#000';g.fillRect(0,0,W,H);
 const win=T.zoom*barLen(),p=tapePos();if(p<TEV.s||p>=TEV.s+win)TEV.s=Math.floor(p/win)*win;const s0=TEV.s,ppx=win/W,y0=H*.17,lh=(H-y0)/8,PK=T.peaks,B=barLen(),bt=sl()*4,fs=Math.max(H*.06,(UI.dpr||1)*10.5);
 const[i,o]=tapeRange();const xa=(i-s0)/ppx,xb=(o-s0)/ppx;
 for(let q=Math.ceil(s0/bt)*bt;q<s0+win;q+=bt){const x=(q-s0)/ppx,isB=Math.abs(q/B-Math.round(q/B))<1e-6;g.fillStyle=isB?'#2a2a2a':'#151515';g.fillRect(x,y0,1,H-y0);if(isB)T_(g,String(Math.round(q/B)+1),x+3,y0-fs*.25,fs*.8,'#555');}
 for(let t=0;t<8;t++){const yy=y0+t*lh,mid=yy+lh/2,on=TE.all||T.track===t;if(on&&xb>0&&xa<W){g.fillStyle='rgba(255,108,48,.16)';g.fillRect(xa,yy,xb-xa,lh);}
  if(T.track===t){g.fillStyle='rgba(255,255,255,.05)';g.fillRect(0,yy,W,lh);}g.fillStyle='#000';g.fillRect(0,yy+lh-1,W,1);g.fillStyle=T.tr[t].mute?'#3a3a3a':TCOL[t];const step=Math.max(1,Math.floor(W/900));
  for(let x=0;x<W;x+=step){const a=s0+x*ppx,b=a+ppx*step;const i0=Math.max(0,Math.floor(a/512)),i1=Math.max(i0+1,Math.ceil(b/512));let m=0;for(let k=i0;k<i1&&k<PK[t].length;k++)if(PK[t][k]>m)m=PK[t][k];if(m>.002){const hh=Math.min(lh*.44,Math.sqrt(m)*lh*.44);g.fillRect(x,mid-hh,step,hh*2);}}
  T_(g,String(t+1),W*.006,yy+lh*.72,Math.min(lh*.6,fs),T.track===t?'#fff':'#555');}
 if(xb>0&&xa<W){g.fillStyle='#ff6c30';g.fillRect(xa,y0,2,H-y0);g.fillRect(xb-2,y0,2,H-y0);}
 g.fillStyle='#ececec';g.fillRect((p-s0)/ppx,y0,Math.max(1,H*.004),H-y0);
 T_(g,'sel '+posStr(i).split('  ')[0]+' → '+posStr(o).split('  ')[0]+'  ·  '+(TE.all?'all tracks':'track '+(T.track+1))+'  ·  끌어서 범위 고르기, 다른 줄까지 끌면 모든 트랙',W*.01,y0*.4,fs,'#888');}
