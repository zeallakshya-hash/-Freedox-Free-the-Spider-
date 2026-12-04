/**
 * app.js
 * ------
 * Main application controller for "Freedox - Free the Spider":
 *   1. LocalStorage CRUD (Saved Mazes, Game History, Settings)
 *   2. Toast Notification & Error Handling
 *   3. Menu Navigation (Home Menu & In-Game Sidebar)
 *   4. Live Play View (requestAnimationFrame spider animation, glowing stack path,
 *      animated STACK side panel, operation log, victory confetti, no-path handling)
 *   5. Custom Maze Editor (wall toggling, Start A / Exit B relocation, BFS path check)
 *   6. Saved Mazes & Game History Views
 *   7. Automated Test Cases Runner (7 tests)
 */

(function () {
  const CANVAS_LOGICAL_SIZE = 560;
  const CANVAS_PADDING = 14;
  const MAX_LOG_ENTRIES = 250;

  const STORAGE_KEYS = {
    SAVED_MAZES: 'freedox_saved_mazes_v1',
    GAME_HISTORY: 'freedox_game_history_v1',
    SETTINGS: 'freedox_settings_v1',
  };

  /* ================= DOM REFERENCES ================= */
  const homeScreen = document.getElementById('homeScreen');
  const homeMenuCard = homeScreen.querySelector('.home-card');
  const exitScreenCard = document.getElementById('exitScreenCard');
  const reenterAppBtn = document.getElementById('reenterAppBtn');
  const appShell = document.getElementById('appShell');
  const toastContainer = document.getElementById('toastContainer');

  const sidebarNavBtns = document.querySelectorAll('.sidebar-nav .nav-item');
  const allMenuActionBtns = document.querySelectorAll('[data-menu-action]');
  const gameModeRadios = document.querySelectorAll('input[name="gameMode"]');
  const sidebarModeName = document.getElementById('sidebarModeName');
  const sidebarStackName = document.getElementById('sidebarStackName');
  const sidebarGridSize = document.getElementById('sidebarGridSize');

  const views = {
    play: document.getElementById('viewPlay'),
    saved: document.getElementById('viewSaved'),
    editor: document.getElementById('viewEditor'),
    records: document.getElementById('viewRecords'),
    settings: document.getElementById('viewSettings'),
    tests: document.getElementById('viewTests'),
  };

  // Play View Elements
  const playMazeTitle = document.getElementById('playMazeTitle');
  const playModeSubtitle = document.getElementById('playModeSubtitle');
  const quickSaveNameInput = document.getElementById('quickSaveNameInput');
  const quickSaveMazeBtn = document.getElementById('quickSaveMazeBtn');
  const newRandomMazeBtn = document.getElementById('newRandomMazeBtn');
  const manualControlsGroup = document.getElementById('manualControlsGroup');
  const autoControlsGroup = document.getElementById('autoControlsGroup');
  const manualInstructionLine = document.getElementById('manualInstructionLine');
  const undoBtn = document.getElementById('undoBtn');
  const hintBtn = document.getElementById('hintBtn');
  const solveForMeBtn = document.getElementById('solveForMeBtn');
  const playBtn = document.getElementById('playBtn');
  const pauseBtn = document.getElementById('pauseBtn');
  const stepBtn = document.getElementById('stepBtn');
  const resetBtn = document.getElementById('resetBtn');
  const speedSlider = document.getElementById('speedSlider');
  const speedLabel = document.getElementById('speedLabel');
  const playCanvasStage = document.getElementById('playCanvasStage');

  const mazeCanvas = document.getElementById('mazeCanvas');
  const ctx = mazeCanvas.getContext('2d');
  const confettiCanvas = document.getElementById('confettiCanvas');
  const confettiCtx = confettiCanvas.getContext('2d');

  // Victory / No-Solution Overlay
  const victoryOverlay = document.getElementById('victoryOverlay');
  const victoryCard = document.getElementById('victoryCard');
  const victoryBadge = document.getElementById('victoryBadge');
  const victoryTitle = document.getElementById('victoryTitle');
  const victorySub = document.getElementById('victorySub');
  const victoryMoves = document.getElementById('victoryMoves');
  const victoryDeadEnds = document.getElementById('victoryDeadEnds');
  const victoryPathLen = document.getElementById('victoryPathLen');
  const victoryPathBox = document.getElementById('victoryPathBox');
  const victoryPathList = document.getElementById('victoryPathList');
  const victoryNewMazeBtn = document.getElementById('victoryNewMazeBtn');
  const victoryReplayBtn = document.getElementById('victoryReplayBtn');
  const victoryCloseBtn = document.getElementById('victoryCloseBtn');

  // STACK Panel
  const activeImplBadge = document.getElementById('activeImplBadge');
  const statStackSize = document.getElementById('statStackSize');
  const statTotalMoves = document.getElementById('statTotalMoves');
  const statDeadEnds = document.getElementById('statDeadEnds');
  const statImplShort = document.getElementById('statImplShort');
  const stackListEl = document.getElementById('stackList');
  const opLogListEl = document.getElementById('opLogList');
  const logCountEl = document.getElementById('logCount');

  // Saved Mazes View
  const savedMazesContainer = document.getElementById('savedMazesContainer');
  const savedGoEditorBtn = document.getElementById('savedGoEditorBtn');

  // Editor View
  const editorCanvas = document.getElementById('editorCanvas');
  const editorCtx = editorCanvas.getContext('2d');
  const editorPathBadge = document.getElementById('editorPathBadge');
  const editorMazeNameInput = document.getElementById('editorMazeNameInput');
  const editorSizeInput = document.getElementById('editorSizeInput');
  const editorSizeLabel = document.getElementById('editorSizeLabel');
  const editorToolBtns = document.querySelectorAll('[data-editor-tool]');
  const editorOpenGridBtn = document.getElementById('editorOpenGridBtn');
  const editorRandomBtn = document.getElementById('editorRandomBtn');
  const editorResetBtn = document.getElementById('editorResetBtn');
  const editorSaveBtn = document.getElementById('editorSaveBtn');
  const editorPlayBtn = document.getElementById('editorPlayBtn');

  // Records View
  const clearHistoryBtn = document.getElementById('clearHistoryBtn');
  const recordsSummaryEl = document.getElementById('recordsSummary');
  const historyTableBody = document.getElementById('historyTableBody');
  const historyEmptyMsg = document.getElementById('historyEmptyMsg');

  // Settings View
  const stackRadios = document.querySelectorAll('input[name="stackType"]');
  const gridSizeInput = document.getElementById('gridSizeInput');
  const gridSizeLabel = document.getElementById('gridSizeLabel');
  const settingsSpeedSlider = document.getElementById('settingsSpeedSlider');
  const settingsSpeedLabel = document.getElementById('settingsSpeedLabel');
  const testOverflowBtn = document.getElementById('testOverflowBtn');
  const testEmptyPopBtn = document.getElementById('testEmptyPopBtn');

  // Test Cases View
  const runTestsBtn = document.getElementById('runTestsBtn');
  const testsSummaryBanner = document.getElementById('testsSummaryBanner');
  const testsTableBody = document.getElementById('testsTableBody');

  /* ================= APPLICATION STATE ================= */
  let settings = loadSettings();
  let gameMode = 'manual'; // 'manual' (default) | 'auto'
  let currentMazeName = `Random Maze (${settings.gridSize} \u00d7 ${settings.gridSize})`;
  let maze = null;
  let solver = null;
  let opCount = 0;

  // Hint & Wall Feedback State
  let hintState = null; // { cell, kind, expiresAt }
  let hintTimerId = null;
  let lastWallToastTime = 0;

  // Animation & Playback State
  let isPlaying = false;
  let stepIntervalMs = 150;
  let lastAutoStepTime = 0;
  let animFrameId = null;
  let isTicking = false;

  let moveFromCell = null;
  let moveToCell = null;
  let moveType = null; // 'PUSH' | 'POP' | null
  let moveStartTime = 0;
  let moveDurationMs = 120;
  let isMoving = false;
  let pendingOutcome = null; // 'DONE' | 'NO_SOLUTION' | null
  let outcomeShown = false;

  let spiderPos = { row: 0, col: 0 };
  let spiderAngle = 0;
  let legPhase = 0;

  // Confetti State
  let confettiParticles = [];
  let confettiFrameId = null;

  // Editor State
  let editorMaze = new Maze(settings.gridSize, true);
  let editorTool = 'wall'; // 'wall' | 'start' | 'exit'
  let editingMazeId = null;
  let renamingMazeId = null;

  /* ================= TOAST NOTIFICATIONS ================= */

  /**
   * Display a temporary toast notification in the bottom-right corner.
   * @param {string} message
   * @param {'info'|'success'|'warning'|'error'} [type='info']
   */
  function showToast(message, type = 'info') {
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.textContent = message;
    toastContainer.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transition = 'opacity 0.2s ease';
      setTimeout(() => {
        if (toast.parentNode === toastContainer) {
          toast.remove();
        }
      }, 220);
    }, 2800);
  }

  /* ================= STORAGE & CRUD LAYER ================= */

  function safeReadStorage(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return fallback;
      const parsed = JSON.parse(raw);
      return parsed !== null && parsed !== undefined ? parsed : fallback;
    } catch (err) {
      console.error('Storage read failed:', err);
      return fallback;
    }
  }

  function safeWriteStorage(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (err) {
      console.error('Storage write failed:', err);
      showToast('Failed to save to localStorage (storage may be full).', 'error');
      return false;
    }
  }

  function loadSettings() {
    const defaults = { stackType: 'array', gridSize: 10, speed: 60 };
    const saved = safeReadStorage(STORAGE_KEYS.SETTINGS, defaults);
    return {
      stackType: saved.stackType === 'linked' ? 'linked' : 'array',
      gridSize:
        Number.isInteger(saved.gridSize) && saved.gridSize >= 5 && saved.gridSize <= 20
          ? saved.gridSize
          : 10,
      speed: Number.isFinite(saved.speed) ? Math.max(1, Math.min(100, saved.speed)) : 60,
    };
  }

  function saveSettings() {
    safeWriteStorage(STORAGE_KEYS.SETTINGS, settings);
  }

  function getSavedMazes() {
    const list = safeReadStorage(STORAGE_KEYS.SAVED_MAZES, []);
    return Array.isArray(list) ? list : [];
  }

  function saveMazeRecord(name, mazeInstance, existingId = null) {
    const trimmed = (name || '').trim();
    if (!trimmed) {
      showToast('Please enter a maze name before saving.', 'warning');
      return null;
    }

    const list = getSavedMazes();
    const nowIso = new Date().toISOString();
    const hasValidPath = mazeInstance.hasPath();

    if (existingId) {
      const idx = list.findIndex((m) => m.id === existingId);
      if (idx !== -1) {
        list[idx] = {
          ...list[idx],
          name: trimmed,
          size: mazeInstance.size,
          hasPath: hasValidPath,
          data: mazeInstance.toJSON(),
          updatedAt: nowIso,
        };
        if (safeWriteStorage(STORAGE_KEYS.SAVED_MAZES, list)) {
          showToast(`Maze "${trimmed}" updated`, 'success');
          if (!hasValidPath) {
            showToast('Warning: No path exists from A to B', 'warning');
          }
          return list[idx];
        }
        return null;
      }
    }

    const entry = {
      id: `maze_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      name: trimmed,
      size: mazeInstance.size,
      hasPath: hasValidPath,
      data: mazeInstance.toJSON(),
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    list.unshift(entry);

    if (safeWriteStorage(STORAGE_KEYS.SAVED_MAZES, list)) {
      showToast('Maze saved', 'success');
      if (!hasValidPath) {
        showToast('Warning: No path exists from A to B', 'warning');
      }
      return entry;
    }
    return null;
  }

  function renameSavedMaze(id, nextName) {
    const trimmed = (nextName || '').trim();
    if (!trimmed) {
      showToast('Maze name cannot be empty.', 'warning');
      return false;
    }
    const list = getSavedMazes();
    const target = list.find((m) => m.id === id);
    if (!target) {
      showToast('Saved maze not found.', 'error');
      return false;
    }
    target.name = trimmed;
    target.updatedAt = new Date().toISOString();
    if (safeWriteStorage(STORAGE_KEYS.SAVED_MAZES, list)) {
      showToast(`Maze renamed to "${trimmed}"`, 'success');
      return true;
    }
    return false;
  }

  function deleteSavedMaze(id) {
    const list = getSavedMazes();
    const next = list.filter((m) => m.id !== id);
    if (safeWriteStorage(STORAGE_KEYS.SAVED_MAZES, next)) {
      if (editingMazeId === id) editingMazeId = null;
      showToast('Saved maze deleted', 'info');
      renderSavedMazesView();
    }
  }

  function getGameHistory() {
    const list = safeReadStorage(STORAGE_KEYS.GAME_HISTORY, []);
    return Array.isArray(list) ? list : [];
  }

  function addGameHistoryRecord(record) {
    const list = getGameHistory();
    list.unshift({
      id: `hist_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      ...record,
      date: new Date().toISOString(),
    });
    // Cap stored history at 100 entries
    if (list.length > 100) {
      list.length = 100;
    }
    safeWriteStorage(STORAGE_KEYS.GAME_HISTORY, list);
  }

  function deleteHistoryRecord(id) {
    const list = getGameHistory().filter((r) => r.id !== id);
    if (safeWriteStorage(STORAGE_KEYS.GAME_HISTORY, list)) {
      showToast('History record deleted', 'info');
      renderRecordsView();
    }
  }

  function clearAllHistory() {
    if (getGameHistory().length === 0) {
      showToast('Game history is already empty.', 'info');
      return;
    }
    if (safeWriteStorage(STORAGE_KEYS.GAME_HISTORY, [])) {
      showToast('All game history cleared', 'info');
      renderRecordsView();
    }
  }

  /* ================= CANVAS SETUP & HELPERS ================= */

  function setupCanvases() {
    const dpr = window.devicePixelRatio || 1;
    for (const c of [mazeCanvas, confettiCanvas, editorCanvas]) {
      c.width = CANVAS_LOGICAL_SIZE * dpr;
      c.height = CANVAS_LOGICAL_SIZE * dpr;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    confettiCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    editorCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function createSelectedStack() {
    if (settings.stackType === 'linked') {
      return new LinkedStack();
    }
    return new ArrayStack(maze.size * maze.size);
  }

  function formatCoord(cell) {
    return `(${cell.row},${cell.col})`;
  }

  function formatShortDate(iso) {
    try {
      return new Date(iso).toLocaleString(undefined, {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return iso;
    }
  }

  function easeInOutQuad(t) {
    return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  }

  function applySpeedValue(val) {
    settings.speed = Math.max(1, Math.min(100, Number(val)));
    stepIntervalMs = Math.round(750 * Math.pow(0.0506, (settings.speed - 1) / 99));

    let label = 'Normal';
    if (settings.speed <= 20) label = 'Very Slow';
    else if (settings.speed <= 42) label = 'Slow';
    else if (settings.speed <= 68) label = 'Normal';
    else if (settings.speed <= 88) label = 'Fast';
    else label = 'Turbo';

    speedSlider.value = String(settings.speed);
    settingsSpeedSlider.value = String(settings.speed);
    speedLabel.textContent = label;
    settingsSpeedLabel.textContent = label;
  }

  function syncSettingsUI() {
    for (let i = 0; i < stackRadios.length; i += 1) {
      stackRadios[i].checked = stackRadios[i].value === settings.stackType;
    }
    gridSizeInput.value = String(settings.gridSize);
    gridSizeLabel.textContent = `${settings.gridSize} \u00d7 ${settings.gridSize}`;
    sidebarStackName.textContent = settings.stackType === 'linked' ? 'LinkedStack' : 'ArrayStack';
    sidebarGridSize.textContent = `${settings.gridSize} \u00d7 ${settings.gridSize}`;
    applySpeedValue(settings.speed);
    syncModeUI();
  }

  function syncModeUI() {
    for (let i = 0; i < gameModeRadios.length; i += 1) {
      gameModeRadios[i].checked = gameModeRadios[i].value === gameMode;
    }
    const isManual = gameMode === 'manual';
    sidebarModeName.textContent = isManual ? 'Manual' : 'Auto Solver';
    playModeSubtitle.textContent = isManual
      ? 'Play Manually \u2014 Control the spider with Arrow keys, WASD, or tap.'
      : 'Watch Auto Solver \u2014 DFS explores and backtracks automatically.';

    manualControlsGroup.classList.toggle('hidden', !isManual);
    manualInstructionLine.classList.toggle('hidden', !isManual);
    autoControlsGroup.classList.toggle('hidden', isManual);
  }

  function setGameMode(nextMode, options = {}) {
    gameMode = nextMode === 'auto' ? 'auto' : 'manual';
    clearHint();
    if (gameMode === 'manual') {
      stopPlayback();
    }
    syncModeUI();
    updateControlStates();

    if (gameMode === 'auto' && options.autoStart && solver && !solver.isDone && !outcomeShown) {
      startPlayback();
    }
  }

  /* ================= NAVIGATION & MENU ================= */

  function setActiveSidebarItem(action) {
    for (let i = 0; i < sidebarNavBtns.length; i += 1) {
      const btn = sidebarNavBtns[i];
      btn.classList.toggle('active', btn.dataset.menuAction === action);
    }
  }

  function showView(viewKey, menuActionKey) {
    homeScreen.classList.add('hidden');
    appShell.classList.remove('hidden');

    for (const key of Object.keys(views)) {
      views[key].classList.toggle('hidden', key !== viewKey);
    }
    setActiveSidebarItem(menuActionKey || viewKey);

    if (viewKey !== 'play') {
      stopPlayback();
      stopConfetti();
    }

    if (viewKey === 'play') {
      drawMazeFrame();
    } else if (viewKey === 'saved') {
      renderSavedMazesView();
    } else if (viewKey === 'editor') {
      renderEditorCanvas();
      updateEditorValidationBadge();
    } else if (viewKey === 'records') {
      renderRecordsView();
    } else if (viewKey === 'settings') {
      syncSettingsUI();
    } else if (viewKey === 'tests') {
      runAllTests();
    }
  }

  function handleMenuAction(action) {
    switch (action) {
      case 'new-game':
        startNewRandomGame({ autoStartIfAuto: true });
        showView('play', 'new-game');
        break;
      case 'saved':
        showView('saved', 'saved');
        break;
      case 'editor':
        showView('editor', 'editor');
        break;
      case 'records':
        showView('records', 'records');
        break;
      case 'settings':
        showView('settings', 'settings');
        break;
      case 'tests':
        showView('tests', 'tests');
        break;
      case 'exit':
        stopPlayback();
        stopConfetti();
        if (!appShell.classList.contains('hidden')) {
          appShell.classList.add('hidden');
          homeScreen.classList.remove('hidden');
          homeMenuCard.classList.remove('hidden');
          exitScreenCard.classList.add('hidden');
        } else {
          homeMenuCard.classList.add('hidden');
          exitScreenCard.classList.remove('hidden');
        }
        break;
      default:
        break;
    }
  }

  /* ================= PLAY VIEW & SOLVER ENGINE ================= */

  function startNewRandomGame(options = {}) {
    const newMaze = new Maze(settings.gridSize, true);
    loadMazeIntoPlay(newMaze, `Random Maze (${settings.gridSize} \u00d7 ${settings.gridSize})`);
    if (options.autoStartIfAuto && gameMode === 'auto') {
      startPlayback();
    }
  }

  function resetToFreshMaze() {
    // Requirement 7: Reset starts a fresh maze with the spider idle at A, waiting for input.
    startNewRandomGame({ autoStartIfAuto: false });
    showToast('Fresh maze ready at A — waiting for input', 'info');
  }

  function loadMazeIntoPlay(mazeInstance, titleName) {
    stopPlayback();
    stopConfetti();
    hideOutcomeOverlay();
    clearHint();

    maze = mazeInstance;
    currentMazeName = titleName || `Maze (${maze.size} \u00d7 ${maze.size})`;
    playMazeTitle.textContent = currentMazeName;
    sidebarGridSize.textContent = `${maze.size} \u00d7 ${maze.size}`;

    solver = new SpiderSolver(maze, createSelectedStack());
    resetPlayVisuals('INIT');

    if (!maze.hasPath()) {
      showToast('No path exists from A to B', 'warning');
    }
  }

  function resetSameMaze() {
    stopPlayback();
    stopConfetti();
    hideOutcomeOverlay();
    clearHint();
    solver.reset();
    resetPlayVisuals('RESET');
    showToast('Maze reset to start A', 'info');
  }

  function switchPlayStackImplementation(nextType) {
    settings.stackType = nextType;
    saveSettings();
    syncSettingsUI();

    if (maze && solver) {
      stopPlayback();
      stopConfetti();
      hideOutcomeOverlay();
      solver.setStack(createSelectedStack());
      resetPlayVisuals('SWITCH');
      showToast(
        `Switched to ${nextType === 'linked' ? 'LinkedStack' : 'ArrayStack'}`,
        'info'
      );
    }
  }

  function resetPlayVisuals(reason) {
    const start = maze.getStartCell();
    moveFromCell = start;
    moveToCell = start;
    moveType = null;
    isMoving = false;
    pendingOutcome = null;
    outcomeShown = false;

    spiderPos = { row: start.row, col: start.col };
    spiderAngle = 0;
    legPhase = 0;

    opCount = 0;
    opLogListEl.innerHTML = '';
    const initMsg =
      reason === 'SWITCH'
        ? `Switched to ${settings.stackType === 'linked' ? 'LinkedStack' : 'ArrayStack'} \u2014 PUSH ${formatCoord(start)}`
        : `PUSH ${formatCoord(start)} (start at A)`;
    appendLogEntry('PUSH', initMsg);

    renderStackFull(solver.getPath());
    updateCounters();
    updateControlStates();
    drawMazeFrame();
  }

  function startPlayback() {
    if (isPlaying) return;
    if (solver.isDone || outcomeShown) {
      resetSameMaze();
    }
    isPlaying = true;
    lastAutoStepTime = performance.now() - stepIntervalMs;
    updateControlStates();
    ensureAnimationLoop();
  }

  function stopPlayback() {
    isPlaying = false;
    updateControlStates();
  }

  function updateControlStates() {
    const finished = solver ? solver.isDone || Boolean(pendingOutcome) : false;
    playBtn.disabled = isPlaying || finished;
    pauseBtn.disabled = !isPlaying;
    stepBtn.disabled = isPlaying || finished;
    undoBtn.disabled = finished || !solver || solver.stack.size() <= 1;
    hintBtn.disabled = finished;
    solveForMeBtn.disabled = finished;
    activeImplBadge.textContent = settings.stackType === 'linked' ? 'LinkedStack' : 'ArrayStack';
    statImplShort.textContent = settings.stackType === 'linked' ? 'Linked' : 'Array';
  }

  /* ================= MANUAL MODE CONTROLS, HINT & SOLVE FOR ME ================= */

  function clearHint() {
    if (hintTimerId !== null) {
      clearTimeout(hintTimerId);
      hintTimerId = null;
    }
    if (hintState !== null) {
      hintState = null;
      drawMazeFrame();
    }
  }

  function showHint() {
    if (!solver || solver.isDone || pendingOutcome || outcomeShown) return;
    const suggestion = solver.getHintSuggestion();
    if (!suggestion) {
      showToast('No hint available.', 'info');
      return;
    }

    clearHint();
    hintState = {
      cell: suggestion.cell,
      kind: suggestion.kind,
      expiresAt: performance.now() + 2000,
    };

    if (suggestion.kind === 'BACKTRACK') {
      showToast('Dead end! Backtrack (Backspace / Undo) to highlighted cell.', 'warning');
    } else {
      showToast(`Hint: Try moving to ${formatCoord(suggestion.cell)}`, 'info');
    }

    hintTimerId = setTimeout(() => {
      hintTimerId = null;
      hintState = null;
      drawMazeFrame();
    }, 2000);

    ensureAnimationLoop();
  }

  function triggerWallFeedback(message, type = 'warning') {
    playCanvasStage.classList.remove('canvas-shake');
    void playCanvasStage.offsetWidth; // force reflow so shake restarts cleanly
    playCanvasStage.classList.add('canvas-shake');

    const now = performance.now();
    if (now - lastWallToastTime > 450) {
      lastWallToastTime = now;
      showToast(message, type);
    }
  }

  function applyManualMoveResult(result, prevCell) {
    if (!result.ok) {
      if (result.reason === 'WALL') {
        triggerWallFeedback('Wall!', 'error');
      } else if (result.reason === 'VISITED') {
        triggerWallFeedback(result.message, 'warning');
      } else if (result.reason === 'AT_START') {
        showToast(result.message, 'info');
      }
      return;
    }

    clearHint();
    const event = result.event;
    console.log('[Freedox Manual]', event);

    if (event.type === 'PUSH') {
      moveFromCell = prevCell;
      moveToCell = event.cell;
      moveType = 'PUSH';
      startSpiderSlide(true);

      animateStackPush(event.cell, event.stackSnapshot);
      appendLogEntry('PUSH', `PUSH ${formatCoord(event.cell)}`);

      if (solver.hasReachedExit()) {
        pendingOutcome = 'DONE';
      }
    } else if (event.type === 'POP') {
      moveFromCell = prevCell;
      moveToCell = solver.currentCell;
      moveType = 'POP';
      startSpiderSlide(true);

      animateStackPop(event.stackSnapshot);
      appendLogEntry('POP', `POP ${formatCoord(event.cell)}: dead end`);
    }

    updateCounters();
    updateControlStates();
    ensureAnimationLoop();
  }

  function handleManualMove(dirName) {
    if (gameMode !== 'manual' || !solver || solver.isDone || pendingOutcome || outcomeShown) {
      return;
    }

    if (isMoving && moveToCell) {
      spiderPos.row = moveToCell.row;
      spiderPos.col = moveToCell.col;
      isMoving = false;
    }

    const prevCell = solver.currentCell || maze.getStartCell();
    let result;
    try {
      result = solver.moveManual(dirName);
    } catch (err) {
      showToast(err.message || 'Stack overflow', 'error');
      appendLogEntry('ERROR', err.message || 'Stack overflow');
      return;
    }
    applyManualMoveResult(result, prevCell);
  }

  function handleManualBacktrack() {
    if (gameMode !== 'manual' || !solver || solver.isDone || pendingOutcome || outcomeShown) {
      return;
    }

    if (isMoving && moveToCell) {
      spiderPos.row = moveToCell.row;
      spiderPos.col = moveToCell.col;
      isMoving = false;
    }

    const prevCell = solver.currentCell || maze.getStartCell();
    const result = solver.backtrackManual();
    applyManualMoveResult(result, prevCell);
  }

  function handleMazeCanvasTap(e) {
    if (gameMode !== 'manual' || !maze || !solver || solver.isDone || pendingOutcome || outcomeShown) {
      return;
    }
    const rect = mazeCanvas.getBoundingClientRect();
    const scaleX = CANVAS_LOGICAL_SIZE / rect.width;
    const scaleY = CANVAS_LOGICAL_SIZE / rect.height;
    const x = (e.clientX - rect.left) * scaleX;
    const y = (e.clientY - rect.top) * scaleY;

    const drawableSize = CANVAS_LOGICAL_SIZE - CANVAS_PADDING * 2;
    const cellSize = drawableSize / maze.size;
    const col = Math.floor((x - CANVAS_PADDING) / cellSize);
    const row = Math.floor((y - CANVAS_PADDING) / cellSize);

    if (row < 0 || row >= maze.size || col < 0 || col >= maze.size) return;

    const curr = solver.currentCell || maze.getStartCell();
    const dr = row - curr.row;
    const dc = col - curr.col;

    if (dr === 0 && dc === 0) return;

    if (Math.abs(dr) + Math.abs(dc) !== 1) {
      showToast('Tap an adjacent cell or use Arrow keys / WASD', 'info');
      return;
    }

    if (dr === -1) handleManualMove('top');
    else if (dr === 1) handleManualMove('bottom');
    else if (dc === -1) handleManualMove('left');
    else if (dc === 1) handleManualMove('right');
  }

  function solveForMeFromCurrentState() {
    if (!solver || solver.isDone || pendingOutcome || outcomeShown) return;
    clearHint();
    showToast('Auto solver taking over from current stack state...', 'info');
    setGameMode('auto', { autoStart: true });
  }

  function executeSingleStep() {
    if (solver.isDone || pendingOutcome) {
      stopPlayback();
      return;
    }

    if (isMoving && moveToCell) {
      spiderPos.row = moveToCell.row;
      spiderPos.col = moveToCell.col;
      isMoving = false;
    }

    const prevCell = solver.currentCell || maze.getStartCell();
    let event;
    try {
      event = solver.step();
    } catch (err) {
      stopPlayback();
      showToast(err.message || 'Stack overflow', 'error');
      appendLogEntry('ERROR', err.message || 'Stack overflow');
      return;
    }
    console.log('[Freedox Step]', event);

    if (event.type === 'PUSH') {
      moveFromCell = prevCell;
      moveToCell = event.cell;
      moveType = 'PUSH';
      startSpiderSlide();

      animateStackPush(event.cell, event.stackSnapshot);
      appendLogEntry('PUSH', `PUSH ${formatCoord(event.cell)}`);

      if (solver.hasReachedExit()) {
        pendingOutcome = 'DONE';
        stopPlayback();
      }
    } else if (event.type === 'POP') {
      moveFromCell = prevCell;
      // If stack became empty (A was popped because no path exists), stay visually on A
      moveToCell = solver.currentCell || event.cell;
      moveType = 'POP';
      startSpiderSlide();

      animateStackPop(event.stackSnapshot);
      appendLogEntry('POP', `POP ${formatCoord(event.cell)}: dead end`);

      if (solver.stack.isEmpty()) {
        pendingOutcome = 'NO_SOLUTION';
        stopPlayback();
      }
    } else if (event.type === 'DONE') {
      stopPlayback();
      handleVictory(event.stackSnapshot);
    } else if (event.type === 'NO_SOLUTION') {
      stopPlayback();
      handleNoSolution();
    }

    updateCounters();
    updateControlStates();
    ensureAnimationLoop();
  }

  function startSpiderSlide(isManualMove = false) {
    if (!moveFromCell || !moveToCell) return;
    const dr = moveToCell.row - moveFromCell.row;
    const dc = moveToCell.col - moveFromCell.col;
    if (dr !== 0 || dc !== 0) {
      spiderAngle = Math.atan2(dr, dc);
    }
    moveStartTime = performance.now();
    if (isManualMove) {
      moveDurationMs = 105;
    } else {
      moveDurationMs = isPlaying
        ? Math.max(24, Math.min(260, stepIntervalMs * 0.85))
        : Math.max(90, Math.min(220, stepIntervalMs * 0.85));
    }
    isMoving = true;
  }

  function ensureAnimationLoop() {
    if (!isTicking && animFrameId === null) {
      animFrameId = requestAnimationFrame(animationTick);
    }
  }

  function animationTick(now) {
    animFrameId = null;
    isTicking = true;

    if (isMoving && moveFromCell && moveToCell) {
      const elapsed = now - moveStartTime;
      const rawT = Math.min(1, elapsed / moveDurationMs);
      const t = easeInOutQuad(rawT);

      spiderPos.row = moveFromCell.row + (moveToCell.row - moveFromCell.row) * t;
      spiderPos.col = moveFromCell.col + (moveToCell.col - moveFromCell.col) * t;
      legPhase += 0.45;

      if (rawT >= 1) {
        spiderPos.row = moveToCell.row;
        spiderPos.col = moveToCell.col;
        isMoving = false;
        moveType = null;

        if (pendingOutcome === 'DONE' && !outcomeShown) {
          pendingOutcome = null;
          const doneEvent = solver.step();
          console.log('[Freedox Step]', doneEvent);
          handleVictory(doneEvent.stackSnapshot);
        } else if (pendingOutcome === 'NO_SOLUTION' && !outcomeShown) {
          pendingOutcome = null;
          const noSolEvent = solver.step();
          console.log('[Freedox Step]', noSolEvent);
          handleNoSolution();
        }
      }
    }

    if (isPlaying && !pendingOutcome && !solver.isDone) {
      if (now - lastAutoStepTime >= stepIntervalMs) {
        lastAutoStepTime = now;
        executeSingleStep();
      }
    }

    if (hintState && now >= hintState.expiresAt) {
      hintState = null;
    }

    drawMazeFrame();
    isTicking = false;

    if (isPlaying || isMoving || pendingOutcome || hintState) {
      animFrameId = requestAnimationFrame(animationTick);
    }
  }

  /* ================= STACK PANEL & LOG ================= */

  function updateCounters() {
    statStackSize.textContent = String(solver.stack.size());
    statTotalMoves.textContent = String(solver.totalMoves);
    statDeadEnds.textContent = String(solver.deadEndsPopped);
  }

  function createStackItemElement(cell, indexFromBottom, isTop) {
    const item = document.createElement('div');
    item.className = 'stack-item' + (isTop ? ' stack-item-top' : '');

    const coordSpan = document.createElement('span');
    coordSpan.textContent = formatCoord(cell);

    const badgeSpan = document.createElement('span');
    if (isTop) {
      badgeSpan.className = 'stack-top-tag';
      badgeSpan.textContent = 'TOP';
    } else {
      badgeSpan.className = 'stack-index-tag';
      badgeSpan.textContent = `#${indexFromBottom}`;
    }

    item.appendChild(coordSpan);
    item.appendChild(badgeSpan);
    return item;
  }

  function renderStackFull(snapshot) {
    stackListEl.innerHTML = '';
    for (let i = snapshot.length - 1; i >= 0; i -= 1) {
      const isTop = i === snapshot.length - 1;
      stackListEl.appendChild(createStackItemElement(snapshot[i], i, isTop));
    }
  }

  function cleanupPoppingItems() {
    const stale = stackListEl.querySelectorAll('.stack-item-pop');
    for (let i = 0; i < stale.length; i += 1) {
      stale[i].remove();
    }
  }

  function animateStackPush(cell, snapshot) {
    cleanupPoppingItems();
    const prevTop = stackListEl.querySelector('.stack-item-top');
    if (prevTop) {
      prevTop.classList.remove('stack-item-top');
      const prevBadge = prevTop.querySelector('.stack-top-tag');
      if (prevBadge) {
        prevBadge.className = 'stack-index-tag';
        prevBadge.textContent = `#${snapshot.length - 2}`;
      }
    }

    const newTopEl = createStackItemElement(cell, snapshot.length - 1, true);
    newTopEl.classList.add('stack-item-push');
    stackListEl.prepend(newTopEl);
    stackListEl.scrollTop = 0;
  }

  function animateStackPop(snapshot) {
    cleanupPoppingItems();
    const currentTopEl = stackListEl.firstElementChild;
    if (currentTopEl) {
      currentTopEl.classList.remove('stack-item-top');
      currentTopEl.classList.add('stack-item-pop');
      setTimeout(() => {
        if (currentTopEl.parentNode === stackListEl) {
          currentTopEl.remove();
        }
      }, 210);
    }

    const nextTopEl = currentTopEl ? currentTopEl.nextElementSibling : stackListEl.firstElementChild;
    if (nextTopEl && snapshot.length > 0) {
      nextTopEl.classList.add('stack-item-top');
      const badge = nextTopEl.querySelector('.stack-index-tag');
      if (badge) {
        badge.className = 'stack-top-tag';
        badge.textContent = 'TOP';
      }
    }
  }

  function appendLogEntry(type, message) {
    opCount += 1;
    const li = document.createElement('li');
    li.className = `log-entry log-${type.toLowerCase()}`;
    li.textContent = `${opCount}. ${message}`;
    opLogListEl.appendChild(li);

    while (opLogListEl.children.length > MAX_LOG_ENTRIES) {
      opLogListEl.removeChild(opLogListEl.firstElementChild);
    }

    opLogListEl.scrollTop = opLogListEl.scrollHeight;
    logCountEl.textContent = `${opCount} op${opCount === 1 ? '' : 's'}`;
  }

  /* ================= CANVAS RENDERING ================= */

  function drawMazeBase(targetCtx, targetMaze, pathSet) {
    targetCtx.clearRect(0, 0, CANVAS_LOGICAL_SIZE, CANVAS_LOGICAL_SIZE);
    const drawableSize = CANVAS_LOGICAL_SIZE - CANVAS_PADDING * 2;
    const cellSize = drawableSize / targetMaze.size;
    const startCell = targetMaze.getStartCell();
    const exitCell = targetMaze.getExitCell();

    for (let row = 0; row < targetMaze.size; row += 1) {
      for (let col = 0; col < targetMaze.size; col += 1) {
        const cell = targetMaze.getCell(row, col);
        const x = CANVAS_PADDING + col * cellSize;
        const y = CANVAS_PADDING + row * cellSize;

        if (cell.isDeadEnd) {
          targetCtx.fillStyle = 'rgba(239, 68, 68, 0.45)';
        } else if (cell === startCell) {
          targetCtx.fillStyle = 'rgba(34, 197, 94, 0.30)';
        } else if (cell === exitCell) {
          targetCtx.fillStyle = 'rgba(245, 158, 11, 0.34)';
        } else if (pathSet && pathSet.has(cell)) {
          targetCtx.fillStyle = 'rgba(56, 189, 248, 0.14)';
        } else {
          targetCtx.fillStyle = '#141c2c';
        }
        targetCtx.fillRect(x, y, cellSize, cellSize);

        if (cell.isDeadEnd) {
          targetCtx.strokeStyle = 'rgba(248, 113, 113, 0.35)';
          targetCtx.lineWidth = 1;
          targetCtx.strokeRect(x + 2, y + 2, cellSize - 4, cellSize - 4);
        }
      }
    }

    return cellSize;
  }

  function drawMazeWallsAndLabels(targetCtx, targetMaze, cellSize) {
    const startCell = targetMaze.getStartCell();
    const exitCell = targetMaze.getExitCell();

    targetCtx.save();
    targetCtx.strokeStyle = '#64748b';
    targetCtx.lineWidth = Math.max(1.5, Math.min(3.2, 32 / targetMaze.size));
    targetCtx.lineCap = 'square';
    targetCtx.beginPath();

    for (let row = 0; row < targetMaze.size; row += 1) {
      for (let col = 0; col < targetMaze.size; col += 1) {
        const cell = targetMaze.getCell(row, col);
        const x = CANVAS_PADDING + col * cellSize;
        const y = CANVAS_PADDING + row * cellSize;

        if (cell.walls.top) {
          targetCtx.moveTo(x, y);
          targetCtx.lineTo(x + cellSize, y);
        }
        if (cell.walls.right) {
          targetCtx.moveTo(x + cellSize, y);
          targetCtx.lineTo(x + cellSize, y + cellSize);
        }
        if (cell.walls.bottom) {
          targetCtx.moveTo(x, y + cellSize);
          targetCtx.lineTo(x + cellSize, y + cellSize);
        }
        if (cell.walls.left) {
          targetCtx.moveTo(x, y);
          targetCtx.lineTo(x, y + cellSize);
        }
      }
    }
    targetCtx.stroke();
    targetCtx.restore();

    const labelSize = Math.max(10, Math.min(16, Math.floor(cellSize * 0.34)));
    targetCtx.font = `800 ${labelSize}px "Segoe UI", system-ui, sans-serif`;

    targetCtx.textBaseline = 'top';
    targetCtx.textAlign = 'left';
    targetCtx.fillStyle = '#4ade80';
    targetCtx.fillText(
      'A',
      CANVAS_PADDING + startCell.col * cellSize + 4,
      CANVAS_PADDING + startCell.row * cellSize + 3
    );

    targetCtx.textBaseline = 'bottom';
    targetCtx.textAlign = 'right';
    targetCtx.fillStyle = '#fbbf24';
    targetCtx.fillText(
      'B',
      CANVAS_PADDING + (exitCell.col + 1) * cellSize - 4,
      CANVAS_PADDING + (exitCell.row + 1) * cellSize - 3
    );
  }

  function drawMazeFrame() {
    if (!maze || !solver) return;
    const path = solver.getPath();
    const cellSize = drawMazeBase(ctx, maze, new Set(path));
    drawGlowingStackPath(path, cellSize);
    drawHintBeacon(cellSize);
    drawMazeWallsAndLabels(ctx, maze, cellSize);
    drawSpider(cellSize);
  }

  function drawHintBeacon(cellSize) {
    if (!hintState || !hintState.cell) return;
    const cell = hintState.cell;
    const pulse = 0.55 + 0.45 * Math.sin(performance.now() * 0.012);
    const x = CANVAS_PADDING + cell.col * cellSize;
    const y = CANVAS_PADDING + cell.row * cellSize;
    const isBacktrack = hintState.kind === 'BACKTRACK';
    const strokeRgb = isBacktrack ? '251, 191, 36' : '56, 189, 248';

    ctx.save();
    ctx.fillStyle = `rgba(${strokeRgb}, ${0.18 + pulse * 0.22})`;
    ctx.fillRect(x + 3, y + 3, cellSize - 6, cellSize - 6);
    ctx.strokeStyle = `rgba(${strokeRgb}, ${0.65 + pulse * 0.35})`;
    ctx.lineWidth = Math.max(2, cellSize * 0.08);
    ctx.strokeRect(x + 4, y + 4, cellSize - 8, cellSize - 8);
    ctx.restore();
  }

  function drawGlowingStackPath(path, cellSize) {
    if (!path || path.length === 0) return;

    const points = [];
    for (let i = 0; i < path.length; i += 1) {
      points.push({
        x: CANVAS_PADDING + (path[i].col + 0.5) * cellSize,
        y: CANVAS_PADDING + (path[i].row + 0.5) * cellSize,
      });
    }

    const spiderCenter = {
      x: CANVAS_PADDING + (spiderPos.col + 0.5) * cellSize,
      y: CANVAS_PADDING + (spiderPos.row + 0.5) * cellSize,
    };

    if (isMoving) {
      if (moveType === 'PUSH' && points.length > 0) {
        points[points.length - 1] = spiderCenter;
      } else if (moveType === 'POP') {
        points.push(spiderCenter);
      }
    }

    if (points.length < 2) return;

    const grad = ctx.createLinearGradient(
      points[0].x,
      points[0].y,
      points[points.length - 1].x,
      points[points.length - 1].y
    );
    grad.addColorStop(0, '#22c55e');
    grad.addColorStop(1, '#38bdf8');

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.shadowColor = '#38bdf8';
    ctx.shadowBlur = Math.max(8, cellSize * 0.35);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
    ctx.lineWidth = Math.max(4, cellSize * 0.28);
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i += 1) {
      ctx.lineTo(points[i].x, points[i].y);
    }
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.strokeStyle = grad;
    ctx.lineWidth = Math.max(2.2, cellSize * 0.13);
    ctx.stroke();
    ctx.restore();
  }

  function drawSpider(cellSize) {
    const cx = CANVAS_PADDING + (spiderPos.col + 0.5) * cellSize;
    const cy = CANVAS_PADDING + (spiderPos.row + 0.5) * cellSize;
    const r = Math.max(4.5, cellSize * 0.22);
    const wiggle = isMoving ? Math.sin(legPhase) * 0.28 : 0;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(spiderAngle);
    ctx.shadowColor = 'rgba(56, 189, 248, 0.55)';
    ctx.shadowBlur = 8;

    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = Math.max(1.2, r * 0.2);
    ctx.lineCap = 'round';

    const legAngles = [-1.15, -0.7, -0.25, 0.25];
    for (let i = 0; i < legAngles.length; i += 1) {
      const sign = i % 2 === 0 ? 1 : -1;
      const baseAngle = legAngles[i] + wiggle * sign;
      const kneeDist = r * 1.15;
      const footDist = r * 1.75;

      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(baseAngle - 1.1) * kneeDist, Math.sin(baseAngle - 1.1) * kneeDist);
      ctx.lineTo(Math.cos(baseAngle - 1.45) * footDist, Math.sin(baseAngle - 1.45) * footDist);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(-baseAngle + 1.1) * kneeDist, Math.sin(-baseAngle + 1.1) * kneeDist);
      ctx.lineTo(Math.cos(-baseAngle + 1.45) * footDist, Math.sin(-baseAngle + 1.45) * footDist);
      ctx.stroke();
    }

    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = Math.max(1.2, r * 0.16);
    ctx.beginPath();
    ctx.ellipse(-r * 0.35, 0, r * 0.68, r * 0.56, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(r * 0.42, 0, r * 0.44, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.shadowBlur = 0;
    ctx.fillStyle = '#4ade80';
    const eyeR = Math.max(1, r * 0.14);
    ctx.beginPath();
    ctx.arc(r * 0.64, -r * 0.16, eyeR, 0, Math.PI * 2);
    ctx.arc(r * 0.64, r * 0.16, eyeR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  /* ================= VICTORY / NO-SOLUTION & CONFETTI ================= */

  function handleVictory(finalPath) {
    if (outcomeShown) return;
    outcomeShown = true;

    const exit = maze.getExitCell();
    appendLogEntry('DONE', `DONE ${formatCoord(exit)}: Spider is FREE!`);
    showToast('Spider is FREE!', 'success');

    // Save run to Game History
    addGameHistoryRecord({
      mazeName: currentMazeName,
      size: `${maze.size}x${maze.size}`,
      mode: gameMode === 'manual' ? 'Manual' : 'Auto',
      stackType: settings.stackType === 'linked' ? 'LinkedStack' : 'ArrayStack',
      totalMoves: solver.totalMoves,
      deadEndsPopped: solver.deadEndsPopped,
      pathLength: finalPath.length,
    });

    victoryCard.classList.remove('no-solution');
    victoryBadge.className = 'victory-badge';
    victoryBadge.textContent = 'ESCAPE COMPLETE';
    victoryTitle.className = 'victory-title';
    victoryTitle.textContent = 'Spider is FREE!';
    victorySub.textContent = 'The spider navigated the maze from A to B using the stack.';

    victoryMoves.textContent = String(solver.totalMoves);
    victoryDeadEnds.textContent = String(solver.deadEndsPopped);
    victoryPathLen.textContent = `${finalPath.length} cells`;
    victoryPathBox.classList.remove('hidden');
    victoryPathList.textContent = finalPath.map(formatCoord).join(' \u2192 ');

    victoryOverlay.classList.remove('hidden');
    updateControlStates();
    startConfetti();
  }

  function handleNoSolution() {
    if (outcomeShown) return;
    outcomeShown = true;

    appendLogEntry('ERROR', 'Stack empty - nothing to pop. No path exists from A to B.');
    showToast('No path exists from A to B', 'error');

    victoryCard.classList.add('no-solution');
    victoryBadge.className = 'victory-badge badge-error';
    victoryBadge.textContent = 'PATH BLOCKED';
    victoryTitle.className = 'victory-title title-error';
    victoryTitle.textContent = 'No Path Exists!';
    victorySub.textContent = 'All reachable cells from A were dead ends. Exit B cannot be reached.';

    victoryMoves.textContent = String(solver.totalMoves);
    victoryDeadEnds.textContent = String(solver.deadEndsPopped);
    victoryPathLen.textContent = '0 cells';
    victoryPathBox.classList.add('hidden');

    victoryOverlay.classList.remove('hidden');
    updateControlStates();
  }

  function hideOutcomeOverlay() {
    victoryOverlay.classList.add('hidden');
  }

  function startConfetti() {
    stopConfetti();
    confettiCanvas.classList.remove('hidden');

    const colors = ['#38bdf8', '#22c55e', '#fbbf24', '#f472b6', '#a78bfa', '#f87171'];
    confettiParticles = [];
    for (let i = 0; i < 95; i += 1) {
      confettiParticles.push({
        x: Math.random() * CANVAS_LOGICAL_SIZE,
        y: -20 - Math.random() * 240,
        vx: (Math.random() - 0.5) * 3.2,
        vy: 1.8 + Math.random() * 3.4,
        w: 6 + Math.random() * 6,
        h: 4 + Math.random() * 5,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.18,
        color: colors[i % colors.length],
      });
    }

    function tickConfetti() {
      confettiCtx.clearRect(0, 0, CANVAS_LOGICAL_SIZE, CANVAS_LOGICAL_SIZE);
      let alive = 0;
      for (let i = 0; i < confettiParticles.length; i += 1) {
        const p = confettiParticles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.035;
        p.vx *= 0.992;
        p.rot += p.vRot;
        if (p.y > CANVAS_LOGICAL_SIZE + 20) continue;
        alive += 1;

        confettiCtx.save();
        confettiCtx.translate(p.x, p.y);
        confettiCtx.rotate(p.rot);
        confettiCtx.fillStyle = p.color;
        confettiCtx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        confettiCtx.restore();
      }
      if (alive > 0) {
        confettiFrameId = requestAnimationFrame(tickConfetti);
      } else {
        stopConfetti();
      }
    }
    confettiFrameId = requestAnimationFrame(tickConfetti);
  }

  function stopConfetti() {
    if (confettiFrameId !== null) {
      cancelAnimationFrame(confettiFrameId);
      confettiFrameId = null;
    }
    confettiParticles = [];
    confettiCtx.clearRect(0, 0, CANVAS_LOGICAL_SIZE, CANVAS_LOGICAL_SIZE);
    confettiCanvas.classList.add('hidden');
  }

  /* ================= SAVED MAZES VIEW ================= */

  function renderSavedMazesView() {
    const list = getSavedMazes();
    savedMazesContainer.innerHTML = '';

    if (list.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'empty-state-card';
      empty.innerHTML =
        '<p>No saved mazes yet. Create one in the <strong>Maze Editor</strong> or save any maze while playing!</p>';
      savedMazesContainer.appendChild(empty);
      return;
    }

    for (let i = 0; i < list.length; i += 1) {
      const item = list[i];
      const card = document.createElement('div');
      card.className = 'saved-card';

      const top = document.createElement('div');
      top.className = 'saved-card-top';

      if (renamingMazeId === item.id) {
        const renameRow = document.createElement('div');
        renameRow.className = 'rename-row';
        const input = document.createElement('input');
        input.type = 'text';
        input.className = 'text-input';
        input.value = item.name;
        input.maxLength = 32;

        const saveRenameBtn = document.createElement('button');
        saveRenameBtn.type = 'button';
        saveRenameBtn.className = 'btn btn-play btn-sm';
        saveRenameBtn.textContent = 'Save';
        saveRenameBtn.addEventListener('click', () => {
          if (renameSavedMaze(item.id, input.value)) {
            renamingMazeId = null;
            renderSavedMazesView();
          }
        });

        const cancelRenameBtn = document.createElement('button');
        cancelRenameBtn.type = 'button';
        cancelRenameBtn.className = 'btn btn-ghost btn-sm';
        cancelRenameBtn.textContent = 'Cancel';
        cancelRenameBtn.addEventListener('click', () => {
          renamingMazeId = null;
          renderSavedMazesView();
        });

        renameRow.appendChild(input);
        renameRow.appendChild(saveRenameBtn);
        renameRow.appendChild(cancelRenameBtn);
        card.appendChild(renameRow);
      } else {
        const title = document.createElement('h3');
        title.className = 'saved-name';
        title.textContent = item.name;

        const badge = document.createElement('span');
        badge.className = item.hasPath ? 'status-pill status-pass' : 'status-pill status-fail';
        badge.textContent = item.hasPath ? 'Valid Path' : 'No Path';

        top.appendChild(title);
        top.appendChild(badge);
        card.appendChild(top);
      }

      const meta = document.createElement('div');
      meta.className = 'saved-meta';
      meta.textContent = `${item.size} \u00d7 ${item.size} \u2022 Updated ${formatShortDate(item.updatedAt || item.createdAt)}`;
      card.appendChild(meta);

      const actions = document.createElement('div');
      actions.className = 'saved-actions';

      const playSavedBtn = document.createElement('button');
      playSavedBtn.type = 'button';
      playSavedBtn.className = 'btn btn-play btn-sm';
      playSavedBtn.textContent = 'Play';
      playSavedBtn.addEventListener('click', () => {
        const loaded = Maze.fromJSON(item.data);
        loadMazeIntoPlay(loaded, item.name);
        showView('play', 'new-game');
      });

      const editSavedBtn = document.createElement('button');
      editSavedBtn.type = 'button';
      editSavedBtn.className = 'btn btn-step btn-sm';
      editSavedBtn.textContent = 'Edit';
      editSavedBtn.addEventListener('click', () => {
        editorMaze = Maze.fromJSON(item.data);
        editingMazeId = item.id;
        editorMazeNameInput.value = item.name;
        editorSizeInput.value = String(editorMaze.size);
        editorSizeLabel.textContent = `${editorMaze.size} \u00d7 ${editorMaze.size}`;
        showView('editor', 'editor');
      });

      const renameBtn = document.createElement('button');
      renameBtn.type = 'button';
      renameBtn.className = 'btn btn-secondary btn-sm';
      renameBtn.textContent = 'Rename';
      renameBtn.addEventListener('click', () => {
        renamingMazeId = item.id;
        renderSavedMazesView();
      });

      const deleteBtn = document.createElement('button');
      deleteBtn.type = 'button';
      deleteBtn.className = 'btn btn-danger btn-sm';
      deleteBtn.textContent = 'Delete';
      deleteBtn.addEventListener('click', () => deleteSavedMaze(item.id));

      actions.appendChild(playSavedBtn);
      actions.appendChild(editSavedBtn);
      actions.appendChild(renameBtn);
      actions.appendChild(deleteBtn);
      card.appendChild(actions);

      savedMazesContainer.appendChild(card);
    }
  }

  /* ================= MAZE EDITOR ================= */

  function renderEditorCanvas() {
    const cellSize = drawMazeBase(editorCtx, editorMaze, null);
    drawMazeWallsAndLabels(editorCtx, editorMaze, cellSize);
  }

  function updateEditorValidationBadge() {
    const ok = editorMaze.hasPath();
    editorPathBadge.textContent = ok ? 'Path A \u2192 B Valid' : 'No path exists from A to B';
    editorPathBadge.className = ok ? 'path-badge path-valid' : 'path-badge path-invalid';
    return ok;
  }

  function handleEditorCanvasClick(e) {
    const rect = editorCanvas.getBoundingClientRect();
    const scaleX = CANVAS_LOGICAL_SIZE / rect.width;
    const scaleY = CANVAS_LOGICAL_SIZE / rect.height;
    const x = (e.clientX - rect.left) * scaleX;
    const y = (e.clientY - rect.top) * scaleY;

    const drawableSize = CANVAS_LOGICAL_SIZE - CANVAS_PADDING * 2;
    const cellSize = drawableSize / editorMaze.size;

    const colFloat = (x - CANVAS_PADDING) / cellSize;
    const rowFloat = (y - CANVAS_PADDING) / cellSize;
    const row = Math.floor(rowFloat);
    const col = Math.floor(colFloat);

    if (row < 0 || row >= editorMaze.size || col < 0 || col >= editorMaze.size) {
      return;
    }

    if (editorTool === 'start') {
      if (!editorMaze.setStartCell(row, col)) {
        showToast('Start A and Exit B cannot occupy the same cell.', 'warning');
        return;
      }
    } else if (editorTool === 'exit') {
      if (!editorMaze.setExitCell(row, col)) {
        showToast('Exit B and Start A cannot occupy the same cell.', 'warning');
        return;
      }
    } else {
      // Toggle closest wall edge inside cell
      const fx = colFloat - col;
      const fy = rowFloat - row;
      const distances = [
        { dir: 'top', dist: fy },
        { dir: 'bottom', dist: 1 - fy },
        { dir: 'left', dist: fx },
        { dir: 'right', dist: 1 - fx },
      ];
      distances.sort((a, b) => a.dist - b.dist);
      const nearest = distances[0].dir;
      if (!editorMaze.toggleWall(row, col, nearest)) {
        showToast('Outer perimeter walls remain sealed.', 'info');
        return;
      }
    }

    renderEditorCanvas();
    if (!updateEditorValidationBadge()) {
      showToast('No path exists from A to B', 'warning');
    }
  }

  /* ================= RECORDS / HISTORY VIEW ================= */

  function renderRecordsView() {
    const history = getGameHistory();
    historyTableBody.innerHTML = '';

    const totalRuns = history.length;
    const bestMoves =
      totalRuns > 0 ? Math.min(...history.map((r) => Number(r.totalMoves) || 0)) : 0;
    const totalDeadEnds = history.reduce((acc, r) => acc + (Number(r.deadEndsPopped) || 0), 0);

    recordsSummaryEl.innerHTML = `
      <div class="summary-card"><span>Completed Runs</span><strong>${totalRuns}</strong></div>
      <div class="summary-card"><span>Best Move Count</span><strong>${totalRuns ? bestMoves : '-'}</strong></div>
      <div class="summary-card"><span>Total Dead Ends Popped</span><strong>${totalDeadEnds}</strong></div>
    `;

    if (totalRuns === 0) {
      historyEmptyMsg.classList.remove('hidden');
      return;
    }
    historyEmptyMsg.classList.add('hidden');

    for (let i = 0; i < history.length; i += 1) {
      const rec = history[i];
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td><strong>${escapeHtml(rec.mazeName)}</strong></td>
        <td>${escapeHtml(rec.size)}</td>
        <td>${escapeHtml(rec.mode || 'Auto')}</td>
        <td>${escapeHtml(rec.stackType)}</td>
        <td>${Number(rec.totalMoves)}</td>
        <td>${Number(rec.deadEndsPopped)}</td>
        <td>${Number(rec.pathLength)}</td>
        <td>${escapeHtml(formatShortDate(rec.date))}</td>
        <td></td>
      `;
      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn btn-danger btn-sm';
      delBtn.textContent = 'Delete';
      delBtn.addEventListener('click', () => deleteHistoryRecord(rec.id));
      tr.lastElementChild.appendChild(delBtn);
      historyTableBody.appendChild(tr);
    }
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /* ================= AUTOMATED TEST CASES ================= */

  function solveMazeToCompletion(testMaze, stackInstance) {
    const testSolver = new SpiderSolver(testMaze, stackInstance);
    let event;
    let guard = 0;
    const maxSteps = testMaze.size * testMaze.size * 4 + 10;
    do {
      event = testSolver.step();
      guard += 1;
      if (guard > maxSteps) {
        throw new Error('Solver exceeded maximum step guard.');
      }
    } while (event.type !== 'DONE' && event.type !== 'NO_SOLUTION');

    return { solver: testSolver, event };
  }

  function verifyPathContinuity(testMaze, path) {
    if (!path || path.length === 0) return false;
    if (path[0] !== testMaze.getStartCell()) return false;
    if (path[path.length - 1] !== testMaze.getExitCell()) return false;
    for (let i = 0; i < path.length - 1; i += 1) {
      const a = path[i];
      const b = path[i + 1];
      const dr = b.row - a.row;
      const dc = b.col - a.col;
      if (Math.abs(dr) + Math.abs(dc) !== 1) return false;
      if (dr === -1 && a.walls.top) return false;
      if (dr === 1 && a.walls.bottom) return false;
      if (dc === -1 && a.walls.left) return false;
      if (dc === 1 && a.walls.right) return false;
    }
    return true;
  }

  function buildManyDeadEndsMaze() {
    const m = new Maze(7, false);
    // Start with all walls closed, then carve a main spine plus 4 dead-end branches
    m._createEmptyGrid();
    // Carve multiple dead ends before reaching (6,6)
    // Branch 1 from (0,0) -> (0,1) -> (0,2) [dead end]
    m.setWall(0, 0, 'right', false);
    m.setWall(0, 1, 'right', false);
    // Branch 2 from (0,0) -> (1,0) -> (1,1) -> (1,2) [dead end]
    m.setWall(0, 0, 'bottom', false);
    m.setWall(1, 0, 'right', false);
    m.setWall(1, 1, 'right', false);
    // Branch 3 from (1,0) -> (2,0) -> (3,0) -> (3,1) [dead end]
    m.setWall(1, 0, 'bottom', false);
    m.setWall(2, 0, 'bottom', false);
    m.setWall(3, 0, 'right', false);
    // Branch 4 from (3,0) -> (4,0) -> (4,1) -> (4,2) -> (3,2) [dead end]
    m.setWall(3, 0, 'bottom', false);
    m.setWall(4, 0, 'right', false);
    m.setWall(4, 1, 'right', false);
    m.setWall(4, 2, 'top', false);
    // Solution corridor from (4,0) -> (5,0) -> (6,0) -> (6,1)..(6,6)
    m.setWall(4, 0, 'bottom', false);
    m.setWall(5, 0, 'bottom', false);
    for (let c = 0; c < 6; c += 1) {
      m.setWall(6, c, 'right', false);
    }
    return m;
  }

  function runAllTests() {
    const results = [];

    // 1. 5x5 Maze
    {
      const m = new Maze(5, true);
      const { solver: s, event } = solveMazeToCompletion(m, new ArrayStack(25));
      const ok = event.type === 'DONE' && verifyPathContinuity(m, event.stackSnapshot);
      results.push({
        name: '1. Random 5\u00d75 Perfect Maze',
        size: '5\u00d75',
        stackType: 'ArrayStack',
        moves: s.totalMoves,
        deadEnds: s.deadEndsPopped,
        pathLen: event.stackSnapshot.length,
        pass: ok,
        details: ok ? 'Valid continuous path A \u2192 B' : 'Invalid path',
      });
    }

    // 2. 10x10 Maze
    {
      const m = new Maze(10, true);
      const { solver: s, event } = solveMazeToCompletion(m, new ArrayStack(100));
      const ok = event.type === 'DONE' && verifyPathContinuity(m, event.stackSnapshot);
      results.push({
        name: '2. Random 10\u00d710 Perfect Maze',
        size: '10\u00d710',
        stackType: 'ArrayStack',
        moves: s.totalMoves,
        deadEnds: s.deadEndsPopped,
        pathLen: event.stackSnapshot.length,
        pass: ok,
        details: ok ? 'Valid continuous path A \u2192 B' : 'Invalid path',
      });
    }

    // 3. 20x20 Maze
    {
      const m = new Maze(20, true);
      const { solver: s, event } = solveMazeToCompletion(m, new ArrayStack(400));
      const ok = event.type === 'DONE' && verifyPathContinuity(m, event.stackSnapshot);
      results.push({
        name: '3. Random 20\u00d720 Perfect Maze',
        size: '20\u00d720',
        stackType: 'ArrayStack',
        moves: s.totalMoves,
        deadEnds: s.deadEndsPopped,
        pathLen: event.stackSnapshot.length,
        pass: ok,
        details: ok ? 'Valid continuous path A \u2192 B' : 'Invalid path',
      });
    }

    // 4. Direct-Exit Maze
    {
      const m = new Maze(5, false); // open interior
      m.setStartCell(0, 0);
      m.setExitCell(0, 1);
      // Close bottom of (0,0) so (0,1) is immediate first neighbour
      m.setWall(0, 0, 'bottom', true);
      const { solver: s, event } = solveMazeToCompletion(m, new LinkedStack());
      const ok =
        event.type === 'DONE' &&
        event.stackSnapshot.length === 2 &&
        s.totalMoves === 1 &&
        s.deadEndsPopped === 0;
      results.push({
        name: '4. Directly Reachable Exit',
        size: '5\u00d75',
        stackType: 'LinkedStack',
        moves: s.totalMoves,
        deadEnds: s.deadEndsPopped,
        pathLen: event.stackSnapshot.length,
        pass: ok,
        details: ok ? 'Reached adjacent exit B in 1 move' : 'Unexpected move count',
      });
    }

    // 5. Custom Maze with Many Dead Ends
    {
      const m = buildManyDeadEndsMaze();
      const { solver: s, event } = solveMazeToCompletion(m, new ArrayStack(49));
      const ok =
        event.type === 'DONE' &&
        s.deadEndsPopped >= 4 &&
        verifyPathContinuity(m, event.stackSnapshot);
      results.push({
        name: '5. Custom Many-Dead-Ends Maze',
        size: '7\u00d77',
        stackType: 'ArrayStack',
        moves: s.totalMoves,
        deadEnds: s.deadEndsPopped,
        pathLen: event.stackSnapshot.length,
        pass: ok,
        details: ok ? `Backtracked out of ${s.deadEndsPopped} dead-end cells` : 'Backtracking check failed',
      });
    }

    // 6. Unsolvable Maze (No Solution)
    {
      const m = new Maze(5, false);
      // Seal cell A completely from its neighbours
      m.setWall(0, 0, 'right', true);
      m.setWall(0, 0, 'bottom', true);
      const { solver: s, event } = solveMazeToCompletion(m, new LinkedStack());
      const ok =
        event.type === 'NO_SOLUTION' &&
        s.hasNoSolution === true &&
        m.hasPath() === false;
      results.push({
        name: '6. Unsolvable Maze (Blocked Exit)',
        size: '5\u00d75',
        stackType: 'LinkedStack',
        moves: s.totalMoves,
        deadEnds: s.deadEndsPopped,
        pathLen: 0,
        pass: ok,
        details: ok ? 'Correctly reported: No path exists from A to B' : 'Failed to detect unsolvable maze',
      });
    }

    // 7. ArrayStack vs LinkedStack Equivalence + Overflow/Empty Guards
    {
      const m = new Maze(10, true);
      const runA = solveMazeToCompletion(m, new ArrayStack(100));
      const pathA = runA.event.stackSnapshot.map(formatCoord);

      const runL = solveMazeToCompletion(m, new LinkedStack());
      const pathL = runL.event.stackSnapshot.map(formatCoord);

      let overflowCaught = false;
      const tiny = new ArrayStack(1);
      tiny.push({ row: 0, col: 0 });
      try {
        tiny.push({ row: 0, col: 1 });
      } catch {
        overflowCaught = true;
      }
      const emptyPopIsNull = new LinkedStack().pop() === null;

      const samePath =
        pathA.length === pathL.length &&
        pathA.every((coord, idx) => coord === pathL[idx]) &&
        runA.solver.totalMoves === runL.solver.totalMoves &&
        runA.solver.deadEndsPopped === runL.solver.deadEndsPopped;

      const ok = samePath && overflowCaught && emptyPopIsNull;
      results.push({
        name: '7. ArrayStack vs LinkedStack + Guards',
        size: '10\u00d710',
        stackType: 'Both',
        moves: runA.solver.totalMoves,
        deadEnds: runA.solver.deadEndsPopped,
        pathLen: pathA.length,
        pass: ok,
        details: ok
          ? 'Identical paths, moves, overflow & empty-pop guards passed'
          : 'Mismatch between ArrayStack and LinkedStack',
      });
    }

    renderTestResults(results);
  }

  function renderTestResults(results) {
    testsTableBody.innerHTML = '';
    let passedCount = 0;

    for (let i = 0; i < results.length; i += 1) {
      const r = results[i];
      if (r.pass) passedCount += 1;

      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td><strong>${escapeHtml(r.name)}</strong></td>
        <td>${escapeHtml(r.size)}</td>
        <td>${escapeHtml(r.stackType)}</td>
        <td>${r.moves}</td>
        <td>${r.deadEnds}</td>
        <td>${r.pathLen}</td>
        <td><span class="status-pill ${r.pass ? 'status-pass' : 'status-fail'}">${r.pass ? 'PASS' : 'FAIL'}</span></td>
        <td>${escapeHtml(r.details)}</td>
      `;
      testsTableBody.appendChild(tr);
    }

    const allPass = passedCount === results.length;
    testsSummaryBanner.className = `tests-banner ${allPass ? 'all-pass' : 'has-fail'}`;
    testsSummaryBanner.textContent = `${passedCount} / ${results.length} Automated Tests Passed`;
  }

  /* ================= EVENT BINDINGS ================= */

  for (let i = 0; i < allMenuActionBtns.length; i += 1) {
    allMenuActionBtns[i].addEventListener('click', (e) => {
      const action = e.currentTarget.dataset.menuAction;
      handleMenuAction(action);
    });
  }

  reenterAppBtn.addEventListener('click', () => {
    exitScreenCard.classList.add('hidden');
    homeMenuCard.classList.remove('hidden');
  });

  // Mode Selector Sync (Home + Sidebar)
  for (let i = 0; i < gameModeRadios.length; i += 1) {
    gameModeRadios[i].addEventListener('change', (e) => {
      if (e.target.checked) {
        const chosen = e.target.value;
        const inPlayView = !appShell.classList.contains('hidden') && !views.play.classList.contains('hidden');
        setGameMode(chosen, { autoStart: inPlayView && chosen === 'auto' });
      }
    });
  }

  // Play View Buttons & Manual Controls
  undoBtn.addEventListener('click', handleManualBacktrack);
  hintBtn.addEventListener('click', showHint);
  solveForMeBtn.addEventListener('click', solveForMeFromCurrentState);
  mazeCanvas.addEventListener('click', handleMazeCanvasTap);

  document.addEventListener('keydown', (e) => {
    if (
      appShell.classList.contains('hidden') ||
      views.play.classList.contains('hidden') ||
      gameMode !== 'manual' ||
      outcomeShown
    ) {
      return;
    }

    const tag = e.target && e.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
      return;
    }

    switch (e.key) {
      case 'ArrowUp':
      case 'w':
      case 'W':
        e.preventDefault();
        handleManualMove('top');
        break;
      case 'ArrowRight':
      case 'd':
      case 'D':
        e.preventDefault();
        handleManualMove('right');
        break;
      case 'ArrowDown':
      case 's':
      case 'S':
        e.preventDefault();
        handleManualMove('bottom');
        break;
      case 'ArrowLeft':
      case 'a':
      case 'A':
        e.preventDefault();
        handleManualMove('left');
        break;
      case 'Backspace':
        e.preventDefault();
        handleManualBacktrack();
        break;
      default:
        break;
    }
  });

  playBtn.addEventListener('click', startPlayback);
  pauseBtn.addEventListener('click', stopPlayback);
  stepBtn.addEventListener('click', executeSingleStep);
  resetBtn.addEventListener('click', resetToFreshMaze);
  newRandomMazeBtn.addEventListener('click', () => startNewRandomGame({ autoStartIfAuto: true }));

  quickSaveMazeBtn.addEventListener('click', () => {
    const saved = saveMazeRecord(quickSaveNameInput.value, maze);
    if (saved) {
      currentMazeName = saved.name;
      playMazeTitle.textContent = saved.name;
      quickSaveNameInput.value = '';
    }
  });

  victoryNewMazeBtn.addEventListener('click', () => startNewRandomGame({ autoStartIfAuto: true }));
  victoryReplayBtn.addEventListener('click', resetSameMaze);
  victoryCloseBtn.addEventListener('click', () => {
    hideOutcomeOverlay();
    stopConfetti();
  });

  speedSlider.addEventListener('input', () => {
    applySpeedValue(speedSlider.value);
    saveSettings();
  });

  settingsSpeedSlider.addEventListener('input', () => {
    applySpeedValue(settingsSpeedSlider.value);
    saveSettings();
  });

  // Saved View Button
  savedGoEditorBtn.addEventListener('click', () => showView('editor', 'editor'));

  // Editor Events
  editorCanvas.addEventListener('click', handleEditorCanvasClick);

  for (let i = 0; i < editorToolBtns.length; i += 1) {
    editorToolBtns[i].addEventListener('click', (e) => {
      editorTool = e.currentTarget.dataset.editorTool;
      for (let j = 0; j < editorToolBtns.length; j += 1) {
        editorToolBtns[j].classList.toggle('active', editorToolBtns[j] === e.currentTarget);
      }
    });
  }

  editorSizeInput.addEventListener('input', () => {
    const nextSize = Number(editorSizeInput.value);
    editorSizeLabel.textContent = `${nextSize} \u00d7 ${nextSize}`;
    editorMaze = new Maze(nextSize, true);
    editingMazeId = null;
    renderEditorCanvas();
    updateEditorValidationBadge();
  });

  editorOpenGridBtn.addEventListener('click', () => {
    editorMaze.createBlankOpenGrid();
    renderEditorCanvas();
    updateEditorValidationBadge();
    showToast('Cleared interior walls (blank open canvas)', 'info');
  });

  editorRandomBtn.addEventListener('click', () => {
    editorMaze.generate();
    renderEditorCanvas();
    updateEditorValidationBadge();
  });

  editorResetBtn.addEventListener('click', () => {
    editingMazeId = null;
    editorMazeNameInput.value = '';
    editorMaze = new Maze(Number(editorSizeInput.value), true);
    renderEditorCanvas();
    updateEditorValidationBadge();
    showToast('Editor maze reset', 'info');
  });

  editorSaveBtn.addEventListener('click', () => {
    const saved = saveMazeRecord(editorMazeNameInput.value, editorMaze, editingMazeId);
    if (saved) {
      editingMazeId = saved.id;
    }
  });

  editorPlayBtn.addEventListener('click', () => {
    const label = editorMazeNameInput.value.trim() || `Custom Maze (${editorMaze.size} \u00d7 ${editorMaze.size})`;
    loadMazeIntoPlay(editorMaze.clone(), label);
    showView('play', 'new-game');
  });

  // Records View Events
  clearHistoryBtn.addEventListener('click', clearAllHistory);

  // Settings View Events
  for (let i = 0; i < stackRadios.length; i += 1) {
    stackRadios[i].addEventListener('change', (e) => {
      if (e.target.checked) {
        switchPlayStackImplementation(e.target.value);
      }
    });
  }

  gridSizeInput.addEventListener('input', () => {
    settings.gridSize = Number(gridSizeInput.value);
    saveSettings();
    syncSettingsUI();
  });

  testOverflowBtn.addEventListener('click', () => {
    const tinyStack = new ArrayStack(1);
    tinyStack.push({ row: 0, col: 0 });
    try {
      tinyStack.push({ row: 0, col: 1 });
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  testEmptyPopBtn.addEventListener('click', () => {
    const emptyStack =
      settings.stackType === 'linked' ? new LinkedStack() : new ArrayStack(5);
    const popped = emptyStack.pop();
    if (popped === null) {
      showToast('Stack empty - nothing to pop', 'warning');
    }
  });

  // Test Cases Button
  runTestsBtn.addEventListener('click', () => {
    runAllTests();
    showToast('Automated test suite completed', 'success');
  });

  /* ================= BOOT ================= */
  setupCanvases();
  syncSettingsUI();
  startNewRandomGame();
})();
