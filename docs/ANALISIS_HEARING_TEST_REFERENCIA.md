# Análisis técnico de Hearing Test 1.1.1 y decisiones para AUDIOLOGÍA

Fecha de revisión: 2026-12-18  
Paquete analizado: `com.hearing.guru-1001001_arm64-v8a.xapk`  
Nombre visible: Hearing Test  
Versión: 1.1.1 (versionCode 1001001)  
Arquitectura: ARM64-v8a  
SDK mínimo declarado en el manifiesto del paquete: 32  
SDK objetivo declarado: 37

## 1. Alcance y método

Se inspeccionó el contenedor XAPK, el APK base, los APK split incluidos, las cadenas visibles del DEX y los fotogramas extraídos del video de uso aportado por el usuario.

Este análisis es estático y observacional. No se ejecutó la aplicación en un entorno instrumentado, no se capturó la salida eléctrica/acústica y no se dispuso de una descompilación legible del flujo de control. Por tanto, se separan los hallazgos observados de las hipótesis pendientes. El análisis no intenta copiar código propietario.

## 2. Hallazgos verificables en el paquete

El manifiesto de distribución identifica:
- Paquete: `com.hearing.guru`.
- Nombre: `Hearing Test`.
- Versión: `1.1.1`.
- Version code: `1001001`.
- Paquetes divididos: base, ABI ARM64-v8a, idioma español y recursos xxhdpi.

En las cadenas del DEX aparecen:
- `ToneData(frequencyIndex=...`
- `AdvancedToneData(frequencyIndex=...`
- `KidsToneData(frequencyIndex=...`
- `ToneResult(index=...`
- `leftDbs=`
- `rightDbs=`
- Una referencia de tipo a `android.media.AudioTrack`.

Interpretación limitada:
- Los nombres muestran modelos de datos relacionados con tonos, resultados y valores asociados a oído izquierdo/derecho.
- Los nombres `leftDbs` y `rightDbs` sugieren que la aplicación conserva valores denominados dB para ambos oídos, pero el nombre de un campo no demuestra unidad física, referencia de calibración ni que esos valores sean dB HL.
- La referencia a AudioTrack no basta para reconstruir el generador, la envolvente o el volumen real.
- La presencia de clases separadas para tonos avanzados e infantiles sugiere más de un modo o perfil, pero no demuestra sus algoritmos.

## 3. Hallazgos observados en el video

El usuario realizó personalmente la prueba y aceleró deliberadamente la navegación entre nodos para acortar el video. En consecuencia, los intervalos del video NO representan la duración normal de cada nodo y no deben usarse para inferir la velocidad de la aplicación.

En las capturas se observan:
- Una pantalla de preparación que pide conectar auriculares y poner el volumen al máximo.
- La pantalla «Prueba rápida».
- La frecuencia del nodo (en los fotogramas disponibles se observan, entre otras, 125 Hz, 250 Hz, 1 kHz, 2 kHz y 4 kHz).
- La etiqueta «Valor actual», sin una lectura numérica legible en los fotogramas aportados.
- La pregunta «¿Puedes oír un sonido?» y un botón «OÍR SONIDO».
- Selección visual del oído izquierdo/derecho.
- Pantalla de prueba completada, resultados gráficos y un módulo posterior de sensibilidad a sonidos comunes del habla.

El botón observado es de confirmación «OÍR SONIDO». El video no demuestra que sea un control de pulsación sostenida ni que el usuario tenga que soltarlo al dejar de oír. Esa mecánica no debe atribuirse a Hearing Test sin una prueba específica.



### 3.1. Recursos de audio empaquetados
En los APK base y ARM64 inspeccionados no se encontraron archivos de audio con extensiones WAV, MP3, OGG, M4A, AAC, FLAC o PCM. Esto es compatible con la hipótesis de generación de tonos en tiempo real, pero no la demuestra: el código puede sintetizar audio o cargar recursos de otra forma. Se necesita inspección dinámica o descompilación de las rutas de reproducción para confirmarlo.

## 4. Lo que aún no puede afirmarse sobre su intensidad

Con el material disponible no se ha verificado:
1. Si la intensidad aumenta, disminuye o sigue una secuencia de niveles discretos durante cada nodo.
2. La función matemática de la envolvente.
3. Los pasos en dB o unidades internas por actualización.
4. Los niveles iniciales o máximos por frecuencia.
5. Si los valores guardados como `leftDbs` y `rightDbs` son dB SPL, dB HL, dBFS, valores relativos o una escala propietaria.
6. Si la aplicación aplica correcciones específicas por modelo de auricular.
7. Si existe una calibración trazable a un acoplador y a niveles de referencia por frecuencia.
8. Si el volumen del sistema operativo se fija, se comprueba o solo se recomienda al usuario.

No se deben inferir valores numéricos de intensidad a partir del nombre de los campos ni de la etiqueta «Valor actual».

## 5. Implicaciones para AUDIOLOGÍA

### 5.1 No copiar una curva desconocida

El motor actual de AUDIOLOGÍA usa una rampa digital descendente:
- ganancia inicial: 0.018;
- ganancia mínima digital: 0.0001;
- atenuación configurada: 12 dB/s;
- duración matemática aproximada hasta el piso digital: 3.76 s.

Estos valores describen una relación digital de amplitud. No son dB SPL ni dB HL y no permiten calcular por sí solos la presión sonora en el oído. Tampoco se deben comparar directamente con los valores internos de Hearing Test.

No se recomienda cambiar los niveles ni acelerar la rampa hasta disponer de mediciones electroacústicas reproducibles.

### 5.2 Control de exposición y personas con pérdida auditiva profunda

Una persona con pérdida auditiva severa o profunda podría no percibir el estímulo dentro del rango de salida disponible. No es seguro resolverlo elevando indefinidamente el nivel.

La aplicación debe:
- mantener un límite máximo de salida conservador y verificable;
- detener el estímulo al alcanzar ese límite;
- registrar «Sin respuesta dentro del rango de salida disponible»;
- no traducir esa respuesta a «anacusia» ni a un umbral clínico;
- no mostrar instrucciones para subir el volumen más allá del límite validado;
- detener inmediatamente el tono si el usuario informa molestia.

El límite acústico no puede establecerse con una cifra universal de ganancia digital: depende del transductor, dispositivo, acoplamiento, canal, frecuencia y configuración de salida. Hasta medir la cadena completa, la aplicación debe permanecer identificada como prototipo no calibrado y no clínico.

### 5.3 No confundir tres resultados

Para cada frecuencia deben distinguirse:
- **Respuesta percibida:** el usuario indica que escuchó el tono.
- **Sin respuesta al límite del equipo:** no indicó percepción antes de alcanzar el límite de salida configurado.
- **Ensayo inválido:** interrupción, cambio de dispositivo, pérdida de foco, error de reproducción o condición ambiental no aceptable.

Ninguno de estos estados, por sí solo, diagnostica anacusia ni determina un umbral en dB HL.

## 6. Arquitectura de intensidad recomendada, pendiente de calibración

La siguiente estructura es una especificación de diseño, no una tabla de niveles autorizados:

| Campo | Propósito | Estado |
|---|---|---|
| frequencyHz | Frecuencia nominal del tono | Definida por la secuencia |
| ear | Canal/oído solicitado | Definido por el flujo |
| digitalGain | Ganancia lineal aplicada al generador | Disponible como magnitud digital |
| digitalLevelDbfs | Nivel digital relativo calculado | No equivale a SPL/HL |
| calibratedSpl | Salida medida en dB SPL | Pendiente de medición |
| referenceLevel | Referencia audiométrica aplicable | Pendiente de transductor/norma |
| maxSafeOutput | Techo acústico validado | No definido aún |
| calibrationId | Trazabilidad de calibración | Pendiente |
| transducerId | Modelo y unidad de auricular | Debe registrarse |
| outputDeviceId | Dispositivo/cadena de reproducción | Debe registrarse |

El motor futuro debe rechazar cualquier perfil de calibración incompleto o que no corresponda al dispositivo y transductor identificados. La aplicación no debe convertir una ganancia digital a dB HL mediante una fórmula genérica.

## 7. Comparación funcional

| Aspecto | Hearing Test observado | AUDIOLOGÍA actual |
|---|---|---|
| Identificación de frecuencia | Visible en cada nodo | 8 frecuencias definidas |
| Selección de oído | Visual L/R | OD y luego OI |
| Respuesta del usuario | Botón «OÍR SONIDO» | Pulsación al percibir y liberación al dejar de percibir |
| Intensidad mostrada | Etiqueta «Valor actual»; cifra no legible | Ganancia digital interna |
| Datos por oído | Cadenas `leftDbs` / `rightDbs` presentes | Registro por oído/frecuencia |
| Curva de intensidad | No verificada | Rampa digital descendente conocida |
| Calibración acústica | No verificada por este análisis | Pendiente de validación externa |
| Interpretación clínica | No demostrada por el APK/video | Explícitamente exploratoria |

## 8. Plan de verificación para cerrar la comparación

Para conocer realmente la curva de Hearing Test:
1. Realizar una prueba controlada en el teléfono del usuario, sin acelerar los nodos.
2. Grabar cada nodo con su valor actual legible y anotar el momento de la respuesta.
3. Repetir por frecuencia y oído, manteniendo el mismo teléfono, auriculares y volumen.
4. Registrar si el valor cambia antes o después de tocar «OÍR SONIDO».
5. Si se requiere conocer dB SPL, medir la salida con acoplador e instrumental electroacústico adecuado; la pantalla o el APK no sustituyen esa medición.
6. Comparar la curva observada con AUDIOLOGÍA solo después de establecer si ambos valores usan la misma magnitud y referencia.

## 9. Decisiones de implementación

- No cambiar los parámetros de la rampa de AUDIOLOGÍA basándose en valores no verificados de Hearing Test.
- No elevar el volumen máximo ni introducir una compensación automática para «alcanzar» a personas con pérdida profunda.
- Mantener la etiqueta de salida digital relativa y el estado no calibrado.
- Mecánica acordada: iniciar el estímulo, presionar al percibirlo y soltar al dejar de percibirlo. AUDIOLOGÍA registra ambos instantes, sus ganancias digitales relativas y las marcas temporales; prepara enseguida la siguiente frecuencia.
- Mantener separado el flujo de seguimiento perceptual continuo de una audiometría tonal por umbrales (por ejemplo, Hughson-Westlake).
- No modificar el repositorio fuente `sistema-cognitivo-voz` ni su proyecto Supabase.

## 10. Conclusión

El XAPK y el video aportan evidencia de que Hearing Test maneja modelos de tonos y resultados por oído, presenta frecuencias y muestra una interfaz de confirmación auditiva. No aportan evidencia suficiente para conocer su curva de intensidad, sus límites acústicos o su calibración.

La decisión técnicamente correcta para AUDIOLOGÍA es no aumentar ni modificar la salida hasta caracterizar la cadena de reproducción mediante medición. El siguiente avance debe centrarse en la trazabilidad de intensidad por frecuencia y canal, el límite máximo acústico validado y la distinción explícita entre respuesta, ausencia de respuesta al límite e intento inválido.
