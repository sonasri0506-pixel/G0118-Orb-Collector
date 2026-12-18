(() => {
  "use strict";

  const FULL_TURN = Math.PI * 2;

  function createOrbitingOrbs(canvas, config, center) {
    if (!(canvas instanceof HTMLCanvasElement)) {
      throw new TypeError("Orbiting orbs require an HTML canvas element.");
    }

    const collision = window.orbCollectorCollision;
    if (!collision || typeof collision.circlesIntersect !== "function") {
      throw new Error('Collision module "js/collision.js" was not loaded.');
    }

    if (
      !config
      || !Array.isArray(config.orbs)
      || config.orbs.length < 1
      || !Number.isFinite(config.orbRadius)
      || !Number.isFinite(config.edgePadding)
      || !Number.isFinite(config.respawnDelaySeconds)
      || config.orbRadius <= 0
      || config.edgePadding < 0
      || config.respawnDelaySeconds < 0
    ) {
      throw new TypeError("Orbiting orb configuration is invalid.");
    }

    let orbitCenter = center || null;
    let orbs = createOrbStates(config.orbs);
    let totalCollected = 0;

    function normalizeAngle(angle) {
      return ((angle % FULL_TURN) + FULL_TURN) % FULL_TURN;
    }

    function createOrbStates(definitions) {
      if (!Array.isArray(definitions) || definitions.length < 1) {
        throw new TypeError("An orb layout must contain at least one orb.");
      }

      const colors = new Set();
      const orbitRadii = new Set();

      return definitions.map((definition, index) => {
        if (
          !definition
          || !Number.isFinite(definition.initialAngle)
          || !Number.isFinite(definition.orbitRadius)
          || !Number.isFinite(definition.angularSpeed)
          || !Number.isFinite(definition.scoreValue)
          || definition.orbitRadius <= 0
          || definition.angularSpeed === 0
          || definition.scoreValue < 0
          || typeof definition.color !== "string"
          || !/^#[0-9a-f]{6}$/i.test(definition.color)
        ) {
          throw new TypeError(`Orb definition ${index} is invalid.`);
        }

        if (colors.has(definition.color.toLowerCase())) {
          throw new Error("Each orbiting orb must have a unique color.");
        }
        if (orbitRadii.has(definition.orbitRadius)) {
          throw new Error("Each orbiting orb must have a unique orbit radius.");
        }

        colors.add(definition.color.toLowerCase());
        orbitRadii.add(definition.orbitRadius);

        return {
          id: index,
          initialAngle: normalizeAngle(definition.initialAngle),
          angle: normalizeAngle(definition.initialAngle),
          orbitRadius: definition.orbitRadius,
          angularSpeed: definition.angularSpeed,
          color: definition.color,
          scoreValue: definition.scoreValue,
          active: true,
          respawnTimer: 0,
          collectionCount: 0
        };
      });
    }

    function getOrbitScale() {
      const horizontalLimit = canvas.clientWidth / 2
        - config.orbRadius
        - config.edgePadding;
      const verticalLimit = canvas.clientHeight / 2
        - config.orbRadius
        - config.edgePadding;
      const availableRadius = Math.max(0, Math.min(horizontalLimit, verticalLimit));
      const largestOrbit = Math.max(...orbs.map((orb) => orb.orbitRadius));

      return Math.min(1, availableRadius / largestOrbit);
    }

    function getOrbitRadius(orb, orbitScale) {
      return orb.orbitRadius * orbitScale;
    }

    function getOrbPosition(orb, orbitScale) {
      const orbitRadius = getOrbitRadius(orb, orbitScale);
      return {
        x: (orbitCenter ? orbitCenter.x : canvas.clientWidth / 2)
          + Math.cos(orb.angle) * orbitRadius,
        y: (orbitCenter ? orbitCenter.y : canvas.clientHeight / 2)
          + Math.sin(orb.angle) * orbitRadius
      };
    }

    function overlapsPlayer(orb, orbitScale, player) {
      const position = getOrbPosition(orb, orbitScale);
      return collision.circlesIntersect(
        { ...position, radius: config.orbRadius },
        player
      );
    }

    function getState() {
      const orbitScale = getOrbitScale();
      const orbStates = orbs.map((orb) => {
        const position = getOrbPosition(orb, orbitScale);
        return Object.freeze({
          id: orb.id,
          ...position,
          angle: orb.angle,
          orbitRadius: getOrbitRadius(orb, orbitScale),
          angularSpeed: orb.angularSpeed,
          color: orb.color,
          scoreValue: orb.scoreValue,
          active: orb.active,
          respawnTimer: orb.respawnTimer,
          radius: config.orbRadius,
          collectionCount: orb.collectionCount
        });
      });

      return Object.freeze({
        totalCollected,
        activeCount: orbs.filter((orb) => orb.active).length,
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
      const orbitScale = getOrbitScale();

      for (const orb of orbs) {
        orb.angle = normalizeAngle(orb.angle + orb.angularSpeed * deltaTime);

        if (!orb.active) {
          orb.respawnTimer = Math.max(0, orb.respawnTimer - deltaTime);
          if (
            orb.respawnTimer === 0
            && (!player || !overlapsPlayer(orb, orbitScale, player))
          ) {
            orb.active = true;
          }
          continue;
        }

        if (!player) {
          continue;
        }

        if (overlapsPlayer(orb, orbitScale, player)) {
          orb.active = false;
          orb.respawnTimer = config.respawnDelaySeconds;
          orb.angle = normalizeAngle(orb.angle + Math.PI);
          orb.collectionCount += 1;
          totalCollected += 1;
          pointsAwarded += orb.scoreValue;
        }
      }

      return pointsAwarded;
    }

    function render(context) {
      if (!context || typeof context.arc !== "function") {
        throw new TypeError("Orb rendering requires a canvas 2D context.");
      }

      const orbitScale = getOrbitScale();

      for (const orb of orbs) {
        if (!orb.active) {
          continue;
        }

        const position = getOrbPosition(orb, orbitScale);
        const glowRadius = config.orbRadius * 2.5;
        const red = parseInt(orb.color.slice(1, 3), 16);
        const green = parseInt(orb.color.slice(3, 5), 16);
        const blue = parseInt(orb.color.slice(5, 7), 16);
        const glow = context.createRadialGradient(
          position.x,
          position.y,
          0,
          position.x,
          position.y,
          glowRadius
        );
        glow.addColorStop(0, `rgba(${red}, ${green}, ${blue}, 0.48)`);
        glow.addColorStop(1, `rgba(${red}, ${green}, ${blue}, 0)`);

        context.save();
        context.fillStyle = glow;
        context.beginPath();
        context.arc(position.x, position.y, glowRadius, 0, FULL_TURN);
        context.fill();

        context.shadowColor = orb.color;
        context.shadowBlur = 14;
        context.fillStyle = orb.color;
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
      orbs.forEach((orb) => {
        orb.angle = orb.initialAngle;
        orb.active = true;
        orb.respawnTimer = 0;
        orb.collectionCount = 0;
      });
      totalCollected = 0;

      return getState();
    }

    function setOrbDefinitions(definitions) {
      orbs = createOrbStates(definitions);
      totalCollected = 0;
      return getState();
    }

    function resize(nextCenter) {
      if (nextCenter) {
        orbitCenter = nextCenter;
      }

      return getState();
    }

    return Object.freeze({
      update,
      render,
      reset,
      setOrbDefinitions,
      resize,
      getState
    });
  }

  window.orbCollectorOrbs = Object.freeze({ createOrbitingOrbs });
})();