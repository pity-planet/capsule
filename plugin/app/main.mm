/* capsule 단독 앱: AU와 같은 Core(plugin/dsp/core.h)를 CoreAudio 기본 출력(AUHAL)으로 울리고, CoreMIDI 모든 입력을 받는다.
   - 모델: 웹 앱의 모든 모델(분류별 메뉴). 전용 엔진 6종은 네이티브 C++, 나머지는 JavaScriptCore + worklet.js
     (앱은 com.apple.security.cs.allow-jit 권한으로 서명해 JSC가 JIT를 쓴다. 오디오 스레드에서 직접 돈다)
   - 화면: 모델, 프리셋, 쪽마다 노브(처음 8쪽 = AU의 p1..p32), 마우스 건반, 컴퓨터 자판 연주(a s d f ... / w e t y u o p, z x = 옥타브, shift = 액센트), 볼륨
   teenage engineering풍: 소문자, 얇은 글꼴, 그림자·그라데이션 없음 */
#import <Cocoa/Cocoa.h>
#include <AudioToolbox/AudioToolbox.h>
#include <CoreMIDI/CoreMIDI.h>
#include <mach/mach_time.h>
#include <os/lock.h>
#include <atomic>
#include <map>
#include <string>
#include <vector>
#include <algorithm>
#include "../dsp/core.h"

using namespace caps;

/* ---------------- 오디오 엔진 ---------------- */
struct Cmd { enum T : uint8_t { MIDI, NOTEON, NOTEOFF, PARAM, LOAD } t; uint8_t st, d1, d2; int key; double v; bool ac; Patch* load; };
struct Engine {
  Catalog cat; std::string resErr;
  Core* core = nullptr;
  Patch patch;                     /* 화면 쪽 (메인 스레드) */
  AudioUnit out = nullptr;
  double sr = 48000;
  os_unfair_lock lock = OS_UNFAIR_LOCK_INIT;
  std::vector<Cmd> q, work;
  std::vector<float> scratch;
  std::atomic<float> master{1.0f};
  std::atomic<float> meter{0.0f};
  std::atomic<double> cpu{0};      /* 렌더 시간 / 버퍼 시간 (지수 평균) */
  void push(const Cmd& c) { os_unfair_lock_lock(&lock); if (q.size() < 4096) q.push_back(c); else if (c.load) delete c.load; os_unfair_lock_unlock(&lock); }
};
static Engine G;

static OSStatus renderCB(void*, AudioUnitRenderActionFlags*, const AudioTimeStamp*, UInt32, UInt32 n, AudioBufferList* io) {
  const uint64_t t0 = mach_absolute_time();
  float* L = (float*)io->mBuffers[0].mData; float* R = io->mNumberBuffers > 1 ? (float*)io->mBuffers[1].mData : nullptr;
  if (!R) { if (G.scratch.size() < n) return noErr; R = G.scratch.data(); }
  G.work.clear();
  if (os_unfair_lock_trylock(&G.lock)) { G.work.swap(G.q); os_unfair_lock_unlock(&G.lock); }
  Core* c = G.core;
  for (Cmd& x : G.work) {
    switch (x.t) {
    case Cmd::LOAD: c->load(*x.load); delete x.load; x.load = nullptr; break;
    case Cmd::PARAM: c->param(x.key, x.v); break;
    case Cmd::MIDI: c->midi(x.st, x.d1, x.d2, 0); break;
    case Cmd::NOTEON: c->noteOn(x.d1, x.v, x.ac, 0); break;
    case Cmd::NOTEOFF: c->noteOff(x.d1, 0); break;
    }
  }
  G.work.clear();
  c->process(L, R, (int)n);
  const float g = G.master.load(); float pk = 0;
  for (UInt32 i = 0; i < n; i++) { L[i] *= g; R[i] *= g; pk = std::max(pk, std::fabs(L[i])); }
  G.meter = std::max(pk, G.meter.load() * 0.9f);
  static mach_timebase_info_data_t tb; if (!tb.denom) mach_timebase_info(&tb);
  const double used = (double)(mach_absolute_time() - t0) * tb.numer / tb.denom * 1e-9, avail = n / G.sr;
  G.cpu = G.cpu.load() * .95 + used / avail * .05;
  return noErr;
}
static std::string resPath(const char* name) { NSString* p = [[NSBundle mainBundle] pathForResource:[NSString stringWithUTF8String:name] ofType:nil]; return p ? p.UTF8String : ""; }
static bool startAudio() {
  AudioComponentDescription d = {kAudioUnitType_Output, kAudioUnitSubType_DefaultOutput, kAudioUnitManufacturer_Apple, 0, 0};
  AudioComponent c = AudioComponentFindNext(nullptr, &d); if (!c) return false;
  if (AudioComponentInstanceNew(c, &G.out)) return false;
  AudioStreamBasicDescription f = {};
  f.mSampleRate = G.sr; f.mFormatID = kAudioFormatLinearPCM; f.mFormatFlags = kAudioFormatFlagsNativeFloatPacked | kAudioFormatFlagIsNonInterleaved;
  f.mBytesPerPacket = 4; f.mFramesPerPacket = 1; f.mBytesPerFrame = 4; f.mChannelsPerFrame = 2; f.mBitsPerChannel = 32;
  AudioUnitSetProperty(G.out, kAudioUnitProperty_StreamFormat, kAudioUnitScope_Input, 0, &f, sizeof f);
  G.q.reserve(4096); G.work.reserve(4096); G.scratch.assign(8192, 0);
  AURenderCallbackStruct cb = {renderCB, nullptr};
  AudioUnitSetProperty(G.out, kAudioUnitProperty_SetRenderCallback, kAudioUnitScope_Input, 0, &cb, sizeof cb);
  if (AudioUnitInitialize(G.out)) return false;
  return AudioOutputUnitStart(G.out) == noErr;
}
/* 엔진: 출력 장치의 표본율로 만든다(오디오를 켜기 전에) */
static bool makeCore(double sr) {
  if (!G.cat.load(resPath("models.json"), &G.resErr)) return false;
  const std::string pre = readFile(resPath("prelude.js")), wk = readFile(resPath("worklet.js"));
  G.core = new Core(G.cat, sr, pre, wk);
  if (!G.core->jsOK()) G.resErr = G.core->jsError();
  return true;
}
static void noteOn(int n, double vel, bool ac) { Cmd c = {}; c.t = Cmd::NOTEON; c.d1 = (uint8_t)n; c.v = vel; c.ac = ac; G.push(c); }
static void noteOff(int n) { Cmd c = {}; c.t = Cmd::NOTEOFF; c.d1 = (uint8_t)n; G.push(c); }
static void loadPatch() { Cmd c = {}; c.t = Cmd::LOAD; c.load = new Patch(G.patch); G.push(c); }
static void setKey(int k, double v) { G.patch.v[k] = v; Cmd c = {}; c.t = Cmd::PARAM; c.key = k; c.v = v; G.push(c); }

/* ---------------- CoreMIDI: 모든 입력 ---------------- */
static MIDIClientRef gClient = 0; static MIDIPortRef gPort = 0;
static void midiMsg(UInt32 st, UInt32 d1, UInt32 d2) {
  const UInt32 s = st & 0xF0;
  if (s != 0x80 && s != 0x90 && s != 0xB0 && s != 0xE0) return;
  /* 노트(벨로시티 100 이상 = 액센트), 벤드, CC1, CC64 서스테인, CC120/121/123은 Core가 AU와 같게 처리 */
  Cmd c = {}; c.t = Cmd::MIDI; c.st = (uint8_t)st; c.d1 = (uint8_t)d1; c.d2 = (uint8_t)d2; G.push(c);
}
static void connectAll() {
  const ItemCount n = MIDIGetNumberOfSources();
  for (ItemCount i = 0; i < n; i++) { MIDIEndpointRef s = MIDIGetSource(i); MIDIPortDisconnectSource(gPort, s); MIDIPortConnectSource(gPort, s, nullptr); }
}
static void startMIDI() {
  if (MIDIClientCreateWithBlock(CFSTR("capsule"), &gClient, ^(const MIDINotification* m) { if (m->messageID == kMIDIMsgSetupChanged) dispatch_async(dispatch_get_main_queue(), ^{ connectAll(); }); })) return;
  if (MIDIInputPortCreateWithProtocol(gClient, CFSTR("capsule in"), kMIDIProtocol_1_0, &gPort, ^(const MIDIEventList* el, void*) {
        const MIDIEventPacket* p = &el->packet[0];
        for (UInt32 k = 0; k < el->numPackets; k++) {
          for (UInt32 w = 0; w < p->wordCount; w++) {
            const UInt32 u = p->words[w];
            if ((u >> 28) == 2) midiMsg((u >> 16) & 0xFF, (u >> 8) & 0x7F, u & 0x7F); /* UMP MIDI 1.0 채널 보이스 */
          }
          p = MIDIEventPacketNext(p);
        }
      })) return;
  connectAll();
}

/* ---------------- 모양 ---------------- */
static NSColor* rgb(uint32_t c) { return [NSColor colorWithSRGBRed:((c >> 16) & 255) / 255.0 green:((c >> 8) & 255) / 255.0 blue:(c & 255) / 255.0 alpha:1]; }
static NSColor *BG, *FG, *DIM, *ACC, *LINE, *KEYW, *KEYB;
static NSFont* thin(CGFloat s) { return [NSFont systemFontOfSize:s weight:NSFontWeightLight]; }
static NSTextField* label(NSString* s, CGFloat size, NSColor* c) {
  NSTextField* t = [NSTextField labelWithString:s.lowercaseString]; t.font = thin(size); t.textColor = c; t.drawsBackground = NO; t.bezeled = NO; t.editable = NO; t.selectable = NO; return t;
}

/* 가로 막대 슬라이더: 얇은 선, 채운 부분만 강조색. 더블클릭 = 기본값 */
@interface CapsSlider : NSView
@property double mn, mx, val, def; @property BOOL isInt, squared;
@property (copy) void (^onChange)(double);
@end
@implementation CapsSlider
- (BOOL)isFlipped { return YES; }
- (double)norm { double t = (self.val - self.mn) / (self.mx - self.mn); t = std::max(0.0, std::min(1.0, t)); return self.squared ? std::sqrt(t) : t; }
- (void)drawRect:(NSRect)r {
  const CGFloat w = self.bounds.size.width, h = self.bounds.size.height, y = std::floor(h / 2);
  [LINE setFill]; NSRectFill(NSMakeRect(0, y, w, 1));
  const CGFloat x = std::round([self norm] * (w - 4));
  [ACC setFill]; NSRectFill(NSMakeRect(0, y - 1, x + 2, 3));
  [FG setFill]; NSRectFill(NSMakeRect(x, y - 5, 4, 11));
}
- (void)setFromX:(CGFloat)x {
  double t = std::max(0.0, std::min(1.0, (double)(x / (self.bounds.size.width - 4)))); if (self.squared) t = t * t;
  double v = self.mn + t * (self.mx - self.mn); if (self.isInt) v = std::round(v);
  if (v != self.val) { self.val = v; self.needsDisplay = YES; if (self.onChange) self.onChange(v); }
}
- (void)mouseDown:(NSEvent*)e {
  if (e.clickCount == 2) { self.val = self.def; self.needsDisplay = YES; if (self.onChange) self.onChange(self.def); return; }
  [self setFromX:[self convertPoint:e.locationInWindow fromView:nil].x];
}
- (void)mouseDragged:(NSEvent*)e { [self setFromX:[self convertPoint:e.locationInWindow fromView:nil].x]; }
- (void)scrollWheel:(NSEvent*)e {
  const double step = self.isInt ? 1 : (self.mx - self.mn) / 200; double v = self.val + (e.scrollingDeltaY > 0 ? step : e.scrollingDeltaY < 0 ? -step : 0);
  v = std::max(self.mn, std::min(self.mx, v)); if (v != self.val) { self.val = v; self.needsDisplay = YES; if (self.onChange) self.onChange(v); }
}
@end

/* 회전 노브: 위에 이름(소문자), 가운데 원과 얇은 지시선, 값 호(강조색), 아래 값.
   위아래로 끌기(shift = 미세), 더블클릭 = 기본값, 스크롤 휠. 곡선: 0 직선, 1 지수(로그 눈금), 2 제곱 */
@interface CapsKnob : NSView
@property double mn, mx, val, def; @property BOOL isInt; @property int curve;
@property (copy) NSString* name;
@property (copy) NSString* (^fmt)(double);
@property (copy) void (^onChange)(double);
@end
@implementation CapsKnob { double dragT; CGFloat dragY; }
- (BOOL)isFlipped { return YES; }
- (BOOL)acceptsFirstMouse:(NSEvent*)e { return YES; }
- (double)toT:(double)v {
  double t;
  if (self.curve == 1 && self.mn > 0) t = std::log(v / self.mn) / std::log(self.mx / self.mn);
  else { t = (v - self.mn) / (self.mx - self.mn); if (self.curve == 2) t = std::sqrt(std::max(0.0, t)); }
  return std::max(0.0, std::min(1.0, t));
}
- (double)fromT:(double)t {
  t = std::max(0.0, std::min(1.0, t)); double v;
  if (self.curve == 1 && self.mn > 0) v = self.mn * std::pow(self.mx / self.mn, t);
  else v = self.mn + (self.curve == 2 ? t * t : t) * (self.mx - self.mn);
  if (self.isInt) v = std::round(v);
  return std::max(self.mn, std::min(self.mx, v));
}
- (void)setV:(double)v { if (v != self.val) { self.val = v; self.needsDisplay = YES; if (self.onChange) self.onChange(v); } }
- (CGFloat)radius { return std::max(10.0, std::min((double)self.bounds.size.width * .5 - 8, (double)self.bounds.size.height * .5 - 20)); }
- (void)drawRect:(NSRect)r {
  const CGFloat w = self.bounds.size.width, h = self.bounds.size.height, rad = [self radius];
  const NSPoint c = NSMakePoint(w / 2, 16 + (h - 32) / 2);
  NSDictionary* la = @{NSFontAttributeName : thin(10), NSForegroundColorAttributeName : DIM};
  NSString* nm = self.name.lowercaseString ?: @""; NSSize ns0 = [nm sizeWithAttributes:la];
  if (ns0.width > w) { while (nm.length > 2 && [[nm stringByAppendingString:@"…"] sizeWithAttributes:la].width > w) nm = [nm substringToIndex:nm.length - 1]; nm = [nm stringByAppendingString:@"…"]; ns0 = [nm sizeWithAttributes:la]; }
  [nm drawAtPoint:NSMakePoint((w - ns0.width) / 2, 0) withAttributes:la];
  /* 바늘 각도: 225도(왼쪽 아래)에서 시계 방향으로 270도. 뒤집힌 좌표라 y를 반대로 */
  auto pt = [&](double t, CGFloat rr) { const double a = (225 - 270 * t) * M_PI / 180; return NSMakePoint(c.x + rr * std::cos(a), c.y - rr * std::sin(a)); };
  /* 뒤집힌 뷰라 호는 점으로 그린다 */
  NSBezierPath* track = [NSBezierPath bezierPath]; for (int i = 0; i <= 60; i++) { NSPoint p = pt(i / 60.0, rad); if (i) [track lineToPoint:p]; else [track moveToPoint:p]; }
  track.lineWidth = 1.5; [LINE setStroke]; [track stroke];
  const double t = [self toT:self.val];
  const double t0 = (self.mn < 0 && self.mx > 0 && self.curve == 0) ? [self toT:0] : 0; /* 양극 노브는 0에서부터 */
  const double a0 = std::min(t0, t), a1 = std::max(t0, t);
  if (a1 - a0 > 1e-4) {
    NSBezierPath* arc = [NSBezierPath bezierPath]; const int n = std::max(2, (int)((a1 - a0) * 60));
    for (int i = 0; i <= n; i++) { NSPoint p = pt(a0 + (a1 - a0) * i / n, rad); if (i) [arc lineToPoint:p]; else [arc moveToPoint:p]; }
    arc.lineWidth = 3; arc.lineCapStyle = NSLineCapStyleRound; [ACC setStroke]; [arc stroke];
  }
  NSBezierPath* body = [NSBezierPath bezierPathWithOvalInRect:NSMakeRect(c.x - rad + 5, c.y - rad + 5, 2 * rad - 10, 2 * rad - 10)];
  [KEYW setFill]; [body fill]; body.lineWidth = 1; [LINE setStroke]; [body stroke];
  NSBezierPath* ind = [NSBezierPath bezierPath]; [ind moveToPoint:pt(t, rad * .18)]; [ind lineToPoint:pt(t, rad - 6)];
  ind.lineWidth = 1.5; ind.lineCapStyle = NSLineCapStyleRound; [FG setStroke]; [ind stroke];
  NSDictionary* va = @{NSFontAttributeName : thin(10), NSForegroundColorAttributeName : FG};
  NSString* vs = self.fmt ? self.fmt(self.val) : [NSString stringWithFormat:@"%.2f", self.val]; NSSize vz = [vs sizeWithAttributes:va];
  [vs drawAtPoint:NSMakePoint((w - vz.width) / 2, h - 14) withAttributes:va];
}
- (void)mouseDown:(NSEvent*)e {
  if (e.clickCount == 2) { [self setV:self.def]; return; }
  dragT = [self toT:self.val]; dragY = [self convertPoint:e.locationInWindow fromView:nil].y;
}
- (void)mouseDragged:(NSEvent*)e {
  const CGFloat y = [self convertPoint:e.locationInWindow fromView:nil].y;
  const double k = (e.modifierFlags & NSEventModifierFlagShift) ? 1.0 / 1500 : 1.0 / 160;
  dragT = std::max(0.0, std::min(1.0, dragT + (dragY - y) * k)); dragY = y;
  [self setV:[self fromT:dragT]];
}
- (void)scrollWheel:(NSEvent*)e {
  const double d = e.scrollingDeltaY; if (d == 0) return;
  if (self.isInt && self.mx - self.mn <= 64) { [self setV:std::max(self.mn, std::min(self.mx, self.val + (d > 0 ? 1 : -1)))]; return; }
  const double k = (e.modifierFlags & NSEventModifierFlagShift) ? 1.0 / 1000 : 1.0 / 100;
  [self setV:[self fromT:[self toT:self.val] + (e.hasPreciseScrollingDeltas ? d * .1 : (d > 0 ? 1 : -1)) * k * 2]];
}
@end

/* 선택 칸: 글자와 밑줄. 클릭하면 메뉴 */
@interface CapsSel : NSView
@property (strong) NSArray<NSString*>* items; @property NSInteger index; @property CGFloat fontSize;
@property (strong) NSArray<NSString*>* groups; /* 있으면 묶음이 바뀔 때마다 메뉴에 머리글(분류) */
@property (copy) void (^onChange)(NSInteger);
@end
@implementation CapsSel
- (BOOL)isFlipped { return YES; }
- (void)drawRect:(NSRect)r {
  NSString* s = self.index >= 0 && self.index < (NSInteger)self.items.count ? self.items[self.index] : @"";
  NSDictionary* a = @{NSFontAttributeName : thin(self.fontSize > 0 ? self.fontSize : 12), NSForegroundColorAttributeName : FG};
  [[s.lowercaseString stringByAppendingString:@"  ▾"] drawAtPoint:NSMakePoint(0, 1) withAttributes:a];
  [LINE setFill]; NSRectFill(NSMakeRect(0, self.bounds.size.height - 1, self.bounds.size.width, 1));
}
- (void)mouseDown:(NSEvent*)e {
  NSMenu* m = [[NSMenu alloc] init]; m.font = thin(12); m.autoenablesItems = NO; NSMenuItem* cur = nil; NSString* g = nil;
  for (NSInteger i = 0; i < (NSInteger)self.items.count; i++) {
    if (self.groups && i < (NSInteger)self.groups.count && ![self.groups[i] isEqualToString:(g ?: @"")]) {
      g = self.groups[i]; if (m.numberOfItems) [m addItem:[NSMenuItem separatorItem]];
      NSMenuItem* h = [[NSMenuItem alloc] initWithTitle:g action:nil keyEquivalent:@""]; h.enabled = NO; [m addItem:h];
    }
    NSMenuItem* it = [[NSMenuItem alloc] initWithTitle:self.items[i].lowercaseString action:@selector(pick:) keyEquivalent:@""];
    it.target = self; it.tag = i; it.state = i == self.index ? NSControlStateValueOn : NSControlStateValueOff; if (self.groups) it.indentationLevel = 1;
    [m addItem:it]; if (i == self.index) cur = it;
  }
  [m popUpMenuPositioningItem:cur atLocation:NSMakePoint(0, self.bounds.size.height) inView:self];
}
- (void)pick:(NSMenuItem*)it { self.index = it.tag; self.needsDisplay = YES; if (self.onChange) self.onChange(it.tag); }
@end

/* 마우스 건반: 평평한 흰 건반과 검은 건반, 누른 건반은 강조색 */
@interface KeysView : NSView
@property int base; @property int octaves; @property int held;
@property (strong) NSMutableSet<NSNumber*>* lit;
@end
@implementation KeysView
- (instancetype)initWithFrame:(NSRect)f { if ((self = [super initWithFrame:f])) { _base = 48; _octaves = 3; _held = -1; _lit = [NSMutableSet set]; } return self; }
- (BOOL)isFlipped { return YES; }
static const int WHITE[7] = {0, 2, 4, 5, 7, 9, 11};
- (int)noteAt:(NSPoint)p {
  const int nw = self.octaves * 7 + 1; const CGFloat ww = self.bounds.size.width / nw, h = self.bounds.size.height;
  if (p.y < h * 0.6) {
    for (int i = 0; i < nw - 1; i++) { const int pc = WHITE[i % 7]; if (pc == 4 || pc == 11) continue;
      const CGFloat x = (i + 1) * ww - ww * 0.3; if (p.x >= x && p.x < x + ww * 0.6) return self.base + 12 * (i / 7) + pc + 1; }
  }
  int i = std::max(0, std::min(nw - 1, (int)(p.x / ww))); return self.base + 12 * (i / 7) + WHITE[i % 7];
}
- (void)drawRect:(NSRect)r {
  const int nw = self.octaves * 7 + 1; const CGFloat ww = self.bounds.size.width / nw, h = self.bounds.size.height;
  [BG setFill]; NSRectFill(self.bounds);
  for (int i = 0; i < nw; i++) {
    const int n = self.base + 12 * (i / 7) + WHITE[i % 7]; NSRect k = NSMakeRect(std::round(i * ww), 0, std::round(ww) - 1, h - 1);
    [([self.lit containsObject:@(n)] ? ACC : KEYW) setFill]; NSRectFill(k);
    if (WHITE[i % 7] == 0) [[NSString stringWithFormat:@"c%d", n / 12 - 1] drawAtPoint:NSMakePoint(k.origin.x + 4, h - 16) withAttributes:@{NSFontAttributeName : thin(9), NSForegroundColorAttributeName : DIM}];
  }
  for (int i = 0; i < nw - 1; i++) { const int pc = WHITE[i % 7]; if (pc == 4 || pc == 11) continue;
    const int n = self.base + 12 * (i / 7) + pc + 1; [([self.lit containsObject:@(n)] ? ACC : KEYB) setFill];
    NSRectFill(NSMakeRect(std::round((i + 1) * ww - ww * 0.3), 0, std::round(ww * 0.6), std::round(h * 0.6))); }
}
- (void)press:(int)n { if (n == self.held) return; if (self.held >= 0) { noteOff(self.held); [self.lit removeObject:@(self.held)]; }
  self.held = n; if (n >= 0) { noteOn(n, 0.85, ([NSEvent modifierFlags] & NSEventModifierFlagShift) != 0); [self.lit addObject:@(n)]; } self.needsDisplay = YES; }
- (void)mouseDown:(NSEvent*)e { [self press:[self noteAt:[self convertPoint:e.locationInWindow fromView:nil]]]; }
- (void)mouseDragged:(NSEvent*)e { [self press:[self noteAt:[self convertPoint:e.locationInWindow fromView:nil]]]; }
- (void)mouseUp:(NSEvent*)e { [self press:-1]; }
@end


/* ---------------- 창 ---------------- */
@interface MainView : NSView @end
@interface FlipView : NSView @end
@implementation FlipView
- (BOOL)isFlipped { return YES; }
@end
@interface AppDelegate : NSObject <NSApplicationDelegate, NSWindowDelegate>
@property (strong) NSWindow* win; @property (strong) MainView* main;
@property (strong) CapsSel *modelSel, *presetSel; @property (strong) CapsSlider* volume;
@property (strong) NSScrollView* scroll; @property (strong) NSView* doc; @property (strong) KeysView* keys;
@property (strong) NSTextField *approx, *octLabel, *status;
@property (strong) NSMutableArray<NSView*>* cells;
@property int octave; @property (strong) NSMutableDictionary<NSString*, NSNumber*>* down;
- (void)rebuild; - (void)layoutCells; - (void)keyDown:(NSEvent*)e; - (void)keyUp:(NSEvent*)e; - (void)selectModel:(int)m preset:(int)p;
@end
static AppDelegate* gApp;

@implementation MainView
- (BOOL)isFlipped { return YES; }
- (BOOL)acceptsFirstResponder { return YES; }
- (void)drawRect:(NSRect)r { [BG setFill]; NSRectFill(self.bounds); [LINE setFill]; NSRectFill(NSMakeRect(16, 52, self.bounds.size.width - 32, 1)); }
- (void)keyDown:(NSEvent*)e { [gApp keyDown:e]; }
- (void)keyUp:(NSEvent*)e { [gApp keyUp:e]; }
@end

static NSString* ns(const std::string& s) { return [NSString stringWithUTF8String:s.c_str()] ?: @""; }

@implementation AppDelegate
- (void)applicationDidFinishLaunching:(NSNotification*)n {
  gApp = self; self.cells = [NSMutableArray array]; self.down = [NSMutableDictionary dictionary]; self.octave = 4;
  BG = rgb(0xe9e9e6); FG = rgb(0x1c1c1c); DIM = rgb(0x8a8a86); ACC = rgb(0xff6c30); LINE = rgb(0xbdbdb8); KEYW = rgb(0xf7f7f4); KEYB = rgb(0x2a2a2a);
  /* 출력 장치 표본율을 먼저 알아야 Core를 만든다 */
  {
    AudioComponentDescription d = {kAudioUnitType_Output, kAudioUnitSubType_DefaultOutput, kAudioUnitManufacturer_Apple, 0, 0};
    AudioComponent c = AudioComponentFindNext(nullptr, &d); AudioUnit tmp = nullptr;
    if (c && !AudioComponentInstanceNew(c, &tmp)) { AudioStreamBasicDescription hw = {}; UInt32 sz = sizeof hw; AudioUnitGetProperty(tmp, kAudioUnitProperty_StreamFormat, kAudioUnitScope_Output, 0, &hw, &sz); if (hw.mSampleRate > 0) G.sr = hw.mSampleRate; AudioComponentInstanceDispose(tmp); }
  }
  if (!makeCore(G.sr)) { NSAlert* al = [[NSAlert alloc] init]; al.messageText = @"capsule: models.json을 읽지 못했습니다"; al.informativeText = ns(G.resErr); [al runModal]; [NSApp terminate:nil]; return; }
  const int first = std::max(0, G.cat.find("tb303"));
  G.patch.init(G.cat, first, 0); G.core->load(G.patch);
  const bool audioOK = startAudio(); startMIDI();
  NSRect fr = NSMakeRect(0, 0, 1000, 680);
  self.win = [[NSWindow alloc] initWithContentRect:fr styleMask:NSWindowStyleMaskTitled | NSWindowStyleMaskClosable | NSWindowStyleMaskMiniaturizable | NSWindowStyleMaskResizable backing:NSBackingStoreBuffered defer:NO];
  self.win.title = @"capsule"; self.win.delegate = self; self.win.minSize = NSMakeSize(820, 460); self.win.appearance = [NSAppearance appearanceNamed:NSAppearanceNameAqua];
  self.main = [[MainView alloc] initWithFrame:fr]; self.win.contentView = self.main;
  NSTextField* title = label(@"capsule", 20, FG); title.frame = NSMakeRect(16, 14, 110, 28); [self.main addSubview:title];
  NSMutableArray* mn = [NSMutableArray array]; NSMutableArray* mg = [NSMutableArray array];
  for (int m : G.cat.order) { [mn addObject:ns(G.cat.models[m].name + (G.cat.models[m].native >= 0 ? "  · c++" : ""))]; [mg addObject:ns(G.cat.models[m].cat)]; }
  NSTextField* l1 = label(@"model", 10, DIM); l1.frame = NSMakeRect(130, 8, 80, 14); [self.main addSubview:l1];
  self.modelSel = [[CapsSel alloc] initWithFrame:NSMakeRect(130, 24, 250, 20)]; self.modelSel.items = mn; self.modelSel.groups = mg; self.modelSel.index = G.cat.rank[first]; self.modelSel.fontSize = 13;
  __weak AppDelegate* ws = self;
  self.modelSel.onChange = ^(NSInteger i) { [ws selectModel:G.cat.order[i] preset:0]; };
  [self.main addSubview:self.modelSel];
  NSTextField* l2 = label(@"preset", 10, DIM); l2.frame = NSMakeRect(400, 8, 80, 14); [self.main addSubview:l2];
  self.presetSel = [[CapsSel alloc] initWithFrame:NSMakeRect(400, 24, 220, 20)]; self.presetSel.fontSize = 13;
  self.presetSel.onChange = ^(NSInteger i) { [ws selectModel:G.patch.model preset:(int)i]; };
  [self.main addSubview:self.presetSel];
  NSTextField* l3 = label(@"volume", 10, DIM); l3.autoresizingMask = NSViewMinXMargin; l3.frame = NSMakeRect(fr.size.width - 256, 8, 80, 14); [self.main addSubview:l3];
  self.volume = [[CapsSlider alloc] initWithFrame:NSMakeRect(fr.size.width - 256, 24, 110, 20)]; self.volume.autoresizingMask = NSViewMinXMargin;
  self.volume.mn = 0; self.volume.mx = 1.5; self.volume.val = 1; self.volume.def = 1; self.volume.onChange = ^(double v) { G.master = (float)v; };
  [self.main addSubview:self.volume];
  self.status = label(audioOK ? [NSString stringWithFormat:@"%.0f hz", G.sr] : @"no audio", 10, DIM); self.status.autoresizingMask = NSViewMinXMargin;
  self.status.frame = NSMakeRect(fr.size.width - 136, 28, 130, 14); [self.main addSubview:self.status];

  self.scroll = [[NSScrollView alloc] initWithFrame:NSMakeRect(16, 60, fr.size.width - 32, fr.size.height - 60 - 190)];
  self.scroll.autoresizingMask = NSViewWidthSizable | NSViewHeightSizable; self.scroll.hasVerticalScroller = YES; self.scroll.drawsBackground = NO; self.scroll.borderType = NSNoBorder;
  self.scroll.scrollerStyle = NSScrollerStyleOverlay;
  self.doc = [[FlipView alloc] initWithFrame:NSMakeRect(0, 0, self.scroll.frame.size.width, 100)];
  self.scroll.documentView = self.doc; [self.main addSubview:self.scroll];

  self.approx = label(@"", 10, DIM); self.approx.autoresizingMask = NSViewWidthSizable | NSViewMinYMargin;
  self.approx.frame = NSMakeRect(16, fr.size.height - 186, fr.size.width - 32, 14); self.approx.lineBreakMode = NSLineBreakByTruncatingTail; [self.main addSubview:self.approx];
  self.octLabel = label(@"", 10, DIM); self.octLabel.autoresizingMask = NSViewWidthSizable | NSViewMinYMargin;
  self.octLabel.frame = NSMakeRect(16, fr.size.height - 168, fr.size.width - 32, 14); [self.main addSubview:self.octLabel];
  self.keys = [[KeysView alloc] initWithFrame:NSMakeRect(16, fr.size.height - 148, fr.size.width - 32, 132)];
  self.keys.autoresizingMask = NSViewWidthSizable | NSViewMinYMargin; [self.main addSubview:self.keys];
  [[NSNotificationCenter defaultCenter] addObserverForName:NSViewFrameDidChangeNotification object:self.scroll queue:nil usingBlock:^(NSNotification*) { [ws layoutCells]; }];
  self.scroll.postsFrameChangedNotifications = YES;
  [self rebuild]; [self updateOct];
  [self.win center]; [self.win makeKeyAndOrderFront:nil]; [self.win makeFirstResponder:self.main];
  [NSApp activateIgnoringOtherApps:YES];
  /* 검사용: capsule --snapshot out.png [--model id] [--preset n] [--note n]  창을 그림으로 저장하고 끝낸다 */
  NSArray<NSString*>* args = [NSProcessInfo processInfo].arguments; NSUInteger si = [args indexOfObject:@"--snapshot"];
  if (si != NSNotFound && si + 1 < args.count) {
    int pm = G.patch.model, pp = 0;
    NSUInteger mi = [args indexOfObject:@"--model"]; if (mi != NSNotFound && mi + 1 < args.count) { const int m = G.cat.find(args[mi + 1].UTF8String); if (m >= 0) pm = m; }
    NSUInteger pi = [args indexOfObject:@"--preset"]; if (pi != NSNotFound && pi + 1 < args.count) pp = args[pi + 1].intValue;
    [self selectModel:pm preset:pp];
    NSUInteger ni = [args indexOfObject:@"--note"]; if (ni != NSNotFound && ni + 1 < args.count) { const int nn = args[ni + 1].intValue; noteOn(nn, 0.85, false); [self.keys.lit addObject:@(nn)]; }
    NSString* path = args[si + 1];
    dispatch_after(dispatch_time(DISPATCH_TIME_NOW, (int64_t)(1.5 * NSEC_PER_SEC)), dispatch_get_main_queue(), ^{
      NSView* v = ws.win.contentView; NSBitmapImageRep* rep = [v bitmapImageRepForCachingDisplayInRect:v.bounds]; [v cacheDisplayInRect:v.bounds toBitmapImageRep:rep];
      [[rep representationUsingType:NSBitmapImageFileTypePNG properties:@{}] writeToFile:path atomically:YES];
      std::printf("snapshot %s  model %s  meter %.3f  voices %d  cpu %.1f%%  sr %.0f  %s\n", path.UTF8String, G.cat.models[G.patch.model].id.c_str(), G.meter.load(), G.core->voices(), G.cpu.load() * 100, G.sr,
                  G.resErr.empty() ? "jsc ok" : G.resErr.c_str()); std::fflush(stdout);
      [NSApp terminate:nil]; });
  }
  [NSTimer scheduledTimerWithTimeInterval:0.2 repeats:YES block:^(NSTimer*) {
    ws.status.stringValue = [NSString stringWithFormat:@"%.0f hz  cpu %.0f%%%@", G.sr, G.cpu.load() * 100, G.meter.load() > 0.99f ? @"  clip" : @""]; }];
}
- (BOOL)applicationShouldTerminateAfterLastWindowClosed:(NSApplication*)a { return YES; }
- (void)applicationWillTerminate:(NSNotification*)n { if (G.out) { AudioOutputUnitStop(G.out); AudioComponentInstanceDispose(G.out); } }
- (void)updateOct { self.octLabel.stringValue = [NSString stringWithFormat:@"oct %d   keys a w s e d f t g y h u j k o l p ;   z x = octave   shift = accent   midi: all inputs (cc1 mod, cc64 sustain)", self.octave];
  self.keys.base = 12 * (self.octave + 1) - 12; if (self.keys.base < 12) self.keys.base = 12; self.keys.needsDisplay = YES; }
- (void)selectModel:(int)m preset:(int)p {
  G.patch.init(G.cat, m, p); loadPatch();
  self.modelSel.index = G.cat.rank[m]; self.modelSel.needsDisplay = YES; self.presetSel.index = p; [self rebuild];
}
- (void)rebuild {
  const Model& d = G.cat.models[G.patch.model];
  NSMutableArray* pn = [NSMutableArray array]; for (auto& p : d.pre) [pn addObject:ns(p.name)];
  self.presetSel.items = pn; if (self.presetSel.index >= (NSInteger)pn.count) self.presetSel.index = 0; self.presetSel.needsDisplay = YES;
  std::string info = d.native >= 0 ? "native c++ circuit model" : "javascriptcore · worklet.js engine " + d.engineFor(G.patch.v);
  if (!d.approx.empty()) info += " · 근사: " + d.approx;
  if (!d.fx.empty()) { info += " · 웹 앱 기본 이펙트 없음:"; for (auto& f : d.fx) info += " " + f; }
  self.approx.stringValue = ns(info);
  for (NSView* v in self.cells) [v removeFromSuperview]; [self.cells removeAllObjects];
  for (size_t pg = 0; pg < d.pages.size(); pg++) {
    /* 쪽 머리글. 처음 8쪽은 AU의 p1..p32 */
    NSString* h = pg < 8 ? [NSString stringWithFormat:@"%@   p%zu–p%zu", ns(d.pages[pg].name), pg * 4 + 1, pg * 4 + 4] : ns(d.pages[pg].name);
    NSTextField* t = label(h, 11, pg < 8 ? FG : DIM); t.lineBreakMode = NSLineBreakByTruncatingTail; [self.doc addSubview:t]; [self.cells addObject:t];
    for (int s = 0; s < 4; s++) {
      const int k = d.pages[pg].k[s];
      if (k < 0) { NSView* e = [[FlipView alloc] initWithFrame:NSZeroRect]; [self.doc addSubview:e]; [self.cells addObject:e]; continue; }
      const KSpec& sp = d.spec[k];
      const double cur = sp.clamp(G.patch.get(d, k));
      if (sp.isSel()) {
        /* 선택 칸은 지금처럼 메뉴: 위에 이름, 가운데 선택 칸 */
        NSView* cell = [[FlipView alloc] initWithFrame:NSMakeRect(0, 0, 80, 90)];
        NSTextField* lb = label(ns(sp.label), 10, DIM); lb.alignment = NSTextAlignmentCenter; lb.lineBreakMode = NSLineBreakByTruncatingTail; [cell addSubview:lb];
        CapsSel* sel = [[CapsSel alloc] initWithFrame:NSZeroRect]; sel.fontSize = 11;
        NSMutableArray* items = [NSMutableArray array];
        for (int v = (int)sp.mn; v <= (int)sp.mx; v++) [items addObject:ns(sp.fmt(v))];
        sel.items = items; sel.index = (NSInteger)std::lround(cur - sp.mn);
        const double mn = sp.mn; sel.onChange = ^(NSInteger i) { setKey(k, mn + i); };
        [cell addSubview:sel];
        [self.doc addSubview:cell]; [self.cells addObject:cell];
      } else {
        CapsKnob* kn = [[CapsKnob alloc] initWithFrame:NSMakeRect(0, 0, 80, 90)];
        const double d0 = d.pre[0].v[k];
        kn.name = ns(sp.label); kn.mn = sp.mn; kn.mx = sp.mx; kn.val = cur; kn.def = sp.clamp(d0 == d0 ? d0 : sp.d); kn.isInt = sp.isInt();
        kn.curve = sp.curve == "exp" ? 1 : sp.curve == "pow" ? 2 : 0;
        const KSpec* spp = &sp; kn.fmt = ^NSString*(double v) { return ns(spp->fmt(v)); };
        kn.onChange = ^(double v) { setKey(k, v); };
        [self.doc addSubview:kn]; [self.cells addObject:kn];
      }
    }
  }
  [self layoutCells];
}
/* 쪽 하나 = 머리글 + 노브 4개. 쪽을 줄로 감싸고, 창 안에 다 들어가도록 노브 크기를 고른다(안 되면 가장 작은 크기로 두고 스크롤) */
- (void)layoutCells {
  const CGFloat W = self.scroll.frame.size.width - 12, H = self.scroll.contentSize.height - 4, gap = 22, head = 16;
  int npg = 0; for (NSView* v in self.cells) if ([v isKindOfClass:[NSTextField class]]) npg++;
  CGFloat cw = 64; int perRow = 1;
  for (CGFloat t = 92; t >= 64; t -= 2) {
    const int pr = std::max(1, (int)((W + gap) / (4 * t + gap)));
    const int rows = (npg + pr - 1) / pr;
    if (rows * (head + t * 1.12 + 10) <= H || t <= 64) { cw = t; perRow = pr; break; }
  }
  const CGFloat ch = std::round(cw * 1.12), rowH = head + ch + 10;
  CGFloat y = 2; int col = -1, slot = 0; CGFloat x0 = 0;
  for (NSView* v in self.cells) {
    if ([v isKindOfClass:[NSTextField class]]) {
      if (++col >= perRow) { col = 0; y += rowH; }
      x0 = col * (4 * cw + gap); slot = 0;
      v.frame = NSMakeRect(x0 + 2, y, 4 * cw - 4, head); continue;
    }
    const NSRect f = NSMakeRect(x0 + slot * cw, y + head, cw - 2, ch); slot++;
    v.frame = f;
    if (![v isKindOfClass:[CapsKnob class]]) {
      for (NSView* s in v.subviews) {
        if ([s isKindOfClass:[NSTextField class]]) s.frame = NSMakeRect(0, 0, f.size.width, 14);
        else if ([s isKindOfClass:[CapsSel class]]) s.frame = NSMakeRect(4, f.size.height / 2 - 8, f.size.width - 8, 20);
      }
    }
  }
  if (col >= 0) y += rowH;
  [self.doc setFrameSize:NSMakeSize(W, std::max(y + 4, self.scroll.contentSize.height))];
}
static int keyNote(NSString* k) {
  static NSDictionary<NSString*, NSNumber*>* M = @{@"a" : @0, @"w" : @1, @"s" : @2, @"e" : @3, @"d" : @4, @"f" : @5, @"t" : @6, @"g" : @7, @"y" : @8, @"h" : @9,
    @"u" : @10, @"j" : @11, @"k" : @12, @"o" : @13, @"l" : @14, @"p" : @15, @";" : @16, @"'" : @17};
  NSNumber* n = M[k]; return n ? n.intValue : -1;
}
- (void)keyDown:(NSEvent*)e {
  if (e.modifierFlags & NSEventModifierFlagCommand) return;
  NSString* k = e.charactersIgnoringModifiers.lowercaseString; if (!k.length) return;
  if (e.isARepeat) return;
  if ([k isEqualToString:@"z"]) { self.octave = std::max(0, self.octave - 1); [self updateOct]; return; }
  if ([k isEqualToString:@"x"]) { self.octave = std::min(8, self.octave + 1); [self updateOct]; return; }
  const int off = keyNote(k); if (off < 0 || self.down[k]) return;
  const int n = 12 * (self.octave + 1) + off; self.down[k] = @(n);
  noteOn(n, 0.85, (e.modifierFlags & NSEventModifierFlagShift) != 0); [self.keys.lit addObject:@(n)]; self.keys.needsDisplay = YES;
}
- (void)keyUp:(NSEvent*)e {
  NSString* k = e.charactersIgnoringModifiers.lowercaseString; NSNumber* n = self.down[k]; if (!n) return;
  [self.down removeObjectForKey:k]; noteOff(n.intValue); [self.keys.lit removeObject:n]; self.keys.needsDisplay = YES;
}
- (void)windowDidResignKey:(NSNotification*)n { /* 창을 떠나면 눌린 자판 음을 모두 끈다 */
  for (NSNumber* v in self.down.allValues) { noteOff(v.intValue); [self.keys.lit removeObject:v]; } [self.down removeAllObjects]; self.keys.needsDisplay = YES;
}
@end

int main(int argc, const char* argv[]) {
  @autoreleasepool {
    NSApplication* app = [NSApplication sharedApplication];
    [app setActivationPolicy:NSApplicationActivationPolicyRegular];
    NSMenu* bar = [[NSMenu alloc] init]; NSMenuItem* appItem = [[NSMenuItem alloc] init]; [bar addItem:appItem];
    NSMenu* am = [[NSMenu alloc] init]; [am addItemWithTitle:@"quit capsule" action:@selector(terminate:) keyEquivalent:@"q"]; appItem.submenu = am; app.mainMenu = bar;
    AppDelegate* d = [[AppDelegate alloc] init]; app.delegate = d;
    [app run];
  }
  return 0;
}
