#include "catalog.h"
#include <algorithm>
#include <cstring>
#include <fstream>
#include <sstream>
#include "defs_gen.h"

namespace caps {

std::string readFile(const std::string& path) {
  std::ifstream f(path, std::ios::binary); if (!f) return std::string();
  std::ostringstream ss; ss << f.rdbuf(); return ss.str();
}

double KSpec::clamp(double v) const {
  if (!(v == v)) v = d;
  v = std::max(mn, std::min(mx, v));
  if (isSel() || isInt()) v = std::round(v);
  return v;
}
std::string KSpec::fmt(double v) const {
  char b[48];
  if (isSel()) { const int i = (int)std::lround(v); if (i >= 0 && i < (int)opts.size() && !opts[i].empty()) return opts[i]; std::snprintf(b, sizeof b, "%d", i); return b; }
  if (isInt()) { std::snprintf(b, sizeof b, "%d", (int)std::lround(v)); return b; }
  const double a = std::fabs(v);
  if (a >= 1000) std::snprintf(b, sizeof b, "%.0f", v);
  else if (a >= 100) std::snprintf(b, sizeof b, "%.1f", v);
  else if (std::fabs(mx - mn) <= 3 || a < 1) std::snprintf(b, sizeof b, "%.3f", v);
  else std::snprintf(b, sizeof b, "%.2f", v);
  return b;
}
std::string Model::engineFor(const std::vector<double>& v) const {
  if (rom.empty()) return e;
  const int k = keyIndex("prog"); int p = k >= 0 && k < (int)v.size() && !std::isnan(v[k]) ? (int)std::lround(v[k]) : 0;
  p = std::max(0, std::min((int)rom.size() - 1, p)); return rom[p].e;
}

bool Catalog::load(const std::string& path, std::string* err) {
  std::string t = readFile(path);
  if (t.empty()) { if (err) *err = "cannot read " + path; return false; }
  return loadText(t, err);
}

bool Catalog::loadText(const std::string& text, std::string* err) {
  JVal root; if (!jparse(text, root, err)) return false;
  const JVal* ms = root.get("models"); const JVal* cs = root.get("cats");
  if (!ms || ms->t != JVal::ARR || !cs) { if (err) *err = "models.json: no models"; return false; }
  models.clear(); cats.clear(); order.clear();
  for (auto& c : cs->a) cats.push_back(c.str());
  for (auto& j : ms->a) {
    Model m;
    m.id = j.get("id")->str(); m.code = j.get("code")->str(); m.name = j.get("name")->str(); m.cat = j.get("cat")->str(); m.e = j.get("e")->str();
    if (auto a = j.get("approx")) m.approx = a->str();
    if (auto s = j.get("samp")) m.samp = s->str();
    if (auto t = j.get("trk")) m.trk = t->num() != 0;
    if (auto d = j.get("drum")) m.drum = d->num() != 0;
    for (auto& k : j.get("keys")->a) m.keys.push_back(k.str());
    const JVal* sp = j.get("spec");
    for (auto& k : m.keys) {
      KSpec s; const JVal* q = sp ? sp->get(k.c_str()) : nullptr;
      if (q && q->t == JVal::ARR) {
        s.ok = true; s.label = (*q)[0].str(); s.mn = (*q)[1].num(); s.mx = (*q)[2].num(); s.d = (*q)[3].num(); s.curve = (*q)[4].str("lin");
        if ((*q)[5].t == JVal::ARR) for (auto& o : (*q)[5].a) s.opts.push_back(o.str());
      } else { s.label = k; s.mn = -1e9; s.mx = 1e9; s.d = 0; }
      m.spec.push_back(s);
    }
    for (auto& p : j.get("pages")->a) {
      MPage pg; pg.name = p[0].str();
      for (int i = 0; i < 4; i++) { const JVal& k = p[1][i]; pg.k[i] = k.t == JVal::STR ? m.keyIndex(k.s) : -1; }
      m.pages.push_back(pg);
    }
    for (auto& p : j.get("pre")->a) {
      MPreset pr; pr.name = p[0].str();
      for (auto& x : p[1].a) pr.v.push_back(x.t == JVal::NUM ? x.n : NAN);
      pr.v.resize(m.keys.size(), NAN);
      m.pre.push_back(std::move(pr));
    }
    if (auto f = j.get("fx")) for (auto& x : f->a) m.fx.push_back(x.str());
    if (auto f = j.get("midifx")) for (auto& x : f->a) m.midifx.push_back(x.str());
    if (auto r = j.get("rom")) {
      m.romLib = r->get("lib") ? r->get("lib")->str() : "";
      for (auto& x : r->get("recipes")->a) { RomRecipe rr; rr.e = x.get("e")->str(); for (auto& kv : x.get("p")->o) rr.p.push_back({kv.first, kv.second.num()}); m.rom.push_back(std::move(rr)); }
    }
    const JVal* nat = j.get("native");
    m.nativeIdx.assign(m.keys.size(), -1);
    if (nat && nat->t == JVal::STR) {
      for (int i = 0; i < NMODELS; i++) if (m.id == MODELS[i]->id && nat->s == MODELS[i]->eng) m.native = i;
      if (m.native >= 0) {
        const ModelDef* d = MODELS[m.native];
        for (size_t k = 0; k < m.keys.size(); k++) for (int i = 0; i < d->nparam; i++) if (m.keys[k] == d->spec[i].key) m.nativeIdx[k] = i;
      }
    }
    if (m.pre.empty()) { if (err) *err = "model " + m.id + " has no presets"; return false; }
    models.push_back(std::move(m));
  }
  /* 분류 순서대로 묶고, 분류 안에서는 defs.js 순서 */
  for (auto& c : cats) for (size_t i = 0; i < models.size(); i++) if (models[i].cat == c) order.push_back((int)i);
  for (size_t i = 0; i < models.size(); i++) if (std::find(order.begin(), order.end(), (int)i) == order.end()) order.push_back((int)i);
  rank.assign(models.size(), 0); for (size_t i = 0; i < order.size(); i++) rank[order[i]] = (int)i;
  return true;
}

std::string Patch::toJSON(const Catalog& c) const {
  const Model& md = c.models[model];
  std::string o = "{\"v\":2,\"model\":"; jstr(o, md.id); o += ",\"p\":{";
  bool first = true;
  for (size_t k = 0; k < md.keys.size() && k < v.size(); k++) {
    if (std::isnan(v[k])) continue;
    if (!first) o += ','; first = false; jstr(o, md.keys[k]); o += ':'; jnum(o, v[k]);
  }
  o += "}}"; return o;
}
std::string Patch::paramsJSON(const Catalog& c, double bpm) const {
  const Model& md = c.models[model];
  std::string o = "{"; bool first = true;
  for (size_t k = 0; k < md.keys.size() && k < v.size(); k++) {
    if (std::isnan(v[k])) continue;
    if (!first) o += ','; first = false; jstr(o, md.keys[k]); o += ':'; jnum(o, v[k]);
  }
  if (!first) o += ','; o += "\"bpm\":"; jnum(o, bpm); o += '}';
  return o;
}
bool Patch::fromJSON(const Catalog& c, const std::string& s) {
  JVal j; if (!jparse(s, j) || j.t != JVal::OBJ) return false;
  const JVal* mid = j.get("model"); if (!mid) return false;
  const int m = c.find(mid->str()); if (m < 0) return false;
  init(c, m, 0);
  const Model& md = c.models[m];
  /* 저장된 객체가 곧 웹 앱의 p다: 거기 없는 키는 없는 것으로 둔다 */
  if (const JVal* p = j.get("p")) {
    for (auto& x : v) x = NAN;
    for (auto& kv : p->o) { const int k = md.keyIndex(kv.first); if (k >= 0 && kv.second.t == JVal::NUM) v[k] = kv.second.n; }
  }
  return true;
}
bool Patch::fromLegacy(const Catalog& c, const std::string& s) {
  if (s.compare(0, 9, "capsule 1") != 0) return false;
  std::vector<std::pair<std::string, std::string>> kv; size_t pos = 0; std::string mid;
  while (pos < s.size()) {
    size_t e = s.find('\n', pos); if (e == std::string::npos) e = s.size();
    std::string line = s.substr(pos, e - pos); pos = e + 1;
    const size_t eq = line.find('='); if (eq == std::string::npos) continue;
    if (line.compare(0, eq, "model") == 0) mid = line.substr(eq + 1); else kv.push_back({line.substr(0, eq), line.substr(eq + 1)});
  }
  const int m = c.find(mid); if (m < 0) return false;
  init(c, m, 0); const Model& md = c.models[m];
  for (auto& x : kv) {
    const size_t dot = x.first.find('.'); if (dot == std::string::npos || x.first.compare(0, dot, mid) != 0) continue;
    const int k = md.keyIndex(x.first.substr(dot + 1)); if (k >= 0) v[k] = std::atof(x.second.c_str());
  }
  return true;
}

} // namespace caps
