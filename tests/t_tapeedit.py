# 테이프 구간 편집(페이드, 게인, 노멀라이즈, 뒤집기, 시간 넣기/빼기, 되돌리기), 트랙 EQ와 센드, 컴프 사이드체인, 프로젝트 저장. 서버 8765 (BASE로 바꿀 수 있음)
import os,asyncio,json,sys
from playwright.async_api import async_playwright
BASE=os.environ.get('BASE','http://localhost:8765')
JS=r"""
async()=>{const sleep=ms=>new Promise(r=>setTimeout(r,ms));const out={},bad=[];const ok=(k,c,v)=>{out[k]=v;if(!c)bad.push(k+' '+JSON.stringify(v));};
 const A=App.rack;A.forEach(m=>{m.seqOn=false;m.panic();});SONG.on=false;if(typeof CFG!=='undefined')CFG.cin=0;T.arm.fill(0);routeRec();stop();await sleep(100);
 const PG=4096;
 // 페이지 목록으로 테이프를 새로 채운다. f(t,p) = [l,r] 또는 null
 const fill=(np,f)=>{const tr=[];for(let t=0;t<8;t++){const L=[];for(let pg=0;pg<np;pg++){const d=new Float32Array(2*PG);let any=0;for(let k=0;k<PG;k++){const v=f(t,pg*PG+k);if(v){d[2*k]=v[0];d[2*k+1]=v[1];any=1;}}if(any)L.push([pg,d]);}tr.push(L);}App.tape.port.postMessage({t:'set',tr});};
 const read=async()=>{const tr=await getTracks();return tr.map(L=>{const M=new Map(L);return(p,c)=>{const d=M.get(Math.floor(p/PG));return d?d[2*(p%PG)+(c|0)]:0;};});};
 const sel=(i,o)=>{T.loop.i=i;T.loop.o=o;T.loop.on=false;sendLoop();};
 const near=(a,b,e)=>Math.abs(a-b)<(e||1e-4);const r4=v=>+v.toFixed(4);
 // 1) 페이드·게인: 트랙 1은 L .5, R -.25 직류 10페이지
 fill(10,(t,p)=>t===0?[.5,-.25]:null);await sleep(150);T.track=0;TE.all=0;TE.sh=0;
 sel(4096,8192);tapeEdit('fin');await sleep(150);let R=await read();
 ok('fadeIn',near(R[0](4096),0)&&near(R[0](6144),.25,1e-3)&&near(R[0](8191),.5,1e-3)&&near(R[0](8192),.5)&&near(R[0](4095),.5)&&near(R[0](6144,1),-.125,1e-3),[R[0](4095),R[0](4096),R[0](6144),R[0](8191),R[0](6144,1)].map(r4));
 tapeOp('undo');await sleep(150);R=await read();ok('undoFade',near(R[0](4096),.5)&&near(R[0](6144),.5),[R[0](4096),R[0](6144)].map(r4));
 TE.sh=2;sel(10000,20000);tapeEdit('fout');await sleep(150);R=await read();TE.sh=0;
 ok('fadeOutS',near(R[0](9999),.5)&&near(R[0](15000),.25,2e-3)&&near(R[0](19999),0,1e-4)&&near(R[0](20000),.5),[R[0](9999),R[0](15000),R[0](19999),R[0](20000)].map(r4));
 TE.db=-6;sel(0,4096);tapeEdit('gain');await sleep(150);R=await read();const g6=.5*Math.pow(10,-6/20);
 ok('gain-6',near(R[0](100),g6,1e-5)&&near(R[0](100,1),-.25*Math.pow(10,-6/20),1e-5)&&near(R[0](4096),.5),[R[0](100),R[0](100,1),R[0](4096)].map(r4));
 // 2) 노멀라이즈: 트랙 2 피크 .2, 트랙 3 피크 .4. 한 트랙만, 그다음 모든 트랙(공통 게인)
 fill(4,(t,p)=>t===1?[.2*Math.sin(p/30),.1*Math.sin(p/30)]:t===2?[.4*Math.sin(p/50),0]:null);await sleep(150);
 const pk=(f,a,b)=>{let m=0;for(let p=a;p<b;p++)m=Math.max(m,Math.abs(f(p)),Math.abs(f(p,1)));return m;};
 T.track=1;TE.all=0;TE.nt=-.3;sel(0,16384);tapeEdit('norm');await sleep(150);R=await read();const tgt=Math.pow(10,-.3/20);
 ok('normOne',near(pk(R[1],0,16384),tgt,1e-3)&&near(pk(R[2],0,16384),.4,1e-3),[pk(R[1],0,16384),pk(R[2],0,16384)].map(r4));
 tapeOp('undo');await sleep(150);TE.all=1;tapeEdit('norm');await sleep(150);R=await read();TE.all=0;
 ok('normAll',near(pk(R[2],0,16384),tgt,1e-3)&&near(pk(R[1],0,16384),.2*tgt/.4,1e-3),[pk(R[1],0,16384),pk(R[2],0,16384)].map(r4));
 // 3) 뒤집기: 경사
 fill(2,(t,p)=>t===3&&p<8000?[p/8000,-p/8000]:null);await sleep(150);T.track=3;sel(0,8000);tapeEdit('rev');await sleep(150);R=await read();
 ok('reverse',near(R[3](0),7999/8000)&&near(R[3](7999),0)&&near(R[3](0,1),-7999/8000),[R[3](0),R[3](7999),R[3](0,1)].map(r4));
 // 4) 시간 넣기/빼기: 트랙 1·2에 임펄스(10000, 30000), 트랙 2는 마지막 페이지 너머로 밀리는지
 fill(12,(t,p)=>(t===0&&(p===10000||p===30000))?[1,.5]:(t===1&&p===12000)?[.7,.7]:null);await sleep(150);
 T.track=0;TE.all=0;sel(5000,7000);tapeEdit('ins');await sleep(200);R=await read();
 ok('insertOne',R[0](12000)===1&&R[0](10000)===0&&R[0](32000)===1&&R[0](12000,1)===.5&&near(R[1](12000),.7),[R[0](10000),R[0](12000),R[0](32000),R[1](12000)]);
 tapeEdit('del');await sleep(200);R=await read();ok('deleteOne',R[0](10000)===1&&R[0](12000)===0&&R[0](30000)===1,[R[0](10000),R[0](12000),R[0](30000)]);
 TE.all=1;sel(11000,11500);tapeEdit('del');await sleep(200);R=await read();ok('deleteAll',R[0](10000)===1&&R[0](29500)===1&&R[0](30000)===0&&near(R[1](11500),.7)&&R[1](12000)===0,[R[0](29500),R[1](11500)]);
 tapeOp('undo');await sleep(200);R=await read();ok('undoDelete',R[0](30000)===1&&near(R[1](12000),.7),[R[0](30000),R[1](12000)]);
 // 넣기로 테이프 끝을 넘으면 잘린다
 const big=T.len-3000;fill(0,()=>null);await sleep(100);{const pg=Math.floor(big/PG);const d=new Float32Array(2*PG);d[2*(big%PG)]=1;App.tape.port.postMessage({t:'set',tr:[[[pg,d]]]});}await sleep(150);
 TE.all=0;T.track=0;sel(1000,9000);tapeEdit('ins');await sleep(400);R=await read();const tr0=await getTracks();ok('insertPastEnd',tr0[0].length===0,tr0[0].length);TE.all=0;
 out.undoDepth=T.us.u;
 // 5) EQ: 트랙 4에 백색 잡음을 깔고 재생하며 스펙트럼 비교
 let seed=1;const rnd=()=>{seed=(seed*16807)%2147483647;return seed/2147483647*2-1;};fill(60,(t,p)=>t===3?(v=>[v,v])(rnd()*.3):null);await sleep(300);
 const an=X.createAnalyser();an.fftSize=4096;an.smoothingTimeConstant=0;App.tm[3].connect(an);const fb=new Float32Array(2048);
 const band=(a,b)=>{const hz=X.sampleRate/4096;let s=0,n=0;for(let k=Math.round(a/hz);k<=Math.round(b/hz);k++){s+=Math.pow(10,fb[k]/10);n++;}return 10*Math.log10(s/n);};
 const spec=async()=>{let lo=0,mi=0,hi=0;locate(0);await sleep(60);play();await sleep(300);for(let i=0;i<8;i++){await sleep(90);an.getFloatFrequencyData(fb);lo+=band(30,80);mi+=band(1800,2200);hi+=band(10000,15000);}stop();await sleep(100);return[lo/8,mi/8,hi/8];};
 const s0=await spec();tapeStrip(3,'lo',12);tapeStrip(3,'hi',-15);tapeStrip(3,'mid',9);tapeStrip(3,'mf',2000);await sleep(120);const s1=await spec();
 const dl=s1.map((v,i)=>+(v-s0[i]).toFixed(1));ok('eqDelta lo/mid/hi dB',dl[0]>8&&dl[1]>6&&dl[2]<-11,dl);
 // 내보내기 쪽 EQ(app.js bqRun)도 같은 방향인지: 고역 에너지(1차 차분) 비
 const hf=async()=>{const b=await exportWav();const v=new DataView(await b.arrayBuffer());let e=0,d=0,pv=0;for(let o=44;o<v.byteLength;o+=4){const x=v.getInt16(o,true)/32768;e+=x*x;d+=(x-pv)*(x-pv);pv=x;}return d/e;};
 const hEq=await hf();['lo','mid','hi'].forEach(k=>tapeStrip(3,k,0));await sleep(50);const hFlat=await hf();ok('exportEqHF',hEq<hFlat*.6,[+hEq.toFixed(3),+hFlat.toFixed(3)]);
 // 6) 센드: 트랙 4 → send a 입력
 const sa=X.createAnalyser();sa.fftSize=2048;App.sendA.in.connect(sa);const rms=a=>{const tb=new Float32Array(a.fftSize);a.getFloatTimeDomainData(tb);let s=0;for(const x of tb)s+=x*x;return Math.sqrt(s/tb.length);};
 const sendLvl=async()=>{locate(0);await sleep(60);play();await sleep(300);let m=0;for(let i=0;i<5;i++){await sleep(60);m+=rms(sa);}stop();await sleep(100);return m/5;};
 tapeStrip(3,'sa',0);const n0=await sendLvl();tapeStrip(3,'sa',.8);const n1=await sendLvl();ok('sendA',n0<1e-4&&n1>.05,[+n0.toFixed(5),+n1.toFixed(4)]);tapeStrip(3,'sa',0);
 // 7) 사이드체인: 슬롯 1 체인의 컴프, 소스는 슬롯 2. 슬롯 2가 울리면 슬롯 1 출력이 줄어야 함
 fill(0,()=>null);A[0].setModel('juno',true);A[1].setModel('mini',true);A[1].setStrip('mute',1);A[0].chain.load([]);
 const c=A[0].chain.add('comp',{model:0,th:-36,ratio:20,atk:1,rel:60,mk:0,mix:1,sc:2});const lv=async(src)=>{A[0].raw({k:'on',n:60,v:.5,at:0});if(src)A[1].raw({k:'on',n:36,v:1,at:0});await sleep(450);let m=0;for(let i=0;i<5;i++){await sleep(50);m+=rms(A[0].an);}A[0].raw({k:'off',n:60,at:0});A[1].raw({k:'off',n:36,at:0});await sleep(700);return m/5;};
 const q0=await lv(false),q1=await lv(true);ok('sidechain dB',20*Math.log10(q1/q0)<-10,[+q0.toFixed(4),+q1.toFixed(4),+(20*Math.log10(q1/q0)).toFixed(1)]);
 c.set('sc',0);await sleep(50);const q2=await lv(true),q3=await lv(false);/* 꺼져 있으면 소스와 상관없음(컴프가 자기 입력을 보며 흔들리는 정도만 남음) */ok('sidechain off',20*Math.log10(q2/q3)>-4,+(20*Math.log10(q2/q3)).toFixed(1));c.set('sc',2);
 // 테이프 트랙 소스
 fill(60,(t,p)=>t===4?(v=>[v,v])(rnd()*.5):null);await sleep(300);c.set('sc',13);await sleep(50);
 const tl=async(pl)=>{if(pl){locate(0);await sleep(60);play();}A[0].raw({k:'on',n:60,v:.5,at:0});await sleep(450);let m=0;for(let i=0;i<5;i++){await sleep(50);m+=rms(A[0].an);}A[0].raw({k:'off',n:60,at:0});if(pl)stop();await sleep(700);return m/5;};
 const u0=await tl(false),u1=await tl(true);ok('sidechain tape dB',20*Math.log10(u1/u0)<-10,+(20*Math.log10(u1/u0)).toFixed(1));
 // 8) 프로젝트 왕복: 트랙 EQ·센드·사이드체인 값
 c.set('sc',2);tapeStrip(5,'lo',4);tapeStrip(5,'mf',3000);tapeStrip(5,'sb',.6);const blob=await projectBlob();
 tapeStrip(5,'lo',0);tapeStrip(5,'mf',1000);tapeStrip(5,'sb',0);c.set('sc',0);await projectFromBlob(blob);await sleep(500);
 const c2=App.rack[0].chain.fx.find(f=>f.id==='comp');const t5=T.tr[5];
 ok('projStrip',t5.lo===4&&t5.mf===3000&&t5.sb===.6&&near(App.teq[5][0].gain.value,4,.05)&&near(App.tsb[5].gain.value,.6,.02),[t5.lo,t5.mf,t5.sb,r4(App.teq[5][0].gain.value),r4(App.tsb[5].gain.value)]);
 App.rack[1].setStrip('mute',1);const z0=await (async()=>{const m0=App.rack[0];m0.raw({k:'on',n:60,v:.5,at:0});await sleep(450);let m=0;for(let i=0;i<5;i++){await sleep(50);m+=rms(m0.an);}m0.raw({k:'off',n:60,at:0});await sleep(700);return m/5;})();
 const z1=await (async()=>{const m0=App.rack[0];m0.raw({k:'on',n:60,v:.5,at:0});App.rack[1].raw({k:'on',n:36,v:1,at:0});await sleep(450);let m=0;for(let i=0;i<5;i++){await sleep(50);m+=rms(m0.an);}m0.raw({k:'off',n:60,at:0});App.rack[1].raw({k:'off',n:36,at:0});await sleep(700);return m/5;})();
 ok('projSidechain',c2&&c2.P.sc===2&&20*Math.log10(z1/z0)<-10,[c2&&c2.P.sc,+(20*Math.log10(z1/z0)).toFixed(1)]);
 // 9) 편집 면과 믹서 RMS 미터가 그려지는지
 UI.perf='tedit';renderPerf();setMode('board');await sleep(300);ok('ui',!!document.getElementById('tec')&&UI._rm&&UI._rm.length===17,!!document.getElementById('tec'));
 out.bad=bad;return out;}
"""
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=os.environ.get('CHROME') or None,args=['--autoplay-policy=no-user-gesture-required'])
        pg=await b.new_page(viewport={'width':1133,'height':744});errs=[]
        pg.on('pageerror',lambda e:errs.append('PAGEERR: '+str(e)))
        pg.on('console',lambda m:errs.append(m.text) if m.type=='error' and '404' not in m.text and 'ERR_FAILED' not in m.text else None)
        await pg.route('**/*',lambda r:r.abort() if ('fonts.googleapis' in r.request.url or 'fonts.gstatic' in r.request.url) else r.continue_())
        await pg.goto(BASE+'/index.html'+os.environ.get('QS',''));await pg.mouse.click(1060,410);await pg.wait_for_function('()=>typeof App!=="undefined"&&App.started',timeout=60000);await pg.wait_for_timeout(500)
        r=await pg.evaluate(JS);print(json.dumps(r,indent=0));print('errors',errs[:10]);await b.close()
        print('PASS' if not r['bad'] and not errs else 'FAIL');sys.exit(0 if not r['bad'] and not errs else 1)
asyncio.run(main())
