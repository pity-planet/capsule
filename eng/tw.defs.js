/* ---- Hammond B-3 + Leslie 122 (tw): 드로바 0–8, 탭 스위치는 실기 이름 ---- */
(()=>{const OF=['off','on'];const o={perc:['percussion',0,2,0,'sel',['off','2nd','3rd']],pvol:['perc volume',0,1,0,'sel',['normal','soft']],pdec:['perc decay',0,1,0,'sel',['fast','slow']],
  click:['key click',0,1,.5],leak:['leakage',0,1,.3],drv:['leslie drive',0,1,.3],vc:['vibrato/chorus',0,6,0,'sel',['off','v1','v2','v3','c1','c2','c3']],
  lsp:['leslie speed',0,2,1,'sel',['stop','chorale','tremolo']],lsl:['leslie',0,1,1,'sel',OF],expr:['expression',0,1.5,1]};
 ["16'","5 1/3'","8'","4'","2 2/3'","2'","1 3/5'","1 1/3'","1'"].forEach((l,i)=>{o['b'+(i+1)]=[l,0,8,i<3?8:0,'int'];});
 dedSP('tw',o);EK.tw=Object.keys(o);
 const D=s=>{const r={};[...s].forEach((c,i)=>r['b'+(i+1)]=+c);return r;};
 const m=dedModel('b3','tw',Object.assign({vol:.8,perc:1,pvol:0,pdec:0,click:.5,leak:.3,drv:.3,vc:6,lsp:1,lsl:1,expr:1},D('888000000')),
  [['drawbar 1',['b1','b2','b3','b4']],['drawbar 2',['b5','b6','b7','b8']],['perc',['b9','perc','pdec','pvol']],['vibrato',['vc','click','leak','expr']],['leslie',['lsp','lsl','drv','vol']]],
  [['888000000 jazz',Object.assign(D('888000000'),{perc:2,vc:6,lsp:1})],['full organ',Object.assign(D('888888888'),{perc:0,lsp:2,drv:.5})],['gospel 888800008',Object.assign(D('888800008'),{perc:0,lsp:2,vc:6})],
   ['soft flute 008600000',Object.assign(D('008600000'),{perc:0,drv:0,vc:3,lsp:1})],['rock 888600000',Object.assign(D('888600000'),{perc:0,drv:.8,lsp:2})],
   ['jimmy 888000000 perc',Object.assign(D('888000000'),{perc:2,pdec:0,pvol:0,vc:6,lsp:0})],['ballad 838000000',Object.assign(D('838000000'),{perc:1,pdec:1,pvol:1,vc:4,lsp:1})],
   ['whistle 800000008',Object.assign(D('800000008'),{perc:0,vc:3,lsp:2})],['dry no leslie',Object.assign(D('888000000'),{lsl:0,vc:0,perc:2})]],
  '퍼커션 감쇠 시간, 스캐너 지연 폭과 모양, 누설 크기, 혼·드럼 방향성과 가감속 시간은 근사');
 if(m){m.fx=null;m.code='B–3';m.name='hammond b-3 + leslie 122';m.xy=['drv','click'];}})();
