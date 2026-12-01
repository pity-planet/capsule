# 전남광주 27 지역 장면 캡처: 노브 값 0, .5, 1에서 장면을 찍고 음을 쳐서 반응을 본다
# python tests/t_rgn.py [포트] [id,id,...]   결과: tests/out/rgn_<id>.png (세 상태 가로 묶음), tests/out/rgn_sheet_*.png
import os, sys, asyncio, json
from playwright.async_api import async_playwright
PORT = sys.argv[1] if len(sys.argv) > 1 else os.environ.get('PORT', '8765')
ONLY = sys.argv[2].split(',') if len(sys.argv) > 2 else None
OUT = os.path.join(os.path.dirname(__file__), 'out'); os.makedirs(OUT, exist_ok=True)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get('CHROME') or None, args=['--autoplay-policy=no-user-gesture-required'])
        pg = await b.new_page(viewport={'width': 1133, 'height': 744}, device_scale_factor=float(os.environ.get('DPR','1')))
        errs = []
        pg.on('pageerror', lambda e: errs.append('PAGEERR: ' + str(e)))
        pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and '404' not in m.text else None)
        await pg.goto(f'http://localhost:{PORT}/index.html'); await pg.mouse.click(1060, 410); await pg.wait_for_timeout(2000)
        ids = await pg.evaluate("M.filter(m=>m.e&&m.e.startsWith('rg_')).map(m=>m.id)")
        names = await pg.evaluate("M.filter(m=>m.e&&m.e.startsWith('rg_')).map(m=>String(m.code)+'|'+m.name.split(' · ')[1]+'|'+m.cat)")
        print('regions', len(ids), names[:3], 'gwangju ->', await pg.evaluate("MODEL.gwangju&&MODEL.gwangju.id"))
        box = await pg.evaluate("(()=>{const r=document.getElementById('cv').getBoundingClientRect();return [r.x,r.y,r.width,r.height]})()")
        for id in ids:
            if ONLY and id not in ONLY: continue
            shots = []
            for v in [0, .5, 1]:
                await pg.evaluate(f"""(()=>{{const m=App.rack[2];m.setModel('{id}',true);selMachine(2);setMode('rack');m.sc=null;
                 ['q1','q2','q3','q4','q5','q6','q7','q8','gl','r','spc','wid','vol'].forEach(k=>{{const s=m.spec(k);if(!s||m.p[k]==null)return;m.setP(k,denorm(s,{v}));}});renderAll&&renderAll();}})()""")
                await pg.wait_for_timeout(250)
                await pg.evaluate("""(()=>{const m=App.rack[2];const now=performance.now();[48,55,60,64,67,72].forEach((n,i)=>{(m.evq||(m.evq=[])).push({n,v:.85,at:now+i*90,id:Math.random()});m.raw({k:'on',n,v:.85,at:0});});setTimeout(()=>[48,55,60,64,67,72].forEach(n=>m.raw({k:'off',n,at:0})),500);})()""")
                await pg.wait_for_timeout(900)
                f = os.path.join(OUT, f'rgn_{id}_{v}.png')
                await pg.screenshot(path=f, clip={'x': box[0], 'y': box[1], 'width': box[2], 'height': box[3]})
                shots.append(f)
                await pg.evaluate("App.rack[2].panic()")
            print(id, 'ok')
        print('errors', errs[:10])
        await b.close()
asyncio.run(main())
