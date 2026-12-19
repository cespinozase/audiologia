import { TEST_FREQUENCIES_HZ, EXPLORATORY_STIMULUS } from "./audiology-core.js";
import { assessSessionQuality } from "./session-quality.js";
import { gainToRelativeLevel } from "./audio-engine.js";

export const ALL_DISPLAY_FREQUENCIES_HZ = Object.freeze([125, 250, 500, 1000, 1500, 2000, 3000, 4000, 6000, 8000]);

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
  if (modality === "pure_tone_complete") return "Audiometría completa de tonos puros (exploratoria)";
  if (modality === "simplified_quick") return "Audiometría simplificada (prueba rápida exploratoria)";
  return "Prueba tonal exploratoria (16 puntos)";
}

export function getResponseRelativeLevel(entry) {
  if (!entry) return null;
  if (Number.isFinite(entry.relativeLevel)) return Math.max(0, Math.min(100, Math.round(entry.relativeLevel)));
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
  if (entry.responseDetail === "no_perception_at_digital_floor" || entry.response === "not_heard") {
    return "Sin percepción hasta el límite seguro";
  }
  if (entry.response === "heard") return `Percibió el tono${lvl !== null ? ` (nivel rel. ${lvl})` : ""}`;
  return "Ensayo no válido";
}

export function getSessionFrequencies(session) {
  const responses = Array.isArray(session?.responses) ? session.responses : [];
  const has125 = responses.some((r) => Number(r.frequencyHz) === 125);
  const has1500 = responses.some((r) => Number(r.frequencyHz) === 1500);
  if (has125 || has1500) {
    return ALL_DISPLAY_FREQUENCIES_HZ.filter((f) =>
      TEST_FREQUENCIES_HZ.includes(f) || responses.some((r) => Number(r.frequencyHz) === f)
    );
  }
  return [...TEST_FREQUENCIES_HZ];
}

/**
 * Construye el SVG del audiograma exploratorio con los datos REALES de la sesión.
 * Eje vertical: 0 (arriba, nivel más suave) a 100 (abajo, mayor nivel relativo),
 * igual a la convención visual de un audiograma pero rotulado honestamente como
 * nivel digital relativo (NO dB HL calibrado).
 */
export function buildExploratoryAudiogramSvg(session, { theme = "dark" } = {}) {
  const responses = Array.isArray(session?.responses) ? session.responses : [];
  const freqs = getSessionFrequencies(session);
  const x0 = 92;
  const x1 = 852;
  const y0 = 52;
  const y1 = 412;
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

  const yFor = (entry) => {
    const lvl = getResponseRelativeLevel(entry);
    const v = lvl === null ? 100 : lvl;
    return y0 + (v / 100) * (y1 - y0);
  };

  const parts = [];
  parts.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 480" role="img" aria-label="Audiograma exploratorio por frecuencia y oído" style="width:100%;height:auto;display:block;background:${colors.bg};border-radius:10px">`);
  parts.push(`<text x="472" y="26" fill="${colors.text}" text-anchor="middle" font-size="13.5" font-family="system-ui,Arial,sans-serif" font-weight="700">AUDIOGRAMA EXPLORATORIO · FRECUENCIA (Hz)</text>`);

  for (let lvl = 0; lvl <= 100; lvl += 10) {
    const y = y0 + (lvl / 100) * (y1 - y0);
    const major = lvl % 20 === 0;
    parts.push(`<line x1="${x0}" y1="${y.toFixed(1)}" x2="${x1}" y2="${y.toFixed(1)}" stroke="${major ? colors.grid : colors.gridSub}" stroke-width="${major ? 1.2 : 0.8}"/>`);
    parts.push(`<text x="${x0 - 12}" y="${(y + 4).toFixed(1)}" fill="${colors.muted}" text-anchor="end" font-size="11" font-family="system-ui,Arial,sans-serif">${lvl}</text>`);
  }

  parts.push(`<text x="24" y="${((y0 + y1) / 2).toFixed(1)}" fill="${colors.muted}" text-anchor="middle" font-size="11.5" font-family="system-ui,Arial,sans-serif" transform="rotate(-90 24 ${((y0 + y1) / 2).toFixed(1)})">Nivel relativo (0 suave → 100 alto · NO dB HL)</text>`);

  xs.forEach((x, i) => {
    parts.push(`<line x1="${x.toFixed(1)}" y1="${y0}" x2="${x.toFixed(1)}" y2="${y1}" stroke="${colors.gridSub}" stroke-width="1"/>`);
    const label = freqs[i] >= 1000 ? `${freqs[i] / 1000}k` : String(freqs[i]);
    parts.push(`<text x="${x.toFixed(1)}" y="${y1 + 24}" fill="${colors.text}" text-anchor="middle" font-size="12" font-family="system-ui,Arial,sans-serif" font-weight="600">${label}</text>`);
  });

  parts.push(`<text x="472" y="464" fill="${colors.muted}" text-anchor="middle" font-size="11.5" font-family="system-ui,Arial,sans-serif">Eje vertical: nivel digital relativo exploratorio (NO equivale a dB HL calibrado)</text>`);

  for (const ear of ["right", "left"]) {
    const color = ear === "right" ? colors.right : colors.left;
    const data = freqs
      .map((f) => responses.find((r) => r.ear === ear && Number(r.frequencyHz) === f && r.response !== "invalid"))
      .filter(Boolean);

    if (data.length > 1) {
      const pts = data
        .map((r) => `${xs[freqs.indexOf(Number(r.frequencyHz))].toFixed(1)},${yFor(r).toFixed(1)}`)
        .join(" ");
      parts.push(`<polyline points="${pts}" fill="none" stroke="${color}" stroke-width="2.4" opacity="0.9"/>`);
    }

    for (const r of data) {
      const x = xs[freqs.indexOf(Number(r.frequencyHz))];
      const y = yFor(r);
      const opacity = r.response === "heard" ? "1" : "0.45";
      if (ear === "right") {
        parts.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="7.5" fill="${colors.circleFill}" stroke="${color}" stroke-width="3" opacity="${opacity}"/>`);
      } else {
        parts.push(`<line x1="${(x - 7).toFixed(1)}" y1="${(y - 7).toFixed(1)}" x2="${(x + 7).toFixed(1)}" y2="${(y + 7).toFixed(1)}" stroke="${color}" stroke-width="3" opacity="${opacity}"/>`);
        parts.push(`<line x1="${(x + 7).toFixed(1)}" y1="${(y - 7).toFixed(1)}" x2="${(x - 7).toFixed(1)}" y2="${(y + 7).toFixed(1)}" stroke="${color}" stroke-width="3" opacity="${opacity}"/>`);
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
 * Informe A4 limpio, bien encuadrado para Imprimir / Guardar como PDF sin cortes ni desbordamientos.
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

  const calBadge = session?.audioPreparation?.completed
    ? "Ajuste biológico por barrido completado (NO calibración electroacústica)"
    : "No calibrado (evaluación exploratoria)";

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
body{font:12px/1.45 "Segoe UI",system-ui,Arial,sans-serif;color:#0f172a;background:#f1f5f9;margin:0;padding:18px}
.sheet{max-width:820px;margin:0 auto;background:#ffffff;padding:24px 28px;border-radius:10px;box-shadow:0 6px 24px rgba(15,23,42,.08)}
.header{display:flex;justify-content:space-between;align-items:flex-start;gap:16px;border-bottom:2px solid #0f4c5c;padding-bottom:10px;margin-bottom:14px}
.header h1{margin:0;font-size:19px;color:#0f4c5c;letter-spacing:.02em}
.header .sub{font-size:11.5px;color:#475569;margin-top:2px}
.header .meta{font-size:11px;color:#334155;text-align:right;white-space:nowrap}
.warning{padding:9px 12px;background:#fff7e6;border:1px solid #d97706;border-radius:7px;margin:0 0 12px;color:#78350f;font-size:11px}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:12px}
.box{border:1px solid #cbd5e1;border-radius:7px;padding:9px 12px;background:#f8fafc;break-inside:avoid}
.box h3{margin:0 0 5px;font-size:11px;color:#0f4c5c;text-transform:uppercase;letter-spacing:.05em}
.box p{margin:3px 0;font-size:11.5px}
.chart-box{border:1px solid #cbd5e1;border-radius:8px;padding:10px 12px;margin-bottom:12px;background:#ffffff;break-inside:avoid}
.legend{display:flex;justify-content:center;gap:24px;font-size:11.5px;margin-top:6px;color:#334155}
table{width:100%;border-collapse:collapse;font-size:11.5px;margin-top:6px}
th,td{padding:6px 8px;border:1px solid #cbd5e1;text-align:left}
th{background:#f1f5f9;color:#0f172a;font-weight:700}
tr{break-inside:avoid}
.footer-note{margin-top:12px;font-size:10.5px;color:#64748b;text-align:center;border-top:1px solid #e2e8f0;padding-top:8px}
.toolbar{max-width:820px;margin:0 auto 14px;display:flex;justify-content:flex-end;gap:10px}
.toolbar button{padding:9px 16px;border-radius:8px;border:1px solid #0f4c5c;background:#0f4c5c;color:#fff;cursor:pointer;font-weight:600;font-size:12.5px}
.toolbar button.sec{background:#fff;color:#0f4c5c}
@media print{body{background:#fff;padding:0}.sheet{box-shadow:none;padding:0;max-width:none}.toolbar{display:none}}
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
    <b>AVISO IMPORTANTE:</b> Este documento corresponde a una evaluación exploratoria con niveles digitales relativos. <b>No es una audiometría clínica ni constituye diagnóstico médico</b>, y no sustituye una evaluación con audiómetro calibrado por un profesional.
  </div>

  <div class="grid">
    <div class="box">
      <h3>Datos del participante</h3>
      <p><b>Nombre:</b> ${escapeHtml(participantName)}</p>
      <p><b>Edad:</b> ${escapeHtml(participantAge)}</p>
      <p><b>Respuestas registradas:</b> ${responses.length} puntos (${escapeHtml(quality.status === "complete" ? "Completo" : "Parcial / Revisión")})</p>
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
  <table>
    <thead>
      <tr>
        <th style="width:12%">Frecuencia</th>
        <th style="width:34%">Oído derecho (OD)</th>
        <th style="width:10%;text-align:center">Nivel OD</th>
        <th style="width:34%">Oído izquierdo (OI)</th>
        <th style="width:10%;text-align:center">Nivel OI</th>
      </tr>
    </thead>
    <tbody>${rows.join("")}</tbody>
  </table>

  ${incidentsHtml}

  <div class="footer-note">
    Generado localmente por AUDIOLOGÍA · Sin registro ni almacenamiento en servidores externos · Uso exclusivamente exploratorio.
  </div>
</div>
</body>
</html>`;
}
