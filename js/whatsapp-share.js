import { TEST_FREQUENCIES_HZ } from "./audiology-core.js";
import { assessSessionQuality } from "./session-quality.js";

/**
 * Configuración desacoplada del número de WhatsApp de destino.
 * Dejar vacío hasta que el responsable del proyecto defina el número final.
 * Cuando se configure (ej. "51999999999", con código de país sin "+"),
 * el enlace wa.me dirigirá el resumen a ese número sin modificar el algoritmo de prueba.
 */
export const WHATSAPP_CONFIG = Object.freeze({
  destinationPhone: ""
});

export function normalizeWhatsAppPhone(phone) {
  return String(phone ?? "").replace(/\D+/g, "");
}

function responseLabel(entry) {
  if (!entry) return "Sin registro";
  if (entry.responseDetail === "perception_interval_recorded") {
    return "Percibió el tono (inicio y fin registrados)";
  }
  if (entry.responseDetail === "perceived_at_digital_floor") {
    return "Percibió el tono hasta el límite digital";
  }
  if (entry.response === "heard") {
    return "Percibió el tono";
  }
  if (entry.response === "not_heard") {
    return "Sin percepción al límite digital";
  }
  return "Ensayo no válido";
}

export function buildWhatsAppSummaryText(session, quality = assessSessionQuality(session)) {
  if (!session || !Array.isArray(session.responses)) {
    throw new Error("No hay una sesión válida para compartir por WhatsApp.");
  }
  const dateText = new Date(session.completedAt || session.createdAt || Date.now()).toLocaleString("es-PE");
  const participantLine = session.participant?.name
    ? `Participante: ${session.participant.name}${session.participant?.age ? ` (${session.participant.age} años)` : ""}`
    : "Participante: No indicado (uso sin registro)";

  const formatEar = (ear) => TEST_FREQUENCIES_HZ.map((freq) => {
    const entry = session.responses.find((r) => r.ear === ear && Number(r.frequencyHz) === freq);
    return `- ${freq} Hz: ${responseLabel(entry)}`;
  });

  const qualityText = quality.status === "complete"
    ? `Registro íntegro (${quality.recordedResponses}/${quality.expectedResponses} puntos)`
    : quality.status === "review_required"
      ? `Requiere revisión (${quality.recordedResponses}/${quality.expectedResponses} puntos)`
      : `Incompleto (${quality.recordedResponses}/${quality.expectedResponses} puntos)`;

  const lines = [
    "RESULTADO DE EVALUACIÓN AUDITIVA EXPLORATORIA — AUDIOLOGÍA",
    `Fecha: ${dateText}`,
    participantLine,
    `Modalidad: ${session.modality === "pure_tone_exploratory" ? "Prueba tonal exploratoria (16 puntos)" : (session.modality || "Prueba tonal exploratoria")}`,
    `Estado de integridad: ${qualityText}`,
    `Estado de validez: ${session.validityState || "exploratory"} (no calibrado electroacústicamente)`,
    "",
    "OÍDO DERECHO (OD):",
    ...formatEar("right"),
    "",
    "OÍDO IZQUIERDO (OI):",
    ...formatEar("left"),
    "",
    "AVISO IMPORTANTE:",
    "Este resumen refleja respuestas exploratorias con ganancia digital relativa. No equivale a una audiometría clínica en dB HL ni sustituye evaluación profesional."
  ];

  return lines.join("\n");
}

export function buildWhatsAppShareUrl(session, {
  destinationPhone = WHATSAPP_CONFIG.destinationPhone,
  quality = assessSessionQuality(session)
} = {}) {
  const text = buildWhatsAppSummaryText(session, quality);
  const digits = normalizeWhatsAppPhone(destinationPhone);
  const base = digits ? `https://wa.me/${digits}` : "https://wa.me/";
  return `${base}?text=${encodeURIComponent(text)}`;
}
