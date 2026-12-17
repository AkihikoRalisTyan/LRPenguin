/**
 * Rumah Perkalian — Application Controller
 * Manages tournament gameplay, two-phase clock, Web Audio cues,
 * asynchronous Apex Engine Web Worker, Match History, Game Review, and What-If Sandbox.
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

  let gameMode = 'ai'; // 'ai' | 'pvp'
  let aiStarter = 'player'; // 'player' | 'bot' | 'random'
  let aiStartedAsRed = false;
  let aiStandingUsed = false;

  let pendingFirstTurnStage = 'red_factor'; // 'red_factor' | 'yellow_factor' | 'place_mark'
  let targetProduct = null;
  let winningLine = [];
  let lastMoveCoord = null;

  let pawnMovedThisTurn = false;
  let preMoveFactor = null;

  // Two-phase tournament timer
  let currentPhase = 'THINK'; // 'THINK' (23s) | 'MOVE' (7s)
  let phaseTimeRemaining = 23;
  let timerInterval = null;
  let isTimerPaused = false;

  // AI worker & turn scheduling
  let aiPendingMove = null;
  let aiMoveExecutedThisTurn = false;
  let aiMoveExecutionSecond = 5;
  let aiSearchId = 0;
  let aiWorker = null;
  let aiSearchInFlight = false;

  // Board DOM caches
  let boardCellElements = [];
  let boardCellStates = [];

  // Match history & review state
  const HISTORY_STORAGE_KEY = 'lrp_match_history_v1';
  const MAX_HISTORY_CAP = 50;
  let currentMatchMoves = [];
  let lastFinishedMatch = null;
  let currentReviewMatch = null;
  let currentReviewStep = 0;
  let reviewAutoplayTimer = null;
  let historyFilter = 'all';
  let toastTimeout = null;

  // What-If Sandbox state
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

  // Modal auxiliary state
  let confirmCallback = null;
  let editingNoteMatchId = null;
  let sharingMatchId = null;
  let pendingImportMatches = [];
  let importStrategy = 'merge';
  let wasPausedBeforeForfeit = false;

  function createEmptyGrid() {
    return Array.from({ length: 9 }, () => Array(9).fill(EMPTY));
  }

  function cloneGrid(g) {
    return g.map(row => row.slice());
  }

  // ── Blob Web Worker for Non-Blocking Deep Apex Search ─────────────────────
  function initAIWorker() {
    if (aiWorker || !window.Worker || !window.LRPEngine._factorySource) return;
    try {
      const workerCode = `
        const LRPEngine = (${window.LRPEngine._factorySource})();
        self.onmessage = function(e) {
          const { id, type, params } = e.data;
          let result = null;
          if (type === 'turn1') {
            result = LRPEngine.findBestTurn1Opening(params.timeLimitMs, params.searchDepth);
          } else {
            result = LRPEngine.findBestMove(params);
          }
          self.postMessage({ id, result });
        };
      `;
      const blob = new Blob([workerCode], { type: 'application/javascript' });
      const url = URL.createObjectURL(blob);
      aiWorker = new Worker(url);
      aiWorker.onmessage = function (e) {
        const { id, result } = e.data;
        if (id !== aiSearchId) return; // stale search from previous turn
        aiSearchInFlight = false;
        aiPendingMove = result;
        if (result) {
          const d = result.depth || '?';
          const n = result.nodes ? formatNodes(result.nodes) : '';
          setEngineTelemetry(false, 'Apex Engine ready', `Depth ${d}${n ? ' · ' + n : ''}`);
        } else {
          setEngineTelemetry(false, 'Apex Engine ready', '—');
        }
        // If already inside MOVE phase and execution window passed while thinking, execute immediately
        if (!isGameOver && isAITurn() && currentPhase === 'MOVE' && !aiMoveExecutedThisTurn && phaseTimeRemaining <= aiMoveExecutionSecond) {
          executePlannedAIMove();
        }
      };
      aiWorker.onerror = function () {
        // Fallback to synchronous search if worker fails
        aiWorker = null;
        aiSearchInFlight = false;
      };
    } catch (err) {
      aiWorker = null;
    }
  }

  function formatNodes(n) {
    if (n >= 1000000) return (n / 1000000).toFixed(1) + 'M';
    if (n >= 1000) return Math.round(n / 1000) + 'k';
    return String(n);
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

  // ── Web Audio Synthesizer (Identical Cues to LRP Timer) ───────────────────
  let audioCtx = null;
  let activeNodes = [];
  let isSoundEnabled = true;

  function initAudioContext() {
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume();
    }
  }

  function stopAllActiveAudio() {
    activeNodes.forEach(node => {
      try {
        if (node.stop) node.stop();
        if (node.disconnect) node.disconnect();
      } catch (e) { /* noop */ }
    });
    activeNodes = [];
  }

  function playLongHighStartCue() {
    if (!isSoundEnabled) return;
    try {
      initAudioContext();
      if (!audioCtx) return;
      stopAllActiveAudio();
      const duration = 1.0;
      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const oscH = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(880, now);
      oscH.type = 'sine';
      oscH.frequency.setValueAtTime(1760, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.28, now + 0.04);
      gain.gain.setValueAtTime(0.28, now + 0.90);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      oscH.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      oscH.start(now);
      osc.stop(now + duration + 0.02);
      oscH.stop(now + duration + 0.02);
      activeNodes.push(osc, oscH);
    } catch (e) { /* noop */ }
  }

  function playLongLowActionAlert() {
    if (!isSoundEnabled) return;
    try {
      initAudioContext();
      if (!audioCtx) return;
      stopAllActiveAudio();
      const duration = 1.0;
      const now = audioCtx.currentTime;
      const osc1 = audioCtx.createOscillator();
      const oscSub = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc1.type = 'sawtooth';
      osc1.frequency.setValueAtTime(220, now);
      oscSub.type = 'sine';
      oscSub.frequency.setValueAtTime(110, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.30, now + 0.05);
      gain.gain.setValueAtTime(0.30, now + 0.88);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc1.connect(gain);
      oscSub.connect(gain);
      gain.connect(audioCtx.destination);
      osc1.start(now);
      oscSub.start(now);
      osc1.stop(now + duration + 0.02);
      oscSub.stop(now + duration + 0.02);
      activeNodes.push(osc1, oscSub);
    } catch (e) { /* noop */ }
  }

  function playBeep(freq = 440, duration = 0.08, type = 'sine') {
    if (!isSoundEnabled) return;
    try {
      initAudioContext();
      if (!audioCtx) return;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.11, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + duration);
    } catch (e) { /* noop */ }
  }

  function toggleAudioSound() {
    isSoundEnabled = !isSoundEnabled;
    if (!isSoundEnabled) stopAllActiveAudio();
    document.getElementById('sound-icon-on').classList.toggle('hidden', !isSoundEnabled);
    document.getElementById('sound-icon-off').classList.toggle('hidden', isSoundEnabled);
    showToast(isSoundEnabled ? 'Audio cues enabled' : 'Audio muted');
  }

  // ── Board & Coordinate Initialization ─────────────────────────────────────
  function initBoardDOM() {
    const colCoords = document.getElementById('coord-cols');
    const rowCoords = document.getElementById('coord-rows');
    colCoords.innerHTML = '';
    rowCoords.innerHTML = '';
    for (let i = 1; i <= 9; i++) {
      const cDiv = document.createElement('div');
      cDiv.className = 'coord-label';
      cDiv.textContent = i;
      colCoords.appendChild(cDiv);

      const rDiv = document.createElement('div');
      rDiv.className = 'coord-label';
      rDiv.textContent = i;
      rowCoords.appendChild(rDiv);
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

    initAIWorker();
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

  // ── Mode & Game Lifecycle ─────────────────────────────────────────────────
  function setGameMode(mode) {
    gameMode = mode;
    document.getElementById('btn-mode-ai').classList.toggle('active', mode === 'ai');
    document.getElementById('btn-mode-pvp').classList.toggle('active', mode === 'pvp');
    setEngineTelemetry(false, 'Apex Engine ready', '—');
    restartGame();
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
      kicker.textContent = 'Apex Engine';
      label.textContent = 'Play vs Apex Bot';
      desc.textContent = 'Full-width iterative deepening engine with factor-lock tactics and exact Turn 20 tiebreak solving.';
      whoRow.style.display = 'flex';
    } else {
      kicker.textContent = 'Local Tabletop';
      label.textContent = 'Pass & Play';
      desc.textContent = 'Two players on one device under standard 23s think + 7s move tournament rules.';
      whoRow.style.display = 'none';
    }
    overlay.classList.remove('hidden');
  }

  function startGame() {
    isGameStarted = true;
    document.getElementById('start-overlay').classList.add('hidden');

    let goFirst;
    if (gameMode !== 'ai') {
      goFirst = 'player';
    } else if (aiStarter === 'random') {
      goFirst = Math.random() < 0.5 ? 'player' : 'bot';
    } else {
      goFirst = aiStarter;
    }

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

    currentPhase = 'THINK';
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
      p1Label.textContent = 'Player 1 (Red)';
      p1Badge.textContent = 'Human';
      p1Badge.className = 'player-tag';
      p2Label.textContent = 'Player 2 (Yellow)';
      p2Badge.textContent = 'Human';
      p2Badge.className = 'player-tag';
    } else if (aiStartedAsRed) {
      p1Label.textContent = 'Apex Bot (Red)';
      p1Badge.textContent = 'Apex';
      p1Badge.className = 'player-tag bot-tag';
      p2Label.textContent = 'You (Yellow)';
      p2Badge.textContent = 'Human';
      p2Badge.className = 'player-tag';
    } else {
      p1Label.textContent = 'You (Red)';
      p1Badge.textContent = 'Human';
      p1Badge.className = 'player-tag';
      p2Label.textContent = 'Apex Bot (Yellow)';
      p2Badge.textContent = 'Apex';
      p2Badge.className = 'player-tag bot-tag';
    }
  }

  // ── Two-Phase Tournament Clock ────────────────────────────────────────────
  function startTurnClock() {
    if (!isGameStarted) return;
    clearInterval(timerInterval);
    stopAllActiveAudio();

    currentPhase = 'THINK';
    phaseTimeRemaining = 23;
    pawnMovedThisTurn = false;
    aiPendingMove = null;
    aiMoveExecutedThisTurn = false;
    aiMoveExecutionSecond = Math.floor(Math.random() * 3) + 4; // 4, 5, or 6s remaining
    preMoveFactor = currentPlayer === RED ? redFactor : yellowFactor;

    playLongHighStartCue();
    updateTimerUI();
    updateLockOverlay();
    updateUI();

    if (isAITurn() && !isGameOver) {
      requestAISearch(false);
    } else if (gameMode === 'ai') {
      setEngineTelemetry(false, 'Your turn', document.getElementById('engine-depth-text').textContent);
    }

    timerInterval = setInterval(() => {
      if (isGameOver || isTimerPaused) return;
      phaseTimeRemaining--;

      if (currentPhase === 'THINK') {
        if (phaseTimeRemaining <= 0) {
          enterMovingPhase();
        } else {
          updateTimerUI();
        }
      } else if (currentPhase === 'MOVE') {
        if (isAITurn()) {
          if (phaseTimeRemaining <= aiMoveExecutionSecond && !aiMoveExecutedThisTurn) {
            executePlannedAIMove();
          }
          if (phaseTimeRemaining <= 0) {
            handleAIMovingPhaseEnd();
          } else {
            updateTimerUI();
          }
        } else {
          if (phaseTimeRemaining <= 0) {
            handleMovingPhaseTimeout();
          } else {
            updateTimerUI();
          }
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
      const name = currentPlayer === RED ? 'Red' : 'Yellow';
      showToast(`${name}: board unlocked (7s to move)`);
    }
  }

  function skipToMovingPhase() {
    if (!isGameStarted || isGameOver || currentPhase !== 'THINK') return;
    enterMovingPhase();
  }

  function toggleTimer() {
    if (!isGameStarted || isGameOver) return;
    isTimerPaused = !isTimerPaused;
    document.getElementById('btn-toggle-pause').textContent = isTimerPaused ? 'Resume' : 'Pause';
    showToast(isTimerPaused ? 'Clock paused' : 'Clock resumed');
  }

  function updateLockOverlay() {
    const pill = document.getElementById('board-lock-status-badge');
    const txt = document.getElementById('board-lock-text');
    const skipBtn = document.getElementById('btn-skip-think');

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
    const thinkVal = document.getElementById('think-timer-val');
    const moveVal = document.getElementById('move-timer-val');
    const thinkBox = document.getElementById('think-phase-box');
    const moveBox = document.getElementById('move-phase-box');
    const pill = document.getElementById('current-phase-pill');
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

  // ── Apex AI Request & Execution ───────────────────────────────────────────
  function requestAISearch(urgentSync = false) {
    if (isGameOver || !isAITurn()) return;
    const aiPlayer = aiStartedAsRed ? RED : YELLOW;
    const aiCurFac = aiStartedAsRed ? redFactor : yellowFactor;
    const oppFac = aiStartedAsRed ? yellowFactor : redFactor;
    const aiWarns = aiPlayer === RED ? redWarnings : yellowWarnings;

    const isTurn1Red = (turnCount === 1 && aiStartedAsRed);
    const params = isTurn1Red
      ? { timeLimitMs: urgentSync ? 350 : 950, searchDepth: 6 }
      : {
          grid: cloneGrid(grid),
          player: aiPlayer,
          curFac: aiCurFac,
          oppFac: oppFac,
          turnCount: turnCount,
          redMarksLeft: redMarksLeft,
          yellowMarksLeft: yellowMarksLeft,
          isOvertime: isOvertime,
          timeLimitMs: urgentSync ? 380 : 1500,
          maxDepth: 9,
          canStandingExploit: (!aiStandingUsed && aiWarns === 0)
        };

    if (urgentSync || !aiWorker) {
      setEngineTelemetry(true, 'Apex Engine calculating...', '...');
      const result = isTurn1Red
        ? findBestTurn1Opening(params.timeLimitMs, params.searchDepth)
        : findBestMove(params);
      aiPendingMove = result;
      aiSearchInFlight = false;
      if (result) {
        const d = result.depth || '?';
        const n = result.nodes ? formatNodes(result.nodes) : '';
        setEngineTelemetry(false, 'Apex Engine ready', `Depth ${d}${n ? ' · ' + n : ''}`);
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

    // If worker is still computing and we still have >= 3s in the move window, wait 1 tick for deeper result
    if (!aiPendingMove && aiSearchInFlight && phaseTimeRemaining > 2) {
      return;
    }

    // Fallback: compute synchronously right now if worker didn't return in time
    if (!aiPendingMove) {
      requestAISearch(true);
    }
    if (!aiPendingMove) return;

    const aiPlayer = aiStartedAsRed ? RED : YELLOW;

    if (aiPendingMove.isOpeningTurn1) {
      redFactor = aiPendingMove.f1;
      yellowFactor = aiPendingMove.f2;
      targetProduct = aiPendingMove.prod;
      pendingFirstTurnStage = 'place_mark';
      pawnMovedThisTurn = true;
      updateUI();
      const targetCell = aiPendingMove.cell;
      setTimeout(() => {
        if (!isGameOver && isAITurn()) {
          applyAIMarker(targetCell.r, targetCell.c, RED);
        }
      }, 380);
      return;
    }

    if (aiPendingMove.isStandingExploit) {
      pawnMovedThisTurn = false;
      aiMoveExecutedThisTurn = true;
      showToast('Apex Bot holds its factor position (strategic pass).');
      updateUI();
      return;
    }

    if (aiPendingMove.cell) {
      if (aiStartedAsRed) redFactor = aiPendingMove.factor;
      else yellowFactor = aiPendingMove.factor;
      targetProduct = aiPendingMove.product;
      pawnMovedThisTurn = true;
      updateUI();

      const targetCell = aiPendingMove.cell;
      setTimeout(() => {
        if (!isGameOver && isAITurn()) {
          applyAIMarker(targetCell.r, targetCell.c, aiPlayer);
        }
      }, 380);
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
    aiMoveExecutedThisTurn = true;
    updateUI();

    const win = check4InARow(grid);
    if (win) {
      const reason = isOvertime
        ? `${player === RED ? 'Red' : 'Yellow'} completed an Overtime 4-in-a-row.`
        : null;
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
  }

  // ── Human Interactions ────────────────────────────────────────────────────
  function onFactorClicked(num) {
    if (!isGameStarted || isGameOver) return;
    if (currentPhase !== 'MOVE') {
      showToast('Board is locked during thinking time. Click Ready to Move.');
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
        const matches = getEmptyCellsForProduct(targetProduct, grid);
        if (matches.length === 0) {
          yellowFactor = null;
          targetProduct = null;
          playBeep(220, 0.14, 'sawtooth');
          showToast(`Product ${redFactor * num} has no open cells. Pick another Yellow factor.`);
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
      showToast('Move your factor pawn on the 1–9 track first.');
      return;
    }
    if (grid[r][c] !== EMPTY) {
      showToast('Cell is already occupied.');
      return;
    }
    if (BOARD_DATA[r][c] !== targetProduct) {
      showToast(`Select a cell showing ${targetProduct}.`);
      return;
    }
    placeHumanMarker(r, c, currentPlayer);
  }

  function placeHumanMarker(r, c, player) {
    grid[r][c] = player;
    lastMoveCoord = { r, c };
    playBeep(player === RED ? 750 : 880, 0.11, 'triangle');

    if (player === RED) redMarksLeft--;
    else yellowMarksLeft--;

    logMove(player, r, c, targetProduct);

    const win = check4InARow(grid);
    if (win) {
      const reason = isOvertime
        ? `${player === RED ? 'Red' : 'Yellow'} completed an Overtime 4-in-a-row.`
        : null;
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

  // ── Timeouts & Warnings ───────────────────────────────────────────────────
  function handleMovingPhaseTimeout() {
    stopAllActiveAudio();
    playBeep(180, 0.3, 'sawtooth');
    clearInterval(timerInterval);

    const player = currentPlayer;
    const playerName = player === RED ? 'Red' : 'Yellow';
    const warningsAdded = 2;
    const reasonType = pawnMovedThisTurn ? 'pawn_reverted' : 'no_move';

    if (pawnMovedThisTurn) {
      if (player === RED) redFactor = preMoveFactor;
      else yellowFactor = preMoveFactor;
      targetProduct = null;
      logEvent(`<strong>${playerName}</strong> timed out after shifting pawn (+2 warns, −1 mark, pawn reverted).`);
      showToast(`${playerName}: timed out — pawn reverted, +2 warns, −1 mark.`);
    } else {
      logEvent(`<strong>${playerName}</strong> made no move in 7s (+2 warns, −1 mark).`);
      showToast(`${playerName}: timeout — +2 warns, −1 mark.`);
    }

    if (player === RED) {
      redWarnings += warningsAdded;
      if (redMarksLeft > 0) { redMarksLeft--; redForfeited++; }
    } else {
      yellowWarnings += warningsAdded;
      if (yellowMarksLeft > 0) { yellowMarksLeft--; yellowForfeited++; }
    }

    logTimeoutMove(player, reasonType, warningsAdded, true);
    updateUI();

    if (player === RED && redWarnings >= 3) {
      handleGameOver(YELLOW, null, `Red reached ${redWarnings} warnings — forfeit.`);
      return;
    }
    if (player === YELLOW && yellowWarnings >= 3) {
      handleGameOver(RED, null, `Yellow reached ${yellowWarnings} warnings — forfeit.`);
      return;
    }
    if (redMarksLeft === 0 && yellowMarksLeft === 0) {
      handleFinalInventoryTiebreak();
      return;
    }
    if (turnCount >= 20 && player === YELLOW && !isOvertime) {
      if (check10MoveTiebreak()) return;
    }

    targetProduct = null;
    pawnMovedThisTurn = false;
    if (turnCount === 1 && (redFactor === null || yellowFactor === null)) {
      pendingFirstTurnStage = 'red_factor';
      redFactor = null;
      yellowFactor = null;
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
      logEvent(`<strong>Apex Bot</strong> held factor position (+2 warns, −1 mark).`);
      logTimeoutMove(aiPlayer, 'standing_exploit', 2, true);
      updateUI();

      if ((aiPlayer === RED && redWarnings >= 3) || (aiPlayer === YELLOW && yellowWarnings >= 3)) {
        handleGameOver(oppPlayer, null, 'Apex Bot reached 3 warnings — forfeit.');
        return;
      }
      if (redMarksLeft === 0 && yellowMarksLeft === 0) {
        handleFinalInventoryTiebreak();
        return;
      }
      if (turnCount >= 20 && aiPlayer === YELLOW && !isOvertime) {
        if (check10MoveTiebreak()) return;
      }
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
      if (
        p !== EMPTY &&
        g[line[1].r][line[1].c] === p &&
        g[line[2].r][line[2].c] === p &&
        g[line[3].r][line[3].c] === p
      ) {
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
          const dr = DIRECTIONS[d][0];
          const dc = DIRECTIONS[d][1];
          const er = r + (length - 1) * dr;
          const ec = c + (length - 1) * dc;
          if (er >= 0 && er < 9 && ec >= 0 && ec < 9) {
            let ok = true;
            for (let s = 0; s < length; s++) {
              if (g[r + s * dr][c + s * dc] !== player) { ok = false; break; }
            }
            if (ok) count++;
          }
        }
      }
    }
    return count;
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
        turnHint.textContent = currentPhase === 'THINK' ? 'Calculating opening move...' : 'Placing opening factors and marker...';
        guideText.textContent = 'Bot turn';
      } else if (currentPhase === 'THINK') {
        turnHint.textContent = 'Plan opening factors or click Ready to Move.';
        guideText.textContent = 'Board locked during thinking time';
      } else if (pendingFirstTurnStage === 'red_factor') {
        turnHint.textContent = 'Step 1: Choose Red pawn position.';
        guideText.textContent = 'Pick Red factor (1–9)';
      } else if (pendingFirstTurnStage === 'yellow_factor') {
        turnHint.textContent = 'Step 2: Choose Yellow pawn position.';
        guideText.textContent = 'Pick Yellow factor (1–9)';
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
          turnHint.textContent = 'Thinking phase — you may skip ahead anytime.';
          guideText.textContent = 'Apex Bot analyzing position';
        } else if (aiMoveExecutedThisTurn) {
          turnHint.textContent = 'Move placed — completing 7s window.';
          guideText.textContent = `Window ends in ${phaseTimeRemaining}s`;
        } else {
          turnHint.textContent = 'Moving pawn and claiming cell...';
          guideText.textContent = 'Apex Bot moving';
        }
      } else {
        const curFac = currentPlayer === RED ? redFactor : yellowFactor;
        if (currentPhase === 'THINK') {
          turnHint.textContent = 'Plan your factor shift or click Ready to Move.';
          guideText.textContent = 'Board locked during thinking time';
        } else if (pawnMovedThisTurn && targetProduct !== null) {
          turnHint.textContent = `Pawn locked — claim an open ${targetProduct} cell.`;
          guideText.textContent = `Click highlighted ${targetProduct}`;
        } else {
          turnHint.textContent = `Shift your pawn from ${curFac} to a new factor.`;
          guideText.textContent = `Move pawn (current: ${curFac})`;
        }
      }
    }

    const card1 = document.getElementById('card-p1');
    const card2 = document.getElementById('card-p2');
    card1.classList.toggle('active-red', isGameStarted && !isGameOver && currentPlayer === RED);
    card2.classList.toggle('active-yellow', isGameStarted && !isGameOver && currentPlayer === YELLOW);

    document.getElementById('red-marks-count').textContent = redMarksLeft;
    document.getElementById('yellow-marks-count').textContent = yellowMarksLeft;
    document.getElementById('red-forfeit-count').textContent = redForfeited;
    document.getElementById('yellow-forfeit-count').textContent = yellowForfeited;
    document.getElementById('red-threes-count').textContent = countRuns(grid, RED, 3);
    document.getElementById('yellow-threes-count').textContent = countRuns(grid, YELLOW, 3);
    document.getElementById('red-warnings').textContent = `${redWarnings}/3`;
    document.getElementById('yellow-warnings').textContent = `${yellowWarnings}/3`;

    const turnLbl = document.getElementById('total-turns-label');
    if (isOvertime) {
      turnLbl.className = 'turn-counter overtime';
      turnLbl.textContent = `Overtime · Turn ${turnCount}`;
    } else {
      const round = Math.min(10, Math.ceil(turnCount / 2));
      turnLbl.className = 'turn-counter';
      turnLbl.textContent = `Round ${round}/10 · Turn ${turnCount}`;
    }
  }

  function updateFactorPawnsUI() {
    const isLocked = !isGameStarted || isGameOver || (currentPhase !== 'MOVE') || isAITurn() ||
      (pawnMovedThisTurn && turnCount > 1) || (turnCount === 1 && pendingFirstTurnStage === 'place_mark');
    const activeFactor = currentPlayer === RED ? redFactor : yellowFactor;

    const buttons = document.querySelectorAll('#factor-track .factor-btn');
    buttons.forEach(btn => {
      const f = parseInt(btn.dataset.factor, 10);
      const slot = btn.querySelector('.pawn-slot');
      slot.innerHTML = '';

      btn.classList.toggle('locked', isLocked);
      btn.classList.toggle('is-current-blocked', !isLocked && turnCount > 1 && f === activeFactor);

      if (redFactor === f) {
        const p = document.createElement('span');
        p.className = 'pawn-token red';
        p.title = 'Red Factor Pawn';
        slot.appendChild(p);
      }
      if (yellowFactor === f) {
        const p = document.createElement('span');
        p.className = 'pawn-token yellow';
        p.title = 'Yellow Factor Pawn';
        slot.appendChild(p);
      }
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
      chip.className = 'result-chip';
      chip.textContent = 'Stalemate';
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
      handleGameOver(RED, null, `Round 10 regulatory cap reached. Red wins on 3-in-a-row count (${red3} to ${yellow3}).`);
      return true;
    }
    if (yellow3 > red3) {
      handleGameOver(YELLOW, null, `Round 10 regulatory cap reached. Yellow wins on 3-in-a-row count (${yellow3} to ${red3}).`);
      return true;
    }
    isOvertime = true;
    logEvent(`<strong>Sudden Death Overtime:</strong> Tied at ${red3} 3-in-a-row lines after Round 10.`);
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
    if (red3 > yellow3) {
      handleGameOver(RED, null, `${prefix} Red wins on 3-in-a-row count (${red3} to ${yellow3}).`);
    } else if (yellow3 > red3) {
      handleGameOver(YELLOW, null, `${prefix} Yellow wins on 3-in-a-row count (${yellow3} to ${red3}).`);
    } else {
      handleGameOver(EMPTY, null, `${prefix} Tied at ${red3} to ${yellow3} — Rematch required.`, true);
    }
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
    if (!isGameStarted || isGameOver) {
      showToast('Start a match first.');
      return;
    }
    wasPausedBeforeForfeit = isTimerPaused;
    if (!isTimerPaused) {
      isTimerPaused = true;
      document.getElementById('btn-toggle-pause').textContent = 'Resume';
    }
    const desc = document.getElementById('forfeit-modal-desc');
    const aiActions = document.getElementById('forfeit-ai-actions');
    const pvpActions = document.getElementById('forfeit-pvp-actions');

    if (gameMode === 'ai') {
      const human = aiStartedAsRed ? 'You (Yellow)' : 'You (Red)';
      desc.textContent = `Forfeit this match as ${human}? Apex Bot will be awarded victory.`;
      aiActions.classList.remove('hidden');
      pvpActions.classList.add('hidden');
    } else {
      desc.textContent = 'Select which player is forfeiting.';
      aiActions.classList.add('hidden');
      pvpActions.classList.remove('hidden');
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
    if (gameMode === 'ai') {
      const botColor = aiStartedAsRed ? RED : YELLOW;
      handleGameOver(botColor, null, 'Match forfeited by player.');
    } else {
      const winner = target === RED ? YELLOW : RED;
      const loser = target === RED ? 'Player 1 (Red)' : 'Player 2 (Yellow)';
      handleGameOver(winner, null, `${loser} forfeited the match.`);
    }
  }

  // ── Local Storage & Match History ─────────────────────────────────────────
  function getStoredMatches() {
    try {
      const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (e) {
      return [];
    }
  }

  function saveStoredMatches(matches) {
    try {
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(matches));
    } catch (e) {
      showToast('Could not save match history (storage full).');
    }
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

    analyzeMatch(record);
    addMatchToStorage(record);
    return record;
  }

  // ── Post-Match Analysis Powered by Apex Engine ────────────────────────────
  function analyzeMatch(match) {
    const moves = match.moves;
    if (!moves || moves.length === 0) return;

    let redAccSum = 0, redAccCnt = 0;
    let yelAccSum = 0, yelAccCnt = 0;
    const qc = {
      red: { brilliant: 0, great: 0, best: 0, excellent: 0, good: 0, inaccuracy: 0, blunder: 0, pass: 0 },
      yellow: { brilliant: 0, great: 0, best: 0, excellent: 0, good: 0, inaccuracy: 0, blunder: 0, pass: 0 }
    };

    let redLeft = 16, yelLeft = 16;

    for (let i = 0; i < moves.length; i++) {
      const m = moves[i];
      const player = m.player;
      const pKey = player === RED ? 'red' : 'yellow';
      const gridBefore = i === 0 ? createEmptyGrid() : cloneGrid(moves[i - 1].gridAfter);
      const turn = m.turn || (i + 1);
      const isOT = turn > 20;

      if (m.isSkippedTurn || m.r === null || m.c === null) {
        qc[pKey].pass++;
        m.classification = 'pass';
        m.label = 'Pass / Timeout';
        m.evalAfter = evaluatePositionForReview(m.gridAfter, m.redFactor, m.yellowFactor, player === RED ? YELLOW : RED, turn + 1, redLeft, yelLeft, isOT);
        m.commentary = m.skipReason === 'standing_exploit'
          ? 'Strategic pass: held factor position (+2 warnings, −1 mark).'
          : 'Turn timed out (+2 warnings, −1 mark).';
        m.bestMove = null;
        if (player === RED && redLeft > 0) redLeft--;
        if (player === YELLOW && yelLeft > 0) yelLeft--;
        continue;
      }

      // Compute engine recommendation before the move (for Turn 2+)
      let best = null;
      let evalBest = 0;
      let evalPlayed = 0;

      if (i === 0) {
        // Opening Turn 1
        evalPlayed = evaluatePositionForReview(m.gridAfter, m.redFactor, m.yellowFactor, YELLOW, 2, 15, 16, false);
        best = { factor: m.redFactor, r: m.r, c: m.c, val: m.val };
        m.classification = 'best';
        m.label = 'Opening Move';
        m.commentary = `Opened with ${m.val} (${m.redFactor}×${m.yellowFactor}) at [${m.r + 1},${m.c + 1}].`;
        qc[pKey].best++;
        redAccSum += 95; redAccCnt++;
        m.evalAfter = evalPlayed;
        m.bestMove = best;
        redLeft--;
        continue;
      }

      const prevMove = moves[i - 1];
      const curFacBefore = player === RED ? prevMove.redFactor : prevMove.yellowFactor;
      const oppFacBefore = player === RED ? prevMove.yellowFactor : prevMove.redFactor;

      const engineRes = findBestMove({
        grid: gridBefore,
        player,
        curFac: curFacBefore,
        oppFac: oppFacBefore,
        turnCount: turn,
        redMarksLeft: redLeft,
        yellowMarksLeft: yelLeft,
        isOvertime: isOT,
        timeLimitMs: 45,
        maxDepth: 4
      });

      if (engineRes && engineRes.cell) {
        best = { factor: engineRes.factor, r: engineRes.r, c: engineRes.c, val: engineRes.product };
        evalBest = engineRes.score;
      }

      // Evaluate played move via fast 3-ply lookahead on resulting state
      const afterWin = check4InARow(m.gridAfter);
      const nextSide = player === RED ? YELLOW : RED;
      const nextRedLeft = player === RED ? Math.max(0, redLeft - 1) : redLeft;
      const nextYelLeft = player === YELLOW ? Math.max(0, yelLeft - 1) : yelLeft;

      if (afterWin && afterWin.winner === player) {
        evalPlayed = 1000000;
      } else {
        const oppReply = findBestMove({
          grid: m.gridAfter,
          player: nextSide,
          curFac: oppFacBefore,
          oppFac: player === RED ? m.redFactor : m.yellowFactor,
          turnCount: turn + 1,
          redMarksLeft: nextRedLeft,
          yellowMarksLeft: nextYelLeft,
          isOvertime: isOT || (turn >= 20),
          timeLimitMs: 30,
          maxDepth: 3
        });
        evalPlayed = oppReply ? -oppReply.score : 0;
      }

      const diff = Math.max(0, evalBest - evalPlayed);
      const matchedBest = best && best.r === m.r && best.c === m.c && best.factor === (player === RED ? m.redFactor : m.yellowFactor);

      let cls = 'good', lbl = 'Good', acc = 78;
      if (afterWin && afterWin.winner === player) {
        cls = 'brilliant'; lbl = 'Winning Move'; acc = 100;
      } else if (evalPlayed <= -800000 && evalBest > -800000) {
        cls = 'blunder'; lbl = 'Blunder'; acc = 12;
      } else if (matchedBest || diff <= 60) {
        cls = 'best'; lbl = 'Best Move'; acc = 98;
      } else if (diff <= 220) {
        cls = 'excellent'; lbl = 'Excellent'; acc = 90;
      } else if (diff <= 600) {
        cls = 'good'; lbl = 'Good'; acc = 78;
      } else if (diff <= 1600) {
        cls = 'inaccuracy'; lbl = 'Inaccuracy'; acc = 55;
      } else {
        cls = 'blunder'; lbl = 'Blunder'; acc = 20;
      }

      qc[pKey][cls]++;
      if (player === RED) { redAccSum += acc; redAccCnt++; }
      else { yelAccSum += acc; yelAccCnt++; }

      m.classification = cls;
      m.label = lbl;
      m.bestMove = best;
      // Store evalAfter from Red's perspective
      m.evalAfter = player === RED ? evalPlayed : -evalPlayed;

      if (cls === 'brilliant') {
        m.commentary = `Completed 4-in-a-row at [${m.r + 1},${m.c + 1}] (${m.val}).`;
      } else if (cls === 'blunder') {
        m.commentary = best
          ? `Allowed a decisive tactical reply. Apex recommended factor ${best.factor} → [${best.r + 1},${best.c + 1}] (${best.val}).`
          : `Missed a critical defensive resource.`;
      } else if (cls === 'inaccuracy') {
        m.commentary = best
          ? `Suboptimal placement. Factor ${best.factor} → [${best.r + 1},${best.c + 1}] (${best.val}) kept stronger pressure.`
          : `Slightly imprecise move.`;
      } else if (cls === 'best') {
        m.commentary = `Top engine choice: [${m.r + 1},${m.c + 1}] (${m.val}) maintained optimal tactical control.`;
      } else {
        m.commentary = `Solid play on [${m.r + 1},${m.c + 1}] (${m.val}).`;
      }

      redLeft = nextRedLeft;
      yelLeft = nextYelLeft;
    }

    const redAcc = redAccCnt ? (redAccSum / redAccCnt).toFixed(1) : '80.0';
    const yelAcc = yelAccCnt ? (yelAccSum / yelAccCnt).toFixed(1) : '80.0';

    match.analysis = {
      version: 2,
      redAccuracy: redAcc,
      yellowAccuracy: yelAcc,
      qualityCounts: qc,
      coachSummary: `${match.winnerName} finished with ${match.winner === RED ? redAcc : yelAcc}% accuracy across ${match.totalTurns} turns. Inspect the timeline to examine pivotal factor shifts.`
    };
  }

  // ── History Modal Logic ───────────────────────────────────────────────────
  function openHistoryModal() {
    renderHistoryList();
    document.getElementById('history-modal').classList.remove('hidden');
  }

  function closeHistoryModal() {
    document.getElementById('history-modal').classList.add('hidden');
  }

  function setHistoryFilter(filter) {
    historyFilter = filter;
    document.getElementById('btn-filter-all').classList.toggle('active', filter === 'all');
    document.getElementById('btn-filter-starred').classList.toggle('active', filter === 'starred');
    renderHistoryList();
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function renderHistoryList() {
    const matches = getStoredMatches();
    const query = (document.getElementById('history-search').value || '').trim().toLowerCase();
    const starredCount = matches.filter(m => m.isStarred).length;
    document.getElementById('history-stats-subtitle').textContent = `${matches.length} saved · ${starredCount} starred`;

    const filtered = matches.filter(m => {
      if (historyFilter === 'starred' && !m.isStarred) return false;
      if (!query) return true;
      const hay = `${m.customTitle || ''} ${m.customNote || ''} ${m.winnerName || ''} ${m.dateStr || ''} ${m.reason || ''}`.toLowerCase();
      return hay.includes(query);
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
    btn.onclick = () => {
      const cb = confirmCallback;
      closeConfirmDialog();
      if (cb) cb();
    };
    document.getElementById('lrp-confirm-modal').classList.remove('hidden');
  }

  function closeConfirmDialog() {
    confirmCallback = null;
    document.getElementById('lrp-confirm-modal').classList.add('hidden');
  }

  function editMatchNote(id, event) {
    if (event) event.stopPropagation();
    const matches = getStoredMatches();
    const m = matches.find(x => x.id === id);
    if (!m) return;
    editingNoteMatchId = id;
    document.getElementById('edit-note-title-input').value = m.customTitle || '';
    document.getElementById('edit-note-body-input').value = m.customNote || '';
    document.getElementById('lrp-edit-note-modal').classList.remove('hidden');
  }

  function closeEditNoteModal() {
    editingNoteMatchId = null;
    document.getElementById('lrp-edit-note-modal').classList.add('hidden');
  }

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
      onConfirm: () => {
        const matches = getStoredMatches().filter(m => m.id !== id);
        saveStoredMatches(matches);
        renderHistoryList();
        showToast('Match deleted');
      }
    });
  }

  function deleteCurrentReviewMatch() {
    if (!currentReviewMatch) return;
    const id = currentReviewMatch.id;
    showConfirmDialog({
      title: 'Delete Match?',
      desc: 'Remove this match from history?',
      confirmText: 'Delete',
      onConfirm: () => {
        const matches = getStoredMatches().filter(m => m.id !== id);
        saveStoredMatches(matches);
        closeGameReview();
        openHistoryModal();
        showToast('Match deleted');
      }
    });
  }

  function clearUnstarredHistory() {
    const matches = getStoredMatches();
    const unstarred = matches.filter(m => !m.isStarred).length;
    if (unstarred === 0) {
      showToast('No unstarred matches to purge.');
      return;
    }
    showConfirmDialog({
      title: 'Purge Unstarred Matches?',
      desc: `Remove ${unstarred} unstarred match(es)? Starred matches will be kept.`,
      confirmText: 'Purge',
      onConfirm: () => {
        saveStoredMatches(matches.filter(m => m.isStarred));
        renderHistoryList();
        showToast(`Purged ${unstarred} match(es)`);
      }
    });
  }

  // ── Export / Import / Share ───────────────────────────────────────────────
  function downloadJSONBlob(data, filename) {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function openExportModal() {
    const matches = getStoredMatches();
    document.getElementById('export-modal-subtitle').textContent = `${matches.length} total · ${matches.filter(m => m.isStarred).length} starred`;
    document.getElementById('lrp-export-modal').classList.remove('hidden');
  }

  function closeExportModal() {
    document.getElementById('lrp-export-modal').classList.add('hidden');
  }

  function exportHistoryAction(type) {
    const matches = getStoredMatches();
    const subset = type === 'starred' ? matches.filter(m => m.isStarred) : matches;
    if (subset.length === 0) {
      showToast('Nothing to export.');
      return;
    }
    const payload = { app: 'RumahPerkalian', exportedAt: new Date().toISOString(), matches: subset };
    if (type === 'clipboard') {
      navigator.clipboard.writeText(JSON.stringify(payload, null, 2))
        .then(() => showToast('History copied to clipboard'))
        .catch(() => showToast('Clipboard access blocked'));
    } else {
      const dateTag = new Date().toISOString().slice(0, 10);
      downloadJSONBlob(payload, `rumah-perkalian-${type}-${dateTag}.json`);
      showToast(`Exported ${subset.length} match(es)`);
    }
    closeExportModal();
  }

  function shareCurrentReviewMatch() {
    if (!currentReviewMatch) return;
    sharingMatchId = currentReviewMatch.id;
    const payload = { app: 'RumahPerkalian', matches: [currentReviewMatch] };
    document.getElementById('share-modal-subtitle').textContent = currentReviewMatch.customTitle || `${currentReviewMatch.p1Title} vs ${currentReviewMatch.p2Title}`;
    document.getElementById('share-json-output').value = JSON.stringify(payload, null, 2);
    document.getElementById('lrp-share-modal').classList.remove('hidden');
  }

  function closeShareMatchModal() {
    sharingMatchId = null;
    document.getElementById('lrp-share-modal').classList.add('hidden');
  }

  function copyShareMatchJSON() {
    const txt = document.getElementById('share-json-output').value;
    navigator.clipboard.writeText(txt)
      .then(() => showToast('Match JSON copied'))
      .catch(() => showToast('Clipboard access blocked'));
  }

  function downloadSingleMatchFile() {
    if (!currentReviewMatch) return;
    downloadJSONBlob({ app: 'RumahPerkalian', matches: [currentReviewMatch] }, `rumah-perkalian-match-${currentReviewMatch.id}.json`);
    showToast('Match downloaded');
  }

  function openImportModal() {
    pendingImportMatches = [];
    document.getElementById('import-preview-box').classList.add('hidden');
    document.getElementById('import-json-textarea').value = '';
    setImportTab('file');
    setImportStrategy('merge');
    document.getElementById('lrp-import-modal').classList.remove('hidden');
  }

  function closeImportModal() {
    document.getElementById('lrp-import-modal').classList.add('hidden');
  }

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
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = e => processImportRaw(e.target.result);
    reader.readAsText(file);
    event.target.value = '';
  }

  function handleImportTextSubmit() {
    processImportRaw(document.getElementById('import-json-textarea').value);
  }

  function processImportRaw(raw) {
    try {
      const data = JSON.parse(raw);
      const arr = Array.isArray(data) ? data : (Array.isArray(data.matches) ? data.matches : (data.id && data.moves ? [data] : []));
      const valid = arr.filter(m => m && Array.isArray(m.moves));
      if (valid.length === 0) {
        showToast('No valid matches found in JSON.');
        return;
      }
      pendingImportMatches = valid;
      document.getElementById('import-preview-summary').textContent = `Found ${valid.length} valid match(es) ready to import.`;
      document.getElementById('import-preview-box').classList.remove('hidden');
    } catch (e) {
      showToast('Invalid JSON format.');
    }
  }

  function executePendingImport() {
    if (pendingImportMatches.length === 0) return;
    if (importStrategy === 'replace') {
      saveStoredMatches(pendingImportMatches.slice(0, MAX_HISTORY_CAP));
    } else {
      const existing = getStoredMatches();
      const ids = new Set(existing.map(m => m.id));
      const merged = [...pendingImportMatches.filter(m => !ids.has(m.id)), ...existing].slice(0, MAX_HISTORY_CAP);
      saveStoredMatches(merged);
    }
    closeImportModal();
    renderHistoryList();
    showToast(`Imported ${pendingImportMatches.length} match(es)`);
  }

  // ── Game Review & What-If Sandbox ─────────────────────────────────────────
  function initReviewBoardDOM() {
    const container = document.getElementById('review-grid-container');
    if (container.children.length === 0) {
      for (let r = 0; r < 9; r++) {
        for (let c = 0; c < 9; c++) {
          const div = document.createElement('div');
          div.className = 'review-cell';
          div.dataset.row = r;
          div.dataset.col = c;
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

  function openHistoryFromReview() {
    closeGameReview();
    openHistoryModal();
  }

  function openGameReview(matchId) {
    closeHistoryModal();
    clearInterval(reviewAutoplayTimer);
    reviewAutoplayTimer = null;

    const matches = getStoredMatches();
    const match = matches.find(m => m.id === matchId);
    if (!match) {
      showToast('Match not found.');
      return;
    }

    currentReviewMatch = match;
    if (!match.analysis || match.analysis.version !== 2) {
      analyzeMatch(match);
      saveStoredMatches(matches);
    }
    initReviewBoardDOM();

    document.getElementById('review-subtitle').textContent =
      `${match.customTitle ? match.customTitle + ' · ' : ''}${match.gameMode === 'ai' ? 'vs Apex Bot' : 'Pass & Play'} · ${match.totalTurns} Turns · ${match.dateStr}`;
    const badge = document.getElementById('review-result-badge');
    badge.textContent = `${match.winnerName} Won`;
    badge.className = match.winner === RED ? 'result-chip red' : (match.winner === YELLOW ? 'result-chip yellow' : 'result-chip');
    updateReviewStarBtn();

    const redAcc = match.analysis ? match.analysis.redAccuracy : '80.0';
    const yelAcc = match.analysis ? match.analysis.yellowAccuracy : '80.0';
    document.getElementById('review-p1-name').textContent = match.p1Title || 'Player 1 (Red)';
    document.getElementById('review-p1-acc-pill').textContent = `${redAcc}%`;
    document.getElementById('summary-p1-acc').textContent = `${redAcc}%`;
    document.getElementById('review-p2-name').textContent = match.p2Title || 'Player 2 (Yellow)';
    document.getElementById('review-p2-acc-pill').textContent = `${yelAcc}%`;
    document.getElementById('summary-p2-acc').textContent = `${yelAcc}%`;

    const q = match.analysis && match.analysis.qualityCounts;
    if (q) {
      ['brilliant', 'great', 'best', 'excellent', 'good', 'inaccuracy', 'blunder', 'pass'].forEach(k => {
        document.getElementById(`count-${k}-red`).textContent = q.red[k] || 0;
        document.getElementById(`count-${k}-yellow`).textContent = q.yellow[k] || 0;
      });
    }

    document.getElementById('coach-summary-msg').textContent = (match.analysis && match.analysis.coachSummary) || match.reason;
    document.getElementById('review-graph-container').innerHTML = renderMomentumGraphSVG(match.moves, -1);

    populateReviewMovesList();
    showReviewSummary();
    currentReviewStep = Math.max(0, (match.moves ? match.moves.length - 1 : 0));
    renderReviewStep(currentReviewStep);
    updateAutoplayBtn();

    document.getElementById('game-review-modal').classList.remove('hidden');
  }

  function closeGameReview() {
    exitWhatIfMode(false);
    clearInterval(reviewAutoplayTimer);
    reviewAutoplayTimer = null;
    document.getElementById('game-review-modal').classList.add('hidden');
  }

  function toggleCurrentReviewStar() {
    if (!currentReviewMatch) return;
    toggleMatchStar(currentReviewMatch.id);
  }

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
    if (stepToJump !== null) jumpReviewStep(stepToJump);
    else renderReviewStep(currentReviewStep);
  }

  function renderMomentumGraphSVG(moves, activeIndex) {
    if (!moves || moves.length === 0) return '';
    const w = 320, h = 64;
    const pts = moves.map((m, i) => {
      const x = moves.length === 1 ? w / 2 : (i / (moves.length - 1)) * (w - 16) + 8;
      const ev = typeof m.evalAfter === 'number' ? m.evalAfter : 0;
      const norm = Math.tanh(ev / 2400); // -1..1 (positive = Red)
      const y = (h / 2) - norm * (h / 2 - 8);
      return { x, y, i };
    });
    const pathD = pts.map((p, idx) => `${idx === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
    const dots = pts.map(p => {
      const active = p.i === activeIndex;
      return `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${active ? 4.5 : 2.8}" fill="${active ? '#1c1917' : '#1f6f54'}" stroke="#fff" stroke-width="1" style="cursor:pointer" onclick="jumpReviewStep(${p.i})"/>`;
    }).join('');
    return `
      <svg viewBox="0 0 ${w} ${h}" width="100%" height="100%" preserveAspectRatio="none">
        <line x1="0" y1="${h / 2}" x2="${w}" y2="${h / 2}" stroke="#e2dcd0" stroke-width="1" stroke-dasharray="3,3"/>
        <path d="${pathD}" fill="none" stroke="#1f6f54" stroke-width="2" stroke-linejoin="round"/>
        ${dots}
      </svg>
    `;
  }

  function populateReviewMovesList() {
    const list = document.getElementById('review-moves-list');
    if (!currentReviewMatch || !currentReviewMatch.moves) { list.innerHTML = ''; return; }
    list.innerHTML = currentReviewMatch.moves.map((m, idx) => {
      const dotCls = `q-${m.classification || 'good'}`;
      const desc = m.isSkippedTurn
        ? 'Timeout / Pass'
        : `[${m.r + 1},${m.c + 1}] · ${m.val} (${m.redFactor}×${m.yellowFactor})`;
      return `
        <div class="move-row" data-step="${idx}" onclick="jumpReviewStep(${idx})">
          <span><span class="q-dot ${dotCls}"></span><strong class="mono">${idx + 1}.</strong> ${escapeHtml(m.playerName || '')}</span>
          <span class="mono" style="color:var(--ink-muted);">${desc}</span>
        </div>
      `;
    }).join('');
  }

  function renderReviewStep(stepIndex) {
    if (!currentReviewMatch || !currentReviewMatch.moves) return;
    if (isWhatIfMode) exitWhatIfMode(false);

    const moves = currentReviewMatch.moves;
    const total = moves.length;
    currentReviewStep = Math.max(-1, Math.min(total - 1, stepIndex));

    const move = currentReviewStep >= 0 ? moves[currentReviewStep] : null;
    const gridToShow = move ? move.gridAfter : createEmptyGrid();
    const rf = move ? move.redFactor : null;
    const yf = move ? move.yellowFactor : null;
    const best = move && move.bestMove;

    const cells = document.querySelectorAll('#review-grid-container .review-cell');
    cells.forEach(cell => {
      const r = parseInt(cell.dataset.row, 10);
      const c = parseInt(cell.dataset.col, 10);
      const p = gridToShow[r][c];
      let cls = 'review-cell';
      if (p === RED) cls += ' is-red';
      else if (p === YELLOW) cls += ' is-yellow';
      if (move && move.r === r && move.c === c) cls += ' is-active';
      if (best && (move.classification === 'inaccuracy' || move.classification === 'blunder') && best.r === r && best.c === c && p === EMPTY) {
        cls += ' is-recommended';
      }
      cell.className = cls;
    });

    const trackBtns = document.querySelectorAll('#review-factor-track .review-factor-btn');
    trackBtns.forEach(btn => {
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

    // Eval Bar
    const ev = move && typeof move.evalAfter === 'number' ? move.evalAfter : 0;
    const redPct = Math.max(6, Math.min(94, 50 + Math.tanh(ev / 2600) * 44));
    document.getElementById('eval-bar-yellow').style.height = `${(100 - redPct).toFixed(1)}%`;
    const evDisp = Math.abs(ev) > 500000 ? (ev > 0 ? 'M' : '-M') : (ev / 500).toFixed(1);
    document.getElementById('eval-score-text').textContent = evDisp;

    // Stepper commentary
    if (move) {
      document.getElementById('stepper-badge').textContent = move.label || 'Move';
      document.getElementById('stepper-turn-title').textContent = `Turn ${move.turn || currentReviewStep + 1} · ${move.playerName}`;
      document.getElementById('stepper-commentary').textContent = move.commentary || '';
      const bestBox = document.getElementById('stepper-best-move-box');
      if (best) {
        bestBox.classList.remove('hidden');
        document.getElementById('stepper-best-move-text').textContent = `Factor ${best.factor} → [${best.r + 1},${best.c + 1}] (${best.val})`;
      } else {
        bestBox.classList.add('hidden');
      }
    } else {
      document.getElementById('stepper-badge').textContent = 'Start';
      document.getElementById('stepper-turn-title').textContent = 'Initial Board';
      document.getElementById('stepper-commentary').textContent = 'Empty 9×9 board before Turn 1.';
      document.getElementById('stepper-best-move-box').classList.add('hidden');
    }

    document.getElementById('review-graph-container').innerHTML = renderMomentumGraphSVG(moves, currentReviewStep);
    document.querySelectorAll('#review-moves-list .move-row').forEach(row => {
      row.classList.toggle('active', parseInt(row.dataset.step, 10) === currentReviewStep);
    });
  }

  function stepReview(delta) {
    renderReviewStep(currentReviewStep + delta);
  }

  function jumpReviewStep(idx) {
    renderReviewStep(idx);
  }

  function toggleReviewAutoplay() {
    if (reviewAutoplayTimer) {
      clearInterval(reviewAutoplayTimer);
      reviewAutoplayTimer = null;
      updateAutoplayBtn();
      return;
    }
    if (!currentReviewMatch || !currentReviewMatch.moves || currentReviewMatch.moves.length === 0) return;
    if (currentReviewStep >= currentReviewMatch.moves.length - 1) renderReviewStep(-1);
    reviewAutoplayTimer = setInterval(() => {
      if (currentReviewStep >= currentReviewMatch.moves.length - 1) {
        clearInterval(reviewAutoplayTimer);
        reviewAutoplayTimer = null;
        updateAutoplayBtn();
        return;
      }
      stepReview(1);
    }, 1100);
    updateAutoplayBtn();
  }

  function updateAutoplayBtn() {
    const txt = document.getElementById('board-play-text');
    if (txt) txt.textContent = reviewAutoplayTimer ? 'Pause' : 'Play';
  }

  // ── What-If Sandbox ───────────────────────────────────────────────────────
  function toggleWhatIfMode() {
    if (isWhatIfMode) exitWhatIfMode(true);
    else startWhatIfMode(currentReviewStep);
  }

  function tryEngineMoveInWhatIf() {
    if (!currentReviewMatch || currentReviewStep < 0) return;
    const m = currentReviewMatch.moves[currentReviewStep];
    if (!m || !m.bestMove) {
      showToast('No alternate engine line for this move.');
      return;
    }
    startWhatIfMode(currentReviewStep - 1, m.bestMove);
  }

  function startWhatIfMode(baseStep, initialMove = null) {
    if (!currentReviewMatch) return;
    clearInterval(reviewAutoplayTimer);
    reviewAutoplayTimer = null;
    updateAutoplayBtn();

    isWhatIfMode = true;
    whatIfBaseStep = baseStep;
    const moves = currentReviewMatch.moves;
    const baseMove = baseStep >= 0 ? moves[baseStep] : null;
    whatIfGrid = baseMove ? cloneGrid(baseMove.gridAfter) : createEmptyGrid();
    whatIfRedFactor = baseMove ? baseMove.redFactor : 5;
    whatIfYellowFactor = baseMove ? baseMove.yellowFactor : 7;
    whatIfTurnPlayer = baseMove ? (baseMove.player === RED ? YELLOW : RED) : RED;
    whatIfSelectedFactor = null;
    whatIfMovesTrail = [];
    whatIfSnapshots = [];

    if (initialMove) {
      applyWhatIfMove(initialMove.factor, initialMove.r, initialMove.c, true);
    }

    document.getElementById('review-whatif-banner').classList.remove('hidden');
    document.getElementById('whatif-variation-box').classList.remove('hidden');
    document.getElementById('whatif-toggle-label').textContent = 'Exit What-If';
    renderWhatIfUI();
  }

  function exitWhatIfMode(rerender = true) {
    if (!isWhatIfMode) return;
    isWhatIfMode = false;
    whatIfSelectedFactor = null;
    whatIfMovesTrail = [];
    whatIfSnapshots = [];
    document.getElementById('review-whatif-banner').classList.add('hidden');
    document.getElementById('whatif-variation-box').classList.add('hidden');
    document.getElementById('whatif-toggle-label').textContent = 'What-If Sandbox';
    if (rerender) renderReviewStep(currentReviewStep);
  }

  function applyWhatIfMove(factor, r, c, isEngineMove = false) {
    whatIfSnapshots.push({
      grid: cloneGrid(whatIfGrid),
      rf: whatIfRedFactor,
      yf: whatIfYellowFactor,
      turn: whatIfTurnPlayer
    });
    const player = whatIfTurnPlayer;
    if (player === RED) whatIfRedFactor = factor;
    else whatIfYellowFactor = factor;
    whatIfGrid[r][c] = player;
    whatIfMovesTrail.push({ player, factor, r, c, val: BOARD_DATA[r][c], isEngineMove });
    whatIfTurnPlayer = player === RED ? YELLOW : RED;
    whatIfSelectedFactor = null;
  }

  function undoWhatIfMove() {
    if (!isWhatIfMode || whatIfSnapshots.length === 0) return;
    const prev = whatIfSnapshots.pop();
    whatIfGrid = prev.grid;
    whatIfRedFactor = prev.rf;
    whatIfYellowFactor = prev.yf;
    whatIfTurnPlayer = prev.turn;
    whatIfMovesTrail.pop();
    whatIfSelectedFactor = null;
    renderWhatIfUI();
  }

  function onReviewFactorClicked(f) {
    if (!isWhatIfMode) {
      startWhatIfMode(currentReviewStep);
    }
    if (check4InARow(whatIfGrid)) {
      showToast('Line already ended in 4-in-a-row. Undo or exit.');
      return;
    }
    const curFac = whatIfTurnPlayer === RED ? whatIfRedFactor : whatIfYellowFactor;
    const oppFac = whatIfTurnPlayer === RED ? whatIfYellowFactor : whatIfRedFactor;
    if (f === curFac) {
      showToast('Must shift pawn to a different factor.');
      return;
    }
    const prod = f * oppFac;
    if (getEmptyCellsForProduct(prod, whatIfGrid).length === 0) {
      showToast(`Product ${prod} has no open cells.`);
      return;
    }
    whatIfSelectedFactor = f;
    renderWhatIfUI();
  }

  function onReviewCellClicked(r, c) {
    if (!isWhatIfMode) return;
    if (whatIfSelectedFactor === null) {
      showToast('Select a factor on the track first.');
      return;
    }
    const oppFac = whatIfTurnPlayer === RED ? whatIfYellowFactor : whatIfRedFactor;
    const prod = whatIfSelectedFactor * oppFac;
    if (whatIfGrid[r][c] !== EMPTY || BOARD_DATA[r][c] !== prod) return;
    applyWhatIfMove(whatIfSelectedFactor, r, c, false);
    renderWhatIfUI();
  }

  function playWhatIfBotMove() {
    if (!isWhatIfMode) return;
    if (check4InARow(whatIfGrid)) {
      showToast('Position already won.');
      return;
    }
    const curFac = whatIfTurnPlayer === RED ? whatIfRedFactor : whatIfYellowFactor;
    const oppFac = whatIfTurnPlayer === RED ? whatIfYellowFactor : whatIfRedFactor;
    const turnEst = Math.max(2, whatIfBaseStep + 2 + whatIfMovesTrail.length);
    const res = findBestMove({
      grid: whatIfGrid,
      player: whatIfTurnPlayer,
      curFac,
      oppFac,
      turnCount: turnEst,
      redMarksLeft: 12,
      yellowMarksLeft: 12,
      isOvertime: turnEst > 20,
      timeLimitMs: 280,
      maxDepth: 7
    });
    if (!res || !res.cell) {
      showToast('No legal moves available.');
      return;
    }
    applyWhatIfMove(res.factor, res.r, res.c, true);
    renderWhatIfUI();
  }

  function renderWhatIfUI() {
    const oppFac = whatIfTurnPlayer === RED ? whatIfYellowFactor : whatIfRedFactor;
    const curFac = whatIfTurnPlayer === RED ? whatIfRedFactor : whatIfYellowFactor;
    const targetProd = whatIfSelectedFactor !== null ? whatIfSelectedFactor * oppFac : null;
    const win = check4InARow(whatIfGrid);

    const turnEst = Math.max(2, whatIfBaseStep + 2 + whatIfMovesTrail.length);
    whatIfCurrentBest = win ? null : findBestMove({
      grid: whatIfGrid,
      player: whatIfTurnPlayer,
      curFac,
      oppFac,
      turnCount: turnEst,
      redMarksLeft: 12,
      yellowMarksLeft: 12,
      isOvertime: turnEst > 20,
      timeLimitMs: 90,
      maxDepth: 5
    });

    const cells = document.querySelectorAll('#review-grid-container .review-cell');
    cells.forEach(cell => {
      const r = parseInt(cell.dataset.row, 10);
      const c = parseInt(cell.dataset.col, 10);
      const p = whatIfGrid[r][c];
      let cls = 'review-cell';
      if (p === RED) cls += ' is-red';
      else if (p === YELLOW) cls += ' is-yellow';
      else if (targetProd !== null && BOARD_DATA[r][c] === targetProd) cls += ' is-target';
      if (whatIfCurrentBest && whatIfCurrentBest.r === r && whatIfCurrentBest.c === c && p === EMPTY && targetProd === null) {
        cls += ' is-recommended';
      }
      cell.className = cls;
    });

    const trackBtns = document.querySelectorAll('#review-factor-track .review-factor-btn');
    trackBtns.forEach(btn => {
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
      ? '<span style="color:var(--ink-muted);">Make a move on the track below.</span>'
      : whatIfMovesTrail.map((mv, i) =>
          `<span style="padding:1px 5px; background:var(--surface); border:1px solid var(--border); border-radius:4px;">${i + 1}.${mv.player === RED ? 'R' : 'Y'} ${mv.factor}→[${mv.r + 1},${mv.c + 1}](${mv.val})</span>`
        ).join('');

    const ev = evaluatePositionForReview(whatIfGrid, whatIfRedFactor, whatIfYellowFactor, whatIfTurnPlayer, turnEst, 12, 12, turnEst > 20);
    const redPct = Math.max(6, Math.min(94, 50 + Math.tanh(ev / 2600) * 44));
    document.getElementById('eval-bar-yellow').style.height = `${(100 - redPct).toFixed(1)}%`;
    document.getElementById('eval-score-text').textContent = (ev / 500).toFixed(1);
  }

  // ── Keyboard Shortcuts & Drag-Drop ────────────────────────────────────────
  document.addEventListener('keydown', e => {
    const reviewModal = document.getElementById('game-review-modal');
    if (reviewModal && !reviewModal.classList.contains('hidden')) {
      if (e.key === 'ArrowLeft') { e.preventDefault(); stepReview(-1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); stepReview(1); }
      else if (e.key === ' ') { e.preventDefault(); toggleReviewAutoplay(); }
      else if (e.key === 'Escape') {
        if (isWhatIfMode) exitWhatIfMode(true);
        else closeGameReview();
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
      if (f) {
        const reader = new FileReader();
        reader.onload = ev => processImportRaw(ev.target.result);
        reader.readAsText(f);
      }
    });
  }

  // Expose inline onclick handlers cleanly on window
  Object.assign(window, {
    setGameMode,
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
    playWhatIfBotMove
  });

  window.addEventListener('DOMContentLoaded', () => {
    initBoardDOM();
    setupImportDropzone();
  });
})();
