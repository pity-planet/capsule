# 프로젝트 파일 왕복, 자동 저장, 마스터 녹음, 모델 바꿀 때 패턴 유지. 서버 8765
import os,asyncio,json
from playwright.async_api import async_playwright
BASE=os.environ.get('BASE','http://localhost:'+os.environ.get('PORT','8765'))
JS=r"""
async()=>{const sleep=ms=>new Promise(r=>setTimeout(r,ms));const out={};if(typeof CFG!=='undefined')CFG.cin=0;
 const A=App.rack;
 // 1) 모델을 바꿔도 패턴과 사용자 이펙트가 남는지
 A[1].pats[0].st[3].n=[60];A[1].chain.load([]);A[1].autoFx=null;A[1].chain.add(FX[3].id);const fx0=A[1].chain.fx.length;swapModel(1,'prophet');out.swapKeep=(A[1].pats[0].st[3].n[0]===60)+' fx '+fx0+'->'+A[1].chain.fx.length;
 // 2) 테이프에 조금 녹음하고, 샘플러 영역도 있는 상태로 프로젝트 파일 왕복
 T.arm.fill(0);T.arm[0]=1;T.src[0]=1;routeRec();locate(0);await sleep(100);play();await sleep(100);A[1].raw({k:'on',n:60,v:.8,at:0});await sleep(500);A[1].raw({k:'off',n:60,at:0});await sleep(200);stop();await sleep(200);T.arm.fill(0);routeRec();
 A[5].setModel('ssampler',true);const tr0=await getTracks();const sum=tr=>tr.reduce((a,l)=>a+l.reduce((b,[i,d])=>b+d.reduce((c,x)=>c+Math.abs(x),0),0),0);
 App.bpm=97.5;A[3].pats[2].st[5].n=[62];const blob=await projectBlob();out.fileMB=+(blob.size/1e6).toFixed(2);
 App.bpm=120;A[3].pats[2].st[5].n=[];App.tape.port.postMessage({t:'erase',tr:0,i:0,o:T.len});await sleep(200);
 await projectFromBlob(blob);await sleep(400);const tr1=await getTracks();
 out.roundtrip={bpm:App.bpm,pat:App.rack[3].pats[2].st[5].n[0],tape:+sum(tr0).toFixed(2)+' / '+(+sum(tr1).toFixed(2)),model1:App.rack[1].id,reg:!!(App.rack[5].reg&&App.rack[5].reg[0]&&App.rack[5].reg[0].d instanceof Float32Array)};
 // 3) 자동 저장
 markDirty();await autoSave();const sl=await listSlots();out.auto=!!sl.find(s=>s.s==='auto'&&s.date);
 // 4) 마스터 녹음(테이프 끝 + 2초에 저절로 멈춤)
 let res=null;await masterRec(b=>{res=b;});for(let i=0;i<60&&!res;i++)await sleep(200);out.master=res?(res.size/(4*X.sampleRate)).toFixed(2)+' s':'none';
 return out;}
"""
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=os.environ.get('CHROME') or None,args=['--autoplay-policy=no-user-gesture-required'])
        pg=await b.new_page(viewport={'width':1133,'height':744});errs=[]
        pg.on('pageerror',lambda e:errs.append('PAGEERR: '+str(e)))
        pg.on('console',lambda m:errs.append(m.text) if m.type=='error' and '404' not in m.text else None)
        await pg.route('**/*',lambda r:r.abort() if ('fonts.googleapis' in r.request.url or 'fonts.gstatic' in r.request.url) else r.continue_())
        await pg.goto(BASE+'/index.html');await pg.mouse.click(1060,410);await pg.wait_for_function('()=>typeof App!=="undefined"&&App.started',timeout=60000);await pg.wait_for_timeout(500)
        r=await pg.evaluate(JS);print(json.dumps(r,indent=0));print('errors',errs[:10]);await b.close()
asyncio.run(main())
