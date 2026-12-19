/**
 * Núcleo de dominio audiológico (prototipo).
 * No genera niveles dB HL ni estima umbrales clínicos.
 */
export const TEST_FREQUENCIES_HZ = Object.freeze([250, 500, 1000, 2000, 3000, 4000, 6000, 8000]);
export const EXTENDED_FREQUENCIES_HZ = Object.freeze([125, 250, 500, 1000, 1500, 2000, 3000, 4000, 6000, 8000, 10000]);
export const EARS = Object.freeze(["right", "left"]);
export const VALIDITY_STATES = Object.freeze([
  "demo",
  "exploratory",
  "calibrated_pending_validation",
  "clinically_validated"
]);
export const PROTOCOL_VERSION = "exploratory-v2";

// Envolvente digital experimental: no representa dB SPL ni dB HL.
export const EXPLORATORY_STIMULUS = Object.freeze({
  startGain: 0.018,
  floorGain: 0.0001,
  attenuationDbPerSecond: 12
});

export function calculateExploratoryGain(elapsedMs, {
  startGain = EXPLORATORY_STIMULUS.startGain,
  floorGain = EXPLORATORY_STIMULUS.floorGain,
  attenuationDbPerSecond = EXPLORATORY_STIMULUS.attenuationDbPerSecond
} = {}) {
  if (![elapsedMs, startGain, floorGain, attenuationDbPerSecond].every(Number.isFinite)
    || elapsedMs < 0 || startGain <= 0 || floorGain <= 0
    || floorGain > startGain || attenuationDbPerSecond <= 0) {
    throw new Error("Parámetros de envolvente no válidos.");
  }
  const elapsedSeconds = elapsedMs / 1000;
  const gain = startGain * Math.pow(10, -(attenuationDbPerSecond * elapsedSeconds) / 20);
  return Math.max(floorGain, gain);
}

export function calculateExploratoryFadeDurationMs({
  startGain = EXPLORATORY_STIMULUS.startGain,
  floorGain = EXPLORATORY_STIMULUS.floorGain,
  attenuationDbPerSecond = EXPLORATORY_STIMULUS.attenuationDbPerSecond
} = {}) {
  if (![startGain, floorGain, attenuationDbPerSecond].every(Number.isFinite)
    || startGain <= 0 || floorGain <= 0 || floorGain > startGain
    || attenuationDbPerSecond <= 0) {
    throw new Error("Parámetros de duración de envolvente no válidos.");
  }
  return 20 * Math.log10(startGain / floorGain) / attenuationDbPerSecond * 1000;
}

export function createSession({
  participantName = "",
  age = null,
  modality = "pure_tone_exploratory",
  validityState = "exploratory",
  audioPreparation = null,
  ambientNoise = null,
  observations = ""
} = {}) {
  const safeValidity = VALIDITY_STATES.includes(validityState) ? validityState : "exploratory";
  return {
    id: globalThis.crypto?.randomUUID?.() ?? `session-${Date.now()}`,
    createdAt: new Date().toISOString(),
    protocolVersion: PROTOCOL_VERSION,
    modality: String(modality || "pure_tone_exploratory"),
    validityState: safeValidity,
    participant: {
      name: String(participantName).trim(),
      age: Number.isInteger(Number(age)) && Number(age) >= 1 && Number(age) <= 120 ? Number(age) : null
    },
    status: "in_progress",
    calibration: { status: "not_calibrated", reference: null },
    audioPreparation: audioPreparation && typeof audioPreparation === "object" ? audioPreparation : null,
    ambientNoise: ambientNoise && typeof ambientNoise === "object" ? ambientNoise : null,
    observations: String(observations ?? "").trim(),
    device: {
      userAgent: globalThis.navigator?.userAgent ?? "unknown",
      audioOutput: "not_verified"
    },
    incidents: [],
    responses: []
  };
}

export function recordSessionIncident(session, {
  type = "general",
  message = "",
  ear = null,
  frequencyHz = null,
  metadata = null
} = {}) {
  if (!session || typeof session !== "object") {
    throw new Error("Sesión no válida para registrar incidencia.");
  }
  if (!Array.isArray(session.incidents)) session.incidents = [];
  const incident = {
    id: globalThis.crypto?.randomUUID?.() ?? `incident-${session.incidents.length + 1}`,
    type: String(type || "general"),
    message: String(message || "").trim(),
    ear: EARS.includes(ear) ? ear : null,
    frequencyHz: TEST_FREQUENCIES_HZ.includes(Number(frequencyHz)) ? Number(frequencyHz) : null,
    metadata: metadata && typeof metadata === "object" ? metadata : null,
    recordedAt: new Date().toISOString()
  };
  session.incidents.push(incident);
  return incident;
}

export function recordResponse(session, {
  ear, frequencyHz, response, stimulusId = null, latencyMs = null, perceptionOnsetMs = null, digitalGainAtPerception = null, digitalGainAtRelease = null, relativeLevel = null, stimulusStartedAt = null, perceptionOnsetAt = null, stimulusEndedAt = null, responseDetail = null, thresholdProtocol = null
}) {
  if (!session || session.status !== "in_progress") {
    throw new Error("La sesión no está activa.");
  }
  if (!EARS.includes(ear)) throw new Error("Oído no válido.");
  const allowedFreqs = session.modality === "pure_tone_complete" ? EXTENDED_FREQUENCIES_HZ : TEST_FREQUENCIES_HZ;
  if (!allowedFreqs.includes(Number(frequencyHz))) {
    throw new Error("Frecuencia fuera de la secuencia definida.");
  }
  if (!["heard", "not_heard", "invalid"].includes(response)) {
    throw new Error("Respuesta no válida.");
  }
  if (session.responses.some(item => item.ear === ear && Number(item.frequencyHz) === Number(frequencyHz))) {
    throw new Error("Ya existe una respuesta para este oído y frecuencia.");
  }
  const entry = {
    id: globalThis.crypto?.randomUUID?.() ?? `response-${session.responses.length + 1}`,
    ear,
    frequencyHz: Number(frequencyHz),
    response,
    stimulusId,
    latencyMs: Number.isFinite(latencyMs) && latencyMs >= 0 ? latencyMs : null,
    perceptionOnsetMs: Number.isFinite(perceptionOnsetMs) && perceptionOnsetMs >= 0 ? perceptionOnsetMs : null,
    digitalGainAtPerception: Number.isFinite(digitalGainAtPerception) && digitalGainAtPerception >= 0 ? digitalGainAtPerception : null,
    digitalGainAtRelease: Number.isFinite(digitalGainAtRelease) && digitalGainAtRelease >= 0 ? digitalGainAtRelease : null,
    relativeLevel: Number.isFinite(relativeLevel) && relativeLevel >= 0 && relativeLevel <= 100 ? Math.round(relativeLevel) : null,
    stimulusStartedAt: typeof stimulusStartedAt === "string" ? stimulusStartedAt : null,
    perceptionOnsetAt: typeof perceptionOnsetAt === "string" ? perceptionOnsetAt : null,
    stimulusEndedAt: typeof stimulusEndedAt === "string" ? stimulusEndedAt : null,
    responseDetail: typeof responseDetail === "string" ? responseDetail : null,
    thresholdProtocol: thresholdProtocol && typeof thresholdProtocol === "object" ? thresholdProtocol : null,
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
  const frequencies = session.modality === "pure_tone_complete" ? EXTENDED_FREQUENCIES_HZ : TEST_FREQUENCIES_HZ;
  const expected = EARS.length * frequencies.length;
  const uniquePoints = new Set(session.responses.map(item => `${item.ear}:${Number(item.frequencyHz)}`));
  if (session.responses.length !== expected || uniquePoints.size !== expected ||
      session.responses.some(item => !EARS.includes(item.ear) || !frequencies.includes(Number(item.frequencyHz))) ||
      session.responses.some(item => item.response === "invalid")) {
    throw new Error("No se puede cerrar una sesión incompleta o con ensayos inválidos.");
  }
  session.status = "completed";
  session.completedAt = new Date().toISOString();
  return session;
}
