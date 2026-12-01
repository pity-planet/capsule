# 테이프 녹음 검사: 스테레오 보존, 녹음 전후 레벨, 트랙별 동시 녹음, 바운스(되먹임 고리) 무음 여부. 서버 8765
import os,asyncio,json
from playwright.async_api import async_playwright
BASE=os.environ.get('BASE','http://localhost:'+os.environ.get('PORT','8765'))
JS=r"""
async()=>{const sleep=ms=>new Promise(r=>setTimeout(r,ms));const out={};
 const rms=(an)=>{const b=new Float32Array(an.fftSize);an.getFloatTimeDomainData(b);let s=0;for(const x of b)s+=x*x;return Math.sqrt(s/b.length);};
 const A=App.rack;A.forEach(m=>{m.seqOn=false;m.panic();});SONG.on=false;if(typeof CFG!=='undefined')CFG.cin=0;/* 프리카운트는 t_setup.py에서 따로 */
 // 슬롯 5(juno, 코러스로 좌우가 다름)와 슬롯 3을 각각 트랙 5, 3에 동시에 녹음
 A[4].setModel('juno',true);A[2].setModel('mini',true);
 const mOut=X.createAnalyser();mOut.fftSize=2048;A[4].out.connect(mOut);
 T.rmode=0;T.arm.fill(0);T.arm[4]=1;T.arm[2]=1;T.src[4]=4;T.src[2]=2;routeRec();locate(0);await sleep(100);
 play();await sleep(150);[48,55,60,64].forEach(n=>A[4].raw({k:'on',n,v:.8,at:0}));A[2].raw({k:'on',n:36,v:.8,at:0});
 let live=0,k=0;for(let i=0;i<12;i++){await sleep(80);if(i>3){live+=rms(mOut);k++;}}live/=k;
 [48,55,60,64].forEach(n=>A[4].raw({k:'off',n,at:0}));A[2].raw({k:'off',n:36,at:0});await sleep(400);stop();await sleep(200);
 T.arm.fill(0);routeRec();A.forEach(m=>m.panic());await sleep(600);
 const tr=await getTracks();const pg=tr[4];out.pages5=pg.length;out.pages3=tr[2].length;out.pages1=tr[0].length;out.stereoPage=pg.length?pg[0][1].length:0;
 let dLR=0,mx=0;pg.forEach(([i,d])=>{for(let j=0;j<d.length;j+=2){dLR=Math.max(dLR,Math.abs(d[j]-d[j+1]));mx=Math.max(mx,Math.abs(d[j]));}});out.lrDiff=+dLR.toFixed(4);out.peak=+mx.toFixed(3);
 // 재생해서 트랙 5 출력 레벨을 녹음 때 머신 출력 레벨과 비교(머신은 소리 내지 않음)
 locate(0);await sleep(100);A.forEach(m=>{try{m.mute.gain.value=0;}catch(e){}});play();await sleep(150);
 const tOut=X.createAnalyser();tOut.fftSize=2048;App.tm[4].connect(tOut);let pb=0;k=0;for(let i=0;i<12;i++){await sleep(80);if(i>3){pb+=rms(tOut);k++;}}pb/=k;stop();
 A.forEach(m=>{try{m.mute.gain.value=1;}catch(e){}});
 out.liveRms=+live.toFixed(4);out.playRms=+pb.toFixed(4);out.dB=+(20*Math.log10(pb/live)).toFixed(2);
 // 바운스: 트랙 8에 녹음하는 동안 마스터가 살아 있어야 함
 T.arm.fill(0);T.arm[7]=1;T.src[7]=10;routeRec();locate(0);await sleep(100);play();await sleep(150);A[4].raw({k:'on',n:60,v:.8,at:0});
 let mst=0;for(let i=0;i<8;i++){await sleep(80);mst=Math.max(mst,rms(App.mAn));}A[4].raw({k:'off',n:60,at:0});await sleep(300);stop();await sleep(200);T.arm.fill(0);routeRec();
 const tr2=await getTracks();out.bouncePages=tr2[7].length;out.masterDuringBounce=+mst.toFixed(4);
 // vintage(wow)와 1.5배속에서도 빈틈 없이 녹음되는지: 기록된 구간 안에 정확히 0인 표본 개수
 const gapTest=async(style,spd,tk)=>{setStyle(style);setSpeed(spd);T.arm.fill(0);T.arm[tk]=1;T.src[tk]=4;T.rmode=0;routeRec();locate(0);await sleep(150);play();await sleep(120);A[4].raw({k:'on',n:57,v:.8,at:0});await sleep(900);A[4].raw({k:'off',n:57,at:0});await sleep(100);stop();await sleep(250);T.arm.fill(0);routeRec();A[4].panic();
  const tr=await getTracks();const pg=tr[tk].sort((a,b)=>a[0]-b[0]);if(!pg.length)return 'none';let first=-1,last=-1,z=0,n=0;const all=[];pg.forEach(([i,d])=>{for(let j=0;j<d.length;j+=2)all.push(d[j]);});all.forEach((x,i)=>{if(x!==0){if(first<0)first=i;last=i;}});for(let i=first;i<=last;i++){n++;if(all[i]===0)z++;}return z+'/'+n;};
 out.gapVintage=await gapTest(1,1,5);out.gapSpd15=await gapTest(0,1.5,6);setSpeed(1);setStyle(0);
 // 예전 프로젝트의 모노 페이지를 불러오면 양쪽 채널로 바뀌는지
 App.tape.port.postMessage({t:'set',tr:[[[0,new Float32Array(4096).fill(.5)]]]});await sleep(150);const tr3=await getTracks();out.monoLoad=tr3[0][0][1].length+' '+tr3[0][0][1][0]+' '+tr3[0][0][1][1];
 return out;}
"""
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=os.environ.get('CHROME') or None,args=['--autoplay-policy=no-user-gesture-required','--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream'])
        pg=await b.new_page(viewport={'width':1133,'height':744});errs=[]
        pg.on('pageerror',lambda e:errs.append('PAGEERR: '+str(e)))
        pg.on('console',lambda m:errs.append(m.text) if m.type=='error' and '404' not in m.text else None)
        await pg.route('**/*',lambda r:r.abort() if ('fonts.googleapis' in r.request.url or 'fonts.gstatic' in r.request.url) else r.continue_())
        await pg.goto(BASE+'/index.html'+os.environ.get('QS',''));await pg.mouse.click(1060,410);await pg.wait_for_function('()=>typeof App!=="undefined"&&App.started',timeout=60000);await pg.wait_for_timeout(500)
        r=await pg.evaluate(JS);print(json.dumps(r,indent=0));print('errors',errs[:10]);await b.close()
asyncio.run(main())
