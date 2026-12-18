(() => {
  "use strict";

  const GAME_CONFIG = Object.freeze({
    initialLevel: 1,
    levelCount: 2,
    initialScore: 0,
    timeLimitSeconds: 60,
    maxDeltaTimeSeconds: 0.1,
    scanCycleSeconds: 8,
    player: Object.freeze({
      radius: 12,
      spawnOffsetY: 72,
      maxSpeed: 250,
      acceleration: 900,
      deceleration: 1100
    }),
    hazard: Object.freeze({
      collisionRadius: 26,
      visualRadius: 32,
      pulseAmplitude: 0.1,
      pulseSpeed: 2.4,
      rotationSpeed: 0.8
    }),
    orbs: Object.freeze({
      orbRadius: 8,
      edgePadding: 12,
      respawnDelaySeconds: 0.8
    })
  });

  const GAME_STATES = Object.freeze({
    MENU: "menu",
    PLAYING: "playing",
    PAUSED: "paused",
    WON: "won",
    LOST: "lost"
  });

  const ALLOWED_TRANSITIONS = Object.freeze({
    [GAME_STATES.MENU]: Object.freeze([GAME_STATES.PLAYING]),
    [GAME_STATES.PLAYING]: Object.freeze([
      GAME_STATES.PAUSED,
      GAME_STATES.WON,
      GAME_STATES.LOST
    ]),
    [GAME_STATES.PAUSED]: Object.freeze([GAME_STATES.PLAYING]),
    [GAME_STATES.WON]: Object.freeze([GAME_STATES.MENU]),
    [GAME_STATES.LOST]: Object.freeze([GAME_STATES.MENU])
  });

  const gameState = {
    status: GAME_STATES.MENU,
    currentLevel: GAME_CONFIG.initialLevel,
    score: GAME_CONFIG.initialScore,
    timer: GAME_CONFIG.timeLimitSeconds,
    targetGroups: Object.freeze([])
  };
  const stateListeners = new Set();
  let player = null;
  let centralHazard = null;
  let orbitingOrbs = null;
  let levelLayout = null;
  let tutorialTracker = null;

  function getState() {
    return Object.freeze({ ...gameState });
  }

  function notifyStateChange() {
    const snapshot = getState();
    stateListeners.forEach((listener) => listener(snapshot));
  }

  function transitionTo(nextStatus) {
    if (!Object.values(GAME_STATES).includes(nextStatus)) {
      throw new RangeError(`Unknown game state: ${nextStatus}`);
    }

    if (!ALLOWED_TRANSITIONS[gameState.status].includes(nextStatus)) {
      throw new Error(`Cannot transition from "${gameState.status}" to "${nextStatus}".`);
    }

    gameState.status = nextStatus;
    notifyStateChange();
    return getState();
  }

  function startGame() {
    if (gameState.status !== GAME_STATES.MENU) {
      throw new Error("A game can only start from the menu.");
    }

    return transitionTo(GAME_STATES.PLAYING);
  }

  function resumeGame() {
    if (gameState.status !== GAME_STATES.PAUSED) {
      throw new Error("A game can only resume while paused.");
    }

    return transitionTo(GAME_STATES.PLAYING);
  }

  function resetGame() {
    gameState.status = GAME_STATES.MENU;
    gameState.currentLevel = GAME_CONFIG.initialLevel;
    gameState.score = GAME_CONFIG.initialScore;
    gameState.timer = GAME_CONFIG.timeLimitSeconds;
    keyboardInput.clear();
    if (levelLayout) {
      levelLayout = window.orbCollectorLevels.createLayout(
        gameState.currentLevel,
        canvas.clientWidth,
        canvas.clientHeight
      );
    }
    if (player) {
      player.resize(levelLayout);
      player.reset();
    }
    if (centralHazard) {
      centralHazard.resize(levelLayout.hazard);
      centralHazard.reset();
    }
    if (orbitingOrbs) {
      orbitingOrbs.resize(levelLayout);
      orbitingOrbs.setLevelLayout(levelLayout);
      orbitingOrbs.reset();
      gameState.targetGroups = orbitingOrbs.getState().groups;
    }
    notifyStateChange();
    return getState();
  }

  function setLevel(level) {
    if (!Number.isInteger(level) || level < 1 || level > GAME_CONFIG.levelCount) {
      throw new RangeError(`Level must be an integer from 1 to ${GAME_CONFIG.levelCount}.`);
    }

    if (gameState.currentLevel !== level) {
      gameState.currentLevel = level;
      if (levelLayout) {
        levelLayout = window.orbCollectorLevels.createLayout(
          level,
          canvas.clientWidth,
          canvas.clientHeight
        );
        if (player) {
          player.resize(levelLayout);
          player.reset();
        }
        if (centralHazard) {
          centralHazard.resize(levelLayout.hazard);
        }
        if (orbitingOrbs) {
          orbitingOrbs.resize(levelLayout);
          orbitingOrbs.setLevelLayout(levelLayout);
          gameState.targetGroups = orbitingOrbs.getState().groups;
        }
      }
      notifyStateChange();
    }

    return getState();
  }

  function addScore(points) {
    if (!Number.isFinite(points) || points < 0) {
      throw new RangeError("Score points must be a non-negative finite number.");
    }

    gameState.score += points;
    if (orbitingOrbs) {
      gameState.targetGroups = orbitingOrbs.getState().groups;
    }
    notifyStateChange();
    return getState();
  }

  function subscribe(listener) {
    if (typeof listener !== "function") {
      throw new TypeError("State listener must be a function.");
    }

    stateListeners.add(listener);
    return () => stateListeners.delete(listener);
  }

  function createKeyboardInput() {
    const directionsByCode = Object.freeze({
      KeyW: "up",
      ArrowUp: "up",
      KeyS: "down",
      ArrowDown: "down",
      KeyA: "left",
      ArrowLeft: "left",
      KeyD: "right",
      ArrowRight: "right"
    });
    const validDirections = new Set(["up", "down", "left", "right"]);
    const pressedCodes = new Set();

    function isEditableTarget(target) {
      return target instanceof HTMLElement
        && (target.isContentEditable
          || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));
    }

    function handleKeyDown(event) {
      if (!directionsByCode[event.code] || isEditableTarget(event.target)) {
        return;
      }

      if (event.cancelable) {
        event.preventDefault();
      }
      pressedCodes.add(event.code);
    }

    function handleKeyUp(event) {
      if (!directionsByCode[event.code]) {
        return;
      }

      if (event.cancelable && !isEditableTarget(event.target)) {
        event.preventDefault();
      }
      pressedCodes.delete(event.code);
    }

    function clearPressedKeys() {
      pressedCodes.clear();
    }

    function isPressed(direction) {
      if (!validDirections.has(direction)) {
        throw new RangeError(`Unknown movement direction: ${direction}`);
      }

      return Array.from(pressedCodes)
        .some((code) => directionsByCode[code] === direction);
    }

    function getMovement() {
      const horizontal = Number(isPressed("right")) - Number(isPressed("left"));
      const vertical = Number(isPressed("down")) - Number(isPressed("up"));
      const magnitude = Math.hypot(horizontal, vertical) || 1;

      return Object.freeze({
        x: horizontal / magnitude,
        y: vertical / magnitude
      });
    }

    function handleVisibilityChange() {
      if (document.hidden) {
        clearPressedKeys();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    document.addEventListener("keyup", handleKeyUp);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("blur", clearPressedKeys);

    return Object.freeze({
      isPressed,
      getMovement,
      clear: clearPressedKeys
    });
  }

  const keyboardInput = createKeyboardInput();

  function updateGameState(deltaTime) {
    if (gameState.status !== GAME_STATES.PLAYING) {
      return;
    }

    const previousDisplayedSecond = Math.ceil(gameState.timer);
    gameState.timer = Math.max(
      0,
      gameState.timer - Math.min(deltaTime, GAME_CONFIG.maxDeltaTimeSeconds)
    );

    if (gameState.timer === 0) {
      transitionTo(GAME_STATES.LOST);
    } else if (Math.ceil(gameState.timer) !== previousDisplayedSecond) {
      notifyStateChange();
    }
  }

  window.orbCollectorGame = Object.freeze({
    config: GAME_CONFIG,
    states: GAME_STATES,
    getState,
    subscribe,
    start: startGame,
    pause: () => transitionTo(GAME_STATES.PAUSED),
    resume: resumeGame,
    win: () => transitionTo(GAME_STATES.WON),
    lose: () => transitionTo(GAME_STATES.LOST),
    reset: resetGame,
    setLevel,
    addScore,
    input: keyboardInput,
    player: Object.freeze({
      getState: () => player ? player.getState() : null
    }),
    centralHazard: Object.freeze({
      getState: () => centralHazard ? centralHazard.getState() : null,
      collidesWith: (circle) => {
        if (!centralHazard) {
          throw new Error("Central hazard is not initialized.");
        }

        return centralHazard.collidesWith(circle);
      }
    }),
    orbs: Object.freeze({
      getState: () => orbitingOrbs ? orbitingOrbs.getState() : null
    }),
    level: Object.freeze({
      getState: () => levelLayout
    }),
    tutorial: Object.freeze({
      getState: () => tutorialTracker ? tutorialTracker.getState() : null
    })
  });

  const canvas = document.getElementById("game-canvas");

  if (!(canvas instanceof HTMLCanvasElement)) {
    throw new Error('Canvas element "#game-canvas" was not found.');
  }

  const context = canvas.getContext("2d");

  if (!context) {
    throw new Error("Unable to initialize the 2D canvas rendering context.");
  }

  if (
    !window.orbCollectorPlayer
    || typeof window.orbCollectorPlayer.createPlayer !== "function"
  ) {
    throw new Error('Player module "js/player.js" was not loaded.');
  }

  if (
    !window.orbCollectorHazards
    || typeof window.orbCollectorHazards.createCentralHazard !== "function"
  ) {
    throw new Error('Hazard module "js/hazards.js" was not loaded.');
  }

  if (
    !window.orbCollectorOrbs
    || typeof window.orbCollectorOrbs.createOrbitingOrbs !== "function"
  ) {
    throw new Error('Orb module "js/orbs.js" was not loaded.');
  }

  if (
    !window.orbCollectorCollision
    || typeof window.orbCollectorCollision.circlesIntersect !== "function"
    || typeof window.orbCollectorCollision.resolveCircleRectangle !== "function"
  ) {
    throw new Error('Collision module "js/collision.js" was not loaded.');
  }

  if (
    !window.orbCollectorLevels
    || typeof window.orbCollectorLevels.createLayout !== "function"
    || typeof window.orbCollectorLevels.render !== "function"
  ) {
    throw new Error('Level module "js/levels.js" was not loaded.');
  }

  if (
    !window.orbCollectorUI
    || typeof window.orbCollectorUI.createHudUpdater !== "function"
    || typeof window.orbCollectorUI.createTutorialTracker !== "function"
  ) {
    throw new Error('UI module "js/ui.js" was not loaded.');
  }

  const updateHud = window.orbCollectorUI.createHudUpdater();
  subscribe(updateHud);
  updateHud(getState());
  tutorialTracker = window.orbCollectorUI.createTutorialTracker();
  subscribe(tutorialTracker.updateGameState);
  tutorialTracker.updateGameState(getState());

  function resizeCanvas() {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    const pixelRatio = Math.max(window.devicePixelRatio || 1, 1);
    const pixelWidth = Math.max(1, Math.round(width * pixelRatio));
    const pixelHeight = Math.max(1, Math.round(height * pixelRatio));

    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
    }

    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    if (levelLayout) {
      levelLayout = window.orbCollectorLevels.createLayout(
        gameState.currentLevel,
        width,
        height
      );
    }
    if (player) {
      player.resize(levelLayout);
    }
    if (centralHazard) {
      centralHazard.resize(levelLayout ? levelLayout.hazard : undefined);
    }
    if (orbitingOrbs) {
      orbitingOrbs.resize(levelLayout);
    }
  }

  let elapsedTime = 0;

  function render(deltaTime) {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    context.clearRect(0, 0, width, height);
    elapsedTime += deltaTime;

    if (levelLayout) {
      window.orbCollectorLevels.render(context, levelLayout);
    }
    if (centralHazard) {
      centralHazard.render(context);
    }

    const scanY = (elapsedTime % GAME_CONFIG.scanCycleSeconds)
      / GAME_CONFIG.scanCycleSeconds * height;
    const scanGlow = context.createLinearGradient(0, scanY - 12, 0, scanY + 12);
    scanGlow.addColorStop(0, "rgba(98, 239, 255, 0)");
    scanGlow.addColorStop(0.5, "rgba(98, 239, 255, 0.045)");
    scanGlow.addColorStop(1, "rgba(98, 239, 255, 0)");
    context.fillStyle = scanGlow;
    context.fillRect(0, scanY - 12, width, 24);
    if (orbitingOrbs) {
      orbitingOrbs.render(context);
    }
    if (player) {
      player.render(context);
    }
  }

  let previousFrameTime = null;

  function animationFrame(timestamp) {
    const deltaTime = previousFrameTime === null
      ? 0
      : Math.max(
        0,
        Math.min(
          (timestamp - previousFrameTime) / 1000,
          GAME_CONFIG.maxDeltaTimeSeconds
        )
      );
    previousFrameTime = timestamp;

    updateGameState(deltaTime);
    if (gameState.status === GAME_STATES.PLAYING) {
      if (centralHazard) {
        centralHazard.update(deltaTime);
      }

      if (player) {
        const previousPlayerState = player.getState();
        player.update(
          deltaTime,
          keyboardInput.getMovement(),
          levelLayout ? levelLayout.obstacles : []
        );
        const currentPlayerState = player.getState();
        if (
          currentPlayerState.x !== previousPlayerState.x
          || currentPlayerState.y !== previousPlayerState.y
        ) {
          tutorialTracker.recordMovement();
        }

        if (centralHazard.collidesWith(currentPlayerState)) {
          transitionTo(GAME_STATES.LOST);
        } else if (orbitingOrbs) {
          const pointsAwarded = orbitingOrbs.update(deltaTime, currentPlayerState);
          if (pointsAwarded > 0) {
            addScore(pointsAwarded);
            tutorialTracker.recordOrbCollection();
          }
        }
      }
    }
    render(deltaTime);
    window.requestAnimationFrame(animationFrame);
  }

  window.addEventListener("resize", resizeCanvas);
  resizeCanvas();
  levelLayout = window.orbCollectorLevels.createLayout(
    gameState.currentLevel,
    canvas.clientWidth,
    canvas.clientHeight
  );
  player = window.orbCollectorPlayer.createPlayer(
    canvas,
    GAME_CONFIG.player,
    levelLayout
  );
  centralHazard = window.orbCollectorHazards.createCentralHazard(
    canvas,
    GAME_CONFIG.hazard,
    levelLayout.hazard
  );
  orbitingOrbs = window.orbCollectorOrbs.createOrbitingOrbs(
    canvas,
    Object.assign({}, GAME_CONFIG.orbs, { orbs: levelLayout.orbs }),
    levelLayout
  );
  gameState.targetGroups = orbitingOrbs.getState().groups;
  notifyStateChange();
  window.requestAnimationFrame(animationFrame);
})();