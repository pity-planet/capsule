# README용 화면 캡처: python3 tests/shots_readme.py (서버 BASE, 기본 localhost:8765). 결과 docs/img/*.png
import os, asyncio
from playwright.async_api import async_playwright
BASE=os.environ.get('BASE','http://localhost:'+os.environ.get('PORT','8765'))
SHOTS=[
 ('dx7',"App.sel=2;const m=App.rack[2];m.setModel('dx7',true);m.applyPreset(0);setMode('rack');UI.page.rack=0;UI.dxOp=0;UI.perf='keys';renderPerf();m.raw({k:'on',n:60,v:.9,at:0});"),
 ('tr808',"App.sel=0;const m=App.rack[0];m.setModel('beat',true);setMode('rack');UI.page.rack=0;UI.perf='seq';m.seqType=0;m.pats[m.cur]=demoBeat();renderPerf();[36,38,42].forEach(n=>m.raw({k:'on',n,v:.9,at:0}));"),
 ('mokpo',"App.sel=1;const m=App.rack[1];m.setModel('mokpo',true);setMode('rack');UI.page.rack=0;UI.perf='keys';renderPerf();[60,64,67].forEach(n=>m.raw({k:'on',n,v:.9,at:0}));"),
 ('juno',"App.sel=2;const m=App.rack[2];m.setModel('juno',true);m.applyPreset(2);setMode('rack');UI.page.rack=0;UI.perf='chord';renderPerf();[57,60,64].forEach(n=>m.raw({k:'on',n,v:.9,at:0}));"),
 ('seq',"App.sel=2;const m=App.rack[2];m.setModel('tb303',true);setMode('rack');UI.perf='seq';m.seqType=0;const P=m.pats[m.cur]=newPat(16);const n=i=>scaleNote(i,App.oct*12);[[0,0],[2,2],[3,0],[6,4],[8,1],[10,3],[12,5],[14,2]].forEach(([s,d])=>P.st[s].n=[n(d)]);P.st[2].p=.5;P.st[6].r=3;P.st[8].pl={cut:3};P.st[10].c=1;P.st[12].a=1;P.st[3].s=1;UI.sqEdit=1;UI.selStep=6;UI.page.rack=rackPages(m).findIndex(q=>q.n==='step');renderPerf();"),
 ('tape',"setMode('tape');renderPerf();"),
 ('chain',"App.sel=2;const m=App.rack[2];m.setModel('mini',true);m.chain.load([{id:'chor'},{id:'stdel'},{id:'cverb'}]);setMode('fx');renderPerf();"),
]
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required']);pg=await b.new_page(viewport={'width':1133,'height':744},device_scale_factor=2);errs=[]
        pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.route('**/*',lambda r:r.abort() if 'fonts.g' in r.request.url else r.continue_())
        await pg.goto(BASE+'/index.html');await pg.mouse.click(1060,410);await pg.wait_for_function('()=>typeof App!=="undefined"&&App.started',timeout=60000);await pg.wait_for_timeout(1500)
        for name,js in SHOTS:
            try:await pg.evaluate('()=>{'+js+'}')
            except Exception as e:errs.append(name+': '+str(e)[:120]);continue
            await pg.wait_for_timeout(700);await pg.screenshot(path=f'docs/img/{name}.png')
        print('errors',errs);await b.close()
asyncio.run(main())
