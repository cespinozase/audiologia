import { EARS, TEST_FREQUENCIES_HZ, EXTENDED_FREQUENCIES_HZ } from "./audiology-core.js";

/**
 * Comprueba integridad y completitud del registro exploratorio.
 * No estima umbrales ni interpreta la capacidad auditiva.
 */
export function assessSessionQuality(session) {
  if (!session || !Array.isArray(session.responses)) {
    return {
      status: "no_session",
      expectedResponses: EARS.length * TEST_FREQUENCIES_HZ.length,
      recordedResponses: 0,
      missingPoints: EARS.flatMap(ear => TEST_FREQUENCIES_HZ.map(frequencyHz => ({ ear, frequencyHz }))),
      duplicatePoints: [],
      invalidResponses: [],
      metadataWarnings: ["No existe una sesión con respuestas para evaluar."]
    };
  }

  const frequencies = session.modality === "pure_tone_complete" ? EXTENDED_FREQUENCIES_HZ : TEST_FREQUENCIES_HZ;
  const expected = EARS.length * frequencies.length;
  const counts = new Map();
  const invalidResponses = [];
  const metadataWarnings = [];
  for (const [index, response] of session.responses.entries()) {
    const key = `${response?.ear}:${Number(response?.frequencyHz)}`;
    counts.set(key, (counts.get(key) ?? 0) + 1);
    if (!EARS.includes(response?.ear) ||
        !frequencies.includes(Number(response?.frequencyHz)) ||
        !["heard", "not_heard", "invalid"].includes(response?.response)) {
      invalidResponses.push({ index, reason: "invalid_response_record" });
    }
    if (response?.response === "invalid") {
      invalidResponses.push({ index, reason: "interrupted_trial" });
    }
    if (!Number.isFinite(response?.latencyMs) || response.latencyMs < 0) {
      metadataWarnings.push(`Respuesta ${index + 1}: latencia ausente o no válida.`);
    }
    if (!Number.isFinite(response?.digitalGainAtRelease) || response.digitalGainAtRelease < 0) {
      metadataWarnings.push(`Respuesta ${index + 1}: nivel digital al liberar ausente o no válido.`);
    }
  }

  const missingPoints = [];
  const duplicatePoints = [];
  for (const ear of EARS) {
    for (const frequencyHz of frequencies) {
      const count = counts.get(`${ear}:${frequencyHz}`) ?? 0;
      if (count === 0) missingPoints.push({ ear, frequencyHz });
      if (count > 1) duplicatePoints.push({ ear, frequencyHz, count });
    }
  }

  const complete = session.status === "completed" &&
    session.responses.length === expected &&
    missingPoints.length === 0 &&
    duplicatePoints.length === 0 &&
    invalidResponses.length === 0 &&
    metadataWarnings.length === 0;

  let status = "incomplete";
  if (complete) status = "complete";
  else if (duplicatePoints.length || invalidResponses.length || metadataWarnings.length) status = "review_required";

  return {
    status,
    expectedResponses: expected,
    recordedResponses: session.responses.length,
    missingPoints,
    duplicatePoints,
    invalidResponses,
    metadataWarnings,
    note: "Control de integridad del registro; no constituye control de validez clínica ni confirma umbrales auditivos."
  };
}
