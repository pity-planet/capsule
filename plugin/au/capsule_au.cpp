/* capsule AUv2 악기 (aumu Caps Yhk_)
   AudioComponentPlugInInterface C API에 직접 맞춰 쓴다(Apple AU SDK 클래스 없이).
   - 출력 버스 1개, 스테레오 float32 비인터리브. 입력 없음
   - 모델: 웹 앱의 모든 모델(models.json). 전용 엔진 6종은 네이티브 C++(dsp/synth.cpp), 나머지는 worklet.js를 JavaScriptCore로
     (JIT 권한 때문에 JSC는 번들 안의 도우미 capsule-js에서 돈다. dsp/remote.h 참고. 도우미를 못 띄우면 AU 안에서 인터프리터로)
   - 파라미터: 0 = model(분류별로 묶은 전체 목록), 1..32 = p1..p32 = 지금 모델의 쪽 노브(8쪽 × 4칸).
     모델이 바뀌면 이름, 범위, 단위, 선택지가 바뀌고 ParameterList/ParameterInfo 변경을 알린다
   - 팩토리 프리셋 = 모든 모델의 init + 프리셋 ("모델 이름: 프리셋 이름"). ClassInfo = {"model":id,"p":{전체 파라미터}} JSON
   - MIDI: 노트 온/오프(벨로시티 100 이상 = 액센트), 피치 벤드 ±2반음, CC1 모듈레이션, CC64 서스테인, CC120/121/123
   - 지연: 256 프레임(48k 이하, 96k는 512). 도우미가 순간 부하를 흡수할 여유. 모든 모델에 같게 두고 kAudioUnitProperty_Latency로 알린다 */
#include <AudioToolbox/AudioToolbox.h>
#include <AudioUnit/AudioUnit.h>
#include <CoreFoundation/CoreFoundation.h>
#include <os/lock.h>
#include <atomic>
#include <cmath>
#include <cstdio>
#include <cstring>
#include <mutex>
#include <string>
#include <vector>
#include <algorithm>
#include "../dsp/core.h"
#include "../dsp/remote.h"

using namespace caps;

namespace {

const UInt32 kModelParam = 0;
const char* const kBundleID = "com.yhk.capsule.component";

/* ---- 자원: 번들 Resources의 models.json, prelude.js, worklet.js와 도우미 capsule-js. 프로세스에 한 번 ---- */
struct Shared {
  Catalog cat; std::string res, worklet, prelude, wkText, helper, err; bool ok = false;
};
Shared& shared() {
  static Shared S; static std::once_flag once;
  std::call_once(once, [] {
    CFBundleRef b = CFBundleGetBundleWithIdentifier(CFStringCreateWithCString(nullptr, kBundleID, kCFStringEncodingUTF8));
    auto path = [](CFURLRef u) { std::string s; if (!u) return s; char buf[4096]; if (CFURLGetFileSystemRepresentation(u, true, (UInt8*)buf, sizeof buf)) s = buf; CFRelease(u); return s; };
    if (b) { S.res = path(CFBundleCopyResourcesDirectoryURL(b)); S.helper = path(CFBundleCopyAuxiliaryExecutableURL(b, CFSTR("capsule-js"))); }
    S.worklet = S.res + "/worklet.js";
    S.ok = S.cat.load(S.res + "/models.json", &S.err);
    S.prelude = readFile(S.res + "/prelude.js");
    if (S.ok && S.cat.models.empty()) { S.ok = false; S.err = "no models"; }
  });
  return S;
}

struct Listener { AudioUnitPropertyID prop; AudioUnitPropertyListenerProc proc; void* user; };
struct Notify { AURenderCallback proc; void* user; };

/* 제어 스레드 → 렌더 스레드 명령 */
struct LoadMsg { Patch p; std::string json; bool native; };
struct Cmd {
  enum T : uint8_t { MIDI, PARAM, LOAD, RESET } t = MIDI;
  int off = 0; uint8_t st = 0, d1 = 0, d2 = 0; int key = -1; double v = 0; LoadMsg* load = nullptr;
};

/* 고정 지연: JSC 도우미 경로가 이만큼 앞서 일한다(remote.h). 네이티브 경로도 같은 지연을 둬서 모델을 바꿔도 지연이 그대로다 */
int latencyFrames(double sr) { return 256 * (int)std::ceil(sr / 48000.0); }
struct Delay {
  std::vector<float> l, r; int w = 0, mask = 0, d = 0;
  void init(int delay, int maxFrames) { int n = 1; while (n < delay + maxFrames + 1) n <<= 1; l.assign(n, 0); r.assign(n, 0); mask = n - 1; d = delay; w = 0; }
  void clear() { std::fill(l.begin(), l.end(), 0.f); std::fill(r.begin(), r.end(), 0.f); }
  void run(float* L, float* R, int n) { for (int i = 0; i < n; i++) { l[w] = L[i]; r[w] = R[i]; const int k = (w - d) & mask; L[i] = l[k]; R[i] = r[k]; w = (w + 1) & mask; } }
};

struct CapsAU {
  AudioComponentPlugInInterface iface; /* 반드시 첫 멤버 */
  AudioComponentInstance ci = nullptr;
  double sr = 44100;
  UInt32 maxFrames = 1156;
  bool initialized = false;
  UInt32 shouldAlloc = 1, offline = 0, quality = 127;
  std::vector<float> bufL, bufR;
  std::vector<Listener> listeners;
  std::vector<Notify> notifies;
  HostCallbackInfo host = {};
  /* 제어 쪽 상태 (plock) */
  os_unfair_lock plock = OS_UNFAIR_LOCK_INIT;
  Patch patch;
  float emptyVal[NMACRO + 1] = {0}; /* 빈 칸(쪽이 모자란 모델)도 호스트가 쓴 값을 돌려준다. 소리에는 영향 없음 */
  /* 렌더 쪽 */
  Core* local = nullptr;          /* 네이티브 엔진 (도우미가 없으면 JSC도 여기서) */
  RemoteCore* remote = nullptr;
  double engineSR = 0; int lat = 0;
  Delay delay;                    /* 네이티브(와 AU 안 JSC) 출력용 */
  int muteRemote = 0;             /* 네이티브에서 도우미로 돌아올 때 고리에 남은 예전 소리를 버린다 */
  bool activeNative = true;
  std::atomic<bool> needLoad{true};
  double lastTempo = 0; bool lastPlaying = false;
  std::string engineNote;         /* 도우미 상태 (진단용) */
  /* 명령 큐 */
  os_unfair_lock qlock = OS_UNFAIR_LOCK_INIT;
  std::vector<Cmd> queue, work;
  /* 프리셋 */
  std::vector<AUPreset> presets;
  std::vector<std::pair<int, int>> presetMap;
  int curPreset = 0; CFStringRef curName = nullptr;
  CFStringRef contextName = nullptr;
};

inline CapsAU* AU(void* self) { return (CapsAU*)self; }
const Catalog& CAT() { return shared().cat; }

void notifyProp(CapsAU* a, AudioUnitPropertyID prop, AudioUnitScope scope, AudioUnitElement el) {
  for (auto& l : a->listeners) if (l.prop == prop) l.proc(l.user, a->ci, prop, scope, el);
}
void notifyAllParams(CapsAU* a) {
  AudioUnitParameter p = {a->ci, kAUParameterListener_AnyParameter, kAudioUnitScope_Global, 0};
  AUParameterListenerNotify(nullptr, nullptr, &p);
}
/* 모델이 바뀜: 매크로 이름, 범위, 선택지가 바뀐다 */
void notifyModelChanged(CapsAU* a) {
  notifyProp(a, kAudioUnitProperty_ParameterList, kAudioUnitScope_Global, 0);
  for (UInt32 i = 0; i <= (UInt32)NMACRO; i++) notifyProp(a, kAudioUnitProperty_ParameterInfo, kAudioUnitScope_Global, i);
  for (UInt32 i = 0; i <= (UInt32)NMACRO; i++) notifyProp(a, kAudioUnitProperty_ParameterValueStrings, kAudioUnitScope_Global, i);
  notifyAllParams(a);
}
void setName(CapsAU* a, CFStringRef s) { if (a->curName) CFRelease(a->curName); a->curName = s; if (s) CFRetain(s); }
void pushCmd(CapsAU* a, const Cmd& c) {
  os_unfair_lock_lock(&a->qlock);
  if (a->queue.size() < 8192) a->queue.push_back(c); else if (c.load) delete c.load;
  os_unfair_lock_unlock(&a->qlock);
}
/* 지금 패치를 렌더 스레드로 (plock 잡은 채로 부른다) */
void pushLoad(CapsAU* a) {
  LoadMsg* m = new LoadMsg(); m->p = a->patch; m->json = a->patch.toJSON(CAT()); m->native = CAT().models[a->patch.model].native >= 0;
  Cmd c; c.t = Cmd::LOAD; c.load = m; pushCmd(a, c);
}
int curModel(CapsAU* a) { os_unfair_lock_lock(&a->plock); const int m = a->patch.model; os_unfair_lock_unlock(&a->plock); return m; }

void loadFactory(CapsAU* a, int idx) {
  if (idx < 0 || idx >= (int)a->presetMap.size()) return;
  os_unfair_lock_lock(&a->plock);
  a->patch.init(CAT(), a->presetMap[idx].first, a->presetMap[idx].second); pushLoad(a);
  os_unfair_lock_unlock(&a->plock);
  a->curPreset = idx; setName(a, a->presets[idx].presetName);
}
void setModel(CapsAU* a, int m) {
  os_unfair_lock_lock(&a->plock);
  const bool changed = m != a->patch.model;
  if (changed) { a->patch.init(CAT(), m, 0); pushLoad(a); }
  os_unfair_lock_unlock(&a->plock);
  if (changed) {
    for (size_t i = 0; i < a->presetMap.size(); i++) if (a->presetMap[i].first == m && a->presetMap[i].second == 0) { a->curPreset = (int)i; setName(a, a->presets[i].presetName); }
    notifyModelChanged(a); notifyProp(a, kAudioUnitProperty_PresentPreset, kAudioUnitScope_Global, 0);
  }
}

AudioStreamBasicDescription makeFormat(double sr) {
  AudioStreamBasicDescription f = {};
  f.mSampleRate = sr; f.mFormatID = kAudioFormatLinearPCM;
  f.mFormatFlags = kAudioFormatFlagsNativeFloatPacked | kAudioFormatFlagIsNonInterleaved;
  f.mBytesPerPacket = 4; f.mFramesPerPacket = 1; f.mBytesPerFrame = 4; f.mChannelsPerFrame = 2; f.mBitsPerChannel = 32;
  return f;
}
CFStringRef cfs(const std::string& s) { return CFStringCreateWithCString(nullptr, s.c_str(), kCFStringEncodingUTF8); }

/* ---- 파라미터 정보 ---- */
OSStatus paramInfo(CapsAU* a, UInt32 id, AudioUnitParameterInfo& info) {
  std::memset(&info, 0, sizeof info);
  info.flags = kAudioUnitParameterFlag_IsReadable | kAudioUnitParameterFlag_IsWritable | kAudioUnitParameterFlag_HasCFNameString | kAudioUnitParameterFlag_CFNameRelease;
  const Catalog& C = CAT();
  if (id == kModelParam) {
    std::strncpy(info.name, "model", sizeof info.name - 1); info.cfNameString = cfs("model");
    info.flags |= kAudioUnitParameterFlag_IsGlobalMeta;
    info.unit = kAudioUnitParameterUnit_Indexed; info.minValue = 0; info.maxValue = (AudioUnitParameterValue)(C.models.size() - 1); info.defaultValue = 0;
    return noErr;
  }
  if (id < 1 || id > (UInt32)NMACRO) return kAudioUnitErr_InvalidParameter;
  const int mi = (int)id - 1; const Model& md = C.models[curModel(a)];
  const int k = md.macroKey(mi); const int pg = mi / 4;
  std::string nm;
  if (k < 0) { nm = "p" + std::to_string(id) + " (empty)"; info.minValue = 0; info.maxValue = 1; info.defaultValue = 0; info.unit = kAudioUnitParameterUnit_Generic; }
  else {
    const KSpec& s = md.spec[k];
    nm = md.pages[pg].name + " · " + s.label;
    info.minValue = (AudioUnitParameterValue)s.mn; info.maxValue = (AudioUnitParameterValue)s.mx;
    info.defaultValue = (AudioUnitParameterValue)s.clamp(md.pre[0].v[k] == md.pre[0].v[k] ? md.pre[0].v[k] : s.d);
    if (s.isSel() || s.isInt()) info.unit = kAudioUnitParameterUnit_Indexed;
    else {
      info.unit = kAudioUnitParameterUnit_Generic;
      if (s.curve == "exp" && s.mn > 0) info.flags |= kAudioUnitParameterFlag_DisplayLogarithmic;
      else if (s.curve == "pow") info.flags |= kAudioUnitParameterFlag_DisplaySquared;
    }
  }
  if (pg < (int)md.pages.size()) { info.flags |= kAudioUnitParameterFlag_HasClump; info.clumpID = (UInt32)(pg + 1); }
  std::strncpy(info.name, nm.c_str(), sizeof info.name - 1); info.cfNameString = cfs(nm);
  return noErr;
}
const KSpec* macroSpec(CapsAU* a, UInt32 id, int* key = nullptr) {
  if (id < 1 || id > (UInt32)NMACRO) return nullptr;
  const Model& md = CAT().models[curModel(a)]; const int k = md.macroKey((int)id - 1);
  if (key) *key = k; return k >= 0 ? &md.spec[k] : nullptr;
}

/* ---- 속성 ---- */
struct PInfo { UInt32 size; bool writable; };
OSStatus propInfo(CapsAU* a, AudioUnitPropertyID id, AudioUnitScope scope, AudioUnitElement el, PInfo& o) {
  switch (id) {
  case kAudioUnitProperty_ClassInfo: o = {sizeof(CFPropertyListRef), true}; return scope == kAudioUnitScope_Global ? noErr : kAudioUnitErr_InvalidScope;
  case kAudioUnitProperty_StreamFormat:
    if (scope == kAudioUnitScope_Output) { if (el != 0) return kAudioUnitErr_InvalidElement; o = {sizeof(AudioStreamBasicDescription), true}; return noErr; }
    if (scope == kAudioUnitScope_Input) return kAudioUnitErr_InvalidElement;
    return kAudioUnitErr_InvalidScope;
  case kAudioUnitProperty_SampleRate:
    if (scope == kAudioUnitScope_Output) { if (el != 0) return kAudioUnitErr_InvalidElement; o = {sizeof(Float64), true}; return noErr; }
    if (scope == kAudioUnitScope_Input) return kAudioUnitErr_InvalidElement;
    return kAudioUnitErr_InvalidScope;
  case kAudioUnitProperty_ElementCount: o = {sizeof(UInt32), false}; return noErr;
  case kAudioUnitProperty_ParameterList: o = {scope == kAudioUnitScope_Global ? (UInt32)(NMACRO + 1) * (UInt32)sizeof(AudioUnitParameterID) : 0u, false}; return noErr;
  case kAudioUnitProperty_ParameterInfo: if (scope != kAudioUnitScope_Global) return kAudioUnitErr_InvalidParameter; o = {sizeof(AudioUnitParameterInfo), false}; return noErr;
  case kAudioUnitProperty_ParameterValueStrings: {
    if (scope != kAudioUnitScope_Global) return kAudioUnitErr_InvalidProperty;
    if (el == kModelParam) { o = {sizeof(CFArrayRef), false}; return noErr; }
    if (el < 1 || el > (UInt32)NMACRO) return kAudioUnitErr_InvalidParameter;
    const KSpec* s = macroSpec(a, el); if (!s || !s->isSel()) return kAudioUnitErr_InvalidProperty;
    o = {sizeof(CFArrayRef), false}; return noErr; }
  case kAudioUnitProperty_ParameterClumpName: o = {sizeof(AudioUnitParameterNameInfo), false}; return noErr;
  case kAudioUnitProperty_Latency: case kAudioUnitProperty_TailTime: if (scope != kAudioUnitScope_Global) return kAudioUnitErr_InvalidScope; o = {sizeof(Float64), false}; return noErr;
  case kAudioUnitProperty_SupportedNumChannels: if (scope != kAudioUnitScope_Global) return kAudioUnitErr_InvalidScope; o = {sizeof(AUChannelInfo), false}; return noErr;
  case kAudioUnitProperty_MaximumFramesPerSlice: o = {sizeof(UInt32), true}; return noErr;
  case kAudioUnitProperty_LastRenderError: o = {sizeof(OSStatus), false}; return noErr;
  case kAudioUnitProperty_FactoryPresets: if (scope != kAudioUnitScope_Global) return kAudioUnitErr_InvalidScope; o = {sizeof(CFArrayRef), false}; return noErr;
  case kAudioUnitProperty_PresentPreset: if (scope != kAudioUnitScope_Global) return kAudioUnitErr_InvalidScope; o = {sizeof(AUPreset), true}; return noErr;
  case kAudioUnitProperty_RenderQuality: o = {sizeof(UInt32), true}; return noErr;
  case kAudioUnitProperty_OfflineRender: o = {sizeof(UInt32), true}; return noErr;
  case kAudioUnitProperty_ShouldAllocateBuffer: if (scope != kAudioUnitScope_Output) return kAudioUnitErr_InvalidScope; o = {sizeof(UInt32), true}; return noErr;
  case kAudioUnitProperty_HostCallbacks: o = {sizeof(HostCallbackInfo), true}; return noErr;
  case kAudioUnitProperty_ContextName: o = {sizeof(CFStringRef), true}; return noErr;
  case kMusicDeviceProperty_InstrumentCount: if (scope != kAudioUnitScope_Global) return kAudioUnitErr_InvalidScope; o = {sizeof(UInt32), false}; return noErr;
  default: return kAudioUnitErr_InvalidProperty;
  }
}

OSStatus getProp(CapsAU* a, AudioUnitPropertyID id, AudioUnitScope scope, AudioUnitElement el, void* out) {
  const Catalog& C = CAT();
  switch (id) {
  case kAudioUnitProperty_ClassInfo: {
    CFMutableDictionaryRef d = CFDictionaryCreateMutable(nullptr, 0, &kCFTypeDictionaryKeyCallBacks, &kCFTypeDictionaryValueCallBacks);
    auto putNum = [&](const char* k, SInt32 v) { CFStringRef ks = cfs(k); CFNumberRef n = CFNumberCreate(nullptr, kCFNumberSInt32Type, &v); CFDictionarySetValue(d, ks, n); CFRelease(n); CFRelease(ks); };
    putNum(kAUPresetVersionKey, 0); putNum(kAUPresetTypeKey, (SInt32)kAudioUnitType_MusicDevice); putNum(kAUPresetSubtypeKey, (SInt32)'Caps'); putNum(kAUPresetManufacturerKey, (SInt32)'Yhk_');
    os_unfair_lock_lock(&a->plock); const std::string st = a->patch.toJSON(C); os_unfair_lock_unlock(&a->plock);
    CFDataRef data = CFDataCreate(nullptr, (const UInt8*)st.data(), (CFIndex)st.size());
    CFStringRef kd = cfs(kAUPresetDataKey); CFDictionarySetValue(d, kd, data); CFRelease(kd); CFRelease(data);
    CFStringRef kn = cfs(kAUPresetNameKey); CFDictionarySetValue(d, kn, a->curName ? a->curName : CFSTR("untitled")); CFRelease(kn);
    *(CFPropertyListRef*)out = d; return noErr; }
  case kAudioUnitProperty_StreamFormat: *(AudioStreamBasicDescription*)out = makeFormat(a->sr); return noErr;
  case kAudioUnitProperty_SampleRate: *(Float64*)out = a->sr; return noErr;
  case kAudioUnitProperty_ElementCount: *(UInt32*)out = scope == kAudioUnitScope_Output ? 1 : scope == kAudioUnitScope_Global ? 1 : 0; return noErr;
  case kAudioUnitProperty_ParameterList: {
    if (scope != kAudioUnitScope_Global) return noErr;
    AudioUnitParameterID* p = (AudioUnitParameterID*)out; for (UInt32 i = 0; i <= (UInt32)NMACRO; i++) p[i] = i;
    return noErr; }
  case kAudioUnitProperty_ParameterInfo: return paramInfo(a, el, *(AudioUnitParameterInfo*)out);
  case kAudioUnitProperty_ParameterValueStrings: {
    CFMutableArrayRef arr = CFArrayCreateMutable(nullptr, 0, &kCFTypeArrayCallBacks);
    if (el == kModelParam) {
      for (int i : C.order) { CFStringRef s = cfs(C.label(i) + (C.models[i].native >= 0 ? " (c++)" : "")); CFArrayAppendValue(arr, s); CFRelease(s); }
    } else {
      const KSpec* s = macroSpec(a, el);
      if (s) for (int v = (int)s->mn; v <= (int)s->mx; v++) { CFStringRef str = cfs(s->fmt(v)); CFArrayAppendValue(arr, str); CFRelease(str); }
    }
    *(CFArrayRef*)out = arr; return noErr; }
  case kAudioUnitProperty_ParameterClumpName: {
    AudioUnitParameterNameInfo* ni = (AudioUnitParameterNameInfo*)out;
    const Model& md = C.models[curModel(a)];
    if (ni->inID < 1 || ni->inID > md.pages.size() || ni->inID > (UInt32)(NMACRO / 4)) return kAudioUnitErr_InvalidPropertyValue;
    ni->outName = cfs(md.pages[ni->inID - 1].name); return noErr; }
  case kAudioUnitProperty_Latency: *(Float64*)out = (Float64)latencyFrames(a->sr) / a->sr; return noErr;
  case kAudioUnitProperty_TailTime: *(Float64*)out = 0; return noErr;
  case kAudioUnitProperty_SupportedNumChannels: { AUChannelInfo* c = (AUChannelInfo*)out; c->inChannels = 0; c->outChannels = 2; return noErr; }
  case kAudioUnitProperty_MaximumFramesPerSlice: *(UInt32*)out = a->maxFrames; return noErr;
  case kAudioUnitProperty_LastRenderError: *(OSStatus*)out = noErr; return noErr;
  case kAudioUnitProperty_FactoryPresets: {
    CFMutableArrayRef arr = CFArrayCreateMutable(nullptr, (CFIndex)a->presets.size(), nullptr);
    for (auto& p : a->presets) CFArrayAppendValue(arr, &p);
    *(CFArrayRef*)out = arr; return noErr; }
  case kAudioUnitProperty_PresentPreset: {
    AUPreset* p = (AUPreset*)out; p->presetNumber = a->curPreset; p->presetName = a->curName ? a->curName : CFSTR("untitled"); CFRetain(p->presetName); return noErr; }
  case kAudioUnitProperty_RenderQuality: *(UInt32*)out = a->quality; return noErr;
  case kAudioUnitProperty_OfflineRender: *(UInt32*)out = a->offline; return noErr;
  case kAudioUnitProperty_ShouldAllocateBuffer: *(UInt32*)out = a->shouldAlloc; return noErr;
  case kAudioUnitProperty_ContextName: *(CFStringRef*)out = a->contextName; if (a->contextName) CFRetain(a->contextName); return noErr;
  case kMusicDeviceProperty_InstrumentCount: *(UInt32*)out = 0; return noErr;
  case kAudioUnitProperty_HostCallbacks: std::memset(out, 0, sizeof(HostCallbackInfo)); return noErr;
  }
  return kAudioUnitErr_InvalidProperty;
}

/* ---- 엔진 준비 (렌더 스레드 밖) ---- */
void prepareEngines(CapsAU* a) {
  if (a->local && a->engineSR == a->sr) return;
  Shared& S = shared();
  delete a->local; a->local = nullptr; delete a->remote; a->remote = nullptr;
  a->remote = new RemoteCore();
  std::string err;
  a->lat = latencyFrames(a->sr);
  if (!S.helper.empty() && a->remote->start(S.helper, S.res, S.worklet, a->sr, a->lat, 8.0, &err)) {
    a->local = new Core(S.cat, a->sr, "", ""); /* 네이티브만 */
    a->engineNote = "jsc helper pid " + std::to_string(a->remote->pid());
  } else {
    /* 도우미가 없으면 AU 안의 JSC(인터프리터, 느림) */
    delete a->remote; a->remote = nullptr;
    if (S.wkText.empty()) S.wkText = readFile(S.worklet);
    a->local = new Core(S.cat, a->sr, S.prelude, S.wkText);
    a->engineNote = "in-process jsc (" + err + ")";
  }
  a->engineSR = a->sr; a->needLoad = true;
}

/* ---- 컴포넌트 메서드 ---- */
OSStatus Initialize(void* self) {
  CapsAU* a = AU(self);
  if (!shared().ok) return kAudioUnitErr_FailedInitialization;
  prepareEngines(a);
  a->bufL.assign(a->maxFrames, 0); a->bufR.assign(a->maxFrames, 0);
  a->delay.init(a->lat, (int)a->maxFrames);
  a->queue.reserve(8192); a->work.reserve(8192);
  /* 지금 패치를 엔진에 다시 싣는다 (큐 앞에) */
  os_unfair_lock_lock(&a->plock); pushLoad(a); os_unfair_lock_unlock(&a->plock);
  a->initialized = true; return noErr;
}
OSStatus Uninitialize(void* self) { AU(self)->initialized = false; return noErr; }

OSStatus GetPropertyInfo(void* self, AudioUnitPropertyID id, AudioUnitScope scope, AudioUnitElement el, UInt32* outSize, Boolean* outWritable) {
  PInfo o; OSStatus r = propInfo(AU(self), id, scope, el, o); if (r) return r;
  if (outSize) *outSize = o.size; if (outWritable) *outWritable = o.writable; return noErr;
}
OSStatus GetProperty(void* self, AudioUnitPropertyID id, AudioUnitScope scope, AudioUnitElement el, void* outData, UInt32* ioSize) {
  CapsAU* a = AU(self); PInfo o; OSStatus r = propInfo(a, id, scope, el, o); if (r) return r;
  if (!ioSize) return kAudio_ParamError;
  if (!outData) { *ioSize = o.size; return noErr; }
  if (id == kAudioUnitProperty_HostCallbacks) return kAudioUnitErr_InvalidProperty; /* 쓰기 전용으로 둔다 */
  if (id == kAudioUnitProperty_ParameterClumpName) { if (*ioSize < o.size) return kAudioUnitErr_InvalidPropertyValue; return getProp(a, id, scope, el, outData); }
  if (*ioSize >= o.size) { r = getProp(a, id, scope, el, outData); if (!r) *ioSize = o.size; return r; }
  std::vector<uint8_t> tmp(std::max<UInt32>(o.size, 1)); r = getProp(a, id, scope, el, tmp.data()); if (r) return r;
  std::memcpy(outData, tmp.data(), *ioSize); return noErr;
}
OSStatus SetProperty(void* self, AudioUnitPropertyID id, AudioUnitScope scope, AudioUnitElement el, const void* in, UInt32 size) {
  CapsAU* a = AU(self);
  PInfo o; OSStatus r = propInfo(a, id, scope, el, o); if (r) return r;
  if (!o.writable) return kAudioUnitErr_PropertyNotWritable;
  if (!in) return kAudioUnitErr_InvalidPropertyValue;
  if (size < o.size) return kAudioUnitErr_InvalidPropertyValue;
  switch (id) {
  case kAudioUnitProperty_ClassInfo: {
    CFPropertyListRef pl = *(const CFPropertyListRef*)in;
    if (!pl || CFGetTypeID(pl) != CFDictionaryGetTypeID()) return kAudioUnitErr_InvalidPropertyValue;
    CFDictionaryRef d = (CFDictionaryRef)pl;
    auto getNum = [&](const char* k, SInt32& v) { CFStringRef ks = cfs(k); CFTypeRef t = CFDictionaryGetValue(d, ks); CFRelease(ks);
      return t && CFGetTypeID(t) == CFNumberGetTypeID() && CFNumberGetValue((CFNumberRef)t, kCFNumberSInt32Type, &v); };
    SInt32 ver, ty, st, mf;
    if (!getNum(kAUPresetVersionKey, ver) || ver != 0) return kAudioUnitErr_InvalidPropertyValue;
    if (!getNum(kAUPresetTypeKey, ty) || !getNum(kAUPresetSubtypeKey, st) || !getNum(kAUPresetManufacturerKey, mf)) return kAudioUnitErr_InvalidPropertyValue;
    if ((UInt32)ty != kAudioUnitType_MusicDevice || (UInt32)st != 'Caps' || (UInt32)mf != 'Yhk_') return kAudioUnitErr_InvalidPropertyValue;
    CFStringRef kd = cfs(kAUPresetDataKey); CFTypeRef data = CFDictionaryGetValue(d, kd); CFRelease(kd);
    if (!data || CFGetTypeID(data) != CFDataGetTypeID()) return kAudioUnitErr_InvalidPropertyValue;
    const std::string s((const char*)CFDataGetBytePtr((CFDataRef)data), (size_t)CFDataGetLength((CFDataRef)data));
    Patch np; if (!np.fromJSON(CAT(), s) && !np.fromLegacy(CAT(), s)) return kAudioUnitErr_InvalidPropertyValue;
    os_unfair_lock_lock(&a->plock); a->patch = np; pushLoad(a); os_unfair_lock_unlock(&a->plock);
    CFStringRef kn = cfs(kAUPresetNameKey); CFTypeRef nm = CFDictionaryGetValue(d, kn); CFRelease(kn);
    a->curPreset = -1; setName(a, nm && CFGetTypeID(nm) == CFStringGetTypeID() ? (CFStringRef)nm : CFSTR("untitled"));
    notifyModelChanged(a); notifyProp(a, kAudioUnitProperty_PresentPreset, kAudioUnitScope_Global, 0);
    return noErr; }
  case kAudioUnitProperty_StreamFormat: {
    const AudioStreamBasicDescription* f = (const AudioStreamBasicDescription*)in;
    if (f->mFormatID != kAudioFormatLinearPCM || f->mChannelsPerFrame != 2 || f->mBitsPerChannel != 32 || !(f->mFormatFlags & kAudioFormatFlagIsFloat) ||
        !(f->mFormatFlags & kAudioFormatFlagIsNonInterleaved) || f->mBytesPerFrame != 4 || f->mSampleRate <= 0) return kAudioUnitErr_FormatNotSupported;
    if (f->mSampleRate == a->sr) return noErr;
    if (a->initialized) return kAudioUnitErr_Initialized;
    a->sr = f->mSampleRate; notifyProp(a, kAudioUnitProperty_StreamFormat, scope, el); notifyProp(a, kAudioUnitProperty_SampleRate, scope, el); return noErr; }
  case kAudioUnitProperty_SampleRate: {
    const Float64 s = *(const Float64*)in; if (!(s > 0)) return kAudioUnitErr_InvalidPropertyValue;
    if (s == a->sr) return noErr; if (a->initialized) return kAudioUnitErr_Initialized;
    a->sr = s; notifyProp(a, kAudioUnitProperty_SampleRate, scope, el); notifyProp(a, kAudioUnitProperty_StreamFormat, scope, el); return noErr; }
  case kAudioUnitProperty_MaximumFramesPerSlice: {
    const UInt32 n = *(const UInt32*)in; if (n == 0) return kAudioUnitErr_InvalidPropertyValue;
    if (n == a->maxFrames) return noErr; if (a->initialized) return kAudioUnitErr_Initialized;
    a->maxFrames = n; notifyProp(a, kAudioUnitProperty_MaximumFramesPerSlice, kAudioUnitScope_Global, 0); return noErr; }
  case kAudioUnitProperty_PresentPreset: {
    const AUPreset* p = (const AUPreset*)in;
    if (p->presetNumber >= 0) {
      if (p->presetNumber >= (SInt32)a->presets.size()) return kAudioUnitErr_InvalidPropertyValue;
      loadFactory(a, (int)p->presetNumber); notifyModelChanged(a);
    } else { a->curPreset = (int)p->presetNumber; setName(a, p->presetName ? p->presetName : CFSTR("untitled")); }
    notifyProp(a, kAudioUnitProperty_PresentPreset, kAudioUnitScope_Global, 0); return noErr; }
  case kAudioUnitProperty_RenderQuality: a->quality = *(const UInt32*)in; return noErr;
  case kAudioUnitProperty_OfflineRender: a->offline = *(const UInt32*)in; return noErr;
  case kAudioUnitProperty_ShouldAllocateBuffer: a->shouldAlloc = *(const UInt32*)in; return noErr;
  case kAudioUnitProperty_HostCallbacks: { std::memset(&a->host, 0, sizeof a->host); std::memcpy(&a->host, in, std::min<size_t>(size, sizeof a->host)); return noErr; }
  case kAudioUnitProperty_ContextName: { CFStringRef s = *(const CFStringRef*)in; if (a->contextName) CFRelease(a->contextName); a->contextName = s; if (s) CFRetain(s); return noErr; }
  }
  return kAudioUnitErr_InvalidProperty;
}
OSStatus AddPropertyListener(void* self, AudioUnitPropertyID id, AudioUnitPropertyListenerProc proc, void* user) {
  AU(self)->listeners.push_back({id, proc, user}); return noErr;
}
OSStatus RemovePropertyListener(void* self, AudioUnitPropertyID id, AudioUnitPropertyListenerProc proc) {
  auto& L = AU(self)->listeners; L.erase(std::remove_if(L.begin(), L.end(), [&](const Listener& l) { return l.prop == id && l.proc == proc; }), L.end()); return noErr;
}
OSStatus RemovePropertyListenerWithUserData(void* self, AudioUnitPropertyID id, AudioUnitPropertyListenerProc proc, void* user) {
  auto& L = AU(self)->listeners; L.erase(std::remove_if(L.begin(), L.end(), [&](const Listener& l) { return l.prop == id && l.proc == proc && l.user == user; }), L.end()); return noErr;
}
OSStatus AddRenderNotify(void* self, AURenderCallback proc, void* user) { AU(self)->notifies.push_back({proc, user}); return noErr; }
OSStatus RemoveRenderNotify(void* self, AURenderCallback proc, void* user) {
  auto& N = AU(self)->notifies; N.erase(std::remove_if(N.begin(), N.end(), [&](const Notify& n) { return n.proc == proc && n.user == user; }), N.end()); return noErr;
}
OSStatus GetParameter(void* self, AudioUnitParameterID id, AudioUnitScope scope, AudioUnitElement el, AudioUnitParameterValue* out) {
  CapsAU* a = AU(self); if (scope != kAudioUnitScope_Global || el != 0) return kAudioUnitErr_InvalidScope; if (!out) return kAudio_ParamError;
  if (id > (UInt32)NMACRO) return kAudioUnitErr_InvalidParameter;
  os_unfair_lock_lock(&a->plock);
  const Model& md = CAT().models[a->patch.model];
  if (id == kModelParam) *out = (AudioUnitParameterValue)CAT().rank[a->patch.model];
  else { const int k = md.macroKey((int)id - 1); *out = k >= 0 ? (AudioUnitParameterValue)md.spec[k].clamp(a->patch.get(md, k)) : a->emptyVal[id]; }
  os_unfair_lock_unlock(&a->plock);
  return noErr;
}
OSStatus SetParameter(void* self, AudioUnitParameterID id, AudioUnitScope scope, AudioUnitElement el, AudioUnitParameterValue v, UInt32 off) {
  CapsAU* a = AU(self); if (scope != kAudioUnitScope_Global || el != 0) return kAudioUnitErr_InvalidScope;
  const Catalog& C = CAT();
  if (id == kModelParam) {
    const int r = std::max(0, std::min((int)C.order.size() - 1, (int)std::lround(v)));
    setModel(a, C.order[r]); return noErr;
  }
  if (id > (UInt32)NMACRO) return kAudioUnitErr_InvalidParameter;
  os_unfair_lock_lock(&a->plock);
  const Model& md = C.models[a->patch.model]; const int k = md.macroKey((int)id - 1);
  if (k >= 0) {
    const double x = md.spec[k].clamp(v);
    if (!(a->patch.v[k] == x)) { a->patch.v[k] = x; Cmd c; c.t = Cmd::PARAM; c.key = k; c.v = x; c.off = (int)off; pushCmd(a, c); }
  } else a->emptyVal[id] = std::max(0.f, std::min(1.f, v));
  os_unfair_lock_unlock(&a->plock);
  return noErr;
}
OSStatus ScheduleParameters(void* self, const AudioUnitParameterEvent* ev, UInt32 n) {
  for (UInt32 k = 0; k < n; k++) {
    const AudioUnitParameterEvent& e = ev[k];
    const AudioUnitParameterValue v = e.eventType == kParameterEvent_Immediate ? e.eventValues.immediate.value : e.eventValues.ramp.endValue;
    const UInt32 off = e.eventType == kParameterEvent_Immediate ? e.eventValues.immediate.bufferOffset : e.eventValues.ramp.startBufferOffset;
    OSStatus r = SetParameter(self, e.parameter, e.scope, e.element, v, off); if (r) return r;
  }
  return noErr;
}

/* ---- 렌더 ---- */
OSStatus Render(void* self, AudioUnitRenderActionFlags* flags, const AudioTimeStamp* ts, UInt32 bus, UInt32 frames, AudioBufferList* io) {
  CapsAU* a = AU(self);
  if (!a->initialized) return kAudioUnitErr_Uninitialized;
  if (bus != 0) return kAudioUnitErr_InvalidElement;
  if (frames > a->maxFrames) return kAudioUnitErr_TooManyFramesToProcess;
  if (!io || io->mNumberBuffers < 1) return kAudio_ParamError;
  AudioUnitRenderActionFlags f0 = flags ? *flags : 0;
  for (auto& n : a->notifies) { AudioUnitRenderActionFlags f = f0 | kAudioUnitRenderAction_PreRender; n.proc(n.user, &f, ts, bus, frames, io); }
  float* L = (float*)io->mBuffers[0].mData; float* R = io->mNumberBuffers > 1 ? (float*)io->mBuffers[1].mData : nullptr;
  if (!L) { L = a->bufL.data(); io->mBuffers[0].mData = L; }
  if (io->mNumberBuffers > 1 && !R) { R = a->bufR.data(); io->mBuffers[1].mData = R; }
  if (!R) R = a->bufR.data();
  io->mBuffers[0].mDataByteSize = frames * 4; if (io->mNumberBuffers > 1) io->mBuffers[1].mDataByteSize = frames * 4;
  Core* loc = a->local; RemoteCore* rem = a->remote && a->remote->ok() ? a->remote : nullptr;
  /* 명령 */
  a->work.clear();
  if (os_unfair_lock_trylock(&a->qlock)) { a->work.swap(a->queue); os_unfair_lock_unlock(&a->qlock); }
  std::stable_sort(a->work.begin(), a->work.end(), [](const Cmd& x, const Cmd& y) { return (x.t == Cmd::LOAD ? -1 : x.off) < (y.t == Cmd::LOAD ? -1 : y.off); });
  /* 호스트 템포와 재생 상태 (트래커) */
  if (a->host.beatAndTempoProc) { Float64 beat = 0, tempo = 0; if (a->host.beatAndTempoProc(a->host.hostUserData, &beat, &tempo) == noErr && tempo > 0 && std::fabs(tempo - a->lastTempo) > 1e-3) {
    a->lastTempo = tempo; loc->setBpm(tempo); if (rem) rem->bpm(tempo); } }
  bool playChanged = false;
  if (a->host.transportStateProc) { Boolean playing = false, changed = false; Float64 pos = 0; Boolean cyc = false; Float64 cs = 0, ce = 0;
    if (a->host.transportStateProc(a->host.hostUserData, &playing, &changed, &pos, &cyc, &cs, &ce) == noErr && (bool)playing != a->lastPlaying) { a->lastPlaying = playing; playChanged = true; } }
  for (Cmd& c : a->work) {
    const int off = std::max(0, std::min((int)frames - 1, c.off));
    switch (c.t) {
    case Cmd::LOAD: {
      const bool nat = c.load->native || !rem;
      if (nat && !a->activeNative) a->delay.clear();
      if (!nat && a->activeNative) a->muteRemote = a->lat;
      a->activeNative = nat;
      if (a->activeNative) { loc->load(c.load->p); if (rem) rem->midi(0xB0, 120, 0, 0); }
      else { rem->load(c.load->json); loc->reset(); }
      delete c.load; c.load = nullptr; break; }
    case Cmd::PARAM: if (a->activeNative) loc->param(c.key, c.v); else rem->param(c.key, c.v); break;
    case Cmd::MIDI: if (a->activeNative) loc->midi(c.st, c.d1, c.d2, off); else rem->midi(c.st, c.d1, c.d2, off); break;
    case Cmd::RESET: loc->reset(); if (rem) rem->reset(); break;
    }
  }
  a->work.clear();
  if (playChanged) { if (a->activeNative) loc->transport(a->lastPlaying, 0); else rem->transport(a->lastPlaying, 0); }
  if (a->activeNative) { loc->process(L, R, (int)frames); a->delay.run(L, R, (int)frames); }
  else {
    /* 필요한 오디오(지연 L 앞의 요청들)를 실시간이면 버퍼 길이의 75%까지, 오프라인(바운스)이면 넉넉히 기다린다 */
    const double ms = a->offline ? 2000.0 : std::max(.5, frames / a->sr * 1000 * .75);
    rem->process(L, R, (int)frames, ms);
    if (a->muteRemote > 0) { const int k = std::min((int)frames, a->muteRemote); std::fill(L, L + k, 0.f); std::fill(R, R + k, 0.f); a->muteRemote -= k; }
  }
  if (flags) *flags &= ~kAudioUnitRenderAction_OutputIsSilence;
  for (auto& n : a->notifies) { AudioUnitRenderActionFlags f = f0 | kAudioUnitRenderAction_PostRender; n.proc(n.user, &f, ts, bus, frames, io); }
  return noErr;
}
OSStatus Reset(void* self, AudioUnitScope, AudioUnitElement) {
  CapsAU* a = AU(self);
  os_unfair_lock_lock(&a->qlock);
  /* 쌓인 MIDI는 버리고 모델/파라미터 명령은 남긴다 */
  a->queue.erase(std::remove_if(a->queue.begin(), a->queue.end(), [](const Cmd& c) { return c.t == Cmd::MIDI; }), a->queue.end());
  Cmd c; c.t = Cmd::RESET; a->queue.push_back(c);
  os_unfair_lock_unlock(&a->qlock);
  return noErr;
}
OSStatus MIDIEvent(void* self, UInt32 status, UInt32 d1, UInt32 d2, UInt32 off) {
  CapsAU* a = AU(self); const UInt32 st = status & 0xF0;
  if (st != 0x80 && st != 0x90 && st != 0xB0 && st != 0xE0) return noErr;
  Cmd c; c.t = Cmd::MIDI; c.st = (uint8_t)status; c.d1 = (uint8_t)(d1 & 127); c.d2 = (uint8_t)(d2 & 127); c.off = (int)off;
  pushCmd(a, c); return noErr;
}
OSStatus SysEx(void*, const UInt8*, UInt32) { return noErr; }

OSStatus Open(void* self, AudioComponentInstance ci) {
  CapsAU* a = AU(self); a->ci = ci;
  Shared& S = shared();
  if (!S.ok) return kAudioUnitErr_FailedInitialization;
  const Catalog& C = S.cat;
  for (int m : C.order) for (size_t p = 0; p < C.models[m].pre.size(); p++) {
    const std::string nm = C.models[m].name + ": " + C.models[m].pre[p].name;
    AUPreset pr; pr.presetNumber = (SInt32)a->presets.size(); pr.presetName = cfs(nm);
    a->presets.push_back(pr); a->presetMap.push_back({m, (int)p});
  }
  /* 처음 모델: tb-303 init (예전 판과 같게), 없으면 목록 맨 앞 */
  int first = 0; const int tb = C.find("tb303");
  for (size_t i = 0; i < a->presetMap.size(); i++) if (a->presetMap[i].first == (tb >= 0 ? tb : C.order[0]) && a->presetMap[i].second == 0) first = (int)i;
  loadFactory(a, first);
  return noErr;
}
OSStatus Close(void* self) {
  CapsAU* a = AU(self);
  for (auto& p : a->presets) CFRelease(p.presetName);
  if (a->curName) CFRelease(a->curName); if (a->contextName) CFRelease(a->contextName);
  for (auto& c : a->queue) delete c.load;
  delete a->remote; delete a->local; delete a; return noErr;
}
AudioComponentMethod Lookup(SInt16 sel) {
  switch (sel) {
  case kAudioUnitInitializeSelect: return (AudioComponentMethod)Initialize;
  case kAudioUnitUninitializeSelect: return (AudioComponentMethod)Uninitialize;
  case kAudioUnitGetPropertyInfoSelect: return (AudioComponentMethod)GetPropertyInfo;
  case kAudioUnitGetPropertySelect: return (AudioComponentMethod)GetProperty;
  case kAudioUnitSetPropertySelect: return (AudioComponentMethod)SetProperty;
  case kAudioUnitAddPropertyListenerSelect: return (AudioComponentMethod)AddPropertyListener;
  case kAudioUnitRemovePropertyListenerSelect: return (AudioComponentMethod)RemovePropertyListener;
  case kAudioUnitRemovePropertyListenerWithUserDataSelect: return (AudioComponentMethod)RemovePropertyListenerWithUserData;
  case kAudioUnitAddRenderNotifySelect: return (AudioComponentMethod)AddRenderNotify;
  case kAudioUnitRemoveRenderNotifySelect: return (AudioComponentMethod)RemoveRenderNotify;
  case kAudioUnitGetParameterSelect: return (AudioComponentMethod)GetParameter;
  case kAudioUnitSetParameterSelect: return (AudioComponentMethod)SetParameter;
  case kAudioUnitScheduleParametersSelect: return (AudioComponentMethod)ScheduleParameters;
  case kAudioUnitRenderSelect: return (AudioComponentMethod)Render;
  case kAudioUnitResetSelect: return (AudioComponentMethod)Reset;
  case kMusicDeviceMIDIEventSelect: return (AudioComponentMethod)MIDIEvent;
  case kMusicDeviceSysExSelect: return (AudioComponentMethod)SysEx;
  default: return nullptr;
  }
}

} // namespace

extern "C" __attribute__((visibility("default"))) void* CapsuleFactory(const AudioComponentDescription*) {
  CapsAU* a = new CapsAU();
  a->iface.Open = Open; a->iface.Close = Close; a->iface.Lookup = Lookup; a->iface.reserved = nullptr;
  return &a->iface;
}
