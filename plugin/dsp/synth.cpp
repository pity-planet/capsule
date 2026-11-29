/* capsule DSP 구현. wk.js의 줄 단위 옮김이다. 주석의 기준·근사 설명은 wk.js 원문을 그대로 둔다. */
#include "synth.h"
#include "tables_gen.h"
#include <cmath>
#include <cstring>
#include <algorithm>

namespace caps {

static const double PI = 3.14159265358979323846;
static float SIN[4097];
static bool sinInit = [] { for (int i = 0; i <= 4096; i++) SIN[i] = (float)std::sin(i / 4096.0 * PI * 2); return true; }();
static inline double sn(double p) { p -= std::floor(p); const double x = p * 4096; const int i = (int)x; return SIN[i] + (SIN[i + 1] - SIN[i]) * (x - i); }
static inline double mtof(double n) { return 440 * std::pow(2.0, (n - 69) / 12); }
static inline double blep(double t, double d) { if (t < d) { t /= d; return t + t - t * t - 1; } if (t > 1 - d) { t = (t - 1) / d; return t * t + t + t + 1; } return 0; }
static inline double th(double x) { if (x > 3) return 1; if (x < -3) return -1; const double q = x * x; return x * (27 + q) / (27 + 9 * q); }
static inline double cl(double x, double a, double b) { return x < a ? a : x > b ? b : x; }
static inline int I(double x) { return (int)x; } /* JS의 x|0 (범위 안의 값) */
static inline double sawB(double ph, double dt) { return 2 * ph - 1 - blep(ph, dt); }
static inline double sqB(double ph, double dt, double pw) { double q = ph - pw; if (q < 0) q += 1; return (ph < pw ? 1 : -1) + blep(ph, dt) - blep(q, dt); }
/* 노브 0–10을 a..b 사이 지수 곡선으로 (오디오 테이퍼 가변저항 근사) */
static inline double kn(double k, double a, double b) { return a * std::pow(b / a, std::max(0.0, std::min(10.0, k)) / 10); }
static inline double jsRound(double x) { return std::floor(x + 0.5); }

/* ---- 공통 필터와 엔벨로프 ---- */
BQ2& BQ2::lp(double fc, double q, double fs) {
  const double w = 2 * PI * fc / fs, c = std::cos(w), al = std::sin(w) / (2 * q), a0 = 1 + al;
  b0 = (1 - c) / 2 / a0; b1 = (1 - c) / a0; b2 = b0; a1 = -2 * c / a0; a2 = (1 - al) / a0; return *this;
}
double AEnv::tick(double a, double d, double s, double r, double SR) {
  switch (st) {
  case 1: if (a != la) { la = a; lca = 1 - std::exp(-1.609 / std::max(1.0, a * SR)); } v += (1.25 - v) * lca; if (v >= 1) { v = 1; st = 2; } break;
  case 2: if (d != ld) { ld = d; lcd = std::exp(-4.6 / std::max(1.0, d * SR)); } v = s + (v - s) * lcd; break;
  case 4: if (r != lr) { lr = r; lcr = std::exp(-4.6 / std::max(1.0, r * SR)); } v *= lcr; if (v < 1e-5) { v = 0; st = 0; } break;
  }
  return v;
}

/* ---------------- TB-303 (tb3) ----------------
   기준: Robin Schmidt의 open303(MIT). 실제 TB-303을 측정해 맞춘 값들을 그대로 쓴다.
   - VCO: 톱니파. 사각파는 톱니파를 -tanh(70·saw + 4.37)로 정형해 만든다(트랜지스터 정형 회로를 본뜬 open303 방식, 듀티 약 47%)
   - 필터: 다이오드 래더 4단 결합 1극 (mystran·kunn 계수, open303 TB_303 모드). 피드백 경로에 150Hz 하이패스. 4배 오버샘플
   - 컷오프 노브 314–2394Hz(지수), ENV MOD 0–100%: open303의 실측 직선식(envScaler, envOffset)
   - MEG: 감쇠만 있음. 보통 노트는 DECAY 노브 200–2000ms(시간 상수), 액센트 노트는 200ms 고정
   - 앰프: 어택 0, 감쇠 1230ms, 게이트가 닫히면 0.5ms(액센트 50ms)로 꺼짐. 게이트 동안 MEG를 0.45 + 4·액센트만큼 더한다
   - 입력 하이패스 44.5Hz, 출력 하이패스 24.2Hz, 200Hz 디클리커
   - 슬라이드: 주파수(Hz) 기준 12ms 시간 상수 (open303: 0.2 × 60ms). 슬라이드 노트는 엔벨로프를 다시 시작하지 않는다
   - 근사: 액센트 스윕(연속 액센트에서 컷오프가 쌓여 오르는 현상). 실제 회로는 RESONANCE 가변저항의 다른 한쪽이 C13 충전 시간을 바꾼다.
     여기서는 open303의 15ms 적분기 시간 상수를 RESONANCE에 따라 15ms에서 150ms까지 늘려 흉내 낸다
   - 근사: 출력단 디시메이션 필터는 open303의 타원 필터 대신 4차 버터워스 */
static const int T3OS = 4;
void TBF::set(double fc, double r, double SR) {
  fc = fc < 200 ? 200 : fc > 20000 ? 20000 : fc; const double wc = 2 * PI * fc / (SR * T3OS); const double fx = wc * 0.7071067811865476 / (2 * PI);
  b0 = (0.00045522346 + 6.1922189 * fx) / (1 + 12.358354 * fx + 4.4156345 * fx * fx);
  double kk = fx * (fx * (fx * (fx * (fx * (fx + 7198.6997) - 5837.7917) - 476.47308) + 614.95611) + 213.87126) + 16.998792;
  double gg = kk / 17; gg = (gg - 1) * r + 1; g = gg * (1 + r); k = kk * r;
}
double TBF::run(double x) {
  const double fbk = k * y4; hy = ha * (hy + fbk - hx); hx = fbk; const double y0 = x - hy; const double b = b0;
  y1 += 2 * b * (y0 - y1 + y2); y2 += b * (y1 - 2 * y2 + y3); y3 += b * (y2 - 2 * y3 + y4); y4 += b * (y3 - 2 * y4); return 2 * g * y4;
}
static inline double t3skew(double r) { return (1 - std::exp(-3 * r)) / (1 - std::exp(-3.0)); }
void Synth::t3I(Voice* v) {
  v->ph = t3ph; v->tf = TBF(); v->tf.ha = std::exp(-2 * PI * 150 / (SR * T3OS)); v->meg = 0; v->megc = 1; v->amp = 0; v->gate = 1; v->accG = 0; v->fq = 0;
  v->h1x = v->h1y = v->h2x = v->h2y = 0; v->lac = -1;
  v->dc = BQ2(); v->dc.lp(200, .7071, SR); v->aa1 = BQ2(); v->aa1.lp(SR * .46, .5412, SR * T3OS); v->aa2 = BQ2(); v->aa2.lp(SR * .46, 1.3066, SR * T3OS); t3Trig(v);
}
void Synth::t3Acc(Voice* v) {
  const double* q = p(); v->lac = v->ac; const double acc = q[TB3::k_acc] / 10; v->accG = v->ac ? acc : 0;
  const double dec = v->ac ? 200 : 200 * std::pow(10.0, q[TB3::k_dec] / 10);
  v->megc = std::exp(-1 / (.001 * dec * SR)); v->ampRel = std::exp(-1 / (.001 * (v->ac ? 50 : .5) * SR));
}
void Synth::t3Trig(Voice* v) { t3Acc(v); v->meg = 1 / v->megc; v->amp = 1; v->gate = 1; }
double Synth::t3R(Voice* v) {
  const double* q = p();
  if (v->trig) { v->trig = 0; t3Trig(v); } else if (v->lac != v->ac) t3Acc(v); /* 슬라이드 노트도 액센트와 감쇠 시간은 바뀐다 */
  const double tf = mtof(v->tn + q[TB3::k_tune] + bend); if (!v->fq || !v->sl) v->fq = tf; else v->fq = tf + k.t3sl * (v->fq - tf); v->cn = v->tn;
  /* MEG와 액센트 적분기 */
  v->meg *= v->megc; const double meg = v->meg; const double res = q[TB3::k_res] / 10;
  /* 액센트 적분기(C13)는 기기에 하나뿐이라 노트가 바뀌어도 전하가 남는다: 프로세서에 둔다 */
  const double ain = v->accG > 0 ? meg : 0; t3rc2 = ain + k.t3rc * (t3rc2 - ain); const double rc2 = t3rc2;
  const double c = k.t3c, e = q[TB3::k_envmod] / 10;
  const double sc = (1 - c) * (3.773996325111173 * e + .736965594166206) + c * (4.194548788411135 * e + .864344900642434), of = .048292930943553 * c + .294391201442418;
  v->tf.set(k.t3cut * std::pow(2.0, sc * (meg - of) + v->accG * rc2), t3skew(res), SR);
  /* 앰프 */
  if (v->gate) v->amp *= k.t3ad; else v->amp *= v->ampRel; /* 어택 0: 트리거 순간 1에서 시작 */
  double a = v->amp; if (v->gate) a += .45 * meg + v->accG * 4 * meg; a = v->dc.run(a) * .7071;
  if (!v->gate && v->amp < 1e-5 && std::fabs(a) < 1e-5) { v->dead = true; return 0; }
  /* 4배 오버샘플: 발진기, 입력 하이패스 44.5Hz, 필터, 디시메이션 */
  const double dt = v->fq / (SR * T3OS); const bool sq = I(q[TB3::k_wave]) == 1; double y = 0;
  for (int i = 0; i < T3OS; i++) {
    v->ph += dt; if (v->ph >= 1) v->ph -= 1; double o = -sawB(v->ph, dt); if (sq) o = std::tanh(70 * o + 4.37);
    o += tiny(); v->h1y = k.t3h1 * (v->h1y + o - v->h1x); v->h1x = o; y = v->aa2.run(v->aa1.run(v->tf.run(v->h1y)));
  }
  v->h2y = k.t3h2 * (v->h2y + y - v->h2x); v->h2x = y; t3ph = v->ph; return v->h2y * a * .32;
}

/* ---------------- Minimoog Model D (mgd) ----------------
   기준: Moog Minimoog 서비스 매뉴얼 사양표, Model D(2016 재발매) 사용 설명서
   - 발진기 3개, 레인지 LO 32' 16' 8' 4' 2'. 파형 삼각, 삼각+톱니, 톱니, 사각, 넓은 사각, 좁은 사각 (OSC3은 삼각+톱니 대신 역톱니)
   - OSC2, 3의 FREQUENCY 노브 ±7반음(근사: 실기 노브 눈금 범위로 둠)
   - 믹서 합이 크면 래더 입력단이 포화된다(믹서 오버로드). EXT IN 피드백 노브: 출력 → 외부 입력으로 되먹이는 실기 요령
   - 필터: 트랜지스터 래더 24dB/oct (Huovilainen 비선형 모델, 2배 오버샘플). 컷오프 노브 40Hz–20kHz(9옥타브), EMPHASIS 10에서 자기 발진
   - 키보드 컨트롤 1 = 1/3, 2 = 2/3, 둘 다 = 1옥타브/옥타브. 기준음 c2(근사)
   - 컨투어: 어택 1ms–10s, 디케이 4ms–35s, 서스테인 0–100%, 필터 컨투어 폭 0–4옥타브. DECAY 스위치를 켜면 릴리스가 디케이 시간을 따른다
   - 건반: 낮은 음 우선, 싱글 트리거(누른 채로 다른 건반을 눌러도 컨투어를 다시 시작하지 않음). 글라이드 1ms–1s/옥타브
   - 모듈레이션: MOD MIX로 OSC3와 노이즈를 섞고 휠 양만큼 최대 1¼옥타브를 피치(OSC MOD)와 필터(FILTER MOD)에 건다
   - 근사: 넓은/좁은 사각의 폭(30%, 14%), 삼각+톱니 모양(두 파형 평균), 발진기 드리프트(0.25% 이내 무작위) */
/* 래더 주파수 보정: 비선형 래더를 2배 오버샘플로 돌리면 높은 컷오프에서 실제 공진 주파수가 낮아진다.
   공진 1.04에서 잰 (설정 → 실제) 표를 거꾸로 읽어 원하는 주파수가 나오게 한다. 실제 상한은 표본율의 약 0.17배(48kHz에서 8kHz 부근) */
static inline double ladTune(double fc, double SR) {
  const double w = fc * (1 / SR); if (w <= LWA[0]) return fc; if (w >= LWA[22]) return LWS[22] * SR; int i = 0; while (LWA[i + 1] < w) i++;
  const double u = std::log(w / LWA[i]) / std::log(LWA[i + 1] / LWA[i]); return LWS[i] * std::pow(LWS[i + 1] / LWS[i], u) * SR;
}
double NLad::run(double x, double fc, double r, double drive, double SR) {
  const double g = 1 - std::exp(-PI * ladTune(fc, SR) / SR); double o = 0; const double x0 = x1; x1 = x;
  for (int kk = 0; kk < 2; kk++) {
    const double xi = kk ? x : (x0 + x) * .5; const double u = th(drive * xi - 4 * r * s[3]); const double t0 = th(s[0]), t1 = th(s[1]), t2 = th(s[2]);
    s[0] += g * (u - t0); s[1] += g * (t0 - th(s[1])); s[2] += g * (t1 - th(s[2])); s[3] += g * (t2 - th(s[3])); o += s[3];
  }
  return o * .5;
}
static inline double mgOsc(int w, double ph, double dt, bool o3) {
  switch (w) {
  case 0: return 1 - 4 * std::fabs(ph - .5);
  case 1: return o3 ? -sawB(ph, dt) : (1 - 4 * std::fabs(ph - .5)) * .5 + sawB(ph, dt) * .5;
  case 2: return sawB(ph, dt);
  case 3: return sqB(ph, dt, .5);
  case 4: return sqB(ph, dt, .3);
  default: return sqB(ph, dt, .14);
  }
}
static inline int sel(double x, int n) { int i = (int)x; return i < 0 ? 0 : i >= n ? n - 1 : i; }
void Synth::mgI(Voice* v) {
  v->p1 = rng.next(); v->p2 = rng.next(); v->p3 = rng.next(); v->f = NLad(); v->fe = AEnv(); v->le = AEnv(); v->fe.on(); v->le.on();
  for (int i = 0; i < 3; i++) { v->dd[i] = 0; v->ddt[i] = 0; } for (int i = 0; i < 7; i++) v->pk[i] = 0; v->fb = 0; v->pc = v->tn;
}
double Synth::mgPink(Voice* v, double w) {
  double* b = v->pk; b[0] = .99886 * b[0] + w * .0555179; b[1] = .99332 * b[1] + w * .0750759; b[2] = .969 * b[2] + w * .153852; b[3] = .8665 * b[3] + w * .3104856;
  b[4] = .55 * b[4] + w * .5329522; b[5] = -.7616 * b[5] - w * .016898; const double o = b[0] + b[1] + b[2] + b[3] + b[4] + b[5] + b[6] + w * .5362; b[6] = w * .115926; return o * .11;
}
double Synth::mgR(Voice* v) {
  using namespace MGD; const double* q = p();
  /* 글라이드: 피치 CV에 걸린 RC. 스위치가 꺼져 있으면 바로 */
  v->pc = q[k_gsw] > 0 ? v->tn + k.mgGl * (v->pc - v->tn) : v->tn; v->cn = v->pc;
  const bool ds = q[k_dsw] > 0; const double fe = v->fe.tick(k.mgFa, k.mgFd, q[k_fs] / 10, ds ? k.mgFd : .004, SR); const double le = v->le.tick(k.mgLa, k.mgLd, q[k_lds] / 10, ds ? k.mgLd : .004, SR);
  if (v->le.st == 0) { v->dead = true; return 0; }
  for (int i = 0; i < 3; i++) { if (rng.next() < 2e-5) v->ddt[i] = rng.next() * 2 - 1; v->dd[i] += (v->ddt[i] - v->dd[i]) * 1e-4; }
  const double w = rng.next() * 2 - 1; const double nz = I(q[k_nzc]) ? mgPink(v, w) : w;
  /* OSC3: 키보드 컨트롤을 끄면 건반과 무관하게 c4 기준 레인지와 FREQUENCY로만 정해진다 */
  const double ofs3 = 12 * MGR[sel(q[k_o3r], 6)] + q[k_o3f];
  const double f3 = q[k_o3k] > 0 ? mtof(v->pc + q[k_tune] + bend * 5 + ofs3 + v->dd[2] * .04) : 261.63 * std::pow(2.0, ofs3 / 12);
  const double dt3 = f3 * ISR; v->p3 += dt3; if (v->p3 >= 1) v->p3 -= 1; const double o3 = mgOsc(I(q[k_o3w]), v->p3, dt3, true);
  const double mm = q[k_mm] / 10, amt = std::max(mw, q[k_mwd] / 10) * 1.25; const double mod = ((1 - mm) * o3 + mm * nz) * amt; /* 옥타브 단위, 최대 1¼ */
  const double base = v->pc + q[k_tune] + bend * 5 + (q[k_omod] > 0 ? mod * 12 : 0);
  const double f1 = mtof(base + 12 * MGR[sel(q[k_o1r], 6)] + v->dd[0] * .04), f2 = mtof(base + 12 * MGR[sel(q[k_o2r], 6)] + q[k_o2f] + v->dd[1] * .04);
  const double dt1 = f1 * ISR, dt2 = f2 * ISR;
  v->p1 += dt1; if (v->p1 >= 1) v->p1 -= 1; v->p2 += dt2; if (v->p2 >= 1) v->p2 -= 1;
  /* 믹서: 레벨 0–10 합. 10 셋이면 래더 입력이 크게 포화된다 */
  double mix = (mgOsc(I(q[k_o1w]), v->p1, dt1, false) * q[k_m1] + mgOsc(I(q[k_o2w]), v->p2, dt2, false) * q[k_m2] + o3 * q[k_m3] + nz * q[k_mn] * .7) / 10 + v->fb * q[k_fbk] / 10 * 1.6 + tiny();
  static const double KT[4] = {0, 1.0 / 3, 2.0 / 3, 1};
  const double kt = KT[sel(q[k_kc], 4)];
  const double fc = 40 * std::pow(2.0, q[k_cut] * .9 + fe * q[k_ca] * .4 + (v->pc - 36) / 12 * kt + (q[k_fmod] > 0 ? mod : 0));
  mix = th(mix * .6) / .6; /* 믹서 트랜지스터단 포화: 한 발진기 10은 거의 깨끗하고, 5 셋은 약간, 10 셋은 강하게 눌린다 */
  const double y = v->f.run(mix, fc, q[k_emp] / 10 * 1.04, .75, SR); v->fb = y; return y * le * .5;
}

/* ---------------- Juno-106 (jn6) ----------------
   기준: Roland Juno-106 서비스 노트 사양표, 사용 설명서, Juno-60 코러스 측정(pendragon-andyh)과 Roland 코러스 회로 정리(Anwander)
   - DCO 1개(디지털 제어라 음정 흔들림 없음): 톱니, 펄스(PWM: LFO 또는 수동), 서브(1옥타브 아래 사각), 노이즈. 레인지 16' 8' 4'
   - VCF: IR3109 OTA 4극(같은 비선형 래더 모델, 저역 보상 없음 → 공진을 올리면 저역이 빠진다). 컷오프 5Hz–50kHz, ENV 최대 14옥타브, LFO 최대 3.5옥타브, KYBD 10 = 1옥타브/옥타브
   - ADSR 하나가 VCF와 VCA를 함께. 어택 1.5ms–3s, 디케이·릴리스 1.5ms–12s. CPU가 만드는 엔벨로프라 어택은 직선, 나머지는 지수(근사)
   - LFO: 삼각 0.1–30Hz, 딜레이 0–3s. LFO는 기기에 하나이고, 모든 건반을 뗐다가 다시 누르면 딜레이가 처음부터 시작한다
   - HPF(보이스를 합친 뒤): 0 저역 부스트, 1 평탄, 2·3 하이패스. 주파수(225Hz, 700Hz)와 부스트 양은 근사
   - 코러스: MN3009 BBD 두 줄, 삼각 LFO 하나로 왼쪽과 오른쪽을 반대 위상으로 변조, 원음을 양쪽에 1:1로 섞는다.
     I 0.513Hz, II 0.863Hz, 지연 1.66–5.35ms. I+II는 9.75Hz, 3.3–3.7ms, 두 줄이 같은 위상(Juno-60 측정값, 같은 회로 구성이라 그대로 씀) */
void Synth::jnI(Voice* v) { v->ph = rng.next(); v->sb = 1; v->f = NLad(); v->st = 1; v->e = 0; v->ga = 0; }
double Synth::jnR(Voice* v) {
  using namespace JN6; const double* q = p(); glide(v);
  /* 엔벨로프: 어택 직선, 디케이·릴리스 지수 */
  if (v->st == 1) { v->e += k.jnA; if (v->e >= 1) { v->e = 1; v->st = 2; } } else if (v->st == 2) { v->e = k.jnS + (v->e - k.jnS) * k.jnD; } else if (v->st == 4) { v->e *= k.jnR; }
  const bool gate = I(q[k_vca]) == 1; v->ga += ((v->st == 4 ? 0 : 1) - v->ga) * .05; const double amp = gate ? v->ga : v->e;
  if (v->st == 4 && v->e < 1e-4 && (!gate || v->ga < 1e-4)) { v->dead = true; return 0; }
  const double lfo = jl * jlD;
  const double f = mtof(v->cn + 12 * (q[k_rng] - 1) + q[k_tune] + bend + lfo * q[k_dlfo] / 10 * 4); /* DCO LFO 최대 ±400센트 */
  const double dt = f * ISR; v->ph += dt; if (v->ph >= 1) { v->ph -= 1; v->sb = -v->sb; }
  const double pw = I(q[k_pwm]) == 1 ? .5 - q[k_pw] / 10 * .45 : .5 - q[k_pw] / 10 * .45 * (.5 + .5 * jl);
  double o = 0; if (q[k_sw] > 0) o += sawB(v->ph, dt); if (q[k_sq] > 0) o += sqB(v->ph, dt, pw); o += v->sb * q[k_sub] / 10; o += (rng.next() * 2 - 1) * q[k_nz] / 10 * .7;
  const double ev = I(q[k_pol]) ? -v->e : v->e;
  const double fc = 5 * std::pow(2.0, q[k_cut] * 1.329 + ev * q[k_env] * 1.4 + lfo * q[k_flfo] * .35 + (v->cn - 60) / 12 * q[k_kyb] / 10);
  const double y = v->f.run(o * .5 + tiny(), fc, q[k_res] / 10 * 1.04, 1, SR); return y * amp * q[k_lvl] / 10 * .55;
}
double JCh::run(double x, double ms, double SR) {
  b[w] = (float)l1.run(x); const double d = ms * .001 * SR; double r = w - d; if (r < 0) r += N; const int i = (int)r; const double fr = r - i;
  const double a = b[i], c = b[(i + 1) % N]; w = (w + 1) % N; return th(a + (c - a) * fr);
}

/* ---------------- SH-101 (sh1) ----------------
   기준: Roland SH-101 서비스 노트 사양표와 사용 설명서
   - VCO 16' 8' 4' 2', 튠 ±50센트. 소스 믹서: 펄스, 톱니, 서브, 노이즈 각각 0–10
   - 펄스 폭 50%에서 0% 쪽으로(여기서는 5%까지), PWM 소스 LFO / 수동 / ENV
   - 서브: 1옥타브 아래 사각, 2옥타브 아래 사각, 2옥타브 아래 25% 펄스
   - VCF IR3109 4극(비선형 래더), 컷오프 10Hz–20kHz, 키 팔로 0–100%, 공진 10에서 자기 발진
   - ENV: 어택 1.5ms–4s, 디케이 2ms–10s, 릴리스 2ms–10s. 트리거 GATE+TRIG / GATE / LFO
   - LFO 삼각, 사각, 랜덤(S&H), 노이즈, 0.1–30Hz. 포르타멘토 0–5s, OFF / ON / AUTO(이어 칠 때만)
   - 근사: VCO MOD 최대 깊이(±1옥타브), VCF MOD 최대 깊이(±3옥타브), 엔벨로프 곡선 */
void Synth::shI(Voice* v) { v->ph = rng.next(); v->sc = 0; v->f = NLad(); v->env = AEnv(); v->env.on(); v->ga = 0; v->pc = v->tn; v->ocx = v->ocy = 0; }
double Synth::shR(Voice* v) {
  using namespace SH1; const double* q = p();
  const int pm = I(q[k_pmode]); const bool port = q[k_port] > 0 && (pm == 1 || (pm == 2 && v->sl)); v->pc = port ? v->tn + k.shPo * (v->pc - v->tn) : v->tn; v->cn = v->pc;
  if (I(q[k_ltrg]) && v->env.st && v->env.st < 4 && shTick) v->env.on(); /* LFO 트리거: LFO 한 주기마다 엔벨로프를 다시 */
  const double env = v->env.tick(k.shA, k.shD, q[k_s] / 10, k.shR, SR); const bool gate = I(q[k_vca]) == 1;
  v->ga += ((v->env.st == 4 || v->env.st == 0 ? 0 : 1) - v->ga) * .05; const double amp = gate ? v->ga : env;
  if (v->env.st == 0 && (!gate || v->ga < 1e-4)) { v->dead = true; return 0; }
  const double lfo = shl; const double f = mtof(v->pc + 12 * (q[k_rng] - 1) + q[k_tune] + bend + lfo * q[k_vmod] / 10 * 12); const double dt = f * ISR;
  v->ph += dt; if (v->ph >= 1) { v->ph -= 1; v->sc = (v->sc + 1) & 3; }
  const int ps = I(q[k_pwms]); const double pw = .5 - q[k_pw] / 10 * .45 * (ps == 0 ? .5 + .5 * lfo : ps == 2 ? env : 1);
  const int sm = I(q[k_subm]); const double sub = sm == 0 ? (v->sc & 1 ? -1 : 1) : sm == 1 ? (v->sc < 2 ? 1 : -1) : (v->sc == 0 ? 1 : -1);
  const double o = sqB(v->ph, dt, pw) * q[k_pls] / 10 + sawB(v->ph, dt) * q[k_saw] / 10 + sub * q[k_sub] / 10 + (rng.next() * 2 - 1) * q[k_nz] / 10 * .7;
  const double fc = 10 * std::pow(2.0, q[k_cut] * 1.0966 + env * q[k_env] * 1.2 + lfo * q[k_fmod] * .3 + (v->pc - 60) / 12 * q[k_kyb] / 10);
  const double y = v->f.run(o * .45 + tiny(), fc, q[k_res] / 10 * 1.04, 1, SR);
  /* 출력 커플링 (hp1, 8Hz) */
  const double x = y * amp * .6; const double a = std::exp(-2 * PI * 8 * ISR); v->ocy = a * (v->ocy + x - v->ocx); v->ocx = x; return v->ocy;
}

/* ---------------- MS-20 (ms2) ----------------
   기준: Korg MS-20 서비스 매뉴얼 사양, 사용 설명서, Will Pirkle의 Korg35 VA 필터 해설(TPT 구조)
   - VCO1: 삼각, 톱니, 가변 펄스, 화이트 노이즈. VCO2: 톱니, 사각, 좁은 펄스, 링 모듈레이터(VCO1·VCO2 사각의 곱). 스케일 32' 16' 8' 4'
   - VCO2 피치 ±1옥타브, 마스터 튠 ±100센트. 주파수 변조: MG/T.EXT, EG1/EXT
   - HPF → LPF 직렬, 둘 다 Korg35(Sallen-Key) 구조. 컷오프 50Hz–15kHz, PEAK를 올리면 각각 자기 발진(K≈2)
   - 필터 컷오프 변조: MG, EG2 각각 -5..+5(양극)
   - EG1: 딜레이, 어택, 릴리스(각 최대 10초). EG2: 홀드(최대 20초), 어택, 디케이, 서스테인, 릴리스(최대 10초). EG2가 VCA를 연다
   - MG: 파형 노브가 톱니에서 삼각을 거쳐 반대 톱니로 연속 변화, 0.1–20Hz
   - 근사: FM 최대 깊이(MG ±1옥타브, EG1 +2옥타브), 포르타멘토 최대(5초), 좁은 펄스 폭(10%), 필터 포화 곡선 */
double K35::run(double x, double fc, double K, double SR) {
  const double g = std::tan(PI * std::min(fc, SR * .45) * (1 / SR)), G = g / (1 + g); const double a0 = 1 / (1 - K * G + K * G * G);
  if (!hp) {
    double v = (x - z1) * G; const double y1 = v + z1; z1 = y1 + v; const double S = -1 / (1 + g) * z3 + (K - K * G) / (1 + g) * z2; const double u = th(a0 * (y1 + S));
    v = (u - z2) * G; const double lp2 = v + z2; z2 = lp2 + v; const double y = K * lp2; v = (y - z3) * G; z3 = v + z3 + v; return y / K;
  }
  double v = (x - z1) * G; const double l1 = v + z1; z1 = l1 + v; const double y1 = x - l1; const double S = -G / (1 + g) * z2 + 1 / (1 + g) * z3; const double u = th(a0 * (y1 + S)); const double y = K * u;
  v = (y - z2) * G; const double l2 = v + z2; z2 = l2 + v; const double h2 = y - l2; v = (h2 - z3) * G; z3 = v + z3 + v; return y / K; /* Pirkle: 출력은 y/K로 정규화 */
}
void Synth::msI(Voice* v) { v->p1 = rng.next(); v->p2 = rng.next(); v->hpf = K35(); v->hpf.hp = true; v->lpf = K35(); v->e2 = AEnv(); v->e2.on(); v->e1 = 0; v->t = 0; v->gate = 1; v->hold = 0; v->pc = v->tn; }
void Synth::msRel(Voice* v) { const double* q = p(); v->gate = 0; v->hold = q[MS2::k_e2h] > 0 ? kn(q[MS2::k_e2h], .01, 20) * SR : 0; }
double Synth::msR(Voice* v) {
  using namespace MS2; const double* q = p();
  v->pc = q[k_port] > 0 ? v->tn + k.msPo * (v->pc - v->tn) : v->tn; v->cn = v->pc; v->t++;
  if (!v->gate) { if (v->hold > 0) v->hold--; else if (v->e2.st && v->e2.st < 4) v->e2.off(); }
  const double e2 = v->e2.tick(k.msA2, k.msD2, q[k_e2s] / 10, k.msR2, SR); if (v->e2.st == 0) { v->dead = true; return 0; }
  if (v->gate) { if (v->t > k.msDl) v->e1 += (1.25 - v->e1) * k.msA1; if (v->e1 > 1) v->e1 = 1; } else v->e1 *= k.msR1;
  const double mg = msmg; const double pm = mg * q[k_fm1] / 10 * 12 + v->e1 * q[k_fm2] / 10 * 24;
  const double base = v->pc + q[k_tune] + bend + pm; const double f1 = mtof(base + 12 * (q[k_v1s] - 2)), f2 = mtof(base + 12 * (q[k_v2s] - 2) + q[k_v2p]); const double d1 = f1 * ISR, d2 = f2 * ISR;
  v->p1 += d1; if (v->p1 >= 1) v->p1 -= 1; v->p2 += d2; if (v->p2 >= 1) v->p2 -= 1;
  const int w1 = I(q[k_v1w]); const double o1 = w1 == 0 ? 1 - 4 * std::fabs(v->p1 - .5) : w1 == 1 ? sawB(v->p1, d1) : w1 == 2 ? sqB(v->p1, d1, .5 - q[k_v1pw] / 10 * .45) : (rng.next() * 2 - 1);
  const int w2 = I(q[k_v2w]); const double o2 = w2 == 0 ? sawB(v->p2, d2) : w2 == 1 ? sqB(v->p2, d2, .5) : w2 == 2 ? sqB(v->p2, d2, .1) : sqB(v->p1, d1, .5) * sqB(v->p2, d2, .5);
  const double x = (o1 * q[k_m1] + o2 * q[k_m2]) / 10 * .6 + tiny();
  const double hf = 50 * std::pow(300.0, cl(q[k_hcut] / 10 + mg * q[k_mgh] / 10 * .5 + e2 * q[k_egh] / 10 * .5, -.5, 1.2));
  const double lf = 50 * std::pow(300.0, cl(q[k_lcut] / 10 + mg * q[k_mgl] / 10 * .5 + e2 * q[k_egl] / 10 * .5, -.5, 1.2));
  const double y = v->lpf.run(v->hpf.run(x, hf, .01 + q[k_hpk] / 10 * 2.04, SR), lf, .01 + q[k_lpk] / 10 * 2.04, SR); return y * e2 * .7;
}

/* ---------------- DX7 (dx7) ----------------
   기준: MSFA(Music Synthesizer for Android, Apache 2.0)와 그것을 이은 Dexed의 env.cc, dx7note.cc, pitchenv.cc, lfo.cc, fm_core.cc
   - 레벨 단위는 1/256옥타브(마이크로스텝). 오퍼레이터 이득 = 2^(레벨/256 - 14). 출력 레벨 표, 레벨·레이트 스케일링, 벨로시티 표는 MSFA 그대로
   - 엔벨로프: q = (rate·41 >> 6) + 레이트 스케일링, 64샘플마다 (4 + q&3)·2^(q>>2)/256 마이크로스텝. 올라갈 때는 1716에서 시작해 (17 - 레벨/256)배로 빠르게.
     같은 레벨로 가는 단계는 Dexed의 실측 대기 시간표를 쓴다(ACCURATE_ENVELOPE)
   - 피치 EG: 레벨 표(50 = 0, 32 = 1옥타브), 속도 표/21.3 옥타브/초. LFO: Dexed 실측 속도표(0.06–49Hz), MSFA 딜레이, 6파형, PMS 표 {0,10,20,33,55,92,153,255}
   - 디튠은 Dexed 식(음높이에 따라 센트 폭이 달라짐), 고정 주파수 = 10^(coarse&3 + fine/100)Hz
   - 알고리즘 32개는 fm_core.cc 표. 4번과 6번은 MSFA가 OP6 자기 피드백으로 줄인 것을 실기 알고리즘 도표대로 OP4→OP6, OP5→OP6 고리로 둔다
   - 근사: 12비트 플로팅 DAC 양자화(가수 10비트로만 흉내), 모듈레이션 휠은 PMD 50·AMD 0 기본 범위로 고정 */
static inline int dxSOL(int l) { return l >= 20 ? 28 + l : DXLL[std::max(0, l)]; }
static inline int dxCurve(int g, int dep, int cur) { const int s = (cur == 0 || cur == 3) ? (g * dep * 329) >> 12 : (DXEXP[std::min(g, 32)] * dep * 329) >> 15; return cur < 2 ? -s : s; }
static inline int dxLvlScale(int n, int bp, int ld, int rd, int lc, int rc) { const int off = n - bp - 17; return off >= 0 ? dxCurve((off + 1) / 3, rd, rc) : dxCurve((-(off - 1)) / 3, ld, lc); }
/* 진폭 엔벨로프: 단위는 마이크로스텝, 표본마다 MSFA의 블록(64샘플) 증가량을 1/64씩 */
void DXEnv::init(const int* r, const int* l, double ol_, int rs_, double sr) { for (int i = 0; i < 4; i++) { R[i] = r[i]; L[i] = l[i]; } ol = ol_; rs = rs_; SR = sr; lv = 0; down = true; wait = 0; adv(0); }
void DXEnv::adv(int i) {
  ix = i;
  if (i < 4) {
    const int nl = L[i]; double al = (dxSOL(nl) >> 1) * 64 + ol - 4256; if (al < 16) al = 16; tg = al; rise = al > lv;
    const int qq = std::min(63, ((R[i] * 41) >> 6) + rs); inc = (4 + (qq & 3)) * std::pow(2.0, qq >> 2) / 256 / 64 * (44100 / SR);
    wait = 0;
    if (al == lv || (i == 0 && nl == 0)) { const int sr = std::min(99, R[i] + rs); double c = sr < 77 ? DXST[sr] : 20 * (99 - sr); if (sr < 77 && i == 0 && nl == 0) c /= 20; wait = c * SR / 44100; }
  }
}
double DXEnv::tick() {
  if (wait > 0) { wait--; if (wait <= 0 && ix < 3) adv(ix + 1); return lv; }
  if (ix < 3 || (ix < 4 && !down)) {
    if (rise) { if (lv < 1716) lv = 1716; lv += std::floor(17 - lv / 256) * inc; if (lv >= tg) { lv = tg; adv(ix + 1); } }
    else { lv -= inc; if (lv <= tg) { lv = tg; adv(ix + 1); } }
  }
  return lv;
}
void DXPEnv::init(const int* r, const int* l, double isr) { for (int i = 0; i < 4; i++) { R[i] = r[i]; L[i] = l[i]; } ISR = isr; lv = DXPL[L[3]] / 32.0; down = true; adv(0); }
void DXPEnv::adv(int i) { ix = i; if (i < 4) { tg = DXPL[L[i]] / 32.0; rise = tg > lv; inc = DXPR[R[i]] / 21.3 * ISR; } }
double DXPEnv::tick() {
  if (ix < 3 || (ix < 4 && !down)) {
    if (rise) { lv += inc; if (lv >= tg) { lv = tg; adv(ix + 1); } } else { lv -= inc; if (lv <= tg) { lv = tg; adv(ix + 1); } }
  }
  return lv;
}
static inline int c99(double x) { int i = (int)x; return i < 0 ? 0 : i > 99 ? 99 : i; }
void Synth::dxI(Voice* v) {
  using namespace DX7; const double* q = p();
  const int n = (int)(v->n + q[k_dtr]); const int velv = (int)jsRound(cl(v->vel, 0, 1) * 127);
  v->fb0 = v->fb1 = 0; v->cnt = 0;
  for (int i = 1; i <= 6; i++) {
    const double* o = q + k_d1on + 22 * (i - 1); /* 오퍼레이터별 22개: on ol fm fc ff dt bp ld rd lc rc krs kvs ams r1 l1 r2 l2 r3 l3 r4 l4 */
    int ol = dxSOL(c99(o[1])); ol += dxLvlScale(n, I(o[6]), I(o[7]), I(o[8]), I(o[9]), I(o[10])); ol = std::min(127, ol) * 32;
    ol += ((I(o[12]) * (DXVEL[velv >> 1] - 239) + 7) >> 3) << 4; ol = std::max(0, ol);
    const int rs = (I(o[11]) * std::min(31, std::max(0, (n / 3) - 7))) >> 3;
    int R[4], L[4]; for (int j = 0; j < 4; j++) { R[j] = c99(o[14 + 2 * j]); L[j] = c99(o[15 + 2 * j]); }
    DXOp& op = v->op[i - 1]; op.e.init(R, L, ol, rs, SR);
    op.fix = I(o[2]) == 1; op.fc = I(o[3]); op.ff = o[4]; op.dt = I(o[5]) - 7; op.on = o[0] > 0; op.ams = DXAMS[sel(o[13], 4)];
    v->dph[i - 1] = q[k_dosc] > 0 ? 0 : rng.next(); v->out[i - 1] = 0; v->inc[i - 1] = 0;
  }
  int PR[4] = {c99(q[k_pr1]), c99(q[k_pr2]), c99(q[k_pr3]), c99(q[k_pr4])}, PL[4] = {c99(q[k_pl1]), c99(q[k_pl2]), c99(q[k_pl3]), c99(q[k_pl4])};
  v->pe.init(PR, PL, ISR);
  /* LFO: 다른 건반이 없을 때만 딜레이와 위상을 처음으로 */
  bool other = false; for (Voice* x : vs) if (!x->rel && !x->dead && x != v) { other = true; break; }
  if (!other) { dxdl = 0; if (q[k_dlks] > 0) dxph = .5; }
}
double Synth::dxR(Voice* v) {
  using namespace DX7; const double* q = p(); glide(v);
  const DXAlg& A = DXA[I(q[k_dalg]) & 31]; const int fbs = I(q[k_dfb]); const double pe = v->pe.tick();
  if (v->cnt-- <= 0) {
    v->cnt = 31; /* 32샘플마다 주파수 다시 계산 */
    const double lg = std::log2(mtof(v->cn + q[k_dtr] + q[k_tune] + bend)) + pe + dxpm;
    for (int i = 0; i < 6; i++) {
      const DXOp& o = v->op[i]; double f;
      if (o.fix) { f = std::pow(10.0, (o.fc & 3) + o.ff / 100) * (o.dt > 0 ? std::pow(2.0, 13457.0 * o.dt / 16777216) : 1); }
      else { const double dr = .0209 * std::exp(-.396 * lg) / 7; f = std::pow(2.0, lg + dr * lg * o.dt) * (o.fc == 0 ? .5 : o.fc) * (1 + o.ff / 100); }
      v->inc[i] = f * ISR;
    }
  }
  double* O = v->out; double out = 0; bool alive = false;
  for (int i = 5; i >= 0; i--) {
    DXOp& op = v->op[i]; double lv = op.e.tick();
    if (op.ams > 0 && dxam > 0) { const double sa = dxam * op.ams; const double pt = std::exp(sa / 262144 * .07 + 12.2); lv -= lv * pt * 16 / 268435456; }
    if (A.isC[i] && (op.e.ix < 4 || lv > 1200)) alive = true;
    v->dph[i] += v->inc[i]; if (v->dph[i] >= 1) v->dph[i] -= 1;
    const double g = op.on ? std::exp2(lv / 256 - 14) : 0; if (g < 6.7e-5) { O[i] = 0; continue; }
    double m = 0; for (int j = 0; j < A.nm[i]; j++) m += O[A.m[i][j]];
    if (A.fb[1] == i && fbs > 0) m += (v->fb0 + v->fb1) / std::pow(2.0, 9 - fbs);
    const double y = sn(v->dph[i] + m) * g; O[i] = y; if (A.fb[0] == i) { v->fb1 = v->fb0; v->fb0 = y; }
  }
  for (int c = 0; c < A.nc; c++) out += O[A.c[c]];
  if (v->rel && !alive) { v->dead = true; return 0; }
  double y = out * .125;
  if (q[k_dac] > 0 && y != 0) { const double e = std::pow(2.0, std::ceil(std::log2(std::fabs(y))) - 10); y = jsRound(y / e) * e; }
  return y;
}

/* ---------------- SynthP: 보이스 할당, 블록 계산, LFO, 후처리 ---------------- */
Synth::Synth(double sr) : SR(sr), ISR(1.0 / sr) {
  pool.resize(64); for (auto& v : pool) freeV.push_back(&v);
  vs.reserve(64); held.reserve(128);
  for (int m = 0; m < NMODELS; m++) { loadPreset(m, 0); volIdx[m] = paramIndex(m, "vol"); }
  model = 0;
}
void Synth::resetState() {
  for (Voice* v : vs) freeV.push_back(v); vs.clear(); held.clear();
  bend = mw = 0; rng = Rng(); k = K(); bpos = 0; ageC = 0;
  t3ph = t3rc2 = 0; jl = 0; jlD = 1; jdt = 0; jph = 0; shph = shsh = shl = 0; shTick = 0; msph = msmg = 0;
  dxph = .5; dxsh = .5; dxdl = dxpm = dxam = 0; jcInit = false; jcp = jdx = jdy = jhx = jhy = jbl = 0; dxl = dxlx = dxr = dxrx = 0; lph = 0;
}
void Synth::loadPreset(int m, int pr) {
  const ModelDef* d = MODELS[m]; if (pr < 0 || pr >= d->npreset) pr = 0;
  for (int i = 0; i < d->nparam; i++) P[m][i] = d->presets[pr * d->nparam + i];
}
int Synth::paramIndex(int m, const char* key) const {
  const ModelDef* d = MODELS[m]; for (int i = 0; i < d->nparam; i++) if (!std::strcmp(d->spec[i].key, key)) return i; return -1;
}
void Synth::setModel(int m) {
  if (m < 0 || m >= NMODELS) m = 0;
  model = m; for (Voice* v : vs) freeV.push_back(v); vs.clear(); held.clear();
}
static const int ENG_POLY[6] = {1, 1, 6, 1, 1, 16}; /* POLY: tb3 1, mgd 1, jn6 6, sh1 1, ms2 1, dx7 16 */
/* mode 파라미터: tb3/mgd/sh1/ms2/dx7에만 있다. jn6에는 없다(JS에서 undefined = 폴리) */
static inline int modeIdx(int m) {
  switch (m) { case E_TB3: return TB3::k_mode; case E_MGD: return MGD::k_mode; case E_SH1: return SH1::k_mode; case E_MS2: return MS2::k_mode; case E_DX7: return DX7::k_mode; default: return -1; }
}
static inline int glIdx(int m) { return m == E_MGD ? MGD::k_gl : m == E_DX7 ? DX7::k_gl : -1; }

void Synth::glide(Voice* v) {
  if (v->cn != v->tn) { const int gi = glIdx(model); const bool glOn = gi >= 0 && p()[gi] > 0; const double g = (v->sl && !glOn) ? k.slc : k.gc; v->cn += (v->tn - v->cn) * g; if (std::fabs(v->tn - v->cn) < 1e-3) v->cn = v->tn; }
}
void Synth::initV(Voice* v) {
  switch (model) { case E_TB3: t3I(v); break; case E_MGD: mgI(v); break; case E_JN6: jnI(v); break; case E_SH1: shI(v); break; case E_MS2: msI(v); break; case E_DX7: dxI(v); break; }
}
/* 재트리거 (ENG[e][3]) */
void Synth::retrig(Voice* v) {
  switch (model) {
  case E_TB3: v->gate = 1; v->trig = 1; break;
  case E_MGD: v->fe.on(); v->le.on(); break;
  case E_JN6: v->st = 1; break;
  case E_SH1: v->env.on(); break;
  case E_MS2: v->e2.on(); v->t = 0; v->gate = 1; v->hold = 0; break;
  case E_DX7: for (auto& o : v->op) { o.e.down = false; o.e.key(true); } v->pe.down = false; v->pe.key(true); break;
  }
}
/* 릴리스 (ENG[e][2]) */
void Synth::relE(Voice* v) {
  switch (model) {
  case E_TB3: v->gate = 0; break;
  case E_MGD: v->fe.off(); v->le.off(); break;
  case E_JN6: v->st = 4; break;
  case E_SH1: v->env.off(); break;
  case E_MS2: msRel(v); break;
  case E_DX7: for (auto& o : v->op) o.e.key(false); v->pe.key(false); break;
  }
}
double Synth::renderV(Voice* v) {
  switch (model) { case E_TB3: return t3R(v); case E_MGD: return mgR(v); case E_JN6: return jnR(v); case E_SH1: return shR(v); case E_MS2: return msR(v); case E_DX7: return dxR(v); }
  return 0;
}
Voice* Synth::nv(int n, double vl, bool ac, bool sl) {
  if (freeV.empty()) return nullptr;
  Voice* v = freeV.back(); freeV.pop_back(); *v = Voice();
  v->n = n; v->cn = n; v->tn = n; v->vel = vl; v->ac = ac ? 1 : 0; v->sl = sl; v->rel = false; v->dead = false; v->kill = 0; v->age = ageC++;
  initV(v);
  if (!v->dead) vs.push_back(v); else freeV.push_back(v);
  return v;
}
void Synth::rel(Voice* v) { if (v->rel) return; v->rel = true; relE(v); }
void Synth::on(const Event& m) {
  const double* q = p(); const int n = m.note; const double vl = m.vel; const int mi = modeIdx(model); const double mode = mi >= 0 ? q[mi] : 0;
  const bool mono = mode == 1 || mode == 2;
  if (mono) {
    held.erase(std::remove(held.begin(), held.end(), n), held.end()); held.push_back(n);
    Voice* v = nullptr; for (Voice* x : vs) if (!x->rel && !x->dead && !x->kill) { v = x; break; }
    if (!v && ENG_POLY[model] == 1) { /* 전용 모노 엔진: 릴리스 중인 하나뿐인 보이스를 다시 쓴다(엔벨로프는 지금 값에서 다시 시작, 필터 상태와 글라이드 유지) */
      Voice* r = nullptr; for (Voice* x : vs) if (!x->dead && !x->kill) { r = x; break; }
      if (r) { r->rel = false; r->n = n; r->tn = n; r->vel = vl; r->ac = m.ac ? 1 : 0; r->sl = false; retrig(r); return; }
    }
    if (v) {
      v->tn = model == E_MGD ? *std::min_element(held.begin(), held.end()) : n; v->vel = vl; /* 미니무그: 낮은 음 우선 */
      v->ac = m.ac ? 1 : 0; v->sl = m.sl || mode == 2;
      if (!v->sl) { retrig(v); const int gi = glIdx(model); if (!(gi >= 0 && q[gi] > 0)) v->cn = n; }
      return;
    }
    nv(n, vl, m.ac, m.sl); return;
  }
  const int poly = mode == 3 ? 2 : ENG_POLY[model]; int act = 0; Voice* old = nullptr;
  for (Voice* x : vs) { if (x->dead || x->kill) continue; act++; if (!old || (x->rel && !old->rel) || (x->rel == old->rel && x->age < old->age)) old = x; }
  if (act >= poly && old) old->kill = 1;
  nv(n, vl, m.ac, false);
}
void Synth::off(const Event& m) {
  const double* q = p(); const int n = m.note; const int mi = modeIdx(model); const double mode = mi >= 0 ? q[mi] : 0;
  if (mode == 1 || mode == 2) {
    held.erase(std::remove(held.begin(), held.end(), n), held.end());
    Voice* v = nullptr; for (Voice* x : vs) if (!x->rel && !x->dead && !x->kill) { v = x; break; }
    if (!v) return;
    if (!held.empty()) {
      if (model == E_MGD) { v->tn = *std::min_element(held.begin(), held.end()); v->sl = true; }
      else if (v->tn == n) { v->tn = held.back(); v->sl = true; }
    } else rel(v);
    return;
  }
  for (Voice* v : vs) if (v->n == n && !v->rel) rel(v);
}
void Synth::handle(const Event& e) {
  switch (e.type) {
  case Event::ON: on(e); break;
  case Event::OFF: off(e); break;
  case Event::BEND: bend = e.val; break;
  case Event::MW: mw = e.val; break;
  case Event::SOFT: held.clear(); for (Voice* v : vs) rel(v); break;
  case Event::PANIC: for (Voice* v : vs) freeV.push_back(v); vs.clear(); held.clear(); break;
  }
}
void Synth::prep() {
  const double* q = p(); const int n = 128;
  const int gi = glIdx(model); const double gl = gi >= 0 ? q[gi] : 0;
  k.gc = gl > 0 ? 1 - std::exp(-1 / (gl * SR * 0.25)) : 1; k.slc = 1 - std::exp(-1 / (0.055 * SR * 0.25));
  switch (model) {
  case E_JN6: { using namespace JN6;
    k.jnA = 1 / std::max(1.0, kn(q[k_a], .0015, 3) * SR); k.jnD = std::exp(-4.6 / (kn(q[k_d], .0015, 12) * SR)); k.jnS = q[k_s] / 10; k.jnR = std::exp(-4.6 / (kn(q[k_r], .0015, 12) * SR));
    k.jnLr = kn(q[k_jlr], .1, 30); /* LFO 딜레이: 모든 건반을 떼면 처음으로. 딜레이 시간의 앞 절반은 대기, 뒤 절반은 서서히 커짐(근사) */
    bool on = false; for (Voice* v : vs) if (!v->rel && !v->dead) { on = true; break; }
    jdt = on ? jdt + n * ISR : 0; const double T = q[k_jld] / 10 * 3; jlD = T <= 0 ? 1 : cl((jdt - T * .5) / (T * .5), 0, 1);
    static const double HF[4] = {0, 0, 225, 700};
    k.jhA = std::exp(-2 * PI * HF[sel(q[k_hpf], 4)] * ISR); k.jbA = 1 - std::exp(-2 * PI * 90 * ISR); break; }
  case E_SH1: { using namespace SH1;
    k.shA = kn(q[k_a], .0015, 4); k.shD = kn(q[k_d], .002, 10); k.shR = kn(q[k_r], .002, 10); k.shPo = std::exp(-1 / (kn(q[k_port], .002, 5) * SR)); k.shLr = kn(q[k_slr], .1, 30); break; }
  case E_MS2: { using namespace MS2;
    k.msA2 = kn(q[k_e2a], .001, 10); k.msD2 = kn(q[k_e2d], .002, 10); k.msR2 = kn(q[k_e2r], .002, 10); k.msA1 = 1 - std::exp(-1.609 / (kn(q[k_e1a], .001, 10) * SR)); k.msR1 = std::exp(-4.6 / (kn(q[k_e1r], .002, 10) * SR));
    k.msDl = q[k_e1d] > 0 ? kn(q[k_e1d], .001, 10) * SR : 0; k.msPo = std::exp(-1 / (kn(q[k_port], .002, 5) * SR)); k.msMr = kn(q[k_mgf], .1, 20); break; }
  case E_DX7: { using namespace DX7; /* LFO는 기기에 하나: 64샘플 대신 블록(128)마다. 값은 MSFA 정수식을 실수로 옮김 */
    const double sp = DXLFO[c99(q[k_dlr])]; dxph = std::fmod(dxph + sp * n * ISR, 1.0); const double ph = dxph; const int w = I(q[k_dlw]);
    if (ph < sp * n * ISR && w == 5) dxsh = rng.next();
    const double u = w == 0 ? (ph < .5 ? ph * 2 : 2 - ph * 2) : w == 1 ? 1 - ph : w == 2 ? ph : w == 3 ? (ph < .5 ? 1 : 0) : w == 4 ? .5 + .5 * std::sin(ph * 6.2832) : dxsh;
    /* LFO 딜레이(MSFA lfo.cc): a = 99 - delay, 대기 2^31/(25190424·a1)초 뒤 2^31/(25190424·a2)초 동안 0→1 */
    double d = 1; dxdl = dxdl + n * ISR; const int dv = I(q[k_dld]);
    if (dv > 0) { const int a = 99 - dv; const int a1 = (16 + (a & 15)) * (1 << (1 + (a >> 4))), a2 = std::max(128, a1 & 0xff80); const double Tw = 2147483648.0 / (25190424.0 * a1), Tr = 2147483648.0 / (25190424.0 * a2); d = cl((dxdl - Tw) / Tr, 0, 1); }
    const int pmd = (int)(std::max(q[k_dpmd], mw * 50) * 165) >> 6, amd = (int)(q[k_damd] * 165) >> 6;
    dxpm = pmd * DXPMS[sel(q[k_dpms], 8)] * d * (u - .5) / 32768; dxam = amd * d * 65536 * (1 - u); break; }
  case E_MGD: { using namespace MGD;
    k.mgFa = kn(q[k_fa], .001, 10); k.mgFd = kn(q[k_fd], .004, 35); k.mgLa = kn(q[k_lda], .001, 10); k.mgLd = kn(q[k_ldd], .004, 35);
    /* 글라이드 노브: 옥타브당 1ms–1s. RC 시간 상수로 둔다 */ k.mgGl = std::exp(-1 / (kn(q[k_gl], .001, 1) * SR)); break; }
  case E_TB3: { using namespace TB3;
    const double cut = 314 * std::pow(2394.0 / 314, q[k_cut] / 10); k.t3cut = cut; k.t3c = std::log(cut / 313.8152786059267) / std::log(2394.411986817546 / 313.8152786059267);
    k.t3sl = std::exp(-1 / (.012 * SR)); k.t3rc = std::exp(-1 / (.001 * (15 + 135 * std::pow(q[k_res] / 10, 2)) * SR)); k.t3ad = std::exp(-1 / (1.23 * SR));
    k.t3h1 = std::exp(-2 * PI * 44.486 / (SR * T3OS)); k.t3h2 = std::exp(-2 * PI * 24.167 * ISR); break; }
  }
}
void Synth::lfoTick() {
  const double* q = p();
  if (model == E_SH1) { using namespace SH1;
    const int lw = I(q[k_lfw]); shph += k.shLr * ISR; shTick = 0; if (shph >= 1) { shph -= 1; shTick = 1; shsh = rng.next() * 2 - 1; } const double ph = shph;
    shl = lw == 0 ? 1 - 4 * std::fabs(ph - .5) : lw == 1 ? (ph < .5 ? 1 : -1) : lw == 2 ? shsh : (rng.next() * 2 - 1);
  }
  if (model == E_MS2) { using namespace MS2;
    msph += k.msMr * ISR; if (msph >= 1) msph -= 1; const double sk = cl(q[k_mgw] / 10, .001, .999), ph = msph; /* 파형 노브: 0 내려가는 톱니, 5 삼각, 10 올라가는 톱니 */
    msmg = ph < sk ? -1 + 2 * ph / sk : 1 - 2 * (ph - sk) / (1 - sk);
  }
  if (model == E_JN6) { jph += k.jnLr * ISR; if (jph >= 1) jph -= 1; jl = 1 - 4 * std::fabs(jph - .5); }
  /* SynthP의 공용 LFO(lr 기본 5Hz, s&h 값). 전용 엔진은 이 값을 쓰지 않지만 JS는 한 주기마다 Math.random을 부르므로
     난수 열을 JS와 같게 두려고 똑같이 하나 소비한다 */
  lph += 5 * ISR; if (lph >= 1) { lph -= 1; rng.next(); }
}
void Synth::process(float* L, float* R, int n, const Event* ev, int nev) {
  int j = 0;
  for (int i = 0; i < n; i++) {
    if (bpos == 0) prep();
    if (++bpos >= 128) bpos = 0;
    while (j < nev && ev[j].off <= i) handle(ev[j++]);
    lfoTick();
    double l = 0, r = 0;
    for (int jv = (int)vs.size() - 1; jv >= 0; jv--) {
      Voice* v = vs[jv]; double s = renderV(v);
      if (v->kill) { s *= 1 - v->kill / 96.0; if (++v->kill >= 96) v->dead = true; }
      if (v->dead) { vs.erase(vs.begin() + jv); freeV.push_back(v); continue; }
      l += s * .7071; r += s * .7071;
    }
    /* JS는 Float32Array에 쓴 뒤 후처리가 그 값을 읽는다 */
    double a = (float)l, b = (float)r; const double* q = p();
    if (model == E_JN6) { using namespace JN6; /* machine post: HPF와 코러스 */
      if (!jcInit) { jcInit = true; for (auto& c : jc) { c = JCh(); c.l1.lp(9000, .7071, SR); } jcp = 0; jdx = jdy = jhx = jhy = jbl = 0; }
      const int hp = sel(q[k_hpf], 4), cho = sel(q[k_cho], 4); const double ha = k.jhA;
      static const double RT[4] = {0, .513, .863, 9.75}; const double rt = RT[cho], lo = cho == 3 ? 3.3 : 1.66, hi = cho == 3 ? 3.7 : 5.35;
      double x = a * 1.4142; /* 보이스 합(모노). 출력단 커플링(약 10Hz)으로 펄스의 직류 성분을 뺀다 */
      const double dc = x - jdx + .9987 * jdy; jdx = x; jdy = dc; x = dc;
      if (hp == 0) { jbl += (x - jbl) * k.jbA; x += jbl * 1.2; } else if (hp >= 2) { const double y = ha * (jhy + x - jhx); jhx = x; jhy = y; x = y; }
      if (cho) {
        jcp += rt * ISR; if (jcp >= 1) jcp -= 1; const double tri = 1 - 4 * std::fabs(jcp - .5), m = cho == 3 ? std::sin(jcp * 6.2832) : tri; const double mid = (lo + hi) / 2, dep = (hi - lo) / 2;
        const double ca = jc[0].run(x, mid + dep * m, SR), cb = jc[1].run(x, mid + (cho == 3 ? 1 : -1) * dep * m, SR); a = (x + ca) * .5; b = (x + cb) * .5;
      } else { a = b = x * .7071; }
      a = (float)a; b = (float)b;
    }
    if (model == E_DX7) { /* 출력단 커플링 콘덴서: 피드백·비대칭 변조로 생기는 직류를 뺀다 */
      dxl = a - dxlx + .9987 * dxl; dxlx = a; dxr = b - dxrx + .9987 * dxr; dxrx = b; a = (float)dxl; b = (float)dxr;
    }
    const double vol = q[volIdx[model]];
    L[i] = (float)(a * vol); R[i] = (float)(b * vol);
  }
}

} // namespace caps
