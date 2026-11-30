/* capsule 전체 모델 오프라인 렌더: AU와 같은 Core(네이티브 C++ 또는 JSC + worklet.js) 경로
   crender --list                                   모델(화면 순서)과 프리셋
   crender --all [--json] [--seed] [--sr 48000] [--bs 128] [--only id,id] [--dump DIR]
       모든 모델, 모든 프리셋을 tools/sim/ded.js와 같은 악구(36, 48, 43 액센트, 55, 벨로시티 0.85)로 4초 렌더:
       peak, rms, 끝 레벨, 남은 보이스, NaN, 57번 음 1.2초의 가장 큰 봉우리 주파수, 렌더 시간(ms)
       --seed: Math.random(JS)과 Rng(C++)를 xorshift32 같은 시드로 (비교 도구 compare_all.js가 쓴다)
       --dump: 악구 렌더의 왼쪽 채널을 DIR/모델_프리셋.f32로 (표본 단위 비교용)
       --bs: 호스트 버퍼 크기(이벤트는 그 안의 표본 위치). 128의 배수가 아니면 JSC 경로는 이벤트가 다음 블록으로 밀릴 수 있다
   crender --chain id,id,..|all [--bs n]            AU처럼 한 엔진에서 모델을 차례로 바꿔 렌더(모델 사이 상태 누수 검사)
   crender --remote HELPER [--chain ...] [--bs n]   같은 모델들을 AU의 도우미 프로세스 경로(capsule-js)로 실시간 속도로 렌더: 왕복 시간, 늦은 버퍼
   crender --cpu [--sr 48000] [--only id,..]       모델마다 init 프리셋으로 악구 4초 + 6음 화음 3초 렌더 시간(두 번째), 블록 최대 시간(처음/두 번째)
   crender -m id [-p n] [-o out.wav] [--raw out.f32] [--note n] [--seed]
   자원: 실행 파일 기준 ../res/models.json, ../res/prelude.js, ../../worklet.js (--res DIR, --worklet FILE로 바꿀 수 있음) */
#include "../dsp/core.h"
#include "../dsp/remote.h"
#include <mach-o/dyld.h>
#include <chrono>
#include <thread>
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
static const std::vector<Note> PH = {{36, 0, .35, false}, {48, .5, .35, false}, {43, 1, .35, true}, {55, 1.5, .6, false}};
static const uint32_t SEED = 0x2545F491u;

struct Out { std::vector<float> l, r; bool nan = false; int vs = 0; double ms = 0, blkMax = 0; };

/* ded.js: 이벤트 at(초)은 ti = b*128/SR + i/SR >= at 인 첫 표본에서 처리된다. 같은 표본 위치를 MIDI 오프셋으로 넣는다 */
static Out renderPhrase(Core& C, const Patch& P, const std::vector<Note>& notes, double dur, int bs, bool seed) {
  const double SR = C.sampleRate();
  C.restart(seed ? SEED : 0); C.load(P);
  struct TE { double at; bool on; int n; bool ac; };
  std::vector<TE> tev;
  for (auto& n : notes) { tev.push_back({n.at, true, n.n, n.ac}); tev.push_back({n.at + n.dur, false, n.n, false}); }
  std::stable_sort(tev.begin(), tev.end(), [](const TE& a, const TE& b) { return a.at < b.at; });
  const int nb = (int)std::ceil(dur * SR / 128); const int N = nb * 128;
  std::vector<std::pair<int, TE>> ev; size_t k = 0;
  for (int s = 0; s < N && k < tev.size(); s++) { const double ti = (s / 128) * 128 / SR + (s % 128) * (1 / SR); while (k < tev.size() && tev[k].at <= ti) ev.push_back({s, tev[k++]}); }
  Out o; o.l.resize(N); o.r.resize(N);
  size_t j = 0; auto t0 = std::chrono::steady_clock::now();
  for (int pos = 0; pos < N; pos += bs) {
    const int n = std::min(bs, N - pos);
    while (j < ev.size() && ev[j].first < pos + n) { auto& e = ev[j++]; if (e.second.on) C.noteOn(e.second.n, .85, e.second.ac, e.first - pos); else C.noteOff(e.second.n, e.first - pos); }
    auto b0 = std::chrono::steady_clock::now();
    C.process(o.l.data() + pos, o.r.data() + pos, n);
    o.blkMax = std::max(o.blkMax, std::chrono::duration<double, std::milli>(std::chrono::steady_clock::now() - b0).count());
  }
  o.ms = std::chrono::duration<double, std::milli>(std::chrono::steady_clock::now() - t0).count();
  for (int i = 0; i < N; i++) if (!std::isfinite(o.l[i]) || !std::isfinite(o.r[i])) o.nan = true;
  o.vs = C.voices();
  if (!C.native() && C.js()) o.vs = C.js()->voices();
  return o;
}
struct St { double pk, rms; };
static St stats(const std::vector<float>& x, size_t a, size_t b) {
  double pk = 0, s = 0; b = std::min(b, x.size());
  for (size_t i = a; i < b; i++) { pk = std::max(pk, (double)std::fabs(x[i])); s += (double)x[i] * x[i]; }
  return {pk, std::sqrt(s / std::max<size_t>(1, b - a))};
}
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
  const double den = 2 * (y0 - 2 * y1 + y2); const double d = den != 0 ? (y0 - y2) / den : (y0 - y2);
  return (bi + d) * SR / n;
}
static void writeWav(const char* path, const Out& R, double SR) {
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
static std::string exeDir() {
  char buf[4096]; uint32_t n = sizeof buf; if (_NSGetExecutablePath(buf, &n)) return ".";
  std::string s(buf); const size_t k = s.rfind('/'); return k == std::string::npos ? "." : s.substr(0, k);
}
static std::string esc(const std::string& s) { std::string o; jstr(o, s); return o; }

int main(int argc, char** argv) {
  double SR = 48000; int bs = 128, preset = 0, single = -1; bool all = false, json = false, list = false, seed = false, cpu = false; std::string chain, helper;
  std::string mid, out, raw, only, dump, res = exeDir() + "/../res", wk = exeDir() + "/../../worklet.js";
  for (int i = 1; i < argc; i++) {
    std::string a = argv[i]; auto nx = [&]() { return std::string(i + 1 < argc ? argv[++i] : ""); };
    if (a == "-m") mid = nx(); else if (a == "-p") preset = std::atoi(nx().c_str()); else if (a == "-o") out = nx(); else if (a == "--raw") raw = nx();
    else if (a == "--sr") SR = std::atof(nx().c_str()); else if (a == "--bs") bs = std::max(1, std::atoi(nx().c_str())); else if (a == "--note") single = std::atoi(nx().c_str());
    else if (a == "--all") all = true; else if (a == "--json") json = true; else if (a == "--list") list = true; else if (a == "--seed") seed = true; else if (a == "--cpu") cpu = true;
    else if (a == "--only") only = "," + nx() + ","; else if (a == "--res") res = nx(); else if (a == "--dump") dump = nx(); else if (a == "--chain") chain = nx(); else if (a == "--remote") helper = nx(); else if (a == "--worklet") wk = nx();
    else { std::fprintf(stderr, "unknown arg %s\n", a.c_str()); return 2; }
  }
  Catalog cat; std::string err;
  if (!cat.load(res + "/models.json", &err)) { std::fprintf(stderr, "%s\n", err.c_str()); return 1; }
  const std::string prelude = readFile(res + "/prelude.js"), worklet = readFile(wk);
  if (prelude.empty() || worklet.empty()) { std::fprintf(stderr, "cannot read prelude.js or worklet.js (%s)\n", wk.c_str()); return 1; }
  if (list) {
    for (int oi : cat.order) { const Model& m = cat.models[oi]; std::printf("%3d %-14s %-34s %-6s %s  %zu presets\n", cat.rank[oi], m.id.c_str(), cat.label(oi).c_str(), m.e.c_str(), m.native >= 0 ? "native" : "jsc", m.pre.size()); }
    return 0;
  }
  auto tc = std::chrono::steady_clock::now();
  Core C(cat, SR, prelude, worklet);
  if (!C.jsOK()) { std::fprintf(stderr, "jsc: %s\n", C.jsError().c_str()); return 1; }
  const double ctxMs = std::chrono::duration<double, std::milli>(std::chrono::steady_clock::now() - tc).count();
  auto want = [&](const Model& m) { return only.empty() || only.find("," + m.id + ",") != std::string::npos; };
  if (!helper.empty()) {
    /* AU와 같은 도우미 프로세스 경로(RemoteCore)로 --chain 모델들을 렌더: 왕복 시간, 늦은 버퍼 수 */
    RemoteCore rc; std::string e2;
    const int lat = 256 * (int)std::ceil(SR / 48000.0);
    if (!rc.start(helper, res, wk, SR, lat, 10, &e2)) { std::fprintf(stderr, "remote: %s\n", e2.c_str()); return 1; }
    std::vector<int> ids; if (chain.empty() || chain == "all") ids = cat.order; else { size_t p = 0; while (p <= chain.size()) { size_t e = chain.find(',', p); if (e == std::string::npos) e = chain.size(); const int m = cat.find(chain.substr(p, e - p)); if (m >= 0) ids.push_back(m); p = e + 1; } }
    const int N = (int)(2.5 * SR); std::vector<float> l(N), r(N); int bad = 0;
    for (int m : ids) {
      Patch P; P.init(cat, m, 0); rc.load(P.toJSON(cat)); rc.reset();
      const uint32_t late0 = rc.late(); uint32_t late1 = late0; double wall = 0, mx = 0;
      /* 실시간처럼 버퍼마다 시계를 기다린다(호스트 오디오 스레드 흉내) */
      const auto start = std::chrono::steady_clock::now();
      for (int pos = 0; pos < N; pos += bs) {
        std::this_thread::sleep_until(start + std::chrono::duration<double>(pos / SR));
        const int n = std::min(bs, N - pos);
        for (auto& nt : PH) { const int on = (int)std::ceil(nt.at * SR), off = (int)std::ceil((nt.at + nt.dur) * SR);
          if (on >= pos && on < pos + n) rc.noteOn(nt.n, .85, nt.ac, on - pos); if (off >= pos && off < pos + n) rc.noteOff(nt.n, off - pos); }
        auto t0 = std::chrono::steady_clock::now();
        if (pos < SR * .25) late1 = rc.late();
        rc.process(l.data() + pos, r.data() + pos, n, 1000.0 * n / SR * .75);
        const double ms = std::chrono::duration<double, std::milli>(std::chrono::steady_clock::now() - t0).count(); wall += ms; mx = std::max(mx, ms);
      }
      St s = stats(l, 0, N); const bool b = s.pk < .005 || !std::isfinite(s.pk); if (b) bad++;
      std::printf("  %-14s pk %.3f rms %.4f  round trip %.1f%% max %.2f ms  late %u (싣고 0.25초 안 %u, 그 뒤 %u)%s %s\n", cat.models[m].id.c_str(), s.pk, s.rms, wall / 25, mx, rc.late() - late0, late1 - late0, rc.late() - late1, b ? "  <<<" : "", rc.exc());
    }
    std::printf(bad ? "BAD %d\n" : "OK\n", bad); return bad ? 1 : 0;
  }
  if (!chain.empty()) {
    /* AU처럼 한 SynthP에서 모델을 차례로 바꾼다(restart 없음). 모델 사이에 상태가 새는지 본다. "all" = 화면 순서 전체 */
    std::vector<int> ids;
    if (chain == "all") ids = cat.order;
    else { size_t p = 0; while (p <= chain.size()) { size_t e = chain.find(',', p); if (e == std::string::npos) e = chain.size(); const int m = cat.find(chain.substr(p, e - p)); if (m >= 0) ids.push_back(m); p = e + 1; } }
    int bad = 0; C.restart(0);
    const double SRr = C.sampleRate(); const int N = (int)(2.5 * SRr); std::vector<float> l(N), r(N);
    for (int m : ids) {
      Patch P; P.init(cat, m, 0); C.load(P);
      for (int pos = 0, k = 0; pos < N; pos += bs, k++) {
        const int n = std::min(bs, N - pos);
        for (auto& nt : PH) { const int on = (int)std::ceil(nt.at * SRr), off = (int)std::ceil((nt.at + nt.dur) * SRr);
          if (on >= pos && on < pos + n) C.noteOn(nt.n, .85, nt.ac, on - pos); if (off >= pos && off < pos + n) C.noteOff(nt.n, off - pos); }
        C.process(l.data() + pos, r.data() + pos, n);
      }
      St s = stats(l, 0, N); const std::string exc = C.native() ? "" : C.js()->lastException();
      const bool b = s.pk < .005 || !std::isfinite(s.pk) || !exc.empty(); if (b) bad++;
      std::printf("  %-14s %-8s pk %.3f rms %.4f%s%s\n", cat.models[m].id.c_str(), cat.models[m].engineFor(P.v).c_str(), s.pk, s.rms, b ? "  <<< " : "", exc.c_str());
    }
    std::printf(bad ? "BAD %d\n" : "OK\n", bad); return bad ? 1 : 0;
  }
  if (cpu) {
    std::printf("jsc context %.0f ms. 렌더 시간은 실시간 대비 %% (한 코어), 블록 최대는 128 프레임 블록(%.2f ms) 하나의 최악 시간\n", ctxMs, 128 / SR * 1000);
    std::printf("%-14s %-8s %-7s %9s %9s %11s %11s\n", "model", "engine", "path", "phrase%", "chord6%", "cold max ms", "warm max ms");
    for (int oi : cat.order) {
      const Model& m = cat.models[oi]; if (!want(m)) continue;
      Patch P; P.init(cat, oi, 0);
      std::vector<Note> ch; for (int n : {48, 52, 55, 59, 62, 64}) ch.push_back({n, 0, 3, false});
      /* 처음 렌더(JIT가 아직 차갑다)의 블록 최대, 같은 것을 다시 렌더한 뒤의 값 */
      Out a = renderPhrase(C, P, PH, 4, bs, false);
      Out b = renderPhrase(C, P, ch, 3.5, bs, false);
      Out a2 = renderPhrase(C, P, PH, 4, bs, false);
      Out b2 = renderPhrase(C, P, ch, 3.5, bs, false);
      std::printf("%-14s %-8s %-7s %8.1f%% %8.1f%% %11.3f %11.3f\n", m.id.c_str(), m.engineFor(P.v).c_str(), m.native >= 0 ? "native" : "jsc", a2.ms / 40, b2.ms / 35, std::max(a.blkMax, b.blkMax), std::max(a2.blkMax, b2.blkMax));
      std::fflush(stdout);
    }
    return 0;
  }
  if (all) {
    int bad = 0; bool first = true;
    if (json) std::printf("[\n");
    for (int oi : cat.order) {
      const Model& m = cat.models[oi]; if (!want(m)) continue;
      for (size_t p = 0; p < m.pre.size(); p++) {
        Patch P; P.init(cat, oi, (int)p);
        Out R = renderPhrase(C, P, PH, 4, bs, seed);
        St s = stats(R.l, 0, R.l.size()), tail = stats(R.l, R.l.size() - (size_t)(SR * .1), R.l.size());
        if (!dump.empty()) { FILE* f = std::fopen((dump + "/" + m.id + "_" + std::to_string(p) + ".f32").c_str(), "wb"); if (f) { std::fwrite(R.l.data(), 4, R.l.size(), f); std::fclose(f); } }
        Out Q = renderPhrase(C, P, {{57, 0, 1.2, false}}, 1.3, bs, seed);
        const double pf = peakFreq(Q.l, (size_t)(SR * .1), 16384, SR);
        const std::string exc = C.native() ? "" : C.js()->lastException();
        const bool quiet = s.pk < .005;
        if (R.nan || quiet || !exc.empty()) bad++;
        if (json) std::printf("%s {\"id\":%s,\"preset\":%zu,\"name\":%s,\"path\":\"%s\",\"pk\":%.6f,\"rms\":%.6f,\"tail\":%.6f,\"vs\":%d,\"nan\":%s,\"f\":%.3f,\"ms\":%.2f,\"exc\":%s}",
                              first ? "" : ",\n", esc(m.id).c_str(), p, esc(m.pre[p].name).c_str(), m.native >= 0 ? "native" : "jsc", s.pk, s.rms, tail.pk, R.vs, R.nan ? "true" : "false", pf, R.ms, esc(exc).c_str());
        else std::printf("  %-36s %-6s pk %.3f rms %.4f vs %d f %8.1fHz %6.1fms%s%s%s\n", (m.id + " / " + m.pre[p].name).c_str(), m.native >= 0 ? "native" : "jsc", s.pk, s.rms, R.vs, pf, R.ms, R.nan ? "  <<< NaN" : "", quiet ? "  <<< quiet" : "", exc.empty() ? "" : ("  <<< " + exc).c_str());
        first = false; std::fflush(stdout);
      }
    }
    if (json) std::printf("\n]\n"); else std::printf(bad ? "BAD %d\n" : "OK\n", bad);
    return bad ? 1 : 0;
  }
  if (mid.empty()) { std::fprintf(stderr, "usage: crender --list | --all [--json] [--seed] | --cpu | -m <id> [-p n] [-o out.wav] [--note n]\n"); return 2; }
  const int oi = cat.find(mid); if (oi < 0) { std::fprintf(stderr, "no model %s\n", mid.c_str()); return 2; }
  Patch P; P.init(cat, oi, preset);
  std::vector<Note> ph = PH; double dur = 4; if (single >= 0) { ph = {{single, 0, 1.2, false}}; dur = 1.3; }
  Out R = renderPhrase(C, P, ph, dur, bs, seed);
  St s = stats(R.l, 0, R.l.size());
  std::printf("%s / %s  %s  sr %.0f  pk %.4f rms %.4f  nan %s  voices left %d  %.1f ms", mid.c_str(), cat.models[oi].pre[std::min<size_t>(preset, cat.models[oi].pre.size() - 1)].name.c_str(),
              C.native() ? "native" : "jsc", SR, s.pk, s.rms, R.nan ? "yes" : "no", R.vs, R.ms);
  if (single >= 0) std::printf("  peak %.2fHz", peakFreq(R.l, (size_t)(SR * .1), 16384, SR));
  if (!C.native() && !C.js()->lastException().empty()) std::printf("\n  exception: %s", C.js()->lastException().c_str());
  std::printf("\n");
  if (!out.empty()) writeWav(out.c_str(), R, SR);
  if (!raw.empty()) { FILE* f = std::fopen(raw.c_str(), "wb"); if (f) { std::fwrite(R.l.data(), 4, R.l.size(), f); std::fwrite(R.r.data(), 4, R.r.size(), f); std::fclose(f); } }
  return 0;
}
