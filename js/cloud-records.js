export const SUPABASE_URL = "https://fmsxhkkjwaqdblzdmkui.supabase.co";
export const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_M6-XJVAlWYg7haVKiw42Aw_TpyDOGXL";
export const AUDIOLOGY_API_URL = `${SUPABASE_URL}/functions/v1/audiology-api`;

async function api(action, payload = {}, accessToken = "") {
  const response = await fetch(AUDIOLOGY_API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: SUPABASE_PUBLISHABLE_KEY,
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {})
    },
    body: JSON.stringify({ action, ...payload })
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || data.error) throw new Error(data.error || `Error de servidor (${response.status})`);
  return data;
}

export function saveCloudRecord(session, { participant = {}, whatsappPhone = "", whatsappConsent = false, dataConsent = false } = {}) {
  return api("submit", {
    session,
    participant: {
      name: String(participant.name || "").trim(),
      age: participant.age ?? null,
      sex: participant.sex || null
    },
    whatsapp_phone: whatsappPhone,
    whatsapp_consent: Boolean(whatsappConsent),
    data_consent: Boolean(dataConsent)
  });
}

export function getPublicReport(token) {
  return api("report", { token });
}

export function requestOwnerLogin(email) {
  const clean = String(email || "").trim().toLowerCase();
  if (!clean || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) throw new Error("Ingresa un correo válido.");
  const redirectTo = new URL("./owner.html", location.href).href;
  const endpoint = new URL(`${SUPABASE_URL}/auth/v1/otp`);
  endpoint.searchParams.set("redirect_to", redirectTo);
  return fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: SUPABASE_PUBLISHABLE_KEY },
    body: JSON.stringify({ email: clean, create_user: true })
  }).then(async (r) => {
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(data.msg || data.message || "No se pudo enviar el enlace de acceso.");
    return data;
  });
}

export async function getOwnerToken() {
  const params = new URLSearchParams(location.hash.slice(1));
  const accessToken = params.get("access_token");
  if (accessToken) {
    history.replaceState(null, "", location.pathname + location.search);
    return accessToken;
  }
  const query = new URLSearchParams(location.search);
  const tokenHash = query.get("token_hash");
  if (tokenHash) {
    const type = query.get("type") || "magiclink";
    const response = await fetch(`${SUPABASE_URL}/auth/v1/verify`, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: SUPABASE_PUBLISHABLE_KEY },
      body: JSON.stringify({ token_hash: tokenHash, type })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.access_token) throw new Error(data.msg || data.message || "El enlace de acceso expiró o no es válido.");
    history.replaceState(null, "", location.pathname);
    return data.access_token;
  }
  return sessionStorage.getItem("audiologia.owner.access_token") || "";
}

export function storeOwnerToken(token) {
  if (token) sessionStorage.setItem("audiologia.owner.access_token", token);
  else sessionStorage.removeItem("audiologia.owner.access_token");
}

export function ownerApi(action, payload, token) {
  return api(action, payload, token);
}
