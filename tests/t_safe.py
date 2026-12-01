# 엔진·이펙트 NaN 복구, 음별 세기와 녹음 타이밍, 단축키(cmd+z, cmd+s), 서비스 워커. 서버 8765
import os,asyncio,json
from playwright.async_api import async_playwright
BASE=os.environ.get('BASE','http://localhost:8765')
JS=r"""
async()=>{const sleep=ms=>new Promise(r=>setTimeout(r,ms));const out={};CFG.cin=0;const A=App.rack;
 // 1) 신스: 컷오프에 NaN을 넣었다가 되돌리면 다시 소리가 나야 한다
 const m=A.find(x=>x&&!isDrum(x)&&'cut' in x.p&&x.model.e!=='rom');out.eng=m.e;let nan=0;const oh=m.node.port.onmessage;m.node.port.onmessage=e=>{if(e.data.t==='nan')nan++;oh(e);};
 const key=Object.keys(m.p).find(k=>k==='cut')||'cut';const keep=m.p[key];
 m.node.port.postMessage({t:'pa',k:key,v:NaN});m.live(60,.9,true);await sleep(150);m.live(60,0,false);
 m.node.port.postMessage({t:'pa',k:key,v:keep});await sleep(400);m.live(62,.9,true);await sleep(250);out.levelAfter=+m.level.toFixed(4);m.live(62,0,false);out.nanMsgs=nan+(m.nanN||0);
 // 2) 이펙트: remix 필터 공진에 NaN
 const o=X.createOscillator();o.frequency.value=220;const f=WK('remix',{filt:.5,res:.3});const an=X.createAnalyser();an.fftSize=2048;o.connect(f);f.connect(an);o.start();let fn=0;f.port.onmessage=e=>{if(e.data.t==='nan')fn++;};
 await sleep(100);f.set('res',NaN);await sleep(150);f.set('res',.3);await sleep(300);const buf=new Float32Array(2048);an.getFloatTimeDomainData(buf);let pk=0,bad=0;for(const x of buf){if(!isFinite(x))bad++;else pk=Math.max(pk,Math.abs(x));}o.stop();o.disconnect();f.disconnect();
 out.fx={nanMsgs:fn,peak:+pk.toFixed(3),bad};
 // 3) 음별 세기: 녹음한 두 음의 세기가 따로 남고, 재생 때 그대로 쓰인다
 const s=A[1];s.pats[s.cur]=newPat(16);s.seqType=0;const st=s.pats[s.cur].st[0];st.n=[60,64];st.nv={60:.3,64:.95};const got={};const op=s.play.bind(s);s.play=(n,v,...r)=>{got[n]=+v.toFixed(2);return op(n,v,...r);};
 sqPlayStep(s,st,0,X.currentTime+.05,.125);s.play=op;out.vel=got;
 PRA.prv();out.vm=PR.vm;PRA.prv();
 // 4) 단축키: 패턴을 바꾸고 cmd+z로 되돌리기, cmd+s로 자동 저장 칸에 저장
 App.sel=1;sqSnap(s);s.pats[s.cur].st[3].n=[72];const ev=k=>window.dispatchEvent(new KeyboardEvent('keydown',{key:k,metaKey:true,bubbles:true}));ev('z');out.undo=s.pats[s.cur].st[3].n.join(',')||'empty';
 const db=await idb();await new Promise(r=>{const tx=db.transaction('p','readwrite');tx.objectStore('p').delete('slotauto');tx.oncomplete=r;});UI.lastSlot=null;ev('s');await sleep(800);
 out.saved=await new Promise(r=>{const q=db.transaction('p').objectStore('p').get('slotauto');q.onsuccess=()=>r(!!q.result);q.onerror=()=>r(false);});
 // 5) 서비스 워커
 const reg=navigator.serviceWorker&&await navigator.serviceWorker.getRegistration();out.sw=!!reg;
 /* CPU 부하, 접근성 이름, 워커 타이머 */
 await new Promise(r=>setTimeout(r,1200));out.cpu=App.cpu;out.btn=document.querySelectorAll('[role=button][aria-label]').length;out.sl=[...document.querySelectorAll('[role=slider]')].map(k=>k.getAttribute('aria-label')).join(',');out.toastLive=document.getElementById('toast').getAttribute('aria-live');out.worker=!!App.schedW;
 {const kb=document.querySelector('.knob[data-i="3"]');const v0=kb.getAttribute('aria-valuetext');turn(3,-60);a11yScan();out.knob=[v0,kb.getAttribute('aria-valuetext')];}
 /* 내 프리셋 저장·불러오기·지우기, 코드 탭 옥타브 버튼, bloom과 garden, 데모 곡 */
 {localStorage.removeItem('capsule.up');const op=window.prompt;window.prompt=()=>'t1';const m=A[2];m.setModel('juno',true);m.applyPreset(1);const v0=m.p.cut;upPick(m,{up:'save'});m.setP('cut',v0*.3);upPick(m,{up:'load',i:0});out.upre=m.p.cut===v0;upPick(m,{up:'del',i:0});upPick(m,{up:'del',i:0});out.upLeft=upList(m).length;window.prompt=op;closeOv();}
 UI.perf='chord';renderPerf();out.chordOct=!!document.querySelector('#pbar [data-a="oct+"]');
 {const m=A[0];App.sel=0;m.setModel('bloom',true);UI.perf='keys';renderPerf();await sleep(200);const cv=document.querySelector('#surf canvas[data-surf="garden"]');out.garden=!!cv;if(cv){const r=cv.getBoundingClientRect();const o={bubbles:true,cancelable:true,pointerId:91,clientX:r.left+r.width*.4,clientY:r.top+r.height*.4,buttons:1};cv.dispatchEvent(new PointerEvent('pointerdown',o));await sleep(900);out.bloomLv=+m.level.toFixed(3);cv.dispatchEvent(new PointerEvent('pointerup',Object.assign({},o,{buttons:0})));out.plants=GDN.pl.length;}}
 for(const id of ['orbit','flock']){const m=A[0];m.setModel(id,true);UI.perf='keys';renderPerf();await sleep(200);const cv=document.querySelector('#surf canvas[data-surf="'+id+'"]');let lv=0;if(cv){const r=cv.getBoundingClientRect();const o={bubbles:true,cancelable:true,pointerId:95,clientX:r.left+r.width*.3,clientY:r.top+r.height*.3,buttons:1};cv.dispatchEvent(new PointerEvent('pointerdown',o));for(let i=0;i<12;i++){await sleep(100);lv=Math.max(lv,m.level);}cv.dispatchEvent(new PointerEvent('pointerup',Object.assign({},o,{buttons:0})));}out[id]=cv?+lv.toFixed(3):-1;}
 demoDeepHouse();out.demo=App.rack.map(m=>m.model.id).join(',')+' '+SONG.len+' '+App.bpm;
 return out;}
"""
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
        pg=await b.new_page(viewport={'width':1133,'height':744});errs=[]
        pg.on('pageerror',lambda e:errs.append('PAGEERR: '+str(e)))
        await pg.route('**/*',lambda r:r.abort() if 'fonts.g' in r.request.url else r.continue_())
        await pg.goto(BASE+'/index.html');await pg.mouse.click(1060,410);await pg.wait_for_function('()=>typeof App!=="undefined"&&App.started',timeout=60000);await pg.wait_for_timeout(1500)
        r=await pg.evaluate(JS);print(json.dumps(r));print('errors',errs[:10])
        ok=r['levelAfter']>0.005 and r['nanMsgs']>0 and r['fx']['nanMsgs']>0 and r['fx']['bad']==0 and r['fx']['peak']>0.01 and r['vel']=={'60':0.3,'64':0.95} and r['undo']=='empty' and r['saved'] and r['sw'] and r['cpu'] is not None and 0<r['cpu']<1 and r['btn']>50 and r['toastLive']=='polite' and r['worker'] and r['knob'][0]!=r['knob'][1] and r['upre'] and r['upLeft']==0 and r['chordOct'] and r['garden'] and r['bloomLv']>0.005 and r['plants']>0 and r['demo'].endswith('128 122') and r['orbit']>0.005 and r['flock']>0.005 and not errs
        print('OK' if ok else 'FAIL');await b.close()
asyncio.run(main())
