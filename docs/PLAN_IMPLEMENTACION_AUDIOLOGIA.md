# Plan de Implementación — PROYECTO AUDIOLOGÍA

Fecha: 2026-12-18  
Base: Auditoría de `main` (`ba0cd85`) y Matriz de Referencias Visuales y Videos (`docs/MATRIZ_REFERENCIAS_VISUALES_Y_VIDEOS.md`).

---

## 1. Clasificación del alcance

### 1.1. Funcionalidad existente que se conserva
- Núcleo de dominio tonal: 8 frecuencias (`250–8000 Hz`), secuencia `OD → OI` (16 puntos), envolvente exponencial exploratoria (`js/audiology-core.js`).
- Control de integridad del registro (`js/session-quality.js`).
- Almacenamiento local en navegador sin cuenta (`js/session-history.js`).
- Puerta estructural de habilitación clínica (`js/clinical-readiness.js`), escalera aislada (`js/audiometric-staircase.js`) y clasificador Clark/ASHA aislado (`js/audiogram-classification.js`).
- PWA (`manifest.webmanifest`, `sw.js`, `assets/audiologia-icon.svg`).
- Suite de pruebas con Vitest y verificador de sintaxis inline (`scripts/check-inline-js.mjs`).
- Esquema Supabase independiente (`supabase/migrations/202612190001_audiology_session_history.sql`) y cliente preparado (`js/supabase-client.js`), sin acoplarlos al flujo sin registro de v1.

### 1.2. Funcionalidad existente que requiere corrección
1. **Enlace de WhatsApp (`index.html`)**: corregir bug `\\n` → `\n` y desacoplar el número de destino en una configuración centralizada (`WHATSAPP_CONFIG.destinationPhone = ""`, sin inventar ni codificar un número desconocido).
2. **Historial local (`index.html`)**: invocar `renderHistory()` al iniciar, conectar `#refreshHistory`, permitir abrir audiograma/informe de cualquier sesión guardada, descargar JSON y eliminar sesiones.
3. **HTML y orden de pasos (`index.html`)**: eliminar `</section>` huérfano, corregir numeración de pasos y presentar la preparación del audio **antes** de la prueba tonal.
4. **Seguridad y calidad de audio (`index.html`)**: agregar rampas suaves de entrada y salida (fade-in/fade-out de 20–30 ms) para evitar clics, incorporar `StereoPannerNode` para dirigir tonos a OD (`+1`) y OI (`-1`) con degradación segura si el navegador no lo soporta, y evitar reproducción continua accidental.
5. **Service Worker (`sw.js`)**: corregir caché de navegación para no sobrescribir `./index.html` con `./audiogram.html`, actualizar `CACHE_NAME` y alinear `APP_SHELL`.
6. **Audiograma (`audiogram.html`)**: soportar carga de sesión por `?session=<id>`, mostrar integridad (`assessSessionQuality`), puntos faltantes, leyenda clara y navegación coherente.

### 1.3. Funcionalidad nueva a implementar en esta fase (v1 integral)
1. **Estados explícitos de validez (`js/audiology-core.js`)**:
   - Exportar `VALIDITY_STATES = Object.freeze(["demo", "exploratory", "calibrated_pending_validation", "clinically_validated"])`.
   - Registrar en cada sesión: `validityState: "exploratory"`, `modality: "pure_tone_exploratory"`, `protocolVersion`, `audioPreparation`, `ambientNoise`, `observations` e incidencias.
2. **Preparación funcional del audio guiada (basada en Video 1 e Imagen 0)**:
   - Paso 1 obligatorio antes de la prueba:
     1. Instrucción clara de colocación de audífonos y entorno tranquilo.
     2. Prueba de tono de comprobación (1000 Hz con rampa suave) con opción de probar OD, OI o ambos.
     3. Ajuste sencillo de nivel de comprobación cómodo (bajo / medio / estándar dentro de límites conservadores; sin pedir datos técnicos).
     4. Práctica guiada breve del gesto **PERCIBO** (mantener/soltar) inspirada en el Video 1.
     5. Repetición de comprobación y confirmación explícita para continuar.
     6. Advertencia visible: comprobación funcional ≠ calibración electroacústica ni validación clínica.
3. **Monitor experimental de ruido ambiental (`js/ambient-noise.js`)**:
   - Inspirado en imágenes `2.1` y `2.2`.
   - Opcional y con permiso explícito del usuario (`navigator.mediaDevices.getUserMedia`), sin grabar ni guardar audio.
   - Calcula nivel relativo RMS en **dBFS** (nunca dB SPL).
   - Clasifica visualmente en «Ambiente aparentemente tranquilo» (verde) vs. «Ruido elevado detectado» (rojo/ámbar), permite pausar/repetir ensayo y registra incidencias en la sesión.
4. **Selector de modalidades honesto**:
   - **Prueba tonal exploratoria (16 puntos)**: activa y lista.
   - **Prueba rápida de audición**, **Prueba de dígitos en ruido (español)** y **Estadísticas / Percentiles**: claramente visibles con su estado real («Pendiente de protocolo / material / base normativa validada»), sin botones falsos ni maquetas engañosas.
5. **Informe final profesional y exportación local (`js/report-builder.js`)**:
   - Informe imprimible/guardable en PDF con: fecha, modalidad, identificación opcional (nombre/edad opcionales), estado de validez (`exploratory`), estado de preparación de audio, estado de integridad (`assessSessionQuality`), gráfico SVG exploratorio embebido, tabla completa de los 16 puntos, incidencias ambientales y limitaciones clínicas explícitas.
   - Exportación local en JSON (incluyendo resumen de calidad e incidencias).
6. **Integración preliminar de WhatsApp (`js/whatsapp-share.js`)**:
   - Botón **«ENVIAR POR WHATSAPP»** al terminar la prueba (y desde el historial/resultados).
   - Genera resumen claro y estructurado en texto plano con saltos de línea reales.
   - Usa un punto de configuración desacoplado (`destinationPhone: ""` por defecto, generando `https://wa.me/?text=...` mientras no se configure número, y `https://wa.me/<numero>?text=...` cuando se configure posteriormente sin tocar la lógica de prueba).
   - Aclara honestamente que `wa.me` prepara el resumen de texto para revisión manual del usuario y no adjunta PDF automáticamente.

### 1.4. Funcionalidad explícitamente pendiente para etapas futuras (fuera de alcance v1)
- Calibración electroacústica trazable por dispositivo/transductor/canal y habilitación de `dB HL`.
- Modalidad de Prueba rápida con protocolo breve validado.
- Modalidad de Dígitos en ruido con locuciones validadas en español y curva SNR.
- Estadísticas y percentiles poblacionales con fuente normativa verificada.
- Integración opcional con Supabase (`fmsxhkkjwaqdblzdmkui`) diseñada sin contradecir el uso sin registro.

---

## 2. Archivos afectados

| Archivo | Tipo de cambio | Propósito |
|---|---|---|
| `js/audiology-core.js` | Modificación compatible hacia atrás | Añadir `VALIDITY_STATES`, metadatos de modalidad, protocolo, preparación de audio, ambiente e incidencias sin romper tests existentes. |
| `js/ambient-noise.js` | Nuevo módulo | Cálculo puro de nivel relativo dBFS y clasificación experimental de estado ambiental + controlador opcional de micrófono sin grabación. |
| `js/report-builder.js` | Nuevo módulo | Generación de SVG exploratorio reutilizable, HTML de informe profesional imprimible y payload de exportación JSON con resumen de calidad. |
| `js/whatsapp-share.js` | Nuevo módulo | Construcción del mensaje resumen y URL `wa.me` con número de destino configurable posteriormente. |
| `index.html` | Mejora integral | Flujo secuencial claro (Preparación → Ambiente/Modalidad → Prueba tonal → Resultados/Informe/WhatsApp → Historial), corrección de bugs, rampas anti-clic y paneo estéreo. |
| `audiogram.html` | Mejora integral | Carga por `?session=<id>`, visualización SVG reutilizando datos reales, integridad (`assessSessionQuality`), puntos faltantes y acciones de impresión/regreso. |
| `sw.js` | Corrección y actualización | Corregir bug de caché en navegación, agregar nuevos módulos JS a `APP_SHELL` y subir versión de caché (`audiologia-shell-v7`). |
| `scripts/check-inline-js.mjs` | Actualización | Incluir los nuevos módulos JS en la verificación de sintaxis. |
| `tests/*.test.js` | Ampliación | Mantener los 48 tests existentes y añadir pruebas unitarias para `ambient-noise.js`, `report-builder.js`, `whatsapp-share.js` y nuevos campos de `audiology-core.js`. |
| `README.md` | Actualización | Documentar el estado actualizado, configuración futura del número de WhatsApp y alcances pendientes. |

---

## 3. Dependencias y riesgos

- **Dependencias**: cero dependencias de producción adicionales (JavaScript modular nativo + Web Audio API + SVG). Vitest se mantiene como única dependencia de desarrollo.
- **Riesgos y mitigaciones**:
  1. *Compatibilidad con sesiones ya guardadas en `localStorage`*: todas las lecturas de sesiones anteriores tratarán los nuevos campos (`validityState`, `audioPreparation`, `ambientNoise`) como opcionales con valores por defecto seguros.
  2. *Soporte de `StereoPannerNode` o `getUserMedia` en navegadores antiguos*: detección de características (`typeof ctx.createStereoPanner === "function"`, `navigator.mediaDevices?.getUserMedia`) con degradación elegante.
  3. *Caché del Service Worker en GitHub Pages*: incrementar `CACHE_NAME` a `audiologia-shell-v7` y corregir `navigate` para que `audiogram.html` no corrompa `index.html`.
  4. *Seguridad auditiva*: mantener techo de ganancia conservador (`<= 0.02`), rampas de 25 ms y detención inmediata ante pérdida de foco, cancelación o cambio de pestaña.

---

## 4. Orden de ejecución (Fases 4, 5 y 6)

1. **Fase 4A (Dominio y módulos puros)**: actualizar `js/audiology-core.js` y crear `js/ambient-noise.js`, `js/report-builder.js`, `js/whatsapp-share.js`.
2. **Fase 4B (Interfaz y visualización)**: actualizar `index.html`, `audiogram.html`, `sw.js` y `scripts/check-inline-js.mjs`.
3. **Fase 5 (Pruebas)**: escribir pruebas unitarias nuevas, ejecutar `npm test`, y realizar verificación funcional real en navegador (servidor local + subagente `browser` en escritorio y vista móvil) cubriendo todo el flujo de extremo a extremo.
4. **Fase 6 (Publicación)**: commit limpio en `main`, push a `origin/main`, verificación de GitHub Pages en `https://cespinozase.github.io/audiologia/` y comprobación del flujo en la aplicación publicada.
