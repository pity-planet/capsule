/* ---- tape synths 전용 엔진 공용(화면 쪽) ---- 엔진은 eng/t*.js. OP-1처럼 엔진 노브 네 개 + 엔벨로프(ADSR) + 연주(보이스, 글라이드, 비브라토, 음량).
   예전 공용 엔진(va, fm6, pluck) 때의 저장 곡도 열린다: 같은 뜻의 키(a d s r, cut res fe, mode gl vib vol)는 그대로 쓰고, 엔진 노브는 새 이름이라 기본값으로 시작 */
const TP_ENV=['envelope',['a','d','s','r']],TP_PLAY=['play',['mode','gl','vib','vol']],TP_EK=['a','d','s','r','gl','mode','vib'];
function tpModel(id,e,def,pages,pres,info,xy){const m=dedModel(id,e,Object.assign({vol:.8},def),[...pages,TP_ENV,TP_PLAY],pres,info);if(!m)return null;m.scene=e==='tst'?'pluck':'va';m.xy=xy;m.fx=null;return m;}
