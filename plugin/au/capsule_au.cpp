/* capsule AUv2 악기 (aumu Caps Yhk_)
   AudioComponentPlugInInterface C API에 직접 맞춰 쓴다(Apple AU SDK 클래스 없이).
   - 출력 버스 1개, 스테레오 float32 비인터리브. 입력 없음
   - 파라미터: 0 = model(6개 모델), (모델번호+1)*1000 + i = 그 모델의 i번째 파라미터(defs.js 패널 단위)
   - 팩토리 프리셋 = 모든 모델 프리셋, ClassInfo로 상태 저장/복원
   - MIDI: 노트 온/오프(벨로시티 100 이상 = 액센트), 피치 벤드(±2반음, 웹 앱과 같음), 모듈레이션 휠(CC1), CC120/121/123 */
#include <AudioToolbox/AudioToolbox.h>
#include <AudioUnit/AudioUnit.h>
#include <CoreFoundation/CoreFoundation.h>
#include <os/lock.h>
#include <atomic>
#include <cmath>
#include <cstdio>
#include <cstring>
#include <string>
#include <vector>
#include <algorithm>
#include "../dsp/synth.h"

using namespace caps;

namespace {

const UInt32 kModelParam = 0;
inline UInt32 pid(int m, int i) { return (UInt32)((m + 1) * 1000 + i); }
inline bool splitPid(UInt32 id, int& m, int& i) {
  if (id < 1000) return false; m = (int)(id / 1000) - 1; i = (int)(id % 1000);
  return m >= 0 && m < NMODELS && i < MODELS[m]->nparam;
}
/* 웹 앱에서 액센트는 시퀀서 스텝에만 있다. MIDI로는 벨로시티 100 이상을 액센트로 본다(TB-303만 씀) */
const UInt32 kAccentVel = 100;
const char* const SHORT[NMODELS] = {"303", "mini", "juno", "101", "ms20", "dx7"};

struct Listener { AudioUnitPropertyID prop; AudioUnitPropertyListenerProc proc; void* user; };
struct Notify { AURenderCallback proc; void* user; };

struct CapsAU {
  AudioComponentPlugInInterface iface; /* 반드시 첫 멤버 */
  AudioComponentInstance ci = nullptr;
  Synth* synth = nullptr;
  double sr = 44100;
  UInt32 maxFrames = 1156;
  bool initialized = false;
  UInt32 shouldAlloc = 1, offline = 0, quality = 127;
  std::vector<float> bufL, bufR;
  std::vector<Listener> listeners;
  std::vector<Notify> notifies;
  os_unfair_lock qlock = OS_UNFAIR_LOCK_INIT;
  std::vector<Event> queue, work;
  std::atomic<int> modelParam{0};
  std::atomic<bool> resetPending{false};
  /* 프리셋 */
  std::vector<AUPreset> presets;
  std::vector<std::pair<int, int>> presetMap;
  int curPreset = 0; CFStringRef curName = nullptr;
  CFStringRef contextName = nullptr;
};

inline CapsAU* AU(void* self) { return (CapsAU*)self; }

void notifyProp(CapsAU* a, AudioUnitPropertyID prop, AudioUnitScope scope, AudioUnitElement el) {
  for (auto& l : a->listeners) if (l.prop == prop) l.proc(l.user, a->ci, prop, scope, el);
}
void notifyAllParams(CapsAU* a) {
  AudioUnitParameter p = {a->ci, kAUParameterListener_AnyParameter, kAudioUnitScope_Global, 0};
  AUParameterListenerNotify(nullptr, nullptr, &p);
}
void setName(CapsAU* a, CFStringRef s) { if (a->curName) CFRelease(a->curName); a->curName = s; if (s) CFRetain(s); }

void loadFactory(CapsAU* a, int idx) {
  if (idx < 0 || idx >= (int)a->presetMap.size()) return;
  const int m = a->presetMap[idx].first, p = a->presetMap[idx].second;
  a->synth->loadPreset(m, p); a->modelParam = m; a->curPreset = idx; setName(a, a->presets[idx].presetName);
}

AudioStreamBasicDescription makeFormat(double sr) {
  AudioStreamBasicDescription f = {};
  f.mSampleRate = sr; f.mFormatID = kAudioFormatLinearPCM;
  f.mFormatFlags = kAudioFormatFlagsNativeFloatPacked | kAudioFormatFlagIsNonInterleaved;
  f.mBytesPerPacket = 4; f.mFramesPerPacket = 1; f.mBytesPerFrame = 4; f.mChannelsPerFrame = 2; f.mBitsPerChannel = 32;
  return f;
}

/* ---- 상태 저장: "모델id.키=값" 줄 목록 ---- */
std::string saveState(CapsAU* a) {
  std::string s = "capsule 1\n"; char buf[256];
  std::snprintf(buf, sizeof buf, "model=%s\n", MODELS[a->modelParam.load()]->id); s += buf;
  for (int m = 0; m < NMODELS; m++) for (int i = 0; i < MODELS[m]->nparam; i++) {
    std::snprintf(buf, sizeof buf, "%s.%s=%.10g\n", MODELS[m]->id, MODELS[m]->spec[i].key, a->synth->P[m][i]); s += buf;
  }
  return s;
}
void loadState(CapsAU* a, const char* d, size_t n) {
  std::string s(d, n); size_t pos = 0;
  while (pos < s.size()) {
    size_t e = s.find('\n', pos); if (e == std::string::npos) e = s.size();
    std::string line = s.substr(pos, e - pos); pos = e + 1;
    size_t eq = line.find('='); if (eq == std::string::npos) continue;
    std::string k = line.substr(0, eq), v = line.substr(eq + 1);
    if (k == "model") { for (int m = 0; m < NMODELS; m++) if (v == MODELS[m]->id) a->modelParam = m; continue; }
    size_t dot = k.find('.'); if (dot == std::string::npos) continue;
    std::string mid = k.substr(0, dot), key = k.substr(dot + 1);
    for (int m = 0; m < NMODELS; m++) if (mid == MODELS[m]->id) { int i = a->synth->paramIndex(m, key.c_str()); if (i >= 0) a->synth->P[m][i] = std::atof(v.c_str()); }
  }
}

/* ---- 파라미터 정보 ---- */
bool isIndexed(const ParamSpec& s) { return !std::strcmp(s.curve, "sel") || !std::strcmp(s.curve, "int"); }
CFArrayRef valueStrings(const ParamSpec& s) {
  if (std::strcmp(s.curve, "sel")) return nullptr;
  CFMutableArrayRef arr = CFArrayCreateMutable(nullptr, 0, &kCFTypeArrayCallBacks);
  for (int v = (int)s.mn; v <= (int)s.mx; v++) {
    char b[32]; const char* t = v >= 0 && v < s.nopt ? s.opt[v] : nullptr; if (!t || !*t) { std::snprintf(b, sizeof b, "%d", v); t = b; }
    CFStringRef str = CFStringCreateWithCString(nullptr, t, kCFStringEncodingUTF8); CFArrayAppendValue(arr, str); CFRelease(str);
  }
  return arr;
}
OSStatus paramInfo(UInt32 id, AudioUnitParameterInfo& info) {
  std::memset(&info, 0, sizeof info);
  info.flags = kAudioUnitParameterFlag_IsReadable | kAudioUnitParameterFlag_IsWritable | kAudioUnitParameterFlag_HasCFNameString | kAudioUnitParameterFlag_CFNameRelease;
  if (id == kModelParam) {
    std::strncpy(info.name, "model", sizeof info.name - 1);
    info.cfNameString = CFStringCreateWithCString(nullptr, "model", kCFStringEncodingUTF8);
    info.unit = kAudioUnitParameterUnit_Indexed; info.minValue = 0; info.maxValue = NMODELS - 1; info.defaultValue = 0;
    return noErr;
  }
  int m, i; if (!splitPid(id, m, i)) return kAudioUnitErr_InvalidParameter;
  const ParamSpec& s = MODELS[m]->spec[i];
  std::string nm = std::string(SHORT[m]) + " " + s.label;
  std::strncpy(info.name, nm.c_str(), sizeof info.name - 1);
  info.cfNameString = CFStringCreateWithCString(nullptr, nm.c_str(), kCFStringEncodingUTF8);
  info.flags |= kAudioUnitParameterFlag_HasClump; info.clumpID = (UInt32)(m + 1);
  info.minValue = (AudioUnitParameterValue)s.mn; info.maxValue = (AudioUnitParameterValue)s.mx; info.defaultValue = (AudioUnitParameterValue)MODELS[m]->presets[i];
  const std::string k = s.key;
  if (isIndexed(s)) info.unit = kAudioUnitParameterUnit_Indexed;
  else if (k == "tune" || k == "v2p" || k == "o2f" || k == "o3f") info.unit = kAudioUnitParameterUnit_RelativeSemiTones;
  else if (k == "gl" && m == E_DX7) { info.unit = kAudioUnitParameterUnit_Seconds; info.flags |= kAudioUnitParameterFlag_DisplaySquared; }
  else info.unit = kAudioUnitParameterUnit_Generic;
  return noErr;
}
double clampParam(int m, int i, double v) {
  const ParamSpec& s = MODELS[m]->spec[i]; if (!(v == v)) v = s.def;
  v = std::max(s.mn, std::min(s.mx, v)); if (isIndexed(s)) v = std::round(v); return v;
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
  case kAudioUnitProperty_ParameterList: {
    UInt32 n = 1; for (int m = 0; m < NMODELS; m++) n += MODELS[m]->nparam;
    o = {scope == kAudioUnitScope_Global ? n * (UInt32)sizeof(AudioUnitParameterID) : 0u, false}; return noErr; }
  case kAudioUnitProperty_ParameterInfo: if (scope != kAudioUnitScope_Global) return kAudioUnitErr_InvalidParameter; o = {sizeof(AudioUnitParameterInfo), false}; return noErr;
  case kAudioUnitProperty_ParameterValueStrings: {
    if (scope != kAudioUnitScope_Global) return kAudioUnitErr_InvalidProperty;
    if (el == kModelParam) { o = {sizeof(CFArrayRef), false}; return noErr; }
    int m, i; if (!splitPid(el, m, i)) return kAudioUnitErr_InvalidParameter;
    if (std::strcmp(MODELS[m]->spec[i].curve, "sel")) return kAudioUnitErr_InvalidProperty;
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
  (void)a;
}

OSStatus getProp(CapsAU* a, AudioUnitPropertyID id, AudioUnitScope scope, AudioUnitElement el, void* out) {
  switch (id) {
  case kAudioUnitProperty_ClassInfo: {
    CFMutableDictionaryRef d = CFDictionaryCreateMutable(nullptr, 0, &kCFTypeDictionaryKeyCallBacks, &kCFTypeDictionaryValueCallBacks);
    auto putNum = [&](const char* k, SInt32 v) { CFStringRef ks = CFStringCreateWithCString(nullptr, k, kCFStringEncodingUTF8); CFNumberRef n = CFNumberCreate(nullptr, kCFNumberSInt32Type, &v); CFDictionarySetValue(d, ks, n); CFRelease(n); CFRelease(ks); };
    putNum(kAUPresetVersionKey, 0); putNum(kAUPresetTypeKey, (SInt32)kAudioUnitType_MusicDevice); putNum(kAUPresetSubtypeKey, (SInt32)'Caps'); putNum(kAUPresetManufacturerKey, (SInt32)'Yhk_');
    std::string st = saveState(a); CFDataRef data = CFDataCreate(nullptr, (const UInt8*)st.data(), (CFIndex)st.size());
    CFStringRef kd = CFStringCreateWithCString(nullptr, kAUPresetDataKey, kCFStringEncodingUTF8); CFDictionarySetValue(d, kd, data); CFRelease(kd); CFRelease(data);
    CFStringRef kn = CFStringCreateWithCString(nullptr, kAUPresetNameKey, kCFStringEncodingUTF8); CFDictionarySetValue(d, kn, a->curName ? a->curName : CFSTR("untitled")); CFRelease(kn);
    *(CFPropertyListRef*)out = d; return noErr; }
  case kAudioUnitProperty_StreamFormat: *(AudioStreamBasicDescription*)out = makeFormat(a->sr); return noErr;
  case kAudioUnitProperty_SampleRate: *(Float64*)out = a->sr; return noErr;
  case kAudioUnitProperty_ElementCount: *(UInt32*)out = scope == kAudioUnitScope_Output ? 1 : scope == kAudioUnitScope_Global ? 1 : 0; return noErr;
  case kAudioUnitProperty_ParameterList: {
    if (scope != kAudioUnitScope_Global) return noErr;
    AudioUnitParameterID* p = (AudioUnitParameterID*)out; int n = 0; p[n++] = kModelParam;
    for (int m = 0; m < NMODELS; m++) for (int i = 0; i < MODELS[m]->nparam; i++) p[n++] = pid(m, i);
    return noErr; }
  case kAudioUnitProperty_ParameterInfo: return paramInfo(el, *(AudioUnitParameterInfo*)out);
  case kAudioUnitProperty_ParameterValueStrings: {
    if (el == kModelParam) {
      CFMutableArrayRef arr = CFArrayCreateMutable(nullptr, 0, &kCFTypeArrayCallBacks);
      for (int m = 0; m < NMODELS; m++) { CFStringRef s = CFStringCreateWithCString(nullptr, MODELS[m]->name, kCFStringEncodingUTF8); CFArrayAppendValue(arr, s); CFRelease(s); }
      *(CFArrayRef*)out = arr; return noErr;
    }
    int m, i; splitPid(el, m, i); *(CFArrayRef*)out = valueStrings(MODELS[m]->spec[i]); return noErr; }
  case kAudioUnitProperty_ParameterClumpName: {
    AudioUnitParameterNameInfo* ni = (AudioUnitParameterNameInfo*)out;
    if (ni->inID < 1 || ni->inID > (UInt32)NMODELS) return kAudioUnitErr_InvalidPropertyValue;
    ni->outName = CFStringCreateWithCString(nullptr, MODELS[ni->inID - 1]->name, kCFStringEncodingUTF8); return noErr; }
  case kAudioUnitProperty_Latency: case kAudioUnitProperty_TailTime: *(Float64*)out = 0; return noErr;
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

/* ---- 컴포넌트 메서드 ---- */
OSStatus Initialize(void* self) {
  CapsAU* a = AU(self);
  if (a->synth->SR != a->sr) {
    Synth* ns = new Synth(a->sr); std::memcpy(ns->P, a->synth->P, sizeof ns->P); delete a->synth; a->synth = ns;
  }
  a->synth->setModel(a->modelParam);
  a->bufL.assign(a->maxFrames, 0); a->bufR.assign(a->maxFrames, 0);
  a->queue.reserve(4096); a->work.reserve(4096);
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
  /* 작은 버퍼: 임시로 만들어 앞부분만 복사 (AUPlugInDispatch와 같은 방식) */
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
    auto getNum = [&](const char* k, SInt32& v) { CFStringRef ks = CFStringCreateWithCString(nullptr, k, kCFStringEncodingUTF8); CFTypeRef t = CFDictionaryGetValue(d, ks); CFRelease(ks);
      return t && CFGetTypeID(t) == CFNumberGetTypeID() && CFNumberGetValue((CFNumberRef)t, kCFNumberSInt32Type, &v); };
    SInt32 ver, ty, st, mf;
    if (!getNum(kAUPresetVersionKey, ver) || ver != 0) return kAudioUnitErr_InvalidPropertyValue;
    if (!getNum(kAUPresetTypeKey, ty) || !getNum(kAUPresetSubtypeKey, st) || !getNum(kAUPresetManufacturerKey, mf)) return kAudioUnitErr_InvalidPropertyValue;
    if ((UInt32)ty != kAudioUnitType_MusicDevice || (UInt32)st != 'Caps' || (UInt32)mf != 'Yhk_') return kAudioUnitErr_InvalidPropertyValue;
    CFStringRef kd = CFStringCreateWithCString(nullptr, kAUPresetDataKey, kCFStringEncodingUTF8); CFTypeRef data = CFDictionaryGetValue(d, kd); CFRelease(kd);
    if (!data || CFGetTypeID(data) != CFDataGetTypeID()) return kAudioUnitErr_InvalidPropertyValue;
    loadState(a, (const char*)CFDataGetBytePtr((CFDataRef)data), (size_t)CFDataGetLength((CFDataRef)data));
    CFStringRef kn = CFStringCreateWithCString(nullptr, kAUPresetNameKey, kCFStringEncodingUTF8); CFTypeRef nm = CFDictionaryGetValue(d, kn); CFRelease(kn);
    a->curPreset = -1; setName(a, nm && CFGetTypeID(nm) == CFStringGetTypeID() ? (CFStringRef)nm : CFSTR("untitled"));
    notifyAllParams(a); notifyProp(a, kAudioUnitProperty_PresentPreset, kAudioUnitScope_Global, 0);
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
    if (p->presetNumber >= 0) { if (p->presetNumber >= (SInt32)a->presets.size()) return kAudioUnitErr_InvalidPropertyValue; loadFactory(a, (int)p->presetNumber); notifyAllParams(a); }
    else { a->curPreset = (int)p->presetNumber; setName(a, p->presetName ? p->presetName : CFSTR("untitled")); }
    notifyProp(a, kAudioUnitProperty_PresentPreset, kAudioUnitScope_Global, 0); return noErr; }
  case kAudioUnitProperty_RenderQuality: a->quality = *(const UInt32*)in; return noErr;
  case kAudioUnitProperty_OfflineRender: a->offline = *(const UInt32*)in; return noErr;
  case kAudioUnitProperty_ShouldAllocateBuffer: a->shouldAlloc = *(const UInt32*)in; return noErr;
  case kAudioUnitProperty_HostCallbacks: return noErr;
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
  if (id == kModelParam) { *out = (AudioUnitParameterValue)a->modelParam.load(); return noErr; }
  int m, i; if (!splitPid(id, m, i)) return kAudioUnitErr_InvalidParameter;
  *out = (AudioUnitParameterValue)a->synth->P[m][i]; return noErr;
}
OSStatus SetParameter(void* self, AudioUnitParameterID id, AudioUnitScope scope, AudioUnitElement el, AudioUnitParameterValue v, UInt32) {
  CapsAU* a = AU(self); if (scope != kAudioUnitScope_Global || el != 0) return kAudioUnitErr_InvalidScope;
  if (id == kModelParam) { int m = (int)std::lround(v); a->modelParam = std::max(0, std::min(NMODELS - 1, m)); return noErr; }
  int m, i; if (!splitPid(id, m, i)) return kAudioUnitErr_InvalidParameter;
  a->synth->P[m][i] = clampParam(m, i, v); return noErr;
}
OSStatus ScheduleParameters(void* self, const AudioUnitParameterEvent* ev, UInt32 n) {
  for (UInt32 k = 0; k < n; k++) {
    const AudioUnitParameterEvent& e = ev[k];
    const AudioUnitParameterValue v = e.eventType == kParameterEvent_Immediate ? e.eventValues.immediate.value : e.eventValues.ramp.endValue;
    OSStatus r = SetParameter(self, e.parameter, e.scope, e.element, v, 0); if (r) return r;
  }
  return noErr;
}
void pushEvent(CapsAU* a, const Event& e) {
  os_unfair_lock_lock(&a->qlock); if (a->queue.size() < 4096) a->queue.push_back(e); os_unfair_lock_unlock(&a->qlock);
}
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
  /* 대기 중인 이벤트 */
  a->work.clear();
  if (os_unfair_lock_trylock(&a->qlock)) { a->work.swap(a->queue); os_unfair_lock_unlock(&a->qlock); }
  if (a->resetPending.exchange(false)) a->synth->resetState(); /* 큐의 이벤트는 Reset 뒤에 온 것만 남아 있다 */
  for (auto& e : a->work) e.off = std::min<int>(e.off, (int)frames - 1);
  std::stable_sort(a->work.begin(), a->work.end(), [](const Event& x, const Event& y) { return x.off < y.off; });
  const int m = a->modelParam.load(); if (m != a->synth->model) a->synth->setModel(m);
  a->synth->process(L, R, (int)frames, a->work.data(), (int)a->work.size());
  a->work.clear();
  if (flags) *flags &= ~kAudioUnitRenderAction_OutputIsSilence;
  for (auto& n : a->notifies) { AudioUnitRenderActionFlags f = f0 | kAudioUnitRenderAction_PostRender; n.proc(n.user, &f, ts, bus, frames, io); }
  return noErr;
}
OSStatus Reset(void* self, AudioUnitScope, AudioUnitElement) {
  CapsAU* a = AU(self); os_unfair_lock_lock(&a->qlock); a->queue.clear(); os_unfair_lock_unlock(&a->qlock); a->resetPending = true; return noErr;
}
OSStatus MIDIEvent(void* self, UInt32 status, UInt32 d1, UInt32 d2, UInt32 off) {
  CapsAU* a = AU(self); Event e; e.off = (int)off; const UInt32 st = status & 0xF0;
  if (st == 0x90 && d2 > 0) { e.type = Event::ON; e.note = (int)d1; e.vel = d2 / 127.0; e.ac = d2 >= kAccentVel; }
  else if (st == 0x80 || st == 0x90) { e.type = Event::OFF; e.note = (int)d1; }
  else if (st == 0xE0) { e.type = Event::BEND; e.val = ((((d2 & 127) << 7) | (d1 & 127)) / 8192.0 - 1) * 2; } /* 웹 앱과 같이 ±2반음 */
  else if (st == 0xB0) {
    if (d1 == 1) { e.type = Event::MW; e.val = d2 / 127.0; }
    else if (d1 == 123) { e.type = Event::SOFT; }      /* all notes off */
    else if (d1 == 120) { e.type = Event::PANIC; }                     /* all sound off */
    else if (d1 == 121) { Event b; b.off = e.off; b.type = Event::BEND; b.val = 0; pushEvent(a, b); e.type = Event::MW; e.val = 0; }
    else return noErr;
  } else return noErr;
  pushEvent(a, e); return noErr;
}
OSStatus SysEx(void*, const UInt8*, UInt32) { return noErr; }

OSStatus Open(void* self, AudioComponentInstance ci) {
  CapsAU* a = AU(self); a->ci = ci; a->synth = new Synth(a->sr);
  for (int m = 0; m < NMODELS; m++) for (int p = 0; p < MODELS[m]->npreset; p++) {
    std::string nm = std::string(MODELS[m]->name) + ": " + MODELS[m]->presetNames[p];
    AUPreset pr; pr.presetNumber = (SInt32)a->presets.size(); pr.presetName = CFStringCreateWithCString(nullptr, nm.c_str(), kCFStringEncodingUTF8);
    a->presets.push_back(pr); a->presetMap.push_back({m, p});
  }
  loadFactory(a, 0);
  return noErr;
}
OSStatus Close(void* self) {
  CapsAU* a = AU(self);
  for (auto& p : a->presets) CFRelease(p.presetName);
  if (a->curName) CFRelease(a->curName); if (a->contextName) CFRelease(a->contextName);
  delete a->synth; delete a; return noErr;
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
