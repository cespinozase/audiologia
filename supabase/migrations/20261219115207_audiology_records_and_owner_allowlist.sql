create table if not exists public.audiology_records (
  id uuid primary key default gen_random_uuid(),
  session_id text not null unique,
  participant_name text not null default '',
  participant_age smallint null check (participant_age is null or participant_age between 1 and 120),
  participant_sex text null check (participant_sex is null or participant_sex in ('female','male','other','prefer_not_to_say')),
  whatsapp_phone text null,
  whatsapp_consent boolean not null default false,
  session_data jsonb not null,
  report_token uuid not null default gen_random_uuid() unique,
  whatsapp_status text not null default 'not_requested'
    check (whatsapp_status in ('not_requested','pending','sent','failed','api_not_configured')),
  whatsapp_message_id text null,
  whatsapp_sent_at timestamptz null,
  whatsapp_error text null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists audiology_records_created_at_idx on public.audiology_records (created_at desc);
create index if not exists audiology_records_phone_idx on public.audiology_records (whatsapp_phone);
alter table public.audiology_records enable row level security;
revoke all on public.audiology_records from anon, authenticated;

create table if not exists public.audiology_admin_allowlist (
  email text primary key,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint audiology_admin_allowlist_email_lowercase check (email = lower(email))
);
alter table public.audiology_admin_allowlist enable row level security;
revoke all on public.audiology_admin_allowlist from anon, authenticated;

comment on table public.audiology_records is 'Registros completos de AUDIOLOGÍA para revisión privada del propietario. El cliente público no tiene acceso directo; se gestiona mediante Edge Functions.';
comment on table public.audiology_admin_allowlist is 'Lista privada de correos autorizados para el panel del propietario.';
