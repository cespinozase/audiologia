/**
 * Motor de audio Web Audio API para AUDIOLOGÍA.
 * Basado en repositorios abiertos de audiometría web (Aurohear-v2, YourEar, UWAHSLAB, ISO 8253-1):
 * - Escala exacta 1:1 en dB: cada unidad de nivel equivale exactamente a 1.0 dB de variación.
 * - Referencia digital común a todas las frecuencias para no aplicar compensaciones espectrales
 *   inventadas como si fueran RETSPL. Sin calibración electroacústica, el nivel es solo relativo.
 * - Ventana coseno elevado (Hann) de 35 ms en ataque y caída para eliminar cualquier clic ("tic-tic").
 * - Detención limpia con breve pausa antes de un nuevo pulso para garantizar simetría exacta
 *   entre pasadas ascendentes y descendentes.
 * - Techo de seguridad en -14 dBFS. Los valores siguen siendo exploratorios (no ISO 389-1 de laboratorio).
 */

export const AUDIO_LIMITS = Object.freeze({
  minDbfs: -114,
  maxDbfs: -14,
  minGain: 0,
  maxGain: 0.2,
  minRelativeLevel: 0,
  maxRelativeLevel: 100
});

/**
 * Referencia digital común (dBFS) para todas las frecuencias. No representa RETSPL ni dB HL.
 * El nivel 0 se implementa como silencio digital; la salida acústica depende del dispositivo.
 */
export const DEFAULT_PERCEPTUAL_FLOOR_DBFS = Object.freeze({
  125: -114,
  250: -114,
  500: -114,
  750: -114,
  1000: -114,
  1500: -114,
  2000: -114,
  3000: -114,
  4000: -114,
  6000: -114,
  8000: -114,
  10000: -114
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

export function getReferenceFloorDbfs(frequencyHz, calibrationProfile = null) {
  const f = Number(frequencyHz) || 1000;
  // Los barridos biológicos guardados no son calibración electroacústica y no deben
  // compensar automáticamente la respuesta por frecuencia.
  const refMap = calibrationProfile?.isElectroacousticCalibration === true
    ? calibrationProfile.referenceDbfsByFreq
    : null;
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
 * Escala exacta 1:1 en dB:
 *   targetDbfs = referenceFloorDbfs(freq) + level
 * - A nivel <= 0 sin calibración: ganancia estrictamente 0 (silencio absoluto, sin "tic-tic").
 * - Cada cambio de +5 o -5 cambia exactamente 5.0 dB de forma 100% simétrica.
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
  if (clamped <= 0) return 0;
  const floorDbfs = getReferenceFloorDbfs(frequencyHz, calibrationProfile);
  const targetDbfs = Math.min(AUDIO_LIMITS.maxDbfs, floorDbfs + clamped);
  return dbfsToGain(targetDbfs);
}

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
  if (!Number.isFinite(gain) || gain <= 0) return 0;
  const dbfs = gainToDbfs(gain);
  const floorDbfs = getReferenceFloorDbfs(frequencyHz, calibrationProfile);
  return Math.max(0, Math.min(100, Math.round(dbfs - floorDbfs)));
}

/**
 * Extrae el perfil de referencia por frecuencia (en dBFS) a partir de una traza Békésy
 * usando puntos medios de inversiones (reversals: promedio entre picos y valles).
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
    const nearby = source.filter((pt) => Math.abs(Math.log2(Math.max(1, pt.freq)) - logTf) <= 0.42);
    if (nearby.length) {
      const avg = nearby.reduce((acc, p) => acc + p.dbfs, 0) / nearby.length;
      result[tf] = Math.max(AUDIO_LIMITS.minDbfs, Math.min(-35, Number(avg.toFixed(1))));
    }
  }
  return result;
}

/**
 * Genera curva Hann (coseno elevado) de subida o bajada para eliminar clics espectrales ("tic-tic").
 */
function buildHannCurve(peakGain, rising = true, steps = 32) {
  const arr = new Float32Array(steps);
  for (let i = 0; i < steps; i++) {
    const t = i / (steps - 1);
    const w = 0.5 * (1 - Math.cos(Math.PI * (rising ? t : 1 - t)));
    arr[i] = peakGain * w;
  }
  return arr;
}

export function createAudioEngine() {
  let ctx = null;
  let activeOsc = null;
  let activeGain = null;
  let activePanner = null;
  let pulseTimer = null;
  let startDelayTimer = null;
  let activePulseNodes = new Set();
  let pulseEndTimers = new Set();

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
    if (startDelayTimer) {
      clearTimeout(startDelayTimer);
      startDelayTimer = null;
    }
    if (pulseTimer) {
      clearInterval(pulseTimer);
      pulseTimer = null;
    }
    for (const item of activePulseNodes) {
      try {
        if (ctx) {
          item.gain.gain.cancelScheduledValues(ctx.currentTime);
          item.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.008);
          item.osc.stop(ctx.currentTime + 0.03);
        }
      } catch {}
    }
    activePulseNodes.clear();
    for (const timer of pulseEndTimers) clearTimeout(timer);
    pulseEndTimers.clear();

    if (activeGain && ctx) {
      try {
        const now = ctx.currentTime;
        activeGain.gain.cancelScheduledValues(now);
        activeGain.gain.setTargetAtTime(0, now, 0.012);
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

  async function startContinuousDbfs({ frequencyHz = 125, dbfs = -78, ear = "both" } = {}) {
    stop();
    const audioCtx = await ensureContext();
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(frequencyHz, now);
    const targetGain = dbfsToGain(dbfs);
    gain.gain.setValueAtTime(0, now);
    if (targetGain > 0) {
      gain.gain.setValueCurveAtTime(buildHannCurve(targetGain, true), now, 0.035);
    }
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
      activeOsc.frequency.setTargetAtTime(frequencyHz, now, 0.025);
    }
    if (Number.isFinite(dbfs)) {
      activeGain.gain.setTargetAtTime(dbfsToGain(dbfs), now, 0.025);
    }
  }

  /**
   * Tono puro pulsado con ventana Hann de 35 ms (cero clics) y silencio estricto cuando gain == 0.
   * Introduce una pausa limpia de 55 ms al cambiar de nivel para que subida y bajada sean idénticas.
   */
  async function startPulsed({
    frequencyHz = 1000,
    relativeLevel = 30,
    ear = "right",
    calibrationProfile = null,
    onMs = 420,
    periodMs = 740,
    onPulseStart = null,
    onPulseEnd = null
  } = {}) {
    stop();
    const audioCtx = await ensureContext();
    const levelGain = relativeLevelToGain(relativeLevel, { frequencyHz, calibrationProfile });
    // Si el nivel resulta en ganancia 0 (ej. 0 dB), NO crear ni disparar oscilador -> cero "tic-tic"
    if (levelGain <= 0) return;

    const riseS = 0.035;
    const durS = onMs / 1000;
    const riseCurve = buildHannCurve(levelGain, true);
    const fallCurve = buildHannCurve(levelGain, false);

    const playPulse = () => {
      if (!ctx) return;
      if (typeof onPulseStart === "function") onPulseStart();
      const now = ctx.currentTime + 0.005;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(frequencyHz, now);
      gain.gain.setValueAtTime(0, now);
      gain.gain.setValueCurveAtTime(riseCurve, now, riseS);
      gain.gain.setValueAtTime(levelGain, now + riseS);
      gain.gain.setValueCurveAtTime(fallCurve, now + durS - riseS, riseS);
      const panner = connectPan(ctx, gain, ear);
      osc.connect(gain);
      osc.start(now);
      osc.stop(now + durS + 0.015);
      const handle = { osc, gain, panner };
      activePulseNodes.add(handle);
      const endTimer = setTimeout(() => {
        pulseEndTimers.delete(endTimer);
        if (typeof onPulseEnd === "function") onPulseEnd();
        activePulseNodes.delete(handle);
        try { osc.disconnect(); } catch {}
        try { gain.disconnect(); } catch {}
        try { panner?.disconnect(); } catch {}
      }, onMs);
      pulseEndTimers.add(endTimer);
    };

    startDelayTimer = setTimeout(() => {
      startDelayTimer = null;
      playPulse();
      pulseTimer = setInterval(playPulse, periodMs);
    }, 55);
  }

  return {
    ensureContext,
    startContinuousDbfs,
    updateContinuousDbfs,
    startPulsed,
    stop
  };
}
