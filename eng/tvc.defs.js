/* ---- tape synths: vocoder (tvc) ---- 마이크·라인 입력이 모듈레이터(app.js가 엔진 tvc 노드에도 입력을 연결) */
(()=>{dedSP('tvc',{vwf:['waveform',0,1,.5],vfo:['formant',-1,1,0],vbn:['bands',8,32,20,'int'],vmx:['mix',0,1,.1],vig:['input gain',0,4,1],vsb:['sibilance',0,1,.5],vrl:['release',5,200,25,'exp']});
 EK.tvc=['vwf','vfo','vbn','vmx','vig','vsb','vrl',...TP_EK];
 const m=tpModel('vocoder','tvc',{vwf:.5,vfo:0,vbn:20,vmx:.1,vig:1,vsb:.5,vrl:25,a:.01,d:.4,s:1,r:.3},[['vocoder',['vwf','vfo','vbn','vmx']],['input',['vig','vsb','vrl','lr']]],
  [['robot',{vbn:16}],['choir',{vwf:.3,vfo:-.2,a:.2,r:.8}],['chipmunk',{vfo:.8}],['giant',{vfo:-.8}],['square voice',{vwf:.75,vbn:24}],['smooth 32',{vbn:32,vrl:60}]],
  '대역 수·범위·추종 시간, 무성음 판정은 근사. 입력이 없으면 이 앱이 보탠 내장 모음 모듈레이터로 소리를 낸다',['vfo','vwf']);
 if(m)m.mic=1;})();
