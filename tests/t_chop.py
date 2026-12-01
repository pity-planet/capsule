# 샘플러 작업 검사: 어택 자르기, 균등 자르기, 패드 재생, 조각 → 패턴, 편집과 되돌리기, 액정 표식 끌기,
# 마스터·슬롯·테이프 리샘플, 프로젝트 파일 왕복. 서버 BASE(기본 http://localhost:8765, PORT 환경 변수로 포트만 바꿀 수 있음)
import os,asyncio,json,sys
from playwright.async_api import async_playwright
BASE=os.environ.get('BASE','http://localhost:'+os.environ.get('PORT','8765'))
OUT=os.path.join(os.path.dirname(__file__),'out');os.makedirs(OUT,exist_ok=True)
JS=r"""
async()=>{const sleep=ms=>new Promise(r=>setTimeout(r,ms));const out={bad:[]};if(typeof CFG!=='undefined')CFG.cin=0;const A=App.rack;const sr=X.sampleRate;
 const peakOf=d=>{let p=0;for(let i=0;i<d.length;i++)p=Math.max(p,Math.abs(d[i]));return p;};
 const lvl=async(an,ms)=>{const b=new Float32Array(an.fftSize);let m=0;for(let t=0;t<ms;t+=40){an.getFloatTimeDomainData(b);for(const x of b)m=Math.max(m,Math.abs(x));await sleep(40);}return m;};
 // 1) 어택이 뚜렷한 합성 샘플(2초): 잡음 + 낮은 사인, 세기와 간격이 제각각, 바닥 잡음 -60dB
 const HT=[.05,.30,.52,.80,1.01,1.27,1.50,1.77],AMP=[1,.45,.8,.3,.9,.5,.7,.35];const L=Math.round(sr*2),d=new Float32Array(L);let s=12345;const rn=()=>{s=(s*1103515245+12345)&0x7fffffff;return s/0x3fffffff-1;};
 for(let i=0;i<L;i++)d[i]=rn()*1e-3;HT.forEach((t,k)=>{const o=Math.round(t*sr);for(let i=0;o+i<L&&i<sr*.25;i++){const tt=i/sr;d[o+i]+=AMP[k]*(Math.min(1,i/48)*(rn()*.7*Math.exp(-tt/.035)+.6*Math.sin(2*Math.PI*(120+k*20)*tt)*Math.exp(-tt/.07)));}});
 const m=A[5];m.chain.load([]);m.setModel('dsampler',true);App.sel=5;App.selPad=0;const R=m.reg.slice();R[0]={d,sr,root:36,lo:36,hi:36,fix:true,ls:-1,le:-1};m.setRegions(R);await sleep(50);
 CH.sens=.5;chopDo(m,'tr');const P=m.chop.pts;out.onsetN=P.length;out.onsetMs=P.map((p,i)=>+((p/sr-HT[i])*1000).toFixed(1));
 if(P.length!==HT.length)out.bad.push('onset count '+P.length);else P.forEach((p,i)=>{const e=p/sr-HT[i];if(e>.004||e<-.012)out.bad.push('onset '+i+' off '+(e*1000).toFixed(1)+'ms');});
 out.regs=m.reg.slice(0,P.length).every((r,i)=>r&&r.d.length===((i+1<P.length?P[i+1]:L)-P[i]));if(!out.regs)out.bad.push('slice regions');
 // 감도: 낮추면 약한 어택(0.3, 0.35)을 놓칠 수 있지만 늘지는 않아야 함
 out.sensLo=onsets(d,sr,.2).length;out.sensHi=onsets(d,sr,.8).length;if(out.sensLo>out.sensHi)out.bad.push('sens order');
 // 2) 패드 재생: 조각 4(0.80초, 가장 약한 어택)
 const n3=gmNote(m,3);m.raw({k:'on',n:n3,v:.9,at:0});const pk3=await lvl(m.an,300);m.raw({k:'off',n:n3,at:0});out.padPeak=+pk3.toFixed(3);if(!(pk3>.01))out.bad.push('pad play silent '+pk3);
 await sleep(300);const pkS=await lvl(m.an,120);out.afterPeak=+pkS.toFixed(4);
 // 3) 조각 → 패턴(2초 → 1마디 120bpm)
 App.bpm=97;bpmChanged();chopPattern(m);const pat=m.pats[m.cur];const st=[];for(let i=0;i<pat.len;i++)if(pat.st[i].n.length)st.push(i);out.pattern={bpm:App.bpm,len:pat.len,steps:st.join(',')};
 const want=HT.map(t=>Math.round(t/(60/120/4))).join(',');if(App.bpm!==120||pat.len!==16||st.join(',')!==want)out.bad.push('pattern '+st.join(',')+' want '+want);
 setSeq(m,false);
 // 4) 균등 8조각
 CH.div=8;chopDo(m,'eq');out.eq=m.chop.pts.join(',');if(m.chop.pts.join(',')!==[...Array(8)].map((_,i)=>Math.round(i*L/8)).join(','))out.bad.push('equal pts');
 if(m.reg[8]&&m.reg[8].sl)out.bad.push('pad 9 still sliced');
 // 5) 액정 표식 끌기(실제 포인터): 표식 3을 오른쪽으로
 UI.mode='rack';UI.perf='smp';renderPerf();await sleep(250);
 const mk=UI.hits.filter(q=>q.drag);out.markers=mk.length;
 const cv=document.getElementById('cv'),rc=cv.getBoundingClientRect();const toC=(x,y)=>[rc.left+x/cv.width*rc.width,rc.top+y/cv.height*rc.height];const h2=mk[2];
 out.drag=h2?{from:toC(h2.x+h2.w/2,h2.y+h2.h/2),dx:rc.width*.04,p0:m.chop.pts[2]}:null;
 out.btns=document.querySelectorAll('#surf [data-chb]').length;if(out.btns!==12)out.bad.push('buttons '+out.btns);
 return out;}
"""
JS2=r"""
async(o)=>{const sleep=ms=>new Promise(r=>setTimeout(r,ms));const out={bad:[]};const A=App.rack;const sr=X.sampleRate;const m=A[5];
 const peakOf=d=>{let p=0;for(let i=0;i<d.length;i++)p=Math.max(p,Math.abs(d[i]));return p;};
 out.dragMode=m.chop.mode;out.dragP=m.chop.pts[2]-o.p0;if(m.chop.mode!=='man'||!(m.chop.pts[2]>o.p0))out.bad.push('lcd drag '+m.chop.mode+' '+out.dragP);
 if(m.reg[2].d.length!==m.chop.pts[3]-m.chop.pts[2])out.bad.push('drag regions');
 // 6) 편집: normalize, 되돌리기, 다시, reverse, trim(앞뒤 무음)
 const src0=m.chop.src;smpEdit(m,'norm');out.norm=+peakOf(m.chop.src).toFixed(3);if(Math.abs(out.norm-.98)>.001)out.bad.push('normalize');
 smpUndo();if(m.chop.src!==src0)out.bad.push('undo');smpUndo();if(Math.abs(peakOf(m.chop.src)-.98)>.001)out.bad.push('redo');smpUndo();
 const pts0=m.chop.pts.slice(),L=src0.length;smpEdit(m,'rev');out.revPts=m.chop.pts.length===pts0.length&&m.chop.src[0]===src0[L-1];if(!out.revPts)out.bad.push('reverse');smpUndo();
 smpEdit(m,'fout');if(!(Math.abs(m.chop.src[L-10])<Math.abs(src0[L-10])+1e-9))out.bad.push('fade out');smpUndo();
 chopUndo(m);out.unchop=!m.chop&&m.reg[0].d.length===L;if(!out.unchop)out.bad.push('unchop');
 const z=new Float32Array(sr);const t0=m.reg[0].d;z.set(t0.subarray(Math.round(.05*sr),Math.round(.05*sr)+sr/2),sr/4);const R=m.reg.slice();R[0]=Object.assign({},R[0],{d:z});m.setRegions(R);
 smpEdit(m,'trim');out.trim=m.reg[0].d.length;if(!(m.reg[0].d.length<sr*.8&&m.reg[0].d.length>sr*.4))out.bad.push('trim '+m.reg[0].d.length);smpUndo();
 // 7) 리샘플: 마스터 1마디를 slot 7(ssampler)로. slot 1의 데모 비트를 돌림
 A[0].pats[0]=demoBeat();A[0].cur=0;A[0].seqType=0;A[0].seqOn=true;const tg=A[6];tg.chain.load([]);tg.setModel('ssampler',true);App.sel=6;App.bpm=120;bpmChanged();
 CH.src=-1;CH.bars=1;let ok=null;resample(v=>ok=v);for(let i=0;i<80&&ok===null;i++)await sleep(100);
 const r=tg.reg&&tg.reg[0];out.master={ok,len:r?r.d.length:0,bar:Math.round(barLen()),peak:r?+peakOf(r.d).toFixed(3):0,running:isRunning()};
 if(!ok||!r||Math.abs(r.d.length-barLen())>1||!(peakOf(r.d)>.01))out.bad.push('master resample '+JSON.stringify(out.master));if(isRunning())out.bad.push('transport left running');
 // 리샘플한 소리를 건반으로
 tg.raw({k:'on',n:60,v:.9,at:0});let mx=0;const b=new Float32Array(1024);for(let i=0;i<8;i++){await sleep(40);tg.an.getFloatTimeDomainData(b);for(const x of b)mx=Math.max(mx,Math.abs(x));}tg.raw({k:'off',n:60,at:0});out.resPlay=+mx.toFixed(3);if(!(mx>.005))out.bad.push('resampled play');
 // 슬롯 하나(slot 1)만 2마디, drum sampler 패드 6으로
 App.sel=5;App.selPad=5;CH.src=0;CH.bars=2;ok=null;resample(v=>ok=v);for(let i=0;i<120&&ok===null;i++)await sleep(100);const r2=m.reg[5];
 out.slot={ok,len:r2?r2.d.length:0,peak:r2?+peakOf(r2.d).toFixed(3):0};if(!ok||Math.abs(r2.d.length-2*barLen())>1||!(peakOf(r2.d)>.01))out.bad.push('slot resample');
 // 8) 테이프 믹스: slot 1을 트랙 1에 1마디 녹음한 뒤 그 마디를 샘플로
 A[0].seqOn=false;T.loop.on=false;T.loop.i=0;T.loop.o=0;sendLoop&&sendLoop();T.arm.fill(0);T.arm[0]=1;T.src[0]=0;routeRec();locate(0);await sleep(100);A[0].seqOn=true;play();await sleep(2400);stop();await sleep(200);T.arm.fill(0);routeRec();A[0].seqOn=false;locate(0);
 App.selPad=7;CH.src=8;CH.bars=1;ok=null;resample(v=>ok=v);for(let i=0;i<40&&ok===null;i++)await sleep(100);const r3=m.reg[7];out.tape={ok,len:r3?r3.d.length:0,peak:r3?+peakOf(r3.d).toFixed(3):0};
 if(!ok||!(peakOf(r3.d)>.01))out.bad.push('tape resample');
 // 9) 프로젝트 파일 왕복: 조각 정보가 남는지
 App.selPad=0;CH.div=4;chopDo(m,'eq');const pts=m.chop.pts.join(',');const blob=await projectBlob();await projectFromBlob(blob);await sleep(300);const m2=App.rack[5];
 out.saved={pts:m2.chop&&m2.chop.pts.join(','),reg:m2.reg[2]&&m2.reg[2].d.length};if(!m2.chop||m2.chop.pts.join(',')!==pts||m2.reg[2].d.length!==m2.chop.pts[3]-m2.chop.pts[2])out.bad.push('project roundtrip');
 // synth sampler도 자르면 패드(드럼)로
 const s1=App.rack[6];CH.div=4;App.sel=6;chopDo(s1,'eq');out.synthDrum=isDrum(s1)&&s1.reg.length===4&&s1.p.lm===0;if(!out.synthDrum)out.bad.push('synth chop');
 s1.raw({k:'on',n:gmNote(s1,1),v:.9,at:0});mx=0;for(let i=0;i<6;i++){await sleep(40);s1.an.getFloatTimeDomainData(b);for(const x of b)mx=Math.max(mx,Math.abs(x));}s1.raw({k:'off',n:gmNote(s1,1),at:0});out.synthPad=+mx.toFixed(3);if(!(mx>.005))out.bad.push('synth pad');
 return out;}
"""
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=os.environ.get('CHROME') or None,args=['--autoplay-policy=no-user-gesture-required'])
        pg=await b.new_page(viewport={'width':1133,'height':744});errs=[]
        pg.on('pageerror',lambda e:errs.append('PAGEERR: '+str(e)))
        pg.on('console',lambda m:errs.append(m.text) if m.type=='error' and '404' not in m.text and 'ERR_FAILED' not in m.text else None)
        await pg.route('**/*',lambda r:r.abort() if ('fonts.googleapis' in r.request.url or 'fonts.gstatic' in r.request.url) else r.continue_())
        await pg.goto(BASE+'/index.html');await pg.mouse.click(1060,410);await pg.wait_for_function('()=>typeof App!=="undefined"&&App.started',timeout=60000);await pg.wait_for_function('()=>!UI.boot',timeout=10000);await pg.wait_for_timeout(300)
        r=await pg.evaluate(JS);print(json.dumps(r));bad=list(r['bad'])
        d=r.get('drag')
        if d:
            x,y=d['from'];await pg.mouse.move(x,y);await pg.mouse.down();
            for k in range(1,6):await pg.mouse.move(x+d['dx']*k/5,y)
            await pg.mouse.up();await pg.wait_for_timeout(150)
        await pg.screenshot(path=os.path.join(OUT,'chop.png'))
        r2=await pg.evaluate(JS2,{'p0':d['p0'] if d else 0});print(json.dumps(r2));bad+=r2['bad']
        print('errors',errs[:10]);print('FAIL' if bad or errs else 'OK',bad)
        await b.close();sys.exit(1 if bad or errs else 0)
asyncio.run(main())
