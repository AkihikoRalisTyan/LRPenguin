/**
 * Rumah Perkalian — Apex AI Engine
 * Pure zero-dependency TypedArray Negamax + Alpha-Beta + PVS + Transposition Table
 * + Incremental 3/4-in-a-row tracking + Factor-Reachability Threat Evaluation
 * + Exact Turn-20 / Inventory Tiebreak Horizon Solver.
 *
 * Works seamlessly in Browser (<script>), Blob Web Worker, and Node.js (require).
 */
(function (root, factory) {
  const api = factory();
  api._factorySource = factory.toString();
  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  } else {
    root.LRPEngine = api;
  }
})(typeof self !== 'undefined' ? self : this, function LRPEngineFactory() {
  'use strict';

  const EMPTY = 0;
  const RED = 1;
  const YELLOW = 2;

  const BOARD_DATA = [
    [64, 24,  5, 16, 45, 18, 72, 36,  8],
    [ 4,  9, 18, 56, 20, 49,  2, 21, 54],
    [63, 30,  3, 28,  6, 24, 15, 30, 24],
    [15,  8, 42,  8, 54, 21,  9,  7, 16],
    [12, 18, 24,  4,  1, 35,  5, 12, 81],
    [35,  3, 10, 25, 14, 63, 42,  9, 45],
    [16, 40,  6,  2, 27, 12, 72, 28,  4],
    [ 7, 32, 48,  6, 40, 36, 18, 48, 56],
    [10,  8, 27, 14, 28,  6, 32, 54, 12]
  ];

  const DIRECTIONS = [
    [0, 1],
    [1, 0],
    [1, 1],
    [1, -1]
  ];

  // Flat cell values (0..80)
  const CELL_VAL = new Int8Array(81);
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      CELL_VAL[r * 9 + c] = BOARD_DATA[r][c];
    }
  }

  // Product -> flat cell indices
  const PRODUCT_CELLS_FLAT = new Array(82);
  const PRODUCT_CELLS_RC = {};
  for (let p = 0; p <= 81; p++) PRODUCT_CELLS_FLAT[p] = [];
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      const v = BOARD_DATA[r][c];
      PRODUCT_CELLS_FLAT[v].push(r * 9 + c);
      if (!PRODUCT_CELLS_RC[v]) PRODUCT_CELLS_RC[v] = [];
      PRODUCT_CELLS_RC[v].push({ r, c });
    }
  }
  const PRODUCT_CELLS_TYPED = PRODUCT_CELLS_FLAT.map(arr => Int8Array.from(arr));

  // Product -> bitmask of valid 1..9 factors & count of ordered pairs
  const VAL_FACTOR_MASK = new Int16Array(82);
  const VAL_FACTOR_COUNT = new Int8Array(82);
  const VAL_PAIR_COUNT = new Int8Array(82);
  const PRODUCT_FACTORS = {};
  for (let v = 1; v <= 81; v++) {
    let mask = 0;
    let fCount = 0;
    let pCount = 0;
    const flist = [];
    for (let f = 1; f <= 9; f++) {
      if (v % f === 0) {
        const q = v / f;
        if (q >= 1 && q <= 9) {
          mask |= (1 << f);
          fCount++;
          pCount++;
          flist.push(f);
        }
      }
    }
    VAL_FACTOR_MASK[v] = mask;
    VAL_FACTOR_COUNT[v] = fCount;
    VAL_PAIR_COUNT[v] = pCount;
    PRODUCT_FACTORS[v] = flist;
  }

  // Precompute all 180 4-in-a-row lines & 224 3-in-a-row segments
  const ALL_4_LINES = []; // array of [{r,c}, ...] for external UI use
  const LINE4_CELLS = []; // flat [c0, c1, c2, c3]
  const CELL_4LINES_TMP = Array.from({ length: 81 }, () => []);

  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      for (let d = 0; d < 4; d++) {
        const dr = DIRECTIONS[d][0];
        const dc = DIRECTIONS[d][1];
        const er = r + 3 * dr;
        const ec = c + 3 * dc;
        if (er >= 0 && er < 9 && ec >= 0 && ec < 9) {
          const idx = ALL_4_LINES.length;
          const pts = [];
          const flat = new Int8Array(4);
          for (let s = 0; s < 4; s++) {
            const cr = r + s * dr;
            const cc = c + s * dc;
            const ci = cr * 9 + cc;
            pts.push({ r: cr, c: cc });
            flat[s] = ci;
            CELL_4LINES_TMP[ci].push(idx);
          }
          ALL_4_LINES.push(pts);
          LINE4_CELLS.push(flat);
        }
      }
    }
  }
  const NUM_4LINES = ALL_4_LINES.length; // 180
  const CELL_4LINES = CELL_4LINES_TMP.map(arr => Int16Array.from(arr));

  // Precompute all 224 exact 3-in-a-row segments (for O(1) incremental 3-in-a-row counting)
  const LINE3_CELLS = [];
  const CELL_3LINES_TMP = Array.from({ length: 81 }, () => []);
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      for (let d = 0; d < 4; d++) {
        const dr = DIRECTIONS[d][0];
        const dc = DIRECTIONS[d][1];
        const er = r + 2 * dr;
        const ec = c + 2 * dc;
        if (er >= 0 && er < 9 && ec >= 0 && ec < 9) {
          const idx = LINE3_CELLS.length;
          const flat = new Int8Array(3);
          for (let s = 0; s < 3; s++) {
            const ci = (r + s * dr) * 9 + (c + s * dc);
            flat[s] = ci;
            CELL_3LINES_TMP[ci].push(idx);
          }
          LINE3_CELLS.push(flat);
        }
      }
    }
  }
  const NUM_3LINES = LINE3_CELLS.length; // 224
  const CELL_3LINES = CELL_3LINES_TMP.map(arr => Int16Array.from(arr));

  // Cell static weights: geometric density + factor heatmap + center proximity
  const CELL_HEAT = new Int8Array(81);
  const CELL_DENSITY = new Int8Array(81);
  const CELL_STATIC = new Int16Array(81);
  for (let i = 0; i < 81; i++) {
    const r = (i / 9) | 0;
    const c = i % 9;
    const v = CELL_VAL[i];
    CELL_HEAT[i] = VAL_PAIR_COUNT[v];
    CELL_DENSITY[i] = CELL_4LINES[i].length;
    const centerDist = Math.abs(r - 4) + Math.abs(c - 4);
    CELL_STATIC[i] = CELL_DENSITY[i] * 18 + CELL_HEAT[i] * 22 + (8 - centerDist) * 10;
  }

  // Precompute 1-to-9 popcount for 10-bit masks (0..1023)
  const POPCOUNT10 = new Int8Array(1024);
  for (let m = 0; m < 1024; m++) {
    let x = m, c = 0;
    while (x) { x &= (x - 1); c++; }
    POPCOUNT10[m] = c;
  }

  // Deterministic PRNG (xorshift32) for Zobrist hashing
  function makeRng(seed) {
    let s = seed | 0;
    return function () {
      s ^= s << 13;
      s ^= s >>> 17;
      s ^= s << 5;
      return s | 0;
    };
  }
  const rng = makeRng(0x5A17C3D9);

  // Zobrist tables (two 32-bit halves per key -> 64-bit collision resistance)
  // Pieces: cell (0..80) * 2 (RED=0, YELLOW=1)
  const Z_CELL_HI = new Int32Array(162);
  const Z_CELL_LO = new Int32Array(162);
  for (let i = 0; i < 162; i++) {
    Z_CELL_HI[i] = rng();
    Z_CELL_LO[i] = rng();
  }
  // Current moving player's factor (1..9), opponent's factor (1..9), side to move (0..1), phase bucket (0..32)
  const Z_CFAC_HI = new Int32Array(10);
  const Z_CFAC_LO = new Int32Array(10);
  const Z_OFAC_HI = new Int32Array(10);
  const Z_OFAC_LO = new Int32Array(10);
  for (let i = 0; i < 10; i++) {
    Z_CFAC_HI[i] = rng();
    Z_CFAC_LO[i] = rng();
    Z_OFAC_HI[i] = rng();
    Z_OFAC_LO[i] = rng();
  }
  const Z_SIDE_HI = rng();
  const Z_SIDE_LO = rng();
  const Z_TURN_HI = new Int32Array(36);
  const Z_TURN_LO = new Int32Array(36);
  for (let i = 0; i < 36; i++) {
    Z_TURN_HI[i] = rng();
    Z_TURN_LO[i] = rng();
  }
  const Z_OT_HI = rng();
  const Z_OT_LO = rng();

  // Transposition Table (262,144 entries = 2^18, ~4.5MB flat TypedArrays)
  const TT_BITS = 18;
  const TT_SIZE = 1 << TT_BITS;
  const TT_MASK = TT_SIZE - 1;
  const TT_EXACT = 1;
  const TT_LOWER = 2;
  const TT_UPPER = 3;

  const ttKeyHi = new Int32Array(TT_SIZE);
  const ttKeyLo = new Int32Array(TT_SIZE);
  const ttScore = new Int32Array(TT_SIZE);
  const ttMove = new Uint16Array(TT_SIZE); // packed: factor * 81 + cell (0 = none)
  const ttDepth = new Int8Array(TT_SIZE);
  const ttFlag = new Int8Array(TT_SIZE);
  const ttGen = new Uint8Array(TT_SIZE);
  let searchGen = 1;

  // Killer moves (2 per ply up to 32 plies) and History heuristic (2 players * 81 cells)
  const MAX_PLY = 32;
  const killer1 = new Uint16Array(MAX_PLY);
  const killer2 = new Uint16Array(MAX_PLY);
  const historyRed = new Int32Array(81);
  const historyYel = new Int32Array(81);

  // Reusable per-ply move buffers (max legal moves at any turn is <= 28)
  const MAX_MOVES = 36;
  const plyMoves = Array.from({ length: MAX_PLY + 2 }, () => new Uint16Array(MAX_MOVES));
  const plyScores = Array.from({ length: MAX_PLY + 2 }, () => new Int32Array(MAX_MOVES));

  // Reusable scratch arrays for evaluation (zero allocation during search!)
  const scratchMyWinFlags = new Uint8Array(81);
  const scratchOppWinFlags = new Uint8Array(81);
  const scratchMyGapList = new Int8Array(81);
  const scratchOppGapList = new Int8Array(81);

  const WIN_SCORE = 1000000;
  const TIEBREAK_WIN = 850000;
  const INF = 20000000;

  class EngineBoard {
    constructor() {
      this.grid = new Int8Array(81);
      this.red4 = new Int8Array(NUM_4LINES);
      this.yel4 = new Int8Array(NUM_4LINES);
      this.red3 = new Int8Array(NUM_3LINES);
      this.yel3 = new Int8Array(NUM_3LINES);
      this.red3Runs = 0; // exact count of 3-in-a-row runs
      this.yel3Runs = 0;
      this.redThreatLines = 0; // count of 4-lines with 3 RED + 0 YELLOW
      this.yelThreatLines = 0; // count of 4-lines with 3 YELLOW + 0 RED
      this.redStatic = 0;
      this.yelStatic = 0;
      this.redMarksPlaced = 0;
      this.yelMarksPlaced = 0;
      this.hashHi = 0;
      this.hashLo = 0;
    }

    reset() {
      this.grid.fill(0);
      this.red4.fill(0);
      this.yel4.fill(0);
      this.red3.fill(0);
      this.yel3.fill(0);
      this.red3Runs = 0;
      this.yel3Runs = 0;
      this.redThreatLines = 0;
      this.yelThreatLines = 0;
      this.redStatic = 0;
      this.yelStatic = 0;
      this.redMarksPlaced = 0;
      this.yelMarksPlaced = 0;
      this.hashHi = 0;
      this.hashLo = 0;
    }

    loadFromMatrix(gridMatrix) {
      this.reset();
      for (let r = 0; r < 9; r++) {
        for (let c = 0; c < 9; c++) {
          const p = gridMatrix[r][c];
          if (p === RED || p === YELLOW) {
            this.place(r * 9 + c, p);
          }
        }
      }
    }

    // Place marker at flat cell index (0..80). Returns player if 4-in-a-row completed, else 0.
    place(ci, player) {
      this.grid[ci] = player;
      const lines4 = CELL_4LINES[ci];
      const lines3 = CELL_3LINES[ci];
      let won = 0;

      if (player === RED) {
        this.redMarksPlaced++;
        this.redStatic += CELL_STATIC[ci];
        this.hashHi ^= Z_CELL_HI[ci];
        this.hashLo ^= Z_CELL_LO[ci];
        for (let i = 0; i < lines4.length; i++) {
          const li = lines4[i];
          const prevR = this.red4[li];
          const curY = this.yel4[li];
          const nextR = prevR + 1;
          this.red4[li] = nextR;
          if (curY === 0) {
            if (nextR === 3) this.redThreatLines++;
            else if (nextR === 4) { this.redThreatLines--; won = RED; }
          } else if (prevR === 0 && curY === 3) {
            this.yelThreatLines--;
          }
        }
        for (let i = 0; i < lines3.length; i++) {
          if (++this.red3[lines3[i]] === 3) this.red3Runs++;
        }
      } else {
        this.yelMarksPlaced++;
        this.yelStatic += CELL_STATIC[ci];
        const zi = ci + 81;
        this.hashHi ^= Z_CELL_HI[zi];
        this.hashLo ^= Z_CELL_LO[zi];
        for (let i = 0; i < lines4.length; i++) {
          const li = lines4[i];
          const prevY = this.yel4[li];
          const curR = this.red4[li];
          const nextY = prevY + 1;
          this.yel4[li] = nextY;
          if (curR === 0) {
            if (nextY === 3) this.yelThreatLines++;
            else if (nextY === 4) { this.yelThreatLines--; won = YELLOW; }
          } else if (prevY === 0 && curR === 3) {
            this.redThreatLines--;
          }
        }
        for (let i = 0; i < lines3.length; i++) {
          if (++this.yel3[lines3[i]] === 3) this.yel3Runs++;
        }
      }
      return won;
    }

    unplace(ci, player) {
      this.grid[ci] = EMPTY;
      const lines4 = CELL_4LINES[ci];
      const lines3 = CELL_3LINES[ci];

      if (player === RED) {
        this.redMarksPlaced--;
        this.redStatic -= CELL_STATIC[ci];
        this.hashHi ^= Z_CELL_HI[ci];
        this.hashLo ^= Z_CELL_LO[ci];
        for (let i = 0; i < lines4.length; i++) {
          const li = lines4[i];
          const curR = this.red4[li];
          const curY = this.yel4[li];
          this.red4[li] = curR - 1;
          if (curY === 0) {
            if (curR === 3) this.redThreatLines--;
            else if (curR === 4) this.redThreatLines++;
          } else if (curR === 1 && curY === 3) {
            this.yelThreatLines++;
          }
        }
        for (let i = 0; i < lines3.length; i++) {
          if (this.red3[lines3[i]]-- === 3) this.red3Runs--;
        }
      } else {
        this.yelMarksPlaced--;
        this.yelStatic -= CELL_STATIC[ci];
        const zi = ci + 81;
        this.hashHi ^= Z_CELL_HI[zi];
        this.hashLo ^= Z_CELL_LO[zi];
        for (let i = 0; i < lines4.length; i++) {
          const li = lines4[i];
          const curY = this.yel4[li];
          const curR = this.red4[li];
          this.yel4[li] = curY - 1;
          if (curR === 0) {
            if (curY === 3) this.yelThreatLines--;
            else if (curY === 4) this.yelThreatLines++;
          } else if (curY === 1 && curR === 3) {
            this.redThreatLines++;
          }
        }
        for (let i = 0; i < lines3.length; i++) {
          if (this.yel3[lines3[i]]-- === 3) this.yel3Runs--;
        }
      }
    }

    // Ultra-fast O(1) check: does placing `player` on `ci` complete a 4-in-a-row?
    isWinningCell(ci, player) {
      const lines4 = CELL_4LINES[ci];
      const arr = player === RED ? this.red4 : this.yel4;
      for (let i = 0; i < lines4.length; i++) {
        if (arr[lines4[i]] === 3) return true;
      }
      return false;
    }

    // Ultra-fast check: does `player` (moving from `curFac` against `oppFac`) have an immediate 1-ply 4-in-a-row win?
    // Returns packed move (factor * 81 + ci) or 0.
    findImmediateWin(player, curFac, oppFac) {
      if ((player === RED ? this.redThreatLines : this.yelThreatLines) === 0) return 0;
      const grid = this.grid;
      const arr = player === RED ? this.red4 : this.yel4;
      for (let f = 1; f <= 9; f++) {
        if (f === curFac) continue;
        const cells = PRODUCT_CELLS_TYPED[f * oppFac];
        for (let i = 0; i < cells.length; i++) {
          const ci = cells[i];
          if (grid[ci] !== EMPTY) continue;
          const lines4 = CELL_4LINES[ci];
          for (let k = 0; k < lines4.length; k++) {
            if (arr[lines4[k]] === 3) return f * 81 + ci;
          }
        }
      }
      return 0;
    }

    // Count legal moves for (curFac, oppFac)
    countLegalMoves(curFac, oppFac) {
      const grid = this.grid;
      let cnt = 0;
      for (let f = 1; f <= 9; f++) {
        if (f === curFac) continue;
        const cells = PRODUCT_CELLS_TYPED[f * oppFac];
        for (let i = 0; i < cells.length; i++) {
          if (grid[cells[i]] === EMPTY) cnt++;
        }
      }
      return cnt;
    }

    // Generate legal moves into `outMoves` (packed: f * 81 + ci), returns count
    generateMoves(curFac, oppFac, outMoves) {
      const grid = this.grid;
      let count = 0;
      for (let f = 1; f <= 9; f++) {
        if (f === curFac) continue;
        const cells = PRODUCT_CELLS_TYPED[f * oppFac];
        const base = f * 81;
        for (let i = 0; i < cells.length; i++) {
          const ci = cells[i];
          if (grid[ci] === EMPTY) {
            outMoves[count++] = base + ci;
          }
        }
      }
      return count;
    }

    /**
     * Grandmaster Position Evaluation from perspective of `sideToMove`.
     * Evaluates:
     * 1. Reachable vs Dormant 3-in-a-row threats weighted by factor multiplicity
     * 2. Distinct winning cells & Factor-Omni Fork detection (multi-cell factor union)
     * 3. 2-in-a-row build potentials & open-2s
     * 4. Exact 3-in-a-row run lead (dynamically scaled as Turn 20 / inventory limit approaches!)
     * 5. Uncorrelated factor synergy (composite + prime hub coverage)
     * 6. Mobility & Zugzwang starvation
     * 7. Geometric density & heatmap control
     */
    evaluate(sideToMove, curFac, oppFac, turnCount, myMarksLeft, oppMarksLeft, isOvertime) {
      const isRed = (sideToMove === RED);
      const my4 = isRed ? this.red4 : this.yel4;
      const opp4 = isRed ? this.yel4 : this.red4;
      const my3 = isRed ? this.red3 : this.yel3;
      const opp3 = isRed ? this.yel3 : this.red3;
      const my3Runs = isRed ? this.red3Runs : this.yel3Runs;
      const opp3Runs = isRed ? this.yel3Runs : this.red3Runs;
      const grid = this.grid;

      let myThreatScore = 0;
      let oppThreatScore = 0;
      let my2Score = 0;
      let opp2Score = 0;

      let myGapCount = 0;
      let oppGapCount = 0;
      let myGapFactorUnion = 0;
      let oppGapFactorUnion = 0;
      let myReachableGaps = 0;
      let oppReachableGaps = 0;

      // Scan all 180 4-in-a-row lines
      for (let l = 0; l < NUM_4LINES; l++) {
        const mc = my4[l];
        const oc = opp4[l];
        if (oc === 0) {
          if (mc === 3) {
            // Find the single empty gap cell
            const lc = LINE4_CELLS[l];
            let gap = -1;
            if (grid[lc[0]] === EMPTY) gap = lc[0];
            else if (grid[lc[1]] === EMPTY) gap = lc[1];
            else if (grid[lc[2]] === EMPTY) gap = lc[2];
            else gap = lc[3];

            const v = CELL_VAL[gap];
            const fMask = VAL_FACTOR_MASK[v];
            const fCnt = VAL_FACTOR_COUNT[v];
            // Is gap immediately reachable by us? (Wait: if we already checked findImmediateWin,
            // sideToMove has no immediate win, so reachable means reachable via opp's next factors)
            myThreatScore += 420 + fCnt * 140;

            if (scratchMyWinFlags[gap] === 0) {
              scratchMyWinFlags[gap] = 1;
              scratchMyGapList[myGapCount++] = gap;
              myGapFactorUnion |= fMask;
              // How many opponent choices leave this gap live for us?
              if (fCnt >= 3) myReachableGaps++;
            } else {
              // Same gap completes TWO 4-in-a-rows (extra tactical value)
              myThreatScore += 180;
            }
          } else if (mc === 2) {
            const lc = LINE4_CELLS[l];
            // Check if open-2 ([., X, X, .]) vs split-2 vs edge-2
            const e0 = grid[lc[0]] === EMPTY;
            const e3 = grid[lc[3]] === EMPTY;
            if (e0 && e3) {
              my2Score += 115 + (CELL_HEAT[lc[0]] + CELL_HEAT[lc[3]]) * 14;
            } else {
              let hSum = 0;
              for (let s = 0; s < 4; s++) {
                if (grid[lc[s]] === EMPTY) hSum += CELL_HEAT[lc[s]];
              }
              my2Score += 58 + hSum * 10;
            }
          }
        } else if (mc === 0) {
          if (oc === 3) {
            const lc = LINE4_CELLS[l];
            let gap = -1;
            if (grid[lc[0]] === EMPTY) gap = lc[0];
            else if (grid[lc[1]] === EMPTY) gap = lc[1];
            else if (grid[lc[2]] === EMPTY) gap = lc[2];
            else gap = lc[3];

            const v = CELL_VAL[gap];
            const fMask = VAL_FACTOR_MASK[v];
            const fCnt = VAL_FACTOR_COUNT[v];

            // Is this gap reachable by opponent on their NEXT turn if we don't disconnect?
            // (Depends on our move, so weight strongly by factor multiplicity!)
            oppThreatScore += 520 + fCnt * 175;

            if (scratchOppWinFlags[gap] === 0) {
              scratchOppWinFlags[gap] = 1;
              scratchOppGapList[oppGapCount++] = gap;
              oppGapFactorUnion |= fMask;
              if (fCnt >= 3) oppReachableGaps++;
            } else {
              oppThreatScore += 220;
            }
          } else if (oc === 2) {
            const lc = LINE4_CELLS[l];
            const e0 = grid[lc[0]] === EMPTY;
            const e3 = grid[lc[3]] === EMPTY;
            if (e0 && e3) {
              opp2Score += 130 + (CELL_HEAT[lc[0]] + CELL_HEAT[lc[3]]) * 15;
            } else {
              let hSum = 0;
              for (let s = 0; s < 4; s++) {
                if (grid[lc[s]] === EMPTY) hSum += CELL_HEAT[lc[s]];
              }
              opp2Score += 66 + hSum * 11;
            }
          }
        }
      }

      // Fork / Double-Threat Omni-Coverage Bonuses
      let forkScore = 0;
      if (myGapCount >= 2) {
        const unionSize = POPCOUNT10[myGapFactorUnion];
        forkScore += (myGapCount - 1) * 1400 + unionSize * 220 + myReachableGaps * 300;
        if (unionSize >= 7) forkScore += 1600; // Near-unstoppable omni-fork!
      }
      if (oppGapCount >= 2) {
        const unionSize = POPCOUNT10[oppGapFactorUnion];
        forkScore -= (oppGapCount - 1) * 1800 + unionSize * 260 + oppReachableGaps * 360;
        if (unionSize >= 7) forkScore -= 2200;
      }

      // Clean scratch flags (O(gapCount))
      for (let i = 0; i < myGapCount; i++) scratchMyWinFlags[scratchMyGapList[i]] = 0;
      for (let i = 0; i < oppGapCount; i++) scratchOppWinFlags[scratchOppGapList[i]] = 0;

      // Dynamic Endgame / Tiebreaker Weighting (Exact 3-in-a-row runs + 2-of-3 build lines!)
      // Turn 20 regulatory cap triggers after Turn 20 Yellow if !isOvertime.
      // Inventory depletion triggers when total marks left runs low.
      const totalMarksLeft = myMarksLeft + oppMarksLeft;
      let tiebreakWeight = 160; // Always slightly good to hold 3-in-a-rows
      let near3Weight = 0;

      if (!isOvertime) {
        if (turnCount >= 18) {
          tiebreakWeight = 4500;
          near3Weight = 220;
        } else if (turnCount >= 15) {
          tiebreakWeight = 2200;
          near3Weight = 120;
        } else if (turnCount >= 12) {
          tiebreakWeight = 850;
          near3Weight = 55;
        } else if (turnCount >= 9) {
          tiebreakWeight = 360;
          near3Weight = 20;
        }
      } else {
        // Overtime: 4-in-a-row still wins immediately, but if marks run out -> 3-in-a-row tiebreak!
        if (totalMarksLeft <= 6) {
          tiebreakWeight = 3200;
          near3Weight = 150;
        } else if (totalMarksLeft <= 10) {
          tiebreakWeight = 1400;
          near3Weight = 70;
        } else {
          tiebreakWeight = 500;
        }
      }

      let run3Score = (my3Runs - opp3Runs) * tiebreakWeight;

      // When approaching tiebreak horizon, also reward unblocked 2-of-3 segments (can become a 3-in-a-row in 1 move!)
      if (near3Weight > 0) {
        let myNear3 = 0;
        let oppNear3 = 0;
        for (let l = 0; l < NUM_3LINES; l++) {
          if (my3[l] === 2 && opp3[l] === 0) myNear3++;
          else if (opp3[l] === 2 && my3[l] === 0) oppNear3++;
        }
        run3Score += (myNear3 - oppNear3) * near3Weight;
      }

      // Positional & Static Control (Geometric density + Heatmap + Center)
      const staticDiff = isRed ? (this.redStatic - this.yelStatic) : (this.yelStatic - this.redStatic);

      // Mobility / Zugzwang for side to move
      const myMobility = this.countLegalMoves(curFac, oppFac);
      let mobScore = 0;
      if (myMobility <= 1) mobScore = -1400;
      else if (myMobility <= 3) mobScore = -550;
      else if (myMobility <= 5) mobScore = -180;
      else mobScore = Math.min(myMobility, 14) * 18;

      // Tempo bonus for side to move
      const tempo = 45;

      return (
        (myThreatScore - oppThreatScore) +
        (my2Score - opp2Score) +
        forkScore +
        run3Score +
        Math.round(staticDiff * 0.75) +
        mobScore +
        tempo
      );
    }
  }

  // ── Core Negamax + PVS + TT + Iterative Deepening Search ──────────────────

  function createSearchContext() {
    return {
      nodes: 0,
      startTime: 0,
      deadline: 0,
      aborted: false,
      maxDepthReached: 0,
      ttHits: 0
    };
  }

  function computeFullHash(board, curFac, oppFac, sideToMove, turnCount, isOvertime) {
    let hi = board.hashHi ^ Z_CFAC_HI[curFac] ^ Z_OFAC_HI[oppFac];
    let lo = board.hashLo ^ Z_CFAC_LO[curFac] ^ Z_OFAC_LO[oppFac];
    if (sideToMove === YELLOW) {
      hi ^= Z_SIDE_HI;
      lo ^= Z_SIDE_LO;
    }
    if (isOvertime) {
      hi ^= Z_OT_HI;
      lo ^= Z_OT_LO;
    }
    // Include turnCount in hash when approaching Turn 20 or late game so Turn-20 tiebreak evaluations never alias
    const tBucket = (turnCount >= 12) ? Math.min(turnCount, 35) : 0;
    hi ^= Z_TURN_HI[tBucket];
    lo ^= Z_TURN_LO[tBucket];
    return { hi, lo };
  }

  // Order moves cleanly using TT move, tactical threat blocks, threat creation, killers, history, and static cell value
  function scoreMoves(board, moves, count, sideToMove, oppSide, curFac, oppFac, ply, ttBestMove, turnCount, isOvertime) {
    const scores = plyScores[ply];
    const my4 = sideToMove === RED ? board.red4 : board.yel4;
    const opp4 = sideToMove === RED ? board.yel4 : board.red4;
    const my3 = sideToMove === RED ? board.red3 : board.yel3;
    const opp3 = sideToMove === RED ? board.yel3 : board.red3;
    const hist = sideToMove === RED ? historyRed : historyYel;
    const k1 = killer1[ply];
    const k2 = killer2[ply];
    const lateTiebreak = (!isOvertime && turnCount >= 14);

    // Pre-check which factors allow opponent an immediate 4-in-a-row ONLY if opponent actually has a 3-in-a-row threat!
    let dangerFactorMask = 0;
    const oppHasThreat = (oppSide === RED ? board.redThreatLines : board.yelThreatLines) > 0;
    if (oppHasThreat) {
      const grid = board.grid;
      for (let f = 1; f <= 9; f++) {
        if (f === curFac) continue;
        for (let g = 1; g <= 9; g++) {
          if (g === oppFac) continue;
          const cells = PRODUCT_CELLS_TYPED[f * g];
          let dangerous = false;
          for (let i = 0; i < cells.length; i++) {
            const ci = cells[i];
            if (grid[ci] !== EMPTY) continue;
            const l4 = CELL_4LINES[ci];
            for (let k = 0; k < l4.length; k++) {
              if (opp4[l4[k]] === 3) {
                dangerous = true;
                break;
              }
            }
            if (dangerous) break;
          }
          if (dangerous) {
            dangerFactorMask |= (1 << f);
            break;
          }
        }
      }
    }

    for (let i = 0; i < count; i++) {
      const mv = moves[i];
      if (mv === ttBestMove) {
        scores[i] = 20000000;
        continue;
      }

      const f = (mv / 81) | 0;
      const ci = mv - f * 81;
      let sc = CELL_STATIC[ci];

      const lines4 = CELL_4LINES[ci];
      let blocksOpp3 = 0;
      let blocksOpp2 = 0;
      let makesMy3 = 0;
      let makesMy2 = 0;

      for (let k = 0; k < lines4.length; k++) {
        const li = lines4[k];
        const mc = my4[li];
        const oc = opp4[li];
        if (oc === 3 && mc === 0) blocksOpp3++;
        else if (oc === 2 && mc === 0) blocksOpp2++;
        if (mc === 2 && oc === 0) makesMy3++;
        else if (mc === 1 && oc === 0) makesMy2++;
      }

      if (blocksOpp3 > 0) sc += 400000 + blocksOpp3 * 80000;
      if (makesMy3 > 0) sc += 140000 + makesMy3 * 70000;
      if (blocksOpp2 > 0) sc += blocksOpp2 * 1800;
      if (makesMy2 > 0) sc += makesMy2 * 1400;

      // Late tiebreak: prioritize creating exact 3-in-a-rows and blocking opponent 2-of-3s
      if (lateTiebreak) {
        const lines3 = CELL_3LINES[ci];
        for (let k = 0; k < lines3.length; k++) {
          const li = lines3[k];
          if (my3[li] === 2) sc += 65000;
          if (opp3[li] === 2) sc += 50000;
        }
      }

      // If factor f hands opponent a 1-ply win AND our cell ci doesn't block all of them, demote in ordering
      if ((dangerFactorMask & (1 << f)) && blocksOpp3 === 0) {
        sc -= 350000;
      }

      if (mv === k1) sc += 95000;
      else if (mv === k2) sc += 85000;

      sc += (hist[ci] >> 4);
      scores[i] = sc;
    }
  }

  // Incremental selection sort helper: brings best remaining move to index `start`
  function pickBestMove(moves, scores, start, count) {
    let bestIdx = start;
    let bestVal = scores[start];
    for (let i = start + 1; i < count; i++) {
      if (scores[i] > bestVal) {
        bestVal = scores[i];
        bestIdx = i;
      }
    }
    if (bestIdx !== start) {
      const tmpM = moves[start]; moves[start] = moves[bestIdx]; moves[bestIdx] = tmpM;
      const tmpS = scores[start]; scores[start] = scores[bestIdx]; scores[bestIdx] = tmpS;
    }
  }

  function negamax(
    board,
    depth,
    alpha,
    beta,
    sideToMove,
    curFac,
    oppFac,
    turnCount,
    myMarksLeft,
    oppMarksLeft,
    isOvertime,
    ply,
    ctx
  ) {
    // Periodic time check
    if ((++ctx.nodes & 2047) === 0) {
      if (Date.now() >= ctx.deadline) {
        ctx.aborted = true;
        return 0;
      }
    }

    // Immediate 1-ply win check (eliminates 1-ply horizon blunders at ALL depths including depth 0!)
    const immediateWin = board.findImmediateWin(sideToMove, curFac, oppFac);
    if (immediateWin !== 0) {
      return WIN_SCORE - ply;
    }

    // Leaf evaluation
    if (depth <= 0 || ply >= MAX_PLY) {
      return board.evaluate(sideToMove, curFac, oppFac, turnCount, myMarksLeft, oppMarksLeft, isOvertime);
    }

    // Probe Transposition Table
    const h = computeFullHash(board, curFac, oppFac, sideToMove, turnCount, isOvertime);
    const ttIdx = h.lo & TT_MASK;
    let ttBestMove = 0;
    if (ttKeyHi[ttIdx] === h.hi && ttKeyLo[ttIdx] === h.lo && ttFlag[ttIdx] !== 0) {
      ttBestMove = ttMove[ttIdx];
      if (ttDepth[ttIdx] >= depth) {
        ctx.ttHits++;
        let val = ttScore[ttIdx];
        // Adjust mate distance scores relative to current ply
        if (val > WIN_SCORE - 1000) val -= ply;
        else if (val < -(WIN_SCORE - 1000)) val += ply;

        const flag = ttFlag[ttIdx];
        if (flag === TT_EXACT) return val;
        if (flag === TT_LOWER && val > alpha) alpha = val;
        else if (flag === TT_UPPER && val < beta) beta = val;
        if (alpha >= beta) return val;
      }
    }

    const moves = plyMoves[ply];
    const count = board.generateMoves(curFac, oppFac, moves);

    // No legal moves -> forced timeout (+2 warnings, -1 mark, pawn stays). Treat as severely bad.
    if (count === 0) {
      return -(TIEBREAK_WIN - 100000 - ply);
    }

    const oppSide = sideToMove === RED ? YELLOW : RED;
    scoreMoves(board, moves, count, sideToMove, oppSide, curFac, oppFac, ply, ttBestMove, turnCount, isOvertime);

    const origAlpha = alpha;
    let bestScore = -INF;
    let bestMove = moves[0];
    const scores = plyScores[ply];

    for (let i = 0; i < count; i++) {
      pickBestMove(moves, scores, i, count);
      const mv = moves[i];
      const f = (mv / 81) | 0;
      const ci = mv - f * 81;

      board.place(ci, sideToMove);

      const nextMyMarks = myMarksLeft - 1;
      let val;

      // Exact Terminal Rules Check:
      // 1. Inventory exhaustion (both players out of marks)
      if (nextMyMarks <= 0 && oppMarksLeft <= 0) {
        const my3R = sideToMove === RED ? board.red3Runs : board.yel3Runs;
        const opp3R = sideToMove === RED ? board.yel3Runs : board.red3Runs;
        if (my3R > opp3R) val = TIEBREAK_WIN - ply;
        else if (my3R < opp3R) val = -(TIEBREAK_WIN - ply);
        else val = 0;
      }
      // 2. Regulatory 10-Move Cap (End of Turn 20 when Yellow finishes moving, if not already overtime)
      else if (turnCount === 20 && sideToMove === YELLOW && !isOvertime) {
        const my3R = board.yel3Runs;
        const opp3R = board.red3Runs;
        if (my3R > opp3R) {
          val = TIEBREAK_WIN - ply;
        } else if (my3R < opp3R) {
          val = -(TIEBREAK_WIN - ply);
        } else {
          // Tied at Turn 20 -> transitions seamlessly into Sudden Death Overtime!
          val = -negamax(
            board, depth - 1, -beta, -alpha,
            oppSide, oppFac, f,
            turnCount + 1, oppMarksLeft, nextMyMarks,
            true, ply + 1, ctx
          );
        }
      } else {
        // Safe Late Move Reduction (LMR) ONLY for late quiet moves at depth >= 3
        let nextDepth = depth - 1;
        const isQuiet = (i >= 5 && scores[i] < 40000);
        const doLMR = (depth >= 3 && isQuiet);

        if (i === 0) {
          // Full window for PV move
          val = -negamax(
            board, nextDepth, -beta, -alpha,
            oppSide, oppFac, f,
            turnCount + 1, oppMarksLeft, nextMyMarks,
            isOvertime, ply + 1, ctx
          );
        } else {
          // Zero-window PVS (with optional 1-ply LMR on quiet late moves)
          const searchD = doLMR ? nextDepth - 1 : nextDepth;
          val = -negamax(
            board, searchD, -alpha - 1, -alpha,
            oppSide, oppFac, f,
            turnCount + 1, oppMarksLeft, nextMyMarks,
            isOvertime, ply + 1, ctx
          );
          // Re-search at full depth & full window if it beats alpha!
          if (!ctx.aborted && val > alpha && (val < beta || doLMR)) {
            val = -negamax(
              board, nextDepth, -beta, -alpha,
              oppSide, oppFac, f,
              turnCount + 1, oppMarksLeft, nextMyMarks,
              isOvertime, ply + 1, ctx
            );
          }
        }
      }

      board.unplace(ci, sideToMove);

      if (ctx.aborted) return 0;

      if (val > bestScore) {
        bestScore = val;
        bestMove = mv;
        if (val > alpha) {
          alpha = val;
          if (alpha >= beta) {
            // Update Killer & History heuristics on beta cutoff
            if (killer1[ply] !== mv) {
              killer2[ply] = killer1[ply];
              killer1[ply] = mv;
            }
            const hist = sideToMove === RED ? historyRed : historyYel;
            hist[ci] += depth * depth * 16;
            if (hist[ci] > 2000000) hist[ci] >>= 1;
            break;
          }
        }
      }
    }

    // Store in Transposition Table
    if (!ctx.aborted) {
      let storeVal = bestScore;
      if (storeVal > WIN_SCORE - 1000) storeVal += ply;
      else if (storeVal < -(WIN_SCORE - 1000)) storeVal -= ply;

      const flag = bestScore <= origAlpha ? TT_UPPER : (bestScore >= beta ? TT_LOWER : TT_EXACT);
      if (ttGen[ttIdx] !== searchGen || depth >= ttDepth[ttIdx] || flag === TT_EXACT) {
        ttKeyHi[ttIdx] = h.hi;
        ttKeyLo[ttIdx] = h.lo;
        ttScore[ttIdx] = storeVal;
        ttMove[ttIdx] = bestMove;
        ttDepth[ttIdx] = depth;
        ttFlag[ttIdx] = flag;
        ttGen[ttIdx] = searchGen;
      }
    }

    return bestScore;
  }

  /**
   * Find the strongest move for any standard turn (Turn 2+, or Turn 1 Yellow).
   * Uses Iterative Deepening with Aspiration Windows up to `timeLimitMs` / `maxDepth`.
   */
  function findBestMove(params) {
    const {
      grid,
      player,
      curFac,
      oppFac,
      turnCount = 2,
      redMarksLeft = 16,
      yellowMarksLeft = 16,
      isOvertime = false,
      timeLimitMs = 1500,
      maxDepth = 9,
      canStandingExploit = false
    } = params;

    const board = new EngineBoard();
    board.loadFromMatrix(grid);

    const myMarksLeft = player === RED ? redMarksLeft : yellowMarksLeft;
    const oppMarksLeft = player === RED ? yellowMarksLeft : redMarksLeft;
    const oppSide = player === RED ? YELLOW : RED;

    const rootMoves = new Uint16Array(MAX_MOVES);
    const count = board.generateMoves(curFac, oppFac, rootMoves);
    if (count === 0) return null;

    // Fast path 1: Immediate 1-ply 4-in-a-row win
    const instantWin = board.findImmediateWin(player, curFac, oppFac);
    if (instantWin !== 0) {
      const f = (instantWin / 81) | 0;
      const ci = instantWin - f * 81;
      return {
        factor: f,
        r: (ci / 9) | 0,
        c: ci % 9,
        cell: { r: (ci / 9) | 0, c: ci % 9 },
        product: f * oppFac,
        score: WIN_SCORE,
        depth: 1,
        nodes: 1
      };
    }

    // Fast path 2: Only 1 legal move
    if (count === 1 && !canStandingExploit) {
      const mv = rootMoves[0];
      const f = (mv / 81) | 0;
      const ci = mv - f * 81;
      return {
        factor: f,
        r: (ci / 9) | 0,
        c: ci % 9,
        cell: { r: (ci / 9) | 0, c: ci % 9 },
        product: f * oppFac,
        score: 0,
        depth: 1,
        nodes: 1
      };
    }

    // Advance TT generation & decay history
    searchGen = (searchGen + 1) & 255;
    if (searchGen === 0) searchGen = 1;
    killer1.fill(0);
    killer2.fill(0);
    for (let i = 0; i < 81; i++) {
      historyRed[i] >>= 2;
      historyYel[i] >>= 2;
    }

    const ctx = createSearchContext();
    ctx.startTime = Date.now();
    ctx.deadline = ctx.startTime + Math.max(40, timeLimitMs);

    let bestMove = rootMoves[0];
    let bestScore = -INF;
    let completedDepth = 0;

    // Root move scores persisted between iterations for superior PV ordering
    const rootOrder = new Int32Array(MAX_MOVES);
    scoreMoves(board, rootMoves, count, player, oppSide, curFac, oppFac, 0, 0, turnCount, isOvertime);
    for (let i = 0; i < count; i++) rootOrder[i] = plyScores[0][i];

    // Sort root moves initially
    for (let i = 0; i < count; i++) {
      pickBestMove(rootMoves, rootOrder, i, count);
    }

    // Iterative Deepening Loop (depth 1 .. maxDepth)
    for (let depth = 1; depth <= maxDepth; depth++) {
      let iterBestMove = rootMoves[0];
      let iterBestScore = -INF;

      // Aspiration window after depth 3
      let alpha = -INF;
      let beta = INF;
      let aspDelta = 450;
      if (depth >= 4 && Math.abs(bestScore) < TIEBREAK_WIN - 50000) {
        alpha = bestScore - aspDelta;
        beta = bestScore + aspDelta;
      }

      let failed = true;
      while (failed) {
        failed = false;
        let curAlpha = alpha;
        iterBestScore = -INF;

        for (let i = 0; i < count; i++) {
          const mv = rootMoves[i];
          const f = (mv / 81) | 0;
          const ci = mv - f * 81;

          board.place(ci, player);
          const nextMyMarks = myMarksLeft - 1;
          let val;

          if (nextMyMarks <= 0 && oppMarksLeft <= 0) {
            const my3R = player === RED ? board.red3Runs : board.yel3Runs;
            const opp3R = player === RED ? board.yel3Runs : board.red3Runs;
            val = my3R > opp3R ? TIEBREAK_WIN : (my3R < opp3R ? -TIEBREAK_WIN : 0);
          } else if (turnCount === 20 && player === YELLOW && !isOvertime) {
            const my3R = board.yel3Runs;
            const opp3R = board.red3Runs;
            if (my3R > opp3R) val = TIEBREAK_WIN;
            else if (my3R < opp3R) val = -TIEBREAK_WIN;
            else {
              val = -negamax(
                board, depth - 1, -beta, -curAlpha,
                oppSide, oppFac, f,
                turnCount + 1, oppMarksLeft, nextMyMarks,
                true, 1, ctx
              );
            }
          } else {
            if (i === 0) {
              val = -negamax(
                board, depth - 1, -beta, -curAlpha,
                oppSide, oppFac, f,
                turnCount + 1, oppMarksLeft, nextMyMarks,
                isOvertime, 1, ctx
              );
            } else {
              val = -negamax(
                board, depth - 1, -curAlpha - 1, -curAlpha,
                oppSide, oppFac, f,
                turnCount + 1, oppMarksLeft, nextMyMarks,
                isOvertime, 1, ctx
              );
              if (!ctx.aborted && val > curAlpha && val < beta) {
                val = -negamax(
                  board, depth - 1, -beta, -curAlpha,
                  oppSide, oppFac, f,
                  turnCount + 1, oppMarksLeft, nextMyMarks,
                  isOvertime, 1, ctx
                );
              }
            }
          }

          board.unplace(ci, player);

          if (ctx.aborted) break;

          if (val > iterBestScore) {
            iterBestScore = val;
            iterBestMove = mv;
            if (val > curAlpha) curAlpha = val;
            if (curAlpha >= beta) break;
          }
        }

        if (ctx.aborted) break;

        // Aspiration fail-low or fail-high -> widen window and re-search
        if (iterBestScore <= alpha && alpha > -INF + 1000) {
          alpha = Math.max(-INF, alpha - aspDelta * 4);
          aspDelta *= 4;
          failed = true;
        } else if (iterBestScore >= beta && beta < INF - 1000) {
          beta = Math.min(INF, beta + aspDelta * 4);
          aspDelta *= 4;
          failed = true;
        }
      }

      if (ctx.aborted) {
        // Keep partial result ONLY if depth 1 wasn't finished yet
        if (completedDepth === 0 && iterBestScore > -INF) {
          bestMove = iterBestMove;
          bestScore = iterBestScore;
          completedDepth = 1;
        }
        break;
      }

      bestMove = iterBestMove;
      bestScore = iterBestScore;
      completedDepth = depth;

      // Move PV bestMove to index 0 for next iteration
      for (let i = 1; i < count; i++) {
        if (rootMoves[i] === bestMove) {
          for (let j = i; j > 0; j--) rootMoves[j] = rootMoves[j - 1];
          rootMoves[0] = bestMove;
          break;
        }
      }

      // Forced win found -> no need to search deeper!
      if (bestScore >= WIN_SCORE - 100) break;

      // If we've already used > 55% of time budget, don't start a much costlier next ply
      if (depth >= 4 && (Date.now() - ctx.startTime) > timeLimitMs * 0.55) break;
    }

    // Last-ditch Standing Exploit check: ONLY if every legal move suffers forced defeat!
    if (canStandingExploit && bestScore <= -(TIEBREAK_WIN - 50000) && myMarksLeft > 1) {
      const oppWinIfStand = board.findImmediateWin(oppSide, oppFac, curFac);
      if (oppWinIfStand === 0) {
        const standCtx = createSearchContext();
        standCtx.startTime = Date.now();
        standCtx.deadline = standCtx.startTime + 150;
        const standVal = -negamax(
          board, Math.min(4, completedDepth), -INF, INF,
          oppSide, oppFac, curFac,
          turnCount + 1, oppMarksLeft, myMarksLeft - 1,
          isOvertime, 1, standCtx
        );
        if (!standCtx.aborted && standVal > -(TIEBREAK_WIN - 50000)) {
          return {
            isStandingExploit: true,
            score: standVal,
            depth: completedDepth,
            nodes: ctx.nodes
          };
        }
      }
    }

    const f = (bestMove / 81) | 0;
    const ci = bestMove - f * 81;
    const r = (ci / 9) | 0;
    const c = ci % 9;

    return {
      factor: f,
      r,
      c,
      cell: { r, c },
      product: f * oppFac,
      score: bestScore,
      depth: completedDepth,
      nodes: ctx.nodes,
      elapsedMs: Date.now() - ctx.startTime
    };
  }

  /**
   * Turn 1 Opening Selector (when Apex Bot plays Red / First Mover).
   * Evaluates top central high-synergy (f1, f2, cell) openings via real deep Negamax search
   * so Red locks Yellow into the sharpest possible position on Turn 2!
   */
  const ELITE_TURN1_CANDIDATES = [
    // { f1 (Red stays on), f2 (Yellow must leave), r, c, prod }
    { f1: 7, f2: 5, r: 4, c: 5, prod: 35 }, // 35 at (4,5) leaving Red on prime 7!
    { f1: 5, f2: 7, r: 4, c: 5, prod: 35 }, // 35 at (4,5) leaving Red on prime 5!
    { f1: 6, f2: 4, r: 4, c: 2, prod: 24 }, // 24 at (4,2) center-left hub
    { f1: 8, f2: 3, r: 4, c: 2, prod: 24 }, // 24 at (4,2) leaving Red on 8
    { f1: 7, f2: 6, r: 3, c: 2, prod: 42 }, // 42 at (3,2)
    { f1: 7, f2: 6, r: 5, c: 6, prod: 42 }, // 42 at (5,6)
    { f1: 9, f2: 6, r: 3, c: 4, prod: 54 }, // 54 at (3,4)
    { f1: 7, f2: 3, r: 3, c: 5, prod: 21 }, // 21 at (3,5)
    { f1: 7, f2: 4, r: 2, c: 3, prod: 28 }, // 28 at (2,3)
    { f1: 5, f2: 5, r: 5, c: 3, prod: 25 }, // 25 at (5,3)
    { f1: 7, f2: 2, r: 5, c: 4, prod: 14 }, // 14 at (5,4)
    { f1: 9, f2: 7, r: 5, c: 5, prod: 63 }  // 63 at (5,5)
  ];

  function findBestTurn1Opening(timeLimitMs = 1000, searchDepth = 5) {
    const board = new EngineBoard();
    const ctx = createSearchContext();
    ctx.startTime = Date.now();
    ctx.deadline = ctx.startTime + Math.max(250, timeLimitMs);

    searchGen = (searchGen + 1) & 255;
    if (searchGen === 0) searchGen = 1;

    const results = [];
    for (let i = 0; i < ELITE_TURN1_CANDIDATES.length; i++) {
      const cand = ELITE_TURN1_CANDIDATES[i];
      const ci = cand.r * 9 + cand.c;
      board.place(ci, RED);
      const val = -negamax(
        board, searchDepth - 1, -INF, INF,
        YELLOW, cand.f2, cand.f1,
        2, 16, 15,
        false, 1, ctx
      );
      board.unplace(ci, RED);
      if (ctx.aborted) break;
      results.push({ cand, score: val });
    }

    if (results.length === 0) {
      const fallback = ELITE_TURN1_CANDIDATES[0];
      return {
        isOpeningTurn1: true,
        f1: fallback.f1,
        f2: fallback.f2,
        prod: fallback.prod,
        cell: { r: fallback.r, c: fallback.c },
        score: 0,
        depth: searchDepth
      };
    }

    results.sort((a, b) => b.score - a.score);
    // Pick among openings within 60 points of the absolute best so the bot stays lethal yet slightly varied
    const topScore = results[0].score;
    const elite = results.filter(x => x.score >= topScore - 60);
    const chosen = elite[Math.floor(Math.random() * Math.min(elite.length, 3))];

    return {
      isOpeningTurn1: true,
      f1: chosen.cand.f1,
      f2: chosen.cand.f2,
      prod: chosen.cand.prod,
      cell: { r: chosen.cand.r, c: chosen.cand.c },
      score: chosen.score,
      depth: searchDepth,
      nodes: ctx.nodes
    };
  }

  /**
   * Static evaluation helper for Game Review eval bar (returns score from Red's perspective).
   */
  function evaluatePositionForReview(gridMatrix, redFactor, yellowFactor, sideToMove, turnCount = 2, redMarksLeft = 16, yellowMarksLeft = 16, isOvertime = false) {
    const board = new EngineBoard();
    board.loadFromMatrix(gridMatrix);
    if (redFactor === null || yellowFactor === null) {
      return board.redStatic - board.yelStatic;
    }
    const curFac = sideToMove === RED ? redFactor : yellowFactor;
    const oppFac = sideToMove === RED ? yellowFactor : redFactor;
    const myMarks = sideToMove === RED ? redMarksLeft : yellowMarksLeft;
    const oppMarks = sideToMove === RED ? yellowMarksLeft : redMarksLeft;

    const win = board.findImmediateWin(sideToMove, curFac, oppFac);
    if (win !== 0) {
      return sideToMove === RED ? 12000 : -12000;
    }
    const ev = board.evaluate(sideToMove, curFac, oppFac, turnCount, myMarks, oppMarks, isOvertime);
    return sideToMove === RED ? ev : -ev;
  }

  return {
    EMPTY,
    RED,
    YELLOW,
    BOARD_DATA,
    DIRECTIONS,
    ALL_4_LINES,
    PRODUCT_CELLS_RC,
    PRODUCT_FACTORS,
    CELL_HEAT,
    CELL_DENSITY,
    EngineBoard,
    findBestMove,
    findBestTurn1Opening,
    evaluatePositionForReview
  };
});
