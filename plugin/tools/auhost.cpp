/* 설치된 capsule.component를 AudioComponent API로 열어 오프라인으로 렌더해 보는 검사 호스트
   auhost            모든 팩토리 프리셋: 프리셋 선택 → 악구 MIDI → 렌더 → peak/rms, ClassInfo 저장·복원 왕복
   - 호스트 버퍼 512 프레임, 48kHz. MIDI는 MusicDeviceMIDIEvent(샘플 오프셋 포함)
   - render 도구(같은 DSP 직접 호출, 벨로시티 0.85, 43번 액센트)와 비교한다. tb303은 벨로시티를 쓰지 않고 난수도 잡음 바닥뿐이라 거의 같아야 하고,
     다른 모델은 벨로시티(96/127)와 난수 상태(초기 위상)가 달라 조금 다르다. 이 수치로 AU 경로(파라미터, 프리셋, MIDI 타이밍)를 확인한다 */
#include <AudioToolbox/AudioToolbox.h>
#include <cmath>
#include <cstdio>
#include <vector>

static int fails = 0;
#define CHECK(x) do { OSStatus _e = (x); if (_e) { std::printf("FAIL %s = %d\n", #x, (int)_e); fails++; } } while (0)

int main() {
  AudioComponentDescription d = {kAudioUnitType_MusicDevice, 'Caps', 'Yhk_', 0, 0};
  AudioComponent comp = AudioComponentFindNext(nullptr, &d);
  if (!comp) { std::printf("capsule.component not found\n"); return 1; }
  AudioUnit au; CHECK(AudioComponentInstanceNew(comp, &au));
  const double SR = 48000; const UInt32 BS = 512;
  AudioStreamBasicDescription f = {}; UInt32 sz = sizeof f;
  CHECK(AudioUnitGetProperty(au, kAudioUnitProperty_StreamFormat, kAudioUnitScope_Output, 0, &f, &sz));
  f.mSampleRate = SR; CHECK(AudioUnitSetProperty(au, kAudioUnitProperty_StreamFormat, kAudioUnitScope_Output, 0, &f, sizeof f));
  UInt32 mf = BS; CHECK(AudioUnitSetProperty(au, kAudioUnitProperty_MaximumFramesPerSlice, kAudioUnitScope_Global, 0, &mf, sizeof mf));
  CHECK(AudioUnitInitialize(au));
  CFArrayRef pres = nullptr; sz = sizeof pres;
  CHECK(AudioUnitGetProperty(au, kAudioUnitProperty_FactoryPresets, kAudioUnitScope_Global, 0, &pres, &sz));
  const CFIndex np = pres ? CFArrayGetCount(pres) : 0;
  std::printf("factory presets: %ld\n", (long)np);
  struct N { int n; double at, dur; int vel; };
  const N PH[] = {{36, 0, .35, 96}, {48, .5, .35, 96}, {43, 1, .35, 127}, {55, 1.5, .6, 96}}; /* 43은 액센트(벨로시티 100 이상) */
  std::vector<float> L(BS), R(BS);
  struct { AudioBufferList l; AudioBuffer extra; } abl;
  for (CFIndex p = 0; p < np; p++) {
    AUPreset pr = *(const AUPreset*)CFArrayGetValueAtIndex(pres, p);
    CHECK(AudioUnitSetProperty(au, kAudioUnitProperty_PresentPreset, kAudioUnitScope_Global, 0, &pr, sizeof pr));
    CHECK(AudioUnitReset(au, kAudioUnitScope_Global, 0));
    const UInt32 total = (UInt32)(4 * SR); double pk = 0, ss = 0; bool nan = false;
    AudioTimeStamp ts = {}; ts.mFlags = kAudioTimeStampSampleTimeValid;
    for (UInt32 pos = 0; pos < total; pos += BS) {
      for (const N& n : PH) {
        const UInt32 on = (UInt32)std::ceil(n.at * SR), off = (UInt32)std::ceil((n.at + n.dur) * SR);
        if (on >= pos && on < pos + BS) MusicDeviceMIDIEvent(au, 0x90, n.n, n.vel, on - pos);
        if (off >= pos && off < pos + BS) MusicDeviceMIDIEvent(au, 0x80, n.n, 0, off - pos);
      }
      abl.l.mNumberBuffers = 2;
      abl.l.mBuffers[0] = {1, BS * 4, L.data()};
      abl.l.mBuffers[1] = {1, BS * 4, R.data()};
      AudioUnitRenderActionFlags fl = 0; ts.mSampleTime = pos;
      CHECK(AudioUnitRender(au, &fl, &ts, 0, BS, &abl.l));
      for (UInt32 i = 0; i < BS; i++) { const double v = L[i]; if (!std::isfinite(v)) nan = true; pk = std::max(pk, std::fabs(v)); ss += v * v; }
    }
    char name[128]; CFStringGetCString(pr.presetName, name, sizeof name, kCFStringEncodingUTF8);
    std::printf("  %-40s pk %.3f rms %.4f%s\n", name, pk, std::sqrt(ss / total), nan ? " NaN" : "");
    if (nan || pk < .005) fails++;
  }
  if (pres) CFRelease(pres);
  /* ClassInfo 왕복: 파라미터 하나를 바꿔 저장 → 다른 프리셋 → 복원 → 값 확인 */
  AudioUnitParameterValue v0 = 0;
  CHECK(AudioUnitSetParameter(au, 0, kAudioUnitScope_Global, 0, 2, 0));
  CHECK(AudioUnitSetParameter(au, 3011, kAudioUnitScope_Global, 0, 7.25f, 0)); /* juno vcf freq */
  CFPropertyListRef ci = nullptr; sz = sizeof ci;
  CHECK(AudioUnitGetProperty(au, kAudioUnitProperty_ClassInfo, kAudioUnitScope_Global, 0, &ci, &sz));
  AUPreset p0 = {0, nullptr}; CHECK(AudioUnitSetProperty(au, kAudioUnitProperty_PresentPreset, kAudioUnitScope_Global, 0, &p0, sizeof p0));
  CHECK(AudioUnitSetProperty(au, kAudioUnitProperty_ClassInfo, kAudioUnitScope_Global, 0, &ci, sizeof ci));
  AudioUnitParameterValue model = -1; CHECK(AudioUnitGetParameter(au, 0, kAudioUnitScope_Global, 0, &model));
  CHECK(AudioUnitGetParameter(au, 3011, kAudioUnitScope_Global, 0, &v0));
  std::printf("classinfo round trip: model %.0f (want 2), juno vcf freq %.2f (want 7.25)\n", model, v0);
  if (model != 2 || std::fabs(v0 - 7.25f) > 1e-4) fails++;
  if (ci) CFRelease(ci);
  AudioUnitUninitialize(au); AudioComponentInstanceDispose(au);
  std::printf(fails ? "FAIL %d\n" : "OK\n", fails);
  return fails ? 1 : 0;
}
