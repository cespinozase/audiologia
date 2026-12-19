/**
 * Motor de audio Web Audio API para AUDIOLOGÍA.
 * - Garantiza rampas suaves anti-clic (attack/release de 20 ms).
 * - Soporta paneo estéreo (OD = +1, OI = -1, ambos = 0) con degradación segura.
 * - Mapea niveles relativos (0–100) a ganancias digitales audibles y seguras (techo <= 0.16).
 * - Los valores son relativos/exploratorios; NO equivalen a dB HL ni dB SPL calibrados.
 */

export const AUDIO_LIMITS = Object.freeze({
  minGain: 0.0004,
  maxGain: 0.16,
  minRelativeLevel: 0,
  maxRelativeLevel: 100
});

/**
 * Convierte un nivel relativo (0 = muy suave, 100 = techo seguro) a ganancia lineal Web Audio.
 */
export function relativeLevelToGain(level, {
  minGain = AUDIO_LIMITS.minGain,
  maxGain = AUDIO_LIMITS.maxGain
} = {}) {
  const clamped = Math.max(AUDIO_LIMITS.minRelativeLevel, Math.min(AUDIO_LIMITS.maxRelativeLevel, Number(level) || 0));
  const ratio = clamped / 100;
  return minGain * Math.pow(maxGain / minGain, ratio);
}

/**
 * Inversa aproximada: ganancia lineal -> nivel relativo 0..100.
 */
export function gainToRelativeLevel(gain, {
  minGain = AUDIO_LIMITS.minGain,
  maxGain = AUDIO_LIMITS.maxGain
} = {}) {
  const g = Math.max(minGain, Math.min(maxGain, Number(gain) || minGain));
  const ratio = Math.log(g / minGain) / Math.log(maxGain / minGain);
  return Math.round(ratio * 100);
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
        activeGain.gain.setTargetAtTime(0.00001, now, 0.01);
      } catch {}
    }
    const osc = activeOsc;
    const gain = activeGain;
    const panner = activePanner;
    activeOsc = null;
    activeGain = null;
    activePanner = null;
    if (osc && ctx) {
      try { osc.stop(ctx.currentTime + 0.04); } catch {}
      setTimeout(() => {
        try { osc.disconnect(); } catch {}
        try { gain?.disconnect(); } catch {}
        try { panner?.disconnect(); } catch {}
      }, 70);
    }
  }

  /**
   * Inicia un tono continuo con frecuencia y ganancia actualizables en tiempo real (ideal para calibración Békésy).
   */
  async function startContinuous({ frequencyHz = 125, relativeLevel = 35, ear = "both" } = {}) {
    stop();
    const audioCtx = await ensureContext();
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(frequencyHz, now);
    const targetGain = relativeLevelToGain(relativeLevel);
    gain.gain.setValueAtTime(0.00001, now);
    gain.gain.linearRampToValueAtTime(targetGain, now + 0.025);
    const panner = connectPan(audioCtx, gain, ear);
    osc.connect(gain);
    osc.start(now);
    activeOsc = osc;
    activeGain = gain;
    activePanner = panner;
  }

  function updateContinuous({ frequencyHz, relativeLevel }) {
    if (!ctx || !activeOsc || !activeGain) return;
    const now = ctx.currentTime;
    if (Number.isFinite(frequencyHz)) {
      activeOsc.frequency.setTargetAtTime(frequencyHz, now, 0.02);
    }
    if (Number.isFinite(relativeLevel)) {
      activeGain.gain.setTargetAtTime(relativeLevelToGain(relativeLevel), now, 0.02);
    }
  }

  /**
   * Reproduce un tono puro pulsado (ej. 350 ms ON / 250 ms OFF) como en audiómetro de tonos puros.
   */
  async function startPulsed({ frequencyHz = 1000, relativeLevel = 45, ear = "right", onMs = 380, periodMs = 680 } = {}) {
    stop();
    const audioCtx = await ensureContext();
    const playPulse = () => {
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const levelGain = relativeLevelToGain(relativeLevel);
      osc.type = "sine";
      osc.frequency.setValueAtTime(frequencyHz, now);
      gain.gain.setValueAtTime(0.00001, now);
      gain.gain.linearRampToValueAtTime(levelGain, now + 0.02);
      gain.gain.setValueAtTime(levelGain, now + onMs / 1000 - 0.025);
      gain.gain.linearRampToValueAtTime(0.00001, now + onMs / 1000);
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

  /**
   * Tono con rampa ascendente suave para la prueba simplificada (empieza suave y sube hasta techo seguro).
   */
  async function startAscendingTone({ frequencyHz = 1000, ear = "right", durationMs = 5500, startLevel = 12, endLevel = 92 } = {}) {
    stop();
    const audioCtx = await ensureContext();
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(frequencyHz, now);
    const gStart = relativeLevelToGain(startLevel);
    const gEnd = relativeLevelToGain(endLevel);
    gain.gain.setValueAtTime(0.00001, now);
    gain.gain.linearRampToValueAtTime(gStart, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(gEnd, now + 0.03 + durationMs / 1000);
    const panner = connectPan(audioCtx, gain, ear);
    osc.connect(gain);
    osc.start(now);
    activeOsc = osc;
    activeGain = gain;
    activePanner = panner;
  }

  return {
    ensureContext,
    startContinuous,
    updateContinuous,
    startPulsed,
    startAscendingTone,
    stop
  };
}
