/* JSC 도우미 프로세스(capsule-js)와 AU 사이의 연결.
   왜 따로 프로세스인가: macOS(arm64)의 JavaScriptCore는 프로세스에 com.apple.security.cs.allow-jit 권한이 있어야 JIT를 쓴다.
   Logic 같은 호스트에는 이 권한이 없어서 AU 안에서 JSC를 돌리면 인터프리터만 돌고 약 10배 느리다(d50 6음 화음이 한 코어의 130%).
   그래서 AU는 권한을 붙여 서명한 도우미를 띄우고, 렌더 스레드에서 버퍼마다 요청을 보낸다.
   - 공유 메모리(shm_open): 요청 칸 4개(명령: 파라미터, MIDI, 모델 싣기 JSON, 프레임 수)와 오디오 고리 버퍼
   - 파이프 두 개로 깨우기: AU가 요청 번호를 쓰면 도우미가 Core(core.h, 같은 코드)로 렌더해 고리에 이어 쓰고 번호를 돌려 쓴다
   - 고정 지연 L 프레임(AU가 kAudioUnitProperty_Latency로 알린다): 버퍼 k의 이벤트로 만든 소리는 L 프레임 뒤에 나간다.
     그래서 도우미는 L만큼 앞서 일할 여유가 있다(JS 엔진의 노트 온, JIT 컴파일 같은 순간 부하를 흡수).
     필요한 오디오가 시간 제한 안에 오지 않으면 그 부분만 무음으로 내고 위치는 그대로 나아간다(지연은 변하지 않음)
   - 도우미의 렌더 스레드는 실시간(time constraint) 우선순위. AU가 죽으면(파이프 EOF) 도우미도 끝난다 */
#pragma once
#include <atomic>
#include <cstdint>
#include <string>
#include <sys/types.h>

namespace caps {

struct RCmd { uint8_t type, a, b, c; int32_t off; int32_t key; double v; };
enum RType : uint8_t { R_LOAD, R_PARAM, R_MIDI, R_NOTEON, R_NOTEOFF, R_TRANSPORT, R_RESET, R_BPM };

struct RShm {
  static const uint32_t MAGIC = 0x43415054; /* CAPT */
  static const int SLOTS = 4, MAXCMD = 1024, MAXTEXT = 1 << 16, RING = 1 << 15;
  struct Slot { int32_t nframes; uint32_t ncmd, ntext; RCmd cmd[MAXCMD]; char text[MAXTEXT]; };
  uint32_t magic;
  std::atomic<int32_t> state; /* 0 시작 중, 1 준비됨, 2 실패 */
  char err[512];
  double sr;
  Slot slot[SLOTS];             /* 요청 seq는 slot[seq % SLOTS] */
  std::atomic<uint32_t> done;   /* 도우미가 마친 마지막 요청 번호 */
  std::atomic<int64_t> wpos;    /* 도우미가 고리에 쓴 프레임 수(누적) */
  int32_t voices; int32_t model;
  double renderMs, maxMs;       /* 도우미 안에서 잰 요청 하나의 렌더 시간, 지금까지 최대 */
  char exc[512];
  float L[RING], R[RING];
};

/* AU 쪽 */
class RemoteCore {
public:
  RemoteCore();
  ~RemoteCore();
  /* 렌더 스레드 밖: 도우미를 띄우고 준비될 때까지 기다린다. latency = 고정 지연(프레임) */
  bool start(const std::string& helper, const std::string& resDir, const std::string& worklet, double sr, int latency, double waitSec, std::string* err);
  void stop();
  bool ok() const { return shm_ && !dead_; }
  int latency() const { return lat_; }
  /* 렌더 스레드: 명령은 다음 process 버퍼 기준 위치(off) */
  void load(const std::string& patchJson);
  void param(int key, double v) { add({R_PARAM, 0, 0, 0, 0, key, v}); }
  void midi(uint8_t st, uint8_t d1, uint8_t d2, int off) { add({R_MIDI, st, d1, d2, off, 0, 0}); }
  void noteOn(int n, double vel, bool ac, int off) { add({R_NOTEON, (uint8_t)n, (uint8_t)ac, 0, off, 0, vel}); }
  void noteOff(int n, int off) { add({R_NOTEOFF, (uint8_t)n, 0, 0, off, 0, 0}); }
  void transport(bool play, int off) { add({R_TRANSPORT, (uint8_t)play, 0, 0, off, 0, 0}); }
  void reset() { add({R_RESET, 0, 0, 0, 0, 0, 0}); }
  void bpm(double b) { add({R_BPM, 0, 0, 0, 0, 0, b}); }
  /* n 프레임 내보내기(L 프레임 늦은 소리). waitMs 안에 필요한 오디오가 없으면 그 부분은 무음, false */
  bool process(float* L, float* R, int n, double waitMs);
  int voices() const { return shm_ ? shm_->voices : 0; }
  uint32_t late() const { return late_; }
  double helperMaxMs() const { return shm_ ? shm_->maxMs : 0; }
  const char* exc() const { return shm_ ? shm_->exc : ""; }
  pid_t pid() const { return pid_; }

private:
  void add(const RCmd& c) { if (n_ < RShm::MAXCMD) { RCmd x = c; x.off += pendF_; q_[n_++] = x; } }
  bool send();
  RShm* shm_ = nullptr; int reqW_ = -1, respR_ = -1, kq_ = -1; pid_t pid_ = 0; bool dead_ = false;
  RCmd* q_ = nullptr; int n_ = 0; char* text_ = nullptr; uint32_t ntext_ = 0;
  int pendF_ = 0;                 /* 아직 보내지 못한 프레임 수(도우미가 많이 밀렸을 때) */
  uint32_t seq_ = 0; int64_t rpos_ = 0; int lat_ = 0; uint32_t late_ = 0;
  std::string name_;
};

/* 도우미 쪽: 요청을 받아 Core로 렌더한다. 파이프가 닫히면 돌아온다 */
int serveRemote(const char* shmName, int reqR, int respW, const std::string& resDir, const std::string& worklet);

} // namespace caps
