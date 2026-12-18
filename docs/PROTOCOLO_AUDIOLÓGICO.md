# Diseño funcional audiológico — versión inicial

## Objetivo
Definir el flujo de un tamizaje auditivo digital sin atribuir validez clínica a la reproducción de tonos de un navegador no calibrado.

## Flujo propuesto
1. Preparación: explicar el procedimiento y confirmar uso de audífonos y entorno silencioso.
2. Activación y verificación básica de audio a nivel cómodo.
3. Ensayos del oído derecho.
4. Ensayos del oído izquierdo.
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

## Protocolo de interacción confirmado por el usuario — parámetros acústicos pendientes

El usuario confirmó el siguiente flujo de interacción para la prueba tonal:

1. Comenzar por el oído derecho (OD) y recorrer sus ocho frecuencias.
2. Cada hito del círculo representa una frecuencia: 250, 500, 1000, 2000, 3000, 4000, 6000 y 8000 Hz.
3. Al presionar y mantener el botón, reproducir el tono de la frecuencia activa.
4. Mientras el botón permanece presionado, el nivel del estímulo debe disminuir progresivamente.
5. El usuario suelta el botón cuando deja de percibir el tono.
6. Al soltar, detener el estímulo, registrar el evento y avanzar automáticamente al siguiente hito con una transición breve, sin pantalla de espera ni botón adicional de “continuar”.
7. Al terminar OD, repetir el recorrido completo para el oído izquierdo (OI).
8. Al finalizar los dos hemiciclos, mostrar el resumen de la sesión.

La transición rápida no debe producir un tono nuevo sin una nueva acción deliberada de presión: el sistema deja preparada la siguiente frecuencia y responde inmediatamente a la siguiente pulsación. Debe evitarse cualquier estado de espera que obligue al usuario a navegar o confirmar manualmente el cambio de frecuencia.

### Envolvente digital provisional del prototipo

Para probar el gesto de mantener/soltar se implementó una disminución exponencial de ganancia digital, con parámetros explícitos en `js/audiology-core.js`:
- ganancia digital inicial: 0.018;
- piso digital: 0.0001;
- atenuación programada: 12 dB/s en escala de amplitud digital;
- duración calculada hasta alcanzar el piso digital: aproximadamente 3.76 segundos con los valores actuales.

Al soltar, se guarda la ganancia digital calculada en ese instante junto con la frecuencia, oído y tiempo transcurrido. El temporizador de seguridad se alinea con el tiempo calculado para alcanzar el piso digital, en lugar de cortar el descenso a los cuatro segundos. Si se alcanza el piso digital sin que el usuario suelte, el punto se registra como sin respuesta al límite exploratorio. Si se pierde el foco o se cancela la interacción, el ensayo se invalida y no avanza como respuesta.

Estos valores son parámetros de software para ensayo funcional, no niveles acústicos medidos. No equivalen a dB SPL ni dB HL, no garantizan el mismo nivel entre dispositivos y audífonos, y no deben interpretarse como umbrales. Mantener el volumen del dispositivo en un nivel bajo y cómodo; detener la prueba ante cualquier molestia.

### Parámetros que no deben inventarse

El comportamiento de interacción está definido, pero todavía no están aprobados los parámetros necesarios para interpretar el resultado como umbral:
- nivel inicial y nivel mínimo de estímulo;
- curva y velocidad de disminución del nivel;
- pasos y unidades de nivel;
- calibración electroacústica por frecuencia, canal, dispositivo y transductor;
- corrección por latencia/reacción del usuario;
- repetición de puntos, confirmación de respuestas y manejo de respuestas inconsistentes;
- límite seguro de salida y comportamiento al alcanzar el mínimo sin soltar el botón.

No se debe traducir la amplitud digital del navegador a dB HL. El resultado de cada punto se conservará como dato exploratorio hasta que la cadena de reproducción y el procedimiento estén calibrados y validados frente a un audiómetro de referencia y aprobados por un profesional de audiología.

La interfaz y la secuencia de frecuencias pueden implementarse sin afirmar validez clínica. El algoritmo de disminución y cualquier conversión a umbrales clínicos quedan bloqueados hasta contar con parámetros acústicos y validación documentados.



## Control de integridad del registro exploratorio

El módulo `js/session-quality.js` revisa, sin interpretación clínica:
- Los 16 puntos esperados (ocho frecuencias por cada oído).
- Puntos faltantes y frecuencias duplicadas.
- Respuestas inválidas o ensayos marcados como interrumpidos.
- Ausencia de latencia o nivel digital registrado.
- Estado de cierre de la sesión.

Los estados posibles son `complete`, `incomplete` y `review_required`. Un registro completo significa únicamente que la estructura esperada está íntegra; no significa que el estímulo haya sido audible, que los canales estén aislados, que exista calibración ni que los resultados sean clínicamente válidos. El resumen se incorpora a la exportación JSON.


## Funcionamiento offline

La aplicación incorpora un manifiesto web y un service worker para almacenar la interfaz estática y sus módulos principales después de la primera visita. La caché offline no guarda respuestas de sesiones ni transmite información. La descarga JSON sigue siendo una acción local del usuario. Para activar esta función en producción se requiere desplegar el sitio mediante HTTPS; el repositorio todavía debe tener GitHub Pages habilitado.
