/* ===== 데모 곡: deep house "low tide" =====
   F 단조, 122 bpm, 128마디(약 4분 12초), 곡 모드로 끝까지 가서 멈춘다. 파일 메뉴 demo에서 불러온다.
   화성: Fm9 | Dbmaj9 | Bbm9 | Cm9 (4마디 반복). 근음 없는 보이싱을 온음씩 평행 이동해 딥하우스다운 색을 낸다
   슬롯: 1 드럼(909) 2 퍼커션(808) 3 M1 신스 베이스 4 로즈 코드 5 M1 오르간 스탭 6 bloom 패드(first light) 7 bloom 멜로디(glass seeds) 8 노이즈 스윕
   베이스, 코드, 오르간, 패드는 1번 킥으로 덕킹(사이드체인)해서 펌핑이 걸린다 */
const DH={
 /* 마디별 화음: 베이스 근음, 로즈, 오르간, 패드 */
 bass:[41,37,34,36],
 rh:[[56,60,63,67],[53,56,60,63],[56,60,61,65],[58,62,63,67]],
 org:[[68,72,75],[65,68,72],[65,68,73],[67,70,74]],
 pad:[[60,63,67,72],[60,63,65,72],[61,65,68,72],[62,67,70,74]]};
/* 스텝에 음 넣기. v는 음별 세기, l은 길이(스텝) */
function dhN(p,i,n,v,l){const st=p.st[i];(Array.isArray(n)?n:[n]).forEach(x=>{if(!st.n.includes(x))st.n.push(x);(st.nv||(st.nv={}))[x]=v;if(l)(st.nl||(st.nl={}))[x]=l;});}
function dhPats(){const P=k=>[...Array(k)].map(()=>newPat(64));
 /* 1 드럼: 0 인트로(킥, 오프비트 하이햇) 1 그루브 2 브레이크(킥 없음) 3 빌드(클랩 롤) 4 그루브+크래시+필 */
 const d=P(8);
 for(let b=0;b<4;b++){const o=b*16;
  for(let q=0;q<4;q++){dhN(d[0],o+q*4,36,.95);dhN(d[0],o+q*4+2,42,.62);if(b%2)dhN(d[0],o+q*4+3,42,.22);}
  [d[1],d[4]].forEach(p=>{for(let q=0;q<4;q++){dhN(p,o+q*4,36,.96);dhN(p,o+q*4+2,46,.5);dhN(p,o+q*4+1,42,.26);dhN(p,o+q*4+3,42,.34);}dhN(p,o+4,39,.82);dhN(p,o+12,39,.86);if(b===3)dhN(p,o+15,39,.4);});
  for(let q=0;q<4;q++){dhN(d[2],o+q*4+2,42,.38);if(b>=2)dhN(d[2],o+q*4+3,42,.18);}if(b>=2){dhN(d[2],o+4,39,.6);dhN(d[2],o+12,39,.62);}
 }
 /* 빌드: 4분 → 8분 → 16분 → 16분, 점점 세게. 마지막 칸은 비워 숨을 쉰다 */
 for(let i=0;i<63;i++){const b=i>>4,s=i&15;const on=b===0?s%4===0:b===1?s%2===0:true;if(on)dhN(d[3],i,39,Math.min(1,.35+i/63*.65));if(s%4===2)dhN(d[3],i,42,.4);}
 dhN(d[4],0,49,.8);dhN(d[4],61,47,.6);dhN(d[4],62,45,.7);dhN(d[4],63,41,.8);
 /* 2 퍼커션(808): 0 셰이커 16분 1 셰이커 + 콩가 + 림 */
 const pc=P(8);const shv=[.3,.16,.5,.2];
 for(let i=0;i<64;i++){dhN(pc[0],i,70,shv[i&3]);dhN(pc[1],i,70,shv[i&3]*.9);}
 for(let b=0;b<4;b++){const o=b*16;dhN(pc[1],o+3,62,.55);dhN(pc[1],o+7,63,.5);dhN(pc[1],o+10,64,.6);dhN(pc[1],o+14,63,.45);dhN(pc[1],o+6,37,.4);if(b%2)dhN(pc[1],o+13,37,.35);if(b===3)dhN(pc[1],o+11,75,.4);}
 /* 3 베이스: 0 그루브(근음, 옥타브, 5도) 1 길게 */
 const ba=P(8);
 for(let b=0;b<4;b++){const o=b*16,r=DH.bass[b];
  dhN(ba[0],o,r,.85,3);dhN(ba[0],o+3,r,.6,1);dhN(ba[0],o+6,r,.9,2);dhN(ba[0],o+10,b%2?r:r+7,.75,2);dhN(ba[0],o+13,r+12,.55,1);dhN(ba[0],o+14,r,.8,2);
  dhN(ba[1],o,r,.6,15);}
 /* 4 로즈: 0 당김 리듬 1 마디 길게 */
 const rh=P(8);
 for(let b=0;b<4;b++){const o=b*16,c=DH.rh[b];dhN(rh[0],o,c,.62,6);dhN(rh[0],o+7,c,.5,3);dhN(rh[0],o+10,c,.56,6);dhN(rh[1],o,c,.5,15);}
 /* 5 오르간 스탭: 오프비트를 당긴 짧은 스탭 */
 const og=P(8);
 for(let b=0;b<4;b++){const o=b*16,c=DH.org[b];[2,5,10,13].forEach((s,j)=>dhN(og[0],o+s,c,j%2?.5:.62,1));}
 /* 6 패드: 마디마다 길게 */
 const pd=P(8);for(let b=0;b<4;b++)dhN(pd[0],b*16,DH.pad[b],.55,16);
 /* 7 bloom 멜로디(F 단조 5음 음계에서 화음 음을 고름) */
 const ml=P(8);const MEL=[[0,84,3],[3,80,2],[6,77,3],[10,80,2],[12,84,4],
  [16,87,3],[19,84,2],[22,80,3],[24,77,6],
  [32,82,3],[35,80,2],[38,77,3],[42,80,2],[45,82,3],
  [48,84,4],[52,82,2],[55,79,3],[58,75,4],[62,72,2]];
 MEL.forEach(([s,n,l],j)=>dhN(ml[0],s,n,j%5===0?.72:.58,l));
 /* 8 노이즈 스윕: 빌드 4마디 동안 한 음 */
 const nz=P(8);dhN(nz[0],0,60,.7,64);
 return[d,pc,ba,rh,og,pd,ml,nz];}
/* 곡 배치: [슬롯, 시작 마디, 끝 마디(제외), 패턴] */
const DH_ARR=[
 [0,0,16,0],[0,16,32,1],[0,32,36,4],[0,36,64,1],[0,64,76,2],[0,76,80,3],[0,80,84,4],[0,84,96,1],[0,96,100,4],[0,100,120,1],[0,120,128,0],
 [1,8,24,0],[1,24,64,1],[1,64,76,0],[1,80,112,1],[1,112,124,0],
 [2,16,64,0],[2,64,76,1],[2,80,120,0],
 [3,24,64,0],[3,64,80,1],[3,80,116,0],
 [4,40,64,0],[4,80,112,0],
 [5,48,80,0],[5,88,120,0],
 [6,48,64,0],[6,68,80,0],[6,96,112,0],
 [7,76,80,0]];
const DH_RACK=[
 {id:'beat909',pre:'house',vol:.82},
 {id:'beat',pre:'deep',vol:.42,pan:.2,sb:.08},
 {id:'m1',pre:'synth bass',vol:.75,fx:[{id:'duck',P:{src:1,depth:.55,rel:.14}}]},
 {id:'rhodes',pre:'suitcase tremolo',vol:.5,sa:.12,sb:.25,fx:[{id:'duck',P:{src:1,depth:.4,rel:.18}}]},
 {id:'m1',pre:'organ 2',vol:.2,pan:-.25,sa:.18,sb:.2,fx:[{id:'duck',P:{src:1,depth:.5,rel:.12}}]},
 {id:'bloom',pre:'first light',vol:.42,sb:.3,fx:[{id:'duck',P:{src:1,depth:.6,rel:.2}}]},
 {id:'bloom',pre:'glass seeds',vol:.4,pan:.18,sa:.3,sb:.3},
 {id:'jp8k',pre:'noise sweep',vol:.24,sb:.4}];
function demoDeepHouse(){stop();locate&&locate(0);const pats=dhPats();
 App.bpm=122;App.tb=122;App.tmap=[];App.ts=[4,4];App.swing=.1;App.key=5;App.scale=1;
 DH_RACK.forEach((r,i)=>{if(App.rack[i])App.rack[i].dispose();const m=new Machine(i,r.id);App.rack[i]=m;const pi=m.model.pre.findIndex(q=>q[0]===r.pre);if(pi>=0)m.applyPreset(pi);
  m.setStrip('vol',r.vol);m.setStrip('pan',r.pan||0);m.setStrip('sa',r.sa||0);m.setStrip('sb',r.sb||0);m.chain.load(r.fx||[]);
  m.pats=pats[i];m.cur=0;m.seqOn=true;m.seqType=0;m.lmute=new Set();});
 App.sendA.load([{id:'stdel',P:{lt:4,rt:3,fb:.38,xfb:.25,lc:300,hc:5000,mix:1}}]);
 App.sendB.load([{id:'cverb',P:{room:14,decay:2.6,size:.8,damp:.5,pre:.03,mix:1}}]);
 App.master.load([{id:'comp',P:{model:1,th:-16,ratio:2,atk:12,rel:150,mk:2,mix:1}},{id:'lim',P:{gain:2,ceil:-.5,rel:60}}]);App.mVol.gain.value=.9;
 /* 빈 칸은 '지금 패턴 계속'이라서 쉬는 마디는 비어 있는 8번 패턴(7)으로 채운다 */SONG.cells=[...Array(8)].map(()=>Array(128).fill(7));SONG.len=128;SONG.end=1;SONG.on=true;
 DH_ARR.forEach(([s,a,b,p])=>{for(let k=a;k<b;k++)SONG.cells[s][k]=p;});
 bpmChanged();scRefresh&&scRefresh();App.sel=0;renderPerf&&renderPerf();toast('demo · low tide (deep house, 122 bpm, 128 bars)');}
