shell=open('shell.html').read()
css=open('style.css').read();wk=open('wk.js').read()
import re
wk_src=open('wk.js').read()
i=wk_src.index('function rng(');j=wk_src.index('function buildWT(')
wtm='const wtFrameM=(()=>{const WTN=256;'+wk_src[i:j]+'return wtFrame;})();'
# DX7 알고리즘 표는 화면(알고리즘 그림)에서도 쓴다
dxa=wk_src[wk_src.index('/*DXA*/'):wk_src.index('/*DXA-END*/')]
wtm+='\n'+dxa
js='\n'.join(open(f).read() for f in ['awshim.js','defs.js','fx.js','pedals.js','games.js','games2.js','convert.js','app.js','ui.js','ui2.js','fxchar.js','panels.js','wxscene.js','pianoscene.js','regions.js','ui3.js','workflow.js','syx.js'])
assert '</script' not in wk and '</script' not in js
open('index.html','w').write(shell.replace('/*CSS*/',css).replace('/*WK*/',wk).replace('/*WK2*/',wk).replace('/*JS*/',wtm+'\n'+js))
