import os
import asyncio
from playwright.async_api import async_playwright
from PIL import Image
BASE=os.environ.get('BASE','http://localhost:'+os.environ.get('PORT','8765'))
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=os.environ.get('CHROME') or None,args=['--autoplay-policy=no-user-gesture-required'])
        pg=await b.new_page(viewport={'width':1133,'height':744},device_scale_factor=2)
        errs=[];pg.on('pageerror',lambda e:errs.append(str(e)));pg.on('console',lambda m:errs.append(m.text) if m.type=='error' and '404' not in m.text else None)
        await pg.goto(BASE+'/index.html');await pg.wait_for_timeout(2600);await pg.mouse.click(1060,300)
        await pg.evaluate("(()=>{selMachine(0);UI.perf='factory';renderPerf();})()")
        await pg.wait_for_timeout(300)
        n=await pg.evaluate("GMS.length");shots=[];info=[]
        for i in [2,8,9,10,11,12,13,14,15]:
            await pg.evaluate(f"(()=>{{gmSel({i});const G=gmCur();if(G.dice)G.dice(GM.S);}})()")
            await pg.evaluate("(()=>{const m=App.rack[0];if(!m.seqOn)setSeq(m,true);})()")
            await pg.wait_for_timeout(900)
            # simulate a tap in the middle
            r=await pg.evaluate("(()=>{const c=document.getElementById('fcv').getBoundingClientRect();return[c.left,c.top,c.width,c.height]})()")
            await pg.mouse.click(r[0]+r[2]*.55,r[1]+r[3]*.4);await pg.wait_for_timeout(500)
            cnt=await pg.evaluate("(()=>{const p=gmP();let c=0;for(let s=0;s<p.len;s++)c+=p.st[s].n.length;return GMS[GM.i].id+':'+c;})()")
            info.append(cnt)
            f=f'/tmp/g{i}.png';await pg.screenshot(path=f,clip={'x':r[0],'y':r[1],'width':r[2],'height':r[3]});shots.append(f)
        ims=[Image.open(f) for f in shots];w,h=ims[0].size;s=.36;cols=3;rows=(len(ims)+2)//3
        sh=Image.new('RGB',(int(w*s)*cols,int(h*s)*rows),'white')
        for i,im in enumerate(ims):sh.paste(im.resize((int(w*s),int(h*s))),((i%cols)*int(w*s),(i//cols)*int(h*s)))
        sh.save('/tmp/gsheet2.png');print(n,info,errs[:6])
        await b.close()
asyncio.run(main())
