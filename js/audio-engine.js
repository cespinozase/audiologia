/**
 * Motor de audio Web Audio API para AUDIOLOGÍA.
 * Basado en patrones abiertos de audiometría web (Aurohear-v2, YourEar, UWAHSLAB, Békésy JS):
 * - Rango dinámico real en dBFS: -108 dBFS (silencio práctico) hasta -14 dBFS (techo seguro).
 * - Conversión exacta: gain = 10^(dBFS / 20), con silencio absoluto por debajo de -108 dBFS.
 * - Curva base perceptual por frecuencia (inspirada en sensibilidad auditiva ISO 226/RETSPL)
 *   cuando no hay calibración biológica, o compensación por frecuencia tras barrido Békésy.
 * - Rampas anti-clic de 25 ms y separación estéreo de canales (OD = +1, OI = -1, ambos = 0).
 * - Los valores siguen siendo exploratorios; NO equivalen a dB HL calibrado en laboratorio.
 */

export const AUDIO_LIMITS = Object.freeze({
  minDbfs: -108,
  maxDbfs: -14,
  minGain: 0.000004, // ~ -108 dBFS
  maxGain: 0.2,      // ~ -14 dBFS (techo conservador seguro)
  minRelativeLevel: 0,
  maxRelativeLevel: 100
});

/**
 * Piso aproximado en dBFS por frecuencia para audífonos estándar sin calibración de laboratorio.
 * Permite que nivel = 0 sea prácticamente inaudible en todas las frecuencias (evita que 0 siga sonando).
 */
export const DEFAULT_PERCEPTUAL_FLOOR_DBFS = Object.freeze({
  125: -76,
  250: -82,
  500: -88,
  750: -92,
  1000: -95,
  1500: -96,
  2000: -96,
  3000: -98,
  4000: -98,
  6000: -92,
  8000: -88,
  10000: -84
});

export function dbfsToGain(dbfs) {
  if (!Number.isFinite(dbfs) || dbfs <= AUDIO_LIMITS.minDbfs) return 0;
  const clamped = Math.min(AUDIO_LIMITS.maxDbfs, dbfs);
  return Math.pow(10, clamped / 20);
}

export function gainToDbfs(gain) {
  if (!Number.isFinite(gain) || gain <= 0) return AUDIO_LIMITS.minDbfs;
  return Math.max(AUDIO_LIMITS.minDbfs, Math.min(AUDIO_LIMITS.maxDbfs, 20 * Math.log10(gain)));
}

/**
 * Obtiene el piso de referencia en dBFS para una frecuencia, usando calibración biológica
 * (si existe) o la curva base perceptual por defecto.
 */
export function getReferenceFloorDbfs(frequencyHz, calibrationProfile = null) {
  const f = Number(frequencyHz) || 1000;
  const refMap = calibrationProfile?.referenceDbfsByFreq;
  if (refMap && typeof refMap === "object") {
    if (Number.isFinite(refMap[f])) return refMap[f];
    const keys = Object.keys(refMap).map(Number).filter(Number.isFinite).sort((a, b) => a - b);
    if (keys.length) {
      let nearest = keys[0];
      for (const k of keys) {
        if (Math.abs(k - f) < Math.abs(nearest - f)) nearest = k;
      }
      if (Number.isFinite(refMap[nearest])) return refMap[nearest];
    }
  }
  if (Number.isFinite(DEFAULT_PERCEPTUAL_FLOOR_DBFS[f])) {
    return DEFAULT_PERCEPTUAL_FLOOR_DBFS[f];
  }
  const keys = Object.keys(DEFAULT_PERCEPTUAL_FLOOR_DBFS).map(Number).sort((a, b) => a - b);
  let nearest = keys[0];
  for (const k of keys) {
    if (Math.abs(k - f) < Math.abs(nearest - f)) nearest = k;
  }
  return DEFAULT_PERCEPTUAL_FLOOR_DBFS[nearest];
}

/**
 * Convierte un nivel relativo (0..100) a ganancia lineal Web Audio.
 * Si se indica frequencyHz y/o calibrationProfile, aplica el piso real en dBFS:
 * - Nivel 0 -> piso de silencio/umbral (~ -95 dBFS o referencia biológica).
 * - Cada +5 unidades -> ~ +4 dB reales.
 * - Techo estricto en -14 dBFS para seguridad auditiva.
 */
export function relativeLevelToGain(level, {
  frequencyHz = 1000,
  calibrationProfile = null,
  minGain = null,
  maxGain = null
} = {}) {
  const clamped = Math.max(AUDIO_LIMITS.minRelativeLevel, Math.min(AUDIO_LIMITS.maxRelativeLevel, Number(level) || 0));
  if (Number.isFinite(minGain) && Number.isFinite(maxGain)) {
    const ratio = clamped / 100;
    return minGain * Math.pow(maxGain / minGain, ratio);
  }
  if (clamped <= 0) {
    // En nivel 0 usamos exactamente el piso en dBFS (o silencio si <= -108)
    return dbfsToGain(getReferenceFloorDbfs(frequencyHz, calibrationProfile) - 4);
  }
  const floorDbfs = getReferenceFloorDbfs(frequencyHz, calibrationProfile);
  const span = Math.max(20, AUDIO_LIMITS.maxDbfs - floorDbfs);
  const targetDbfs = floorDbfs + (clamped / 100) * span;
  return dbfsToGain(targetDbfs);
}

/**
 * Inversa aproximada: ganancia lineal -> nivel relativo 0..100.
 */
export function gainToRelativeLevel(gain, {
  frequencyHz = 1000,
  calibrationProfile = null,
  minGain = null,
  maxGain = null
} = {}) {
  if (Number.isFinite(minGain) && Number.isFinite(maxGain)) {
    const g = Math.max(minGain, Math.min(maxGain, Number(gain) || minGain));
    return Math.round((Math.log(g / minGain) / Math.log(maxGain / minGain)) * 100);
  }
  const dbfs = gainToDbfs(gain);
  const floorDbfs = getReferenceFloorDbfs(frequencyHz, calibrationProfile);
  const span = Math.max(20, AUDIO_LIMITS.maxDbfs - floorDbfs);
  const ratio = (dbfs - floorDbfs) / span;
  return Math.max(0, Math.min(100, Math.round(ratio * 100)));
}

/**
 * Extrae el perfil de referencia por frecuencia (en dBFS) a partir de una traza Békésy
 * usando puntos medios de inversiones (reversals: promedio entre picos y valles) o promedio local.
 */
export function extractBekesyReferenceProfile(trace, targetFreqs = [125, 250, 500, 750, 1000, 1500, 2000, 3000, 4000, 6000, 8000, 10000]) {
  if (!Array.isArray(trace) || trace.length < 2) return {};
  const reversals = [];
  for (let i = 1; i < trace.length; i++) {
    if (Boolean(trace[i].holding) !== Boolean(trace[i - 1].holding)) {
      reversals.push(trace[i]);
    }
  }
  const midpoints = [];
  for (let i = 0; i < reversals.length - 1; i++) {
    midpoints.push({
      freq: Math.sqrt(reversals[i].freq * reversals[i + 1].freq),
      dbfs: (reversals[i].dbfs + reversals[i + 1].dbfs) / 2
    });
  }
  const source = midpoints.length >= 2 ? midpoints : trace;
  const result = {};
  for (const tf of targetFreqs) {
    const logTf = Math.log2(tf);
    const nearby = source.filter((pt) => Math.abs(Math.log2(Math.max(1, pt.freq)) - logTf) <= 0.45);
    if (nearby.length) {
      const avg = nearby.reduce((acc, p) => acc + p.dbfs, 0) / nearby.length;
      result[tf] = Math.max(AUDIO_LIMITS.minDbfs, Math.min(AUDIO_LIMITS.maxDbfs - 15, Number(avg.toFixed(1))));
    }
  }
  return result;
}

export function createAudioEngine() {
  let ctx = null;
  let activeOsc = null;
  let activeGain = null;
  let activePanner = null;
  let pulseTimer = null;

  async function ensureContext() {
    const AudioCtx = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AudioCtx) throw new Error("Web Audio API no disponible en este navegador.");
    if (!ctx) ctx = new AudioCtx();
    if (ctx.state === "suspended") {
      await ctx.resume();
    }
    return ctx;
  }

  function connectPan(audioCtx, node, ear) {
    const pan = ear === "right" ? 1 : ear === "left" ? -1 : 0;
    if (typeof audioCtx.createStereoPanner === "function") {
      const panner = audioCtx.createStereoPanner();
      panner.pan.setValueAtTime(pan, audioCtx.currentTime);
      node.connect(panner);
      panner.connect(audioCtx.destination);
      return panner;
    }
    node.connect(audioCtx.destination);
    return null;
  }

  function stop() {
    if (pulseTimer) {
      clearInterval(pulseTimer);
      pulseTimer = null;
    }
    if (activeGain && ctx) {
      try {
        const now = ctx.currentTime;
        activeGain.gain.cancelScheduledValues(now);
        activeGain.gain.setTargetAtTime(0, now, 0.01);
      } catch {}
    }
    const osc = activeOsc;
    const gain = activeGain;
    const panner = activePanner;
    activeOsc = null;
    activeGain = null;
    activePanner = null;
    if (osc && ctx) {
      try { osc.stop(ctx.currentTime + 0.045); } catch {}
      setTimeout(() => {
        try { osc.disconnect(); } catch {}
        try { gain?.disconnect(); } catch {}
        try { panner?.disconnect(); } catch {}
      }, 75);
    }
  }

  /**
   * Tono continuo controlado directamente en dBFS (para barrido Békésy real hasta silencio).
   */
  async function startContinuousDbfs({ frequencyHz = 125, dbfs = -60, ear = "both" } = {}) {
    stop();
    const audioCtx = await ensureContext();
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(frequencyHz, now);
    const targetGain = dbfsToGain(dbfs);
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(targetGain, now + 0.025);
    const panner = connectPan(audioCtx, gain, ear);
    osc.connect(gain);
    osc.start(now);
    activeOsc = osc;
    activeGain = gain;
    activePanner = panner;
  }

  function updateContinuousDbfs({ frequencyHz, dbfs }) {
    if (!ctx || !activeOsc || !activeGain) return;
    const now = ctx.currentTime;
    if (Number.isFinite(frequencyHz)) {
      activeOsc.frequency.setTargetAtTime(frequencyHz, now, 0.02);
    }
    if (Number.isFinite(dbfs)) {
      activeGain.gain.setTargetAtTime(dbfsToGain(dbfs), now, 0.02);
    }
  }

  /**
   * Tono puro pulsado (380 ms ON / 300 ms OFF) con compensación por frecuencia y calibración biológica.
   */
  async function startPulsed({
    frequencyHz = 1000,
    relativeLevel = 40,
    ear = "right",
    calibrationProfile = null,
    onMs = 380,
    periodMs = 680
  } = {}) {
    stop();
    const audioCtx = await ensureContext();
    const playPulse = () => {
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const levelGain = relativeLevelToGain(relativeLevel, { frequencyHz, calibrationProfile });
      osc.type = "sine";
      osc.frequency.setValueAtTime(frequencyHz, now);
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(levelGain, now + 0.025);
      gain.gain.setValueAtTime(levelGain, now + onMs / 1000 - 0.025);
      gain.gain.linearRampToValueAtTime(0, now + onMs / 1000);
      const panner = connectPan(ctx, gain, ear);
      osc.connect(gain);
      osc.start(now);
      osc.stop(now + onMs / 1000 + 0.02);
      setTimeout(() => {
        try { osc.disconnect(); } catch {}
        try { gain.disconnect(); } catch {}
        try { panner?.disconnect(); } catch {}
      }, onMs + 60);
    };
    playPulse();
    pulseTimer = setInterval(playPulse, periodMs);
  }

  return {
    ensureContext,
    startContinuousDbfs,
    updateContinuousDbfs,
    startPulsed,
    stop
  };
}
