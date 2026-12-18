# Especificación funcional AUDIOLOGÍA — versión 1

## 1. Propósito

Definir la aplicación de evaluación auditiva tomando como referencia las diez imágenes de interfaz incorporadas al repositorio. La aplicación se desarrolla de forma independiente y no reutiliza credenciales, datos ni servicios del proyecto fuente.

## 2. Principio de seguridad

La calibración electroacústica es un requisito previo para cualquier resultado expresado en dB HL o presentado como audiometría clínica. Una pantalla de calibración, una prueba de audibilidad o la selección de un modelo de audífono no constituyen por sí mismas una calibración.

Hasta contar con certificado y mediciones trazables por frecuencia, canal, dispositivo y transductor:
- Los ensayos solo pueden identificarse como exploratorios.
- La amplitud digital no se convierte a dB SPL ni dB HL.
- No se dibujan umbrales clínicos ni se asignan grados de pérdida auditiva.
- No se publican percentiles ni porcentajes de audición sin una base normativa identificada y validada.
- No se interpreta la falta de respuesta como anacusia.

## 3. Módulos de producto según las referencias visuales

### 3.1 Calibración inicial obligatoria

Referencia: `0.-CALIBRACION SI O SI.jpeg`.

La pantalla de entrada debe comprobar y registrar:
- Identificador de dispositivo y sistema operativo.
- Marca, modelo e identificador del transductor.
- Canal de salida utilizado y configuración de volumen.
- Certificado de calibración, laboratorio, fecha, vigencia y norma aplicada.
- Mediciones trazables por frecuencia y canal, con unidades y correcciones.
- Evidencia de validación del conjunto dispositivo + transductor.

La secuencia visual de tonos de comprobación puede servir para verificar funcionamiento y audibilidad, pero no sustituye las mediciones electroacústicas con acoplador/oreja artificial y equipo de referencia. Si no existe evidencia válida, el sistema debe impedir el modo clínico y ofrecer únicamente un modo demostrativo claramente exploratorio.

### 3.2 Prueba rápida de audición

Referencia: `1.- opcion1 prueba rapida de audicion.jpeg`.

- Pantalla de inicio con cancelación.
- Secuencia breve de estímulos conforme a un protocolo documentado.
- Indicador circular de progreso.
- Confirmación de finalización y acceso a resultados.
- La modalidad y los estímulos concretos quedan pendientes de definir y validar; no se debe asumir que la prueba tonal de 16 puntos ya equivale a esta modalidad rápida.

### 3.3 Resultados de prueba rápida

Referencia: `1.- opcion1 resultados de prueba audicion.jpeg`.

- Resumen separado por oído.
- Visualización de resultados solo si el algoritmo y la calibración los respaldan.
- Comparación entre oídos con descripción comprensible.
- La prueba de habla/dígitos se presenta como módulo separado.
- No mostrar porcentajes de sensibilidad ni curvas simuladas como si fueran mediciones reales.

### 3.4 Audiometría tonal

Referencia: `2.-opcion2 prueba de tonos.jpeg`.

- Audiograma con frecuencias por eje horizontal y nivel por eje vertical solo cuando exista calibración válida.
- Simbología convencional diferenciada por oído.
- Controles de respuesta claramente identificados.
- Navegación entre puntos y registro de incidencias.
- Mantener el flujo de interacción ya confirmado: OD primero, ocho frecuencias; luego OI; mantener presionado mientras se percibe el tono y soltar al dejar de percibirlo; transición inmediata al siguiente punto, sin reproducirlo hasta una nueva pulsación.
- Las respuestas actuales del prototipo siguen siendo exploratorias y no pueden colocarse como umbrales dB HL.

### 3.5 Control continuo del ruido ambiental

Referencias: `2.1-  boton de advertencia (MUCHO UIDO).jpeg` y `2.2.- BOTON DE ADVERTENCIA (RUIDOACEPTABLE).jpeg`.

- Solicitar permiso explícito para usar el micrófono.
- Mostrar actividad y tendencia del ruido mientras se realiza la prueba.
- Estados visuales diferenciados: ambiente aparentemente aceptable y ruido elevado.
- Ante ruido elevado, advertir que los resultados pueden ser imprecisos, registrar el evento y ofrecer pausar/repetir el punto.
- La decisión de continuar debe quedar registrada y no debe convertir una medición inválida en válida.
- Un micrófono integrado sin calibración solo permite métricas relativas o dBFS. No debe etiquetarse como dB SPL ni compararse con límites normativos de ruido audiométrico.
- Los umbrales de alerta deben proceder de un protocolo validado; no se deben inventar valores clínicos. Una primera implementación puede ofrecer un indicador relativo experimental, claramente rotulado.

### 3.6 Prueba de dígitos en ruido

Referencia: `3.-opcion 2 prueba de digitos.jpeg`.

- Presentación de estímulos de habla y respuesta mediante teclado numérico.
- Registro de estímulo, nivel/relación señal-ruido, respuesta, aciertos, errores y oído.
- El material de habla debe ser validado para español y para la población objetivo.
- Los niveles SNR y el algoritmo adaptativo requieren calibración y validación frente a un procedimiento de referencia.
- No fabricar curvas psicométricas, porcentajes ni umbrales a partir de datos de ejemplo.

### 3.7 Estadísticas y percentiles

Referencia: `4.- OUTPUT1.jpeg`.

- Selección de edad o grupo etario.
- Curvas percentilares por frecuencia y oído, con fuente, población, tamaño muestral, fecha y método estadístico documentados.
- El cálculo debe utilizar una base normativa autorizada y metodológicamente compatible.
- Si no hay una base validada, ocultar el cálculo y mostrar que está pendiente; no interpolar ni inventar percentiles.

### 3.8 Almacenamiento e historial

Referencia: `5.-ALMACENAMIENTO Y REGISTRO.jpeg`.

- Historial cronológico de evaluaciones.
- Cada registro debe conservar protocolo y versión, fecha, dispositivo, transductor, calibración, condiciones ambientales, resultados, calidad e incidencias.
- Exportación local disponible antes de habilitar backend.
- El futuro backend será exclusivo de AUDIOLOGÍA, con autenticación, políticas RLS y minimización de datos.
- No conectar ni modificar el Supabase del proyecto fuente.

### 3.9 Informe PDF y envío

Referencia: `6.-REPORTE PARA ENVIARSE.jpeg`.

- Informe con identificación opcional, fecha, modalidad, audiogramas por oído, condiciones, equipo y trazabilidad.
- Incluir limitaciones y estado de calibración.
- No emitir diagnóstico automático.
- El envío por WhatsApp requiere consentimiento explícito, confirmación del número y un backend seguro compatible con las reglas de Meta.
- Si no se autoriza el envío, conservar el informe local y finalizar.

## 4. Orden propuesto de navegación

1. Bienvenida y explicación del alcance.
2. Calibración obligatoria / verificación de certificado.
3. Selección de modalidad: prueba rápida, tonos o dígitos.
4. Comprobación del ambiente y monitoreo durante la prueba.
5. Ejecución y registro.
6. Resultados y audiograma, condicionados por validez de los datos.
7. Estadísticas/percentiles, solo con base normativa.
8. Guardado local o en backend independiente.
9. Generación del informe y opción de compartir con consentimiento.

## 5. Estados de validez que deben mantenerse separados

- `demo`: interfaz y estímulos de demostración; no produce resultados clínicos.
- `exploratory`: respuestas registradas sin calibración clínica; no se expresan en dB HL.
- `calibrated_pending_validation`: existe evidencia de calibración, pero falta validación clínica del procedimiento.
- `clinically_validated`: calibración, procedimiento, ambiente, dispositivo y algoritmo cuentan con evidencia vigente y aprobación profesional documentada.

La transición entre estados debe depender de evidencia verificable y no de un botón de confirmación del operador.

## 6. Estado de implementación

Ya disponible:
- Prototipo tonal exploratorio de 16 puntos OD/OI.
- Registro local y exportación JSON.
- Control estructural de integridad.
- Maqueta de audiograma sin umbrales inventados.
- Puerta estructural de seguridad clínica.
- PWA/offline shell.

Pendiente:
- Pantalla y flujo de calibración con ingestión/verificación de evidencia real.
- Selector de modalidades y prueba rápida definida.
- Medidor ambiental continuo y validado.
- Prueba de dígitos con material español validado.
- Fuente normativa y motor de percentiles.
- Historial persistente, backend propio y RLS.
- Informe PDF y flujo WhatsApp con consentimiento.
- Pruebas físicas de dispositivos/transductores y validación clínica.

## 7. Referencias de diseño

Las imágenes de referencia están almacenadas en la raíz del repositorio:
- `0.-CALIBRACION SI O SI.jpeg`
- `1.- opcion1 prueba rapida de audicion.jpeg`
- `1.- opcion1 resultados de prueba audicion.jpeg`
- `2.-opcion2 prueba de tonos.jpeg`
- `2.1-  boton de advertencia (MUCHO UIDO).jpeg`
- `2.2.- BOTON DE ADVERTENCIA (RUIDOACEPTABLE).jpeg`
- `3.-opcion 2 prueba de digitos.jpeg`
- `4.- OUTPUT1.jpeg`
- `5.-ALMACENAMIENTO Y REGISTRO.jpeg`
- `6.-REPORTE PARA ENVIARSE.jpeg`
