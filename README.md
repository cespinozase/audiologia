# Audiología

Aplicación web independiente para desarrollar un flujo de tamizaje auditivo digital.

## Estado actual

La rama `main` contiene:
- Una interfaz responsive de prueba tonal con círculo de ocho frecuencias y selección de oído izquierdo/derecho.
- Activación de Web Audio y reproducción de tonos senoidales.
- Manifiesto instalable y caché de recursos estáticos para apertura offline de la interfaz.
- Secuencia automática de ocho frecuencias por oído, primero OD y luego OI. La liberación del botón registra el instante en que el usuario deja de percibir el tono y prepara inmediatamente la siguiente frecuencia.
- Seguimiento perceptual exploratorio con rampa digital descendente: el usuario inicia el estímulo, presiona al percibirlo y libera al dejar de percibirlo. Se registran ambos instantes, sus ganancias digitales relativas y la hora del estímulo; la sesión se cierra al completar los 16 puntos.
- Comprobación inicial guiada (Paso 1): verificación funcional de audífonos con tono de 1 kHz con rampas anti-clic, prueba por oído (OD/OI/ambos), ajuste sencillo de nivel cómodo y práctica del botón `PERCIBO`. No pide datos ni conocimientos técnicos y no sustituye una calibración electroacústica.
- Indicador opcional de ruido ambiental relativo en dBFS mediante micrófono (sin grabar ni guardar audio; no equivale a un sonómetro calibrado en dB SPL).
- Conservación local de la sesión en el navegador, sin registro ni inicio de sesión, con recuperación de historial, exportación JSON, informe imprimible/PDF con gráfico embebido y envío de resumen por WhatsApp hacia un número de destino configurable en `js/whatsapp-share.js` (`WHATSAPP_CONFIG.destinationPhone`).
- Diagrama final que lee la sesión local (o cualquier sesión del historial vía `?session=<id>`) y representa las respuestas reales de OD/OI por frecuencia, con simbología de círculos rojos y cruces azules, estado de integridad y tabla detallada. El eje vertical expresa únicamente nivel digital relativo, no dB HL: [audiogram.html](./audiogram.html).
- Módulo de clasificación clínica aislado y no aplicado a los resultados exploratorios; no se dibujan franjas clínicas sobre niveles digitales relativos.
- Resultados locales y exploratorios; la aplicación no afirma calibración electroacústica ni expresa resultados en dB HL.
- Evaluación de integridad del registro según modalidad: 16 puntos para la prueba simplificada y 22 para la prueba extendida, con ausencias, duplicados, respuestas interrumpidas y metadatos incompletos.
- Resumen de calidad incluido en la exportación JSON.
- Revisión documentada de repositorios abiertos y límites de reutilización: [REFERENCIAS_REPOSITORIOS](./docs/REFERENCIAS_REPOSITORIOS.md).
- Análisis comparativo del APK y video de Hearing Test 1.1.1, con hallazgos verificados, límites de evidencia y decisiones de seguridad para la intensidad: [ANALISIS_HEARING_TEST_REFERENCIA](./docs/ANALISIS_HEARING_TEST_REFERENCIA.md).
- Núcleo de dominio y pruebas unitarias con Vitest.
- Flujo de GitHub Actions para ejecutar las pruebas al recibir cambios.

**No está calibrado en dB HL, no determina umbrales clínicos y no debe utilizarse para diagnóstico ni decisiones médicas.** La selección de oído solo etiqueta el ensayo; no garantiza aislamiento acústico entre canales. El control de ambiente es una verificación manual y no una medición en dB.

## Principios

1. Mantener este repositorio independiente de `sistema-cognitivo-voz`.
2. No modificar credenciales, políticas ni datos del Supabase original.
3. Separar interfaz, motor de estímulos, protocolo, audiograma y persistencia.
4. No mostrar umbrales en dB HL hasta validar la cadena de reproducción mediante calibración electroacústica.
5. Registrar dispositivo, transductor, calibración, condiciones ambientales y calidad de medición.
6. No interpretar una ausencia de respuesta como anacusia por sí sola.

## Etapas pendientes

- Calibración electroacústica real por dispositivo, canal y transductor.
- Conectar y validar un algoritmo audiométrico adaptativo de presentaciones discretas; la interfaz actual registra un punto perceptual continuo por frecuencia, no estima umbrales.
- Control de ruido con instrumento y procedimiento validados.
- Integrar la puerta de seguridad clínica con el flujo futuro de medición, sin permitir excepciones desde la interfaz.
- Conectar el audiograma a umbrales válidos únicamente después de calibración y validación electroacústica.
- Calibración electroacústica real y validación clínica continúan pendientes; la comprobación inicial es solo funcional.
- El botón de WhatsApp prepara el resumen y abre la aplicación para que el usuario elija a quién enviarlo; no requiere cuenta ni número guardado en el sistema.
- Envío por WhatsApp con consentimiento y backend seguro.

## Publicación

Para obtener una URL pública, habilitar GitHub Pages en la configuración del repositorio. La existencia del archivo en GitHub no significa que Pages ya esté desplegado.


## Uso como aplicación web

El repositorio incluye `manifest.webmanifest`, un icono SVG y un service worker que almacena la interfaz y módulos estáticos para permitir abrir la aplicación después de una primera carga en un navegador compatible. Esto no almacena resultados clínicos en la nube ni sincroniza registros entre dispositivos. La instalación y el modo offline dependen de servir el sitio por HTTPS. Se añadió un flujo de despliegue de GitHub Pages. La primera publicación requiere habilitar una sola vez **Settings → Pages → Build and deployment → Source: GitHub Actions** en el repositorio; después, los cambios en `main` disparan el despliegue automáticamente. La dirección pública prevista será `https://cespinozase.github.io/audiologia/` una vez completada esa activación. El conector disponible no tiene permiso para activar ese ajuste de cuenta/repositorio.
