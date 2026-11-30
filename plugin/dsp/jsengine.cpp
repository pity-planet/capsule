#include "jsengine.h"
#include <JavaScriptCore/JavaScript.h>
#include <cstdio>
#include <vector>

namespace caps {

namespace {
std::string toStd(JSContextRef ctx, JSValueRef v) {
  if (!v) return std::string();
  JSStringRef s = JSValueToStringCopy(ctx, v, nullptr); if (!s) return std::string();
  const size_t n = JSStringGetMaximumUTF8CStringSize(s); std::vector<char> b(n + 1);
  JSStringGetUTF8CString(s, b.data(), n + 1); JSStringRelease(s); return std::string(b.data());
}
/* C++가 부르는 도우미. worklet.js와 prelude.js 다음에 실행한다 */
const char* const API = R"JS(
var __S = new __P.synth();
var __I = [[]], __O = [[__L, __R]];
function __reset() { __S = new __P.synth(); }
function __blk(t) { currentTime = t; __S.process(__I, __O); }
function __load(e, json, samp, trk) {
  __S.msg({t: 'eng', e: e, p: JSON.parse(json)});
  if (samp) __S.msg({t: 'reg', r: samp === 'drum' ? defaultDrumKit() : defaultSample()});
  if (trk) __S.msg({t: 'song', s: demoMod()});
}
function __p(k, v) { __S.msg({t: 'p', k: k, v: v}); }
function __ev(on, n, v, at, ac, sl) { if (on) __S.msg({t: 'ev', k: 'on', n: n, v: v, at: at, ac: ac ? 1 : 0, sl: !!sl}); else __S.msg({t: 'ev', k: 'off', n: n, at: at}); }
function __tr(on, at) { __S.msg({t: 'ev', k: on ? 'tplay' : 'tstop', at: at}); }
function __ctl(w, v) { if (w === 0) __S.msg({t: 'bend', v: v}); else if (w === 1) __S.msg({t: 'mw', v: v}); else if (w === 2) __S.msg({t: 'panic'}); else __S.msg({t: 'soft'}); }
function __nv() { return __S.vs.length; }
)JS";
} // namespace

struct JSEngine::Impl {
  JSGlobalContextRef ctx = nullptr;
  std::vector<JSValueRef> keys;
  JSObjectRef fBlk = nullptr, fLoad = nullptr, fP = nullptr, fEv = nullptr, fTr = nullptr, fCtl = nullptr, fNv = nullptr, fSeed = nullptr, fReset = nullptr;
  JSObjectRef fn(const char* name) {
    JSStringRef s = JSStringCreateWithUTF8CString(name);
    JSValueRef v = JSObjectGetProperty(ctx, JSContextGetGlobalObject(ctx), s, nullptr); JSStringRelease(s);
    if (!v || !JSValueIsObject(ctx, v)) return nullptr;
    JSObjectRef o = JSValueToObject(ctx, v, nullptr); JSValueProtect(ctx, o); return o;
  }
  bool run(const std::string& src, const char* url, std::string& err) {
    JSStringRef s = JSStringCreateWithUTF8CString(src.c_str()); JSStringRef u = JSStringCreateWithUTF8CString(url);
    JSValueRef exc = nullptr; JSEvaluateScript(ctx, s, nullptr, u, 1, &exc); JSStringRelease(s); JSStringRelease(u);
    if (exc) { err = std::string(url) + ": " + toStd(ctx, exc); return false; }
    return true;
  }
  void setGlobal(const char* name, JSValueRef v) {
    JSStringRef s = JSStringCreateWithUTF8CString(name);
    JSObjectSetProperty(ctx, JSContextGetGlobalObject(ctx), s, v, kJSPropertyAttributeNone, nullptr); JSStringRelease(s);
  }
};

JSEngine::JSEngine(double sr, const std::string& prelude, const std::string& worklet) : sr_(sr) {
  d_ = new Impl();
  d_->ctx = JSGlobalContextCreate(nullptr);
  if (!d_->ctx) { err_ = "JSGlobalContextCreate failed"; return; }
  char shim[1024];
  std::snprintf(shim, sizeof shim,
    "var sampleRate = %.17g; var currentTime = 0; var __P = {};\n"
    "function registerProcessor(n, c) { __P[n] = c; }\n"
    "class AudioWorkletProcessor { constructor() { this.port = {postMessage() {}, onmessage: null}; } }\n", sr);
  /* 출력 버퍼: C++ 배열을 복사 없이 감싼 Float32Array */
  JSValueRef exc = nullptr;
  JSObjectRef tl = JSObjectMakeTypedArrayWithBytesNoCopy(d_->ctx, kJSTypedArrayTypeFloat32Array, L_, sizeof L_, nullptr, nullptr, &exc);
  JSObjectRef tr = JSObjectMakeTypedArrayWithBytesNoCopy(d_->ctx, kJSTypedArrayTypeFloat32Array, R_, sizeof R_, nullptr, nullptr, &exc);
  if (!tl || !tr || exc) { err_ = "typed array: " + toStd(d_->ctx, exc); return; }
  d_->setGlobal("__L", tl); d_->setGlobal("__R", tr);
  if (!d_->run(shim, "shim.js", err_) || !d_->run(prelude, "prelude.js", err_) || !d_->run(worklet, "worklet.js", err_) || !d_->run(API, "api.js", err_)) return;
  d_->fBlk = d_->fn("__blk"); d_->fLoad = d_->fn("__load"); d_->fP = d_->fn("__p"); d_->fEv = d_->fn("__ev"); d_->fTr = d_->fn("__tr");
  d_->fCtl = d_->fn("__ctl"); d_->fNv = d_->fn("__nv"); d_->fSeed = d_->fn("__seed"); d_->fReset = d_->fn("__reset");
  if (!d_->fBlk || !d_->fLoad || !d_->fP || !d_->fEv || !d_->fCtl || !d_->fSeed) { err_ = "api functions missing"; return; }
  ok_ = true;
}

JSEngine::~JSEngine() {
  if (d_) {
    if (d_->ctx) {
      for (JSValueRef k : d_->keys) JSValueUnprotect(d_->ctx, k);
      for (JSObjectRef o : {d_->fBlk, d_->fLoad, d_->fP, d_->fEv, d_->fTr, d_->fCtl, d_->fNv, d_->fSeed, d_->fReset}) if (o) JSValueUnprotect(d_->ctx, o);
      JSGlobalContextRelease(d_->ctx);
    }
    delete d_;
  }
}

#define CALL(f, n, args) do { if (!ok_ || !(f)) break; JSValueRef _e = nullptr; JSObjectCallAsFunction(d_->ctx, f, nullptr, n, args, &_e); if (_e && exc_.empty()) exc_ = toStd(d_->ctx, _e); } while (0)

void JSEngine::seed(uint32_t s) { JSValueRef a[1] = {JSValueMakeNumber(d_->ctx, (double)s)}; CALL(d_->fSeed, 1, a); }
void JSEngine::seedOff() { CALL(d_->fSeed, 0, nullptr); }
void JSEngine::reset() { CALL(d_->fReset, 0, nullptr); }

void JSEngine::load(const std::string& e, const std::string& paramsJson, const std::string& samp, bool trk) {
  if (!ok_) return;
  JSStringRef se = JSStringCreateWithUTF8CString(e.c_str()), sj = JSStringCreateWithUTF8CString(paramsJson.c_str()), ss = JSStringCreateWithUTF8CString(samp.c_str());
  JSValueRef a[4] = {JSValueMakeString(d_->ctx, se), JSValueMakeString(d_->ctx, sj), JSValueMakeString(d_->ctx, ss), JSValueMakeBoolean(d_->ctx, trk)};
  CALL(d_->fLoad, 4, a);
  JSStringRelease(se); JSStringRelease(sj); JSStringRelease(ss);
  /* 모델을 바꿀 때(이미 순간 부하가 있는 때) 지난 모델의 쓰레기를 치워 연주 중 GC 멈춤을 줄인다 */
  JSGarbageCollect(d_->ctx);
}
void JSEngine::param(const std::string& key, double v) {
  if (!ok_) return;
  JSStringRef sk = JSStringCreateWithUTF8CString(key.c_str());
  JSValueRef a[2] = {JSValueMakeString(d_->ctx, sk), JSValueMakeNumber(d_->ctx, v)};
  CALL(d_->fP, 2, a); JSStringRelease(sk);
}
void JSEngine::setKeys(const std::vector<std::string>& keys) {
  if (!ok_) return;
  for (JSValueRef k : d_->keys) JSValueUnprotect(d_->ctx, k);
  d_->keys.clear();
  for (auto& k : keys) { JSStringRef s = JSStringCreateWithUTF8CString(k.c_str()); JSValueRef v = JSValueMakeString(d_->ctx, s); JSStringRelease(s); JSValueProtect(d_->ctx, v); d_->keys.push_back(v); }
}
void JSEngine::paramIdx(int k, double v) {
  if (!ok_ || k < 0 || k >= (int)d_->keys.size()) return;
  JSValueRef a[2] = {d_->keys[k], JSValueMakeNumber(d_->ctx, v)};
  CALL(d_->fP, 2, a);
}
void JSEngine::note(bool on, int n, double vel, double at, bool ac, bool sl) {
  if (!ok_) return;
  JSContextRef c = d_->ctx;
  JSValueRef a[6] = {JSValueMakeBoolean(c, on), JSValueMakeNumber(c, n), JSValueMakeNumber(c, vel), JSValueMakeNumber(c, at), JSValueMakeBoolean(c, ac), JSValueMakeBoolean(c, sl)};
  CALL(d_->fEv, 6, a);
}
void JSEngine::tplay(double at) { if (!ok_) return; JSValueRef a[2] = {JSValueMakeBoolean(d_->ctx, true), JSValueMakeNumber(d_->ctx, at)}; CALL(d_->fTr, 2, a); }
void JSEngine::tstop(double at) { if (!ok_) return; JSValueRef a[2] = {JSValueMakeBoolean(d_->ctx, false), JSValueMakeNumber(d_->ctx, at)}; CALL(d_->fTr, 2, a); }
void JSEngine::bend(double s) { if (!ok_) return; JSValueRef a[2] = {JSValueMakeNumber(d_->ctx, 0), JSValueMakeNumber(d_->ctx, s)}; CALL(d_->fCtl, 2, a); }
void JSEngine::mw(double v) { if (!ok_) return; JSValueRef a[2] = {JSValueMakeNumber(d_->ctx, 1), JSValueMakeNumber(d_->ctx, v)}; CALL(d_->fCtl, 2, a); }
void JSEngine::panic() { if (!ok_) return; JSValueRef a[2] = {JSValueMakeNumber(d_->ctx, 2), JSValueMakeNumber(d_->ctx, 0)}; CALL(d_->fCtl, 2, a); }
void JSEngine::soft() { if (!ok_) return; JSValueRef a[2] = {JSValueMakeNumber(d_->ctx, 3), JSValueMakeNumber(d_->ctx, 0)}; CALL(d_->fCtl, 2, a); }

bool JSEngine::render(double t0) {
  if (!ok_) { std::fill(L_, L_ + BLOCK, 0.f); std::fill(R_, R_ + BLOCK, 0.f); return false; }
  JSValueRef a[1] = {JSValueMakeNumber(d_->ctx, t0)};
  JSValueRef e = nullptr; JSObjectCallAsFunction(d_->ctx, d_->fBlk, nullptr, 1, a, &e);
  if (e) {
    if (exc_.empty()) exc_ = toStd(d_->ctx, e);
    std::fill(L_, L_ + BLOCK, 0.f); std::fill(R_, R_ + BLOCK, 0.f); return false;
  }
  return true;
}
int JSEngine::voices() {
  if (!ok_ || !d_->fNv) return 0;
  JSValueRef r = JSObjectCallAsFunction(d_->ctx, d_->fNv, nullptr, 0, nullptr, nullptr);
  return r ? (int)JSValueToNumber(d_->ctx, r, nullptr) : 0;
}
std::string JSEngine::eval(const std::string& src) {
  if (!d_ || !d_->ctx) return std::string();
  JSStringRef s = JSStringCreateWithUTF8CString(src.c_str()); JSValueRef exc = nullptr;
  JSValueRef r = JSEvaluateScript(d_->ctx, s, nullptr, nullptr, 1, &exc); JSStringRelease(s);
  return exc ? "exception: " + toStd(d_->ctx, exc) : toStd(d_->ctx, r);
}

} // namespace caps
