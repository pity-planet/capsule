/* capsule 오프라인 렌더 (C++ DSP 검증용)
   render --list                                  모델과 프리셋 목록
   render -m tb303 -p 0 [-o out.wav] [--sr 48000] [--dur 4] [--note 57] [--set key=value ...]
      모델 프리셋 하나를 렌더해 peak, rms, NaN, 끝에 남은 보이스를 출력한다. -o를 주면 16비트 스테레오 WAV 저장
      악구는 tools/sim/ded.js와 같다: 36, 48, 43(액센트), 55를 0.5초 간격, 벨로시티 0.85. --note를 주면 그 음 하나를 1.2초
   render --all [--json] [--sr 48000]              모든 모델, 모든 프리셋의 수치(ded.js와 같은 악구) + 음정 검사
   소리는 귀로 판단해야 한다. 여기서는 수치만 본다. */
#include "../dsp/synth.h"
#include <cmath>
#include <complex>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <string>
#include <vector>
#include <algorithm>

using namespace caps;

struct Note { int n; double at, dur; bool ac; };
struct Result { std::vector<float> l, r; bool nan = false; int vs = 0; };

static Result renderPhrase(int model, const double* params, const std::vector<Note>& notes, double dur, double SR) {
  Synth S(SR);
  S.setModel(model);
  for (int i = 0; i < MODELS[model]->nparam; i++) S.P[model][i] = params[i];
  /* ded.js: 이벤트 시각 at(초)은 블록 b, 블록 안 i에서 ti = b*128/SR + i/SR >= at 인 첫 샘플에서 처리된다 */
  struct TE { double at; Event e; };
  std::vector<TE> tev;
  for (auto& n : notes) {
    Event on; on.type = Event::ON; on.note = n.n; on.vel = .85; on.ac = n.ac; tev.push_back({n.at, on});
    Event off; off.type = Event::OFF; off.note = n.n; tev.push_back({n.at + n.dur, off});
  }
  std::stable_sort(tev.begin(), tev.end(), [](const TE& a, const TE& b) { return a.at < b.at; });
  const int nb = (int)std::ceil(dur * SR / 128); const int N = nb * 128;
  std::vector<Event> ev;
  size_t k = 0;
  for (int s = 0; s < N && k < tev.size(); s++) {
    const double ti = (s / 128) * 128 / SR + (s % 128) * (1 / SR);
    while (k < tev.size() && tev[k].at <= ti) { Event e = tev[k].e; e.off = s; ev.push_back(e); k++; }
  }
  Result R; R.l.resize(N); R.r.resize(N);
  S.process(R.l.data(), R.r.data(), N, ev.data(), (int)ev.size());
  for (int i = 0; i < N; i++) if (!std::isfinite(R.l[i]) || !std::isfinite(R.r[i])) R.nan = true;
  R.vs = S.voiceCount();
  return R;
}

struct St { double pk, rms; };
static St stats(const std::vector<float>& x, size_t a, size_t b) {
  double pk = 0, s = 0; b = std::min(b, x.size());
  for (size_t i = a; i < b; i++) { pk = std::max(pk, (double)std::fabs(x[i])); s += (double)x[i] * x[i]; }
  return {pk, std::sqrt(s / std::max<size_t>(1, b - a))};
}
/* ded.js spectrum()과 같은 방법: 핸 창, 가장 큰 봉우리를 포물선 보간 */
static double peakFreq(const std::vector<float>& x, size_t a, int n, double SR) {
  std::vector<std::complex<double>> X(n);
  for (int i = 0; i < n; i++) { const double w = .5 - .5 * std::cos(2 * M_PI * i / n); X[i] = (a + i < x.size() ? x[a + i] : 0) * w; }
  for (int i = 1, j = 0; i < n; i++) { int bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) std::swap(X[i], X[j]); }
  for (int len = 2; len <= n; len <<= 1) {
    const std::complex<double> wl = std::polar(1.0, -2 * M_PI / len);
    for (int i = 0; i < n; i += len) { std::complex<double> w = 1; for (int j = 0; j < len / 2; j++) { auto u = X[i + j], v = X[i + j + len / 2] * w; X[i + j] = u + v; X[i + j + len / 2] = u - v; w *= wl; } }
  }
  std::vector<double> m(n / 2); int bi = 1;
  for (int i = 1; i < n / 2; i++) { m[i] = std::abs(X[i]); if (m[i] > m[bi]) bi = i; }
  const double y0 = m[bi - 1], y1 = m[bi], y2 = bi + 1 < n / 2 ? m[bi + 1] : 0;
  double den = 2 * (y0 - 2 * y1 + y2); const double d = den != 0 ? (y0 - y2) / den : (y0 - y2);
  return (bi + d) * SR / n;
}
static void writeWav(const char* path, const Result& R, double SR) {
  FILE* f = std::fopen(path, "wb"); if (!f) { std::perror(path); return; }
  const uint32_t N = (uint32_t)R.l.size(), sr = (uint32_t)SR, bytes = N * 4;
  auto u32 = [&](uint32_t v) { std::fwrite(&v, 4, 1, f); }; auto u16 = [&](uint16_t v) { std::fwrite(&v, 2, 1, f); };
  std::fwrite("RIFF", 1, 4, f); u32(36 + bytes); std::fwrite("WAVEfmt ", 1, 8, f); u32(16); u16(1); u16(2); u32(sr); u32(sr * 4); u16(4); u16(16);
  std::fwrite("data", 1, 4, f); u32(bytes);
  for (uint32_t i = 0; i < N; i++) {
    int16_t a = (int16_t)std::max(-32767.0, std::min(32767.0, std::round(R.l[i] * 30000.0)));
    int16_t b = (int16_t)std::max(-32767.0, std::min(32767.0, std::round(R.r[i] * 30000.0)));
    std::fwrite(&a, 2, 1, f); std::fwrite(&b, 2, 1, f);
  }
  std::fclose(f);
}
static int findModel(const char* s) {
  for (int m = 0; m < NMODELS; m++) if (!std::strcmp(MODELS[m]->id, s) || !std::strcmp(MODELS[m]->eng, s)) return m;
  int i = std::atoi(s); return (i >= 0 && i < NMODELS) ? i : -1;
}
static const std::vector<Note> PH = {{36, 0, .35, false}, {48, .5, .35, false}, {43, 1, .35, true}, {55, 1.5, .6, false}};

int main(int argc, char** argv) {
  double SR = 48000, dur = 4; int model = -1, preset = 0, single = -1; const char* out = nullptr; const char* raw = nullptr; bool all = false, json = false, list = false;
  std::vector<std::pair<std::string, double>> sets;
  for (int i = 1; i < argc; i++) {
    std::string a = argv[i]; auto nx = [&]() { return i + 1 < argc ? argv[++i] : (char*)""; };
    if (a == "-m") model = findModel(nx());
    else if (a == "-p") preset = std::atoi(nx());
    else if (a == "-o") out = nx();
    else if (a == "--raw") raw = nx(); /* float32 L 전체 다음 R 전체 (비교 디버그용) */
    else if (a == "--sr") SR = std::atof(nx());
    else if (a == "--dur") dur = std::atof(nx());
    else if (a == "--note") single = std::atoi(nx());
    else if (a == "--set") { std::string kv = nx(); auto e = kv.find('='); if (e != std::string::npos) sets.push_back({kv.substr(0, e), std::atof(kv.c_str() + e + 1)}); }
    else if (a == "--all") all = true;
    else if (a == "--json") json = true;
    else if (a == "--list") list = true;
    else { std::fprintf(stderr, "unknown arg %s\n", a.c_str()); return 2; }
  }
  if (list) {
    for (int m = 0; m < NMODELS; m++) { std::printf("%s (%s): %d params\n", MODELS[m]->id, MODELS[m]->name, MODELS[m]->nparam); for (int p = 0; p < MODELS[m]->npreset; p++) std::printf("  %2d %s\n", p, MODELS[m]->presetNames[p]); }
    return 0;
  }
  if (all) {
    int bad = 0;
    if (json) std::printf("[\n");
    bool first = true;
    for (int m = 0; m < NMODELS; m++) {
      const ModelDef* d = MODELS[m];
      for (int p = 0; p < d->npreset; p++) {
        const double* pv = d->presets + p * d->nparam;
        Result R = renderPhrase(m, pv, PH, 4, SR);
        St s = stats(R.l, 0, R.l.size()), tail = stats(R.l, R.l.size() - (size_t)(SR * .1), R.l.size());
        Result Q = renderPhrase(m, pv, {{57, 0, 1.2, false}}, 1.3, SR);
        const double pf = peakFreq(Q.l, (size_t)(SR * .1), 16384, SR);
        const bool stuck = R.vs > 0 && tail.pk < 1e-4;
        if (R.nan || stuck || s.pk < .005) bad++;
        if (json) std::printf("%s {\"id\":\"%s\",\"preset\":%d,\"name\":\"%s\",\"pk\":%.6f,\"rms\":%.6f,\"tail\":%.6f,\"vs\":%d,\"nan\":%s,\"f\":%.3f}", first ? "" : ",\n", d->id, p, d->presetNames[p], s.pk, s.rms, tail.pk, R.vs, R.nan ? "true" : "false", pf);
        else std::printf("  %-34s pk %.3f rms %.3f vs %d f %.1fHz%s%s\n", (std::string(d->id) + " / " + d->presetNames[p]).c_str(), s.pk, s.rms, R.vs, pf, R.nan ? "  <<< NaN" : "", stuck ? "  <<< stuck voice" : "");
        first = false;
      }
    }
    if (json) std::printf("\n]\n"); else std::printf(bad ? "BAD %d\n" : "OK\n", bad);
    return bad ? 1 : 0;
  }
  if (model < 0) { std::fprintf(stderr, "usage: render --list | --all [--json] | -m <model> -p <preset> [-o out.wav] [--sr SR] [--dur s] [--note n] [--set key=value]\n"); return 2; }
  const ModelDef* d = MODELS[model]; if (preset < 0 || preset >= d->npreset) preset = 0;
  std::vector<double> pv(d->presets + preset * d->nparam, d->presets + (preset + 1) * d->nparam);
  for (auto& kv : sets) { int i = -1; for (int j = 0; j < d->nparam; j++) if (kv.first == d->spec[j].key) i = j; if (i < 0) { std::fprintf(stderr, "no param %s\n", kv.first.c_str()); return 2; } pv[i] = kv.second; }
  std::vector<Note> ph = PH; if (single >= 0) { ph = {{single, 0, 1.2, false}}; if (dur == 4) dur = 1.3; }
  Result R = renderPhrase(model, pv.data(), ph, dur, SR);
  St s = stats(R.l, 0, R.l.size());
  std::printf("%s / %s  sr %.0f  pk %.4f rms %.4f  nan %s  voices left %d", d->id, d->presetNames[preset], SR, s.pk, s.rms, R.nan ? "yes" : "no", R.vs);
  if (single >= 0) std::printf("  peak %.2fHz (want %.2fHz for 8')", peakFreq(R.l, (size_t)(SR * .1), 16384, SR), 440 * std::pow(2.0, (single - 69) / 12.0));
  std::printf("\n");
  if (out) writeWav(out, R, SR);
  if (raw) { FILE* f = std::fopen(raw, "wb"); if (f) { std::fwrite(R.l.data(), 4, R.l.size(), f); std::fwrite(R.r.data(), 4, R.r.size(), f); std::fclose(f); } }
  return 0;
}
