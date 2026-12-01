# 데모 곡을 처음부터 끝까지 실시간으로 마스터 녹음해 tests/out/low-tide.wav로 저장(약 4분 20초). 서버 8765
import os,asyncio,base64
from playwright.async_api import async_playwright
BASE=os.environ.get('BASE','http://localhost:8765')
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
        pg=await b.new_page(viewport={'width':1180,'height':820})
        await pg.goto(BASE+'/index.html?r=demo');await pg.wait_for_timeout(1200)
        await pg.mouse.click(590,300);await pg.wait_for_timeout(2500)
        await pg.evaluate("()=>{CFG.cin=0;demoDeepHouse();}");await pg.wait_for_timeout(1500)
        await pg.evaluate("()=>{window.W_=null;masterRec(b=>{window.W_=b;});setTimeout(()=>{if(MREC.on)masterRec(()=>{});},256500);}")
        await pg.wait_for_timeout(262000)
        n=await pg.evaluate("async()=>{const a=new Uint8Array(await window.W_.arrayBuffer());window.A_=a;return a.length;}")
        out=bytearray();step=4_000_000
        for o in range(0,n,step):
            s=await pg.evaluate(f"()=>{{const a=window.A_.subarray({o},{o+step});let t='';for(let i=0;i<a.length;i+=32768)t+=String.fromCharCode.apply(null,a.subarray(i,i+32768));return btoa(t);}}")
            out+=base64.b64decode(s)
        os.makedirs('tests/out',exist_ok=True);open('tests/out/low-tide.wav','wb').write(out);print('bytes',len(out))
        await b.close()
asyncio.run(main())
