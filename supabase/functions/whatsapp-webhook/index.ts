import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const SUPABASE_URL = (Deno.env.get("SUPABASE_URL") || "").replace(/\/$/, "");
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
const VERIFY_TOKEN = Deno.env.get("WHATSAPP_WEBHOOK_VERIFY_TOKEN") || "";
const APP_SECRET = Deno.env.get("WHATSAPP_APP_SECRET") || "";

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8" }
  });
}

function text(value: string, status = 200) {
  return new Response(value, {
    status,
    headers: { "Content-Type": "text/plain; charset=utf-8" }
  });
}

function safeString(value: unknown, max = 255): string | null {
  if (typeof value !== "string" || !value) return null;
  return value.slice(0, max);
}

function timestampFromUnix(value: unknown): string | null {
  const seconds = Number(value);
  if (!Number.isFinite(seconds) || seconds <= 0) return null;
  const date = new Date(seconds * 1000);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let difference = 0;
  for (let i = 0; i < a.length; i++) {
    difference |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return difference === 0;
}

async function isValidMetaSignature(rawBody: string, signatureHeader: string | null): Promise<boolean> {
  if (!APP_SECRET || !signatureHeader || !signatureHeader.toLowerCase().startsWith("sha256=")) {
    return false;
  }

  const received = signatureHeader.slice(7).toLowerCase();
  if (!/^[a-f0-9]{64}$/.test(received)) return false;

  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(APP_SECRET),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const digest = new Uint8Array(
    await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(rawBody))
  );
  const expected = Array.from(digest, byte => byte.toString(16).padStart(2, "0")).join("");
  return constantTimeEqual(expected, received);
}

async function rest(path: string, init: RequestInit = {}) {
  if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
    throw new Error("Supabase server configuration is missing.");
  }
  return fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: SERVICE_ROLE_KEY,
      Authorization: `Bearer ${SERVICE_ROLE_KEY}`,
      "Content-Type": "application/json",
      ...(init.headers || {})
    }
  });
}

type WebhookEvent = {
  event_key: string;
  event_type: "message" | "status";
  message_id: string;
  sender_wa_id?: string | null;
  recipient_wa_id?: string | null;
  event_status?: string | null;
  message_type?: string | null;
  error_code?: string | null;
  event_timestamp?: string | null;
};

function extractEvents(payload: Record<string, unknown>): {
  events: WebhookEvent[];
  statuses: Array<Record<string, unknown>>;
} {
  const events: WebhookEvent[] = [];
  const statusesToUpdate: Array<Record<string, unknown>> = [];
  if (payload.object !== "whatsapp_business_account" || !Array.isArray(payload.entry)) {
    return { events, statuses: statusesToUpdate };
  }

  for (const entry of payload.entry) {
    if (!entry || typeof entry !== "object" || !Array.isArray((entry as Record<string, unknown>).changes)) {
      continue;
    }
    for (const change of (entry as Record<string, unknown>).changes as unknown[]) {
      if (!change || typeof change !== "object") continue;
      const item = change as Record<string, unknown>;
      if (item.field !== "messages" || !item.value || typeof item.value !== "object") continue;
      const value = item.value as Record<string, unknown>;

      if (Array.isArray(value.messages)) {
        for (const rawMessage of value.messages) {
          if (!rawMessage || typeof rawMessage !== "object") continue;
          const message = rawMessage as Record<string, unknown>;
          const id = safeString(message.id);
          if (!id) continue;
          events.push({
            event_key: `message:${id}`,
            event_type: "message",
            message_id: id,
            sender_wa_id: safeString(message.from, 64),
            message_type: safeString(message.type, 50),
            event_timestamp: timestampFromUnix(message.timestamp)
          });
        }
      }

      if (Array.isArray(value.statuses)) {
        for (const rawStatus of value.statuses) {
          if (!rawStatus || typeof rawStatus !== "object") continue;
          const status = rawStatus as Record<string, unknown>;
          const id = safeString(status.id);
          const state = safeString(status.status, 30);
          const unix = safeString(status.timestamp, 30);
          if (!id || !state) continue;
          const error = Array.isArray(status.errors) && status.errors[0] && typeof status.errors[0] === "object"
            ? status.errors[0] as Record<string, unknown>
            : null;
          const errorCode = error
            ? safeString(error.code === undefined ? error.title : String(error.code), 100)
            : null;
          events.push({
            event_key: `status:${id}:${state}:${unix || "unknown"}`,
            event_type: "status",
            message_id: id,
            recipient_wa_id: safeString(status.recipient_id, 64),
            event_status: state,
            error_code: errorCode,
            event_timestamp: timestampFromUnix(unix)
          });
          statusesToUpdate.push({
            id,
            status: state,
            timestamp: timestampFromUnix(unix),
            error_code: errorCode
          });
        }
      }
    }
  }
  return { events, statuses: statusesToUpdate };
}

async function updateAudiologyMessageStatus(status: Record<string, unknown>) {
  const id = safeString(status.id);
  const state = safeString(status.status, 30);
  if (!id || !state || !["sent", "delivered", "read", "failed"].includes(state)) return;

  const patch: Record<string, unknown> = { whatsapp_status: state };
  const eventTime = typeof status.timestamp === "string" ? status.timestamp : null;
  if (state === "delivered") patch.whatsapp_delivered_at = eventTime || new Date().toISOString();
  if (state === "read") patch.whatsapp_read_at = eventTime || new Date().toISOString();
  if (state === "failed") {
    patch.whatsapp_error = status.error_code ? `Meta delivery error: ${String(status.error_code).slice(0, 100)}` : "Meta reported a delivery failure.";
  }

  // Ignore delayed status events that would move a record backwards (e.g. sent after read).
  const allowedPrevious = state === "read"
    ? ["pending", "sent", "delivered"]
    : state === "delivered"
      ? ["pending", "sent"]
      : state === "failed"
        ? ["pending", "sent"]
        : ["pending"];

  const result = await rest(
    `audiology_records?whatsapp_message_id=eq.${encodeURIComponent(id)}&whatsapp_status=in.(${allowedPrevious.join(",")})`,
    { method: "PATCH", body: JSON.stringify(patch), headers: { Prefer: "return=minimal" } }
  );
  if (!result.ok) throw new Error(`Could not update message status (HTTP ${result.status}).`);
}

Deno.serve(async (req: Request) => {
  if (req.method === "GET") {
    if (!VERIFY_TOKEN) return text("Webhook verification is not configured.", 503);
    const url = new URL(req.url);
    const mode = url.searchParams.get("hub.mode");
    const token = url.searchParams.get("hub.verify_token");
    const challenge = url.searchParams.get("hub.challenge");
    if (mode === "subscribe" && token && constantTimeEqual(token, VERIFY_TOKEN) && challenge !== null) {
      return text(challenge);
    }
    return text("Webhook verification failed.", 403);
  }

  if (req.method !== "POST") {
    return json({ error: "Method not allowed." }, 405);
  }

  if (!APP_SECRET) return json({ error: "Webhook signature validation is not configured." }, 503);
  if (!SUPABASE_URL || !SERVICE_ROLE_KEY) return json({ error: "Webhook storage is not configured." }, 503);

  const contentLength = Number(req.headers.get("content-length") || 0);
  if (contentLength > 3_000_000) return json({ error: "Payload too large." }, 413);

  const rawBody = await req.text();
  if (new TextEncoder().encode(rawBody).byteLength > 3_000_000) {
    return json({ error: "Payload too large." }, 413);
  }
  const signature = req.headers.get("x-hub-signature-256");
  if (!(await isValidMetaSignature(rawBody, signature))) {
    return json({ error: "Invalid webhook signature." }, 401);
  }

  let payload: Record<string, unknown>;
  try {
    const parsed = JSON.parse(rawBody);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return json({ error: "Invalid webhook payload." }, 400);
    }
    payload = parsed as Record<string, unknown>;
  } catch {
    return json({ error: "Invalid JSON payload." }, 400);
  }

  const { events, statuses } = extractEvents(payload);
  try {
    if (events.length) {
      const inserted = await rest("whatsapp_webhook_events?on_conflict=event_key", {
        method: "POST",
        headers: { Prefer: "resolution=ignore-duplicates,return=minimal" },
        body: JSON.stringify(events)
      });
      if (!inserted.ok) {
        console.error("Webhook event insert failed:", inserted.status);
        return json({ error: "Could not store webhook events." }, 500);
      }
    }

    for (const status of statuses) {
      await updateAudiologyMessageStatus(status);
    }

    return json({ received: true, stored_events: events.length });
  } catch (error) {
    console.error("Webhook processing failed:", error instanceof Error ? error.message : "Unknown error");
    return json({ error: "Webhook processing failed." }, 500);
  }
});
