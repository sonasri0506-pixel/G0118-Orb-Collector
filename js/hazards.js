(() => {
  "use strict";

  function createCentralHazard(canvas, config) {
    if (!(canvas instanceof HTMLCanvasElement)) {
      throw new TypeError("Central hazard requires an HTML canvas element.");
    }

    if (
      !config
      || !Number.isFinite(config.collisionRadius)
      || !Number.isFinite(config.visualRadius)
      || !Number.isFinite(config.pulseAmplitude)
      || !Number.isFinite(config.pulseSpeed)
      || !Number.isFinite(config.rotationSpeed)
      || config.collisionRadius <= 0
      || config.visualRadius <= 0
      || config.pulseAmplitude < 0
      || config.pulseAmplitude >= 1
      || config.pulseSpeed < 0
      || config.rotationSpeed < 0
    ) {
      throw new TypeError("Central hazard configuration is invalid.");
    }

    let elapsedTime = 0;

    function getState() {
      const pulse = 1 + config.pulseAmplitude * Math.sin(elapsedTime * config.pulseSpeed);

      return Object.freeze({
        x: canvas.clientWidth / 2,
        y: canvas.clientHeight / 2,
        collisionRadius: config.collisionRadius,
        visualRadius: config.visualRadius * pulse,
        rotation: elapsedTime * config.rotationSpeed
      });
    }

    function update(deltaTime) {
      if (!Number.isFinite(deltaTime) || deltaTime < 0) {
        throw new RangeError("Hazard delta time must be a non-negative finite number.");
      }

      elapsedTime += deltaTime;
    }

    function render(context) {
      if (!context || typeof context.arc !== "function") {
        throw new TypeError("Hazard rendering requires a canvas 2D context.");
      }

      const hazard = getState();
      const outerRadius = hazard.visualRadius * 1.8;
      const halo = context.createRadialGradient(
        hazard.x,
        hazard.y,
        0,
        hazard.x,
        hazard.y,
        outerRadius
      );
      halo.addColorStop(0, "rgba(255, 91, 83, 0.2)");
      halo.addColorStop(0.55, "rgba(255, 83, 105, 0.08)");
      halo.addColorStop(1, "rgba(255, 83, 105, 0)");

      context.save();
      context.translate(hazard.x, hazard.y);
      context.fillStyle = halo;
      context.beginPath();
      context.arc(0, 0, outerRadius, 0, Math.PI * 2);
      context.fill();

      context.rotate(hazard.rotation);
      context.shadowColor = "rgba(255, 105, 100, 0.9)";
      context.shadowBlur = 16;
      context.strokeStyle = "rgba(255, 139, 125, 0.9)";
      context.lineWidth = 2;
      context.beginPath();
      context.ellipse(
        0,
        0,
        hazard.visualRadius * 1.45,
        hazard.visualRadius * 0.62,
        0,
        0,
        Math.PI * 2
      );
      context.stroke();

      context.rotate(-hazard.rotation * 1.6);
      context.strokeStyle = "rgba(255, 82, 105, 0.65)";
      context.lineWidth = 1.5;
      context.beginPath();
      context.ellipse(
        0,
        0,
        hazard.visualRadius * 1.15,
        hazard.visualRadius * 0.46,
        Math.PI / 3,
        0,
        Math.PI * 2
      );
      context.stroke();

      const core = context.createRadialGradient(
        -hazard.visualRadius * 0.25,
        -hazard.visualRadius * 0.3,
        hazard.visualRadius * 0.08,
        0,
        0,
        hazard.visualRadius
      );
      core.addColorStop(0, "#fff3df");
      core.addColorStop(0.35, "#ff8b76");
      core.addColorStop(1, "#e93262");
      context.fillStyle = core;
      context.beginPath();
      context.arc(0, 0, hazard.visualRadius * 0.72, 0, Math.PI * 2);
      context.fill();
      context.restore();
    }

    function collidesWith(circle) {
      if (
        !circle
        || !Number.isFinite(circle.x)
        || !Number.isFinite(circle.y)
        || !Number.isFinite(circle.radius)
        || circle.radius < 0
      ) {
        throw new TypeError("Collision checks require a circle with finite coordinates and radius.");
      }

      const hazard = getState();
      const combinedRadius = hazard.collisionRadius + circle.radius;
      const differenceX = hazard.x - circle.x;
      const differenceY = hazard.y - circle.y;

      return differenceX * differenceX + differenceY * differenceY
        <= combinedRadius * combinedRadius;
    }

    function reset() {
      elapsedTime = 0;
      return getState();
    }

    function resize() {
      return getState();
    }

    return Object.freeze({
      update,
      render,
      collidesWith,
      reset,
      resize,
      getState
    });
  }

  window.orbCollectorHazards = Object.freeze({ createCentralHazard });
})();