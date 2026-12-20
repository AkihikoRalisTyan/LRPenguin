// LRPenguin High-Performance C++20 Bitboard & Lazy-SMP Weak Solver
// Compile: g++ -O3 -march=native -std=c++20 -pthread lrp_solver.cpp -o lrp_solver.exe
// Modes:
//   --mode bench  : 15-30s benchmark on D5 (D8..D14) + exact ETA for 20-ply solve
//   --mode solve  : Exact 20-ply Win/Loss weak solver for an opening (default D5:4:1), resumable
//   --mode book   : Deep fixed-depth counter-opening book for all 208 Turn-1 openings, resumable

#include <algorithm>
#include <atomic>
#include <cctype>
#include <chrono>
#include <cmath>
#include <csignal>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <fstream>
#include <iomanip>
#include <iostream>
#include <mutex>
#include <sstream>
#include <string>
#include <thread>
#include <vector>

#ifdef _WIN32
#ifndef NOMINMAX
#define NOMINMAX
#endif
#include <windows.h>
#endif

namespace lrp {

using U128 = unsigned __int128;
using Clock = std::chrono::steady_clock;

constexpr int EMPTY = 0;
constexpr int RED = 1;
constexpr int YELLOW = 2;

constexpr int NUM_4LINES = 180;
constexpr int NUM_3LINES = 224;
constexpr int MAX_MOVES = 40;
constexpr int MAX_PLY = 36;

constexpr int INF = 20000000;
constexpr int WIN_SCORE = 1000000;
constexpr int TIEBREAK_WIN = 850000;

constexpr uint8_t TT_NONE = 0;
constexpr uint8_t TT_EXACT = 1;
constexpr uint8_t TT_LOWER = 2;
constexpr uint8_t TT_UPPER = 3;

static const int BOARD_DATA[9][9] = {
  {64, 24,  5, 16, 45, 18, 72, 36,  8},
  { 4,  9, 18, 56, 20, 49,  2, 21, 54},
  {63, 30,  3, 28,  6, 24, 15, 30, 24},
  {15,  8, 42,  8, 54, 21,  9,  7, 16},
  {12, 18, 24,  4,  1, 35,  5, 12, 81},
  {35,  3, 10, 25, 14, 63, 42,  9, 45},
  {16, 40,  6,  2, 27, 12, 72, 28,  4},
  { 7, 32, 48,  6, 40, 36, 18, 48, 56},
  {10,  8, 27, 14, 28,  6, 32, 54, 12}
};

static const char* COORD_FILES = "ABCDEFGHI";

inline std::string fmtCoord(int r, int c) {
  std::string s;
  s.push_back(COORD_FILES[c]);
  s.push_back(char('1' + r));
  return s;
}

inline std::string fmtCell(int ci) {
  return fmtCoord(ci / 9, ci % 9);
}

// Precomputed lookup tables
int CELL_VAL[81];
int PROD_CELLS[82][4];
int PROD_COUNT[82];
int VAL_PAIR_COUNT[82];
int CELL_STATIC[81];

int LINE4_CELLS[NUM_4LINES][4];
int LINE4_HEAT[NUM_4LINES];
int CELL_4LINES[81][16];
int CELL_4COUNT[81];

int LINE3_CELLS[NUM_3LINES][3];
int CELL_3LINES[81][16];
int CELL_3COUNT[81];

// 64-bit Zobrist keys (SplitMix64)
uint64_t Z_CELL[2][81];
uint64_t Z_CFAC[10];
uint64_t Z_OFAC[10];
uint64_t Z_SIDE;
uint64_t Z_TURN[40];
uint64_t Z_OT;

static uint64_t splitmix64(uint64_t& x) {
  uint64_t z = (x += 0x9e3779b97f4a7c15ULL);
  z = (z ^ (z >> 30)) * 0xbf58476d1ce4e5b9ULL;
  z = (z ^ (z >> 27)) * 0x94d049bb133111ebULL;
  return z ^ (z >> 31);
}

void initTables() {
  std::memset(PROD_COUNT, 0, sizeof(PROD_COUNT));
  std::memset(VAL_PAIR_COUNT, 0, sizeof(VAL_PAIR_COUNT));
  std::memset(CELL_4COUNT, 0, sizeof(CELL_4COUNT));
  std::memset(CELL_3COUNT, 0, sizeof(CELL_3COUNT));

  for (int r = 0; r < 9; ++r) {
    for (int c = 0; c < 9; ++c) {
      int ci = r * 9 + c;
      int v = BOARD_DATA[r][c];
      CELL_VAL[ci] = v;
      PROD_CELLS[v][PROD_COUNT[v]++] = ci;
    }
  }
  for (int v = 1; v <= 81; ++v) {
    int p = 0;
    for (int f = 1; f <= 9; ++f) {
      if (v % f == 0) {
        int q = v / f;
        if (q >= 1 && q <= 9) ++p;
      }
    }
    VAL_PAIR_COUNT[v] = p;
  }

  const int dirs[4][2] = {{0, 1}, {1, 0}, {1, 1}, {1, -1}};
  int l4 = 0;
  for (int r = 0; r < 9; ++r) {
    for (int c = 0; c < 9; ++c) {
      for (int d = 0; d < 4; ++d) {
        int er = r + 3 * dirs[d][0], ec = c + 3 * dirs[d][1];
        if (er >= 0 && er < 9 && ec >= 0 && ec < 9) {
          int heatSum = 0;
          for (int s = 0; s < 4; ++s) {
            int ci = (r + s * dirs[d][0]) * 9 + (c + s * dirs[d][1]);
            LINE4_CELLS[l4][s] = ci;
            heatSum += VAL_PAIR_COUNT[CELL_VAL[ci]];
            CELL_4LINES[ci][CELL_4COUNT[ci]++] = l4;
          }
          LINE4_HEAT[l4] = 75 + heatSum * 7;
          ++l4;
        }
      }
    }
  }

  int l3 = 0;
  for (int r = 0; r < 9; ++r) {
    for (int c = 0; c < 9; ++c) {
      for (int d = 0; d < 4; ++d) {
        int er = r + 2 * dirs[d][0], ec = c + 2 * dirs[d][1];
        if (er >= 0 && er < 9 && ec >= 0 && ec < 9) {
          for (int s = 0; s < 3; ++s) {
            int ci = (r + s * dirs[d][0]) * 9 + (c + s * dirs[d][1]);
            LINE3_CELLS[l3][s] = ci;
            CELL_3LINES[ci][CELL_3COUNT[ci]++] = l3;
          }
          ++l3;
        }
      }
    }
  }

  for (int ci = 0; ci < 81; ++ci) {
    int r = ci / 9, c = ci % 9;
    int dist = std::abs(r - 4) + std::abs(c - 4);
    CELL_STATIC[ci] = CELL_4COUNT[ci] * 18 + VAL_PAIR_COUNT[CELL_VAL[ci]] * 22 + (8 - dist) * 10;
  }

  uint64_t seed = 0x2026040199ABCDEFULL;
  for (int s = 0; s < 2; ++s)
    for (int ci = 0; ci < 81; ++ci)
      Z_CELL[s][ci] = splitmix64(seed);
  for (int f = 0; f < 10; ++f) {
    Z_CFAC[f] = splitmix64(seed);
    Z_OFAC[f] = splitmix64(seed);
  }
  Z_SIDE = splitmix64(seed);
  for (int t = 0; t < 40; ++t) Z_TURN[t] = splitmix64(seed);
  Z_OT = splitmix64(seed);
}

// Fast incremental Board
struct Board {
  U128 bbRed = 0;
  U128 bbYel = 0;
  uint64_t posHash = 0;
  uint8_t red4[NUM_4LINES]{};
  uint8_t yel4[NUM_4LINES]{};
  uint8_t red3[NUM_3LINES]{};
  uint8_t yel3[NUM_3LINES]{};
  int red3Runs = 0, yel3Runs = 0;
  int redNear3 = 0, yelNear3 = 0;
  int redThreatLines = 0, yelThreatLines = 0;
  int red2Score = 0, yel2Score = 0;
  int redStatic = 0, yelStatic = 0;

  inline void place(int ci, int side) {
    U128 bit = (U128(1) << ci);
    if (side == RED) {
      bbRed |= bit;
      posHash ^= Z_CELL[0][ci];
      redStatic += CELL_STATIC[ci];
      int n4 = CELL_4COUNT[ci];
      for (int i = 0; i < n4; ++i) {
        int li = CELL_4LINES[ci][i];
        uint8_t prevR = red4[li];
        uint8_t curY = yel4[li];
        red4[li] = prevR + 1;
        if (curY == 0) {
          if (prevR == 1) red2Score += LINE4_HEAT[li];
          else if (prevR == 2) { red2Score -= LINE4_HEAT[li]; ++redThreatLines; }
        } else if (prevR == 0) {
          if (curY == 2) yel2Score -= LINE4_HEAT[li];
          else if (curY == 3) --yelThreatLines;
        }
      }
      int n3 = CELL_3COUNT[ci];
      for (int i = 0; i < n3; ++i) {
        int li = CELL_3LINES[ci][i];
        uint8_t prevR = red3[li];
        uint8_t curY = yel3[li];
        red3[li] = prevR + 1;
        if (curY == 0) {
          if (prevR == 1) ++redNear3;
          else if (prevR == 2) { --redNear3; ++red3Runs; }
        } else if (prevR == 0 && curY == 2) {
          --yelNear3;
        }
      }
    } else {
      bbYel |= bit;
      posHash ^= Z_CELL[1][ci];
      yelStatic += CELL_STATIC[ci];
      int n4 = CELL_4COUNT[ci];
      for (int i = 0; i < n4; ++i) {
        int li = CELL_4LINES[ci][i];
        uint8_t prevY = yel4[li];
        uint8_t curR = red4[li];
        yel4[li] = prevY + 1;
        if (curR == 0) {
          if (prevY == 1) yel2Score += LINE4_HEAT[li];
          else if (prevY == 2) { yel2Score -= LINE4_HEAT[li]; ++yelThreatLines; }
        } else if (prevY == 0) {
          if (curR == 2) red2Score -= LINE4_HEAT[li];
          else if (curR == 3) --redThreatLines;
        }
      }
      int n3 = CELL_3COUNT[ci];
      for (int i = 0; i < n3; ++i) {
        int li = CELL_3LINES[ci][i];
        uint8_t prevY = yel3[li];
        uint8_t curR = red3[li];
        yel3[li] = prevY + 1;
        if (curR == 0) {
          if (prevY == 1) ++yelNear3;
          else if (prevY == 2) { --yelNear3; ++yel3Runs; }
        } else if (prevY == 0 && curR == 2) {
          --redNear3;
        }
      }
    }
  }

  inline void unplace(int ci, int side) {
    U128 bit = (U128(1) << ci);
    if (side == RED) {
      bbRed ^= bit;
      posHash ^= Z_CELL[0][ci];
      redStatic -= CELL_STATIC[ci];
      int n4 = CELL_4COUNT[ci];
      for (int i = 0; i < n4; ++i) {
        int li = CELL_4LINES[ci][i];
        uint8_t curR = red4[li];
        uint8_t curY = yel4[li];
        red4[li] = curR - 1;
        if (curY == 0) {
          if (curR == 2) red2Score -= LINE4_HEAT[li];
          else if (curR == 3) { --redThreatLines; red2Score += LINE4_HEAT[li]; }
        } else if (curR == 1) {
          if (curY == 2) yel2Score += LINE4_HEAT[li];
          else if (curY == 3) ++yelThreatLines;
        }
      }
      int n3 = CELL_3COUNT[ci];
      for (int i = 0; i < n3; ++i) {
        int li = CELL_3LINES[ci][i];
        uint8_t curR = red3[li];
        uint8_t curY = yel3[li];
        red3[li] = curR - 1;
        if (curY == 0) {
          if (curR == 2) --redNear3;
          else if (curR == 3) { --red3Runs; ++redNear3; }
        } else if (curR == 1 && curY == 2) {
          ++yelNear3;
        }
      }
    } else {
      bbYel ^= bit;
      posHash ^= Z_CELL[1][ci];
      yelStatic -= CELL_STATIC[ci];
      int n4 = CELL_4COUNT[ci];
      for (int i = 0; i < n4; ++i) {
        int li = CELL_4LINES[ci][i];
        uint8_t curY = yel4[li];
        uint8_t curR = red4[li];
        yel4[li] = curY - 1;
        if (curR == 0) {
          if (curY == 2) yel2Score -= LINE4_HEAT[li];
          else if (curY == 3) { --yelThreatLines; yel2Score += LINE4_HEAT[li]; }
        } else if (curY == 1) {
          if (curR == 2) red2Score += LINE4_HEAT[li];
          else if (curR == 3) ++redThreatLines;
        }
      }
      int n3 = CELL_3COUNT[ci];
      for (int i = 0; i < n3; ++i) {
        int li = CELL_3LINES[ci][i];
        uint8_t curY = yel3[li];
        uint8_t curR = red3[li];
        yel3[li] = curY - 1;
        if (curR == 0) {
          if (curY == 2) --yelNear3;
          else if (curY == 3) { --yel3Runs; ++yelNear3; }
        } else if (curY == 1 && curR == 2) {
          ++redNear3;
        }
      }
    }
  }

  inline uint64_t fullHash(int curFac, int oppFac, int side, int turn, bool isOT) const {
    uint64_t h = posHash ^ Z_CFAC[curFac] ^ Z_OFAC[oppFac] ^ Z_TURN[std::min(turn, 39)];
    if (side == YELLOW) h ^= Z_SIDE;
    if (isOT) h ^= Z_OT;
    return h;
  }

  inline int generateMoves(int curFac, int oppFac, uint16_t* out) const {
    U128 occ = bbRed | bbYel;
    int cnt = 0;
    for (int f = 1; f <= 9; ++f) {
      if (f == curFac) continue;
      int prod = f * oppFac;
      int n = PROD_COUNT[prod];
      const int* cells = PROD_CELLS[prod];
      for (int i = 0; i < n; ++i) {
        int ci = cells[i];
        if (!((occ >> ci) & 1)) {
          out[cnt++] = static_cast<uint16_t>(f * 81 + ci);
        }
      }
    }
    return cnt;
  }

  inline uint16_t findImmediateWin(int side, int curFac, int oppFac) const {
    if (side == RED) {
      if (redThreatLines == 0) return 0;
    } else {
      if (yelThreatLines == 0) return 0;
    }
    U128 occ = bbRed | bbYel;
    const uint8_t* my4 = (side == RED) ? red4 : yel4;
    const uint8_t* op4 = (side == RED) ? yel4 : red4;
    for (int f = 1; f <= 9; ++f) {
      if (f == curFac) continue;
      int prod = f * oppFac;
      int n = PROD_COUNT[prod];
      const int* cells = PROD_CELLS[prod];
      for (int i = 0; i < n; ++i) {
        int ci = cells[i];
        if ((occ >> ci) & 1) continue;
        int n4 = CELL_4COUNT[ci];
        for (int k = 0; k < n4; ++k) {
          int li = CELL_4LINES[ci][k];
          if (my4[li] == 3 && op4[li] == 0) {
            return static_cast<uint16_t>(f * 81 + ci);
          }
        }
      }
    }
    return 0;
  }

  inline int evaluate(int side, int turn, bool isOT) const {
    bool isRed = (side == RED);
    int my3R = isRed ? red3Runs : yel3Runs;
    int opp3R = isRed ? yel3Runs : red3Runs;
    int myNear3 = isRed ? redNear3 : yelNear3;
    int oppNear3 = isRed ? yelNear3 : redNear3;
    int my2 = isRed ? red2Score : yel2Score;
    int opp2 = isRed ? yel2Score : red2Score;
    int myTh = isRed ? redThreatLines : yelThreatLines;
    int oppTh = isRed ? yelThreatLines : redThreatLines;
    int stDiff = isRed ? (redStatic - yelStatic) : (yelStatic - redStatic);

    int tbW = 240, n3W = 26;
    if (isOT || turn >= 17) { tbW = 3400; n3W = 165; }
    else if (turn >= 13) { tbW = 1100; n3W = 75; }
    else if (turn >= 9) { tbW = 420; n3W = 36; }

    int score = (my3R - opp3R) * tbW + (myNear3 - oppNear3) * n3W;
    score += (my2 - (opp2 * 9) / 8);
    score += (myTh * 620 - oppTh * 820);
    score += stDiff;
    return score;
  }
};

// Lockless Shared Transposition Table (16 bytes per entry)
struct TTEntry {
  std::atomic<uint64_t> key{0};
  std::atomic<uint64_t> data{0};
};

class TranspositionTable {
public:
  std::vector<TTEntry> table;
  uint64_t mask = 0;
  std::atomic<uint64_t> filled{0};

  void resizeMB(size_t mb) {
    size_t bytes = mb * 1024ULL * 1024ULL;
    size_t entries = 1;
    while ((entries << 1) * sizeof(TTEntry) <= bytes) entries <<= 1;
    table = std::vector<TTEntry>(entries);
    mask = entries - 1;
    filled.store(0, std::memory_order_relaxed);
  }

  void clear() {
    for (auto& e : table) {
      e.key.store(0, std::memory_order_relaxed);
      e.data.store(0, std::memory_order_relaxed);
    }
    filled.store(0, std::memory_order_relaxed);
  }

  inline bool probe(uint64_t h, int& score, uint16_t& mv, int& depth, uint8_t& flag) const {
    const TTEntry& e = table[h & mask];
    uint64_t d = e.data.load(std::memory_order_relaxed);
    uint64_t k = e.key.load(std::memory_order_relaxed);
    if ((k ^ d) != h) return false;
    flag = static_cast<uint8_t>((d >> 56) & 3);
    if (flag == TT_NONE) return false;
    depth = static_cast<int>(static_cast<int8_t>((d >> 48) & 0xFF));
    mv = static_cast<uint16_t>((d >> 32) & 0xFFFF);
    score = static_cast<int>(static_cast<int32_t>(d & 0xFFFFFFFFULL));
    return true;
  }

  inline void store(uint64_t h, int score, uint16_t mv, int depth, uint8_t flag, uint8_t gen) {
    TTEntry& e = table[h & mask];
    uint64_t oldD = e.data.load(std::memory_order_relaxed);
    uint8_t oldFlag = static_cast<uint8_t>((oldD >> 56) & 3);
    int oldDepth = static_cast<int>(static_cast<int8_t>((oldD >> 48) & 0xFF));
    uint8_t oldGen = static_cast<uint8_t>((oldD >> 58) & 63);
    if (oldFlag == TT_NONE) {
      filled.fetch_add(1, std::memory_order_relaxed);
    } else if (oldGen == gen && oldDepth > depth && flag != TT_EXACT) {
      return;
    }
    uint64_t d = (uint64_t(gen & 63) << 58) |
                 (uint64_t(flag & 3) << 56) |
                 (uint64_t(uint8_t(depth)) << 48) |
                 (uint64_t(mv) << 32) |
                 uint64_t(uint32_t(int32_t(score)));
    e.key.store(h ^ d, std::memory_order_relaxed);
    e.data.store(d, std::memory_order_relaxed);
  }

  double fillPct() const {
    if (table.empty()) return 0.0;
    double p = 100.0 * double(filled.load(std::memory_order_relaxed)) / double(table.size());
    return std::min(100.0, p);
  }
};

// Global stop flag & stats
std::atomic<bool> g_stopRequested{false};
std::atomic<bool> g_searchAbort{false};
std::atomic<uint64_t> g_totalNodes{0};

void handleSigInt(int) {
  g_stopRequested.store(true, std::memory_order_relaxed);
  g_searchAbort.store(true, std::memory_order_relaxed);
}

inline int scoreTiebreak(int my3R, int opp3R, int ply, bool winLossOnly) {
  if (my3R > opp3R) return winLossOnly ? 1 : (TIEBREAK_WIN + (my3R - opp3R) * 100 - ply);
  if (my3R < opp3R) return winLossOnly ? -1 : -(TIEBREAK_WIN + (opp3R - my3R) * 100 - ply);
  return 0;
}

struct ThreadCtx {
  int tid = 0;
  uint64_t localNodes = 0;
  uint16_t killer1[MAX_PLY + 2]{};
  uint16_t killer2[MAX_PLY + 2]{};
  int32_t history[2][81]{};
  uint16_t plyMoves[MAX_PLY + 2][MAX_MOVES]{};
  int32_t plyScores[MAX_PLY + 2][MAX_MOVES]{};
  uint8_t gen = 1;
  int maxTurn = 24;
  bool winLossOnly = false;
  TranspositionTable* tt = nullptr;

  inline void flushNodes() {
    if (localNodes) {
      g_totalNodes.fetch_add(localNodes, std::memory_order_relaxed);
      localNodes = 0;
    }
  }

  void scoreMoves(const Board& b, const uint16_t* moves, int count, int side, int ply, uint16_t ttMove) {
    const uint8_t* my4 = (side == RED) ? b.red4 : b.yel4;
    const uint8_t* op4 = (side == RED) ? b.yel4 : b.red4;
    const uint8_t* my3 = (side == RED) ? b.red3 : b.yel3;
    const uint8_t* op3 = (side == RED) ? b.yel3 : b.red3;
    const int32_t* hist = history[side == RED ? 0 : 1];
    uint16_t k1 = killer1[ply], k2 = killer2[ply];
    int32_t* sc = plyScores[ply];

    for (int i = 0; i < count; ++i) {
      uint16_t mv = moves[i];
      if (mv == ttMove) { sc[i] = 2000000; continue; }
      int ci = mv % 81;
      int s = CELL_STATIC[ci] + (hist[ci] >> 4);
      if (mv == k1) s += 35000;
      else if (mv == k2) s += 20000;

      int n4 = CELL_4COUNT[ci];
      for (int k = 0; k < n4; ++k) {
        int li = CELL_4LINES[ci][k];
        uint8_t m = my4[li], o = op4[li];
        if (o == 0) {
          if (m == 3) s += 900000;
          else if (m == 2) s += 8000;
          else if (m == 1) s += 280;
        } else if (m == 0) {
          if (o == 3) s += 250000;
          else if (o == 2) s += 5500;
        }
      }
      int n3 = CELL_3COUNT[ci];
      for (int k = 0; k < n3; ++k) {
        int li = CELL_3LINES[ci][k];
        if (my3[li] == 2 && op3[li] == 0) s += 1600;
        else if (op3[li] == 2 && my3[li] == 0) s += 900;
      }
      sc[i] = s;
    }
  }

  inline void pickBest(uint16_t* moves, int32_t* scores, int start, int count) {
    int best = start;
    int32_t bestV = scores[start];
    for (int i = start + 1; i < count; ++i) {
      if (scores[i] > bestV) { bestV = scores[i]; best = i; }
    }
    if (best != start) {
      std::swap(moves[start], moves[best]);
      std::swap(scores[start], scores[best]);
    }
  }

  int negamax(Board& b, int depth, int alpha, int beta,
              int side, int curFac, int oppFac,
              int turn, bool isOT, int ply) {
    if ((++localNodes & 4095) == 0) {
      flushNodes();
      if (g_searchAbort.load(std::memory_order_relaxed)) return 0;
    }

    if (b.findImmediateWin(side, curFac, oppFac) != 0) {
      return winLossOnly ? 1 : (WIN_SCORE - ply);
    }

    if (depth <= 0 || ply >= MAX_PLY) {
      if (winLossOnly) return 0;
      return b.evaluate(side, turn, isOT);
    }

    uint64_t h = b.fullHash(curFac, oppFac, side, turn, isOT);
    int ttScore = 0, ttDepth = -1;
    uint16_t ttMove = 0;
    uint8_t ttFlag = TT_NONE;
    if (tt->probe(h, ttScore, ttMove, ttDepth, ttFlag)) {
      if (ttDepth >= depth) {
        int val = ttScore;
        if (!winLossOnly) {
          if (val > WIN_SCORE - 1000) val -= ply;
          else if (val < -(WIN_SCORE - 1000)) val += ply;
        }
        if (ttFlag == TT_EXACT) return val;
        if (ttFlag == TT_LOWER && val > alpha) alpha = val;
        else if (ttFlag == TT_UPPER && val < beta) beta = val;
        if (alpha >= beta) return val;
      }
    }

    uint16_t* moves = plyMoves[ply];
    int count = b.generateMoves(curFac, oppFac, moves);
    if (count == 0) {
      return winLossOnly ? -1 : -(TIEBREAK_WIN - 100000 - ply);
    }

    scoreMoves(b, moves, count, side, ply, ttMove);
    int32_t* scores = plyScores[ply];
    int oppSide = (side == RED) ? YELLOW : RED;

    int origAlpha = alpha;
    int bestScore = -INF;
    uint16_t bestMove = moves[0];

    for (int i = 0; i < count; ++i) {
      pickBest(moves, scores, i, count);
      uint16_t mv = moves[i];
      int f = mv / 81;
      int ci = mv - f * 81;

      b.place(ci, side);
      int val;
      bool endsEven = (turn == 20 && side == YELLOW && !isOT) ||
                      (isOT && (turn % 2 == 0));

      if (endsEven) {
        int my3R = (side == RED) ? b.red3Runs : b.yel3Runs;
        int opp3R = (side == RED) ? b.yel3Runs : b.red3Runs;
        if (my3R != opp3R || turn >= maxTurn) {
          val = scoreTiebreak(my3R, opp3R, ply, winLossOnly);
        } else {
          val = -negamax(b, depth - 1, -beta, -alpha, oppSide, oppFac, f, turn + 1, true, ply + 1);
        }
      } else {
        if (i == 0) {
          val = -negamax(b, depth - 1, -beta, -alpha, oppSide, oppFac, f, turn + 1, isOT, ply + 1);
        } else {
          val = -negamax(b, depth - 1, -alpha - 1, -alpha, oppSide, oppFac, f, turn + 1, isOT, ply + 1);
          if (val > alpha && val < beta && !g_searchAbort.load(std::memory_order_relaxed)) {
            val = -negamax(b, depth - 1, -beta, -alpha, oppSide, oppFac, f, turn + 1, isOT, ply + 1);
          }
        }
      }
      b.unplace(ci, side);

      if (g_searchAbort.load(std::memory_order_relaxed)) return 0;

      if (val > bestScore) {
        bestScore = val;
        bestMove = mv;
      }
      if (val > alpha) {
        alpha = val;
        if (alpha >= beta) {
          if (killer1[ply] != mv) { killer2[ply] = killer1[ply]; killer1[ply] = mv; }
          history[side == RED ? 0 : 1][ci] += depth * depth * 8;
          break;
        }
      }
    }

    uint8_t flag = (bestScore <= origAlpha) ? TT_UPPER : (bestScore >= beta ? TT_LOWER : TT_EXACT);
    int storeVal = bestScore;
    if (!winLossOnly) {
      if (storeVal > WIN_SCORE - 1000) storeVal += ply;
      else if (storeVal < -(WIN_SCORE - 1000)) storeVal -= ply;
    }
    tt->store(h, storeVal, bestMove, depth, flag, gen);
    return bestScore;
  }
};

std::vector<uint16_t> extractPV(Board b, int side, int curFac, int oppFac, int turn, bool isOT, const TranspositionTable& tt, int maxLen = 8) {
  std::vector<uint16_t> pv;
  for (int i = 0; i < maxLen; ++i) {
    uint64_t h = b.fullHash(curFac, oppFac, side, turn, isOT);
    int sc = 0, d = 0;
    uint16_t mv = 0;
    uint8_t fl = TT_NONE;
    if (!tt.probe(h, sc, mv, d, fl) || mv == 0) break;
    int f = mv / 81, ci = mv - f * 81;
    if (f < 1 || f > 9 || ci < 0 || ci >= 81 || f == curFac) break;
    U128 occ = b.bbRed | b.bbYel;
    if ((occ >> ci) & 1) break;
    if (CELL_VAL[ci] != f * oppFac) break;
    pv.push_back(mv);
    b.place(ci, side);
    if (turn == 20 && side == YELLOW && !isOT) isOT = true;
    int nextSide = (side == RED) ? YELLOW : RED;
    curFac = oppFac;
    oppFac = f;
    side = nextSide;
    ++turn;
  }
  return pv;
}

std::string pvToString(const std::vector<uint16_t>& pv) {
  std::ostringstream os;
  for (size_t i = 0; i < pv.size(); ++i) {
    if (i) os << ' ';
    int f = pv[i] / 81, ci = pv[i] - f * 81;
    os << 'f' << f << '@' << fmtCell(ci);
  }
  return os.str();
}

// Progress Dashboard State
struct ProgressState {
  std::mutex mtx;
  std::string modeName;
  std::string activeLabel;
  int totalItems = 1;
  int doneItems = 0;
  int curDepth = 0;
  int targetDepth = 19;
  int curMoveIdx = 0;
  int totalMoves = 0;
  int redWins = 0;
  int draws = 0;
  int yelWins = 0;
  Clock::time_point startTime = Clock::now();
};

std::string fmtDuration(double sec) {
  if (sec < 0 || sec > 1e8) return "--:--:--";
  long long s = static_cast<long long>(sec);
  long long h = s / 3600;
  long long m = (s % 3600) / 60;
  long long r = s % 60;
  char buf[32];
  std::snprintf(buf, sizeof(buf), "%02lld:%02lld:%02lld", h, m, r);
  return std::string(buf);
}

std::string fmtNodes(uint64_t n) {
  char buf[32];
  if (n >= 1000000000000ULL) std::snprintf(buf, sizeof(buf), "%.2fT", n / 1e12);
  else if (n >= 1000000000ULL) std::snprintf(buf, sizeof(buf), "%.2fB", n / 1e9);
  else if (n >= 1000000ULL) std::snprintf(buf, sizeof(buf), "%.2fM", n / 1e6);
  else if (n >= 1000ULL) std::snprintf(buf, sizeof(buf), "%.1fK", n / 1e3);
  else std::snprintf(buf, sizeof(buf), "%llu", (unsigned long long)n);
  return std::string(buf);
}

void renderProgressBar(ProgressState& ps, const TranspositionTable& tt, uint64_t& lastNodes, Clock::time_point& lastTime) {
  auto now = Clock::now();
  uint64_t curNodes = g_totalNodes.load(std::memory_order_relaxed);
  double dt = std::chrono::duration<double>(now - lastTime).count();
  double nps = (dt > 0.05) ? double(curNodes - lastNodes) / dt : 0.0;
  lastNodes = curNodes;
  lastTime = now;

  std::lock_guard<std::mutex> lk(ps.mtx);
  double elapsed = std::chrono::duration<double>(now - ps.startTime).count();
  double subFrac = (ps.totalMoves > 0) ? (double(ps.curMoveIdx) / double(ps.totalMoves)) * 0.85 : 0.0;
  double pct = (ps.totalItems > 0)
    ? std::min(100.0, 100.0 * (double(ps.doneItems) + (ps.doneItems < ps.totalItems ? subFrac : 0.0)) / double(ps.totalItems))
    : 0.0;

  int barW = 26;
  int filledW = static_cast<int>(pct / 100.0 * barW + 0.5);
  std::string bar;
  bar.reserve(barW * 3);
  for (int i = 0; i < barW; ++i) bar += (i < filledW ? "#" : "-");

  double eta = (ps.doneItems > 0 && ps.doneItems < ps.totalItems)
    ? (elapsed / double(ps.doneItems)) * double(ps.totalItems - ps.doneItems)
    : -1.0;

  std::fprintf(stderr,
    "\r[%s] %5.1f%% (%d/%d) | %s D%d/%d (%d/%d) | %s/s | %s nodes | TT %.0f%% | %s | ETA %s   ",
    bar.c_str(), pct, ps.doneItems, ps.totalItems,
    ps.activeLabel.c_str(), ps.curDepth, ps.targetDepth, ps.curMoveIdx, ps.totalMoves,
    fmtNodes(static_cast<uint64_t>(nps)).c_str(),
    fmtNodes(curNodes).c_str(),
    tt.fillPct(),
    fmtDuration(elapsed).c_str(),
    fmtDuration(eta).c_str()
  );
  std::fflush(stderr);
}

// Lazy SMP Parallel Search at Root (exact Win/Loss or heuristic)
struct RootResult {
  int score = 0;
  uint16_t bestMove = 0;
  int depth = 0;
  std::vector<uint16_t> pv;
};

RootResult searchRootSMP(const Board& rootBoard, int side, int curFac, int oppFac,
                         int turn, bool isOT, int maxDepth, int maxTurn,
                         bool winLossOnly, int numThreads, TranspositionTable& tt,
                         uint8_t gen, ProgressState* ps = nullptr, uint16_t hintMove = 0) {
  g_searchAbort.store(false, std::memory_order_relaxed);

  uint16_t rootMoves[MAX_MOVES];
  int count = rootBoard.generateMoves(curFac, oppFac, rootMoves);
  RootResult res;
  if (count == 0) {
    res.score = winLossOnly ? -1 : -TIEBREAK_WIN;
    return res;
  }

  uint16_t imm = rootBoard.findImmediateWin(side, curFac, oppFac);
  if (imm != 0) {
    res.score = winLossOnly ? 1 : WIN_SCORE;
    res.bestMove = imm;
    res.depth = maxDepth;
    res.pv = {imm};
    return res;
  }

  // Launch helper Lazy-SMP threads
  std::atomic<bool> doneMain{false};
  std::vector<std::thread> helpers;
  for (int t = 1; t < numThreads; ++t) {
    helpers.emplace_back([&, t]() {
      ThreadCtx hctx;
      hctx.tid = t;
      hctx.tt = &tt;
      hctx.gen = gen;
      hctx.maxTurn = maxTurn;
      hctx.winLossOnly = winLossOnly;
      Board hb = rootBoard;
      int startD = std::min(maxDepth, 4 + (t % 3));
      for (int d = startD; d <= maxDepth && !doneMain.load(std::memory_order_relaxed) && !g_stopRequested.load(std::memory_order_relaxed); ++d) {
        int a = winLossOnly ? -1 : -INF;
        int b = winLossOnly ? 1 : INF;
        hctx.negamax(hb, d, a, b, side, curFac, oppFac, turn, isOT, 0);
      }
      hctx.flushNodes();
    });
  }

  // Main thread iterative deepening with progress reporting
  ThreadCtx mctx;
  mctx.tid = 0;
  mctx.tt = &tt;
  mctx.gen = gen;
  mctx.maxTurn = maxTurn;
  mctx.winLossOnly = winLossOnly;
  Board mb = rootBoard;

  int oppSide = (side == RED) ? YELLOW : RED;
  // Order root moves statically (+ hintMove first) for instant cutoffs in Win/Loss mode
  mctx.scoreMoves(mb, rootMoves, count, side, 0, hintMove);
  for (int i = 0; i < count; ++i) mctx.pickBest(rootMoves, mctx.plyScores[0], i, count);
  uint16_t bestMove = rootMoves[0];
  int bestScore = 0;
  int startDepth = winLossOnly ? maxDepth : 4;

  // If winLossOnly, warm up TT with fast heuristic D6..D8 first? Already done by caller if desired.
  for (int d = startDepth; d <= maxDepth; ++d) {
    if (g_stopRequested.load(std::memory_order_relaxed)) break;
    if (ps) {
      std::lock_guard<std::mutex> lk(ps->mtx);
      ps->curDepth = d;
      ps->totalMoves = count;
      ps->curMoveIdx = 0;
    }

    int alpha = winLossOnly ? -1 : -INF;
    int beta = winLossOnly ? 1 : INF;
    int iterBestScore = -INF;
    uint16_t iterBestMove = bestMove;

    // Put previous bestMove first
    for (int i = 1; i < count; ++i) {
      if (rootMoves[i] == bestMove) {
        std::swap(rootMoves[0], rootMoves[i]);
        break;
      }
    }

    for (int i = 0; i < count; ++i) {
      if (g_stopRequested.load(std::memory_order_relaxed)) break;
      if (ps) {
        std::lock_guard<std::mutex> lk(ps->mtx);
        ps->curMoveIdx = i + 1;
      }
      uint16_t mv = rootMoves[i];
      int f = mv / 81, ci = mv - f * 81;
      mb.place(ci, side);
      int val;
      bool endsEven = (turn == 20 && side == YELLOW && !isOT) || (isOT && (turn % 2 == 0));
      if (endsEven) {
        int my3R = (side == RED) ? mb.red3Runs : mb.yel3Runs;
        int opp3R = (side == RED) ? mb.yel3Runs : mb.red3Runs;
        if (my3R != opp3R || turn >= maxTurn) val = scoreTiebreak(my3R, opp3R, 0, winLossOnly);
        else val = -mctx.negamax(mb, d - 1, -beta, -alpha, oppSide, oppFac, f, turn + 1, true, 1);
      } else {
        if (i == 0) {
          val = -mctx.negamax(mb, d - 1, -beta, -alpha, oppSide, oppFac, f, turn + 1, isOT, 1);
        } else {
          val = -mctx.negamax(mb, d - 1, -alpha - 1, -alpha, oppSide, oppFac, f, turn + 1, isOT, 1);
          if (val > alpha && val < beta && !g_stopRequested.load(std::memory_order_relaxed)) {
            val = -mctx.negamax(mb, d - 1, -beta, -alpha, oppSide, oppFac, f, turn + 1, isOT, 1);
          }
        }
      }
      mb.unplace(ci, side);

      if (val > iterBestScore) {
        iterBestScore = val;
        iterBestMove = mv;
      }
      if (val > alpha) alpha = val;
      if (alpha >= beta) break;
    }

    if (!g_stopRequested.load(std::memory_order_relaxed)) {
      bestScore = iterBestScore;
      bestMove = iterBestMove;
      res.score = bestScore;
      res.bestMove = bestMove;
      res.depth = d;
      tt.store(mb.fullHash(curFac, oppFac, side, turn, isOT), bestScore, bestMove, d, TT_EXACT, gen);
      if (!winLossOnly && bestScore >= WIN_SCORE - 100) break;
    }
  }

  mctx.flushNodes();
  doneMain.store(true, std::memory_order_relaxed);
  g_searchAbort.store(true, std::memory_order_relaxed);
  for (auto& th : helpers) th.join();
  g_searchAbort.store(false, std::memory_order_relaxed);

  res.pv = extractPV(rootBoard, side, curFac, oppFac, turn, isOT, tt, 8);
  return res;
}

// Parse opening spec like "D5:4:1" -> (ci, redFac, yelFac)
bool parseOpening(const std::string& spec, int& outCi, int& outRf, int& outYf) {
  auto p1 = spec.find(':');
  auto p2 = (p1 == std::string::npos) ? std::string::npos : spec.find(':', p1 + 1);
  if (p1 == std::string::npos || p2 == std::string::npos) return false;
  std::string sq = spec.substr(0, p1);
  if (sq.size() != 2) return false;
  int c = std::toupper(sq[0]) - 'A';
  int r = sq[1] - '1';
  if (r < 0 || r >= 9 || c < 0 || c >= 9) return false;
  int rf = std::atoi(spec.substr(p1 + 1, p2 - p1 - 1).c_str());
  int yf = std::atoi(spec.substr(p2 + 1).c_str());
  if (rf < 1 || rf > 9 || yf < 1 || yf > 9) return false;
  if (BOARD_DATA[r][c] != rf * yf) return false;
  outCi = r * 9 + c;
  outRf = rf;
  outYf = yf;
  return true;
}

// ---- Search-state persistence: TT saved to disk so Ctrl+C / crashes never lose in-progress proof work ----
struct TTFileHeader {
  char magic[8];
  uint64_t entries;
  uint64_t nodes;
  double elapsed;
  int32_t yf, yci, maxTurn;
  uint16_t hint, pad;
  char opening[24];
};
std::atomic<bool> g_phase2Active{false};
std::atomic<int> g_curYf{0}, g_curYci{0};
std::atomic<uint16_t> g_curHint{0};
std::mutex g_ttSaveMtx;
double g_autosaveSec = 600.0;

bool saveTTState(const std::string& path, const TranspositionTable& tt, const std::string& opening, int maxTurn, double elapsed) {
  if (!g_phase2Active.load()) return false;
  std::lock_guard<std::mutex> lk(g_ttSaveMtx);
  std::string tmp = path + ".tmp";
  FILE* f = std::fopen(tmp.c_str(), "wb");
  if (!f) return false;
  TTFileHeader h{};
  std::memcpy(h.magic, "LRPTT002", 8);
  h.entries = tt.table.size();
  h.nodes = g_totalNodes.load();
  h.elapsed = elapsed;
  h.yf = g_curYf.load(); h.yci = g_curYci.load(); h.maxTurn = maxTurn;
  h.hint = g_curHint.load();
  std::snprintf(h.opening, sizeof(h.opening), "%s", opening.c_str());
  bool ok = std::fwrite(&h, sizeof(h), 1, f) == 1;
  const size_t CH = 1u << 20;
  std::vector<uint64_t> buf(CH * 2);
  for (size_t i = 0; ok && i < tt.table.size(); i += CH) {
    size_t n = std::min(CH, tt.table.size() - i);
    for (size_t j = 0; j < n; ++j) {
      buf[2 * j] = tt.table[i + j].key.load(std::memory_order_relaxed);
      buf[2 * j + 1] = tt.table[i + j].data.load(std::memory_order_relaxed);
    }
    ok = std::fwrite(buf.data(), 16, n, f) == n;
  }
  ok = (std::fclose(f) == 0) && ok;
  if (!ok) { std::remove(tmp.c_str()); return false; }
  std::remove(path.c_str());
  return std::rename(tmp.c_str(), path.c_str()) == 0;
}

bool loadTTState(const std::string& path, TranspositionTable& tt, const std::string& opening, int maxTurn, TTFileHeader& hOut) {
  FILE* f = std::fopen(path.c_str(), "rb");
  if (!f) return false;
  TTFileHeader h{};
  if (std::fread(&h, sizeof(h), 1, f) != 1 || std::memcmp(h.magic, "LRPTT002", 8) != 0 ||
      opening != h.opening || h.maxTurn != maxTurn || h.entries == 0 || (h.entries & (h.entries - 1)) != 0) {
    std::fclose(f); return false;
  }
  tt.table = std::vector<TTEntry>(h.entries);
  tt.mask = h.entries - 1;
  uint64_t filled = 0;
  const size_t CH = 1u << 20;
  std::vector<uint64_t> buf(CH * 2);
  for (size_t i = 0; i < h.entries; i += CH) {
    size_t n = std::min<size_t>(CH, h.entries - i);
    if (std::fread(buf.data(), 16, n, f) != n) { std::fclose(f); return false; }
    for (size_t j = 0; j < n; ++j) {
      tt.table[i + j].key.store(buf[2 * j], std::memory_order_relaxed);
      tt.table[i + j].data.store(buf[2 * j + 1], std::memory_order_relaxed);
      if (buf[2 * j] | buf[2 * j + 1]) ++filled;
    }
  }
  std::fclose(f);
  tt.filled.store(filled);
  hOut = h;
  return true;
}

// Simple line-based checkpoint (key=value per solved branch) + JSON summary export
struct SolvedReply {
  int f = 0, ci = 0;
  int result = 0; // +1 Red wins, 0 Draw, -1 Yellow wins
  uint16_t redReply = 0;
  std::string pv;
  double sec = 0.0;
};

void saveSolveCheckpoint(const std::string& path, const std::string& openSpec, const std::vector<SolvedReply>& done) {
  std::string tmp = path + ".tmp";
  std::ofstream out(tmp);
  out << "{\n  \"opening\": \"" << openSpec << "\",\n  \"solved\": [\n";
  for (size_t i = 0; i < done.size(); ++i) {
    const auto& x = done[i];
    std::string verdict = (x.result > 0) ? "RED_WIN" : (x.result < 0 ? "YELLOW_WIN" : "DRAW");
    int rf = x.redReply / 81, rci = x.redReply % 81;
    out << "    {\"yFac\": " << x.f << ", \"yCell\": \"" << fmtCell(x.ci) << "\", \"yVal\": " << CELL_VAL[x.ci]
        << ", \"verdict\": \"" << verdict << "\", \"redBest\": \"f" << rf << "@" << fmtCell(rci)
        << "\", \"pv\": \"" << x.pv << "\", \"sec\": " << std::fixed << std::setprecision(1) << x.sec << "}"
        << (i + 1 < done.size() ? "," : "") << "\n";
  }
  out << "  ]\n}\n";
  out.close();
  std::remove(path.c_str());
  std::rename(tmp.c_str(), path.c_str());
}

void loadSolveCheckpoint(const std::string& path, std::vector<SolvedReply>& done) {
  std::ifstream in(path);
  if (!in) return;
  std::string line;
  while (std::getline(in, line)) {
    auto pF = line.find("\"yFac\": ");
    auto pC = line.find("\"yCell\": \"");
    auto pV = line.find("\"verdict\": \"");
    auto pB = line.find("\"redBest\": \"f");
    auto pP = line.find("\"pv\": \"");
    if (pF == std::string::npos || pC == std::string::npos || pV == std::string::npos) continue;
    SolvedReply sr;
    sr.f = std::atoi(line.c_str() + pF + 8);
    std::string sq = line.substr(pC + 10, 2);
    sr.ci = (sq[1] - '1') * 9 + (sq[0] - 'A');
    std::string v = line.substr(pV + 12, 7);
    sr.result = (v.rfind("RED_WIN", 0) == 0) ? 1 : (v.rfind("YELLOW_", 0) == 0 ? -1 : 0);
    if (pB != std::string::npos) {
      int rf = line[pB + 13] - '0';
      std::string rsq = line.substr(pB + 15, 2);
      int rci = (rsq[1] - '1') * 9 + (rsq[0] - 'A');
      sr.redReply = static_cast<uint16_t>(rf * 81 + rci);
    }
    if (pP != std::string::npos) {
      auto endP = line.find('"', pP + 7);
      if (endP != std::string::npos) sr.pv = line.substr(pP + 7, endP - (pP + 7));
    }
    done.push_back(sr);
  }
}

void enableAnsiConsole() {
#ifdef _WIN32
  HANDLE hErr = GetStdHandle(STD_ERROR_HANDLE);
  if (hErr != INVALID_HANDLE_VALUE) {
    DWORD mode = 0;
    if (GetConsoleMode(hErr, &mode)) SetConsoleMode(hErr, mode | ENABLE_VIRTUAL_TERMINAL_PROCESSING);
  }
#endif
}

} // namespace lrp

int main(int argc, char** argv) {
  using namespace lrp;
  enableAnsiConsole();
  initTables();
  std::signal(SIGINT, handleSigInt);

  std::string mode = "bench";
  std::string openingSpec = "D5:4:1";
  int threads = std::max(1, std::min(12, static_cast<int>(std::thread::hardware_concurrency()) - 4));
  if (threads < 1) threads = 4;
  size_t ttMB = 2048;
  int bookDepth = 12;
  int maxTurn = 24;
  std::string outPath = "";

  for (int i = 1; i < argc; ++i) {
    std::string a = argv[i];
    if (a == "--mode" && i + 1 < argc) mode = argv[++i];
    else if (a == "--opening" && i + 1 < argc) openingSpec = argv[++i];
    else if (a == "--threads" && i + 1 < argc) threads = std::max(1, std::atoi(argv[++i]));
    else if (a == "--autosave-sec" && i + 1 < argc) g_autosaveSec = std::max(1, std::atoi(argv[++i]));
    else if (a == "--tt-mb" && i + 1 < argc) ttMB = std::max(64, std::atoi(argv[++i]));
    else if (a == "--depth" && i + 1 < argc) bookDepth = std::max(4, std::atoi(argv[++i]));
    else if (a == "--max-turn" && i + 1 < argc) maxTurn = std::max(20, std::atoi(argv[++i]));
    else if (a == "--out" && i + 1 < argc) outPath = argv[++i];
  }

  int openCi = 0, openRf = 4, openYf = 1;
  if (!parseOpening(openingSpec, openCi, openRf, openYf)) {
    std::cerr << "Invalid --opening format (expected e.g. D5:4:1)\n";
    return 1;
  }

  std::cout << "=== LRPenguin C++20 Bitboard Solver ===\n";
  std::cout << "Mode: " << mode << " | Threads: " << threads << " | TT: " << ttMB << " MB | MaxTurn: " << maxTurn << "\n";

  TranspositionTable tt;
  tt.resizeMB(ttMB);

  if (mode == "bench") {
    Board b;
    b.place(openCi, RED);
    std::cout << "Benchmarking opening " << openingSpec << " (" << openRf << "x" << openYf << "=" << CELL_VAL[openCi] << " @ " << fmtCell(openCi) << ")...\n";
    uint64_t prevNodes = 0;
    double prevSec = 0;
    double lastBranch = 4.0;
    double lastNps = 30e6;
    for (int d : {8, 10, 12, 13}) {
      tt.clear();
      g_totalNodes.store(0);
      auto t0 = Clock::now();
      auto r = searchRootSMP(b, YELLOW, openYf, openRf, 2, false, d, maxTurn, false, threads, tt, 1, nullptr);
      double sec = std::chrono::duration<double>(Clock::now() - t0).count();
      uint64_t nodes = g_totalNodes.load();
      double nps = nodes / std::max(1e-6, sec);
      lastNps = nps;
      int bf = r.bestMove / 81, bci = r.bestMove % 81;
      std::cout << "  D" << std::setw(2) << d
                << " | best=f" << bf << "@" << fmtCell(bci) << "(" << CELL_VAL[bci] << ")"
                << " | score(Y)=" << std::setw(6) << r.score
                << " | nodes=" << std::setw(8) << fmtNodes(nodes)
                << " | " << std::fixed << std::setprecision(2) << sec << "s"
                << " | " << fmtNodes(static_cast<uint64_t>(nps)) << "/s\n";
      if (prevNodes > 0 && prevSec > 0) {
        int stepD = (d == 13) ? 1 : 2;
        lastBranch = std::pow(double(nodes) / double(prevNodes), 1.0 / stepD);
      }
      prevNodes = nodes;
      prevSec = sec;
      if (sec > 25.0) break;
    }
    // Estimate exact 20-ply Win/Loss solve (win/loss zero-window is ~2-3x faster per ply than full heuristic)
    double wlBranch = std::max(2.6, lastBranch * 0.85);
    double estNodes = double(prevNodes) * std::pow(wlBranch, 19 - 13);
    double estHours = (estNodes / std::max(1e6, lastNps)) / 3600.0;
    std::cout << "\nMeasured b_eff ~= " << std::fixed << std::setprecision(2) << lastBranch
              << " (Win/Loss est ~= " << wlBranch << ") at " << fmtNodes(static_cast<uint64_t>(lastNps)) << "/s\n";
    std::cout << "Estimated time to weakly solve " << openingSpec << " to Turn 20: ~"
              << std::setprecision(1) << estHours << " hours\n";
    return 0;
  }

  if (mode == "solve") {
    if (outPath.empty()) outPath = "solver_checkpoint_" + fmtCell(openCi) + "_" + std::to_string(openRf) + "x" + std::to_string(openYf) + ".json";
    Board base;
    base.place(openCi, RED);

    uint16_t yMoves[MAX_MOVES];
    int yCount = base.generateMoves(openYf, openRf, yMoves);

    std::vector<SolvedReply> solved;
    loadSolveCheckpoint(outPath, solved);
    auto isAlreadySolved = [&](int f, int ci) {
      for (const auto& s : solved) if (s.f == f && s.ci == ci) return true;
      return false;
    };

    // Order Turn-2 replies (put hardest/center ones or easiest first; we sort by quick D6 heuristic so easiest finish fast and give live ETA)
    std::vector<std::pair<int, uint16_t>> ordered;
    for (int i = 0; i < yCount; ++i) {
      int ci = yMoves[i] % 81;
      ordered.push_back({CELL_STATIC[ci], yMoves[i]});
    }
    std::sort(ordered.begin(), ordered.end()); // outer replies first -> fast early progress

    std::string ttPath = outPath + ".tt";
    TTFileHeader resumeH{};
    bool hasResume = false;
    double resumeElapsed = 0;
    if (loadTTState(ttPath, tt, openingSpec, maxTurn, resumeH)) {
      hasResume = true;
      resumeElapsed = resumeH.elapsed;
      g_totalNodes.store(resumeH.nodes);
      std::cout << "Loaded saved search state " << ttPath << " (" << fmtNodes(resumeH.nodes) << " nodes, TT "
                << std::fixed << std::setprecision(0) << tt.fillPct() << "% full)\n";
    }

    ProgressState ps;
    ps.startTime = Clock::now() - std::chrono::duration_cast<Clock::duration>(std::chrono::duration<double>(resumeElapsed));
    ps.modeName = "solve";
    ps.totalItems = yCount;
    ps.doneItems = static_cast<int>(solved.size());
    ps.targetDepth = maxTurn - 2;
    for (const auto& s : solved) {
      if (s.result > 0) ps.redWins++;
      else if (s.result < 0) ps.yelWins++;
      else ps.draws++;
    }

    std::cout << "Solving " << openingSpec << " (" << yCount << " Turn-2 Yellow replies, "
              << solved.size() << " already in checkpoint: " << outPath << ")\n";
    std::cout << "Press Ctrl+C anytime to pause cleanly (finished replies AND the in-progress search are saved; auto-save every 10 min).\n\n";

    std::atomic<bool> uiStop{false};
    std::thread uiThread([&]() {
      uint64_t ln = g_totalNodes.load();
      auto lt = Clock::now();
      auto lastSave = Clock::now();
      while (!uiStop.load(std::memory_order_relaxed)) {
        renderProgressBar(ps, tt, ln, lt);
        if (std::chrono::duration<double>(Clock::now() - lastSave).count() > g_autosaveSec && !g_stopRequested.load()) {
          double el = std::chrono::duration<double>(Clock::now() - ps.startTime).count();
          saveTTState(ttPath, tt, openingSpec, maxTurn, el);
          lastSave = Clock::now();
        }
        std::this_thread::sleep_for(std::chrono::milliseconds(250));
      }
    });

    uint8_t gen = 1;
    for (const auto& item : ordered) {
      if (g_stopRequested.load(std::memory_order_relaxed)) break;
      uint16_t ymv = item.second;
      int yf = ymv / 81, yci = ymv % 81;
      if (isAlreadySolved(yf, yci)) continue;

      {
        std::lock_guard<std::mutex> lk(ps.mtx);
        ps.activeLabel = std::to_string(openRf) + "x" + std::to_string(yf) + "=" + std::to_string(CELL_VAL[yci]) + "@" + fmtCell(yci);
        ps.curDepth = 0;
        ps.curMoveIdx = 0;
      }

      Board b = base;
      b.place(yci, YELLOW);

      auto t0 = Clock::now();
      uint16_t hintMv = 0;
      if (hasResume && resumeH.yf == yf && resumeH.yci == yci) {
        hintMv = resumeH.hint;
        hasResume = false;
        std::fprintf(stderr, "\r\033[KResuming %s from saved search state.\n", ps.activeLabel.c_str());
      } else {
        // Step 1: fast heuristic warmup (D8) to find strongest candidate Red move
        auto warm = searchRootSMP(b, RED, openRf, yf, 3, false, 8, maxTurn, false, threads, tt, gen++, &ps);
        if (g_stopRequested.load(std::memory_order_relaxed)) break;
        hintMv = warm.bestMove;
        tt.clear(); // clear heuristic scores before exact [-1,+1] Win/Loss TT!
      }
      g_curYf.store(yf); g_curYci.store(yci); g_curHint.store(hintMv);
      g_phase2Active.store(true);

      // Step 2: exact Win/Loss proof search to maxTurn
      auto r = searchRootSMP(b, RED, openRf, yf, 3, false, maxTurn - 2, maxTurn, true, threads, tt, gen++, &ps, hintMv);
      if (g_stopRequested.load(std::memory_order_relaxed)) {
        double el = std::chrono::duration<double>(Clock::now() - ps.startTime).count();
        std::fprintf(stderr, "\r\033[KSaving search state (TT) so you can resume exactly here... ");
        bool ok = saveTTState(ttPath, tt, openingSpec, maxTurn, el);
        std::fprintf(stderr, "%s\n", ok ? "done." : "FAILED (disk full?).");
        g_phase2Active.store(false);
        break;
      }
      g_phase2Active.store(false);
      std::remove(ttPath.c_str());

      double sec = std::chrono::duration<double>(Clock::now() - t0).count();
      SolvedReply sr;
      sr.f = yf;
      sr.ci = yci;
      sr.result = r.score;
      sr.redReply = r.bestMove;
      sr.pv = pvToString(r.pv);
      sr.sec = sec;
      solved.push_back(sr);
      saveSolveCheckpoint(outPath, openingSpec, solved);

      {
        std::lock_guard<std::mutex> lk(ps.mtx);
        ps.doneItems = static_cast<int>(solved.size());
        if (sr.result > 0) ps.redWins++;
        else if (sr.result < 0) ps.yelWins++;
        else ps.draws++;
      }

      int rf = r.bestMove / 81, rci = r.bestMove % 81;
      std::string vStr = (sr.result > 0) ? "RED WIN" : (sr.result < 0 ? "YELLOW WIN" : "DRAW");
      std::fprintf(stderr, "\r\033[K  [%2d/%2d] vs %dx%d=%d@%s -> %-10s | Red best: f%d@%s (%.1fs) | Tally R:%d D:%d Y:%d\n",
        (int)solved.size(), yCount, openRf, yf, CELL_VAL[yci], fmtCell(yci).c_str(),
        vStr.c_str(), rf, fmtCell(rci).c_str(), sec, ps.redWins, ps.draws, ps.yelWins);
    }

    uiStop.store(true);
    uiThread.join();
    std::fprintf(stderr, "\r\033[K");
    std::cout << "\nSaved " << solved.size() << "/" << yCount << " solved replies to " << outPath << "\n";
    if ((int)solved.size() == yCount) {
      std::cout << "FINAL VERDICT for " << openingSpec << ": "
                << (ps.yelWins == 0 && ps.draws == 0 ? "FORCED RED WIN!" :
                    (ps.yelWins == 0 ? "RED WINS OR DRAWS (UNBEATABLE)" : "YELLOW HAS A REFUTATION"))
                << " (R:" << ps.redWins << " D:" << ps.draws << " Y:" << ps.yelWins << ")\n";
    }
    return 0;
  }

  if (mode == "book") {
    if (outPath.empty()) outPath = "book_D" + std::to_string(bookDepth) + ".json";
    struct OpenItem { int ci, rf, yf; };
    std::vector<OpenItem> allOpens;
    for (int ci = 0; ci < 81; ++ci) {
      int v = CELL_VAL[ci];
      for (int rf = 1; rf <= 9; ++rf) {
        if (v % rf == 0) {
          int yf = v / rf;
          if (yf >= 1 && yf <= 9) allOpens.push_back({ci, rf, yf});
        }
      }
    }
    ProgressState ps;
    ps.modeName = "book";
    ps.totalItems = static_cast<int>(allOpens.size());
    ps.targetDepth = bookDepth;

    std::cout << "Building D" << bookDepth << " counter-opening book for all " << allOpens.size() << " Turn-1 openings -> " << outPath << "\n";
    std::atomic<bool> uiStop{false};
    std::thread uiThread([&]() {
      uint64_t ln = 0;
      auto lt = Clock::now();
      while (!uiStop.load(std::memory_order_relaxed)) {
        renderProgressBar(ps, tt, ln, lt);
        std::this_thread::sleep_for(std::chrono::milliseconds(250));
      }
    });

    std::ofstream out(outPath);
    out << "{\n  \"depth\": " << bookDepth << ",\n  \"openings\": [\n";
    for (size_t i = 0; i < allOpens.size(); ++i) {
      if (g_stopRequested.load(std::memory_order_relaxed)) break;
      const auto& o = allOpens[i];
      {
        std::lock_guard<std::mutex> lk(ps.mtx);
        ps.activeLabel = std::to_string(o.rf) + "x" + std::to_string(o.yf) + "@" + fmtCell(o.ci);
        ps.curDepth = 0;
        ps.curMoveIdx = 0;
      }
      Board b;
      b.place(o.ci, RED);
      tt.clear();
      auto r = searchRootSMP(b, YELLOW, o.yf, o.rf, 2, false, bookDepth, maxTurn, false, threads, tt, 1, &ps);
      if (g_stopRequested.load(std::memory_order_relaxed)) break;
      int bf = r.bestMove / 81, bci = r.bestMove % 81;
      out << "    {\"open\": \"" << fmtCell(o.ci) << ":" << o.rf << ":" << o.yf
          << "\", \"yBest\": \"f" << bf << "@" << fmtCell(bci)
          << "\", \"scoreY\": " << r.score << ", \"pv\": \"" << pvToString(r.pv) << "\"}"
          << (i + 1 < allOpens.size() ? "," : "") << "\n";
      out.flush();
      std::lock_guard<std::mutex> lk(ps.mtx);
      ps.doneItems = static_cast<int>(i + 1);
    }
    out << "  ]\n}\n";
    uiStop.store(true);
    uiThread.join();
    std::fprintf(stderr, "\r\033[K");
    std::cout << "\nBook saved to " << outPath << " (" << ps.doneItems << "/" << allOpens.size() << " openings).\n";
    return 0;
  }

  std::cerr << "Unknown --mode: " << mode << " (use bench, solve, or book)\n";
  return 1;
}
