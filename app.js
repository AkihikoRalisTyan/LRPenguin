/**
 * LRPenguin — Rumah Perkalian Application Controller
 * Features:
 * - Dual Web Workers: live Apex Engine + persistent pondering on human's turn,
 *   plus dedicated deep asynchronous Game Review & What-If analysis (Depth 7–9+)
 * - UNESA 2026 rules (7 min regulation / Rounds 1–7 + 3 min additional time / Rounds 8–10)
 * - Untimed practice toggle, keyboard controls (1–9, Space, P), Web Audio cues
 * - Instant best-move review with threat-line highlights & one-click direct board variations
 * - Engine-verified Tactical Puzzles mode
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
    findBestMove,
    findBestTurn1Opening,
    getThreatLines,
    evaluatePositionForReview
  } = window.LRPEngine;

  // ── Core Match State ──────────────────────────────────────────────────────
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
  let clockMode = 'timed';   // 'timed' (23s+7s) | 'untimed'
  let aiStarter = 'player';  // 'player' | 'bot' | 'random'
  let aiStartedAsRed = false;
  let aiStandingUsed = false;

  let pendingFirstTurnStage = 'red_factor';
  let targetProduct = null;
  let winningLine = [];
  let lastMoveCoord = null;
  let pawnMovedThisTurn = false;
  let preMoveFactor = null;

  // Clock state
  let currentPhase = 'THINK';
  let phaseTimeRemaining = 23;
  let timerInterval = null;
  let isTimerPaused = false;

  // Live Game Worker & Pondering
  let aiPendingMove = null;
  let aiMoveExecutedThisTurn = false;
  let aiMoveExecutionSecond = 5;
  let aiSearchId = 0;
  let aiWorker = null;
  let aiSearchInFlight = false;

  // Dedicated Analysis Worker (for Game Review & What-If live depth 7–9+)
  let analysisWorker = null;
  let batchAnalysisId = 0;
  let liveEvalReqId = 0;
  let liveReviewBest = null; // current live deep best move for viewed step/what-if

  // Board DOM caches
  let boardCellElements = [];
  let boardCellStates = [];

  // Match History & Review State
  const HISTORY_STORAGE_KEY = 'lrp_match_history_v1';
  const PUZZLES_STORAGE_KEY = 'lrp_puzzles_solved_v1';
  const MAX_HISTORY_CAP = 50;
  let currentMatchMoves = [];
  let lastFinishedMatch = null;
  let currentReviewMatch = null;
  let currentReviewStep = 0;
  let reviewAutoplayTimer = null;
  let historyFilter = 'all';
  let toastTimeout = null;

  // What-If Sandbox State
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

  // Puzzles State
  let currentPuzzleIdx = 0;
  let puzzleGrid = createEmptyGrid();
  let puzzleRedFac = null;
  let puzzleYelFac = null;
  let puzzleSelectedFac = null;
  let puzzleSolvedThisView = false;
  let puzzleHintShown = false;
  let puzzleWrongCell = null;       // { r, c } attempted wrong cell
  let puzzleRefutationCell = null;  // { r, c } opponent's killer refutation cell

  // Opening Book & Guide State
  let bookSelectedIdx = 0;
  let bookMainlineStep = 0;         // 0 .. mainline.length - 1
  let bookPreviewCounterIdx = null; // null = mainline, 0..2 = previewing Yellow counter + Red T3

  // Modal helpers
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
    if (n >= 1000000) return (n / 1000000).toFixed(1) + 'M';
    if (n >= 1000) return Math.round(n / 1000) + 'k';
    return String(n);
  }

  function formatPV(pv) {
    if (!pv || pv.length === 0) return '';
    return 'Line: ' + pv.slice(0, 5).map(m =>
      `${m.player === RED ? 'R' : 'Y'} ${m.factor}→[${m.r + 1},${m.c + 1}](${m.product})`
    ).join(' · ');
  }

  // ── Worker Factory (Game Worker w/ Pondering + Analysis Worker) ───────────
  function createEngineWorker(role) {
    if (!window.Worker || !window.LRPEngine._factorySource) return null;
    try {
      const code = `
        const LRPEngine = (${window.LRPEngine._factorySource})();
        let ponderActive = false;
        let ponderToken = 0;
        let ponderDepth = 5;
        let ponderParams = null;

        function runNextPonderSlice(token) {
          if (!ponderActive || token !== ponderToken || !ponderParams) return;
          if (ponderDepth > 10) {
            ponderActive = false;
            return;
          }
          const res = LRPEngine.ponderSlice(Object.assign({}, ponderParams, {
            targetDepth: ponderDepth,
            timeLimitMs: 140
          }));
          if (!ponderActive || token !== ponderToken) return;
          self.postMessage({ type: 'ponderProgress', token, depth: res.depth, nodes: res.nodes });
          if (res.completed) {
            ponderDepth++;
            setTimeout(() => runNextPonderSlice(token), 12);
          } else {
            // Budget reached for this depth; stop gracefully so TT stays fresh
            ponderActive = false;
          }
        }

        self.onmessage = function(e) {
          const msg = e.data;
          if (msg.type === 'stopPonder') {
            ponderActive = false;
            ponderToken++;
            return;
          }
          if (msg.type === 'startPonder') {
            ponderActive = true;
            ponderToken++;
            ponderDepth = 5;
            ponderParams = msg.params;
            const tok = ponderToken;
            setTimeout(() => runNextPonderSlice(tok), 30);
            return;
          }
          // Any active search immediately halts pondering (keeping the warm TT!)
          ponderActive = false;
          ponderToken++;

          if (msg.type === 'turn1') {
            const result = LRPEngine.findBestTurn1Opening(msg.params.timeLimitMs, msg.params.searchDepth);
            self.postMessage({ type: 'result', id: msg.id, result });
          } else if (msg.type === 'move') {
            const result = LRPEngine.findBestMove(msg.params);
            self.postMessage({ type: 'result', id: msg.id, result });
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
              timeLimitMs: p.timeLimitMs || 220,
              maxDepth: p.maxDepth || 8,
              useBook: false
            });
            let evalPlayed = 0;
            if (p.playedWon) {
              evalPlayed = 1000000;
            } else if (p.gridAfter && p.playedFactor) {
              const nextSide = p.player === LRPEngine.RED ? LRPEngine.YELLOW : LRPEngine.RED;
              const reply = LRPEngine.findBestMove({
                grid: p.gridAfter,
                player: nextSide,
                curFac: p.oppFacBefore,
                oppFac: p.playedFactor,
                turnCount: p.turn + 1,
                redMarksLeft: p.nextRedLeft,
                yellowMarksLeft: p.nextYelLeft,
                isOvertime: p.isOT || (p.turn >= 20),
                timeLimitMs: Math.max(90, Math.round((p.timeLimitMs || 220) * 0.65)),
                maxDepth: Math.max(6, (p.maxDepth || 8) - 1),
                useBook: false
              });
              evalPlayed = reply ? -reply.score : 0;
            }
            self.postMessage({
              type: 'analyzeStepResult',
              batchId: msg.batchId,
              moveIndex: msg.moveIndex,
              best,
              evalPlayed
            });
          } else if (msg.type === 'liveEval') {
            const p = msg.params;
            // Stage 1: fast depth 6 (~35ms)
            const fast = LRPEngine.findBestMove(Object.assign({}, p, { timeLimitMs: 40, maxDepth: 6, useBook: false }));
            self.postMessage({ type: 'liveEvalResult', id: msg.id, stage: 1, result: fast });
            // Stage 2: deep depth 9 (~650ms)
            const deep = LRPEngine.findBestMove(Object.assign({}, p, { timeLimitMs: 650, maxDepth: 9, useBook: false }));
            self.postMessage({ type: 'liveEvalResult', id: msg.id, stage: 2, result: deep });
          }
        };
      `;
      const blob = new Blob([code], { type: 'application/javascript' });
      return new Worker(URL.createObjectURL(blob));
    } catch (err) {
      return null;
    }
  }

  function initWorkers() {
    if (!aiWorker) {
      aiWorker = createEngineWorker('game');
      if (aiWorker) {
        aiWorker.onmessage = handleGameWorkerMessage;
        aiWorker.onerror = () => { aiWorker = null; aiSearchInFlight = false; };
      }
    }
    if (!analysisWorker) {
      analysisWorker = createEngineWorker('analysis');
      if (analysisWorker) {
        analysisWorker.onmessage = handleAnalysisWorkerMessage;
        analysisWorker.onerror = () => { analysisWorker = null; };
      }
    }
  }

  function handleGameWorkerMessage(e) {
    const msg = e.data;
    if (msg.type === 'ponderProgress') {
      if (isGameStarted && !isGameOver && gameMode === 'ai' && !isAITurn()) {
        setEngineTelemetry(false, 'Apex pondering', `Depth ${msg.depth}`);
      }
      return;
    }
    if (msg.type === 'result') {
      if (msg.id !== aiSearchId) return;
      aiSearchInFlight = false;
      aiPendingMove = msg.result;
      if (msg.result) {
        const d = msg.result.depth || '?';
        const tag = msg.result.fromBook ? `Book · D${d}` : `Depth ${d}${msg.result.nodes ? ' · ' + formatNodes(msg.result.nodes) : ''}`;
        setEngineTelemetry(false, 'Apex Engine ready', tag);
      } else {
        setEngineTelemetry(false, 'Apex Engine ready', '—');
      }
      if (!isGameOver && isAITurn() && !aiMoveExecutedThisTurn) {
        if (clockMode === 'untimed' || (currentPhase === 'MOVE' && phaseTimeRemaining <= aiMoveExecutionSecond)) {
          executePlannedAIMove();
        }
      }
    }
  }

  function startBackgroundPondering() {
    if (!aiWorker || !isGameStarted || isGameOver || gameMode !== 'ai' || isAITurn()) return;
    if (redFactor === null || yellowFactor === null) return;
    const humanPlayer = aiStartedAsRed ? YELLOW : RED;
    const curFac = humanPlayer === RED ? redFactor : yellowFactor;
    const oppFac = humanPlayer === RED ? yellowFactor : redFactor;
    aiWorker.postMessage({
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
    if (aiWorker) aiWorker.postMessage({ type: 'stopPonder' });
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

  // ── Web Audio Synthesizer ─────────────────────────────────────────────────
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

  function toggleAudioSound() {
    isSoundEnabled = !isSoundEnabled;
    if (!isSoundEnabled) stopAllActiveAudio();
    document.getElementById('sound-icon-on').classList.toggle('hidden', !isSoundEnabled);
    document.getElementById('sound-icon-off').classList.toggle('hidden', isSoundEnabled);
    showToast(isSoundEnabled ? 'Audio cues enabled' : 'Audio muted');
  }

  // ── Board & Mode Setup ────────────────────────────────────────────────────
  function initBoardDOM() {
    const colCoords = document.getElementById('coord-cols');
    const rowCoords = document.getElementById('coord-rows');
    colCoords.innerHTML = '';
    rowCoords.innerHTML = '';
    for (let i = 1; i <= 9; i++) {
      const cDiv = document.createElement('div'); cDiv.className = 'coord-label'; cDiv.textContent = i; colCoords.appendChild(cDiv);
      const rDiv = document.createElement('div'); rDiv.className = 'coord-label'; rDiv.textContent = i; rowCoords.appendChild(rDiv);
    }

    const container = document.getElementById('grid-container');
    container.innerHTML = '';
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
        container.appendChild(btn);
        boardCellElements[r][c] = btn;
        boardCellStates[r][c] = '';
      }
    }

    initWorkers();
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
    setEngineTelemetry(false, 'Apex Engine ready', '—');
    restartGame();
  }

  function setClockMode(mode) {
    clockMode = mode;
    document.getElementById('btn-clock-timed').classList.toggle('active', mode === 'timed');
    document.getElementById('btn-clock-untimed').classList.toggle('active', mode === 'untimed');
    document.getElementById('timers-grid-row').classList.toggle('hidden', mode === 'untimed');
    document.getElementById('progress-track-row').classList.toggle('hidden', mode === 'untimed');
    document.getElementById('btn-toggle-pause').classList.toggle('hidden', mode === 'untimed');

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
    showToast(mode === 'untimed' ? 'Untimed practice mode enabled' : 'UNESA 23s+7s tournament clock enabled');
  }

  function setStarter(choice) {
    aiStarter = choice;
    document.getElementById('btn-start-player').classList.toggle('active', choice === 'player');
    document.getElementById('btn-start-bot').classList.toggle('active', choice === 'bot');
    document.getElementById('btn-start-random').classList.toggle('active', choice === 'random');
  }

  function showStartOverlay() {
    const overlay = document.getElementById('start-overlay');
    const kicker = document.getElementById('start-kicker');
    const label = document.getElementById('start-mode-label');
    const desc = document.getElementById('start-mode-desc');
    const whoRow = document.getElementById('who-starts-row');

    if (gameMode === 'ai') {
      kicker.textContent = 'Apex Engine v2';
      label.textContent = 'Play vs Apex Bot';
      desc.textContent = '1.1M+ NPS engine with persistent pondering, depth-8 solved openings, and exact UNESA Turn 20 tiebreak solving.';
      whoRow.style.display = 'flex';
    } else {
      kicker.textContent = 'Local Tabletop';
      label.textContent = 'Pass & Play';
      desc.textContent = 'Two players on one board under UNESA 2026 rules (7m regulation + 3m additional time).';
      whoRow.style.display = 'none';
    }
    overlay.classList.remove('hidden');
  }

  function startGame() {
    isGameStarted = true;
    document.getElementById('start-overlay').classList.add('hidden');

    let goFirst;
    if (gameMode !== 'ai') goFirst = 'player';
    else if (aiStarter === 'random') goFirst = Math.random() < 0.5 ? 'player' : 'bot';
    else goFirst = aiStarter;

    aiStartedAsRed = (gameMode === 'ai' && goFirst === 'bot');
    currentPlayer = RED;

    const starterName = aiStartedAsRed ? 'Apex Bot' : 'Player 1';
    playBeep(660, 0.12, 'triangle');
    showToast(`Match started. ${starterName} plays first (Red).`);

    updatePlayerLabels();
    updateUI();
    startTurnClock();
  }

  function restartGame() {
    clearInterval(timerInterval);
    stopAllActiveAudio();
    stopBackgroundPondering();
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
    lastFinishedMatch = null;

    document.getElementById('btn-toggle-pause').textContent = 'Pause';
    document.getElementById('game-over-modal').classList.add('hidden');
    document.getElementById('move-log').innerHTML = '<div class="log-empty">Select a mode and press Start Match.</div>';
    setEngineTelemetry(false, 'Apex Engine ready', '—');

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

  function updatePlayerLabels() {
    const p1Label = document.getElementById('p1-label');
    const p1Badge = document.getElementById('p1-type-badge');
    const p2Label = document.getElementById('p2-label');
    const p2Badge = document.getElementById('p2-type-badge');

    if (gameMode === 'pvp') {
      p1Label.textContent = 'Player 1 (Red)'; p1Badge.textContent = 'Human'; p1Badge.className = 'player-tag';
      p2Label.textContent = 'Player 2 (Yellow)'; p2Badge.textContent = 'Human'; p2Badge.className = 'player-tag';
    } else if (aiStartedAsRed) {
      p1Label.textContent = 'Apex Bot (Red)'; p1Badge.textContent = 'Apex'; p1Badge.className = 'player-tag bot-tag';
      p2Label.textContent = 'You (Yellow)'; p2Badge.textContent = 'Human'; p2Badge.className = 'player-tag';
    } else {
      p1Label.textContent = 'You (Red)'; p1Badge.textContent = 'Human'; p1Badge.className = 'player-tag';
      p2Label.textContent = 'Apex Bot (Yellow)'; p2Badge.textContent = 'Apex'; p2Badge.className = 'player-tag bot-tag';
    }
  }

  // ── Clock & Turn Lifecycle ────────────────────────────────────────────────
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
      if (isAITurn() && !isGameOver) {
        requestAISearch(false);
      } else if (gameMode === 'ai') {
        startBackgroundPondering();
      }
      return;
    }

    currentPhase = 'THINK';
    phaseTimeRemaining = 23;
    playLongHighStartCue();
    updateTimerUI();
    updateLockOverlay();
    updateUI();

    if (isAITurn() && !isGameOver) {
      requestAISearch(false);
    } else if (gameMode === 'ai') {
      startBackgroundPondering();
    }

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
    stopAllActiveAudio();
    playLongLowActionAlert();
    updateTimerUI();
    updateLockOverlay();
    updateUI();
    if (isAITurn() && !isGameOver) {
      showToast('Apex Bot moving window active (7s)');
    } else {
      showToast(`${currentPlayer === RED ? 'Red' : 'Yellow'}: board unlocked (7s to move)`);
    }
  }

  function skipToMovingPhase() {
    if (!isGameStarted || isGameOver || clockMode === 'untimed' || currentPhase !== 'THINK') return;
    enterMovingPhase();
  }

  function toggleTimer() {
    if (!isGameStarted || isGameOver || clockMode === 'untimed') return;
    isTimerPaused = !isTimerPaused;
    document.getElementById('btn-toggle-pause').textContent = isTimerPaused ? 'Resume' : 'Pause';
    showToast(isTimerPaused ? 'Clock paused' : 'Clock resumed');
  }

  function updateLockOverlay() {
    const pill = document.getElementById('board-lock-status-badge');
    const txt = document.getElementById('board-lock-text');
    const skipBtn = document.getElementById('btn-skip-think');

    if (clockMode === 'untimed') {
      pill.classList.add('unlocked');
      txt.textContent = isAITurn() ? 'Untimed · Bot Turn' : 'Untimed · Unlocked';
      skipBtn.disabled = true;
      skipBtn.textContent = 'Untimed Mode';
      return;
    }

    if (currentPhase === 'THINK') {
      pill.classList.remove('unlocked');
      txt.textContent = 'Locked · Thinking';
      skipBtn.disabled = !isGameStarted || isGameOver;
      skipBtn.textContent = isAITurn() ? 'Skip Bot Think' : 'Ready to Move';
    } else {
      pill.classList.add('unlocked');
      txt.textContent = 'Unlocked · Move Window';
      skipBtn.disabled = true;
      skipBtn.textContent = isAITurn() ? 'Bot Moving (7s)' : 'Move Window (7s)';
    }
  }

  function updateTimerUI() {
    const pill = document.getElementById('current-phase-pill');
    if (clockMode === 'untimed') {
      pill.className = 'phase-badge is-move';
      pill.textContent = 'Untimed';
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
      pill.textContent = `Think · ${phaseTimeRemaining}s`;
      bar.style.width = `${(phaseTimeRemaining / 23) * 100}%`;
      bar.className = 'progress-fill';
    } else {
      thinkVal.textContent = 0;
      moveVal.textContent = phaseTimeRemaining;
      thinkBox.className = 'timer-box';
      const urgent = phaseTimeRemaining <= 3;
      moveBox.className = urgent ? 'timer-box active-urgent' : 'timer-box active-move';
      pill.className = urgent ? 'phase-badge is-urgent' : 'phase-badge is-move';
      pill.textContent = `Move · ${phaseTimeRemaining}s`;
      bar.style.width = `${(phaseTimeRemaining / 7) * 100}%`;
      bar.className = urgent ? 'progress-fill is-urgent' : 'progress-fill is-move';
    }
  }

  // ── Apex AI Search & Execution ────────────────────────────────────────────
  function requestAISearch(urgentSync = false) {
    if (isGameOver || !isAITurn()) return;
    stopBackgroundPondering();

    const aiPlayer = aiStartedAsRed ? RED : YELLOW;
    const aiCurFac = aiStartedAsRed ? redFactor : yellowFactor;
    const oppFac = aiStartedAsRed ? yellowFactor : redFactor;
    const aiWarns = aiPlayer === RED ? redWarnings : yellowWarnings;

    const isTurn1Red = (turnCount === 1 && aiStartedAsRed);
    const params = isTurn1Red
      ? { timeLimitMs: urgentSync ? 350 : 950, searchDepth: 7 }
      : {
          grid: cloneGrid(grid),
          player: aiPlayer,
          curFac: aiCurFac,
          oppFac: oppFac,
          turnCount,
          redMarksLeft,
          yellowMarksLeft,
          isOvertime,
          timeLimitMs: urgentSync ? 380 : (clockMode === 'untimed' ? 1150 : 1600),
          maxDepth: 11,
          canStandingExploit: (!aiStandingUsed && aiWarns === 0),
          useBook: true
        };

    if (urgentSync || !aiWorker) {
      setEngineTelemetry(true, 'Apex Engine calculating...', '...');
      const result = isTurn1Red
        ? findBestTurn1Opening(params.timeLimitMs, params.searchDepth)
        : findBestMove(params);
      aiPendingMove = result;
      aiSearchInFlight = false;
      if (result) {
        const tag = result.fromBook ? `Book · D${result.depth}` : `Depth ${result.depth} · ${formatNodes(result.nodes)}`;
        setEngineTelemetry(false, 'Apex Engine ready', tag);
      }
      if (clockMode === 'untimed' && !aiMoveExecutedThisTurn) {
        setTimeout(() => executePlannedAIMove(), 260);
      }
      return;
    }

    aiSearchId++;
    aiSearchInFlight = true;
    setEngineTelemetry(true, 'Apex Engine calculating...', 'Searching');
    aiWorker.postMessage({
      id: aiSearchId,
      type: isTurn1Red ? 'turn1' : 'move',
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
      redFactor = aiPendingMove.f1;
      yellowFactor = aiPendingMove.f2;
      targetProduct = aiPendingMove.prod;
      pendingFirstTurnStage = 'place_mark';
      pawnMovedThisTurn = true;
      aiMoveExecutedThisTurn = true;
      updateUI();
      const targetCell = aiPendingMove.cell;
      setTimeout(() => {
        if (!isGameOver && isAITurn()) applyAIMarker(targetCell.r, targetCell.c, RED);
      }, 360);
      return;
    }

    if (aiPendingMove.isStandingExploit) {
      pawnMovedThisTurn = false;
      aiMoveExecutedThisTurn = true;
      showToast('Apex Bot holds its factor position (strategic pass).');
      updateUI();
      if (clockMode === 'untimed') {
        setTimeout(() => handleAIMovingPhaseEnd(), 450);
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
      }, 360);
    }
  }

  function applyAIMarker(r, c, player) {
    grid[r][c] = player;
    lastMoveCoord = { r, c };
    playBeep(player === RED ? 750 : 880, 0.11, 'triangle');

    if (player === RED) redMarksLeft--;
    else yellowMarksLeft--;

    logMove(player, r, c, targetProduct);
    targetProduct = null;
    updateUI();

    const win = check4InARow(grid);
    if (win) {
      const reason = isOvertime ? `${player === RED ? 'Red' : 'Yellow'} completed an Overtime 4-in-a-row.` : null;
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

    // In untimed mode, advance immediately after bot places marker
    if (clockMode === 'untimed') {
      targetProduct = null;
      pawnMovedThisTurn = false;
      aiPendingMove = null;
      aiMoveExecutedThisTurn = false;
      advanceTurn();
    }
  }

  // ── Human Play Handlers ───────────────────────────────────────────────────
  function onFactorClicked(num) {
    if (!isGameStarted || isGameOver) return;
    if (currentPhase !== 'MOVE') {
      showToast('Board is locked during thinking time. Press Space or click Ready to Move.');
      playBeep(240, 0.09, 'sawtooth');
      return;
    }
    if (isAITurn()) return;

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
          showToast(`Product ${redFactor * num} has no open cells.`);
          updateUI();
          return;
        }
        playBeep(580, 0.08);
        pendingFirstTurnStage = 'place_mark';
        pawnMovedThisTurn = true;
        updateUI();
        return;
      }
      showToast('Factors are locked for Turn 1. Claim a highlighted cell.');
      playBeep(240, 0.12, 'sawtooth');
      return;
    }

    if (pawnMovedThisTurn) {
      showToast('Pawn already moved this turn. Claim a highlighted cell.');
      playBeep(240, 0.12, 'sawtooth');
      return;
    }

    if (currentPlayer === RED) {
      if (num === redFactor) {
        showToast('Red pawn must move to a different factor.');
        playBeep(220, 0.12, 'sawtooth');
        return;
      }
      const prod = num * yellowFactor;
      if (getEmptyCellsForProduct(prod, grid).length === 0) {
        showToast(`Factor ${num} gives ${prod}, which has no open cells.`);
        playBeep(220, 0.12, 'sawtooth');
        return;
      }
      preMoveFactor = redFactor;
      redFactor = num;
      targetProduct = prod;
      pawnMovedThisTurn = true;
      playBeep(640, 0.08);
      updateUI();
    } else {
      if (num === yellowFactor) {
        showToast('Yellow pawn must move to a different factor.');
        playBeep(220, 0.12, 'sawtooth');
        return;
      }
      const prod = redFactor * num;
      if (getEmptyCellsForProduct(prod, grid).length === 0) {
        showToast(`Factor ${num} gives ${prod}, which has no open cells.`);
        playBeep(220, 0.12, 'sawtooth');
        return;
      }
      preMoveFactor = yellowFactor;
      yellowFactor = num;
      targetProduct = prod;
      pawnMovedThisTurn = true;
      playBeep(640, 0.08);
      updateUI();
    }
  }

  function onCellClicked(r, c) {
    if (!isGameStarted || isGameOver) return;
    if (currentPhase !== 'MOVE') {
      showToast('Board is locked during thinking time.');
      return;
    }
    if (isAITurn()) return;
    if (targetProduct === null) {
      showToast('Shift your factor pawn (1–9) first.');
      return;
    }
    if (grid[r][c] !== EMPTY) {
      showToast('Cell is already occupied.');
      return;
    }
    if (BOARD_DATA[r][c] !== targetProduct) {
      showToast(`Select an open cell showing ${targetProduct}.`);
      return;
    }
    placeHumanMarker(r, c, currentPlayer);
  }

  function placeHumanMarker(r, c, player) {
    stopBackgroundPondering();
    grid[r][c] = player;
    lastMoveCoord = { r, c };
    playBeep(player === RED ? 750 : 880, 0.11, 'triangle');

    if (player === RED) redMarksLeft--;
    else yellowMarksLeft--;

    logMove(player, r, c, targetProduct);

    const win = check4InARow(grid);
    if (win) {
      const reason = isOvertime ? `${player === RED ? 'Red' : 'Yellow'} completed an Overtime 4-in-a-row.` : null;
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
    targetProduct = null;
    pawnMovedThisTurn = false;
    turnCount++;
    currentPlayer = currentPlayer === RED ? YELLOW : RED;
    updateUI();
    startTurnClock();
  }

  // ── Timeouts & Penalties (UNESA 2026 Weight System) ───────────────────────
  function handleMovingPhaseTimeout() {
    stopAllActiveAudio();
    stopBackgroundPondering();
    playBeep(180, 0.3, 'sawtooth');
    clearInterval(timerInterval);

    const player = currentPlayer;
    const playerName = player === RED ? 'Red' : 'Yellow';
    const reasonType = pawnMovedThisTurn ? 'pawn_reverted' : 'no_move';

    if (pawnMovedThisTurn) {
      if (player === RED) redFactor = preMoveFactor;
      else yellowFactor = preMoveFactor;
      targetProduct = null;
      logEvent(`<strong>${playerName}</strong> timed out after shifting pawn (+2 penalty, −1 mark, pawn reverted).`);
      showToast(`${playerName}: timed out — pawn reverted, +2 warns, −1 mark.`);
    } else {
      logEvent(`<strong>${playerName}</strong> did not move pawn (+2 penalty, −1 mark).`);
      showToast(`${playerName}: timeout — +2 warns, −1 mark.`);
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

    if (player === RED && redWarnings >= 3) { handleGameOver(YELLOW, null, `Red reached ${redWarnings} penalty weight — disqualified.`); return; }
    if (player === YELLOW && yellowWarnings >= 3) { handleGameOver(RED, null, `Yellow reached ${yellowWarnings} penalty weight — disqualified.`); return; }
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
      logEvent(`<strong>Apex Bot</strong> held factor position (+2 penalty, −1 mark).`);
      logTimeoutMove(aiPlayer, 'standing_exploit', 2, true);
      updateUI();

      if ((aiPlayer === RED && redWarnings >= 3) || (aiPlayer === YELLOW && yellowWarnings >= 3)) {
        handleGameOver(oppPlayer, null, 'Apex Bot reached 3 penalty weight — disqualified.');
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

  // ── Pure Board Helpers ────────────────────────────────────────────────────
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

  // Computes the unique new factor that lets `side` reach cell (r, c) given (curFac, oppFac), or null if unreachable
  function getDirectFactorForCell(r, c, g, curFac, oppFac) {
    if (g[r][c] !== EMPTY || !oppFac) return null;
    const val = BOARD_DATA[r][c];
    if (val % oppFac !== 0) return null;
    const f = val / oppFac;
    if (f < 1 || f > 9 || f === curFac) return null;
    return f;
  }

  // ── Main UI Renderer ──────────────────────────────────────────────────────
  function updateUI() {
    const validTargets = targetProduct !== null ? getEmptyCellsForProduct(targetProduct, grid) : [];
    const targetSet = new Set(validTargets.map(pt => `${pt.r},${pt.c}`));
    const winSet = new Set(winningLine.map(pt => `${pt.r},${pt.c}`));

    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        const cell = boardCellElements[r] && boardCellElements[r][c];
        if (!cell) continue;
        const p = grid[r][c];
        const key = `${r},${c}`;
        const isTarget = targetSet.has(key);
        const isWin = winSet.has(key);
        const isLast = lastMoveCoord && lastMoveCoord.r === r && lastMoveCoord.c === c;
        const stateKey = `${p}_${isTarget}_${isWin}_${isLast}`;

        if (boardCellStates[r][c] !== stateKey) {
          boardCellStates[r][c] = stateKey;
          let cls = 'board-cell';
          if (p === RED) cls += ' occupied is-red';
          else if (p === YELLOW) cls += ' occupied is-yellow';
          else if (isTarget) cls += ' is-target';
          if (isLast && p !== EMPTY) cls += ' is-last-move';
          if (isWin) cls += ' is-win';
          cell.className = cls;
        }
      }
    }

    updateFactorPawnsUI();

    const turnDot = document.getElementById('turn-dot');
    const turnText = document.getElementById('turn-text');
    const turnHint = document.getElementById('turn-action-hint');
    const guideText = document.getElementById('factor-step-guide');

    document.getElementById('eq-red').textContent = redFactor !== null ? redFactor : '—';
    document.getElementById('eq-yellow').textContent = yellowFactor !== null ? yellowFactor : '—';
    document.getElementById('eq-result').textContent = targetProduct !== null ? targetProduct : '—';
    turnDot.className = currentPlayer === RED ? 'turn-dot is-red' : 'turn-dot is-yellow';

    if (!isGameStarted) {
      turnText.textContent = 'Ready to Play';
      turnHint.textContent = 'Press Start Match to begin.';
      guideText.textContent = 'Waiting for match start';
    } else if (turnCount === 1) {
      const redIsAI = gameMode === 'ai' && aiStartedAsRed;
      turnText.textContent = redIsAI ? 'Apex Bot (Red · Opener)' : 'Player 1 (Red · Opener)';
      if (redIsAI) {
        turnHint.textContent = currentPhase === 'THINK' ? 'Calculating opening...' : 'Placing opening factors and marker...';
        guideText.textContent = 'Bot turn';
      } else if (currentPhase === 'THINK') {
        turnHint.textContent = 'Plan opening factors or press Space.';
        guideText.textContent = 'Board locked during thinking time';
      } else if (pendingFirstTurnStage === 'red_factor') {
        turnHint.textContent = 'Step 1: Choose Red pawn position (keys 1–9).';
        guideText.textContent = 'Pick Red factor';
      } else if (pendingFirstTurnStage === 'yellow_factor') {
        turnHint.textContent = 'Step 2: Choose Yellow pawn position (keys 1–9).';
        guideText.textContent = 'Pick Yellow factor';
      } else {
        turnHint.textContent = `Step 3: Claim an open ${targetProduct} cell.`;
        guideText.textContent = `Factors locked · click ${targetProduct}`;
      }
    } else {
      const redIsAI = gameMode === 'ai' && aiStartedAsRed;
      const yellowIsAI = gameMode === 'ai' && !aiStartedAsRed;
      const isCurrAI = (currentPlayer === RED && redIsAI) || (currentPlayer === YELLOW && yellowIsAI);

      turnText.textContent = currentPlayer === RED
        ? (redIsAI ? 'Apex Bot (Red)' : (gameMode === 'ai' ? 'You (Red)' : 'Player 1 (Red)'))
        : (yellowIsAI ? 'Apex Bot (Yellow)' : (gameMode === 'ai' ? 'You (Yellow)' : 'Player 2 (Yellow)'));

      if (isCurrAI) {
        if (currentPhase === 'THINK') {
          turnHint.textContent = 'Thinking phase — press Space to skip ahead.';
          guideText.textContent = 'Apex Bot analyzing';
        } else if (aiMoveExecutedThisTurn) {
          turnHint.textContent = 'Move placed — finishing 7s window.';
          guideText.textContent = `Window ends in ${phaseTimeRemaining}s`;
        } else {
          turnHint.textContent = 'Moving pawn and claiming cell...';
          guideText.textContent = 'Apex Bot moving';
        }
      } else {
        const curFac = currentPlayer === RED ? redFactor : yellowFactor;
        if (currentPhase === 'THINK') {
          turnHint.textContent = 'Plan your shift or press Space when ready.';
          guideText.textContent = 'Board locked during thinking time';
        } else if (pawnMovedThisTurn && targetProduct !== null) {
          turnHint.textContent = `Pawn locked — claim an open ${targetProduct} cell.`;
          guideText.textContent = `Click highlighted ${targetProduct}`;
        } else {
          turnHint.textContent = `Shift your pawn from ${curFac} to a new factor (1–9).`;
          guideText.textContent = `Move pawn (current: ${curFac})`;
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

    // UNESA 2026 official round phasing: Rounds 1–7 Regulation (7m), Rounds 8–10 Additional Time (+3m), Turn 21+ Overtime
    const turnLbl = document.getElementById('total-turns-label');
    if (isOvertime) {
      turnLbl.className = 'turn-counter overtime';
      turnLbl.textContent = `Overtime · Turn ${turnCount}`;
    } else {
      const round = Math.min(10, Math.ceil(turnCount / 2));
      turnLbl.className = 'turn-counter';
      if (round <= 7) turnLbl.textContent = `Reg ${round}/7 · Turn ${turnCount}`;
      else turnLbl.textContent = `Add. Time ${round}/10 · Turn ${turnCount}`;
    }
  }

  function updateFactorPawnsUI() {
    const isLocked = !isGameStarted || isGameOver || (currentPhase !== 'MOVE') || isAITurn() ||
      (pawnMovedThisTurn && turnCount > 1) || (turnCount === 1 && pendingFirstTurnStage === 'place_mark');
    const activeFactor = currentPlayer === RED ? redFactor : yellowFactor;

    document.querySelectorAll('#factor-track .factor-btn').forEach(btn => {
      const f = parseInt(btn.dataset.factor, 10);
      const slot = btn.querySelector('.pawn-slot');
      slot.innerHTML = '';
      btn.classList.toggle('locked', isLocked);
      btn.classList.toggle('is-current-blocked', !isLocked && turnCount > 1 && f === activeFactor);
      if (redFactor === f) slot.innerHTML += '<span class="pawn-token red" title="Red Pawn"></span>';
      if (yellowFactor === f) slot.innerHTML += '<span class="pawn-token yellow" title="Yellow Pawn"></span>';
    });
  }

  // ── Logging & Game Over ───────────────────────────────────────────────────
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
    const baseName = player === RED ? 'Red' : 'Yellow';
    const name = isAI ? `${baseName} (Apex)` : baseName;
    const color = player === RED ? 'var(--red)' : 'var(--yellow-deep)';
    logEvent(
      `<span style="color:${color}; font-weight:700;">${name}</span> ` +
      `<span class="mono">[${r + 1},${c + 1}]</span> · <strong>${product}</strong> ` +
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
    const baseName = player === RED ? 'Red' : 'Yellow';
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
    aiSearchId++;
    if (line) winningLine = line;
    updateUI();
    updateLockOverlay();

    let winnerName = 'Draw';
    if (winner === RED) {
      winnerName = aiStartedAsRed ? 'Apex Bot (Red)' : (gameMode === 'ai' ? 'You (Red)' : 'Player 1 (Red)');
    } else if (winner === YELLOW) {
      winnerName = (gameMode === 'ai' && !aiStartedAsRed) ? 'Apex Bot (Yellow)' : (gameMode === 'ai' ? 'You (Yellow)' : 'Player 2 (Yellow)');
    }

    const chip = document.getElementById('modal-chip');
    const title = document.getElementById('modal-title');
    const desc = document.getElementById('modal-desc');
    const restartBtn = document.getElementById('modal-restart-btn');

    if (isRematch) {
      chip.className = 'result-chip'; chip.textContent = 'Stalemate';
      title.textContent = 'Rematch Required';
      desc.textContent = reason || 'All marks exhausted with equal 3-in-a-row counts.';
      restartBtn.textContent = 'Start Rematch';
    } else {
      chip.className = winner === RED ? 'result-chip red' : (winner === YELLOW ? 'result-chip yellow' : 'result-chip');
      chip.textContent = winner === EMPTY ? 'Draw' : 'Match Complete';
      title.textContent = winner === EMPTY ? 'Stalemate Draw' : `${winnerName} Wins`;
      desc.textContent = reason || `${winnerName} connected 4 consecutive markers.`;
      restartBtn.textContent = 'Play Again';
    }

    document.getElementById('stat-moves').textContent = turnCount;
    document.getElementById('stat-red3').textContent = countRuns(grid, RED, 3);
    document.getElementById('stat-yellow3').textContent = countRuns(grid, YELLOW, 3);
    document.getElementById('stat-penalties').textContent = redForfeited + yellowForfeited;

    lastFinishedMatch = finalizeAndSaveCurrentMatch(winner, winnerName, reason);
    document.getElementById('game-over-modal').classList.remove('hidden');
    playBeep(isRematch ? 880 : 980, 0.35, 'triangle');
  }

  function check10MoveTiebreak() {
    const red3 = countRuns(grid, RED, 3);
    const yellow3 = countRuns(grid, YELLOW, 3);
    if (red3 > yellow3) {
      handleGameOver(RED, null, `UNESA 10-minute cap (Round 10) reached. Red wins 3-in-a-row count (${red3} to ${yellow3}).`);
      return true;
    }
    if (yellow3 > red3) {
      handleGameOver(YELLOW, null, `UNESA 10-minute cap (Round 10) reached. Yellow wins 3-in-a-row count (${yellow3} to ${red3}).`);
      return true;
    }
    isOvertime = true;
    logEvent(`<strong>Sudden Death Overtime:</strong> Tied at ${red3} three-in-a-rows after Round 10.`);
    showToast(`Overtime! Tied at ${red3} three-in-a-rows each.`);
    playBeep(660, 0.14, 'sine');
    setTimeout(() => playBeep(880, 0.22, 'triangle'), 160);
    updateUI();
    return false;
  }

  function handleFinalInventoryTiebreak() {
    const red3 = countRuns(grid, RED, 3);
    const yellow3 = countRuns(grid, YELLOW, 3);
    const prefix = isOvertime ? 'Overtime inventory exhausted.' : 'All markers exhausted.';
    if (red3 > yellow3) handleGameOver(RED, null, `${prefix} Red wins on 3-in-a-row count (${red3} to ${yellow3}).`);
    else if (yellow3 > red3) handleGameOver(YELLOW, null, `${prefix} Yellow wins on 3-in-a-row count (${yellow3} to ${red3}).`);
    else handleGameOver(EMPTY, null, `${prefix} Tied at ${red3} to ${yellow3} — Rematch required.`, true);
  }

  function onModalRestartClicked() {
    const wasRematch = isRematchPending;
    isRematchPending = false;
    document.getElementById('game-over-modal').classList.add('hidden');
    restartGame();
    if (wasRematch) showToast('Rematch ready.');
  }

  // ── Forfeit Flow ──────────────────────────────────────────────────────────
  function openForfeitModal() {
    if (!isGameStarted || isGameOver) { showToast('Start a match first.'); return; }
    wasPausedBeforeForfeit = isTimerPaused;
    if (!isTimerPaused && clockMode === 'timed') {
      isTimerPaused = true;
      document.getElementById('btn-toggle-pause').textContent = 'Resume';
    }
    const desc = document.getElementById('forfeit-modal-desc');
    const aiActions = document.getElementById('forfeit-ai-actions');
    const pvpActions = document.getElementById('forfeit-pvp-actions');
    if (gameMode === 'ai') {
      desc.textContent = `Forfeit this match as ${aiStartedAsRed ? 'You (Yellow)' : 'You (Red)'}? Apex Bot will be awarded victory.`;
      aiActions.classList.remove('hidden'); pvpActions.classList.add('hidden');
    } else {
      desc.textContent = 'Select which player is forfeiting.';
      aiActions.classList.add('hidden'); pvpActions.classList.remove('hidden');
    }
    document.getElementById('forfeit-modal').classList.remove('hidden');
  }

  function closeForfeitModal() {
    document.getElementById('forfeit-modal').classList.add('hidden');
    if (!wasPausedBeforeForfeit && isTimerPaused && !isGameOver) {
      isTimerPaused = false;
      document.getElementById('btn-toggle-pause').textContent = 'Pause';
    }
  }

  function executeForfeit(target) {
    closeForfeitModal();
    if (!isGameStarted || isGameOver) return;
    if (gameMode === 'ai') handleGameOver(aiStartedAsRed ? RED : YELLOW, null, 'Match forfeited by player.');
    else handleGameOver(target === RED ? YELLOW : RED, null, `${target === RED ? 'Player 1 (Red)' : 'Player 2 (Yellow)'} forfeited.`);
  }

  // ── Storage & History ─────────────────────────────────────────────────────
  function getStoredMatches() {
    try { const raw = localStorage.getItem(HISTORY_STORAGE_KEY); return raw ? JSON.parse(raw) : []; } catch (e) { return []; }
  }

  function saveStoredMatches(matches) {
    try { localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(matches)); }
    catch (e) { showToast('Could not save match history (storage full).'); }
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
    const p1Title = gameMode === 'ai' ? (aiStartedAsRed ? 'Apex Bot (Red)' : 'You (Red)') : 'Player 1 (Red)';
    const p2Title = gameMode === 'ai' ? (aiStartedAsRed ? 'You (Yellow)' : 'Apex Bot (Yellow)') : 'Player 2 (Yellow)';

    const record = {
      id: 'm_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      timestamp: Date.now(),
      dateStr: new Date().toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }),
      timeStr: new Date().toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }),
      gameMode,
      aiDifficulty: 'apex',
      aiStartedAsRed,
      p1Title,
      p2Title,
      winner,
      winnerName,
      reason: reason || (winner === EMPTY ? 'Stalemate' : `${winnerName} connected 4 in a line.`),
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

    // Quick initial baseline classification so match saves immediately; deep depth-8 worker analysis runs automatically in Review!
    computeQuickBaselineAnalysis(record);
    addMatchToStorage(record);
    return record;
  }

  // ── Deep Asynchronous Post-Match Analysis (Depth 7–9 in Analysis Worker) ──
  function computeQuickBaselineAnalysis(match) {
    const moves = match.moves || [];
    const qc = {
      red: { brilliant: 0, great: 0, best: 0, excellent: 0, good: 0, inaccuracy: 0, blunder: 0, pass: 0 },
      yellow: { brilliant: 0, great: 0, best: 0, excellent: 0, good: 0, inaccuracy: 0, blunder: 0, pass: 0 }
    };
    for (let i = 0; i < moves.length; i++) {
      const m = moves[i];
      const pKey = m.player === RED ? 'red' : 'yellow';
      if (m.isSkippedTurn || m.r === null || m.c === null) {
        m.classification = 'pass'; m.label = 'Pass / Timeout'; qc[pKey].pass++;
        m.commentary = m.skipReason === 'standing_exploit' ? 'Strategic pass (+2 penalty, −1 mark).' : 'Turn timed out (+2 penalty, −1 mark).';
      } else {
        m.classification = i === 0 ? 'best' : 'good';
        m.label = i === 0 ? 'Opening Move' : 'Analyzing...';
        m.commentary = `Played ${m.val} at [${m.r + 1},${m.c + 1}]. Deep Apex analysis running...`;
        qc[pKey][m.classification]++;
      }
      m.evalAfter = evaluatePositionForReview(m.gridAfter, m.redFactor, m.yellowFactor, m.player === RED ? YELLOW : RED, (m.turn || i + 1) + 1, 12, 12, (m.turn || i + 1) > 20);
    }
    match.analysis = {
      version: 2, // upgraded to 3 once deep worker batch completes!
      redAccuracy: '—',
      yellowAccuracy: '—',
      qualityCounts: qc,
      coachSummary: 'Running deep Apex Engine analysis (Depth 8) on every turn...'
    };
  }

  // Queue every move in the match through the dedicated Analysis Worker at Depth 8 (220ms/move)
  let batchPendingCount = 0;
  let batchTotalCount = 0;

  function startDeepMatchAnalysis(match) {
    if (!match || !match.moves || match.moves.length === 0) return;
    initWorkers();
    batchAnalysisId++;
    const myBatchId = batchAnalysisId;

    const moves = match.moves;
    let redLeft = 16, yelLeft = 16;
    const jobs = [];

    for (let i = 0; i < moves.length; i++) {
      const m = moves[i];
      const turn = m.turn || (i + 1);
      const isOT = turn > 20;
      const nextRedLeft = m.player === RED ? Math.max(0, redLeft - 1) : redLeft;
      const nextYelLeft = m.player === YELLOW ? Math.max(0, yelLeft - 1) : yelLeft;

      if (i > 0 && !m.isSkippedTurn && m.r !== null && m.c !== null) {
        const prev = moves[i - 1];
        const curFacBefore = m.player === RED ? prev.redFactor : prev.yellowFactor;
        const oppFacBefore = m.player === RED ? prev.yellowFactor : prev.redFactor;
        const playedFactor = m.player === RED ? m.redFactor : m.yellowFactor;
        const afterWin = check4InARow(m.gridAfter);
        jobs.push({
          moveIndex: i,
          params: {
            gridBefore: cloneGrid(prev.gridAfter),
            gridAfter: cloneGrid(m.gridAfter),
            player: m.player,
            curFacBefore,
            oppFacBefore,
            playedFactor,
            playedWon: !!(afterWin && afterWin.winner === m.player),
            turn,
            redLeft,
            yelLeft,
            nextRedLeft,
            nextYelLeft,
            isOT,
            timeLimitMs: 220,
            maxDepth: 8
          }
        });
      } else if (i === 0 && !m.isSkippedTurn && m.r !== null) {
        m.bestMove = { factor: m.redFactor, r: m.r, c: m.c, val: m.val, depth: 8, pv: [] };
        m.classification = 'best';
        m.label = 'Opening Move';
        m.commentary = `Opened with ${m.val} (${m.redFactor}×${m.yellowFactor}) at [${m.r + 1},${m.c + 1}].`;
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

    if (!analysisWorker) {
      // Synchronous fallback if Worker unavailable
      for (const job of jobs) {
        const p = job.params;
        const best = findBestMove({
          grid: p.gridBefore, player: p.player, curFac: p.curFacBefore, oppFac: p.oppFacBefore,
          turnCount: p.turn, redMarksLeft: p.redLeft, yellowMarksLeft: p.yelLeft, isOvertime: p.isOT,
          timeLimitMs: 120, maxDepth: 7, useBook: false
        });
        let evalPlayed = p.playedWon ? 1000000 : 0;
        if (!p.playedWon) {
          const reply = findBestMove({
            grid: p.gridAfter, player: p.player === RED ? YELLOW : RED,
            curFac: p.oppFacBefore, oppFac: p.playedFactor, turnCount: p.turn + 1,
            redMarksLeft: p.nextRedLeft, yellowMarksLeft: p.nextYelLeft, isOvertime: p.isOT || p.turn >= 20,
            timeLimitMs: 80, maxDepth: 6, useBook: false
          });
          evalPlayed = reply ? -reply.score : 0;
        }
        applyAnalyzedStepToMatch(match, job.moveIndex, best, evalPlayed);
      }
      recomputeMatchSummaryStats(match, true);
      updateAnalysisProgressUI(batchTotalCount, batchTotalCount, false);
      return;
    }

    for (const job of jobs) {
      analysisWorker.postMessage({
        type: 'analyzeStep',
        batchId: myBatchId,
        moveIndex: job.moveIndex,
        params: job.params
      });
    }
  }

  function applyAnalyzedStepToMatch(match, moveIndex, bestRes, evalPlayed) {
    const m = match.moves[moveIndex];
    if (!m) return;
    const player = m.player;
    const playedFactor = player === RED ? m.redFactor : m.yellowFactor;
    const afterWin = check4InARow(m.gridAfter);

    const best = (bestRes && bestRes.cell)
      ? { factor: bestRes.factor, r: bestRes.r, c: bestRes.c, val: bestRes.product, depth: bestRes.depth, score: bestRes.score, pv: bestRes.pv || [] }
      : null;
    const evalBest = best ? best.score : evalPlayed;
    const diff = Math.max(0, evalBest - evalPlayed);
    const matchedBest = best && best.r === m.r && best.c === m.c && best.factor === playedFactor;

    let cls = 'good', lbl = 'Good', acc = 78;
    if (afterWin && afterWin.winner === player) { cls = 'brilliant'; lbl = 'Winning Move'; acc = 100; }
    else if (evalPlayed <= -800000 && evalBest > -800000) { cls = 'blunder'; lbl = 'Blunder'; acc = 10; }
    else if (matchedBest || diff <= 65) { cls = 'best'; lbl = 'Best Move'; acc = 98; }
    else if (diff <= 220) { cls = 'excellent'; lbl = 'Excellent'; acc = 90; }
    else if (diff <= 650) { cls = 'good'; lbl = 'Good'; acc = 78; }
    else if (diff <= 1700) { cls = 'inaccuracy'; lbl = 'Inaccuracy'; acc = 54; }
    else { cls = 'blunder'; lbl = 'Blunder'; acc = 18; }

    m.classification = cls;
    m.label = lbl;
    m.accScore = acc;
    m.bestMove = best;
    m.evalAfter = player === RED ? evalPlayed : -evalPlayed;

    if (cls === 'brilliant') {
      m.commentary = `Completed 4-in-a-row at [${m.r + 1},${m.c + 1}] (${m.val}).`;
    } else if (cls === 'blunder') {
      m.commentary = best
        ? `Allowed a decisive refutation. Apex (D${best.depth}) preferred Factor ${best.factor} → [${best.r + 1},${best.c + 1}] (${best.val}).`
        : 'Allowed a decisive tactical reply.';
    } else if (cls === 'inaccuracy') {
      m.commentary = best
        ? `Inaccurate. Factor ${best.factor} → [${best.r + 1},${best.c + 1}] (${best.val}) maintained stronger pressure (D${best.depth}).`
        : 'Slightly imprecise move.';
    } else if (cls === 'best') {
      m.commentary = `Top Apex choice (Depth ${best ? best.depth : '—'}): [${m.r + 1},${m.c + 1}] (${m.val}).`;
    } else {
      m.commentary = `Playable move at [${m.r + 1},${m.c + 1}] (${m.val}).`;
    }
  }

  function recomputeMatchSummaryStats(match, isFinal) {
    const qc = {
      red: { brilliant: 0, great: 0, best: 0, excellent: 0, good: 0, inaccuracy: 0, blunder: 0, pass: 0 },
      yellow: { brilliant: 0, great: 0, best: 0, excellent: 0, good: 0, inaccuracy: 0, blunder: 0, pass: 0 }
    };
    let rSum = 0, rCnt = 0, ySum = 0, yCnt = 0;

    for (let i = 0; i < match.moves.length; i++) {
      const m = match.moves[i];
      const pk = m.player === RED ? 'red' : 'yellow';
      const cls = m.classification || 'good';
      if (qc[pk][cls] !== undefined) qc[pk][cls]++;
      if (!m.isSkippedTurn && m.r !== null) {
        const a = typeof m.accScore === 'number' ? m.accScore : (i === 0 ? 95 : 80);
        if (m.player === RED) { rSum += a; rCnt++; }
        else { ySum += a; yCnt++; }
      }
    }

    const redAcc = rCnt ? (rSum / rCnt).toFixed(1) : '80.0';
    const yelAcc = yCnt ? (ySum / yCnt).toFixed(1) : '80.0';
    match.analysis = {
      version: isFinal ? 3 : 2,
      redAccuracy: redAcc,
      yellowAccuracy: yelAcc,
      qualityCounts: qc,
      coachSummary: `${match.winnerName} finished with ${match.winner === RED ? redAcc : yelAcc}% accuracy across ${match.totalTurns} turns (Deep Apex Depth-8 analysis).`
    };

    if (isFinal) {
      const all = getStoredMatches();
      const idx = all.findIndex(x => x.id === match.id);
      if (idx !== -1) { all[idx] = match; saveStoredMatches(all); }
    }
    if (currentReviewMatch && currentReviewMatch.id === match.id) {
      refreshReviewStatsUI(match);
    }
  }

  function handleAnalysisWorkerMessage(e) {
    const msg = e.data;
    if (msg.type === 'analyzeStepResult') {
      if (msg.batchId !== batchAnalysisId || !currentReviewMatch) return;
      applyAnalyzedStepToMatch(currentReviewMatch, msg.moveIndex, msg.best, msg.evalPlayed);
      batchPendingCount--;
      const done = batchTotalCount - batchPendingCount;
      const isDone = batchPendingCount <= 0;
      updateAnalysisProgressUI(done, batchTotalCount, !isDone);
      recomputeMatchSummaryStats(currentReviewMatch, isDone);
      populateReviewMovesList();
      if (!isWhatIfMode) {
        document.getElementById('review-graph-container').innerHTML = renderMomentumGraphSVG(currentReviewMatch.moves, currentReviewStep);
        if (msg.moveIndex === currentReviewStep || isDone) {
          renderReviewStep(currentReviewStep, false);
        }
      }
      return;
    }

    if (msg.type === 'liveEvalResult') {
      if (msg.id !== liveEvalReqId) return;
      const res = msg.result;
      if (!res) return;
      if (isWhatIfMode) {
        whatIfCurrentBest = res;
        applyLiveBestToBoardAndPanel(res, msg.stage === 2);
      } else {
        liveReviewBest = res;
        applyLiveBestToBoardAndPanel(res, msg.stage === 2);
      }
    }
  }

  function updateAnalysisProgressUI(done, total, active) {
    const bar = document.getElementById('analysis-progress-bar');
    const txt = document.getElementById('analysis-progress-text');
    const badge = document.getElementById('analysis-depth-badge');
    if (!bar) return;
    if (!active) {
      bar.classList.add('hidden');
      return;
    }
    bar.classList.remove('hidden');
    txt.textContent = `Deep Apex Analysis · Move ${done}/${total}`;
    badge.textContent = 'Depth 8';
  }

  // Trigger live 2-stage deep analysis (Stage 1 Depth 6 instant -> Stage 2 Depth 9) for the CURRENT displayed board!
  function triggerLiveBoardEval(gridMat, player, curFac, oppFac, turnEst) {
    if (!curFac || !oppFac || check4InARow(gridMat)) return;
    initWorkers();
    liveEvalReqId++;
    const myId = liveEvalReqId;
    const params = {
      grid: cloneGrid(gridMat),
      player,
      curFac,
      oppFac,
      turnCount: turnEst,
      redMarksLeft: Math.max(1, 16 - Math.floor(turnEst / 2)),
      yellowMarksLeft: Math.max(1, 16 - Math.floor((turnEst - 1) / 2)),
      isOvertime: turnEst > 20
    };
    if (!analysisWorker) {
      const res = findBestMove(Object.assign({}, params, { timeLimitMs: 120, maxDepth: 7, useBook: false }));
      if (res) applyLiveBestToBoardAndPanel(res, true);
      return;
    }
    document.getElementById('stepper-best-tag').textContent = 'Searching...';
    analysisWorker.postMessage({ type: 'liveEval', id: myId, params });
  }

  function applyLiveBestToBoardAndPanel(res, isFinalStage) {
    if (!res || !res.cell) return;
    const box = document.getElementById('stepper-best-move-box');
    box.classList.remove('hidden');
    const sideLabel = isWhatIfMode ? (whatIfTurnPlayer === RED ? 'Red' : 'Yellow') : (currentReviewMatch && currentReviewStep >= 0 ? (currentReviewMatch.moves[currentReviewStep].player === RED ? 'Yellow next' : 'Red next') : 'Next');
    document.getElementById('stepper-best-move-text').textContent =
      `${sideLabel}: Factor ${res.factor} → [${res.r + 1},${res.c + 1}] (${res.product})`;
    document.getElementById('stepper-best-tag').textContent =
      `Depth ${res.depth}${isFinalStage ? '' : '+'}`;
    document.getElementById('stepper-pv-line').textContent = formatPV(res.pv);

    // Highlight BEST directly on the review board
    document.querySelectorAll('#review-grid-container .review-cell').forEach(cell => {
      const r = parseInt(cell.dataset.row, 10);
      const c = parseInt(cell.dataset.col, 10);
      cell.classList.toggle('is-recommended', r === res.r && c === res.c && !cell.classList.contains('is-red') && !cell.classList.contains('is-yellow'));
    });

    // Update live eval bar from Red's perspective
    const evalSide = isWhatIfMode ? whatIfTurnPlayer : (currentReviewMatch && currentReviewStep >= 0 ? (currentReviewMatch.moves[currentReviewStep].player === RED ? YELLOW : RED) : RED);
    const evRed = evalSide === RED ? res.score : -res.score;
    const redPct = Math.max(6, Math.min(94, 50 + Math.tanh(evRed / 2600) * 44));
    document.getElementById('eval-bar-yellow').style.height = `${(100 - redPct).toFixed(1)}%`;
    document.getElementById('eval-score-text').textContent = Math.abs(evRed) > 500000 ? (evRed > 0 ? 'M' : '-M') : (evRed / 500).toFixed(1);
  }

  // ── History Modal ─────────────────────────────────────────────────────────
  function openHistoryModal() { renderHistoryList(); document.getElementById('history-modal').classList.remove('hidden'); }
  function closeHistoryModal() { document.getElementById('history-modal').classList.add('hidden'); }

  function setHistoryFilter(filter) {
    historyFilter = filter;
    document.getElementById('btn-filter-all').classList.toggle('active', filter === 'all');
    document.getElementById('btn-filter-starred').classList.toggle('active', filter === 'starred');
    renderHistoryList();
  }

  function escapeHtml(str) {
    return String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function renderHistoryList() {
    const matches = getStoredMatches();
    const query = (document.getElementById('history-search').value || '').trim().toLowerCase();
    document.getElementById('history-stats-subtitle').textContent = `${matches.length} saved · ${matches.filter(m => m.isStarred).length} starred`;

    const filtered = matches.filter(m => {
      if (historyFilter === 'starred' && !m.isStarred) return false;
      if (!query) return true;
      return `${m.customTitle || ''} ${m.customNote || ''} ${m.winnerName || ''} ${m.dateStr || ''} ${m.reason || ''}`.toLowerCase().includes(query);
    });

    const container = document.getElementById('history-list-container');
    if (filtered.length === 0) {
      container.innerHTML = `<div style="text-align:center; padding:32px; color:var(--ink-muted); font-size:12.5px;">No matches found. Complete a game to review it here.</div>`;
      return;
    }

    container.innerHTML = filtered.map(m => {
      const chipCls = m.winner === RED ? 'red' : (m.winner === YELLOW ? 'yellow' : '');
      const title = m.customTitle ? escapeHtml(m.customTitle) : `${escapeHtml(m.p1Title || 'Red')} vs ${escapeHtml(m.p2Title || 'Yellow')}`;
      const noteHtml = m.customNote ? `<div class="history-item-note">${escapeHtml(m.customNote)}</div>` : '';
      return `
        <div class="history-item">
          <div class="history-item-main" onclick="openGameReview('${m.id}')">
            <div class="history-item-title">
              <span>${title}</span>
              <span class="result-chip ${chipCls}" style="padding:1px 7px; font-size:10px;">${escapeHtml(m.winnerName || 'Draw')}</span>
            </div>
            <div class="history-item-meta">${escapeHtml(m.dateStr || '')} ${escapeHtml(m.timeStr || '')} · ${m.totalTurns || 0} turns · 3s: ${m.red3s || 0}–${m.yellow3s || 0}</div>
            ${noteHtml}
          </div>
          <div class="history-item-actions">
            <button class="star-btn ${m.isStarred ? 'starred' : ''}" onclick="toggleMatchStar('${m.id}', event)" title="Star">${m.isStarred ? '★' : '☆'}</button>
            <button class="btn btn-outline" style="padding:4px 8px;" onclick="editMatchNote('${m.id}', event)">Edit</button>
            <button class="btn btn-outline" style="padding:4px 8px;" onclick="openGameReview('${m.id}')">Review</button>
            <button class="btn btn-danger-ghost" style="padding:4px 8px;" onclick="deleteMatch('${m.id}', event)">Del</button>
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

  function showConfirmDialog({ title, desc, confirmText = 'Confirm', onConfirm }) {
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
      showToast('Match details updated');
    }
    closeEditNoteModal();
  }

  function deleteMatch(id, event) {
    if (event) event.stopPropagation();
    showConfirmDialog({
      title: 'Delete Match?',
      desc: 'This match will be permanently removed from local storage.',
      confirmText: 'Delete',
      onConfirm: () => { saveStoredMatches(getStoredMatches().filter(m => m.id !== id)); renderHistoryList(); showToast('Match deleted'); }
    });
  }

  function deleteCurrentReviewMatch() {
    if (!currentReviewMatch) return;
    const id = currentReviewMatch.id;
    showConfirmDialog({
      title: 'Delete Match?',
      desc: 'Remove this match from history?',
      confirmText: 'Delete',
      onConfirm: () => { saveStoredMatches(getStoredMatches().filter(m => m.id !== id)); closeGameReview(); openHistoryModal(); showToast('Match deleted'); }
    });
  }

  function clearUnstarredHistory() {
    const matches = getStoredMatches();
    const unstarred = matches.filter(m => !m.isStarred).length;
    if (unstarred === 0) { showToast('No unstarred matches to purge.'); return; }
    showConfirmDialog({
      title: 'Purge Unstarred Matches?',
      desc: `Remove ${unstarred} unstarred match(es)? Starred matches are kept.`,
      confirmText: 'Purge',
      onConfirm: () => { saveStoredMatches(matches.filter(m => m.isStarred)); renderHistoryList(); showToast(`Purged ${unstarred} match(es)`); }
    });
  }

  // ── Export / Import / Share ───────────────────────────────────────────────
  function downloadJSONBlob(data, filename) {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
  }

  function openExportModal() {
    const matches = getStoredMatches();
    document.getElementById('export-modal-subtitle').textContent = `${matches.length} total · ${matches.filter(m => m.isStarred).length} starred`;
    document.getElementById('lrp-export-modal').classList.remove('hidden');
  }
  function closeExportModal() { document.getElementById('lrp-export-modal').classList.add('hidden'); }

  function exportHistoryAction(type) {
    const matches = getStoredMatches();
    const subset = type === 'starred' ? matches.filter(m => m.isStarred) : matches;
    if (subset.length === 0) { showToast('Nothing to export.'); return; }
    const payload = { app: 'LRPenguin', exportedAt: new Date().toISOString(), matches: subset };
    if (type === 'clipboard') {
      navigator.clipboard.writeText(JSON.stringify(payload, null, 2)).then(() => showToast('History copied')).catch(() => showToast('Clipboard blocked'));
    } else {
      downloadJSONBlob(payload, `lrpenguin-${type}-${new Date().toISOString().slice(0, 10)}.json`);
      showToast(`Exported ${subset.length} match(es)`);
    }
    closeExportModal();
  }

  function shareCurrentReviewMatch() {
    if (!currentReviewMatch) return;
    const payload = { app: 'LRPenguin', matches: [currentReviewMatch] };
    document.getElementById('share-modal-subtitle').textContent = currentReviewMatch.customTitle || `${currentReviewMatch.p1Title} vs ${currentReviewMatch.p2Title}`;
    document.getElementById('share-json-output').value = JSON.stringify(payload, null, 2);
    document.getElementById('lrp-share-modal').classList.remove('hidden');
  }
  function closeShareMatchModal() { document.getElementById('lrp-share-modal').classList.add('hidden'); }
  function copyShareMatchJSON() {
    navigator.clipboard.writeText(document.getElementById('share-json-output').value).then(() => showToast('Match JSON copied')).catch(() => showToast('Clipboard blocked'));
  }
  function downloadSingleMatchFile() {
    if (!currentReviewMatch) return;
    downloadJSONBlob({ app: 'LRPenguin', matches: [currentReviewMatch] }, `lrpenguin-match-${currentReviewMatch.id}.json`);
    showToast('Match downloaded');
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
    try {
      const data = JSON.parse(raw);
      const arr = Array.isArray(data) ? data : (Array.isArray(data.matches) ? data.matches : (data.id && data.moves ? [data] : []));
      const valid = arr.filter(m => m && Array.isArray(m.moves));
      if (valid.length === 0) { showToast('No valid matches found.'); return; }
      pendingImportMatches = valid;
      document.getElementById('import-preview-summary').textContent = `Found ${valid.length} valid match(es) ready to import.`;
      document.getElementById('import-preview-box').classList.remove('hidden');
    } catch (e) { showToast('Invalid JSON.'); }
  }
  function executePendingImport() {
    if (pendingImportMatches.length === 0) return;
    if (importStrategy === 'replace') saveStoredMatches(pendingImportMatches.slice(0, MAX_HISTORY_CAP));
    else {
      const existing = getStoredMatches();
      const ids = new Set(existing.map(m => m.id));
      saveStoredMatches([...pendingImportMatches.filter(m => !ids.has(m.id)), ...existing].slice(0, MAX_HISTORY_CAP));
    }
    closeImportModal(); renderHistoryList(); showToast(`Imported ${pendingImportMatches.length} match(es)`);
  }

  // ── Game Review & Instant One-Click What-If Sandbox ───────────────────────
  function initReviewBoardDOM() {
    const container = document.getElementById('review-grid-container');
    if (container.children.length === 0) {
      for (let r = 0; r < 9; r++) {
        for (let c = 0; c < 9; c++) {
          const div = document.createElement('div');
          div.className = 'review-cell';
          div.dataset.row = r; div.dataset.col = c;
          div.textContent = BOARD_DATA[r][c];
          div.onclick = () => onReviewCellClicked(r, c);
          container.appendChild(div);
        }
      }
    }
    const track = document.getElementById('review-factor-track');
    if (track.children.length === 0) {
      for (let f = 1; f <= 9; f++) {
        const div = document.createElement('div');
        div.className = 'review-factor-btn';
        div.dataset.factor = f;
        div.innerHTML = `<span>${f}</span><div class="pawn-slot" style="height:10px;"></div>`;
        div.onclick = () => onReviewFactorClicked(f);
        track.appendChild(div);
      }
    }
  }

  function reviewCurrentGameFromModal() {
    document.getElementById('game-over-modal').classList.add('hidden');
    if (lastFinishedMatch) openGameReview(lastFinishedMatch.id);
  }

  function openHistoryFromReview() { closeGameReview(); openHistoryModal(); }

  function refreshReviewStatsUI(match) {
    const redAcc = match.analysis ? match.analysis.redAccuracy : '—';
    const yelAcc = match.analysis ? match.analysis.yellowAccuracy : '—';
    document.getElementById('review-p1-acc-pill').textContent = redAcc === '—' ? '—' : `${redAcc}%`;
    document.getElementById('summary-p1-acc').textContent = redAcc === '—' ? '—' : `${redAcc}%`;
    document.getElementById('review-p2-acc-pill').textContent = yelAcc === '—' ? '—' : `${yelAcc}%`;
    document.getElementById('summary-p2-acc').textContent = yelAcc === '—' ? '—' : `${yelAcc}%`;

    const q = match.analysis && match.analysis.qualityCounts;
    if (q) {
      ['brilliant', 'great', 'best', 'excellent', 'good', 'inaccuracy', 'blunder', 'pass'].forEach(k => {
        document.getElementById(`count-${k}-red`).textContent = q.red[k] || 0;
        document.getElementById(`count-${k}-yellow`).textContent = q.yellow[k] || 0;
      });
    }
    document.getElementById('coach-summary-msg').textContent = (match.analysis && match.analysis.coachSummary) || match.reason;
  }

  function openGameReview(matchId) {
    closeHistoryModal();
    clearInterval(reviewAutoplayTimer);
    reviewAutoplayTimer = null;

    const matches = getStoredMatches();
    const match = matches.find(m => m.id === matchId);
    if (!match) { showToast('Match not found.'); return; }

    currentReviewMatch = match;
    initReviewBoardDOM();

    document.getElementById('review-subtitle').textContent =
      `${match.customTitle ? match.customTitle + ' · ' : ''}${match.gameMode === 'ai' ? 'vs Apex Bot' : 'Pass & Play'} · ${match.totalTurns} Turns · ${match.dateStr}`;
    const badge = document.getElementById('review-result-badge');
    badge.textContent = `${match.winnerName} Won`;
    badge.className = match.winner === RED ? 'result-chip red' : (match.winner === YELLOW ? 'result-chip yellow' : 'result-chip');
    updateReviewStarBtn();

    document.getElementById('review-p1-name').textContent = match.p1Title || 'Player 1 (Red)';
    document.getElementById('review-p2-name').textContent = match.p2Title || 'Player 2 (Yellow)';
    refreshReviewStatsUI(match);

    populateReviewMovesList();
    // Open DIRECTLY into Move-by-Move so the best move is immediately visible with zero extra clicks!
    currentReviewStep = Math.max(0, (match.moves ? match.moves.length - 1 : 0));
    startMoveReview(currentReviewStep);
    updateAutoplayBtn();
    document.getElementById('game-review-modal').classList.remove('hidden');

    // Launch deep Depth-8 asynchronous analysis if not already v3 analyzed
    if (!match.analysis || match.analysis.version !== 3) {
      startDeepMatchAnalysis(match);
    } else {
      updateAnalysisProgressUI(0, 0, false);
    }
  }

  function closeGameReview() {
    exitWhatIfMode(false);
    clearInterval(reviewAutoplayTimer);
    reviewAutoplayTimer = null;
    batchAnalysisId++;
    liveEvalReqId++;
    document.getElementById('game-review-modal').classList.add('hidden');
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
    const w = 320, h = 64;
    const pts = moves.map((m, i) => {
      const x = moves.length === 1 ? w / 2 : (i / (moves.length - 1)) * (w - 16) + 8;
      const ev = typeof m.evalAfter === 'number' ? m.evalAfter : 0;
      const norm = Math.tanh(ev / 2400);
      const y = (h / 2) - norm * (h / 2 - 8);
      return { x, y, i };
    });
    const pathD = pts.map((p, idx) => `${idx === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
    const dots = pts.map(p => {
      const active = p.i === activeIndex;
      return `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${active ? 4.5 : 2.8}" fill="${active ? '#1c1917' : '#1f6f54'}" stroke="#fff" stroke-width="1" style="cursor:pointer" onclick="jumpReviewStep(${p.i})"/>`;
    }).join('');
    return `<svg viewBox="0 0 ${w} ${h}" width="100%" height="100%" preserveAspectRatio="none"><line x1="0" y1="${h / 2}" x2="${w}" y2="${h / 2}" stroke="#e2dcd0" stroke-width="1" stroke-dasharray="3,3"/><path d="${pathD}" fill="none" stroke="#1f6f54" stroke-width="2" stroke-linejoin="round"/>${dots}</svg>`;
  }

  function populateReviewMovesList() {
    const list = document.getElementById('review-moves-list');
    if (!currentReviewMatch || !currentReviewMatch.moves) { list.innerHTML = ''; return; }
    list.innerHTML = currentReviewMatch.moves.map((m, idx) => {
      const dotCls = `q-${m.classification || 'good'}`;
      const desc = m.isSkippedTurn ? 'Timeout / Pass' : `[${m.r + 1},${m.c + 1}] · ${m.val} (${m.redFactor}×${m.yellowFactor})`;
      return `<div class="move-row ${idx === currentReviewStep ? 'active' : ''}" data-step="${idx}" onclick="jumpReviewStep(${idx})"><span><span class="q-dot ${dotCls}"></span><strong class="mono">${idx + 1}.</strong> ${escapeHtml(m.playerName || '')}</span><span class="mono" style="color:var(--ink-muted);">${desc}</span></div>`;
    }).join('');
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
    if (isWhatIfMode) exitWhatIfMode(false);

    const moves = currentReviewMatch.moves;
    const total = moves.length;
    currentReviewStep = Math.max(-1, Math.min(total - 1, stepIndex));

    const move = currentReviewStep >= 0 ? moves[currentReviewStep] : null;
    const gridToShow = move ? move.gridAfter : createEmptyGrid();
    const rf = move ? move.redFactor : null;
    const yf = move ? move.yellowFactor : null;
    const nextPlayer = move ? (move.player === RED ? YELLOW : RED) : RED;
    const nextCurFac = nextPlayer === RED ? rf : yf;
    const nextOppFac = nextPlayer === RED ? yf : rf;
    const bestFromPrev = move && move.bestMove;
    const winOnBoard = check4InARow(gridToShow);
    const { redThreatCells, yelThreatCells, gapCells } = computeThreatSets(gridToShow);

    const cells = document.querySelectorAll('#review-grid-container .review-cell');
    cells.forEach(cell => {
      const r = parseInt(cell.dataset.row, 10);
      const c = parseInt(cell.dataset.col, 10);
      const p = gridToShow[r][c];
      const key = `${r},${c}`;
      let cls = 'review-cell';
      if (p === RED) cls += ' is-red';
      else if (p === YELLOW) cls += ' is-yellow';

      // Threat line visual highlights
      if (p === RED && redThreatCells.has(key)) cls += ' is-threat-red';
      else if (p === YELLOW && yelThreatCells.has(key)) cls += ' is-threat-yellow';
      else if (p === EMPTY && gapCells.has(key)) cls += ' is-threat-gap';

      if (move && move.r === r && move.c === c) cls += ' is-active';

      // One-click reachable cells for next player (so user can click ANY reachable number immediately!)
      const directF = (!winOnBoard && p === EMPTY && nextCurFac && nextOppFac)
        ? getDirectFactorForCell(r, c, gridToShow, nextCurFac, nextOppFac)
        : null;
      if (directF !== null) {
        cls += ' is-reachable';
        cell.title = `Click to play Factor ${directF} → ${BOARD_DATA[r][c]}`;
      } else {
        cell.title = '';
      }

      // Immediately show BEST move recommendation on the board (for missed best on this turn!)
      if (bestFromPrev && p === EMPTY && bestFromPrev.r === r && bestFromPrev.c === c) {
        cls += ' is-recommended';
      }
      cell.className = cls;
    });

    document.querySelectorAll('#review-factor-track .review-factor-btn').forEach(btn => {
      const f = parseInt(btn.dataset.factor, 10);
      btn.classList.remove('selected');
      const slot = btn.querySelector('.pawn-slot');
      slot.innerHTML = '';
      if (rf === f) slot.innerHTML += '<span class="pawn-token red" style="width:9px;height:9px;"></span>';
      if (yf === f) slot.innerHTML += '<span class="pawn-token yellow" style="width:9px;height:9px;"></span>';
    });

    document.getElementById('review-factors-status').textContent =
      (rf && yf) ? `Red: ${rf} × Yellow: ${yf} = ${rf * yf}` : 'Start Position';
    document.getElementById('board-step-display').textContent = `${currentReviewStep + 1} / ${total}`;
    document.getElementById('stepper-counter-label').textContent = `Move ${currentReviewStep + 1} of ${total}`;

    const ev = move && typeof move.evalAfter === 'number' ? move.evalAfter : 0;
    const redPct = Math.max(6, Math.min(94, 50 + Math.tanh(ev / 2600) * 44));
    document.getElementById('eval-bar-yellow').style.height = `${(100 - redPct).toFixed(1)}%`;
    document.getElementById('eval-score-text').textContent = Math.abs(ev) > 500000 ? (ev > 0 ? 'M' : '-M') : (ev / 500).toFixed(1);

    const bestBox = document.getElementById('stepper-best-move-box');
    if (move) {
      document.getElementById('stepper-badge').textContent = move.label || 'Move';
      document.getElementById('stepper-turn-title').textContent = `Turn ${move.turn || currentReviewStep + 1} · ${move.playerName}`;
      document.getElementById('stepper-commentary').textContent = move.commentary || '';
      if (bestFromPrev) {
        bestBox.classList.remove('hidden');
        document.getElementById('stepper-best-move-text').textContent =
          `Factor ${bestFromPrev.factor} → [${bestFromPrev.r + 1},${bestFromPrev.c + 1}] (${bestFromPrev.val})`;
        document.getElementById('stepper-best-tag').textContent = bestFromPrev.depth ? `Depth ${bestFromPrev.depth}` : 'BEST';
        document.getElementById('stepper-pv-line').textContent = formatPV(bestFromPrev.pv);
      } else {
        bestBox.classList.add('hidden');
      }
      // If position isn't over yet, also compute live deep next-move best in Analysis Worker if requested & no missed-move override!
      if (runLiveEval && !winOnBoard && nextCurFac && nextOppFac && !bestFromPrev) {
        triggerLiveBoardEval(gridToShow, nextPlayer, nextCurFac, nextOppFac, (move.turn || currentReviewStep + 1) + 1);
      }
    } else {
      document.getElementById('stepper-badge').textContent = 'Start';
      document.getElementById('stepper-turn-title').textContent = 'Initial Board';
      document.getElementById('stepper-commentary').textContent = 'Empty 9×9 board before Turn 1.';
      bestBox.classList.add('hidden');
    }

    document.getElementById('review-graph-container').innerHTML = renderMomentumGraphSVG(moves, currentReviewStep);
    document.querySelectorAll('#review-moves-list .move-row').forEach(row => {
      row.classList.toggle('active', parseInt(row.dataset.step, 10) === currentReviewStep);
    });
  }

  function stepReview(delta) { renderReviewStep(currentReviewStep + delta, true); }
  function jumpReviewStep(idx) { renderReviewStep(idx, true); }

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
    if (txt) txt.textContent = reviewAutoplayTimer ? 'Pause' : 'Play';
  }

  // ── What-If Sandbox with ONE-CLICK Direct Board Play + Live Deep Worker Eval ─
  function toggleWhatIfMode() {
    if (isWhatIfMode) exitWhatIfMode(true);
    else startWhatIfMode(currentReviewStep);
  }

  function tryEngineMoveInWhatIf() {
    if (!currentReviewMatch || currentReviewStep < 0) return;
    const m = currentReviewMatch.moves[currentReviewStep];
    if (!m || !m.bestMove) { showToast('No alternate Apex line for this move.'); return; }
    startWhatIfMode(currentReviewStep - 1, m.bestMove);
  }

  function startWhatIfMode(baseStep, initialMove = null) {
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

    if (initialMove) applyWhatIfMove(initialMove.factor, initialMove.r, initialMove.c, true);

    document.getElementById('review-whatif-banner').classList.remove('hidden');
    document.getElementById('whatif-variation-box').classList.remove('hidden');
    document.getElementById('whatif-toggle-label').textContent = 'Exit What-If';
    renderWhatIfUI(true);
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
    document.getElementById('whatif-toggle-label').textContent = 'What-If Sandbox';
    if (rerender) renderReviewStep(currentReviewStep, true);
  }

  function applyWhatIfMove(factor, r, c, isEngineMove = false) {
    whatIfSnapshots.push({ grid: cloneGrid(whatIfGrid), rf: whatIfRedFactor, yf: whatIfYellowFactor, turn: whatIfTurnPlayer });
    const player = whatIfTurnPlayer;
    if (player === RED) whatIfRedFactor = factor; else whatIfYellowFactor = factor;
    whatIfGrid[r][c] = player;
    whatIfMovesTrail.push({ player, factor, r, c, val: BOARD_DATA[r][c], isEngineMove });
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
    renderWhatIfUI(true);
  }

  function onReviewFactorClicked(f) {
    if (!isWhatIfMode) startWhatIfMode(currentReviewStep);
    if (check4InARow(whatIfGrid)) { showToast('Line ended in 4-in-a-row. Undo or exit.'); return; }
    const curFac = whatIfTurnPlayer === RED ? whatIfRedFactor : whatIfYellowFactor;
    const oppFac = whatIfTurnPlayer === RED ? whatIfYellowFactor : whatIfRedFactor;
    if (f === curFac) { showToast('Must shift pawn to a different factor.'); return; }
    if (getEmptyCellsForProduct(f * oppFac, whatIfGrid).length === 0) { showToast(`Product ${f * oppFac} has no open cells.`); return; }
    whatIfSelectedFactor = f;
    renderWhatIfUI(false);
  }

  // ONE-CLICK DIRECT BOARD MOVE on Review & What-If Board!
  function onReviewCellClicked(r, c) {
    if (!isWhatIfMode) {
      // Directly enter What-If from current step and play this reachable cell in ONE CLICK!
      if (!currentReviewMatch || currentReviewStep < 0) return;
      const move = currentReviewMatch.moves[currentReviewStep];
      if (!move || check4InARow(move.gridAfter)) return;
      const nextSide = move.player === RED ? YELLOW : RED;
      const curFac = nextSide === RED ? move.redFactor : move.yellowFactor;
      const oppFac = nextSide === RED ? move.yellowFactor : move.redFactor;
      const directF = getDirectFactorForCell(r, c, move.gridAfter, curFac, oppFac);
      if (directF === null) {
        showToast('Not reachable from the opponent\'s current factor.');
        return;
      }
      startWhatIfMode(currentReviewStep, { factor: directF, r, c });
      return;
    }

    if (check4InARow(whatIfGrid)) { showToast('Line ended in 4-in-a-row. Undo or exit.'); return; }
    const curFac = whatIfTurnPlayer === RED ? whatIfRedFactor : whatIfYellowFactor;
    const oppFac = whatIfTurnPlayer === RED ? whatIfYellowFactor : whatIfRedFactor;

    // If user manually selected a factor first, honor it; otherwise auto-compute factor in ONE CLICK!
    let factorToUse = whatIfSelectedFactor;
    if (factorToUse !== null) {
      if (whatIfGrid[r][c] !== EMPTY || BOARD_DATA[r][c] !== factorToUse * oppFac) {
        // Check if they clicked another directly reachable cell instead
        const directF = getDirectFactorForCell(r, c, whatIfGrid, curFac, oppFac);
        if (directF === null) return;
        factorToUse = directF;
      }
    } else {
      factorToUse = getDirectFactorForCell(r, c, whatIfGrid, curFac, oppFac);
      if (factorToUse === null) {
        showToast('Not reachable from current opponent factor.');
        return;
      }
    }

    applyWhatIfMove(factorToUse, r, c, false);
    renderWhatIfUI(true);
  }

  function playWhatIfBotMove() {
    if (!isWhatIfMode) return;
    if (check4InARow(whatIfGrid)) { showToast('Position already won.'); return; }
    // If live worker already found a deep best move, play it instantaneously!
    if (whatIfCurrentBest && whatIfCurrentBest.cell) {
      applyWhatIfMove(whatIfCurrentBest.factor, whatIfCurrentBest.r, whatIfCurrentBest.c, true);
      renderWhatIfUI(true);
      return;
    }
    const curFac = whatIfTurnPlayer === RED ? whatIfRedFactor : whatIfYellowFactor;
    const oppFac = whatIfTurnPlayer === RED ? whatIfYellowFactor : whatIfRedFactor;
    const turnEst = Math.max(2, whatIfBaseStep + 2 + whatIfMovesTrail.length);
    const res = findBestMove({
      grid: whatIfGrid, player: whatIfTurnPlayer, curFac, oppFac, turnCount: turnEst,
      redMarksLeft: 12, yellowMarksLeft: 12, isOvertime: turnEst > 20, timeLimitMs: 320, maxDepth: 8, useBook: false
    });
    if (!res || !res.cell) { showToast('No legal moves.'); return; }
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

    document.querySelectorAll('#review-grid-container .review-cell').forEach(cell => {
      const r = parseInt(cell.dataset.row, 10);
      const c = parseInt(cell.dataset.col, 10);
      const p = whatIfGrid[r][c];
      const key = `${r},${c}`;
      let cls = 'review-cell';
      if (p === RED) cls += ' is-red';
      else if (p === YELLOW) cls += ' is-yellow';
      else if (targetProd !== null && BOARD_DATA[r][c] === targetProd) cls += ' is-target';

      if (p === RED && redThreatCells.has(key)) cls += ' is-threat-red';
      else if (p === YELLOW && yelThreatCells.has(key)) cls += ' is-threat-yellow';
      else if (p === EMPTY && gapCells.has(key)) cls += ' is-threat-gap';

      const directF = (!win && p === EMPTY) ? getDirectFactorForCell(r, c, whatIfGrid, curFac, oppFac) : null;
      if (directF !== null && targetProd === null) {
        cls += ' is-reachable';
        cell.title = `Click to play Factor ${directF} → ${BOARD_DATA[r][c]}`;
      } else {
        cell.title = '';
      }

      if (whatIfCurrentBest && whatIfCurrentBest.r === r && whatIfCurrentBest.c === c && p === EMPTY && targetProd === null) {
        cls += ' is-recommended';
      }
      cell.className = cls;
    });

    document.querySelectorAll('#review-factor-track .review-factor-btn').forEach(btn => {
      const f = parseInt(btn.dataset.factor, 10);
      btn.classList.toggle('selected', whatIfSelectedFactor === f);
      const slot = btn.querySelector('.pawn-slot');
      slot.innerHTML = '';
      if (whatIfRedFactor === f) slot.innerHTML += '<span class="pawn-token red" style="width:9px;height:9px;"></span>';
      if (whatIfYellowFactor === f) slot.innerHTML += '<span class="pawn-token yellow" style="width:9px;height:9px;"></span>';
    });

    document.getElementById('whatif-turn-badge').textContent = win
      ? `${win.winner === RED ? 'Red' : 'Yellow'} Won`
      : (whatIfTurnPlayer === RED ? "Red's Turn" : "Yellow's Turn");
    document.getElementById('review-factors-status').textContent =
      `Red: ${whatIfRedFactor} × Yellow: ${whatIfYellowFactor} = ${whatIfRedFactor * whatIfYellowFactor}`;

    const trail = document.getElementById('whatif-moves-trail');
    trail.innerHTML = whatIfMovesTrail.length === 0
      ? '<span style="color:var(--ink-muted);">Click any dotted cell directly on the board.</span>'
      : whatIfMovesTrail.map((mv, i) =>
          `<span style="padding:1px 5px; background:var(--surface); border:1px solid var(--border); border-radius:4px;">${i + 1}.${mv.player === RED ? 'R' : 'Y'} ${mv.factor}→[${mv.r + 1},${mv.c + 1}](${mv.val})</span>`
        ).join('');

    if (runDeepEval && !win) {
      triggerLiveBoardEval(whatIfGrid, whatIfTurnPlayer, curFac, oppFac, turnEst);
    } else if (win) {
      document.getElementById('stepper-best-move-box').classList.add('hidden');
      const evWin = win.winner === RED ? 1000000 : -1000000;
      document.getElementById('eval-bar-yellow').style.height = win.winner === RED ? '6%' : '94%';
      document.getElementById('eval-score-text').textContent = win.winner === RED ? 'M' : '-M';
    }
  }

  // ── Tactical Puzzles Mode (Clear Active Pawn + Deep Engine Refutations) ───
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
    if (gridEl.children.length === 0) {
      for (let r = 0; r < 9; r++) {
        for (let c = 0; c < 9; c++) {
          const div = document.createElement('div');
          div.className = 'review-cell';
          div.dataset.row = r; div.dataset.col = c;
          div.textContent = BOARD_DATA[r][c];
          div.onclick = () => onPuzzleCellClicked(r, c);
          div.onmouseenter = () => onPuzzleCellHover(r, c);
          div.onmouseleave = () => resetPuzzleEquationPreview();
          gridEl.appendChild(div);
        }
      }
    }
    const track = document.getElementById('puzzle-factor-track');
    if (track.children.length === 0) {
      for (let f = 1; f <= 9; f++) {
        const div = document.createElement('div');
        div.className = 'review-factor-btn';
        div.dataset.factor = f;
        div.innerHTML = `<span>${f}</span><div class="pawn-slot" style="height:10px;"></div><div class="factor-micro-tag"></div>`;
        div.onclick = () => onPuzzleFactorClicked(f);
        track.appendChild(div);
      }
    }
  }

  function resetPuzzleEquationPreview() {
    const list = window.LRPPuzzles || [];
    const p = list[currentPuzzleIdx];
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

  function openPuzzlesModal() {
    if (!window.LRPPuzzles || window.LRPPuzzles.length === 0) return;
    initPuzzleDOM();
    loadPuzzle(currentPuzzleIdx);
    document.getElementById('puzzles-modal').classList.remove('hidden');
  }

  function closePuzzlesModal() {
    document.getElementById('puzzles-modal').classList.add('hidden');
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
    puzzleHintShown = false;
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

    document.getElementById('puzzle-progress-pill').textContent = `${solved.size} / ${list.length} Solved`;
    document.getElementById('puzzle-header-title').textContent = p.title;
    document.getElementById('puzzle-category-badge').textContent = p.category;

    // Prominent color-coded Active Pawn Banner
    const banner = document.getElementById('puzzle-turn-banner');
    banner.className = isRedMove ? 'puzzle-turn-banner turn-red' : 'puzzle-turn-banner turn-yellow';
    document.getElementById('puzzle-turn-swatch').className = isRedMove ? 'player-swatch red' : 'player-swatch yellow';
    document.getElementById('puzzle-turn-banner-text').textContent = isRedMove
      ? `YOUR TURN: SHIFT RED PAWN (FROM ${puzzleRedFac})`
      : `YOUR TURN: SHIFT YELLOW PAWN (FROM ${puzzleYelFac})`;

    document.getElementById('puzzle-factor-role-label').textContent = isRedMove
      ? `RED PAWN MOVES · YELLOW LOCKED ON ${puzzleYelFac}`
      : `YELLOW PAWN MOVES · RED LOCKED ON ${puzzleRedFac}`;

    document.getElementById('puzzle-turn-meta').textContent = `Turn ${p.turnCount} · ${isRedMove ? 'Red' : 'Yellow'} to Move`;
    document.getElementById('puzzle-index-label').textContent = `${currentPuzzleIdx + 1} / ${list.length}`;
    document.getElementById('puzzle-prompt-text').textContent = p.prompt;
    document.getElementById('puzzle-factors-status').textContent = `Red: ${puzzleRedFac} × Yellow: ${puzzleYelFac}`;
    resetPuzzleEquationPreview();

    document.querySelectorAll('#puzzle-grid-container .review-cell').forEach(cell => {
      const r = parseInt(cell.dataset.row, 10);
      const c = parseInt(cell.dataset.col, 10);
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
        cell.title = `Click to shift ${isRedMove ? 'Red' : 'Yellow'} → Factor ${directF} (${directF}×${oppFac} = ${BOARD_DATA[r][c]})`;
      } else {
        cell.title = '';
      }

      if (puzzleWrongCell && puzzleWrongCell.r === r && puzzleWrongCell.c === c && val === EMPTY) {
        cls += ' is-wrong-attempt';
      }
      if (puzzleRefutationCell && puzzleRefutationCell.r === r && puzzleRefutationCell.c === c && val === EMPTY) {
        cls += ' is-refutation';
      }
      if (revealBest && r === p.solution.r && c === p.solution.c && val === EMPTY) {
        cls += ' is-recommended';
      }
      cell.className = cls;
    });

    // Clear visual distinction on the Factor Track: moving player's pawn (FROM) vs frozen opponent pawn (LOCKED)
    document.querySelectorAll('#puzzle-factor-track .review-factor-btn').forEach(btn => {
      const f = parseInt(btn.dataset.factor, 10);
      const isOrigin = (f === curFac);
      const isAnchor = (f === oppFac);
      btn.classList.toggle('selected', puzzleSelectedFac === f);
      btn.classList.toggle('is-moving-origin', isOrigin && !isAnchor);
      btn.classList.toggle('is-locked-anchor', isAnchor);

      const slot = btn.querySelector('.pawn-slot');
      slot.innerHTML = '';
      if (puzzleRedFac === f) slot.innerHTML += '<span class="pawn-token red" style="width:9px;height:9px;" title="Red Pawn"></span>';
      if (puzzleYelFac === f) slot.innerHTML += '<span class="pawn-token yellow" style="width:9px;height:9px;" title="Yellow Pawn"></span>';

      const tag = btn.querySelector('.factor-micro-tag');
      if (tag) {
        if (isOrigin && isAnchor) tag.textContent = 'LOCK/MV';
        else if (isAnchor) tag.textContent = 'LOCKED';
        else if (isOrigin) tag.textContent = 'FROM';
        else tag.textContent = '';
      }
    });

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
      showToast(`Your ${p.player === RED ? 'Red' : 'Yellow'} pawn is already on ${curFac} — shift to a different number.`);
      return;
    }
    if (getEmptyCellsForProduct(f * oppFac, puzzleGrid).length === 0) {
      showToast(`No open cells for ${f}×${oppFac} = ${f * oppFac}.`);
      return;
    }
    puzzleSelectedFac = f;
    puzzleWrongCell = null;
    puzzleRefutationCell = null;
    renderPuzzleUI(false);
  }

  // Deep Live Apex Engine Refutation when the user plays a wrong puzzle move!
  function buildDeepPuzzleRefutation(p, factorUsed, r, c) {
    const opp = p.player === RED ? YELLOW : RED;
    const myName = p.player === RED ? 'Red' : 'Yellow';
    const oppName = opp === RED ? 'Red' : 'Yellow';
    const oppFac = p.player === RED ? puzzleYelFac : puzzleRedFac;
    const prod = BOARD_DATA[r][c];

    const simGrid = cloneGrid(puzzleGrid);
    simGrid[r][c] = p.player;

    // 1. Check UNESA Turn 20 Tiebreak puzzles directly
    if (p.turnCount === 20 && p.player === YELLOW) {
      const my3 = countRuns(simGrid, YELLOW, 3);
      const opp3 = countRuns(simGrid, RED, 3);
      if (my3 < opp3) {
        return {
          refutationCell: null,
          html: `<strong>Loses Turn 20 Tiebreak (${my3}–${opp3}).</strong> Shifting Yellow to <strong>Factor ${factorUsed} → [${r + 1},${c + 1}] (${prod})</strong> only gives Yellow <strong>${my3}</strong> three-in-a-row against Red's <strong>${opp3}</strong>, ending the match in a loss at Round 10. You need a single intersecting vertex that completes <strong>two</strong> 3-in-a-rows at once.`
        };
      }
      if (my3 === opp3) {
        const oppRes = findBestMove({
          grid: simGrid, player: RED, curFac: oppFac, oppFac: factorUsed,
          turnCount: 21, redMarksLeft: p.redMarksLeft, yellowMarksLeft: p.yellowMarksLeft - 1,
          isOvertime: true, timeLimitMs: 140, maxDepth: 6, useBook: false
        });
        const refTxt = oppRes && oppRes.cell
          ? ` In Overtime, Red immediately strikes back with <strong>Factor ${oppRes.factor} → [${oppRes.r + 1},${oppRes.c + 1}] (${oppRes.product})</strong>.`
          : '';
        return {
          refutationCell: oppRes && oppRes.cell ? { r: oppRes.r, c: oppRes.c } : null,
          html: `<strong>Only Ties Turn 20 (${my3}–${opp3}).</strong> Playing <strong>Factor ${factorUsed} → [${r + 1},${c + 1}] (${prod})</strong> creates just one 3-in-a-row, forcing Sudden Death Overtime instead of winning immediately.${refTxt} Look for a single square that creates <strong>two</strong> 3-in-a-rows at once.`
        };
      }
    }

    // 2. Run Apex Engine v2 from the opponent's perspective to find the EXACT refutation!
    const oppRes = findBestMove({
      grid: simGrid,
      player: opp,
      curFac: oppFac,
      oppFac: factorUsed,
      turnCount: p.turnCount + 1,
      redMarksLeft: p.player === RED ? p.redMarksLeft - 1 : p.redMarksLeft,
      yellowMarksLeft: p.player === YELLOW ? p.yellowMarksLeft - 1 : p.yellowMarksLeft,
      isOvertime: p.turnCount >= 20,
      timeLimitMs: 180,
      maxDepth: 7,
      useBook: false
    });

    if (!oppRes || !oppRes.cell) {
      return {
        refutationCell: null,
        html: `<strong>Not optimal.</strong> Shifting ${myName} to Factor ${factorUsed} → [${r + 1},${c + 1}] (${prod}) does not match the winning line.`
      };
    }

    const refCell = { r: oppRes.r, c: oppRes.c };
    const pvStr = oppRes.pv && oppRes.pv.length > 1 ? `<div class="pv-line">Refutation line: ${formatPV(oppRes.pv).replace(/^Line:\s*/, '')}</div>` : '';

    // Case A: Opponent wins IMMEDIATELY in 1 ply!
    if (oppRes.score >= 999999 || oppRes.depth === 1 && oppRes.score >= 900000) {
      return {
        refutationCell: refCell,
        html: `<strong>Refuted immediately!</strong> Shifting ${myName} to <strong>Factor ${factorUsed}</strong> leaves ${oppName} able to shift to <strong>Factor ${oppRes.factor}</strong>, producing <strong>${factorUsed}×${oppRes.factor} = ${oppRes.product}</strong> at <strong>[${oppRes.r + 1},${oppRes.c + 1}]</strong> (marked <em>REFUTES</em>) — completing a <strong>4-in-a-row win</strong> on the very next turn!`
      };
    }

    // Case B: Opponent forces a win in 2+ moves!
    if (oppRes.score >= 900000) {
      return {
        refutationCell: refCell,
        html: `<strong>Walks into a forced loss!</strong> After ${myName} plays <strong>Factor ${factorUsed} → [${r + 1},${c + 1}] (${prod})</strong>, ${oppName} replies <strong>Factor ${oppRes.factor} → [${oppRes.r + 1},${oppRes.c + 1}] (${oppRes.product})</strong> (marked <em>REFUTES</em>), forcing an unstoppable win.${pvStr}`
      };
    }

    // Case C: Opponent escapes the Mate-in-1 / Mate-in-2!
    const evalNum = (-(oppRes.score) / 500).toFixed(1);
    const escapeReason = p.category === 'Mate in 1'
      ? `You missed an immediate 4-in-a-row win! Giving ${oppName} a turn lets them answer with <strong>Factor ${oppRes.factor} → [${oppRes.r + 1},${oppRes.c + 1}] (${oppRes.product})</strong> (marked <em>REFUTES</em>) and survive.`
      : `Too slow — lets ${oppName} escape! Shifting ${myName} to <strong>Factor ${factorUsed} → [${r + 1},${c + 1}] (${prod})</strong> allows ${oppName} to defend with <strong>Factor ${oppRes.factor} → [${oppRes.r + 1},${oppRes.c + 1}] (${oppRes.product})</strong> (marked <em>REFUTES</em>, eval drops to ${evalNum}), neutralizing your forcing attack instead of leaving them helpless.`;

    return {
      refutationCell: refCell,
      html: `<strong>Refuted by ${oppName}.</strong> ${escapeReason}${pvStr}`
    };
  }

  function onPuzzleCellClicked(r, c) {
    if (puzzleSolvedThisView) return;
    const p = window.LRPPuzzles[currentPuzzleIdx];
    const curFac = p.player === RED ? puzzleRedFac : puzzleYelFac;
    const oppFac = p.player === RED ? puzzleYelFac : puzzleRedFac;

    const factorUsed = getDirectFactorForCell(r, c, puzzleGrid, curFac, oppFac);
    if (factorUsed === null) {
      showToast(`Not reachable! Multiply ${p.player === RED ? 'Yellow\'s locked ' + puzzleYelFac : 'Red\'s locked ' + puzzleRedFac} by a factor other than ${curFac}.`);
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
      fb.innerHTML = `<strong>Solved.</strong> ${escapeHtml(p.explanation)}`;
      renderPuzzleUI(false);
    } else {
      playBeep(220, 0.15, 'sawtooth');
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
    puzzleHintShown = true;
    fb.className = 'puzzle-feedback';
    fb.innerHTML = `<strong>Hint:</strong> ${escapeHtml(p.hint)}`;
  }

  function revealPuzzleSolution() {
    const p = window.LRPPuzzles[currentPuzzleIdx];
    const fb = document.getElementById('puzzle-feedback-box');
    puzzleWrongCell = null;
    puzzleRefutationCell = null;
    fb.className = 'puzzle-feedback';
    fb.innerHTML = `<strong>Solution:</strong> Shift ${p.player === RED ? 'Red' : 'Yellow'} → <strong>Factor ${p.solution.f}</strong> to claim <strong>[${p.solution.r + 1},${p.solution.c + 1}] (${p.solution.prod})</strong>. ${escapeHtml(p.explanation)}`;
    renderPuzzleUI(true);
  }

  function resetCurrentPuzzle() { loadPuzzle(currentPuzzleIdx); }
  function stepPuzzle(delta) { loadPuzzle(currentPuzzleIdx + delta); }

  // ── Opening Book & "How to Think Like Apex" Mastery Guide ─────────────────
  function initBookDOM() {
    const gridEl = document.getElementById('book-grid-container');
    if (gridEl && gridEl.children.length === 0) {
      for (let r = 0; r < 9; r++) {
        for (let c = 0; c < 9; c++) {
          const div = document.createElement('div');
          div.className = 'review-cell';
          div.style.cursor = 'default';
          div.dataset.row = r; div.dataset.col = c;
          div.textContent = BOARD_DATA[r][c];
          gridEl.appendChild(div);
        }
      }
    }
    const track = document.getElementById('book-factor-track');
    if (track && track.children.length === 0) {
      for (let f = 1; f <= 9; f++) {
        const div = document.createElement('div');
        div.className = 'review-factor-btn';
        div.style.cursor = 'default';
        div.dataset.factor = f;
        div.innerHTML = `<span>${f}</span><div class="pawn-slot" style="height:10px;"></div>`;
        track.appendChild(div);
      }
    }
    const guideBox = document.getElementById('guide-cards-container');
    if (guideBox && guideBox.children.length === 0 && window.LRPOpeningBook) {
      guideBox.innerHTML = window.LRPOpeningBook.guide.map(sec => `
        <article class="guide-card">
          <div class="guide-num">PRINCIPLE ${escapeHtml(sec.number)}</div>
          <h3 class="guide-title">${escapeHtml(sec.title)}</h3>
          <div class="guide-takeaway">${escapeHtml(sec.takeaway)}</div>
          <p class="guide-body">${escapeHtml(sec.body)}</p>
          <div class="guide-rule"><strong>Rule of Thumb:</strong> ${escapeHtml(sec.ruleOfThumb)}</div>
        </article>
      `).join('');
    }
  }

  function openOpeningBookModal(initialTab = 'book') {
    if (!window.LRPOpeningBook) return;
    initBookDOM();
    const meta = window.LRPOpeningBook.meta;
    document.getElementById('book-meta-subtitle').textContent =
      `Ranked by ${meta.totalMatches} ${meta.engine} self-play matches · ${meta.tiebreakPct}% decided on UNESA Turn 20 tiebreak`;
    setOpeningModalTab(initialTab);
    renderBookOpeningList();
    selectBookOpening(bookSelectedIdx);
    document.getElementById('opening-book-modal').classList.remove('hidden');
  }

  function closeOpeningBookModal() {
    document.getElementById('opening-book-modal').classList.add('hidden');
  }

  function setOpeningModalTab(tab) {
    const isBook = tab === 'book';
    document.getElementById('tab-book-openings').classList.toggle('active', isBook);
    document.getElementById('tab-book-guide').classList.toggle('active', !isBook);
    document.getElementById('book-tab-panel').classList.toggle('hidden', !isBook);
    document.getElementById('guide-tab-panel').classList.toggle('hidden', isBook);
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
          <span>${op.prod} (${op.f1}×${op.f2}) @[${op.r + 1},${op.c + 1}]</span>
          <span>D8 ${op.depth8Eval >= 0 ? '+' : ''}${op.depth8Eval} · Mob ${op.yelTurn2Mob}</span>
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
    document.getElementById('book-sel-formula').textContent = `${op.prod} (${op.f1}×${op.f2}) @ [${op.r + 1},${op.c + 1}]`;

    document.getElementById('book-stat-win').textContent = `${op.redScorePct.toFixed(1)}%`;
    document.getElementById('book-stat-eval').textContent = `${op.depth8Eval >= 0 ? '+' : ''}${op.depth8Eval}`;
    document.getElementById('book-stat-mob').textContent = op.yelTurn2Mob;
    document.getElementById('book-stat-3s').textContent = `${op.avgRed3}–${op.avgYel3}`;

    document.getElementById('book-why-text').textContent = op.whyBest;
    document.getElementById('book-red-plan').textContent = op.redPlan;
    document.getElementById('book-yel-plan').textContent = op.yellowPlan;

    // Build board up to current mainline step OR previewed Yellow counter + Red Turn 3!
    const g = createEmptyGrid();
    let rf = op.f1, yf = op.f2;
    let activeCoord = { r: op.r, c: op.c };
    let stepDesc = `Turn 1 / ${op.mainline.length} · Red ${op.f1}×${op.f2}=${op.prod} @[${op.r + 1},${op.c + 1}]`;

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
        stepDesc = `Counter: Y f=${ctr.f}→[${ctr.r + 1},${ctr.c + 1}] · Best R: f=${ctr.redReply.f}→[${ctr.redReply.r + 1},${ctr.redReply.c + 1}]`;
      } else {
        stepDesc = `Counter: Y f=${ctr.f}→[${ctr.r + 1},${ctr.c + 1}](${ctr.prod})`;
      }
    } else {
      for (let i = 0; i <= bookMainlineStep && i < op.mainline.length; i++) {
        const mv = op.mainline[i];
        g[mv.r][mv.c] = mv.player;
        rf = mv.rf;
        yf = mv.yf;
        activeCoord = { r: mv.r, c: mv.c };
        stepDesc = `Turn ${mv.turn} / ${op.mainline.length} · ${mv.player === RED ? 'Red' : 'Yellow'} f=${mv.f}→[${mv.r + 1},${mv.c + 1}](${mv.prod})`;
      }
    }

    document.getElementById('book-step-label').textContent = stepDesc;
    document.getElementById('book-factors-status').textContent = `Red: ${rf} × Yellow: ${yf} = ${rf * yf}`;

    document.querySelectorAll('#book-grid-container .review-cell').forEach(cell => {
      const r = parseInt(cell.dataset.row, 10);
      const c = parseInt(cell.dataset.col, 10);
      const p = g[r][c];
      let cls = 'review-cell';
      if (p === RED) cls += ' is-red';
      else if (p === YELLOW) cls += ' is-yellow';
      if (activeCoord && activeCoord.r === r && activeCoord.c === c) cls += ' is-active';
      cell.className = cls;
    });

    document.querySelectorAll('#book-factor-track .review-factor-btn').forEach(btn => {
      const f = parseInt(btn.dataset.factor, 10);
      const slot = btn.querySelector('.pawn-slot');
      slot.innerHTML = '';
      if (rf === f) slot.innerHTML += '<span class="pawn-token red" style="width:9px;height:9px;"></span>';
      if (yf === f) slot.innerHTML += '<span class="pawn-token yellow" style="width:9px;height:9px;"></span>';
    });

    document.getElementById('book-counters-row').innerHTML = op.topCounters.map((ctr, ci) => `
      <button class="counter-chip ${bookPreviewCounterIdx === ci ? 'active' : ''}" onclick="previewBookCounter(${ci})">
        #${ci + 1} Y f=${ctr.f}→[${ctr.r + 1},${ctr.c + 1}](${ctr.prod})
      </button>
    `).join('');
  }

  // Launch a live practice match vs Apex Bot starting right after Turn 1 of the chosen opening!
  function practiceOpeningVsApex(humanColor) {
    const op = window.LRPOpeningBook.openings[bookSelectedIdx];
    if (!op) return;
    closeOpeningBookModal();

    gameMode = 'ai';
    document.getElementById('btn-mode-ai').classList.add('active');
    document.getElementById('btn-mode-pvp').classList.remove('active');

    restartGame();
    isGameStarted = true;
    document.getElementById('start-overlay').classList.add('hidden');
    aiStartedAsRed = (humanColor === 'yellow');
    updatePlayerLabels();

    // Apply Turn 1 of the opening onto the live board
    redFactor = op.f1;
    yellowFactor = op.f2;
    grid[op.r][op.c] = RED;
    redMarksLeft = 15;
    lastMoveCoord = { r: op.r, c: op.c };
    pendingFirstTurnStage = 'place_mark';
    logMove(RED, op.r, op.c, op.prod);

    // Advance straight to Turn 2 (Yellow's turn)
    turnCount = 2;
    currentPlayer = YELLOW;
    targetProduct = null;
    pawnMovedThisTurn = false;
    updateUI();
    showToast(`Practicing ${op.name} as ${humanColor === 'red' ? 'Red' : 'Yellow'} vs Apex Bot.`);
    startTurnClock();
  }

  // ── Keyboard Shortcuts (Live Play + Review + Modals) ──────────────────────
  document.addEventListener('keydown', e => {
    const tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
    if (tag === 'input' || tag === 'textarea' || tag === 'select') return;

    const bookModal = document.getElementById('opening-book-modal');
    if (bookModal && !bookModal.classList.contains('hidden')) {
      if (e.key === 'Escape') closeOpeningBookModal();
      else if (e.key === 'ArrowRight') stepBookMainline(1);
      else if (e.key === 'ArrowLeft') stepBookMainline(-1);
      return;
    }

    const reviewModal = document.getElementById('game-review-modal');
    if (reviewModal && !reviewModal.classList.contains('hidden')) {
      if (e.key === 'ArrowLeft') { e.preventDefault(); stepReview(-1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); stepReview(1); }
      else if (e.key === ' ') { e.preventDefault(); toggleReviewAutoplay(); }
      else if (e.key === 'Escape') { if (isWhatIfMode) exitWhatIfMode(true); else closeGameReview(); }
      return;
    }

    const puzzlesModal = document.getElementById('puzzles-modal');
    if (puzzlesModal && !puzzlesModal.classList.contains('hidden')) {
      if (e.key === 'Escape') closePuzzlesModal();
      else if (e.key === 'ArrowRight') stepPuzzle(1);
      else if (e.key === 'ArrowLeft') stepPuzzle(-1);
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

  Object.assign(window, {
    setGameMode,
    setClockMode,
    setStarter,
    startGame,
    restartGame,
    skipToMovingPhase,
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
    setHistoryFilter,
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
    copyShareMatchJSON,
    downloadSingleMatchFile,
    openGameReview,
    closeGameReview,
    openHistoryFromReview,
    toggleCurrentReviewStar,
    showReviewSummary,
    startMoveReview,
    stepReview,
    jumpReviewStep,
    toggleReviewAutoplay,
    toggleWhatIfMode,
    tryEngineMoveInWhatIf,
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
    practiceOpeningVsApex
  });

  window.addEventListener('DOMContentLoaded', () => {
    initBoardDOM();
    setupImportDropzone();
  });
})();
