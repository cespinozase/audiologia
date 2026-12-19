# Corrección del motor audiométrico y calibración — avance

## Hallazgos verificados en la interfaz anterior

El prototipo aplica una rampa exponencial de ganancia desde 0.018 hasta 0.0001, con una atenuación digital de 12 dB/s y una duración aproximada de 3.76 s. El usuario mantiene presionado y libera cuando deja de percibir el tono; se registra el instante y la ganancia digital estimada. Esto es un seguimiento perceptual exploratorio, no una búsqueda de umbral audiométrico calibrada.

## Referencia de procedimiento

La audiometría tonal manual utiliza presentaciones de tono controladas y una estrategia ascendente/descendente; una respuesta afirmativa conduce a disminuir el nivel y una ausencia de respuesta conduce a aumentarlo. El procedimiento Hughson-Westlake habitualmente descrito emplea pasos de 10 dB descendentes y 5 dB ascendentes, con criterio de respuesta en al menos dos de tres presentaciones ascendentes en el mismo nivel. La duración de cada presentación y los intervalos se controlan como parte del protocolo.

Fuentes para revisión profesional:
- ASHA, Guidelines for Manual Pure-Tone Threshold Audiometry: https://www.asha.org/policy/gl2005-00014/
- British Society of Audiology, Recommended Procedure: Pure Tone Audiometry (2018): https://www.thebsa.org.uk/wp-content/uploads/2023/10/OD104-32-Recommended-Procedure-Pure-Tone-Audiometry-August-2018-FINAL-1.pdf

## Motor adaptativo incorporado

Se añadió `js/audiometric-staircase.js` y pruebas en `tests/audiometric-staircase.test.js`.

El módulo implementa una escalera exploratoria con pasos relativos 10/5 y criterio 2/3. Sus niveles son unidades digitales relativas 0–100, no dB SPL ni dB HL. El módulo todavía no está conectado a la interfaz principal ni puede generar umbrales clínicos. Esta separación es deliberada: no debe mezclarse un nivel digital arbitrario con calibración acústica.

## Registro de calibración visible

La interfaz ahora incluye un formulario para documentar:
- modelo de dispositivo;
- modelo y serie del transductor;
- certificado;
- laboratorio y referencia normativa;
- fecha y vigencia.

El registro se conserva localmente y se etiqueta siempre como `pending_external_review`. No valida certificados, no mide salida acústica y no habilita audiometría clínica. Para calibrar se requiere instrumentación electroacústica y acoplador apropiado, con mediciones por frecuencia y canal.

## Limitaciones pendientes explícitas

1. La escalera Hughson-Westlake sigue aislada y no está conectada: no confundirla con el seguimiento continuo de liberación implementado en la interfaz.
2. Para una futura escalera de presentaciones discretas se deberán almacenar múltiples ensayos por frecuencia; el flujo actual conserva un punto perceptual por oído/frecuencia.
3. Integrar la calibración electroacústica real y revisión del certificado, incluyendo respuesta por frecuencia/canal.
4. Validar el protocolo y el algoritmo frente a un audiómetro de referencia.
5. Solo después de lo anterior generar umbrales dB HL y dibujarlos en el audiograma.

No utilizar la salida actual para diagnóstico ni decisiones clínicas.
