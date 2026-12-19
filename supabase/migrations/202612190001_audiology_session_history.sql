-- AUDIOLOGÍA: persistencia multiusuario con aislamiento por propietario.
-- Aplicar únicamente en un proyecto Supabase NUEVO e independiente de sistema-cognitivo-voz.
-- No almacenar datos de pacientes reales hasta aprobar privacidad, consentimiento y controles legales.

create extension if not exists pgcrypto;

create table if not exists public.audiology_sessions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  participant_name text not null default '',
  participant_age smallint,
  session_status text not null default 'in_progress'
    check (session_status in ('in_progress','completed','abandoned','review_required')),
  result_validity text not null default 'exploratory_only'
    check (result_validity in ('exploratory_only','calibrated_pending_validation','clinically_validated')),
  calibration_status text not null default 'not_calibrated'
    check (calibration_status in ('not_calibrated','pending_external_review','verified')),
  calibration_record jsonb not null default '{}'::jsonb,
  device_metadata jsonb not null default '{}'::jsonb,
  environment_metadata jsonb not null default '{}'::jsonb,
  protocol_version text not null default 'exploratory-v1',
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint participant_age_range check (participant_age is null or participant_age between 1 and 120)
);

create index if not exists audiology_sessions_owner_created_idx
  on public.audiology_sessions (owner_id, created_at desc);

create table if not exists public.audiology_responses (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.audiology_sessions(id) on delete cascade,
  ear text not null check (ear in ('right','left')),
  frequency_hz integer not null check (frequency_hz in (250,500,1000,2000,3000,4000,6000,8000)),
  response text not null check (response in ('heard','not_heard','invalid')),
  trial_number integer not null default 1 check (trial_number > 0),
  relative_digital_level numeric,
  latency_ms integer check (latency_ms is null or latency_ms >= 0),
  stimulus_metadata jsonb not null default '{}'::jsonb,
  recorded_at timestamptz not null default now(),
  unique (session_id, ear, frequency_hz, trial_number)
);

create index if not exists audiology_responses_session_idx
  on public.audiology_responses (session_id, ear, frequency_hz, trial_number);

alter table public.audiology_sessions enable row level security;
alter table public.audiology_responses enable row level security;

revoke all on public.audiology_sessions from anon;
revoke all on public.audiology_responses from anon;
grant select, insert, update, delete on public.audiology_sessions to authenticated;
grant select, insert, update, delete on public.audiology_responses to authenticated;

drop policy if exists "owners manage their audiology sessions" on public.audiology_sessions;
create policy "owners manage their audiology sessions"
  on public.audiology_sessions
  for all to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

drop policy if exists "owners manage responses in their sessions" on public.audiology_responses;
create policy "owners manage responses in their sessions"
  on public.audiology_responses
  for all to authenticated
  using (
    exists (
      select 1 from public.audiology_sessions s
      where s.id = session_id and s.owner_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.audiology_sessions s
      where s.id = session_id and s.owner_id = (select auth.uid())
    )
  );

comment on table public.audiology_sessions is
  'Sesiones de AUDIOLOGÍA. Acceso exclusivo al usuario propietario vía RLS.';
comment on table public.audiology_responses is
  'Ensayos individuales; trial_number permite múltiples presentaciones por frecuencia.';
