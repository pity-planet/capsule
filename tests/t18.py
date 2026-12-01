import os
import asyncio
from playwright.async_api import async_playwright
BASE=os.environ.get('BASE','http://localhost:'+os.environ.get('PORT','8765'))
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=os.environ.get('CHROME') or None)
        pg=await b.new_page(viewport={'width':1133,'height':744},device_scale_factor=2,has_touch=True)
        errs=[];pg.on('pageerror',lambda e:errs.append(str(e)));pg.on('console',lambda m:errs.append(m.text) if m.type=='error' and '404' not in m.text else None)
        await pg.goto(BASE+'/index.html');await pg.wait_for_timeout(2600);await pg.mouse.click(1060,300);await pg.wait_for_timeout(200)
        await pg.click('.slot[data-slot="4"]');await pg.click('[data-a="grp:fun"]');await pg.evaluate("perfAction('tab:factory')");await pg.wait_for_timeout(300)
        await pg.click('[data-a="gplay"]');await pg.wait_for_timeout(300)
        r=await pg.evaluate("(()=>{const c=document.getElementById('fcv').getBoundingClientRect();return[c.left,c.top,c.width,c.height]})()")
        for i in range(10):
            await pg.evaluate(f"gmSel({i});renderPerf()");await pg.wait_for_timeout(250)
            # tap a few spots in the game area
            for fx,fy in [(.2,.5),(.5,.5),(.7,.3),(.35,.6)]:
                await pg.mouse.click(r[0]+r[2]*fx,r[1]+r[3]*.84*fy);await pg.wait_for_timeout(120)
            await pg.evaluate("facDiceSel()");await pg.wait_for_timeout(500)
            await pg.screenshot(path=f'/tmp/gm{i}.png',clip={'x':r[0],'y':r[1]-40,'width':r[2],'height':r[3]+40})
            n=await pg.evaluate("gmP().st.slice(0,gmP().len).reduce((a,s)=>a+s.n.length,0)")
            print(i,await pg.evaluate("GMS[GM.i].id"),'notes',n)
        # long press picker
        await pg.click('[data-a="grp:pad"]');await pg.click('[data-a="tab:seq"]');await pg.wait_for_timeout(200)
        bb=await (await pg.query_selector('[data-a="stype"]')).bounding_box()
        await pg.mouse.move(bb['x']+10,bb['y']+10);await pg.mouse.down();await pg.wait_for_timeout(600);await pg.mouse.up();await pg.wait_for_timeout(100)
        print('pick open',await pg.evaluate("getComputedStyle(document.getElementById('pick')).display"))
        await pg.screenshot(path='/tmp/pick.png')
        po=await pg.query_selector('#pick .po[data-i="4"]');await po.click();await pg.wait_for_timeout(100)
        print('stype',await pg.evaluate("App.rack[App.sel].seqType"))
        # text
        await pg.evaluate("(()=>{perfAction('tab:text');renderPerf();})()");await pg.wait_for_timeout(300)
        await pg.fill('#cvt','비가 오면 우산을 펴요. 내일도 맑을까?');await pg.wait_for_timeout(200)
        print('text mel',await pg.evaluate("[CV.mel.length,CV.ch.map(c=>roman(c.deg)).join(' '),CV.ms,CV.cs]"))
        await pg.click('[data-a="cvplay"]');await pg.wait_for_timeout(1200);await pg.screenshot(path='/tmp/cvt.png')
        await pg.click('[data-a="cvapply"]');await pg.wait_for_timeout(200)
        print('applied',await pg.evaluate("[App.rack[CV.ms].seqOn,App.rack[CV.cs].seqOn,App.rack[CV.ms].pats[App.rack[CV.ms].cur].len]"))
        await pg.evaluate("(()=>{perfAction('tab:photo');renderPerf();})()");await pg.wait_for_timeout(400)
        print('photo mel',await pg.evaluate("[CV.mel.length,CV.ch.map(c=>roman(c.deg)+(c.q?'7':'')).join(' ')]"))
        await pg.click('[data-a="cvplay"]');await pg.wait_for_timeout(1000);await pg.screenshot(path='/tmp/cvp.png')
        print(errs[:8]);await b.close()
asyncio.run(main())
