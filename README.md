# Audiología

Aplicación web independiente para desarrollar un flujo de tamizaje auditivo digital.

## Estado actual

La rama `main` contiene un prototipo inicial en `index.html` que permite activar Web Audio, reproducir tonos senoidales de 500 a 8000 Hz, etiquetar ensayos por oído y registrar respuestas manuales.

**No está calibrado en dB HL, no determina umbrales clínicos y no debe utilizarse para diagnóstico ni decisiones médicas.** La selección de oído solo etiqueta el ensayo; no garantiza aislamiento acústico entre canales.

## Principios

1. Mantener este repositorio independiente de `sistema-cognitivo-voz`.
2. No modificar credenciales, políticas ni datos del Supabase original.
3. Separar interfaz, motor de estímulos, protocolo, audiograma y persistencia.
4. No mostrar umbrales en dB HL hasta validar la cadena de reproducción mediante calibración electroacústica.
5. Registrar dispositivo, transductor, calibración, condiciones ambientales y calidad de medición.
6. No interpretar una ausencia de respuesta como anacusia por sí sola.

## Etapas pendientes

- Interfaz circular por oído y frecuencia.
- Control ambiental validado.
- Audiograma OD/OI con bandas de clasificación y referencia normativa explícita.
- Prueba de dígitos, historial e informe PDF.
- Esquema de datos y políticas RLS propios.
- Envío por WhatsApp con consentimiento y backend seguro.

## Publicación

Para obtener una URL pública, habilitar GitHub Pages en la configuración del repositorio. La existencia del archivo en GitHub no significa que Pages ya esté desplegado.
