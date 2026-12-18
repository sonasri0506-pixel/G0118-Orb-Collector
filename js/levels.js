(() => {
  "use strict";

  const ORB_LAYOUT = Object.freeze([
    Object.freeze({
      initialAngle: 0,
      orbitRadius: 62,
      angularSpeed: 0.85,
      color: "#62efff",
      scoreValue: 10
    }),
    Object.freeze({
      initialAngle: Math.PI * 2 / 3,
      orbitRadius: 82,
      angularSpeed: -0.7,
      color: "#ff66df",
      scoreValue: 20
    }),
    Object.freeze({
      initialAngle: Math.PI * 4 / 3,
      orbitRadius: 102,
      angularSpeed: 0.55,
      color: "#ffd166",
      scoreValue: 15
    })
  ]);

  const LEVEL_TWO_ORB_GROUPS = Object.freeze([
    Object.freeze({
      id: "alpha",
      label: "Target Alpha",
      targetCount: 2,
      center: Object.freeze({ x: 0.28, y: 0.5 }),
      orbs: Object.freeze([
        Object.freeze({
          initialAngle: Math.PI / 5,
          orbitRadius: 56,
          angularSpeed: 1.25,
          color: "#62efff",
          scoreValue: 10
        }),
        Object.freeze({
          initialAngle: Math.PI * 4 / 5,
          orbitRadius: 78,
          angularSpeed: -1.5,
          color: "#ff66df",
          scoreValue: 20
        })
      ])
    }),
    Object.freeze({
      id: "beta",
      label: "Target Beta",
      targetCount: 2,
      center: Object.freeze({ x: 0.72, y: 0.5 }),
      orbs: Object.freeze([
        Object.freeze({
          initialAngle: Math.PI * 7 / 5,
          orbitRadius: 100,
          angularSpeed: 1.8,
          color: "#ffd166",
          scoreValue: 15
        }),
        Object.freeze({
          initialAngle: Math.PI * 9 / 5,
          orbitRadius: 122,
          angularSpeed: -1.35,
          color: "#8cff98",
          scoreValue: 25
        })
      ])
    })
  ]);

  const LEVELS = Object.freeze({
    1: Object.freeze({
      spawn: Object.freeze({ x: 0.12, y: 0.82 }),
      hazard: Object.freeze({ x: 0.5, y: 0.5 }),
      center: Object.freeze({ x: 0.5, y: 0.5 }),
      orbGroups: Object.freeze([
        Object.freeze({
          id: "ring",
          label: "Orb Ring",
          targetCount: null,
          center: Object.freeze({ x: 0.5, y: 0.5 }),
          orbs: ORB_LAYOUT
        })
      ]),
      obstacles: Object.freeze([
        Object.freeze({ x: 0.14, y: 0.25, width: 0.18, height: 0.08 }),
        Object.freeze({ x: 0.68, y: 0.64, width: 0.18, height: 0.09 })
      ])
    }),
    2: Object.freeze({
      spawn: Object.freeze({ x: 0.86, y: 0.82 }),
      hazard: Object.freeze({ x: 0.5, y: 0.5 }),
      center: Object.freeze({ x: 0.5, y: 0.5 }),
      orbGroups: LEVEL_TWO_ORB_GROUPS,
      obstacles: Object.freeze([
        Object.freeze({ x: 0.2, y: 0.2, width: 0.19, height: 0.08 }),
        Object.freeze({ x: 0.62, y: 0.2, width: 0.17, height: 0.08 }),
        Object.freeze({ x: 0.38, y: 0.76, width: 0.2, height: 0.07 }),
        Object.freeze({ x: 0.72, y: 0.52, width: 0.14, height: 0.1 })
      ])
    })
  });

  function createLayout(level, width, height) {
    if (!Object.prototype.hasOwnProperty.call(LEVELS, level)) {
      throw new RangeError(`Unknown level: ${level}`);
    }

    if (!Number.isFinite(width) || width <= 0 || !Number.isFinite(height) || height <= 0) {
      throw new RangeError("Level dimensions must be positive finite numbers.");
    }

    const definition = LEVELS[level];
    const obstacles = definition.obstacles.map((obstacle, index) => (
      Object.freeze({
        id: `level-${level}-obstacle-${index + 1}`,
        x: obstacle.x * width,
        y: obstacle.y * height,
        width: obstacle.width * width,
        height: obstacle.height * height
      })
    ));
    const orbGroups = definition.orbGroups.map((group) => Object.freeze({
      id: group.id,
      label: group.label,
      targetCount: group.targetCount,
      center: Object.freeze({
        x: group.center.x * width,
        y: group.center.y * height
      }),
      orbs: group.orbs
    }));
    const orbs = orbGroups.flatMap((group) => group.orbs.map((orb) => (
      Object.freeze({ ...orb, groupId: group.id })
    )));

    return Object.freeze({
      level,
      width,
      height,
      bounds: Object.freeze({
        x: 10,
        y: 10,
        width: Math.max(1, width - 20),
        height: Math.max(1, height - 20)
      }),
      spawn: Object.freeze({
        x: definition.spawn.x * width,
        y: definition.spawn.y * height
      }),
      hazard: Object.freeze({
        x: definition.hazard.x * width,
        y: definition.hazard.y * height
      }),
      center: Object.freeze({
        x: definition.center.x * width,
        y: definition.center.y * height
      }),
      orbGroups: Object.freeze(orbGroups),
      orbs: Object.freeze(orbs),
      obstacles: Object.freeze(obstacles)
    });
  }

  function render(context, layout) {
    if (!context || typeof context.fillRect !== "function" || !layout) {
      throw new TypeError("Level rendering requires a canvas context and layout.");
    }

    context.save();
    context.strokeStyle = "rgba(98, 239, 255, 0.34)";
    context.lineWidth = 2;
    context.setLineDash([8, 8]);
    context.strokeRect(
      layout.bounds.x,
      layout.bounds.y,
      layout.bounds.width,
      layout.bounds.height
    );
    context.setLineDash([]);
    context.restore();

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