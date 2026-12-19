import { TEST_FREQUENCIES_HZ, EXPLORATORY_STIMULUS } from "./audiology-core.js";
import { assessSessionQuality } from "./session-quality.js";

export function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[ch]));
}

export function describeResponseDetail(entry) {
  if (!entry) return "Sin dato registrado";
  if (entry.responseDetail === "perception_interval_recorded") {
    return "Indicó percepción y soltó al dejar de percibir";
  }
  if (entry.responseDetail === "perceived_at_digital_floor") {
    return "Seguía percibiendo al alcanzar el límite digital";
  }
  if (entry.responseDetail === "no_perception_at_digital_floor") {
    return "Sin percepción antes del límite digital";
  }
  if (entry.response === "heard") return "Percibió el tono";
  if (entry.response === "not_heard") return "Sin respuesta al límite digital";
  return "Ensayo no válido";
}

/**
 * Construye el SVG del perfil perceptual exploratorio basado exclusivamente en
 * respuestas reales guardadas. Nunca inventa puntos faltantes ni rotula dB HL.
 */
export function buildExploratoryAudiogramSvg(session, { theme = "dark" } = {}) {
  const responses = Array.isArray(session?.responses) ? session.responses : [];
  const freqs = TEST_FREQUENCIES_HZ;
  const x0 = 115;
  const x1 = 850;
  const y0 = 55;
  const y1 = 420;
  const xs = freqs.map((_, i) => x0 + (i * (x1 - x0)) / (freqs.length - 1));

  const colors = theme === "light"
    ? {
      bg: "#ffffff",
      grid: "#cbd5e1",
      gridSub: "#e2e8f0",
      text: "#1e293b",
      muted: "#475569",
      right: "#dc2626",
      left: "#2563eb",
      circleFill: "#ffffff"
    }
    : {
      bg: "transparent",
      grid: "#3b5268",
      gridSub: "#2b4054",
      text: "#dce9f3",
      muted: "#9bb0c2",
      right: "#ff646e",
      left: "#66aaff",
      circleFill: "#07111d"
    };

  const yFor = (entry) => {
    const raw = entry.digitalGainAtRelease ?? entry.digitalGainAtPerception ?? EXPLORATORY_STIMULUS.floorGain;
    const g = Number(raw);
    const min = EXPLORATORY_STIMULUS.floorGain;
    const max = EXPLORATORY_STIMULUS.startGain;
    const clamped = Math.max(min, Math.min(max, Number.isFinite(g) ? g : min));
    return y1 - (Math.log(clamped / min) / Math.log(max / min)) * (y1 - y0);
  };

  const parts = [];
  parts.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 500" role="img" aria-label="Perfil perceptual exploratorio por frecuencia y oído" style="width:100%;height:auto;display:block;background:${colors.bg}">`);
  parts.push(`<text x="480" y="26" fill="${colors.text}" text-anchor="middle" font-size="14" font-family="system-ui,Arial,sans-serif" font-weight="600">PERFIL PERCEPTUAL EXPLORATORIO · FRECUENCIA (Hz)</text>`);

  const yLabels = ["Mayor ganancia", "", "Nivel medio", "", "Menor ganancia"];
  for (let j = 0; j <= 4; j++) {
    const y = y0 + ((y1 - y0) * j) / 4;
    parts.push(`<line x1="${x0}" y1="${y}" x2="${x1}" y2="${y}" stroke="${colors.grid}" stroke-width="1"/>`);
    if (yLabels[j]) {
      parts.push(`<text x="100" y="${y + 4}" fill="${colors.muted}" text-anchor="end" font-size="11" font-family="system-ui,Arial,sans-serif">${yLabels[j]}</text>`);
    }
  }

  xs.forEach((x, i) => {
    parts.push(`<line x1="${x}" y1="${y0}" x2="${x}" y2="${y1}" stroke="${colors.gridSub}" stroke-width="1"/>`);
    parts.push(`<text x="${x}" y="446" fill="${colors.text}" text-anchor="middle" font-size="12" font-family="system-ui,Arial,sans-serif">${freqs[i]}</text>`);
  });

  parts.push(`<text x="480" y="480" fill="${colors.muted}" text-anchor="middle" font-size="12" font-family="system-ui,Arial,sans-serif">Eje vertical: ganancia digital relativa al liberar/finalizar (NO equivale a dB HL ni dB SPL)</text>`);

  for (const ear of ["right", "left"]) {
    const color = ear === "right" ? colors.right : colors.left;
    const data = freqs
      .map((f) => responses.find((r) => r.ear === ear && Number(r.frequencyHz) === f && r.response !== "invalid"))
      .filter(Boolean);

    if (data.length > 1) {
      const polylinePoints = data
        .map((r) => `${xs[freqs.indexOf(Number(r.frequencyHz))].toFixed(1)},${yFor(r).toFixed(1)}`)
        .join(" ");
      parts.push(`<polyline points="${polylinePoints}" fill="none" stroke="${color}" stroke-width="2" stroke-dasharray="5 4" opacity="0.85"/>`);
    }

    for (const r of data) {
      const x = xs[freqs.indexOf(Number(r.frequencyHz))];
      const y = yFor(r);
      const opacity = r.response === "heard" ? "1" : "0.45";
      if (ear === "right") {
        parts.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="7" fill="${colors.circleFill}" stroke="${color}" stroke-width="3" opacity="${opacity}"/>`);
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
    clinicalNotice: "Registro exploratorio basado en ganancia digital relativa. No calibrado electroacústicamente, no expresa dB HL ni constituye diagnóstico clínico.",
    validityState: session?.validityState || "exploratory",
    quality,
    session
  };
}

export function buildPrintableReportHtml(session, quality = assessSessionQuality(session)) {
  const dateText = new Date(session?.completedAt || session?.createdAt || Date.now()).toLocaleString("es-PE");
  const svg = buildExploratoryAudiogramSvg(session, { theme: "light" });
  const responses = Array.isArray(session?.responses) ? session.responses : [];

  const rows = [];
  for (const ear of ["right", "left"]) {
    for (const freq of TEST_FREQUENCIES_HZ) {
      const r = responses.find((item) => item.ear === ear && Number(item.frequencyHz) === freq);
      rows.push(
        `<tr>` +
        `<td><b>${ear === "right" ? "OD (Derecho)" : "OI (Izquierdo)"}</b></td>` +
        `<td>${freq} Hz</td>` +
        `<td>${escapeHtml(describeResponseDetail(r))}</td>` +
        `<td>${r && r.perceptionOnsetMs !== null ? `${r.perceptionOnsetMs} ms` : "—"}</td>` +
        `<td>${r && r.latencyMs !== null ? `${r.latencyMs} ms` : "—"}</td>` +
        `<td>${r && r.digitalGainAtPerception !== null ? Number(r.digitalGainAtPerception).toFixed(6) : "—"}</td>` +
        `<td>${r && r.digitalGainAtRelease !== null ? Number(r.digitalGainAtRelease).toFixed(6) : "—"}</td>` +
        `</tr>`
      );
    }
  }

  const qualityLabel = quality.status === "complete"
    ? `Registro íntegro (${quality.recordedResponses}/${quality.expectedResponses} puntos)`
    : quality.status === "review_required"
      ? `Requiere revisión (${quality.recordedResponses}/${quality.expectedResponses} puntos)`
      : `Incompleto (${quality.recordedResponses}/${quality.expectedResponses} puntos)`;

  const prep = session?.audioPreparation;
  const prepText = prep?.completed
    ? `Comprobación funcional completada (${prep.levelLabel || "nivel cómodo"}; NO sustituye calibración electroacústica).`
    : "Sin registro detallado de preparación funcional.";

  const incidents = Array.isArray(session?.incidents) ? session.incidents : [];
  const incidentsHtml = incidents.length
    ? `<ul>${incidents.map((i) => `<li><b>${escapeHtml(i.type)}</b> (${escapeHtml(new Date(i.recordedAt).toLocaleTimeString("es-PE"))}): ${escapeHtml(i.message)}</li>`).join("")}</ul>`
    : "<p>No se registraron incidencias durante la sesión.</p>";

  const participantHtml = session?.participant?.name || session?.participant?.age
    ? `<p><b>Identificación opcional:</b> ${escapeHtml(session.participant.name || "No indicada")}${session.participant.age ? ` · ${escapeHtml(session.participant.age)} años` : ""}</p>`
    : "<p><b>Identificación:</b> Evaluación anónima (sin registro).</p>";

  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Informe exploratorio · AUDIOLOGÍA</title>
<style>
body{font:13px/1.5 system-ui,Segoe UI,Arial,sans-serif;color:#17212b;margin:28px auto;max-width:960px;padding:0 16px}
.header{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #0f4c5c;padding-bottom:12px;margin-bottom:16px}
.header h1{margin:0;font-size:22px;color:#0f4c5c}.meta{font-size:12px;color:#475569}
.warning{padding:12px 14px;background:#fff7e6;border:1px solid #d97706;border-radius:8px;margin:14px 0;color:#78350f}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:14px 0}
.box{border:1px solid #cbd5e1;border-radius:8px;padding:10px 12px;background:#f8fafc}
.box h3{margin:0 0 6px;font-size:13px;color:#0f4c5c;text-transform:uppercase;letter-spacing:.04em}
.chart-box{border:1px solid #cbd5e1;border-radius:8px;padding:12px;margin:16px 0}
.legend{display:flex;gap:18px;font-size:12px;margin-top:8px;color:#334155}
table{width:100%;border-collapse:collapse;margin-top:14px;font-size:12px}
td,th{padding:7px 8px;border:1px solid #cbd5e1;text-align:left}
th{background:#f1f5f9;color:#0f172a}
.actions{margin-top:18px;display:flex;gap:10px}
button{padding:10px 16px;border-radius:8px;border:1px solid #0f4c5c;background:#0f4c5c;color:#fff;cursor:pointer;font-weight:600}
@media print{.actions{display:none}body{margin:0}}
</style>
</head>
<body>
<div class="header">
  <div>
    <h1>AUDIOLOGÍA — Informe de Evaluación Exploratoria</h1>
    <div class="meta">Protocolo: ${escapeHtml(session?.protocolVersion || "exploratory-v1")} · Modalidad: Prueba tonal exploratoria (16 puntos)</div>
  </div>
  <div class="meta" style="text-align:right">
    <b>Fecha:</b> ${escapeHtml(dateText)}<br>
    <b>Validez:</b> ${escapeHtml(session?.validityState || "exploratory")}
  </div>
</div>

<div class="warning">
  <b>AVISO CLÍNICO Y LIMITACIONES:</b> Este informe NO es una audiometría clínica ni constituye un diagnóstico médico. El equipo no está calibrado electroacústicamente; los valores reflejan ganancias digitales relativas (no dB SPL ni dB HL). Ante cualquier duda o molestia auditiva, consulta con un profesional de audiología u otorrinolaringología.
</div>

<div class="grid">
  <div class="box">
    <h3>Datos de la sesión</h3>
    ${participantHtml}
    <p><b>Estado de integridad:</b> ${escapeHtml(qualityLabel)}</p>
    <p><b>Puntos faltantes:</b> ${quality.missingPoints.length}</p>
  </div>
  <div class="box">
    <h3>Preparación y condiciones</h3>
    <p><b>Preparación de audio:</b> ${escapeHtml(prepText)}</p>
    <p><b>Calibración electroacústica:</b> No calibrado (${escapeHtml(session?.calibration?.status || "not_calibrated")})</p>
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

<h2>Tabla de respuestas registradas</h2>
<table>
  <thead>
    <tr>
      <th>Oído</th>
      <th>Frecuencia</th>
      <th>Evento registrado</th>
      <th>Inicio percepción</th>
      <th>Duración / Fin</th>
      <th>Ganancia al percibir</th>
      <th>Ganancia al liberar</th>
    </tr>
  </thead>
  <tbody>${rows.join("")}</tbody>
</table>

<h2>Incidencias y ambiente</h2>
${incidentsHtml}

<div class="actions">
  <button onclick="window.print()">Imprimir / Guardar como PDF</button>
</div>
</body>
</html>`;
}
