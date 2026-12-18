(() => {
  "use strict";

  const FULL_TURN = Math.PI * 2;

  function createOrbitingOrbs(canvas, config, layout) {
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

    const defaultCenter = layout && layout.center
      ? layout.center
      : layout && Number.isFinite(layout.x) && Number.isFinite(layout.y)
        ? layout
        : { x: canvas.clientWidth / 2, y: canvas.clientHeight / 2 };
    const initialLayout = layout && Array.isArray(layout.orbGroups)
      ? layout
      : {
        center: defaultCenter,
        orbGroups: [{
          id: "default",
          label: "Orbs",
          targetCount: null,
          center: defaultCenter,
          orbs: config.orbs
        }],
        orbs: config.orbs.map((orb) => ({ ...orb, groupId: "default" }))
      };
    let orbitCenter = initialLayout.center;
    let centersByGroup = new Map();
    let targetGroups = [];
    let orbs = [];
    let totalCollected = 0;
    setLevelLayout(initialLayout);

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
          || typeof definition.groupId !== "string"
          || !definition.groupId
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
          groupId: definition.groupId,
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
      const orbCenter = centersByGroup.get(orb.groupId) || orbitCenterFallback();
      return {
        x: orbCenter.x + Math.cos(orb.angle) * orbitRadius,
        y: orbCenter.y + Math.sin(orb.angle) * orbitRadius
      };
    }

    function orbitCenterFallback() {
      return orbitCenter || {
        x: canvas.clientWidth / 2,
        y: canvas.clientHeight / 2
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
          groupId: orb.groupId,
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
        groups: Object.freeze(targetGroups.map((group) => Object.freeze({
          id: group.id,
          label: group.label,
          collected: group.collectedOrbIds.size,
          targetCount: group.targetCount,
          complete: group.targetCount !== null
            && group.collectedOrbIds.size >= group.targetCount,
          center: group.center
        }))),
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
          const group = targetGroups.find((candidate) => candidate.id === orb.groupId);
          if (!group) {
            throw new Error(`Orb "${orb.id}" refers to unknown target group "${orb.groupId}".`);
          }
          group.collectedOrbIds.add(orb.id);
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
      targetGroups.forEach((group) => group.collectedOrbIds.clear());
      totalCollected = 0;

      return getState();
    }

    function setLevelLayout(nextLayout) {
      if (
        !nextLayout
        || !nextLayout.center
        || !Number.isFinite(nextLayout.center.x)
        || !Number.isFinite(nextLayout.center.y)
        || !Array.isArray(nextLayout.orbGroups)
        || !Array.isArray(nextLayout.orbs)
      ) {
        throw new TypeError("Orb manager requires a valid level layout.");
      }

      const groupIds = new Set();
      targetGroups = nextLayout.orbGroups.map((group) => {
        if (
          !group
          || typeof group.id !== "string"
          || !group.id
          || typeof group.label !== "string"
          || !Number.isFinite(group.center.x)
          || !Number.isFinite(group.center.y)
          || (group.targetCount !== null
            && (!Number.isInteger(group.targetCount) || group.targetCount < 1))
        ) {
          throw new TypeError("Orb target group definition is invalid.");
        }
        if (groupIds.has(group.id)) {
          throw new Error(`Duplicate orb target group id: ${group.id}`);
        }
        if (
          group.targetCount !== null
          && group.targetCount > group.orbs.length
        ) {
          throw new RangeError(`Target group "${group.id}" requires more orbs than it contains.`);
        }

        groupIds.add(group.id);
        return {
          id: group.id,
          label: group.label,
          targetCount: group.targetCount,
          center: group.center,
          collectedOrbIds: new Set()
        };
      });

      centersByGroup = new Map(targetGroups.map((group) => [group.id, group.center]));
      orbitCenter = nextLayout.center;
      orbs = createOrbStates(nextLayout.orbs);
      if (orbs.some((orb) => !groupIds.has(orb.groupId))) {
        throw new Error("An orb references a target group missing from the level layout.");
      }
      totalCollected = 0;
      return getState();
    }

    function resize(nextLayout) {
      if (nextLayout && nextLayout.orbGroups && nextLayout.center) {
        orbitCenter = nextLayout.center;
        const groupCenters = new Map(
          nextLayout.orbGroups.map((group) => [group.id, group.center])
        );
        targetGroups.forEach((group) => {
          if (groupCenters.has(group.id)) {
            group.center = groupCenters.get(group.id);
          }
        });
        centersByGroup = new Map(targetGroups.map((group) => [group.id, group.center]));
      } else if (nextLayout && Number.isFinite(nextLayout.x) && Number.isFinite(nextLayout.y)) {
        orbitCenter = nextLayout;
        if (targetGroups.length === 1) {
          targetGroups[0].center = nextLayout;
          centersByGroup.set(targetGroups[0].id, nextLayout);
        }
      }

      return getState();
    }

    return Object.freeze({
      update,
      render,
      reset,
      setLevelLayout,
      resize,
      getState
    });
  }

  window.orbCollectorOrbs = Object.freeze({ createOrbitingOrbs });
})();