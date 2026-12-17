(() => {
  "use strict";

  const LEVEL_OBSTACLES = Object.freeze({
    1: Object.freeze([
      Object.freeze({ x: 0.14, y: 0.25, width: 0.18, height: 0.08 }),
      Object.freeze({ x: 0.68, y: 0.64, width: 0.18, height: 0.09 })
    ]),
    2: Object.freeze([])
  });

  function createLayout(level, width, height) {
    if (!Object.prototype.hasOwnProperty.call(LEVEL_OBSTACLES, level)) {
      throw new RangeError(`Unknown level: ${level}`);
    }

    if (!Number.isFinite(width) || width <= 0 || !Number.isFinite(height) || height <= 0) {
      throw new RangeError("Level dimensions must be positive finite numbers.");
    }

    const obstacles = LEVEL_OBSTACLES[level].map((definition, index) => (
      Object.freeze({
        id: `level-${level}-obstacle-${index + 1}`,
        x: definition.x * width,
        y: definition.y * height,
        width: definition.width * width,
        height: definition.height * height
      })
    ));

    return Object.freeze({
      level,
      width,
      height,
      obstacles: Object.freeze(obstacles)
    });
  }

  function render(context, layout) {
    if (!context || typeof context.fillRect !== "function" || !layout) {
      throw new TypeError("Level rendering requires a canvas context and layout.");
    }

    for (const obstacle of layout.obstacles) {
      const surface = context.createLinearGradient(
        obstacle.x,
        obstacle.y,
        obstacle.x + obstacle.width,
        obstacle.y + obstacle.height
      );
      surface.addColorStop(0, "rgba(54, 83, 126, 0.9)");
      surface.addColorStop(0.5, "rgba(24, 39, 72, 0.96)");
      surface.addColorStop(1, "rgba(39, 59, 96, 0.92)");

      context.save();
      context.shadowColor = "rgba(104, 173, 255, 0.28)";
      context.shadowBlur = 12;
      context.fillStyle = surface;
      context.fillRect(obstacle.x, obstacle.y, obstacle.width, obstacle.height);
      context.shadowBlur = 0;
      context.strokeStyle = "rgba(121, 186, 255, 0.76)";
      context.lineWidth = 1.5;
      context.strokeRect(obstacle.x, obstacle.y, obstacle.width, obstacle.height);
      context.restore();
    }
  }

  window.orbCollectorLevels = Object.freeze({ createLayout, render });
})();