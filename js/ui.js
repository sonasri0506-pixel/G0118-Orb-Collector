(() => {
  "use strict";

  function getOutput(id) {
    const output = document.getElementById(id);
    if (!(output instanceof HTMLOutputElement)) {
      throw new Error(`HUD output element "#${id}" was not found.`);
    }

    return output;
  }

  function setOutput(output, value) {
    if (output.value !== value) {
      output.value = value;
    }

    if (output.textContent !== value) {
      output.textContent = value;
    }
  }

  function formatTimer(timer) {
    if (!Number.isFinite(timer) || timer < 0) {
      throw new RangeError("HUD timer must be a non-negative finite number.");
    }

    const wholeSeconds = Math.floor(timer);
    const minutes = Math.floor(wholeSeconds / 60);
    const seconds = String(wholeSeconds % 60).padStart(2, "0");

    return `${minutes}:${seconds}`;
  }

  function createHudUpdater() {
    const scoreOutput = getOutput("score");
    const timerOutput = getOutput("timer");
    const levelOutput = getOutput("level");
    const finalScoreOutput = getOutput("final-score");

    return function updateHud(state) {
      if (
        !state
        || !Number.isFinite(state.score)
        || !Number.isFinite(state.timer)
        || !Number.isInteger(state.currentLevel)
      ) {
        throw new TypeError("HUD requires a valid game state.");
      }

      const score = String(state.score);
      setOutput(scoreOutput, score);
      setOutput(finalScoreOutput, score);
      setOutput(timerOutput, formatTimer(state.timer));
      setOutput(levelOutput, String(state.currentLevel));
    };
  }

  window.orbCollectorUI = Object.freeze({ createHudUpdater });
})();