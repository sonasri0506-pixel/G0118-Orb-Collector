(() => {
  "use strict";

  const FULL_TURN = Math.PI * 2;

  function createOrbitingOrbs(canvas, config) {
    if (!(canvas instanceof HTMLCanvasElement)) {
      throw new TypeError("Orbiting orbs require an HTML canvas element.");
    }

    if (
      !config
      || !Number.isInteger(config.count)
      || config.count < 1
      || !Number.isFinite(config.orbitRadius)
      || !Number.isFinite(config.orbRadius)
      || !Number.isFinite(config.edgePadding)
      || !Number.isFinite(config.angularSpeed)
      || !Number.isFinite(config.scoreValue)
      || !Number.isFinite(config.respawnDelaySeconds)
      || config.orbitRadius <= 0
      || config.orbRadius <= 0
      || config.edgePadding < 0
      || config.angularSpeed <= 0
      || config.scoreValue < 0
      || config.respawnDelaySeconds < 0
    ) {
      throw new TypeError("Orbiting orb configuration is invalid.");
    }

    const orbs = Array.from({ length: config.count }, (_, index) => ({
      angle: FULL_TURN * index / config.count,
      active: true,
      respawnTimer: 0
    }));

    function getOrbitRadius() {
      const horizontalLimit = canvas.clientWidth / 2
        - config.orbRadius
        - config.edgePadding;
      const verticalLimit = canvas.clientHeight / 2
        - config.orbRadius
        - config.edgePadding;
      const availableRadius = Math.max(0, Math.min(horizontalLimit, verticalLimit));

      return Math.min(config.orbitRadius, availableRadius);
    }

    function getOrbPosition(orb, orbitRadius) {
      return {
        x: canvas.clientWidth / 2 + Math.cos(orb.angle) * orbitRadius,
        y: canvas.clientHeight / 2 + Math.sin(orb.angle) * orbitRadius
      };
    }

    function getState() {
      const orbitRadius = getOrbitRadius();
      const orbStates = orbs.map((orb) => {
        const position = getOrbPosition(orb, orbitRadius);
        return Object.freeze({
          ...position,
          angle: orb.angle,
          active: orb.active,
          respawnTimer: orb.respawnTimer,
          radius: config.orbRadius
        });
      });

      return Object.freeze({
        orbitRadius,
        angularSpeed: config.angularSpeed,
        scoreValue: config.scoreValue,
        orbs: Object.freeze(orbStates)
      });
    }

    function update(deltaTime, player) {
      if (!Number.isFinite(deltaTime) || deltaTime < 0) {
        throw new RangeError("Orb delta time must be a non-negative finite number.");
      }

      if (
        player
        && (!Number.isFinite(player.x)
          || !Number.isFinite(player.y)
          || !Number.isFinite(player.radius)
          || player.radius < 0)
      ) {
        throw new TypeError("Orb collection requires a player circle with finite values.");
      }

      let pointsAwarded = 0;
      const orbitRadius = getOrbitRadius();

      for (const orb of orbs) {
        orb.angle = (orb.angle + config.angularSpeed * deltaTime) % FULL_TURN;

        if (!orb.active) {
          orb.respawnTimer = Math.max(0, orb.respawnTimer - deltaTime);
          if (orb.respawnTimer === 0) {
            orb.active = true;
          }
          continue;
        }

        if (!player) {
          continue;
        }

        const position = getOrbPosition(orb, orbitRadius);
        const combinedRadius = config.orbRadius + player.radius;
        const differenceX = position.x - player.x;
        const differenceY = position.y - player.y;

        if (differenceX * differenceX + differenceY * differenceY
          <= combinedRadius * combinedRadius) {
          orb.active = false;
          orb.respawnTimer = config.respawnDelaySeconds;
          orb.angle = (orb.angle + Math.PI) % FULL_TURN;
          pointsAwarded += config.scoreValue;
        }
      }

      return pointsAwarded;
    }

    function render(context) {
      if (!context || typeof context.arc !== "function") {
        throw new TypeError("Orb rendering requires a canvas 2D context.");
      }

      const orbitRadius = getOrbitRadius();

      for (const orb of orbs) {
        if (!orb.active) {
          continue;
        }

        const position = getOrbPosition(orb, orbitRadius);
        const glowRadius = config.orbRadius * 2.5;
        const glow = context.createRadialGradient(
          position.x,
          position.y,
          0,
          position.x,
          position.y,
          glowRadius
        );
        glow.addColorStop(0, "rgba(98, 239, 255, 0.48)");
        glow.addColorStop(1, "rgba(98, 239, 255, 0)");

        context.save();
        context.fillStyle = glow;
        context.beginPath();
        context.arc(position.x, position.y, glowRadius, 0, FULL_TURN);
        context.fill();

        context.shadowColor = "rgba(98, 239, 255, 0.95)";
        context.shadowBlur = 14;
        context.fillStyle = "#62efff";
        context.beginPath();
        context.arc(position.x, position.y, config.orbRadius, 0, FULL_TURN);
        context.fill();

        context.shadowBlur = 0;
        context.fillStyle = "#f3ffff";
        context.beginPath();
        context.arc(
          position.x - config.orbRadius * 0.3,
          position.y - config.orbRadius * 0.3,
          config.orbRadius * 0.28,
          0,
          FULL_TURN
        );
        context.fill();
        context.restore();
      }
    }

    function reset() {
      orbs.forEach((orb, index) => {
        orb.angle = FULL_TURN * index / config.count;
        orb.active = true;
        orb.respawnTimer = 0;
      });

      return getState();
    }

    function resize() {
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

  window.orbCollectorOrbs = Object.freeze({ createOrbitingOrbs });
})();