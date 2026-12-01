# 전용 엔진 6종 화면 캡처와 오류 확인: python3 tests/t_ded.py (localhost:8765 필요). 결과는 tests/out/ded_*.png
import os, asyncio, json
from playwright.async_api import async_playwright
BASE=os.environ.get('BASE','http://localhost:'+os.environ.get('PORT','8765'))
IDS=['tb303','mini','juno','sh101','ms20','dx7']
async def main():
    os.makedirs('tests/out',exist_ok=True)
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=os.environ.get('CHROME') or None,args=['--autoplay-policy=no-user-gesture-required'])
        pg=await b.new_page(viewport={'width':1133,'height':744});errs=[]
        pg.on('pageerror',lambda e:errs.append('PAGEERR: '+str(e)));pg.on('console',lambda m:errs.append(m.text) if m.type=='error' and '404' not in m.text else None)
        await pg.goto(BASE+'/index.html');await pg.mouse.click(1060,410);await pg.wait_for_timeout(2000)
        for id in IDS:
            await pg.evaluate(f"""()=>{{App.sel=2;const m=App.rack[2];m.chain.load([]);m.setModel('{id}',true);UI.mode='rack';UI.page.rack=0;UI.dxOp=2;renderPerf();m.raw({{k:'on',n:48,v:.9,at:0}});}}""")
            await pg.wait_for_timeout(500);await pg.screenshot(path=f'tests/out/ded_{id}.png')
            await pg.evaluate("()=>{App.rack[2].raw({k:'off',n:48,at:0});}")
        print('errors',errs[:10]);await b.close()
asyncio.run(main())
