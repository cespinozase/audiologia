import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

export const SUPABASE_URL = "https://fmsxhkkjwaqdblzdmkui.supabase.co";
export const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_M6-XJVAlWYg7haVKiw42Aw_TpyDOGXL";

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    storage: globalThis.localStorage
  }
});

export async function signUp(email, password) {
  return supabase.auth.signUp({ email, password });
}
export async function signIn(email, password) {
  return supabase.auth.signInWithPassword({ email, password });
}
export async function signOut() {
  return supabase.auth.signOut();
}
export async function getCurrentUser() {
  const { data, error } = await supabase.auth.getUser();
  if (error && error.name !== "AuthSessionMissingError") throw error;
  return data.user ?? null;
}

function calibrationRecord() {
  try { return JSON.parse(localStorage.getItem("audiologia.calibration.record.v1") || "{}"); }
  catch { return {}; }
}

/**
 * Cloud sync is opt-in per session. RLS binds every write to auth.uid().
 * Never use a service-role key in this browser module.
 */
export async function syncSessionToCloud(session, user, { environment = {} } = {}) {
  if (!user?.id) throw new Error("Inicia sesión antes de sincronizar.");
  if (!session?.id || !Array.isArray(session.responses)) throw new Error("Sesión no válida.");
  const parent = {
    id: session.id,
    owner_id: user.id,
    participant_name: session.participant?.name || "",
    participant_age: session.participant?.age ?? null,
    session_status: session.status === "completed" ? "completed" : "in_progress",
    result_validity: "exploratory_only",
    calibration_status: session.calibration?.status || "not_calibrated",
    calibration_record: calibrationRecord(),
    device_metadata: session.device || {},
    environment_metadata: environment,
    protocol_version: "exploratory-v1",
    started_at: session.createdAt || new Date().toISOString(),
    completed_at: session.completedAt || null,
    updated_at: new Date().toISOString()
  };
  const { error: parentError } = await supabase
    .from("audiology_sessions")
    .upsert(parent, { onConflict: "id" });
  if (parentError) throw parentError;

  if (session.responses.length) {
    const responses = session.responses.map((r, index) => ({
      session_id: session.id,
      ear: r.ear,
      frequency_hz: Number(r.frequencyHz),
      response: r.response,
      trial_number: 1,
      relative_digital_level: r.digitalGainAtRelease ?? null,
      latency_ms: r.latencyMs ?? null,
      stimulus_metadata: {
        stimulus_id: r.stimulusId ?? null,
        interpretation: "exploratory_only",
        recorded_at: r.recordedAt ?? null,
        response_detail: r.responseDetail ?? null,
        perception_onset_ms: r.perceptionOnsetMs ?? null,
        digital_gain_at_perception: r.digitalGainAtPerception ?? null,
        digital_gain_at_release: r.digitalGainAtRelease ?? null,
        stimulus_started_at: r.stimulusStartedAt ?? null,
        perception_onset_at: r.perceptionOnsetAt ?? null,
        stimulus_ended_at: r.stimulusEndedAt ?? null,
        sequence_index: index
      }
    }));
    const { error: responseError } = await supabase
      .from("audiology_responses")
      .upsert(responses, { onConflict: "session_id,ear,frequency_hz,trial_number" });
    if (responseError) throw responseError;
  }
  return { sessionId: session.id, responsesSynced: session.responses.length };
}

export async function loadSessionsFromCloud(user) {
  if (!user?.id) throw new Error("Inicia sesión antes de consultar el historial.");
  const { data, error } = await supabase
    .from("audiology_sessions")
    .select("id,participant_name,participant_age,session_status,result_validity,started_at,completed_at,created_at")
    .order("created_at", { ascending: false })
    .limit(100);
  if (error) throw error;
  return data || [];
}
