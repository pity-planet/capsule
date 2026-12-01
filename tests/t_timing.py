# 박자표, 템포 맵, 곡 모드(64마디 넘김, 끝점, 체인), MIDI 노트 출력, 클럭 출력·입력 검사
# 서버 주소는 BASE(기본 http://localhost:8765) 또는 PORT 환경 변수
# 스케줄러는 schedSpan을 가짜 시각으로 직접 불러 칸 시각을 기록한다(실제 시계를 기다리지 않음). 곡 끝점만 실제 재생으로 본다
import os, asyncio, json, sys
from playwright.async_api import async_playwright
BASE=os.environ.get('BASE','http://localhost:'+os.environ.get('PORT','8765'))
JS=r"""
async()=>{const R={};const sleep=ms=>new Promise(r=>setTimeout(r,ms));
 stop();SONG.on=false;App.rack.forEach(m=>{if(m){m.seqOn=false;}});App.swing=0;T.metro=false;CFG.mRec=0;CFG.clk=0;CFG.clkIn=0;
 const keep={bpm:App.bpm,ts:App.ts,tm:App.tmap,tb:App.tb};
 /* 가짜 시각 t0부터 secs초 동안 스케줄러(free 시계)를 돌린다 */
 const runSched=(t0,secs)=>{T.clock='free';T.aPos=0;T.aTime=t0;T.sUp=t0-1e-4;let t=T.sUp;while(t<t0+secs-1e-9){const e=Math.min(t0+secs,t+.5);schedSpan(t,e);t=e;}};
 const T0=X.currentTime+1000;
 // 1 3/4: 한 마디 12칸, 박마다 클릭, 마디 첫 박 강세
 App.bpm=120;App.tmap=[];App.ts=[3,4];T.metro=true;const ck=[];const c0=click;click=(t,a)=>{ck.push([+(t-T0).toFixed(4),a]);};
 runSched(T0,2.9);click=c0;T.metro=false;
 R.m34={spb:spb(),clicks:ck.length,acc:ck.filter(c=>c[1]).map(c=>c[0]),beat:ck[1]&&ck[1][0]};
 App.ts=[6,8];R.m68={spb:spb(),beat:bstep()};App.ts=[7,8];R.m78={spb:spb(),beat:bstep()};App.ts=[12,8];R.m128=spb();App.ts=[5,4];R.m54=spb();
 App.ts=[3,4];const m=App.rack[2];App.sel=2;m.setModel('dsynth',true);m.seqType=0;m.cur=0;R.defLen=newPat().len;
 // 2 템포 맵: 120에서 3마디부터 60. 램프: 2마디 120 → 3마디 60 고르게
 App.ts=[4,4];App.bpm=120;App.tb=120;App.tmap=[{bar:3,bpm:60}];const fl=[];const F0=fireStep;fireStep=(g,t)=>{fl.push([g,+(t-T0).toFixed(4)]);};
 runSched(T0,9);const at=g=>{const e=fl.find(x=>x[0]===g);return e?e[1]:null;};R.tmJump={g16:at(16),g32:at(32),g33:at(33),g48:at(48)};
 App.tmap=[{bar:2,bpm:120},{bar:3,bpm:60,r:1}];fl.length=0;runSched(T0,6);R.tmRamp={g16:at(16),g32:at(32),g33:at(33)};
 R.tmRound=[0,7.5,31.2,40].map(x=>+stepOfPos(posOfStep(x)).toFixed(6));R.tmBar=barOfPos(posOfStep(32));
 fireStep=F0;
 // tmFollow: 3마디 칸에서 App.bpm이 60으로
 App.tmap=[{bar:3,bpm:60}];tmFollow(32,X.currentTime);R.follow=App.bpm;tmFollow(0,X.currentTime);R.follow0=App.bpm;
 App.tmap=[];App.bpm=120;
 // 3 곡 모드: 100마디째(0부터 99) 패턴 2, 3/4에서 2마디째
 const log=[];const op=m.play.bind(m);m.play=(n,v,t,d,o)=>{log.push({n,t});};
 const run=(g0,G,dur)=>{log.length=0;m._lg=null;for(let g=g0;g<g0+G;g++)stepMachine(m,g,10+g*dur,dur);return log.map(e=>e.n);};
 m.sq.chain=[];m.pats[0]=newPat(16);m.pats[0].st[0].n=[60];m.pats[1]=newPat(16);m.pats[1].st[0].n=[67];m.pats[1].st[8].n=[69];
 SONG.cells=[...Array(8)].map(()=>Array(64).fill(-1));SONG.len=16;SONG.end=0;SONG.on=true;
 songSet(2,99,1);R.song100={len:SONG.len,cells:SONG.cells[2].length,notes:run(99*16,16,.1),before:run(98*16,16,.1)};
 App.ts=[3,4];SONG.cells[2].fill(-1);m.pats[1]=newPat(12);m.pats[1].st[0].n=[67];songSet(2,1,1);R.song34=run(0,36,.1).length+' @'+log.map(e=>Math.round((e.t-10)/.1));App.ts=[4,4];
 // 4 체인 칸(8): 패턴 1 → 2 반복. 이어진 체인 칸은 이어서, 끊기고 다시 시작하면 처음부터
 SONG.cells[2].fill(-1);SONG.len=8;m.pats[0]=newPat(16);m.pats[0].st[0].n=[60];m.pats[1]=newPat(16);m.pats[1].st[0].n=[72];m.sq.chain=[0,1];
 [0,1,2].forEach(b=>songSet(2,b,SCH));songSet(2,3,0);songSet(2,4,SCH);R.chain=run(0,80,.1);
 // 여러 마디짜리 패턴: 32칸 패턴을 두 칸에 걸쳐 두면 뒤 절반도 나온다(예전에는 마디마다 처음부터)
 m.sq.chain=[];SONG.cells[2].fill(-1);m.pats[3]=newPat(32);m.pats[3].st[0].n=[50];m.pats[3].st[16].n=[52];songSet(2,0,3);songSet(2,1,3);R.long=run(0,32,.1);
 m.play=op;SONG.on=false;
 // 5 MIDI 노트 출력과 클럭 출력(가짜 MIDIOutput)
 const sent=[];const mo={id:'mo1',name:'mock out',send:(d,ts)=>sent.push([...d])};const accKeep=App.midiIn;App.midiIn={inputs:new Map(),outputs:new Map([['mo1',mo]])};
 CFG.mo={2:{o:'mo1',c:3,l:1}};m.play(60,.8,0,.05);m.noteOn(36,1,0);m.noteOff(36,0);R.noteOut=sent.map(d=>d.join(','));sent.length=0;m.soft();R.softOut=sent.map(d=>d.join(','));CFG.mo={};sent.length=0;
 CFG.clk=1;midiClockStart(T0,0);runSched(T0,1.95);
 R.clk={start:sent.filter(d=>d[0]===0xfa).length,f8:sent.filter(d=>d[0]===0xf8).length,steps:16};sent.length=0;
 T.clock='tape';midiClockStart(T0,posOfStep(20));R.spp=sent.map(d=>d.join(','));sent.length=0;midiRelocate(T0,0);R.reloc=sent.map(d=>d[0].toString(16));sent.length=0;
 CFG.clk=0;App.midiIn=accKeep;
 // 6 MIDI 클럭 입력: 100 bpm으로 48개, 그 다음 140 bpm
 CFG.clkIn=1;const I={id:'cin'};let ts=1000;for(let k=0;k<48;k++){midiIn2(I,0xf8,undefined,undefined,ts);ts+=60000/(100*24);}R.cin100=App.bpm;
 for(let k=0;k<48;k++){midiIn2(I,0xf8,undefined,undefined,ts);ts+=60000/(140*24);}R.cin140=App.bpm;R.ext=App.extClk;
 midiIn2(I,0xfa);await sleep(120);R.startPlaying=T.playing;R.startPos=Math.round(barsBetween(0,tapePos())*100)/100;midiIn2(I,0xfc);await sleep(80);R.stopped=!T.playing;
 midiIn2(I,0xf2,32,0);R.sppBar=barOfPos(T.stopPos)+1;midiIn2(I,0xfb);await sleep(80);R.contPlaying=T.playing;midiIn2(I,0xfc);await sleep(80);
 setClkIn(0);R.extOff=App.extClk;locate(0);
 // 7 곡 끝점: 240 bpm 4/4에서 2마디 뒤 멈춤(실제 재생)
 App.bpm=120;setBpm(240);App.tmap=[];App.ts=[4,4];SONG.cells[2].fill(-1);m.pats[0]=newPat(16);m.pats[0].st[0].n=[60];songSet(2,0,0);songSet(2,1,0);songSet(2,2,0);songSet(2,3,0);
 SONG.len=2;SONG.end=1;SONG.on=true;const gs=[];const sm=stepMachine;stepMachine=(mm,g,t,d)=>{if(mm===m)gs.push(g);return sm(mm,g,t,d);};
 seqFree(true);await sleep(2700);R.end={running:isRunning(),maxStep:Math.max(...gs),steps:gs.length};stepMachine=sm;SONG.on=false;SONG.end=0;if(isRunning())seqFree(false);
 // 8 프로젝트 저장: 박자표, 템포 맵, 곡 끝. 예전 프로젝트(필드 없음)는 4/4, 맵 없음, 반복
 App.ts=[7,8];App.tmap=[{bar:5,bpm:90,r:1}];App.tb=110;SONG.end=1;songSet(2,150,2);const o=await projectObj();const js=JSON.parse(JSON.stringify(o));
 App.ts=[4,4];App.tmap=[];SONG.end=0;applyProject(js);R.proj={ts:App.ts.join('/'),tm:JSON.stringify(App.tmap),tb:App.tb,end:SONG.end,c150:SONG.cells[2][150],len:SONG.len};
 delete js.ts;delete js.tm;delete js.tb;delete js.song.end;js.song.cells=js.song.cells.map(c=>c.slice(0,64));js.song.len=16;applyProject(js);R.old={ts:App.ts.join('/'),tm:App.tmap.length,end:SONG.end,rows:SONG.cells.length,c:SONG.cells[2].length};
 App.ts=keep.ts;App.tmap=[];App.bpm=120;bpmChanged();
 // 9 화면: 설정 페이지, 테이프 화면 그리기 오류 없음
 openSetup();R.pages=getPages().map(p=>p.n).join(',');UI.page.setup=getPages().findIndex(p=>p.n==='tempo map');R.soft=softDefs().map(d=>d[0]).join(',');setupSoft('tadd');R.tmAdd=App.tmap.length;setupSoft('tdel');R.tmDel=App.tmap.length;closeSetup();
 App.ts=[6,8];App.tmap=[{bar:2,bpm:90}];App.tb=120;setMode('tape');await sleep(300);setMode('rack');UI.perf='roll';renderPerf();await sleep(200);UI.perf='song';renderPerf();await sleep(200);R.posStr=posStr(posOfStep(30));App.ts=[4,4];App.tmap=[];
 return R;}
"""
def check(r):
    ok=[];bad=[]
    def c(name,cond):(ok if cond else bad).append(name)
    m=r['m34'];c('3/4 bar 12',m['spb']==12);c('3/4 clicks',m['clicks']==6 and m['acc']==[0,1.5] and abs(m['beat']-.5)<1e-6)
    c('6/8',r['m68']=={'spb':12,'beat':6});c('7/8',r['m78']=={'spb':14,'beat':2});c('12/8',r['m128']==24);c('5/4',r['m54']==20);c('default len 3/4',r['defLen']==12)
    j=r['tmJump'];c('tempo jump',abs(j['g16']-2)<1e-3 and abs(j['g32']-4)<1e-3 and abs(j['g33']-4.25)<1e-3 and abs(j['g48']-8)<1e-3)
    k=r['tmRamp'];c('tempo ramp',abs(k['g16']-2)<1e-3 and abs(k['g32']-(2+2.7726))<2e-3 and abs(k['g33']-(2+2.7726+.25))<2e-3)
    c('roundtrip',all(abs(a-b)<1e-5 for a,b in zip(r['tmRound'],[0,7.5,31.2,40])));c('bar of pos',r['tmBar']==2)
    c('follow',r['follow']==60 and r['follow0']==120)
    s=r['song100'];c('song bar 100',s['notes']==[67,69] and s['before']==[] and s['len']==100 and s['cells']>=100)
    c('song 3/4',r['song34']=='1 @12')
    c('song chain',r['chain']==[60,72,60,60,60])
    c('long pattern',r['long']==[50,52])
    c('note out',r['noteOut']==['147,60,102','131,60,0','147,36,127','131,36,0']);c('soft out',r['softOut']==['179,123,0'])
    c('clock out',r['clk']=={'start':1,'f8':96,'steps':16});c('spp',r['spp']==['242,20,0','251']);c('relocate',r['reloc']==['fc','f2','fb'])
    c('clock in tempo',abs(r['cin100']-100)<.3 and abs(r['cin140']-140)<.3 and r['ext'])
    c('clock in start/stop',r['startPlaying'] and r['stopped'] and r['sppBar']==3 and r['contPlaying'] and r['extOff']==False)
    e=r['end'];c('song end stops',(not e['running']) and e['maxStep']==31)
    p=r['proj'];c('project save',p['ts']=='7/8' and p['tb']==110 and p['end']==1 and p['c150']==2 and p['len']==151 and '"bar":5' in p['tm'])
    o=r['old'];c('old project',o=={'ts':'4/4','tm':0,'end':0,'rows':8,'c':64})
    c('setup pages','tempo map' in r['pages'] and 'midi out' in r['pages'] and 'clock' in r['pages'] and 'meter' in r['pages']);c('tempo map keys',r['soft'].startswith('+ change') and r['tmAdd']==1 and r['tmDel']==0)
    return ok,bad
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required']);pg=await b.new_page(viewport={'width':1133,'height':744});errs=[]
        pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto(BASE+'/index.html');await pg.mouse.click(1060,410);await pg.wait_for_timeout(1500)
        r=await pg.evaluate(JS)
        for k,v in r.items():print(k,json.dumps(v,ensure_ascii=False)[:300])
        ok,bad=check(r)
        print('pass',len(ok),'fail',len(bad),bad)
        print('errors',errs[:5]);await b.close()
        sys.exit(1 if bad or errs else 0)
asyncio.run(main())
