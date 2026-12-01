/* ===== 노브 움직임 녹음과 MIDI 입력 =====
   노브 녹음: 시퀀서 rec가 켜진 채 재생 중에 노브를 돌리면, 지나가는 스텝마다 그 값이 파라미터 락(st.pl)으로 남는다(Elektron 방식)
   MIDI: 서스테인 페달(CC64), 모드 휠(CC1), 피치 벤드, 프로그램 체인지(프리셋), CC 러닝(CC → 지금 페이지의 노브 1–4),
   채널 multi(채널 1–8 → 슬롯 1–8) */
UI.kturn=0;UI.lastKnob=0;
{const _turn=turn;turn=function(i,px){if(i<4){UI.kturn=performance.now();UI.lastKnob=i;}return _turn(i,px);};}
{const _setP=Machine.prototype.setP;Machine.prototype.setP=function(k,v){_setP.call(this,k,v);
 if(this.precord&&this.seqType===0&&this.seqOn&&isRunning()&&performance.now()-UI.kturn<160&&this.playPat===this.cur&&this.playIdx!=null){const st=this.pats[this.cur].st[this.playIdx];if(st){st.pl=st.pl||{};st.pl[k]=v;if(!UI._krt||performance.now()-UI._krt>4000){UI._krt=performance.now();toast('knob rec · '+k);}}}};}
CFG.ccmap=CFG.ccmap||{};
const SUS=new Map();/* 슬롯별 {on, held:Set} */
function susOf(m){let s=SUS.get(m);if(!s){s={on:false,held:new Set()};SUS.set(m,s);}return s;}
/* ts: 이벤트 시각(ms). 시스템 메시지(클럭·start·stop·SPP)는 timing.js clockIn */
function midiIn2(inp,s,a,b,ts){if(CFG.midiIn&&inp.id!==CFG.midiIn)return true;if(s>=0xf0){clockIn(s,a,b,ts);return true;}
 const ch=s&15,c=s&0xf0;if(CFG.midiCh>=1&&CFG.midiCh<=16&&ch!==CFG.midiCh-1)return true;
 const m=CFG.midiCh===17?App.rack[ch]:App.rack[App.sel];if(!m)return true;
 if(c===0x90&&b>0){const S=susOf(m);S.held.delete(a);m.live(a,b/127,true);return true;}
 if(c===0x80||(c===0x90&&b===0)){const S=susOf(m);if(S.on){S.held.add(a);return true;}m.live(a,0,false);return true;}
 if(c===0xb0){
  if(a===64){const S=susOf(m);S.on=b>=64;if(!S.on){S.held.forEach(n=>m.live(n,0,false));S.held.clear();}return true;}
  if(a===1){SENS.cc=b/127;m.node.port.postMessage({t:'mw',v:b/127});return true;}
  if(a===123||a===120){m.panic();return true;}
  if(CFG.learn){CFG.ccmap[a]=UI.lastKnob;CFG.learn=0;cfgSave();toast('cc '+a+' → knob '+(UI.lastKnob+1));return true;}
  const k=CFG.ccmap[a];if(k!=null&&m===App.rack[App.sel]){const q=curItems()[k];if(q&&q.s&&!q.delta){UI.kturn=performance.now();UI.lastKnob=k;UI.kt={i:k,t:performance.now()};q.set(denorm(q.s,b/127));}return true;}
  SENS.cc=b/127;return true;}
 if(c===0xe0){const v=((b<<7)|a)/8192-1;m.node.port.postMessage({t:'bend',v:v*2});return true;}
 if(c===0xc0){const n=m.model.pre.length;if(n){m.applyPreset(a%n);toast(m.model.code+' · '+m.model.pre[a%n][0]);}return true;}
 if(c===0xd0){m.node.port.postMessage({t:'mw',v:Math.max(SENS.cc||0,a/127)});return true;}
 return true;}
