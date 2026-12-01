/* ---- tape synths: fm (tfm) ---- */
(()=>{dedSP('tfm',{fma:['fm amount',0,1,.4],ffr:['frequency',0,101,12,'int'],fto:['topology',0,7,0,'sel',['serial','3>2>0 1>0','2+3>1>0','two pairs','3>0 1 2','2>1>0 +3','1>0 +2 3','parallel']],fdt:['detune',0,1,.1]});
 EK.tfm=['fma','ffr','fto','fdt',...TP_EK];
 tpModel('fm4','tfm',{fma:.4,ffr:12,fto:0,fdt:.1,a:.002,d:1,s:.4,r:.5},[['fm',['fma','ffr','fto','fdt']]],
  [['e.piano',{fto:3,ffr:0,fma:.3,d:1.5,s:.2,r:.6}],['bell',{fto:0,ffr:47,fma:.45,fdt:.2,d:2.5,s:0,r:2}],['metal',{fto:0,fma:.8,ffr:33,fdt:.7}],
   ['organ',{fto:7,ffr:7,fma:.6,a:.01,s:1}],['bass',{fto:2,ffr:6,fma:.5,mode:1,d:.4,s:.4,r:.1}],['brass',{fto:1,ffr:0,fma:.5,a:.08,s:.7}]],
  '주파수비 묶음 102개와 토폴로지 목록은 실기 표가 공개되지 않아 새로 짠 것. 변조 지수 범위, 엔벨로프가 지수에 걸리는 정도, 되먹임은 근사',['fma','fdt']);})();
