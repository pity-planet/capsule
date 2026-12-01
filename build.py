shell=open('shell.html').read()
import glob
css=open('style.css').read()
# 엔진 확장 파일: eng/*.js는 워크릿 쪽(wk.js 뒤), eng/*.defs.js는 화면 쪽(defs.js 뒤)
ENGF=sorted(f for f in glob.glob('eng/*.js') if not f.endswith('.defs.js'));DEFF=sorted(glob.glob('eng/*.defs.js'))
wk=open('wk.js').read()+''.join('\n'+open(f).read() for f in ENGF)
import re, hashlib
wk_src=open('wk.js').read()
i=wk_src.index('function rng(');j=wk_src.index('function buildWT(')
wtm='const wtFrameM=(()=>{const WTN=256;'+wk_src[i:j]+'return wtFrame;})();'
# DX7 알고리즘 표는 화면(알고리즘 그림)에서도 쓴다
dxa=wk_src[wk_src.index('/*DXA*/'):wk_src.index('/*DXA-END*/')]
wtm+='\n'+dxa
js='\n'.join(open(f).read() for f in ['awshim.js','defs.js',*DEFF,'fx.js','pedals.js','theory.js','app.js','ui.js','ui2.js','fxchar.js','panels.js','wxscene.js','pianoscene.js','regions.js','ui3.js','tedit.js','workflow.js','syx.js','seq.js','roll.js','drums.js','smpchop.js','setup.js','midi2.js','timing.js','pwa.js','a11y.js','demo.js','garden.js','orbit.js','flock.js'])
assert '</script' not in wk and '</script' not in js
# 서버에서 열 때 AudioWorklet이 바로 읽는 파일(index.html 안에도 같은 내용이 들어간다)
open('worklet.js','w').write(wk)
js=js.replace('/*WKV*/',hashlib.sha1(wk.encode()).hexdigest()[:10])
html=shell.replace('/*CSS*/',css).replace('/*WK*/',wk).replace('/*WK2*/',wk).replace('/*JS*/',wtm+'\n'+js)
open('index.html','w').write(html)
# 오프라인 설치: 내용이 바뀌면 서비스 워커 버전도 바뀌어 저장본을 새로 받는다
import hashlib
open('sw.js','w').write(open('sw.src.js').read().replace('/*VER*/',hashlib.sha1(html.encode()).hexdigest()[:10]))
