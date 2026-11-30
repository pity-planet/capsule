/* 웹 앱의 AudioWorklet 코드(worklet.js = wk.js + eng 폴더의 엔진 파일)를 JavaScriptCore(시스템 프레임워크)로 돌린다.
   - AudioWorkletGlobalScope 흉내: sampleRate, 바뀌는 currentTime, AudioWorkletProcessor(port.postMessage는 버림), registerProcessor
   - 'synth' 프로세서(SynthP) 하나를 만들고 128 프레임 블록마다 process(inputs, outputs)를 부른다
   - outputs의 Float32Array는 C++ 버퍼를 복사 없이 감싼다(JSObjectMakeTypedArrayWithBytesNoCopy). 배열과 인자는 한 번 만들어 다시 쓴다
   - 이벤트 시각 at은 JS 시계(초): 블록 b, 블록 안 i → b*128/SR + i*(1/SR) (SynthP.process의 ti와 같은 연산)
   - 문맥 만들기(스크립트 읽기)는 렌더 스레드 밖에서, render/메시지는 렌더 스레드에서 부른다. JSC API가 잠금을 잡으므로 동시에 부르지만 않으면 된다 */
#pragma once
#include <cstdint>
#include <string>
#include <vector>

namespace caps {

class JSEngine {
public:
  static const int BLOCK = 128;
  JSEngine(double sr, const std::string& prelude, const std::string& worklet);
  ~JSEngine();
  JSEngine(const JSEngine&) = delete; JSEngine& operator=(const JSEngine&) = delete;
  bool ok() const { return ok_; }
  const std::string& error() const { return err_; }
  double sampleRate() const { return sr_; }

  /* 비교 도구용: Math.random을 xorshift32(시드 s)로. seedOff()는 원래 Math.random */
  void seed(uint32_t s);
  void seedOff();
  /* 'eng' 메시지: 엔진과 전체 파라미터 객체(JSON). samp = "synth"|"drum"이면 기본 샘플을, trk면 데모 MOD를 보낸다 */
  void load(const std::string& e, const std::string& paramsJson, const std::string& samp, bool trk);
  void param(const std::string& key, double v);          /* 'p' */
  /* 키 문자열을 JS 값으로 미리 만들어 두고(렌더 스레드 밖) 번호로 보낸다. 렌더 중 문자열 할당을 피한다 */
  void setKeys(const std::vector<std::string>& keys);
  void paramIdx(int k, double v);
  /* 새 SynthP (비교 도구가 렌더마다 처음 상태로) */
  void reset();
  void note(bool on, int n, double vel, double at, bool ac, bool sl);
  void tplay(double at); void tstop(double at);           /* 트래커 재생 */
  void bend(double semis); void mw(double v);
  void panic(); void soft();
  /* 블록 하나: currentTime = t0 로 두고 process. 결과는 outL()/outR() (BLOCK 프레임) */
  bool render(double t0);
  float* outL() { return L_; }
  float* outR() { return R_; }
  int voices();
  /* JS 식 평가(검사용). 결과를 문자열로 */
  std::string eval(const std::string& src);
  /* 렌더 중 생긴 첫 예외 (있으면) */
  const std::string& lastException() const { return exc_; }

private:
  struct Impl; Impl* d_ = nullptr;
  double sr_; bool ok_ = false; std::string err_, exc_;
  float L_[BLOCK] = {0}, R_[BLOCK] = {0};
};

} // namespace caps
