-- ============================================================================
-- Remove the mock / sample data
--
-- Deletes ONLY the fictional records that the old seed scripts
-- (seed-demo.sql and seed-sample-data.mjs) created:
--   * 30 mock students (register numbers 71762405xxx from the sample script and
--     DEMO28CS001-008 from the demo script) together with everything that
--     belongs to them: offers, internships, status, academics, CGPA records,
--     status history, drive applications and domain assignments;
--   * the 2 sample import records ("CSE_2028_Master_Placement_Sheet.xlsx",
--     "CSE_2028_Placed_Round2.xlsx") and their error rows;
--   * the 5 sample audit-log entries;
--   * the 11 sample companies, but only if no real offer, internship or
--     recruitment drive still uses them (so a real "Amazon" offer is kept).
--
-- Staff accounts, batches, domains, migrations and all real data are kept.
-- Safe to run more than once. Runs as one transaction: all or nothing.
--
-- Run it in the Supabase Dashboard -> SQL Editor (it needs the service role
-- that the SQL editor uses, because audit logs are read-only for staff).
-- ============================================================================

begin;

create temp table mock_students on commit drop as
select s.id, s.register_no
from public.students s
where s.register_no in (
    '71762405001', '71762405002', '71762405018', '71762405065', '71762405072',
    '71762405121', '71762405134', '71762405182', '71762405025', '71762405080',
    '71762405140', '71762405190', '71762405195', '71762405032', '71762405088',
    '71762405148', '71762405202', '71762405095', '71762405155', '71762405210',
    '71762405999', '71762405888'
  )
  or s.register_no ~ '^DEMO28CS[0-9]{3}$';

create temp table mock_companies (name text primary key) on commit drop;
insert into mock_companies (name) values
  ('Zoho Corporation'), ('TCS'), ('Infosys'), ('Cognizant'), ('Freshworks'),
  ('Amazon'), ('Accenture'), ('HCLTech'),
  ('Acme Cloud Systems'), ('Vertex Analytics'), ('NovaTech Solutions');

do $$
declare
  v_students int;
  v_imports int;
  v_audit int;
  v_companies int;
begin
  -- 1. Mock students; their offers, internships, status, academics, history and
  --    drive applications are removed by the ON DELETE CASCADE foreign keys.
  delete from public.students s using mock_students m where s.id = m.id;
  get diagnostics v_students = row_count;

  -- 2. Sample import history (import_errors cascade).
  delete from public.import_batches
  where file_name in ('CSE_2028_Master_Placement_Sheet.xlsx', 'CSE_2028_Placed_Round2.xlsx');
  get diagnostics v_imports = row_count;

  -- 3. Sample audit-log entries (exactly the five the sample script wrote).
  delete from public.audit_logs
  where (action = 'SEED_SAMPLE_DATA' and entity_type = 'batch')
     or (action = 'IMPORT_WORKBOOK' and entity_id = 'CSE_2028_Master_Placement_Sheet.xlsx')
     or (action = 'OFFER_CREATED' and entity_type = 'placement_offer' and entity_id = '71762405002')
     or (action = 'STATUS_UPDATED' and entity_type = 'student_status' and entity_id = '71762405095')
     or (action = 'ACADEMICS_UPDATED' and entity_type = 'student_academics' and entity_id = 'batch-2028');
  get diagnostics v_audit = row_count;

  -- 4. Sample companies that nothing real uses any more.
  delete from public.companies c
  using mock_companies mc
  where c.name = mc.name
    and not exists (select 1 from public.placement_offers o where o.company_id = c.id)
    and not exists (select 1 from public.internships i where i.company_id = c.id)
    and not exists (select 1 from public.recruitment_drives d where d.company_id = c.id);
  get diagnostics v_companies = row_count;

  raise notice 'Removed % mock students, % sample imports, % sample audit entries, % sample companies.',
    v_students, v_imports, v_audit, v_companies;
end $$;

-- What is left (all real data):
select
  (select count(*) from public.students)          as students_left,
  (select count(*) from public.placement_offers)  as offers_left,
  (select count(*) from public.companies)         as companies_left,
  (select count(*) from public.import_batches)    as imports_left;

commit;
