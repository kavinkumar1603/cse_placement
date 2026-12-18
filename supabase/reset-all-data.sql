-- ============================================================================
-- RESET ALL DATA: empties the portal so the workbook can be uploaded fresh.
--
-- DELETES EVERYTHING below, permanently (take a backup first if unsure):
--   students, status, academics, CGPA records, status history,
--   companies, placement offers, internships,
--   recruitment drives, rounds, applications, round history,
--   student domain/skill assignments, import history and errors,
--   audit logs, and all batches.
--
-- KEEPS:
--   * staff accounts (profiles / Supabase Auth users), so you can still sign in;
--   * the list of technical domains (reference data no upload re-creates);
--   * the schema, functions and security policies.
--
-- Afterwards one empty batch (v_batch_year below) is created and made active,
-- ready for the import. Change the year if your workbook is another batch.
--
-- Run it in the Supabase Dashboard -> SQL Editor. All or nothing.
-- ============================================================================

begin;

-- No CASCADE: if any table outside this list referenced these, Postgres would
-- stop with an error instead of silently emptying it (e.g. staff profiles).
truncate table
  public.round_results_history,
  public.drive_applications,
  public.recruitment_rounds,
  public.drive_required_domains,
  public.recruitment_drives,
  public.internships,
  public.placement_offers,
  public.status_history,
  public.student_status,
  public.academic_records,
  public.student_academics,
  public.student_domains,
  public.students,
  public.companies,
  public.import_errors,
  public.import_batches,
  public.audit_logs,
  public.batches;

do $$
declare
  v_batch_year int := 2027;  -- the batch you are about to upload
begin
  insert into public.batches (batch_year, department, is_active)
  values (v_batch_year, 'CSE', true);
  raise notice 'All data cleared. Empty active batch % created.', v_batch_year;
end $$;

select
  (select count(*) from public.students)         as students,
  (select count(*) from public.companies)        as companies,
  (select count(*) from public.placement_offers) as offers,
  (select count(*) from public.import_batches)   as imports,
  (select string_agg(batch_year::text || case when is_active then ' (active)' else '' end, ', ')
     from public.batches)                        as batches,
  (select count(*) from public.profiles)         as staff_accounts_kept,
  (select count(*) from public.domains)          as domains_kept;

commit;
