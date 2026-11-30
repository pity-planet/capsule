/* 설치된 capsule.component를 AudioComponent API로 열어 오프라인으로 렌더해 보는 검사 호스트
   auhost [--bs 512] [--sr 48000]   여러 엔진의 모델을 model 파라미터로 골라 악구를 렌더(peak/rms, 렌더 시간),
                                    p1..p32 이름이 모델 따라 바뀌는지, ParameterList 변경 알림, 서스테인 페달, ClassInfo 왕복
   auhost --model "/ 이름" ...       그 모델만 (model 값 문자열의 끝부분)
   auhost --rt                      실시간 속도로(버퍼마다 시계를 기다림, OfflineRender 끔). 기본은 오프라인 렌더
   auhost --all                     모든 팩토리 프리셋(PresentPreset)을 차례로 렌더
   - MIDI는 MusicDeviceMIDIEvent(샘플 오프셋 포함), 벨로시티 96, 43번만 127(액센트)
   - 렌더 시간은 AudioUnitRender 호출의 벽시계 시간 합 / 오디오 길이 (JSC 모델은 도우미 프로세스 왕복 포함) */
#include <AudioToolbox/AudioToolbox.h>
#include <chrono>
#include <thread>
#include <cmath>
#include <cstdio>
#include <cstring>
#include <string>
#include <vector>

static int fails = 0;
#define CHECK(x) do { OSStatus _e = (x); if (_e) { std::printf("FAIL %s = %d\n", #x, (int)_e); fails++; } } while (0)

static AudioUnit au; static double SR = 48000; static UInt32 BS = 512;
static int listChanges = 0; static bool RT = false;
static void onProp(void*, AudioUnit, AudioUnitPropertyID id, AudioUnitScope, AudioUnitElement) { if (id == kAudioUnitProperty_ParameterList) listChanges++; }

static std::string cstr(CFStringRef s) { char b[512] = {0}; if (s) CFStringGetCString(s, b, sizeof b, kCFStringEncodingUTF8); return b; }
static std::string pname(AudioUnitParameterID id) {
  AudioUnitParameterInfo pi; UInt32 sz = sizeof pi;
  if (AudioUnitGetProperty(au, kAudioUnitProperty_ParameterInfo, kAudioUnitScope_Global, id, &pi, &sz)) return "?";
  std::string s = (pi.flags & kAudioUnitParameterFlag_HasCFNameString) ? cstr(pi.cfNameString) : pi.name;
  if ((pi.flags & kAudioUnitParameterFlag_CFNameRelease) && pi.cfNameString) CFRelease(pi.cfNameString);
  return s;
}
struct N { int n; double at, dur; int vel; };
static const std::vector<N> PH = {{36, 0, .35, 96}, {48, .5, .35, 96}, {43, 1, .35, 127}, {55, 1.5, .6, 96}};
struct R { double pk = 0, rms = 0, cpu = 0, maxMs = 0, tailRms = 0; bool nan = false; };
/* 악구 렌더. extra(pos) = 버퍼마다 추가 MIDI */
static R render(const std::vector<N>& ph, double dur, void (*extra)(UInt32, UInt32) = nullptr) {
  std::vector<float> L(BS), Rr(BS); struct { AudioBufferList l; AudioBuffer extra; } abl;
  const UInt32 total = (UInt32)(dur * SR); double ss = 0, tss = 0; R r; double wall = 0;
  AudioTimeStamp ts = {}; ts.mFlags = kAudioTimeStampSampleTimeValid;
  const auto start = std::chrono::steady_clock::now();
  for (UInt32 pos = 0; pos < total; pos += BS) {
    if (RT) std::this_thread::sleep_until(start + std::chrono::duration<double>(pos / SR));
    for (const N& n : ph) {
      const UInt32 on = (UInt32)std::ceil(n.at * SR), off = (UInt32)std::ceil((n.at + n.dur) * SR);
      if (on >= pos && on < pos + BS) MusicDeviceMIDIEvent(au, 0x90, n.n, n.vel, on - pos);
      if (off >= pos && off < pos + BS) MusicDeviceMIDIEvent(au, 0x80, n.n, 0, off - pos);
    }
    if (extra) extra(pos, BS);
    abl.l.mNumberBuffers = 2; abl.l.mBuffers[0] = {1, BS * 4, L.data()}; abl.l.mBuffers[1] = {1, BS * 4, Rr.data()};
    AudioUnitRenderActionFlags fl = 0; ts.mSampleTime = pos;
    auto t0 = std::chrono::steady_clock::now();
    CHECK(AudioUnitRender(au, &fl, &ts, 0, BS, &abl.l));
    const double ms = std::chrono::duration<double, std::milli>(std::chrono::steady_clock::now() - t0).count(); wall += ms; r.maxMs = std::max(r.maxMs, ms);
    for (UInt32 i = 0; i < BS; i++) { const double v = L[i]; if (!std::isfinite(v)) r.nan = true; r.pk = std::max(r.pk, std::fabs(v)); ss += v * v; if (pos + i >= total - SR / 2) tss += v * v; }
  }
  r.rms = std::sqrt(ss / total); r.tailRms = std::sqrt(tss / (SR / 2)); r.cpu = wall / (dur * 1000) * 100;
  return r;
}
static UInt32 pedalUpAt = 0;
static void pedal(UInt32 pos, UInt32 bs) {
  if (pos == 0) MusicDeviceMIDIEvent(au, 0xB0, 64, 127, 0);
  if (pedalUpAt >= pos && pedalUpAt < pos + bs) MusicDeviceMIDIEvent(au, 0xB0, 64, 0, pedalUpAt - pos);
}

int main(int argc, char** argv) {
  bool all = false; std::vector<std::string> only;
  for (int i = 1; i < argc; i++) { std::string a = argv[i]; if (a == "--all") all = true; else if (a == "--rt") RT = true; else if (a == "--model" && i + 1 < argc) only.push_back(argv[++i]); else if (a == "--bs" && i + 1 < argc) BS = (UInt32)std::atoi(argv[++i]); else if (a == "--sr" && i + 1 < argc) SR = std::atof(argv[++i]); }
  AudioComponentDescription d = {kAudioUnitType_MusicDevice, 'Caps', 'Yhk_', 0, 0};
  AudioComponent comp = AudioComponentFindNext(nullptr, &d);
  if (!comp) { std::printf("capsule.component not found\n"); return 1; }
  auto t0 = std::chrono::steady_clock::now();
  CHECK(AudioComponentInstanceNew(comp, &au));
  AudioStreamBasicDescription f = {}; UInt32 sz = sizeof f;
  CHECK(AudioUnitGetProperty(au, kAudioUnitProperty_StreamFormat, kAudioUnitScope_Output, 0, &f, &sz));
  f.mSampleRate = SR; CHECK(AudioUnitSetProperty(au, kAudioUnitProperty_StreamFormat, kAudioUnitScope_Output, 0, &f, sizeof f));
  UInt32 mf = BS; CHECK(AudioUnitSetProperty(au, kAudioUnitProperty_MaximumFramesPerSlice, kAudioUnitScope_Global, 0, &mf, sizeof mf));
  /* 기본은 오프라인 렌더(바운스처럼 도우미를 기다린다). --rt는 실시간 속도로 버퍼를 부르고 OfflineRender를 켜지 않는다 */
  UInt32 offline = RT ? 0 : 1; CHECK(AudioUnitSetProperty(au, kAudioUnitProperty_OfflineRender, kAudioUnitScope_Global, 0, &offline, sizeof offline));
  CHECK(AudioUnitInitialize(au));
  Float64 lat = 0; sz = sizeof lat; CHECK(AudioUnitGetProperty(au, kAudioUnitProperty_Latency, kAudioUnitScope_Global, 0, &lat, &sz));
  std::printf("open + initialize %.0f ms (JSC 도우미 시작 포함), sr %.0f, buffer %u, latency %.0f frames, %s\n", std::chrono::duration<double, std::milli>(std::chrono::steady_clock::now() - t0).count(), SR, BS, lat * SR, RT ? "realtime pacing" : "offline render");
  CHECK(AudioUnitAddPropertyListener(au, kAudioUnitProperty_ParameterList, onProp, nullptr));
  CFArrayRef pres = nullptr; sz = sizeof pres;
  CHECK(AudioUnitGetProperty(au, kAudioUnitProperty_FactoryPresets, kAudioUnitScope_Global, 0, &pres, &sz));
  const CFIndex np = pres ? CFArrayGetCount(pres) : 0;
  CFArrayRef models = nullptr; sz = sizeof models;
  CHECK(AudioUnitGetProperty(au, kAudioUnitProperty_ParameterValueStrings, kAudioUnitScope_Global, 0, &models, &sz));
  const CFIndex nm = models ? CFArrayGetCount(models) : 0;
  sz = 0; AudioUnitGetPropertyInfo(au, kAudioUnitProperty_ParameterList, kAudioUnitScope_Global, 0, &sz, nullptr);
  std::printf("models %ld, factory presets %ld, parameters %u (model + p1..p32)\n", (long)nm, (long)np, sz / 4);

  if (all) {
    for (CFIndex p = 0; p < np; p++) {
      AUPreset pr = *(const AUPreset*)CFArrayGetValueAtIndex(pres, p);
      CHECK(AudioUnitSetProperty(au, kAudioUnitProperty_PresentPreset, kAudioUnitScope_Global, 0, &pr, sizeof pr));
      CHECK(AudioUnitReset(au, kAudioUnitScope_Global, 0));
      R r = render(PH, 4);
      std::printf("  %-50s pk %.3f rms %.4f cpu %5.1f%%%s\n", cstr(pr.presetName).c_str(), r.pk, r.rms, r.cpu, r.nan ? " NaN" : r.pk < .005 ? " QUIET" : "");
      if (r.nan || r.pk < .005) fails++;
    }
  } else {
    /* 엔진이 다른 모델들을 model 파라미터로 */
    std::vector<std::string> want = {"/ tr-808", "/ concert grand", "/ Mokpo", "/ prophet-5", "/ roland d-50", "/ jp-8000", "/ tb-303 (c++)", "/ dx7 (c++)", "/ sound canvas style gm", "/ tracker core (mod)", "/ serum style wavetable", "/ yamaha ymf262 opl3"};
    std::printf("%-46s %-28s %7s %8s %7s %8s\n", "model (value string)", "p1 name", "peak", "rms", "cpu%", "max ms");
    if (!only.empty()) want = only;
    for (const std::string& ws : want) { const char* w = ws.c_str();
      int idx = -1; std::string label;
      for (CFIndex i = 0; i < nm; i++) { std::string s = cstr((CFStringRef)CFArrayGetValueAtIndex(models, i)); if (s.size() >= std::strlen(w) && s.compare(s.size() - std::strlen(w), std::strlen(w), w) == 0) { idx = (int)i; label = s; } }
      if (idx < 0) { std::printf("  model %s not found\n", w); fails++; continue; }
      const int before = listChanges;
      CHECK(AudioUnitSetParameter(au, 0, kAudioUnitScope_Global, 0, (AudioUnitParameterValue)idx, 0));
      AudioUnitParameterValue back = -1; CHECK(AudioUnitGetParameter(au, 0, kAudioUnitScope_Global, 0, &back));
      if ((int)back != idx) { std::printf("  model readback %g != %d\n", back, idx); fails++; }
      if (listChanges == before) { std::printf("  no ParameterList notification for %s\n", w); fails++; }
      CHECK(AudioUnitReset(au, kAudioUnitScope_Global, 0));
      R r = render(PH, 4);
      std::printf("%-46s %-28s %7.3f %8.4f %6.1f%% %8.2f%s\n", label.c_str(), pname(1).c_str(), r.pk, r.rms, r.cpu, r.maxMs, r.nan ? " NaN" : r.pk < .005 ? " QUIET" : "");
      if (r.nan || r.pk < .005) fails++;
    }
    /* 서스테인 페달: concert grand, 노트는 0.3초에 떼고 페달은 2초에 뗀다. 끝 0.5초 rms를 페달 없는 것과 비교 */
    for (CFIndex i = 0; i < nm; i++) if (cstr((CFStringRef)CFArrayGetValueAtIndex(models, i)).find("/ concert grand") != std::string::npos) CHECK(AudioUnitSetParameter(au, 0, kAudioUnitScope_Global, 0, (AudioUnitParameterValue)i, 0));
    const std::vector<N> one = {{60, 0, .3, 96}};
    CHECK(AudioUnitReset(au, kAudioUnitScope_Global, 0)); R dry = render(one, 1.5);
    CHECK(AudioUnitReset(au, kAudioUnitScope_Global, 0)); pedalUpAt = (UInt32)(3 * SR); R ped = render(one, 1.5, pedal);
    CHECK(AudioUnitReset(au, kAudioUnitScope_Global, 0)); MusicDeviceMIDIEvent(au, 0xB0, 64, 0, 0); R up = render({}, .6);
    std::printf("sustain (grand, note off at 0.3 s): tail rms without pedal %.5f, with pedal %.5f%s\n", dry.tailRms, ped.tailRms, ped.tailRms > dry.tailRms * 2 ? "" : "  <<< pedal had no effect");
    if (!(ped.tailRms > dry.tailRms * 2)) fails++;
    (void)up;
  }
  /* ClassInfo 왕복: d-50로 바꾸고 p5를 고친 뒤 저장 → 다른 프리셋 → 복원 → 모델과 p5, 저장 데이터가 같은지 */
  int d50 = -1; for (CFIndex i = 0; i < nm; i++) if (cstr((CFStringRef)CFArrayGetValueAtIndex(models, i)).find("/ roland d-50") != std::string::npos) d50 = (int)i;
  CHECK(AudioUnitSetParameter(au, 0, kAudioUnitScope_Global, 0, (AudioUnitParameterValue)d50, 0));
  AudioUnitParameterInfo pi; sz = sizeof pi; CHECK(AudioUnitGetProperty(au, kAudioUnitProperty_ParameterInfo, kAudioUnitScope_Global, 5, &pi, &sz));
  if ((pi.flags & kAudioUnitParameterFlag_CFNameRelease) && pi.cfNameString) CFRelease(pi.cfNameString);
  const AudioUnitParameterValue want5 = pi.minValue + (pi.maxValue - pi.minValue) * .37f;
  CHECK(AudioUnitSetParameter(au, 5, kAudioUnitScope_Global, 0, want5, 0));
  AudioUnitParameterValue set5 = 0; CHECK(AudioUnitGetParameter(au, 5, kAudioUnitScope_Global, 0, &set5));
  CFPropertyListRef ci = nullptr; sz = sizeof ci;
  CHECK(AudioUnitGetProperty(au, kAudioUnitProperty_ClassInfo, kAudioUnitScope_Global, 0, &ci, &sz));
  AUPreset p0 = {0, nullptr}; CHECK(AudioUnitSetProperty(au, kAudioUnitProperty_PresentPreset, kAudioUnitScope_Global, 0, &p0, sizeof p0));
  CHECK(AudioUnitSetProperty(au, kAudioUnitProperty_ClassInfo, kAudioUnitScope_Global, 0, &ci, sizeof ci));
  AudioUnitParameterValue model = -1, v5 = 0; CHECK(AudioUnitGetParameter(au, 0, kAudioUnitScope_Global, 0, &model)); CHECK(AudioUnitGetParameter(au, 5, kAudioUnitScope_Global, 0, &v5));
  CFPropertyListRef ci2 = nullptr; sz = sizeof ci2; CHECK(AudioUnitGetProperty(au, kAudioUnitProperty_ClassInfo, kAudioUnitScope_Global, 0, &ci2, &sz));
  CFDataRef a1 = (CFDataRef)CFDictionaryGetValue((CFDictionaryRef)ci, CFSTR(kAUPresetDataKey)), a2 = (CFDataRef)CFDictionaryGetValue((CFDictionaryRef)ci2, CFSTR(kAUPresetDataKey));
  const bool same = a1 && a2 && CFEqual(a1, a2);
  std::printf("classinfo round trip: model %.0f (want %d), p5 '%s' %.4f (want %.4f), data %ld bytes %s\n", model, d50, pname(5).c_str(), v5, set5, a1 ? (long)CFDataGetLength(a1) : 0L, same ? "identical" : "DIFFERENT");
  if ((int)model != d50 || std::fabs(v5 - set5) > 1e-6 || !same) fails++;
  if (ci) CFRelease(ci); if (ci2) CFRelease(ci2); if (pres) CFRelease(pres); if (models) CFRelease(models);
  AudioUnitUninitialize(au); AudioComponentInstanceDispose(au);
  std::printf(fails ? "FAIL %d\n" : "OK\n", fails);
  return fails ? 1 : 0;
}
