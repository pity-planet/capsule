/* 모델 목록(plugin/res/models.json, export_models.js가 defs.js에서 만든다)과 패치(지금 모델 + 파라미터 값)
   - 모델마다 키 합집합 keys, 키별 spec(패널 단위 범위, 곡선, 선택지), 쪽(4칸씩, 빈 칸 = -1), 프리셋(값 벡터, NaN = 키 없음)
   - 매크로: p1..p32 = 쪽 순서대로 8쪽 × 4칸 (macroKey)
   - 렌더 스레드에서는 쓰지 않는다(할당이 있음) */
#pragma once
#include <cmath>
#include <string>
#include <vector>
#include "json.h"

namespace caps {

const int NMACRO = 32;

struct KSpec {
  bool ok = false;
  std::string label, curve = "lin";
  double mn = 0, mx = 1, d = 0;
  std::vector<std::string> opts;
  bool isSel() const { return curve == "sel"; }
  bool isInt() const { return curve == "int"; }
  double clamp(double v) const;
  std::string fmt(double v) const; /* 화면 표시: 선택지 이름이나 숫자 */
};
struct MPage { std::string name; int k[4] = {-1, -1, -1, -1}; };
struct MPreset { std::string name; std::vector<double> v; };
struct RomRecipe { std::string e; std::vector<std::pair<std::string, double>> p; };

struct Model {
  std::string id, code, name, cat, e, approx, samp, romLib;
  int native = -1;            /* caps::MODELS 번호(네이티브 C++ 엔진), 아니면 -1 = JSC */
  bool trk = false, drum = false;
  std::vector<std::string> keys;
  std::vector<KSpec> spec;    /* keys와 같은 순서 */
  std::vector<MPage> pages;
  std::vector<MPreset> pre;   /* 0 = init */
  std::vector<std::string> fx, midifx;
  std::vector<RomRecipe> rom; /* rom 모델: 프로그램마다 엔진과 파라미터 */
  std::vector<int> nativeIdx; /* 키마다 네이티브 Synth::P 번호, 없으면 -1 */
  int keyIndex(const std::string& k) const { for (size_t i = 0; i < keys.size(); i++) if (keys[i] == k) return (int)i; return -1; }
  int macroKey(int i) const { const int pg = i / 4, s = i % 4; return pg < (int)pages.size() ? pages[pg].k[s] : -1; }
  std::string engineFor(const std::vector<double>& v) const; /* rom이면 프로그램의 엔진 */
};

struct Catalog {
  std::vector<Model> models;
  std::vector<std::string> cats;
  std::vector<int> order;      /* 화면/AU 순서(분류별로 묶음) → models 번호 */
  std::vector<int> rank;       /* models 번호 → 화면 순서 */
  bool load(const std::string& path, std::string* err);
  bool loadText(const std::string& text, std::string* err);
  int find(const std::string& id) const { for (size_t i = 0; i < models.size(); i++) if (models[i].id == id) return (int)i; return -1; }
  std::string label(int m) const { return models[m].cat + " / " + models[m].name; }
};

/* 패치: 지금 모델과 그 모델의 모든 키 값 (NaN = 웹 앱에서 p에 없는 키) */
struct Patch {
  int model = 0;
  std::vector<double> v;
  void init(const Catalog& c, int m, int preset = 0) { model = m; const Model& md = c.models[m]; v = md.pre[preset < (int)md.pre.size() ? preset : 0].v; }
  double get(const Model& md, int k) const { double x = k >= 0 && k < (int)v.size() ? v[k] : NAN; return std::isnan(x) && k >= 0 ? md.spec[k].d : x; }
  /* 상태 저장용 JSON: {"model":"id","p":{키:값,...}} */
  std::string toJSON(const Catalog& c) const;
  /* 엔진에 보낼 파라미터 객체 JSON (NaN 키는 뺀다) + bpm */
  std::string paramsJSON(const Catalog& c, double bpm) const;
  bool fromJSON(const Catalog& c, const std::string& s);
  /* 예전 capsule 1 텍스트 형식("model=id" 다음 "id.key=value" 줄) */
  bool fromLegacy(const Catalog& c, const std::string& s);
};

std::string readFile(const std::string& path);

} // namespace caps
