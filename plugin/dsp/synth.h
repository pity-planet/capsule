/* capsule DSP: wk.js 전용 엔진 6종(tb3, mgd, jn6, sh1, ms2, dx7)과 SynthP의 필요한 부분을 C++17로 옮긴 것.
   - 보이스 할당, 모노/폴리 규칙, 기기 하나뿐인 LFO, jn6 HPF와 BBD 코러스, dx7 직류 차단
   - 표본율은 호스트 값을 그대로 쓴다. 블록 단위 계산(prep)은 JS와 같이 128샘플마다
   - JS의 Math.random 대신 자체 난수(xorshift32). 비교 도구는 JS 쪽 Math.random도 같은 것으로 바꿔 표본 단위로 맞춰 본다 */
#pragma once
#include <cstdint>
#include <vector>
#include "params.h"
#include "defs_gen.h"

namespace caps {

/* 난수: xorshift32 / 2^32. JS에서도 같은 정수 연산으로 똑같이 만들 수 있어서,
   plugin/tools/compare.js가 Math.random을 이것으로 바꾸면 JS와 C++가 같은 난수 열을 쓴다 */
struct Rng {
  uint32_t s = 0x2545F491u;
  inline double next() { s ^= s << 13; s ^= s >> 17; s ^= s << 5; return s * (1.0 / 4294967296.0); }
};

/* ---- 공통: 2차 IIR (RBJ 쿡북) ---- */
struct BQ2 {
  double x1 = 0, x2 = 0, y1 = 0, y2 = 0, b0 = 1, b1 = 0, b2 = 0, a1 = 0, a2 = 0;
  BQ2& lp(double fc, double q, double fs);
  inline double run(double x) { double y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; return y; }
};
/* 아날로그 ADSR: 어택은 1.25를 목표로 하는 RC 충전이라 a초에 1에 닿는다. 디케이와 릴리스는 RC 방전으로 d, r초에 99% 지점. 시간은 초 */
struct AEnv {
  double v = 0; int st = 0;
  double la = -1, lca = 0, ld = -1, lcd = 0, lr = -1, lcr = 0; /* exp 계산 캐시 (값은 JS와 같음) */
  void on() { st = 1; }
  void off() { if (st && st < 4) st = 4; }
  double tick(double a, double d, double s, double r, double SR);
};
/* TB-303 다이오드 래더 (open303 TB_303 모드) */
struct TBF {
  double y1 = 0, y2 = 0, y3 = 0, y4 = 0, b0 = 0, k = 0, g = 1, hx = 0, hy = 0, ha = 0;
  void set(double fc, double r, double SR);
  double run(double x);
};
/* 비선형 트랜지스터 래더 (Huovilainen, 2배 오버샘플) */
struct NLad {
  double s[4] = {0, 0, 0, 0}, x1 = 0;
  double run(double x, double fc, double r, double drive, double SR);
};
/* Korg35 (Pirkle TPT) */
struct K35 {
  bool hp = false; double z1 = 0, z2 = 0, z3 = 0;
  double run(double x, double fc, double K, double SR);
};
/* Juno 코러스 한 줄: 12dB 저역 통과 → 지연(선형 보간) → 약한 포화 */
struct JCh {
  static const int N = 4096; float b[N] = {0}; int w = 0; BQ2 l1;
  double run(double x, double ms, double SR);
};
/* DX7 진폭 엔벨로프 (MSFA env.cc) */
struct DXEnv {
  int R[4], L[4]; double ol = 0; int rs = 0; double lv = 0; bool down = true; double wait = 0;
  int ix = 0; double tg = 0; bool rise = false; double inc = 0; double SR = 48000;
  void init(const int* r, const int* l, double ol_, int rs_, double sr);
  void adv(int i);
  void key(bool d) { if (down == d) return; down = d; adv(d ? 0 : 3); }
  double tick();
};
/* DX7 피치 EG: 옥타브 단위, 직선 */
struct DXPEnv {
  int R[4], L[4]; double lv = 0; bool down = true; int ix = 0; double tg = 0; bool rise = false; double inc = 0; double ISR = 1.0 / 48000;
  void init(const int* r, const int* l, double isr);
  void adv(int i);
  void key(bool d) { if (down == d) return; down = d; adv(d ? 0 : 3); }
  double tick();
};
struct DXOp { DXEnv e; bool fix = false; int fc = 1; double ff = 0; int dt = 0; bool on = true; double ams = 0; };

struct Voice {
  /* 공통 (SynthP.nv) */
  int n = 60; double cn = 60, tn = 60, vel = 0.8; int ac = 0; bool sl = false, rel = false, dead = false; int kill = 0; long age = 0;
  /* tb3 */
  double ph = 0, meg = 0, megc = 1, amp = 0, accG = 0, fq = 0, h1x = 0, h1y = 0, h2x = 0, h2y = 0, ampRel = 0; int gate = 1, trig = 0, lac = -1;
  TBF tf; BQ2 dc, aa1, aa2;
  /* mgd */
  double p1 = 0, p2 = 0, p3 = 0, dd[3] = {0, 0, 0}, ddt[3] = {0, 0, 0}, pk[7] = {0, 0, 0, 0, 0, 0, 0}, fb = 0, pc = 0;
  NLad f; AEnv fe, le;
  /* jn6 */
  double sb = 1, e = 0, ga = 0; int st = 0;
  /* sh1 */
  int sc = 0; AEnv env; double ocx = 0, ocy = 0;
  /* ms2 */
  K35 hpf, lpf; AEnv e2; double e1 = 0, t = 0, hold = 0;
  /* dx7 */
  DXOp op[6]; double dph[6] = {0}, out[6] = {0}, inc[6] = {0}, fb0 = 0, fb1 = 0; int cnt = 0; DXPEnv pe;
};

struct Event {
  enum Type : uint8_t { ON, OFF, BEND, MW, SOFT, PANIC };
  int off = 0; Type type = ON; int note = 60; double vel = 0.8; bool ac = false, sl = false; double val = 0;
};

class Synth {
public:
  explicit Synth(double sr = 48000);
  double SR, ISR;
  /* 모델별 파라미터 값 (패널 단위). P[m][i]는 MODELS[m]->spec[i] 순서 */
  double P[NMODELS][160];
  int model = 0;
  /* 'eng' 메시지와 같음: 보이스와 눌린 건반을 비우고 모델을 바꾼다 */
  void setModel(int m);
  void loadPreset(int m, int preset); /* 파라미터만 바꾼다 */
  /* 소리 상태를 처음으로(보이스, 공용 LFO, 코러스 버퍼, 액센트 적분기, 난수). 파라미터와 모델은 그대로. AU Reset에 쓴다 */
  void resetState();
  int paramIndex(int m, const char* key) const;
  void handle(const Event& e);
  /* n 샘플 렌더. ev는 off(샘플 위치) 순서로 정렬되어 있어야 한다 */
  void process(float* L, float* R, int n, const Event* ev = nullptr, int nev = 0);
  int voiceCount() const { return (int)vs.size(); }
  double bend = 0, mw = 0;
  Rng rng;

  /* ---- 내부 (엔진 함수가 쓰는 블록 계산값과 기기 공용 상태) ---- */
  struct K {
    double gc = 1, slc = 1;
    double t3cut = 0, t3c = 0, t3sl = 0, t3rc = 0, t3ad = 0, t3h1 = 0, t3h2 = 0;
    double mgFa = 0, mgFd = 0, mgLa = 0, mgLd = 0, mgGl = 0;
    double jnA = 0, jnD = 0, jnS = 0, jnR = 0, jnLr = 0, jhA = 0, jbA = 0;
    double shA = 0, shD = 0, shR = 0, shPo = 0, shLr = 0;
    double msA2 = 0, msD2 = 0, msR2 = 0, msA1 = 0, msR1 = 0, msDl = 0, msPo = 0, msMr = 0;
  } k;
  double t3ph = 0, t3rc2 = 0;
  double jl = 0, jlD = 1, jdt = 0, jph = 0;
  double shph = 0, shsh = 0, shl = 0; int shTick = 0;
  double msph = 0, msmg = 0;
  double dxph = .5, dxsh = .5, dxdl = 0, dxpm = 0, dxam = 0;
  bool jcInit = false; JCh jc[2]; double jcp = 0, jdx = 0, jdy = 0, jhx = 0, jhy = 0, jbl = 0;
  double dxl = 0, dxlx = 0, dxr = 0, dxrx = 0;
  double lph = 0;

private:
  std::vector<Voice*> vs, freeV;
  std::vector<Voice> pool;
  std::vector<int> held;
  long ageC = 0;
  int volIdx[NMODELS];
  int bpos = 0;
  const double* p() const { return P[model]; }
  void prep();
  void lfoTick();
  Voice* nv(int n, double vl, bool ac, bool sl);
  void rel(Voice* v);
  void on(const Event& m);
  void off(const Event& m);
  void initV(Voice* v);
  void retrig(Voice* v);
  void relE(Voice* v);
  double renderV(Voice* v);
  double tiny() { return (rng.next() - .5) * 2e-4; }
  /* 엔진 */
  void t3I(Voice* v); void t3Acc(Voice* v); void t3Trig(Voice* v); double t3R(Voice* v);
  void mgI(Voice* v); double mgR(Voice* v); double mgPink(Voice* v, double w);
  void jnI(Voice* v); double jnR(Voice* v);
  void shI(Voice* v); double shR(Voice* v);
  void msI(Voice* v); void msRel(Voice* v); double msR(Voice* v);
  void dxI(Voice* v); double dxR(Voice* v);
  void glide(Voice* v);
};

} // namespace caps
