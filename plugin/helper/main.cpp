/* capsule-js: AU가 띄우는 JSC 도우미 (plugin/dsp/remote.h 참고)
   capsule-js --shm /이름 --res 자원폴더 --worklet worklet.js 경로
   fd 3 = 요청 파이프(읽기), fd 4 = 응답 파이프(쓰기). JIT를 쓰려고 com.apple.security.cs.allow-jit 권한으로 서명한다 */
#include "../dsp/remote.h"
#include <cstdio>
#include <cstring>
#include <string>

int main(int argc, char** argv) {
  std::string shm, res, wk;
  for (int i = 1; i + 1 < argc; i += 2) {
    if (!std::strcmp(argv[i], "--shm")) shm = argv[i + 1];
    else if (!std::strcmp(argv[i], "--res")) res = argv[i + 1];
    else if (!std::strcmp(argv[i], "--worklet")) wk = argv[i + 1];
  }
  if (shm.empty() || res.empty()) { std::fprintf(stderr, "capsule-js: started by the capsule AU, not by hand\n"); return 2; }
  if (wk.empty()) wk = res + "/worklet.js";
  return caps::serveRemote(shm.c_str(), 3, 4, res, wk);
}
