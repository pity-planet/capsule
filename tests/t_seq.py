# 시퀀서 기능 검사: stepMachine을 직접 불러 재생된 노트·시각·파라미터 락 메시지를 기록한다
# BASE 환경 변수로 서버 주소(기본 http://localhost:8765)
import os, asyncio, json
from playwright.async_api import async_playwright
BASE=os.environ.get('BASE','http://localhost:'+os.environ.get('PORT','8765'))
JS=r"""
async()=>{const m=App.rack[2];App.sel=2;m.setModel('dsynth',true);m.seqType=0;m.seqOn=true;m.cur=0;App.swing=0;
 const log=[];const pa=[];const op=m.play.bind(m);m.play=(n,v,t,d,o)=>{log.push({n,v:+v.toFixed(2),t:+t.toFixed(4),d:+d.toFixed(4),sl:!!(o&&o.sl)});};
 const pm=m.node.port.postMessage.bind(m.node.port);m.node.port.postMessage=x=>{if(x.t==='pa')pa.push(x);pm(x);};
 const run=(G,dur)=>{log.length=0;m._lg=null;for(let g=0;g<G;g++)stepMachine(m,g,10+g*dur,dur);return log.slice();};
 const fresh=(len)=>{m.pats[0]=newPat(len||16);m.sq.chain=[];return m.pats[0];};const R={};
 // 1 기본: 4칸마다 노트
 let p=fresh(16);[0,4,8,12].forEach(i=>p.st[i].n=[60]);R.basic=run(16,.125).map(e=>e.t);
 // 2 확률 50%: 400번 중 대략 절반
 p=fresh(1);p.st[0].n=[60];p.st[0].p=.5;R.prob=run(400,.01).length;
 // 3 래칫 3: 한 스텝에 3번, 간격 dur/3
 p=fresh(4);p.st[0].n=[60];p.st[0].r=3;R.ratchet=run(4,.12).map(e=>[e.t,e.v]);
 // 4 조건 1:2 와 2:2: 1칸 패턴 8번
 p=fresh(1);p.st[0].n=[60];p.st[0].c=1;R.c12=run(8,.1).map(e=>Math.round((e.t-10)/.1));p.st[0].c=2;R.c22=run(8,.1).map(e=>Math.round((e.t-10)/.1));
 p.st[0].c=12;R.first=run(8,.1).length;App.fill=true;p.st[0].c=10;R.fillOn=run(4,.1).length;App.fill=false;R.fillOff=run(4,.1).length;
 // 5 속도 ×2: 격자 4칸에 스텝 8개, ×1/2: 격자 8칸에 4개
 p=fresh(8);for(let i=0;i<8;i++)p.st[i].n=[60+i];p.spd=5;R.spd2=run(4,.1).map(e=>[e.n,+(e.t-10).toFixed(3)]);p.spd=1;R.spdh=run(8,.1).map(e=>[e.n,+(e.t-10).toFixed(3)]);
 // 6 방향
 p.spd=3;p.dir=1;R.rev=run(8,.1).map(e=>e.n);p.dir=2;R.ping=run(14,.1).map(e=>e.n);p.dir=0;
 // 7 마이크로 +0.5칸
 p=fresh(2);p.st[1].n=[60];p.st[1].o=.5;R.nudge=run(2,.1).map(e=>+(e.t-10).toFixed(3));
 // 8 체인 1→2→1: 패턴 길이 2, 2
 m.pats[0]=newPat(2);m.pats[0].st[0].n=[60];m.pats[1]=newPat(2);m.pats[1].st[0].n=[72];m.sq.chain=[0,1,0];R.chain=run(12,.1).map(e=>e.n);m.sq.chain=[];
 // 9 파라미터 락: 스텝 0에 cut 락, 스텝 1에서 원래 값으로
 p=fresh(2);p.st[0].n=[60];p.st[1].n=[62];p.st[0].pl={cut:500};pa.length=0;run(2,.1);R.plock=pa.map(x=>[x.k,Math.round(x.v),+(x.at-10).toFixed(2)]);
 // 10 도구: 유클리드 3/8, 시프트, 되돌리기
 p=fresh(8);sqEuclid(m,3);R.euc=m.pats[0].st.slice(0,8).map(s=>s.n.length?1:0).join('');sqShift(m,1);R.shift=m.pats[0].st.slice(0,8).map(s=>s.n.length?1:0).join('');sqUndo(m);R.undo=m.pats[0].st.slice(0,8).map(s=>s.n.length?1:0).join('');
 // 11 스텝 편집 페이지
 UI.mode='rack';UI.perf='seq';UI.selStep=3;const pg=rackPages(m).map(q=>q.n);R.pages=pg.filter(n=>n.startsWith('step'));
 m.play=op;m.node.port.postMessage=pm;return R;}
"""
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required']);pg=await b.new_page(viewport={'width':1133,'height':744});errs=[]
        pg.on('pageerror',lambda e:errs.append(str(e)))
        await pg.goto(BASE+'/index.html');await pg.mouse.click(1060,410);await pg.wait_for_timeout(1500)
        r=await pg.evaluate(JS)
        for k,v in r.items():print(k,json.dumps(v)[:300])
        print('errors',errs[:5]);await b.close()
asyncio.run(main())
