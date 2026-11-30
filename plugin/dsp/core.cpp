#include "core.h"
#include <algorithm>
#include <cmath>

namespace caps {

/* 웹 앱에서 액센트는 시퀀서 스텝에만 있다. MIDI로는 벨로시티 100 이상을 액센트로 본다 */
static const int kAccentVel = 100;

Core::Core(const Catalog& cat, double sr, const std::string& prelude, const std::string& worklet) : cat_(cat), sr_(sr), isr_(1.0 / sr) {
  pend_.reserve(4096); nev_.reserve(4096);
  syn_ = new Synth(sr);
  if (!worklet.empty()) js_ = new JSEngine(sr, prelude, worklet);
}
Core::~Core() { delete syn_; delete js_; }

std::string Core::romJSON() const {
  const Model& md = cat_.models[cur_.model];
  auto val = [&](const char* k, double def) { const int i = md.keyIndex(k); const double v = i >= 0 ? cur_.v[i] : NAN; return std::isnan(v) ? def : v; };
  int prog = (int)std::lround(val("prog", 0)); prog = std::max(0, std::min((int)md.rom.size() - 1, prog));
  const double bright = val("bright", 0), rel2 = val("rel2", 1), vol = val("vol", .8);
  /* 웹 앱 Machine.applyRom과 같다 */
  std::string o = "{"; bool hasR = false;
  for (auto& kv : md.rom[prog].p) {
    double v = kv.second;
    if (kv.first == "cut" && v) v = std::min(18000.0, v * std::pow(2.0, bright * 2));
    else if (kv.first == "tone" && v) v = std::min(16000.0, v * std::pow(2.0, bright * 1.5));
    else if (kv.first == "r") { v = (v ? v : .3) * rel2; hasR = true; }
    else if (kv.first == "vol" || kv.first == "bpm") continue;
    if (o.size() > 1) o += ','; jstr(o, kv.first); o += ':'; jnum(o, v);
  }
  if (!hasR) { o += ",\"r\":"; jnum(o, .3 * rel2); }
  o += ",\"vol\":"; jnum(o, vol); o += ",\"bpm\":"; jnum(o, bpm); o += '}';
  return o;
}

void Core::load(const Patch& p) {
  cur_ = p;
  const Model& md = cat_.models[p.model];
  std::fill(std::begin(held_), std::end(held_), false); std::fill(std::begin(sust_), std::end(sust_), false); pedal_ = false;
  if (md.native >= 0) {
    natModel_ = md.native;
    syn_->setModel(md.native); syn_->loadPreset(md.native, 0);
    for (size_t k = 0; k < md.keys.size(); k++) if (md.nativeIdx[k] >= 0 && !std::isnan(p.v[k])) syn_->P[md.native][md.nativeIdx[k]] = p.v[k];
    if (js_) js_->panic();
    return;
  }
  if (natModel_ >= 0 || bpos_ >= JSEngine::BLOCK) {
    /* JS 시계를 지금 출력 위치에 맞춘다: 다음 블록이 outPos_에서 시작 */
    const long long js = outPos_ + shift_;
    blk_ = (js + JSEngine::BLOCK - 1) / JSEngine::BLOCK; shift_ = blk_ * JSEngine::BLOCK - outPos_; bpos_ = JSEngine::BLOCK;
  }
  natModel_ = -1;
  if (!js_) return;
  if (!md.rom.empty()) { js_->setKeys({}); js_->load(md.engineFor(p.v), romJSON(), md.samp, md.trk); }
  else { js_->setKeys(md.keys); js_->load(md.e, p.paramsJSON(cat_, bpm), md.samp, md.trk); }
}

void Core::param(int k, double v) {
  const Model& md = cat_.models[cur_.model];
  if (k < 0 || k >= (int)md.keys.size()) return;
  cur_.v[k] = v;
  if (natModel_ >= 0) { if (md.nativeIdx[k] >= 0) syn_->P[natModel_][md.nativeIdx[k]] = v; return; }
  if (!js_) return;
  if (!md.rom.empty()) {
    /* rom: 볼륨만 바로, 나머지(프로그램, 밝기, 릴리스)는 웹 앱처럼 레시피를 다시 싣는다 */
    if (md.keys[k] == "vol") js_->param("vol", v); else js_->load(md.engineFor(cur_.v), romJSON(), md.samp, md.trk);
    return;
  }
  js_->paramIdx(k, v);
}

void Core::setBpm(double b) {
  if (!(b > 0) || b == bpm) return;
  bpm = b;
  if (natModel_ < 0 && js_ && cat_.models[cur_.model].rom.empty()) js_->param("bpm", b);
}

void Core::midi(uint8_t st, uint8_t d1, uint8_t d2, int off) {
  const uint8_t s = st & 0xF0; d1 &= 127; d2 &= 127;
  if (s == 0x90 && d2 > 0) { push({off, ON, d1, d2 / 127.0, d2 >= kAccentVel}); return; }
  if (s == 0x80 || s == 0x90) { push({off, OFF, d1, 0, false}); return; }
  if (s == 0xE0) { push({off, BEND, 0, ((((int)d2 << 7) | d1) / 8192.0 - 1) * 2, false}); return; } /* ±2반음 (웹 앱과 같음) */
  if (s == 0xB0) {
    if (d1 == 1) push({off, MW, 0, d2 / 127.0, false});
    else if (d1 == 64) push({off, PEDAL, 0, d2 >= 64 ? 1.0 : 0.0, false});
    else if (d1 == 120) push({off, PANIC, 0, 0, false});
    else if (d1 == 121) push({off, RESETCTL, 0, 0, false});
    else if (d1 == 123) push({off, SOFT, 0, 0, false});
  }
}
void Core::noteOn(int n, double vel, bool ac, int off) { push({off, ON, (uint8_t)(n & 127), vel, ac}); }
void Core::noteOff(int n, int off) { push({off, OFF, (uint8_t)(n & 127), 0, false}); }
void Core::transport(bool play, int off) { push({off, play ? TPLAY : TSTOP, 0, 0, false}); }

void Core::emit(const Ev& e, long long abs) {
  const int off = (int)(abs - outPos_);
  if (natModel_ >= 0) {
    Event x; x.off = off;
    switch (e.kind) {
    case ON: x.type = Event::ON; x.note = e.a; x.vel = e.v; x.ac = e.ac; break;
    case OFF: x.type = Event::OFF; x.note = e.a; break;
    case BEND: x.type = Event::BEND; x.val = e.v; break;
    case MW: x.type = Event::MW; x.val = e.v; break;
    case SOFT: x.type = Event::SOFT; break;
    case PANIC: x.type = Event::PANIC; break;
    default: return;
    }
    nev_.push_back(x); return;
  }
  if (!js_) return;
  const double at = jsT(abs);
  switch (e.kind) {
  case ON: js_->note(true, e.a, e.v, at, e.ac, false); break;
  case OFF: js_->note(false, e.a, 0, at, false, false); break;
  case BEND: js_->bend(e.v); break;
  case MW: js_->mw(e.v); break;
  case SOFT: js_->soft(); break;
  case PANIC: js_->panic(); break;
  case TPLAY: js_->tplay(at); break;
  case TSTOP: js_->tstop(at); break;
  default: break;
  }
}

void Core::process(float* L, float* R, int n) {
  /* 이벤트: 위치 순서, 서스테인 페달 처리 */
  std::stable_sort(pend_.begin(), pend_.end(), [](const Ev& a, const Ev& b) { return a.off < b.off; });
  nev_.clear();
  for (Ev e : pend_) {
    e.off = std::max(0, std::min(n - 1, e.off));
    const long long abs = outPos_ + e.off;
    switch (e.kind) {
    case ON:
      if (sust_[e.a]) { sust_[e.a] = false; emit({e.off, OFF, e.a, 0, false}, abs); } /* 페달로 남은 같은 음은 먼저 끈다 */
      held_[e.a] = true; emit(e, abs); break;
    case OFF:
      held_[e.a] = false;
      if (pedal_) sust_[e.a] = true; else emit(e, abs);
      break;
    case PEDAL:
      if (e.v > 0) pedal_ = true;
      else { pedal_ = false; for (int k = 0; k < 128; k++) if (sust_[k]) { sust_[k] = false; if (!held_[k]) emit({e.off, OFF, (uint8_t)k, 0, false}, abs); } }
      break;
    case RESETCTL: emit({e.off, BEND, 0, 0, false}, abs); emit({e.off, MW, 0, 0, false}, abs); break;
    case SOFT: case PANIC:
      std::fill(std::begin(held_), std::end(held_), false); std::fill(std::begin(sust_), std::end(sust_), false);
      emit(e, abs); break;
    default: emit(e, abs); break;
    }
  }
  pend_.clear();
  if (natModel_ >= 0) {
    syn_->process(L, R, n, nev_.data(), (int)nev_.size());
    nv_.store(syn_->voiceCount(), std::memory_order_relaxed);
    outPos_ += n; return;
  }
  /* JSC: 128 프레임 블록을 필요할 때 렌더해 나눠 준다 */
  int i = 0;
  while (i < n) {
    if (bpos_ >= JSEngine::BLOCK) {
      const double t0 = (double)(blk_ * JSEngine::BLOCK) / sr_;
      if (js_) js_->render(t0);
      blk_++; bpos_ = 0;
      if (js_ && ++nvTick_ >= 16) { nvTick_ = 0; nv_.store(js_->voices(), std::memory_order_relaxed); }
    }
    const int c = std::min(n - i, JSEngine::BLOCK - bpos_);
    if (js_) { std::copy(js_->outL() + bpos_, js_->outL() + bpos_ + c, L + i); std::copy(js_->outR() + bpos_, js_->outR() + bpos_ + c, R + i); }
    else { std::fill(L + i, L + i + c, 0.f); std::fill(R + i, R + i + c, 0.f); }
    bpos_ += c; i += c;
  }
  outPos_ += n;
}

void Core::reset() {
  pend_.clear();
  std::fill(std::begin(held_), std::end(held_), false); std::fill(std::begin(sust_), std::end(sust_), false); pedal_ = false;
  syn_->resetState();
  if (js_) js_->panic();
}

void Core::restart(uint32_t seed) {
  delete syn_; syn_ = new Synth(sr_); if (seed) syn_->rng.s = seed;
  if (js_) { if (seed) js_->seed(seed); else js_->seedOff(); js_->reset(); }
  blk_ = 0; outPos_ = 0; shift_ = 0; bpos_ = JSEngine::BLOCK; pend_.clear();
  std::fill(std::begin(held_), std::end(held_), false); std::fill(std::begin(sust_), std::end(sust_), false); pedal_ = false;
}

} // namespace caps
