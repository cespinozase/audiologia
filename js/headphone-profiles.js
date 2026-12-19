/**
 * Gestor local de perfiles de calibración biológica por modelo de audífono.
 * Reglas de acceso y prioridad:
 * 1. Distingue estrictamente perfiles calibrados por una persona con audición normal conocida
 *    ("normal_hearing_reference") frente a perfiles personales ("self_reference").
 * 2. Al detectar automáticamente un dispositivo de salida (Bluetooth/USB) vía enumerateDevices(),
 *    prioriza siempre perfiles "normal_hearing_reference" sobre "self_reference".
 * 3. Ignora etiquetas genéricas ("default", "communications", "auriculares", "headphones") para
 *    no asignar erróneamente un perfil a un audífono cableado diferente.
 * 4. Ningún perfil biológico sustituye una calibración electroacústica ISO 389-1 de laboratorio.
 */

export const HEADPHONE_PROFILES_KEY = "audiologia.headphone-profiles.v1";
export const ACTIVE_PROFILE_ID_KEY = "audiologia.active-headphone-profile-id.v1";

const GENERIC_LABELS = new Set([
  "",
  "default",
  "communications",
  "predeterminado",
  "altavoces",
  "speakers",
  "headphones",
  "auriculares",
  "headset",
  "audio output"
]);

export function normalizeDeviceLabel(label) {
  return String(label ?? "")
    .toLowerCase()
    .replace(/^(default|communications|predeterminado)\s*-\s*/i, "")
    .replace(/\([^)]*\)/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function isSpecificDeviceLabel(label) {
  const norm = normalizeDeviceLabel(label);
  return norm.length >= 3 && !GENERIC_LABELS.has(norm);
}

export function readHeadphoneProfiles(storage = globalThis.localStorage) {
  try {
    const parsed = JSON.parse(storage?.getItem(HEADPHONE_PROFILES_KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveHeadphoneProfile({
  modelName,
  deviceLabel = "",
  calibratedBy = "normal_hearing_reference",
  calibratorName = "",
  volumeNote = "50%",
  referenceDbfsByFreq = {},
  pointsCount = 0
}, storage = globalThis.localStorage) {
  const cleanName = String(modelName ?? "").trim();
  if (!cleanName) throw new Error("Ingresa el modelo o nombre del audífono.");
  if (!referenceDbfsByFreq || typeof referenceDbfsByFreq !== "object" || !Object.keys(referenceDbfsByFreq).length) {
    throw new Error("No hay datos de calibración por frecuencia para guardar.");
  }
  const safeType = calibratedBy === "normal_hearing_reference" ? "normal_hearing_reference" : "self_reference";
  const profiles = readHeadphoneProfiles(storage);
  const profile = {
    id: globalThis.crypto?.randomUUID?.() ?? `hp-${Date.now()}`,
    modelName: cleanName,
    deviceLabel: String(deviceLabel ?? "").trim(),
    calibratedBy: safeType,
    calibratorName: String(calibratorName ?? "").trim(),
    volumeNote: String(volumeNote ?? "50%").trim() || "50%",
    referenceDbfsByFreq,
    pointsCount: Number(pointsCount) || 0,
    completed: true,
    isElectroacousticCalibration: false,
    savedAt: new Date().toISOString()
  };
  profiles.unshift(profile);
  storage?.setItem(HEADPHONE_PROFILES_KEY, JSON.stringify(profiles.slice(0, 30)));
  storage?.setItem(ACTIVE_PROFILE_ID_KEY, profile.id);
  return profile;
}

export function deleteHeadphoneProfile(profileId, storage = globalThis.localStorage) {
  if (!storage) return false;
  const profiles = readHeadphoneProfiles(storage);
  const next = profiles.filter((p) => p.id !== profileId);
  storage.setItem(HEADPHONE_PROFILES_KEY, JSON.stringify(next));
  if (storage.getItem(ACTIVE_PROFILE_ID_KEY) === profileId) {
    storage.removeItem(ACTIVE_PROFILE_ID_KEY);
  }
  return next.length !== profiles.length;
}

export function getActiveProfileId(storage = globalThis.localStorage) {
  try { return storage?.getItem(ACTIVE_PROFILE_ID_KEY) || ""; } catch { return ""; }
}

export function setActiveProfileId(profileId, storage = globalThis.localStorage) {
  if (!storage) return;
  if (!profileId) storage.removeItem(ACTIVE_PROFILE_ID_KEY);
  else storage.setItem(ACTIVE_PROFILE_ID_KEY, String(profileId));
}

export function getActiveHeadphoneProfile(storage = globalThis.localStorage) {
  const id = getActiveProfileId(storage);
  if (!id) return null;
  return readHeadphoneProfiles(storage).find((p) => p.id === id) || null;
}

/**
 * Empareja los dispositivos de salida detectados con perfiles guardados.
 * Regla de prioridad:
 * 1) Coincidencia específica en perfiles calibrados por persona con audición normal ("normal_hearing_reference").
 * 2) Solo si no hay perfil de persona sana, considera "self_reference".
 * 3) Nunca auto-asigna etiquetas genéricas ("default", "auriculares", etc.).
 */
export function matchHeadphoneProfile(profiles, detectedLabels = []) {
  if (!Array.isArray(profiles) || !profiles.length || !Array.isArray(detectedLabels)) return null;
  const specificLabels = detectedLabels
    .filter(isSpecificDeviceLabel)
    .map(normalizeDeviceLabel);
  if (!specificLabels.length) return null;

  const matches = (profile) => {
    const pLabel = normalizeDeviceLabel(profile.deviceLabel);
    const pModel = normalizeDeviceLabel(profile.modelName);
    return specificLabels.some((det) =>
      (pLabel && isSpecificDeviceLabel(pLabel) && (det === pLabel || det.includes(pLabel) || pLabel.includes(det))) ||
      (pModel && isSpecificDeviceLabel(pModel) && (det === pModel || det.includes(pModel) || pModel.includes(det)))
    );
  };

  const normalMatch = profiles.find((p) => p.calibratedBy === "normal_hearing_reference" && matches(p));
  if (normalMatch) return normalMatch;
  return profiles.find((p) => matches(p)) || null;
}

/**
 * Consulta dispositivos de salida de audio disponibles en el navegador.
 * Si requestPermission=true, solicita permiso temporal de audio (sin grabar) para desbloquear
 * los nombres reales de dispositivos Bluetooth/USB y libera el stream inmediatamente.
 */
export async function detectAudioOutputLabels({ requestPermission = false } = {}) {
  const mediaDevices = globalThis.navigator?.mediaDevices;
  if (!mediaDevices?.enumerateDevices) return [];
  if (requestPermission && mediaDevices.getUserMedia) {
    try {
      const stream = await mediaDevices.getUserMedia({ audio: true, video: false });
      stream.getTracks().forEach((t) => t.stop());
    } catch {
      // Si el usuario rechaza permiso, continuamos listando lo que exponga el navegador
    }
  }
  try {
    const devices = await mediaDevices.enumerateDevices();
    return devices
      .filter((d) => d.kind === "audiooutput" && d.label)
      .map((d) => d.label.trim());
  } catch {
    return [];
  }
}
