/* ---- tape synths: dna (tdn) ---- */
(()=>{dedSP('tdn',{nfl:['filter',0,1,.6],nwn:['wave number',0,99,23,'int'],nwm:['wave modifier',0,1,.2],nnz:['noise',0,1,.1]});EK.tdn=['nfl','nwn','nwm','nnz',...TP_EK];
 tpModel('dna','tdn',{nfl:.6,nwn:23,nwm:.2,nnz:.1,a:.005,d:.4,s:.7,r:.3},[['dna',['nfl','nwn','nwm','nnz']]],
  [['cpu noise',{nnz:.8,nfl:.85,nwn:7}],['data lead',{nwn:41,nwm:.1,nnz:0,mode:2,gl:.03}],['fax machine',{nwm:.85,nnz:.5,nfl:1,nwn:3}],
   ['data chords',{nwn:62,nwm:.3,nnz:.02,nfl:.5,a:.05,r:.8}],['data drone',{a:1.2,r:2,nwn:88,nwm:.45,nfl:.4}]],
  '실기의 CPU ID 파형 생성 알고리즘은 공개되지 않음. ID는 이 앱의 고정값, 계단 파형 생성·modifier·noise 동작·필터는 근사',['nwm','nfl']);})();
