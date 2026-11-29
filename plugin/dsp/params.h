/* capsule 파라미터 정의 구조체. 실제 값은 defs_gen.h (defs.js에서 자동 생성) */
#pragma once
namespace caps {
/* defs.js의 spec: [label,min,max,def,curve,opts]. curve: lin, int, sel, pow, exp */
struct ParamSpec {
  const char* key;
  const char* label;
  double mn, mx, def;
  const char* curve;
  int nopt;
  const char* opt[100];
};
struct ModelDef {
  const char* id;      /* 모델 id (tb303, mini, juno, sh101, ms20, dx7) */
  const char* eng;     /* 엔진 (tb3, mgd, jn6, sh1, ms2, dx7) */
  const char* name;    /* 화면 이름 */
  const char* code;
  const char* approx;  /* 근사로 만든 부분 (화면에 표시) */
  int nparam;
  const ParamSpec* spec;
  int npreset;
  const char* const* presetNames;
  const double* presets; /* npreset x nparam, engDefaults + 모델 def + 프리셋 */
};
enum Eng { E_TB3 = 0, E_MGD, E_JN6, E_SH1, E_MS2, E_DX7 };
}
