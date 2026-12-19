-- WhatsApp Cloud API webhook receiver: store minimal event metadata only.
-- Do not persist incoming message text or the full Meta payload.

alter table public.audiology_records
  add column if not exists whatsapp_delivered_at timestamptz,
  add column if not exists whatsapp_read_at timestamptz;

alter table public.audiology_records
  drop constraint if exists audiology_records_whatsapp_status_check;

alter table public.audiology_records
  add constraint audiology_records_whatsapp_status_check
  check (whatsapp_status in (
    'not_requested',
    'pending',
    'sent',
    'delivered',
    'read',
    'failed',
    'api_not_configured'
  ));

create index if not exists audiology_records_whatsapp_message_id_idx
  on public.audiology_records (whatsapp_message_id)
  where whatsapp_message_id is not null;

create table if not exists public.whatsapp_webhook_events (
  event_key text primary key,
  event_type text not null check (event_type in ('message', 'status')),
  message_id text not null,
  sender_wa_id text,
  recipient_wa_id text,
  event_status text,
  message_type text,
  error_code text,
  event_timestamp timestamptz,
  received_at timestamptz not null default now()
);

create index if not exists whatsapp_webhook_events_message_id_idx
  on public.whatsapp_webhook_events (message_id);
create index if not exists whatsapp_webhook_events_received_at_idx
  on public.whatsapp_webhook_events (received_at desc);

alter table public.whatsapp_webhook_events enable row level security;
revoke all on public.whatsapp_webhook_events from anon, authenticated;
grant all on public.whatsapp_webhook_events to service_role;

create policy "deny direct client access to WhatsApp webhook events"
  on public.whatsapp_webhook_events
  for all to anon, authenticated
  using (false)
  with check (false);

comment on table public.whatsapp_webhook_events is
  'Metadatos mínimos de eventos de WhatsApp. No almacena contenido de mensajes ni payloads completos.';
