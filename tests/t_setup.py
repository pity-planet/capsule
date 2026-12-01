# 설정 화면, BPM, 탭 템포, 프리카운트, 박자 동기 LFO 검사. 서버 8765
import os,asyncio,json
from playwright.async_api import async_playwright
BASE=os.environ.get('BASE','http://localhost:'+os.environ.get('PORT','8765'))
JS=r"""
async()=>{const sleep=ms=>new Promise(r=>setTimeout(r,ms));const out={};
 const A=App.rack;A.forEach(m=>{m.seqOn=false;m.panic();});
 // 설정 화면 열기와 페이지
 openSetup();await sleep(200);out.mode=UI.mode;out.pages=getPages().map(p=>p.n).join(',');out.soft=softDefs().map(d=>d[0]).join(',');
 // bpm
 setBpm(100);out.bpm=App.bpm;setupSoft('sp1');out.bpmPlus=App.bpm;setupSoft('sdbl');out.bpmDbl=App.bpm;setBpm(120);
 // 탭 템포 0.5초 간격 4번 = 120
 setBpm(90);for(let i=0;i<4;i++){tapTempo();await sleep(500);}out.tap=App.bpm;setBpm(120);
 // 프리카운트: 트랙 1 녹음 대기, 1마디
 CFG.cin=1;CFG.cinWhen=0;T.arm.fill(0);T.arm[0]=1;routeRec();locate(0);await sleep(100);const t0=X.currentTime;play();
 out.cinLead=+(T.startAt-t0).toFixed(3);out.cinClicks=(T.cinN||[]).length;await sleep(1000);out.posDuringCin=tapePos();
 await sleep(1700);out.posAfter=+(tapePos()/X.sampleRate).toFixed(2);stop();T.arm.fill(0);routeRec();
 // 프리카운트 도중 정지: 위치 그대로
 T.arm[0]=1;routeRec();locate(0);await sleep(100);play();await sleep(500);stop();out.stopInCin=T.stopPos;out.cinCleared=T.cinN===null;T.arm.fill(0);routeRec();
 // 박자 동기 트레몰로: 1/2 음표(박 2개)가 한 주기. 120bpm이면 1초, 60bpm이면 2초
 const m=A[2];m.setModel('dsynth',true);m.mods[0]={type:2,k:'vol',d:.9,rate:1,div:2,sh:0};m.sendMods();
 const an=X.createAnalyser();an.fftSize=1024;m.out.connect(an);const b=new Float32Array(1024);
 const period=async()=>{m.raw({k:'on',n:57,v:.8,at:0});await sleep(300);const env=[];const T0=performance.now();while(performance.now()-T0<4200){an.getFloatTimeDomainData(b);let s=0;for(const x of b)s+=x*x;env.push([performance.now()-T0,Math.sqrt(s/b.length)]);await sleep(15);}m.raw({k:'off',n:57,at:0});
  // 자기상관으로 주기(0.3~2.5초)
  const dt=(env[env.length-1][0]-env[0][0])/(env.length-1);const v=env.map(e=>e[1]);const mu=v.reduce((a,b)=>a+b)/v.length;const z=v.map(x=>x-mu);let best=0,bl=0;
  const ac=[];for(let l=Math.round(300/dt);l<Math.min(v.length-5,Math.round(2500/dt));l++){let s=0,n=0;for(let i=0;i+l<z.length;i++){s+=z[i]*z[i+l];n++;}ac.push([l,s/n]);if(s/n>best)best=s/n;}
  /* 배수 주기에 속지 않게 최댓값의 80%를 넘는 첫 봉우리 */for(let i=1;i<ac.length-1;i++){if(ac[i][1]>=best*.8&&ac[i][1]>=ac[i-1][1]&&ac[i][1]>=ac[i+1][1]){bl=ac[i][0];break;}}
  return +(bl*dt/1000).toFixed(2);};
 out.trem120=await period();setBpm(60);await sleep(100);out.trem60=await period();setBpm(120);
 // mod rate 노브 표시
 const q=m.mods[0];out.rateLabel=modRateIt(m,q).f();modRateSet(q,MDIV.length+10);out.rateFree=modRateIt(m,q).f();
 closeSetup();out.back=UI.mode;
 return out;}
"""
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=os.environ.get('CHROME') or None,args=['--autoplay-policy=no-user-gesture-required','--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream'])
        pg=await b.new_page(viewport={'width':1133,'height':744});errs=[]
        pg.on('pageerror',lambda e:errs.append('PAGEERR: '+str(e)))
        pg.on('console',lambda m:errs.append(m.text) if m.type=='error' and '404' not in m.text else None)
        await pg.route('**/*',lambda r:r.abort() if ('fonts.googleapis' in r.request.url or 'fonts.gstatic' in r.request.url) else r.continue_())
        await pg.goto(BASE+'/index.html');await pg.mouse.click(1060,410);await pg.wait_for_function('()=>typeof App!=="undefined"&&App.started',timeout=60000);await pg.wait_for_timeout(2500)
        r=await pg.evaluate(JS);print(json.dumps(r,indent=0,ensure_ascii=False));print('errors',errs[:10]);await b.close()
asyncio.run(main())
