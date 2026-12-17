(() => {
  "use strict";

  function createPlayer(canvas, config) {
    if (!(canvas instanceof HTMLCanvasElement)) {
      throw new TypeError("Player requires an HTML canvas element.");
    }

    const collision = window.orbCollectorCollision;
    if (!collision || typeof collision.resolveCircleRectangle !== "function") {
      throw new Error('Collision module "js/collision.js" was not loaded.');
    }

    if (
      !config
      || !Number.isFinite(config.radius)
      || !Number.isFinite(config.spawnOffsetY)
      || !Number.isFinite(config.maxSpeed)
      || !Number.isFinite(config.acceleration)
      || !Number.isFinite(config.deceleration)
      || config.radius <= 0
      || config.spawnOffsetY < 0
      || config.maxSpeed <= 0
      || config.acceleration <= 0
      || config.deceleration <= 0
    ) {
      throw new TypeError("Player configuration values must be positive finite numbers.");
    }

    let x = canvas.clientWidth / 2;
    let y = canvas.clientHeight / 2 + config.spawnOffsetY;
    let velocityX = 0;
    let velocityY = 0;

    function constrainToArena() {
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;

      if (width <= config.radius * 2) {
        x = width / 2;
        velocityX = 0;
      } else if (x < config.radius) {
        x = config.radius;
        velocityX = Math.max(0, velocityX);
      } else if (x > width - config.radius) {
        x = width - config.radius;
        velocityX = Math.min(0, velocityX);
      }

      if (height <= config.radius * 2) {
        y = height / 2;
        velocityY = 0;
      } else if (y < config.radius) {
        y = config.radius;
        velocityY = Math.max(0, velocityY);
      } else if (y > height - config.radius) {
        y = height - config.radius;
        velocityY = Math.min(0, velocityY);
      }
    }

    constrainToArena();

    function getState() {
      return Object.freeze({
        x,
        y,
        velocityX,
        velocityY,
        speed: Math.hypot(velocityX, velocityY),
        radius: config.radius,
        maxSpeed: config.maxSpeed
      });
    }

    function update(deltaTime, movement, obstacles) {
      if (!Number.isFinite(deltaTime) || deltaTime < 0) {
        throw new RangeError("Player delta time must be a non-negative finite number.");
      }

      if (
        !movement
        || !Number.isFinite(movement.x)
        || !Number.isFinite(movement.y)
      ) {
        throw new TypeError("Player movement must contain finite x and y values.");
      }

      if (!Array.isArray(obstacles)) {
        throw new TypeError("Player obstacles must be an array of rectangles.");
      }

      const inputMagnitude = Math.hypot(movement.x, movement.y);
      const inputScale = inputMagnitude > 1 ? 1 / inputMagnitude : 1;
      const targetX = movement.x * inputScale * config.maxSpeed;
      const targetY = movement.y * inputScale * config.maxSpeed;
      const differenceX = targetX - velocityX;
      const differenceY = targetY - velocityY;
      const difference = Math.hypot(differenceX, differenceY);
      const acceleration = inputMagnitude === 0
        ? config.deceleration
        : config.acceleration;
      const maximumChange = acceleration * deltaTime;

      if (difference <= maximumChange) {
        velocityX = targetX;
        velocityY = targetY;
      } else if (difference > 0) {
        velocityX += differenceX / difference * maximumChange;
        velocityY += differenceY / difference * maximumChange;
      }

      const speed = Math.hypot(velocityX, velocityY);
      if (speed > config.maxSpeed) {
        velocityX = velocityX / speed * config.maxSpeed;
        velocityY = velocityY / speed * config.maxSpeed;
      }

      x += velocityX * deltaTime;
      y += velocityY * deltaTime;

      for (const obstacle of obstacles) {
        const resolution = collision.resolveCircleRectangle(getState(), obstacle);
        if (!resolution) {
          continue;
        }

        x = resolution.x;
        y = resolution.y;
        const velocityIntoSurface = velocityX * resolution.normalX
          + velocityY * resolution.normalY;

        if (velocityIntoSurface < 0) {
          velocityX -= resolution.normalX * velocityIntoSurface;
          velocityY -= resolution.normalY * velocityIntoSurface;
        }
      }

      constrainToArena();
    }

    function render(context) {
      if (!context || typeof context.arc !== "function") {
        throw new TypeError("Player rendering requires a canvas 2D context.");
      }

      context.save();
      context.shadowColor = "rgba(98, 239, 255, 0.9)";
      context.shadowBlur = 18;
      context.fillStyle = "#62efff";
      context.beginPath();
      context.arc(x, y, config.radius, 0, Math.PI * 2);
      context.fill();

      context.shadowBlur = 0;
      context.fillStyle = "#f3f6ff";
      context.beginPath();
      context.arc(
        x - config.radius * 0.28,
        y - config.radius * 0.28,
        config.radius * 0.28,
        0,
        Math.PI * 2
      );
      context.fill();
      context.restore();
    }

    function reset() {
      x = canvas.clientWidth / 2;
      y = canvas.clientHeight / 2 + config.spawnOffsetY;
      velocityX = 0;
      velocityY = 0;
      constrainToArena();
      return getState();
    }

    function resize() {
      constrainToArena();
      return getState();
    }

    return Object.freeze({
      update,
      render,
      reset,
      resize,
      getState
    });
  }

  window.orbCollectorPlayer = Object.freeze({ createPlayer });
})();