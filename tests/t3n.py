import os
import asyncio, json
from playwright.async_api import async_playwright
BASE=os.environ.get('BASE','http://localhost:'+os.environ.get('PORT','8765'))
JS = r"""
async()=>{
 const sleep=ms=>new Promise(r=>setTimeout(r,ms));
 const lvl=(an)=>{const b=new Float32Array(an.fftSize);an.getFloatTimeDomainData(b);let m=0,nan=false;for(const x of b){if(isNaN(x))nan=true;m=Math.max(m,Math.abs(x));}return nan?-1:m;};
 const res={models:{},fx:{},bad:[]};
 // 입력 신호(마이크)가 있어야 소리가 나는 항목. 가짜 입력 장치 연결 시점에 따라 흔들려서 레벨 판정에서 뺀다
 const INPUT=['vocoder','ampin','vocod'];
 const m=App.rack[2];
 for(const md of M){m.chain.load([]);m.setModel(md.id,true);await sleep(60);let mx=0;
   const notes=md.drum||md.samp==='drum'?[36,38,42]:[48,60,64];
   notes.forEach(n=>m.raw({k:'on',n,v:.9,at:0}));
   for(let i=0;i<6;i++){await sleep(50);mx=Math.max(mx,lvl(m.an));}
   notes.forEach(n=>m.raw({k:'off',n,at:0}));
   // presets
   for(let p=0;p<md.pre.length;p++){m.applyPreset(p);}
   res.models[md.id]=+mx.toFixed(3); if(!(mx>0.005)&&!INPUT.includes(md.id)) res.bad.push('model '+md.id+' '+mx);
   m.panic();}
 m.chain.load([]);m.setModel('dsynth',true);
 for(const d of FX){let f;try{f=m.chain.add(d.id);}catch(e){res.bad.push('fx build '+d.id+' '+e.message);continue;}
   if(!f){res.bad.push('fx null '+d.id);continue;}
   // set mix to 1 where exists
   // bbreak은 지난 마디(120bpm에서 2초)를 되돌려 재생하는 구조라 mix 1이면 첫 마디가 무음이다. 반만 섞어 원음으로 판정
   if(f.P.mix!=null)f.set('mix',d.id==='bbreak'?.5:1);
   if(d.id==='testosc')f.set('on',1);
   m.raw({k:'on',n:57,v:.9,at:0});let mx=0;for(let i=0;i<16&&(i<6||mx<0.003);i++){await sleep(45);mx=Math.max(mx,lvl(m.an));}
   m.raw({k:'off',n:57,at:0});
   // dice params
   try{d.p.forEach(q=>{if(['run','learn','on'].includes(q.k))return;f.set(q.k,diceSpec(q,f.P[q.k],.8));});}catch(e){res.bad.push('fx set '+d.id+' '+e.message);}
   await sleep(30);const after=lvl(m.an);
   res.fx[d.id]=+mx.toFixed(3);if((!(mx>0.003)&&!INPUT.includes(d.id))||after<0)res.bad.push('fx '+d.id+' '+mx+' after '+after);
   m.chain.remove(0);m.panic();await sleep(20);}
 return res;}
"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get('CHROME') or None, args=['--autoplay-policy=no-user-gesture-required','--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream'])
        pg = await b.new_page(viewport={'width':1133,'height':744})
        errs=[]
        pg.on('pageerror', lambda e: errs.append('PAGEERR: '+str(e)))
        pg.on('console', lambda m: errs.append(m.text) if m.type=='error' and '404' not in m.text else None)
        await pg.route('**/*',lambda r:r.abort() if ('fonts.googleapis' in r.request.url or 'fonts.gstatic' in r.request.url) else r.continue_())  # 외부 글꼴 서버가 막혀도 검사가 멈추지 않게(글꼴 요청만 막음)
        await pg.goto(BASE+'/index.html'); await pg.mouse.click(1060,410); await pg.wait_for_function('()=>typeof App!=="undefined"&&App.started',timeout=60000); await pg.wait_for_timeout(500)
        r = await pg.evaluate(JS)
        print('models', len(r['models']), 'fx', len(r['fx']))
        print('BAD', json.dumps(r['bad'], indent=0))
        print('errors', errs[:15])
        await b.close()
asyncio.run(main())
