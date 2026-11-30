#include "remote.h"
#include "core.h"
#include <chrono>
#include <cmath>
#include <cstdio>
#include <cstring>
#include <algorithm>
#include <vector>
#include <fcntl.h>
#include <mach/mach.h>
#include <mach/mach_time.h>
#include <mach/thread_policy.h>
#include <signal.h>
#include <spawn.h>
#include <sys/event.h>
#include <sys/mman.h>
#include <sys/wait.h>
#include <unistd.h>

extern char** environ;

namespace caps {

RemoteCore::RemoteCore() { q_ = new RCmd[RShm::MAXCMD]; text_ = new char[RShm::MAXTEXT]; }
RemoteCore::~RemoteCore() { stop(); delete[] q_; delete[] text_; }

bool RemoteCore::start(const std::string& helper, const std::string& resDir, const std::string& worklet, double sr, int latency, double waitSec, std::string* err) {
  stop();
  static std::atomic<int> counter{0};
  char nm[32]; std::snprintf(nm, sizeof nm, "/capsjs.%d.%d", (int)getpid() % 1000000, counter++ % 10000); name_ = nm;
  shm_unlink(nm);
  int fd = shm_open(nm, O_CREAT | O_EXCL | O_RDWR, 0600);
  if (fd < 0) { if (err) *err = "shm_open failed"; return false; }
  if (ftruncate(fd, sizeof(RShm)) != 0) { close(fd); shm_unlink(nm); if (err) *err = "ftruncate failed"; return false; }
  void* p = mmap(nullptr, sizeof(RShm), PROT_READ | PROT_WRITE, MAP_SHARED, fd, 0); close(fd);
  if (p == MAP_FAILED) { shm_unlink(nm); if (err) *err = "mmap failed"; return false; }
  shm_ = (RShm*)p; std::memset((void*)shm_, 0, sizeof(RShm));
  shm_->magic = RShm::MAGIC; shm_->sr = sr; shm_->state.store(0); shm_->wpos.store(0); shm_->done.store(0);
  int req[2], resp[2];
  if (pipe(req)) { stop(); if (err) *err = "pipe failed"; return false; }
  if (pipe(resp)) { close(req[0]); close(req[1]); stop(); if (err) *err = "pipe failed"; return false; }
  posix_spawn_file_actions_t fa; posix_spawn_file_actions_init(&fa);
  posix_spawn_file_actions_adddup2(&fa, req[0], 3); posix_spawn_file_actions_adddup2(&fa, resp[1], 4);
  posix_spawnattr_t at; posix_spawnattr_init(&at); posix_spawnattr_setflags(&at, POSIX_SPAWN_CLOEXEC_DEFAULT);
  std::vector<char*> argv = {(char*)helper.c_str(), (char*)"--shm", nm, (char*)"--res", (char*)resDir.c_str(), (char*)"--worklet", (char*)worklet.c_str(), nullptr};
  const int r = posix_spawn(&pid_, helper.c_str(), &fa, &at, argv.data(), environ);
  posix_spawn_file_actions_destroy(&fa); posix_spawnattr_destroy(&at);
  close(req[0]); close(resp[1]);
  reqW_ = req[1]; respR_ = resp[0];
  fcntl(reqW_, F_SETNOSIGPIPE, 1); /* 도우미가 죽어도 호스트가 SIGPIPE로 죽지 않게 */
  fcntl(reqW_, F_SETFD, FD_CLOEXEC); fcntl(respR_, F_SETFD, FD_CLOEXEC);
  fcntl(respR_, F_SETFL, fcntl(respR_, F_GETFL) | O_NONBLOCK);
  if (r != 0) { pid_ = 0; stop(); if (err) *err = std::string("posix_spawn failed: ") + std::strerror(r); return false; }
  kq_ = kqueue();
  struct kevent ev; EV_SET(&ev, respR_, EVFILT_READ, EV_ADD | EV_CLEAR, 0, 0, nullptr);
  if (kq_ < 0 || kevent(kq_, &ev, 1, nullptr, 0, nullptr) < 0) { stop(); if (err) *err = "kqueue failed"; return false; }
  const auto t0 = std::chrono::steady_clock::now();
  while (shm_->state.load() == 0) {
    int st; if (waitpid(pid_, &st, WNOHANG) == pid_) { pid_ = 0; stop(); if (err) *err = "helper exited"; return false; }
    if (std::chrono::duration<double>(std::chrono::steady_clock::now() - t0).count() > waitSec) { stop(); if (err) *err = "helper timeout"; return false; }
    usleep(2000);
  }
  shm_unlink(nm);
  if (shm_->state.load() != 1) { if (err) *err = std::string("helper: ") + shm_->err; stop(); return false; }
  dead_ = false; n_ = 0; ntext_ = 0; pendF_ = 0; seq_ = 0; lat_ = std::max(0, latency); rpos_ = -lat_; late_ = 0;
  return true;
}

void RemoteCore::stop() {
  if (reqW_ >= 0) { close(reqW_); reqW_ = -1; }
  if (respR_ >= 0) { close(respR_); respR_ = -1; }
  if (kq_ >= 0) { close(kq_); kq_ = -1; }
  if (pid_ > 0) {
    int st; bool gone = false;
    for (int i = 0; i < 100 && !gone; i++) { if (waitpid(pid_, &st, WNOHANG) == pid_) gone = true; else usleep(2000); }
    if (!gone) { kill(pid_, SIGKILL); waitpid(pid_, &st, 0); }
    pid_ = 0;
  }
  if (shm_) { munmap((void*)shm_, sizeof(RShm)); shm_ = nullptr; }
  if (!name_.empty()) { shm_unlink(name_.c_str()); name_.clear(); }
  dead_ = true;
}

void RemoteCore::load(const std::string& js) {
  if (ntext_ + js.size() + 1 > (uint32_t)RShm::MAXTEXT) return;
  std::memcpy(text_ + ntext_, js.data(), js.size()); text_[ntext_ + js.size()] = 0;
  add({R_LOAD, 0, 0, 0, 0, (int32_t)ntext_, (double)js.size()});
  ntext_ += (uint32_t)js.size() + 1;
}

/* 쌓인 명령과 프레임을 요청 칸 하나로 보낸다. 칸이 아직 비지 않았으면(도우미가 SLOTS개 넘게 밀림) 다음에 */
bool RemoteCore::send() {
  const uint32_t next = seq_ + 1;
  if (next > (uint32_t)RShm::SLOTS && shm_->done.load(std::memory_order_acquire) < next - RShm::SLOTS) return false;
  RShm::Slot& s = shm_->slot[next % RShm::SLOTS];
  std::memcpy(s.cmd, q_, sizeof(RCmd) * n_); s.ncmd = (uint32_t)n_;
  std::memcpy(s.text, text_, ntext_); s.ntext = ntext_;
  s.nframes = pendF_;
  seq_ = next;
  if (write(reqW_, &seq_, 4) != 4) { dead_ = true; return false; }
  n_ = 0; ntext_ = 0; pendF_ = 0;
  return true;
}

bool RemoteCore::process(float* L, float* R, int n, double waitMs) {
  if (!ok()) { std::fill(L, L + n, 0.f); std::fill(R, R + n, 0.f); return false; }
  /* 1. 이번 버퍼(와 밀린 버퍼)의 이벤트와 프레임 요청 */
  pendF_ += n;
  send();
  /* 2. 내보낼 구간 [rpos_, rpos_ + n)이 고리에 써질 때까지 기다린다 */
  const int64_t need = rpos_ + n;
  if (shm_->wpos.load(std::memory_order_acquire) < need && waitMs > 0) {
    const auto t0 = std::chrono::steady_clock::now();
    for (;;) {
      if (shm_->wpos.load(std::memory_order_acquire) >= need) break;
      const double left = waitMs - std::chrono::duration<double, std::milli>(std::chrono::steady_clock::now() - t0).count();
      if (left <= 0) break;
      struct timespec ts; ts.tv_sec = (time_t)(left / 1000); ts.tv_nsec = (long)(std::fmod(left, 1000.0) * 1e6);
      struct kevent ev; const int r = kevent(kq_, nullptr, 0, &ev, 1, &ts);
      if (r > 0) {
        if (ev.flags & EV_EOF) { char b[64]; while (read(respR_, b, sizeof b) > 0) {} if (shm_->wpos.load() < need) { dead_ = true; } break; }
        char b[64]; while (read(respR_, b, sizeof b) > 0) {}
      } else if (r < 0 && errno != EINTR) break;
    }
  }
  /* 3. 복사: 아직 없는 부분(또는 처음 L 프레임)은 무음 */
  const int64_t w = shm_->wpos.load(std::memory_order_acquire);
  bool full = true;
  for (int i = 0; i < n; i++) {
    const int64_t pos = rpos_ + i;
    if (pos >= 0 && pos < w && w - pos <= RShm::RING) { const int k = (int)(pos & (RShm::RING - 1)); L[i] = shm_->L[k]; R[i] = shm_->R[k]; }
    else { L[i] = R[i] = 0; if (pos >= 0) full = false; }
  }
  if (!full) late_++;
  rpos_ = need;
  return full;
}

/* ---------------- 도우미 쪽 ---------------- */
static void realtime(double periodMs) {
  mach_timebase_info_data_t tb; mach_timebase_info(&tb);
  const double ms2abs = 1e6 * tb.denom / tb.numer;
  thread_time_constraint_policy_data_t pol;
  pol.period = (uint32_t)(periodMs * ms2abs); pol.computation = (uint32_t)(periodMs * .5 * ms2abs); pol.constraint = (uint32_t)(periodMs * ms2abs); pol.preemptible = 1;
  thread_policy_set(mach_thread_self(), THREAD_TIME_CONSTRAINT_POLICY, (thread_policy_t)&pol, THREAD_TIME_CONSTRAINT_POLICY_COUNT);
}

int serveRemote(const char* shmName, int reqR, int respW, const std::string& resDir, const std::string& worklet) {
  signal(SIGPIPE, SIG_IGN);
  const int fd = shm_open(shmName, O_RDWR, 0600); if (fd < 0) return 1;
  void* p = mmap(nullptr, sizeof(RShm), PROT_READ | PROT_WRITE, MAP_SHARED, fd, 0); close(fd);
  if (p == MAP_FAILED) return 1;
  RShm* shm = (RShm*)p;
  if (shm->magic != RShm::MAGIC) return 1;
  auto fail = [&](const std::string& e) { std::snprintf(shm->err, sizeof shm->err, "%s", e.c_str()); shm->state.store(2); return 1; };
  Catalog cat; std::string err;
  if (!cat.load(resDir + "/models.json", &err)) return fail(err);
  const std::string prelude = readFile(resDir + "/prelude.js"), wk = readFile(worklet);
  if (prelude.empty() || wk.empty()) return fail("cannot read prelude.js or " + worklet);
  Core core(cat, shm->sr, prelude, wk);
  if (!core.jsOK()) return fail(core.jsError());
  { Patch pt; pt.init(cat, cat.order[0], 0); core.load(pt); } /* 처음 모델로 데워 둔다 */
  std::vector<float> tl(RShm::RING / 2), tr(RShm::RING / 2);
  int64_t w = 0;
  realtime(128 / shm->sr * 1000);
  shm->state.store(1);
  for (;;) {
    uint32_t s = 0; const ssize_t k = read(reqR, &s, 4);
    if (k <= 0) break;
    const auto t0 = std::chrono::steady_clock::now();
    const RShm::Slot& sl = shm->slot[s % RShm::SLOTS];
    for (uint32_t i = 0; i < sl.ncmd && i < (uint32_t)RShm::MAXCMD; i++) {
      const RCmd& c = sl.cmd[i];
      switch (c.type) {
      case R_LOAD: { if (c.key < 0 || (size_t)c.key + (size_t)c.v >= (size_t)RShm::MAXTEXT) break; Patch pt; if (pt.fromJSON(cat, std::string(sl.text + c.key, (size_t)c.v))) core.load(pt); break; }
      case R_PARAM: core.param(c.key, c.v); break;
      case R_MIDI: core.midi(c.a, c.b, c.c, c.off); break;
      case R_NOTEON: core.noteOn(c.a, c.v, c.b != 0, c.off); break;
      case R_NOTEOFF: core.noteOff(c.a, c.off); break;
      case R_TRANSPORT: core.transport(c.a != 0, c.off); break;
      case R_RESET: core.reset(); break;
      case R_BPM: core.setBpm(c.v); break;
      }
    }
    /* 요청 프레임을 렌더해 고리에 잇는다. 아주 밀려 한 요청이 길면 조각으로(이벤트는 첫 조각에) */
    for (int left = std::max(0, (int)sl.nframes); left > 0;) {
      const int n = std::min(left, RShm::RING / 2);
      core.process(tl.data(), tr.data(), n);
      for (int i = 0; i < n; i++) { const int j = (int)((w + i) & (RShm::RING - 1)); shm->L[j] = tl[i]; shm->R[j] = tr[i]; }
      w += n; left -= n;
    }
    shm->voices = core.voices(); shm->model = core.model();
    const std::string e = core.jsError(); if (!e.empty() && !shm->exc[0]) std::snprintf(shm->exc, sizeof shm->exc, "%s", e.c_str());
    shm->renderMs = std::chrono::duration<double, std::milli>(std::chrono::steady_clock::now() - t0).count();
    shm->maxMs = std::max(shm->maxMs, shm->renderMs);
    shm->wpos.store(w, std::memory_order_release);
    shm->done.store(s, std::memory_order_release);
    if (write(respW, &s, 4) != 4) break;
  }
  munmap(p, sizeof(RShm));
  return 0;
}

} // namespace caps
