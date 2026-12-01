import os
import asyncio
from playwright.async_api import async_playwright
BASE=os.environ.get('BASE','http://localhost:'+os.environ.get('PORT','8765'))
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=os.environ.get('CHROME') or None)
        for touch in [False,True]:
            pg=await b.new_page(viewport={'width':1133,'height':744},device_scale_factor=2,has_touch=touch)
            errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
            await pg.goto(BASE+'/csp.html');await pg.wait_for_timeout(2600)
            s0=await pg.evaluate('X.state')
            if touch: await pg.touchscreen.tap(300,200)
            else: await pg.mouse.click(300,200)
            await pg.wait_for_timeout(300)
            print('touch' if touch else 'mouse',s0,'->',await pg.evaluate('X.state'),errs)
            await pg.close()
        await b.close()
asyncio.run(main())
