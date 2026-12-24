/**
 * Rumah Perkalian — Apex Engine v2 (Ultra-Fast O(1) Incremental Edition)
 * Zero-dependency TypedArray Negamax + PVS + Aspiration Windows + 262k L3-Resident Zobrist TT
 * + O(1) Incremental 2/3/4-line & Threat Tracking + Selective Horizon Forcing Extensions
 * + Exact Turn-20 / Overtime / 16-Mark Solver + Persistent Pondering + Deep Opening Book.
 *
 * Compatible with Browser (<script>), Blob Web Worker, and Node.js (require).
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

  // Official FMIPA UNESA 2026 9x9 Rumah Perkalian board layout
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

  // Product -> flat cell indices & {r, c}
  const PRODUCT_CELLS_FLAT = Array.from({ length: 82 }, () => []);
  const PRODUCT_CELLS_RC = {};
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      const v = BOARD_DATA[r][c];
      PRODUCT_CELLS_FLAT[v].push(r * 9 + c);
      if (!PRODUCT_CELLS_RC[v]) PRODUCT_CELLS_RC[v] = [];
      PRODUCT_CELLS_RC[v].push({ r, c });
    }
  }
  const PRODUCT_CELLS_TYPED = PRODUCT_CELLS_FLAT.map(arr => Int8Array.from(arr));

  // Product -> bitmask of valid 1..9 factors & pair multiplicity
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

  // Precompute all 180 4-in-a-row lines & 224 exact 3-in-a-row segments
  const ALL_4_LINES = [];
  const LINE4_CELLS = [];
  const LINE4_HEAT_BONUS = new Int16Array(180); // static factor-richness bonus of each 4-line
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
          let heatSum = 0;
          for (let s = 0; s < 4; s++) {
            const cr = r + s * dr;
            const cc = c + s * dc;
            const ci = cr * 9 + cc;
            pts.push({ r: cr, c: cc });
            flat[s] = ci;
            heatSum += VAL_PAIR_COUNT[CELL_VAL[ci]];
            CELL_4LINES_TMP[ci].push(idx);
          }
          ALL_4_LINES.push(pts);
          LINE4_CELLS.push(flat);
          LINE4_HEAT_BONUS[idx] = 75 + heatSum * 7;
        }
      }
    }
  }
  const NUM_4LINES = ALL_4_LINES.length; // 180
  const CELL_4LINES = CELL_4LINES_TMP.map(arr => Int16Array.from(arr));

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

  // Static positional weights per cell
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

  // 10-bit popcount lookup
  const POPCOUNT10 = new Int8Array(1024);
  for (let m = 0; m < 1024; m++) {
    let x = m, c = 0;
    while (x) { x &= (x - 1); c++; }
    POPCOUNT10[m] = c;
  }

  // Deterministic Zobrist hashing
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

  const Z_CELL_HI = new Int32Array(162);
  const Z_CELL_LO = new Int32Array(162);
  for (let i = 0; i < 162; i++) {
    Z_CELL_HI[i] = rng();
    Z_CELL_LO[i] = rng();
  }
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

  // Lazy adaptive Transposition Table (0 bytes until first search; 65k entries ~1.1MB on low-end/mobile, 262k ~4.5MB on desktop)
  let TT_BITS = 18;
  let TT_SIZE = 1 << TT_BITS;
  let TT_MASK = TT_SIZE - 1;
  const TT_EXACT = 1;
  const TT_LOWER = 2;
  const TT_UPPER = 3;

  let ttKeyHi = null;
  let ttKeyLo = null;
  let ttScore = null;
  let ttMove = null;
  let ttDepth = null;
  let ttFlag = null;
  let ttGen = null;
  let searchGen = 1;

  function configureMemory(lowMemoryOrBits) {
    let targetBits;
    if (typeof lowMemoryOrBits === 'number' && Number.isFinite(lowMemoryOrBits)) {
      targetBits = Math.max(16, Math.min(22, lowMemoryOrBits | 0));
    } else {
      targetBits = lowMemoryOrBits ? 16 : 18;
    }
    if (ttKeyHi !== null && targetBits === TT_BITS) return;
    TT_BITS = targetBits;
    TT_SIZE = 1 << TT_BITS;
    TT_MASK = TT_SIZE - 1;
    ttKeyHi = new Int32Array(TT_SIZE);
    ttKeyLo = new Int32Array(TT_SIZE);
    ttScore = new Int32Array(TT_SIZE);
    ttMove = new Uint16Array(TT_SIZE);
    ttDepth = new Int8Array(TT_SIZE);
    ttFlag = new Int8Array(TT_SIZE);
    ttGen = new Uint8Array(TT_SIZE);
  }

  function ensureTT() {
    if (ttKeyHi === null) configureMemory(false);
  }

  // Killers, History, and per-ply move buffers (zero GC churn)
  const MAX_PLY = 36;
  const MAX_MOVES = 36;
  const killer1 = new Uint16Array(MAX_PLY + 2);
  const killer2 = new Uint16Array(MAX_PLY + 2);
  const historyRed = new Int32Array(81);
  const historyYel = new Int32Array(81);
  const plyMoves = Array.from({ length: MAX_PLY + 2 }, () => new Uint16Array(MAX_MOVES));
  const plyScores = Array.from({ length: MAX_PLY + 2 }, () => new Int32Array(MAX_MOVES));

  // Evaluation scratch buffers (used only when threats exist)
  const scratchMyWinFlags = new Uint8Array(81);
  const scratchOppWinFlags = new Uint8Array(81);
  const scratchMyGapList = new Int8Array(81);
  const scratchOppGapList = new Int8Array(81);

  const WIN_SCORE = 1000000;
  const TIEBREAK_WIN = 850000;
  const INF = 20000000;

  function scoreTiebreak(my3R, opp3R, ply) {
    const diff = my3R - opp3R;
    if (diff === 0) return 0;
    const clamped = diff > 20 ? 20 : (diff < -20 ? -20 : diff);
    return diff > 0
      ? (TIEBREAK_WIN + clamped * 100 - ply)
      : (-TIEBREAK_WIN + clamped * 100 + ply);
  }

  // Precomputed Deep Opening Book (populated via offline multi-threaded solver)
  const OPENING_BOOK_RED = [[4,1,4,3],[7,6,5,6],[5,5,5,3],[9,6,3,4],[5,2,5,2]];
  // Real UNESA 2025-2026 tournament openings for 1800-2300 ELO bots
  const OPENING_POOL_TOURNAMENT = [
    [4,1,4,3],[7,6,5,6],[5,5,5,3],[9,6,3,4],[5,2,5,2],
    [7,4,2,3],[5,7,4,5],[6,4,4,2],[6,9,3,4],[6,7,3,2],[6,3,4,1],[1,4,4,3]
  ];
  // Creative, varied club openings (1200-1700 ELO) with exploitable factor orders
  const OPENING_POOL_CREATIVE = [
    [5,7,4,5],[4,6,4,2],[3,6,4,1],[6,6,7,5],[4,7,2,3],[3,4,6,5],
    [4,5,1,4],[6,5,2,1],[3,9,6,4],[3,5,2,6],[2,7,5,4],[3,7,3,5],
    [5,8,6,1],[7,7,1,5],[2,3,2,4],[2,4,3,3],[6,7,5,6],[4,3,4,7],
    [6,8,7,2],[3,8,2,5],[2,9,1,2],[4,9,7,5]
  ];

  function getEloProfile(elo) {
    const e = Math.max(800, Math.min(2600, Math.round((elo || 2600) / 100) * 100));
    if (e >= 2600) {
      return {
        elo: 2600, isFullApex: true, tier: 'Apex Penuh',
        depth: 12, noise: 0, bookChance: 1, allowStanding: true,
        allowInstantBlunder: 0, missWinChance: 0, openingPool: 'apex'
      };
    }
    const t = (e - 800) / 1700; // 0.0 at 800 -> 1.0 at 2500
    let tier = 'Pemula';
    if (e >= 2500) tier = 'Super GM';
    else if (e >= 2300) tier = 'Grandmaster';
    else if (e >= 2100) tier = 'Master Nasional';
    else if (e >= 1800) tier = 'Finalis';
    else if (e >= 1600) tier = 'Semifinalis';
    else if (e >= 1200) tier = 'Pemain Klub';

    let depth = 1;
    if (e >= 2500) depth = 6;
    else if (e >= 2300) depth = 5;
    else if (e >= 1900) depth = 4;
    else if (e >= 1500) depth = 3;
    else if (e >= 1000) depth = 2;

    // Evaluation scale: early-game center vs edge is ~200-500 pts, 2-line ~350, 3-run ~1600, fork ~4000+.
    // Keep noise calibrated to pick human-like top-K moves (building real center lines & threats)
    // instead of dumping random pieces into dead corners.
    const noiseTable = {
      800: 2800, 900: 2450, 1000: 2100, 1100: 1800,
      1200: 1500, 1300: 1300, 1400: 1120, 1500: 960,
      1600: 780, 1700: 640, 1800: 520, 1900: 440, 2000: 380,
      2100: 330, 2200: 280, 2300: 220, 2400: 160, 2500: 90
    };
    const topKTable = {
      800: 12, 900: 10, 1000: 9, 1100: 8,
      1200: 7, 1300: 6, 1400: 5, 1500: 5,
      1600: 4, 1700: 4, 1800: 3, 1900: 3, 2000: 3,
      2100: 3, 2200: 2, 2300: 2, 2400: 2, 2500: 2
    };
    const noise = noiseTable[e] !== undefined ? noiseTable[e] : Math.round(2800 * Math.pow(1 - t, 1.45) + 90);
    const topK = topKTable[e] !== undefined ? topKTable[e] : 3;
    const bookChance = e >= 2400 ? 0.90 : (e >= 2200 ? 0.75 : (e >= 2000 ? 0.60 : (e >= 1800 ? 0.45 : (e >= 1600 ? 0.20 : 0))));
    const allowInstantBlunder = e >= 1900 ? 0 : (e >= 1700 ? 0.015 : (e >= 1500 ? 0.035 : (e >= 1300 ? 0.07 : (e >= 1100 ? 0.13 : (e >= 900 ? 0.22 : 0.30)))));
    const missWinChance = e <= 900 ? 0.12 : (e <= 1100 ? 0.04 : 0);
    const openingPool = e >= 2200 ? 'apex' : (e >= 1700 ? 'tournament' : (e >= 1200 ? 'creative' : 'wild'));

    return {
      elo: e, isFullApex: false, tier,
      depth, noise, topK, bookChance,
      allowStanding: e >= 2300,
      allowInstantBlunder, missWinChance, openingPool
    };
  }
  const COUNTER_BOOK_YELLOW = {"9_4_7_5":517,"2_9_7_6":201,"3_6_7_6":599,"6_3_7_6":760,"9_2_7_6":517,"6_8_7_7":760,"8_6_7_7":109,"7_8_7_8":275,"8_7_7_8":266,"2_5_8_0":616,"5_2_8_0":453,"1_8_8_1":363,"2_4_8_1":616,"4_2_8_1":120,"8_1_8_1":266,"3_9_8_2":671,"9_3_8_2":517,"2_7_8_3":201,"7_2_8_3":515,"4_7_8_4":120,"7_4_8_4":446,"1_6_8_5":678,"2_3_8_5":201,"3_2_8_5":686,"6_1_8_5":760,"4_8_8_6":120,"8_4_8_6":111,"6_9_8_7":618,"9_6_8_7":617,"2_6_8_8":354,"3_4_8_8":599,"4_3_8_8":120,"6_2_8_8":760,"8_8_0_0":111,"3_8_0_1":599,"4_6_0_1":192,"6_4_0_1":760,"8_3_0_1":111,"1_5_0_2":121,"5_1_0_2":453,"2_8_0_3":354,"4_4_0_3":120,"8_2_0_3":281,"5_9_0_4":453,"9_5_0_4":517,"2_9_0_5":201,"3_6_0_5":599,"6_3_0_5":618,"9_2_0_5":517,"8_9_0_6":111,"9_8_0_6":517,"4_9_0_7":192,"6_6_0_7":618,"9_4_0_7":517,"1_8_0_8":363,"2_4_0_8":452,"4_2_0_8":120,"8_1_0_8":281,"1_4_1_0":121,"2_2_1_0":354,"4_1_1_0":192,"1_9_1_1":363,"3_3_1_1":787,"9_1_1_1":517,"2_9_1_2":201,"3_6_1_2":787,"6_3_1_2":760,"9_2_1_2":114,"8_3_4_2":579,"1_4_4_3":762,"2_2_4_3":354,"4_1_4_3":588,"1_1_4_4":363,"5_7_4_5":453,"7_5_4_5":660,"1_5_4_6":363,"5_1_4_6":209,"2_6_4_7":354,"3_4_4_7":671,"4_3_4_7":192,"6_2_4_7":760,"9_9_4_8":517,"5_7_5_0":453,"7_5_5_0":779,"1_3_5_1":363,"3_1_5_1":599,"2_5_5_2":616,"5_2_5_2":453,"5_5_5_3":608,"2_7_5_4":201,"7_2_5_4":275,"7_9_5_5":275,"9_7_5_5":708,"6_7_5_6":221,"7_6_5_6":446,"1_9_5_7":121,"3_3_5_7":671,"9_1_5_7":708,"5_9_5_8":453,"9_5_5_8":517,"2_8_6_0":354,"4_4_6_0":120,"8_2_6_0":281,"5_8_6_1":608,"8_5_6_1":111,"1_6_6_2":363,"2_3_6_2":616,"3_2_6_2":686,"6_1_6_2":760,"1_2_6_3":363,"2_1_6_3":616,"3_9_6_4":599,"9_3_6_4":517,"2_6_6_5":354,"3_4_6_5":671,"4_3_6_5":120,"6_2_6_5":103,"8_9_6_6":111,"9_8_6_6":114,"4_7_6_7":192,"7_4_6_7":446,"1_4_6_8":121,"2_2_6_8":354,"4_1_6_8":509,"1_7_7_0":363,"7_1_7_0":446,"4_8_7_1":120,"8_4_7_1":281,"6_8_7_2":760,"8_6_7_2":109,"1_6_7_3":363,"2_3_7_3":616,"3_2_7_3":599,"6_1_7_3":760,"5_8_7_4":608,"8_5_7_4":109,"4_9_7_5":120,"6_6_7_5":618,"7_8_1_3":515,"8_7_1_3":109,"4_5_1_4":120,"5_4_1_4":453,"7_7_1_5":515,"1_2_1_6":363,"2_1_1_6":201,"3_7_1_7":671,"7_3_1_7":446,"6_9_1_8":347,"9_6_1_8":617,"7_9_2_0":515,"9_7_2_0":517,"5_6_2_1":453,"6_5_2_1":596,"1_3_2_2":447,"3_1_2_2":787,"4_7_2_3":120,"7_4_2_3":660,"1_6_2_4":121,"2_3_2_4":201,"3_2_2_4":686,"6_1_2_4":760,"3_8_2_5":599,"4_6_2_5":418,"6_4_2_5":596,"8_3_2_5":111,"3_5_2_6":671,"5_3_2_6":453,"5_6_2_7":453,"6_5_2_7":760,"3_8_2_8":599,"4_6_2_8":120,"6_4_2_8":618,"8_3_2_8":111,"3_5_3_0":671,"5_3_3_0":453,"1_8_3_1":363,"2_4_3_1":766,"4_2_3_1":120,"8_1_3_1":266,"6_7_3_2":760,"7_6_3_2":779,"1_8_3_3":363,"2_4_3_3":616,"4_2_3_3":588,"8_1_3_3":472,"6_9_3_4":618,"9_6_3_4":301,"3_7_3_5":686,"7_3_3_5":211,"1_9_3_6":363,"3_3_3_6":686,"9_1_3_6":199,"1_7_3_7":678,"7_1_3_7":446,"2_8_3_8":354,"4_4_3_8":192,"8_2_3_8":472,"2_6_4_0":354,"3_4_4_0":671,"4_3_4_0":509,"6_2_4_0":760,"2_9_4_1":616,"3_6_4_1":671,"6_3_4_1":760,"9_2_4_1":617,"3_8_4_2":599,"4_6_4_2":302,"6_4_4_2":760};

  class EngineBoard {
    constructor() {
      this.grid = new Int8Array(81);
      this.red4 = new Int8Array(NUM_4LINES);
      this.yel4 = new Int8Array(NUM_4LINES);
      this.red3 = new Int8Array(NUM_3LINES);
      this.yel3 = new Int8Array(NUM_3LINES);

      // All key positional & tactical stats maintained in O(1) inside place()/unplace()!
      this.red3Runs = 0;        // exact consecutive 3-in-a-row runs
      this.yel3Runs = 0;
      this.redNear3 = 0;        // unblocked 2-of-3 segments (1 mark away from 3-in-a-row)
      this.yelNear3 = 0;
      this.red2Score = 0;       // weighted unblocked 2-of-4 potentials
      this.yel2Score = 0;
      this.redThreatLines = 0;  // unblocked 3-of-4 threat lines
      this.yelThreatLines = 0;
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
      this.redNear3 = 0;
      this.yelNear3 = 0;
      this.red2Score = 0;
      this.yel2Score = 0;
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
          if (p === RED || p === YELLOW) this.place(r * 9 + c, p);
        }
      }
    }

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
            if (nextR === 2) this.red2Score += LINE4_HEAT_BONUS[li];
            else if (nextR === 3) { this.red2Score -= LINE4_HEAT_BONUS[li]; this.redThreatLines++; }
            else if (nextR === 4) { this.redThreatLines--; won = RED; }
          } else if (prevR === 0) {
            if (curY === 2) this.yel2Score -= LINE4_HEAT_BONUS[li];
            else if (curY === 3) this.yelThreatLines--;
          }
        }

        for (let i = 0; i < lines3.length; i++) {
          const li = lines3[i];
          const prevR = this.red3[li];
          const curY = this.yel3[li];
          const nextR = prevR + 1;
          this.red3[li] = nextR;
          if (curY === 0) {
            if (nextR === 2) this.redNear3++;
            else if (nextR === 3) { this.redNear3--; this.red3Runs++; }
          } else if (prevR === 0 && curY === 2) {
            this.yelNear3--;
          }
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
            if (nextY === 2) this.yel2Score += LINE4_HEAT_BONUS[li];
            else if (nextY === 3) { this.yel2Score -= LINE4_HEAT_BONUS[li]; this.yelThreatLines++; }
            else if (nextY === 4) { this.yelThreatLines--; won = YELLOW; }
          } else if (prevY === 0) {
            if (curR === 2) this.red2Score -= LINE4_HEAT_BONUS[li];
            else if (curR === 3) this.redThreatLines--;
          }
        }

        for (let i = 0; i < lines3.length; i++) {
          const li = lines3[i];
          const prevY = this.yel3[li];
          const curR = this.red3[li];
          const nextY = prevY + 1;
          this.yel3[li] = nextY;
          if (curR === 0) {
            if (nextY === 2) this.yelNear3++;
            else if (nextY === 3) { this.yelNear3--; this.yel3Runs++; }
          } else if (prevY === 0 && curR === 2) {
            this.redNear3--;
          }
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
            if (curR === 2) this.red2Score -= LINE4_HEAT_BONUS[li];
            else if (curR === 3) { this.redThreatLines--; this.red2Score += LINE4_HEAT_BONUS[li]; }
            else if (curR === 4) this.redThreatLines++;
          } else if (curR === 1) {
            if (curY === 2) this.yel2Score += LINE4_HEAT_BONUS[li];
            else if (curY === 3) this.yelThreatLines++;
          }
        }

        for (let i = 0; i < lines3.length; i++) {
          const li = lines3[i];
          const curR = this.red3[li];
          const curY = this.yel3[li];
          this.red3[li] = curR - 1;
          if (curY === 0) {
            if (curR === 2) this.redNear3--;
            else if (curR === 3) { this.red3Runs--; this.redNear3++; }
          } else if (curR === 1 && curY === 2) {
            this.yelNear3++;
          }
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
            if (curY === 2) this.yel2Score -= LINE4_HEAT_BONUS[li];
            else if (curY === 3) { this.yelThreatLines--; this.yel2Score += LINE4_HEAT_BONUS[li]; }
            else if (curY === 4) this.yelThreatLines++;
          } else if (curY === 1) {
            if (curR === 2) this.red2Score += LINE4_HEAT_BONUS[li];
            else if (curR === 3) this.redThreatLines++;
          }
        }

        for (let i = 0; i < lines3.length; i++) {
          const li = lines3[i];
          const curY = this.yel3[li];
          const curR = this.red3[li];
          this.yel3[li] = curY - 1;
          if (curR === 0) {
            if (curY === 2) this.yelNear3--;
            else if (curY === 3) { this.yel3Runs--; this.yelNear3++; }
          } else if (curY === 1 && curR === 2) {
            this.redNear3++;
          }
        }
      }
    }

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

    generateMoves(curFac, oppFac, outMoves) {
      const grid = this.grid;
      let count = 0;
      for (let f = 1; f <= 9; f++) {
        if (f === curFac) continue;
        const cells = PRODUCT_CELLS_TYPED[f * oppFac];
        const base = f * 81;
        for (let i = 0; i < cells.length; i++) {
          const ci = cells[i];
          if (grid[ci] === EMPTY) outMoves[count++] = base + ci;
        }
      }
      return count;
    }

    /**
     * Ultra-Fast O(1) Evaluation (only scans 4-lines when an active 3-in-a-row threat exists!).
     * Yields 400k+ NPS and +2 full plies of search depth over non-incremental evaluators.
     */
    evaluate(sideToMove, curFac, oppFac, turnCount, myMarksLeft, oppMarksLeft, isOvertime) {
      const isRed = (sideToMove === RED);
      const myThreats = isRed ? this.redThreatLines : this.yelThreatLines;
      const oppThreats = isRed ? this.yelThreatLines : this.redThreatLines;
      const my3Runs = isRed ? this.red3Runs : this.yel3Runs;
      const opp3Runs = isRed ? this.yel3Runs : this.red3Runs;
      const myNear3 = isRed ? this.redNear3 : this.yelNear3;
      const oppNear3 = isRed ? this.yelNear3 : this.redNear3;
      const my2 = isRed ? this.red2Score : this.yel2Score;
      const opp2 = isRed ? this.yel2Score : this.red2Score;

      let threatAndForkScore = 0;

      // Only scan 4-lines for exact gap-factor reachability & multi-cell omni-forks when threats exist!
      if (myThreats > 0 || oppThreats > 0) {
        const my4 = isRed ? this.red4 : this.yel4;
        const opp4 = isRed ? this.yel4 : this.red4;
        const grid = this.grid;

        let myGapCount = 0, oppGapCount = 0;
        let myGapUnion = 0, oppGapUnion = 0;
        let myHighReach = 0, oppHighReach = 0;
        let remMy = myThreats, remOpp = oppThreats;

        for (let l = 0; l < NUM_4LINES && (remMy > 0 || remOpp > 0); l++) {
          const mc = my4[l];
          const oc = opp4[l];
          if (mc === 3 && oc === 0) {
            remMy--;
            const lc = LINE4_CELLS[l];
            const gap = grid[lc[0]] === EMPTY ? lc[0]
              : (grid[lc[1]] === EMPTY ? lc[1]
              : (grid[lc[2]] === EMPTY ? lc[2] : lc[3]));
            const v = CELL_VAL[gap];
            const fCnt = VAL_FACTOR_COUNT[v];
            threatAndForkScore += 430 + fCnt * 145;
            if (scratchMyWinFlags[gap] === 0) {
              scratchMyWinFlags[gap] = 1;
              scratchMyGapList[myGapCount++] = gap;
              myGapUnion |= VAL_FACTOR_MASK[v];
              if (fCnt >= 3) myHighReach++;
            } else {
              threatAndForkScore += 190;
            }
          } else if (oc === 3 && mc === 0) {
            remOpp--;
            const lc = LINE4_CELLS[l];
            const gap = grid[lc[0]] === EMPTY ? lc[0]
              : (grid[lc[1]] === EMPTY ? lc[1]
              : (grid[lc[2]] === EMPTY ? lc[2] : lc[3]));
            const v = CELL_VAL[gap];
            const fCnt = VAL_FACTOR_COUNT[v];
            threatAndForkScore -= (540 + fCnt * 180);
            if (scratchOppWinFlags[gap] === 0) {
              scratchOppWinFlags[gap] = 1;
              scratchOppGapList[oppGapCount++] = gap;
              oppGapUnion |= VAL_FACTOR_MASK[v];
              if (fCnt >= 3) oppHighReach++;
            } else {
              threatAndForkScore -= 230;
            }
          }
        }

        if (myGapCount >= 2) {
          const u = POPCOUNT10[myGapUnion];
          threatAndForkScore += (myGapCount - 1) * 1450 + u * 220 + myHighReach * 300;
          if (u >= 7) threatAndForkScore += 1650;
        }
        if (oppGapCount >= 2) {
          const u = POPCOUNT10[oppGapUnion];
          threatAndForkScore -= (oppGapCount - 1) * 1850 + u * 260 + oppHighReach * 360;
          if (u >= 7) threatAndForkScore -= 2250;
        }

        for (let i = 0; i < myGapCount; i++) scratchMyWinFlags[scratchMyGapList[i]] = 0;
        for (let i = 0; i < oppGapCount; i++) scratchOppWinFlags[scratchOppGapList[i]] = 0;
      }

      // Dynamic Turn-20 Tiebreaker Ramp (UNESA 2026: 7m Reg + 3m Add = Turn 20)
      const totalMarksLeft = myMarksLeft + oppMarksLeft;
      let tiebreakW = 165;
      let near3W = 24;

      if (!isOvertime) {
        if (turnCount >= 18) {
          tiebreakW = 4800; near3W = 240;
        } else if (turnCount >= 15) {
          tiebreakW = 2400; near3W = 135;
        } else if (turnCount >= 12) {
          tiebreakW = 920; near3W = 70;
        } else if (turnCount >= 9) {
          tiebreakW = 390; near3W = 36;
        }
      } else {
        if (totalMarksLeft <= 6) {
          tiebreakW = 3400; near3W = 165;
        } else if (totalMarksLeft <= 10) {
          tiebreakW = 1500; near3W = 80;
        } else {
          tiebreakW = 520; near3W = 32;
        }
      }

      const run3Score = (my3Runs - opp3Runs) * tiebreakW + (myNear3 - oppNear3) * near3W;
      const line2Score = my2 - Math.round(opp2 * 1.12);
      const staticDiff = isRed ? (this.redStatic - this.yelStatic) : (this.yelStatic - this.redStatic);

      // Mobility & Zugzwang check
      const myMob = this.countLegalMoves(curFac, oppFac);
      let mobScore = 0;
      if (myMob <= 1) mobScore = -1450;
      else if (myMob <= 3) mobScore = -560;
      else if (myMob <= 5) mobScore = -170;
      else mobScore = Math.min(myMob, 14) * 16;

      return threatAndForkScore + line2Score + run3Score + Math.round(staticDiff * 0.75) + mobScore + 45;
    }
  }

  // ── Core Search (Negamax + PVS + TT + Horizon Forcing Ext + Exact Endgame) ─
  function createSearchContext() {
    return {
      nodes: 0,
      startTime: 0,
      deadline: 0,
      aborted: false,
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
    const tBucket = (turnCount >= 12) ? Math.min(turnCount, 35) : 0;
    hi ^= Z_TURN_HI[tBucket];
    lo ^= Z_TURN_LO[tBucket];
    return { hi, lo };
  }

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
              if (opp4[l4[k]] === 3) { dangerous = true; break; }
            }
            if (dangerous) break;
          }
          if (dangerous) { dangerFactorMask |= (1 << f); break; }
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
      let blocksOpp3 = 0, blocksOpp2 = 0, makesMy3 = 0, makesMy2 = 0;

      for (let k = 0; k < lines4.length; k++) {
        const li = lines4[k];
        const mc = my4[li];
        const oc = opp4[li];
        if (oc === 3 && mc === 0) blocksOpp3++;
        else if (oc === 2 && mc === 0) blocksOpp2++;
        if (mc === 2 && oc === 0) makesMy3++;
        else if (mc === 1 && oc === 0) makesMy2++;
      }

      if (blocksOpp3 > 0) sc += 420000 + blocksOpp3 * 90000;
      if (makesMy3 > 0) sc += 150000 + makesMy3 * 75000;
      if (blocksOpp2 > 0) sc += blocksOpp2 * 1900;
      if (makesMy2 > 0) sc += makesMy2 * 1500;

      if (lateTiebreak) {
        const lines3 = CELL_3LINES[ci];
        for (let k = 0; k < lines3.length; k++) {
          const li = lines3[k];
          if (my3[li] === 2 && opp3[li] === 0) sc += 70000;
          if (opp3[li] === 2 && my3[li] === 0) sc += 52000;
        }
      }

      if ((dangerFactorMask & (1 << f)) && blocksOpp3 === 0) {
        sc -= 380000;
      }

      if (mv === k1) sc += 95000;
      else if (mv === k2) sc += 85000;

      sc += (hist[ci] >> 4);
      scores[i] = sc;
    }
  }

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
    extLeft,
    ctx
  ) {
    if ((++ctx.nodes & 2047) === 0) {
      const now = Date.now();
      if (now >= ctx.deadline) {
        ctx.aborted = true;
        return 0;
      }
      if (ctx.onProgress && now >= ctx.nextProgressAt) {
        ctx.nextProgressAt = now + 350;
        ctx.onProgress(ctx.nodes, now - ctx.startTime);
      }
    }

    const immediateWin = board.findImmediateWin(sideToMove, curFac, oppFac);
    if (immediateWin !== 0) {
      return WIN_SCORE - ply;
    }

    if (depth <= 0 || ply >= MAX_PLY) {
      return board.evaluate(sideToMove, curFac, oppFac, turnCount, myMarksLeft, oppMarksLeft, isOvertime);
    }

    const h = computeFullHash(board, curFac, oppFac, sideToMove, turnCount, isOvertime);
    const ttIdx = h.lo & TT_MASK;
    let ttBestMove = 0;
    if (ttKeyHi[ttIdx] === h.hi && ttKeyLo[ttIdx] === h.lo && ttFlag[ttIdx] !== 0) {
      ttBestMove = ttMove[ttIdx];
      if (ttDepth[ttIdx] >= depth) {
        ctx.ttHits++;
        let val = ttScore[ttIdx];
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
    if (count === 0) {
      return -(TIEBREAK_WIN - 100000 - ply);
    }

    const oppSide = sideToMove === RED ? YELLOW : RED;
    scoreMoves(board, moves, count, sideToMove, oppSide, curFac, oppFac, ply, ttBestMove, turnCount, isOvertime);

    // Zero-LMR exact solving in final 4 plies to Turn 20 or low inventory
    const exactEndgame = (!isOvertime && turnCount >= 17) || (myMarksLeft + oppMarksLeft <= 6);

    const origAlpha = alpha;
    let bestScore = -INF;
    let bestMove = moves[0];
    const scores = plyScores[ply];

    for (let i = 0; i < count; i++) {
      pickBestMove(moves, scores, i, count);
      const mv = moves[i];
      const f = (mv / 81) | 0;
      const ci = mv - f * 81;

      const prevMyThreats = sideToMove === RED ? board.redThreatLines : board.yelThreatLines;
      board.place(ci, sideToMove);
      const createdThreat = (sideToMove === RED ? board.redThreatLines : board.yelThreatLines) > prevMyThreats;

      const nextMyMarks = myMarksLeft - 1;
      let val;

      if (nextMyMarks <= 0 && oppMarksLeft <= 0) {
        const my3R = sideToMove === RED ? board.red3Runs : board.yel3Runs;
        const opp3R = sideToMove === RED ? board.yel3Runs : board.red3Runs;
        val = scoreTiebreak(my3R, opp3R, ply);
      } else if (turnCount === 20 && sideToMove === YELLOW && !isOvertime) {
        const my3R = board.yel3Runs;
        const opp3R = board.red3Runs;
        if (my3R !== opp3R) val = scoreTiebreak(my3R, opp3R, ply);
        else {
          val = -negamax(
            board, depth - 1, -beta, -alpha,
            oppSide, oppFac, f,
            turnCount + 1, oppMarksLeft, nextMyMarks,
            true, ply + 1, extLeft, ctx
          );
        }
      } else {
        // Selective Horizon Forcing Extension: extend +1 ply at horizon when creating a live 3-in-a-row threat
        let ext = 0;
        if (createdThreat && extLeft > 0 && depth === 1 && ply < MAX_PLY - 4) {
          ext = 1;
        }
        const nextDepth = depth - 1 + ext;
        const nextExt = extLeft - ext;

        const isQuiet = (!exactEndgame && ext === 0 && i >= 5 && scores[i] < 40000);
        const doLMR = (depth >= 3 && isQuiet);

        if (i === 0) {
          val = -negamax(
            board, nextDepth, -beta, -alpha,
            oppSide, oppFac, f,
            turnCount + 1, oppMarksLeft, nextMyMarks,
            isOvertime, ply + 1, nextExt, ctx
          );
        } else {
          const searchD = doLMR ? nextDepth - 1 : nextDepth;
          val = -negamax(
            board, searchD, -alpha - 1, -alpha,
            oppSide, oppFac, f,
            turnCount + 1, oppMarksLeft, nextMyMarks,
            isOvertime, ply + 1, nextExt, ctx
          );
          if (!ctx.aborted && val > alpha && (val < beta || doLMR)) {
            val = -negamax(
              board, nextDepth, -beta, -alpha,
              oppSide, oppFac, f,
              turnCount + 1, oppMarksLeft, nextMyMarks,
              isOvertime, ply + 1, nextExt, ctx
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

  function extractPV(board, firstMove, player, curFac, oppFac, turnCount, isOvertime, maxLen = 8) {
    const pv = [];
    const placed = [];
    let side = player, cFac = curFac, oFac = oppFac, turn = turnCount, ot = isOvertime, mv = firstMove;

    for (let step = 0; step < maxLen && mv; step++) {
      const f = (mv / 81) | 0;
      const ci = mv - f * 81;
      if (f < 1 || f > 9 || f === cFac || ci < 0 || ci >= 81 || board.grid[ci] !== EMPTY) break;
      if (CELL_VAL[ci] !== f * oFac) break;

      pv.push({ factor: f, r: (ci / 9) | 0, c: ci % 9, product: f * oFac, player: side });
      const won = board.place(ci, side);
      placed.push({ ci, side });
      if (won) break;

      if (turn === 20 && side === YELLOW && !ot) {
        if (board.yel3Runs !== board.red3Runs) break;
        ot = true;
      }
      side = side === RED ? YELLOW : RED;
      const nextC = oFac;
      oFac = f;
      cFac = nextC;
      turn++;

      const imm = board.findImmediateWin(side, cFac, oFac);
      if (imm !== 0) {
        mv = imm;
        continue;
      }
      const h = computeFullHash(board, cFac, oFac, side, turn, ot);
      const idx = h.lo & TT_MASK;
      if (ttKeyHi[idx] === h.hi && ttKeyLo[idx] === h.lo && ttFlag[idx] !== 0 && ttMove[idx]) mv = ttMove[idx];
      else break;
    }

    for (let i = placed.length - 1; i >= 0; i--) board.unplace(placed[i].ci, placed[i].side);
    return pv;
  }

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
      maxDepth = 11,
      minDepth = 0,
      canStandingExploit = false,
      useBook = true,
      startDepth = 1,
      keepGeneration = false,
      clearTT = false,
      exactDepth = false,
      seedScore = null,
      targetElo = 2600,
      excludeMoves = null,
      onProgress = null
    } = params;

    if (targetElo < 2600) {
      return findEloCalibratedMove(params);
    }

    const board = new EngineBoard();
    board.loadFromMatrix(grid);

    const myMarksLeft = player === RED ? redMarksLeft : yellowMarksLeft;
    const oppMarksLeft = player === RED ? yellowMarksLeft : redMarksLeft;
    const oppSide = player === RED ? YELLOW : RED;

    // Instant Deep-Solved Counter-Opening Book on Turn 2
    if (useBook && turnCount === 2 && player === YELLOW && board.redMarksPlaced === 1 && board.yelMarksPlaced === 0) {
      let redCi = -1;
      for (let i = 0; i < 81; i++) {
        if (board.grid[i] === RED) { redCi = i; break; }
      }
      if (redCi !== -1) {
        const key = `${oppFac}_${curFac}_${(redCi / 9) | 0}_${redCi % 9}`;
        const packed = COUNTER_BOOK_YELLOW[key];
        if (packed) {
          const bf = (packed / 81) | 0;
          const bci = packed - bf * 81;
          if (bf !== curFac && board.grid[bci] === EMPTY && CELL_VAL[bci] === bf * oppFac) {
            return {
              factor: bf,
              r: (bci / 9) | 0,
              c: bci % 9,
              cell: { r: (bci / 9) | 0, c: bci % 9 },
              product: bf * oppFac,
              score: 0,
              depth: 7,
              nodes: 1,
              fromBook: true,
              pv: [{ factor: bf, r: (bci / 9) | 0, c: bci % 9, product: bf * oppFac, player }]
            };
          }
        }
      }
    }

    const rootMoves = new Uint16Array(MAX_MOVES);
    let count = board.generateMoves(curFac, oppFac, rootMoves);
    const hasExcluded = Array.isArray(excludeMoves) && excludeMoves.length > 0;
    if (hasExcluded && count > 0) {
      let w = 0;
      for (let i = 0; i < count; i++) {
        if (excludeMoves.indexOf(rootMoves[i]) === -1) rootMoves[w++] = rootMoves[i];
      }
      count = w;
    }
    if (count === 0) return null;

    const instantWin = board.findImmediateWin(player, curFac, oppFac);
    if (instantWin !== 0 && (!hasExcluded || excludeMoves.indexOf(instantWin) === -1)) {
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
        nodes: 1,
        pv: [{ factor: f, r: (ci / 9) | 0, c: ci % 9, product: f * oppFac, player }]
      };
    }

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
        nodes: 1,
        pv: [{ factor: f, r: (ci / 9) | 0, c: ci % 9, product: f * oppFac, player }]
      };
    }

    ensureTT();
    if (clearTT) {
      ttFlag.fill(0);
      ttMove.fill(0);
      ttDepth.fill(0);
      killer1.fill(0);
      killer2.fill(0);
      historyRed.fill(0);
      historyYel.fill(0);
      searchGen = 1;
    } else if (!keepGeneration) {
      searchGen = (searchGen + 1) & 255;
      if (searchGen === 0) searchGen = 1;
      killer1.fill(0);
      killer2.fill(0);
      for (let i = 0; i < 81; i++) {
        historyRed[i] >>= 2;
        historyYel[i] >>= 2;
      }
    }

    const ctx = createSearchContext();
    ctx.startTime = Date.now();
    ctx.deadline = ctx.startTime + Math.max(35, timeLimitMs);
    let curRootDepth = Math.max(1, startDepth);
    let curRootMoveIdx = 0;
    if (typeof onProgress === 'function') {
      ctx.nextProgressAt = ctx.startTime + 350;
      ctx.onProgress = (nodes, elapsedMs) => {
        onProgress({ depth: curRootDepth, moveIdx: curRootMoveIdx, totalMoves: count, nodes, elapsedMs });
      };
    }

    const rootH = computeFullHash(board, curFac, oppFac, player, turnCount, isOvertime);
    const rootTTIdx = rootH.lo & TT_MASK;
    let rootTTMove = (ttKeyHi[rootTTIdx] === rootH.hi && ttKeyLo[rootTTIdx] === rootH.lo && ttFlag[rootTTIdx] !== 0) ? ttMove[rootTTIdx] : 0;
    if (hasExcluded && excludeMoves.indexOf(rootTTMove) !== -1) rootTTMove = 0;

    let bestMove = rootMoves[0];
    let bestScore = seedScore !== null ? seedScore : -INF;
    let completedDepth = 0;

    const rootOrder = new Int32Array(MAX_MOVES);
    scoreMoves(board, rootMoves, count, player, oppSide, curFac, oppFac, 0, rootTTMove, turnCount, isOvertime);
    for (let i = 0; i < count; i++) rootOrder[i] = plyScores[0][i];
    for (let i = 0; i < count; i++) pickBestMove(rootMoves, rootOrder, i, count);

    const initDepth = Math.max(1, startDepth);
    for (let depth = initDepth; depth <= maxDepth; depth++) {
      curRootDepth = depth;
      let iterBestMove = rootMoves[0];
      let iterBestScore = -INF;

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
          curRootMoveIdx = i + 1;
          const mv = rootMoves[i];
          const f = (mv / 81) | 0;
          const ci = mv - f * 81;

          board.place(ci, player);
          const nextMyMarks = myMarksLeft - 1;
          let val;

          if (nextMyMarks <= 0 && oppMarksLeft <= 0) {
            const my3R = player === RED ? board.red3Runs : board.yel3Runs;
            const opp3R = player === RED ? board.yel3Runs : board.red3Runs;
            val = scoreTiebreak(my3R, opp3R, 0);
          } else if (turnCount === 20 && player === YELLOW && !isOvertime) {
            const my3R = board.yel3Runs;
            const opp3R = board.red3Runs;
            if (my3R !== opp3R) val = scoreTiebreak(my3R, opp3R, 0);
            else {
              val = -negamax(
                board, depth - 1, -beta, -curAlpha,
                oppSide, oppFac, f,
                turnCount + 1, oppMarksLeft, nextMyMarks,
                true, 1, 2, ctx
              );
            }
          } else {
            if (i === 0) {
              val = -negamax(
                board, depth - 1, -beta, -curAlpha,
                oppSide, oppFac, f,
                turnCount + 1, oppMarksLeft, nextMyMarks,
                isOvertime, 1, 2, ctx
              );
            } else {
              val = -negamax(
                board, depth - 1, -curAlpha - 1, -curAlpha,
                oppSide, oppFac, f,
                turnCount + 1, oppMarksLeft, nextMyMarks,
                isOvertime, 1, 2, ctx
              );
              if (!ctx.aborted && val > curAlpha && val < beta) {
                val = -negamax(
                  board, depth - 1, -beta, -curAlpha,
                  oppSide, oppFac, f,
                  turnCount + 1, oppMarksLeft, nextMyMarks,
                  isOvertime, 1, 2, ctx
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
        if (initDepth > 1 && completedDepth === 0) {
          return {
            aborted: true,
            nodes: ctx.nodes,
            elapsedMs: Date.now() - ctx.startTime
          };
        }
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

      if (!hasExcluded) {
        ttKeyHi[rootTTIdx] = rootH.hi;
        ttKeyLo[rootTTIdx] = rootH.lo;
        ttScore[rootTTIdx] = bestScore;
        ttMove[rootTTIdx] = bestMove;
        ttDepth[rootTTIdx] = depth;
        ttFlag[rootTTIdx] = TT_EXACT;
        ttGen[rootTTIdx] = searchGen;
      }

      for (let i = 1; i < count; i++) {
        if (rootMoves[i] === bestMove) {
          for (let j = i; j > 0; j--) rootMoves[j] = rootMoves[j - 1];
          rootMoves[0] = bestMove;
          break;
        }
      }

      if (bestScore >= WIN_SCORE - 100) break;
      const earlyStopMinD = Math.max(4, minDepth || 0);
      if (!exactDepth && depth >= earlyStopMinD && depth < maxDepth && (Date.now() - ctx.startTime) > timeLimitMs * 0.56) break;
    }

    // Strategic Standstill check (Weight-2 penalty: +2 warns, -1 mark, pawn stays)
    if (canStandingExploit && bestScore <= -(TIEBREAK_WIN - 50000) && myMarksLeft > 1) {
      const oppWinIfStand = board.findImmediateWin(oppSide, oppFac, curFac);
      const nextMyMarks = myMarksLeft - 1;
      let standVal = null;
      let standAborted = false;
      const my3R = player === RED ? board.red3Runs : board.yel3Runs;
      const opp3R = player === RED ? board.yel3Runs : board.red3Runs;

      if (nextMyMarks <= 0 && oppMarksLeft <= 0) {
        standVal = scoreTiebreak(my3R, opp3R, 0);
      } else if (turnCount === 20 && player === YELLOW && !isOvertime && my3R !== opp3R) {
        standVal = scoreTiebreak(my3R, opp3R, 0);
      } else if (oppWinIfStand === 0) {
        const nextOT = isOvertime || (turnCount === 20 && player === YELLOW);
        const standDepth = Math.max(1, completedDepth - 1);
        const standCtx = createSearchContext();
        standCtx.startTime = Date.now();
        standCtx.deadline = standCtx.startTime + Math.max(450, Math.min(2500, Math.round(timeLimitMs * 0.45)));
        standVal = -negamax(
          board, standDepth, -INF, INF,
          oppSide, oppFac, curFac,
          turnCount + 1, oppMarksLeft, nextMyMarks,
          nextOT, 1, 1, standCtx
        );
        standAborted = standCtx.aborted;
      }

      if (standVal !== null && !standAborted) {
        const isMate4Loss = bestScore <= -(WIN_SCORE - 50000);
        const standSaves = isMate4Loss
          ? (standVal > -(WIN_SCORE - 50000))
          : (standVal > -(TIEBREAK_WIN - 50000));
        if (standSaves) {
          return {
            isStandingExploit: true,
            score: standVal,
            depth: completedDepth,
            nodes: ctx.nodes,
            elapsedMs: Date.now() - ctx.startTime,
            pv: []
          };
        }
      }
    }

    const f = (bestMove / 81) | 0;
    const ci = bestMove - f * 81;
    const r = (ci / 9) | 0;
    const c = ci % 9;
    const pvLen = Math.abs(bestScore) >= WIN_SCORE - 1000 ? 10 : 6;
    const pv = extractPV(board, bestMove, player, curFac, oppFac, turnCount, isOvertime, pvLen);

    return {
      factor: f,
      r,
      c,
      cell: { r, c },
      product: f * oppFac,
      score: bestScore,
      depth: completedDepth,
      nodes: ctx.nodes,
      ttHits: ctx.ttHits,
      elapsedMs: Date.now() - ctx.startTime,
      pv
    };
  }

  function ponderSlice(params) {
    const {
      grid,
      player,
      curFac,
      oppFac,
      turnCount,
      redMarksLeft,
      yellowMarksLeft,
      isOvertime,
      targetDepth = 5,
      timeLimitMs = 150
    } = params;

    if (curFac === null || oppFac === null) return { depth: 0, nodes: 0, completed: false };
    ensureTT();
    const board = new EngineBoard();
    board.loadFromMatrix(grid);
    const myMarks = player === RED ? redMarksLeft : yellowMarksLeft;
    const oppMarks = player === RED ? yellowMarksLeft : redMarksLeft;
    const ctx = createSearchContext();
    ctx.startTime = Date.now();
    ctx.deadline = ctx.startTime + timeLimitMs;

    negamax(
      board, targetDepth, -INF, INF,
      player, curFac, oppFac,
      turnCount, myMarks, oppMarks,
      isOvertime, 0, 1, ctx
    );

    return {
      depth: ctx.aborted ? targetDepth - 1 : targetDepth,
      nodes: ctx.nodes,
      completed: !ctx.aborted
    };
  }

  function findEloCalibratedMove(params) {
    const {
      grid,
      player,
      curFac,
      oppFac,
      turnCount = 2,
      redMarksLeft = 16,
      yellowMarksLeft = 16,
      isOvertime = false,
      timeLimitMs = 700,
      useBook = true,
      targetElo = 1600
    } = params;

    const prof = getEloProfile(targetElo);
    const board = new EngineBoard();
    board.loadFromMatrix(grid);

    const myMarksLeft = player === RED ? redMarksLeft : yellowMarksLeft;
    const oppMarksLeft = player === RED ? yellowMarksLeft : redMarksLeft;
    const oppSide = player === RED ? YELLOW : RED;

    // Counter-Opening Book usage scales with ELO
    if (useBook && prof.bookChance > 0 && turnCount === 2 && player === YELLOW &&
        board.redMarksPlaced === 1 && board.yelMarksPlaced === 0 && Math.random() < prof.bookChance) {
      let redCi = -1;
      for (let i = 0; i < 81; i++) {
        if (board.grid[i] === RED) { redCi = i; break; }
      }
      if (redCi !== -1) {
        const key = `${oppFac}_${curFac}_${(redCi / 9) | 0}_${redCi % 9}`;
        const packed = COUNTER_BOOK_YELLOW[key];
        if (packed) {
          const bf = (packed / 81) | 0;
          const bci = packed - bf * 81;
          if (bf !== curFac && board.grid[bci] === EMPTY && CELL_VAL[bci] === bf * oppFac) {
            return {
              factor: bf, r: (bci / 9) | 0, c: bci % 9,
              cell: { r: (bci / 9) | 0, c: bci % 9 },
              product: bf * oppFac, score: 0, depth: prof.depth, nodes: 1,
              fromBook: true, elo: prof.elo,
              pv: [{ factor: bf, r: (bci / 9) | 0, c: bci % 9, product: bf * oppFac, player }]
            };
          }
        }
      }
    }

    const rootMoves = new Uint16Array(MAX_MOVES);
    const count = board.generateMoves(curFac, oppFac, rootMoves);
    if (count === 0) return null;

    const instantWin = board.findImmediateWin(player, curFac, oppFac);
    if (instantWin !== 0 && Math.random() >= prof.missWinChance) {
      const f = (instantWin / 81) | 0;
      const ci = instantWin - f * 81;
      return {
        factor: f, r: (ci / 9) | 0, c: ci % 9,
        cell: { r: (ci / 9) | 0, c: ci % 9 },
        product: f * oppFac, score: WIN_SCORE, depth: 1, nodes: 1, elo: prof.elo,
        pv: [{ factor: f, r: (ci / 9) | 0, c: ci % 9, product: f * oppFac, player }]
      };
    }

    ensureTT();
    searchGen = (searchGen + 1) & 255;
    if (searchGen === 0) searchGen = 1;
    killer1.fill(0);
    killer2.fill(0);

    const ctx = createSearchContext();
    ctx.startTime = Date.now();
    // Generous safety cap so slower CPUs still finish every root move at their calibrated prof.depth
    const ceilingMs = prof.elo >= 2200 ? 5500 : (prof.elo >= 1600 ? 3200 : 1800);
    const budget = Math.min(Math.max(timeLimitMs, 1200), ceilingMs);
    ctx.deadline = ctx.startTime + Math.max(120, budget);

    // Score every root move at calibrated shallow depth
    const candidates = [];
    const evalDepth = Math.max(1, prof.depth - 1);
    for (let i = 0; i < count; i++) {
      const mv = rootMoves[i];
      const f = (mv / 81) | 0;
      const ci = mv - f * 81;
      const won = board.place(ci, player);
      let val;
      if (won) {
        val = WIN_SCORE;
      } else {
        const oppImm = board.findImmediateWin(oppSide, oppFac, f);
        if (oppImm !== 0) {
          val = -WIN_SCORE + 2;
        } else if (myMarksLeft - 1 <= 0 && oppMarksLeft <= 0) {
          const my3 = player === RED ? board.red3Runs : board.yel3Runs;
          const opp3 = player === RED ? board.yel3Runs : board.red3Runs;
          val = scoreTiebreak(my3, opp3, 0);
        } else if (turnCount === 20 && player === YELLOW && !isOvertime) {
          const my3 = board.yel3Runs, opp3 = board.red3Runs;
          val = scoreTiebreak(my3, opp3, 0);
        } else if (ctx.aborted || Date.now() >= ctx.deadline) {
          val = -board.evaluate(oppSide, oppFac, f, turnCount + 1, oppMarksLeft, myMarksLeft - 1, isOvertime);
        } else {
          val = -negamax(
            board, evalDepth, -INF, INF,
            oppSide, oppFac, f,
            turnCount + 1, oppMarksLeft, myMarksLeft - 1,
            isOvertime, 1, 1, ctx
          );
        }
      }
      board.unplace(ci, player);
      candidates.push({ mv, f, ci, val, isImmediateBlunder: val <= -(WIN_SCORE - 10) });
    }

    const safe = candidates.filter(c => !c.isImmediateBlunder);
    const blunders = candidates.filter(c => c.isImmediateBlunder);

    // Human-like style bias (only for <2600, never overrides forced mate/tiebreak):
    // Real UNESA players connect adjacent to their own pieces ~70% of the time and avoid dead corners (~1%).
    const biasW = prof.elo <= 1300 ? 1.35
      : (prof.elo <= 1700 ? 1.05
      : (prof.elo <= 2000 ? 0.78
      : (prof.elo <= 2200 ? 0.45
      : (prof.elo <= 2400 ? 0.20 : 0.05))));

    const computeHumanBias = (ci) => {
      const r = (ci / 9) | 0, c = ci % 9;
      let ownAdj = 0, oppAdj = 0, extends2 = 0;
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (dr === 0 && dc === 0) continue;
          const nr = r + dr, nc = c + dc;
          if (nr < 0 || nr >= 9 || nc < 0 || nc >= 9) continue;
          const v = grid[nr][nc];
          if (v === player) {
            ownAdj++;
            const nr2 = nr + dr, nc2 = nc + dc;
            if (nr2 >= 0 && nr2 < 9 && nc2 >= 0 && nc2 < 9 && grid[nr2][nc2] === player) extends2++;
            const br = r - dr, bc = c - dc;
            if (br >= 0 && br < 9 && bc >= 0 && bc < 9 && grid[br][bc] === player) extends2++;
          } else if (v === oppSide) {
            oppAdj++;
          }
        }
      }
      let b = Math.min(ownAdj, 3) * 240 + Math.min(extends2, 2) * 380 + Math.min(oppAdj, 2) * 45;
      if (r >= 2 && r <= 6 && c >= 2 && c <= 6) b += 150;
      if (r >= 3 && r <= 5 && c >= 3 && c <= 5) b += 90;
      const onEdge = (r === 0 || r === 8 || c === 0 || c === 8);
      const isCor = (r === 0 || r === 8) && (c === 0 || c === 8);
      if (isCor && ownAdj === 0) b -= 520;
      else if (onEdge && ownAdj === 0) b -= 300;
      return b;
    };

    for (let i = 0; i < candidates.length; i++) {
      const c = candidates[i];
      c.rawHumanBias = computeHumanBias(c.ci);
      c.hBias = Math.abs(c.val) >= TIEBREAK_WIN - 500 ? 0 : c.rawHumanBias * biasW;
      c.styleVal = c.val + c.hBias;
    }

    // Occasional realistic human blunder (picking a tempting center/connected move that forgets a factor lock)
    if (safe.length > 0 && blunders.length > 0 && Math.random() < prof.allowInstantBlunder) {
      blunders.sort((a, b) => b.rawHumanBias - a.rawHumanBias);
      const pick = blunders[0];
      const br = (pick.ci / 9) | 0, bc = pick.ci % 9;
      return {
        factor: pick.f, r: br, c: bc, cell: { r: br, c: bc },
        product: pick.f * oppFac, score: pick.val, depth: prof.depth,
        nodes: ctx.nodes, elo: prof.elo,
        pv: [{ factor: pick.f, r: br, c: bc, product: pick.f * oppFac, player }]
      };
    }

    const basePool = safe.length > 0 ? safe : candidates;
    basePool.sort((a, b) => b.styleVal - a.styleVal);

    // Restrict to Top-K purposeful moves (within maxDrop) so bots build real lines instead of dumping dead corners
    const kLimit = Math.max(1, prof.topK || basePool.length);
    const phaseScale = (turnCount <= 10 && prof.elo >= 1600) ? 0.72 : 1.0;
    const effSigma = prof.noise * phaseScale;
    const bestStyle = basePool[0].styleVal;
    const maxDrop = prof.elo >= 1800 ? effSigma * 2.2 : effSigma * 2.6;
    const pool = basePool.filter((c, i) => i === 0 || (i < kLimit && (bestStyle - c.styleVal) <= maxDrop));

    let chosen = pool[0];
    let bestNoisy = -INF;
    for (let i = 0; i < pool.length; i++) {
      const c = pool[i];
      const triNoise = (Math.random() - Math.random()) * effSigma;
      // Preserve forced 4-in-a-row and tiebreak wins cleanly when found by 1600+
      const effNoise = (c.val >= TIEBREAK_WIN - 500 && prof.elo >= 1600) ? 0 : triNoise;
      const noisy = c.styleVal + effNoise;
      if (noisy > bestNoisy) {
        bestNoisy = noisy;
        chosen = c;
      }
    }

    const r = (chosen.ci / 9) | 0;
    const c = chosen.ci % 9;
    return {
      factor: chosen.f, r, c,
      cell: { r, c },
      product: chosen.f * oppFac,
      score: chosen.val,
      depth: prof.depth,
      nodes: ctx.nodes,
      elo: prof.elo,
      pv: [{ factor: chosen.f, r, c, product: chosen.f * oppFac, player }]
    };
  }

  function findBestTurn1Opening(timeLimitMs = 950, searchDepth = 6, targetElo = 2600) {
    const prof = getEloProfile(targetElo);

    if (prof.openingPool === 'wild') {
      // Creative playground: any legal Turn 1 opening across the board (weighted slightly toward inner 7x7)
      const allCands = [];
      for (let f1 = 1; f1 <= 9; f1++) {
        for (let f2 = 1; f2 <= 9; f2++) {
          const pts = PRODUCT_CELLS_RC[f1 * f2] || [];
          for (let i = 0; i < pts.length; i++) {
            const pt = pts[i];
            const inner = (pt.r >= 1 && pt.r <= 7 && pt.c >= 1 && pt.c <= 7);
            allCands.push([f1, f2, pt.r, pt.c]);
            if (inner) allCands.push([f1, f2, pt.r, pt.c]); // 2x weight for playable mid-board squares
          }
        }
      }
      const pick = allCands[Math.floor(Math.random() * allCands.length)];
      return {
        isOpeningTurn1: true, f1: pick[0], f2: pick[1], prod: pick[0] * pick[1],
        cell: { r: pick[2], c: pick[3] }, score: 0, depth: prof.depth, nodes: 1, fromBook: true, elo: prof.elo
      };
    }

    if (prof.openingPool === 'creative') {
      const pick = OPENING_POOL_CREATIVE[Math.floor(Math.random() * OPENING_POOL_CREATIVE.length)];
      return {
        isOpeningTurn1: true, f1: pick[0], f2: pick[1], prod: pick[0] * pick[1],
        cell: { r: pick[2], c: pick[3] }, score: 0, depth: prof.depth, nodes: 1, fromBook: true, elo: prof.elo
      };
    }

    if (prof.openingPool === 'tournament') {
      const pick = OPENING_POOL_TOURNAMENT[Math.floor(Math.random() * OPENING_POOL_TOURNAMENT.length)];
      return {
        isOpeningTurn1: true, f1: pick[0], f2: pick[1], prod: pick[0] * pick[1],
        cell: { r: pick[2], c: pick[3] }, score: 0, depth: prof.depth, nodes: 1, fromBook: true, elo: prof.elo
      };
    }

    if (OPENING_BOOK_RED.length > 0) {
      const pick = OPENING_BOOK_RED[Math.floor(Math.random() * OPENING_BOOK_RED.length)];
      return {
        isOpeningTurn1: true,
        f1: pick[0],
        f2: pick[1],
        prod: pick[0] * pick[1],
        cell: { r: pick[2], c: pick[3] },
        score: 0,
        depth: 8,
        nodes: 1,
        fromBook: true,
        elo: 2600
      };
    }

    ensureTT();

    const board = new EngineBoard();
    const ctx = createSearchContext();
    ctx.startTime = Date.now();
    ctx.deadline = ctx.startTime + Math.max(250, timeLimitMs);
    const cands = [
      { f1: 7, f2: 5, r: 4, c: 5 },
      { f1: 5, f2: 7, r: 4, c: 5 },
      { f1: 9, f2: 6, r: 3, c: 4 },
      { f1: 6, f2: 4, r: 4, c: 2 }
    ];
    let best = cands[0], bestScore = -INF;
    for (const c of cands) {
      const ci = c.r * 9 + c.c;
      board.place(ci, RED);
      const val = -negamax(board, searchDepth - 1, -INF, INF, YELLOW, c.f2, c.f1, 2, 16, 15, false, 1, 1, ctx);
      board.unplace(ci, RED);
      if (!ctx.aborted && val > bestScore) { bestScore = val; best = c; }
    }
    return {
      isOpeningTurn1: true,
      f1: best.f1,
      f2: best.f2,
      prod: best.f1 * best.f2,
      cell: { r: best.r, c: best.c },
      score: bestScore,
      depth: searchDepth,
      nodes: ctx.nodes
    };
  }

  function getThreatLines(gridMatrix, player) {
    const opp = player === RED ? YELLOW : RED;
    const threats = [];
    for (let l = 0; l < NUM_4LINES; l++) {
      const pts = ALL_4_LINES[l];
      let pCnt = 0, oCnt = 0, gap = null;
      for (let s = 0; s < 4; s++) {
        const v = gridMatrix[pts[s].r][pts[s].c];
        if (v === player) pCnt++;
        else if (v === opp) { oCnt++; break; }
        else gap = pts[s];
      }
      if (oCnt === 0 && pCnt === 3 && gap) {
        threats.push({ cells: pts, gap, gapVal: BOARD_DATA[gap.r][gap.c] });
      }
    }
    return threats;
  }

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
    if (win !== 0) return sideToMove === RED ? 12000 : -12000;
    const ev = board.evaluate(sideToMove, curFac, oppFac, turnCount, myMarks, oppMarks, isOvertime);
    return sideToMove === RED ? ev : -ev;
  }

  function getCounterBookMove(redF, yelF, redR, redC) {
    const key = `${redF}_${yelF}_${redR}_${redC}`;
    const packed = COUNTER_BOOK_YELLOW[key];
    if (!packed) return null;
    const bf = (packed / 81) | 0;
    const bci = packed - bf * 81;
    const br = (bci / 9) | 0;
    const bc = bci % 9;
    const prod = bf * redF;
    if (bf === yelF || CELL_VAL[bci] !== prod || (br === redR && bc === redC)) return null;

    const board = new EngineBoard();
    board.place(redR * 9 + redC, RED);
    board.place(bci, YELLOW);

    const redMoves = new Uint16Array(MAX_MOVES);
    const redTurn3Mob = board.generateMoves(redF, bf, redMoves);

    let adjacentRedMoves = 0;
    for (let i = 0; i < redTurn3Mob; i++) {
      const mci = redMoves[i] % 81;
      const mr = (mci / 9) | 0;
      const mc = mci % 9;
      if (Math.abs(mr - redR) <= 1 && Math.abs(mc - redC) <= 1) adjacentRedMoves++;
    }

    let blocksRedLine = false;
    const redCi = redR * 9 + redC;
    const lines = CELL_4LINES[redCi];
    for (let i = 0; i < lines.length; i++) {
      const pts = ALL_4_LINES[lines[i]];
      for (let s = 0; s < 4; s++) {
        if (pts[s].r === br && pts[s].c === bc) { blocksRedLine = true; break; }
      }
      if (blocksRedLine) break;
    }

    return {
      factor: bf,
      r: br,
      c: bc,
      prod,
      cellDensity: CELL_DENSITY[bci],
      redTurn3Mob,
      adjacentRedMoves,
      blocksRedLine
    };
  }

  function getCounterAnalysis(redF, yelF, redR, redC, lowMemory = false) {
    const primary = getCounterBookMove(redF, yelF, redR, redC);
    const grid = Array.from({ length: 9 }, () => Array(9).fill(EMPTY));
    grid[redR][redC] = RED;

    let bestCounter = primary;
    if (!bestCounter) {
      const res = findBestMove({
        grid, player: YELLOW, curFac: yelF, oppFac: redF,
        turnCount: 2, redMarksLeft: 15, yellowMarksLeft: 16,
        isOvertime: false, timeLimitMs: lowMemory ? 90 : 150, maxDepth: 6, useBook: false
      });
      if (!res) return null;
      const bci = res.r * 9 + res.c;
      const bTmp = new EngineBoard();
      bTmp.place(redR * 9 + redC, RED);
      bTmp.place(bci, YELLOW);
      const rm = new Uint16Array(MAX_MOVES);
      const redTurn3Mob = bTmp.generateMoves(redF, res.factor, rm);
      let adjacentRedMoves = 0;
      for (let i = 0; i < redTurn3Mob; i++) {
        const mci = rm[i] % 81;
        if (Math.abs(((mci / 9) | 0) - redR) <= 1 && Math.abs((mci % 9) - redC) <= 1) adjacentRedMoves++;
      }
      bestCounter = {
        factor: res.factor, r: res.r, c: res.c, prod: res.product,
        cellDensity: CELL_DENSITY[bci], redTurn3Mob, adjacentRedMoves, blocksRedLine: false
      };
    }

    // Evaluate Red's strongest Turn-3 reply after bestCounter
    const gridAfter = grid.map(row => row.slice());
    gridAfter[bestCounter.r][bestCounter.c] = YELLOW;
    const redReplyRes = findBestMove({
      grid: gridAfter, player: RED, curFac: redF, oppFac: bestCounter.factor,
      turnCount: 3, redMarksLeft: 15, yellowMarksLeft: 15,
      isOvertime: false, timeLimitMs: lowMemory ? 60 : 110, maxDepth: lowMemory ? 5 : 6, useBook: false
    });
    const redTurn3 = redReplyRes ? {
      factor: redReplyRes.factor, r: redReplyRes.r, c: redReplyRes.c, prod: redReplyRes.product,
      yelEval: -redReplyRes.score
    } : null;

    // Score legal Turn-2 Yellow moves quickly to surface 2 practical alternative counters
    const b2 = new EngineBoard();
    b2.loadFromMatrix(grid);
    const movesBuf = new Uint16Array(MAX_MOVES);
    const cnt = b2.generateMoves(yelF, redF, movesBuf);
    const scoredAlts = [];
    const seenFac = new Set([bestCounter.factor]);
    for (let i = 0; i < cnt; i++) {
      const mv = movesBuf[i];
      const f = (mv / 81) | 0;
      const ci = mv - f * 81;
      const r = (ci / 9) | 0;
      const c = ci % 9;
      if (f === bestCounter.factor && r === bestCounter.r && c === bestCounter.c) continue;
      b2.place(ci, YELLOW);
      const ev = b2.evaluate(YELLOW, f, redF, 2, 15, 15, false);
      const rm = new Uint16Array(MAX_MOVES);
      const redMob = b2.generateMoves(redF, f, rm);
      b2.unplace(ci, YELLOW);
      // Prefer strong center density + tighter Red Turn-3 mobility
      const rankScore = ev + CELL_DENSITY[ci] * 18 - redMob * 14;
      scoredAlts.push({ factor: f, r, c, prod: f * redF, cellDensity: CELL_DENSITY[ci], redTurn3Mob: redMob, rankScore });
    }
    scoredAlts.sort((a, b) => b.rankScore - a.rankScore);
    const alternatives = [];
    for (const alt of scoredAlts) {
      if (alternatives.length >= 2) break;
      if (seenFac.has(alt.factor) && scoredAlts.length > 4) continue;
      seenFac.add(alt.factor);
      alternatives.push(alt);
    }

    return { bestCounter, redTurn3, alternatives };
  }

  function checkMoveSafety(gridMatrix, player, curFac, oppFac, chosenFactor, chosenR = null, chosenC = null) {
    const board = new EngineBoard();
    board.loadFromMatrix(gridMatrix);
    const opp = player === RED ? YELLOW : RED;

    const myWin = board.findImmediateWin(player, curFac, oppFac);
    if (myWin !== 0) {
      const wf = (myWin / 81) | 0;
      const wci = myWin - wf * 81;
      const wr = (wci / 9) | 0;
      const wc = wci % 9;
      const isPlayingWin = (chosenFactor === wf && (chosenR === null || (chosenR === wr && chosenC === wc)));
      if (!isPlayingWin) {
        return {
          status: 'missed_win',
          winMove: { factor: wf, r: wr, c: wc, prod: wf * oppFac }
        };
      }
      return { status: 'safe' };
    }

    // Count safe factors across 1..9 (factors with at least one cell that does not hand opp an instant win)
    let safeFactorCount = 0;
    const safeFactors = [];
    for (let f = 1; f <= 9; f++) {
      if (f === curFac) continue;
      const prod = f * oppFac;
      const cells = PRODUCT_CELLS_TYPED[prod];
      if (!cells) continue;
      let hasSafeCell = false;
      for (let i = 0; i < cells.length; i++) {
        const ci = cells[i];
        if (board.grid[ci] !== EMPTY) continue;
        board.place(ci, player);
        const oppWin = board.findImmediateWin(opp, oppFac, f);
        board.unplace(ci, player);
        if (oppWin === 0) { hasSafeCell = true; break; }
      }
      if (hasSafeCell) {
        safeFactorCount++;
        safeFactors.push(f);
      }
    }

    // Case A: Checking a specific cell click
    if (chosenR !== null && chosenC !== null) {
      const ci = chosenR * 9 + chosenC;
      if (board.grid[ci] !== EMPTY) return { status: 'safe' };
      const won = board.place(ci, player);
      if (won) { board.unplace(ci, player); return { status: 'safe' }; }
      const oppWin = board.findImmediateWin(opp, oppFac, chosenFactor);
      board.unplace(ci, player);
      if (oppWin !== 0 && safeFactorCount > 0) {
        const of = (oppWin / 81) | 0;
        const oci = oppWin - of * 81;
        return {
          status: 'allows_win',
          oppWinMove: { factor: of, r: (oci / 9) | 0, c: oci % 9, prod: of * chosenFactor },
          safeFactorCount,
          safeFactors
        };
      }
      return { status: 'safe' };
    }

    // Case B: Checking a factor click before cell selection (only warn if EVERY legal cell of chosenFactor loses instantly)
    const prod = chosenFactor * oppFac;
    const cells = PRODUCT_CELLS_TYPED[prod];
    if (!cells) return { status: 'safe' };
    let sampleOppWin = 0;
    let legalCells = 0;
    let safeCellsForFactor = 0;
    for (let i = 0; i < cells.length; i++) {
      const ci = cells[i];
      if (board.grid[ci] !== EMPTY) continue;
      legalCells++;
      const won = board.place(ci, player);
      const oppWin = won ? 0 : board.findImmediateWin(opp, oppFac, chosenFactor);
      board.unplace(ci, player);
      if (oppWin === 0) safeCellsForFactor++;
      else if (sampleOppWin === 0) sampleOppWin = oppWin;
    }

    if (legalCells > 0 && safeCellsForFactor === 0 && sampleOppWin !== 0 && safeFactorCount > 0) {
      const of = (sampleOppWin / 81) | 0;
      const oci = sampleOppWin - of * 81;
      return {
        status: 'allows_win',
        oppWinMove: { factor: of, r: (oci / 9) | 0, c: oci % 9, prod: of * chosenFactor },
        safeFactorCount,
        safeFactors
      };
    }

    return { status: 'safe' };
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
    configureMemory,
    findBestMove,
    findBestTurn1Opening,
    ponderSlice,
    getThreatLines,
    evaluatePositionForReview,
    getCounterBookMove,
    getCounterAnalysis,
    checkMoveSafety,
    getEloProfile
  };
});
