/**
 * Staircase exploratoria inspirada en Hughson-Westlake.
 * Los niveles son unidades digitales relativas (0-100), NUNCA dB HL/SPL.
 * No habilita uso clínico ni sustituye el protocolo validado.
 */
export const STAIRCASE_CONFIG = Object.freeze({
  startLevel: 70,
  minLevel: 0,
  maxLevel: 100,
  downStep: 10,
  upStep: 5,
  maxTrials: 30,
  requiredAscendingResponses: 2,
  ascendingWindow: 3
});

export function createStaircase({ startLevel = STAIRCASE_CONFIG.startLevel } = {}) {
  if (!Number.isFinite(startLevel) || startLevel < 0 || startLevel > 100) {
    throw new Error("El nivel inicial debe estar entre 0 y 100 unidades digitales relativas.");
  }
  return {
    level: startLevel,
    trials: [],
    reversals: 0,
    previousDirection: null,
    completed: false,
    outcome: null,
    note: "Nivel digital relativo; no representa dB SPL ni dB HL."
  };
}

/**
 * Cada presentación se clasifica como heard/not_heard después de un estímulo
 * de duración controlada. Una respuesta afirmativa reduce el nivel 10 unidades;
 * una negativa lo aumenta 5. Se detiene por criterio 2/3 en la ventana
 * ascendente o por límite de seguridad, nunca inventa un umbral clínico.
 */
export function recordStaircaseResponse(staircase, response) {
  if (!staircase || staircase.completed) throw new Error("La escalera no está activa.");
  if (!["heard", "not_heard"].includes(response)) throw new Error("Respuesta inválida.");
  if (staircase.trials.length >= STAIRCASE_CONFIG.maxTrials) {
    staircase.completed = true;
    staircase.outcome = "max_trials";
    return staircase;
  }

  const presentedLevel = staircase.level;
  const direction = response === "heard" ? "down" : "up";
  if (staircase.previousDirection && staircase.previousDirection !== direction) staircase.reversals += 1;
  staircase.trials.push({
    trial: staircase.trials.length + 1,
    presentedLevel,
    response,
    direction,
    recordedAt: new Date().toISOString()
  });
  staircase.previousDirection = direction;

  const ascending = staircase.trials.filter(t => t.direction === "up");
  const lastAscending = ascending.slice(-STAIRCASE_CONFIG.ascendingWindow);
  if (lastAscending.length === STAIRCASE_CONFIG.ascendingWindow &&
      lastAscending.filter(t => t.response === "heard").length >= STAIRCASE_CONFIG.requiredAscendingResponses) {
    staircase.completed = true;
    staircase.outcome = "exploratory_2_of_3";
    staircase.level = presentedLevel;
    return staircase;
  }

  if (staircase.trials.length >= STAIRCASE_CONFIG.maxTrials) {
    staircase.completed = true;
    staircase.outcome = "max_trials";
    return staircase;
  }
  staircase.level = Math.min(STAIRCASE_CONFIG.maxLevel,
    Math.max(STAIRCASE_CONFIG.minLevel, presentedLevel + (direction === "down" ? -STAIRCASE_CONFIG.downStep : STAIRCASE_CONFIG.upStep)));
  return staircase;
}

export function staircaseSummary(staircase) {
  return {
    completed: Boolean(staircase?.completed),
    outcome: staircase?.outcome ?? "in_progress",
    trials: staircase?.trials?.length ?? 0,
    finalRelativeLevel: staircase?.completed ? staircase.level : null,
    reversals: staircase?.reversals ?? 0,
    unit: "digital_relative_0_100",
    clinicalInterpretation: null,
    note: "Resultado exploratorio; no equivale a un umbral audiométrico."
  };
}
