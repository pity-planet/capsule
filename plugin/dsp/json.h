/* 작은 JSON 읽기/쓰기 (models.json과 상태 저장용). 의존성 없이 C++17만 쓴다.
   - 숫자는 double, 객체는 키 순서를 지킨다(vector<pair>)
   - 렌더 스레드에서는 쓰지 않는다 */
#pragma once
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <memory>
#include <string>
#include <utility>
#include <vector>

namespace caps {

struct JVal {
  enum Type { NUL, BOOL, NUM, STR, ARR, OBJ } t = NUL;
  bool b = false; double n = 0; std::string s;
  std::vector<JVal> a;
  std::vector<std::pair<std::string, JVal>> o;
  bool isNull() const { return t == NUL; }
  const JVal* get(const char* k) const { if (t != OBJ) return nullptr; for (auto& kv : o) if (kv.first == k) return &kv.second; return nullptr; }
  double num(double def = 0) const { return t == NUM ? n : t == BOOL ? (b ? 1 : 0) : def; }
  std::string str(const char* def = "") const { return t == STR ? s : std::string(def); }
  const JVal& operator[](size_t i) const { static JVal nul; return t == ARR && i < a.size() ? a[i] : nul; }
  size_t size() const { return t == ARR ? a.size() : t == OBJ ? o.size() : 0; }
};

class JParser {
public:
  JParser(const char* p, size_t n) : p_(p), e_(p + n) {}
  bool parse(JVal& v, std::string* err) {
    ws(); if (!value(v, 0)) { if (err) *err = "json error near byte " + std::to_string(pos()) + ": " + msg_; return false; }
    ws(); if (p_ != e_) { if (err) *err = "json: trailing data at " + std::to_string(pos()); return false; }
    return true;
  }
private:
  const char* p_; const char* e_; const char* b_ = p_; std::string msg_;
  size_t pos() const { return (size_t)(p_ - b_); }
  void ws() { while (p_ < e_ && (*p_ == ' ' || *p_ == '\n' || *p_ == '\r' || *p_ == '\t')) p_++; }
  bool fail(const char* m) { msg_ = m; return false; }
  bool lit(const char* s) { size_t n = std::strlen(s); if ((size_t)(e_ - p_) < n || std::memcmp(p_, s, n)) return false; p_ += n; return true; }
  static void utf8(std::string& o, unsigned c) {
    if (c < 0x80) o += (char)c;
    else if (c < 0x800) { o += (char)(0xC0 | (c >> 6)); o += (char)(0x80 | (c & 63)); }
    else if (c < 0x10000) { o += (char)(0xE0 | (c >> 12)); o += (char)(0x80 | ((c >> 6) & 63)); o += (char)(0x80 | (c & 63)); }
    else { o += (char)(0xF0 | (c >> 18)); o += (char)(0x80 | ((c >> 12) & 63)); o += (char)(0x80 | ((c >> 6) & 63)); o += (char)(0x80 | (c & 63)); }
  }
  bool hex4(unsigned& c) {
    if (e_ - p_ < 4) return false; c = 0;
    for (int i = 0; i < 4; i++) { char h = *p_++; c <<= 4; if (h >= '0' && h <= '9') c |= h - '0'; else if (h >= 'a' && h <= 'f') c |= h - 'a' + 10; else if (h >= 'A' && h <= 'F') c |= h - 'A' + 10; else return false; }
    return true;
  }
  bool string(std::string& o) {
    if (p_ >= e_ || *p_ != '"') return fail("expected string"); p_++;
    while (p_ < e_ && *p_ != '"') {
      if (*p_ == '\\') {
        p_++; if (p_ >= e_) return fail("bad escape");
        char c = *p_++;
        switch (c) {
        case '"': o += '"'; break; case '\\': o += '\\'; break; case '/': o += '/'; break;
        case 'b': o += '\b'; break; case 'f': o += '\f'; break; case 'n': o += '\n'; break; case 'r': o += '\r'; break; case 't': o += '\t'; break;
        case 'u': { unsigned u; if (!hex4(u)) return fail("bad \\u");
          if (u >= 0xD800 && u < 0xDC00 && e_ - p_ >= 6 && p_[0] == '\\' && p_[1] == 'u') { p_ += 2; unsigned l; if (!hex4(l)) return fail("bad surrogate"); u = 0x10000 + ((u - 0xD800) << 10) + (l - 0xDC00); }
          utf8(o, u); break; }
        default: return fail("bad escape");
        }
      } else o += *p_++;
    }
    if (p_ >= e_) return fail("unterminated string"); p_++; return true;
  }
  bool value(JVal& v, int depth) {
    if (depth > 64) return fail("too deep");
    ws(); if (p_ >= e_) return fail("unexpected end");
    char c = *p_;
    if (c == '{') {
      v.t = JVal::OBJ; p_++; ws(); if (p_ < e_ && *p_ == '}') { p_++; return true; }
      for (;;) { ws(); std::string k; if (!string(k)) return false; ws(); if (p_ >= e_ || *p_ != ':') return fail("expected :"); p_++;
        v.o.emplace_back(std::move(k), JVal()); if (!value(v.o.back().second, depth + 1)) return false; ws();
        if (p_ < e_ && *p_ == ',') { p_++; continue; } if (p_ < e_ && *p_ == '}') { p_++; return true; } return fail("expected , or }"); }
    }
    if (c == '[') {
      v.t = JVal::ARR; p_++; ws(); if (p_ < e_ && *p_ == ']') { p_++; return true; }
      for (;;) { v.a.emplace_back(); if (!value(v.a.back(), depth + 1)) return false; ws();
        if (p_ < e_ && *p_ == ',') { p_++; continue; } if (p_ < e_ && *p_ == ']') { p_++; return true; } return fail("expected , or ]"); }
    }
    if (c == '"') { v.t = JVal::STR; return string(v.s); }
    if (lit("null")) { v.t = JVal::NUL; return true; }
    if (lit("true")) { v.t = JVal::BOOL; v.b = true; return true; }
    if (lit("false")) { v.t = JVal::BOOL; v.b = false; return true; }
    if (c == '-' || (c >= '0' && c <= '9')) {
      char buf[64]; size_t n = 0; while (p_ < e_ && n < 63 && (std::strchr("+-.eE", *p_) || (*p_ >= '0' && *p_ <= '9'))) buf[n++] = *p_++;
      buf[n] = 0; char* end = nullptr; v.t = JVal::NUM; v.n = std::strtod(buf, &end); if (end != buf + n) return fail("bad number"); return true;
    }
    return fail("unexpected character");
  }
};

inline bool jparse(const std::string& s, JVal& v, std::string* err = nullptr) { JParser p(s.data(), s.size()); return p.parse(v, err); }

/* 쓰기 */
inline void jstr(std::string& o, const std::string& s) {
  o += '"';
  for (unsigned char c : s) {
    if (c == '"') o += "\\\""; else if (c == '\\') o += "\\\\"; else if (c == '\n') o += "\\n"; else if (c == '\r') o += "\\r"; else if (c == '\t') o += "\\t";
    else if (c < 0x20) { char b[8]; std::snprintf(b, sizeof b, "\\u%04x", c); o += b; } else o += (char)c;
  }
  o += '"';
}
/* 왕복이 정확한 수 (%.17g, 정수는 짧게) */
inline void jnum(std::string& o, double v) {
  char b[40];
  if (!std::isfinite(v)) { o += "null"; return; }
  if (v == std::floor(v) && std::fabs(v) < 1e15) std::snprintf(b, sizeof b, "%.0f", v);
  else { std::snprintf(b, sizeof b, "%.15g", v); if (std::strtod(b, nullptr) != v) std::snprintf(b, sizeof b, "%.17g", v); }
  o += b;
}

} // namespace caps
