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

    const wholeSeconds = Math.ceil(timer);
    const minutes = Math.floor(wholeSeconds / 60);
    const seconds = String(wholeSeconds % 60).padStart(2, "0");

    return `${minutes}:${seconds}`;
  }

  function createHudUpdater() {
    const scoreOutput = getOutput("score");
    const timerOutput = getOutput("timer");
    const levelOutput = getOutput("level");
    const finalScoreOutput = getOutput("final-score");
    const targetGroupHud = document.getElementById("target-group-hud");
    const targetGroupList = document.getElementById("target-group-list");

    if (
      !(targetGroupHud instanceof HTMLElement)
      || !(targetGroupList instanceof HTMLElement)
    ) {
      throw new Error("Target group HUD elements were not found.");
    }

    function renderTargetGroups(groups, level) {
      targetGroupHud.hidden = level !== 2 || groups.length === 0;
      targetGroupList.replaceChildren();

      if (targetGroupHud.hidden) {
        return;
      }

      for (const group of groups) {
        if (
          !group
          || typeof group.id !== "string"
          || typeof group.label !== "string"
          || !Number.isInteger(group.targetCount)
          || group.targetCount < 1
          || !Number.isInteger(group.collected)
          || group.collected < 0
        ) {
          throw new TypeError("Target group HUD requires valid collection progress.");
        }

        const row = document.createElement("div");
        row.className = "target-group-progress";

        const label = document.createElement("span");
        label.textContent = group.label;

        const progress = document.createElement("progress");
        progress.max = group.targetCount;
        progress.value = Math.min(group.collected, group.targetCount);
        progress.setAttribute("aria-label", `${group.label} collection progress`);

        const count = document.createElement("output");
        count.value = `${Math.min(group.collected, group.targetCount)}/${group.targetCount}`;
        count.textContent = group.complete
          ? `${group.targetCount}/${group.targetCount} complete`
          : `${Math.min(group.collected, group.targetCount)}/${group.targetCount}`;

        row.append(label, count, progress);
        targetGroupList.appendChild(row);
      }
    }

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
      renderTargetGroups(state.targetGroups || [], state.currentLevel);
    };
  }

  function createTutorialTracker() {
    const panel = document.getElementById("tutorial-panel");
    const stepOutput = document.getElementById("tutorial-step");
    const instructionOutput = document.getElementById("tutorial-instruction");

    if (
      !(panel instanceof HTMLElement)
      || !(stepOutput instanceof HTMLElement)
      || !(instructionOutput instanceof HTMLElement)
    ) {
      throw new Error("Tutorial panel elements were not found.");
    }

    const steps = Object.freeze([
      "Move using WASD or the arrow keys.",
      "Collect the glowing orbs as they orbit the arena."
    ]);
    let completedSteps = 0;
    let isLevelOnePlaying = false;

    function render() {
      if (!isLevelOnePlaying) {
        panel.hidden = true;
        return;
      }

      panel.hidden = false;

      if (completedSteps === steps.length) {
        stepOutput.textContent = "Tutorial complete";
        instructionOutput.textContent = "Keep collecting orbs!";
        return;
      }

      stepOutput.textContent = `Step ${completedSteps + 1} of ${steps.length}`;
      instructionOutput.textContent = steps[completedSteps];
    }

    function updateGameState(state) {
      if (!state || typeof state.status !== "string" || !Number.isInteger(state.currentLevel)) {
        throw new TypeError("Tutorial requires a valid game state.");
      }

      isLevelOnePlaying = state.status === "playing" && state.currentLevel === 1;
      render();
    }

    function recordMovement() {
      if (isLevelOnePlaying && completedSteps === 0) {
        completedSteps = 1;
        render();
      }
    }

    function recordOrbCollection() {
      if (isLevelOnePlaying && completedSteps === 1) {
        completedSteps = 2;
        render();
      }
    }

    function getState() {
      return Object.freeze({
        completedSteps,
        totalSteps: steps.length,
        complete: completedSteps === steps.length,
        currentStep: completedSteps < steps.length ? completedSteps + 1 : null
      });
    }

    return Object.freeze({
      updateGameState,
      recordMovement,
      recordOrbCollection,
      getState
    });
  }

  window.orbCollectorUI = Object.freeze({
    createHudUpdater,
    createTutorialTracker
  });
})();