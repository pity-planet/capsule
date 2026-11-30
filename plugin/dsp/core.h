/* capsule 소리 엔진 하나: AU, 단독 앱, 검사 도구가 같이 쓴다.
   - 네이티브 C++ 엔진 6종(synth.cpp)은 그대로, 나머지 모델은 JSEngine(JavaScriptCore + worklet.js)
   - MIDI 바이트를 받아 노트, 벤드, 휠, 서스테인, 모든 노트 끄기로 바꾼다
   - JSC 경로의 시간: 128 프레임 블록을 필요할 때 하나씩 렌더해 호스트 버퍼에 나눠 준다(지연 없음).
     이벤트는 정확한 JS 시각(at)으로 보내므로, 그 블록을 아직 렌더하지 않았으면 표본 단위로 정확하고,
     이미 렌더한 블록 안이면 다음 블록 처음에 처리된다(호스트 버퍼가 128의 배수면 항상 정확)
   - load/param/midi/process는 렌더 스레드에서 부른다. load는 할당이 있다(모델이나 프리셋을 바꿀 때만) */
#pragma once
#include <atomic>
#include <cstdint>
#include <string>
#include <vector>
#include "catalog.h"
#include "synth.h"
#include "jsengine.h"

namespace caps {

class Core {
public:
  Core(const Catalog& cat, double sr, const std::string& prelude, const std::string& worklet);
  ~Core();
  Core(const Core&) = delete; Core& operator=(const Core&) = delete;
  double sampleRate() const { return sr_; }
  bool jsOK() const { return js_ && js_->ok(); }
  std::string jsError() const { return js_ ? (js_->ok() ? js_->lastException() : js_->error()) : std::string("no js"); }
  JSEngine* js() { return js_; }

  /* 모델 전체를 다시 싣는다(웹 앱의 'eng'). 보이스는 비워진다 */
  void load(const Patch& p);
  /* 지금 모델의 키 하나 (패널 단위) */
  void param(int key, double v);
  /* MIDI 1.0 채널 메시지. off = 다음 process 버퍼 안의 프레임 위치 */
  void midi(uint8_t status, uint8_t d1, uint8_t d2, int off);
  /* 직접 노트 (단독 앱 건반, 검사 도구): vel 0..1, ac = 액센트 */
  void noteOn(int n, double vel, bool ac, int off);
  void noteOff(int n, int off);
  /* 트래커(MOD) 재생: 호스트 transport */
  void transport(bool play, int off);
  void process(float* L, float* R, int n);
  /* 소리 상태를 처음으로(보이스, 큐, 시계). 파라미터와 모델은 그대로 */
  void reset();
  /* 검사 도구: 새 SynthP/Synth, 시계 0, 난수 시드 (seed = 0 이면 원래 난수) */
  void restart(uint32_t seed);
  int voices() const { return nv_.load(); }
  int model() const { return cur_.model; }
  bool native() const { return syn_ != nullptr && natModel_ >= 0; }
  double bpm = 120;
  /* 템포(호스트): 트래커 동기 등. JSC 경로면 'p' bpm도 보낸다 */
  void setBpm(double b);
  const Patch& patch() const { return cur_; }

private:
  struct Ev { int off; uint8_t kind, a; double v; bool ac; };
  enum Kind : uint8_t { ON, OFF, BEND, MW, SOFT, PANIC, TPLAY, TSTOP, PEDAL, RESETCTL };
  const Catalog& cat_;
  double sr_, isr_;
  Patch cur_;
  Synth* syn_ = nullptr; int natModel_ = -1;
  JSEngine* js_ = nullptr;
  std::vector<Ev> pend_;
  std::vector<Event> nev_;
  bool held_[128] = {false}, sust_[128] = {false}, pedal_ = false;
  long long blk_ = 0, outPos_ = 0, shift_ = 0; int bpos_ = JSEngine::BLOCK; int nvTick_ = 0;
  /* JS 표본 위치 = 출력 위치 + shift_. 네이티브 모델을 쓰는 동안 JS 시계는 멈추므로, JSC로 돌아올 때 다음 블록이 지금 위치에서 시작하게 맞춘다 */
  std::atomic<int> nv_{0};
  std::string romJSON() const;
  void push(const Ev& e) { if (pend_.size() < 4096) pend_.push_back(e); }
  void emit(const Ev& e, long long abs);   /* 엔진으로 보낸다 */
  double jsT(long long a0) const { const long long abs = a0 + shift_; const long long b = abs / JSEngine::BLOCK; const int i = (int)(abs % JSEngine::BLOCK); return (double)(b * JSEngine::BLOCK) / sr_ + i * isr_; }
};

} // namespace caps
