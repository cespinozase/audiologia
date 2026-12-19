import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const corsHeaders = {
  "Access-Control-Allow-Origin": "https://cespinozase.github.io",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json"
};

function reply(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: corsHeaders });
}
async function rest(path: string, init: RequestInit = {}) {
  return fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: SERVICE_KEY,
      Authorization: `Bearer ${SERVICE_KEY}`,
      "Content-Type": "application/json",
      ...(init.headers || {})
    }
  });
}
async function ownerEmail(req: Request) {
  const auth = req.headers.get("Authorization") || "";
  if (!auth.startsWith("Bearer ")) return null;
  const userRes = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
    headers: { apikey: ANON_KEY, Authorization: auth }
  });
  if (!userRes.ok) return null;
  const user = await userRes.json();
  const email = String(user.email || "").toLowerCase();
  if (!email) return null;
  const allowed = await rest(`audiology_admin_allowlist?email=eq.${encodeURIComponent(email)}&active=eq.true&select=email`);
  if (!allowed.ok) return null;
  const rows = await allowed.json();
  return rows.length ? email : null;
}
function cleanPhone(value: unknown) {
  return String(value || "").replace(/\D/g, "");
}
async function sendWhatsApp(phone: string, name: string, token: string) {
  const access = Deno.env.get("WHATSAPP_ACCESS_TOKEN");
  const numberId = Deno.env.get("WHATSAPP_PHONE_NUMBER_ID");
  const template = Deno.env.get("WHATSAPP_TEMPLATE_NAME");
  const version = Deno.env.get("WHATSAPP_API_VERSION") || "v27.0";
  const site = Deno.env.get("AUDIOLOGY_PUBLIC_URL") || "https://cespinozase.github.io/audiologia";
  if (!access || !numberId || !template || !version) return { status: "api_not_configured" as const };
  const link = `${site.replace(/\/$/, "")}/report.html?token=${encodeURIComponent(token)}`;
  const response = await fetch(`https://graph.facebook.com/${version}/${numberId}/messages`, {
    method: "POST",
    headers: { Authorization: `Bearer ${access}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to: phone,
      type: "template",
      template: {
        name: template,
        language: { code: Deno.env.get("WHATSAPP_TEMPLATE_LANGUAGE") || "es" },
        components: [{ type: "body", parameters: [
          { type: "text", text: name || "Participante" },
          { type: "text", text: link }
        ] }]
      }
    })
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) return { status: "failed" as const, error: JSON.stringify(data).slice(0, 1000) };
  return { status: "sent" as const, messageId: data.messages?.[0]?.id || null };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return reply({ error: "Método no permitido." }, 405);
  try {
    const body = await req.json();
    const action = String(body.action || "");

    if (action === "submit") {
      const authHeader = req.headers.get("Authorization") || "";
      const ownerSubmission = authHeader.startsWith("Bearer ") ? Boolean(await ownerEmail(req)) : false;
      const dataConsent = body.data_consent === true;
      if (!ownerSubmission && !dataConsent) return reply({ error: "Se requiere autorización para almacenar el informe en la nube." }, 400);
      const session = body.session;
      if (!session || typeof session.id !== "string" || !Array.isArray(session.responses) ||
          session.status !== "completed" || session.responses.length < 16 || session.responses.length > 22) {
        return reply({ error: "La evaluación debe estar completa antes de guardarse." }, 400);
      }
      if (JSON.stringify(session).length > 250000) return reply({ error: "El informe supera el tamaño permitido." }, 413);
      const participant = body.participant || {};
      const name = String(participant.name || "").trim().slice(0, 80);
      const age = participant.age === null || participant.age === "" || participant.age === undefined ? null : Number(participant.age);
      if (age !== null && (!Number.isInteger(age) || age < 1 || age > 120)) return reply({ error: "Edad no válida." }, 400);
      const sex = ["female", "male", "other", "prefer_not_to_say"].includes(participant.sex) ? participant.sex : null;
      const phone = cleanPhone(body.whatsapp_phone);
      const consent = body.whatsapp_consent === true;
      if (phone && (phone.length < 8 || phone.length > 15)) return reply({ error: "Número WhatsApp inválido. Incluye código de país." }, 400);
      if (consent && !phone) return reply({ error: "Se requiere un número para autorizar el envío." }, 400);

      const existingRes = await rest(`audiology_records?session_id=eq.${encodeURIComponent(session.id)}&select=id,report_token,whatsapp_status,whatsapp_phone`);
      if (!existingRes.ok) return reply({ error: "No se pudo verificar el registro." }, 500);
      const existing = await existingRes.json();
      const token = existing[0]?.report_token || crypto.randomUUID();
      let status = "not_requested";
      let sentId = null;
      let sendError = null;
      const alreadySent = Boolean(phone && consent && existing[0]?.whatsapp_status === "sent" && existing[0]?.whatsapp_phone === phone);
      if (phone && consent) status = alreadySent ? "sent" : "pending";
      const record = {
        session_id: session.id,
        participant_name: name,
        participant_age: age,
        participant_sex: sex,
        whatsapp_phone: phone || null,
        whatsapp_consent: consent,
        session_data: { ...session, participant: { ...(session.participant || {}), name, age, sex }, consent: { data_storage: dataConsent ? true : null, whatsapp: consent, recorded_at: new Date().toISOString(), source: ownerSubmission ? "owner_migration" : "participant" } },
        report_token: token,
        whatsapp_status: status
      };
      const save = await rest("audiology_records?on_conflict=session_id", {
        method: "POST",
        headers: { Prefer: "resolution=merge-duplicates,return=representation" },
        body: JSON.stringify(record)
      });
      if (!save.ok) return reply({ error: "No se pudo guardar el informe en la base de datos." }, 500);
      const savedRows = await save.json();
      if (phone && consent && !alreadySent) {
        const result = await sendWhatsApp(phone, name, token);
        status = result.status;
        sentId = result.messageId || null;
        sendError = result.error || null;
        await rest(`audiology_records?session_id=eq.${encodeURIComponent(session.id)}`, {
          method: "PATCH",
          body: JSON.stringify({
            whatsapp_status: status,
            whatsapp_message_id: sentId,
            whatsapp_error: sendError,
            whatsapp_sent_at: status === "sent" ? new Date().toISOString() : null,
            updated_at: new Date().toISOString()
          })
        });
      }
      return reply({ id: savedRows[0]?.id, report_token: token, whatsapp_status: status });
    }

    if (action === "report") {
      const token = String(body.token || "");
      if (!/^[0-9a-f-]{36}$/i.test(token)) return reply({ error: "Enlace de informe no válido." }, 400);
      const result = await rest(`audiology_records?report_token=eq.${encodeURIComponent(token)}&select=session_data,participant_name,participant_age,participant_sex,created_at`);
      if (!result.ok) return reply({ error: "No se pudo recuperar el informe." }, 500);
      const rows = await result.json();
      if (!rows.length) return reply({ error: "Informe no encontrado." }, 404);
      return reply({ record: rows[0] });
    }

    if (action === "whatsapp_status") {
      const email = await ownerEmail(req);
      if (!email) return reply({ error: "Acceso no autorizado. Tu correo no está habilitado como propietario." }, 403);
      const configured = {
        access_token: Boolean(Deno.env.get("WHATSAPP_ACCESS_TOKEN")),
        phone_number_id: Boolean(Deno.env.get("WHATSAPP_PHONE_NUMBER_ID")),
        template_name: Boolean(Deno.env.get("WHATSAPP_TEMPLATE_NAME")),
        api_version: true
      };
      const ready = Object.values(configured).every(Boolean);
      return reply({
        configured,
        ready,
        template_language: Deno.env.get("WHATSAPP_TEMPLATE_LANGUAGE") || "es",
        template_name: Deno.env.get("WHATSAPP_TEMPLATE_NAME") || null,
        api_version: Deno.env.get("WHATSAPP_API_VERSION") || "v27.0",
        public_url: Deno.env.get("AUDIOLOGY_PUBLIC_URL") || "https://cespinozase.github.io/audiologia"
      });
    }

    if (action === "resend_whatsapp") {
      const email = await ownerEmail(req);
      if (!email) return reply({ error: "Acceso no autorizado. Tu correo no está habilitado como propietario." }, 403);
      const sessionId = String(body.session_id || "").trim().slice(0, 120);
      if (!sessionId) return reply({ error: "Falta el código de sesión." }, 400);
      const lookup = await rest(`audiology_records?session_id=eq.${encodeURIComponent(sessionId)}&select=session_id,participant_name,report_token,whatsapp_phone,whatsapp_consent`);
      if (!lookup.ok) return reply({ error: "No se pudo recuperar la evaluación." }, 500);
      const rows = await lookup.json();
      if (!rows.length) return reply({ error: "Evaluación no encontrada." }, 404);
      const record = rows[0];
      if (!record.whatsapp_consent || !record.whatsapp_phone) {
        return reply({ error: "No existe autorización y número de WhatsApp para este informe." }, 409);
      }
      const result = await sendWhatsApp(record.whatsapp_phone, record.participant_name || "Participante", record.report_token);
      const updatedAt = new Date().toISOString();
      const patch = await rest(`audiology_records?session_id=eq.${encodeURIComponent(sessionId)}`, {
        method: "PATCH",
        body: JSON.stringify({
          whatsapp_status: result.status,
          whatsapp_message_id: result.messageId || null,
          whatsapp_error: result.error || null,
          whatsapp_sent_at: result.status === "sent" ? updatedAt : null,
          updated_at: updatedAt
        })
      });
      if (!patch.ok) return reply({ error: "WhatsApp fue procesado, pero no se pudo actualizar el estado del informe." }, 500);
      return reply({ whatsapp_status: result.status, message_id: result.messageId || null, error: result.error || null });
    }

    if (action === "list") {
      const email = await ownerEmail(req);
      if (!email) return reply({ error: "Acceso no autorizado. Tu correo no está habilitado como propietario." }, 403);
      const result = await rest("audiology_records?select=id,session_id,participant_name,participant_age,participant_sex,whatsapp_phone,whatsapp_consent,whatsapp_status,whatsapp_error,report_token,created_at,session_data&order=created_at.desc&limit=500");
      if (!result.ok) return reply({ error: "No se pudieron consultar los registros." }, 500);
      return reply({ records: await result.json(), owner: email });
    }

    return reply({ error: "Acción no reconocida." }, 400);
  } catch (error) {
    return reply({ error: error instanceof Error ? error.message : "Error interno." }, 500);
  }
});
