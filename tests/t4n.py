import os
import asyncio, json
from playwright.async_api import async_playwright
BASE=os.environ.get('BASE','http://localhost:'+os.environ.get('PORT','8765'))
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get('CHROME') or None, args=['--autoplay-policy=no-user-gesture-required','--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream'])
        pg = await b.new_page(viewport={'width':1133,'height':744}, device_scale_factor=2, has_touch=True)
        errs=[]
        pg.on('pageerror', lambda e: errs.append('PAGEERR: '+str(e)))
        pg.on('console', lambda m: errs.append(m.text) if m.type=='error' and '404' not in m.text else None)
        await pg.goto(BASE+'/index.html'); await pg.mouse.click(1060,410); await pg.wait_for_timeout(2300)
        # record drums onto track 1
        await pg.evaluate("App.rack[0].seqOn=true;selMachine(0);T.track=0;T.armed=true;sendRec();play();")
        await pg.wait_for_timeout(2200)
        await pg.evaluate("stop();T.armed=false;sendRec();App.rack[0].seqOn=false;")
        await pg.wait_for_timeout(300)
        pk = await pg.evaluate("Math.max(...T.peaks[0].slice(0,200))")
        print('track1 peak after rec', pk, await pg.evaluate("T.us"))
        await pg.screenshot(path='/tmp/r1.png')
        # re-record (replace) over same spot with bass, then undo
        await pg.evaluate("locate(0);App.rack[1].seqOn=true;selMachine(1);setRecSrc(0);T.armed=true;sendRec();play();")
        await pg.wait_for_timeout(1500)
        await pg.evaluate("stop();T.armed=false;sendRec();App.rack[1].seqOn=false;")
        await pg.wait_for_timeout(300)
        print('undo stack', await pg.evaluate("T.us"))
        await pg.evaluate("tapeOp('undo')"); await pg.wait_for_timeout(300)
        print('after undo', await pg.evaluate("T.us"))
        # playback level
        await pg.evaluate("locate(0);play()"); await pg.wait_for_timeout(800)
        print('tape playback lvl', await pg.evaluate("(()=>{const b=new Float32Array(256);App.ta[0].getFloatTimeDomainData(b);return Math.max(...b.map(Math.abs))})()"))
        await pg.evaluate("stop()")
        # sequencer types
        for t in range(7):
            r = await pg.evaluate(f"""(async()=>{{const m=App.rack[3];selMachine(3);m.seqType={t};m.seqOn=true;m.sq.endless=[60,62,-1,67];dicePattern(m);m.sq.sketch=m.sq.sketch.map((x,i)=>i%3?60+i%7:-1);m.live(60,.8,true);m.live(64,.8,true);m.sq.finger=2;m.pats[2]=JSON.parse(JSON.stringify(m.pats[m.cur]));seqFree(true);
              const s=ms=>new Promise(r=>setTimeout(r,ms));let mx=0;for(let i=0;i<20;i++){{await s(60);mx=Math.max(mx,m.level);}}m.live(60,0,false);m.live(64,0,false);seqFree(false);m.seqOn=false;m.panic();return mx;}})()""")
            print('seqtype',t,round(r,3))
        # song mode
        r = await pg.evaluate("""(async()=>{SONG.on=true;SONG.cells[0][0]=0;SONG.cells[0][1]=0;SONG.cells[1][1]=0;locate(0);play();await new Promise(r=>setTimeout(r,1500));const a=App.rack[0].level;stop();SONG.on=false;return a;})()""")
        print('song lvl', r)
        # screens
        for mode in ['rack','board','fx']:
            await pg.evaluate(f"setMode('{mode}')"); await pg.wait_for_timeout(400); await pg.screenshot(path=f'/tmp/m_{mode}.png')
        await pg.evaluate("setMode('fx');selMachine(2);chainSel(2);App.rack[2].chain.add('ceq');App.rack[2].chain.fx[App.rack[2].chain.fx.length-1].set('p2g',8);chainSel(2,chainOf(2).devs.length-1);renderAll();App.rack[2].raw({k:'on',n:48,v:.9,at:0})")
        await pg.wait_for_timeout(500); await pg.screenshot(path='/tmp/m_fx2.png')
        for tab in ['pads','seq','chord','song']:
            await pg.evaluate(f"setMode('rack');selMachine(0);UI.perf='{tab}';renderPerf()"); await pg.wait_for_timeout(300); await pg.screenshot(path=f'/tmp/p_{tab}.png')
        await pg.evaluate("selMachine(6);UI.perf='keys';renderAll()"); await pg.wait_for_timeout(300); await pg.screenshot(path='/tmp/p_sid.png')
        # browsers
        await pg.evaluate("modelBrowser(2)"); await pg.wait_for_timeout(200); await pg.screenshot(path='/tmp/o_models.png'); await pg.evaluate("closeOv()")
        # save/load/export
        print('save', await pg.evaluate("saveProject(1).then(()=>'ok').catch(e=>e.message)"))
        print('load', await pg.evaluate("loadProject(1).then(x=>x).catch(e=>e.message)"))
        print('export', await pg.evaluate("exportWav().then(b=>b?b.size:0)"))
        await pg.evaluate("help()"); await pg.wait_for_timeout(200); await pg.screenshot(path='/tmp/o_help.png'); await pg.evaluate("closeModal()")
        await pg.set_viewport_size({'width':744,'height':1133}); await pg.wait_for_timeout(500); await pg.evaluate("setMode('tape')"); await pg.wait_for_timeout(300); await pg.screenshot(path='/tmp/portrait.png')
        print('errors', errs[:15])
        await b.close()
asyncio.run(main())
