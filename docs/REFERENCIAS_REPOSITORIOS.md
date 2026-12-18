# Revisión de repositorios abiertos para AUDIOLOGÍA

Fecha de revisión: 18-12-2026.

Esta revisión identifica patrones técnicos que pueden orientar el desarrollo. No implica que AUDIOLOGÍA haya heredado validación clínica, calibración o resultados de esos proyectos.

## Repositorios revisados

| Proyecto | Licencia identificada en GitHub | Elementos de interés | Decisión |
|---|---|---|---|
| [UW AHSLAB Hearing Screener](https://github.com/AHSLab-UW/UWAHSLAB_Hearing_Screener) | MIT | Registro de ensayos, calibración de nivel, RETSPL específicos de transductor y análisis de ruido ambiental con supuestos explícitos. | Referencia metodológica. No copiar sus factores de calibración ni umbrales ambientales: dependen de transductor, acoplador, procedimiento y validación. |
| [YourEar](https://github.com/IsmaelMartinez/yourear) | MIT | Separación modular, PWA local, pruebas, documentación de límites de hardware y flujo de audiometría. | Referencia arquitectónica. No importar sus niveles ni su procedimiento como clínicamente equivalentes. |
| [HeadphoneCheck](https://github.com/mcdermottLab/HeadphoneCheck) | BSD-2-Clause | Prueba específica para detectar uso de altavoces frente a audífonos mediante una tarea de escucha. | Referencia para una futura verificación de audífonos; no es un test de calibración ni identifica el modelo del transductor. |
| [OpenAudiogram](https://github.com/Nikolai-hearme/open-audiogram) | MIT | Renderizado SVG de audiograma y estructura de informes imprimibles. | Referencia para futura visualización e informe. El audiograma de AUDIOLOGÍA conserva su propia clasificación y barreras clínicas. |
| [Hearing Check](https://github.com/KeyesCode/hearing-test) | Revisar licencia antes de reutilizar | Prueba por escalera, verificación de canal, audiograma y parada de emergencia. | Referencia funcional únicamente; no copiar código hasta verificar licencia y metodología. |

## Límites que se mantienen

- La ganancia de Web Audio no es dB SPL ni dB HL.
- Un control de ruido basado en micrófono requiere calibración y límites de banda compatibles con el transductor utilizado.
- Un chequeo de audífonos no sustituye la comprobación física de canal, respuesta en frecuencia ni calibración.
- Los valores RETSPL no son universales: dependen del transductor, acoplador y estándar aplicable.
- No se importan algoritmos de umbral, tablas de corrección ni modelos poblacionales sin revisar fuentes, licencia, población y validación.
- No se copia código externo en esta fase; se registran las referencias y se implementan módulos propios de integridad de sesión.

## Próximas decisiones técnicas

1. Validar físicamente la reproducción monoaural y el aislamiento OD/OI.
2. Seleccionar transductor y método de calibración trazable.
3. Definir medición de ruido con instrumento/protocolo compatibles.
4. Revisar el procedimiento de respuesta y repetición con profesional de audiología.
5. Diseñar el audiograma e informe solo para datos cuyo estado de calibración y validez esté documentado.
