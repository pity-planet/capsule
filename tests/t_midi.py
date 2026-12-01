# MIDI 입력(서스테인, CC 러닝, 프로그램 체인지, multi 채널)과 노브 움직임 녹음. 서버 8765
import os,asyncio,json
from playwright.async_api import async_playwright
BASE=os.environ.get('BASE','http://localhost:'+os.environ.get('PORT','8765'))
JS=r"""
async()=>{const sleep=ms=>new Promise(r=>setTimeout(r,ms));const out={};CFG.cin=0;const I={id:'t'};const A=App.rack;
 const ons=[];const spy=m=>{const o=m.live.bind(m);m.live=(n,v,on)=>{ons.push((on?'+':'-')+n+'@'+m.slot);return o(n,v,on);};};A.forEach(spy);
 CFG.midiCh=0;App.sel=1;midiIn2(I,0xb0,64,127);midiIn2(I,0x90,60,100);midiIn2(I,0x80,60,0);out.heldWhileSus=ons.join(' ');midiIn2(I,0xb0,64,0);out.afterRelease=ons.join(' ');
 ons.length=0;CFG.midiCh=17;midiIn2(I,0x93,64,100);midiIn2(I,0x83,64,0);out.multi=ons.join(' ');CFG.midiCh=0;
 // CC 러닝: 노브 2를 건드린 뒤 CC 21
 setMode('rack');UI.page.rack=0;turn(1,0);CFG.learn=1;midiIn2(I,0xb0,21,0);const q=curItems()[1];midiIn2(I,0xb0,21,127);const v1=q.v();midiIn2(I,0xb0,21,0);const v0=q.v();out.learn={map:CFG.ccmap[21],min:+v0.toFixed?.(3)??v0,max:+v1.toFixed?.(3)??v1,spec:[q.s.mn,q.s.mx]};
 // 프로그램 체인지
 midiIn2(I,0xc1,2,0);out.preset=A[1].preset;
 // 노브 움직임 녹음
 const m=A[1];m.pats[m.cur]=newPat(16);m.seqType=0;m.precord=true;setSeq(m,true);play();await sleep(300);
 for(let i=0;i<20;i++){turn(0,6);await sleep(40);}await sleep(100);stop();m.precord=false;
 out.locks=m.pats[m.cur].st.slice(0,16).filter(s=>s.pl).length;
 return out;}
"""
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
        pg=await b.new_page(viewport={'width':1133,'height':744});errs=[]
        pg.on('pageerror',lambda e:errs.append('PAGEERR: '+str(e)))
        await pg.route('**/*',lambda r:r.abort() if 'fonts.g' in r.request.url else r.continue_())
        await pg.goto(BASE+'/index.html');await pg.mouse.click(1060,410);await pg.wait_for_function('()=>typeof App!=="undefined"&&App.started',timeout=60000);await pg.wait_for_timeout(500)
        r=await pg.evaluate(JS);print(json.dumps(r,indent=0));print('errors',errs[:10]);await b.close()
asyncio.run(main())
