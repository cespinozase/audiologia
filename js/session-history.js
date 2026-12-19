/**
 * Historial local de sesiones exploratorias.
 * No sincroniza con otros dispositivos ni sustituye una base de datos segura.
 */
export const SESSION_HISTORY_KEY = "audiologia.session-history.v1";

export function readSessionHistory(storage = globalThis.localStorage) {
  try {
    const parsed = JSON.parse(storage?.getItem(SESSION_HISTORY_KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveSessionToHistory(session, storage = globalThis.localStorage) {
  if (!session || typeof session.id !== "string" || !Array.isArray(session.responses)) {
    throw new Error("Sesión no válida para guardar.");
  }
  if (!storage) throw new Error("Almacenamiento local no disponible.");
  const history = readSessionHistory(storage);
  const index = history.findIndex(item => item.id === session.id);
  const snapshot = structuredClone(session);
  snapshot.persistence = "local_browser_only";
  if (index >= 0) history[index] = snapshot;
  else history.unshift(snapshot);
  storage.setItem(SESSION_HISTORY_KEY, JSON.stringify(history.slice(0, 100)));
  return snapshot;
}

export function deleteSessionFromHistory(sessionId, storage = globalThis.localStorage) {
  if (!storage) return false;
  const history = readSessionHistory(storage);
  const next = history.filter(item => item.id !== sessionId);
  storage.setItem(SESSION_HISTORY_KEY, JSON.stringify(next));
  return next.length !== history.length;
}
