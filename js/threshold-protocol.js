/**
 * Secuencia exploratoria inspirada en el método ascendente 10 abajo / 5 arriba.
 * Los pasos son unidades digitales relativas, NO dB HL.
 * Requiere dos ascensos concordantes en el mismo nivel para cerrar un punto.
 */
export function createThresholdTracker(startLevel = 50) {
  const level = Math.max(10, Math.min(90, Number(startLevel) || 50));
  return { level, phase: "descending", candidateLevels: [], trials: 0, finished: false, result: null };
}

export function answerThresholdTrial(state, heard) {
  if (!state || state.finished) throw new Error("La secuencia de umbral ya terminó.");
  const next = { ...state, candidateLevels: [...state.candidateLevels], trials: state.trials + 1 };
  if (next.trials > 30) {
    next.finished = true;
    next.result = { status: "inconclusive", level: null, candidateLevels: next.candidateLevels };
    return next;
  }

  if (next.phase === "descending") {
    if (heard) {
      if (next.level <= 0) {
        next.finished = true;
        next.result = { status: "heard_at_digital_floor", level: 0, candidateLevels: next.candidateLevels };
      } else {
        next.level = Math.max(0, next.level - 10);
      }
      return next;
    }
    next.phase = "ascending";
    next.level = Math.min(100, next.level + 5);
    if (next.level >= 100) {
      next.finished = true;
      next.result = { status: "no_response_at_max_output", level: null, candidateLevels: next.candidateLevels };
    }
    return next;
  }

  if (heard) {
    next.candidateLevels.push(next.level);
    const sameLevelCount = next.candidateLevels.filter((value) => value === next.level).length;
    if (sameLevelCount >= 2) {
      next.finished = true;
      next.result = { status: "threshold_found", level: next.level, candidateLevels: next.candidateLevels };
      return next;
    }
    if (next.level <= 0) {
      next.finished = true;
      next.result = { status: "heard_at_digital_floor", level: 0, candidateLevels: next.candidateLevels };
      return next;
    }
    next.phase = "descending";
    next.level = Math.max(0, next.level - 10);
    return next;
  }

  next.level = Math.min(100, next.level + 5);
  if (next.level >= 100) {
    next.finished = true;
    next.result = { status: "no_response_at_max_output", level: null, candidateLevels: next.candidateLevels };
  }
  return next;
}
