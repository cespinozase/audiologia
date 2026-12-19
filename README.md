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


## Registro centralizado y panel del propietario

La versión de interfaz renovada conserva el audiograma como elemento visual principal y reduce el peso de los controles. El flujo final permite capturar nombre, edad y sexo (todos opcionales), además de un número de WhatsApp internacional y consentimiento expreso para su envío.

- Los informes completados se guardan en Supabase, tabla `public.audiology_records`, con la sesión completa en JSONB. El JSON se conserva como estructura de datos interna y para exportación desde el panel, no como descarga principal para el participante.
- El panel privado está en [owner.html](./owner.html). Requiere autenticación por correo y que el correo esté incluido en `public.audiology_admin_allowlist`.
- La Edge Function `audiology-api` realiza las operaciones de guardado, consulta privada y recuperación de informes mediante token UUID. Las tablas mantienen RLS habilitado y niegan el acceso directo a los roles públicos.
- El enlace individual del informe está en [report.html](./report.html) y permite abrir/imprimir el informe en PDF.
- El envío automatizado se realiza mediante WhatsApp Business Cloud API y una plantilla aprobada por Meta que reciba dos variables: nombre del participante y enlace al informe. No se utiliza `wa.me` ni se depende de que el participante tenga WhatsApp abierto.

### Configuración pendiente para habilitar el propietario y WhatsApp

1. Insertar el correo del propietario en `public.audiology_admin_allowlist` (solo una vez confirmado por el propietario). Luego solicitar el enlace OTP desde `owner.html`; el alta Auth por correo está habilitada y el acceso a los datos sigue condicionado por la allowlist.
2. Añadir `https://cespinozase.github.io/audiologia/owner.html` a las URL de redirección permitidas en Supabase Auth.
3. Configurar los secretos de la Edge Function `audiology-api`: `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_TEMPLATE_NAME`. La versión Graph API usa `v27.0` por defecto (se puede sobrescribir con `WHATSAPP_API_VERSION`); `WHATSAPP_TEMPLATE_LANGUAGE` usa `es` por defecto y `AUDIOLOGY_PUBLIC_URL` es opcional.
4. La plantilla aprobada debe tener dos parámetros de cuerpo, en este orden: nombre y enlace individual. Hasta que existan estos secretos y plantilla, los informes sí se guardan, pero la función devuelve `api_not_configured` y no intenta enviar mensajes.
5. La interfaz exige consentimiento explícito para almacenar el informe en la nube; el consentimiento de WhatsApp es separado y opcional. El propietario puede copiar el enlace individual del informe y reintentar envíos autorizados desde el panel. Un estado `sent` indica que Meta aceptó la solicitud, no que el destinatario haya abierto o recibido efectivamente el mensaje.

Las migraciones de las tablas y políticas están versionadas en `supabase/migrations/`. La versión anterior al rediseño se conserva en la rama Git `backup/2026-12-19-before-ui-redesign`.


### Webhooks de WhatsApp Cloud API

El receptor de Meta se mantiene separado de `audiology-api`: la función pública `whatsapp-webhook` atiende la verificación GET y las notificaciones POST. La verificación JWT del gateway de Supabase se desactiva únicamente para este endpoint; cada POST se autentica validando `X-Hub-Signature-256` con el App Secret de Meta.

El receptor registra únicamente metadatos de mensajes entrantes y estados de entrega. No almacena el texto de los mensajes ni el payload completo, para reducir la exposición de información personal.

**Secrets adicionales en Supabase (Edge Function Secrets):**
- `WHATSAPP_WEBHOOK_VERIFY_TOKEN`: cadena aleatoria elegida por el administrador; debe coincidir exactamente con el Verify Token que se introduce en Meta.
- `WHATSAPP_APP_SECRET`: App Secret de la aplicación AUDIOLOGÍA, disponible en Meta → Configuración de la aplicación → Básica. No es el token de acceso de WhatsApp.

**Despliegue en el proyecto existente:**

```bash
supabase link --project-ref fmsxhkkjwaqdblzdmkui
supabase migration list --remote
supabase db push --remote
supabase secrets set WHATSAPP_WEBHOOK_VERIFY_TOKEN="VALOR_SECRETO_ELEGIDO" WHATSAPP_APP_SECRET="APP_SECRET_DE_META"
supabase functions deploy whatsapp-webhook --project-ref fmsxhkkjwaqdblzdmkui --no-verify-jwt
```

**Callback URL para Meta:**

`https://fmsxhkkjwaqdblzdmkui.supabase.co/functions/v1/whatsapp-webhook`

Antes de ejecutar `db push --remote`, revisa `migration list --remote`: las tres migraciones anteriores del proyecto deben figurar aplicadas y solo la nueva migración de Webhooks debe quedar pendiente. Si aparecen migraciones antiguas pendientes o discrepancias, detente y reconcilia el historial antes de modificar la base de datos. La CLI v3 requiere indicar explícitamente `--remote` para que los comandos de base de datos apunten al proyecto alojado.

Después de guardar y verificar la URL en Meta, suscríbete al campo `messages` para recibir tanto mensajes entrantes como actualizaciones de estado. La entrega de eventos de producción también depende del estado de publicación de la aplicación en Meta.
