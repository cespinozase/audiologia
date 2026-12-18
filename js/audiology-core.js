/**
 * Núcleo de dominio audiológico (prototipo).
 * No genera niveles dB HL ni estima umbrales clínicos.
 */
export const TEST_FREQUENCIES_HZ = Object.freeze([250, 500, 1000, 2000, 3000, 4000, 6000, 8000]);
export const EARS = Object.freeze(["left", "right"]);

export function createSession({ participantName = "", age = null } = {}) {
  return {
    id: globalThis.crypto?.randomUUID?.() ?? `session-${Date.now()}`,
    createdAt: new Date().toISOString(),
    participant: {
      name: String(participantName).trim(),
      age: Number.isInteger(Number(age)) && Number(age) > 0 ? Number(age) : null
    },
    status: "in_progress",
    calibration: { status: "not_calibrated", reference: null },
    device: {
      userAgent: globalThis.navigator?.userAgent ?? "unknown",
      audioOutput: "not_verified"
    },
    responses: []
  };
}

export function recordResponse(session, {
  ear, frequencyHz, response, stimulusId = null, latencyMs = null
}) {
  if (!session || session.status !== "in_progress") {
    throw new Error("La sesión no está activa.");
  }
  if (!EARS.includes(ear)) throw new Error("Oído no válido.");
  if (!TEST_FREQUENCIES_HZ.includes(Number(frequencyHz))) {
    throw new Error("Frecuencia fuera de la secuencia definida.");
  }
  if (!["heard", "not_heard", "invalid"].includes(response)) {
    throw new Error("Respuesta no válida.");
  }
  const entry = {
    id: globalThis.crypto?.randomUUID?.() ?? `response-${session.responses.length + 1}`,
    ear,
    frequencyHz: Number(frequencyHz),
    response,
    stimulusId,
    latencyMs: Number.isFinite(latencyMs) && latencyMs >= 0 ? latencyMs : null,
    recordedAt: new Date().toISOString(),
    interpretation: "exploratory_only"
  };
  session.responses.push(entry);
  return entry;
}

export function completeSession(session) {
  if (!session || session.status !== "in_progress") {
    throw new Error("La sesión no está activa.");
  }
  session.status = "completed";
  session.completedAt = new Date().toISOString();
  return session;
}
