create policy "deny direct client access to audiology records"
on public.audiology_records for all to anon, authenticated using (false) with check (false);
create policy "deny direct client access to audiology admin allowlist"
on public.audiology_admin_allowlist for all to anon, authenticated using (false) with check (false);
