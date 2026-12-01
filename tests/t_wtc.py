"""웨이브테이블 전용 엔진 7종 브라우저 검사: 모델마다 엔진 이름, 레벨, 프리셋 전부, 액정 그리기 오류
   BASE=http://localhost:8765 python tests/t_wtc.py"""
import os, asyncio, json
from playwright.async_api import async_playwright
BASE=os.environ.get('BASE','http://localhost:'+os.environ.get('PORT','8765'))
JS = r"""
async()=>{
 const sleep=ms=>new Promise(r=>setTimeout(r,ms));
 const lvl=(an)=>{const b=new Float32Array(an.fftSize);an.getFloatTimeDomainData(b);let m=0,nan=false;for(const x of b){if(isNaN(x))nan=true;m=Math.max(m,Math.abs(x));}return nan?-1:m;};
 const W={serum:'srm',vital:'vtl',massive:'msv',pigments:'pgm',wtable:'awt',sylenth:'syl',spire:'spr'};const res={},bad=[];
 const m=App.rack[2];App.sel=2;
 for(const id in W){m.chain.load([]);m.setModel(id,true);await sleep(80);
  if(m.e!==W[id])bad.push(id+' engine '+m.e);if(!m.model.ded||!m.model.approx)bad.push(id+' no ded/approx');
  const out=[];for(let p=-1;p<m.model.pre.length;p++){if(p>=0)m.applyPreset(p);await sleep(30);let mx=0;[48,60,64].forEach(n=>m.raw({k:'on',n,v:.9,at:0}));
   for(let i=0;i<6;i++){await sleep(50);mx=Math.max(mx,lvl(m.an));}[48,60,64].forEach(n=>m.raw({k:'off',n,at:0}));m.panic();await sleep(40);
   out.push(+mx.toFixed(3));if(!(mx>0.005))bad.push(id+' preset '+p+' '+mx);}
  res[id]=out;}
 return {res,bad};}
"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get('CHROME') or None, args=['--autoplay-policy=no-user-gesture-required'])
        pg = await b.new_page(viewport={'width':1133,'height':744})
        errs=[]
        pg.on('pageerror', lambda e: errs.append('PAGEERR: '+str(e)))
        pg.on('console', lambda m: errs.append(m.text) if m.type=='error' and '404' not in m.text else None)
        await pg.route('**/*',lambda r:r.abort() if ('fonts.googleapis' in r.request.url or 'fonts.gstatic' in r.request.url) else r.continue_())
        await pg.goto(BASE+'/index.html'); await pg.mouse.click(1060,410); await pg.wait_for_function('()=>typeof App!=="undefined"&&App.started',timeout=60000); await pg.wait_for_timeout(500)
        r = await pg.evaluate(JS)
        for k,v in r['res'].items(): print(k.ljust(9), v)
        print('BAD', r['bad'])
        os.makedirs('tests/out',exist_ok=True)
        for id in ['serum','vital','sylenth','spire']:
            await pg.evaluate("id=>{App.rack[2].setModel(id,true);}", id); await pg.wait_for_timeout(400)
            await pg.screenshot(path='tests/out/wtc_'+id+'.png')
        print('errors', errs[:15])
        await b.close()
asyncio.run(main())
