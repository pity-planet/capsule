/* ---- ARP / Eminent Solina String Ensemble (sol) ---- 탭은 켬/끔, 슬라이더 0–10 */
(()=>{const OF=['off','on'];
 dedSP('sol',{vln:['violin',0,1,1,'sel',OF],vla:['viola',0,1,1,'sel',OF],trp:['trumpet',0,1,0,'sel',OF],hrn:['horn',0,1,0,'sel',OF],cel:['cello',0,1,0,'sel',OF],cbs:['contrabass',0,1,0,'sel',OF],
  cre:K10('crescendo',2),sus:K10('sustain',4),ens:['ensemble',0,1,1,'sel',OF],out:['output',0,1,0,'sel',['mono','stereo']],tune:['pitch',-1,1,0]});
 EK.sol=['vln','vla','trp','hrn','cel','cbs','cre','sus','ens','out'];
 const m=dedModel('solina','sol',{vln:1,vla:1,trp:0,hrn:0,cel:0,cbs:0,cre:2.5,sus:4,ens:1,out:0,vol:.8},
  [['strings',['vln','vla','cel','cbs']],['brass',['trp','hrn','ens','out']],['env',['cre','sus','vol','tune']]],
  [['full strings',{vln:1,vla:1,cel:1,cbs:1}],['violin',{vln:1,vla:0}],['viola',{vln:0,vla:1}],['cello + bass',{vln:0,vla:0,cel:1,cbs:1}],
   ['brass',{vln:0,vla:0,trp:1,hrn:1,cre:1,sus:3}],['horn pad',{vln:0,vla:1,hrn:1,cre:5,sus:5}],['slow swell stereo',{cre:7,sus:7,out:1,cel:1}],['dry (no ensemble)',{ens:0}]],
  '탑 옥타브 칩 종류, 레지스터별 피트·음색 필터, 베이스 구간 경계, 방전 톱니 시정수, 엔벨로프 범위, BBD 지연·LFO 수치(RS-202 값), 스테레오 배치는 근사');
 m.code='SOLINA';m.name='solina string ensemble';m.fx=null;
 PANEL.solina.sec=[['strings',[['w','vln','violin'],['w','vla','viola'],['w','cel','cello'],['w','cbs','c.bass']]],['brass',[['w','trp','trumpet'],['w','hrn','horn']]],
  ['',[['s','cre','cresc'],['s','sus','sust'],['w','ens','ens'],['s','vol','vol']]]];})();
