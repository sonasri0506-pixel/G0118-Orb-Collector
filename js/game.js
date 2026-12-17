(() => {
  "use strict";

  const canvas = document.getElementById("game-canvas");

  if (!(canvas instanceof HTMLCanvasElement)) {
    throw new Error('Canvas element "#game-canvas" was not found.');
  }

  const context = canvas.getContext("2d");

  if (!context) {
    throw new Error("Unable to initialize the 2D canvas rendering context.");
  }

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
  }

  let elapsedTime = 0;

  function render(deltaTime) {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    context.clearRect(0, 0, width, height);
    elapsedTime += deltaTime;

    const scanY = (elapsedTime % 8) / 8 * height;
    const scanGlow = context.createLinearGradient(0, scanY - 12, 0, scanY + 12);
    scanGlow.addColorStop(0, "rgba(98, 239, 255, 0)");
    scanGlow.addColorStop(0.5, "rgba(98, 239, 255, 0.045)");
    scanGlow.addColorStop(1, "rgba(98, 239, 255, 0)");
    context.fillStyle = scanGlow;
    context.fillRect(0, scanY - 12, width, 24);
  }

  let previousFrameTime = null;

  function animationFrame(timestamp) {
    const deltaTime = previousFrameTime === null
      ? 0
      : Math.min((timestamp - previousFrameTime) / 1000, 0.1);
    previousFrameTime = timestamp;

    render(deltaTime);
    window.requestAnimationFrame(animationFrame);
  }

  window.addEventListener("resize", resizeCanvas);
  resizeCanvas();
  window.requestAnimationFrame(animationFrame);
})();