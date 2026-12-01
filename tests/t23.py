import os
import asyncio,json
from playwright.async_api import async_playwright
BASE=os.environ.get('BASE','http://localhost:'+os.environ.get('PORT','8765'))
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=os.environ.get('CHROME') or None,args=['--autoplay-policy=no-user-gesture-required'])
        pg=await b.new_page(viewport={'width':1133,'height':744},device_scale_factor=1)
        errs=[];pg.on('pageerror',lambda e:errs.append(str(e)));pg.on('console',lambda m:errs.append(m.text) if m.type=='error' and '404' not in m.text else None)
        await pg.goto(BASE+'/index.html');await pg.wait_for_timeout(2600);await pg.mouse.click(1060,300)
        ids=await pg.evaluate("M.filter(m=>m.region).map(m=>m.id)")
        out=[]
        for mid in ids:
            r=await pg.evaluate(f"""(async()=>{{const m=App.rack[2];m.panic();m.setModel('{mid}',true);await new Promise(r=>setTimeout(r,150));let pk=0;const iv=setInterval(()=>pk=Math.max(pk,m.level),20);
             [0,350,700].forEach((t,k)=>setTimeout(()=>{{const n=[48,60,67][k];m.raw({{k:'on',n,v:.9,at:0}});setTimeout(()=>m.raw({{k:'off',n,at:0}}),300);}},t));await new Promise(r=>setTimeout(r,1500));clearInterval(iv);return pk.toFixed(3);}})()""")
            out.append(mid+':'+r)
        print(out);print(errs[:5])
        await b.close()
asyncio.run(main())
