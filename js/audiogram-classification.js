/**
 * Clasificación descriptiva de umbrales tonales por frecuencia.
 * Referencia: Clark (1981), tabla reproducida por ASHA.
 * Solo aplicar a umbrales dB HL obtenidos con cadena calibrada y validada.
 */
export const HEARING_DEGREES = Object.freeze([
  { key: "normal", label: "Normal", min: -10, max: 15 },
  { key: "slight", label: "Leve / ligera", min: 15, max: 25, minExclusive: true },
  { key: "mild", label: "Leve", min: 25, max: 40, minExclusive: true },
  { key: "moderate", label: "Moderada", min: 40, max: 55, minExclusive: true },
  { key: "moderately_severe", label: "Moderadamente severa", min: 55, max: 70, minExclusive: true },
  { key: "severe", label: "Severa", min: 70, max: 90, minExclusive: true },
  { key: "profound", label: "Profunda", min: 90, max: 120, minExclusive: true }
]);

export function classifyThresholdDbHL(value) {
  if (typeof value !== "number" || !Number.isFinite(value) || value < -10 || value > 120) {
    return null;
  }
  return HEARING_DEGREES.find((degree) =>
    degree.minExclusive
      ? value > degree.min && value <= degree.max
      : value >= degree.min && value <= degree.max
  )?.key ?? null;
}
