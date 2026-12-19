import { TEST_FREQUENCIES_HZ, EXTENDED_FREQUENCIES_HZ } from "./audiology-core.js";
import { assessSessionQuality } from "./session-quality.js";
import { modalityLabel, getResponseRelativeLevel } from "./report-builder.js";

/**
 * Configuración desacoplada del número de WhatsApp de destino.
 * Dejar vacío hasta definir el número final (ej. "51999999999").
 */
export const WHATSAPP_CONFIG = Object.freeze({
  destinationPhone: ""
});

export function normalizeWhatsAppPhone(phone) {
  return String(phone ?? "").replace(/\D+/g, "");
}

function responseLabel(entry) {
  if (!entry) return "Sin registro";
  const lvl = getResponseRelativeLevel(entry);
  if (entry.response === "heard") {
    return lvl !== null ? `Percibido (nivel rel. ${lvl})` : "Percibió el tono";
  }
  if (entry.response === "not_heard") {
    return "Sin percepción hasta límite seguro";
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

  const frequencies = session.modality === "pure_tone_complete" ? EXTENDED_FREQUENCIES_HZ : TEST_FREQUENCIES_HZ;
  const formatEar = (ear) => frequencies.map((freq) => {
    const entry = session.responses.find((r) => r.ear === ear && Number(r.frequencyHz) === freq);
    return `- ${freq} Hz: ${responseLabel(entry)}`;
  });

  const qualityText = quality.status === "complete"
    ? `Completo (${quality.recordedResponses}/${quality.expectedResponses} puntos)`
    : `Parcial (${quality.recordedResponses}/${quality.expectedResponses} puntos)`;

  const lines = [
    "INFORME AUDITIVO EXPLORATORIO — AUDIOLOGÍA",
    `Fecha: ${dateText}`,
    participantLine,
    `Modalidad: ${modalityLabel(session.modality)}`,
    `Estado: ${qualityText} · Validez: ${session.validityState || "exploratory"}`,
    "",
    "OÍDO DERECHO (OD):",
    ...formatEar("right"),
    "",
    "OÍDO IZQUIERDO (OI):",
    ...formatEar("left"),
    "",
    "AVISO: Resultado exploratorio en nivel relativo (NO es audiometría clínica ni dB HL). Si guardaste el informe PDF desde «Imprimir / Guardar PDF», puedes adjuntarlo en este chat."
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

/**
 * Intenta compartir el archivo HTML/informe directamente usando Web Share API (móviles compatibles);
 * si el navegador no soporta compartir archivos, abre WhatsApp (wa.me) con el resumen estructurado.
 */
export async function shareReportViaWhatsApp(session, reportHtml, {
  destinationPhone = WHATSAPP_CONFIG.destinationPhone,
  quality = assessSessionQuality(session)
} = {}) {
  const summaryText = buildWhatsAppSummaryText(session, quality);
  if (typeof File !== "undefined" && globalThis.navigator?.canShare && globalThis.navigator?.share && reportHtml) {
    try {
      const file = new File(
        [reportHtml],
        `informe-audiologia-${(session.id || "sesion").slice(0, 8)}.html`,
        { type: "text/html" }
      );
      if (navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: "Informe Auditivo Exploratorio — AUDIOLOGÍA",
          text: summaryText,
          files: [file]
        });
        return { method: "web_share_file" };
      }
    } catch (err) {
      if (err?.name === "AbortError") return { method: "cancelled" };
    }
  }
  const url = buildWhatsAppShareUrl(session, { destinationPhone, quality });
  globalThis.open?.(url, "_blank", "noopener,noreferrer");
  return { method: "wa_me_text", url };
}
