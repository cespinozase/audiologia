/**
 * Monitor experimental de ruido ambiental basado en micrófono integrado.
 * Calcula únicamente nivel relativo en dBFS (decibelios respecto a escala completa digital).
 * NO equivale a un sonómetro calibrado ni entrega dB SPL.
 * Nunca graba ni almacena audio ambiental.
 */

export const AMBIENT_NOISE_CONFIG = Object.freeze({
  highNoiseDbfs: -38,
  cautionNoiseDbfs: -48,
  minDbfs: -100,
  maxDbfs: 0
});

export function calculateRmsDbfs(samples) {
  if (!samples || typeof samples.length !== "number" || samples.length === 0) {
    return AMBIENT_NOISE_CONFIG.minDbfs;
  }
  let sumSquares = 0;
  let validCount = 0;
  for (let i = 0; i < samples.length; i++) {
    const v = Number(samples[i]);
    if (Number.isFinite(v)) {
      sumSquares += v * v;
      validCount += 1;
    }
  }
  if (validCount === 0) return AMBIENT_NOISE_CONFIG.minDbfs;
  const rms = Math.sqrt(sumSquares / validCount);
  if (rms <= 1e-5) return AMBIENT_NOISE_CONFIG.minDbfs;
  const dbfs = 20 * Math.log10(rms);
  return Math.max(
    AMBIENT_NOISE_CONFIG.minDbfs,
    Math.min(AMBIENT_NOISE_CONFIG.maxDbfs, Number(dbfs.toFixed(1)))
  );
}

export function classifyAmbientNoiseDbfs(dbfs, config = AMBIENT_NOISE_CONFIG) {
  const value = Number.isFinite(dbfs) ? dbfs : config.minDbfs;
  if (value >= config.highNoiseDbfs) {
    return {
      level: "high",
      label: "Ruido ambiental elevado",
      guidance: "El ruido del entorno puede afectar la percepción. Se recomienda pausar, buscar un lugar más tranquilo o repetir el ensayo.",
      dbfs: value,
      unit: "dBFS_relative",
      isCalibratedSpl: false
    };
  }
  if (value >= config.cautionNoiseDbfs) {
    return {
      level: "caution",
      label: "Ruido ambiental moderado",
      guidance: "Se detecta sonido de fondo. Intenta reducir ruidos cercanos antes de continuar.",
      dbfs: value,
      unit: "dBFS_relative",
      isCalibratedSpl: false
    };
  }
  return {
    level: "acceptable",
    label: "Ambiente aparentemente tranquilo",
    guidance: "Nivel relativo bajo (referencia orientativa en dBFS; no sustituye un sonómetro calibrado).",
    dbfs: value,
    unit: "dBFS_relative",
    isCalibratedSpl: false
  };
}

export function createAmbientNoiseMonitor({ onUpdate, onError, intervalMs = 350 } = {}) {
  let stream = null;
  let audioCtx = null;
  let source = null;
  let analyser = null;
  let timer = null;
  let running = false;

  async function start() {
    if (running) return true;
    if (!globalThis.navigator?.mediaDevices?.getUserMedia) {
      const err = new Error("Este navegador no permite acceso al micrófono para el indicador de ruido.");
      onError?.(err);
      return false;
    }
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false
        },
        video: false
      });
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      audioCtx = new AudioCtx();
      source = audioCtx.createMediaStreamSource(stream);
      analyser = audioCtx.createAnalyser();
      analyser.fftSize = 2048;
      source.connect(analyser);

      const buffer = new Float32Array(analyser.fftSize);
      running = true;

      const sample = () => {
        if (!running || !analyser) return;
        analyser.getFloatTimeDomainData(buffer);
        const dbfs = calculateRmsDbfs(buffer);
        const assessment = classifyAmbientNoiseDbfs(dbfs);
        onUpdate?.(assessment);
      };

      sample();
      timer = setInterval(sample, intervalMs);
      return true;
    } catch (err) {
      stop();
      onError?.(err);
      return false;
    }
  }

  function stop() {
    running = false;
    if (timer) {
      clearInterval(timer);
      timer = null;
    }
    if (source) {
      try { source.disconnect(); } catch {}
      source = null;
    }
    analyser = null;
    if (audioCtx) {
      try { audioCtx.close(); } catch {}
      audioCtx = null;
    }
    if (stream) {
      try { stream.getTracks().forEach(t => t.stop()); } catch {}
      stream = null;
    }
  }

  return {
    start,
    stop,
    isRunning: () => running
  };
}
