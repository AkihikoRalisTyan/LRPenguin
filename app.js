/**
 * LRPenguin: Kontroler Utama Rumah Perkalian (Aturan UNESA 2026)
 * Ringan untuk ponsel dan perangkat spesifikasi rendah:
 * - Deteksi perangkat otomatis (alokasi TT 1,1 MB pada perangkat ringan vs 4,5 MB desktop)
 * - Worker analisis dibuat malas (lazy) hanya saat buka Analisis Laga dan ditutup saat selesai
 * - Pondering hemat baterai pada ponsel
 * - Cache elemen DOM papan 9x9 tanpa querySelectorAll berulang
 */
(function () {
  'use strict';

  const {
    EMPTY,
    RED,
    YELLOW,
    BOARD_DATA,
    DIRECTIONS,
    ALL_4_LINES,
    PRODUCT_CELLS_RC: PRODUCT_CELLS,
    PRODUCT_FACTORS,
    CELL_DENSITY,
    EngineBoard,
    configureMemory,
    findBestMove,
    findBestTurn1Opening,
    getThreatLines,
    evaluatePositionForReview,
    getCounterBookMove,
    getCounterAnalysis,
    checkMoveSafety,
    getEloProfile
  } = window.LRPEngine;

  // Deteksi perangkat seluler atau RAM/CPU terbatas agar tetap lancar 60fps
  const IS_LOW_END = Boolean(
    (typeof navigator !== 'undefined' && navigator.deviceMemory && navigator.deviceMemory <= 4) ||
    (typeof navigator !== 'undefined' && navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4) ||
    (typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || ''))
  );
  const IS_HIGH_END = Boolean(
    !IS_LOW_END &&
    typeof navigator !== 'undefined' &&
    (!navigator.deviceMemory || navigator.deviceMemory >= 8) &&
    (!navigator.hardwareConcurrency || navigator.hardwareConcurrency >= 6)
  );

  // ── Status Permainan ──────────────────────────────────────────────────────
  let grid = createEmptyGrid();
  let redFactor = null;
  let yellowFactor = null;
  let currentPlayer = RED;
  let turnCount = 1;
  let redMarksLeft = 16;
  let yellowMarksLeft = 16;
  let redForfeited = 0;
  let yellowForfeited = 0;
  let redWarnings = 0;
  let yellowWarnings = 0;

  let isGameOver = false;
  let isGameStarted = false;
  let isOvertime = false;
  let isRematchPending = false;

  let gameMode = 'ai';       // 'ai' | 'pvp'
  let clockMode = 'timed';   // 'timed' (23+7 dtk) | 'untimed'
  let aiStarter = 'player';  // 'player' | 'bot' | 'random'
  let aiStartedAsRed = false;
  let aiStandingUsed = false;
  const BOT_ELO_STORAGE_KEY = 'lrp_bot_elo_v1';
  let botElo = 1600;

  let pendingFirstTurnStage = 'red_factor';
  let targetProduct = null;
  let winningLine = [];
  let lastMoveCoord = null;
  let pawnMovedThisTurn = false;
  let preMoveFactor = null;

  // Jam dua fase
  let currentPhase = 'THINK';
  let phaseTimeRemaining = 23;
  let timerInterval = null;
  let isTimerPaused = false;

  // Worker permainan & analisis
  let aiPendingMove = null;
  let aiMoveExecutedThisTurn = false;
  let aiMoveExecutionSecond = 5;
  let aiSearchId = 0;
  let aiWorker = null;
  let aiSearchInFlight = false;

  let analysisWorker = null;
  let analysisCleanupTimer = null;
  let batchAnalysisId = 0;
  let liveEvalReqId = 0;
  let batchJobQueue = [];
  let batchPumpTimer = null;
  let batchJobInFlight = false;
  let pendingLiveEval = null;
  let liveEvalDebounceTimer = null;
  let sfxBoardPrev = null;
  let sfxBoardCur = null;

  // Cache elemen DOM papan agar render super cepat di HP murah
  let boardCellElements = [];
  let boardCellStates = [];
  let mainFactorButtons = [];
  let reviewCellEls = [];
  let reviewFactorBtns = [];
  let puzzleCellEls = [];
  let puzzleFactorBtns = [];
  let bookCellEls = [];
  let bookFactorBtns = [];

  // Riwayat & Analisis
  const HISTORY_STORAGE_KEY = 'lrp_match_history_v1';
  const PUZZLES_STORAGE_KEY = 'lrp_puzzles_solved_v1';
  const MAX_HISTORY_CAP = 50;
  let currentMatchMoves = [];
  let undoStack = [];
  let lastFinishedMatch = null;
  let currentReviewMatch = null;
  let currentReviewStep = 0;
  let reviewAutoplayTimer = null;
  let historyFilter = 'all';
  let historyFilters = { result: 'all', sort: 'newest', analyzed: 'all', clock: 'all', opponent: 'all' };
  let activeHistoryTab = 'olympiad';
  let activeOpeningTab = 'book';
  let hydratedOlympiadCache = null;
  let toastTimeout = null;

  // Mode Simulasi (What-If)
  let isWhatIfMode = false;
  let whatIfBaseStep = 0;
  let whatIfTurnPlayer = RED;
  let whatIfRedFactor = null;
  let whatIfYellowFactor = null;
  let whatIfGrid = null;
  let whatIfSelectedFactor = null;
  let whatIfMovesTrail = [];
  let whatIfSnapshots = [];
  let whatIfCurrentBest = null;
  let reviewLiveNextBest = null;
  let reviewTopLines = [];
  let whatIfTopLines = [];
  let pvPopoverCells = [];
  let showMainRun3 = false;
  let showReviewRun3 = false;
  let mainLiveEvalEnabled = false;
  let mainLiveEvalReqId = 0;
  let activePVStep = { source: null, idx: -1 };
  let mistakesPool = [];
  let mistakesFilterMatchId = null;
  let currentMistakeIdx = 0;
  let mistakeCellEls = [];
  let mistakeFactorBtns = [];
  let mistakeSolvedThis = false;
  let currentCourseIdx = 0;
  let courseCellEls = [];
  let courseFactorBtns = [];
  let courseSolvedThis = false;
  const COURSE_STORAGE_KEY = 'lrp_course_done_v1';
  const THEME_STORAGE_KEY = 'lrp_theme_v1';

  function applyTheme(theme, persist = false) {
    const isDark = theme === 'dark';
    if (typeof document !== 'undefined' && document.documentElement) {
      if (isDark) document.documentElement.setAttribute('data-theme', 'dark');
      else document.documentElement.removeAttribute('data-theme');
    }
    const moon = document.getElementById('theme-icon-moon');
    const sun = document.getElementById('theme-icon-sun');
    if (moon) moon.classList.toggle('hidden', isDark);
    if (sun) sun.classList.toggle('hidden', !isDark);
    if (persist) {
      try { localStorage.setItem(THEME_STORAGE_KEY, isDark ? 'dark' : 'light'); } catch (e) { /* noop */ }
    }
  }

  function toggleTheme() {
    const isDark = typeof document !== 'undefined' && document.documentElement && document.documentElement.getAttribute('data-theme') === 'dark';
    const next = isDark ? 'light' : 'dark';
    applyTheme(next, true);
    showToast(next === 'dark' ? 'Tema gelap aktif' : 'Tema terang aktif');
  }

  // Puzzle
  let currentPuzzleIdx = 0;
  let puzzleGrid = createEmptyGrid();
  let puzzleRedFac = null;
  let puzzleYelFac = null;
  let puzzleSelectedFac = null;
  let puzzleSolvedThisView = false;
  let puzzleWrongCell = null;
  let puzzleRefutationCell = null;

  // Buku Pembukaan & Panduan
  let bookSelectedIdx = 0;
  let bookMainlineStep = 0;
  let bookPreviewCounterIdx = null;

  // Mode Pelatih (Penjaga Blunder & Kebiasaan Gerak)
  let coachMode = false;
  let coachBlundersPrevented = 0;
  let humanMoveTimesMs = [];
  let moveWindowEnteredAt = 0;
  let pendingCoachAction = null;
  let coachHighlightCell = null;

  // Tab Penangkal Kuning (208 Pembukaan)
  let counterRedFac = 5;
  let counterYelFac = 7;
  let counterRedR = 4;
  let counterRedC = 5;
  let counterCellEls = [];
  let counterRedBtns = [];
  let counterYelBtns = [];
  let counterCurrentAnalysis = null;
  let counterSelectedAltIdx = null;
  let counterShowRed3 = false;

  // Drill Kilat 7 Detik
  const DRILL_BEST_STORAGE_KEY = 'lrp_drill_best_v1';
  let activeTrainingTab = 'puzzles';
  let drillMode = 'find'; // 'find' | 'disconnect'
  let drillActive = false;
  let drillCellEls = [];
  let drillFactorBtns = [];
  let drillQIndex = 0;
  let drillTotalQ = 10;
  let drillScore = 0;
  let drillStreak = 0;
  let drillReactionTimes = [];
  let drillTimerInterval = null;
  let drillNextTimeout = null;
  let drillDeadline = 0;
  let drillQuestionStart = 0;
  let drillCurrentQ = null;
  let drillLocked = false;

  // Pembantu modal
  let confirmCallback = null;
  let editingNoteMatchId = null;
  let pendingImportMatches = [];
  let importStrategy = 'merge';
  let wasPausedBeforeForfeit = false;

  function createEmptyGrid() {
    return Array.from({ length: 9 }, () => Array(9).fill(EMPTY));
  }

  function cloneGrid(g) {
    return g.map(row => row.slice());
  }

  function formatNodes(n) {
    if (!n) return '';
    if (n >= 1000000) return (n / 1000000).toFixed(1) + ' jt';
    if (n >= 1000) return Math.round(n / 1000) + ' rb';
    return String(n);
  }

  function getRun3CellSets(gridMat) {
    const red3Set = new Set();
    const yel3Set = new Set();
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        const p = gridMat[r][c];
        if (p === EMPTY) continue;
        for (let d = 0; d < 4; d++) {
          const dr = DIRECTIONS[d][0], dc = DIRECTIONS[d][1];
          const r2 = r + 2 * dr, c2 = c + 2 * dc;
          if (r2 >= 0 && r2 < 9 && c2 >= 0 && c2 < 9 && gridMat[r + dr][c + dc] === p && gridMat[r2][c2] === p) {
            const target = p === RED ? red3Set : yel3Set;
            target.add(`${r},${c}`);
            target.add(`${r + dr},${c + dc}`);
            target.add(`${r2},${c2}`);
          }
        }
      }
    }
    return { red3Set, yel3Set };
  }

  function formatPV(pv) {
    if (!pv || pv.length === 0) return '';
    return 'Lanjutan: ' + pv.slice(0, 5).map(m =>
      `${m.player === RED ? 'M' : 'K'} ${m.factor}→${fmtCoord(m.r, m.c)}(${m.product})`
    ).join(' · ');
  }

  function evalToWinProb(ev) {
    if (typeof ev !== 'number' || Number.isNaN(ev)) return 0.5;
    if (ev >= 900000) return 1.0;
    if (ev <= -900000) return 0.0;
    if (ev >= 750000) return 0.995;
    if (ev <= -750000) return 0.005;
    return 0.5 + 0.5 * Math.tanh(ev / 8500);
  }

  function formatEvalScore(evRed) {
    if (typeof evRed !== 'number' || Number.isNaN(evRed)) return '0.0';
    if (evRed >= 900000) {
      const moves = Math.max(1, Math.ceil((1000000 - evRed + 1) / 2));
      return `M${moves}`;
    }
    if (evRed <= -900000) {
      const moves = Math.max(1, Math.ceil((1000000 + evRed + 1) / 2));
      return `-M${moves}`;
    }
    if (evRed >= 750000) return '+TB';
    if (evRed <= -750000) return '-TB';
    const v = evRed / 2500;
    if (Math.abs(v) < 0.05) return '0.0';
    return (v > 0 ? '+' : '') + v.toFixed(1);
  }

  function evalToBarRedPct(evRed) {
    if (typeof evRed !== 'number' || Number.isNaN(evRed)) return 50;
    if (evRed >= 750000) return 96;
    if (evRed <= -750000) return 4;
    return Math.max(5, Math.min(95, 50 + Math.tanh(evRed / 7500) * 44));
  }

  const COORD_FILES = 'ABCDEFGHI';
  function fmtCoord(r, c) {
    if (typeof r !== 'number' || typeof c !== 'number' || c < 0 || c > 8 || r < 0 || r > 8) return '-';
    return `${COORD_FILES[c]}${r + 1}`;
  }

  function sanitizeLegacyCoords(str) {
    if (!str || typeof str !== 'string') return str || '';
    return str.replace(/\[([1-9]),\s*([1-9])\]/g, (_, r, c) => fmtCoord(Number(r) - 1, Number(c) - 1));
  }

  function normalizeBestMove(res) {
    if (!res) return null;
    if (res.isStandingExploit) {
      return {
        isStandingExploit: true,
        factor: null,
        r: null,
        c: null,
        val: null,
        depth: res.depth || 0,
        score: typeof res.score === 'number' ? res.score : 0,
        pv: Array.isArray(res.pv) ? res.pv.slice(0, 10) : []
      };
    }
    if (!res.cell || typeof res.r !== 'number' || typeof res.c !== 'number') return null;
    return {
      factor: res.factor,
      r: res.r,
      c: res.c,
      val: res.product || BOARD_DATA[res.r][res.c],
      depth: res.depth || 0,
      score: typeof res.score === 'number' ? res.score : 0,
      pv: Array.isArray(res.pv) ? res.pv.slice(0, 10) : []
    };
  }

  function isMoveLegalOnGrid(gridMat, curFac, oppFac, mv) {
    if (!gridMat || !mv || !oppFac || curFac === null || curFac === undefined) return false;
    if (mv.isStandingExploit) return true;
    const { r, c, factor } = mv;
    if (r < 0 || r >= 9 || c < 0 || c >= 9) return false;
    if (factor < 1 || factor > 9 || factor === curFac) return false;
    if (gridMat[r][c] !== EMPTY) return false;
    return BOARD_DATA[r][c] === factor * oppFac;
  }

  function getWarningsBeforeStep(moves, uptoExclusive, player) {
    if (!Array.isArray(moves) || uptoExclusive <= 0) return 0;
    let warns = 0;
    for (let i = 0; i < uptoExclusive && i < moves.length; i++) {
      const mv = moves[i];
      if (!mv || mv.player !== player) continue;
      if (mv.isSkippedTurn || mv.r === null || mv.c === null) {
        warns += (typeof mv.warningsAdded === 'number' ? mv.warningsAdded : 2);
      }
      if (player === RED && typeof mv.redWarningsAfter === 'number') warns = mv.redWarningsAfter;
      if (player === YELLOW && typeof mv.yellowWarningsAfter === 'number') warns = mv.yellowWarningsAfter;
    }
    return warns;
  }

  function isTiebreakEnded(gridMat, turn, player, isOT, redLeft, yelLeft) {
    if (turn === 20 && player === YELLOW && !isOT) {
      const r3 = countRuns(gridMat, RED, 3);
      const y3 = countRuns(gridMat, YELLOW, 3);
      if (r3 !== y3) return true;
    }
    if (typeof redLeft === 'number' && typeof yelLeft === 'number' && redLeft <= 0 && yelLeft <= 0) return true;
    return false;
  }

  function canReachGap(gapVal, curFac, oppFac) {
    if (!oppFac || gapVal % oppFac !== 0) return false;
    const f = gapVal / oppFac;
    return f >= 1 && f <= 9 && f !== curFac;
  }

  function describeMoveIntent(gridBefore, player, curFacBefore, oppFacBefore, factor, r, c, turn, redMarksAfter = null, yelMarksAfter = null, isOT = false) {
    if (!gridBefore || r === null || c === null || r < 0 || r >= 9 || c < 0 || c >= 9) {
      return { summary: '', targetGap: null, refuteCell: null };
    }
    const opp = player === RED ? YELLOW : RED;
    const val = BOARD_DATA[r][c];
    const oppThreatsBefore = getThreatLines(gridBefore, opp);
    const myThreatsBefore = getThreatLines(gridBefore, player);
    const myBeforeGapKeys = new Set(myThreatsBefore.map(t => `${t.gap.r},${t.gap.c}`));
    const blocked = oppThreatsBefore.some(t => t.gap.r === r && t.gap.c === c);
    const my3Before = countRuns(gridBefore, player, 3);

    const after = cloneGrid(gridBefore);
    after[r][c] = player;

    const win = check4InARow(after);
    if (win && win.winner === player) {
      return { summary: `Menang langsung 4 beruntun di ${fmtCoord(r, c)} (${val}).`, targetGap: null, refuteCell: null };
    }

    const r3After = countRuns(after, RED, 3);
    const y3After = countRuns(after, YELLOW, 3);
    const my3After = player === RED ? r3After : y3After;
    const opp3After = player === RED ? y3After : r3After;

    if (turn === 20 && player === YELLOW && !isOT && r3After !== y3After) {
      if (y3After > r3After) {
        return {
          summary: `Menang langsung tiebreak Giliran 20 (deret tiga ${y3After} lawan ${r3After}). Laga selesai sebelum Merah jalan lagi.`,
          targetGap: null,
          refuteCell: null
        };
      }
      return {
        summary: `Kalah tiebreak Giliran 20 (deret tiga ${y3After} lawan ${r3After}). Laga selesai.`,
        targetGap: null,
        refuteCell: null
      };
    }

    if (redMarksAfter !== null && yelMarksAfter !== null && redMarksAfter <= 0 && yelMarksAfter <= 0) {
      if (my3After > opp3After) {
        return { summary: `Menang tiebreak akhir (deret tiga ${my3After} lawan ${opp3After}). Pion habis.`, targetGap: null, refuteCell: null };
      }
      if (my3After === opp3After) {
        return { summary: `Menahan seri di langkah terakhir (deret tiga ${my3After} lawan ${opp3After}). Pion habis.`, targetGap: null, refuteCell: null };
      }
      return { summary: `Kalah tiebreak akhir (deret tiga ${my3After} lawan ${opp3After}). Pion habis.`, targetGap: null, refuteCell: null };
    }

    let refuteCell = null;
    if (oppFacBefore && factor) {
      const eb = new EngineBoard();
      eb.loadFromMatrix(after);
      const imm = eb.findImmediateWin(opp, oppFacBefore, factor);
      if (imm !== 0) {
        const wf = (imm / 81) | 0;
        const wci = imm - wf * 81;
        const wr = (wci / 9) | 0;
        const wc = wci % 9;
        refuteCell = { r: wr, c: wc, factor: wf, val: BOARD_DATA[wr][wc] };
        return {
          summary: `Membuka menang instan lawan: faktor ${wf} × ${factor} = ${BOARD_DATA[wr][wc]} di ${fmtCoord(wr, wc)}.`,
          targetGap: null,
          refuteCell
        };
      }
    }

    const parts = [];
    let targetGap = null;

    if (blocked) {
      parts.push(`Menutup celah menang lawan di ${fmtCoord(r, c)} (${val})`);
    }

    const oppThreatsAfter = getThreatLines(after, opp);
    if (curFacBefore && oppFacBefore && factor) {
      const cut = oppThreatsBefore.find(t =>
        !(t.gap.r === r && t.gap.c === c) &&
        canReachGap(t.gapVal, oppFacBefore, curFacBefore) &&
        !canReachGap(t.gapVal, oppFacBefore, factor)
      );
      if (cut) {
        parts.push(`memutus jalur faktor lawan ke ${cut.gapVal} (tidak bisa dari ${factor})`);
        if (!targetGap) targetGap = { r: cut.gap.r, c: cut.gap.c };
      } else if (!blocked && oppThreatsAfter.length > 0) {
        const safeHold = oppThreatsAfter.find(t => !canReachGap(t.gapVal, oppFacBefore, factor));
        if (safeHold) {
          parts.push(`menjaga celah ${safeHold.gapVal} tetap aman dari faktor ${factor}`);
        }
      }
    }

    const myThreatsAfter = getThreatLines(after, player);
    const newUniqueGaps = [];
    const seenNew = new Set();
    for (const t of myThreatsAfter) {
      const k = `${t.gap.r},${t.gap.c}`;
      if (!myBeforeGapKeys.has(k) && !seenNew.has(k)) {
        seenNew.add(k);
        newUniqueGaps.push(t);
      }
    }
    if (newUniqueGaps.length >= 2) {
      const g1 = newUniqueGaps[0], g2 = newUniqueGaps[1];
      parts.push(`membuat garpu 2 ancaman ke ${g1.gapVal} ${fmtCoord(g1.gap.r, g1.gap.c)} dan ${g2.gapVal} ${fmtCoord(g2.gap.r, g2.gap.c)}`);
      if (!targetGap) targetGap = { r: g1.gap.r, c: g1.gap.c };
    } else if (newUniqueGaps.length === 1) {
      const g = newUniqueGaps[0];
      parts.push(`membuka ancaman 4 beruntun ke ${g.gapVal} di ${fmtCoord(g.gap.r, g.gap.c)}`);
      if (!targetGap) targetGap = { r: g.gap.r, c: g.gap.c };
    }

    const delta3 = countRuns(after, player, 3) - my3Before;
    if (delta3 > 0 && turn >= 12) {
      parts.push(`menambah deret tiga (+${delta3}) untuk tiebreak`);
    }

    if (parts.length === 0) {
      if (r >= 2 && r <= 6 && c >= 2 && c <= 6) {
        parts.push(`Mengisi area tengah ${val} dan mengunci faktor lawan di ${factor}`);
      } else {
        parts.push(`Menjaga posisi di ${val} dan mengunci faktor lawan di ${factor}`);
      }
    }

    const text = parts.join(', ');
    return {
      summary: text.charAt(0).toUpperCase() + text.slice(1) + '.',
      targetGap,
      refuteCell
    };
  }

  function renderPVPills(pv, source, maxSteps = 7) {
    if (!Array.isArray(pv) || pv.length === 0) return '';
    return pv.slice(0, maxSteps).map((m, i) => {
      const sideCls = m.player === RED ? 'pv-pill-red' : 'pv-pill-yellow';
      const sideTxt = m.player === RED ? 'M' : 'K';
      const prod = m.product || BOARD_DATA[m.r][m.c];
      return `<button type="button" class="pv-pill ${sideCls}" onclick="previewReviewPV('${source}', ${i})" onmouseenter="showPVHover(event, '${source}', ${i})" onmouseleave="hidePVHover()" onfocus="showPVHover(event, '${source}', ${i})" onblur="hidePVHover()" title="Arahkan kursor untuk intip papan, klik untuk mainkan">${i + 1}. ${sideTxt} ${m.factor}→${prod} ${fmtCoord(m.r, m.c)}</button>`;
    }).join('');
  }

  function renderAltLines(topLines, sideToMove) {
    const el = document.getElementById('stepper-alt-lines');
    if (!el) return;
    if (!Array.isArray(topLines) || topLines.length <= 1) {
      el.innerHTML = '';
      return;
    }
    el.innerHTML = topLines.slice(1, 3).map((line, idx) => {
      const mv = normalizeBestMove(line) || line;
      if (!mv || !Array.isArray(mv.pv) || mv.pv.length === 0) return '';
      const evRed = sideToMove === RED ? mv.score : -mv.score;
      const scCls = evRed > 600 ? 'is-red-adv' : (evRed < -600 ? 'is-yel-adv' : '');
      const src = `alt-${idx + 1}`;
      return `<div class="alt-line-row"><span class="alt-line-score ${scCls}">${formatEvalScore(evRed)}</span><div class="pv-pills">${renderPVPills(mv.pv, src, 5)}</div></div>`;
    }).join('');
  }

  function ensurePVPopoverDOM() {
    if (pvPopoverCells.length > 0) return true;
    const gridEl = document.getElementById('pv-pop-grid');
    if (!gridEl) return false;
    const frag = document.createDocumentFragment();
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        const d = document.createElement('div');
        d.className = 'pv-pop-cell';
        d.textContent = BOARD_DATA[r][c];
        frag.appendChild(d);
        pvPopoverCells.push(d);
      }
    }
    gridEl.appendChild(frag);
    return true;
  }

  function getPVContext(source) {
    if (!currentReviewMatch) return null;
    if (source === 'whatif') {
      if (!isWhatIfMode || !whatIfCurrentBest || !Array.isArray(whatIfCurrentBest.pv)) return null;
      return {
        pv: whatIfCurrentBest.pv,
        grid: cloneGrid(whatIfGrid),
        rf: whatIfRedFactor,
        yf: whatIfYellowFactor,
        turn: Math.max(2, whatIfBaseStep + 2 + whatIfMovesTrail.length),
        player: whatIfTurnPlayer
      };
    }
    if (source === 'prev') {
      if (currentReviewStep < 1) return null;
      const m = currentReviewMatch.moves[currentReviewStep];
      const prev = currentReviewMatch.moves[currentReviewStep - 1];
      if (!m || !prev || !m.bestMove || !Array.isArray(m.bestMove.pv)) return null;
      return {
        pv: m.bestMove.pv,
        grid: cloneGrid(prev.gridAfter),
        rf: prev.redFactor,
        yf: prev.yellowFactor,
        turn: m.turn || (currentReviewStep + 1),
        player: m.player
      };
    }
    if (source === 'alt-1' || source === 'alt-2') {
      const altIdx = source === 'alt-1' ? 1 : 2;
      const lines = isWhatIfMode ? whatIfTopLines : reviewTopLines;
      const line = lines && lines[altIdx];
      if (!line || !Array.isArray(line.pv)) return null;
      if (isWhatIfMode) {
        return {
          pv: line.pv,
          grid: cloneGrid(whatIfGrid),
          rf: whatIfRedFactor,
          yf: whatIfYellowFactor,
          turn: Math.max(2, whatIfBaseStep + 2 + whatIfMovesTrail.length),
          player: whatIfTurnPlayer
        };
      }
      if (currentReviewStep < 0) return null;
      const m = currentReviewMatch.moves[currentReviewStep];
      if (!m) return null;
      return {
        pv: line.pv,
        grid: cloneGrid(m.gridAfter),
        rf: m.redFactor,
        yf: m.yellowFactor,
        turn: (m.turn || currentReviewStep + 1) + 1,
        player: m.player === RED ? YELLOW : RED
      };
    }
    if (source === 'next') {
      if (currentReviewStep < 0) return null;
      const m = currentReviewMatch.moves[currentReviewStep];
      const nb = reviewLiveNextBest || (m && m.nextBestMove);
      if (!m || !nb || !Array.isArray(nb.pv)) return null;
      return {
        pv: nb.pv,
        grid: cloneGrid(m.gridAfter),
        rf: m.redFactor,
        yf: m.yellowFactor,
        turn: (m.turn || currentReviewStep + 1) + 1,
        player: m.player === RED ? YELLOW : RED
      };
    }
    return null;
  }

  function renderMiniPopover(anchorEl, gridMat, rf, yf, title, stepLabel, highlightR, highlightC, pvSet = null) {
    const pop = document.getElementById('pv-hover-popover');
    if (!pop || !ensurePVPopoverDOM()) return;
    for (let i = 0; i < 81; i++) {
      const r = (i / 9) | 0, c = i % 9;
      const p = gridMat[r][c];
      let cls = 'pv-pop-cell';
      if (p === RED) cls += ' is-red';
      else if (p === YELLOW) cls += ' is-yellow';
      if (r === highlightR && c === highlightC) cls += ' is-new';
      else if (pvSet && pvSet.has(`${r},${c}`)) cls += ' is-prev-pv';
      pvPopoverCells[i].className = cls;
    }
    document.getElementById('pv-pop-title').textContent = title;
    document.getElementById('pv-pop-step').textContent = stepLabel;
    const r3 = countRuns(gridMat, RED, 3);
    const y3 = countRuns(gridMat, YELLOW, 3);
    const facTxt = (rf && yf) ? `M:${rf} × K:${yf} = ${rf * yf}` : 'Posisi Awal';
    document.getElementById('pv-pop-meta').textContent = `${facTxt} · 3-deret ${r3}-${y3}`;

    pop.classList.remove('hidden');
    if (anchorEl && typeof anchorEl.getBoundingClientRect === 'function') {
      const rect = anchorEl.getBoundingClientRect();
      const pw = 212, ph = 248;
      const vw = typeof window !== 'undefined' ? window.innerWidth : 1200;
      const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
      let left = rect.left + rect.width / 2 - pw / 2;
      left = Math.max(8, Math.min(vw - pw - 8, left));
      let top = rect.bottom + 8;
      if (top + ph > vh - 8 && rect.top - ph - 8 > 8) {
        top = rect.top - ph - 8;
      }
      pop.style.left = `${Math.round(left)}px`;
      pop.style.top = `${Math.round(top)}px`;
    }
  }

  function canShowHoverPopover() {
    if (typeof window === 'undefined') return true;
    if (typeof window.matchMedia === 'function') {
      return window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    }
    return true;
  }

  function showPVHover(evt, source, uptoIdx) {
    if (!canShowHoverPopover()) return;
    const ctx = getPVContext(source);
    if (!ctx || uptoIdx < 0 || uptoIdx >= ctx.pv.length) return;
    const g = ctx.grid;
    let rf = ctx.rf, yf = ctx.yf, side = ctx.player, turn = ctx.turn;
    let last = null;
    const pvSet = new Set();
    for (let i = 0; i <= uptoIdx; i++) {
      const s = ctx.pv[i];
      if (!s) break;
      const curFac = side === RED ? rf : yf;
      const oppFac = side === RED ? yf : rf;
      if (!isMoveLegalOnGrid(g, curFac, oppFac, s)) break;
      g[s.r][s.c] = side;
      if (side === RED) rf = s.factor; else yf = s.factor;
      pvSet.add(`${s.r},${s.c}`);
      last = { ...s, side, turn };
      side = side === RED ? YELLOW : RED;
      turn++;
    }
    if (!last) return;
    const sideTxt = last.side === RED ? 'Merah' : 'Kuning';
    const prod = last.product || BOARD_DATA[last.r][last.c];
    const title = `${sideTxt} ${last.factor}→${prod} ${fmtCoord(last.r, last.c)}`;
    const anchor = evt && (evt.currentTarget || evt.target);
    renderMiniPopover(anchor, g, rf, yf, title, `G${last.turn}`, last.r, last.c, pvSet);
  }

  function showMoveRowHover(evt, stepIdx) {
    if (!canShowHoverPopover()) return;
    if (!currentReviewMatch || !currentReviewMatch.moves || stepIdx < 0 || stepIdx >= currentReviewMatch.moves.length) return;
    if (stepIdx === currentReviewStep && !isWhatIfMode) return;
    const m = currentReviewMatch.moves[stepIdx];
    const sideTxt = m.player === RED ? 'Merah' : 'Kuning';
    const title = m.isSkippedTurn ? `${sideTxt} Lewat` : `${sideTxt} ${m.redFactor}×${m.yellowFactor}=${m.val} ${fmtCoord(m.r, m.c)}`;
    const anchor = evt && (evt.currentTarget || evt.target);
    renderMiniPopover(anchor, m.gridAfter, m.redFactor, m.yellowFactor, title, `G${m.turn || stepIdx + 1}`, m.r, m.c);
  }

  function hidePVHover() {
    const pop = document.getElementById('pv-hover-popover');
    if (pop) pop.classList.add('hidden');
  }

  function cellCenterSVG(r, c) {
    return { x: 12.5 + (c + 0.5) * 97.2, y: 12.5 + (r + 0.5) * 97.2 };
  }

  function makeSvgArrow(x1, y1, x2, y2, color, markerId, dashed = false, width = 9, opacity = 0.82) {
    const dx = x2 - x1, dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    if (len < 12) return '';
    const ux = dx / len, uy = dy / len;
    const sx = x1 + ux * 20, sy = y1 + uy * 20;
    const ex = x2 - ux * 24, ey = y2 - uy * 24;
    const dashAttr = dashed ? ' stroke-dasharray="18,12"' : '';
    return `<line x1="${sx.toFixed(1)}" y1="${sy.toFixed(1)}" x2="${ex.toFixed(1)}" y2="${ey.toFixed(1)}" stroke="${color}" stroke-width="${width}" stroke-linecap="round" opacity="${opacity}"${dashAttr} marker-end="url(#${markerId})"/>`;
  }

  function drawReviewBoardOverlay(opts = {}) {
    const svg = document.getElementById('review-board-svg');
    if (!svg) return;
    const lines = [];
    if (opts.missed) {
      const a = cellCenterSVG(opts.missed.fromR, opts.missed.fromC);
      const b = cellCenterSVG(opts.missed.toR, opts.missed.toC);
      lines.push(makeSvgArrow(a.x, a.y, b.x, b.y, '#d97706', 'arr-amber', true, 10, 0.88));
    }
    if (opts.refute) {
      const a = cellCenterSVG(opts.refute.fromR, opts.refute.fromC);
      const b = cellCenterSVG(opts.refute.toR, opts.refute.toC);
      lines.push(makeSvgArrow(a.x, a.y, b.x, b.y, '#dc2626', 'arr-red', false, 9, 0.78));
    }
    if (opts.nextThreat) {
      const a = cellCenterSVG(opts.nextThreat.fromR, opts.nextThreat.fromC);
      const b = cellCenterSVG(opts.nextThreat.toR, opts.nextThreat.toC);
      lines.push(makeSvgArrow(a.x, a.y, b.x, b.y, '#1f6f54', 'arr-green', true, 8, 0.65));
    }
    if (lines.length === 0 || lines.every(s => !s)) {
      svg.innerHTML = '';
      return;
    }
    svg.innerHTML = `<defs>
      <marker id="arr-amber" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="4.2" markerHeight="4.2" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="#d97706"/></marker>
      <marker id="arr-red" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="4.2" markerHeight="4.2" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="#dc2626"/></marker>
      <marker id="arr-green" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="4.2" markerHeight="4.2" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="#1f6f54"/></marker>
    </defs>${lines.join('')}`;
  }

  // ── Pembuat Web Worker (Ringan & Adaptif RAM) ─────────────────────────────
  let sharedWorkerBlobUrl = null;

  function getWorkerBlobUrl() {
    if (sharedWorkerBlobUrl) return sharedWorkerBlobUrl;
    if (!window.Worker || !window.LRPEngine._factorySource) return null;
    const code = `
      const LRPEngine = (${window.LRPEngine._factorySource})();
      let ponderActive = false;
      let ponderToken = 0;
      let ponderDepth = 5;
      let ponderMaxDepth = 10;
      let ponderSliceMs = 340;
      let ponderMaxRetries = 5;
      let ponderDepthTries = 0;
      let ponderStartTime = 0;
      let ponderMaxTotalMs = 9500;
      let ponderParams = null;
      let activeMoveToken = 0;
      let sandboxToken = 0;
      let stepYieldMs = 0;

      function runNextPonderSlice(token) {
        if (!ponderActive || token !== ponderToken || !ponderParams) return;
        if (ponderDepth > ponderMaxDepth || (Date.now() - ponderStartTime) >= ponderMaxTotalMs) {
          ponderActive = false;
          return;
        }
        const res = LRPEngine.ponderSlice(Object.assign({}, ponderParams, {
          targetDepth: ponderDepth,
          timeLimitMs: ponderSliceMs
        }));
        if (!ponderActive || token !== ponderToken) return;
        if (res.completed) {
          self.postMessage({ type: 'ponderProgress', token, depth: res.depth, nodes: res.nodes });
          ponderDepth++;
          ponderDepthTries = 0;
          setTimeout(() => runNextPonderSlice(token), 16);
        } else {
          ponderDepthTries++;
          if (ponderDepthTries < ponderMaxRetries && (Date.now() - ponderStartTime) < ponderMaxTotalMs) {
            setTimeout(() => runNextPonderSlice(token), 16);
          } else {
            ponderActive = false;
          }
        }
      }

      self.onmessage = function(e) {
        const msg = e.data;
        if (msg.type === 'init') {
          // Use explicit ttBits when requested (e.g. 22-bit ~75MB on capable desktops for deep D14+ sandbox),
          // otherwise keep the full 18-bit TT (~4.7 MB) for fast alpha-beta cutoffs.
          LRPEngine.configureMemory(msg.ttBits ? msg.ttBits : false);
          const isLow = Boolean(msg.lowMemory);
          stepYieldMs = isLow ? 8 : 0;
          ponderMaxDepth = isLow ? 6 : 10;
          ponderSliceMs = isLow ? 90 : 340;
          ponderMaxRetries = isLow ? 1 : 5;
          ponderMaxTotalMs = isLow ? 1200 : 9500;
          return;
        }
        if (msg.type === 'stopPonder') {
          ponderActive = false;
          ponderToken++;
          return;
        }
        if (msg.type === 'stopSearch') {
          activeMoveToken++;
          return;
        }
        if (msg.type === 'stopSandbox') {
          sandboxToken++;
          return;
        }
        if (msg.type === 'startPonder') {
          ponderActive = true;
          ponderToken++;
          ponderDepth = 5;
          ponderDepthTries = 0;
          ponderStartTime = Date.now();
          ponderParams = msg.params;
          const tok = ponderToken;
          setTimeout(() => runNextPonderSlice(tok), 40);
          return;
        }
        ponderActive = false;
        ponderToken++;

        if (msg.type === 'turn1') {
          activeMoveToken++;
          const result = LRPEngine.findBestTurn1Opening(
            msg.params.timeLimitMs,
            msg.params.searchDepth,
            msg.params.targetElo || 2600
          );
          self.postMessage({ type: 'result', id: msg.id, result });
        } else if (msg.type === 'move') {
          activeMoveToken++;
          const myToken = activeMoveToken;
          const totalBudget = msg.params.timeLimitMs || 1800;
          const targetMaxDepth = msg.params.maxDepth || 11;
          const minDepthFloor = msg.params.minDepth || 0;
          const reqElo = msg.params.targetElo || 2600;

          if (reqElo < 2600 || targetMaxDepth <= 6) {
            const result = LRPEngine.findBestMove(msg.params);
            self.postMessage({ type: 'result', id: msg.id, result });
            return;
          }

          // Stage 1: complete D1..D6 quickly so aiPendingMove is ready fast even on slow CPUs,
          // then step D7..targetMaxDepth one ply at a time with yields so UI/OS stay smooth.
          const searchStart = Date.now();
          const stage1Target = Math.min(6, targetMaxDepth);
          const firstStage = LRPEngine.findBestMove(Object.assign({}, msg.params, {
            maxDepth: stage1Target,
            minDepth: stage1Target,
            timeLimitMs: Math.min(totalBudget, 2600)
          }));

          if (!firstStage || firstStage.fromBook || firstStage.isStandingExploit ||
              firstStage.depth < stage1Target || firstStage.score >= 999900 ||
              targetMaxDepth <= stage1Target || myToken !== activeMoveToken) {
            self.postMessage({ type: 'result', id: msg.id, result: firstStage });
            return;
          }

          let bestRes = firstStage;
          let cumNodes = firstStage.nodes || 0;
          let nextD = firstStage.depth + 1;
          self.postMessage({ type: 'searchProgress', id: msg.id, result: bestRes });

          function runNextDepthStep() {
            if (myToken !== activeMoveToken) {
              self.postMessage({ type: 'result', id: msg.id, result: bestRes });
              return;
            }
            const remaining = totalBudget - (Date.now() - searchStart);
            const minRem = (nextD <= minDepthFloor) ? 80 : 220;
            if (nextD > targetMaxDepth || remaining < minRem) {
              self.postMessage({ type: 'result', id: msg.id, result: bestRes });
              return;
            }
            const stepRes = LRPEngine.findBestMove(Object.assign({}, msg.params, {
              useBook: false,
              keepGeneration: true,
              startDepth: nextD,
              maxDepth: nextD,
              seedScore: bestRes.score,
              timeLimitMs: remaining
            }));
            if (stepRes && !stepRes.aborted) {
              cumNodes += (stepRes.nodes || 0);
              stepRes.nodes = cumNodes;
              bestRes = stepRes;
              if (bestRes.isStandingExploit || bestRes.score >= 999900 || nextD >= targetMaxDepth || myToken !== activeMoveToken) {
                self.postMessage({ type: 'result', id: msg.id, result: bestRes });
                return;
              }
              self.postMessage({ type: 'searchProgress', id: msg.id, result: bestRes });
              nextD++;
              setTimeout(runNextDepthStep, stepYieldMs);
            } else {
              bestRes = Object.assign({}, bestRes, {
                nodes: cumNodes + (stepRes ? (stepRes.nodes || 0) : 0)
              });
              self.postMessage({ type: 'result', id: msg.id, result: bestRes });
            }
          }

          setTimeout(runNextDepthStep, stepYieldMs);
        } else if (msg.type === 'analyzeStep') {
          const p = msg.params;
          const best = LRPEngine.findBestMove({
            grid: p.gridBefore,
            player: p.player,
            curFac: p.curFacBefore,
            oppFac: p.oppFacBefore,
            turnCount: p.turn,
            redMarksLeft: p.redLeft,
            yellowMarksLeft: p.yelLeft,
            isOvertime: p.isOT,
            timeLimitMs: p.timeLimitMs || 1500,
            maxDepth: p.maxDepth || 7,
            canStandingExploit: Boolean(p.canStandBefore),
            clearTT: true,
            exactDepth: true,
            useBook: false
          });
          let evalPlayed = 0;
          let reply = null;
          let endedByTiebreak = false;
          if (p.playedWon) {
            evalPlayed = 1000000;
          } else if (p.isPass && p.warningsAfter >= 3) {
            evalPlayed = -1000000;
            endedByTiebreak = true;
          } else if (p.gridAfter && (p.playedFactor || p.isPass)) {
            const eb = new LRPEngine.EngineBoard();
            eb.loadFromMatrix(p.gridAfter);
            if (p.nextRedLeft <= 0 && p.nextYelLeft <= 0) {
              const my3 = p.player === LRPEngine.RED ? eb.red3Runs : eb.yel3Runs;
              const opp3 = p.player === LRPEngine.RED ? eb.yel3Runs : eb.red3Runs;
              evalPlayed = my3 > opp3 ? 850000 : (my3 < opp3 ? -850000 : 0);
              endedByTiebreak = true;
            } else if (p.turn === 20 && p.player === LRPEngine.YELLOW && !p.isOT && eb.yel3Runs !== eb.red3Runs) {
              evalPlayed = eb.yel3Runs > eb.red3Runs ? 850000 : -850000;
              endedByTiebreak = true;
            } else {
              const nextSide = p.player === LRPEngine.RED ? LRPEngine.YELLOW : LRPEngine.RED;
              const nextOT = p.isOT || (p.turn === 20 && p.player === LRPEngine.YELLOW);
              const oppAnchorAfter = p.isPass ? p.curFacBefore : p.playedFactor;
              reply = LRPEngine.findBestMove({
                grid: p.gridAfter,
                player: nextSide,
                curFac: p.oppFacBefore,
                oppFac: oppAnchorAfter,
                turnCount: p.turn + 1,
                redMarksLeft: p.nextRedLeft,
                yellowMarksLeft: p.nextYelLeft,
                isOvertime: nextOT,
                timeLimitMs: p.maxDepth <= 6 ? 1200 : 1600,
                maxDepth: Math.max(1, ((best && best.depth) || p.maxDepth || 7) - 1),
                canStandingExploit: Boolean(p.canStandNext),
                keepGeneration: true,
                exactDepth: true,
                useBook: false
              });
              const matchedBest = Boolean(best && (
                (best.isStandingExploit && p.isPass) ||
                (!best.isStandingExploit && best.cell && best.r === p.playedR && best.c === p.playedC && best.factor === p.playedFactor)
              ));
              evalPlayed = matchedBest ? best.score : (reply ? -reply.score : 0);
            }
          }
          let secondBest = null;
          if (best && best.cell && !best.isStandingExploit) {
            const excl = [best.factor * 81 + best.r * 9 + best.c];
            const sb = LRPEngine.findBestMove({
              grid: p.gridBefore,
              player: p.player,
              curFac: p.curFacBefore,
              oppFac: p.oppFacBefore,
              turnCount: p.turn,
              redMarksLeft: p.redLeft,
              yellowMarksLeft: p.yelLeft,
              isOvertime: p.isOT,
              timeLimitMs: p.maxDepth <= 6 ? 1200 : 1600,
              maxDepth: Math.max(1, (best && best.depth) || p.maxDepth || 7),
              keepGeneration: true,
              exactDepth: true,
              excludeMoves: excl,
              useBook: false
            });
            if (sb && sb.cell) secondBest = sb;
          }
          self.postMessage({
            type: 'analyzeStepResult',
            batchId: msg.batchId,
            moveIndex: msg.moveIndex,
            best,
            secondBest,
            evalPlayed,
            nextBest: endedByTiebreak ? null : reply
          });
        } else if (msg.type === 'liveEval') {
          const p = msg.params;
          const target = msg.target || 'review';
          const targetD = p.lowMemory ? 6 : 7;
          if (target === 'main') {
            const res = LRPEngine.findBestMove(Object.assign({}, p, {
              timeLimitMs: p.lowMemory ? 160 : 320,
              maxDepth: targetD,
              clearTT: true,
              exactDepth: true,
              useBook: false
            }));
            self.postMessage({ type: 'liveEvalResult', id: msg.id, target, stage: 2, result: res, topLines: res && res.cell ? [res] : [] });
            return;
          }
          // Single source of truth: exact same deterministic depth & clean TT as batch analyzeStep
          const deep = LRPEngine.findBestMove(Object.assign({}, p, {
            timeLimitMs: p.lowMemory ? 1400 : 1800,
            maxDepth: targetD,
            clearTT: true,
            exactDepth: true,
            useBook: false
          }));
          const topLines = [];
          const excluded = [];
          if (deep && deep.cell) {
            topLines.push(deep);
            const altCount = p.lowMemory ? 1 : 2;
            const altDepth = Math.max(1, deep.depth || targetD);
            excluded.push(deep.factor * 81 + deep.r * 9 + deep.c);
            for (let k = 0; k < altCount; k++) {
              const alt = LRPEngine.findBestMove(Object.assign({}, p, {
                timeLimitMs: p.lowMemory ? 900 : 1200,
                maxDepth: altDepth,
                useBook: false,
                keepGeneration: true,
                exactDepth: true,
                excludeMoves: excluded.slice()
              }));
              if (!alt || !alt.cell) break;
              topLines.push(alt);
              excluded.push(alt.factor * 81 + alt.r * 9 + alt.c);
            }
          }
          self.postMessage({ type: 'liveEvalResult', id: msg.id, target, stage: 2, result: deep, topLines });
        } else if (msg.type === 'sandboxEval') {
          sandboxToken++;
          const myTok = sandboxToken;
          const p = msg.params;
          const targetMaxD = Math.max(4, Math.min(20, p.maxDepth || 14));
          let curD = 4;
          let cumNodes = 0;
          let lastBest = null;
          let cachedAlts = [];
          let lastBestKey = -1;
          const totalStart = Date.now();

          function runSandboxDepth() {
            if (myTok !== sandboxToken) return;
            const perDepthMs = curD <= 8 ? 8000 : (curD <= 11 ? 35000 : 240000);
            const res = LRPEngine.findBestMove({
              grid: p.grid,
              player: p.player,
              curFac: p.curFac,
              oppFac: p.oppFac,
              turnCount: p.turnCount,
              redMarksLeft: p.redMarksLeft,
              yellowMarksLeft: p.yellowMarksLeft,
              isOvertime: p.isOvertime,
              canStandingExploit: Boolean(p.canStandingExploit),
              startDepth: curD,
              maxDepth: curD,
              clearTT: (curD === 4),
              keepGeneration: (curD > 4),
              seedScore: lastBest ? lastBest.score : null,
              timeLimitMs: perDepthMs,
              useBook: false,
              onProgress: (info) => {
                if (myTok !== sandboxToken) return;
                const totalNodes = cumNodes + (info.nodes || 0);
                const el = Math.max(1, Date.now() - totalStart);
                self.postMessage({
                  type: 'sandboxEvalHeartbeat',
                  id: msg.id,
                  depth: info.depth || curD,
                  targetDepth: targetMaxD,
                  moveIdx: info.moveIdx || 0,
                  totalMoves: info.totalMoves || 0,
                  cumNodes: totalNodes,
                  nps: Math.round((totalNodes * 1000) / el)
                });
              }
            });
            if (myTok !== sandboxToken) return;
            if (!res || res.aborted) {
              cumNodes += (res && res.nodes) ? res.nodes : 0;
              self.postMessage({
                type: 'sandboxEvalProgress',
                id: msg.id,
                depth: lastBest ? lastBest.depth : Math.max(1, curD - 1),
                targetDepth: targetMaxD,
                done: true,
                result: lastBest,
                topLines: lastBest ? [lastBest].concat(cachedAlts) : [],
                cumNodes,
                nps: Math.round((cumNodes * 1000) / Math.max(1, Date.now() - totalStart))
              });
              return;
            }
            cumNodes += (res.nodes || 0);
            lastBest = res;

            const topLines = [];
            if (res.cell) {
              topLines.push(res);
              const bestKey = res.factor * 81 + res.r * 9 + res.c;
              const shouldRefreshAlts = (curD <= 8) || (bestKey !== lastBestKey) || (cachedAlts.length === 0);
              lastBestKey = bestKey;
              if (shouldRefreshAlts) {
                cachedAlts = [];
                const altD = Math.min(curD, 8);
                const excluded = [bestKey];
                for (let k = 0; k < 2; k++) {
                  if (myTok !== sandboxToken) return;
                  const alt = LRPEngine.findBestMove({
                    grid: p.grid,
                    player: p.player,
                    curFac: p.curFac,
                    oppFac: p.oppFac,
                    turnCount: p.turnCount,
                    redMarksLeft: p.redMarksLeft,
                    yellowMarksLeft: p.yellowMarksLeft,
                    isOvertime: p.isOvertime,
                    maxDepth: altD,
                    keepGeneration: true,
                    exactDepth: true,
                    timeLimitMs: 1400,
                    excludeMoves: excluded.slice(),
                    useBook: false
                  });
                  if (!alt || !alt.cell) break;
                  cachedAlts.push(alt);
                  excluded.push(alt.factor * 81 + alt.r * 9 + alt.c);
                }
              }
              cachedAlts.forEach(a => topLines.push(a));
            }

            const isForcedTerminal = Boolean(res.isStandingExploit || Math.abs(res.score) >= 999900);
            const isDone = (curD >= targetMaxD) || isForcedTerminal;
            self.postMessage({
              type: 'sandboxEvalProgress',
              id: msg.id,
              depth: res.depth || curD,
              targetDepth: targetMaxD,
              done: isDone,
              result: res,
              topLines,
              cumNodes,
              nps: Math.round((cumNodes * 1000) / Math.max(1, Date.now() - totalStart))
            });
            if (!isDone) {
              curD++;
              setTimeout(runSandboxDepth, Math.max(6, stepYieldMs));
            }
          }
          setTimeout(runSandboxDepth, 0);
        }
      };
    `;
    try {
      sharedWorkerBlobUrl = URL.createObjectURL(new Blob([code], { type: 'application/javascript' }));
      return sharedWorkerBlobUrl;
    } catch (e) {
      return null;
    }
  }

  function ensureGameWorker() {
    if (aiWorker) return aiWorker;
    const url = getWorkerBlobUrl();
    if (!url) return null;
    try {
      aiWorker = new Worker(url);
      aiWorker.onmessage = handleGameWorkerMessage;
      aiWorker.onerror = () => { aiWorker = null; aiSearchInFlight = false; };
      aiWorker.postMessage({ type: 'init', lowMemory: IS_LOW_END });
      return aiWorker;
    } catch (e) {
      aiWorker = null;
      return null;
    }
  }

  function ensureAnalysisWorker() {
    clearTimeout(analysisCleanupTimer);
    if (analysisWorker) return analysisWorker;
    const url = getWorkerBlobUrl();
    if (!url) return null;
    try {
      analysisWorker = new Worker(url);
      analysisWorker.onmessage = handleAnalysisWorkerMessage;
      analysisWorker.onerror = () => { analysisWorker = null; batchJobInFlight = false; };
      analysisWorker.postMessage({ type: 'init', lowMemory: IS_LOW_END });
      return analysisWorker;
    } catch (e) {
      analysisWorker = null;
      return null;
    }
  }

  function releaseAnalysisWorkerSoon(immediate = false) {
    clearTimeout(analysisCleanupTimer);
    const kill = () => {
      batchJobInFlight = false;
      if (analysisWorker) {
        analysisWorker.terminate();
        analysisWorker = null;
      }
    };
    if (immediate) { kill(); return; }
    analysisCleanupTimer = setTimeout(kill, 2000);
  }

  function handleGameWorkerMessage(e) {
    const msg = e.data;
    if (msg.type === 'ponderProgress') {
      if (isGameStarted && !isGameOver && gameMode === 'ai' && !isAITurn()) {
        setEngineTelemetry(false, 'Apex bersiap', `D${msg.depth}`);
      }
      return;
    }
    if (msg.type === 'searchProgress') {
      if (msg.id !== aiSearchId || aiMoveExecutedThisTurn) return;
      if (msg.result) {
        aiPendingMove = msg.result;
        const d = msg.result.depth || '?';
        const tag = `D${d}${msg.result.nodes ? ' · ' + formatNodes(msg.result.nodes) : ''}`;
        setEngineTelemetry(true, 'Apex memperdalam...', tag);
      }
      return;
    }
    if (msg.type === 'result') {
      if (msg.id !== aiSearchId) return;
      aiSearchInFlight = false;
      aiPendingMove = msg.result;
      if (msg.result) {
        const d = msg.result.depth || '?';
        const tag = msg.result.fromBook ? `Buku · D${d}` : `D${d}${msg.result.nodes ? ' · ' + formatNodes(msg.result.nodes) : ''}`;
        setEngineTelemetry(false, 'Mesin Apex siap', tag);
      } else {
        setEngineTelemetry(false, 'Mesin Apex siap', '-');
      }
      if (!isGameOver && isAITurn() && !aiMoveExecutedThisTurn) {
        if (clockMode === 'untimed' || (currentPhase === 'MOVE' && phaseTimeRemaining <= aiMoveExecutionSecond)) {
          executePlannedAIMove();
        }
      }
    }
  }

  function startBackgroundPondering() {
    if (IS_LOW_END) return; // Keep <=4-core laptops completely idle while the human thinks
    if (!isGameStarted || isGameOver || gameMode !== 'ai' || isAITurn()) return;
    if (botElo < 2400) return;
    if (redFactor === null || yellowFactor === null) return;
    const w = ensureGameWorker();
    if (!w) return;
    const humanPlayer = aiStartedAsRed ? YELLOW : RED;
    const curFac = humanPlayer === RED ? redFactor : yellowFactor;
    const oppFac = humanPlayer === RED ? yellowFactor : redFactor;
    w.postMessage({
      type: 'startPonder',
      params: {
        grid: cloneGrid(grid),
        player: humanPlayer,
        curFac,
        oppFac,
        turnCount,
        redMarksLeft,
        yellowMarksLeft,
        isOvertime
      }
    });
  }

  function stopBackgroundPondering() {
    if (aiWorker) {
      aiWorker.postMessage({ type: 'stopPonder' });
      aiWorker.postMessage({ type: 'stopSearch' });
    }
  }

  function setEngineTelemetry(isThinking, label, depthText) {
    const dot = document.getElementById('engine-dot');
    const txt = document.getElementById('engine-status-text');
    const dep = document.getElementById('engine-depth-text');
    const bar = document.getElementById('engine-telemetry');
    if (bar) bar.style.display = gameMode === 'ai' ? 'flex' : 'none';
    if (dot) dot.classList.toggle('thinking', isThinking);
    if (txt) txt.textContent = label;
    if (dep) dep.textContent = depthText;
  }

  // ── Web Audio Jam Lomba ───────────────────────────────────────────────────
  let audioCtx = null;
  let activeNodes = [];
  let isSoundEnabled = true;

  function initAudioContext() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
  }

  function stopAllActiveAudio() {
    activeNodes.forEach(n => {
      try { if (n.stop) n.stop(); if (n.disconnect) n.disconnect(); } catch (e) { /* noop */ }
    });
    activeNodes = [];
  }

  function playLongHighStartCue() {
    if (!isSoundEnabled || clockMode === 'untimed') return;
    try {
      initAudioContext();
      if (!audioCtx) return;
      stopAllActiveAudio();
      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator(), oscH = audioCtx.createOscillator(), gain = audioCtx.createGain();
      osc.type = 'triangle'; osc.frequency.setValueAtTime(880, now);
      oscH.type = 'sine'; oscH.frequency.setValueAtTime(1760, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.28, now + 0.04);
      gain.gain.setValueAtTime(0.28, now + 0.90);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.0);
      osc.connect(gain); oscH.connect(gain); gain.connect(audioCtx.destination);
      osc.start(now); oscH.start(now);
      osc.stop(now + 1.02); oscH.stop(now + 1.02);
      activeNodes.push(osc, oscH);
    } catch (e) { /* noop */ }
  }

  function playLongLowActionAlert() {
    if (!isSoundEnabled || clockMode === 'untimed') return;
    try {
      initAudioContext();
      if (!audioCtx) return;
      stopAllActiveAudio();
      const now = audioCtx.currentTime;
      const osc1 = audioCtx.createOscillator(), oscSub = audioCtx.createOscillator(), gain = audioCtx.createGain();
      osc1.type = 'sawtooth'; osc1.frequency.setValueAtTime(220, now);
      oscSub.type = 'sine'; oscSub.frequency.setValueAtTime(110, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.30, now + 0.05);
      gain.gain.setValueAtTime(0.30, now + 0.88);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.0);
      osc1.connect(gain); oscSub.connect(gain); gain.connect(audioCtx.destination);
      osc1.start(now); oscSub.start(now);
      osc1.stop(now + 1.02); oscSub.stop(now + 1.02);
      activeNodes.push(osc1, oscSub);
    } catch (e) { /* noop */ }
  }

  function playBeep(freq = 440, duration = 0.08, type = 'sine') {
    if (!isSoundEnabled) return;
    try {
      initAudioContext();
      if (!audioCtx) return;
      const osc = audioCtx.createOscillator(), gain = audioCtx.createGain();
      osc.type = type; osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.11, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
      osc.connect(gain); gain.connect(audioCtx.destination);
      osc.start(); osc.stop(audioCtx.currentTime + duration);
    } catch (e) { /* noop */ }
  }

  let sfxNoiseBuffer = null;
  let lastSfxMs = 0;

  function getSfxNoiseBuffer() {
    if (sfxNoiseBuffer || !audioCtx) return sfxNoiseBuffer;
    const len = Math.max(1, Math.floor(audioCtx.sampleRate * 0.022));
    const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
    const data = buf.getChannelData(0);
    // Tight bright transient for light crisp maple-wood piece tap
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.6);
    }
    sfxNoiseBuffer = buf;
    return buf;
  }

  function playMoveSfx(kind = 'move', throttled = false) {
    // Suara langkah pion selalu aktif dan terpisah dari mute alarm jam
    const nowMs = Date.now();
    if (throttled && nowMs - lastSfxMs < 16) return;
    lastSfxMs = nowMs;
    try {
      initAudioContext();
      if (!audioCtx || typeof audioCtx.createOscillator !== 'function') return;
      const gainScale = throttled ? 0.82 : 1.0;

      const fire = () => {
        if (!audioCtx || audioCtx.state === 'closed') return;
        const now = audioCtx.currentTime;

        const addNoise = (filterType, freq, q, dur, vol, delay = 0) => {
          if (typeof audioCtx.createBuffer !== 'function') return;
          const buf = getSfxNoiseBuffer();
          if (!buf) return;
          const src = audioCtx.createBufferSource();
          src.buffer = buf;
          const flt = audioCtx.createBiquadFilter();
          flt.type = filterType;
          flt.frequency.setValueAtTime(freq, now + delay);
          if (q) flt.Q.setValueAtTime(q, now + delay);
          const g = audioCtx.createGain();
          g.gain.setValueAtTime(vol * gainScale, now + delay);
          g.gain.exponentialRampToValueAtTime(0.0005, now + delay + dur);
          src.connect(flt); flt.connect(g); g.connect(audioCtx.destination);
          src.start(now + delay); src.stop(now + delay + dur + 0.008);
        };

        const addTone = (type, fStart, fEnd, dur, vol, delay = 0) => {
          const osc = audioCtx.createOscillator();
          const g = audioCtx.createGain();
          osc.type = type;
          osc.frequency.setValueAtTime(fStart, now + delay);
          if (fEnd !== fStart) osc.frequency.exponentialRampToValueAtTime(Math.max(20, fEnd), now + delay + dur);
          g.gain.setValueAtTime(vol * gainScale, now + delay);
          g.gain.exponentialRampToValueAtTime(0.0005, now + delay + dur);
          osc.connect(g); g.connect(audioCtx.destination);
          osc.start(now + delay); osc.stop(now + delay + dur + 0.008);
        };

        if (kind === 'win') {
          addNoise('highpass', 3600, 0, 0.011, 0.26);
          addNoise('bandpass', 2600, 2.8, 0.014, 0.20);
          addTone('sine', 740, 380, 0.022, 0.13);
          addTone('triangle', 659.25, 659.25, 0.16, 0.09, 0.03);
          addTone('triangle', 783.99, 783.99, 0.18, 0.09, 0.08);
          addTone('triangle', 1046.5, 1046.5, 0.24, 0.09, 0.135);
        } else if (kind === 'threat') {
          // Light crisp double-tick (capture/check feel)
          addNoise('highpass', 3800, 0, 0.010, 0.28);
          addNoise('bandpass', 2900, 3.0, 0.013, 0.22);
          addTone('sine', 820, 420, 0.022, 0.14);
          addNoise('highpass', 4600, 0, 0.008, 0.18, 0.016);
        } else if (kind === 'pass') {
          addNoise('highpass', 3000, 0, 0.008, 0.14);
          addTone('sine', 580, 440, 0.016, 0.08);
        } else if (kind === 'undo') {
          addNoise('highpass', 3600, 0, 0.007, 0.12);
          addTone('sine', 620, 780, 0.014, 0.07);
        } else {
          // Light, bright crisp wood tap
          addNoise('highpass', 3400, 0, 0.009, 0.26);
          addNoise('bandpass', 2400, 3.0, 0.013, 0.22);
          addTone('sine', 680, 340, 0.020, 0.13);
        }
      };

      if (audioCtx.state === 'suspended' && typeof audioCtx.resume === 'function') {
        audioCtx.resume().then(fire).catch(() => {});
      } else {
        fire();
      }
    } catch (e) { /* noop */ }
  }

  function playReviewMoveSfx(stepIdx, throttled = false) {
    if (!currentReviewMatch || !Array.isArray(currentReviewMatch.moves)) return;
    if (stepIdx < 0 || stepIdx >= currentReviewMatch.moves.length) {
      playMoveSfx('undo', throttled);
      return;
    }
    const m = currentReviewMatch.moves[stepIdx];
    if (!m) return;
    if (m.isSkippedTurn || m.r === null) { playMoveSfx('pass', throttled); return; }
    if (m.classification === 'brilliant' || (m.gridAfter && check4InARow(m.gridAfter))) {
      playMoveSfx('win', throttled);
      return;
    }
    if (m.gridAfter && stepIdx > 0 && currentReviewMatch.moves[stepIdx - 1]?.gridAfter) {
      let gained3 = m._gained3;
      if (typeof gained3 !== 'boolean') {
        if (!sfxBoardPrev) sfxBoardPrev = new EngineBoard();
        if (!sfxBoardCur) sfxBoardCur = new EngineBoard();
        sfxBoardPrev.loadFromMatrix(currentReviewMatch.moves[stepIdx - 1].gridAfter);
        sfxBoardCur.loadFromMatrix(m.gridAfter);
        gained3 = m.player === RED ? (sfxBoardCur.red3Runs > sfxBoardPrev.red3Runs) : (sfxBoardCur.yel3Runs > sfxBoardPrev.yel3Runs);
        m._gained3 = gained3;
      }
      if (gained3) { playMoveSfx('threat', throttled); return; }
    }
    playMoveSfx('move', throttled);
  }

  function playThreatCue() {
    if (!isSoundEnabled) return;
    playBeep(620, 0.06, 'sine');
    setTimeout(() => playBeep(840, 0.07, 'sine'), 70);
  }

  function playTurn20Cue() {
    if (!isSoundEnabled) return;
    playBeep(523, 0.08, 'triangle');
    setTimeout(() => playBeep(659, 0.09, 'triangle'), 95);
    setTimeout(() => playBeep(784, 0.12, 'triangle'), 190);
  }

  function toggleAudioSound() {
    isSoundEnabled = !isSoundEnabled;
    if (!isSoundEnabled) stopAllActiveAudio();
    document.getElementById('sound-icon-on').classList.toggle('hidden', !isSoundEnabled);
    document.getElementById('sound-icon-off').classList.toggle('hidden', isSoundEnabled);
    showToast(isSoundEnabled ? 'Alarm jam aktif' : 'Alarm jam dimatikan (suara pion tetap aktif)');
  }

  // Buka AudioContext pada interaksi pertama agar suara pion tidak terblokir browser
  (function unlockAudioOnFirstGesture() {
    const unlock = () => {
      try { initAudioContext(); } catch (e) { /* noop */ }
      if (audioCtx && audioCtx.state === 'running') {
        document.removeEventListener('pointerdown', unlock, true);
        document.removeEventListener('keydown', unlock, true);
      }
    };
    document.addEventListener('pointerdown', unlock, true);
    document.addEventListener('keydown', unlock, true);
  })();

  // ── Inisialisasi Papan Utama ──────────────────────────────────────────────
  function initBoardDOM() {
    const colCoords = document.getElementById('coord-cols');
    const rowCoords = document.getElementById('coord-rows');
    colCoords.innerHTML = '';
    rowCoords.innerHTML = '';
    const colFrag = document.createDocumentFragment();
    const rowFrag = document.createDocumentFragment();
    for (let i = 1; i <= 9; i++) {
      const cDiv = document.createElement('div'); cDiv.className = 'coord-label'; cDiv.textContent = COORD_FILES[i - 1]; colFrag.appendChild(cDiv);
      const rDiv = document.createElement('div'); rDiv.className = 'coord-label'; rDiv.textContent = i; rowFrag.appendChild(rDiv);
    }
    colCoords.appendChild(colFrag);
    rowCoords.appendChild(rowFrag);
    populateAllBoardCoords();

    const container = document.getElementById('grid-container');
    container.innerHTML = '';
    const gridFrag = document.createDocumentFragment();
    boardCellElements = [];
    boardCellStates = [];

    for (let r = 0; r < 9; r++) {
      boardCellElements[r] = [];
      boardCellStates[r] = [];
      for (let c = 0; c < 9; c++) {
        const val = BOARD_DATA[r][c];
        const btn = document.createElement('button');
        btn.className = 'board-cell';
        btn.dataset.row = r;
        btn.dataset.col = c;
        btn.dataset.val = val;
        btn.textContent = val;
        btn.onclick = () => onCellClicked(r, c);
        gridFrag.appendChild(btn);
        boardCellElements[r][c] = btn;
        boardCellStates[r][c] = '';
      }
    }
    container.appendChild(gridFrag);

    mainFactorButtons = Array.from(document.querySelectorAll('#factor-track .factor-btn'));
    updatePlayerLabels();
    updateUI();
    showStartOverlay();
  }

  function showToast(msg) {
    const toast = document.getElementById('toast');
    document.getElementById('toast-msg').textContent = msg;
    toast.classList.add('visible');
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => toast.classList.remove('visible'), 2500);
  }

  function setGameMode(mode) {
    gameMode = mode;
    document.getElementById('btn-mode-ai').classList.toggle('active', mode === 'ai');
    document.getElementById('btn-mode-pvp').classList.toggle('active', mode === 'pvp');
    setEngineTelemetry(false, 'Mesin Apex siap', '-');
    restartGame();
  }

  function setClockMode(mode) {
    clockMode = mode;
    document.getElementById('btn-clock-timed').classList.toggle('active', mode === 'timed');
    document.getElementById('btn-clock-untimed').classList.toggle('active', mode === 'untimed');
    document.getElementById('timers-grid-row').classList.toggle('hidden', mode === 'untimed');
    document.getElementById('progress-track-row').classList.toggle('hidden', mode === 'untimed');
    document.getElementById('btn-toggle-pause').classList.toggle('hidden', mode === 'untimed');
    document.getElementById('btn-skip-think').classList.toggle('hidden', mode === 'untimed');
    const undoBtn = document.getElementById('btn-undo-move');
    if (undoBtn) undoBtn.classList.toggle('hidden', mode !== 'untimed');

    if (isGameStarted && !isGameOver) {
      if (mode === 'untimed') {
        clearInterval(timerInterval);
        stopAllActiveAudio();
        currentPhase = 'MOVE';
        updateTimerUI();
        updateLockOverlay();
        updateUI();
        if (isAITurn() && !aiMoveExecutedThisTurn) {
          if (aiPendingMove) executePlannedAIMove();
          else if (!aiSearchInFlight) requestAISearch(false);
        }
      } else {
        startTurnClock();
      }
    } else {
      updateTimerUI();
      updateLockOverlay();
    }
    showToast(mode === 'untimed' ? 'Mode bebas waktu aktif' : 'Jam lomba 23+7 detik aktif');
  }

  function setStarter(choice) {
    aiStarter = choice;
    document.getElementById('btn-start-player').classList.toggle('active', choice === 'player');
    document.getElementById('btn-start-bot').classList.toggle('active', choice === 'bot');
    document.getElementById('btn-start-random').classList.toggle('active', choice === 'random');
  }

  function loadSavedBotElo() {
    try {
      const v = parseInt(localStorage.getItem(BOT_ELO_STORAGE_KEY), 10);
      if (v >= 800 && v <= 2600) return Math.round(v / 100) * 100;
    } catch (e) { /* noop */ }
    return 1600;
  }

  function getEloDescription(elo) {
    if (elo >= 2600) return 'Apex Penuh (Maksimal). Pencarian Kedalaman 11-12, buku pembukaan S-tier, dan taktik diam darurat.';
    if (elo >= 2400) return 'Level Grandmaster Apex. Buku pembukaan elit dan kalkulasi dalam dengan kesalahan sangat minim.';
    if (elo >= 2000) return 'Setara Finalis. Pembukaan turnamen tajam, jarang blunder, dan kuat menghitung deret tiga Giliran 20.';
    if (elo >= 1600) return 'Setara Semifinalis. Memakai pembukaan turnamen dan bermain rapat di tengah, sesekali lengah di pertengahan laga.';
    if (elo >= 1200) return 'Pembukaan kreatif dan bervariasi ala klub. Menutup ancaman 1 langkah, tapi masih bisa dijebak garpu dan putus faktor prima.';
    return 'Pembukaan sangat kreatif dan acak di seluruh papan. Sering lengah pada faktor pembagi; cocok untuk melatih adik mencari celah.';
  }

  const BOT_PERSONA_BY_TIER = {
    'Pemula':          { name: 'James',  shortTier: 'Pemula',          avatar: 'assets/bots/james.png' },
    'Pemain Klub':     { name: 'Leo',    shortTier: 'Pemain Klub',     avatar: 'assets/bots/leo.png' },
    'Semifinalis':     { name: 'Maya',   shortTier: 'Semifinalis',     avatar: 'assets/bots/maya.png' },
    'Finalis':         { name: 'Anna',   shortTier: 'Finalis',         avatar: 'assets/bots/anna.png' },
    'Master Nasional': { name: 'Raka',   shortTier: 'Master Nasional', avatar: 'assets/bots/raka.png' },
    'Grandmaster':     { name: 'Nadia',  shortTier: 'Grandmaster',     avatar: 'assets/bots/nadia.png' },
    'Super GM':        { name: 'Viktor', shortTier: 'Super GM',        avatar: 'assets/bots/viktor.png' },
    'Apex Penuh':      { name: 'Orion',  shortTier: 'Apex',            avatar: 'assets/bots/orion.png' }
  };

  function getBotPersona(elo) {
    const prof = getEloProfile(elo);
    const meta = BOT_PERSONA_BY_TIER[prof.tier] || { name: 'Orion', shortTier: prof.tier, avatar: 'assets/bots/orion.png' };
    return {
      elo: prof.elo,
      tier: prof.tier,
      shortTier: meta.shortTier,
      name: meta.name,
      avatar: meta.avatar,
      tag: `${prof.elo} · ${meta.shortTier}`,
      full: `${meta.name} (${prof.elo} · ${meta.shortTier})`
    };
  }

  function getBotDisplayName(elo) {
    return getBotPersona(elo).name;
  }

  function getBotShortName() {
    return getBotPersona(botElo).name;
  }

  function getMatchBotInfo(match) {
    if (!match || match.gameMode !== 'ai') return null;
    let elo = Number(match.botElo);
    if (!Number.isFinite(elo) || elo <= 0) {
      const botRaw = match.aiStartedAsRed ? (match.p1Title || '') : (match.p2Title || '');
      const parsed = botRaw.match(/(\d{3,4})/);
      if (parsed) elo = parseInt(parsed[1], 10);
      else if (/apex/i.test(botRaw)) elo = 2600;
    }
    if (!Number.isFinite(elo) || elo <= 0) {
      return { elo: 2600, tier: 'Apex Penuh', shortTier: 'Apex', name: 'Orion', avatar: 'assets/bots/orion.png', tag: '2600 · Apex', withElo: 'Orion (2600 · Apex)' };
    }
    const p = getBotPersona(elo);
    return { elo: p.elo, tier: p.tier, shortTier: p.shortTier, name: p.name, avatar: p.avatar, tag: p.tag, withElo: p.full };
  }

  function getMatchDisplayPlayers(match) {
    if (!match || match.gameMode !== 'ai') {
      return {
        p1: match?.p1Title || 'Pemain 1 (Merah)',
        p2: match?.p2Title || 'Pemain 2 (Kuning)',
        winnerName: match?.winnerName || (match?.winner === RED ? 'Merah' : (match?.winner === YELLOW ? 'Kuning' : 'Seri')),
        botInfo: null
      };
    }
    const botInfo = getMatchBotInfo(match);
    const botRedLabel = `${botInfo.withElo} (Merah)`;
    const botYelLabel = `${botInfo.withElo} (Kuning)`;
    const p1 = match.aiStartedAsRed ? botRedLabel : 'Kamu (Merah)';
    const p2 = match.aiStartedAsRed ? 'Kamu (Kuning)' : botYelLabel;
    let winnerName = 'Seri';
    if (match.winner === RED) winnerName = match.aiStartedAsRed ? `${botInfo.name}` : 'Kamu (Merah)';
    else if (match.winner === YELLOW) winnerName = match.aiStartedAsRed ? 'Kamu (Kuning)' : `${botInfo.name}`;
    return { p1, p2, winnerName, botInfo };
  }

  function setBotElo(val, silent = false) {
    const prof = getEloProfile(parseInt(val, 10) || 1600);
    const persona = getBotPersona(prof.elo);
    botElo = prof.elo;
    try { localStorage.setItem(BOT_ELO_STORAGE_KEY, String(botElo)); } catch (e) { /* noop */ }

    const sSlider = document.getElementById('start-elo-slider');
    const sideSlider = document.getElementById('side-elo-slider');
    if (sSlider) sSlider.value = String(botElo);
    if (sideSlider) sideSlider.value = String(botElo);

    const eloNum = document.getElementById('start-elo-num');
    if (eloNum) eloNum.textContent = String(botElo);
    const sideBadge = document.getElementById('side-elo-badge');
    if (sideBadge) sideBadge.textContent = persona.full;

    const desc = document.getElementById('start-elo-desc');
    if (desc) desc.textContent = getEloDescription(botElo);

    const startAvatar = document.getElementById('start-bot-avatar');
    if (startAvatar) {
      startAvatar.src = persona.avatar;
      startAvatar.alt = persona.name;
    }
    const vsAvatar = document.getElementById('start-vs-avatar');
    if (vsAvatar) {
      vsAvatar.src = persona.avatar;
      vsAvatar.alt = persona.name;
    }
    const heroName = document.getElementById('start-bot-hero-name');
    if (heroName) {
      heroName.innerHTML = `${escapeHtml(persona.name)} <span class="bot-elo-chip mono">${escapeHtml(persona.tag)}</span>`;
    }
    if (!isGameStarted && gameMode === 'ai') {
      const lbl = document.getElementById('start-mode-label');
      const mdesc = document.getElementById('start-mode-desc');
      if (lbl) lbl.textContent = `Kamu vs ${persona.name}`;
      if (mdesc) mdesc.textContent = persona.tag;
    }
    document.querySelectorAll('.bot-pick-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.tier === prof.tier);
    });

    const startBotBtn = document.getElementById('btn-start-bot');
    if (startBotBtn) startBotBtn.textContent = persona.name;

    updatePlayerLabels();
    if (!silent && isGameStarted && !isGameOver && gameMode === 'ai') {
      showToast(`Lawan diganti ke ${persona.full}.`);
    }
  }

  function hideStartOverlay() {
    const ov = document.getElementById('start-overlay');
    if (ov) ov.classList.add('hidden');
    const mv = document.getElementById('main-board-view');
    if (mv) mv.classList.remove('is-pregame');
  }

  function showStartOverlay() {
    const overlay = document.getElementById('start-overlay');
    const mv = document.getElementById('main-board-view');
    const kicker = document.getElementById('start-kicker');
    const label = document.getElementById('start-mode-label');
    const desc = document.getElementById('start-mode-desc');
    const vsRow = document.getElementById('start-vs-row');
    const whoRow = document.getElementById('who-starts-row');
    const eloGroup = document.getElementById('elo-picker-group');
    const pvpNote = document.getElementById('pregame-pvp-note');
    const sideEloRow = document.getElementById('side-elo-row');
    const persona = getBotPersona(botElo);

    if (mv) mv.classList.add('is-pregame');
    if (gameMode === 'ai') {
      kicker.textContent = 'Siap Bertanding';
      label.textContent = `Kamu vs ${persona.name}`;
      desc.textContent = persona.tag;
      if (vsRow) vsRow.classList.remove('hidden');
      const vsAv = document.getElementById('start-vs-avatar');
      if (vsAv) { vsAv.src = persona.avatar; vsAv.alt = persona.name; }
      whoRow.style.display = 'flex';
      if (eloGroup) eloGroup.style.display = 'flex';
      if (pvpNote) pvpNote.classList.add('hidden');
      if (sideEloRow) sideEloRow.style.display = 'flex';
    } else {
      kicker.textContent = 'Papan Lokal';
      label.textContent = 'Pemain 1 vs Pemain 2';
      desc.textContent = '7 menit + 3 menit tambahan';
      if (vsRow) vsRow.classList.add('hidden');
      whoRow.style.display = 'none';
      if (eloGroup) eloGroup.style.display = 'none';
      if (pvpNote) pvpNote.classList.remove('hidden');
      if (sideEloRow) sideEloRow.style.display = 'none';
    }
    overlay.classList.remove('hidden');
  }

  function startGame() {
    isGameStarted = true;
    hideStartOverlay();
    if (gameMode === 'ai') ensureGameWorker();

    let goFirst;
    if (gameMode !== 'ai') goFirst = 'player';
    else if (aiStarter === 'random') goFirst = Math.random() < 0.5 ? 'player' : 'bot';
    else goFirst = aiStarter;

    aiStartedAsRed = (gameMode === 'ai' && goFirst === 'bot');
    currentPlayer = RED;

    const starterName = aiStartedAsRed ? getBotShortName() : 'Pemain 1';
    playBeep(660, 0.12, 'triangle');
    showToast(`Laga dimulai. ${starterName} jalan duluan sebagai Merah.`);

    updatePlayerLabels();
    updateUI();
    startTurnClock();
  }

  function restartGame() {
    showPageView('play');
    clearInterval(timerInterval);
    stopAllActiveAudio();
    stopBackgroundPondering();
    clearCoachAlert();
    aiSearchId++;
    aiSearchInFlight = false;
    aiPendingMove = null;
    aiMoveExecutedThisTurn = false;

    grid = createEmptyGrid();
    redFactor = null;
    yellowFactor = null;
    currentPlayer = RED;
    turnCount = 1;
    redMarksLeft = 16;
    yellowMarksLeft = 16;
    redForfeited = 0;
    yellowForfeited = 0;
    redWarnings = 0;
    yellowWarnings = 0;

    isGameOver = false;
    isGameStarted = false;
    isOvertime = false;
    isRematchPending = false;
    aiStartedAsRed = false;
    aiStandingUsed = false;

    pendingFirstTurnStage = 'red_factor';
    targetProduct = null;
    winningLine = [];
    lastMoveCoord = null;
    pawnMovedThisTurn = false;
    preMoveFactor = null;
    isTimerPaused = false;
    currentMatchMoves = [];
    undoStack = [];
    lastFinishedMatch = null;
    clearCoachAlert();

    document.getElementById('btn-toggle-pause').textContent = 'Jeda';
    document.getElementById('game-over-modal').classList.add('hidden');
    document.getElementById('move-log').innerHTML = '<div class="log-empty">Pilih mode dan tekan Mulai Laga.</div>';
    setEngineTelemetry(false, 'Mesin Apex siap', '-');

    currentPhase = clockMode === 'untimed' ? 'MOVE' : 'THINK';
    phaseTimeRemaining = 23;
    updatePlayerLabels();
    updateUI();
    updateTimerUI();
    updateLockOverlay();
    showStartOverlay();
  }

  function isAITurn() {
    if (gameMode !== 'ai') return false;
    return aiStartedAsRed ? (currentPlayer === RED) : (currentPlayer === YELLOW);
  }

  function setAvatarEl(el, info) {
    if (!el) return;
    if (info && info.avatar) {
      el.src = info.avatar;
      el.alt = info.name || 'Bot';
      el.classList.remove('hidden');
    } else {
      if (typeof el.removeAttribute === 'function') el.removeAttribute('src');
      else el.src = '';
      el.alt = '';
      el.classList.add('hidden');
    }
  }

  function updatePlayerLabels() {
    const p1Label = document.getElementById('p1-label');
    const p1Badge = document.getElementById('p1-type-badge');
    const p2Label = document.getElementById('p2-label');
    const p2Badge = document.getElementById('p2-type-badge');
    const p1Av = document.getElementById('p1-avatar');
    const p2Av = document.getElementById('p2-avatar');

    if (gameMode === 'pvp') {
      p1Label.textContent = 'Pemain 1 (Merah)'; p1Badge.textContent = 'Pemain'; p1Badge.className = 'player-tag';
      p2Label.textContent = 'Pemain 2 (Kuning)'; p2Badge.textContent = 'Pemain'; p2Badge.className = 'player-tag';
      setAvatarEl(p1Av, null);
      setAvatarEl(p2Av, null);
    } else if (aiStartedAsRed) {
      const persona = getBotPersona(botElo);
      const bTag = botElo >= 2600 ? 'Apex 2600' : `ELO ${botElo}`;
      p1Label.textContent = `${persona.name} (Merah)`; p1Badge.textContent = bTag; p1Badge.className = 'player-tag bot-tag';
      p2Label.textContent = 'Kamu (Kuning)'; p2Badge.textContent = 'Pemain'; p2Badge.className = 'player-tag';
      setAvatarEl(p1Av, persona);
      setAvatarEl(p2Av, null);
    } else {
      const persona = getBotPersona(botElo);
      const bTag = botElo >= 2600 ? 'Apex 2600' : `ELO ${botElo}`;
      p1Label.textContent = 'Kamu (Merah)'; p1Badge.textContent = 'Pemain'; p1Badge.className = 'player-tag';
      p2Label.textContent = `${persona.name} (Kuning)`; p2Badge.textContent = bTag; p2Badge.className = 'player-tag bot-tag';
      setAvatarEl(p1Av, null);
      setAvatarEl(p2Av, persona);
    }
  }

  // ── Siklus Jam & Giliran ──────────────────────────────────────────────────
  function startTurnClock() {
    if (!isGameStarted) return;
    clearInterval(timerInterval);
    stopAllActiveAudio();

    pawnMovedThisTurn = false;
    aiPendingMove = null;
    aiMoveExecutedThisTurn = false;
    aiMoveExecutionSecond = Math.floor(Math.random() * 3) + 4;
    preMoveFactor = currentPlayer === RED ? redFactor : yellowFactor;

    if (clockMode === 'untimed') {
      currentPhase = 'MOVE';
      phaseTimeRemaining = 0;
      updateTimerUI();
      updateLockOverlay();
      updateUI();
      if (isAITurn() && !isGameOver) requestAISearch(false);
      else if (gameMode === 'ai') startBackgroundPondering();
      return;
    }

    currentPhase = 'THINK';
    phaseTimeRemaining = 23;
    playLongHighStartCue();
    updateTimerUI();
    updateLockOverlay();
    updateUI();

    if (isAITurn() && !isGameOver) requestAISearch(false);
    else if (gameMode === 'ai') startBackgroundPondering();

    timerInterval = setInterval(() => {
      if (isGameOver || isTimerPaused) return;
      phaseTimeRemaining--;

      if (currentPhase === 'THINK') {
        if (phaseTimeRemaining <= 0) enterMovingPhase();
        else updateTimerUI();
      } else if (currentPhase === 'MOVE') {
        if (isAITurn()) {
          if (phaseTimeRemaining <= aiMoveExecutionSecond && !aiMoveExecutedThisTurn) {
            executePlannedAIMove();
          }
          if (phaseTimeRemaining <= 0) handleAIMovingPhaseEnd();
          else updateTimerUI();
        } else {
          if (phaseTimeRemaining <= 0) handleMovingPhaseTimeout();
          else updateTimerUI();
        }
      }
    }, 1000);
  }

  function enterMovingPhase() {
    currentPhase = 'MOVE';
    phaseTimeRemaining = 7;
    if (!isAITurn()) moveWindowEnteredAt = Date.now();
    stopAllActiveAudio();
    playLongLowActionAlert();
    updateTimerUI();
    updateLockOverlay();
    updateUI();
    if (isAITurn() && !isGameOver) {
      showToast(`Jendela gerak ${getBotShortName()} aktif (7 detik)`);
    } else {
      showToast(`${currentPlayer === RED ? 'Merah' : 'Kuning'}: papan dibuka (7 detik untuk melangkah)`);
    }
  }

  function skipToMovingPhase() {
    if (!isGameStarted || isGameOver || clockMode === 'untimed' || currentPhase !== 'THINK') return;
    if (isAITurn() && aiWorker && aiSearchInFlight) {
      aiWorker.postMessage({ type: 'stopSearch' });
    }
    enterMovingPhase();
  }

  function toggleTimer() {
    if (!isGameStarted || isGameOver || clockMode === 'untimed') return;
    isTimerPaused = !isTimerPaused;
    document.getElementById('btn-toggle-pause').textContent = isTimerPaused ? 'Lanjut' : 'Jeda';
    showToast(isTimerPaused ? 'Jam dijeda' : 'Jam dilanjutkan');
  }

  function updateLockOverlay() {
    const pill = document.getElementById('board-lock-status-badge');
    const txt = document.getElementById('board-lock-text');
    const skipBtn = document.getElementById('btn-skip-think');

    if (clockMode === 'untimed') {
      pill.classList.add('unlocked');
      txt.textContent = isAITurn() ? 'Bebas · Giliran Bot' : 'Bebas · Papan Terbuka';
      skipBtn.disabled = true;
      skipBtn.textContent = 'Mode Bebas';
      return;
    }

    if (currentPhase === 'THINK') {
      pill.classList.remove('unlocked');
      txt.textContent = 'Terkunci · Waktu Berpikir';
      skipBtn.disabled = !isGameStarted || isGameOver;
      skipBtn.textContent = isAITurn() ? 'Lewati Pikir Bot' : 'Siap Gerak';
    } else {
      pill.classList.add('unlocked');
      txt.textContent = 'Terbuka · Jendela Gerak';
      skipBtn.disabled = true;
      skipBtn.textContent = isAITurn() ? 'Bot Melangkah (7d)' : 'Jendela Gerak (7d)';
    }
  }

  function updateTimerUI() {
    const pill = document.getElementById('current-phase-pill');
    if (clockMode === 'untimed') {
      pill.className = 'phase-badge is-move';
      pill.textContent = 'Bebas';
      return;
    }

    const thinkVal = document.getElementById('think-timer-val');
    const moveVal = document.getElementById('move-timer-val');
    const thinkBox = document.getElementById('think-phase-box');
    const moveBox = document.getElementById('move-phase-box');
    const bar = document.getElementById('phase-progress-bar');

    if (currentPhase === 'THINK') {
      thinkVal.textContent = phaseTimeRemaining;
      moveVal.textContent = 7;
      thinkBox.className = 'timer-box active-think';
      moveBox.className = 'timer-box';
      pill.className = 'phase-badge';
      pill.textContent = `Pikir · ${phaseTimeRemaining}d`;
      bar.style.width = `${(phaseTimeRemaining / 23) * 100}%`;
      bar.className = 'progress-fill';
    } else {
      thinkVal.textContent = 0;
      moveVal.textContent = phaseTimeRemaining;
      thinkBox.className = 'timer-box';
      const urgent = phaseTimeRemaining <= 3;
      moveBox.className = urgent ? 'timer-box active-urgent' : 'timer-box active-move';
      pill.className = urgent ? 'phase-badge is-urgent' : 'phase-badge is-move';
      pill.textContent = `Gerak · ${phaseTimeRemaining}d`;
      bar.style.width = `${(phaseTimeRemaining / 7) * 100}%`;
      bar.className = urgent ? 'progress-fill is-urgent' : 'progress-fill is-move';
    }
  }

  // ── Pencarian & Eksekusi Bot Apex ─────────────────────────────────────────
  function requestAISearch(urgentSync = false) {
    if (isGameOver || !isAITurn()) return;
    stopBackgroundPondering();

    const aiPlayer = aiStartedAsRed ? RED : YELLOW;
    const aiCurFac = aiStartedAsRed ? redFactor : yellowFactor;
    const oppFac = aiStartedAsRed ? yellowFactor : redFactor;
    const aiWarns = aiPlayer === RED ? redWarnings : yellowWarnings;

    const isTurn1Open = (turnCount === 1 && (redFactor === null || yellowFactor === null));
    const eloProf = getEloProfile(botElo);
    // Keep bot strength consistent across devices: rated bots get a generous safety cap to finish their
    // exact prof.depth, and 2600 Apex gets enough room in its worker to reach at least D8 (and up to D11-12).
    const budgetMs = urgentSync
      ? 380
      : (!eloProf.isFullApex
          ? (eloProf.elo >= 2200 ? 5500 : (eloProf.elo >= 1600 ? 3200 : 1800))
          : (clockMode === 'untimed'
              ? (IS_LOW_END ? 3200 : 1800)
              : (IS_LOW_END ? 9500 : 6500)));

    const params = isTurn1Open
      ? { timeLimitMs: urgentSync ? 300 : 800, searchDepth: 7, targetElo: botElo }
      : {
          grid: cloneGrid(grid),
          player: aiPlayer,
          curFac: aiCurFac,
          oppFac: oppFac,
          turnCount,
          redMarksLeft,
          yellowMarksLeft,
          isOvertime,
          timeLimitMs: budgetMs,
          maxDepth: !eloProf.isFullApex ? eloProf.depth : (clockMode === 'timed' ? 12 : 11),
          minDepth: eloProf.isFullApex ? 8 : 0,
          canStandingExploit: (eloProf.allowStanding && !aiStandingUsed && aiWarns === 0),
          useBook: true,
          targetElo: botElo
        };

    const w = urgentSync ? null : ensureGameWorker();
    if (!w) {
      configureMemory(false);
      setEngineTelemetry(true, `${getBotShortName()} menghitung...`, '...');
      const result = isTurn1Open
        ? findBestTurn1Opening(params.timeLimitMs, params.searchDepth, params.targetElo)
        : findBestMove(params);
      aiPendingMove = result;
      aiSearchInFlight = false;
      if (result) {
        const tag = result.fromBook ? `Buku · D${result.depth}` : `D${result.depth} · ${formatNodes(result.nodes)}`;
        setEngineTelemetry(false, 'Mesin Apex siap', tag);
      }
      if (clockMode === 'untimed' && !aiMoveExecutedThisTurn) {
        setTimeout(() => executePlannedAIMove(), 220);
      }
      return;
    }

    aiSearchId++;
    aiSearchInFlight = true;
    setEngineTelemetry(true, `${getBotShortName()} menghitung...`, 'Mencari');
    w.postMessage({
      id: aiSearchId,
      type: isTurn1Open ? 'turn1' : 'move',
      params
    });
  }

  function executePlannedAIMove() {
    if (aiMoveExecutedThisTurn || isGameOver || !isAITurn()) return;
    if (!aiPendingMove && aiSearchInFlight && clockMode === 'timed' && phaseTimeRemaining > 2) return;
    if (!aiPendingMove) requestAISearch(true);
    if (!aiPendingMove) return;

    const aiPlayer = aiStartedAsRed ? RED : YELLOW;

    if (aiPendingMove.isOpeningTurn1) {
      // Lock the opener's strong factor (f1) on the AI's own side so the opponent must move f2 on Turn 2
      if (aiPlayer === YELLOW) {
        yellowFactor = aiPendingMove.f1;
        redFactor = aiPendingMove.f2;
      } else {
        redFactor = aiPendingMove.f1;
        yellowFactor = aiPendingMove.f2;
      }
      targetProduct = aiPendingMove.prod;
      pendingFirstTurnStage = 'place_mark';
      pawnMovedThisTurn = true;
      aiMoveExecutedThisTurn = true;
      updateUI();
      const targetCell = aiPendingMove.cell;
      setTimeout(() => {
        if (!isGameOver && isAITurn()) applyAIMarker(targetCell.r, targetCell.c, aiPlayer);
      }, 320);
      return;
    }

    if (aiPendingMove.isStandingExploit) {
      pawnMovedThisTurn = false;
      aiMoveExecutedThisTurn = true;
      showToast(`${getBotShortName()} menahan posisi pion (langkah diam darurat).`);
      updateUI();
      if (clockMode === 'untimed') {
        setTimeout(() => handleAIMovingPhaseEnd(), 400);
      }
      return;
    }

    if (aiPendingMove.cell) {
      if (aiStartedAsRed) redFactor = aiPendingMove.factor;
      else yellowFactor = aiPendingMove.factor;
      targetProduct = aiPendingMove.product;
      pawnMovedThisTurn = true;
      aiMoveExecutedThisTurn = true;
      updateUI();
      const targetCell = aiPendingMove.cell;
      setTimeout(() => {
        if (!isGameOver && isAITurn()) applyAIMarker(targetCell.r, targetCell.c, aiPlayer);
      }, 320);
    }
  }

  function captureUndoSnapshot(overrideRedFac = redFactor, overrideYelFac = yellowFactor) {
    const logEl = document.getElementById('move-log');
    return {
      grid: cloneGrid(grid),
      redFactor: overrideRedFac,
      yellowFactor: overrideYelFac,
      currentPlayer,
      turnCount,
      redMarksLeft,
      yellowMarksLeft,
      redForfeited,
      yellowForfeited,
      redWarnings,
      yellowWarnings,
      isOvertime,
      aiStandingUsed,
      pendingFirstTurnStage: (turnCount === 1 && (overrideRedFac === null || overrideYelFac === null)) ? 'red_factor' : 'place_mark',
      lastMoveCoord: lastMoveCoord ? { r: lastMoveCoord.r, c: lastMoveCoord.c } : null,
      movesLen: currentMatchMoves.length,
      logHtml: logEl ? logEl.innerHTML : ''
    };
  }

  function updateUndoButtonUI() {
    const btn = document.getElementById('btn-undo-move');
    if (!btn) return;
    const isUntimed = clockMode === 'untimed';
    btn.classList.toggle('hidden', !isUntimed);
    if (!isUntimed) return;
    const hasUnplacedShift = isGameStarted && !isGameOver && !isAITurn() && (
      pawnMovedThisTurn || (turnCount === 1 && (redFactor !== null || yellowFactor !== null))
    );
    const humanSide = aiStartedAsRed ? YELLOW : RED;
    const hasRollbackTarget = isGameStarted && !isGameOver && undoStack.length > 0 && (
      gameMode !== 'ai' || undoStack.some(s => s.currentPlayer === humanSide)
    );
    btn.disabled = !(hasUnplacedShift || hasRollbackTarget);
  }

  function undoLastMove() {
    if (!isGameStarted || isGameOver) return;
    if (clockMode !== 'untimed') {
      showToast('Batal 1 hanya tersedia di mode Bebas.');
      return;
    }

    if (!isAITurn()) {
      if (turnCount === 1 && (redFactor !== null || yellowFactor !== null)) {
        if (pendingFirstTurnStage === 'place_mark') {
          yellowFactor = null;
          targetProduct = null;
          pendingFirstTurnStage = 'yellow_factor';
          pawnMovedThisTurn = false;
        } else if (pendingFirstTurnStage === 'yellow_factor') {
          redFactor = null;
          pendingFirstTurnStage = 'red_factor';
        }
        clearCoachAlert();
        playMoveSfx('move', true);
        updateUI();
        return;
      }
      if (pawnMovedThisTurn && turnCount > 1) {
        if (currentPlayer === RED) redFactor = preMoveFactor;
        else yellowFactor = preMoveFactor;
        targetProduct = null;
        pawnMovedThisTurn = false;
        clearCoachAlert();
        playMoveSfx('move', true);
        updateUI();
        return;
      }
    }

    if (undoStack.length === 0) {
      showToast('Belum ada langkah untuk dibatalkan.');
      return;
    }

    let snap = null;
    if (gameMode === 'ai') {
      const humanSide = aiStartedAsRed ? YELLOW : RED;
      let targetIdx = -1;
      for (let i = undoStack.length - 1; i >= 0; i--) {
        if (undoStack[i].currentPlayer === humanSide) { targetIdx = i; break; }
      }
      if (targetIdx === -1) {
        showToast('Belum ada langkahmu untuk dibatalkan.');
        return;
      }
      snap = undoStack[targetIdx];
      undoStack.length = targetIdx;
    } else {
      snap = undoStack.pop();
    }

    stopBackgroundPondering();
    clearCoachAlert();
    aiSearchId++;
    aiSearchInFlight = false;
    aiPendingMove = null;
    aiMoveExecutedThisTurn = false;

    grid = cloneGrid(snap.grid);
    redFactor = snap.redFactor;
    yellowFactor = snap.yellowFactor;
    currentPlayer = snap.currentPlayer;
    turnCount = snap.turnCount;
    redMarksLeft = snap.redMarksLeft;
    yellowMarksLeft = snap.yellowMarksLeft;
    redForfeited = snap.redForfeited;
    yellowForfeited = snap.yellowForfeited;
    redWarnings = snap.redWarnings;
    yellowWarnings = snap.yellowWarnings;
    isOvertime = snap.isOvertime;
    aiStandingUsed = snap.aiStandingUsed;
    pendingFirstTurnStage = snap.pendingFirstTurnStage;
    lastMoveCoord = snap.lastMoveCoord ? { r: snap.lastMoveCoord.r, c: snap.lastMoveCoord.c } : null;
    winningLine = [];
    targetProduct = null;
    pawnMovedThisTurn = false;
    preMoveFactor = currentPlayer === RED ? redFactor : yellowFactor;
    currentMatchMoves.length = snap.movesLen;

    const logEl = document.getElementById('move-log');
    if (logEl) logEl.innerHTML = snap.logHtml || '<div class="log-empty">Laga dimulai.</div>';

    setEngineTelemetry(false, 'Mesin Apex siap', '-');
    playMoveSfx('move', true);
    updateUI();
    updateLockOverlay();
    if (mainLiveEvalEnabled) triggerMainLiveEval();
    showToast('Langkah terakhir dibatalkan.');
  }

  function applyAIMarker(r, c, player) {
    const prevRf = (turnCount === 1) ? null : (player === RED && preMoveFactor !== null ? preMoveFactor : redFactor);
    const prevYf = (turnCount === 1) ? null : (player === YELLOW && preMoveFactor !== null ? preMoveFactor : yellowFactor);
    undoStack.push(captureUndoSnapshot(prevRf, prevYf));
    grid[r][c] = player;
    lastMoveCoord = { r, c };
    playMoveSfx(check4InARow(grid) ? 'win' : 'move');

    if (player === RED) redMarksLeft--;
    else yellowMarksLeft--;

    logMove(player, r, c, targetProduct);
    targetProduct = null;
    updateUI();

    const win = check4InARow(grid);
    if (win) {
      const reason = isOvertime ? `${player === RED ? 'Merah' : 'Kuning'} menyelesaikan deret empat di babak penentuan.` : null;
      handleGameOver(win.winner, win.line, reason);
      return;
    }
    if (redMarksLeft === 0 && yellowMarksLeft === 0) {
      handleFinalInventoryTiebreak();
      return;
    }
    if (turnCount >= 20 && player === YELLOW && !isOvertime) {
      if (check10MoveTiebreak()) return;
    }

    if (clockMode === 'untimed') {
      targetProduct = null;
      pawnMovedThisTurn = false;
      aiPendingMove = null;
      aiMoveExecutedThisTurn = false;
      advanceTurn();
    }
  }

  // ── Mode Pelatih (Penjaga Blunder & Statistik Gerak) ──────────────────────
  function setCoachMode(enabled) {
    coachMode = Boolean(enabled);
    const cb = document.getElementById('start-coach-checkbox');
    if (cb) cb.checked = coachMode;
    const btn = document.getElementById('btn-coach-toggle');
    if (btn) {
      btn.classList.toggle('active', coachMode);
      btn.textContent = coachMode ? 'Aktif' : 'Mati';
    }
    if (!coachMode) clearCoachAlert();
    updateCoachStatsUI();
  }

  function toggleCoachMode() {
    setCoachMode(!coachMode);
    showToast(coachMode ? 'Mode Pelatih aktif: blunder deret empat akan diperingatkan.' : 'Mode Pelatih dimatikan.');
  }

  function updateCoachStatsUI() {
    const el = document.getElementById('coach-stats-line');
    if (!el) return;
    let avgTxt = '-';
    if (humanMoveTimesMs.length > 0) {
      const avgSec = (humanMoveTimesMs.reduce((a, b) => a + b, 0) / humanMoveTimesMs.length) / 1000;
      avgTxt = avgSec.toFixed(1).replace('.', ',') + ' dtk';
    }
    el.textContent = `Blunder dicegah: ${coachBlundersPrevented} · Rata gerak: ${avgTxt}`;
  }

  function clearCoachAlert() {
    pendingCoachAction = null;
    coachHighlightCell = null;
    const banner = document.getElementById('coach-alert-banner');
    if (banner) {
      banner.classList.add('hidden');
      banner.classList.remove('is-win');
    }
  }

  function showCoachWarning(safety, action) {
    pendingCoachAction = action;
    coachBlundersPrevented++;
    updateCoachStatsUI();
    playBeep(300, 0.14, 'sawtooth');

    const banner = document.getElementById('coach-alert-banner');
    const titleEl = document.getElementById('coach-alert-title');
    const descEl = document.getElementById('coach-alert-desc');

    if (safety.status === 'missed_win' && safety.winMove) {
      const w = safety.winMove;
      coachHighlightCell = { r: w.r, c: w.c, kind: 'win' };
      banner.classList.add('is-win');
      titleEl.textContent = 'Peluang Menang Langsung Terlewat';
      descEl.textContent = `Kamu bisa langsung menyusun deret empat lewat faktor ${w.factor} (angka ${w.prod} di kotak ${fmtCoord(w.r, w.c)}). Periksa kotak hijau di papan.`;
    } else if (safety.status === 'allows_win' && safety.oppWinMove) {
      const ow = safety.oppWinMove;
      const oppName = currentPlayer === RED ? 'Kuning' : 'Merah';
      coachHighlightCell = { r: ow.r, c: ow.c, kind: 'danger' };
      banner.classList.remove('is-win');
      titleEl.textContent = 'Peringatan Pelatih: Membuka Kemenangan Lawan';
      const hintSafe = safety.safeFactorCount > 0
        ? ` Masih ada ${safety.safeFactorCount} pilihan faktor yang aman.`
        : '';
      if (action.type === 'factor') {
        descEl.textContent = `Geser ke faktor ${action.num} membuat ${oppName} bisa langsung menang di kotak ${fmtCoord(ow.r, ow.c)} (angka ${ow.prod}, faktor ${ow.factor}).${hintSafe} Coba faktor lain yang memutus perkalian ${ow.prod}.`;
      } else {
        descEl.textContent = `Kotak ini tetap membiarkan ${oppName} menang di kotak ${fmtCoord(ow.r, ow.c)} (angka ${ow.prod}, faktor ${ow.factor}). Cek kotak lain atau pilih faktor pemutus.`;
      }
    }
    banner.classList.remove('hidden');
    updateUI();
  }

  function dismissCoachWarning() {
    clearCoachAlert();
    updateUI();
  }

  function proceedCoachWarning() {
    const act = pendingCoachAction;
    clearCoachAlert();
    updateUI();
    if (!act) return;
    if (act.type === 'factor') onFactorClicked(act.num, true);
    else if (act.type === 'cell') onCellClicked(act.r, act.c, true);
  }

  // ── Interaksi Pemain ──────────────────────────────────────────────────────
  function onFactorClicked(num, bypassCoach = false) {
    if (!isGameStarted || isGameOver) return;
    if (currentPhase !== 'MOVE') {
      showToast('Papan masih terkunci. Tekan Spasi atau klik Siap Gerak.');
      playBeep(240, 0.09, 'sawtooth');
      return;
    }
    if (isAITurn()) return;
    clearCoachAlert();

    if (turnCount === 1) {
      if (pendingFirstTurnStage === 'red_factor') {
        redFactor = num;
        preMoveFactor = null;
        pendingFirstTurnStage = 'yellow_factor';
        playBeep(520, 0.08);
        updateUI();
        return;
      }
      if (pendingFirstTurnStage === 'yellow_factor') {
        yellowFactor = num;
        targetProduct = redFactor * yellowFactor;
        if (getEmptyCellsForProduct(targetProduct, grid).length === 0) {
          yellowFactor = null; targetProduct = null;
          playBeep(220, 0.14, 'sawtooth');
          showToast(`Hasil kali ${redFactor * num} sudah terisi semua.`);
          updateUI();
          return;
        }
        playBeep(580, 0.08);
        pendingFirstTurnStage = 'place_mark';
        pawnMovedThisTurn = true;
        updateUI();
        return;
      }
      showToast('Faktor Giliran 1 sudah dikunci. Klik kotak hijau di papan.');
      playBeep(240, 0.12, 'sawtooth');
      return;
    }

    if (pawnMovedThisTurn) {
      showToast('Pion sudah digeser. Sekarang pilih kotak hijau di papan.');
      playBeep(240, 0.12, 'sawtooth');
      return;
    }

    if (currentPlayer === RED) {
      if (num === redFactor) {
        showToast('Pion Merah harus pindah ke angka lain.');
        playBeep(220, 0.12, 'sawtooth');
        return;
      }
      const prod = num * yellowFactor;
      if (getEmptyCellsForProduct(prod, grid).length === 0) {
        showToast(`Faktor ${num} menghasilkan ${prod}, tetapi semua kotaknya sudah penuh.`);
        playBeep(220, 0.12, 'sawtooth');
        return;
      }
      if (coachMode && !bypassCoach) {
        const safety = checkMoveSafety(grid, RED, redFactor, yellowFactor, num, null, null);
        if (safety.status !== 'safe') {
          showCoachWarning(safety, { type: 'factor', num });
          return;
        }
      }
      preMoveFactor = redFactor;
      redFactor = num;
      targetProduct = prod;
      pawnMovedThisTurn = true;
      playBeep(640, 0.08);
      updateUI();
    } else {
      if (num === yellowFactor) {
        showToast('Pion Kuning harus pindah ke angka lain.');
        playBeep(220, 0.12, 'sawtooth');
        return;
      }
      const prod = redFactor * num;
      if (getEmptyCellsForProduct(prod, grid).length === 0) {
        showToast(`Faktor ${num} menghasilkan ${prod}, tetapi semua kotaknya sudah penuh.`);
        playBeep(220, 0.12, 'sawtooth');
        return;
      }
      if (coachMode && !bypassCoach) {
        const safety = checkMoveSafety(grid, YELLOW, yellowFactor, redFactor, num, null, null);
        if (safety.status !== 'safe') {
          showCoachWarning(safety, { type: 'factor', num });
          return;
        }
      }
      preMoveFactor = yellowFactor;
      yellowFactor = num;
      targetProduct = prod;
      pawnMovedThisTurn = true;
      playBeep(640, 0.08);
      updateUI();
    }
  }

  function onCellClicked(r, c, bypassCoach = false) {
    if (!isGameStarted || isGameOver) return;
    if (currentPhase !== 'MOVE') {
      showToast('Papan masih terkunci saat waktu berpikir.');
      return;
    }
    if (isAITurn()) return;
    if (targetProduct === null) {
      showToast('Geser pion faktormu di jalur 1 sampai 9 dulu.');
      return;
    }
    if (grid[r][c] !== EMPTY) {
      showToast('Kotak ini sudah terisi.');
      return;
    }
    if (BOARD_DATA[r][c] !== targetProduct) {
      showToast(`Pilih kotak kosong bernilai ${targetProduct}.`);
      return;
    }
    if (coachMode && !bypassCoach && turnCount >= 2) {
      const activeFac = currentPlayer === RED ? redFactor : yellowFactor;
      const oppFac = currentPlayer === RED ? yellowFactor : redFactor;
      const prevFac = preMoveFactor !== null ? preMoveFactor : activeFac;
      const safety = checkMoveSafety(grid, currentPlayer, prevFac, oppFac, activeFac, r, c);
      if (safety.status !== 'safe') {
        showCoachWarning(safety, { type: 'cell', r, c });
        return;
      }
    }
    clearCoachAlert();
    placeHumanMarker(r, c, currentPlayer);
  }

  function placeHumanMarker(r, c, player) {
    stopBackgroundPondering();
    const prevRf = turnCount === 1 ? null : (player === RED && preMoveFactor !== null ? preMoveFactor : redFactor);
    const prevYf = turnCount === 1 ? null : (player === YELLOW && preMoveFactor !== null ? preMoveFactor : yellowFactor);
    undoStack.push(captureUndoSnapshot(prevRf, prevYf));
    if (clockMode === 'timed' && moveWindowEnteredAt > 0) {
      const dt = Math.min(7000, Math.max(200, Date.now() - moveWindowEnteredAt));
      humanMoveTimesMs.push(dt);
      if (humanMoveTimesMs.length > 30) humanMoveTimesMs.shift();
      moveWindowEnteredAt = 0;
      updateCoachStatsUI();
    }
    grid[r][c] = player;
    lastMoveCoord = { r, c };
    playMoveSfx(check4InARow(grid) ? 'win' : 'move');

    if (player === RED) redMarksLeft--;
    else yellowMarksLeft--;

    logMove(player, r, c, targetProduct);

    const win = check4InARow(grid);
    if (win) {
      const reason = isOvertime ? `${player === RED ? 'Merah' : 'Kuning'} menyusun deret empat di babak penentuan.` : null;
      handleGameOver(win.winner, win.line, reason);
      return;
    }
    if (redMarksLeft === 0 && yellowMarksLeft === 0) {
      handleFinalInventoryTiebreak();
      return;
    }
    if (turnCount >= 20 && player === YELLOW && !isOvertime) {
      if (check10MoveTiebreak()) return;
    }

    advanceTurn();
  }

  function advanceTurn() {
    clearCoachAlert();
    targetProduct = null;
    pawnMovedThisTurn = false;
    turnCount++;
    currentPlayer = currentPlayer === RED ? YELLOW : RED;
    if (!isOvertime && turnCount === 20) playTurn20Cue();
    else {
      const opp = currentPlayer === RED ? YELLOW : RED;
      const oppThreats = getThreatLines(grid, opp);
      if (oppThreats.length > 0 && lastMoveCoord && oppThreats.some(t => t.cells.some(pt => pt.r === lastMoveCoord.r && pt.c === lastMoveCoord.c))) {
        playThreatCue();
      }
    }
    updateUI();
    if (mainLiveEvalEnabled) triggerMainLiveEval();
    startTurnClock();
  }

  // ── Pelanggaran Waktu & Bobot UNESA 2026 ──────────────────────────────────
  function handleMovingPhaseTimeout() {
    stopAllActiveAudio();
    stopBackgroundPondering();
    playBeep(180, 0.28, 'sawtooth');
    clearInterval(timerInterval);

    const player = currentPlayer;
    const playerName = player === RED ? 'Merah' : 'Kuning';
    const reasonType = pawnMovedThisTurn ? 'pawn_reverted' : 'no_move';

    if (pawnMovedThisTurn) {
      if (player === RED) redFactor = preMoveFactor;
      else yellowFactor = preMoveFactor;
      targetProduct = null;
      logEvent(`<strong>${playerName}</strong> habis waktu setelah geser pion (+2 bobot, 1 pion hangus, faktor dikembalikan).`);
      showToast(`${playerName} terlambat menaruh pion (+2 bobot, 1 pion hangus).`);
    } else {
      logEvent(`<strong>${playerName}</strong> tidak menggeser pion (+2 bobot, 1 pion hangus).`);
      showToast(`${playerName} kehabisan waktu (+2 bobot, 1 pion hangus).`);
    }

    if (player === RED) {
      redWarnings += 2;
      if (redMarksLeft > 0) { redMarksLeft--; redForfeited++; }
    } else {
      yellowWarnings += 2;
      if (yellowMarksLeft > 0) { yellowMarksLeft--; yellowForfeited++; }
    }

    logTimeoutMove(player, reasonType, 2, true);
    updateUI();

    if (player === RED && redWarnings >= 3) { handleGameOver(YELLOW, null, `Merah mencapai bobot pelanggaran ${redWarnings} dan dinyatakan kalah.`); return; }
    if (player === YELLOW && yellowWarnings >= 3) { handleGameOver(RED, null, `Kuning mencapai bobot pelanggaran ${yellowWarnings} dan dinyatakan kalah.`); return; }
    if (redMarksLeft === 0 && yellowMarksLeft === 0) { handleFinalInventoryTiebreak(); return; }
    if (turnCount >= 20 && player === YELLOW && !isOvertime) { if (check10MoveTiebreak()) return; }

    targetProduct = null;
    pawnMovedThisTurn = false;
    if (turnCount === 1 && (redFactor === null || yellowFactor === null)) {
      pendingFirstTurnStage = 'red_factor';
      redFactor = null; yellowFactor = null;
      currentPlayer = currentPlayer === RED ? YELLOW : RED;
      updateUI();
      startTurnClock();
      return;
    }
    advanceTurn();
  }

  function handleAIMovingPhaseEnd() {
    if (isGameOver) return;
    playBeep(440, 0.09, 'sine');
    const aiPlayer = aiStartedAsRed ? RED : YELLOW;
    const oppPlayer = aiStartedAsRed ? YELLOW : RED;

    if (aiPendingMove && aiPendingMove.isStandingExploit) {
      aiStandingUsed = true;
      if (aiPlayer === RED) {
        redWarnings += 2;
        if (redMarksLeft > 0) { redMarksLeft--; redForfeited++; }
      } else {
        yellowWarnings += 2;
        if (yellowMarksLeft > 0) { yellowMarksLeft--; yellowForfeited++; }
      }
      logEvent(`<strong>${escapeHtml(getBotShortName())}</strong> menahan pion faktor (+2 bobot, 1 pion hangus).`);
      logTimeoutMove(aiPlayer, 'standing_exploit', 2, true);
      updateUI();

      if ((aiPlayer === RED && redWarnings >= 3) || (aiPlayer === YELLOW && yellowWarnings >= 3)) {
        handleGameOver(oppPlayer, null, `${getBotShortName()} mencapai bobot pelanggaran 3 dan dinyatakan kalah.`);
        return;
      }
      if (redMarksLeft === 0 && yellowMarksLeft === 0) { handleFinalInventoryTiebreak(); return; }
      if (turnCount >= 20 && aiPlayer === YELLOW && !isOvertime) { if (check10MoveTiebreak()) return; }
    } else if (!aiMoveExecutedThisTurn) {
      handleMovingPhaseTimeout();
      return;
    }

    if (turnCount >= 20 && aiPlayer === YELLOW && !isOvertime) {
      if (check10MoveTiebreak()) return;
    }

    targetProduct = null;
    pawnMovedThisTurn = false;
    aiPendingMove = null;
    aiMoveExecutedThisTurn = false;
    advanceTurn();
  }

  // ── Fungsi Papan Murni ────────────────────────────────────────────────────
  function getEmptyCellsForProduct(product, g) {
    const cells = PRODUCT_CELLS[product];
    if (!cells) return [];
    const out = [];
    for (let i = 0; i < cells.length; i++) {
      if (g[cells[i].r][cells[i].c] === EMPTY) out.push(cells[i]);
    }
    return out;
  }

  function check4InARow(g) {
    for (let l = 0; l < ALL_4_LINES.length; l++) {
      const line = ALL_4_LINES[l];
      const p = g[line[0].r][line[0].c];
      if (p !== EMPTY && g[line[1].r][line[1].c] === p && g[line[2].r][line[2].c] === p && g[line[3].r][line[3].c] === p) {
        return { winner: p, line };
      }
    }
    return null;
  }

  function countRuns(g, player, length) {
    let count = 0;
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        for (let d = 0; d < 4; d++) {
          const dr = DIRECTIONS[d][0], dc = DIRECTIONS[d][1];
          const er = r + (length - 1) * dr, ec = c + (length - 1) * dc;
          if (er >= 0 && er < 9 && ec >= 0 && ec < 9) {
            let ok = true;
            for (let s = 0; s < length; s++) if (g[r + s * dr][c + s * dc] !== player) { ok = false; break; }
            if (ok) count++;
          }
        }
      }
    }
    return count;
  }

  function getDirectFactorForCell(r, c, g, curFac, oppFac) {
    if (g[r][c] !== EMPTY || !oppFac) return null;
    const val = BOARD_DATA[r][c];
    if (val % oppFac !== 0) return null;
    const f = val / oppFac;
    if (f < 1 || f > 9 || f === curFac) return null;
    return f;
  }

  // ── Render Tampilan Utama ─────────────────────────────────────────────────
  function toggleRun3Highlight() {
    showMainRun3 = !showMainRun3;
    const btn = document.getElementById('btn-toggle-run3');
    if (btn) btn.classList.toggle('active', showMainRun3);
    updateUI();
  }

  function toggleMainLiveEval() {
    mainLiveEvalEnabled = !mainLiveEvalEnabled;
    const btn = document.getElementById('btn-live-eval-toggle');
    if (btn) {
      btn.textContent = mainLiveEvalEnabled ? 'Aktif' : 'Mati';
      btn.classList.toggle('active', mainLiveEvalEnabled);
    }
    const pill = document.getElementById('main-live-eval-pill');
    if (pill) pill.classList.toggle('hidden', !mainLiveEvalEnabled);
    if (mainLiveEvalEnabled) triggerMainLiveEval();
  }

  function triggerMainLiveEval() {
    if (!mainLiveEvalEnabled || !isGameStarted || isGameOver || redFactor === null || yellowFactor === null) return;
    if (check4InARow(grid)) return;
    const pill = document.getElementById('main-live-eval-pill');
    if (pill) {
      pill.classList.remove('hidden');
      pill.textContent = '...';
    }
    const w = ensureAnalysisWorker();
    mainLiveEvalReqId++;
    const myId = mainLiveEvalReqId;
    const curFac = currentPlayer === RED ? redFactor : yellowFactor;
    const oppFac = currentPlayer === RED ? yellowFactor : redFactor;
    const params = {
      grid: cloneGrid(grid),
      player: currentPlayer,
      curFac, oppFac,
      turnCount,
      redMarksLeft,
      yellowMarksLeft,
      isOvertime,
      lowMemory: IS_LOW_END
    };
    if (!w) {
      configureMemory(IS_LOW_END);
      const res = findBestMove(Object.assign({}, params, { timeLimitMs: 70, maxDepth: 6, useBook: false }));
      if (res && pill) {
        const evRed = currentPlayer === RED ? res.score : -res.score;
        pill.textContent = `${formatEvalScore(evRed)} · f${res.factor}→${res.product}`;
      }
      return;
    }
    w.postMessage({ type: 'liveEval', id: myId, target: 'main', params });
  }

  function updateUI() {
    const validTargets = targetProduct !== null ? getEmptyCellsForProduct(targetProduct, grid) : [];
    const targetSet = new Set(validTargets.map(pt => `${pt.r},${pt.c}`));
    const winSet = new Set(winningLine.map(pt => `${pt.r},${pt.c}`));
    const run3 = showMainRun3 ? getRun3CellSets(grid) : null;

    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        const cell = boardCellElements[r] && boardCellElements[r][c];
        if (!cell) continue;
        const p = grid[r][c];
        const key = `${r},${c}`;
        const isTarget = targetSet.has(key);
        const isWin = winSet.has(key);
        const isLast = lastMoveCoord && lastMoveCoord.r === r && lastMoveCoord.c === c;
        const coachKind = (coachHighlightCell && coachHighlightCell.r === r && coachHighlightCell.c === c) ? coachHighlightCell.kind : '';
        const run3Kind = run3 ? (run3.red3Set.has(key) ? 'r' : (run3.yel3Set.has(key) ? 'y' : '')) : '';
        const stateKey = `${p}_${isTarget}_${isWin}_${isLast}_${coachKind}_${run3Kind}`;

        if (boardCellStates[r][c] !== stateKey) {
          boardCellStates[r][c] = stateKey;
          let cls = 'board-cell';
          if (p === RED) cls += ' occupied is-red';
          else if (p === YELLOW) cls += ' occupied is-yellow';
          else if (isTarget) cls += ' is-target';
          if (isLast && p !== EMPTY) cls += ' is-last-move';
          if (isWin) cls += ' is-win';
          if (run3Kind === 'r') cls += ' is-run3-red';
          else if (run3Kind === 'y') cls += ' is-run3-yellow';
          if (coachKind === 'danger') cls += ' is-coach-warn';
          else if (coachKind === 'win') cls += ' is-coach-win';
          cell.className = cls;
        }
      }
    }

    const t20Pill = document.getElementById('t20-countdown-pill');
    if (t20Pill) {
      const showT20 = Boolean(isGameStarted && !isGameOver && !isOvertime && turnCount >= 14 && turnCount <= 20);
      t20Pill.classList.toggle('hidden', !showT20);
      if (showT20) {
        const rem = 20 - turnCount + 1;
        t20Pill.textContent = rem === 1 ? 'Penutup G20!' : `Sisa ${rem} ke G20`;
      }
    }

    updateFactorPawnsUI();

    const turnDot = document.getElementById('turn-dot');
    const turnText = document.getElementById('turn-text');
    const turnHint = document.getElementById('turn-action-hint');
    const guideText = document.getElementById('factor-step-guide');

    document.getElementById('eq-red').textContent = redFactor !== null ? redFactor : '-';
    document.getElementById('eq-yellow').textContent = yellowFactor !== null ? yellowFactor : '-';
    document.getElementById('eq-result').textContent = targetProduct !== null ? targetProduct : '-';
    turnDot.className = currentPlayer === RED ? 'turn-dot is-red' : 'turn-dot is-yellow';

    if (!isGameStarted) {
      turnText.textContent = 'Siap Bertanding';
      turnHint.textContent = 'Tekan Mulai Laga untuk bermain.';
      guideText.textContent = 'Menunggu laga dimulai';
    } else if (turnCount === 1) {
      const openerIsAI = isAITurn();
      const openerColorTxt = currentPlayer === RED ? 'Merah' : 'Kuning';
      const openerHumanTxt = gameMode === 'ai' ? 'Kamu' : (currentPlayer === RED ? 'Pemain 1' : 'Pemain 2');
      turnText.textContent = openerIsAI
        ? `${getBotShortName()} (${openerColorTxt} · Pembuka)`
        : `${openerHumanTxt} (${openerColorTxt} · Pembuka)`;
      if (openerIsAI) {
        turnHint.textContent = currentPhase === 'THINK' ? 'Menghitung pembukaan...' : 'Menaruh faktor dan pion pertama...';
        guideText.textContent = 'Giliran bot';
      } else if (currentPhase === 'THINK') {
        turnHint.textContent = 'Susun pembukaan atau tekan Spasi.';
        guideText.textContent = 'Papan terkunci saat waktu pikir';
      } else if (pendingFirstTurnStage === 'red_factor') {
        turnHint.textContent = 'Langkah 1: pilih angka pion Merah (1 sampai 9).';
        guideText.textContent = 'Pilih faktor Merah';
      } else if (pendingFirstTurnStage === 'yellow_factor') {
        turnHint.textContent = 'Langkah 2: pilih angka pion Kuning (1 sampai 9).';
        guideText.textContent = 'Pilih faktor Kuning';
      } else {
        turnHint.textContent = `Langkah 3: klik kotak ${targetProduct} yang menyala.`;
        guideText.textContent = `Faktor terkunci · klik ${targetProduct}`;
      }
    } else {
      const redIsAI = gameMode === 'ai' && aiStartedAsRed;
      const yellowIsAI = gameMode === 'ai' && !aiStartedAsRed;
      const isCurrAI = (currentPlayer === RED && redIsAI) || (currentPlayer === YELLOW && yellowIsAI);

      const botNm = getBotShortName();
      turnText.textContent = currentPlayer === RED
        ? (redIsAI ? `${botNm} (Merah)` : (gameMode === 'ai' ? 'Kamu (Merah)' : 'Pemain 1 (Merah)'))
        : (yellowIsAI ? `${botNm} (Kuning)` : (gameMode === 'ai' ? 'Kamu (Kuning)' : 'Pemain 2 (Kuning)'));

      if (isCurrAI) {
        if (currentPhase === 'THINK') {
          turnHint.textContent = 'Bot berpikir. Tekan Spasi bila ingin langsung lanjut.';
          guideText.textContent = `${botNm} menganalisis`;
        } else if (aiMoveExecutedThisTurn) {
          turnHint.textContent = 'Pion sudah ditaruh, menunggu jendela 7 detik selesai.';
          guideText.textContent = `Sisa jendela ${phaseTimeRemaining}d`;
        } else {
          turnHint.textContent = 'Menggeser pion dan menaruh tanda...';
          guideText.textContent = `${botNm} bergerak`;
        }
      } else {
        const curFac = currentPlayer === RED ? redFactor : yellowFactor;
        if (currentPhase === 'THINK') {
          turnHint.textContent = 'Rencanakan langkah atau tekan Spasi jika sudah siap.';
          guideText.textContent = 'Papan terkunci saat waktu pikir';
        } else if (pawnMovedThisTurn && targetProduct !== null) {
          turnHint.textContent = `Pion terkunci. Klik kotak ${targetProduct} di papan.`;
          guideText.textContent = `Pilih kotak ${targetProduct}`;
        } else {
          turnHint.textContent = `Geser pionmu dari angka ${curFac} ke faktor lain.`;
          guideText.textContent = `Geser pion (posisi: ${curFac})`;
        }
      }
    }

    document.getElementById('card-p1').classList.toggle('active-red', isGameStarted && !isGameOver && currentPlayer === RED);
    document.getElementById('card-p2').classList.toggle('active-yellow', isGameStarted && !isGameOver && currentPlayer === YELLOW);

    document.getElementById('red-marks-count').textContent = redMarksLeft;
    document.getElementById('yellow-marks-count').textContent = yellowMarksLeft;
    document.getElementById('red-forfeit-count').textContent = redForfeited;
    document.getElementById('yellow-forfeit-count').textContent = yellowForfeited;
    document.getElementById('red-threes-count').textContent = countRuns(grid, RED, 3);
    document.getElementById('yellow-threes-count').textContent = countRuns(grid, YELLOW, 3);
    document.getElementById('red-warnings').textContent = `${redWarnings}/3`;
    document.getElementById('yellow-warnings').textContent = `${yellowWarnings}/3`;
    updateUndoButtonUI();

    const turnLbl = document.getElementById('total-turns-label');
    if (isOvertime) {
      turnLbl.className = 'turn-counter overtime';
      turnLbl.textContent = `Penentuan · Giliran ${turnCount}`;
    } else {
      const round = Math.min(10, Math.ceil(turnCount / 2));
      turnLbl.className = 'turn-counter';
      if (round <= 7) turnLbl.textContent = `Reg ${round}/7 · Giliran ${turnCount}`;
      else turnLbl.textContent = `Tambahan ${round}/10 · Giliran ${turnCount}`;
    }
  }

  function updateFactorPawnsUI() {
    const isLocked = !isGameStarted || isGameOver || (currentPhase !== 'MOVE') || isAITurn() ||
      (pawnMovedThisTurn && turnCount > 1) || (turnCount === 1 && pendingFirstTurnStage === 'place_mark');
    const activeFactor = currentPlayer === RED ? redFactor : yellowFactor;

    for (let i = 0; i < mainFactorButtons.length; i++) {
      const btn = mainFactorButtons[i];
      const f = i + 1;
      const slot = btn.querySelector('.pawn-slot');
      slot.innerHTML = '';
      btn.classList.toggle('locked', isLocked);
      btn.classList.toggle('is-current-blocked', !isLocked && turnCount > 1 && f === activeFactor);
      if (redFactor === f) slot.innerHTML += '<span class="pawn-token red" title="Pion Merah"></span>';
      if (yellowFactor === f) slot.innerHTML += '<span class="pawn-token yellow" title="Pion Kuning"></span>';
    }
  }

  // ── Catatan & Akhir Laga ──────────────────────────────────────────────────
  function logEvent(html) {
    const log = document.getElementById('move-log');
    const empty = log.querySelector('.log-empty');
    if (empty) empty.remove();
    const div = document.createElement('div');
    div.className = 'log-entry';
    div.innerHTML = html;
    log.prepend(div);
  }

  function logMove(player, r, c, product) {
    const isAI = (player === RED && aiStartedAsRed) || (player === YELLOW && !aiStartedAsRed && gameMode === 'ai');
    const baseName = player === RED ? 'Merah' : 'Kuning';
    const name = isAI ? `${baseName} (Apex)` : baseName;
    const color = player === RED ? 'var(--red)' : 'var(--yellow-deep)';
    logEvent(
      `<span style="color:${color}; font-weight:700;">${name}</span> ` +
      `<span class="mono">${fmtCoord(r, c)}</span> · <strong>${product}</strong> ` +
      `<span class="mono" style="color:var(--ink-muted);">(${redFactor}×${yellowFactor})</span>`
    );

    currentMatchMoves.push({
      moveIndex: currentMatchMoves.length,
      turn: turnCount,
      player,
      playerName: name,
      r,
      c,
      val: BOARD_DATA[r][c],
      product,
      redFactor,
      yellowFactor,
      gridAfter: cloneGrid(grid),
      timeRemaining: phaseTimeRemaining,
      timestamp: Date.now()
    });
  }

  function logTimeoutMove(player, reasonType, warningsAdded, markBurned) {
    const isAI = (player === RED && aiStartedAsRed) || (player === YELLOW && !aiStartedAsRed && gameMode === 'ai');
    const baseName = player === RED ? 'Merah' : 'Kuning';
    const name = isAI ? `${baseName} (Apex)` : baseName;

    currentMatchMoves.push({
      moveIndex: currentMatchMoves.length,
      turn: turnCount,
      player,
      playerName: name,
      r: null,
      c: null,
      val: null,
      product: (redFactor && yellowFactor) ? (redFactor * yellowFactor) : null,
      redFactor,
      yellowFactor,
      gridAfter: cloneGrid(grid),
      timeRemaining: 0,
      timestamp: Date.now(),
      isSkippedTurn: true,
      skipReason: reasonType,
      warningsAdded,
      markBurned,
      redWarningsAfter: redWarnings,
      yellowWarningsAfter: yellowWarnings,
      redMarksAfter: redMarksLeft,
      yellowMarksAfter: yellowMarksLeft
    });
  }

  function handleGameOver(winner, line = null, reason = null, isRematch = false) {
    isGameOver = true;
    isRematchPending = isRematch;
    clearInterval(timerInterval);
    stopAllActiveAudio();
    stopBackgroundPondering();
    clearCoachAlert();
    aiSearchId++;
    if (line) winningLine = line;
    updateUI();
    updateLockOverlay();

    const liveBotName = getBotShortName();
    let winnerName = 'Seri';
    if (winner === RED) {
      winnerName = aiStartedAsRed ? `${liveBotName} (Merah)` : (gameMode === 'ai' ? 'Kamu (Merah)' : 'Pemain 1 (Merah)');
    } else if (winner === YELLOW) {
      winnerName = (gameMode === 'ai' && !aiStartedAsRed) ? `${liveBotName} (Kuning)` : (gameMode === 'ai' ? 'Kamu (Kuning)' : 'Pemain 2 (Kuning)');
    }

    const chip = document.getElementById('modal-chip');
    const title = document.getElementById('modal-title');
    const desc = document.getElementById('modal-desc');
    const restartBtn = document.getElementById('modal-restart-btn');

    if (isRematch) {
      chip.className = 'result-chip'; chip.textContent = 'Seri';
      title.textContent = 'Laga Ulang';
      desc.textContent = reason || 'Seluruh pion habis dengan jumlah deret tiga sama.';
      restartBtn.textContent = 'Mulai Laga Ulang';
    } else {
      chip.className = winner === RED ? 'result-chip red' : (winner === YELLOW ? 'result-chip yellow' : 'result-chip');
      chip.textContent = winner === EMPTY ? 'Seri' : 'Laga Selesai';
      title.textContent = winner === EMPTY ? 'Hasil Seri' : `${winnerName} Menang`;
      desc.textContent = reason || `${winnerName} berhasil menyusun 4 pion beruntun.`;
      restartBtn.textContent = 'Main Lagi';
    }

    document.getElementById('stat-moves').textContent = turnCount;
    document.getElementById('stat-red3').textContent = countRuns(grid, RED, 3);
    document.getElementById('stat-yellow3').textContent = countRuns(grid, YELLOW, 3);
    document.getElementById('stat-penalties').textContent = redForfeited + yellowForfeited;

    lastFinishedMatch = finalizeAndSaveCurrentMatch(winner, winnerName, reason);
    document.getElementById('game-over-modal').classList.remove('hidden');
    playBeep(isRematch ? 880 : 980, 0.32, 'triangle');
  }

  function check10MoveTiebreak() {
    const red3 = countRuns(grid, RED, 3);
    const yellow3 = countRuns(grid, YELLOW, 3);
    if (red3 > yellow3) {
      handleGameOver(RED, null, `Batas 10 menit (Babak 10) selesai. Merah menang deret tiga (${red3} lawan ${yellow3}).`);
      return true;
    }
    if (yellow3 > red3) {
      handleGameOver(YELLOW, null, `Batas 10 menit (Babak 10) selesai. Kuning menang deret tiga (${yellow3} lawan ${red3}).`);
      return true;
    }
    isOvertime = true;
    logEvent(`<strong>Babak Penentuan:</strong> Deret tiga imbang ${red3} lawan ${yellow3} setelah Babak 10.`);
    showToast(`Babak penentuan! Deret tiga imbang (${red3} sama).`);
    playBeep(660, 0.14, 'sine');
    setTimeout(() => playBeep(880, 0.22, 'triangle'), 160);
    updateUI();
    return false;
  }

  function handleFinalInventoryTiebreak() {
    const red3 = countRuns(grid, RED, 3);
    const yellow3 = countRuns(grid, YELLOW, 3);
    const prefix = isOvertime ? 'Seluruh pion babak penentuan habis.' : 'Seluruh 16 pion habis.';
    if (red3 > yellow3) handleGameOver(RED, null, `${prefix} Merah menang hitungan deret tiga (${red3} lawan ${yellow3}).`);
    else if (yellow3 > red3) handleGameOver(YELLOW, null, `${prefix} Kuning menang hitungan deret tiga (${yellow3} lawan ${red3}).`);
    else handleGameOver(EMPTY, null, `${prefix} Deret tiga masih imbang ${red3} lawan ${yellow3}, perlu tanding ulang.`, true);
  }

  function onModalRestartClicked() {
    const wasRematch = isRematchPending;
    isRematchPending = false;
    document.getElementById('game-over-modal').classList.add('hidden');
    restartGame();
    if (wasRematch) showToast('Siap untuk tanding ulang.');
  }

  // ── Menyerah ──────────────────────────────────────────────────────────────
  function openForfeitModal() {
    if (!isGameStarted || isGameOver) { showToast('Mulai laga terlebih dahulu.'); return; }
    wasPausedBeforeForfeit = isTimerPaused;
    if (!isTimerPaused && clockMode === 'timed') {
      isTimerPaused = true;
      document.getElementById('btn-toggle-pause').textContent = 'Lanjut';
    }
    const desc = document.getElementById('forfeit-modal-desc');
    const aiActions = document.getElementById('forfeit-ai-actions');
    const pvpActions = document.getElementById('forfeit-pvp-actions');
    if (gameMode === 'ai') {
      desc.textContent = `Yakin menyerah sebagai ${aiStartedAsRed ? 'Kamu (Kuning)' : 'Kamu (Merah)'}? ${getBotShortName()} akan menang.`;
      aiActions.classList.remove('hidden'); pvpActions.classList.add('hidden');
    } else {
      desc.textContent = 'Pilih pihak yang menyerah.';
      aiActions.classList.add('hidden'); pvpActions.classList.remove('hidden');
    }
    document.getElementById('forfeit-modal').classList.remove('hidden');
  }

  function closeForfeitModal() {
    document.getElementById('forfeit-modal').classList.add('hidden');
    if (!wasPausedBeforeForfeit && isTimerPaused && !isGameOver) {
      isTimerPaused = false;
      document.getElementById('btn-toggle-pause').textContent = 'Jeda';
    }
  }

  function executeForfeit(target) {
    closeForfeitModal();
    if (!isGameStarted || isGameOver) return;
    if (gameMode === 'ai') handleGameOver(aiStartedAsRed ? RED : YELLOW, null, 'Pemain memutuskan menyerah.');
    else handleGameOver(target === RED ? YELLOW : RED, null, `${target === RED ? 'Pemain 1 (Merah)' : 'Pemain 2 (Kuning)'} menyerah.`);
  }

  // ── Penyimpanan Riwayat ───────────────────────────────────────────────────
  function getStoredMatches() {
    try { const raw = localStorage.getItem(HISTORY_STORAGE_KEY); return raw ? JSON.parse(raw) : []; } catch (e) { return []; }
  }

  function saveStoredMatches(matches) {
    try { localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(matches)); }
    catch (e) { showToast('Penyimpanan penuh, gagal menyimpan riwayat.'); }
  }

  function addMatchToStorage(record) {
    const matches = getStoredMatches();
    matches.unshift(record);
    if (matches.length > MAX_HISTORY_CAP) {
      for (let i = matches.length - 1; i >= 0; i--) {
        if (!matches[i].isStarred) { matches.splice(i, 1); break; }
      }
    }
    saveStoredMatches(matches);
    return record;
  }

  function finalizeAndSaveCurrentMatch(winner, winnerName, reason) {
    const bName = getBotShortName();
    const p1Title = gameMode === 'ai' ? (aiStartedAsRed ? `${bName} (Merah)` : 'Kamu (Merah)') : 'Pemain 1 (Merah)';
    const p2Title = gameMode === 'ai' ? (aiStartedAsRed ? 'Kamu (Kuning)' : `${bName} (Kuning)`) : 'Pemain 2 (Kuning)';

    const record = {
      id: 'm_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      timestamp: Date.now(),
      botElo: gameMode === 'ai' ? botElo : null,
      dateStr: new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }),
      timeStr: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
      gameMode,
      aiDifficulty: 'apex',
      clockMode: clockMode || 'timed',
      aiStartedAsRed,
      p1Title,
      p2Title,
      winner,
      winnerName,
      reason: reason || (winner === EMPTY ? 'Seri' : `${winnerName} menyusun 4 pion beruntun.`),
      totalTurns: turnCount,
      red3s: countRuns(grid, RED, 3),
      yellow3s: countRuns(grid, YELLOW, 3),
      redForfeited,
      yellowForfeited,
      isStarred: false,
      customTitle: '',
      customNote: '',
      moves: currentMatchMoves,
      analysis: null
    };

    computeQuickBaselineAnalysis(record);
    addMatchToStorage(record);
    return record;
  }

  // Deteksi langkah teori dari buku pembukaan (12 jalur utama + 208 balasan Kuning)
  function getBookMoveInfo(moves, moveIndex) {
    if (!Array.isArray(moves) || moveIndex < 0 || moveIndex > 5 || moveIndex >= moves.length) return null;
    for (let i = 0; i <= moveIndex; i++) {
      const mv = moves[i];
      if (!mv || mv.isSkippedTurn || mv.r === null || mv.c === null) return null;
    }
    const m0 = moves[0];
    const m = moves[moveIndex];
    const openings = (window.LRPOpeningBook && Array.isArray(window.LRPOpeningBook.openings))
      ? window.LRPOpeningBook.openings
      : [];
    const op = openings.find(o => o.f1 === m0.redFactor && o.f2 === m0.yellowFactor && o.r === m0.r && o.c === m0.c) || null;

    if (moveIndex === 0) {
      return op ? { name: op.name, tier: op.tier || '', note: `Pembukaan teori utama${op.tier ? ' (Tier ' + op.tier + ')' : ''}` } : null;
    }

    if (op && Array.isArray(op.mainline) && moveIndex < op.mainline.length) {
      let fullMatch = true;
      for (let i = 0; i <= moveIndex; i++) {
        const ml = op.mainline[i];
        const mv = moves[i];
        if (!ml || ml.rf !== mv.redFactor || ml.yf !== mv.yellowFactor || ml.r !== mv.r || ml.c !== mv.c) {
          fullMatch = false;
          break;
        }
      }
      if (fullMatch) return { name: op.name, tier: op.tier || '', note: 'Jalur utama buku' };
    }

    if (moveIndex === 1 && m.player === YELLOW) {
      if (op && Array.isArray(op.topCounters)) {
        const tc = op.topCounters.find(t => t.f === m.yellowFactor && t.r === m.r && t.c === m.c);
        if (tc) return { name: op.name, tier: op.tier || '', note: 'Balasan buku utama' };
      }
      if (typeof getCounterBookMove === 'function') {
        const cb = getCounterBookMove(m0.redFactor, m0.yellowFactor, m0.r, m0.c);
        if (cb && cb.factor === m.yellowFactor && cb.r === m.r && cb.c === m.c) {
          return { name: op ? op.name : '', tier: op ? (op.tier || '') : '', note: `Balasan buku terbaik lawan ${m0.val} (${m0.redFactor}×${m0.yellowFactor})` };
        }
      }
    }

    if (moveIndex === 2 && m.player === RED && op && Array.isArray(op.topCounters)) {
      const m1 = moves[1];
      const tc = op.topCounters.find(t => t.f === m1.yellowFactor && t.r === m1.r && t.c === m1.c);
      if (tc && tc.redReply && tc.redReply.f === m.redFactor && tc.redReply.r === m.r && tc.redReply.c === m.c) {
        return { name: op.name, tier: op.tier || '', note: 'Lanjutan buku utama' };
      }
    }

    return null;
  }

  // ── Analisis Laga Asinkron (Worker Terpisah & Hemat Memori) ───────────────
  function computeQuickBaselineAnalysis(match) {
    const moves = match.moves || [];
    const qc = {
      red: { brilliant: 0, great: 0, best: 0, excellent: 0, good: 0, book: 0, inaccuracy: 0, blunder: 0, pass: 0 },
      yellow: { brilliant: 0, great: 0, best: 0, excellent: 0, good: 0, book: 0, inaccuracy: 0, blunder: 0, pass: 0 }
    };
    for (let i = 0; i < moves.length; i++) {
      const m = moves[i];
      const pKey = m.player === RED ? 'red' : 'yellow';
      if (m.isSkippedTurn || m.r === null || m.c === null) {
        m.classification = 'pass'; m.label = 'Lewat / Habis'; qc[pKey].pass++;
        m.commentary = m.skipReason === 'standing_exploit' ? 'Langkah diam (+2 bobot, 1 pion hangus).' : 'Habis waktu (+2 bobot, 1 pion hangus).';
      } else {
        const bi = i === 0 ? getBookMoveInfo(moves, 0) : null;
        m.classification = bi ? 'book' : (i === 0 ? 'best' : 'good');
        m.label = bi ? 'Buku' : (i === 0 ? 'Pembukaan' : 'Menganalisis...');
        if (bi) m.bookName = bi.name || '';
        m.commentary = `Mengisi ${m.val} di ${fmtCoord(m.r, m.c)}. Menghitung kedalaman Apex...`;
        qc[pKey][m.classification]++;
      }
      m.evalAfter = evaluatePositionForReview(m.gridAfter, m.redFactor, m.yellowFactor, m.player === RED ? YELLOW : RED, (m.turn || i + 1) + 1, 12, 12, (m.turn || i + 1) > 20);
    }
    match.analysis = {
      version: 2,
      redAccuracy: '-',
      yellowAccuracy: '-',
      qualityCounts: qc,
      coachSummary: 'Menjalankan analisis mendalam Mesin Apex pada setiap giliran...'
    };
  }

  let batchPendingCount = 0;
  let batchTotalCount = 0;

  function startDeepMatchAnalysis(match) {
    if (!match || !match.moves || match.moves.length === 0) return;
    const w = ensureAnalysisWorker();
    batchAnalysisId++;
    const myBatchId = batchAnalysisId;

    const moves = match.moves;
    let redLeft = 16, yelLeft = 16;
    const jobs = [];
    const perMoveMs = IS_LOW_END ? 1400 : 1800;
    const targetD = IS_LOW_END ? 6 : 7;
    clearTimeout(batchPumpTimer);
    batchPumpTimer = null;
    batchJobQueue = [];

    for (let i = 0; i < moves.length; i++) {
      const m = moves[i];
      const turn = m.turn || (i + 1);
      const isOT = turn > 20;
      const nextRedLeft = m.player === RED ? Math.max(0, redLeft - 1) : redLeft;
      const nextYelLeft = m.player === YELLOW ? Math.max(0, yelLeft - 1) : yelLeft;

      if (i > 0 && m.gridAfter) {
        const prev = moves[i - 1];
        const isPass = Boolean(m.isSkippedTurn || m.r === null || m.c === null);
        const curFacBefore = m.player === RED ? prev.redFactor : prev.yellowFactor;
        const oppFacBefore = m.player === RED ? prev.yellowFactor : prev.redFactor;
        const playedFactor = isPass ? curFacBefore : (m.player === RED ? m.redFactor : m.yellowFactor);
        const afterWin = check4InARow(m.gridAfter);
        const warnsBefore = getWarningsBeforeStep(moves, i, m.player);
        const oppPlayer = m.player === RED ? YELLOW : RED;
        const oppWarnsBefore = getWarningsBeforeStep(moves, i, oppPlayer);
        const warnsAfter = isPass ? (warnsBefore + (typeof m.warningsAdded === 'number' ? m.warningsAdded : 2)) : warnsBefore;
        jobs.push({
          moveIndex: i,
          params: {
            gridBefore: cloneGrid(prev.gridAfter),
            gridAfter: cloneGrid(m.gridAfter),
            player: m.player,
            curFacBefore,
            oppFacBefore,
            playedFactor,
            playedR: m.r,
            playedC: m.c,
            isPass,
            canStandBefore: warnsBefore === 0,
            canStandNext: oppWarnsBefore === 0,
            warningsAfter: warnsAfter,
            playedWon: Boolean(!isPass && afterWin && afterWin.winner === m.player),
            turn,
            redLeft,
            yelLeft,
            nextRedLeft,
            nextYelLeft,
            isOT,
            timeLimitMs: perMoveMs,
            maxDepth: targetD
          }
        });
      } else if (i === 0 && !m.isSkippedTurn && m.r !== null) {
        const bi = getBookMoveInfo(moves, 0);
        m.bestMove = { factor: m.redFactor, r: m.r, c: m.c, val: m.val, depth: targetD, pv: [] };
        if (bi) {
          m.classification = 'book';
          m.label = 'Buku';
          m.bookName = bi.name || '';
          m.accScore = 100;
          m.commentary = `Langkah buku: ${bi.name}${bi.tier ? ` (Tier ${bi.tier})` : ''}. Membuka dengan ${m.val} (${m.redFactor}×${m.yellowFactor}) di ${fmtCoord(m.r, m.c)}.`;
        } else {
          m.classification = 'best';
          m.label = 'Pembukaan';
          m.bookName = '';
          m.commentary = `Membuka dengan ${m.val} (${m.redFactor}×${m.yellowFactor}) di ${fmtCoord(m.r, m.c)}.`;
        }
      }

      redLeft = nextRedLeft;
      yelLeft = nextYelLeft;
    }

    if (jobs.length === 0) {
      recomputeMatchSummaryStats(match, true);
      return;
    }

    batchTotalCount = jobs.length;
    batchPendingCount = jobs.length;
    updateAnalysisProgressUI(0, batchTotalCount, true);

    if (!w) {
      configureMemory(IS_LOW_END);
      let idx = 0;
      const runFallbackSlice = () => {
        if (myBatchId !== batchAnalysisId) return;
        const job = jobs[idx++];
        if (!job) {
          recomputeMatchSummaryStats(match, true);
          updateAnalysisProgressUI(batchTotalCount, batchTotalCount, false);
          if (currentReviewMatch && currentReviewMatch.id === match.id) {
            populateReviewMovesList();
            if (!isWhatIfMode) {
              syncMomentumGraph(currentReviewMatch.moves, currentReviewStep, true);
              renderReviewStep(currentReviewStep, false);
            }
          }
          return;
        }
        const p = job.params;
        const best = findBestMove({
          grid: p.gridBefore, player: p.player, curFac: p.curFacBefore, oppFac: p.oppFacBefore,
          turnCount: p.turn, redMarksLeft: p.redLeft, yellowMarksLeft: p.yelLeft, isOvertime: p.isOT,
          timeLimitMs: 450, maxDepth: 6, canStandingExploit: Boolean(p.canStandBefore), clearTT: true, exactDepth: true, useBook: false
        });
        let evalPlayed = p.playedWon ? 1000000 : 0;
        let reply = null;
        if (p.isPass && p.warningsAfter >= 3) {
          evalPlayed = -1000000;
        } else if (!p.playedWon) {
          if (!sfxBoardCur) sfxBoardCur = new EngineBoard();
          sfxBoardCur.loadFromMatrix(p.gridAfter);
          if (p.nextRedLeft <= 0 && p.nextYelLeft <= 0) {
            const my3 = p.player === RED ? sfxBoardCur.red3Runs : sfxBoardCur.yel3Runs;
            const opp3 = p.player === RED ? sfxBoardCur.yel3Runs : sfxBoardCur.red3Runs;
            evalPlayed = my3 > opp3 ? 850000 : (my3 < opp3 ? -850000 : 0);
          } else if (p.turn === 20 && p.player === YELLOW && !p.isOT && sfxBoardCur.yel3Runs !== sfxBoardCur.red3Runs) {
            evalPlayed = sfxBoardCur.yel3Runs > sfxBoardCur.red3Runs ? 850000 : -850000;
          } else {
            const nextOT = p.isOT || (p.turn === 20 && p.player === YELLOW);
            const oppAnchorAfter = p.isPass ? p.curFacBefore : p.playedFactor;
            reply = findBestMove({
              grid: p.gridAfter, player: p.player === RED ? YELLOW : RED,
              curFac: p.oppFacBefore, oppFac: oppAnchorAfter, turnCount: p.turn + 1,
              redMarksLeft: p.nextRedLeft, yellowMarksLeft: p.nextYelLeft, isOvertime: nextOT,
              timeLimitMs: 300, maxDepth: Math.max(1, ((best && best.depth) || 6) - 1), canStandingExploit: Boolean(p.canStandNext), keepGeneration: true, exactDepth: true, useBook: false
            });
            const matched = Boolean(best && (
              (best.isStandingExploit && p.isPass) ||
              (!best.isStandingExploit && best.cell && best.r === p.playedR && best.c === p.playedC && best.factor === p.playedFactor)
            ));
            evalPlayed = matched ? best.score : (reply ? -reply.score : 0);
          }
        }
        let secondBest = null;
        if (best && best.cell && !best.isStandingExploit) {
          const sb = findBestMove({
            grid: p.gridBefore, player: p.player, curFac: p.curFacBefore, oppFac: p.oppFacBefore,
            turnCount: p.turn, redMarksLeft: p.redLeft, yellowMarksLeft: p.yelLeft, isOvertime: p.isOT,
            timeLimitMs: 35, maxDepth: 5,
            keepGeneration: true, excludeMoves: [best.factor * 81 + best.r * 9 + best.c], useBook: false
          });
          if (sb && sb.cell) secondBest = sb;
        }
        applyAnalyzedStepToMatch(match, job.moveIndex, best, evalPlayed, reply, secondBest);
        batchPendingCount = jobs.length - idx;
        updateAnalysisProgressUI(idx, batchTotalCount, true);
        if (currentReviewMatch && currentReviewMatch.id === match.id && !isWhatIfMode) {
          if (job.moveIndex === currentReviewStep || idx % 3 === 0) {
            renderReviewMoveStrip(true);
            syncMomentumGraph(currentReviewMatch.moves, currentReviewStep, true);
            if (job.moveIndex === currentReviewStep) renderReviewStep(currentReviewStep, false);
          }
        }
        batchPumpTimer = setTimeout(runFallbackSlice, 16);
      };
      runFallbackSlice();
      return;
    }

    const focusStep = (currentReviewMatch && currentReviewMatch.id === match.id && currentReviewStep >= 0)
      ? currentReviewStep
      : Math.max(0, moves.length - 1);
    jobs.sort((a, b) => {
      const da = (focusStep === 0 && a.moveIndex === 1) ? -1 : Math.abs(a.moveIndex - focusStep);
      const db = (focusStep === 0 && b.moveIndex === 1) ? -1 : Math.abs(b.moveIndex - focusStep);
      return da - db;
    });

    batchJobQueue = jobs.map(job => ({
      type: 'analyzeStep',
      batchId: myBatchId,
      moveIndex: job.moveIndex,
      params: job.params
    }));
    pumpAnalysisWorker();
  }

  function pumpAnalysisWorker() {
    if (batchJobInFlight) return;
    if (pendingLiveEval) {
      const req = pendingLiveEval;
      pendingLiveEval = null;
      const w = ensureAnalysisWorker();
      if (!w) return;
      batchJobInFlight = true;
      w.postMessage({ type: 'liveEval', id: req.id, params: req.params });
      return;
    }
    while (batchJobQueue.length > 0 && batchJobQueue[0].batchId !== batchAnalysisId) {
      batchJobQueue.shift();
    }
    if (batchJobQueue.length === 0) return;
    const w = ensureAnalysisWorker();
    if (!w) return;
    const nextJob = batchJobQueue.shift();
    batchJobInFlight = true;
    w.postMessage(nextJob);
  }

  function applyAnalyzedStepToMatch(match, moveIndex, bestRes, evalPlayed, nextBestRes = null, secondBestRes = null) {
    const m = match.moves[moveIndex];
    if (!m) return;
    const prev = moveIndex > 0 ? match.moves[moveIndex - 1] : null;
    const player = m.player;
    const playedFactor = player === RED ? m.redFactor : m.yellowFactor;
    const curFacBefore = prev ? (player === RED ? prev.redFactor : prev.yellowFactor) : null;
    const oppFacBefore = prev ? (player === RED ? prev.yellowFactor : prev.redFactor) : (player === RED ? m.yellowFactor : m.redFactor);
    const turn = m.turn || (moveIndex + 1);
    const afterWin = check4InARow(m.gridAfter);

    const redPlayed = match.moves.slice(0, moveIndex + 1).filter(x => x.player === RED).length;
    const yelPlayed = match.moves.slice(0, moveIndex + 1).filter(x => x.player === YELLOW).length;
    const redLeftAfter = Math.max(0, 16 - redPlayed);
    const yelLeftAfter = Math.max(0, 16 - yelPlayed);
    const isOT = turn > 20;

    const isPass = Boolean(m.isSkippedTurn || m.r === null || m.c === null);
    const warnsBefore = getWarningsBeforeStep(match.moves, moveIndex, player);
    const warnsAfter = isPass ? (warnsBefore + (typeof m.warningsAdded === 'number' ? m.warningsAdded : 2)) : warnsBefore;
    const best = normalizeBestMove(bestRes);
    const secondBest = normalizeBestMove(secondBestRes);
    const nextBest = (!afterWin && nextBestRes) ? normalizeBestMove(nextBestRes) : null;
    const evalBest = best ? best.score : evalPlayed;
    const secondEval = (secondBest && !secondBest.isStandingExploit) ? Math.min(evalBest, secondBest.score) : null;
    const matchedBest = Boolean(best && (
      (best.isStandingExploit && isPass) ||
      (!best.isStandingExploit && !isPass && best.r === m.r && best.c === m.c && best.factor === playedFactor)
    ));
    const matchedSecond = Boolean(secondBest && !secondBest.isStandingExploit && !isPass &&
      secondBest.r === m.r && secondBest.c === m.c && secondBest.factor === playedFactor);
    const effectiveEvalPlayed = matchedBest ? evalBest : (matchedSecond && secondEval !== null ? secondEval : evalPlayed);
    const diff = Math.max(0, evalBest - effectiveEvalPlayed);
    const wpBest = evalToWinProb(evalBest);
    const wpPlayed = evalToWinProb(effectiveEvalPlayed);
    const wpLoss = matchedBest ? 0 : Math.max(0, wpBest - wpPlayed);
    const gapToSecond = secondEval !== null ? Math.max(0, wpBest - evalToWinProb(secondEval)) : 0;

    // Tajam (!): the ONLY good move; 2nd-best drops sharply into a losing/much worse position
    const isOnlyGoodMove = Boolean(
      matchedBest && secondEval !== null && (
        (secondEval <= -750000 && evalBest > -50000) ||
        (evalBest >= 750000 && secondEval < 50000) ||
        (gapToSecond >= 0.14 && secondEval < 2500)
      )
    );
    // Strict max-2 Terbaik (★): #1 always qualifies; #2 only if virtually tied in eval & win prob
    const isCoBestSecond = Boolean(
      matchedSecond && (
        (Math.abs(evalBest) < 750000 && wpLoss <= 0.008 && diff <= 150) ||
        (evalBest >= 750000 && effectiveEvalPlayed >= 750000 && diff === 0)
      )
    );

    let acc = matchedBest
      ? 100
      : Math.max(0, Math.min(99, Math.round(103.1668 * Math.exp(-4.35 * wpLoss) - 3.1669)));

    let cls = 'good', lbl = 'Wajar';
    if (isPass && warnsAfter >= 3) {
      cls = 'blunder'; lbl = 'Diam (Kalah Bobot)'; acc = 0;
    } else if (!isPass && afterWin && afterWin.winner === player) {
      cls = 'brilliant'; lbl = 'Langkah Menang'; acc = 100;
    } else if (isPass && matchedBest && evalBest > -750000) {
      cls = 'brilliant'; lbl = 'Taktik Diam'; acc = 100;
    } else if (isOnlyGoodMove) {
      cls = 'great'; lbl = 'Tajam'; acc = 100;
    } else if (matchedBest) {
      cls = 'best'; lbl = 'Terbaik'; acc = 100;
    } else if (isCoBestSecond) {
      cls = 'best'; lbl = 'Terbaik'; acc = 99;
    } else if (effectiveEvalPlayed <= -900000 && evalBest > -900000) {
      cls = 'blunder'; lbl = 'Blunder'; acc = Math.min(acc, 8);
    } else if (effectiveEvalPlayed <= -750000 && evalBest > -8000 && wpLoss >= 0.14) {
      cls = 'blunder'; lbl = 'Blunder'; acc = Math.min(acc, 12);
    } else if (evalBest >= 750000 && effectiveEvalPlayed < 50000 && wpLoss >= 0.14) {
      cls = 'blunder'; lbl = 'Blunder'; acc = Math.min(acc, 18);
    } else if (evalBest >= 750000 && effectiveEvalPlayed >= 750000) {
      if (diff <= 100) { cls = 'excellent'; lbl = 'Bagus'; acc = Math.min(acc, 97); }
      else { cls = 'good'; lbl = 'Wajar'; acc = Math.min(acc, 88); }
    } else if (evalBest <= -750000) {
      if (effectiveEvalPlayed <= -750000 && diff <= 20) {
        cls = diff <= 4 ? 'excellent' : 'good';
        lbl = diff <= 4 ? 'Bagus' : 'Wajar';
        acc = Math.min(acc, diff <= 4 ? 97 : 92);
      } else {
        cls = 'good'; lbl = 'Wajar'; acc = Math.min(acc, 85);
      }
    } else if (wpLoss <= 0.025 && diff <= 500) {
      cls = 'excellent'; lbl = 'Bagus'; acc = Math.min(acc, 96);
    } else if (wpLoss <= 0.08) {
      cls = 'good'; lbl = 'Wajar'; acc = Math.min(acc, 88);
    } else if (wpLoss <= 0.16) {
      cls = 'inaccuracy'; lbl = 'Kurang Tepat';
    } else {
      cls = 'blunder'; lbl = 'Blunder';
    }
    if (isPass && warnsAfter < 3 && !matchedBest) {
      lbl = `Diam (${lbl})`;
    }

    const bookInfo = (cls !== 'brilliant' && cls !== 'blunder')
      ? getBookMoveInfo(match.moves, moveIndex)
      : null;
    if (bookInfo) {
      cls = 'book';
      lbl = 'Buku';
      acc = 100;
      m.bookName = bookInfo.name || '';
    } else {
      m.bookName = '';
    }

    m.classification = cls;
    m.label = lbl;
    m.accScore = acc;
    m.bestMove = best;
    m.nextBestMove = nextBest;
    m.matchedBest = matchedBest;
    m.evalDiff = diff;
    m.wpLoss = Number(wpLoss.toFixed(3));
    m.evalAfter = player === RED ? effectiveEvalPlayed : -effectiveEvalPlayed;

    const playedInfo = isPass
      ? { summary: `Menahan pion faktor tetap di ${curFacBefore} (+2 bobot, 1 pion hangus).`, refuteCell: null }
      : (prev
          ? describeMoveIntent(prev.gridAfter, player, curFacBefore, oppFacBefore, playedFactor, m.r, m.c, turn, redLeftAfter, yelLeftAfter, isOT)
          : { summary: `Membuka dengan ${m.val} (${m.redFactor}×${m.yellowFactor}) di ${fmtCoord(m.r, m.c)}.`, refuteCell: null });
    const bestInfo = (best && best.isStandingExploit)
      ? { summary: `Menahan pion tetap di faktor ${curFacBefore} (+2 bobot, 1 pion hangus) untuk menghindari jebakan lawan.` }
      : ((prev && best)
          ? describeMoveIntent(prev.gridAfter, player, curFacBefore, oppFacBefore, best.factor, best.r, best.c, turn, redLeftAfter, yelLeftAfter, isOT)
          : { summary: '' });
    m.bestIntent = bestInfo.summary;
    m.refuteCell = playedInfo.refuteCell || null;

    if (isPass) {
      if (warnsAfter >= 3) {
        m.commentary = `Langkah diam ini membuat bobot pelanggaran mencapai ${warnsAfter}/3 (langsung kalah).`;
      } else if (matchedBest) {
        m.commentary = `Taktik diam brilian! Satu-satunya cara aman menghindari jebakan. ${playedInfo.summary}`;
      } else if (cls === 'best' || cls === 'excellent') {
        const stance = effectiveEvalPlayed >= 0 ? 'Tetap menjaga keunggulan' : 'Tetap menjaga posisi';
        m.commentary = `Taktik diam tepat! ${stance} (${formatEvalScore(effectiveEvalPlayed)}) dengan mengunci lawan. ${playedInfo.summary}`;
      } else if (cls === 'good') {
        m.commentary = `Langkah diam masih aman (${formatEvalScore(effectiveEvalPlayed)}). ${playedInfo.summary}`;
      } else if (cls === 'inaccuracy') {
        m.commentary = `Langkah diam kurang tajam. ${playedInfo.summary}`;
      } else {
        m.commentary = `Langkah diam ini merugikan dan memberi ruang balik besar ke lawan. ${playedInfo.summary}`;
      }
    } else if (cls === 'brilliant') {
      m.commentary = `Menyelesaikan deret empat di ${fmtCoord(m.r, m.c)} (${m.val}).`;
    } else if (cls === 'book' && bookInfo) {
      m.commentary = `Langkah buku${bookInfo.name ? ` (${bookInfo.name})` : ''}. ${bookInfo.note}. ${playedInfo.summary}`;
    } else if (cls === 'blunder') {
      if (turn === 19 && player === RED && effectiveEvalPlayed <= -750000 && nextBest) {
        m.commentary = `Membiarkan lawan menang langsung tiebreak Giliran 20 lewat ${nextBest.factor}×${playedFactor}=${nextBest.val} di ${fmtCoord(nextBest.r, nextBest.c)}.`;
      } else if (playedInfo.refuteCell) {
        m.commentary = `Kesalahan fatal. ${playedInfo.summary}`;
      } else if (evalBest >= 900000 && effectiveEvalPlayed < 750000) {
        m.commentary = `Melewatkan langkah menang paksa (${formatEvalScore(evalBest)}). ${playedInfo.summary}`;
      } else if (evalBest >= 750000 && effectiveEvalPlayed < 750000) {
        m.commentary = `Melewatkan kemenangan tiebreak langsung. ${playedInfo.summary}`;
      } else if (effectiveEvalPlayed <= -750000) {
        m.commentary = `Membiarkan lawan mengunci kemenangan. ${playedInfo.summary}`;
      } else if (effectiveEvalPlayed > 2500) {
        m.commentary = `Melewatkan peluang yang jauh lebih tajam (masih unggul). ${playedInfo.summary}`;
      } else {
        m.commentary = `Memberi ruang balik besar pada lawan. ${playedInfo.summary}`;
      }
    } else if (cls === 'inaccuracy') {
      m.commentary = effectiveEvalPlayed > 2500
        ? `Sedikit longgar, meski masih unggul. ${playedInfo.summary}`
        : `Kurang tajam. ${playedInfo.summary}`;
    } else if (cls === 'great') {
      const altTxt = secondBest ? ` (terbaik ke-2 ${secondBest.val} di ${fmtCoord(secondBest.r, secondBest.c)} turun ke ${formatEvalScore(secondEval)})` : '';
      m.commentary = `Satu-satunya langkah kuat! Pilihan lain jauh lebih lemah${altTxt}. ${playedInfo.summary}`;
    } else if (cls === 'best') {
      m.commentary = matchedBest
        ? `Pilihan terbaik Apex (D${best ? best.depth : '-'}). ${playedInfo.summary}`
        : `Sama kuatnya dengan pilihan terbaik Apex (D${best ? best.depth : '-'}). ${playedInfo.summary}`;
    } else if (cls === 'excellent') {
      m.commentary = `Sangat solid, nyaris setara pilihan terbaik. ${playedInfo.summary}`;
    } else {
      m.commentary = `Masih aman, tapi ada pilihan yang lebih kuat. ${playedInfo.summary}`;
    }

    // Populate Turn 1's nextBestMove and accurate evalAfter once Turn 2 is analyzed
    if (moveIndex === 1 && prev && !prev.isSkippedTurn && best) {
      prev.nextBestMove = best;
      prev.evalAfter = -evalBest;
    }
  }

  function recomputeMatchSummaryStats(match, isFinal) {
    const qc = {
      red: { brilliant: 0, great: 0, best: 0, excellent: 0, good: 0, book: 0, inaccuracy: 0, blunder: 0, pass: 0 },
      yellow: { brilliant: 0, great: 0, best: 0, excellent: 0, good: 0, book: 0, inaccuracy: 0, blunder: 0, pass: 0 }
    };
    let rSum = 0, rCnt = 0, ySum = 0, yCnt = 0;

    for (let i = 0; i < match.moves.length; i++) {
      const m = match.moves[i];
      const pk = m.player === RED ? 'red' : 'yellow';
      const cls = m.classification || 'good';
      if (qc[pk][cls] !== undefined) qc[pk][cls]++;
      if (typeof m.accScore === 'number' || (!m.isSkippedTurn && m.r !== null)) {
        const a = typeof m.accScore === 'number' ? m.accScore : (i === 0 ? 95 : 80);
        if (m.player === RED) { rSum += a; rCnt++; }
        else { ySum += a; yCnt++; }
      }
    }

    const redAcc = rCnt ? (rSum / rCnt).toFixed(1) : '80.0';
    const yelAcc = yCnt ? (ySum / yCnt).toFixed(1) : '80.0';
    const baseSummary = `${match.winnerName} menutup laga dengan akurasi ${match.winner === RED ? redAcc : yelAcc}% dalam ${match.totalTurns} giliran. Klik grafik atau langkah untuk memeriksa titik baliknya.`;
    match.analysis = {
      version: isFinal ? 12 : 2,
      redAccuracy: redAcc,
      yellowAccuracy: yelAcc,
      qualityCounts: qc,
      coachSummary: match.isOlympiad
        ? `${match.takeaway} (${baseSummary})`
        : baseSummary
    };

    if (isFinal) {
      if (match.isOlympiad) {
        saveOlympiadAccCache(match.id, redAcc, yelAcc);
      } else {
        const all = getStoredMatches();
        const idx = all.findIndex(x => x.id === match.id);
        if (idx !== -1) { all[idx] = match; saveStoredMatches(all); }
      }
      const histModal = document.getElementById('history-modal');
      if (histModal && !histModal.classList.contains('hidden')) {
        if (activeHistoryTab === 'olympiad') renderOlympiadList();
        else renderHistoryList();
      }
    }
    if (currentReviewMatch && currentReviewMatch.id === match.id) {
      refreshReviewStatsUI(match);
      const retryBtn = document.getElementById('btn-review-retry-mistakes');
      if (retryBtn) {
        const hasMistakes = (match.moves || []).some((m, i) => i > 0 && !m.isSkippedTurn && m.bestMove && (m.classification === 'blunder' || m.classification === 'inaccuracy'));
        retryBtn.classList.toggle('hidden', !hasMistakes);
      }
    }
  }

  function handleAnalysisWorkerMessage(e) {
    const msg = e.data;
    if (msg.type === 'analyzeStepResult') {
      batchJobInFlight = false;
      if (msg.batchId !== batchAnalysisId || !currentReviewMatch) {
        pumpAnalysisWorker();
        return;
      }
      applyAnalyzedStepToMatch(currentReviewMatch, msg.moveIndex, msg.best, msg.evalPlayed, msg.nextBest || null, msg.secondBest || null);
      batchPendingCount = Math.max(0, batchPendingCount - 1);
      const done = batchTotalCount - batchPendingCount;
      const isDone = batchPendingCount <= 0;
      updateAnalysisProgressUI(done, batchTotalCount, !isDone);
      const summaryEl = document.getElementById('review-summary-view');
      const summaryVisible = Boolean(summaryEl && !summaryEl.classList.contains('hidden'));
      const statsStride = IS_LOW_END ? 4 : 2;
      if (isDone || summaryVisible || done % statsStride === 0) {
        recomputeMatchSummaryStats(currentReviewMatch, isDone);
      }
      if (isDone) populateReviewMovesList();
      else renderReviewMoveStrip(true);
      if (!isWhatIfMode) {
        const graphStride = IS_LOW_END ? 2 : 1;
        if (isDone || done === 1 || done % graphStride === 0) {
          syncMomentumGraph(currentReviewMatch.moves, currentReviewStep, true);
        }
        if (msg.moveIndex === currentReviewStep || (msg.moveIndex === 1 && currentReviewStep === 0) || isDone) {
          renderReviewStep(currentReviewStep, false);
        }
      }
      if (!isDone || pendingLiveEval) {
        clearTimeout(batchPumpTimer);
        batchPumpTimer = setTimeout(pumpAnalysisWorker, pendingLiveEval ? 0 : (IS_LOW_END ? 20 : 4));
      }
      return;
    }

    if (msg.type === 'liveEvalResult') {
      if (msg.stage === 2 && msg.target !== 'main') {
        batchJobInFlight = false;
        clearTimeout(batchPumpTimer);
        batchPumpTimer = setTimeout(pumpAnalysisWorker, IS_LOW_END ? 12 : 4);
      }
      if (msg.target === 'main') {
        if (msg.id !== mainLiveEvalReqId || !mainLiveEvalEnabled) return;
        const res = msg.result;
        const pill = document.getElementById('main-live-eval-pill');
        if (res && pill) {
          const evRed = currentPlayer === RED ? res.score : -res.score;
          pill.textContent = res.cell ? `${formatEvalScore(evRed)} · f${res.factor}→${res.product}` : formatEvalScore(evRed);
        }
        return;
      }
      if (msg.id !== liveEvalReqId) return;
      const res = msg.result;
      if (!res) return;
      applyLiveBestToBoardAndPanel(res, msg.stage === 2, msg.topLines || []);
      return;
    }

    if (msg.type === 'sandboxEvalProgress') {
      handleSandboxEvalProgress(msg);
    }
  }

  function updateAnalysisProgressUI(done, total, active) {
    const bar = document.getElementById('analysis-progress-bar');
    const txt = document.getElementById('analysis-progress-text');
    const badge = document.getElementById('analysis-depth-badge');
    if (!bar) return;
    if (!active) { bar.classList.add('hidden'); return; }
    bar.classList.remove('hidden');
    txt.textContent = `Analisis Apex · Langkah ${done}/${total}`;
    badge.textContent = IS_LOW_END ? 'D6' : 'D7';
  }

  function triggerLiveBoardEval(gridMat, player, curFac, oppFac, turnEst) {
    if (!curFac || !oppFac || check4InARow(gridMat)) return;
    liveEvalReqId++;
    const myId = liveEvalReqId;
    clearTimeout(liveEvalDebounceTimer);
    const params = {
      grid: cloneGrid(gridMat),
      player,
      curFac,
      oppFac,
      turnCount: turnEst,
      redMarksLeft: Math.max(0, 16 - Math.floor(turnEst / 2)),
      yellowMarksLeft: Math.max(0, 16 - Math.floor((turnEst - 1) / 2)),
      isOvertime: turnEst > 20,
      canStandingExploit: (!isWhatIfMode && currentReviewMatch && currentReviewStep >= 0)
        ? (getWarningsBeforeStep(currentReviewMatch.moves, currentReviewStep + 1, player) === 0)
        : false,
      lowMemory: IS_LOW_END
    };
    const tagEl = document.getElementById('stepper-best-tag');
    if (tagEl) tagEl.textContent = 'Menghitung...';
    const dispatch = () => {
      if (myId !== liveEvalReqId) return;
      const w = ensureAnalysisWorker();
      if (!w) {
        configureMemory(IS_LOW_END);
        const targetD = IS_LOW_END ? 6 : 7;
        const res = findBestMove(Object.assign({}, params, { timeLimitMs: IS_LOW_END ? 450 : 1200, maxDepth: targetD, clearTT: true, exactDepth: true, useBook: false }));
        if (res) applyLiveBestToBoardAndPanel(res, true);
        return;
      }
      pendingLiveEval = { id: myId, params };
      pumpAnalysisWorker();
    };
    liveEvalDebounceTimer = setTimeout(dispatch, IS_LOW_END ? 150 : 60);
  }

  function applyLiveBestToBoardAndPanel(res, isFinalStage, rawTopLines = []) {
    const mv = normalizeBestMove(res);
    if (!mv) return;
    let gridMat, side, curFac, oppFac, turnEst, redAfter = null, yelAfter = null;
    if (isWhatIfMode) {
      gridMat = whatIfGrid;
      side = whatIfTurnPlayer;
      curFac = side === RED ? whatIfRedFactor : whatIfYellowFactor;
      oppFac = side === RED ? whatIfYellowFactor : whatIfRedFactor;
      turnEst = Math.max(2, whatIfBaseStep + 2 + whatIfMovesTrail.length);
      const baseMoves = (currentReviewMatch && whatIfBaseStep >= 0) ? currentReviewMatch.moves.slice(0, whatIfBaseStep + 1) : [];
      const rUsed = baseMoves.filter(x => x.player === RED).length + whatIfMovesTrail.filter(x => x.player === RED).length + (side === RED ? 1 : 0);
      const yUsed = baseMoves.filter(x => x.player === YELLOW).length + whatIfMovesTrail.filter(x => x.player === YELLOW).length + (side === YELLOW ? 1 : 0);
      redAfter = Math.max(0, 16 - rUsed);
      yelAfter = Math.max(0, 16 - yUsed);
    } else if (currentReviewMatch && currentReviewStep >= 0) {
      const m = currentReviewMatch.moves[currentReviewStep];
      if (!m) return;
      gridMat = m.gridAfter;
      side = m.player === RED ? YELLOW : RED;
      curFac = side === RED ? m.redFactor : m.yellowFactor;
      oppFac = side === RED ? m.yellowFactor : m.redFactor;
      turnEst = (m.turn || currentReviewStep + 1) + 1;
      const soFar = currentReviewMatch.moves.slice(0, currentReviewStep + 1);
      const rUsed = soFar.filter(x => x.player === RED).length + (side === RED ? 1 : 0);
      const yUsed = soFar.filter(x => x.player === YELLOW).length + (side === YELLOW ? 1 : 0);
      redAfter = Math.max(0, 16 - rUsed);
      yelAfter = Math.max(0, 16 - yUsed);
    } else {
      return;
    }

    if (!isMoveLegalOnGrid(gridMat, curFac, oppFac, mv)) return;
    const normLines = Array.isArray(rawTopLines) && rawTopLines.length > 0
      ? rawTopLines.map(normalizeBestMove).filter(Boolean)
      : [mv];
    if (isWhatIfMode) {
      whatIfCurrentBest = mv;
      whatIfTopLines = normLines;
      if (whatIfMovesTrail.length > 0) {
        const lastWi = whatIfMovesTrail[whatIfMovesTrail.length - 1];
        const actualNext = (whatIfMovesTrail.length === 1 && currentReviewMatch && currentReviewMatch.moves)
          ? currentReviewMatch.moves[whatIfBaseStep + 1]
          : null;
        const matchesActual = Boolean(actualNext && !actualNext.isSkippedTurn && actualNext.r === lastWi.r && actualNext.c === lastWi.c &&
          (actualNext.player === RED ? actualNext.redFactor : actualNext.yellowFactor) === lastWi.factor &&
          actualNext.classification && actualNext.label && actualNext.label !== 'Menganalisis...');
        if (matchesActual) {
          lastWi.classification = actualNext.classification;
          lastWi.label = actualNext.label;
        } else {
          gradeWhatIfEntry(lastWi, -mv.score);
        }
        syncWhatIfLastMoveVisuals();
      }
    } else {
      reviewLiveNextBest = mv;
      reviewTopLines = normLines;
      if (currentReviewMatch && currentReviewMatch.moves[currentReviewStep]) {
        currentReviewMatch.moves[currentReviewStep].nextBestMove = mv;
        if (normLines.length > 1) currentReviewMatch.moves[currentReviewStep].topLines = normLines;
      }
    }

    const box = document.getElementById('stepper-best-move-box');
    box.classList.remove('hidden');
    const sideLabel = side === RED ? 'Merah' : 'Kuning';
    const lblEl = document.getElementById('stepper-best-label');
    if (lblEl) lblEl.textContent = isWhatIfMode ? `Saran Simulasi (${sideLabel}):` : `Saran Sekarang (${sideLabel}):`;
    document.getElementById('stepper-best-move-text').textContent = mv.isStandingExploit
      ? `Tahan Pion / Diam (tetap di faktor ${curFac}, +2 bobot, 1 pion hangus)`
      : `Faktor ${curFac}→${mv.factor} (${mv.factor}×${oppFac}=${mv.val}) di ${fmtCoord(mv.r, mv.c)}`;
    document.getElementById('stepper-best-tag').textContent = `D${mv.depth}${isFinalStage ? '' : '+'}`;

    const intent = mv.isStandingExploit
      ? { summary: `Menahan pion faktor tetap di ${curFac} untuk menghindari jebakan lawan.` }
      : describeMoveIntent(gridMat, side, curFac, oppFac, mv.factor, mv.r, mv.c, turnEst, redAfter, yelAfter, turnEst > 20);
    const intentEl = document.getElementById('stepper-best-intent');
    if (intentEl) intentEl.textContent = sanitizeLegacyCoords(intent.summary);
    const pvEl = document.getElementById('stepper-pv-line');
    if (pvEl) pvEl.innerHTML = renderPVPills(mv.pv, isWhatIfMode ? 'whatif' : 'next', 7);
    const navEl = document.getElementById('stepper-next-pv-nav');
    if (navEl) navEl.classList.toggle('hidden', !(Array.isArray(mv.pv) && mv.pv.length > 0));
    renderAltLines(normLines, side);

    for (let i = 0; i < reviewCellEls.length; i++) {
      const cell = reviewCellEls[i];
      const r = (i / 9) | 0, c = i % 9;
      const isRec = !mv.isStandingExploit && r === mv.r && c === mv.c && !cell.classList.contains('is-red') && !cell.classList.contains('is-yellow');
      cell.classList.toggle('is-recommended', isRec);
      if (isRec) cell.classList.remove('is-missed-best');
    }

    const overlayOpts = {};
    if (!isWhatIfMode && currentReviewMatch && currentReviewStep >= 1) {
      const m = currentReviewMatch.moves[currentReviewStep];
      const showMissed = Boolean(
        m && m.bestMove && !m.bestMove.isStandingExploit && !m.matchedBest && gridMat[m.bestMove.r][m.bestMove.c] === EMPTY && m.r !== null &&
        (m.classification === 'blunder' || m.classification === 'inaccuracy' || (typeof m.wpLoss === 'number' && m.wpLoss >= 0.06))
      );
      if (showMissed) {
        overlayOpts.missed = { fromR: m.r, fromC: m.c, toR: m.bestMove.r, toC: m.bestMove.c };
      }
      if (m && m.refuteCell && m.r !== null) {
        overlayOpts.refute = { fromR: m.r, fromC: m.c, toR: m.refuteCell.r, toC: m.refuteCell.c };
      }
    }
    if (intent.targetGap) {
      overlayOpts.nextThreat = { fromR: mv.r, fromC: mv.c, toR: intent.targetGap.r, toC: intent.targetGap.c };
    }
    drawReviewBoardOverlay(overlayOpts);

    const evRed = side === RED ? mv.score : -mv.score;
    const redPct = evalToBarRedPct(evRed);
    document.getElementById('eval-bar-yellow').style.height = `${(100 - redPct).toFixed(1)}%`;
    document.getElementById('eval-score-text').textContent = formatEvalScore(evRed);
  }

  // ── Arsip Laga Lomba UNESA & Modal Riwayat ───────────────────────────────
  let olympiadFilter = 'all';
  let olympiadOpeningFilter = null;
  let olympiadSearchQuery = '';

  function normalizeOpeningKey(g) {
    if (g.rawMoves && g.rawMoves.length > 0) {
      const [, rf, yf, r, c] = g.rawMoves[0];
      return `${rf * yf} di ${fmtCoord(r, c)}`;
    }
    return g.openingLabel || '';
  }

  function getOlympiadMatches() {
    if (hydratedOlympiadCache) return hydratedOlympiadCache;
    const rawList = window.LRPOlympiadGames || [];
    hydratedOlympiadCache = rawList.map(g => {
      const mat = createEmptyGrid();
      const moves = [];
      for (let i = 0; i < g.rawMoves.length; i++) {
        const [player, rf, yf, r, c] = g.rawMoves[i];
        mat[r][c] = player;
        const val = BOARD_DATA[r][c];
        moves.push({
          moveIndex: i,
          turn: i + 1,
          player,
          playerName: player === RED ? g.p1Title : g.p2Title,
          r,
          c,
          val,
          product: val,
          redFactor: rf,
          yellowFactor: yf,
          gridAfter: cloneGrid(mat),
          timeRemaining: 5,
          timestamp: i
        });
      }
      return {
        id: g.id,
        isOlympiad: true,
        year: g.year,
        stage: g.stage,
        dateStr: `${g.dateStr} · ${g.stage}`,
        customTitle: g.title,
        openingLabel: g.openingLabel,
        openingKey: normalizeOpeningKey(g),
        resultLabel: g.resultLabel,
        endType: g.endType || (g.resultLabel && g.resultLabel.toLowerCase().includes('deret 4') ? '4inarow' : 'tiebreak'),
        gameMode: 'pvp',
        winner: g.winner,
        winnerName: g.winnerName,
        p1Title: g.p1Title,
        p2Title: g.p2Title,
        totalTurns: moves.length,
        red3s: countRuns(mat, RED, 3),
        yellow3s: countRuns(mat, YELLOW, 3),
        youtubeUrl: g.youtubeUrl,
        takeaway: g.takeaway,
        videoNote: g.videoNote,
        notes: g.videoNote,
        moves,
        analysis: null
      };
    });
    return hydratedOlympiadCache;
  }

  function renderOlympiadMetaBar(all) {
    const bar = document.getElementById('olympiad-meta-bar');
    if (!bar) return;
    const total = all.length;
    if (!total) { bar.innerHTML = ''; return; }
    let d4 = 0, tb = 0, dr = 0, p1w = 0, p2w = 0;
    const openCounts = new Map();
    for (const m of all) {
      if (m.endType === '4inarow') d4++;
      else if (m.endType === 'draw' || m.winner === 0) dr++;
      else tb++;
      if (m.winner === RED) p1w++;
      else if (m.winner === YELLOW) p2w++;
      openCounts.set(m.openingKey, (openCounts.get(m.openingKey) || 0) + 1);
    }
    const d4Pct = Math.round((d4 / total) * 100);
    const tbPct = Math.round(((tb + dr) / total) * 100);
    const topOpenings = Array.from(openCounts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 4);

    bar.innerHTML = `
      <div class="olympiad-meta-stats">
        <div class="olympiad-meta-item">
          <span class="olympiad-meta-val">${total}</span>
          <span class="olympiad-meta-lbl">Laga terverifikasi</span>
        </div>
        <div class="olympiad-meta-item">
          <span class="olympiad-meta-val">${d4} (${d4Pct}%)</span>
          <span class="olympiad-meta-lbl">Menang Deret 4</span>
        </div>
        <div class="olympiad-meta-item">
          <span class="olympiad-meta-val">${tb + dr} (${tbPct}%)</span>
          <span class="olympiad-meta-lbl">Tiebreak / Imbang</span>
        </div>
        <div class="olympiad-meta-item">
          <span class="olympiad-meta-val">${p1w} - ${p2w}${dr ? ` (${dr} imbang)` : ''}</span>
          <span class="olympiad-meta-lbl">Skor P1 vs P2</span>
        </div>
      </div>
      <div class="olympiad-opening-row">
        <span class="olympiad-opening-label">Pembukaan populer:</span>
        ${topOpenings.map(([key, cnt]) => {
          const active = olympiadOpeningFilter === key ? ' active' : '';
          return `<button type="button" class="olympiad-chip mono${active}" onclick="filterOlympiadByOpening('${escapeHtml(key)}')">${escapeHtml(key)} (${cnt})</button>`;
        }).join('')}
        ${olympiadOpeningFilter ? `<button type="button" class="olympiad-chip" onclick="filterOlympiadByOpening(null)">Reset</button>` : ''}
      </div>
    `;
  }

  function setOlympiadFilter(filter) {
    olympiadFilter = filter || 'all';
    document.querySelectorAll('#olympiad-toolbar .olympiad-chip').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.of === olympiadFilter);
    });
    renderOlympiadList();
  }

  function filterOlympiadByOpening(openingKey) {
    olympiadOpeningFilter = (olympiadOpeningFilter === openingKey) ? null : openingKey;
    renderOlympiadList();
  }

  const OLY_ACC_STORAGE_KEY = 'lrp_oly_acc_v1';
  function getOlympiadAccCache() {
    try { return JSON.parse(localStorage.getItem(OLY_ACC_STORAGE_KEY) || '{}') || {}; } catch (e) { return {}; }
  }
  function saveOlympiadAccCache(id, redAcc, yelAcc) {
    try {
      const cache = getOlympiadAccCache();
      cache[id] = { r: String(redAcc), y: String(yelAcc), v: 7 };
      localStorage.setItem(OLY_ACC_STORAGE_KEY, JSON.stringify(cache));
    } catch (e) {}
  }

  function getAccTierClass(valStr) {
    const n = parseFloat(valStr);
    if (!Number.isFinite(n)) return 'mid';
    if (n >= 75) return 'good';
    if (n >= 58) return 'mid';
    return 'low';
  }

  function renderSingleAccBadgeHTML(acc, side, oppAcc, matchId) {
    const cls = getAccTierClass(acc);
    const txt = escapeHtml(`${acc}%`);
    const tip = oppAcc && oppAcc !== '-'
      ? `Akurasimu ${acc}% · Lawan ${oppAcc}% · Klik untuk analisis`
      : `Akurasimu ${acc}% · Klik untuk analisis`;
    return `<button type="button" class="hist-acc-single acc-${cls}" onclick="openGameReview('${matchId}')" title="${escapeHtml(tip)}">${txt}</button>`;
  }

  function renderAccBadgeHTML(redAcc, yelAcc, matchId) {
    const rCls = getAccTierClass(redAcc);
    const yCls = getAccTierClass(yelAcc);
    const rTxt = escapeHtml(`${redAcc}%`);
    const yTxt = escapeHtml(`${yelAcc}%`);
    const inner = `<span class="hist-acc-chip acc-${rCls}" title="Akurasi Merah ${rTxt}"><span class="hist-acc-dot red"></span>${rTxt}</span><span class="hist-acc-chip acc-${yCls}" title="Akurasi Kuning ${yTxt}"><span class="hist-acc-dot yellow"></span>${yTxt}</span>`;
    return matchId
      ? `<button type="button" class="hist-acc-group" onclick="openGameReview('${matchId}')" title="Akurasi laga (klik untuk buka analisis)">${inner}</button>`
      : `<span class="hist-acc-group is-static" title="Akurasi Merah / Kuning">${inner}</span>`;
  }

  function renderOlympiadList() {
    const box = document.getElementById('olympiad-list-container');
    if (!box) return;
    const all = getOlympiadMatches();
    renderOlympiadMetaBar(all);
    const q = (olympiadSearchQuery || '').trim().toLowerCase();
    const list = all.filter(m => {
      if (olympiadFilter === '2026' && m.year !== 2026) return false;
      if (olympiadFilter === '2025' && m.year !== 2025) return false;
      if (olympiadFilter === 'final' && !m.stage.toLowerCase().includes('final ·') && m.stage.toLowerCase().includes('semifinal')) return false;
      if (olympiadFilter === 'semi' && !m.stage.toLowerCase().includes('semifinal')) return false;
      if (olympiadFilter === '4inarow' && m.endType !== '4inarow') return false;
      if (olympiadFilter === 'tiebreak' && m.endType === '4inarow') return false;
      if (olympiadOpeningFilter && m.openingKey !== olympiadOpeningFilter) return false;
      if (q) {
        const hay = `${m.year} ${m.stage} ${m.customTitle} ${m.openingLabel} ${m.resultLabel} ${m.takeaway}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    const sub = document.getElementById('history-stats-subtitle');
    if (sub && activeHistoryTab === 'olympiad') {
      sub.textContent = list.length === all.length
        ? `${all.length} laga turnamen 2025-2026 siap dianalisis`
        : `Menampilkan ${list.length} dari ${all.length} laga turnamen`;
    }
    if (!list.length) {
      box.innerHTML = `<div class="olympiad-empty">Tidak ada laga yang cocok dengan filter saat ini.</div>`;
      return;
    }
    const olyAccCache = getOlympiadAccCache();
    box.innerHTML = list.map(m => {
      const chipCls = m.winner === RED ? 'red' : (m.winner === YELLOW ? 'yellow' : '');
      const chipStyle = m.winner === 0 ? 'padding:2px 8px;background:var(--surface-muted);color:var(--ink-secondary);border:1px solid var(--border);' : 'padding:2px 8px;';
      const hasMemAcc = m.analysis && m.analysis.version >= 3 && m.analysis.redAccuracy !== '-' && m.analysis.yellowAccuracy !== '-';
      const cached = olyAccCache[m.id];
      const accHtml = hasMemAcc
        ? renderAccBadgeHTML(m.analysis.redAccuracy, m.analysis.yellowAccuracy, '')
        : (cached ? renderAccBadgeHTML(cached.r, cached.y, '') : '');
      return `
      <article class="olympiad-card">
        <div class="olympiad-card-head">
          <div class="olympiad-badges">
            <span class="olympiad-year">LRP ${m.year}</span>
            <span class="player-tag">${escapeHtml(m.stage)}</span>
            <span class="player-tag mono">${escapeHtml(m.openingLabel)}</span>
          </div>
          <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap; justify-content:flex-end;">
            ${accHtml}
            <span class="result-chip ${chipCls}" style="${chipStyle}">${escapeHtml(m.resultLabel)}</span>
          </div>
        </div>
        <div class="olympiad-title">${escapeHtml(m.customTitle)}</div>
        <p class="olympiad-takeaway">${escapeHtml(m.takeaway)}</p>
        <div class="olympiad-note">${escapeHtml(m.videoNote)}</div>
        <div class="olympiad-actions">
          <button class="btn btn-accent" onclick="openGameReview('${m.id}')">Buka di Papan Analisis</button>
          <a class="btn btn-outline" href="${escapeHtml(m.youtubeUrl)}" target="_blank" rel="noopener noreferrer">Tonton di YouTube</a>
        </div>
      </article>
    `;
    }).join('');
  }

  function setHistoryModalTab(tab) {
    activeHistoryTab = tab;
    const isOly = tab === 'olympiad';
    const titleEl = document.getElementById('history-modal-title');
    if (titleEl) titleEl.textContent = isOly ? 'Arsip Turnamen' : 'Riwayat Lagaku';
    document.getElementById('tab-hist-olympiad').classList.toggle('active', isOly);
    document.getElementById('tab-hist-mine').classList.toggle('active', !isOly);
    document.getElementById('history-olympiad-panel').classList.toggle('hidden', !isOly);
    document.getElementById('history-list-container').classList.toggle('hidden', isOly);
    document.getElementById('history-mine-toolbar').classList.toggle('hidden', isOly);
    const formWrap = document.getElementById('history-form-wrap');
    if (formWrap && isOly) formWrap.classList.add('hidden');
    if (isOly) closeHistoryFilterPopover();
    if (isOly) {
      renderOlympiadList();
      const cnt = getOlympiadMatches().length;
      document.getElementById('history-stats-subtitle').textContent = `${cnt} laga turnamen 2025-2026 siap dianalisis`;
    } else {
      renderHistoryList();
    }
    if (activePageView === 'history') pushNavState('history');
  }

  function openHistoryModal(preferredTab = null) {
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    const mine = getStoredMatches();
    const targetTab = preferredTab || (mine.length > 0 ? activeHistoryTab : 'olympiad');
    setHistoryModalTab(targetTab);
    showPageView('history');
  }
  function closeHistoryModal() {
    if (activePageView === 'history') showPageView('play');
    else {
      const el = document.getElementById('history-modal');
      if (el) el.classList.add('hidden');
    }
  }

  function setHistoryFilter(filter) {
    historyFilter = filter;
    updateHistoryFilterUI();
    renderHistoryList();
  }

  function isMatchAnalyzed(m) {
    return Boolean(
      m && m.analysis &&
      Number(m.analysis.version) >= 3 &&
      m.analysis.redAccuracy !== undefined &&
      m.analysis.redAccuracy !== '-' &&
      m.analysis.yellowAccuracy !== undefined &&
      m.analysis.yellowAccuracy !== '-'
    );
  }

  function getActiveHistoryFilterCount() {
    let n = 0;
    if (historyFilter === 'starred') n++;
    if (historyFilters.result !== 'all') n++;
    if (historyFilters.analyzed !== 'all') n++;
    if (historyFilters.clock !== 'all') n++;
    if (historyFilters.opponent !== 'all') n++;
    if (historyFilters.sort !== 'newest') n++;
    return n;
  }

  function updateHistoryFilterUI() {
    const allBtn = document.getElementById('btn-filter-all');
    const starBtn = document.getElementById('btn-filter-starred');
    if (allBtn) allBtn.classList.toggle('active', historyFilter === 'all');
    if (starBtn) starBtn.classList.toggle('active', historyFilter === 'starred');

    if (typeof document.querySelectorAll === 'function') {
      document.querySelectorAll('[data-hf-result]').forEach(el => {
        el.classList.toggle('active', el.dataset.hfResult === historyFilters.result);
      });
      document.querySelectorAll('[data-hf-analyzed]').forEach(el => {
        el.classList.toggle('active', el.dataset.hfAnalyzed === historyFilters.analyzed);
      });
      document.querySelectorAll('[data-hf-clock]').forEach(el => {
        el.classList.toggle('active', el.dataset.hfClock === historyFilters.clock);
      });
    }

    const sortSel = document.getElementById('hist-sort-select');
    if (sortSel) sortSel.value = historyFilters.sort;
    const oppSel = document.getElementById('hist-opponent-select');
    if (oppSel) oppSel.value = historyFilters.opponent;

    const count = getActiveHistoryFilterCount();
    const toggleBtn = document.getElementById('btn-hist-filter-toggle');
    const countEl = document.getElementById('hist-filter-count');
    if (toggleBtn) toggleBtn.classList.toggle('has-active', count > 0);
    if (countEl) {
      countEl.textContent = String(count);
      countEl.classList.toggle('hidden', count === 0);
    }
  }

  function setHistoryFilterField(field, value) {
    if (!historyFilters || !(field in historyFilters)) return;
    historyFilters[field] = value;
    updateHistoryFilterUI();
    renderHistoryList();
  }

  function resetHistoryFilters() {
    historyFilter = 'all';
    historyFilters = { result: 'all', sort: 'newest', analyzed: 'all', clock: 'all', opponent: 'all' };
    const searchEl = document.getElementById('history-search');
    if (searchEl) searchEl.value = '';
    updateHistoryFilterUI();
    renderHistoryList();
  }

  function toggleHistoryFilterPopover(event) {
    if (event) event.stopPropagation();
    const pop = document.getElementById('history-filter-popover');
    const btn = document.getElementById('btn-hist-filter-toggle');
    if (!pop) return;
    const willOpen = pop.classList.contains('hidden');
    pop.classList.toggle('hidden', !willOpen);
    if (btn && typeof btn.setAttribute === 'function') btn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
    if (willOpen) updateHistoryFilterUI();
  }

  function closeHistoryFilterPopover() {
    const pop = document.getElementById('history-filter-popover');
    const btn = document.getElementById('btn-hist-filter-toggle');
    if (pop) pop.classList.add('hidden');
    if (btn && typeof btn.setAttribute === 'function') btn.setAttribute('aria-expanded', 'false');
  }

  function renderHistoryFormStrip(matches) {
    const wrap = document.getElementById('history-form-wrap');
    const strip = document.getElementById('history-form-strip');
    const sumEl = document.getElementById('history-form-summary');
    if (!wrap || !strip) return;
    if (activeHistoryTab !== 'mine' || !matches.length) {
      wrap.classList.add('hidden');
      return;
    }
    wrap.classList.remove('hidden');

    const recent = matches.slice(0, 10).reverse(); // oldest -> newest (latest highlighted on right)
    let wins = 0, losses = 0, draws = 0;
    const bars = [];
    const padCount = Math.max(0, 10 - recent.length);
    for (let i = 0; i < padCount; i++) {
      bars.push(`<div class="hist-form-bar is-empty" aria-hidden="true"></div>`);
    }
    recent.forEach((m, idx) => {
      const isLatest = idx === recent.length - 1;
      const userSide = m.aiStartedAsRed ? YELLOW : RED;
      const info = getMatchDisplayPlayers(m);
      let cls = 'is-draw';
      let label = 'Seri';
      if (m.gameMode === 'ai') {
        if (m.winner === userSide) { cls = 'is-win'; label = 'Menang'; wins++; }
        else if (m.winner === RED || m.winner === YELLOW) { cls = 'is-loss'; label = 'Kalah'; losses++; }
        else { cls = 'is-draw'; label = 'Seri'; draws++; }
      } else {
        cls = 'is-pvp';
        label = m.winner === RED ? 'Merah menang (2P)' : (m.winner === YELLOW ? 'Kuning menang (2P)' : 'Seri (2P)');
      }
      const oppTxt = info.botInfo ? info.botInfo.withElo : '2 Pemain';
      const tip = `${label} vs ${oppTxt} · ${m.dateStr || ''}`.trim();
      bars.push(`<button type="button" class="hist-form-bar ${cls}${isLatest ? ' is-latest' : ''}" onclick="openGameReview('${m.id}')" title="${escapeHtml(tip)}" aria-label="${escapeHtml(tip)}"></button>`);
    });
    strip.innerHTML = bars.join('');
    if (sumEl) {
      sumEl.textContent = draws > 0 ? `${wins}M · ${losses}K · ${draws}S` : `${wins}M · ${losses}K`;
    }
  }

  function escapeHtml(str) {
    return String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function renderHistoryList() {
    const matches = getStoredMatches();
    const query = (document.getElementById('history-search').value || '').trim().toLowerCase();
    renderHistoryFormStrip(matches);
    updateHistoryFilterUI();

    const filtered = matches.filter(m => {
      if (historyFilter === 'starred' && !m.isStarred) return false;
      const userSide = m.aiStartedAsRed ? YELLOW : RED;
      const info = getMatchDisplayPlayers(m);
      const analyzed = isMatchAnalyzed(m);

      if (historyFilters.result !== 'all') {
        if (m.gameMode !== 'ai') {
          if (historyFilters.result !== 'draw' || m.winner === RED || m.winner === YELLOW) return false;
        } else {
          if (historyFilters.result === 'win' && m.winner !== userSide) return false;
          if (historyFilters.result === 'loss' && (m.winner === userSide || (m.winner !== RED && m.winner !== YELLOW))) return false;
          if (historyFilters.result === 'draw' && (m.winner === RED || m.winner === YELLOW)) return false;
        }
      }
      if (historyFilters.analyzed === 'yes' && !analyzed) return false;
      if (historyFilters.analyzed === 'no' && analyzed) return false;
      if (historyFilters.clock !== 'all') {
        if (!m.clockMode || m.clockMode !== historyFilters.clock) return false;
      }
      if (historyFilters.opponent !== 'all') {
        if (historyFilters.opponent === 'pvp') {
          if (m.gameMode === 'ai') return false;
        } else {
          if (m.gameMode !== 'ai' || !info.botInfo || info.botInfo.tier !== historyFilters.opponent) return false;
        }
      }
      if (!query) return true;
      const botHay = info.botInfo ? `${info.botInfo.name} ${info.botInfo.tier} ${info.botInfo.shortTier} ${info.botInfo.tag} ${info.botInfo.elo || ''}` : '2 pemain';
      return `${m.customTitle || ''} ${m.customNote || ''} ${m.winnerName || ''} ${m.dateStr || ''} ${m.reason || ''} ${botHay}`.toLowerCase().includes(query);
    });

    if (historyFilters.sort === 'oldest') {
      filtered.sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));
    } else if (historyFilters.sort === 'accuracy') {
      const getUserAccNum = m => {
        if (!isMatchAnalyzed(m)) return -1;
        const us = m.aiStartedAsRed ? YELLOW : RED;
        const raw = us === RED ? m.analysis.redAccuracy : m.analysis.yellowAccuracy;
        const n = parseFloat(raw);
        return Number.isFinite(n) ? n : -1;
      };
      filtered.sort((a, b) => getUserAccNum(b) - getUserAccNum(a));
    } else {
      filtered.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
    }

    const totalStarred = matches.filter(m => m.isStarred).length;
    document.getElementById('history-stats-subtitle').textContent =
      filtered.length !== matches.length
        ? `${filtered.length} dari ${matches.length} laga · ${totalStarred} berbintang`
        : `${matches.length} tersimpan · ${totalStarred} berbintang`;

    const container = document.getElementById('history-list-container');
    if (filtered.length === 0) {
      const emptyMsg = matches.length === 0
        ? 'Belum ada laga tersimpan. Selesaikan satu pertandingan untuk melihatnya di sini.'
        : 'Tidak ada laga yang cocok dengan filter ini.';
      container.innerHTML = `<div style="text-align:center; padding:32px; color:var(--ink-muted); font-size:12.5px;">${emptyMsg}</div>`;
      return;
    }

    container.innerHTML = filtered.map(m => {
      const userSide = m.aiStartedAsRed ? YELLOW : RED;
      const analyzed = isMatchAnalyzed(m);
      const info = getMatchDisplayPlayers(m);
      let outcomeCls = 'is-draw';
      let outcomeText = 'Seri';
      if (m.gameMode === 'ai') {
        if (m.winner === userSide) { outcomeCls = 'is-win'; outcomeText = 'Menang'; }
        else if (m.winner === RED || m.winner === YELLOW) { outcomeCls = 'is-loss'; outcomeText = 'Kalah'; }
      } else if (m.winner === RED) {
        outcomeCls = 'is-red-win'; outcomeText = 'Merah';
      } else if (m.winner === YELLOW) {
        outcomeCls = 'is-yel-win'; outcomeText = 'Kuning';
      }

      let titleHtml = '';
      if (m.customTitle) {
        titleHtml = `<span>${escapeHtml(m.customTitle)}</span>`;
      } else if (m.gameMode === 'ai' && info.botInfo) {
        titleHtml = `<span>${escapeHtml(info.botInfo.name)}</span><span class="bot-elo-chip mono">${escapeHtml(info.botInfo.tag)}</span>`;
      } else {
        titleHtml = `<span>${escapeHtml(m.p1Title || 'Merah')} vs ${escapeHtml(m.p2Title || 'Kuning')}</span>`;
      }

      const sideDotHtml = m.gameMode === 'ai'
        ? `<span class="hist-side-dot ${userSide === RED ? 'red' : 'yellow'}" title="Kamu bermain sebagai ${userSide === RED ? 'Merah' : 'Kuning'}"></span>`
        : '';
      const clockTxt = m.clockMode === 'casual' ? ' · Bebas' : (m.clockMode === 'timed' ? ' · 23+7 dtk' : '');
      const noteHtml = m.customNote ? `<div class="history-item-note">${escapeHtml(m.customNote)}</div>` : '';
      const userAcc = userSide === RED ? m.analysis?.redAccuracy : m.analysis?.yellowAccuracy;
      const oppAcc = userSide === RED ? m.analysis?.yellowAccuracy : m.analysis?.redAccuracy;
      const reviewBtnHtml = analyzed
        ? (m.gameMode === 'ai'
            ? renderSingleAccBadgeHTML(userAcc, userSide, oppAcc, m.id)
            : renderAccBadgeHTML(m.analysis.redAccuracy, m.analysis.yellowAccuracy, m.id))
        : `<button class="btn btn-outline hist-analyze-btn" onclick="openGameReview('${m.id}')">Analisis</button>`;
      const avatarHtml = (m.gameMode === 'ai' && info.botInfo && info.botInfo.avatar)
        ? `<img class="hist-bot-avatar" src="${escapeHtml(info.botInfo.avatar)}" alt="${escapeHtml(info.botInfo.name)}" loading="lazy">`
        : '';
      return `
        <div class="history-item ${outcomeCls}">
          <div class="hist-left-zone" onclick="openGameReview('${m.id}')">
            <div class="hist-left-actions">
              <button class="btn btn-outline hist-mini-btn" onclick="editMatchNote('${m.id}', event)" title="Ubah judul atau catatan">Ubah</button>
              <button class="btn btn-outline hist-mini-btn hist-mini-del" onclick="deleteMatch('${m.id}', event)" title="Hapus laga ini">Hapus</button>
            </div>
          </div>
          <div class="history-item-main" onclick="openGameReview('${m.id}')">
            ${avatarHtml}
            <div class="hist-main-text">
              <div class="history-item-title">
                ${titleHtml}
                <span class="hist-outcome-txt">${outcomeText}</span>
              </div>
              <div class="history-item-meta">${sideDotHtml}<span>${escapeHtml(m.dateStr || '')} ${escapeHtml(m.timeStr || '')}${clockTxt} · ${m.totalTurns || 0} giliran · Deret 3: ${m.red3s || 0}-${m.yellow3s || 0}</span></div>
              ${noteHtml}
            </div>
          </div>
          <div class="history-item-actions">
            ${reviewBtnHtml}
            <button class="star-btn ${m.isStarred ? 'starred' : ''}" onclick="toggleMatchStar('${m.id}', event)" title="Bintang">${m.isStarred ? '★' : '☆'}</button>
          </div>
        </div>
      `;
    }).join('');
  }

  function toggleMatchStar(id, event) {
    if (event) event.stopPropagation();
    const matches = getStoredMatches();
    const m = matches.find(x => x.id === id);
    if (!m) return;
    m.isStarred = !m.isStarred;
    saveStoredMatches(matches);
    renderHistoryList();
    if (currentReviewMatch && currentReviewMatch.id === id) {
      currentReviewMatch.isStarred = m.isStarred;
      updateReviewStarBtn();
    }
  }

  function showConfirmDialog({ title, desc, confirmText = 'Lanjut', onConfirm }) {
    document.getElementById('confirm-modal-title').textContent = title;
    document.getElementById('confirm-modal-desc').textContent = desc;
    const btn = document.getElementById('confirm-modal-action-btn');
    btn.textContent = confirmText;
    confirmCallback = onConfirm;
    btn.onclick = () => { const cb = confirmCallback; closeConfirmDialog(); if (cb) cb(); };
    document.getElementById('lrp-confirm-modal').classList.remove('hidden');
  }

  function closeConfirmDialog() { confirmCallback = null; document.getElementById('lrp-confirm-modal').classList.add('hidden'); }

  function editMatchNote(id, event) {
    if (event) event.stopPropagation();
    const m = getStoredMatches().find(x => x.id === id);
    if (!m) return;
    editingNoteMatchId = id;
    document.getElementById('edit-note-title-input').value = m.customTitle || '';
    document.getElementById('edit-note-body-input').value = m.customNote || '';
    document.getElementById('lrp-edit-note-modal').classList.remove('hidden');
  }

  function closeEditNoteModal() { editingNoteMatchId = null; document.getElementById('lrp-edit-note-modal').classList.add('hidden'); }

  function saveEditNoteModal() {
    if (!editingNoteMatchId) return;
    const matches = getStoredMatches();
    const m = matches.find(x => x.id === editingNoteMatchId);
    if (m) {
      m.customTitle = document.getElementById('edit-note-title-input').value.trim();
      m.customNote = document.getElementById('edit-note-body-input').value.trim();
      saveStoredMatches(matches);
      renderHistoryList();
      showToast('Catatan laga disimpan');
    }
    closeEditNoteModal();
  }

  function deleteMatch(id, event) {
    if (event) event.stopPropagation();
    showConfirmDialog({
      title: 'Hapus Laga?',
      desc: 'Laga ini akan dihapus permanen dari penyimpanan lokal.',
      confirmText: 'Hapus',
      onConfirm: () => { saveStoredMatches(getStoredMatches().filter(m => m.id !== id)); renderHistoryList(); showToast('Laga dihapus'); }
    });
  }

  function deleteCurrentReviewMatch() {
    if (!currentReviewMatch) return;
    const id = currentReviewMatch.id;
    showConfirmDialog({
      title: 'Hapus Laga?',
      desc: 'Hapus laga ini dari riwayat?',
      confirmText: 'Hapus',
      onConfirm: () => { saveStoredMatches(getStoredMatches().filter(m => m.id !== id)); closeGameReview(); openHistoryModal(); showToast('Laga dihapus'); }
    });
  }

  function clearUnstarredHistory() {
    const matches = getStoredMatches();
    const unstarred = matches.filter(m => !m.isStarred).length;
    if (unstarred === 0) { showToast('Tidak ada laga biasa untuk dihapus.'); return; }
    showConfirmDialog({
      title: 'Hapus Laga Tanpa Bintang?',
      desc: `Hapus ${unstarred} laga? Laga berbintang tetap aman.`,
      confirmText: 'Hapus',
      onConfirm: () => { saveStoredMatches(matches.filter(m => m.isStarred)); renderHistoryList(); showToast(`${unstarred} laga dihapus`); }
    });
  }

  // ── Ekspor / Impor / Bagikan ──────────────────────────────────────────────
  function downloadJSONBlob(data, filename) {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
  }

  function openExportModal() {
    const matches = getStoredMatches();
    document.getElementById('export-modal-subtitle').textContent = `${matches.length} total · ${matches.filter(m => m.isStarred).length} berbintang`;
    document.getElementById('lrp-export-modal').classList.remove('hidden');
  }
  function closeExportModal() { document.getElementById('lrp-export-modal').classList.add('hidden'); }

  function exportHistoryAction(type) {
    const matches = getStoredMatches();
    const subset = type === 'starred' ? matches.filter(m => m.isStarred) : matches;
    if (subset.length === 0) { showToast('Tidak ada data untuk diekspor.'); return; }
    const payload = { app: 'LRPenguin', exportedAt: new Date().toISOString(), matches: subset };
    if (type === 'clipboard') {
      navigator.clipboard.writeText(JSON.stringify(payload, null, 2)).then(() => showToast('Riwayat disalin')).catch(() => showToast('Akses clipboard ditolak'));
    } else {
      downloadJSONBlob(payload, `lrpenguin-${type}-${new Date().toISOString().slice(0, 10)}.json`);
      showToast(`${subset.length} laga diekspor`);
    }
    closeExportModal();
  }

  function encodeMatchCompactCode(match) {
    if (!match || !Array.isArray(match.moves)) return '';
    const tokens = match.moves.map(m => {
      if (m.isSkippedTurn || m.r === null || m.c === null) return 'PASS';
      return `${m.redFactor}x${m.yellowFactor}@${m.r + 1}${m.c + 1}`;
    });
    return 'LRP1:' + tokens.join(' ');
  }

  function decodeMatchCompactCode(raw) {
    const trimmed = String(raw || '').trim();
    if (!/^LRP1:/i.test(trimmed)) return null;
    const body = trimmed.replace(/^LRP1:/i, '').trim();
    if (!body) return null;
    const tokens = body.split(/[\s,;]+/).filter(Boolean);
    const g = createEmptyGrid();
    const moves = [];
    let rf = null, yf = null, redLeft = 16, yelLeft = 16, redForf = 0, yelForf = 0;
    for (let i = 0; i < tokens.length; i++) {
      const tok = tokens[i];
      const player = (i % 2 === 0) ? RED : YELLOW;
      const playerName = player === RED ? 'Merah' : 'Kuning';
      const turn = i + 1;
      if (/^PASS$/i.test(tok)) {
        if (player === RED) { redLeft = Math.max(0, redLeft - 1); redForf++; }
        else { yelLeft = Math.max(0, yelLeft - 1); yelForf++; }
        moves.push({
          moveIndex: i, turn, player, playerName, r: null, c: null, val: null,
          redFactor: rf, yellowFactor: yf, gridAfter: cloneGrid(g),
          isSkippedTurn: true, skipReason: 'no_move', markBurned: true
        });
        continue;
      }
      const m = tok.match(/^([1-9])x([1-9])@([1-9])([1-9])$/i);
      if (!m) return null;
      const nrf = parseInt(m[1], 10), nyf = parseInt(m[2], 10);
      const r = parseInt(m[3], 10) - 1, c = parseInt(m[4], 10) - 1;
      if (g[r][c] !== EMPTY || BOARD_DATA[r][c] !== nrf * nyf) return null;
      if (i > 0) {
        if (player === RED && (nyf !== yf || nrf === rf)) return null;
        if (player === YELLOW && (nrf !== rf || nyf === yf)) return null;
      }
      g[r][c] = player;
      rf = nrf; yf = nyf;
      if (player === RED) redLeft = Math.max(0, redLeft - 1);
      else yelLeft = Math.max(0, yelLeft - 1);
      moves.push({
        moveIndex: i, turn, player, playerName, r, c, val: nrf * nyf, product: nrf * nyf,
        redFactor: rf, yellowFactor: yf, gridAfter: cloneGrid(g)
      });
    }
    if (moves.length === 0) return null;
    const win = check4InARow(g);
    const r3 = countRuns(g, RED, 3), y3 = countRuns(g, YELLOW, 3);
    let winner = EMPTY, reason = 'Diimpor dari kode singkat LRP1.';
    if (win) { winner = win.winner; reason = 'Menang deret empat.'; }
    else if (r3 !== y3 && (moves.length >= 20 || (redLeft <= 0 && yelLeft <= 0))) {
      winner = r3 > y3 ? RED : YELLOW;
      reason = `Menang tiebreak deret tiga (${r3} lawan ${y3}).`;
    }
    const now = Date.now();
    const rec = {
      id: `m_imp_${now}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp: now,
      dateStr: new Date(now).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }),
      timeStr: new Date(now).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
      gameMode: 'pvp',
      p1Title: 'Pemain 1 (Merah)',
      p2Title: 'Pemain 2 (Kuning)',
      winner,
      winnerName: winner === RED ? 'Merah' : (winner === YELLOW ? 'Kuning' : 'Seri'),
      reason,
      totalTurns: moves.length,
      red3s: r3, yellow3s: y3,
      redForfeited: redForf, yellowForfeited: yelForf,
      isStarred: false,
      customTitle: `Laga Kode Singkat (${moves.length} giliran)`,
      customNote: '',
      moves
    };
    computeQuickBaselineAnalysis(rec);
    return rec;
  }

  function shareCurrentReviewMatch() {
    if (!currentReviewMatch) return;
    const payload = { app: 'LRPenguin', matches: [currentReviewMatch] };
    document.getElementById('share-modal-subtitle').textContent = currentReviewMatch.customTitle || `${currentReviewMatch.p1Title} vs ${currentReviewMatch.p2Title}`;
    const codeInput = document.getElementById('share-compact-code');
    if (codeInput) codeInput.value = encodeMatchCompactCode(currentReviewMatch);
    document.getElementById('share-json-output').value = JSON.stringify(payload, null, 2);
    document.getElementById('lrp-share-modal').classList.remove('hidden');
  }
  function closeShareMatchModal() { document.getElementById('lrp-share-modal').classList.add('hidden'); }
  function copyShareCompactCode() {
    const el = document.getElementById('share-compact-code');
    if (!el || !el.value) return;
    navigator.clipboard.writeText(el.value).then(() => showToast('Kode singkat disalin! Siap kirim via WhatsApp.')).catch(() => showToast('Akses clipboard ditolak'));
  }
  function copyShareMatchJSON() {
    navigator.clipboard.writeText(document.getElementById('share-json-output').value).then(() => showToast('JSON laga disalin')).catch(() => showToast('Akses clipboard ditolak'));
  }
  function downloadSingleMatchFile() {
    if (!currentReviewMatch) return;
    downloadJSONBlob({ app: 'LRPenguin', matches: [currentReviewMatch] }, `lrpenguin-laga-${currentReviewMatch.id}.json`);
    showToast('Berkas laga diunduh');
  }

  function openImportModal() {
    pendingImportMatches = [];
    document.getElementById('import-preview-box').classList.add('hidden');
    document.getElementById('import-json-textarea').value = '';
    setImportTab('file'); setImportStrategy('merge');
    document.getElementById('lrp-import-modal').classList.remove('hidden');
  }
  function closeImportModal() { document.getElementById('lrp-import-modal').classList.add('hidden'); }
  function setImportTab(tab) {
    document.getElementById('btn-import-tab-file').classList.toggle('active', tab === 'file');
    document.getElementById('btn-import-tab-text').classList.toggle('active', tab === 'text');
    document.getElementById('import-panel-file').classList.toggle('hidden', tab !== 'file');
    document.getElementById('import-panel-text').classList.toggle('hidden', tab !== 'text');
  }
  function setImportStrategy(strategy) {
    importStrategy = strategy;
    document.getElementById('btn-strategy-merge').classList.toggle('active', strategy === 'merge');
    document.getElementById('btn-strategy-replace').classList.toggle('active', strategy === 'replace');
  }
  function handleImportFileInput(event) {
    const f = event.target.files && event.target.files[0];
    if (!f) return;
    const reader = new FileReader(); reader.onload = e => processImportRaw(e.target.result); reader.readAsText(f);
    event.target.value = '';
  }
  function handleImportTextSubmit() { processImportRaw(document.getElementById('import-json-textarea').value); }
  function processImportRaw(raw) {
    const trimmed = String(raw || '').trim();
    if (/^LRP1:/i.test(trimmed)) {
      const decoded = decodeMatchCompactCode(trimmed);
      if (!decoded) { showToast('Kode LRP1 tidak valid atau ada langkah ilegal.'); return; }
      pendingImportMatches = [decoded];
      document.getElementById('import-preview-summary').textContent = `Kode LRP1 valid: 1 laga (${decoded.totalTurns} giliran) siap diimpor.`;
      document.getElementById('import-preview-box').classList.remove('hidden');
      return;
    }
    try {
      const data = JSON.parse(trimmed);
      const arr = Array.isArray(data) ? data : (Array.isArray(data.matches) ? data.matches : (data.id && data.moves ? [data] : []));
      const valid = arr.filter(m => m && Array.isArray(m.moves));
      if (valid.length === 0) { showToast('Tidak ditemukan data laga yang valid.'); return; }
      pendingImportMatches = valid;
      document.getElementById('import-preview-summary').textContent = `Ditemukan ${valid.length} laga siap diimpor.`;
      document.getElementById('import-preview-box').classList.remove('hidden');
    } catch (e) { showToast('Format kode LRP1 / JSON tidak valid.'); }
  }
  function executePendingImport() {
    if (pendingImportMatches.length === 0) return;
    if (importStrategy === 'replace') saveStoredMatches(pendingImportMatches.slice(0, MAX_HISTORY_CAP));
    else {
      const existing = getStoredMatches();
      const ids = new Set(existing.map(m => m.id));
      saveStoredMatches([...pendingImportMatches.filter(m => !ids.has(m.id)), ...existing].slice(0, MAX_HISTORY_CAP));
    }
    closeImportModal(); renderHistoryList(); showToast(`${pendingImportMatches.length} laga berhasil diimpor`);
  }

  // ── Analisis Laga & Simulasi Satu Klik ────────────────────────────────────
  let graphScrubberBound = false;
  let isGraphScrubbing = false;

  function initGraphScrubber() {
    if (graphScrubberBound) return;
    const box = document.getElementById('review-graph-container');
    if (!box) return;
    graphScrubberBound = true;
    let cachedRect = null;
    let scrubRafId = 0;
    let pendingClientX = 0;

    const scrubAt = (clientX) => {
      if (!currentReviewMatch || !Array.isArray(currentReviewMatch.moves) || currentReviewMatch.moves.length === 0) return;
      const rect = cachedRect || box.getBoundingClientRect();
      if (!rect || rect.width <= 0 || rect.height <= 0) return;
      const svgW = 360, svgH = 94, padX = 12;
      const scale = Math.min(rect.width / svgW, rect.height / svgH);
      const drawnW = svgW * scale;
      const offsetX = rect.left + (rect.width - drawnW) / 2;
      const padPx = padX * scale;
      const innerW = Math.max(1, drawnW - 2 * padPx);
      const t = Math.max(0, Math.min(1, (clientX - (offsetX + padPx)) / innerW));
      const idx = Math.round(t * (currentReviewMatch.moves.length - 1));
      if (isWhatIfMode) exitWhatIfMode(false);
      if (idx !== currentReviewStep) {
        renderReviewStep(idx, false);
        playReviewMoveSfx(idx, true);
      }
    };

    box.addEventListener('pointerdown', (e) => {
      if (e.button !== undefined && e.button !== 0) return;
      isGraphScrubbing = true;
      cachedRect = box.getBoundingClientRect();
      if (typeof box.setPointerCapture === 'function') {
        try { box.setPointerCapture(e.pointerId); } catch (err) {}
      }
      scrubAt(e.clientX);
    });
    box.addEventListener('pointermove', (e) => {
      if (!isGraphScrubbing) return;
      pendingClientX = e.clientX;
      if (scrubRafId) return;
      const run = () => {
        scrubRafId = 0;
        if (isGraphScrubbing) scrubAt(pendingClientX);
      };
      if (typeof requestAnimationFrame === 'function') scrubRafId = requestAnimationFrame(run);
      else run();
    });
    const endScrub = () => {
      if (!isGraphScrubbing) return;
      isGraphScrubbing = false;
      cachedRect = null;
      if (scrubRafId && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(scrubRafId);
        scrubRafId = 0;
      }
      if (currentReviewMatch) renderReviewStep(currentReviewStep, true);
    };
    box.addEventListener('pointerup', endScrub);
    box.addEventListener('pointercancel', endScrub);
    box.addEventListener('wheel', (e) => {
      if (!currentReviewMatch || !Array.isArray(currentReviewMatch.moves) || currentReviewMatch.moves.length === 0) return;
      if (Math.abs(e.deltaY) < 1) return;
      e.preventDefault();
      stepReviewOrWhatIf(e.deltaY > 0 ? 1 : -1);
    }, { passive: false });
  }

  let lastStripSig = '';

  function renderReviewMoveStrip(forceRebuild = false) {
    const track = document.getElementById('review-move-strip-track');
    const bar = document.getElementById('review-move-strip-bar');
    const backPill = document.getElementById('btn-strip-back-to-game');
    if (!track || !currentReviewMatch || !Array.isArray(currentReviewMatch.moves)) return;
    const moves = currentReviewMatch.moves;
    const isBranch = isWhatIfMode && whatIfMovesTrail.length > 0;
    if (bar) bar.classList.toggle('is-branching', isBranch);
    if (backPill) backPill.classList.toggle('hidden', !isBranch);

    const maxMain = isBranch ? Math.min(whatIfBaseStep, moves.length - 1) : moves.length - 1;
    const sig = isBranch
      ? ''
      : `${currentReviewMatch.id}|${moves.length}|${moves.map(m => m.classification || '').join(',')}`;

    if (!forceRebuild && !isBranch && sig === lastStripSig && typeof track.querySelectorAll === 'function') {
      const chips = track.querySelectorAll('.strip-chip');
      if (chips.length === moves.length) {
        let actEl = null;
        for (let i = 0; i < chips.length; i++) {
          const isAct = i === currentReviewStep;
          chips[i].classList.toggle('is-active', isAct);
          if (isAct) actEl = chips[i];
        }
        if (actEl && track.clientWidth > 0) {
          track.scrollLeft = Math.max(0, actEl.offsetLeft - track.clientWidth / 2 + actEl.offsetWidth / 2);
        }
        return;
      }
    }
    lastStripSig = sig;
    let html = '';
    for (let i = 0; i <= maxMain; i++) {
      const m = moves[i];
      const cls = m.classification || 'good';
      const qMeta = QUALITY_GLYPHS[cls];
      const label = (m.isSkippedTurn || m.r === null) ? 'Diam' : fmtCoord(m.r, m.c);
      const showIco = qMeta && cls !== 'good' && m.label !== 'Menganalisis...';
      const ico = showIco ? `<span class="q-ico q-sm q-${cls}">${cls === 'book' ? '' : qMeta.sym}</span>` : '';
      const active = !isBranch && i === currentReviewStep;
      const numTxt = (i % 2 === 0) ? `<span class="strip-num">${Math.floor(i / 2) + 1}.</span>` : '';
      html += `<button type="button" class="strip-chip${active ? ' is-active' : ''}" data-strip-idx="${i}" onclick="jumpFromStrip(${i})">${numTxt}${label}${ico}</button>`;
    }

    if (isBranch) {
      html += `<span class="strip-branch-div" aria-hidden="true"></span>`;
      for (let k = 0; k < whatIfMovesTrail.length; k++) {
        const mv = whatIfMovesTrail[k];
        const qMeta = mv.classification ? QUALITY_GLYPHS[mv.classification] : null;
        const ico = qMeta ? `<span class="q-ico q-sm q-${mv.classification}">${mv.classification === 'book' ? '' : qMeta.sym}</span>` : '';
        const active = k === whatIfMovesTrail.length - 1;
        html += `<button type="button" class="strip-chip is-sim${active ? ' is-active' : ''}" data-sim-idx="${k}" onclick="jumpWhatIfTrail(${k})">${fmtCoord(mv.r, mv.c)}${ico}</button>`;
      }
    }

    track.innerHTML = html;
    if (typeof track.querySelector === 'function' && track.clientWidth > 0) {
      const actEl = track.querySelector('.strip-chip.is-active');
      if (actEl) {
        const targetLeft = actEl.offsetLeft - track.clientWidth / 2 + actEl.offsetWidth / 2;
        track.scrollLeft = Math.max(0, targetLeft);
      }
    }
  }

  function jumpFromStrip(idx) {
    if (isWhatIfMode) exitWhatIfMode(false);
    jumpReviewStep(idx);
  }

  function jumpWhatIfTrail(targetIdx) {
    if (!isWhatIfMode) return;
    while (whatIfMovesTrail.length - 1 > targetIdx && whatIfSnapshots.length > 0) {
      const prev = whatIfSnapshots.pop();
      whatIfGrid = prev.grid; whatIfRedFactor = prev.rf; whatIfYellowFactor = prev.yf; whatIfTurnPlayer = prev.turn;
      whatIfMovesTrail.pop();
    }
    whatIfSelectedFactor = null;
    whatIfCurrentBest = null;
    playMoveSfx('undo');
    renderWhatIfUI(true);
  }

  function stepReviewOrWhatIf(delta) {
    if (isWhatIfMode) {
      if (delta < 0) {
        if (whatIfMovesTrail.length > 0) {
          undoWhatIfMove();
          return;
        }
        exitWhatIfMode(false);
      } else {
        exitWhatIfMode(false);
      }
    }
    stepReview(delta);
  }

  function populateAllBoardCoords() {
    const frames = document.querySelectorAll('.review-coord-frame');
    for (let f = 0; f < frames.length; f++) {
      const frame = frames[f];
      const cols = frame.querySelector ? frame.querySelector('.coord-cols') : null;
      const rows = frame.querySelector ? frame.querySelector('.coord-rows') : null;
      if (cols && cols.children && cols.children.length === 0) {
        const cf = document.createDocumentFragment();
        for (let i = 0; i < 9; i++) {
          const d = document.createElement('div'); d.className = 'coord-label'; d.textContent = COORD_FILES[i]; cf.appendChild(d);
        }
        cols.appendChild(cf);
      }
      if (rows && rows.children && rows.children.length === 0) {
        const rf = document.createDocumentFragment();
        for (let i = 1; i <= 9; i++) {
          const d = document.createElement('div'); d.className = 'coord-label'; d.textContent = i; rf.appendChild(d);
        }
        rows.appendChild(rf);
      }
    }
  }

  function initReviewBoardDOM() {
    initGraphScrubber();
    populateAllBoardCoords();
    const container = document.getElementById('review-grid-container');
    if (reviewCellEls.length === 0) {
      const frag = document.createDocumentFragment();
      for (let r = 0; r < 9; r++) {
        for (let c = 0; c < 9; c++) {
          const div = document.createElement('div');
          div.className = 'review-cell';
          div.dataset.row = r; div.dataset.col = c;
          div.textContent = BOARD_DATA[r][c];
          div.onclick = () => onReviewCellClicked(r, c);
          frag.appendChild(div);
          reviewCellEls.push(div);
        }
      }
      container.appendChild(frag);
    }
    const track = document.getElementById('review-factor-track');
    if (reviewFactorBtns.length === 0) {
      const frag = document.createDocumentFragment();
      for (let f = 1; f <= 9; f++) {
        const div = document.createElement('div');
        div.className = 'review-factor-btn';
        div.dataset.factor = f;
        div.innerHTML = `<span>${f}</span><div class="pawn-slot" style="height:10px;"></div>`;
        div.onclick = () => onReviewFactorClicked(f);
        frag.appendChild(div);
        reviewFactorBtns.push(div);
      }
      track.appendChild(frag);
    }
  }

  function reviewCurrentGameFromModal() {
    document.getElementById('game-over-modal').classList.add('hidden');
    if (lastFinishedMatch) openGameReview(lastFinishedMatch.id);
  }

  function openHistoryFromReview() {
    const backTab = (currentReviewMatch && currentReviewMatch.isOlympiad) ? 'olympiad' : 'mine';
    openHistoryModal(backTab);
  }

  const QUALITY_GLYPHS = {
    brilliant: { sym: '!!', color: '#2db8c7' },
    great: { sym: '!', color: '#4f8ee0' },
    best: { sym: '★', color: '#69b344' },
    excellent: { sym: '✓', color: '#38b092' },
    good: { sym: '•', color: '#8e959e' },
    book: { sym: 'B', color: '#c09260' },
    inaccuracy: { sym: '?!', color: '#e09b2d' },
    blunder: { sym: '??', color: '#d95353' },
    pass: { sym: '×', color: '#db7530' }
  };
  const BOOK_BADGE_SVG = '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" style="margin-right:4px;flex-shrink:0;" aria-hidden="true"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>';
  let lastQualityJump = { key: null, idx: -1 };

  function jumpToQualityMove(cls, side = 'any') {
    if (!currentReviewMatch || !Array.isArray(currentReviewMatch.moves)) return;
    const matches = [];
    for (let i = 0; i < currentReviewMatch.moves.length; i++) {
      const m = currentReviewMatch.moves[i];
      if (!m || (m.classification || 'good') !== cls) continue;
      if (side === 'red' && m.player !== RED) continue;
      if (side === 'yellow' && m.player !== YELLOW) continue;
      matches.push(i);
    }
    if (matches.length === 0) {
      showToast('Tidak ada langkah dengan kategori itu.');
      return;
    }
    const key = `${currentReviewMatch.id}_${cls}_${side}`;
    let pos = 0;
    if (lastQualityJump.key === key && lastQualityJump.idx >= 0) {
      pos = (lastQualityJump.idx + 1) % matches.length;
    }
    lastQualityJump = { key, idx: pos };
    const targetStep = matches[pos];
    renderReviewStep(targetStep, true);
    playReviewMoveSfx(targetStep);
    const m = currentReviewMatch.moves[targetStep];
    const sideTxt = m.player === RED ? 'Merah' : 'Kuning';
    showToast(`${m.label || cls} ${sideTxt} (${pos + 1}/${matches.length}) · Giliran ${targetStep + 1}`);
  }

  function refreshReviewStatsUI(match) {
    const redAcc = match.analysis ? match.analysis.redAccuracy : '-';
    const yelAcc = match.analysis ? match.analysis.yellowAccuracy : '-';
    document.getElementById('review-p1-acc-pill').textContent = redAcc === '-' ? '-' : `${redAcc}%`;
    document.getElementById('summary-p1-acc').textContent = redAcc === '-' ? '-' : `${redAcc}%`;
    document.getElementById('review-p2-acc-pill').textContent = yelAcc === '-' ? '-' : `${yelAcc}%`;
    document.getElementById('summary-p2-acc').textContent = yelAcc === '-' ? '-' : `${yelAcc}%`;

    const q = match.analysis && match.analysis.qualityCounts;
    if (q) {
      ['brilliant', 'great', 'best', 'excellent', 'good', 'book', 'inaccuracy', 'blunder', 'pass'].forEach(k => {
        const rv = q.red[k] || 0;
        const yv = q.yellow[k] || 0;
        const rEl = document.getElementById(`count-${k}-red`);
        const yEl = document.getElementById(`count-${k}-yellow`);
        if (rEl) {
          rEl.textContent = rv;
          rEl.classList.toggle('q-count-active', rv > 0);
          rEl.title = rv > 0 ? 'Klik untuk langsung lihat di papan' : '';
        }
        if (yEl) {
          yEl.textContent = yv;
          yEl.classList.toggle('q-count-active', yv > 0);
          yEl.title = yv > 0 ? 'Klik untuk langsung lihat di papan' : '';
        }
      });
    }
    document.getElementById('coach-summary-msg').textContent = sanitizeLegacyCoords((match.analysis && match.analysis.coachSummary) || match.reason);
  }

  function openGameReview(matchId) {
    clearInterval(reviewAutoplayTimer);
    reviewAutoplayTimer = null;
    clearTimeout(batchPumpTimer);
    clearTimeout(liveEvalDebounceTimer);
    batchJobQueue = [];
    pendingLiveEval = null;
    lastGraphSig = '';
    lastStripSig = '';

    const matches = getStoredMatches();
    const match = matches.find(m => m.id === matchId) || getOlympiadMatches().find(m => m.id === matchId);
    if (!match) { showToast('Laga tidak ditemukan.'); return; }

    currentReviewMatch = match;
    lastQualityJump = { key: null, idx: -1 };
    initReviewBoardDOM();

    const isOly = Boolean(match.isOlympiad);
    const playerInfo = isOly ? null : getMatchDisplayPlayers(match);
    document.getElementById('review-subtitle').textContent = isOly
      ? `${match.customTitle} · ${match.totalTurns} Langkah · ${match.dateStr}`
      : `${match.customTitle ? match.customTitle + ' · ' : ''}${match.gameMode === 'ai' ? `Lawan ${playerInfo.botInfo.withElo}` : '2 Pemain'} · ${match.totalTurns} Giliran · ${match.dateStr}`;
    const badge = document.getElementById('review-result-badge');
    badge.textContent = isOly ? match.resultLabel : (match.winner === EMPTY ? 'Seri' : `${playerInfo.winnerName} Menang`);
    badge.className = match.winner === RED ? 'result-chip red' : (match.winner === YELLOW ? 'result-chip yellow' : 'result-chip');

    const ytLink = document.getElementById('review-youtube-link');
    if (ytLink) {
      if (match.youtubeUrl) {
        ytLink.href = match.youtubeUrl;
        ytLink.classList.remove('hidden');
      } else {
        ytLink.classList.add('hidden');
      }
    }
    const delBtn = document.getElementById('review-delete-btn');
    const starBtn = document.getElementById('review-star-btn');
    if (delBtn) delBtn.classList.toggle('hidden', isOly);
    if (starBtn) starBtn.classList.toggle('hidden', isOly);
    if (!isOly) updateReviewStarBtn();

    document.getElementById('review-p1-name').textContent = isOly ? (match.p1Title || 'Pemain 1 (Merah)') : playerInfo.p1;
    document.getElementById('review-p2-name').textContent = isOly ? (match.p2Title || 'Pemain 2 (Kuning)') : playerInfo.p2;
    const revP1Av = document.getElementById('review-p1-avatar');
    const revP2Av = document.getElementById('review-p2-avatar');
    if (!isOly && match.gameMode === 'ai' && playerInfo.botInfo) {
      setAvatarEl(revP1Av, match.aiStartedAsRed ? playerInfo.botInfo : null);
      setAvatarEl(revP2Av, match.aiStartedAsRed ? null : playerInfo.botInfo);
    } else {
      setAvatarEl(revP1Av, null);
      setAvatarEl(revP2Av, null);
    }
    refreshReviewStatsUI(match);
    const retryBtn = document.getElementById('btn-review-retry-mistakes');
    if (retryBtn) {
      const hasMistakes = (match.moves || []).some((m, i) => i > 0 && !m.isSkippedTurn && m.bestMove && (m.classification === 'blunder' || m.classification === 'inaccuracy'));
      retryBtn.classList.toggle('hidden', !hasMistakes);
    }

    populateReviewMovesList();
    currentReviewStep = isOly ? 0 : Math.max(0, (match.moves ? match.moves.length - 1 : 0));
    startMoveReview(currentReviewStep);
    updateAutoplayBtn();
    showPageView('review');

    if (!match.analysis || match.analysis.version !== 12) {
      startDeepMatchAnalysis(match);
    } else {
      updateAnalysisProgressUI(0, 0, false);
    }
  }

  function cleanupReviewView() {
    hidePVHover();
    exitWhatIfMode(false);
    clearInterval(reviewAutoplayTimer);
    reviewAutoplayTimer = null;
    clearTimeout(batchPumpTimer);
    clearTimeout(liveEvalDebounceTimer);
    batchPumpTimer = null;
    liveEvalDebounceTimer = null;
    batchJobQueue = [];
    pendingLiveEval = null;
    const hadActiveWork = batchJobInFlight || batchPendingCount > 0;
    batchPendingCount = 0;
    batchAnalysisId++;
    liveEvalReqId++;
    releaseAnalysisWorkerSoon(hadActiveWork);
  }

  function closeGameReview() {
    if (activePageView === 'review') {
      showPageView('play');
    } else {
      cleanupReviewView();
      const el = document.getElementById('game-review-modal');
      if (el) el.classList.add('hidden');
    }
  }

  function toggleCurrentReviewStar() { if (currentReviewMatch) toggleMatchStar(currentReviewMatch.id); }

  function updateReviewStarBtn() {
    const btn = document.getElementById('review-star-btn');
    if (!btn || !currentReviewMatch) return;
    btn.textContent = currentReviewMatch.isStarred ? '★' : '☆';
    btn.classList.toggle('starred', !!currentReviewMatch.isStarred);
  }

  function showReviewSummary() {
    exitWhatIfMode(false);
    document.getElementById('tab-review-summary').classList.add('active');
    document.getElementById('tab-review-stepper').classList.remove('active');
    document.getElementById('review-summary-view').classList.remove('hidden');
    document.getElementById('review-stepper-view').classList.add('hidden');
  }

  function startMoveReview(stepToJump = null) {
    document.getElementById('tab-review-summary').classList.remove('active');
    document.getElementById('tab-review-stepper').classList.add('active');
    document.getElementById('review-summary-view').classList.add('hidden');
    document.getElementById('review-stepper-view').classList.remove('hidden');
    if (stepToJump !== null) renderReviewStep(stepToJump, true);
    else renderReviewStep(currentReviewStep, true);
  }

  function renderMomentumGraphSVG(moves, activeIndex) {
    if (!moves || moves.length === 0) return '';
    const w = 360, h = 94, mid = h / 2, padX = 12, padY = 14;
    const pts = moves.map((m, i) => {
      const x = moves.length === 1 ? w / 2 : (i / (moves.length - 1)) * (w - padX * 2) + padX;
      const ev = typeof m.evalAfter === 'number' ? m.evalAfter : 0;
      const norm = ev >= 750000 ? 1 : (ev <= -750000 ? -1 : Math.tanh(ev / 7500));
      const y = mid - norm * (mid - padY);
      return { x, y, i, m, ev };
    });
    const lineD = pts.map((p, idx) => `${idx === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
    const areaD = pts.length > 1
      ? `${lineD} L${pts[pts.length - 1].x.toFixed(1)},${mid} L${pts[0].x.toFixed(1)},${mid} Z`
      : '';
    const activePt = pts.find(p => p.i === activeIndex);
    const activeLine = activePt
      ? `<line class="mg-cursor-line" x1="${activePt.x.toFixed(1)}" y1="2" x2="${activePt.x.toFixed(1)}" y2="${h - 2}" stroke="var(--ink)" stroke-width="1.3" stroke-dasharray="2.5,2.5" opacity="0.6"/>`
      : `<line class="mg-cursor-line" x1="-10" y1="2" x2="-10" y2="${h - 2}" stroke="var(--ink)" stroke-width="1.3" stroke-dasharray="2.5,2.5" opacity="0"/>`;
    const dots = pts.map((p, idx) => {
      const active = p.i === activeIndex;
      const cls = p.m.classification || 'good';
      const qMeta = QUALITY_GLYPHS[cls] || QUALITY_GLYPHS.good;
      const showGlyph = (cls === 'blunder' || cls === 'inaccuracy' || cls === 'brilliant' || cls === 'great' || cls === 'book' || cls === 'pass');
      const prevX = idx === 0 ? 0 : (pts[idx - 1].x + p.x) / 2;
      const nextX = idx === pts.length - 1 ? w : (p.x + pts[idx + 1].x) / 2;
      const colW = Math.max(8, nextX - prevX);

      const side = p.m.player === RED ? 'Merah' : 'Kuning';
      const desc = p.m.isSkippedTurn ? 'Lewat' : `${p.m.redFactor}×${p.m.yellowFactor}=${p.m.val}`;
      const lbl = p.m.label || 'Langkah';
      const tip = escapeHtml(`G${p.i + 1} · ${side} ${desc} · ${lbl} (${qMeta.sym}) · Eval ${formatEvalScore(p.ev)}`);

      let marker;
      if (showGlyph) {
        const r = active ? 8.8 : 7.4;
        if (cls === 'book') {
          const sc = active ? 0.42 : 0.36;
          marker = `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${r}" fill="${qMeta.color}" stroke="${active ? 'var(--ink)' : '#ffffff'}" stroke-width="${active ? 2 : 1.1}"/>
            <g transform="translate(${p.x.toFixed(1)},${p.y.toFixed(1)}) scale(${sc}) translate(-12,-12)" fill="none" stroke="#ffffff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" style="pointer-events:none"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></g>`;
        } else {
          marker = `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${r}" fill="${qMeta.color}" stroke="${active ? 'var(--ink)' : '#ffffff'}" stroke-width="${active ? 2 : 1.1}"/>
            <text x="${p.x.toFixed(1)}" y="${(p.y + 2.8).toFixed(1)}" text-anchor="middle" font-size="${active ? 8.2 : 7.2}" font-weight="800" fill="#ffffff" font-family="system-ui,sans-serif" style="pointer-events:none">${qMeta.sym}</text>`;
        }
      } else {
        const r = active ? 5.2 : 2.8;
        marker = `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${r}" fill="${active ? 'var(--ink)' : qMeta.color}" stroke="#ffffff" stroke-width="${active ? 1.8 : 0.9}"/>`;
      }

      return `<g class="mg-hit" style="cursor:pointer" onclick="jumpReviewStep(${p.i})">
        <title>${tip}</title>
        <rect class="mg-col-hl" x="${prevX.toFixed(1)}" y="0" width="${colW.toFixed(1)}" height="${h}" fill="var(--ink)"/>
        <rect x="${prevX.toFixed(1)}" y="0" width="${colW.toFixed(1)}" height="${h}" fill="transparent"/>
        ${marker}
      </g>`;
    }).join('');
    return `<svg viewBox="0 0 ${w} ${h}" width="100%" height="100%" preserveAspectRatio="xMidYMid meet">
      <defs>
        <clipPath id="mg-clip-red"><rect x="0" y="0" width="${w}" height="${mid}"/></clipPath>
        <clipPath id="mg-clip-yel"><rect x="0" y="${mid}" width="${w}" height="${mid}"/></clipPath>
      </defs>
      <rect x="0" y="0" width="${w}" height="${mid}" fill="#c83e2b" opacity="0.06"/>
      <rect x="0" y="${mid}" width="${w}" height="${mid}" fill="#eab308" opacity="0.07"/>
      ${areaD ? `<path d="${areaD}" fill="#c83e2b" opacity="0.20" clip-path="url(#mg-clip-red)"/><path d="${areaD}" fill="#eab308" opacity="0.26" clip-path="url(#mg-clip-yel)"/>` : ''}
      <line x1="0" y1="${mid}" x2="${w}" y2="${mid}" stroke="var(--border-strong)" stroke-width="1" stroke-dasharray="3,3"/>
      ${activeLine}
      <path d="${lineD}" fill="none" stroke="var(--ink-secondary)" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/>
      ${dots}
    </svg>`;
  }

  let lastGraphSig = '';

  function syncMomentumGraph(moves, activeIndex, forceRebuild = false) {
    const box = document.getElementById('review-graph-container');
    if (!box) return;
    if (!moves || moves.length === 0) {
      box.innerHTML = '';
      lastGraphSig = '';
      return;
    }
    const sig = `${currentReviewMatch ? currentReviewMatch.id : ''}|${moves.length}|${moves.map(m => `${Math.round((m.evalAfter || 0) / 100)}:${m.classification || ''}`).join(',')}`;
    if (!forceRebuild && sig === lastGraphSig && isGraphScrubbing) {
      const line = typeof box.querySelector === 'function' ? box.querySelector('.mg-cursor-line') : null;
      if (line && typeof line.setAttribute === 'function') {
        const w = 360, padX = 12;
        const x = moves.length === 1 ? w / 2 : (Math.max(0, activeIndex) / (moves.length - 1)) * (w - padX * 2) + padX;
        line.setAttribute('x1', x.toFixed(1));
        line.setAttribute('x2', x.toFixed(1));
        line.setAttribute('opacity', activeIndex >= 0 ? '0.6' : '0');
        return;
      }
    }
    lastGraphSig = sig;
    box.innerHTML = renderMomentumGraphSVG(moves, activeIndex);
  }

  function populateReviewMovesList() {
    const list = document.getElementById('review-moves-list');
    if (!currentReviewMatch || !currentReviewMatch.moves) { list.innerHTML = ''; return; }
    list.innerHTML = currentReviewMatch.moves.map((m, idx) => {
      const cls = m.classification || 'good';
      const qMeta = QUALITY_GLYPHS[cls] || QUALITY_GLYPHS.good;
      const desc = m.isSkippedTurn ? 'Diam / Lewat' : `${fmtCoord(m.r, m.c)} · ${m.val} (${m.redFactor}×${m.yellowFactor})`;
      return `<div class="move-row ${idx === currentReviewStep ? 'active' : ''}" data-step="${idx}" onclick="jumpReviewStep(${idx})" onmouseenter="showMoveRowHover(event, ${idx})" onmouseleave="hidePVHover()"><span><span class="q-ico q-sm q-${cls}">${cls === 'book' ? '' : qMeta.sym}</span><strong class="mono">${idx + 1}.</strong> ${escapeHtml(m.playerName || '')}</span><span class="mono" style="color:var(--ink-muted);">${desc}</span></div>`;
    }).join('');
    renderReviewMoveStrip();
  }

  function computeThreatSets(gridMat) {
    const redThreatCells = new Set();
    const yelThreatCells = new Set();
    const gapCells = new Set();
    for (const t of getThreatLines(gridMat, RED)) {
      t.cells.forEach(pt => redThreatCells.add(`${pt.r},${pt.c}`));
      gapCells.add(`${t.gap.r},${t.gap.c}`);
    }
    for (const t of getThreatLines(gridMat, YELLOW)) {
      t.cells.forEach(pt => yelThreatCells.add(`${pt.r},${pt.c}`));
      gapCells.add(`${t.gap.r},${t.gap.c}`);
    }
    return { redThreatCells, yelThreatCells, gapCells };
  }

  function renderReviewStep(stepIndex, runLiveEval = true) {
    if (!currentReviewMatch || !currentReviewMatch.moves) return;
    hidePVHover();
    if (isWhatIfMode) exitWhatIfMode(false);

    const moves = currentReviewMatch.moves;
    const total = moves.length;
    currentReviewStep = Math.max(-1, Math.min(total - 1, stepIndex));
    reviewLiveNextBest = null;
    reviewTopLines = [];

    const move = currentReviewStep >= 0 ? moves[currentReviewStep] : null;
    const prevMove = currentReviewStep >= 1 ? moves[currentReviewStep - 1] : null;
    const gridToShow = move ? move.gridAfter : createEmptyGrid();
    const rf = move ? move.redFactor : null;
    const yf = move ? move.yellowFactor : null;
    const turnNum = move ? (move.turn || currentReviewStep + 1) : 0;
    const nextPlayer = move ? (move.player === RED ? YELLOW : RED) : RED;
    const nextCurFac = nextPlayer === RED ? rf : yf;
    const nextOppFac = nextPlayer === RED ? yf : rf;
    const winOnBoard = check4InARow(gridToShow);

    const redMarksPlayed = currentReviewStep >= 0
      ? moves.slice(0, currentReviewStep + 1).filter(x => x.player === RED).length : 0;
    const yelMarksPlayed = currentReviewStep >= 0
      ? moves.slice(0, currentReviewStep + 1).filter(x => x.player === YELLOW).length : 0;
    const endedByTB = Boolean(move && !winOnBoard && isTiebreakEnded(gridToShow, turnNum, move.player, turnNum > 20, 16 - redMarksPlayed, 16 - yelMarksPlayed));
    const isTerminal = Boolean(winOnBoard || endedByTB);

    const bestFromPrev = (move && prevMove && move.bestMove) ? move.bestMove : null;
    const playedFactor = move ? (move.player === RED ? move.redFactor : move.yellowFactor) : null;
    const prevPlayerFactor = (move && prevMove) ? (move.player === RED ? prevMove.redFactor : prevMove.yellowFactor) : null;
    const prevOppFactor = (move && prevMove) ? (move.player === RED ? prevMove.yellowFactor : prevMove.redFactor) : null;
    const matchedBest = Boolean(
      move && (move.matchedBest === true ||
      (bestFromPrev && bestFromPrev.isStandingExploit && move.isSkippedTurn) ||
      (bestFromPrev && !bestFromPrev.isStandingExploit && bestFromPrev.r === move.r && bestFromPrev.c === move.c && bestFromPrev.factor === playedFactor))
    );
    const showMissedBest = Boolean(
      bestFromPrev && !matchedBest && currentReviewStep >= 1 &&
      (bestFromPrev.isStandingExploit || gridToShow[bestFromPrev.r][bestFromPrev.c] === EMPTY) &&
      (move.classification === 'blunder' || move.classification === 'inaccuracy' || (typeof move.wpLoss === 'number' && move.wpLoss >= 0.06))
    );

    const targetReviewD = IS_LOW_END ? 6 : 7;
    const nextPlayedMove = (!isTerminal && currentReviewStep + 1 < moves.length) ? moves[currentReviewStep + 1] : null;
    const canonicalNextBest = (nextPlayedMove && nextPlayedMove.bestMove && nextPlayedMove.bestMove.depth === targetReviewD &&
      isMoveLegalOnGrid(gridToShow, nextCurFac, nextOppFac, nextPlayedMove.bestMove))
      ? nextPlayedMove.bestMove
      : null;
    const nextBest = canonicalNextBest || ((!isTerminal && move && move.nextBestMove && isMoveLegalOnGrid(gridToShow, nextCurFac, nextOppFac, move.nextBestMove))
      ? move.nextBestMove
      : null);
    if (nextBest) reviewLiveNextBest = nextBest;

    const { redThreatCells, yelThreatCells, gapCells } = computeThreatSets(gridToShow);
    const revRun3 = showReviewRun3 ? getRun3CellSets(gridToShow) : null;
    activePVStep = { source: null, idx: -1 };

    for (let i = 0; i < reviewCellEls.length; i++) {
      const cell = reviewCellEls[i];
      const r = (i / 9) | 0, c = i % 9;
      const p = gridToShow[r][c];
      const key = `${r},${c}`;
      let cls = 'review-cell';
      if (p === RED) cls += ' is-red';
      else if (p === YELLOW) cls += ' is-yellow';

      if (p === RED && redThreatCells.has(key)) cls += ' is-threat-red';
      else if (p === YELLOW && yelThreatCells.has(key)) cls += ' is-threat-yellow';
      else if (p === EMPTY && gapCells.has(key)) cls += ' is-threat-gap';
      if (revRun3) {
        if (revRun3.red3Set.has(key)) cls += ' is-run3-red';
        else if (revRun3.yel3Set.has(key)) cls += ' is-run3-yellow';
      }

      if (move && move.r === r && move.c === c) {
        cls += ' is-active';
        const qCls = move.classification || 'good';
        const qMeta = QUALITY_GLYPHS[qCls];
        if (qMeta && qCls !== 'good' && move.label !== 'Menganalisis...') {
          cell.dataset.qSym = qMeta.sym;
          cell.dataset.qCls = qCls;
        } else {
          delete cell.dataset.qSym;
          delete cell.dataset.qCls;
        }
      } else {
        delete cell.dataset.qSym;
        delete cell.dataset.qCls;
      }

      const directF = (!isTerminal && p === EMPTY && nextCurFac && nextOppFac)
        ? getDirectFactorForCell(r, c, gridToShow, nextCurFac, nextOppFac)
        : null;
      if (directF !== null) {
        cls += ' is-reachable';
        cell.title = `Klik untuk mainkan ${nextPlayer === RED ? 'Merah' : 'Kuning'}: ${directF}×${nextOppFac}=${BOARD_DATA[r][c]}`;
      } else {
        cell.title = '';
      }

      const isNextRec = Boolean(nextBest && !nextBest.isStandingExploit && p === EMPTY && nextBest.r === r && nextBest.c === c);
      if (isNextRec) {
        cls += ' is-recommended';
      } else if (showMissedBest && !bestFromPrev.isStandingExploit && p === EMPTY && bestFromPrev.r === r && bestFromPrev.c === c) {
        cls += ' is-missed-best';
        if (directF === null) {
          cell.title = `Seharusnya ${move.player === RED ? 'Merah' : 'Kuning'} main ${bestFromPrev.factor}×${prevOppFactor}=${bestFromPrev.val}. Klik untuk coba dari giliran sebelumnya.`;
        }
      }
      cell.className = cls;
    }

    for (let i = 0; i < reviewFactorBtns.length; i++) {
      const btn = reviewFactorBtns[i];
      const f = i + 1;
      btn.classList.remove('selected', 'is-moved-from', 'is-moved-to', 'is-next-anchor');
      if (move && !move.isSkippedTurn && prevPlayerFactor && prevPlayerFactor !== playedFactor) {
        if (f === prevPlayerFactor) btn.classList.add('is-moved-from');
        if (f === playedFactor) btn.classList.add('is-moved-to');
      }
      if (!isTerminal && nextOppFac === f) btn.classList.add('is-next-anchor');
      const slot = btn.querySelector('.pawn-slot');
      slot.innerHTML = '';
      if (rf === f) slot.innerHTML += '<span class="pawn-token red" style="width:9px;height:9px;"></span>';
      if (yf === f) slot.innerHTML += '<span class="pawn-token yellow" style="width:9px;height:9px;"></span>';
    }

    const roleLbl = document.getElementById('review-factor-role-label');
    if (roleLbl) {
      if (!move) roleLbl.textContent = 'JALUR FAKTOR';
      else if (isTerminal) roleLbl.textContent = 'LAGA SELESAI';
      else roleLbl.textContent = `GILIRAN ${nextPlayer === RED ? 'MERAH' : 'KUNING'} · KUNCI ${nextOppFac}`;
    }

    let facStatus = 'Posisi Awal';
    if (move && rf && yf) {
      const mover = move.player === RED ? 'Merah' : 'Kuning';
      if (prevPlayerFactor && playedFactor && prevPlayerFactor !== playedFactor && !move.isSkippedTurn) {
        facStatus = `${mover} ${prevPlayerFactor}→${playedFactor} · ${rf}×${yf}=${rf * yf}`;
      } else {
        facStatus = `Merah: ${rf} × Kuning: ${yf} = ${rf * yf}`;
      }
    }
    document.getElementById('review-factors-status').textContent = facStatus;
    document.getElementById('board-step-display').textContent = `${currentReviewStep + 1} / ${total}`;
    document.getElementById('stepper-counter-label').textContent = `Langkah ${currentReviewStep + 1} dari ${total}`;

    const ev = move && typeof move.evalAfter === 'number' ? move.evalAfter : 0;
    const redPct = evalToBarRedPct(ev);
    document.getElementById('eval-bar-yellow').style.height = `${(100 - redPct).toFixed(1)}%`;
    document.getElementById('eval-score-text').textContent = formatEvalScore(ev);

    const prevBestBox = document.getElementById('stepper-prev-best-box');
    const bestBox = document.getElementById('stepper-best-move-box');
    const badgeEl = document.getElementById('stepper-badge');
    const overlayOpts = {};
    const altEl = document.getElementById('stepper-alt-lines');
    if (altEl) altEl.innerHTML = '';

    if (move) {
      const qCls = move.classification || 'good';
      const qMeta = QUALITY_GLYPHS[qCls];
      badgeEl.className = `badge-pill q-pill-${qCls}`;
      if (qCls === 'book') {
        badgeEl.innerHTML = `${BOOK_BADGE_SVG}${escapeHtml(move.label || 'Buku')}`;
      } else {
        badgeEl.textContent = (qMeta && qCls !== 'good' && move.label !== 'Menganalisis...')
          ? `${qMeta.sym} ${move.label || 'Langkah'}`
          : (move.label || 'Langkah');
      }
      document.getElementById('stepper-turn-title').textContent = `Giliran ${turnNum} · ${move.playerName}`;
      document.getElementById('stepper-commentary').textContent = sanitizeLegacyCoords(move.commentary || '');

      if (showMissedBest && prevBestBox) {
        prevBestBox.classList.remove('hidden');
        const moverLabel = move.player === RED ? 'Merah' : 'Kuning';
        document.getElementById('stepper-prev-best-label').textContent = `Seharusnya (${moverLabel}, G${turnNum}):`;
        document.getElementById('stepper-prev-best-text').textContent = bestFromPrev.isStandingExploit
          ? `Tahan Pion / Diam (tetap di faktor ${prevPlayerFactor}, +2 bobot, 1 pion hangus)`
          : `Faktor ${prevPlayerFactor}→${bestFromPrev.factor} (${bestFromPrev.factor}×${prevOppFactor}=${bestFromPrev.val}) di ${fmtCoord(bestFromPrev.r, bestFromPrev.c)}`;
        const bestIntentText = move.bestIntent || (bestFromPrev.isStandingExploit
          ? `Menahan pion faktor tetap di ${prevPlayerFactor} untuk menghindari jebakan lawan.`
          : describeMoveIntent(prevMove.gridAfter, move.player, prevPlayerFactor, prevOppFactor, bestFromPrev.factor, bestFromPrev.r, bestFromPrev.c, turnNum, Math.max(0, 16 - redMarksPlayed), Math.max(0, 16 - yelMarksPlayed), turnNum > 20).summary);
        document.getElementById('stepper-prev-best-intent').textContent = sanitizeLegacyCoords(bestIntentText);
        document.getElementById('stepper-prev-pv-line').innerHTML = renderPVPills(bestFromPrev.pv, 'prev', 7);
        const prevNav = document.getElementById('stepper-prev-pv-nav');
        if (prevNav) prevNav.classList.toggle('hidden', !(Array.isArray(bestFromPrev.pv) && bestFromPrev.pv.length > 0));
        if (move.r !== null && !bestFromPrev.isStandingExploit) {
          overlayOpts.missed = { fromR: move.r, fromC: move.c, toR: bestFromPrev.r, toC: bestFromPrev.c };
        }
      } else if (prevBestBox) {
        prevBestBox.classList.add('hidden');
        const prevNav = document.getElementById('stepper-prev-pv-nav');
        if (prevNav) prevNav.classList.add('hidden');
      }

      if (move.refuteCell && move.r !== null && !isTerminal) {
        overlayOpts.refute = { fromR: move.r, fromC: move.c, toR: move.refuteCell.r, toC: move.refuteCell.c };
      }

      if (!isTerminal && nextCurFac && nextOppFac) {
        bestBox.classList.remove('hidden');
        const nextLabel = nextPlayer === RED ? 'Merah' : 'Kuning';
        document.getElementById('stepper-best-label').textContent = `Saran Sekarang (${nextLabel}):`;
        const nextRedAfter = Math.max(0, 16 - redMarksPlayed - (nextPlayer === RED ? 1 : 0));
        const nextYelAfter = Math.max(0, 16 - yelMarksPlayed - (nextPlayer === YELLOW ? 1 : 0));
        if (nextBest) {
          document.getElementById('stepper-best-move-text').textContent = nextBest.isStandingExploit
            ? `Tahan Pion / Diam (tetap di faktor ${nextCurFac}, +2 bobot, 1 pion hangus)`
            : `Faktor ${nextCurFac}→${nextBest.factor} (${nextBest.factor}×${nextOppFac}=${nextBest.val}) di ${fmtCoord(nextBest.r, nextBest.c)}`;
          document.getElementById('stepper-best-tag').textContent = nextBest.depth ? `D${nextBest.depth}` : 'APEX';
          const nextIntent = nextBest.isStandingExploit
            ? { summary: `Menahan pion faktor tetap di ${nextCurFac} untuk menghindari jebakan lawan.` }
            : describeMoveIntent(gridToShow, nextPlayer, nextCurFac, nextOppFac, nextBest.factor, nextBest.r, nextBest.c, turnNum + 1, nextRedAfter, nextYelAfter, (turnNum + 1) > 20);
          document.getElementById('stepper-best-intent').textContent = sanitizeLegacyCoords(nextIntent.summary);
          document.getElementById('stepper-pv-line').innerHTML = renderPVPills(nextBest.pv, 'next', 7);
          const nextNav = document.getElementById('stepper-next-pv-nav');
          if (nextNav) nextNav.classList.toggle('hidden', !(Array.isArray(nextBest.pv) && nextBest.pv.length > 0));
          if (Array.isArray(move.topLines) && move.topLines.length > 1) {
            reviewTopLines = move.topLines;
            renderAltLines(move.topLines, nextPlayer);
          }
          if (!nextBest.isStandingExploit && nextIntent.targetGap) {
            overlayOpts.nextThreat = { fromR: nextBest.r, fromC: nextBest.c, toR: nextIntent.targetGap.r, toC: nextIntent.targetGap.c };
          }
        } else {
          document.getElementById('stepper-best-move-text').textContent = 'Menghitung langkah terbaik...';
          document.getElementById('stepper-best-tag').textContent = '...';
          document.getElementById('stepper-best-intent').textContent = '';
          document.getElementById('stepper-pv-line').innerHTML = '';
        }
        const needsAltLines = !IS_LOW_END && (!Array.isArray(move.topLines) || move.topLines.length <= 1 ||
          (move.topLines[0] && move.topLines[0].depth !== targetReviewD));
        if (runLiveEval && (!nextBest || nextBest.depth !== targetReviewD || needsAltLines)) {
          triggerLiveBoardEval(gridToShow, nextPlayer, nextCurFac, nextOppFac, turnNum + 1);
        }
      } else {
        bestBox.classList.add('hidden');
      }
    } else {
      badgeEl.className = 'badge-pill q-pill-good';
      badgeEl.textContent = 'Awal';
      document.getElementById('stepper-turn-title').textContent = 'Papan Kosong';
      document.getElementById('stepper-commentary').textContent = 'Papan 9×9 sebelum Giliran 1 dimulai.';
      if (prevBestBox) prevBestBox.classList.add('hidden');
      bestBox.classList.add('hidden');
    }

    drawReviewBoardOverlay(overlayOpts);
    syncMomentumGraph(moves, currentReviewStep, false);
    renderReviewMoveStrip();
  }

  function stepReview(delta) {
    const prev = currentReviewStep;
    renderReviewStep(currentReviewStep + delta, true);
    if (currentReviewStep !== prev) playReviewMoveSfx(currentReviewStep);
  }
  function jumpReviewStep(idx) {
    const prev = currentReviewStep;
    renderReviewStep(idx, true);
    if (currentReviewStep !== prev) playReviewMoveSfx(currentReviewStep);
  }

  function toggleReviewRun3Highlight() {
    showReviewRun3 = !showReviewRun3;
    const btn = document.getElementById('btn-review-run3');
    if (btn) btn.classList.toggle('active', showReviewRun3);
    if (isWhatIfMode) renderWhatIfUI(false);
    else renderReviewStep(currentReviewStep, false);
  }

  function jumpNextKeyMoment() {
    if (!currentReviewMatch || !currentReviewMatch.moves || currentReviewMatch.moves.length === 0) return;
    const moves = currentReviewMatch.moves;
    const keySet = new Set(['blunder', 'inaccuracy', 'brilliant']);
    const start = isWhatIfMode ? currentReviewStep : currentReviewStep;
    for (let offset = 1; offset <= moves.length; offset++) {
      const idx = (start + offset + moves.length) % moves.length;
      if (keySet.has(moves[idx].classification)) {
        jumpReviewStep(idx);
        showToast(`Giliran ${idx + 1}: ${moves[idx].label || 'Poin Penting'}`);
        return;
      }
    }
    showToast('Belum ada blunder atau titik balik tercatat di laga ini.');
  }

  function stepReviewPV(source, delta) {
    const actualSource = (source === 'next' && isWhatIfMode && activePVStep.source === 'whatif') ? 'whatif' : source;
    if (delta < 0 && isWhatIfMode && whatIfSnapshots.length > 0) {
      undoWhatIfMove();
      if (activePVStep.idx > -1) activePVStep.idx--;
      return;
    }
    const ctx = getPVContext(actualSource);
    if (!ctx || !Array.isArray(ctx.pv) || ctx.pv.length === 0) return;
    const nextIdx = (activePVStep.source === actualSource) ? (activePVStep.idx + delta) : 0;
    if (nextIdx < 0) return;
    if (nextIdx >= ctx.pv.length) {
      showToast('Sudah di ujung jalur lanjutan.');
      return;
    }
    activePVStep = { source: actualSource, idx: nextIdx };
    previewReviewPV(actualSource, nextIdx);
  }

  function continueReviewVsBot() {
    if (!currentReviewMatch) return;
    let baseGrid, rf, yf, nextSide, nextTurn, rLeft, yLeft;
    if (isWhatIfMode) {
      if (check4InARow(whatIfGrid)) { showToast('Posisi sudah berakhir lewat deret empat.'); return; }
      baseGrid = cloneGrid(whatIfGrid);
      rf = whatIfRedFactor;
      yf = whatIfYellowFactor;
      nextSide = whatIfTurnPlayer;
      nextTurn = Math.max(2, whatIfBaseStep + 2 + whatIfMovesTrail.length);
      const baseMoves = whatIfBaseStep >= 0 ? currentReviewMatch.moves.slice(0, whatIfBaseStep + 1) : [];
      rLeft = Math.max(0, 16 - baseMoves.filter(x => x.player === RED).length - whatIfMovesTrail.filter(x => x.player === RED).length);
      yLeft = Math.max(0, 16 - baseMoves.filter(x => x.player === YELLOW).length - whatIfMovesTrail.filter(x => x.player === YELLOW).length);
    } else {
      if (currentReviewStep < 0) { showToast('Pilih minimal Giliran 1 untuk dilanjutkan.'); return; }
      const m = currentReviewMatch.moves[currentReviewStep];
      if (!m || check4InARow(m.gridAfter)) { showToast('Posisi ini sudah selesai.'); return; }
      baseGrid = cloneGrid(m.gridAfter);
      rf = m.redFactor;
      yf = m.yellowFactor;
      nextSide = m.player === RED ? YELLOW : RED;
      nextTurn = (m.turn || currentReviewStep + 1) + 1;
      const soFar = currentReviewMatch.moves.slice(0, currentReviewStep + 1);
      rLeft = Math.max(0, 16 - soFar.filter(x => x.player === RED).length);
      yLeft = Math.max(0, 16 - soFar.filter(x => x.player === YELLOW).length);
    }
    if (rLeft <= 0 && yLeft <= 0) { showToast('Semua pion sudah habis.'); return; }

    const srcTitle = currentReviewMatch.customTitle || `${currentReviewMatch.p1Title} vs ${currentReviewMatch.p2Title}`;
    closeGameReview();
    gameMode = 'ai';
    document.getElementById('btn-mode-ai').classList.add('active');
    document.getElementById('btn-mode-pvp').classList.remove('active');

    restartGame();
    ensureGameWorker();
    isGameStarted = true;
    hideStartOverlay();
    aiStartedAsRed = (nextSide === YELLOW);
    updatePlayerLabels();

    grid = baseGrid;
    redFactor = rf;
    yellowFactor = yf;
    redMarksLeft = rLeft;
    yellowMarksLeft = yLeft;
    turnCount = nextTurn;
    isOvertime = nextTurn > 20;
    currentPlayer = nextSide;
    pendingFirstTurnStage = 'place_mark';
    targetProduct = null;
    pawnMovedThisTurn = false;
    lastMoveCoord = null;

    const logEl = document.getElementById('move-log');
    if (logEl) logEl.innerHTML = '';
    logEvent(`<strong>Lanjutan Analisis:</strong> ${escapeHtml(srcTitle)} (mulai Giliran ${nextTurn} sebagai ${nextSide === RED ? 'Merah' : 'Kuning'}).`);
    updateUI();
    if (mainLiveEvalEnabled) triggerMainLiveEval();
    showToast(`Melanjutkan sebagai ${nextSide === RED ? 'Merah' : 'Kuning'} dari Giliran ${nextTurn}!`);
    startTurnClock();
  }

  function toggleReviewAutoplay() {
    if (reviewAutoplayTimer) {
      clearInterval(reviewAutoplayTimer); reviewAutoplayTimer = null; updateAutoplayBtn(); return;
    }
    if (!currentReviewMatch || !currentReviewMatch.moves || currentReviewMatch.moves.length === 0) return;
    if (currentReviewStep >= currentReviewMatch.moves.length - 1) renderReviewStep(-1, false);
    reviewAutoplayTimer = setInterval(() => {
      if (currentReviewStep >= currentReviewMatch.moves.length - 1) {
        clearInterval(reviewAutoplayTimer); reviewAutoplayTimer = null; updateAutoplayBtn(); return;
      }
      stepReview(1);
    }, 1100);
    updateAutoplayBtn();
  }

  function updateAutoplayBtn() {
    const txt = document.getElementById('board-play-text');
    if (txt) txt.textContent = reviewAutoplayTimer ? 'Jeda' : 'Putar';
    const icon = document.getElementById('board-play-icon');
    if (icon) {
      icon.innerHTML = reviewAutoplayTimer
        ? '<rect x="6" y="4" width="4" height="16"></rect><rect x="14" y="4" width="4" height="16"></rect>'
        : '<polygon points="6 4 20 12 6 20 6 4"></polygon>';
    }
  }

  // ── Mode Simulasi (What-If) ───────────────────────────────────────────────
  function toggleWhatIfMode() {
    if (isWhatIfMode) exitWhatIfMode(true);
    else startWhatIfMode(currentReviewStep);
  }

  function tryEngineMoveInWhatIf() {
    if (!currentReviewMatch || currentReviewStep < 1) {
      showToast('Alternatif langkah tersedia mulai Giliran 2.');
      return;
    }
    const m = currentReviewMatch.moves[currentReviewStep];
    if (!m || !m.bestMove) { showToast('Belum ada saran Apex untuk langkah ini.'); return; }
    if (m.bestMove.isStandingExploit) { showToast('Saran terbaik adalah diam (tahan pion di faktor saat ini, +2 bobot, 1 pion hangus).'); return; }
    startWhatIfMode(currentReviewStep - 1, m.bestMove);
  }

  function playNextBestInWhatIf() {
    if (isWhatIfMode) {
      playWhatIfBotMove();
      return;
    }
    if (!currentReviewMatch || currentReviewStep < 0) return;
    const m = currentReviewMatch.moves[currentReviewStep];
    const mv = reviewLiveNextBest || (m && m.nextBestMove);
    if (!mv) { showToast('Masih menghitung saran terbaik...'); return; }
    if (mv.isStandingExploit) { showToast('Saran terbaik adalah diam (tahan pion di faktor saat ini, +2 bobot, 1 pion hangus).'); return; }
    startWhatIfMode(currentReviewStep, mv);
  }

  function previewReviewPV(source, uptoIdx) {
    hidePVHover();
    if (!currentReviewMatch || typeof uptoIdx !== 'number' || uptoIdx < 0) return;
    const ctx = getPVContext(source);
    if (!ctx || !Array.isArray(ctx.pv) || ctx.pv.length === 0) return;
    const pv = ctx.pv.slice();

    if (source === 'prev') {
      startWhatIfMode(currentReviewStep - 1, null, false);
    } else if (source === 'next' || (!isWhatIfMode && (source === 'alt-1' || source === 'alt-2'))) {
      startWhatIfMode(currentReviewStep, null, false);
    }

    const limit = Math.min(pv.length - 1, uptoIdx);
    for (let i = 0; i <= limit; i++) {
      const step = pv[i];
      if (!step) break;
      const curFac = whatIfTurnPlayer === RED ? whatIfRedFactor : whatIfYellowFactor;
      const oppFac = whatIfTurnPlayer === RED ? whatIfYellowFactor : whatIfRedFactor;
      if (!isMoveLegalOnGrid(whatIfGrid, curFac, oppFac, step)) break;
      applyWhatIfMove(step.factor, step.r, step.c, true);
      if (check4InARow(whatIfGrid)) break;
    }
    renderWhatIfUI(true);
  }

  function startWhatIfMode(baseStep, initialMove = null, shouldRender = true, initialIsEngine = true) {
    if (!currentReviewMatch) return;
    clearInterval(reviewAutoplayTimer); reviewAutoplayTimer = null; updateAutoplayBtn();

    isWhatIfMode = true;
    whatIfBaseStep = baseStep;
    const baseMove = baseStep >= 0 ? currentReviewMatch.moves[baseStep] : null;
    whatIfGrid = baseMove ? cloneGrid(baseMove.gridAfter) : createEmptyGrid();
    whatIfRedFactor = baseMove ? baseMove.redFactor : 5;
    whatIfYellowFactor = baseMove ? baseMove.yellowFactor : 7;
    whatIfTurnPlayer = baseMove ? (baseMove.player === RED ? YELLOW : RED) : RED;
    whatIfSelectedFactor = null;
    whatIfMovesTrail = [];
    whatIfSnapshots = [];
    whatIfCurrentBest = null;

    if (initialMove) applyWhatIfMove(initialMove.factor, initialMove.r, initialMove.c, initialIsEngine);

    document.getElementById('review-whatif-banner').classList.remove('hidden');
    document.getElementById('whatif-variation-box').classList.remove('hidden');
    const prevBox = document.getElementById('stepper-prev-best-box');
    if (prevBox) prevBox.classList.add('hidden');
    document.getElementById('whatif-toggle-label').textContent = 'Kembali';
    if (shouldRender) renderWhatIfUI(true);
  }

  function exitWhatIfMode(rerender = true) {
    if (!isWhatIfMode) return;
    isWhatIfMode = false;
    whatIfSelectedFactor = null;
    whatIfMovesTrail = [];
    whatIfSnapshots = [];
    whatIfCurrentBest = null;
    liveEvalReqId++;
    document.getElementById('review-whatif-banner').classList.add('hidden');
    document.getElementById('whatif-variation-box').classList.add('hidden');
    document.getElementById('whatif-toggle-label').textContent = 'Simulasi';
    if (rerender) renderReviewStep(currentReviewStep, true);
  }

  function gradeWhatIfEntry(entry, evalPlayed) {
    if (!entry) return;
    if (entry.won4) {
      entry.classification = 'brilliant';
      entry.label = 'Langkah Menang';
      return;
    }
    const prevBest = entry.prevBest;
    const prevSecond = entry.prevSecond;
    const matchedBest = Boolean(prevBest && !prevBest.isStandingExploit &&
      prevBest.r === entry.r && prevBest.c === entry.c && prevBest.factor === entry.factor);
    const matchedSecond = Boolean(prevSecond && !prevSecond.isStandingExploit &&
      prevSecond.r === entry.r && prevSecond.c === entry.c && prevSecond.factor === entry.factor);
    const evalBest = (prevBest && typeof prevBest.score === 'number') ? prevBest.score : evalPlayed;
    if (typeof evalBest !== 'number' || (typeof evalPlayed !== 'number' && !matchedBest)) return;
    const secondEval = (prevSecond && !prevSecond.isStandingExploit && typeof prevSecond.score === 'number')
      ? Math.min(evalBest, prevSecond.score)
      : null;
    const effPlayed = matchedBest ? evalBest : (matchedSecond && secondEval !== null ? secondEval : evalPlayed);
    const diff = Math.max(0, evalBest - effPlayed);
    const wpBest = evalToWinProb(evalBest);
    const wpPlayed = evalToWinProb(effPlayed);
    const wpLoss = matchedBest ? 0 : Math.max(0, wpBest - wpPlayed);
    const gapToSecond = secondEval !== null ? Math.max(0, wpBest - evalToWinProb(secondEval)) : 0;

    const isOnlyGood = Boolean(
      matchedBest && secondEval !== null && (
        (secondEval <= -750000 && evalBest > -50000) ||
        (evalBest >= 750000 && secondEval < 50000) ||
        (gapToSecond >= 0.14 && secondEval < 2500)
      )
    );
    const isCoBest = Boolean(
      matchedSecond && (
        (Math.abs(evalBest) < 750000 && wpLoss <= 0.008 && diff <= 150) ||
        (evalBest >= 750000 && effPlayed >= 750000 && diff === 0)
      )
    );

    let cls = 'good', lbl = 'Wajar';
    if (isOnlyGood) { cls = 'great'; lbl = 'Tajam'; }
    else if (matchedBest || isCoBest) { cls = 'best'; lbl = 'Terbaik'; }
    else if (effPlayed <= -900000 && evalBest > -900000) { cls = 'blunder'; lbl = 'Blunder'; }
    else if (effPlayed <= -750000 && evalBest > -8000 && wpLoss >= 0.14) { cls = 'blunder'; lbl = 'Blunder'; }
    else if (evalBest >= 750000 && effPlayed < 50000 && wpLoss >= 0.14) { cls = 'blunder'; lbl = 'Blunder'; }
    else if (evalBest >= 750000 && effPlayed >= 750000) {
      if (diff <= 100) { cls = 'excellent'; lbl = 'Bagus'; }
      else { cls = 'good'; lbl = 'Wajar'; }
    } else if (evalBest <= -750000) {
      cls = (effPlayed <= -750000 && diff <= 4) ? 'excellent' : 'good';
      lbl = cls === 'excellent' ? 'Bagus' : 'Wajar';
    }
    else if (wpLoss <= 0.025 && diff <= 500) { cls = 'excellent'; lbl = 'Bagus'; }
    else if (wpLoss <= 0.08) { cls = 'good'; lbl = 'Wajar'; }
    else if (wpLoss <= 0.16) { cls = 'inaccuracy'; lbl = 'Kurang Tepat'; }
    else { cls = 'blunder'; lbl = 'Blunder'; }

    entry.classification = cls;
    entry.label = lbl;
  }

  function renderWhatIfTrailHTML() {
    const trail = document.getElementById('whatif-moves-trail');
    if (!trail) return;
    trail.innerHTML = whatIfMovesTrail.length === 0
      ? '<span style="color:var(--ink-muted);">Klik langsung angka bertitik di papan.</span>'
      : whatIfMovesTrail.map((mv, i) => {
          const qMeta = mv.classification ? QUALITY_GLYPHS[mv.classification] : null;
          const ico = qMeta
            ? `<span class="q-ico q-sm q-${mv.classification}" style="width:13px;height:13px;font-size:7.5px;margin-right:3px;">${mv.classification === 'book' ? '' : qMeta.sym}</span>`
            : '';
          return `<span style="display:inline-flex;align-items:center;padding:1px 5px; background:var(--surface); border:1px solid var(--border); border-radius:4px;">${ico}${i + 1}.${mv.player === RED ? 'M' : 'K'} ${mv.factor}→${fmtCoord(mv.r, mv.c)}(${mv.val})</span>`;
        }).join('');
  }

  function syncWhatIfLastMoveVisuals() {
    const last = whatIfMovesTrail.length > 0 ? whatIfMovesTrail[whatIfMovesTrail.length - 1] : null;
    for (let i = 0; i < reviewCellEls.length; i++) {
      const cell = reviewCellEls[i];
      const r = (i / 9) | 0, c = i % 9;
      if (last && last.r === r && last.c === c) {
        cell.classList.add('is-active');
        const qMeta = last.classification ? QUALITY_GLYPHS[last.classification] : null;
        if (qMeta) {
          cell.dataset.qSym = qMeta.sym;
          cell.dataset.qCls = last.classification;
        } else {
          delete cell.dataset.qSym;
          delete cell.dataset.qCls;
        }
      } else {
        cell.classList.remove('is-active');
        delete cell.dataset.qSym;
        delete cell.dataset.qCls;
      }
    }
    const badgeEl = document.getElementById('stepper-badge');
    if (badgeEl) {
      if (!last) {
        badgeEl.className = 'badge-pill q-pill-good';
        badgeEl.textContent = 'Simulasi';
      } else if (last.classification && QUALITY_GLYPHS[last.classification]) {
        const qMeta = QUALITY_GLYPHS[last.classification];
        badgeEl.className = `badge-pill q-pill-${last.classification}`;
        badgeEl.textContent = `${qMeta.sym} ${last.label || 'Langkah'}`;
      } else {
        badgeEl.className = 'badge-pill q-pill-good';
        badgeEl.textContent = 'Menilai...';
      }
    }
    renderWhatIfTrailHTML();
    renderReviewMoveStrip();
  }

  function applyWhatIfMove(factor, r, c, isEngineMove = false) {
    const baseMove = (currentReviewMatch && whatIfBaseStep >= 0) ? currentReviewMatch.moves[whatIfBaseStep] : null;
    let prevBest = whatIfCurrentBest;
    let prevTop = whatIfTopLines;
    if (!prevBest && whatIfMovesTrail.length === 0) {
      const nextRec = (currentReviewMatch && currentReviewMatch.moves[whatIfBaseStep + 1]) ? currentReviewMatch.moves[whatIfBaseStep + 1].bestMove : null;
      if (nextRec && nextRec.depth === (IS_LOW_END ? 6 : 7)) {
        prevBest = nextRec;
      } else if (whatIfBaseStep === currentReviewStep) {
        prevBest = reviewLiveNextBest || (baseMove && baseMove.nextBestMove) || nextRec || null;
      } else {
        prevBest = nextRec || (baseMove && baseMove.nextBestMove) || null;
      }
      if (!prevTop || prevTop.length === 0) {
        prevTop = (whatIfBaseStep === currentReviewStep && reviewTopLines && reviewTopLines.length)
          ? reviewTopLines
          : ((baseMove && baseMove.topLines) || []);
      }
    }
    const prevSecond = (Array.isArray(prevTop) && prevTop.length >= 2) ? normalizeBestMove(prevTop[1]) : null;
    const player = whatIfTurnPlayer;
    if (!prevBest && whatIfRedFactor && whatIfYellowFactor) {
      const cf = player === RED ? whatIfRedFactor : whatIfYellowFactor;
      const of = player === RED ? whatIfYellowFactor : whatIfRedFactor;
      const turnEst = Math.max(2, whatIfBaseStep + 2 + whatIfMovesTrail.length);
      const quick = findBestMove({
        grid: whatIfGrid, player, curFac: cf, oppFac: of, turnCount: turnEst,
        redMarksLeft: 12, yellowMarksLeft: 12, isOvertime: turnEst > 20,
        timeLimitMs: 30, maxDepth: 5, useBook: false
      });
      if (quick) prevBest = normalizeBestMove(quick);
    }

    whatIfSnapshots.push({ grid: cloneGrid(whatIfGrid), rf: whatIfRedFactor, yf: whatIfYellowFactor, turn: whatIfTurnPlayer });
    if (player === RED) whatIfRedFactor = factor; else whatIfYellowFactor = factor;
    whatIfGrid[r][c] = player;
    const winNow = check4InARow(whatIfGrid);
    const entry = {
      player, factor, r, c, val: BOARD_DATA[r][c], isEngineMove,
      prevBest, prevSecond,
      won4: Boolean(winNow && winNow.winner === player),
      classification: null, label: null
    };
    gradeWhatIfEntry(entry, undefined);
    whatIfMovesTrail.push(entry);
    playMoveSfx(entry.won4 ? 'win' : 'move');
    whatIfTurnPlayer = player === RED ? YELLOW : RED;
    whatIfSelectedFactor = null;
    whatIfCurrentBest = null;
  }

  function undoWhatIfMove() {
    if (!isWhatIfMode || whatIfSnapshots.length === 0) return;
    const prev = whatIfSnapshots.pop();
    whatIfGrid = prev.grid; whatIfRedFactor = prev.rf; whatIfYellowFactor = prev.yf; whatIfTurnPlayer = prev.turn;
    whatIfMovesTrail.pop();
    whatIfSelectedFactor = null;
    whatIfCurrentBest = null;
    playMoveSfx('undo');
    renderWhatIfUI(true);
  }

  function onReviewFactorClicked(f) {
    if (!isWhatIfMode) startWhatIfMode(currentReviewStep);
    if (check4InARow(whatIfGrid)) { showToast('Variasi sudah selesai lewat deret empat.'); return; }
    const curFac = whatIfTurnPlayer === RED ? whatIfRedFactor : whatIfYellowFactor;
    const oppFac = whatIfTurnPlayer === RED ? whatIfYellowFactor : whatIfRedFactor;
    if (f === curFac) { showToast('Geser pion ke angka lain.'); return; }
    if (getEmptyCellsForProduct(f * oppFac, whatIfGrid).length === 0) { showToast(`Kotak ${f * oppFac} sudah penuh.`); return; }
    whatIfSelectedFactor = f;
    renderWhatIfUI(false);
  }

  function onReviewCellClicked(r, c) {
    if (!isWhatIfMode) {
      if (!currentReviewMatch || currentReviewStep < 0) return;
      const move = currentReviewMatch.moves[currentReviewStep];
      if (!move || check4InARow(move.gridAfter)) return;
      const nextSide = move.player === RED ? YELLOW : RED;
      const curFac = nextSide === RED ? move.redFactor : move.yellowFactor;
      const oppFac = nextSide === RED ? move.yellowFactor : move.redFactor;
      const directF = getDirectFactorForCell(r, c, move.gridAfter, curFac, oppFac);
      if (directF === null) {
        if (currentReviewStep >= 1 && move.bestMove && !move.matchedBest && move.bestMove.r === r && move.bestMove.c === c) {
          const moverLabel = move.player === RED ? 'Merah' : 'Kuning';
          showToast(`Mencoba langkah seharusnya untuk ${moverLabel} dari giliran sebelumnya.`);
          tryEngineMoveInWhatIf();
          return;
        }
        showToast(`Angka ini tidak bisa dibagi faktor kunci lawan (${oppFac}).`);
        return;
      }
      startWhatIfMode(currentReviewStep, { factor: directF, r, c }, true, false);
      return;
    }

    if (check4InARow(whatIfGrid)) { showToast('Variasi sudah selesai.'); return; }
    const curFac = whatIfTurnPlayer === RED ? whatIfRedFactor : whatIfYellowFactor;
    const oppFac = whatIfTurnPlayer === RED ? whatIfYellowFactor : whatIfRedFactor;

    let factorToUse = whatIfSelectedFactor;
    if (factorToUse !== null) {
      if (whatIfGrid[r][c] !== EMPTY || BOARD_DATA[r][c] !== factorToUse * oppFac) {
        const directF = getDirectFactorForCell(r, c, whatIfGrid, curFac, oppFac);
        if (directF === null) return;
        factorToUse = directF;
      }
    } else {
      factorToUse = getDirectFactorForCell(r, c, whatIfGrid, curFac, oppFac);
      if (factorToUse === null) {
        showToast('Angka ini tidak bisa dijangkau dari faktor lawan saat ini.');
        return;
      }
    }

    applyWhatIfMove(factorToUse, r, c, false);
    renderWhatIfUI(true);
  }

  function playWhatIfBotMove() {
    if (!isWhatIfMode) return;
    if (check4InARow(whatIfGrid)) { showToast('Posisi sudah menang.'); return; }
    if (whatIfCurrentBest && typeof whatIfCurrentBest.r === 'number') {
      applyWhatIfMove(whatIfCurrentBest.factor, whatIfCurrentBest.r, whatIfCurrentBest.c, true);
      renderWhatIfUI(true);
      return;
    }
    configureMemory(IS_LOW_END);
    const curFac = whatIfTurnPlayer === RED ? whatIfRedFactor : whatIfYellowFactor;
    const oppFac = whatIfTurnPlayer === RED ? whatIfYellowFactor : whatIfRedFactor;
    const turnEst = Math.max(2, whatIfBaseStep + 2 + whatIfMovesTrail.length);
    const res = findBestMove({
      grid: whatIfGrid, player: whatIfTurnPlayer, curFac, oppFac, turnCount: turnEst,
      redMarksLeft: 12, yellowMarksLeft: 12, isOvertime: turnEst > 20,
      timeLimitMs: IS_LOW_END ? 180 : 300, maxDepth: IS_LOW_END ? 7 : 8, useBook: false
    });
    if (!res || !res.cell) { showToast('Tidak ada langkah sah.'); return; }
    applyWhatIfMove(res.factor, res.r, res.c, true);
    renderWhatIfUI(true);
  }

  function renderWhatIfUI(runDeepEval = false) {
    const oppFac = whatIfTurnPlayer === RED ? whatIfYellowFactor : whatIfRedFactor;
    const curFac = whatIfTurnPlayer === RED ? whatIfRedFactor : whatIfYellowFactor;
    const targetProd = whatIfSelectedFactor !== null ? whatIfSelectedFactor * oppFac : null;
    const win = check4InARow(whatIfGrid);
    const turnEst = Math.max(2, whatIfBaseStep + 2 + whatIfMovesTrail.length);
    const { redThreatCells, yelThreatCells, gapCells } = computeThreatSets(whatIfGrid);
    const wiRun3 = showReviewRun3 ? getRun3CellSets(whatIfGrid) : null;

    for (let i = 0; i < reviewCellEls.length; i++) {
      const cell = reviewCellEls[i];
      const r = (i / 9) | 0, c = i % 9;
      const p = whatIfGrid[r][c];
      const key = `${r},${c}`;
      let cls = 'review-cell';
      if (p === RED) cls += ' is-red';
      else if (p === YELLOW) cls += ' is-yellow';
      else if (targetProd !== null && BOARD_DATA[r][c] === targetProd) cls += ' is-target';

      if (p === RED && redThreatCells.has(key)) cls += ' is-threat-red';
      else if (p === YELLOW && yelThreatCells.has(key)) cls += ' is-threat-yellow';
      else if (p === EMPTY && gapCells.has(key)) cls += ' is-threat-gap';
      if (wiRun3) {
        if (wiRun3.red3Set.has(key)) cls += ' is-run3-red';
        else if (wiRun3.yel3Set.has(key)) cls += ' is-run3-yellow';
      }

      const directF = (!win && p === EMPTY) ? getDirectFactorForCell(r, c, whatIfGrid, curFac, oppFac) : null;
      if (directF !== null && targetProd === null) {
        cls += ' is-reachable';
        cell.title = `Klik untuk mainkan faktor ${directF} → ${BOARD_DATA[r][c]}`;
      } else {
        cell.title = '';
      }

      if (whatIfCurrentBest && whatIfCurrentBest.r === r && whatIfCurrentBest.c === c && p === EMPTY && targetProd === null) {
        cls += ' is-recommended';
      }

      cell.className = cls;
      delete cell.dataset.qSym;
      delete cell.dataset.qCls;
    }

    for (let i = 0; i < reviewFactorBtns.length; i++) {
      const btn = reviewFactorBtns[i];
      const f = i + 1;
      btn.classList.remove('is-moved-from', 'is-moved-to', 'is-next-anchor');
      btn.classList.toggle('selected', whatIfSelectedFactor === f);
      if (!win && oppFac === f) btn.classList.add('is-next-anchor');
      const slot = btn.querySelector('.pawn-slot');
      slot.innerHTML = '';
      if (whatIfRedFactor === f) slot.innerHTML += '<span class="pawn-token red" style="width:9px;height:9px;"></span>';
      if (whatIfYellowFactor === f) slot.innerHTML += '<span class="pawn-token yellow" style="width:9px;height:9px;"></span>';
    }

    const roleLbl = document.getElementById('review-factor-role-label');
    if (roleLbl) {
      roleLbl.textContent = win
        ? 'SIMULASI SELESAI'
        : `GILIRAN ${whatIfTurnPlayer === RED ? 'MERAH' : 'KUNING'} · KUNCI ${oppFac}`;
    }
    const stepInfo = document.getElementById('whatif-step-info');
    if (stepInfo) {
      stepInfo.textContent = whatIfMovesTrail.length === 0
        ? `Mulai dari Giliran ${whatIfBaseStep + 1}. Klik angka bertitik di papan.`
        : `+${whatIfMovesTrail.length} langkah dari Giliran ${whatIfBaseStep + 1}.`;
    }
    document.getElementById('whatif-turn-badge').textContent = win
      ? `${win.winner === RED ? 'Merah' : 'Kuning'} Menang`
      : (whatIfTurnPlayer === RED ? 'Giliran Merah' : 'Giliran Kuning');
    document.getElementById('review-factors-status').textContent =
      `Merah: ${whatIfRedFactor} × Kuning: ${whatIfYellowFactor} = ${whatIfRedFactor * whatIfYellowFactor}`;

    syncWhatIfLastMoveVisuals();

    if (runDeepEval && !win) {
      hidePVHover();
      whatIfTopLines = [];
      drawReviewBoardOverlay({});
      const bestBox = document.getElementById('stepper-best-move-box');
      if (bestBox) bestBox.classList.remove('hidden');
      const lblEl = document.getElementById('stepper-best-label');
      if (lblEl) lblEl.textContent = `Saran Simulasi (${whatIfTurnPlayer === RED ? 'Merah' : 'Kuning'}):`;
      document.getElementById('stepper-best-move-text').textContent = 'Menghitung langkah terbaik...';
      document.getElementById('stepper-best-intent').textContent = '';
      document.getElementById('stepper-pv-line').innerHTML = '';
      const altEl = document.getElementById('stepper-alt-lines');
      if (altEl) altEl.innerHTML = '';
      triggerLiveBoardEval(whatIfGrid, whatIfTurnPlayer, curFac, oppFac, turnEst);
    } else if (win) {
      hidePVHover();
      whatIfTopLines = [];
      drawReviewBoardOverlay({});
      const altEl = document.getElementById('stepper-alt-lines');
      if (altEl) altEl.innerHTML = '';
      document.getElementById('stepper-best-move-box').classList.add('hidden');
      document.getElementById('eval-bar-yellow').style.height = win.winner === RED ? '4%' : '96%';
      document.getElementById('eval-score-text').textContent = win.winner === RED ? 'M1' : '-M1';
    }
  }

  // ── Puzzle Taktis (Pion Aktif Jelas + Balasan Mesin Mendalam) ─────────────
  function getSolvedPuzzleIds() {
    try { const raw = localStorage.getItem(PUZZLES_STORAGE_KEY); return new Set(raw ? JSON.parse(raw) : []); }
    catch (e) { return new Set(); }
  }

  function markPuzzleSolved(id) {
    const s = getSolvedPuzzleIds();
    s.add(id);
    try { localStorage.setItem(PUZZLES_STORAGE_KEY, JSON.stringify([...s])); } catch (e) { /* noop */ }
  }

  function initPuzzleDOM() {
    const gridEl = document.getElementById('puzzle-grid-container');
    if (puzzleCellEls.length === 0) {
      const frag = document.createDocumentFragment();
      for (let r = 0; r < 9; r++) {
        for (let c = 0; c < 9; c++) {
          const div = document.createElement('div');
          div.className = 'review-cell';
          div.dataset.row = r; div.dataset.col = c;
          div.textContent = BOARD_DATA[r][c];
          div.onclick = () => onPuzzleCellClicked(r, c);
          if (!IS_LOW_END) {
            div.onmouseenter = () => onPuzzleCellHover(r, c);
            div.onmouseleave = () => resetPuzzleEquationPreview();
          }
          frag.appendChild(div);
          puzzleCellEls.push(div);
        }
      }
      gridEl.appendChild(frag);
    }
    const track = document.getElementById('puzzle-factor-track');
    if (puzzleFactorBtns.length === 0) {
      const frag = document.createDocumentFragment();
      for (let f = 1; f <= 9; f++) {
        const div = document.createElement('div');
        div.className = 'review-factor-btn';
        div.dataset.factor = f;
        div.innerHTML = `<span>${f}</span><div class="pawn-slot" style="height:10px;"></div><div class="factor-micro-tag"></div>`;
        div.onclick = () => onPuzzleFactorClicked(f);
        frag.appendChild(div);
        puzzleFactorBtns.push(div);
      }
      track.appendChild(frag);
    }
  }

  function resetPuzzleEquationPreview() {
    const p = (window.LRPPuzzles || [])[currentPuzzleIdx];
    if (!p) return;
    const eqEl = document.getElementById('puzzle-eq-preview');
    if (!eqEl) return;
    if (p.player === RED) {
      const fStr = puzzleSelectedFac !== null ? String(puzzleSelectedFac) : '?';
      const prodStr = puzzleSelectedFac !== null ? String(puzzleSelectedFac * puzzleYelFac) : '?';
      eqEl.textContent = `[${fStr}] × ${puzzleYelFac} = ${prodStr}`;
    } else {
      const fStr = puzzleSelectedFac !== null ? String(puzzleSelectedFac) : '?';
      const prodStr = puzzleSelectedFac !== null ? String(puzzleRedFac * puzzleSelectedFac) : '?';
      eqEl.textContent = `${puzzleRedFac} × [${fStr}] = ${prodStr}`;
    }
  }

  function onPuzzleCellHover(r, c) {
    if (puzzleSolvedThisView) return;
    const p = (window.LRPPuzzles || [])[currentPuzzleIdx];
    if (!p) return;
    const curFac = p.player === RED ? puzzleRedFac : puzzleYelFac;
    const oppFac = p.player === RED ? puzzleYelFac : puzzleRedFac;
    const directF = getDirectFactorForCell(r, c, puzzleGrid, curFac, oppFac);
    if (directF === null) { resetPuzzleEquationPreview(); return; }
    const eqEl = document.getElementById('puzzle-eq-preview');
    if (!eqEl) return;
    if (p.player === RED) eqEl.textContent = `[${directF}] × ${puzzleYelFac} = ${directF * puzzleYelFac}`;
    else eqEl.textContent = `${puzzleRedFac} × [${directF}] = ${puzzleRedFac * directF}`;
  }

  function openPuzzlesModal(initialTab = 'puzzles') {
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    if (!window.LRPPuzzles || window.LRPPuzzles.length === 0) return;
    initPuzzleDOM();
    initDrillDOM();
    renderScenariosTab();
    loadPuzzle(currentPuzzleIdx);
    setTrainingTab(initialTab || 'puzzles');
    showPageView('puzzles');
  }

  function cleanupPuzzlesView() {
    stopDrillSession();
    pauseMemoryTimer();
  }

  function closePuzzlesModal() {
    if (activePageView === 'puzzles') {
      showPageView('play');
    } else {
      cleanupPuzzlesView();
      const el = document.getElementById('puzzles-modal');
      if (el) el.classList.add('hidden');
    }
  }

  function setTrainingTab(tab) {
    activeTrainingTab = tab;
    if (activePageView === 'puzzles') pushNavState('puzzles');
    if (tab !== 'drill') stopDrillSession();
    if (tab !== 'memory') pauseMemoryTimer();
    const isPuz = tab === 'puzzles';
    const isDrill = tab === 'drill';
    const isMem = tab === 'memory';
    const isScen = tab === 'scenarios';
    const isMis = tab === 'mistakes';
    const isHeat = tab === 'heatmap';

    document.getElementById('tab-train-puzzles').classList.toggle('active', isPuz);
    document.getElementById('tab-train-drill').classList.toggle('active', isDrill);
    const memBtn = document.getElementById('tab-train-memory');
    if (memBtn) memBtn.classList.toggle('active', isMem);
    document.getElementById('tab-train-scenarios').classList.toggle('active', isScen);
    const misBtn = document.getElementById('tab-train-mistakes');
    if (misBtn) misBtn.classList.toggle('active', isMis);
    const hmBtn = document.getElementById('tab-train-heatmap');
    if (hmBtn) hmBtn.classList.toggle('active', isHeat);

    document.getElementById('train-tab-puzzles').classList.toggle('hidden', !isPuz);
    document.getElementById('train-tab-drill').classList.toggle('hidden', !isDrill);
    const memPanel = document.getElementById('train-tab-memory');
    if (memPanel) memPanel.classList.toggle('hidden', !isMem);
    document.getElementById('train-tab-scenarios').classList.toggle('hidden', !isScen);
    const misPanel = document.getElementById('train-tab-mistakes');
    if (misPanel) misPanel.classList.toggle('hidden', !isMis);
    const hmPanel = document.getElementById('train-tab-heatmap');
    if (hmPanel) hmPanel.classList.toggle('hidden', !isHeat);

    const titleEl = document.getElementById('training-modal-title');
    if (titleEl) {
      if (isPuz) titleEl.textContent = 'Puzzle Taktis';
      else if (isDrill) titleEl.textContent = 'Drill 7 Detik';
      else if (isMem) titleEl.textContent = 'Hafalan Papan';
      else if (isScen) titleEl.textContent = 'Sparring';
      else if (isHeat) titleEl.textContent = 'Peta Panas';
      else titleEl.textContent = 'Perbaiki Kesalahanku';
    }
    const pill = document.getElementById('puzzle-progress-pill');
    const sub = document.getElementById('training-modal-sub');
    if (pill) pill.classList.toggle('hidden', !isPuz);
    if (sub) {
      if (isPuz) sub.textContent = 'Klik langsung angka bertitik di papan untuk menjawab. Pion faktor otomatis bergeser.';
      else if (isDrill) sub.textContent = 'Latih refleks 7 detik membaca peta 9×9 dan memutus jalur faktor ancaman lawan.';
      else if (isMem) sub.textContent = 'Tebak letak setiap angka di papan kosong sampai semua 81 kotak terisi.';
      else if (isScen) sub.textContent = 'Latihan langsung melawan Apex dari pembukaan populer sebagai Kuning atau babak penentuan Giliran 15 sampai 20.';
      else if (isHeat) sub.textContent = 'Lihat kotak terkuat di papan 9×9 berdasarkan jumlah jalur empat, kemudahan faktor, dan data turnamen.';
      else sub.textContent = 'Coba perbaiki blunder dan langkah kurang tepat yang diambil otomatis dari riwayat lagamu.';
    }
    if (isDrill) {
      initDrillDOM();
      updateDrillStatsUI();
    } else if (isMem) {
      initMemoryDOM();
      ensureMemorySessionStarted();
    } else if (isMis) {
      initMistakeBoardDOM();
      loadMistakesList(mistakesFilterMatchId);
    } else if (isHeat) {
      initHeatmapDOM();
      renderHeatmapUI();
    }
    populateAllBoardCoords();
  }

  // ── Hafalan Papan Kosong (36 Angka Unik / 81 Kotak) ──────────────────────
  const MEMORY_BEST_KEY = 'lrp_memory_best_v2';
  let memoryCellEls = [];
  let memoryOrder = 'shuffle';     // 'shuffle' | 'asc'
  let memoryNumQueue = [];         // remaining unique numbers (36 total)
  let memoryBoardState = null;     // Uint8Array(81): 0 blank, 1 correct, 2 missed
  let memorySelectedSet = new Set();
  let memoryPhase = 'idle';        // 'idle' | 'pick' | 'wrong' | 'done'
  let memoryWrongSet = new Set();
  let memoryRevealSet = new Set();
  let memoryHitSet = new Set();
  let memoryReviewVal = null;
  let memoryCorrectCount = 0;
  let memoryWrongPicksTotal = 0;
  let memoryPerfectRounds = 0;
  let memoryTotalUnique = 36;
  let memoryAccumulatedMs = 0;
  let memoryRunStartedAt = 0;
  let memoryTimerId = null;
  let memoryNextTimer = null;

  function initMemoryDOM() {
    if (memoryCellEls.length === 81) return;
    const container = document.getElementById('memory-grid-container');
    if (!container) return;
    container.innerHTML = '';
    memoryCellEls = [];
    const frag = document.createDocumentFragment();
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        const ci = r * 9 + c;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'review-cell mem-cell';
        btn.setAttribute('aria-label', `Kotak ${fmtCoord(r, c)}`);
        btn.onclick = () => onMemoryCellClick(ci);
        frag.appendChild(btn);
        memoryCellEls.push(btn);
      }
    }
    container.appendChild(frag);
  }

  function formatMemoryTime(ms) {
    const totalSec = Math.max(0, Math.floor(ms / 1000));
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function getMemoryElapsedMs() {
    return memoryAccumulatedMs + (memoryRunStartedAt ? (Date.now() - memoryRunStartedAt) : 0);
  }

  function startMemoryTimer() {
    if (memoryTimerId || memoryPhase === 'done' || memoryPhase === 'idle') return;
    memoryRunStartedAt = Date.now();
    memoryTimerId = setInterval(() => {
      const el = document.getElementById('mem-stat-time');
      if (el) el.textContent = formatMemoryTime(getMemoryElapsedMs());
    }, 500);
  }

  function pauseMemoryTimer() {
    if (memoryNextTimer) { clearTimeout(memoryNextTimer); memoryNextTimer = null; }
    if (memoryRunStartedAt) {
      memoryAccumulatedMs += Date.now() - memoryRunStartedAt;
      memoryRunStartedAt = 0;
    }
    if (memoryTimerId) { clearInterval(memoryTimerId); memoryTimerId = null; }
  }

  function computeMemoryAccuracy(correct, assigned, wrongPicks) {
    const denom = assigned + wrongPicks;
    return denom > 0 ? Math.round((correct / denom) * 100) : 0;
  }

  function loadMemoryBest() {
    try {
      const raw = localStorage.getItem(MEMORY_BEST_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }

  function saveMemoryBest(correct, wrongPicks, ms) {
    try {
      const acc = computeMemoryAccuracy(correct, 81, wrongPicks);
      const prev = loadMemoryBest();
      const prevAcc = prev ? (typeof prev.acc === 'number' ? prev.acc : computeMemoryAccuracy(prev.correct || 0, 81, prev.wrongPicks || 0)) : -1;
      const isBetter = !prev || acc > prevAcc || (acc === prevAcc && correct > prev.correct) || (acc === prevAcc && correct === prev.correct && ms < prev.ms);
      if (isBetter) {
        localStorage.setItem(MEMORY_BEST_KEY, JSON.stringify({ correct, wrongPicks, acc, ms }));
      }
    } catch (e) { /* noop */ }
  }

  function renderMemoryBestLine() {
    const el = document.getElementById('mem-best-line');
    if (!el) return;
    const best = loadMemoryBest();
    if (!best) {
      el.textContent = 'Rekor terbaik: belum ada.';
      return;
    }
    const acc = typeof best.acc === 'number' ? best.acc : computeMemoryAccuracy(best.correct || 0, 81, best.wrongPicks || 0);
    el.textContent = `Rekor terbaik: ${acc}% (${best.correct}/81 benar, ${best.wrongPicks || 0} salah) · ${formatMemoryTime(best.ms)}`;
  }

  function getMemoryCellsForValue(val) {
    const out = [];
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        if (BOARD_DATA[r][c] === val) out.push(r * 9 + c);
      }
    }
    return out;
  }

  function setMemoryOrder(order) {
    memoryOrder = order === 'asc' ? 'asc' : 'shuffle';
    const bShuf = document.getElementById('btn-mem-order-shuffle');
    const bAsc = document.getElementById('btn-mem-order-asc');
    if (bShuf) bShuf.classList.toggle('active', memoryOrder === 'shuffle');
    if (bAsc) bAsc.classList.toggle('active', memoryOrder === 'asc');
    restartMemorySession();
  }

  function ensureMemorySessionStarted() {
    if (!memoryBoardState || memoryPhase === 'idle') {
      restartMemorySession();
    } else {
      renderMemoryUI();
      if (memoryPhase !== 'done') startMemoryTimer();
    }
  }

  function restartMemorySession() {
    pauseMemoryTimer();
    initMemoryDOM();
    memoryBoardState = new Uint8Array(81);
    const seen = new Set();
    memoryNumQueue = [];
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        const v = BOARD_DATA[r][c];
        if (!seen.has(v)) { seen.add(v); memoryNumQueue.push(v); }
      }
    }
    memoryTotalUnique = memoryNumQueue.length;
    if (memoryOrder === 'shuffle') {
      for (let i = memoryNumQueue.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = memoryNumQueue[i]; memoryNumQueue[i] = memoryNumQueue[j]; memoryNumQueue[j] = tmp;
      }
    } else {
      memoryNumQueue.sort((a, b) => a - b);
    }
    memorySelectedSet = new Set();
    memoryWrongSet = new Set();
    memoryRevealSet = new Set();
    memoryHitSet = new Set();
    memoryReviewVal = null;
    memoryPhase = 'pick';
    memoryCorrectCount = 0;
    memoryWrongPicksTotal = 0;
    memoryPerfectRounds = 0;
    memoryAccumulatedMs = 0;
    memoryRunStartedAt = 0;
    setMemoryFeedback('', '');
    startMemoryTimer();
    renderMemoryUI();
  }

  function setMemoryFeedback(text, tone) {
    const fb = document.getElementById('mem-feedback');
    if (!fb) return;
    fb.textContent = text;
    fb.classList.remove('hidden', 'is-ok', 'is-bad');
    if (!text) fb.classList.add('hidden');
    else if (tone === 'ok') fb.classList.add('is-ok');
    else if (tone === 'bad') fb.classList.add('is-bad');
  }

  function getMemoryCurrentTargetVal() {
    if (!memoryNumQueue.length) return null;
    return memoryNumQueue[0];
  }

  function onMemoryCellClick(ci) {
    if (memoryPhase !== 'pick' || !memoryBoardState) return;
    if (memoryBoardState[ci] !== 0) return;
    if (memorySelectedSet.has(ci)) memorySelectedSet.delete(ci);
    else memorySelectedSet.add(ci);
    renderMemoryUI();
  }

  function clearMemorySelection() {
    if (memoryPhase !== 'pick' || memorySelectedSet.size === 0) return;
    memorySelectedSet.clear();
    renderMemoryUI();
  }

  function fmtCiList(cis) {
    return cis.map(ci => fmtCoord(Math.floor(ci / 9), ci % 9)).join(', ');
  }

  function confirmMemoryGuess() {
    if (memoryPhase !== 'pick' || memorySelectedSet.size === 0 || !memoryNumQueue.length) return;
    if (memoryNextTimer) { clearTimeout(memoryNextTimer); memoryNextTimer = null; }
    const targetVal = memoryNumQueue.shift();
    const truthCells = getMemoryCellsForValue(targetVal);
    const truthSet = new Set(truthCells);

    const hits = [];
    const wrongPicks = [];
    const missed = [];
    for (const ci of memorySelectedSet) {
      if (truthSet.has(ci)) hits.push(ci);
      else wrongPicks.push(ci);
    }
    for (const ci of truthCells) {
      if (!memorySelectedSet.has(ci)) missed.push(ci);
    }

    memorySelectedSet.clear();
    memoryCorrectCount += hits.length;
    memoryWrongPicksTotal += wrongPicks.length;

    if (wrongPicks.length === 0 && missed.length === 0) {
      for (const ci of hits) memoryBoardState[ci] = 1;
      memoryPerfectRounds++;
      playMoveSfx('move');
      const msg = truthCells.length === 1
        ? `Tepat! ${targetVal} ada di ${fmtCiList(hits)}.`
        : `Sempurna! Semua ${truthCells.length} kotak ${targetVal} tepat (${fmtCiList(hits)}).`;
      setMemoryFeedback(msg, 'ok');

      if (memoryNumQueue.length === 0) {
        finishMemorySession();
      } else {
        renderMemoryUI();
        memoryNextTimer = setTimeout(() => {
          memoryNextTimer = null;
          if (memoryPhase === 'pick') setMemoryFeedback('', '');
        }, 900);
      }
    } else {
      memoryReviewVal = targetVal;
      memoryHitSet = new Set(hits);
      memoryWrongSet = new Set(wrongPicks);
      memoryRevealSet = new Set(missed);
      memoryPhase = 'wrong';
      playMoveSfx('pass');
      const parts = [];
      if (hits.length === 0) {
        parts.push(`Belum ada yang tepat (${wrongPicks.length} salah pilih).`);
      } else if (missed.length === 0) {
        parts.push(`Semua ${truthCells.length} kotak ketemu, tapi ada ${wrongPicks.length} pilihan salah.`);
      } else {
        parts.push(`Benar ${hits.length}/${truthCells.length}` + (wrongPicks.length > 0 ? `, salah pilih ${wrongPicks.length}.` : '.'));
      }
      if (missed.length > 0) {
        parts.push(`Seharusnya di: ${fmtCiList(missed)}.`);
      }
      setMemoryFeedback(parts.join(' '), 'bad');
      renderMemoryUI();
    }
  }

  function nextMemoryPrompt() {
    if (memoryPhase !== 'wrong') return;
    if (memoryBoardState) {
      for (const ci of memoryHitSet) memoryBoardState[ci] = 1;
      for (const ci of memoryRevealSet) memoryBoardState[ci] = 2;
    }
    memoryHitSet.clear();
    memoryWrongSet.clear();
    memoryRevealSet.clear();
    memoryReviewVal = null;
    setMemoryFeedback('', '');
    if (memoryNumQueue.length === 0) {
      finishMemorySession();
    } else {
      memoryPhase = 'pick';
      renderMemoryUI();
    }
  }

  function finishMemorySession() {
    pauseMemoryTimer();
    memoryPhase = 'done';
    const ms = getMemoryElapsedMs();
    saveMemoryBest(memoryCorrectCount, memoryWrongPicksTotal, ms);
    const acc = computeMemoryAccuracy(memoryCorrectCount, 81, memoryWrongPicksTotal);
    playMoveSfx('win');
    setMemoryFeedback(`Selesai! ${memoryCorrectCount}/81 benar, ${memoryWrongPicksTotal} salah pilih (${acc}%), ${memoryPerfectRounds}/${memoryTotalUnique} angka sempurna, waktu ${formatMemoryTime(ms)}.`, 'ok');
    renderMemoryUI();
  }

  function renderMemoryUI() {
    const targetVal = getMemoryCurrentTargetVal();
    let filled = 0;
    if (memoryBoardState) {
      for (let i = 0; i < 81; i++) if (memoryBoardState[i] !== 0) filled++;
    }

    for (let ci = 0; ci < memoryCellEls.length; ci++) {
      const btn = memoryCellEls[ci];
      const r = Math.floor(ci / 9), c = ci % 9;
      const val = BOARD_DATA[r][c];
      const st = memoryBoardState ? memoryBoardState[ci] : 0;
      btn.classList.remove('mem-selected', 'mem-correct', 'mem-missed', 'mem-wrong', 'mem-reveal');

      if (memoryWrongSet.has(ci)) {
        btn.classList.add('mem-wrong');
        btn.textContent = '×';
        btn.disabled = true;
      } else if (memoryRevealSet.has(ci)) {
        btn.classList.add('mem-reveal');
        btn.textContent = String(val);
        btn.disabled = true;
      } else if (memoryHitSet.has(ci) || st === 1) {
        btn.classList.add('mem-correct');
        btn.textContent = String(val);
        btn.disabled = true;
      } else if (st === 2) {
        btn.classList.add('mem-missed');
        btn.textContent = String(val);
        btn.disabled = true;
      } else if (memoryPhase === 'pick' && memorySelectedSet.has(ci)) {
        btn.classList.add('mem-selected');
        btn.textContent = targetVal !== null ? String(targetVal) : '';
        btn.disabled = false;
      } else {
        btn.textContent = '';
        btn.disabled = memoryPhase !== 'pick';
      }
    }

    const numEl = document.getElementById('mem-target-num');
    const badgeEl = document.getElementById('mem-copy-badge');
    const hintEl = document.getElementById('mem-selection-hint');
    const btnConfirm = document.getElementById('btn-mem-confirm');
    const btnNext = document.getElementById('btn-mem-next');
    const btnClear = document.getElementById('btn-mem-clear');

    if (memoryPhase === 'done') {
      if (numEl) numEl.textContent = '81 / 81';
      if (badgeEl) badgeEl.textContent = 'Tuntas';
      if (hintEl) hintEl.textContent = 'Semua kotak papan sudah terisi.';
      if (btnConfirm) { btnConfirm.classList.add('hidden'); btnConfirm.disabled = true; }
      if (btnNext) btnNext.classList.add('hidden');
      if (btnClear) btnClear.classList.add('hidden');
    } else if (memoryPhase === 'wrong') {
      if (numEl) numEl.textContent = memoryReviewVal !== null ? String(memoryReviewVal) : '-';
      if (badgeEl) badgeEl.textContent = 'Koreksi';
      if (hintEl) hintEl.textContent = 'Merah = salah pilih, hijau terang = posisi yang terlewat.';
      if (btnConfirm) { btnConfirm.classList.add('hidden'); btnConfirm.disabled = true; }
      if (btnNext) btnNext.classList.remove('hidden');
      if (btnClear) btnClear.classList.add('hidden');
    } else {
      const doneNums = memoryTotalUnique - memoryNumQueue.length;
      if (numEl) numEl.textContent = targetVal !== null ? String(targetVal) : '-';
      if (badgeEl) badgeEl.textContent = `Angka ${doneNums + 1} / ${memoryTotalUnique}`;
      const selCount = memorySelectedSet.size;
      if (hintEl) {
        hintEl.textContent = selCount > 0
          ? `Dipilih: ${selCount} kotak. Tandai semua posisi ${targetVal}, lalu klik Konfirmasi.`
          : `Klik semua kotak kosong yang berisi ${targetVal} (bisa pilih lebih dari satu).`;
      }
      if (btnConfirm) {
        btnConfirm.classList.remove('hidden');
        btnConfirm.disabled = selCount === 0;
        btnConfirm.textContent = selCount > 0 ? `Konfirmasi (${selCount})` : 'Konfirmasi';
      }
      if (btnNext) btnNext.classList.add('hidden');
      if (btnClear) btnClear.classList.toggle('hidden', selCount === 0);
    }

    const pEl = document.getElementById('mem-stat-progress');
    const cEl = document.getElementById('mem-stat-correct');
    const wEl = document.getElementById('mem-stat-wrong');
    const tEl = document.getElementById('mem-stat-time');
    const fEl = document.getElementById('mem-bar-fill');
    const displayedFilled = filled + (memoryPhase === 'wrong' ? (memoryHitSet.size + memoryRevealSet.size) : 0);
    if (pEl) pEl.textContent = `${filled} / 81`;
    if (cEl) cEl.textContent = String(memoryCorrectCount);
    if (wEl) wEl.textContent = String(memoryWrongPicksTotal);
    if (tEl) tEl.textContent = formatMemoryTime(getMemoryElapsedMs());
    if (fEl) fEl.style.width = `${Math.round((displayedFilled / 81) * 100)}%`;
    renderMemoryBestLine();
  }

  // ── Peta Panas (Heatmap & Kotak Prioritas) ───────────────────────────────
  let heatmapDataCache = null;
  let heatmapLinePeers = null;
  let heatmapCellEls = [];
  let heatmapMode = 'priority';
  let heatmapSelectedCi = 39; // [5,4] = 4 (center priority)

  function computeHeatmapData() {
    if (heatmapDataCache) return heatmapDataCache;
    const tourneyHits = new Int16Array(81);
    const olyList = Array.isArray(window.LRPOlympiadGames) ? window.LRPOlympiadGames : [];
    for (let i = 0; i < olyList.length; i++) {
      const rm = olyList[i].rawMoves;
      if (!Array.isArray(rm)) continue;
      for (let j = 0; j < rm.length; j++) {
        const mv = rm[j];
        if (!mv || mv.length < 5) continue;
        const r = mv[3], c = mv[4];
        if (r >= 0 && r < 9 && c >= 0 && c < 9) tourneyHits[r * 9 + c]++;
      }
    }
    const bookOps = (window.LRPOpeningBook && Array.isArray(window.LRPOpeningBook.openings))
      ? window.LRPOpeningBook.openings : [];
    for (let i = 0; i < bookOps.length; i++) {
      const ml = bookOps[i].mainline;
      if (!Array.isArray(ml)) continue;
      for (let j = 0; j < ml.length; j++) {
        const step = ml[j];
        if (step && step.r >= 0 && step.r < 9 && step.c >= 0 && step.c < 9) {
          tourneyHits[step.r * 9 + step.c]++;
        }
      }
    }

    let maxTourney = 1;
    let maxPairs = 1;
    let maxFactors = 1;
    const pairCounts = new Int8Array(81);
    const factorCounts = new Int8Array(81);
    const pairLabels = new Array(81);
    for (let ci = 0; ci < 81; ci++) {
      if (tourneyHits[ci] > maxTourney) maxTourney = tourneyHits[ci];
      const val = BOARD_DATA[(ci / 9) | 0][ci % 9];
      const pf = PRODUCT_FACTORS[val] || [];
      factorCounts[ci] = pf.length;
      if (pf.length > maxFactors) maxFactors = pf.length;
      const pairs = [];
      for (let a = 1; a <= 9; a++) {
        if (val % a === 0) {
          const b = val / a;
          if (b >= a && b <= 9) pairs.push(`${a}×${b}`);
        }
      }
      pairCounts[ci] = pairs.length;
      pairLabels[ci] = pairs.join(', ') || '-';
      if (pairs.length > maxPairs) maxPairs = pairs.length;
    }

    heatmapLinePeers = Array.from({ length: 81 }, () => new Set());
    for (let i = 0; i < ALL_4_LINES.length; i++) {
      const line = ALL_4_LINES[i];
      const ids = line.map(pt => pt.r * 9 + pt.c);
      for (let a = 0; a < ids.length; a++) {
        for (let b = 0; b < ids.length; b++) {
          heatmapLinePeers[ids[a]].add(ids[b]);
        }
      }
    }

    const items = [];
    for (let ci = 0; ci < 81; ci++) {
      const r = (ci / 9) | 0, c = ci % 9;
      const val = BOARD_DATA[r][c];
      const density = CELL_DENSITY[ci] || 0;
      const dupCount = (PRODUCT_CELLS[val] || []).length;
      const tCount = tourneyHits[ci];
      const normDens = (density - 3) / 13;
      const normAcc = pairCounts[ci] / maxPairs;
      const normT = Math.log1p(tCount) / Math.log1p(maxTourney);
      const priority = Math.max(1, Math.min(100, Math.round(100 * (0.52 * normDens + 0.28 * normAcc + 0.20 * normT))));
      items.push({ ci, r, c, val, density, factorCount: factorCounts[ci], pairCount: pairCounts[ci], pairLabel: pairLabels[ci], dupCount, tourneyCount: tCount, priority });
    }
    heatmapDataCache = { items, maxTourney, maxFactors };
    return heatmapDataCache;
  }

  function initHeatmapDOM() {
    const gridEl = document.getElementById('heatmap-grid-container');
    if (!gridEl || heatmapCellEls.length === 81) return;
    gridEl.innerHTML = '';
    heatmapCellEls = [];
    const frag = document.createDocumentFragment();
    for (let ci = 0; ci < 81; ci++) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'hm-cell hm-lvl-0';
      btn.dataset.ci = String(ci);
      btn.onclick = () => selectHeatmapCell(ci);
      frag.appendChild(btn);
      heatmapCellEls.push(btn);
    }
    gridEl.appendChild(frag);
  }

  function setHeatmapMode(mode) {
    heatmapMode = mode;
    ['priority', 'density', 'factors', 'tourney'].forEach(m => {
      const b = document.getElementById(`btn-hm-${m}`);
      if (b) b.classList.toggle('active', m === mode);
    });
    renderHeatmapUI();
  }

  function selectHeatmapCell(ci) {
    heatmapSelectedCi = (heatmapSelectedCi === ci) ? -1 : ci;
    renderHeatmapUI();
  }

  function getHeatmapMetric(item, mode, maxTourney, maxFactors = 4) {
    if (mode === 'density') return { raw: item.density, norm: (item.density - 3) / 13, sub: `${item.density}g`, full: `${item.density} garis` };
    if (mode === 'factors') return { raw: item.factorCount, norm: maxFactors > 1 ? ((item.factorCount - 1) / (maxFactors - 1)) : 0, sub: `${item.factorCount}f`, full: `${item.factorCount} faktor` };
    if (mode === 'tourney') return { raw: item.tourneyCount, norm: maxTourney ? (item.tourneyCount / maxTourney) : 0, sub: `${item.tourneyCount}×`, full: `${item.tourneyCount} kali` };
    return { raw: item.priority, norm: item.priority / 100, sub: String(item.priority), full: `${item.priority}/100` };
  }

  function normToHeatLevel(norm) {
    if (norm >= 0.86) return 5;
    if (norm >= 0.70) return 4;
    if (norm >= 0.52) return 3;
    if (norm >= 0.34) return 2;
    if (norm >= 0.16) return 1;
    return 0;
  }

  function renderHeatmapUI() {
    initHeatmapDOM();
    if (heatmapCellEls.length !== 81) return;
    const { items, maxTourney, maxFactors } = computeHeatmapData();
    const sorted = items.slice().sort((a, b) => {
      const ma = getHeatmapMetric(a, heatmapMode, maxTourney, maxFactors).raw;
      const mb = getHeatmapMetric(b, heatmapMode, maxTourney, maxFactors).raw;
      if (mb !== ma) return mb - ma;
      return b.priority - a.priority || b.density - a.density;
    });
    const rankMap = new Int8Array(81).fill(-1);
    for (let i = 0; i < 5; i++) rankMap[sorted[i].ci] = i + 1;

    const gridEl = document.getElementById('heatmap-grid-container');
    const peers = heatmapSelectedCi >= 0 ? heatmapLinePeers[heatmapSelectedCi] : null;
    if (gridEl) gridEl.classList.toggle('has-selection', heatmapSelectedCi >= 0);

    for (let ci = 0; ci < 81; ci++) {
      const it = items[ci];
      const met = getHeatmapMetric(it, heatmapMode, maxTourney, maxFactors);
      const lvl = normToHeatLevel(met.norm);
      const el = heatmapCellEls[ci];
      let cls = `hm-cell hm-lvl-${lvl}`;
      if (ci === heatmapSelectedCi) cls += ' is-selected';
      else if (peers && peers.has(ci)) cls += ' is-line-hl';
      el.className = cls;
      el.title = `Angka ${it.val} ${fmtCoord(it.r, it.c)} · ${met.full}`;
      const rk = rankMap[ci] > 0 ? `<span class="hm-rank">#${rankMap[ci]}</span>` : '';
      el.innerHTML = `${rk}<span class="hm-val">${it.val}</span><span class="hm-sub">${met.sub}</span>`;
    }

    const headEl = document.getElementById('hm-top-heading');
    if (headEl) {
      headEl.textContent = heatmapMode === 'density'
        ? '10 Kotak Jalur 4 Terpadat'
        : (heatmapMode === 'factors'
            ? '10 Kotak Faktor Terbanyak (1-9)'
            : (heatmapMode === 'tourney' ? '10 Kotak Paling Sering Dipakai' : '10 Kotak Prioritas Tertinggi'));
    }

    const listEl = document.getElementById('heatmap-top-list');
    if (listEl) {
      listEl.innerHTML = sorted.slice(0, 10).map((it, idx) => {
        const met = getHeatmapMetric(it, heatmapMode, maxTourney, maxFactors);
        const lvl = normToHeatLevel(met.norm);
        const act = it.ci === heatmapSelectedCi ? 'active' : '';
        return `<div class="move-row ${act}" onclick="selectHeatmapCell(${it.ci})"><span><span class="hm-swatch hm-lvl-${lvl}"></span><strong class="mono">#${idx + 1}</strong> ${it.val} <span style="color:var(--ink-muted);">${fmtCoord(it.r, it.c)}</span></span><span class="mono" style="color:var(--ink-secondary);">${met.full}</span></div>`;
      }).join('');
    }

    const sel = heatmapSelectedCi >= 0 ? items[heatmapSelectedCi] : sorted[0];
    if (sel) {
      const tier = sel.priority >= 84 ? 'Wajib Rebut' : (sel.priority >= 66 ? 'Kuat' : (sel.priority >= 44 ? 'Standar' : 'Pinggir'));
      const tierCls = sel.priority >= 84 ? 'q-pill-blunder' : (sel.priority >= 66 ? 'q-pill-inaccuracy' : 'q-pill-good');
      const tierEl = document.getElementById('hm-sel-tier');
      if (tierEl) { tierEl.textContent = tier; tierEl.className = `badge-pill ${tierCls}`; }
      const titleEl = document.getElementById('hm-sel-title');
      if (titleEl) titleEl.textContent = `Angka ${sel.val} · ${fmtCoord(sel.r, sel.c)}`;
      const sEl = document.getElementById('hm-sel-score'); if (sEl) sEl.textContent = `${sel.priority} / 100`;
      const lEl = document.getElementById('hm-sel-lines'); if (lEl) lEl.textContent = `${sel.density} garis`;
      const fEl = document.getElementById('hm-sel-factors'); if (fEl) fEl.textContent = `${sel.pairLabel} (${sel.factorCount})`;
      const tEl = document.getElementById('hm-sel-tourney'); if (tEl) tEl.textContent = `${sel.tourneyCount}× (${sel.dupCount} duplikat)`;
      const tipEl = document.getElementById('hm-sel-tip');
      if (tipEl) {
        if (sel.density >= 16 && sel.pairCount >= 2) {
          tipEl.textContent = 'Kotak pusat terbaik: dilewati 16 garis sekaligus dan punya 2 pasang faktor pembentuk, jadi sangat mudah dipakai membangun persimpangan +, T, atau V.';
        } else if (sel.density >= 16) {
          tipEl.textContent = 'Titik pusat dengan 16 jalur 4-beruntun. Meski hanya punya 1 pasang faktor, menguasainya langsung memutus banyak rencana lawan.';
        } else if (sel.density >= 10) {
          tipEl.textContent = 'Area penyangga yang solid di sekitar tengah. Cocok untuk memperpanjang deret tiga atau mengunci faktor lawan.';
        } else if (sel.density <= 4) {
          tipEl.textContent = 'Kotak sudut/tepi dengan sedikit jalur. Hanya ambil jika memaksa blok atau menyelesaikan deret empat.';
        } else {
          tipEl.textContent = 'Kotak tepi menengah. Lebih berguna saat babak akhir untuk mengejar deret tiga tambahan daripada di pembukaan.';
        }
      }
    }
  }

  // ── Perbaiki Kesalahanku (Auto-Retry Puzzles dari Riwayat Laga) ───────────
  function openMistakesForCurrentMatch() {
    if (!currentReviewMatch) return;
    mistakesFilterMatchId = currentReviewMatch.id;
    closeGameReview();
    openPuzzlesModal('mistakes');
  }

  function initMistakeBoardDOM() {
    const gridEl = document.getElementById('mistake-grid-container');
    if (gridEl && mistakeCellEls.length === 0) {
      const frag = document.createDocumentFragment();
      for (let r = 0; r < 9; r++) {
        for (let c = 0; c < 9; c++) {
          const d = document.createElement('div');
          d.className = 'review-cell';
          d.textContent = BOARD_DATA[r][c];
          d.onclick = () => onMistakeCellClicked(r, c);
          frag.appendChild(d);
          mistakeCellEls.push(d);
        }
      }
      gridEl.appendChild(frag);
    }
    const trackEl = document.getElementById('mistake-factor-track');
    if (trackEl && mistakeFactorBtns.length === 0) {
      const frag = document.createDocumentFragment();
      for (let f = 1; f <= 9; f++) {
        const d = document.createElement('div');
        d.className = 'review-factor-btn';
        d.innerHTML = `<span>${f}</span><div class="pawn-slot" style="height:10px;"></div>`;
        frag.appendChild(d);
        mistakeFactorBtns.push(d);
      }
      trackEl.appendChild(frag);
    }
  }

  function extractMistakesFromMatches(matches, onlyHumanSide = true) {
    const out = [];
    for (const match of matches) {
      if (!match || !Array.isArray(match.moves)) continue;
      const title = match.customTitle || `${match.p1Title || 'Merah'} vs ${match.p2Title || 'Kuning'}`;
      for (let i = 1; i < match.moves.length; i++) {
        const m = match.moves[i];
        const prev = match.moves[i - 1];
        if (!m || !prev || m.isSkippedTurn || !m.bestMove || m.bestMove.isStandingExploit || m.r === null) continue;
        if (m.classification !== 'blunder' && m.classification !== 'inaccuracy') continue;
        if (onlyHumanSide && match.gameMode === 'ai') {
          const humanSide = match.aiStartedAsRed ? YELLOW : RED;
          if (m.player !== humanSide) continue;
        }
        out.push({
          matchId: match.id,
          matchTitle: title,
          turn: m.turn || (i + 1),
          player: m.player,
          gridBefore: prev.gridAfter,
          rf: prev.redFactor,
          yf: prev.yellowFactor,
          played: { factor: m.player === RED ? m.redFactor : m.yellowFactor, r: m.r, c: m.c, val: m.val },
          best: m.bestMove,
          bestIntent: m.bestIntent || '',
          commentary: m.commentary || '',
          cls: m.classification,
          label: m.label || 'Blunder'
        });
        if (out.length >= 24) return out;
      }
    }
    return out;
  }

  function loadMistakesList(matchId = null) {
    mistakesFilterMatchId = matchId;
    let source = getStoredMatches();
    let onlyHuman = true;
    if (matchId) {
      const found = source.find(x => x.id === matchId) || getOlympiadMatches().find(x => x.id === matchId);
      source = found ? [found] : [];
      onlyHuman = false;
    }
    mistakesPool = extractMistakesFromMatches(source, onlyHuman);
    if (mistakesPool.length === 0 && !matchId) {
      mistakesPool = extractMistakesFromMatches(getStoredMatches(), false);
    }
    const emptyEl = document.getElementById('mistakes-empty-state');
    const wsEl = document.getElementById('mistakes-workspace');
    const allBtn = document.getElementById('btn-mistakes-show-all');
    if (allBtn) allBtn.classList.toggle('hidden', !matchId);
    if (mistakesPool.length === 0) {
      if (emptyEl) emptyEl.classList.remove('hidden');
      if (wsEl) wsEl.classList.add('hidden');
      return;
    }
    if (emptyEl) emptyEl.classList.add('hidden');
    if (wsEl) wsEl.classList.remove('hidden');
    const listEl = document.getElementById('mistakes-list');
    if (listEl) {
      listEl.innerHTML = mistakesPool.map((item, idx) =>
        `<div class="move-row ${idx === 0 ? 'active' : ''}" onclick="loadMistake(${idx})"><span><span class="q-dot q-${item.cls}"></span><strong>G${item.turn}</strong> · ${escapeHtml(item.matchTitle)}</span><span class="mono" style="color:var(--ink-muted);">${item.player === RED ? 'M' : 'K'} ${item.played.val}</span></div>`
      ).join('');
    }
    loadMistake(0);
  }

  function renderMistakeBoard(reveal = false, wrongCoord = null) {
    const item = mistakesPool[currentMistakeIdx];
    if (!item || mistakeCellEls.length === 0) return;
    const curFac = item.player === RED ? item.rf : item.yf;
    const oppFac = item.player === RED ? item.yf : item.rf;
    for (let i = 0; i < 81; i++) {
      const r = (i / 9) | 0, c = i % 9;
      const p = item.gridBefore[r][c];
      let cls = 'review-cell';
      if (p === RED) cls += ' is-red';
      else if (p === YELLOW) cls += ' is-yellow';
      const df = p === EMPTY ? getDirectFactorForCell(r, c, item.gridBefore, curFac, oppFac) : null;
      if (df !== null) cls += ' is-reachable';
      if (wrongCoord && wrongCoord.r === r && wrongCoord.c === c) cls += ' is-wrong-attempt';
      if (reveal && p === EMPTY && item.best.r === r && item.best.c === c) cls += ' is-recommended';
      mistakeCellEls[i].className = cls;
    }
    for (let i = 0; i < 9; i++) {
      const f = i + 1;
      const btn = mistakeFactorBtns[i];
      btn.classList.toggle('is-next-anchor', f === oppFac);
      const slot = btn.querySelector('.pawn-slot');
      slot.innerHTML = '';
      if (item.rf === f) slot.innerHTML += '<span class="pawn-token red" style="width:9px;height:9px;"></span>';
      if (item.yf === f) slot.innerHTML += '<span class="pawn-token yellow" style="width:9px;height:9px;"></span>';
    }
    const sideTxt = item.player === RED ? 'MERAH' : 'KUNING';
    document.getElementById('mistake-turn-role').textContent = `GILIRAN ${sideTxt} · KUNCI ${oppFac}`;
    document.getElementById('mistake-factors-status').textContent = `M:${item.rf} × K:${item.yf}`;
  }

  function loadMistake(idx) {
    if (mistakesPool.length === 0) return;
    currentMistakeIdx = (idx + mistakesPool.length) % mistakesPool.length;
    mistakeSolvedThis = false;
    const item = mistakesPool[currentMistakeIdx];
    const badge = document.getElementById('mistake-badge');
    badge.className = `badge-pill q-pill-${item.cls}`;
    badge.textContent = item.label;
    document.getElementById('mistake-counter').textContent = `${currentMistakeIdx + 1} / ${mistakesPool.length}`;
    document.getElementById('mistake-title').textContent = `${item.matchTitle} (Giliran ${item.turn})`;
    document.getElementById('mistake-prompt').textContent = `Di laga asli kamu main faktor ${item.played.factor} ke ${item.played.val} ${fmtCoord(item.played.r, item.played.c)}. Cari langkah yang lebih baik!`;
    const fb = document.getElementById('mistake-feedback');
    fb.className = 'hidden';
    fb.textContent = '';
    document.querySelectorAll('#mistakes-list .move-row').forEach((row, i) => row.classList.toggle('active', i === currentMistakeIdx));
    renderMistakeBoard(false);
  }

  function onMistakeCellClicked(r, c) {
    const item = mistakesPool[currentMistakeIdx];
    if (!item || mistakeSolvedThis) return;
    const curFac = item.player === RED ? item.rf : item.yf;
    const oppFac = item.player === RED ? item.yf : item.rf;
    const f = getDirectFactorForCell(r, c, item.gridBefore, curFac, oppFac);
    if (f === null) return;
    const fb = document.getElementById('mistake-feedback');
    if (r === item.best.r && c === item.best.c && f === item.best.factor) {
      mistakeSolvedThis = true;
      playBeep(880, 0.14, 'triangle');
      fb.className = 'fb-ok';
      fb.textContent = `Benar! Faktor ${f}→${item.best.val} ${fmtCoord(r, c)}. ${item.bestIntent}`;
      renderMistakeBoard(true);
    } else if (r === item.played.r && c === item.played.c) {
      playBeep(220, 0.14, 'sawtooth');
      fb.className = 'fb-err';
      fb.textContent = `Itu langkah yang dulu kamu mainkan. ${item.commentary}`;
      renderMistakeBoard(false, { r, c });
    } else {
      playBeep(220, 0.12, 'sawtooth');
      fb.className = 'fb-err';
      fb.textContent = `Belum tepat. Coba cari langkah yang lebih kuat daripada ${f}×${oppFac}=${BOARD_DATA[r][c]}.`;
      renderMistakeBoard(false, { r, c });
    }
  }

  function revealMistakeSolution() {
    const item = mistakesPool[currentMistakeIdx];
    if (!item) return;
    mistakeSolvedThis = true;
    const oppFac = item.player === RED ? item.yf : item.rf;
    const fb = document.getElementById('mistake-feedback');
    fb.className = 'fb-ok';
    fb.textContent = `Saran Apex: faktor ${item.best.factor}×${oppFac}=${item.best.val} di ${fmtCoord(item.best.r, item.best.c)}. ${item.bestIntent}`;
    renderMistakeBoard(true);
  }

  function stepMistake(delta) { loadMistake(currentMistakeIdx + delta); }

  // ── Drill Kilat 7 Detik ───────────────────────────────────────────────────
  function loadDrillBestMap() {
    try {
      const raw = localStorage.getItem(DRILL_BEST_STORAGE_KEY);
      const obj = raw ? JSON.parse(raw) : {};
      return (obj && typeof obj === 'object') ? obj : {};
    } catch (e) { return {}; }
  }

  function saveDrillBest(mode, score) {
    const map = loadDrillBestMap();
    if ((map[mode] || 0) < score) {
      map[mode] = score;
      try { localStorage.setItem(DRILL_BEST_STORAGE_KEY, JSON.stringify(map)); } catch (e) { /* noop */ }
    }
  }

  function initDrillDOM() {
    const gridEl = document.getElementById('drill-grid-container');
    if (gridEl && drillCellEls.length === 0) {
      const frag = document.createDocumentFragment();
      for (let r = 0; r < 9; r++) {
        for (let c = 0; c < 9; c++) {
          const div = document.createElement('div');
          div.className = 'review-cell';
          div.dataset.row = r; div.dataset.col = c;
          div.textContent = BOARD_DATA[r][c];
          div.onclick = () => onDrillCellClicked(r, c);
          frag.appendChild(div);
          drillCellEls.push(div);
        }
      }
      gridEl.appendChild(frag);
    }
    const track = document.getElementById('drill-factor-track');
    if (track && drillFactorBtns.length === 0) {
      const frag = document.createDocumentFragment();
      for (let f = 1; f <= 9; f++) {
        const div = document.createElement('div');
        div.className = 'review-factor-btn';
        div.dataset.factor = f;
        div.innerHTML = `<span>${f}</span><div class="pawn-slot" style="height:10px;"></div>`;
        div.onclick = () => onDrillFactorClicked(f);
        frag.appendChild(div);
        drillFactorBtns.push(div);
      }
      track.appendChild(frag);
    }
  }

  function setDrillMode(mode) {
    stopDrillSession();
    drillMode = mode;
    document.getElementById('btn-drill-find').classList.toggle('active', mode === 'find');
    document.getElementById('btn-drill-disconnect').classList.toggle('active', mode === 'disconnect');
    const desc = document.getElementById('drill-mode-desc');
    if (desc) {
      desc.textContent = mode === 'find'
        ? 'Hafalkan posisi angka di papan 9×9. Kamu diberi faktor lawan dan hasil kali target lalu klik kotaknya dalam 7 detik.'
        : 'Merah mengancam menang lewat satu atau dua celah. Geser pion Kuning ke faktor AMAN yang memutus perkalian lawan dalam 7 detik.';
    }
    document.getElementById('drill-prompt-text').textContent = 'Tekan Mulai untuk latihan refleks 7 detik.';
    document.getElementById('drill-sub-text').textContent = mode === 'find'
      ? 'Klik kotak hasil kali secepat mungkin di papan 9×9.'
      : 'Klik angka faktor aman di jalur 1 sampai 9 di bawah papan.';
    clearDrillBoardVisuals();
    updateDrillStatsUI();
  }

  function clearDrillBoardVisuals() {
    for (let i = 0; i < drillCellEls.length; i++) drillCellEls[i].className = 'review-cell';
    for (let i = 0; i < drillFactorBtns.length; i++) {
      drillFactorBtns[i].className = 'review-factor-btn';
      drillFactorBtns[i].querySelector('.pawn-slot').innerHTML = '';
    }
    const fb = document.getElementById('drill-feedback-box');
    if (fb) fb.classList.add('hidden');
  }

  function updateDrillStatsUI() {
    const best = loadDrillBestMap()[drillMode] || 0;
    const scoreEl = document.getElementById('drill-score');
    const streakEl = document.getElementById('drill-streak');
    const avgEl = document.getElementById('drill-avg-speed');
    const bestEl = document.getElementById('drill-best');
    if (scoreEl) scoreEl.textContent = `${drillScore} / ${drillTotalQ}`;
    if (streakEl) streakEl.textContent = String(drillStreak);
    if (bestEl) bestEl.textContent = `${best} / ${drillTotalQ}`;
    if (avgEl) {
      if (drillReactionTimes.length === 0) avgEl.textContent = '-';
      else {
        const avg = (drillReactionTimes.reduce((a, b) => a + b, 0) / drillReactionTimes.length) / 1000;
        avgEl.textContent = avg.toFixed(1).replace('.', ',') + ' dtk';
      }
    }
  }

  function toggleDrillSession() {
    if (drillActive) {
      stopDrillSession();
      document.getElementById('drill-prompt-text').textContent = 'Drill dihentikan. Tekan Mulai untuk mengulang.';
      return;
    }
    drillActive = true;
    drillQIndex = 0;
    drillScore = 0;
    drillStreak = 0;
    drillReactionTimes = [];
    document.getElementById('btn-drill-start').textContent = 'Hentikan Drill';
    updateDrillStatsUI();
    nextDrillQuestion();
  }

  function stopDrillSession() {
    drillActive = false;
    drillLocked = false;
    drillCurrentQ = null;
    clearInterval(drillTimerInterval);
    clearTimeout(drillNextTimeout);
    drillTimerInterval = null;
    drillNextTimeout = null;
    const btn = document.getElementById('btn-drill-start');
    if (btn) btn.textContent = 'Mulai Drill 10 Soal';
    const fill = document.getElementById('drill-timer-fill');
    const val = document.getElementById('drill-timer-val');
    if (fill) { fill.style.width = '100%'; fill.classList.remove('urgent'); }
    if (val) { val.textContent = '7.0d'; val.classList.remove('urgent'); }
  }

  function buildDisconnectQuestion() {
    for (let attempt = 0; attempt < 90; attempt++) {
      const lineIdx = Math.floor(Math.random() * ALL_4_LINES.length);
      const pts = ALL_4_LINES[lineIdx];
      const gapPos = Math.floor(Math.random() * 4);
      const gap = pts[gapPos];
      const gapVal = BOARD_DATA[gap.r][gap.c];

      const g = createEmptyGrid();
      for (let s = 0; s < 4; s++) {
        if (s !== gapPos) g[pts[s].r][pts[s].c] = RED;
      }

      // Optionally add a second threat line half the time for harder prime-disconnect practice
      const gaps = [{ r: gap.r, c: gap.c, val: gapVal, line: pts }];
      if (Math.random() < 0.45) {
        const line2Idx = Math.floor(Math.random() * ALL_4_LINES.length);
        const pts2 = ALL_4_LINES[line2Idx];
        const gapPos2 = Math.floor(Math.random() * 4);
        const gap2 = pts2[gapPos2];
        const conflict = pts2.some(pt => pt.r === gap.r && pt.c === gap.c) || g[gap2.r][gap2.c] !== EMPTY;
        if (!conflict) {
          for (let s = 0; s < 4; s++) {
            if (s !== gapPos2) g[pts2[s].r][pts2[s].c] = RED;
          }
          gaps.push({ r: gap2.r, c: gap2.c, val: BOARD_DATA[gap2.r][gap2.c], line: pts2 });
        }
      }

      const rf = 1 + Math.floor(Math.random() * 9);
      const yf = 1 + Math.floor(Math.random() * 9);
      const safeFactors = [];
      const dangerFactors = [];
      const b = new EngineBoard();
      b.loadFromMatrix(g);

      for (let f = 1; f <= 9; f++) {
        if (f === yf) continue;
        const prod = rf * f;
        const emptyCells = getEmptyCellsForProduct(prod, g);
        if (emptyCells.length === 0) continue;
        // Check if EVERY cell of f allows Red to win immediately
        let hasSafeCell = false;
        for (const pt of emptyCells) {
          const ci = pt.r * 9 + pt.c;
          b.place(ci, YELLOW);
          const oppWin = b.findImmediateWin(RED, rf, f);
          b.unplace(ci, YELLOW);
          if (oppWin === 0) { hasSafeCell = true; break; }
        }
        if (hasSafeCell) safeFactors.push(f);
        else dangerFactors.push(f);
      }

      if (safeFactors.length >= 1 && safeFactors.length <= 5 && dangerFactors.length >= 2) {
        return { type: 'disconnect', grid: g, rf, yf, gaps, safeFactors, dangerFactors };
      }
    }
    return null;
  }

  function nextDrillQuestion() {
    if (!drillActive) return;
    if (drillQIndex >= drillTotalQ) {
      saveDrillBest(drillMode, drillScore);
      const avgTxt = drillReactionTimes.length
        ? ((drillReactionTimes.reduce((a, b) => a + b, 0) / drillReactionTimes.length) / 1000).toFixed(1).replace('.', ',') + ' detik'
        : '-';
      stopDrillSession();
      updateDrillStatsUI();
      document.getElementById('drill-prompt-text').textContent = `Selesai! Skor ${drillScore} / ${drillTotalQ} (rata-rata ${avgTxt}).`;
      document.getElementById('drill-sub-text').textContent = 'Tekan Mulai untuk ronde baru atau ganti jenis drill.';
      playBeep(880, 0.14, 'triangle');
      return;
    }

    drillQIndex++;
    drillLocked = false;
    clearDrillBoardVisuals();

    if (drillMode === 'find') {
      const oppF = 2 + Math.floor(Math.random() * 8);
      let myF = 1 + Math.floor(Math.random() * 9);
      if (myF === oppF) myF = (myF % 9) + 1;
      const prod = oppF * myF;
      drillCurrentQ = { type: 'find', oppF, myF, prod };

      document.getElementById('drill-prompt-text').textContent =
        `Soal ${drillQIndex}/${drillTotalQ}: Cari kotak angka ${prod} (${myF} × ${oppF})`;
      document.getElementById('drill-sub-text').textContent =
        `Pion lawan di ${oppF}, kamu geser ke ${myF}. Klik salah satu kotak ${prod} di papan!`;
      document.getElementById('drill-factor-label').textContent = `LAWAN DI ${oppF} · TARGET ${myF} × ${oppF} = ${prod}`;
      document.getElementById('drill-factors-status').textContent = `Merah: ${myF} × Kuning: ${oppF}`;

      for (let i = 0; i < drillFactorBtns.length; i++) {
        const f = i + 1;
        const slot = drillFactorBtns[i].querySelector('.pawn-slot');
        if (f === myF) slot.innerHTML += '<span class="pawn-token red" style="width:9px;height:9px;"></span>';
        if (f === oppF) slot.innerHTML += '<span class="pawn-token yellow" style="width:9px;height:9px;"></span>';
      }
    } else {
      const q = buildDisconnectQuestion();
      if (!q) { stopDrillSession(); return; }
      drillCurrentQ = q;
      const gapNums = q.gaps.map(gp => `${gp.val} (${fmtCoord(gp.r, gp.c)})`).join(' & ');
      document.getElementById('drill-prompt-text').textContent =
        `Soal ${drillQIndex}/${drillTotalQ}: Putus ancaman Merah di ${gapNums}`;
      document.getElementById('drill-sub-text').textContent =
        `Pion Kuning di ${q.yf} (Merah terkunci di ${q.rf}). Klik faktor AMAN di jalur 1 sampai 9!`;
      document.getElementById('drill-factor-label').textContent = `GESER PION KUNING KE FAKTOR AMAN`;
      document.getElementById('drill-factors-status').textContent = `Merah: ${q.rf} (diam) · Kuning: ${q.yf}`;

      const gapSet = new Set(q.gaps.map(gp => `${gp.r},${gp.c}`));
      for (let i = 0; i < 81; i++) {
        const r = (i / 9) | 0, c = i % 9;
        let cls = 'review-cell';
        if (q.grid[r][c] === RED) cls += ' is-red is-threat-red';
        else if (gapSet.has(`${r},${c}`)) cls += ' is-threat-gap';
        drillCellEls[i].className = cls;
      }
      for (let i = 0; i < drillFactorBtns.length; i++) {
        const f = i + 1;
        const slot = drillFactorBtns[i].querySelector('.pawn-slot');
        if (f === q.rf) slot.innerHTML += '<span class="pawn-token red" style="width:9px;height:9px;"></span>';
        if (f === q.yf) slot.innerHTML += '<span class="pawn-token yellow" style="width:9px;height:9px;"></span>';
        drillFactorBtns[i].className = 'review-factor-btn' + (f === q.yf ? ' is-locked-pawn' : '');
      }
    }

    drillQuestionStart = Date.now();
    drillDeadline = drillQuestionStart + 7000;
    clearInterval(drillTimerInterval);
    drillTimerInterval = setInterval(() => {
      if (!drillActive || drillLocked) return;
      const rem = Math.max(0, drillDeadline - Date.now());
      const pct = (rem / 7000) * 100;
      const fill = document.getElementById('drill-timer-fill');
      const val = document.getElementById('drill-timer-val');
      fill.style.width = `${pct}%`;
      val.textContent = (rem / 1000).toFixed(1) + 'd';
      const urgent = rem <= 2500;
      fill.classList.toggle('urgent', urgent);
      val.classList.toggle('urgent', urgent);
      if (rem <= 0) handleDrillTimeout();
    }, 80);
  }

  function finishDrillAnswer(isCorrect, fbText) {
    drillLocked = true;
    clearInterval(drillTimerInterval);
    const elapsed = Date.now() - drillQuestionStart;
    if (isCorrect) {
      drillScore++;
      drillStreak++;
      drillReactionTimes.push(elapsed);
      playBeep(860, 0.1, 'triangle');
    } else {
      drillStreak = 0;
      playBeep(210, 0.16, 'sawtooth');
    }
    updateDrillStatsUI();
    const fb = document.getElementById('drill-feedback-box');
    fb.className = `puzzle-feedback ${isCorrect ? 'ok' : 'bad'}`;
    fb.textContent = fbText;
    fb.classList.remove('hidden');

    drillNextTimeout = setTimeout(() => {
      if (drillActive) nextDrillQuestion();
    }, isCorrect ? 850 : 1450);
  }

  function handleDrillTimeout() {
    if (!drillCurrentQ || drillLocked) return;
    if (drillCurrentQ.type === 'find') {
      for (let i = 0; i < 81; i++) {
        if (BOARD_DATA[(i / 9) | 0][i % 9] === drillCurrentQ.prod) {
          drillCellEls[i].classList.add('is-drill-ok');
        }
      }
      finishDrillAnswer(false, `Waktu 7 detik habis! Lokasi angka ${drillCurrentQ.prod} ditandai hijau di papan.`);
    } else {
      drillCurrentQ.safeFactors.forEach(f => drillFactorBtns[f - 1].classList.add('is-drill-safe'));
      finishDrillAnswer(false, `Waktu habis! Faktor aman pada posisi ini: ${drillCurrentQ.safeFactors.join(', ')}.`);
    }
  }

  function onDrillCellClicked(r, c) {
    if (!drillActive || drillLocked || !drillCurrentQ || drillCurrentQ.type !== 'find') return;
    const val = BOARD_DATA[r][c];
    const idx = r * 9 + c;
    if (val === drillCurrentQ.prod) {
      drillCellEls[idx].classList.add('is-drill-ok');
      const sec = ((Date.now() - drillQuestionStart) / 1000).toFixed(1).replace('.', ',');
      finishDrillAnswer(true, `Tepat! Kotak ${fmtCoord(r, c)} bernilai ${val} (${sec} detik).`);
    } else {
      drillCellEls[idx].classList.add('is-drill-bad');
      for (let i = 0; i < 81; i++) {
        if (BOARD_DATA[(i / 9) | 0][i % 9] === drillCurrentQ.prod) {
          drillCellEls[i].classList.add('is-drill-ok');
        }
      }
      finishDrillAnswer(false, `Salah: kotak ${fmtCoord(r, c)} bernilai ${val}, bukan ${drillCurrentQ.prod}. Lokasi benar ditandai hijau.`);
    }
  }

  function onDrillFactorClicked(f) {
    if (!drillActive || drillLocked || !drillCurrentQ || drillCurrentQ.type !== 'disconnect') return;
    if (f === drillCurrentQ.yf) {
      showToast('Pion Kuning harus pindah ke angka lain.');
      return;
    }
    const isSafe = drillCurrentQ.safeFactors.includes(f);
    drillCurrentQ.safeFactors.forEach(sf => drillFactorBtns[sf - 1].classList.add('is-drill-safe'));
    if (!isSafe) drillFactorBtns[f - 1].classList.add('is-drill-danger');

    const sec = ((Date.now() - drillQuestionStart) / 1000).toFixed(1).replace('.', ',');
    if (isSafe) {
      finishDrillAnswer(true, `Aman (${sec} detik)! Faktor ${f} mencegah Merah menang langsung. Semua faktor aman: ${drillCurrentQ.safeFactors.join(', ')}.`);
    } else {
      finishDrillAnswer(false, `Bahaya! Faktor ${f} membiarkan Merah menang pada giliran berikutnya. Faktor aman: ${drillCurrentQ.safeFactors.join(', ')}.`);
    }
  }

  // ── Sparring Skenario (Pemain 2 Kuning & Endgame Giliran 15-20) ───────────
  function renderScenariosTab() {
    const scen = window.LRPScenarios;
    if (!scen) return;
    const yelBox = document.getElementById('scenario-yellow-grid');
    if (yelBox && yelBox.children.length === 0) {
      yelBox.innerHTML = scen.yellowDefenseOpenings.map(op => `
        <button class="scenario-card" onclick="startYellowDefenseScenario('${op.id}')">
          <div class="scenario-card-top">
            <span class="scenario-card-title mono">${escapeHtml(op.label)}</span>
            <span class="player-tag">Kuning G2</span>
          </div>
          <div class="scenario-card-desc">${escapeHtml(op.desc)}</div>
        </button>
      `).join('');
    }
    const egBox = document.getElementById('scenario-endgame-grid');
    if (egBox && egBox.children.length === 0) {
      egBox.innerHTML = scen.endgames.map(eg => `
        <button class="scenario-card" onclick="startEndgameScenario('${eg.id}')">
          <div class="scenario-card-top">
            <span class="scenario-card-title">${escapeHtml(eg.title)}</span>
            <span class="player-tag">${eg.humanColor === 'red' ? 'Merah' : 'Kuning'} · G${eg.turnCount}</span>
          </div>
          <div class="scenario-card-desc">${escapeHtml(eg.desc)}</div>
        </button>
      `).join('');
    }
  }

  function applyScenarioCoachPreference() {
    const cb = document.getElementById('scenario-coach-check');
    if (cb) setCoachMode(cb.checked);
  }

  function startYellowDefenseScenario(id) {
    const list = (window.LRPScenarios && window.LRPScenarios.yellowDefenseOpenings) || [];
    const op = list.find(x => x.id === id);
    if (!op) return;
    applyScenarioCoachPreference();
    launchCustomYellowOpening(op.f1, op.f2, op.r, op.c, op.label);
  }

  function startRandomYellowDefenseScenario() {
    const list = (window.LRPScenarios && window.LRPScenarios.yellowDefenseOpenings) || [];
    if (list.length === 0) return;
    const op = list[Math.floor(Math.random() * list.length)];
    applyScenarioCoachPreference();
    launchCustomYellowOpening(op.f1, op.f2, op.r, op.c, op.label);
  }

  function launchCustomYellowOpening(f1, f2, r, c, label) {
    closePuzzlesModal();
    closeOpeningBookModal();

    gameMode = 'ai';
    document.getElementById('btn-mode-ai').classList.add('active');
    document.getElementById('btn-mode-pvp').classList.remove('active');

    restartGame();
    ensureGameWorker();
    isGameStarted = true;
    hideStartOverlay();
    aiStartedAsRed = true;
    updatePlayerLabels();

    redFactor = f1;
    yellowFactor = f2;
    grid[r][c] = RED;
    redMarksLeft = 15;
    lastMoveCoord = { r, c };
    pendingFirstTurnStage = 'place_mark';
    logMove(RED, r, c, f1 * f2);

    turnCount = 2;
    currentPlayer = YELLOW;
    targetProduct = null;
    pawnMovedThisTurn = false;
    updateUI();
    showToast(`Sparring Kuning melawan ${label}. Giliranmu membalas!`);
    startTurnClock();
  }

  function startEndgameScenario(id) {
    const list = (window.LRPScenarios && window.LRPScenarios.endgames) || [];
    const eg = list.find(x => x.id === id);
    if (!eg) return;
    applyScenarioCoachPreference();
    closePuzzlesModal();

    gameMode = 'ai';
    document.getElementById('btn-mode-ai').classList.add('active');
    document.getElementById('btn-mode-pvp').classList.remove('active');

    restartGame();
    ensureGameWorker();
    isGameStarted = true;
    hideStartOverlay();
    aiStartedAsRed = (eg.humanColor === 'yellow');
    updatePlayerLabels();

    eg.red.forEach(([r, c]) => { grid[r][c] = RED; });
    eg.yel.forEach(([r, c]) => { grid[r][c] = YELLOW; });
    redFactor = eg.redFactor;
    yellowFactor = eg.yellowFactor;
    redMarksLeft = 16 - eg.red.length;
    yellowMarksLeft = 16 - eg.yel.length;
    turnCount = eg.turnCount;
    currentPlayer = eg.humanColor === 'red' ? RED : YELLOW;
    pendingFirstTurnStage = 'place_mark';
    targetProduct = null;
    pawnMovedThisTurn = false;

    const logEl = document.getElementById('move-log');
    if (logEl) logEl.innerHTML = '';
    logEvent(`<strong>Skenario Endgame:</strong> ${escapeHtml(eg.title)} (mulai Giliran ${eg.turnCount} menuju batas Giliran 20).`);

    updateUI();
    showToast(`Endgame dimulai: ${eg.title}`);
    startTurnClock();
  }

  function loadPuzzle(idx) {
    const list = window.LRPPuzzles || [];
    if (list.length === 0) return;
    currentPuzzleIdx = ((idx % list.length) + list.length) % list.length;
    const p = list[currentPuzzleIdx];

    puzzleGrid = createEmptyGrid();
    p.red.forEach(([r, c]) => { puzzleGrid[r][c] = RED; });
    p.yel.forEach(([r, c]) => { puzzleGrid[r][c] = YELLOW; });
    puzzleRedFac = p.redFactor;
    puzzleYelFac = p.yellowFactor;
    puzzleSelectedFac = null;
    puzzleSolvedThisView = false;
    puzzleWrongCell = null;
    puzzleRefutationCell = null;

    const fb = document.getElementById('puzzle-feedback-box');
    fb.className = 'puzzle-feedback hidden';
    fb.textContent = '';

    renderPuzzleUI();
  }

  function renderPuzzleUI(revealBest = false) {
    const list = window.LRPPuzzles || [];
    const p = list[currentPuzzleIdx];
    const solved = getSolvedPuzzleIds();

    const isRedMove = p.player === RED;
    const curFac = isRedMove ? puzzleRedFac : puzzleYelFac;
    const oppFac = isRedMove ? puzzleYelFac : puzzleRedFac;
    const targetProd = puzzleSelectedFac !== null ? puzzleSelectedFac * oppFac : null;
    const { redThreatCells, yelThreatCells, gapCells } = computeThreatSets(puzzleGrid);

    document.getElementById('puzzle-progress-pill').textContent = `${solved.size} / ${list.length} Selesai`;
    document.getElementById('puzzle-header-title').textContent = p.title;
    document.getElementById('puzzle-category-badge').textContent = p.category;

    const banner = document.getElementById('puzzle-turn-banner');
    banner.className = isRedMove ? 'puzzle-turn-banner turn-red' : 'puzzle-turn-banner turn-yellow';
    document.getElementById('puzzle-turn-swatch').className = isRedMove ? 'player-swatch red' : 'player-swatch yellow';
    document.getElementById('puzzle-turn-banner-text').textContent = isRedMove
      ? `GILIRANMU: GESER PION MERAH (DARI ${puzzleRedFac})`
      : `GILIRANMU: GESER PION KUNING (DARI ${puzzleYelFac})`;

    document.getElementById('puzzle-factor-role-label').textContent = isRedMove
      ? `PION MERAH BERGERAK · KUNING TERKUNCI DI ${puzzleYelFac}`
      : `PION KUNING BERGERAK · MERAH TERKUNCI DI ${puzzleRedFac}`;

    document.getElementById('puzzle-turn-meta').textContent = `Giliran ${p.turnCount} · ${isRedMove ? 'Merah' : 'Kuning'} Jalan`;
    document.getElementById('puzzle-index-label').textContent = `${currentPuzzleIdx + 1} / ${list.length}`;
    document.getElementById('puzzle-prompt-text').textContent = p.prompt;
    document.getElementById('puzzle-factors-status').textContent = `Merah: ${puzzleRedFac} × Kuning: ${puzzleYelFac}`;
    resetPuzzleEquationPreview();

    for (let i = 0; i < puzzleCellEls.length; i++) {
      const cell = puzzleCellEls[i];
      const r = (i / 9) | 0, c = i % 9;
      const val = puzzleGrid[r][c];
      const key = `${r},${c}`;
      let cls = 'review-cell';
      if (val === RED) cls += ' is-red';
      else if (val === YELLOW) cls += ' is-yellow';
      else if (targetProd !== null && BOARD_DATA[r][c] === targetProd) cls += ' is-target';

      if (val === RED && redThreatCells.has(key)) cls += ' is-threat-red';
      else if (val === YELLOW && yelThreatCells.has(key)) cls += ' is-threat-yellow';
      else if (val === EMPTY && gapCells.has(key)) cls += ' is-threat-gap';

      const directF = (!puzzleSolvedThisView && val === EMPTY) ? getDirectFactorForCell(r, c, puzzleGrid, curFac, oppFac) : null;
      if (directF !== null && targetProd === null) {
        cls += ' is-reachable';
        cell.title = `Klik untuk geser ${isRedMove ? 'Merah' : 'Kuning'} ke faktor ${directF} (${directF}×${oppFac} = ${BOARD_DATA[r][c]})`;
      } else {
        cell.title = '';
      }

      if (puzzleWrongCell && puzzleWrongCell.r === r && puzzleWrongCell.c === c && val === EMPTY) cls += ' is-wrong-attempt';
      if (puzzleRefutationCell && puzzleRefutationCell.r === r && puzzleRefutationCell.c === c && val === EMPTY) cls += ' is-refutation';
      if (revealBest && r === p.solution.r && c === p.solution.c && val === EMPTY) cls += ' is-recommended';
      cell.className = cls;
    }

    for (let i = 0; i < puzzleFactorBtns.length; i++) {
      const btn = puzzleFactorBtns[i];
      const f = i + 1;
      const isOrigin = (f === curFac);
      const isAnchor = (f === oppFac);
      btn.classList.toggle('selected', puzzleSelectedFac === f);
      btn.classList.toggle('is-moving-origin', isOrigin && !isAnchor);
      btn.classList.toggle('is-locked-anchor', isAnchor);

      const slot = btn.querySelector('.pawn-slot');
      slot.innerHTML = '';
      if (puzzleRedFac === f) slot.innerHTML += '<span class="pawn-token red" style="width:9px;height:9px;" title="Pion Merah"></span>';
      if (puzzleYelFac === f) slot.innerHTML += '<span class="pawn-token yellow" style="width:9px;height:9px;" title="Pion Kuning"></span>';

      const tag = btn.querySelector('.factor-micro-tag');
      if (tag) {
        if (isOrigin && isAnchor) tag.textContent = 'KUNCI/GRK';
        else if (isAnchor) tag.textContent = 'KUNCI';
        else if (isOrigin) tag.textContent = 'ASAL';
        else tag.textContent = '';
      }
    }

    document.getElementById('puzzle-list-container').innerHTML = list.map((item, i) => `
      <button class="puzzle-item ${i === currentPuzzleIdx ? 'active' : ''}" onclick="loadPuzzle(${i})">
        <div style="display:flex; align-items:center; gap:8px; min-width:0;">
          <span class="puzzle-solved-dot ${solved.has(item.id) ? 'done' : ''}"></span>
          <span style="font-size:12px; font-weight:600; color:var(--ink);">${i + 1}. ${escapeHtml(item.title)}</span>
        </div>
        <span class="player-tag">${escapeHtml(item.category)}</span>
      </button>
    `).join('');
  }

  function onPuzzleFactorClicked(f) {
    if (puzzleSolvedThisView) return;
    const p = window.LRPPuzzles[currentPuzzleIdx];
    const curFac = p.player === RED ? puzzleRedFac : puzzleYelFac;
    const oppFac = p.player === RED ? puzzleYelFac : puzzleRedFac;
    if (f === curFac) {
      showToast(`Pion ${p.player === RED ? 'Merah' : 'Kuning'} milikmu sedang di ${curFac}. Geser ke angka lain.`);
      return;
    }
    if (getEmptyCellsForProduct(f * oppFac, puzzleGrid).length === 0) {
      showToast(`Semua kotak hasil ${f}×${oppFac} = ${f * oppFac} sudah terisi.`);
      return;
    }
    puzzleSelectedFac = f;
    puzzleWrongCell = null;
    puzzleRefutationCell = null;
    renderPuzzleUI(false);
  }

  // Penjelasan balasan mesin mendalam dalam Bahasa Indonesia natural (anti-slop)
  function buildDeepPuzzleRefutation(p, factorUsed, r, c) {
    configureMemory(IS_LOW_END);
    const opp = p.player === RED ? YELLOW : RED;
    const myName = p.player === RED ? 'Merah' : 'Kuning';
    const oppName = opp === RED ? 'Merah' : 'Kuning';
    const oppFac = p.player === RED ? puzzleYelFac : puzzleRedFac;
    const prod = BOARD_DATA[r][c];

    const simGrid = cloneGrid(puzzleGrid);
    simGrid[r][c] = p.player;

    if (p.turnCount === 20 && p.player === YELLOW) {
      const my3 = countRuns(simGrid, YELLOW, 3);
      const opp3 = countRuns(simGrid, RED, 3);
      if (my3 < opp3) {
        return {
          refutationCell: null,
          html: `<strong>Kalah hitungan Giliran 20 (${my3} lawan ${opp3}).</strong> Menggeser Kuning ke faktor <strong>${factorUsed}</strong> di <strong>${fmtCoord(r, c)} (${prod})</strong> hanya menghasilkan ${my3} deret tiga melawan ${opp3} milik Merah. Kamu butuh satu kotak persimpangan yang mencetak dua deret tiga sekaligus.`
        };
      }
      if (my3 === opp3) {
        const oppRes = findBestMove({
          grid: simGrid, player: RED, curFac: oppFac, oppFac: factorUsed,
          turnCount: 21, redMarksLeft: p.redMarksLeft, yellowMarksLeft: p.yellowMarksLeft - 1,
          isOvertime: true, timeLimitMs: 110, maxDepth: 6, useBook: false
        });
        const refTxt = oppRes && oppRes.cell
          ? ` Di babak penentuan, Merah langsung membalas lewat faktor <strong>${oppRes.factor}</strong> ke <strong>${fmtCoord(oppRes.r, oppRes.c)} (${oppRes.product})</strong>.`
          : '';
        return {
          refutationCell: oppRes && oppRes.cell ? { r: oppRes.r, c: oppRes.c } : null,
          html: `<strong>Hanya seri di Giliran 20 (${my3} sama).</strong> Memilih faktor <strong>${factorUsed}</strong> di <strong>${fmtCoord(r, c)} (${prod})</strong> baru menambah satu deret tiga sehingga laga masuk babak penentuan.${refTxt} Cari satu kotak yang langsung memberi dua deret tiga.`
        };
      }
    }

    const oppRes = findBestMove({
      grid: simGrid,
      player: opp,
      curFac: oppFac,
      oppFac: factorUsed,
      turnCount: p.turnCount + 1,
      redMarksLeft: p.player === RED ? p.redMarksLeft - 1 : p.redMarksLeft,
      yellowMarksLeft: p.player === YELLOW ? p.yellowMarksLeft - 1 : p.yellowMarksLeft,
      isOvertime: p.turnCount >= 20,
      timeLimitMs: IS_LOW_END ? 110 : 160,
      maxDepth: IS_LOW_END ? 6 : 7,
      useBook: false
    });

    if (!oppRes || !oppRes.cell) {
      return {
        refutationCell: null,
        html: `<strong>Belum tepat.</strong> Menggeser ${myName} ke faktor ${factorUsed} di ${fmtCoord(r, c)} (${prod}) belum memaksa kemenangan.`
      };
    }

    const refCell = { r: oppRes.r, c: oppRes.c };
    const pvStr = oppRes.pv && oppRes.pv.length > 1
      ? `<div class="pv-line">Jalur balasan: ${formatPV(oppRes.pv).replace(/^Lanjutan:\s*/, '')}</div>`
      : '';

    if (oppRes.score >= 999999 || (oppRes.depth === 1 && oppRes.score >= 900000)) {
      return {
        refutationCell: refCell,
        html: `<strong>Langsung kalah di giliran berikut.</strong> Menaruh ${myName} di faktor <strong>${factorUsed}</strong> membuat ${oppName} bisa pindah ke faktor <strong>${oppRes.factor}</strong> untuk mendapat <strong>${factorUsed}×${oppRes.factor} = ${oppRes.product}</strong> di <strong>${fmtCoord(oppRes.r, oppRes.c)}</strong> (bertanda <em>BALAS</em>). ${oppName} langsung menutup deret empat.`
      };
    }

    if (oppRes.score >= 900000) {
      return {
        refutationCell: refCell,
        html: `<strong>Masuk perangkap kalah paksa.</strong> Setelah ${myName} memilih faktor <strong>${factorUsed}</strong> di <strong>${fmtCoord(r, c)} (${prod})</strong>, ${oppName} membalas dengan faktor <strong>${oppRes.factor}</strong> di <strong>${fmtCoord(oppRes.r, oppRes.c)} (${oppRes.product})</strong> (bertanda <em>BALAS</em>) lalu memaksa menang.${pvStr}`
      };
    }

    const evalNum = (-(oppRes.score) / 500).toFixed(1);
    const body = p.category === 'Menang 1 Langkah'
      ? `Kamu melewatkan deret empat langsung. ${oppName} sempat membalas lewat faktor <strong>${oppRes.factor}</strong> ke <strong>${fmtCoord(oppRes.r, oppRes.c)} (${oppRes.product})</strong> (bertanda <em>BALAS</em>) dan selamat.`
      : `Terlalu lambat, ${oppName} lolos. Setelah faktor <strong>${factorUsed}</strong> di <strong>${fmtCoord(r, c)} (${prod})</strong>, ${oppName} bertahan memakai faktor <strong>${oppRes.factor}</strong> di <strong>${fmtCoord(oppRes.r, oppRes.c)} (${oppRes.product})</strong> (bertanda <em>BALAS</em>, evaluasi turun ke ${evalNum}) sehingga ancamanmu gagal memaksa menang.`;

    return {
      refutationCell: refCell,
      html: `<strong>Dipatahkan ${oppName}.</strong> ${body}${pvStr}`
    };
  }

  function onPuzzleCellClicked(r, c) {
    if (puzzleSolvedThisView) return;
    const p = window.LRPPuzzles[currentPuzzleIdx];
    const curFac = p.player === RED ? puzzleRedFac : puzzleYelFac;
    const oppFac = p.player === RED ? puzzleYelFac : puzzleRedFac;

    const factorUsed = getDirectFactorForCell(r, c, puzzleGrid, curFac, oppFac);
    if (factorUsed === null) {
      showToast(`Tidak terjangkau. Kalikan faktor terkunci ${oppFac} dengan angka selain ${curFac}.`);
      return;
    }

    const fb = document.getElementById('puzzle-feedback-box');
    if (factorUsed === p.solution.f && r === p.solution.r && c === p.solution.c) {
      puzzleGrid[r][c] = p.player;
      if (p.player === RED) puzzleRedFac = factorUsed; else puzzleYelFac = factorUsed;
      puzzleSelectedFac = null;
      puzzleWrongCell = null;
      puzzleRefutationCell = null;
      puzzleSolvedThisView = true;
      markPuzzleSolved(p.id);
      playBeep(880, 0.14, 'triangle');
      fb.className = 'puzzle-feedback correct';
      fb.innerHTML = `<strong>Benar.</strong> ${escapeHtml(p.explanation)}`;
      renderPuzzleUI(false);
    } else {
      playBeep(220, 0.14, 'sawtooth');
      puzzleWrongCell = { r, c };
      const ref = buildDeepPuzzleRefutation(p, factorUsed, r, c);
      puzzleRefutationCell = ref.refutationCell;
      fb.className = 'puzzle-feedback wrong';
      fb.innerHTML = ref.html;
      renderPuzzleUI(false);
    }
  }

  function showPuzzleHint() {
    const p = window.LRPPuzzles[currentPuzzleIdx];
    const fb = document.getElementById('puzzle-feedback-box');
    fb.className = 'puzzle-feedback';
    fb.innerHTML = `<strong>Petunjuk:</strong> ${escapeHtml(p.hint)}`;
  }

  function revealPuzzleSolution() {
    const p = window.LRPPuzzles[currentPuzzleIdx];
    const fb = document.getElementById('puzzle-feedback-box');
    puzzleWrongCell = null;
    puzzleRefutationCell = null;
    fb.className = 'puzzle-feedback';
    fb.innerHTML = `<strong>Jawaban:</strong> Geser ${p.player === RED ? 'Merah' : 'Kuning'} ke faktor <strong>${p.solution.f}</strong> untuk mengambil <strong>${fmtCoord(p.solution.r, p.solution.c)} (${p.solution.prod})</strong>. ${escapeHtml(p.explanation)}`;
    renderPuzzleUI(true);
  }

  function resetCurrentPuzzle() { loadPuzzle(currentPuzzleIdx); }
  function stepPuzzle(delta) { loadPuzzle(currentPuzzleIdx + delta); }

  // ── Buku Pembukaan & Cara Berpikir Apex ───────────────────────────────────
  function initBookDOM() {
    const gridEl = document.getElementById('book-grid-container');
    if (gridEl && bookCellEls.length === 0) {
      const frag = document.createDocumentFragment();
      for (let r = 0; r < 9; r++) {
        for (let c = 0; c < 9; c++) {
          const div = document.createElement('div');
          div.className = 'review-cell';
          div.style.cursor = 'default';
          div.dataset.row = r; div.dataset.col = c;
          div.textContent = BOARD_DATA[r][c];
          frag.appendChild(div);
          bookCellEls.push(div);
        }
      }
      gridEl.appendChild(frag);
    }
    const track = document.getElementById('book-factor-track');
    if (track && bookFactorBtns.length === 0) {
      const frag = document.createDocumentFragment();
      for (let f = 1; f <= 9; f++) {
        const div = document.createElement('div');
        div.className = 'review-factor-btn';
        div.style.cursor = 'default';
        div.dataset.factor = f;
        div.innerHTML = `<span>${f}</span><div class="pawn-slot" style="height:10px;"></div>`;
        frag.appendChild(div);
        bookFactorBtns.push(div);
      }
      track.appendChild(frag);
    }
    const guideBox = document.getElementById('guide-cards-container');
    if (guideBox && guideBox.children.length === 0 && window.LRPOpeningBook) {
      guideBox.innerHTML = window.LRPOpeningBook.guide.map(sec => `
        <article class="guide-card">
          <div class="guide-num">PRINSIP ${escapeHtml(sec.number)}</div>
          <h3 class="guide-title">${escapeHtml(sec.title)}</h3>
          <div class="guide-takeaway">${escapeHtml(sec.takeaway)}</div>
          <p class="guide-body">${escapeHtml(sec.body)}</p>
          <div class="guide-rule"><strong>Patokan cepat:</strong> ${escapeHtml(sec.ruleOfThumb)}</div>
        </article>
      `).join('');
    }
  }

  function openOpeningBookModal(initialTab = 'book') {
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    if (!window.LRPOpeningBook) return;
    initBookDOM();
    initCounterFinderDOM();
    const meta = window.LRPOpeningBook.meta;
    document.getElementById('book-meta-subtitle').textContent =
      `Hasil ${meta.totalMatches} laga uji tanding ${meta.engine} · ${meta.tiebreakPct}% tuntas lewat deret tiga Giliran 20`;
    setOpeningModalTab(initialTab);
    renderBookOpeningList();
    selectBookOpening(bookSelectedIdx);
    showPageView('openings');
  }

  function closeOpeningBookModal() {
    if (activePageView === 'openings') showPageView('play');
    else {
      const el = document.getElementById('opening-book-modal');
      if (el) el.classList.add('hidden');
    }
  }

  function setOpeningModalTab(tab) {
    activeOpeningTab = tab || 'book';
    const isBook = tab === 'book';
    const isCounter = tab === 'counter';
    const isGuide = tab === 'guide';
    const isCourse = tab === 'course';
    const titleEl = document.getElementById('opening-modal-title');
    if (titleEl) {
      if (isBook) titleEl.textContent = 'Buku Pembukaan';
      else if (isCounter) titleEl.textContent = 'Penangkal Kuning';
      else if (isGuide) titleEl.textContent = 'Cara Berpikir Apex';
      else titleEl.textContent = 'Akademi (20 Bab)';
    }
    document.getElementById('tab-book-openings').classList.toggle('active', isBook);
    document.getElementById('tab-book-counter').classList.toggle('active', isCounter);
    document.getElementById('tab-book-guide').classList.toggle('active', isGuide);
    const cBtn = document.getElementById('tab-book-course');
    if (cBtn) cBtn.classList.toggle('active', isCourse);
    document.getElementById('book-tab-panel').classList.toggle('hidden', !isBook);
    document.getElementById('counter-tab-panel').classList.toggle('hidden', !isCounter);
    document.getElementById('guide-tab-panel').classList.toggle('hidden', !isGuide);
    const cPanel = document.getElementById('course-tab-panel');
    if (cPanel) cPanel.classList.toggle('hidden', !isCourse);
    if (activePageView === 'openings') pushNavState('openings');
    if (isCounter) {
      initCounterFinderDOM();
      refreshCounterFinder();
    } else if (isCourse) {
      initCourseBoardDOM();
      renderCourseList();
      loadCourseLesson(currentCourseIdx);
    }
  }

  // ── Kursus Interaktif 5 Bab ───────────────────────────────────────────────
  function getDoneCourseIds() {
    try { const raw = localStorage.getItem(COURSE_STORAGE_KEY); return new Set(raw ? JSON.parse(raw) : []); }
    catch (e) { return new Set(); }
  }
  function markCourseDone(id) {
    const s = getDoneCourseIds();
    s.add(id);
    try { localStorage.setItem(COURSE_STORAGE_KEY, JSON.stringify([...s])); } catch (e) { /* noop */ }
  }
  function initCourseBoardDOM() {
    const gridEl = document.getElementById('course-grid-container');
    if (gridEl && courseCellEls.length === 0) {
      const frag = document.createDocumentFragment();
      for (let r = 0; r < 9; r++) {
        for (let c = 0; c < 9; c++) {
          const d = document.createElement('div');
          d.className = 'review-cell';
          d.textContent = BOARD_DATA[r][c];
          d.onclick = () => onCourseCellClicked(r, c);
          frag.appendChild(d);
          courseCellEls.push(d);
        }
      }
      gridEl.appendChild(frag);
    }
    const trackEl = document.getElementById('course-factor-track');
    if (trackEl && courseFactorBtns.length === 0) {
      const frag = document.createDocumentFragment();
      for (let f = 1; f <= 9; f++) {
        const d = document.createElement('div');
        d.className = 'review-factor-btn';
        d.innerHTML = `<span>${f}</span><div class="pawn-slot" style="height:10px;"></div>`;
        frag.appendChild(d);
        courseFactorBtns.push(d);
      }
      trackEl.appendChild(frag);
    }
  }
  function buildCourseGrid(lesson) {
    const g = createEmptyGrid();
    (lesson.red || []).forEach(([r, c]) => { g[r][c] = RED; });
    (lesson.yel || []).forEach(([r, c]) => { g[r][c] = YELLOW; });
    return g;
  }
  function renderCourseList() {
    const lessons = window.LRPCourseLessons || [];
    const done = getDoneCourseIds();
    const prog = document.getElementById('course-progress-text');
    if (prog) prog.textContent = `${done.size} / ${lessons.length} Selesai`;
    const listEl = document.getElementById('course-list');
    if (!listEl) return;
    listEl.innerHTML = lessons.map((ls, i) =>
      `<div class="puzzle-item ${i === currentCourseIdx ? 'active' : ''}" onclick="loadCourseLesson(${i})" style="cursor:pointer;">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
          <strong style="font-size:12px;">${ls.num}. ${escapeHtml(ls.title)}</strong>
          <span class="mono" style="font-size:11px; color:${done.has(ls.id) ? 'var(--accent)' : 'var(--ink-faint)'};">${done.has(ls.id) ? '✓' : '○'}</span>
        </div>
        <div style="font-size:10.5px; color:var(--ink-muted); margin-top:2px;">${escapeHtml(ls.tag)}</div>
      </div>`
    ).join('');
  }
  function renderCourseBoard(reveal = false, wrongCoord = null) {
    const lessons = window.LRPCourseLessons || [];
    const ls = lessons[currentCourseIdx];
    if (!ls || courseCellEls.length === 0) return;
    const g = buildCourseGrid(ls);
    const curFac = ls.player === RED ? ls.redFactor : ls.yellowFactor;
    const oppFac = ls.player === RED ? ls.yellowFactor : ls.redFactor;
    const { gapCells } = computeThreatSets(g);
    for (let i = 0; i < 81; i++) {
      const r = (i / 9) | 0, c = i % 9;
      const p = g[r][c];
      let cls = 'review-cell';
      if (p === RED) cls += ' is-red';
      else if (p === YELLOW) cls += ' is-yellow';
      else if (gapCells.has(`${r},${c}`)) cls += ' is-threat-gap';
      const df = p === EMPTY ? getDirectFactorForCell(r, c, g, curFac, oppFac) : null;
      if (df !== null) cls += ' is-reachable';
      if (wrongCoord && wrongCoord.r === r && wrongCoord.c === c) cls += ' is-wrong-attempt';
      if (reveal && ls.solution && !ls.solution.isStand && r === ls.solution.r && c === ls.solution.c) cls += ' is-recommended';
      courseCellEls[i].className = cls;
    }
    for (let i = 0; i < 9; i++) {
      const f = i + 1;
      const btn = courseFactorBtns[i];
      btn.classList.toggle('is-next-anchor', f === oppFac);
      const slot = btn.querySelector('.pawn-slot');
      slot.innerHTML = '';
      if (ls.redFactor === f) slot.innerHTML += '<span class="pawn-token red" style="width:9px;height:9px;"></span>';
      if (ls.yellowFactor === f) slot.innerHTML += '<span class="pawn-token yellow" style="width:9px;height:9px;"></span>';
    }
    document.getElementById('course-turn-role').textContent = `GILIRAN ${ls.player === RED ? 'MERAH' : 'KUNING'} · KUNCI ${oppFac}`;
    document.getElementById('course-factors-status').textContent = `M:${ls.redFactor} × K:${ls.yellowFactor}`;
  }
  function loadCourseLesson(idx) {
    const lessons = window.LRPCourseLessons || [];
    if (lessons.length === 0) return;
    currentCourseIdx = (idx + lessons.length) % lessons.length;
    courseSolvedThis = false;
    const ls = lessons[currentCourseIdx];
    document.getElementById('course-tag').textContent = `Bab ${ls.num} · ${ls.tag}`;
    document.getElementById('course-title').textContent = ls.title;
    document.getElementById('course-summary').textContent = ls.summary;
    document.getElementById('course-task').textContent = ls.task;
    const fb = document.getElementById('course-feedback');
    fb.className = 'hidden'; fb.textContent = '';
    const standBtn = document.getElementById('btn-course-stand');
    if (standBtn) standBtn.classList.toggle('hidden', !(ls.solution && ls.solution.isStand));
    renderCourseList();
    renderCourseBoard(false);
  }
  function onCourseCellClicked(r, c) {
    const lessons = window.LRPCourseLessons || [];
    const ls = lessons[currentCourseIdx];
    if (!ls || courseSolvedThis) return;
    const g = buildCourseGrid(ls);
    const curFac = ls.player === RED ? ls.redFactor : ls.yellowFactor;
    const oppFac = ls.player === RED ? ls.yellowFactor : ls.redFactor;
    const f = getDirectFactorForCell(r, c, g, curFac, oppFac);
    if (f === null) return;
    const fb = document.getElementById('course-feedback');
    const okFactor = Array.isArray(ls.acceptFactors) && ls.acceptFactors.includes(f);
    const okExact = ls.solution && !ls.solution.isStand && r === ls.solution.r && c === ls.solution.c && f === ls.solution.factor;
    if (okFactor || okExact) {
      courseSolvedThis = true;
      markCourseDone(ls.id);
      playBeep(880, 0.14, 'triangle');
      fb.className = 'fb-ok';
      fb.textContent = ls.successMsg;
      renderCourseList();
      renderCourseBoard(true);
    } else {
      playBeep(220, 0.14, 'sawtooth');
      fb.className = 'fb-err';
      fb.textContent = ls.failMsg;
      renderCourseBoard(false, { r, c });
    }
  }
  function submitCourseStandstill() {
    const lessons = window.LRPCourseLessons || [];
    const ls = lessons[currentCourseIdx];
    if (!ls || !ls.solution || !ls.solution.isStand) return;
    courseSolvedThis = true;
    markCourseDone(ls.id);
    playBeep(880, 0.14, 'triangle');
    const fb = document.getElementById('course-feedback');
    fb.className = 'fb-ok';
    fb.textContent = ls.successMsg;
    renderCourseList();
    renderCourseBoard(false);
  }
  function revealCourseSolution() {
    const lessons = window.LRPCourseLessons || [];
    const ls = lessons[currentCourseIdx];
    if (!ls) return;
    courseSolvedThis = true;
    const fb = document.getElementById('course-feedback');
    fb.className = 'fb-ok';
    fb.textContent = ls.solution && ls.solution.isStand
      ? `Jawaban: Pilih Diam (-1 pion) agar tetap terkunci di faktor 7. ${ls.successMsg}`
      : `Jawaban: faktor ${ls.solution.factor} ke ${fmtCoord(ls.solution.r, ls.solution.c)}. ${ls.successMsg}`;
    renderCourseBoard(true);
  }
  function stepCourseLesson(delta) { loadCourseLesson(currentCourseIdx + delta); }

  // ── Penangkal Kuning (Semua 208 Pembukaan Merah Giliran 1) ────────────────
  const COUNTER_PRESETS = [
    { label: '35 (5×7)', rf: 5, yf: 7, r: 4, c: 5 },
    { label: '4 (4×1)', rf: 4, yf: 1, r: 4, c: 3 },
    { label: '42 (7×6)', rf: 7, yf: 6, r: 5, c: 6 },
    { label: '54 (9×6)', rf: 9, yf: 6, r: 3, c: 4 },
    { label: '25 (5×5)', rf: 5, yf: 5, r: 5, c: 3 },
    { label: '24 (6×4)', rf: 6, yf: 4, r: 4, c: 2 }
  ];

  function initCounterFinderDOM() {
    const gridEl = document.getElementById('counter-grid-container');
    if (gridEl && counterCellEls.length === 0) {
      const frag = document.createDocumentFragment();
      for (let r = 0; r < 9; r++) {
        for (let c = 0; c < 9; c++) {
          const div = document.createElement('div');
          div.className = 'review-cell';
          div.dataset.row = r; div.dataset.col = c;
          div.textContent = BOARD_DATA[r][c];
          div.onclick = () => onCounterBoardCellClicked(r, c);
          frag.appendChild(div);
          counterCellEls.push(div);
        }
      }
      gridEl.appendChild(frag);
    }
    const redRow = document.getElementById('counter-red-factors');
    if (redRow && counterRedBtns.length === 0) {
      const frag = document.createDocumentFragment();
      for (let f = 1; f <= 9; f++) {
        const b = document.createElement('button');
        b.className = 'mini-fac-btn';
        b.textContent = String(f);
        b.onclick = () => selectCounterRedFactor(f);
        frag.appendChild(b);
        counterRedBtns.push(b);
      }
      redRow.appendChild(frag);
    }
    const yelRow = document.getElementById('counter-yel-factors');
    if (yelRow && counterYelBtns.length === 0) {
      const frag = document.createDocumentFragment();
      for (let f = 1; f <= 9; f++) {
        const b = document.createElement('button');
        b.className = 'mini-fac-btn';
        b.textContent = String(f);
        b.onclick = () => selectCounterYelFactor(f);
        frag.appendChild(b);
        counterYelBtns.push(b);
      }
      yelRow.appendChild(frag);
    }
    const preRow = document.getElementById('counter-presets-row');
    if (preRow && preRow.children.length === 0) {
      preRow.innerHTML = COUNTER_PRESETS.map((p, idx) =>
        `<button class="counter-chip" onclick="applyCounterPreset(${idx})">${escapeHtml(p.label)}</button>`
      ).join('');
    }
  }

  function pickDefaultCellForProduct(prod) {
    const cells = PRODUCT_CELLS[prod] || [];
    if (cells.length === 0) return { r: 4, c: 4 };
    let best = cells[0], bestDen = -1;
    for (const pt of cells) {
      const den = CELL_DENSITY[pt.r * 9 + pt.c];
      if (den > bestDen) { bestDen = den; best = pt; }
    }
    return best;
  }

  function selectCounterRedFactor(f) {
    counterRedFac = f;
    const pt = pickDefaultCellForProduct(counterRedFac * counterYelFac);
    counterRedR = pt.r;
    counterRedC = pt.c;
    counterSelectedAltIdx = null;
    counterShowRed3 = false;
    refreshCounterFinder();
  }

  function selectCounterYelFactor(f) {
    counterYelFac = f;
    const pt = pickDefaultCellForProduct(counterRedFac * counterYelFac);
    counterRedR = pt.r;
    counterRedC = pt.c;
    counterSelectedAltIdx = null;
    counterShowRed3 = false;
    refreshCounterFinder();
  }

  function applyCounterPreset(idx) {
    const p = COUNTER_PRESETS[idx];
    if (!p) return;
    counterRedFac = p.rf;
    counterYelFac = p.yf;
    counterRedR = p.r;
    counterRedC = p.c;
    counterSelectedAltIdx = null;
    counterShowRed3 = false;
    refreshCounterFinder();
  }

  function onCounterBoardCellClicked(r, c) {
    const prod = counterRedFac * counterYelFac;
    if (BOARD_DATA[r][c] !== prod) return;
    counterRedR = r;
    counterRedC = c;
    counterSelectedAltIdx = null;
    counterShowRed3 = false;
    refreshCounterFinder();
  }

  function selectCounterAltPreview(idx) {
    counterSelectedAltIdx = (counterSelectedAltIdx === idx) ? null : idx;
    renderCounterFinderUI();
  }

  function toggleCounterRed3Preview() {
    counterShowRed3 = !counterShowRed3;
    renderCounterFinderUI();
  }

  function refreshCounterFinder() {
    configureMemory(IS_LOW_END);
    counterCurrentAnalysis = getCounterAnalysis(counterRedFac, counterYelFac, counterRedR, counterRedC, IS_LOW_END);
    renderCounterFinderUI();
  }

  function renderCounterFinderUI() {
    const prod = counterRedFac * counterYelFac;
    const dupCells = PRODUCT_CELLS[prod] || [];

    for (let i = 0; i < counterRedBtns.length; i++) {
      counterRedBtns[i].className = 'mini-fac-btn' + (i + 1 === counterRedFac ? ' sel-red' : '');
    }
    for (let i = 0; i < counterYelBtns.length; i++) {
      counterYelBtns[i].className = 'mini-fac-btn' + (i + 1 === counterYelFac ? ' sel-yellow' : '');
    }

    const hintEl = document.getElementById('counter-cell-hint');
    if (hintEl) {
      hintEl.textContent = dupCells.length > 1
        ? `Angka ${prod} muncul di ${dupCells.length} kotak (bingkai merah). Klik kotak yang dipilih lawan.`
        : `Angka ${prod} hanya ada di satu kotak ${fmtCoord(counterRedR, counterRedC)}.`;
    }

    document.getElementById('counter-red-summary').textContent =
      `${counterRedFac}×${counterYelFac} = ${prod} di ${fmtCoord(counterRedR, counterRedC)}`;

    const an = counterCurrentAnalysis;
    if (!an || !an.bestCounter) return;
    const activeCtr = (counterSelectedAltIdx !== null && an.alternatives[counterSelectedAltIdx])
      ? an.alternatives[counterSelectedAltIdx]
      : an.bestCounter;

    const dupSet = new Set(dupCells.map(pt => `${pt.r},${pt.c}`));
    for (let i = 0; i < 81; i++) {
      const r = (i / 9) | 0, c = i % 9;
      let cls = 'review-cell';
      if (r === counterRedR && c === counterRedC) {
        cls += ' is-red';
      } else if (r === activeCtr.r && c === activeCtr.c) {
        cls += ' is-yellow is-best-move';
      } else if (counterShowRed3 && counterSelectedAltIdx === null && an.redTurn3 && r === an.redTurn3.r && c === an.redTurn3.c) {
        cls += ' is-refutation';
      } else if (dupSet.has(`${r},${c}`)) {
        cls += ' is-counter-opt';
      }
      counterCellEls[i].className = cls;
    }

    document.getElementById('counter-best-formula').textContent =
      `Geser Kuning ke ${activeCtr.factor} -> ${counterRedFac}×${activeCtr.factor} = ${activeCtr.prod} di ${fmtCoord(activeCtr.r, activeCtr.c)}`;
    document.getElementById('counter-stat-density').textContent = `${activeCtr.cellDensity}/16`;
    document.getElementById('counter-stat-redmob').textContent = `${activeCtr.redTurn3Mob} opsi`;
    const adjVal = activeCtr.adjacentRedMoves !== undefined ? activeCtr.adjacentRedMoves : '-';
    document.getElementById('counter-stat-adj').textContent = adjVal === '-' ? '-' : `${adjVal} kotak`;

    // Bangun penjelasan taktis konkret dari data papan
    const reasons = [];
    if (activeCtr.blocksRedLine) {
      reasons.push(`Kotak ${fmtCoord(activeCtr.r, activeCtr.c)} langsung memotong jalur garis tanda pertama Merah.`);
    }
    if (activeCtr.redTurn3Mob <= 16) {
      reasons.push(`Menggeser ke faktor ${activeCtr.factor} mencekik pilihan Merah di Giliran 3 menjadi hanya ${activeCtr.redTurn3Mob} langkah sah.`);
    } else {
      reasons.push(`Menempatkan pion Kuning di kotak berkepadatan ${activeCtr.cellDensity} garis untuk membangun poros persimpangan menuju Giliran 20.`);
    }
    if (activeCtr.adjacentRedMoves === 0) {
      reasons.push('Merah sama sekali tidak punya kotak yang menempel langsung di sebelah tanda pertamanya pada Giliran 3.');
    } else if (activeCtr.adjacentRedMoves === 1) {
      reasons.push('Merah hanya menyisakan 1 kotak tempelan di sekitar tanda awalnya.');
    }
    if (reasons.length === 0) {
      reasons.push('Menjaga keseimbangan pusat dan mempertahankan kendali paritas langkah terakhir Kuning di Giliran 20.');
    }
    document.getElementById('counter-why-text').textContent = reasons.join(' ');

    const red3El = document.getElementById('counter-red3-text');
    const red3Btn = document.getElementById('btn-counter-show-red3');
    if (an.redTurn3) {
      red3El.textContent = `Merah geser ke ${an.redTurn3.factor} -> ${an.redTurn3.factor}×${an.bestCounter.factor} = ${an.redTurn3.prod} di ${fmtCoord(an.redTurn3.r, an.redTurn3.c)}`;
      if (red3Btn) red3Btn.textContent = counterShowRed3 ? 'Sembunyikan' : 'Tampilkan di Papan';
    } else {
      red3El.textContent = '-';
    }

    const altsBox = document.getElementById('counter-alts-row');
    altsBox.innerHTML = an.alternatives.map((alt, idx) => `
      <button class="counter-chip ${counterSelectedAltIdx === idx ? 'active' : ''}" onclick="selectCounterAltPreview(${idx})">
        Alt #${idx + 1}: f=${alt.factor} -> ${alt.prod} ${fmtCoord(alt.r, alt.c)}
      </button>
    `).join('');
  }

  function practiceCounterVsApex() {
    const label = `${counterRedFac * counterYelFac} (${counterRedFac}×${counterYelFac}) di ${fmtCoord(counterRedR, counterRedC)}`;
    launchCustomYellowOpening(counterRedFac, counterYelFac, counterRedR, counterRedC, label);
  }

  function renderBookOpeningList() {
    const list = (window.LRPOpeningBook && window.LRPOpeningBook.openings) || [];
    const el = document.getElementById('opening-book-list');
    el.innerHTML = list.map((op, i) => `
      <button class="opening-row ${i === bookSelectedIdx ? 'active' : ''}" onclick="selectBookOpening(${i})">
        <div class="opening-row-top">
          <div style="display:flex; align-items:center; gap:8px; min-width:0;">
            <span class="tier-badge tier-${op.tier}">${op.tier}</span>
            <span style="font-size:12.5px; font-weight:700; color:var(--ink); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escapeHtml(op.name)}</span>
          </div>
          <span class="mono" style="font-size:12px; font-weight:700; color:${op.redScorePct >= 70 ? 'var(--accent)' : (op.redScorePct >= 50 ? 'var(--ink)' : 'var(--danger)')};">${op.redScorePct.toFixed(1)}%</span>
        </div>
        <div class="opening-row-meta mono">
          <span>${op.prod} (${op.f1}×${op.f2}) ${fmtCoord(op.r, op.c)}</span>
          <span>D8 ${op.depth8Eval >= 0 ? '+' : ''}${op.depth8Eval} · Gerak ${op.yelTurn2Mob}</span>
        </div>
      </button>
    `).join('');
  }

  function selectBookOpening(idx) {
    const list = (window.LRPOpeningBook && window.LRPOpeningBook.openings) || [];
    if (list.length === 0) return;
    bookSelectedIdx = Math.max(0, Math.min(list.length - 1, idx));
    bookMainlineStep = 0;
    bookPreviewCounterIdx = null;
    renderBookOpeningList();
    renderBookDetail();
  }

  function stepBookMainline(delta) {
    const op = window.LRPOpeningBook.openings[bookSelectedIdx];
    if (!op) return;
    bookPreviewCounterIdx = null;
    bookMainlineStep = Math.max(0, Math.min(op.mainline.length - 1, bookMainlineStep + delta));
    renderBookDetail();
  }

  function previewBookCounter(cIdx) {
    bookPreviewCounterIdx = (bookPreviewCounterIdx === cIdx) ? null : cIdx;
    renderBookDetail();
  }

  function renderBookDetail() {
    const op = window.LRPOpeningBook.openings[bookSelectedIdx];
    if (!op) return;

    const tierEl = document.getElementById('book-sel-tier');
    tierEl.textContent = op.tier;
    tierEl.className = `tier-badge tier-${op.tier}`;
    document.getElementById('book-sel-name').textContent = op.name;
    document.getElementById('book-sel-formula').textContent = `${op.prod} (${op.f1}×${op.f2}) di ${fmtCoord(op.r, op.c)}`;

    document.getElementById('book-stat-win').textContent = `${op.redScorePct.toFixed(1)}%`;
    document.getElementById('book-stat-eval').textContent = `${op.depth8Eval >= 0 ? '+' : ''}${op.depth8Eval}`;
    document.getElementById('book-stat-mob').textContent = op.yelTurn2Mob;
    document.getElementById('book-stat-3s').textContent = `${op.avgRed3} - ${op.avgYel3}`;

    document.getElementById('book-why-text').textContent = op.whyBest;
    document.getElementById('book-red-plan').textContent = op.redPlan;
    document.getElementById('book-yel-plan').textContent = op.yellowPlan;

    const g = createEmptyGrid();
    let rf = op.f1, yf = op.f2;
    let activeCoord = { r: op.r, c: op.c };
    let stepDesc = `Giliran 1 / ${op.mainline.length} · Merah ${op.f1}×${op.f2}=${op.prod}`;

    if (bookPreviewCounterIdx !== null && op.topCounters[bookPreviewCounterIdx]) {
      const ctr = op.topCounters[bookPreviewCounterIdx];
      g[op.r][op.c] = RED;
      g[ctr.r][ctr.c] = YELLOW;
      yf = ctr.f;
      activeCoord = { r: ctr.r, c: ctr.c };
      if (ctr.redReply) {
        g[ctr.redReply.r][ctr.redReply.c] = RED;
        rf = ctr.redReply.f;
        activeCoord = { r: ctr.redReply.r, c: ctr.redReply.c };
        stepDesc = `Balasan: K f=${ctr.f}→${fmtCoord(ctr.r, ctr.c)} · Jawab M: f=${ctr.redReply.f}→${fmtCoord(ctr.redReply.r, ctr.redReply.c)}`;
      } else {
        stepDesc = `Balasan: K f=${ctr.f}→${fmtCoord(ctr.r, ctr.c)}(${ctr.prod})`;
      }
    } else {
      for (let i = 0; i <= bookMainlineStep && i < op.mainline.length; i++) {
        const mv = op.mainline[i];
        g[mv.r][mv.c] = mv.player;
        rf = mv.rf;
        yf = mv.yf;
        activeCoord = { r: mv.r, c: mv.c };
        stepDesc = `Giliran ${mv.turn} / ${op.mainline.length} · ${mv.player === RED ? 'Merah' : 'Kuning'} f=${mv.f}→${fmtCoord(mv.r, mv.c)}(${mv.prod})`;
      }
    }

    document.getElementById('book-step-label').textContent = stepDesc;
    document.getElementById('book-factors-status').textContent = `Merah: ${rf} × Kuning: ${yf} = ${rf * yf}`;

    for (let i = 0; i < bookCellEls.length; i++) {
      const cell = bookCellEls[i];
      const r = (i / 9) | 0, c = i % 9;
      const p = g[r][c];
      let cls = 'review-cell';
      if (p === RED) cls += ' is-red';
      else if (p === YELLOW) cls += ' is-yellow';
      if (activeCoord && activeCoord.r === r && activeCoord.c === c) cls += ' is-active';
      cell.className = cls;
    }

    for (let i = 0; i < bookFactorBtns.length; i++) {
      const btn = bookFactorBtns[i];
      const f = i + 1;
      const slot = btn.querySelector('.pawn-slot');
      slot.innerHTML = '';
      if (rf === f) slot.innerHTML += '<span class="pawn-token red" style="width:9px;height:9px;"></span>';
      if (yf === f) slot.innerHTML += '<span class="pawn-token yellow" style="width:9px;height:9px;"></span>';
    }

    document.getElementById('book-counters-row').innerHTML = op.topCounters.map((ctr, ci) => `
      <button class="counter-chip ${bookPreviewCounterIdx === ci ? 'active' : ''}" onclick="previewBookCounter(${ci})">
        #${ci + 1} K f=${ctr.f}→${fmtCoord(ctr.r, ctr.c)}(${ctr.prod})
      </button>
    `).join('');
  }

  function practiceOpeningVsApex(humanColor) {
    const op = window.LRPOpeningBook.openings[bookSelectedIdx];
    if (!op) return;
    closeOpeningBookModal();

    gameMode = 'ai';
    document.getElementById('btn-mode-ai').classList.add('active');
    document.getElementById('btn-mode-pvp').classList.remove('active');

    restartGame();
    ensureGameWorker();
    isGameStarted = true;
    hideStartOverlay();
    aiStartedAsRed = (humanColor === 'yellow');
    updatePlayerLabels();

    redFactor = op.f1;
    yellowFactor = op.f2;
    grid[op.r][op.c] = RED;
    redMarksLeft = 15;
    lastMoveCoord = { r: op.r, c: op.c };
    pendingFirstTurnStage = 'place_mark';
    logMove(RED, op.r, op.c, op.prod);

    turnCount = 2;
    currentPlayer = YELLOW;
    targetProduct = null;
    pawnMovedThisTurn = false;
    updateUI();
    showToast(`Latihan ${op.name} sebagai ${humanColor === 'red' ? 'Merah' : 'Kuning'} melawan Apex.`);
    startTurnClock();
  }

  // ── Tutup Modal Saat Klik Area Luar (Backdrop) ───────────────────────────
  (function bindModalBackdropClose() {
    const closers = {
      'forfeit-modal': () => closeForfeitModal(),
      'lrp-confirm-modal': () => closeConfirmDialog(),
      'lrp-edit-note-modal': () => closeEditNoteModal(),
      'lrp-export-modal': () => closeExportModal(),
      'lrp-import-modal': () => closeImportModal(),
      'lrp-share-modal': () => closeShareMatchModal(),
      'game-over-modal': () => {
        const el = document.getElementById('game-over-modal');
        if (el) el.classList.add('hidden');
      },
    };
    let pointerDownTarget = null;
    document.addEventListener('pointerdown', e => { pointerDownTarget = e.target; });
    document.addEventListener('click', e => {
      const target = e.target;
      const filterPop = document.getElementById('history-filter-popover');
      if (filterPop && !filterPop.classList.contains('hidden')) {
        const anchor = filterPop.parentElement;
        if (!anchor || (typeof anchor.contains === 'function' && !anchor.contains(target))) {
          closeHistoryFilterPopover();
        }
      }
      if (!target || target !== pointerDownTarget) return;
      if (!target.classList || !target.classList.contains('modal-backdrop')) return;
      const closeFn = closers[target.id];
      if (closeFn) closeFn();
    });
  })();

  // ── Pintasan Keyboard ─────────────────────────────────────────────────────
  document.addEventListener('keydown', e => {
    const tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
    if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
    if (document.querySelector('.modal-backdrop:not(.hidden)')) return;

    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key && e.key.toLowerCase() === 'z') {
      if (activePageView === 'play' && clockMode === 'untimed' && isGameStarted && !isGameOver) {
        e.preventDefault();
        undoLastMove();
        return;
      }
      if (activePageView === 'sandbox') {
        e.preventDefault();
        undoSandboxMove();
        return;
      }
      if (activePageView === 'review' && isWhatIfMode) {
        e.preventDefault();
        undoWhatIfMove();
        return;
      }
    }

    if (activePageView === 'history') {
      const filterPop = document.getElementById('history-filter-popover');
      if (filterPop && !filterPop.classList.contains('hidden')) {
        if (e.key === 'Escape') closeHistoryFilterPopover();
        return;
      }
      if (e.key === 'Escape') closeHistoryModal();
      return;
    }

    if (activePageView === 'academy') {
      if (e.key === 'Escape') closeAcademyModal();
      return;
    }

    if (activePageView === 'sandbox') {
      if (e.key === 'Escape') closeFreeAnalysisBoard();
      else if (e.key === 'ArrowLeft') { e.preventDefault(); stepSandbox(-1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); stepSandbox(1); }
      else if (e.key >= '1' && e.key <= '9') onSandboxFactorClick(parseInt(e.key, 10));
      return;
    }

    const bookModal = document.getElementById('opening-book-modal');
    if (bookModal && !bookModal.classList.contains('hidden')) {
      if (e.key === 'Escape') closeOpeningBookModal();
      else if (!document.getElementById('book-tab-panel').classList.contains('hidden')) {
        if (e.key === 'ArrowRight') stepBookMainline(1);
        else if (e.key === 'ArrowLeft') stepBookMainline(-1);
      }
      return;
    }

    const reviewModal = document.getElementById('game-review-modal');
    if (reviewModal && !reviewModal.classList.contains('hidden')) {
      if (e.key === 'ArrowLeft') { e.preventDefault(); stepReviewOrWhatIf(-1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); stepReviewOrWhatIf(1); }
      else if (e.key === ' ') { e.preventDefault(); toggleReviewAutoplay(); }
      else if (e.key === 'Escape') { if (isWhatIfMode) exitWhatIfMode(true); else closeGameReview(); }
      return;
    }

    const puzzlesModal = document.getElementById('puzzles-modal');
    if (puzzlesModal && !puzzlesModal.classList.contains('hidden')) {
      if (e.key === 'Escape') closePuzzlesModal();
      else if (activeTrainingTab === 'puzzles') {
        if (e.key === 'ArrowRight') stepPuzzle(1);
        else if (e.key === 'ArrowLeft') stepPuzzle(-1);
      } else if (activeTrainingTab === 'drill' && drillActive && drillMode === 'disconnect' && e.key >= '1' && e.key <= '9') {
        onDrillFactorClicked(parseInt(e.key, 10));
      } else if (activeTrainingTab === 'memory' && e.key === 'Enter') {
        e.preventDefault();
        if (memoryPhase === 'pick' && memorySelectedSet.size > 0) confirmMemoryGuess();
        else if (memoryPhase === 'wrong') nextMemoryPrompt();
      }
      return;
    }

    if (isGameStarted && !isGameOver) {
      if (e.key >= '1' && e.key <= '9') {
        onFactorClicked(parseInt(e.key, 10));
      } else if (e.key === ' ' && clockMode === 'timed' && currentPhase === 'THINK') {
        e.preventDefault();
        skipToMovingPhase();
      } else if ((e.key === 'p' || e.key === 'P') && clockMode === 'timed') {
        toggleTimer();
      }
    }
  });

  function setupImportDropzone() {
    const dz = document.getElementById('import-dropzone');
    if (!dz) return;
    ['dragenter', 'dragover'].forEach(ev => dz.addEventListener(ev, e => { e.preventDefault(); dz.classList.add('dragover'); }));
    ['dragleave', 'drop'].forEach(ev => dz.addEventListener(ev, e => { e.preventDefault(); dz.classList.remove('dragover'); }));
    dz.addEventListener('drop', e => {
      const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (f) { const r = new FileReader(); r.onload = ev => processImportRaw(ev.target.result); r.readAsText(f); }
    });
  }

  const ACADEMY_SRS_KEY = 'lrp_academy_srs_v1';
  let academyCellEls = [];
  let academyFactorBtns = [];
  let academyMode = 'learn'; // 'learn' | 'practice' | 'srs'
  let academyLessonId = null;
  let academyDemoIdx = 0;
  let academyChIdx = 0;
  let academySRSQueue = [];
  let academyChSolved = false;
  let academyChHadWrong = false;

  function loadAcademySRS() {
    try { const raw = localStorage.getItem(ACADEMY_SRS_KEY); return raw ? JSON.parse(raw) : {}; }
    catch (e) { return {}; }
  }
  function saveAcademySRS(map) {
    try { localStorage.setItem(ACADEMY_SRS_KEY, JSON.stringify(map)); } catch (e) { /* noop */ }
  }
  function recordAcademyResult(chId, isCorrect, firstTry) {
    const map = loadAcademySRS();
    const prev = map[chId] || { intervalDays: 0, streak: 0, dueAt: 0, mastered: false };
    const now = Date.now();
    const DAY = 86400000;
    if (isCorrect) {
      const nextStreak = firstTry ? prev.streak + 1 : 1;
      const ladder = [1, 3, 7, 21];
      const nextDays = ladder[Math.min(ladder.length - 1, nextStreak - 1)];
      map[chId] = { intervalDays: nextDays, streak: nextStreak, dueAt: now + nextDays * DAY, mastered: true };
    } else {
      map[chId] = { intervalDays: 1, streak: 0, dueAt: now, mastered: prev.mastered };
    }
    saveAcademySRS(map);
    return map[chId];
  }
  function getAcademyData() {
    return window.LRPAcademy || { modules: [], lessons: [] };
  }
  function getDueSRSChallenges() {
    const { lessons } = getAcademyData();
    const srs = loadAcademySRS();
    const now = Date.now();
    const due = [];
    for (const ls of lessons) {
      for (const ch of (ls.challenges || [])) {
        const rec = srs[ch.id];
        if (rec && rec.dueAt <= now) due.push({ lesson: ls, ch, dueAt: rec.dueAt });
      }
    }
    due.sort((a, b) => a.dueAt - b.dueAt);
    return due;
  }
  function isLessonMastered(ls, srs) {
    const list = ls.challenges || [];
    return list.length > 0 && list.every(ch => srs[ch.id] && srs[ch.id].mastered);
  }
  function initAcademyBoardDOM() {
    const gridEl = document.getElementById('academy-grid-container');
    if (gridEl && academyCellEls.length === 0) {
      const frag = document.createDocumentFragment();
      for (let r = 0; r < 9; r++) {
        for (let c = 0; c < 9; c++) {
          const d = document.createElement('div');
          d.className = 'review-cell';
          d.textContent = BOARD_DATA[r][c];
          d.onclick = () => onAcademyCellClicked(r, c);
          frag.appendChild(d);
          academyCellEls.push(d);
        }
      }
      gridEl.appendChild(frag);
    }
    const trackEl = document.getElementById('academy-factor-track');
    if (trackEl && academyFactorBtns.length === 0) {
      const frag = document.createDocumentFragment();
      for (let f = 1; f <= 9; f++) {
        const d = document.createElement('div');
        d.className = 'review-factor-btn';
        d.innerHTML = `<span>${f}</span><div class="pawn-slot" style="height:10px;"></div>`;
        frag.appendChild(d);
        academyFactorBtns.push(d);
      }
      trackEl.appendChild(frag);
    }
  }
  function drawAcademyArrows(arrows = []) {
    const svg = document.getElementById('academy-board-svg');
    if (!svg) return;
    if (!Array.isArray(arrows) || arrows.length === 0) { svg.innerHTML = ''; return; }
    const colorMap = { green: ['#1f6f54', 'ac-green'], red: ['#dc2626', 'ac-red'], amber: ['#d97706', 'ac-amber'] };
    const lines = arrows.map(ar => {
      const a = cellCenterSVG(ar.from[0], ar.from[1]);
      const b = cellCenterSVG(ar.to[0], ar.to[1]);
      const [col, mid] = colorMap[ar.color] || colorMap.green;
      return makeSvgArrow(a.x, a.y, b.x, b.y, col, mid, Boolean(ar.dashed), 9, 0.85);
    }).filter(Boolean);
    if (lines.length === 0) { svg.innerHTML = ''; return; }
    svg.innerHTML = `<defs>
      <marker id="ac-green" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="4.2" markerHeight="4.2" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="#1f6f54"/></marker>
      <marker id="ac-red" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="4.2" markerHeight="4.2" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="#dc2626"/></marker>
      <marker id="ac-amber" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="4.2" markerHeight="4.2" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="#d97706"/></marker>
    </defs>${lines.join('')}`;
  }
  function openAcademyModal() {
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    initAcademyBoardDOM();
    showAcademyRoadmap();
    showPageView('academy');
  }
  function closeAcademyModal() {
    if (activePageView === 'academy') showPageView('play');
    else {
      const el = document.getElementById('academy-modal');
      if (el) el.classList.add('hidden');
    }
  }
  function renderAcademyHeaderStats() {
    const { lessons } = getAcademyData();
    const srs = loadAcademySRS();
    const totalCh = lessons.reduce((acc, ls) => acc + (ls.challenges || []).length, 0);
    const doneCh = lessons.reduce((acc, ls) => acc + (ls.challenges || []).filter(c => srs[c.id] && srs[c.id].mastered).length, 0);
    const doneLs = lessons.filter(ls => isLessonMastered(ls, srs)).length;
    const dueCnt = getDueSRSChallenges().length;
    const pill = document.getElementById('academy-overall-pill');
    if (pill) pill.textContent = `${doneLs} / ${lessons.length} Bab`;
    const xp = document.getElementById('academy-xp-text');
    if (xp) xp.textContent = `${doneCh} / ${totalCh} soal selesai`;
    const bar = document.getElementById('academy-total-bar');
    if (bar) bar.style.width = `${totalCh ? Math.round((doneCh / totalCh) * 100) : 0}%`;
    const srsBtn = document.getElementById('btn-academy-srs');
    if (srsBtn) srsBtn.textContent = `Latihan Ulang (${dueCnt})`;
  }
  function setAcademyHeaderNav(inLesson) {
    const srs = document.getElementById('btn-academy-srs');
    const res = document.getElementById('btn-academy-resume');
    const back = document.getElementById('btn-academy-back');
    if (srs) srs.classList.toggle('hidden', inLesson);
    if (res) res.classList.toggle('hidden', inLesson);
    if (back) back.classList.toggle('hidden', !inLesson);
  }
  function showAcademyRoadmap() {
    academyLessonId = null;
    if (activePageView === 'academy') pushNavState('academy');
    const { modules, lessons } = getAcademyData();
    const srs = loadAcademySRS();
    renderAcademyHeaderStats();
    setAcademyHeaderNav(false);
    document.getElementById('academy-roadmap-view').classList.remove('hidden');
    document.getElementById('academy-lesson-view').classList.add('hidden');
    const container = document.getElementById('academy-modules-container');
    if (!container) return;
    container.innerHTML = modules.map(mod => {
      const mLessons = lessons.filter(l => l.moduleId === mod.id);
      const doneCnt = mLessons.filter(l => isLessonMastered(l, srs)).length;
      const pct = mLessons.length ? Math.round((doneCnt / mLessons.length) * 100) : 0;
      const rows = mLessons.map(ls => {
        const chs = ls.challenges || [];
        const cDone = chs.filter(c => srs[c.id] && srs[c.id].mastered).length;
        const done = chs.length > 0 && cDone === chs.length;
        return `<button type="button" class="academy-lesson-row ${done ? 'is-done' : ''}" onclick="openAcademyLesson('${ls.id}')">
          <span class="academy-lesson-row-title"><strong class="mono">${ls.num}.</strong> ${escapeHtml(ls.title)}</span>
          <span class="mono" style="font-size:10.5px; color:${done ? 'var(--accent)' : 'var(--ink-muted)'}; flex-shrink:0;">${done ? '✓' : `${cDone}/${chs.length}`} · ${ls.readTime}</span>
        </button>`;
      }).join('');
      return `<div class="academy-mod-card">
        <div class="academy-mod-head">
          <div>
            <span class="badge-pill q-pill-good" style="margin-bottom:4px;">Bagian ${mod.num} · ${escapeHtml(mod.level)}</span>
            <h3 class="academy-mod-title">${escapeHtml(mod.title)}</h3>
          </div>
          <span class="mono" style="font-size:11px; font-weight:700; color:var(--accent);">${doneCnt}/${mLessons.length}</span>
        </div>
        <p class="academy-mod-desc">${escapeHtml(mod.desc)}</p>
        <div class="progress-track" style="height:5px;"><div class="progress-fill" style="width:${pct}%; background:var(--accent);"></div></div>
        <div class="academy-lesson-list">${rows}</div>
      </div>`;
    }).join('');
  }
  function resumeAcademyLesson() {
    const { lessons } = getAcademyData();
    const srs = loadAcademySRS();
    const first = lessons.find(ls => !isLessonMastered(ls, srs)) || lessons[0];
    if (first) openAcademyLesson(first.id);
  }
  function getCurrentAcademyLesson() {
    return getAcademyData().lessons.find(l => l.id === academyLessonId) || null;
  }
  function openAcademyLesson(lessonId, startMode = 'learn') {
    const ls = getAcademyData().lessons.find(l => l.id === lessonId);
    if (!ls) return;
    academyLessonId = lessonId;
    academyDemoIdx = 0;
    academyChIdx = 0;
    academySRSQueue = [];
    setAcademyHeaderNav(true);
    document.getElementById('academy-roadmap-view').classList.add('hidden');
    document.getElementById('academy-lesson-view').classList.remove('hidden');
    document.getElementById('tab-acad-learn').classList.remove('hidden');
    setAcademyMode(startMode);
    if (activePageView === 'academy') pushNavState('academy');
  }
  function startAcademySRSReview() {
    let queue = getDueSRSChallenges();
    if (queue.length === 0) {
      const { lessons } = getAcademyData();
      const srs = loadAcademySRS();
      const practiced = [];
      for (const ls of lessons) {
        for (const ch of (ls.challenges || [])) {
          if (srs[ch.id]) practiced.push({ lesson: ls, ch, dueAt: srs[ch.id].dueAt });
        }
      }
      if (practiced.length === 0) {
        showToast('Kerjakan minimal 1 soal dulu ya supaya bisa diulang.');
        return;
      }
      practiced.sort((a, b) => a.dueAt - b.dueAt);
      queue = practiced.slice(0, 8);
      showToast('Yuk ulang soal yang paling lama kamu kerjakan!');
    }
    academySRSQueue = queue;
    academyChIdx = 0;
    academyMode = 'srs';
    academyLessonId = queue[0].lesson.id;
    setAcademyHeaderNav(true);
    document.getElementById('academy-roadmap-view').classList.add('hidden');
    document.getElementById('academy-lesson-view').classList.remove('hidden');
    document.getElementById('tab-acad-learn').classList.add('hidden');
    document.getElementById('tab-acad-practice').classList.add('active');
    document.getElementById('academy-learn-panel').classList.add('hidden');
    document.getElementById('academy-practice-panel').classList.remove('hidden');
    document.getElementById('academy-demo-bar').classList.add('hidden');
    renderAcademyChallenge();
  }
  function setAcademyMode(mode) {
    academyMode = mode;
    const isLearn = mode === 'learn';
    document.getElementById('tab-acad-learn').classList.toggle('active', isLearn);
    document.getElementById('tab-acad-practice').classList.toggle('active', !isLearn);
    document.getElementById('academy-learn-panel').classList.toggle('hidden', !isLearn);
    document.getElementById('academy-practice-panel').classList.toggle('hidden', isLearn);
    document.getElementById('academy-demo-bar').classList.toggle('hidden', !isLearn);
    if (isLearn) renderAcademyLearn();
    else renderAcademyChallenge();
  }
  function renderAcademyLearn() {
    const ls = getCurrentAcademyLesson();
    if (!ls) return;
    const mod = getAcademyData().modules.find(m => m.id === ls.moduleId);
    document.getElementById('academy-lesson-badge').textContent = `Bagian ${mod ? mod.num : 1} · Bab ${ls.num}`;
    document.getElementById('academy-lesson-time').textContent = ls.readTime || '3 mnt';
    document.getElementById('academy-lesson-title').textContent = ls.title;
    document.getElementById('academy-core-idea').textContent = ls.coreIdea;
    document.getElementById('academy-key-points').innerHTML = (ls.keyPoints || []).map(pt => `<li>${escapeHtml(pt)}</li>`).join('');
    document.getElementById('academy-common-mistake').textContent = ls.commonMistake || '';
    document.getElementById('academy-takeaway').textContent = ls.takeaway || '';
    document.getElementById('tab-acad-practice').textContent = `Latihan (${(ls.challenges || []).length})`;
    const spBtn = document.getElementById('btn-academy-sparring-learn');
    if (spBtn) spBtn.classList.toggle('hidden', !ls.sparring);
    renderAcademyDemoBoard();
  }
  function renderAcademyDemoBoard() {
    const ls = getCurrentAcademyLesson();
    if (!ls || academyCellEls.length === 0) return;
    const demos = ls.demo || [];
    const demoBar = document.getElementById('academy-demo-bar');
    if (demos.length === 0) {
      if (demoBar) demoBar.classList.add('hidden');
      drawAcademyBoardState([], [], null, null, null, [], []);
      return;
    }
    if (demoBar) demoBar.classList.remove('hidden');
    academyDemoIdx = (academyDemoIdx + demos.length) % demos.length;
    const d = demos[academyDemoIdx];
    document.getElementById('academy-demo-caption').textContent = d.caption || '';
    document.getElementById('academy-demo-counter').textContent = `Contoh ${academyDemoIdx + 1} / ${demos.length}`;
    drawAcademyBoardState(d.red, d.yel, d.rf, d.yf, null, d.highlights || [], d.arrows || []);
  }
  function stepAcademyDemo(delta) {
    const ls = getCurrentAcademyLesson();
    if (!ls || !ls.demo || ls.demo.length === 0) return;
    academyDemoIdx = (academyDemoIdx + delta + ls.demo.length) % ls.demo.length;
    renderAcademyDemoBoard();
  }
  function drawAcademyBoardState(redArr, yelArr, rf, yf, activePlayer, highlights = [], arrows = [], wrongCoord = null, revealSol = null) {
    const g = createEmptyGrid();
    (redArr || []).forEach(([r, c]) => { g[r][c] = RED; });
    (yelArr || []).forEach(([r, c]) => { g[r][c] = YELLOW; });
    const hlMap = new Map();
    highlights.forEach(h => hlMap.set(`${h.r},${h.c}`, h.kind));
    const curFac = activePlayer ? (activePlayer === RED ? rf : yf) : null;
    const oppFac = activePlayer ? (activePlayer === RED ? yf : rf) : null;
    for (let i = 0; i < 81; i++) {
      const r = (i / 9) | 0, c = i % 9;
      const p = g[r][c];
      const key = `${r},${c}`;
      let cls = 'review-cell';
      if (p === RED) cls += ' is-red';
      else if (p === YELLOW) cls += ' is-yellow';
      const hk = hlMap.get(key);
      if (hk === 'good' && p === EMPTY) cls += ' is-recommended';
      else if (hk === 'good') cls += ' is-active';
      else if (hk === 'bad' && p === EMPTY) cls += ' is-wrong-attempt';
      else if (hk === 'bad') cls += ' is-wrong-attempt';
      else if (hk === 'gap' && p === EMPTY) cls += ' is-threat-gap';
      if (activePlayer && p === EMPTY && curFac && oppFac) {
        if (getDirectFactorForCell(r, c, g, curFac, oppFac) !== null) cls += ' is-reachable';
      }
      if (wrongCoord && wrongCoord.r === r && wrongCoord.c === c) cls += ' is-wrong-attempt';
      if (revealSol && p === EMPTY && revealSol.r === r && revealSol.c === c) cls += ' is-recommended';
      academyCellEls[i].className = cls;
    }
    for (let i = 0; i < 9; i++) {
      const f = i + 1;
      const btn = academyFactorBtns[i];
      btn.classList.toggle('is-next-anchor', Boolean(oppFac && f === oppFac));
      const slot = btn.querySelector('.pawn-slot');
      slot.innerHTML = '';
      if (rf === f) slot.innerHTML += '<span class="pawn-token red" style="width:9px;height:9px;"></span>';
      if (yf === f) slot.innerHTML += '<span class="pawn-token yellow" style="width:9px;height:9px;"></span>';
    }
    document.getElementById('academy-turn-role').textContent = activePlayer
      ? `GILIRAN ${activePlayer === RED ? 'MERAH' : 'KUNING'} · PATOKAN ${oppFac}`
      : 'CONTOH PAPAN';
    document.getElementById('academy-factors-status').textContent = (rf && yf) ? `M:${rf} × K:${yf} = ${rf * yf}` : 'Papan Bebas';
    drawAcademyArrows(arrows);
  }
  function getActiveAcademyChallengeEntry() {
    if (academyMode === 'srs') return academySRSQueue[academyChIdx] || null;
    const ls = getCurrentAcademyLesson();
    if (!ls || !ls.challenges || !ls.challenges[academyChIdx]) return null;
    return { lesson: ls, ch: ls.challenges[academyChIdx] };
  }
  function renderAcademyChallenge() {
    const entry = getActiveAcademyChallengeEntry();
    if (!entry) return;
    const { lesson, ch } = entry;
    const total = academyMode === 'srs' ? academySRSQueue.length : (lesson.challenges || []).length;
    academyChSolved = false;
    academyChHadWrong = false;
    const srs = loadAcademySRS()[ch.id];
    document.getElementById('academy-ch-badge').textContent = academyMode === 'srs'
      ? `Latihan Ulang · ${academyChIdx + 1} / ${total}`
      : `Soal ${academyChIdx + 1} / ${total}`;
    document.getElementById('academy-srs-badge').textContent = srs && srs.mastered
      ? `Diulang ${srs.intervalDays} hari lagi`
      : 'Soal baru';
    document.getElementById('academy-ch-heading').textContent = `Bab ${lesson.num}: ${lesson.title}`;
    document.getElementById('academy-ch-prompt').textContent = ch.prompt;
    document.getElementById('academy-hint-box').classList.add('hidden');
    const fb = document.getElementById('academy-feedback');
    fb.className = 'hidden'; fb.textContent = '';
    document.getElementById('btn-academy-stand').classList.toggle('hidden', ch.type !== 'standstill');
    const spBtn = document.getElementById('btn-academy-sparring-prac');
    if (spBtn) spBtn.classList.toggle('hidden', !(lesson.sparring && academyMode !== 'srs'));
    const nextBtn = document.getElementById('btn-academy-next-ch');
    if (nextBtn) nextBtn.textContent = (academyChIdx >= total - 1) ? (academyMode === 'srs' ? 'Selesai!' : 'Bab Berikutnya →') : 'Soal Berikutnya →';

    const quizEl = document.getElementById('academy-quiz-options');
    if (ch.type === 'quiz') {
      quizEl.classList.remove('hidden');
      quizEl.innerHTML = (ch.options || []).map((opt, idx) =>
        `<button type="button" class="academy-quiz-btn" onclick="answerAcademyQuiz(${idx})">${escapeHtml(opt.text)}</button>`
      ).join('');
      drawAcademyBoardState(ch.red, ch.yel, ch.rf, ch.yf, null);
    } else {
      quizEl.classList.add('hidden');
      quizEl.innerHTML = '';
      const activeP = (ch.type === 'move' || ch.type === 'standstill') ? ch.player : null;
      drawAcademyBoardState(ch.red, ch.yel, ch.rf, ch.yf, activeP);
    }
  }
  function onAcademyCellClicked(r, c) {
    if (academyMode === 'learn' || academyChSolved) return;
    const entry = getActiveAcademyChallengeEntry();
    if (!entry || (entry.ch.type !== 'move' && entry.ch.type !== 'standstill')) return;
    const ch = entry.ch;
    const g = createEmptyGrid();
    (ch.red || []).forEach(([rr, cc]) => { g[rr][cc] = RED; });
    (ch.yel || []).forEach(([rr, cc]) => { g[rr][cc] = YELLOW; });
    const curFac = ch.player === RED ? ch.rf : ch.yf;
    const oppFac = ch.player === RED ? ch.yf : ch.rf;
    const f = getDirectFactorForCell(r, c, g, curFac, oppFac);
    if (f === null) return;
    const fb = document.getElementById('academy-feedback');
    if (ch.type === 'standstill') {
      academyChHadWrong = true;
      recordAcademyResult(ch.id, false, false);
      playBeep(220, 0.14, 'sawtooth');
      fb.className = 'fb-err'; fb.textContent = ch.fail;
      drawAcademyBoardState(ch.red, ch.yel, ch.rf, ch.yf, ch.player, [], [], { r, c });
      return;
    }
    const okFactor = Array.isArray(ch.acceptFactors) && ch.acceptFactors.includes(f);
    const okCoord = Array.isArray(ch.acceptCoords) && ch.acceptCoords.some(([ar, ac]) => ar === r && ac === c);
    const okExact = ch.solution && r === ch.solution.r && c === ch.solution.c && f === ch.solution.factor;
    if (okFactor || okCoord || okExact) {
      academyChSolved = true;
      const rec = recordAcademyResult(ch.id, true, !academyChHadWrong);
      playBeep(880, 0.14, 'triangle');
      fb.className = 'fb-ok'; fb.textContent = `${ch.ok} (Diulang lagi ${rec.intervalDays} hari lagi)`;
      drawAcademyBoardState(ch.red, ch.yel, ch.rf, ch.yf, ch.player, [{ r, c, kind: 'good' }]);
      renderAcademyHeaderStats();
    } else {
      academyChHadWrong = true;
      recordAcademyResult(ch.id, false, false);
      playBeep(220, 0.14, 'sawtooth');
      fb.className = 'fb-err'; fb.textContent = ch.fail;
      drawAcademyBoardState(ch.red, ch.yel, ch.rf, ch.yf, ch.player, [], [], { r, c });
    }
  }
  function answerAcademyQuiz(optIdx) {
    if (academyChSolved) return;
    const entry = getActiveAcademyChallengeEntry();
    if (!entry || entry.ch.type !== 'quiz') return;
    const ch = entry.ch;
    const opt = ch.options[optIdx];
    const btns = document.querySelectorAll('#academy-quiz-options .academy-quiz-btn');
    const fb = document.getElementById('academy-feedback');
    if (opt && opt.correct) {
      academyChSolved = true;
      const rec = recordAcademyResult(ch.id, true, !academyChHadWrong);
      if (btns[optIdx]) btns[optIdx].classList.add('is-correct');
      btns.forEach(b => { b.disabled = true; });
      playBeep(880, 0.14, 'triangle');
      fb.className = 'fb-ok'; fb.textContent = `${ch.ok} (Diulang lagi ${rec.intervalDays} hari lagi)`;
      renderAcademyHeaderStats();
    } else {
      academyChHadWrong = true;
      recordAcademyResult(ch.id, false, false);
      if (btns[optIdx]) { btns[optIdx].classList.add('is-wrong'); btns[optIdx].disabled = true; }
      playBeep(220, 0.14, 'sawtooth');
      fb.className = 'fb-err'; fb.textContent = ch.fail;
    }
  }
  function submitAcademyStandstill() {
    const entry = getActiveAcademyChallengeEntry();
    if (!entry || entry.ch.type !== 'standstill' || academyChSolved) return;
    academyChSolved = true;
    const rec = recordAcademyResult(entry.ch.id, true, !academyChHadWrong);
    playBeep(880, 0.14, 'triangle');
    const fb = document.getElementById('academy-feedback');
    fb.className = 'fb-ok'; fb.textContent = `${entry.ch.ok} (Diulang lagi ${rec.intervalDays} hari lagi)`;
    renderAcademyHeaderStats();
  }
  function showAcademyHint() {
    const entry = getActiveAcademyChallengeEntry();
    if (!entry || !entry.ch.hint) return;
    const box = document.getElementById('academy-hint-box');
    box.innerHTML = `<strong>Bantuan:</strong> ${escapeHtml(entry.ch.hint)}`;
    box.classList.remove('hidden');
  }
  function revealAcademySolution() {
    const entry = getActiveAcademyChallengeEntry();
    if (!entry) return;
    const ch = entry.ch;
    academyChHadWrong = true;
    academyChSolved = true;
    const fb = document.getElementById('academy-feedback');
    fb.className = 'fb-ok';
    if (ch.type === 'quiz') {
      const idx = (ch.options || []).findIndex(o => o.correct);
      const btns = document.querySelectorAll('#academy-quiz-options .academy-quiz-btn');
      if (btns[idx]) btns[idx].classList.add('is-correct');
      btns.forEach(b => { b.disabled = true; });
      fb.textContent = `Jawaban benar: ${ch.options[idx] ? ch.options[idx].text : '-'}. ${ch.ok}`;
    } else if (ch.type === 'standstill') {
      fb.textContent = `Jawaban: Pilih Diam (-1 pion). ${ch.ok}`;
    } else if (ch.solution) {
      fb.textContent = `Jawaban: faktor ${ch.solution.factor} ke ${fmtCoord(ch.solution.r, ch.solution.c)}. ${ch.ok}`;
      drawAcademyBoardState(ch.red, ch.yel, ch.rf, ch.yf, ch.player, [], [], null, ch.solution);
    }
  }
  function nextAcademyChallenge() {
    if (academyMode === 'srs') {
      if (academyChIdx + 1 < academySRSQueue.length) {
        academyChIdx++;
        renderAcademyChallenge();
      } else {
        showToast('Sesi ulangan SRS selesai! Kerja bagus.');
        showAcademyRoadmap();
      }
      return;
    }
    const { lessons } = getAcademyData();
    const ls = getCurrentAcademyLesson();
    if (!ls) return;
    if (academyChIdx + 1 < (ls.challenges || []).length) {
      academyChIdx++;
      renderAcademyChallenge();
    } else {
      const curIdx = lessons.findIndex(l => l.id === ls.id);
      if (curIdx >= 0 && curIdx + 1 < lessons.length) {
        openAcademyLesson(lessons[curIdx + 1].id, 'learn');
      } else {
        showToast('Selamat! Kamu telah mencapai akhir seluruh 20 bab Akademi LRP.');
        showAcademyRoadmap();
      }
    }
  }
  function startAcademySparring() {
    const ls = getCurrentAcademyLesson();
    if (!ls || !ls.sparring) return;
    const sp = ls.sparring;
    const mod = getAcademyData().modules.find(m => m.id === ls.moduleId);
    closeAcademyModal();
    if (mod && mod.targetElo) setBotElo(mod.targetElo, true);
    gameMode = 'ai';
    document.getElementById('btn-mode-ai').classList.add('active');
    document.getElementById('btn-mode-pvp').classList.remove('active');
    restartGame();
    ensureGameWorker();
    isGameStarted = true;
    hideStartOverlay();
    aiStartedAsRed = (sp.humanColor === 'yellow');
    updatePlayerLabels();
    sp.red.forEach(([r, c]) => { grid[r][c] = RED; });
    sp.yel.forEach(([r, c]) => { grid[r][c] = YELLOW; });
    redFactor = sp.rf; yellowFactor = sp.yf;
    redMarksLeft = 16 - sp.red.length;
    yellowMarksLeft = 16 - sp.yel.length;
    turnCount = sp.turnCount;
    isOvertime = sp.turnCount > 20;
    currentPlayer = sp.humanColor === 'red' ? RED : YELLOW;
    pendingFirstTurnStage = 'place_mark';
    targetProduct = null; pawnMovedThisTurn = false;
    const logEl = document.getElementById('move-log');
    if (logEl) logEl.innerHTML = '';
    logEvent(`<strong>Sparring Akademi (Bab ${ls.num}):</strong> ${escapeHtml(ls.title)}.`);
    updateUI();
    showToast(`Sparring Bab ${ls.num} dimulai!`);
    startTurnClock();
  }

  function setSidePanelTab(tab) {
    const tabs = ['log', 'settings', 'rules'];
    tabs.forEach(t => {
      const btn = document.getElementById(`side-tab-${t}`);
      const pane = document.getElementById(`side-pane-${t}`);
      if (btn) {
        btn.classList.toggle('active', t === tab);
        btn.setAttribute('aria-selected', t === tab ? 'true' : 'false');
      }
      if (pane) pane.classList.toggle('hidden', t !== tab);
    });
  }

  function toggleNavRail() {
    const collapsed = document.documentElement.classList.toggle('rail-collapsed');
    try { localStorage.setItem('lrp_rail_collapsed_v1', collapsed ? '1' : '0'); } catch (e) {}
  }

  // ── Papan Analisis Bebas (Free Sandbox + Live Progressive Ply) ────────────
  let sandboxCellEls = [];
  let sandboxFactorBtns = [];
  let sandboxMoves = [];
  let sandboxCursor = -1; // -1 = empty board before Turn 1
  let sandboxPickRedFac = null;
  let sandboxPickYelFac = null;
  let sandboxPreviewFac = null;
  let sandboxMaxDepth = IS_LOW_END ? 10 : 14;
  let sandboxEngineOn = true;
  let sandboxShowRun3 = false;
  let sandboxEvalReqId = 0;
  let sandboxWorker = null;
  let sandboxSearchInFlight = false;
  let sandboxActiveDepth = 0;
  let sandboxBestResult = null;
  let sandboxTopLines = [];
  let sandboxLastEvalRed = 0;
  const SANDBOX_TT_BITS = IS_HIGH_END ? 22 : (IS_LOW_END ? 18 : 20);

  function ensureSandboxWorker() {
    if (sandboxWorker) return sandboxWorker;
    const url = getWorkerBlobUrl();
    if (!url) return null;
    try {
      sandboxWorker = new Worker(url);
      sandboxWorker.onmessage = (e) => {
        const msg = e.data;
        if (!msg) return;
        if (msg.type === 'sandboxEvalHeartbeat') handleSandboxHeartbeat(msg);
        else if (msg.type === 'sandboxEvalProgress') handleSandboxEvalProgress(msg);
      };
      sandboxWorker.onerror = () => { sandboxWorker = null; sandboxSearchInFlight = false; };
      sandboxWorker.postMessage({ type: 'init', lowMemory: IS_LOW_END, ttBits: SANDBOX_TT_BITS });
      return sandboxWorker;
    } catch (e) {
      sandboxWorker = null;
      return null;
    }
  }

  function terminateSandboxWorker() {
    sandboxSearchInFlight = false;
    sandboxActiveDepth = 0;
    if (sandboxWorker) {
      sandboxWorker.terminate();
      sandboxWorker = null;
    }
  }

  function initSandboxDOM() {
    const gridEl = document.getElementById('sandbox-grid-container');
    if (gridEl && sandboxCellEls.length === 0) {
      const frag = document.createDocumentFragment();
      for (let r = 0; r < 9; r++) {
        for (let c = 0; c < 9; c++) {
          const cell = document.createElement('button');
          cell.type = 'button';
          cell.className = 'review-cell';
          cell.textContent = BOARD_DATA[r][c];
          cell.addEventListener('click', () => onSandboxCellClick(r, c));
          frag.appendChild(cell);
          sandboxCellEls.push(cell);
        }
      }
      gridEl.appendChild(frag);
    }
    const track = document.getElementById('sandbox-factor-track');
    if (track && sandboxFactorBtns.length === 0) {
      const frag = document.createDocumentFragment();
      for (let f = 1; f <= 9; f++) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'review-factor-btn';
        btn.innerHTML = `<span>${f}</span><div class="pawn-slot"></div>`;
        btn.addEventListener('click', () => onSandboxFactorClick(f));
        frag.appendChild(btn);
        sandboxFactorBtns.push(btn);
      }
      track.appendChild(frag);
    }
    populateAllBoardCoords();
  }

  function getSandboxStateAt(cursorIdx) {
    const g = createEmptyGrid();
    let rf = null, yf = null, redLeft = 16, yelLeft = 16, redWarns = 0, yelWarns = 0;
    const end = Math.min(cursorIdx, sandboxMoves.length - 1);
    for (let i = 0; i <= end; i++) {
      const m = sandboxMoves[i];
      if (m.isSkippedTurn || m.r === null || m.c === null) {
        if (m.player === RED) { redLeft = Math.max(0, redLeft - 1); redWarns += 2; }
        else { yelLeft = Math.max(0, yelLeft - 1); yelWarns += 2; }
      } else {
        g[m.r][m.c] = m.player;
        rf = m.redFactor;
        yf = m.yellowFactor;
        if (m.player === RED) redLeft = Math.max(0, redLeft - 1);
        else yelLeft = Math.max(0, yelLeft - 1);
      }
    }
    const nextTurn = end + 2; // 1 when end === -1
    const nextPlayer = (nextTurn % 2 === 1) ? RED : YELLOW;
    const win = check4InARow(g);
    const overByWarns = redWarns >= 3 || yelWarns >= 3;
    const overByMarks = redLeft <= 0 && yelLeft <= 0;
    const overByT20 = (end >= 0 && nextTurn === 21 && countRuns(g, RED, 3) !== countRuns(g, YELLOW, 3));
    return {
      grid: g,
      redFactor: rf,
      yellowFactor: yf,
      redLeft,
      yelLeft,
      redWarns,
      yelWarns,
      nextTurn,
      nextPlayer,
      isOvertime: nextTurn > 20,
      win,
      isGameOver: Boolean(win || overByWarns || overByMarks || overByT20)
    };
  }

  function stopSandboxWorker(forceTerminate = false) {
    sandboxEvalReqId++;
    if (sandboxWorker) {
      // If crunching a heavy ply (D9+), terminate immediately so new moves/back never wait for a long synchronous loop
      if (forceTerminate || (sandboxSearchInFlight && sandboxActiveDepth >= 9)) {
        terminateSandboxWorker();
      } else {
        sandboxWorker.postMessage({ type: 'stopSandbox' });
        sandboxSearchInFlight = false;
      }
    }
    const dot = document.getElementById('sandbox-engine-dot');
    if (dot) dot.classList.remove('thinking');
  }

  function cleanupSandboxView() {
    stopSandboxWorker(true);
    hidePVHover();
  }

  function syncSandboxDepthPillsUI() {
    if (typeof document.querySelectorAll !== 'function') return;
    document.querySelectorAll('.sandbox-dpill').forEach(btn => {
      btn.classList.toggle('active', parseInt(btn.dataset.sd, 10) === sandboxMaxDepth);
    });
  }

  function openFreeAnalysisBoard() {
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    initSandboxDOM();
    syncSandboxDepthPillsUI();
    showPageView('sandbox');
    renderSandboxView();
  }

  function openSandboxFromReview() {
    if (!currentReviewMatch || !Array.isArray(currentReviewMatch.moves)) {
      openFreeAnalysisBoard();
      return;
    }
    const endIdx = isWhatIfMode ? whatIfBaseStep : currentReviewStep;
    const baseMoves = (endIdx >= 0 ? currentReviewMatch.moves.slice(0, endIdx + 1) : []).map(m => ({
      turn: m.turn,
      player: m.player,
      r: m.r,
      c: m.c,
      val: m.val,
      product: m.product,
      redFactor: m.redFactor,
      yellowFactor: m.yellowFactor,
      isSkippedTurn: Boolean(m.isSkippedTurn)
    }));
    if (isWhatIfMode && Array.isArray(whatIfMovesTrail) && whatIfMovesTrail.length > 0) {
      let rf = baseMoves.length > 0 ? baseMoves[baseMoves.length - 1].redFactor : null;
      let yf = baseMoves.length > 0 ? baseMoves[baseMoves.length - 1].yellowFactor : null;
      whatIfMovesTrail.forEach(wm => {
        if (wm.player === RED) rf = wm.factor;
        else yf = wm.factor;
        baseMoves.push({
          turn: baseMoves.length + 1,
          player: wm.player,
          r: wm.r,
          c: wm.c,
          val: wm.val,
          product: wm.val,
          redFactor: rf,
          yellowFactor: yf,
          isSkippedTurn: false
        });
      });
    }
    sandboxMoves = baseMoves;
    sandboxCursor = sandboxMoves.length - 1;
    sandboxPickRedFac = null;
    sandboxPickYelFac = null;
    sandboxPreviewFac = null;
    sandboxBestResult = null;
    sandboxTopLines = [];
    openFreeAnalysisBoard();
    showToast(`Posisi Giliran ${Math.max(1, sandboxCursor + 1)} dibuka di Papan Analisis Bebas.`);
  }

  function closeFreeAnalysisBoard() {
    if (activePageView === 'sandbox') showPageView('play');
    else {
      cleanupSandboxView();
      const el = document.getElementById('sandbox-modal');
      if (el) el.classList.add('hidden');
    }
  }

  function resetSandboxBoard() {
    stopSandboxWorker();
    sandboxMoves = [];
    sandboxCursor = -1;
    sandboxPickRedFac = null;
    sandboxPickYelFac = null;
    sandboxPreviewFac = null;
    sandboxBestResult = null;
    sandboxTopLines = [];
    sandboxLastEvalRed = 0;
    playMoveSfx('move', true);
    renderSandboxView();
  }

  function undoSandboxMove() {
    if (sandboxCursor === -1 && (sandboxPickRedFac !== null || sandboxPickYelFac !== null)) {
      if (sandboxPickYelFac !== null) sandboxPickYelFac = null;
      else sandboxPickRedFac = null;
      renderSandboxView(false);
      return;
    }
    if (sandboxPreviewFac !== null) {
      sandboxPreviewFac = null;
      renderSandboxView(false);
      return;
    }
    if (sandboxCursor < 0) return;
    sandboxMoves = sandboxMoves.slice(0, sandboxCursor);
    sandboxCursor = sandboxMoves.length - 1;
    sandboxPreviewFac = null;
    playMoveSfx('move', true);
    renderSandboxView();
  }

  function stepSandbox(delta) {
    const next = Math.max(-1, Math.min(sandboxMoves.length - 1, sandboxCursor + delta));
    if (next === sandboxCursor) return;
    sandboxCursor = next;
    sandboxPickRedFac = null;
    sandboxPickYelFac = null;
    sandboxPreviewFac = null;
    playMoveSfx('move', true);
    renderSandboxView();
  }

  function jumpSandboxStep(idx) {
    const clamped = Math.max(-1, Math.min(sandboxMoves.length - 1, idx));
    if (clamped === sandboxCursor) return;
    sandboxCursor = clamped;
    sandboxPickRedFac = null;
    sandboxPickYelFac = null;
    sandboxPreviewFac = null;
    playMoveSfx('move', true);
    renderSandboxView();
  }

  function commitSandboxMove(moveObj) {
    // Branch cleanly if currently viewing an earlier step
    if (sandboxCursor < sandboxMoves.length - 1) {
      sandboxMoves = sandboxMoves.slice(0, sandboxCursor + 1);
    }
    sandboxMoves.push(moveObj);
    sandboxCursor = sandboxMoves.length - 1;
    sandboxPickRedFac = null;
    sandboxPickYelFac = null;
    sandboxPreviewFac = null;
    const st = getSandboxStateAt(sandboxCursor);
    playMoveSfx(moveObj.isSkippedTurn ? 'pass' : (st.win ? 'win' : 'move'));
    renderSandboxView();
  }

  function playSandboxPreset(rf, yf, r, c) {
    sandboxMoves = [];
    sandboxCursor = -1;
    commitSandboxMove({
      turn: 1, player: RED, r, c, val: BOARD_DATA[r][c],
      product: rf * yf, redFactor: rf, yellowFactor: yf
    });
  }

  function playSandboxStandstill() {
    const st = getSandboxStateAt(sandboxCursor);
    if (st.isGameOver || st.nextTurn <= 1) return;
    commitSandboxMove({
      turn: st.nextTurn, player: st.nextPlayer,
      r: null, c: null, val: null, product: null,
      redFactor: st.redFactor, yellowFactor: st.yellowFactor,
      isSkippedTurn: true
    });
  }

  function onSandboxFactorClick(f) {
    const st = getSandboxStateAt(sandboxCursor);
    if (st.isGameOver) return;

    if (st.nextTurn === 1) {
      if (sandboxPickRedFac === null) {
        sandboxPickRedFac = f;
      } else if (sandboxPickYelFac === null) {
        const prod = sandboxPickRedFac * f;
        if (getEmptyCellsForProduct(prod, st.grid).length === 0) {
          showToast(`Hasil kali ${prod} tidak tersedia.`);
          return;
        }
        sandboxPickYelFac = f;
      } else {
        sandboxPickRedFac = f;
        sandboxPickYelFac = null;
      }
      playBeep(540, 0.06);
      renderSandboxView(false);
      return;
    }

    const curFac = st.nextPlayer === RED ? st.redFactor : st.yellowFactor;
    if (f === curFac) {
      showToast('Faktor harus pindah ke angka berbeda.');
      return;
    }
    const oppFac = st.nextPlayer === RED ? st.yellowFactor : st.redFactor;
    const prod = f * oppFac;
    if (getEmptyCellsForProduct(prod, st.grid).length === 0) {
      showToast(`Semua kotak ${prod} sudah terisi.`);
      return;
    }
    sandboxPreviewFac = (sandboxPreviewFac === f) ? null : f;
    playBeep(560, 0.06);
    renderSandboxView(false);
  }

  function onSandboxCellClick(r, c) {
    const st = getSandboxStateAt(sandboxCursor);
    if (st.isGameOver) {
      showToast('Posisi sudah berakhir. Klik Batal 1 atau Ulang.');
      return;
    }
    if (st.grid[r][c] !== EMPTY) return;
    const val = BOARD_DATA[r][c];

    if (st.nextTurn === 1) {
      if (sandboxPickRedFac !== null && sandboxPickYelFac !== null) {
        if (val !== sandboxPickRedFac * sandboxPickYelFac) {
          showToast(`Pilih kotak bernilai ${sandboxPickRedFac * sandboxPickYelFac}.`);
          return;
        }
        commitSandboxMove({
          turn: 1, player: RED, r, c, val, product: val,
          redFactor: sandboxPickRedFac, yellowFactor: sandboxPickYelFac
        });
        return;
      }
      // Convenience: clicking any empty cell directly on Turn 1 picks its best factor pair automatically
      let bestPair = null;
      for (let f1 = 1; f1 <= 9; f1++) {
        if (val % f1 !== 0) continue;
        const f2 = val / f1;
        if (f2 < 1 || f2 > 9) continue;
        if (!bestPair || f1 > bestPair[0]) bestPair = [f1, f2];
      }
      if (bestPair) {
        commitSandboxMove({
          turn: 1, player: RED, r, c, val, product: val,
          redFactor: bestPair[0], yellowFactor: bestPair[1]
        });
      }
      return;
    }

    const curFac = st.nextPlayer === RED ? st.redFactor : st.yellowFactor;
    const oppFac = st.nextPlayer === RED ? st.yellowFactor : st.redFactor;
    if (val % oppFac !== 0) {
      showToast(`Kotak ${val} bukan kelipatan faktor lawan (${oppFac}).`);
      return;
    }
    const reqFac = val / oppFac;
    if (reqFac < 1 || reqFac > 9 || reqFac === curFac) {
      showToast(`Kotak ${val} tidak bisa dicapai dari faktor saat ini.`);
      return;
    }
    if (sandboxPreviewFac !== null && reqFac !== sandboxPreviewFac) {
      sandboxPreviewFac = reqFac;
    }
    const nrf = st.nextPlayer === RED ? reqFac : st.redFactor;
    const nyf = st.nextPlayer === YELLOW ? reqFac : st.yellowFactor;
    commitSandboxMove({
      turn: st.nextTurn, player: st.nextPlayer, r, c, val,
      product: val, redFactor: nrf, yellowFactor: nyf
    });
  }

  function playSandboxBestMove() {
    const st = getSandboxStateAt(sandboxCursor);
    if (st.isGameOver) { showToast('Posisi sudah selesai.'); return; }
    if (st.nextTurn === 1) {
      playSandboxPreset(4, 1, 4, 3);
      return;
    }
    if (!sandboxBestResult) {
      showToast('Apex masih menghitung langkah terbaik...');
      return;
    }
    if (sandboxBestResult.isStandingExploit) {
      playSandboxStandstill();
      return;
    }
    if (!sandboxBestResult.cell) return;
    const f = sandboxBestResult.factor;
    const r = sandboxBestResult.cell.r, c = sandboxBestResult.cell.c;
    const nrf = st.nextPlayer === RED ? f : st.redFactor;
    const nyf = st.nextPlayer === YELLOW ? f : st.yellowFactor;
    commitSandboxMove({
      turn: st.nextTurn, player: st.nextPlayer, r, c, val: BOARD_DATA[r][c],
      product: BOARD_DATA[r][c], redFactor: nrf, yellowFactor: nyf
    });
  }

  function setSandboxMaxDepth(d) {
    sandboxMaxDepth = Math.max(6, Math.min(20, parseInt(d, 10) || 14));
    syncSandboxDepthPillsUI();
    if (activePageView === 'sandbox') {
      const st = getSandboxStateAt(sandboxCursor);
      if (!st.isGameOver && st.nextTurn >= 2 && sandboxEngineOn) {
        triggerSandboxEval(st);
      }
    }
  }

  function toggleSandboxEngine() {
    sandboxEngineOn = !sandboxEngineOn;
    const btn = document.getElementById('btn-sandbox-engine-toggle');
    if (btn) {
      btn.classList.toggle('active', sandboxEngineOn);
      btn.textContent = sandboxEngineOn ? 'Aktif' : 'Mati';
    }
    if (!sandboxEngineOn) {
      stopSandboxWorker();
      const rd = document.getElementById('sandbox-depth-readout');
      if (rd) rd.textContent = 'Mesin dijeda';
      const pill = document.getElementById('sandbox-ply-pill');
      if (pill) { pill.textContent = 'Dijeda'; pill.classList.add('is-idle'); }
    } else {
      const st = getSandboxStateAt(sandboxCursor);
      if (!st.isGameOver && st.nextTurn >= 2) triggerSandboxEval(st);
    }
  }

  function toggleSandboxRun3() {
    sandboxShowRun3 = !sandboxShowRun3;
    const btn = document.getElementById('btn-sandbox-run3');
    if (btn) btn.classList.toggle('active', sandboxShowRun3);
    renderSandboxView(false);
  }

  function updateSandboxEvalBar(evRed) {
    sandboxLastEvalRed = evRed;
    const redPct = evalToBarRedPct(evRed);
    const yelPct = 100 - redPct;
    const yelBar = document.getElementById('sandbox-eval-bar-yellow');
    const scEl = document.getElementById('sandbox-eval-score');
    const pill = document.getElementById('sandbox-eval-pill');
    const fmt = formatEvalScore(evRed);
    if (yelBar) yelBar.style.height = `${yelPct.toFixed(1)}%`;
    if (scEl) scEl.textContent = fmt;
    if (pill) {
      pill.textContent = fmt;
      pill.classList.toggle('is-red', evRed >= 600);
      pill.classList.toggle('is-yel', evRed <= -600);
    }
  }

  function renderSandboxMoveStrip() {
    const track = document.getElementById('sandbox-move-strip-track');
    if (!track) return;
    if (sandboxMoves.length === 0) {
      track.innerHTML = '<span style="font-size:11px; color:var(--ink-muted); padding:0 8px;">Papan kosong · belum ada langkah</span>';
      return;
    }
    const items = [];
    for (let i = 0; i < sandboxMoves.length; i++) {
      const m = sandboxMoves[i];
      const numPrefix = (i % 2 === 0) ? `<span class="mstrip-num">${Math.floor(i / 2) + 1}.</span>` : '';
      const label = (m.isSkippedTurn || m.r === null) ? 'Diam' : fmtCoord(m.r, m.c);
      const act = (i === sandboxCursor) ? ' is-active' : '';
      items.push(`<button type="button" class="mstrip-item${act}" onclick="jumpSandboxStep(${i})">${numPrefix}<span>${label}</span></button>`);
    }
    track.innerHTML = items.join('');
    const activeEl = track.querySelector('.mstrip-item.is-active');
    if (activeEl && typeof activeEl.scrollIntoView === 'function') {
      activeEl.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  }

  function renderSandboxBestArrow(st, bestMv) {
    const svg = document.getElementById('sandbox-board-svg');
    if (!svg) return;
    if (!bestMv || bestMv.isStandingExploit || !bestMv.cell || st.isGameOver) {
      svg.innerHTML = '';
      return;
    }
    const last = sandboxCursor >= 0 ? sandboxMoves[sandboxCursor] : null;
    const fromR = (last && last.r !== null) ? last.r : 4;
    const fromC = (last && last.c !== null) ? last.c : 4;
    const toR = bestMv.cell.r, toC = bestMv.cell.c;
    if (fromR === toR && fromC === toC) { svg.innerHTML = ''; return; }
    const x1 = fromC * 100 + 50, y1 = fromR * 100 + 50;
    const x2 = toC * 100 + 50, y2 = toR * 100 + 50;
    svg.innerHTML = `<defs><marker id="sb-arrow-green" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="4.2" markerHeight="4.2" orient="auto-start-reverse"><path d="M 0 1 L 10 5 L 0 9 z" fill="#2d9a6e"/></marker></defs>` +
      makeSvgArrow(x1, y1, x2, y2, '#2d9a6e', 'sb-arrow-green', false, 10, 0.82);
  }

  function fmtSandboxTarget(d) {
    return d >= 20 ? '∞' : `D${d}`;
  }

  function triggerSandboxEval(st) {
    stopSandboxWorker();
    if (!sandboxEngineOn || st.isGameOver || st.nextTurn < 2 || !st.redFactor || !st.yellowFactor) return;
    sandboxEvalReqId++;
    const myId = sandboxEvalReqId;
    sandboxSearchInFlight = true;
    sandboxActiveDepth = 4;
    const curFac = st.nextPlayer === RED ? st.redFactor : st.yellowFactor;
    const oppFac = st.nextPlayer === RED ? st.yellowFactor : st.redFactor;
    const curWarns = st.nextPlayer === RED ? st.redWarns : st.yelWarns;
    const targetLbl = fmtSandboxTarget(sandboxMaxDepth);

    const dot = document.getElementById('sandbox-engine-dot');
    const rd = document.getElementById('sandbox-depth-readout');
    const nd = document.getElementById('sandbox-nodes-readout');
    const pill = document.getElementById('sandbox-ply-pill');
    if (dot) dot.classList.add('thinking');
    if (rd) rd.textContent = `Membaca: 4 ply → ${targetLbl}...`;
    if (nd) nd.textContent = `TT ${SANDBOX_TT_BITS === 22 ? '75 MB' : (SANDBOX_TT_BITS === 20 ? '18 MB' : '4.7 MB')} · memulai pencarian...`;
    if (pill) { pill.textContent = `Membaca · D4 / ${targetLbl}`; pill.classList.remove('is-idle'); }

    const params = {
      grid: cloneGrid(st.grid),
      player: st.nextPlayer,
      curFac,
      oppFac,
      turnCount: st.nextTurn,
      redMarksLeft: st.redLeft,
      yellowMarksLeft: st.yelLeft,
      isOvertime: st.isOvertime,
      canStandingExploit: curWarns === 0,
      maxDepth: sandboxMaxDepth
    };

    const w = ensureSandboxWorker();
    if (!w) {
      configureMemory(false);
      const res = findBestMove(Object.assign({}, params, { maxDepth: Math.min(7, sandboxMaxDepth), timeLimitMs: 1200, clearTT: true, useBook: false }));
      handleSandboxEvalProgress({ id: myId, depth: res ? res.depth : 0, targetDepth: sandboxMaxDepth, done: true, result: res, topLines: res ? [res] : [], cumNodes: res ? res.nodes : 0, nps: 0 });
      return;
    }
    w.postMessage({ type: 'sandboxEval', id: myId, params });
  }

  function handleSandboxHeartbeat(msg) {
    if (msg.id !== sandboxEvalReqId || activePageView !== 'sandbox') return;
    const d = msg.depth || sandboxActiveDepth || 4;
    sandboxActiveDepth = d;
    const targetLbl = fmtSandboxTarget(msg.targetDepth || sandboxMaxDepth);
    const rd = document.getElementById('sandbox-depth-readout');
    const nd = document.getElementById('sandbox-nodes-readout');
    const pill = document.getElementById('sandbox-ply-pill');
    const mvProg = msg.totalMoves ? ` · langkah ${msg.moveIdx}/${msg.totalMoves}` : '';
    const npsTxt = msg.nps ? ` · ${formatNodes(msg.nps)}/dtk` : '';
    if (rd) rd.textContent = `Membaca: ${d} ply (D${d} / ${targetLbl})...`;
    if (nd) nd.textContent = `${formatNodes(msg.cumNodes || 0)} node${npsTxt}${mvProg}`;
    if (pill) {
      pill.textContent = `Membaca D${d}/${targetLbl} (${d} ply)`;
      pill.classList.remove('is-idle');
    }
  }

  function handleSandboxEvalProgress(msg) {
    if (msg.id !== sandboxEvalReqId || activePageView !== 'sandbox') return;
    const st = getSandboxStateAt(sandboxCursor);
    const d = msg.depth || 0;
    const targetD = msg.targetDepth || sandboxMaxDepth;
    const targetLbl = fmtSandboxTarget(targetD);
    const isDone = Boolean(msg.done);
    const nodes = msg.cumNodes || (msg.result && msg.result.nodes) || 0;
    const npsTxt = msg.nps ? ` · ${formatNodes(msg.nps)}/dtk` : '';

    sandboxActiveDepth = d;
    if (isDone) sandboxSearchInFlight = false;
    sandboxBestResult = msg.result || sandboxBestResult;
    sandboxTopLines = Array.isArray(msg.topLines) ? msg.topLines : [];

    const dot = document.getElementById('sandbox-engine-dot');
    const rd = document.getElementById('sandbox-depth-readout');
    const nd = document.getElementById('sandbox-nodes-readout');
    const pill = document.getElementById('sandbox-ply-pill');
    if (dot) dot.classList.toggle('thinking', !isDone);
    if (rd) rd.textContent = isDone ? `Selesai: ${d} ply (D${d})` : `Membaca: ${d} ply (D${d} / ${targetLbl})...`;
    if (nd) nd.textContent = `${formatNodes(nodes)} node${npsTxt} · ${isDone ? 'Target tercapai' : `Lanjut ke D${d + 1}...`}`;
    if (pill) {
      pill.textContent = isDone ? `D${d} · ${d} ply` : `Membaca D${d}/${targetLbl} (${d} ply)`;
      pill.classList.toggle('is-idle', false);
    }

    if (sandboxBestResult) {
      const evRed = st.nextPlayer === RED ? sandboxBestResult.score : -sandboxBestResult.score;
      updateSandboxEvalBar(evRed);
      renderSandboxBestPanel(st, sandboxBestResult, sandboxTopLines, d);
      renderSandboxBestCellHighlight(sandboxBestResult);
      renderSandboxBestArrow(st, sandboxBestResult);
    }
  }

  function renderSandboxBestCellHighlight(bestMv) {
    for (let i = 0; i < sandboxCellEls.length; i++) {
      sandboxCellEls[i].classList.remove('is-best-rec');
    }
    if (bestMv && !bestMv.isStandingExploit && bestMv.cell) {
      const idx = bestMv.cell.r * 9 + bestMv.cell.c;
      if (sandboxCellEls[idx]) sandboxCellEls[idx].classList.add('is-best-rec');
    }
  }

  function renderSandboxBestPanel(st, bestMv, topLines, depth) {
    const box = document.getElementById('sandbox-best-box');
    const lbl = document.getElementById('sandbox-best-label');
    const depEl = document.getElementById('sandbox-best-depth');
    const mvTxt = document.getElementById('sandbox-best-move-text');
    const intEl = document.getElementById('sandbox-best-intent');
    const pvEl = document.getElementById('sandbox-pv-line');
    const altEl = document.getElementById('sandbox-alt-lines');
    if (!box || !bestMv) return;

    box.classList.remove('hidden');
    const sideTxt = st.nextPlayer === RED ? 'Merah' : 'Kuning';
    const curFac = st.nextPlayer === RED ? st.redFactor : st.yellowFactor;
    const oppFac = st.nextPlayer === RED ? st.yellowFactor : st.redFactor;
    if (lbl) lbl.textContent = `Saran Apex (${sideTxt}):`;
    if (depEl) depEl.textContent = `D${depth || bestMv.depth || '?'}`;

    if (bestMv.isStandingExploit) {
      if (mvTxt) mvTxt.textContent = 'Diam (Tahan Pion Faktor, +2 bobot)';
      if (intEl) intEl.textContent = 'Semua langkah biasa kalah; menahan posisi menyelamatkan laga.';
      if (pvEl) pvEl.innerHTML = '';
      if (altEl) altEl.innerHTML = '';
      return;
    }

    const r = bestMv.cell.r, c = bestMv.cell.c;
    const val = BOARD_DATA[r][c];
    if (mvTxt) mvTxt.textContent = `Faktor ${curFac}→${bestMv.factor} (${bestMv.factor}×${oppFac}=${val}) di ${fmtCoord(r, c)}`;
    if (intEl) {
      const rAfter = st.nextPlayer === RED ? Math.max(0, st.redLeft - 1) : st.redLeft;
      const yAfter = st.nextPlayer === YELLOW ? Math.max(0, st.yelLeft - 1) : st.yelLeft;
      intEl.textContent = sanitizeLegacyCoords(describeMoveIntent(st.grid, st.nextPlayer, curFac, oppFac, bestMv.factor, r, c, st.nextTurn, rAfter, yAfter, st.isOvertime));
    }

    if (pvEl) {
      const pv = Array.isArray(bestMv.pv) ? bestMv.pv : [];
      pvEl.innerHTML = pv.slice(0, 6).map((step, i) => {
        const cls = step.player === RED ? 'pv-red' : 'pv-yel';
        const sLbl = step.player === RED ? 'M' : 'K';
        return `<span class="pv-pill ${cls}">${i + 1}. ${sLbl} ${step.factor}→${step.product} ${fmtCoord(step.r, step.c)}</span>`;
      }).join('');
    }

    if (altEl) {
      const alts = (topLines || []).slice(1, 3);
      if (alts.length === 0) {
        altEl.innerHTML = '';
      } else {
        altEl.innerHTML = alts.map(line => {
          const evR = st.nextPlayer === RED ? line.score : -line.score;
          const scCls = evR >= 600 ? 'is-red' : (evR <= -600 ? 'is-yel' : '');
          const pv = (line.pv && line.pv.length ? line.pv : [{ factor: line.factor, product: line.product, r: line.cell.r, c: line.cell.c, player: st.nextPlayer }]).slice(0, 5);
          const pills = pv.map((s, idx) => `<span class="pv-pill ${s.player === RED ? 'pv-red' : 'pv-yel'}">${idx + 1}. ${s.player === RED ? 'M' : 'K'} ${s.factor}→${s.product} ${fmtCoord(s.r, s.c)}</span>`).join('');
          return `<div class="alt-line-row"><span class="alt-score mono ${scCls}">${formatEvalScore(evR)}</span><div class="alt-pills">${pills}</div></div>`;
        }).join('');
      }
    }
  }

  function renderSandboxView(retriggerEval = true) {
    initSandboxDOM();
    const st = getSandboxStateAt(sandboxCursor);
    const last = sandboxCursor >= 0 ? sandboxMoves[sandboxCursor] : null;
    const red3 = countRuns(st.grid, RED, 3);
    const yel3 = countRuns(st.grid, YELLOW, 3);

    const redStats = document.getElementById('sandbox-red-stats');
    const yelStats = document.getElementById('sandbox-yel-stats');
    if (redStats) redStats.textContent = `${st.redLeft} pion · ${red3} deret 3${st.redWarns ? ` · ${st.redWarns}/3 bobot` : ''}`;
    if (yelStats) yelStats.textContent = `${st.yelLeft} pion · ${yel3} deret 3${st.yelWarns ? ` · ${st.yelWarns}/3 bobot` : ''}`;

    const undoBtn = document.getElementById('btn-sandbox-undo');
    if (undoBtn) undoBtn.disabled = (sandboxCursor < 0 && sandboxPickRedFac === null && sandboxPickYelFac === null && sandboxPreviewFac === null);
    const playBestBtn = document.getElementById('btn-sandbox-play-best');
    if (playBestBtn) playBestBtn.disabled = st.isGameOver;
    const vsBotBtn = document.getElementById('btn-sandbox-vs-bot');
    if (vsBotBtn) vsBotBtn.disabled = (st.isGameOver || st.nextTurn < 2);
    const standBtn = document.getElementById('btn-sandbox-standstill');
    if (standBtn) standBtn.classList.toggle('hidden', st.isGameOver || st.nextTurn < 2);
    const presetsBox = document.getElementById('sandbox-opening-presets');
    if (presetsBox) presetsBox.classList.toggle('hidden', st.nextTurn !== 1);

    // Threat gaps & 3-in-a-row sets
    const threats = getThreatLines(st.grid, RED).concat(getThreatLines(st.grid, YELLOW));
    const gapSet = new Set();
    threats.forEach(t => { if (t.gap) gapSet.add(`${t.gap.r}_${t.gap.c}`); });
    const run3Set = new Set();
    if (sandboxShowRun3) {
      [RED, YELLOW].forEach(pl => {
        for (let r = 0; r < 9; r++) {
          for (let c = 0; c < 9; c++) {
            for (let d = 0; d < 4; d++) {
              const dr = DIRECTIONS[d][0], dc = DIRECTIONS[d][1];
              const er = r + 2 * dr, ec = c + 2 * dc;
              if (er >= 0 && er < 9 && ec >= 0 && ec < 9 &&
                  st.grid[r][c] === pl && st.grid[r + dr][c + dc] === pl && st.grid[er][ec] === pl) {
                run3Set.add(`${r}_${c}`); run3Set.add(`${r + dr}_${c + dc}`); run3Set.add(`${er}_${ec}`);
              }
            }
          }
        }
      });
    }
    const winSet = new Set(st.win ? st.win.line.map(pt => `${pt.r}_${pt.c}`) : []);

    // Reachable squares
    const reachSet = new Set();
    if (!st.isGameOver) {
      if (st.nextTurn === 1) {
        if (sandboxPickRedFac !== null && sandboxPickYelFac !== null) {
          const prod = sandboxPickRedFac * sandboxPickYelFac;
          getEmptyCellsForProduct(prod, st.grid).forEach(pt => reachSet.add(`${pt.r}_${pt.c}`));
        }
      } else {
        const curFac = st.nextPlayer === RED ? st.redFactor : st.yellowFactor;
        const oppFac = st.nextPlayer === RED ? st.yellowFactor : st.redFactor;
        const factorsToCheck = sandboxPreviewFac !== null ? [sandboxPreviewFac] : [1, 2, 3, 4, 5, 6, 7, 8, 9];
        factorsToCheck.forEach(f => {
          if (f === curFac) return;
          getEmptyCellsForProduct(f * oppFac, st.grid).forEach(pt => reachSet.add(`${pt.r}_${pt.c}`));
        });
      }
    }

    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        const cell = sandboxCellEls[r * 9 + c];
        const v = st.grid[r][c];
        const key = `${r}_${c}`;
        cell.className = 'review-cell';
        if (v === RED) cell.classList.add('is-red');
        else if (v === YELLOW) cell.classList.add('is-yellow');
        if (last && last.r === r && last.c === c) cell.classList.add('is-active');
        if (winSet.has(key)) cell.classList.add('is-win');
        if (gapSet.has(key) && v === EMPTY) cell.classList.add('is-gap');
        if (run3Set.has(key)) cell.classList.add('is-run3');
        if (reachSet.has(key)) cell.classList.add('is-reachable');
      }
    }

    // Factor track
    const dispRed = st.nextTurn === 1 ? sandboxPickRedFac : (sandboxPreviewFac !== null && st.nextPlayer === RED ? sandboxPreviewFac : st.redFactor);
    const dispYel = st.nextTurn === 1 ? sandboxPickYelFac : (sandboxPreviewFac !== null && st.nextPlayer === YELLOW ? sandboxPreviewFac : st.yellowFactor);
    for (let f = 1; f <= 9; f++) {
      const btn = sandboxFactorBtns[f - 1];
      const slot = btn.querySelector('.pawn-slot');
      slot.innerHTML = '';
      btn.classList.remove('is-red-pawn', 'is-yel-pawn', 'is-locked');
      if (dispRed === f) { slot.innerHTML += '<span class="pawn-token red"></span>'; btn.classList.add('is-red-pawn'); }
      if (dispYel === f) { slot.innerHTML += '<span class="pawn-token yellow"></span>'; btn.classList.add('is-yel-pawn'); }
    }

    const roleLbl = document.getElementById('sandbox-factor-role-label');
    const facStatus = document.getElementById('sandbox-factors-status');
    const turnBadge = document.getElementById('sandbox-turn-badge');
    const msgEl = document.getElementById('sandbox-status-msg');
    if (facStatus) facStatus.textContent = `Merah: ${dispRed || '-'} × Kuning: ${dispYel || '-'}${(dispRed && dispYel) ? ` = ${dispRed * dispYel}` : ''}`;

    if (st.isGameOver) {
      let overTxt = 'Permainan selesai.';
      if (st.win) overTxt = `${st.win.winner === RED ? 'Merah' : 'Kuning'} menang lewat 4 pion beruntun!`;
      else if (st.redWarns >= 3) overTxt = 'Merah mencapai 3 bobot pelanggaran (Kuning menang).';
      else if (st.yelWarns >= 3) overTxt = 'Kuning mencapai 3 bobot pelanggaran (Merah menang).';
      else overTxt = `Tiebreak deret tiga: Merah ${red3} - Kuning ${yel3}.`;
      if (roleLbl) roleLbl.textContent = 'POSISI SELESAI';
      if (turnBadge) turnBadge.textContent = `Selesai · Giliran ${Math.max(1, st.nextTurn - 1)}`;
      if (msgEl) msgEl.textContent = overTxt;
      stopSandboxWorker();
      const bestBox = document.getElementById('sandbox-best-box');
      if (bestBox) bestBox.classList.add('hidden');
      renderSandboxBestArrow(st, null);
      const pill = document.getElementById('sandbox-ply-pill');
      if (pill) { pill.textContent = 'Selesai'; pill.classList.add('is-idle'); }
      const rd = document.getElementById('sandbox-depth-readout');
      if (rd) rd.textContent = overTxt;
      const nd = document.getElementById('sandbox-nodes-readout');
      if (nd) nd.textContent = 'Klik Batal 1 atau Ulang untuk lanjut menguji.';
      if (st.win) updateSandboxEvalBar(st.win.winner === RED ? 1000000 : -1000000);
    } else if (st.nextTurn === 1) {
      if (roleLbl) {
        roleLbl.textContent = sandboxPickRedFac === null ? 'GILIRAN 1 · PILIH FAKTOR MERAH'
          : (sandboxPickYelFac === null ? 'GILIRAN 1 · PILIH FAKTOR KUNING' : `GILIRAN 1 · KLIK KOTAK ${sandboxPickRedFac * sandboxPickYelFac}`);
      }
      if (turnBadge) turnBadge.textContent = 'Giliran 1 · Merah (Pembuka)';
      if (msgEl) msgEl.textContent = 'Pilih 2 faktor di bawah, klik preset pembukaan cepat, atau langsung klik kotak mana saja di papan.';
      stopSandboxWorker();
      sandboxBestResult = null;
      sandboxTopLines = [];
      const bestBox = document.getElementById('sandbox-best-box');
      if (bestBox) bestBox.classList.add('hidden');
      renderSandboxBestArrow(st, null);
      updateSandboxEvalBar(0);
      const pill = document.getElementById('sandbox-ply-pill');
      if (pill) { pill.textContent = 'Siap · 0 ply'; pill.classList.add('is-idle'); }
      const rd = document.getElementById('sandbox-depth-readout');
      if (rd) rd.textContent = 'Menunggu pembukaan';
      const nd = document.getElementById('sandbox-nodes-readout');
      if (nd) nd.textContent = 'Pilih pembukaan untuk mulai analisis langsung';
    } else {
      const sideTxt = st.nextPlayer === RED ? 'Merah' : 'Kuning';
      const lockedFac = st.nextPlayer === RED ? st.yellowFactor : st.redFactor;
      if (roleLbl) roleLbl.textContent = `GILIRAN ${sideTxt.toUpperCase()} · KUNCI ${lockedFac}`;
      if (turnBadge) turnBadge.textContent = `Giliran ${st.nextTurn} · ${sideTxt}${st.isOvertime ? ' (Penentuan)' : ''}`;
      if (msgEl) msgEl.textContent = `Klik langsung angka bertitik hijau di papan untuk menjalankan langkah ${sideTxt}.`;
      if (retriggerEval) {
        sandboxBestResult = null;
        sandboxTopLines = [];
        renderSandboxBestArrow(st, null);
        if (sandboxEngineOn) triggerSandboxEval(st);
      } else if (sandboxBestResult) {
        renderSandboxBestCellHighlight(sandboxBestResult);
        renderSandboxBestArrow(st, sandboxBestResult);
      }
    }

    renderSandboxMoveStrip();
  }

  function continueSandboxVsBot() {
    const st = getSandboxStateAt(sandboxCursor);
    if (st.isGameOver || st.nextTurn < 2) {
      showToast('Mainkan minimal 1 langkah pembukaan dulu.');
      return;
    }
    closeFreeAnalysisBoard();
    gameMode = 'ai';
    document.getElementById('btn-mode-ai').classList.add('active');
    document.getElementById('btn-mode-pvp').classList.remove('active');

    restartGame();
    ensureGameWorker();
    isGameStarted = true;
    hideStartOverlay();
    aiStartedAsRed = (st.nextPlayer === YELLOW);
    updatePlayerLabels();

    grid = cloneGrid(st.grid);
    redFactor = st.redFactor;
    yellowFactor = st.yellowFactor;
    currentPlayer = st.nextPlayer;
    turnCount = st.nextTurn;
    redMarksLeft = st.redLeft;
    yellowMarksLeft = st.yelLeft;
    redWarnings = st.redWarns;
    yellowWarnings = st.yelWarns;
    isOvertime = st.isOvertime;
    pendingFirstTurnStage = 'place_mark';
    const last = sandboxMoves[sandboxCursor];
    lastMoveCoord = (last && last.r !== null) ? { r: last.r, c: last.c } : null;

    document.getElementById('move-log').innerHTML = '';
    logEvent(`<strong>Papan Bebas:</strong> dilanjutkan dari Giliran ${st.nextTurn} melawan ${escapeHtml(getBotShortName())}.`);
    updateUI();
    showToast(`Melanjutkan posisi Giliran ${st.nextTurn} melawan ${getBotShortName()}.`);
    startTurnClock();
  }

  function copySandboxCode() {
    if (sandboxCursor < 0) { showToast('Belum ada langkah untuk disalin.'); return; }
    const tokens = sandboxMoves.slice(0, sandboxCursor + 1).map(m => {
      if (m.isSkippedTurn || m.r === null) return 'PASS';
      return `${m.redFactor}x${m.yellowFactor}@${m.r + 1}${m.c + 1}`;
    });
    const code = 'LRP1:' + tokens.join(' ');
    const inp = document.getElementById('sandbox-code-input');
    if (inp) inp.value = code;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(code).then(() => showToast('Kode posisi LRP1 disalin.')).catch(() => showToast('Kode ditampilkan di kolom input.'));
    } else {
      showToast('Kode ditampilkan di kolom input.');
    }
  }

  function loadSandboxCode() {
    const inp = document.getElementById('sandbox-code-input');
    const raw = inp ? inp.value.trim() : '';
    if (!raw) { showToast('Tempel kode LRP1:... dulu.'); return; }
    // Normalize chess coords like @D5 to @54 so both LRP1:4x1@D5 and LRP1:4x1@54 work!
    const normalized = raw.replace(/@([A-Ia-i])([1-9])\b/g, (_, colCh, rowCh) => {
      const colIdx = colCh.toUpperCase().charCodeAt(0) - 64;
      return `@${rowCh}${colIdx}`;
    });
    const decoded = decodeMatchCompactCode(normalized);
    if (!decoded || !decoded.moves || decoded.moves.length === 0) {
      showToast('Format kode LRP1 tidak valid.');
      return;
    }
    sandboxMoves = decoded.moves.map(m => ({
      turn: m.turn,
      player: m.player,
      r: m.r,
      c: m.c,
      val: m.val,
      product: m.product,
      redFactor: m.redFactor,
      yellowFactor: m.yellowFactor,
      isSkippedTurn: Boolean(m.isSkippedTurn)
    }));
    sandboxCursor = sandboxMoves.length - 1;
    sandboxPickRedFac = null;
    sandboxPickYelFac = null;
    sandboxPreviewFac = null;
    playMoveSfx('move', true);
    renderSandboxView();
    showToast(`${sandboxMoves.length} langkah dimuat ke Papan Analisis Bebas.`);
  }

  const PAGE_VIEWS = {
    play: 'main-board-view',
    sandbox: 'sandbox-modal',
    history: 'history-modal',
    review: 'game-review-modal',
    puzzles: 'puzzles-modal',
    openings: 'opening-book-modal',
    academy: 'academy-modal'
  };
  const RAIL_VIEW_BTNS = {
    play: 'rail-btn-play',
    sandbox: 'rail-btn-sandbox',
    history: 'rail-btn-history',
    review: 'rail-btn-history',
    puzzles: 'rail-btn-puzzles',
    openings: 'rail-btn-openings',
    academy: 'rail-btn-academy'
  };
  let activePageView = 'play';
  let isRestoringNavHistory = false;
  let lastNavStateKey = 'play||||';

  function buildNavState(view) {
    const v = PAGE_VIEWS[view] ? view : 'play';
    let sub = '';
    let matchId = '';
    let lessonId = '';
    if (v === 'history') sub = activeHistoryTab || 'olympiad';
    else if (v === 'puzzles') sub = activeTrainingTab || 'puzzles';
    else if (v === 'openings') sub = activeOpeningTab || 'book';
    else if (v === 'review') matchId = currentReviewMatch ? String(currentReviewMatch.id) : '';
    else if (v === 'academy') {
      const lessonVisible = document.getElementById('academy-lesson-view') &&
        !document.getElementById('academy-lesson-view').classList.contains('hidden');
      lessonId = (lessonVisible && academyLessonId) ? String(academyLessonId) : '';
    }
    return { lrpNav: 1, view: v, sub, matchId, lessonId };
  }

  function navStateKey(st) {
    return `${st.view}|${st.sub || ''}|${st.matchId || ''}|${st.lessonId || ''}`;
  }

  function pushNavState(view, replace = false) {
    if (isRestoringNavHistory) return;
    const st = buildNavState(view);
    const key = navStateKey(st);
    if (!replace && key === lastNavStateKey) return;
    lastNavStateKey = key;
    try {
      if (typeof window !== 'undefined' && window.history) {
        if (replace && typeof window.history.replaceState === 'function') {
          window.history.replaceState(st, '');
        } else if (typeof window.history.pushState === 'function') {
          window.history.pushState(st, '');
        }
      }
    } catch (e) { /* noop on restricted origins */ }
  }

  function handleNavPopState(e) {
    const st = (e && e.state && e.state.lrpNav) ? e.state : { lrpNav: 1, view: 'play', sub: '', matchId: '', lessonId: '' };
    isRestoringNavHistory = true;
    try {
      // Close any open small popup modal first
      ['forfeit-modal', 'lrp-confirm-modal', 'lrp-edit-note-modal', 'lrp-export-modal', 'lrp-import-modal', 'lrp-share-modal', 'game-over-modal'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.classList.add('hidden');
      });

      const v = st.view || 'play';
      if (v === 'play') {
        showPageView('play');
      } else if (v === 'sandbox') {
        openFreeAnalysisBoard();
      } else if (v === 'history') {
        openHistoryModal(st.sub || null);
      } else if (v === 'review') {
        if (st.matchId) openGameReview(st.matchId);
        else openHistoryModal();
      } else if (v === 'puzzles') {
        openPuzzlesModal(st.sub || 'puzzles');
      } else if (v === 'openings') {
        openOpeningBookModal(st.sub || 'book');
      } else if (v === 'academy') {
        initAcademyBoardDOM();
        showPageView('academy');
        if (st.lessonId) openAcademyLesson(st.lessonId);
        else showAcademyRoadmap();
      } else {
        showPageView('play');
      }
      lastNavStateKey = navStateKey(buildNavState(activePageView));
    } finally {
      isRestoringNavHistory = false;
    }
  }

  function updateRailActive(view) {
    const activeBtnId = RAIL_VIEW_BTNS[view] || 'rail-btn-play';
    ['rail-btn-play', 'rail-btn-sandbox', 'rail-btn-openings', 'rail-btn-academy', 'rail-btn-puzzles', 'rail-btn-history'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.classList.toggle('active', id === activeBtnId);
    });
  }

  function dismissRailFlyouts() {
    const rail = document.getElementById('nav-rail');
    if (rail && typeof rail.contains === 'function' && rail.contains(document.activeElement) && typeof document.activeElement.blur === 'function') {
      document.activeElement.blur();
    }
    if (typeof document.querySelectorAll !== 'function') return;
    document.querySelectorAll('.rail-group').forEach(grp => {
      grp.classList.add('flyout-dismissed');
      if (!grp.dataset.flyoutResetBound) {
        grp.dataset.flyoutResetBound = '1';
        grp.addEventListener('mouseleave', () => grp.classList.remove('flyout-dismissed'));
      }
    });
  }

  function showPageView(view) {
    const target = PAGE_VIEWS[view] ? view : 'play';
    if (activePageView === 'review' && target !== 'review') cleanupReviewView();
    if (activePageView === 'sandbox' && target !== 'sandbox') cleanupSandboxView();
    if (activePageView === 'puzzles' && target !== 'puzzles') cleanupPuzzlesView();
    closeHistoryFilterPopover();
    hidePVHover();
    dismissRailFlyouts();

    Object.entries(PAGE_VIEWS).forEach(([k, elId]) => {
      const el = document.getElementById(elId);
      if (el) el.classList.toggle('hidden', k !== target);
    });

    activePageView = target;
    updateRailActive(target);
    pushNavState(target);

    if (target === 'play') {
      if (isGameStarted && !isGameOver && gameMode === 'ai' && !isAITurn()) {
        startBackgroundPondering();
      }
    } else {
      stopBackgroundPondering();
    }
    if (typeof window.scrollTo === 'function') window.scrollTo(0, 0);
  }

  function focusMainBoard() {
    showPageView('play');
  }

  Object.assign(window, {
    setGameMode,
    setClockMode,
    setStarter,
    setBotElo,
    startGame,
    restartGame,
    skipToMovingPhase,
    undoLastMove,
    openFreeAnalysisBoard,
    openSandboxFromReview,
    closeFreeAnalysisBoard,
    resetSandboxBoard,
    undoSandboxMove,
    stepSandbox,
    jumpSandboxStep,
    playSandboxPreset,
    playSandboxBestMove,
    playSandboxStandstill,
    setSandboxMaxDepth,
    toggleSandboxEngine,
    toggleSandboxRun3,
    continueSandboxVsBot,
    copySandboxCode,
    loadSandboxCode,
    toggleTimer,
    toggleAudioSound,
    onFactorClicked,
    onCellClicked,
    openForfeitModal,
    closeForfeitModal,
    executeForfeit,
    onModalRestartClicked,
    reviewCurrentGameFromModal,
    openHistoryModal,
    closeHistoryModal,
    setHistoryModalTab,
    setHistoryFilter,
    setHistoryFilterField,
    resetHistoryFilters,
    toggleHistoryFilterPopover,
    closeHistoryFilterPopover,
    renderHistoryList,
    toggleMatchStar,
    editMatchNote,
    closeEditNoteModal,
    saveEditNoteModal,
    deleteMatch,
    deleteCurrentReviewMatch,
    clearUnstarredHistory,
    closeConfirmDialog,
    openExportModal,
    closeExportModal,
    exportHistoryAction,
    openImportModal,
    closeImportModal,
    setImportTab,
    setImportStrategy,
    handleImportFileInput,
    handleImportTextSubmit,
    executePendingImport,
    shareCurrentReviewMatch,
    closeShareMatchModal,
    copyShareCompactCode,
    copyShareMatchJSON,
    downloadSingleMatchFile,
    openGameReview,
    closeGameReview,
    openHistoryFromReview,
    setOlympiadFilter,
    filterOlympiadByOpening,
    toggleCurrentReviewStar,
    showReviewSummary,
    startMoveReview,
    stepReview,
    jumpReviewStep,
    jumpFromStrip,
    jumpWhatIfTrail,
    stepReviewOrWhatIf,
    jumpToQualityMove,
    setSidePanelTab,
    setHeatmapMode,
    selectHeatmapCell,
    toggleNavRail,
    focusMainBoard,
    toggleReviewRun3Highlight,
    jumpNextKeyMoment,
    continueReviewVsBot,
    stepReviewPV,
    toggleRun3Highlight,
    toggleMainLiveEval,
    toggleTheme,
    openMistakesForCurrentMatch,
    loadMistakesList,
    loadMistake,
    revealMistakeSolution,
    stepMistake,
    loadCourseLesson,
    submitCourseStandstill,
    revealCourseSolution,
    stepCourseLesson,
    openAcademyModal,
    closeAcademyModal,
    showAcademyRoadmap,
    resumeAcademyLesson,
    startAcademySRSReview,
    openAcademyLesson,
    setAcademyMode,
    stepAcademyDemo,
    answerAcademyQuiz,
    showAcademyHint,
    revealAcademySolution,
    submitAcademyStandstill,
    nextAcademyChallenge,
    startAcademySparring,
    toggleReviewAutoplay,
    toggleWhatIfMode,
    tryEngineMoveInWhatIf,
    playNextBestInWhatIf,
    previewReviewPV,
    showPVHover,
    showMoveRowHover,
    hidePVHover,
    exitWhatIfMode,
    undoWhatIfMove,
    playWhatIfBotMove,
    openPuzzlesModal,
    closePuzzlesModal,
    loadPuzzle,
    showPuzzleHint,
    revealPuzzleSolution,
    resetCurrentPuzzle,
    stepPuzzle,
    openOpeningBookModal,
    closeOpeningBookModal,
    setOpeningModalTab,
    selectBookOpening,
    stepBookMainline,
    previewBookCounter,
    practiceOpeningVsApex,
    setCoachMode,
    toggleCoachMode,
    dismissCoachWarning,
    proceedCoachWarning,
    setTrainingTab,
    setMemoryOrder,
    clearMemorySelection,
    confirmMemoryGuess,
    nextMemoryPrompt,
    restartMemorySession,
    setDrillMode,
    toggleDrillSession,
    startYellowDefenseScenario,
    startRandomYellowDefenseScenario,
    startEndgameScenario,
    applyCounterPreset,
    selectCounterAltPreview,
    toggleCounterRed3Preview,
    practiceCounterVsApex
  });

  window.addEventListener('DOMContentLoaded', () => {
    try {
      const savedTheme = localStorage.getItem(THEME_STORAGE_KEY);
      const prefersDark = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-color-scheme: dark)').matches;
      applyTheme(savedTheme || (prefersDark ? 'dark' : 'light'), false);
    } catch (e) { /* noop */ }
    initBoardDOM();
    setBotElo(loadSavedBotElo(), true);
    setupImportDropzone();
    pushNavState('play', true);
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener('popstate', handleNavPopState);
    }
    const olySearch = document.getElementById('olympiad-search');
    if (olySearch) {
      olySearch.addEventListener('input', e => {
        olympiadSearchQuery = e.target.value || '';
        renderOlympiadList();
      });
    }
  });
})();
