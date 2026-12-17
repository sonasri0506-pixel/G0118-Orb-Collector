(() => {
  "use strict";

  function validateCircle(circle) {
    if (
      !circle
      || !Number.isFinite(circle.x)
      || !Number.isFinite(circle.y)
      || !Number.isFinite(circle.radius)
      || circle.radius < 0
    ) {
      throw new TypeError("Collision checks require a circle with finite coordinates and radius.");
    }
  }

  function validateRectangle(rectangle) {
    if (
      !rectangle
      || !Number.isFinite(rectangle.x)
      || !Number.isFinite(rectangle.y)
      || !Number.isFinite(rectangle.width)
      || !Number.isFinite(rectangle.height)
      || rectangle.width <= 0
      || rectangle.height <= 0
    ) {
      throw new TypeError("Collision checks require a rectangle with finite positive dimensions.");
    }
  }

  function circlesIntersect(first, second) {
    validateCircle(first);
    validateCircle(second);

    const combinedRadius = first.radius + second.radius;
    const differenceX = first.x - second.x;
    const differenceY = first.y - second.y;

    return differenceX * differenceX + differenceY * differenceY
      <= combinedRadius * combinedRadius;
  }

  function circleIntersectsRectangle(circle, rectangle) {
    validateCircle(circle);
    validateRectangle(rectangle);

    const closestX = Math.max(
      rectangle.x,
      Math.min(circle.x, rectangle.x + rectangle.width)
    );
    const closestY = Math.max(
      rectangle.y,
      Math.min(circle.y, rectangle.y + rectangle.height)
    );
    const differenceX = circle.x - closestX;
    const differenceY = circle.y - closestY;

    return differenceX * differenceX + differenceY * differenceY
      <= circle.radius * circle.radius;
  }

  function resolveCircleRectangle(circle, rectangle) {
    if (!circleIntersectsRectangle(circle, rectangle)) {
      return null;
    }

    const right = rectangle.x + rectangle.width;
    const bottom = rectangle.y + rectangle.height;
    const closestX = Math.max(rectangle.x, Math.min(circle.x, right));
    const closestY = Math.max(rectangle.y, Math.min(circle.y, bottom));
    const differenceX = circle.x - closestX;
    const differenceY = circle.y - closestY;
    const distance = Math.hypot(differenceX, differenceY);

    if (distance > 0) {
      const normalX = differenceX / distance;
      const normalY = differenceY / distance;
      const penetration = circle.radius - distance;

      return Object.freeze({
        x: circle.x + normalX * penetration,
        y: circle.y + normalY * penetration,
        normalX,
        normalY
      });
    }

    const escapeOptions = [
      { distance: circle.x - rectangle.x, normalX: -1, normalY: 0 },
      { distance: right - circle.x, normalX: 1, normalY: 0 },
      { distance: circle.y - rectangle.y, normalX: 0, normalY: -1 },
      { distance: bottom - circle.y, normalX: 0, normalY: 1 }
    ];
    const escape = escapeOptions.reduce((nearest, option) => (
      option.distance < nearest.distance ? option : nearest
    ));
    const penetration = circle.radius + escape.distance;

    return Object.freeze({
      x: circle.x + escape.normalX * penetration,
      y: circle.y + escape.normalY * penetration,
      normalX: escape.normalX,
      normalY: escape.normalY
    });
  }

  window.orbCollectorCollision = Object.freeze({
    circlesIntersect,
    circleIntersectsRectangle,
    resolveCircleRectangle
  });
})();
