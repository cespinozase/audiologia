# Diseño funcional audiológico — versión inicial

## Objetivo
Definir el flujo de un tamizaje auditivo digital sin atribuir validez clínica a la reproducción de tonos de un navegador no calibrado.

## Flujo propuesto
1. Preparación: explicar el procedimiento y confirmar uso de audífonos y entorno silencioso.
2. Activación y verificación básica de audio a nivel cómodo.
3. Ensayos del oído izquierdo.
4. Ensayos del oído derecho.
5. Revisión de respuestas exploratorias, sin expresarlas en dB HL.
6. Informe con fecha, dispositivo, transductor, versión del protocolo, condiciones y limitaciones.

## Frecuencias de diseño
250, 500, 1000, 2000, 3000, 4000, 6000 y 8000 Hz. Su disponibilidad dependerá de la validación del hardware.

## Registro mínimo por estímulo
- Sesión, oído, frecuencia y repetición.
- Parámetros digitales de la señal y nivel de salida.
- Respuesta y tiempo de respuesta.
- Dispositivo, sistema operativo y transductor.
- Estado de calibración y cadena de reproducción.
- Ruido ambiental, criterio de aceptación e incidencias.

## Audiograma
- Maqueta disponible en `audiogram.html`; inicialmente no contiene puntos ni valores simulados.
- Clasificación gráfica de referencia: Clark (1981), reproducida por ASHA: normal (−10 a 15 dB HL), ligera (16 a 25), leve (26 a 40), moderada (41 a 55), moderadamente severa (56 a 70), severa (71 a 90) y profunda (91 o más).
- La clasificación por frecuencia describe cada punto individual; no equivale al promedio tonal del mejor oído usado en algunas clasificaciones poblacionales.
- Oído derecho: círculos rojos.
- Oído izquierdo: cruces azules.
- Bandas horizontales de color con leyenda y referencia normativa explícita.
- Las bandas solo podrán rotularse en dB HL si la cadena está calibrada y validada.
- Los datos de prototipo se mostrarán como respuestas exploratorias, no como umbrales clínicos.

## Límites
- El volumen del sistema no sustituye una calibración.
- La amplitud digital no equivale directamente a presión sonora.
- Tonos por vía aérea no permiten inferir conducción ósea ni tipo de hipoacusia.
- “Sin respuesta” no confirma anacusia.
- Un micrófono integrado no equivale a un sonómetro calibrado.

## Requisitos previos a producción
1. Selección y validación de transductores.
2. Calibración electroacústica por frecuencia y canal.
3. Comparación con audiómetro clínico de referencia.
4. Revisión por profesional de audiología.
5. Autenticación, RLS, minimización de datos y backend seguro.
6. Consentimiento explícito para compartir informes por WhatsApp.

## Puerta de habilitación clínica (control estructural)
El módulo `js/clinical-readiness.js` comprueba la presencia de evidencia documental antes de permitir que una futura pantalla considere umbrales clínicos. Exige certificado vigente, identificación de dispositivo y transductor, puntos por oído y frecuencia, validación clínica aprobada, medición ambiental aceptada con instrumento identificado y algoritmo con informe de validación.

Este control es deliberadamente conservador: no calibra el dispositivo, no calcula correcciones de dB HL, no comprueba la autenticidad de certificados y no reemplaza la evaluación de un audiólogo ni la comparación con un audiómetro de referencia. Los datos de prueba automatizada son ficticios y solo verifican la lógica del bloqueo; no representan una calibración real.

## Decisión de protocolo pendiente — no implementar algoritmo adaptativo todavía

La interfaz actual reproduce un tono de nivel digital fijo mientras el usuario mantiene presionado el botón. Al soltar, registra `heard`; el botón separado “No escuché el tono” registra `not_heard`. Este comportamiento solo registra una respuesta exploratoria ante un estímulo fijo.

No debe interpretarse como una medición de umbral ni como el procedimiento “mantener mientras se escucha y soltar cuando deja de escucharse”. Ese procedimiento requeriría un estímulo cuyo nivel cambie de forma controlada y calibrada, además de reglas validadas para ascenso/descenso, pasos, confirmaciones, límites de salida y ausencia de respuesta.

Antes de desarrollar el algoritmo, el responsable clínico debe aprobar por escrito:
- si el usuario responde a tonos de nivel fijo (detección exploratoria) o a tonos cuyo nivel cambia (búsqueda de umbral);
- cómo se inicia, mantiene y termina cada estímulo;
- qué significa exactamente mantener presionado y soltar;
- cómo se alternan o repiten frecuencias y oídos;
- cómo se controla el nivel máximo y cómo se trata una respuesta inconsistente.

Hasta esa aprobación, conservar el registro como exploratorio, no generar umbrales ni poblar el audiograma con resultados de esta interfaz.

