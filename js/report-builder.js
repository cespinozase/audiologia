import { TEST_FREQUENCIES_HZ, EXTENDED_FREQUENCIES_HZ, EXPLORATORY_STIMULUS } from "./audiology-core.js";
import { assessSessionQuality } from "./session-quality.js";

export const ALL_DISPLAY_FREQUENCIES_HZ = EXTENDED_FREQUENCIES_HZ;

export function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[ch]));
}

export function modalityLabel(modality) {
  if (modality === "pure_tone_complete") return "Prueba tonal extendida (exploratoria)";
  if (modality === "simplified_quick") return "Prueba tonal simplificada (exploratoria)";
  return "Prueba tonal exploratoria";
}

export function getResponseRelativeLevel(entry) {
  if (!entry) return null;
  if (Number.isFinite(entry.relativeLevel)) return Math.max(0, Math.min(100, Number(entry.relativeLevel)));
  const rawGain = entry.digitalGainAtRelease ?? entry.digitalGainAtPerception;
  if (Number.isFinite(rawGain)) {
    const min = EXPLORATORY_STIMULUS.floorGain;
    const max = EXPLORATORY_STIMULUS.startGain;
    const clamped = Math.max(min, Math.min(max, rawGain));
    return Math.round((Math.log(clamped / min) / Math.log(max / min)) * 100);
  }
  return null;
}

export function describeResponseDetail(entry) {
  if (!entry) return "Sin registro";
  const lvl = getResponseRelativeLevel(entry);
  if (entry.responseDetail === "barely_heard_confirmed") {
    return `Apenas percibido (nivel rel. ${lvl ?? "—"})`;
  }
  if (entry.responseDetail === "quick_heard") {
    return `Percibido en prueba rápida (nivel rel. ${lvl ?? "—"})`;
  }
  if (entry.responseDetail === "perception_interval_recorded") {
    return "Indicó percepción y soltó al dejar de percibir";
  }
  if (entry.responseDetail === "perceived_at_digital_floor") {
    return "Seguía percibiendo al límite digital";
  }
  if (entry.responseDetail === "no_response_at_max_output") return "Sin respuesta al máximo nivel digital disponible (sin umbral numérico)";
  if (entry.responseDetail === "variable_responses") return "Respuestas variables: no se confirmó un umbral reproducible";
  if (entry.responseDetail === "threshold_inconclusive") return "Secuencia inconclusa: umbral no confirmado";
  if (entry.responseDetail === "no_perception_at_digital_floor" || entry.response === "not_heard") {
    return "Sin percepción hasta el límite seguro";
  }
  if (entry.response === "heard") return `Percibió el tono${lvl !== null ? ` (nivel rel. ${lvl})` : ""}`;
  return "Ensayo no válido";
}

export function getSessionFrequencies(session) {
  const responses = Array.isArray(session?.responses) ? session.responses : [];
  if (session?.modality === "pure_tone_complete") return [...EXTENDED_FREQUENCIES_HZ];
  const hasExtended = responses.some((r) => !TEST_FREQUENCIES_HZ.includes(Number(r.frequencyHz)));
  if (hasExtended) return [...EXTENDED_FREQUENCIES_HZ];
  return [...TEST_FREQUENCIES_HZ];
}

/**
 * Construye el SVG del audiograma exploratorio con los datos REALES de la sesión.
 * No dibuja franjas clínicas: el eje vertical contiene únicamente niveles digitales relativos.
 */
export function buildExploratoryAudiogramSvg(session, { theme = "dark" } = {}) {
  const responses = Array.isArray(session?.responses) ? session.responses : [];
  const freqs = getSessionFrequencies(session);
  const x0 = 100;
  const x1 = 950;
  const y0 = 62;
  const y1 = 485;
  const xs = freqs.map((_, i) => x0 + (i * (x1 - x0)) / Math.max(1, freqs.length - 1));

  const colors = theme === "light"
    ? {
      bg: "#ffffff",
      grid: "#cbd5e1",
      gridSub: "#e2e8f0",
      text: "#0f172a",
      muted: "#475569",
      right: "#dc2626",
      left: "#2563eb",
      circleFill: "#ffffff"
    }
    : {
      bg: "#091725",
      grid: "#2c465e",
      gridSub: "#1f3447",
      text: "#e2eef8",
      muted: "#94abc0",
      right: "#ff5c6c",
      left: "#5ea8ff",
      circleFill: "#091725"
    };

  const yOf = (val) => y0 + (Math.max(0, Math.min(100, val)) / 100) * (y1 - y0);

  const parts = [];
  parts.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1050 570" role="img" aria-label="Audiograma exploratorio por frecuencia y oído" style="width:100%;height:auto;display:block;background:${colors.bg};border-radius:10px">`);
  parts.push(`<text x="525" y="30" fill="${colors.text}" text-anchor="middle" font-size="16" font-family="system-ui,Arial,sans-serif" font-weight="700">AUDIOGRAMA EXPLORATORIO · FRECUENCIA (Hz)</text>`);

  // Bandas cromáticas orientativas de nivel digital relativo (NO son grados de audición).
  const relativeBands = [
    { from: 0, to: 33.3, fill: "#22c55e", label: "NIVEL REL. BAJO" },
    { from: 33.3, to: 66.7, fill: "#eab308", label: "NIVEL REL. MEDIO" },
    { from: 66.7, to: 100, fill: "#ef4444", label: "NIVEL REL. ALTO" }
  ];
  for (const band of relativeBands) {
    const top = yOf(band.from);
    const bottom = yOf(band.to);
    parts.push(`<rect x="${x0}" y="${top.toFixed(1)}" width="${x1 - x0}" height="${(bottom - top).toFixed(1)}" fill="${band.fill}" opacity="0.10"/>`);
    parts.push(`<text x="${x1 - 5}" y="${((top + bottom) / 2 + 3).toFixed(1)}" fill="${colors.text}" text-anchor="end" font-size="8.5" opacity="0.65" font-family="system-ui,Arial,sans-serif">${band.label}</text>`);
  }


  for (let lvl = 0; lvl <= 100; lvl += 10) {
    const y = yOf(lvl);
    const major = lvl % 20 === 0;
    parts.push(`<line x1="${x0}" y1="${y.toFixed(1)}" x2="${x1}" y2="${y.toFixed(1)}" stroke="${major ? colors.grid : colors.gridSub}" stroke-width="${major ? 1.2 : 0.8}"/>`);
    parts.push(`<text x="${x0 - 10}" y="${(y + 4).toFixed(1)}" fill="${colors.muted}" text-anchor="end" font-size="11" font-family="system-ui,Arial,sans-serif">${lvl}</text>`);
  }

  parts.push(`<text x="25" y="${((y0 + y1) / 2).toFixed(1)}" fill="${colors.muted}" text-anchor="middle" font-size="11" font-family="system-ui,Arial,sans-serif" transform="rotate(-90 22 ${((y0 + y1) / 2).toFixed(1)})">Nivel relativo (0–100 · NO equivale a dB HL)</text>`);

  xs.forEach((x, i) => {
    parts.push(`<line x1="${x.toFixed(1)}" y1="${y0}" x2="${x.toFixed(1)}" y2="${y1}" stroke="${colors.gridSub}" stroke-width="1"/>`);
    const label = freqs[i] >= 1000 ? `${freqs[i] / 1000}k` : String(freqs[i]);
    parts.push(`<text x="${x.toFixed(1)}" y="${y1 + 22}" fill="${colors.text}" text-anchor="middle" font-size="13" font-family="system-ui,Arial,sans-serif" font-weight="600">${label}</text>`);
  });

  parts.push(`<text x="525" y="550" fill="${colors.muted}" text-anchor="middle" font-size="11" font-family="system-ui,Arial,sans-serif">Bandas de color = nivel digital relativo; no indican audición normal ni grados de pérdida</text>`);

  for (const ear of ["right", "left"]) {
    const color = ear === "right" ? colors.right : colors.left;
    const data = freqs
      .map((f) => responses.find((r) => r.ear === ear && Number(r.frequencyHz) === f && r.response !== "invalid"))
      .filter(Boolean);
    let segment = [];
    const segments = [];
    for (const item of data) {
      const value = getResponseRelativeLevel(item);
      if (value === null) {
        if (segment.length > 1) segments.push(segment);
        segment = [];
      } else {
        segment.push(`${xs[freqs.indexOf(Number(item.frequencyHz))].toFixed(1)},${yOf(value).toFixed(1)}`);
      }
    }
    if (segment.length > 1) segments.push(segment);
    for (const points of segments) {
      parts.push(`<polyline points="${points.join(" ")}" fill="none" stroke="${color}" stroke-width="3" opacity="0.94"/>`);
    }

    for (const r of data) {
      const x = xs[freqs.indexOf(Number(r.frequencyHz))];
      const numericLevel = getResponseRelativeLevel(r);
      if (numericLevel === null) {
        parts.push(`<text x="${x.toFixed(1)}" y="${(y1 + 18).toFixed(1)}" fill="${color}" text-anchor="middle" font-size="14" font-weight="800">NR</text>`);
        continue;
      }
      const y = yOf(numericLevel);
      const opacity = r.response === "heard" ? "1" : "0.45";
      if (ear === "right") {
        parts.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="7.5" fill="${colors.circleFill}" stroke="${color}" stroke-width="3" opacity="${opacity}"/>`);
      } else {
        parts.push(`<line x1="${(x - 7.5).toFixed(1)}" y1="${(y - 7.5).toFixed(1)}" x2="${(x + 7.5).toFixed(1)}" y2="${(y + 7.5).toFixed(1)}" stroke="${color}" stroke-width="3" opacity="${opacity}"/>`);
        parts.push(`<line x1="${(x + 7.5).toFixed(1)}" y1="${(y - 7.5).toFixed(1)}" x2="${(x - 7.5).toFixed(1)}" y2="${(y + 7.5).toFixed(1)}" stroke="${color}" stroke-width="3" opacity="${opacity}"/>`);
      }
    }
  }

  parts.push("</svg>");
  return parts.join("");
}

export function buildJsonExportPayload(session, quality = assessSessionQuality(session)) {
  return {
    exportedAt: new Date().toISOString(),
    application: "AUDIOLOGÍA",
    clinicalNotice: "Registro exploratorio basado en nivel digital relativo. No calibrado electroacústicamente, no expresa dB HL ni constituye diagnóstico clínico.",
    validityState: session?.validityState || "exploratory",
    quality,
    session
  };
}

/**
 * Calcula el promedio exploratorio relativo en 500, 1000, 2000 y 4000 Hz por oído (no es PTA clínico dB HL).
 */
export function computeExploratoryFourFreqAverage(session, ear) {
  const target = [500, 1000, 2000, 4000];
  const responses = Array.isArray(session?.responses) ? session.responses : [];
  const vals = target
    .map((f) => responses.find((r) => r.ear === ear && Number(r.frequencyHz) === f && r.response !== "invalid"))
    .map((r) => getResponseRelativeLevel(r))
    .filter((v) => v !== null);
  if (!vals.length) return null;
  return Number((vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(1));
}

/**
 * Informe comparativo A4 responsive que incluye AMBOS gráficos y tablas:
 * Audiometría Completa + Audiometría Simplificada en un solo documento imprimible/PDF.
 */
export function buildComparativeReportHtml(completeSession, quickSession) {
  const nowText = new Date().toLocaleString("es-PE");
  const buildSection = (title, session) => {
    if (!session) {
      return `<div class="box" style="margin-bottom:14px"><h3>${escapeHtml(title)}</h3><p>No existe todavía una evaluación guardada de esta modalidad.</p></div>`;
    }
    const svg = buildExploratoryAudiogramSvg(session, { theme: "light" });
    const freqs = getSessionFrequencies(session);
    const responses = Array.isArray(session.responses) ? session.responses : [];
    const avgOd = computeExploratoryFourFreqAverage(session, "right");
    const avgOi = computeExploratoryFourFreqAverage(session, "left");
    const rows = freqs.map((freq) => {
      const od = responses.find((r) => r.ear === "right" && Number(r.frequencyHz) === freq);
      const oi = responses.find((r) => r.ear === "left" && Number(r.frequencyHz) === freq);
      const odLvl = getResponseRelativeLevel(od);
      const oiLvl = getResponseRelativeLevel(oi);
      return `<tr><td><b>${freq} Hz</b></td><td style="text-align:center">${odLvl !== null ? odLvl : "—"}</td><td style="text-align:center">${oiLvl !== null ? oiLvl : "—"}</td></tr>`;
    }).join("");
    const dateStr = new Date(session.completedAt || session.createdAt).toLocaleString("es-PE");
    const calibration = session.calibration?.reference;
    const calibrationText = calibration ? `${calibration.calibratedBy === "normal_hearing_reference" ? "Referencia de audición normal" : "Referencia personal"} · ${calibration.modelName || "Audífono sin nombre"} · Volumen ${calibration.volumeNote || "no indicado"}` : "Sin perfil de referencia guardado";
    return `
      <div class="section-block">
        <h2>${escapeHtml(title)}</h2>
        <div class="sub-meta">Fecha: ${escapeHtml(dateStr)} · Perfil aplicado: ${escapeHtml(calibrationText)} · Promedio rel. (500–4k Hz): <b>OD ${avgOd ?? "—"}</b> · <b>OI ${avgOi ?? "—"}</b></div>
        <div class="chart-box">
          ${svg}
          <div class="legend">
            <span><b style="color:#dc2626">○</b> Oído derecho (OD)</span>
            <span><b style="color:#2563eb">×</b> Oído izquierdo (OI)</span>
          </div>
        </div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Frecuencia</th><th style="text-align:center">Nivel OD (rel.)</th><th style="text-align:center">Nivel OI (rel.)</th></tr></thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
      </div>`;
  };

  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Informe Comparativo · AUDIOLOGÍA</title>
<style>
@page{size:A4 portrait;margin:11mm}
*{box-sizing:border-box}
body{font:13px/1.45 "Segoe UI",system-ui,Arial,sans-serif;color:#0f172a;background:#f1f5f9;margin:0;padding:12px}
.sheet{max-width:860px;margin:0 auto;background:#fff;padding:20px 24px;border-radius:10px;box-shadow:0 6px 24px rgba(15,23,42,.08)}
.header{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;border-bottom:2px solid #0f4c5c;padding-bottom:10px;margin-bottom:12px}
.header h1{margin:0;font-size:18px;color:#0f4c5c}
.warning{padding:9px 12px;background:#fff7e6;border:1px solid #d97706;border-radius:7px;margin:0 0 14px;color:#78350f;font-size:11.5px}
.section-block{margin-bottom:18px;break-inside:avoid}
.section-block h2{margin:0 0 3px;font-size:15px;color:#0f4c5c}
.sub-meta{font-size:11.5px;color:#475569;margin-bottom:8px}
.chart-box{border:1px solid #cbd5e1;border-radius:8px;padding:8px;margin-bottom:8px;background:#fff}
.legend{display:flex;justify-content:center;gap:20px;font-size:11.5px;margin-top:4px;color:#334155}
.table-wrap{overflow-x:auto}
table{width:100%;border-collapse:collapse;font-size:11.5px}
th,td{padding:5px 8px;border:1px solid #cbd5e1;text-align:left}
th{background:#f1f5f9}
.toolbar{max-width:860px;margin:0 auto 10px;display:flex;justify-content:flex-end;gap:10px;flex-wrap:wrap}
.toolbar button{padding:9px 16px;border-radius:8px;border:1px solid #0f4c5c;background:#0f4c5c;color:#fff;cursor:pointer;font-weight:600;font-size:13px}
.toolbar button.sec{background:#fff;color:#0f4c5c}
@media (max-width:640px){body{padding:6px;background:#fff}.sheet{padding:12px;box-shadow:none}.toolbar button{flex:1}}
@media print{body{background:#fff;padding:0}.sheet{box-shadow:none;padding:0;max-width:none}.toolbar{display:none}}
</style>
</head>
<body>
<div class="toolbar">
  <button type="button" onclick="window.print()">Imprimir / Guardar PDF Comparativo</button>
  <button type="button" class="sec" onclick="window.close()">Cerrar</button>
</div>
<div class="sheet">
  <div class="header">
    <div>
      <h1>AUDIOLOGÍA — Comparación de audiometrías por perfil de referencia</h1>
      <div style="font-size:11.5px;color:#475569">Generado el ${escapeHtml(nowText)}</div>
    </div>
  </div>
  <div class="warning">
    <b>AVISO IMPORTANTE:</b> Evaluación exploratoria con niveles digitales relativos. El nivel es digital relativo y no equivale a dB HL. No sustituye una audiometría clínica ni constituye diagnóstico médico.
  </div>
  ${buildSection("1. Audiometría A", completeSession)}
  ${buildSection("2. Audiometría B", quickSession)}
</div>
</body>
</html>`;
}

/**
 * Informe A4 responsive: se lee cómodo a ancho completo en celular y se encuadra perfecto en A4 al imprimir/PDF.
 */
export function buildPrintableReportHtml(session, quality = assessSessionQuality(session)) {
  const dateText = new Date(session?.completedAt || session?.createdAt || Date.now()).toLocaleString("es-PE");
  const svg = buildExploratoryAudiogramSvg(session, { theme: "light" });
  const responses = Array.isArray(session?.responses) ? session.responses : [];
  const freqs = getSessionFrequencies(session);

  const rows = freqs.map((freq) => {
    const od = responses.find((item) => item.ear === "right" && Number(item.frequencyHz) === freq);
    const oi = responses.find((item) => item.ear === "left" && Number(item.frequencyHz) === freq);
    const odLvl = getResponseRelativeLevel(od);
    const oiLvl = getResponseRelativeLevel(oi);
    return `<tr>
      <td><b>${freq} Hz</b></td>
      <td>${escapeHtml(describeResponseDetail(od))}</td>
      <td style="text-align:center">${odLvl !== null ? odLvl : "—"}</td>
      <td>${escapeHtml(describeResponseDetail(oi))}</td>
      <td style="text-align:center">${oiLvl !== null ? oiLvl : "—"}</td>
    </tr>`;
  });

  const calibration = session?.calibration?.reference;
  const calBadge = calibration
    ? `Perfil aplicado: ${calibration.calibratedBy === "normal_hearing_reference" ? "referencia de audición normal" : "referencia personal"} · ${calibration.modelName || "audífono sin nombre"} · volumen ${calibration.volumeNote || "no indicado"} (ajuste digital experimental, no calibración acústica)`
    : "Sin perfil de referencia (evaluación exploratoria)";

  const participantName = session?.participant?.name || "Anónimo (sin registro)";
  const participantAge = session?.participant?.age ? `${session.participant.age} años` : "No indicada";
  const incidents = Array.isArray(session?.incidents) ? session.incidents : [];
  const incidentsHtml = incidents.length
    ? `<div class="box" style="margin-top:12px"><h3>Incidencias registradas</h3><ul>${incidents.map((i) => `<li><b>${escapeHtml(i.type)}</b>: ${escapeHtml(i.message)}</li>`).join("")}</ul></div>`
    : "";

  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Informe Auditivo Exploratorio · AUDIOLOGÍA</title>
<style>
@page{size:A4 portrait;margin:12mm}
*{box-sizing:border-box}
body{font:13px/1.48 "Segoe UI",system-ui,Arial,sans-serif;color:#0f172a;background:#f1f5f9;margin:0;padding:14px}
.sheet{max-width:860px;margin:0 auto;background:#ffffff;padding:22px 24px;border-radius:10px;box-shadow:0 6px 24px rgba(15,23,42,.08)}
.header{display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap;border-bottom:2px solid #0f4c5c;padding-bottom:10px;margin-bottom:14px}
.header h1{margin:0;font-size:19px;color:#0f4c5c}
.header .sub{font-size:12px;color:#475569;margin-top:2px}
.header .meta{font-size:11.5px;color:#334155;text-align:right}
.warning{padding:10px 12px;background:#fff7e6;border:1px solid #d97706;border-radius:7px;margin:0 0 12px;color:#78350f;font-size:11.5px}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:12px}
.box{border:1px solid #cbd5e1;border-radius:7px;padding:10px 12px;background:#f8fafc;break-inside:avoid}
.box h3{margin:0 0 5px;font-size:11.5px;color:#0f4c5c;text-transform:uppercase;letter-spacing:.04em}
.box p{margin:3px 0;font-size:12px}
.chart-box{border:1px solid #cbd5e1;border-radius:8px;padding:10px;margin-bottom:12px;background:#ffffff;break-inside:avoid}
.legend{display:flex;justify-content:center;gap:22px;flex-wrap:wrap;font-size:12px;margin-top:6px;color:#334155}
.table-wrap{overflow-x:auto;-webkit-overflow-scrolling:touch}
table{width:100%;border-collapse:collapse;font-size:12px;margin-top:6px;min-width:480px}
th,td{padding:7px 8px;border:1px solid #cbd5e1;text-align:left}
th{background:#f1f5f9;color:#0f172a;font-weight:700}
tr{break-inside:avoid}
.footer-note{margin-top:14px;font-size:11px;color:#64748b;text-align:center;border-top:1px solid #e2e8f0;padding-top:8px}
.toolbar{max-width:860px;margin:0 auto 12px;display:flex;justify-content:flex-end;gap:10px;flex-wrap:wrap}
.toolbar button{padding:9px 16px;border-radius:8px;border:1px solid #0f4c5c;background:#0f4c5c;color:#fff;cursor:pointer;font-weight:600;font-size:13px}
.toolbar button.sec{background:#fff;color:#0f4c5c}
@media (max-width:640px){
  body{padding:6px;background:#fff}
  .sheet{padding:12px;box-shadow:none;border-radius:0}
  .header .meta{text-align:left}
  .grid{grid-template-columns:1fr}
  .toolbar{justify-content:stretch}
  .toolbar button{flex:1}
}
@media print{body{background:#fff;padding:0}.sheet{box-shadow:none;padding:0;max-width:none}.toolbar{display:none}.table-wrap{overflow:visible}table{min-width:0}}
</style>
</head>
<body>
<div class="toolbar">
  <button type="button" onclick="window.print()">Imprimir / Guardar como PDF</button>
  <button type="button" class="sec" onclick="window.close()">Cerrar</button>
</div>
<div class="sheet">
  <div class="header">
    <div>
      <h1>AUDIOLOGÍA — Informe de Evaluación Auditiva</h1>
      <div class="sub">${escapeHtml(modalityLabel(session?.modality))} · Protocolo ${escapeHtml(session?.protocolVersion || "exploratory-v2")}</div>
    </div>
    <div class="meta">
      <b>Fecha:</b> ${escapeHtml(dateText)}<br>
      <b>Validez:</b> ${escapeHtml(session?.validityState || "exploratory")}
    </div>
  </div>

  <div class="warning">
    <b>AVISO IMPORTANTE:</b> Este documento corresponde a una evaluación exploratoria con niveles digitales relativos. <b>No es una audiometría clínica ni constituye diagnóstico médico</b>. El nivel mostrado no equivale a dB HL.
  </div>

  <div class="grid">
    <div class="box">
      <h3>Datos del participante</h3>
      <p><b>Nombre:</b> ${escapeHtml(participantName)}</p>
      <p><b>Edad:</b> ${escapeHtml(participantAge)}</p>
      <p><b>Puntos registrados:</b> ${responses.length} (${escapeHtml(quality.status === "complete" ? "Completo" : "Parcial / Revisión")})</p>
    </div>
    <div class="box">
      <h3>Estado técnico y condiciones</h3>
      <p><b>Calibración:</b> ${escapeHtml(calBadge)}</p>
      <p><b>Calibración electroacústica:</b> No calibrado</p>
      <p><b>Observaciones:</b> ${escapeHtml(session?.observations || "Ninguna")}</p>
    </div>
  </div>

  <div class="chart-box">
    ${svg}
    <div class="legend">
      <span><b style="color:#dc2626">○</b> Oído derecho (OD)</span>
      <span><b style="color:#2563eb">×</b> Oído izquierdo (OI)</span>
    </div>
  </div>

  <h3 style="margin:8px 0 4px;font-size:12px;color:#0f4c5c;text-transform:uppercase">Resultados por frecuencia</h3>
  <div class="table-wrap">
    <table>
      <thead>
        <tr>
          <th>Frecuencia</th>
          <th>Oído derecho (OD)</th>
          <th style="text-align:center">Nivel OD</th>
          <th>Oído izquierdo (OI)</th>
          <th style="text-align:center">Nivel OI</th>
        </tr>
      </thead>
      <tbody>${rows.join("")}</tbody>
    </table>
  </div>

  ${incidentsHtml}

  <div class="footer-note">
    Generado localmente por AUDIOLOGÍA · Sin registro ni almacenamiento en servidores externos · Uso exclusivamente exploratorio.
  </div>
</div>
</body>
</html>`;
}
