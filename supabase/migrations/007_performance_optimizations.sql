-- ============================================================================
-- Migration 007: Performance Indexes, RLS InitPlan, Views & Aggregation RPCs
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Targeted Indexes for Hot Queries & Functional Lookups
-- ----------------------------------------------------------------------------
create index if not exists idx_academic_records_semester_student
  on public.academic_records (semester, student_id);

create index if not exists idx_companies_lower_name
  on public.companies (lower(name));

create index if not exists idx_students_batch_upper_roll
  on public.students (batch_id, upper(trim(roll_no)))
  where roll_no is not null;

create index if not exists idx_students_batch_section_roll_reg
  on public.students (batch_id, section, roll_no nulls last, register_no);

create index if not exists idx_placement_offers_batch_company
  on public.placement_offers (batch_id, company_id);

create index if not exists idx_drive_applications_drive_created
  on public.drive_applications (drive_id, created_at asc);

create index if not exists idx_import_batches_batch_created
  on public.import_batches (batch_id, created_at desc);

create index if not exists idx_status_history_student_changed
  on public.status_history (student_id, changed_at desc);

create index if not exists idx_batches_active_year
  on public.batches (is_active, batch_year desc);

-- ----------------------------------------------------------------------------
-- 2. RLS Helper Functions with InitPlan-Friendly (select auth.uid())
-- ----------------------------------------------------------------------------
create or replace function public.is_active_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = (select auth.uid())
      and is_active = true
      and role in ('admin', 'coordinator')
  );
$$;

create or replace function public.is_admin_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = (select auth.uid())
      and is_active = true
      and role = 'admin'
  );
$$;

-- ----------------------------------------------------------------------------
-- 3. RLS Policies: Wrap helper calls in (select ...) + TO authenticated
-- ----------------------------------------------------------------------------

-- batches (split admin management so SELECT has only one permissive policy)
drop policy if exists "batches_select_staff" on public.batches;
create policy "batches_select_staff" on public.batches
  for select to authenticated
  using ((select public.is_active_staff()));

drop policy if exists "batches_manage_admin" on public.batches;
drop policy if exists "batches_insert_admin" on public.batches;
create policy "batches_insert_admin" on public.batches
  for insert to authenticated
  with check ((select public.is_admin_staff()));

drop policy if exists "batches_update_admin" on public.batches;
create policy "batches_update_admin" on public.batches
  for update to authenticated
  using ((select public.is_admin_staff()))
  with check ((select public.is_admin_staff()));

drop policy if exists "batches_delete_admin" on public.batches;
create policy "batches_delete_admin" on public.batches
  for delete to authenticated
  using ((select public.is_admin_staff()));

-- profiles
drop policy if exists "profiles_select_self_or_admin" on public.profiles;
create policy "profiles_select_self_or_admin" on public.profiles
  for select to authenticated
  using (id = (select auth.uid()) or (select public.is_admin_staff()));

drop policy if exists "profiles_manage_admin" on public.profiles;
drop policy if exists "profiles_insert_admin" on public.profiles;
create policy "profiles_insert_admin" on public.profiles
  for insert to authenticated
  with check ((select public.is_admin_staff()));

drop policy if exists "profiles_update_admin" on public.profiles;
create policy "profiles_update_admin" on public.profiles
  for update to authenticated
  using ((select public.is_admin_staff()))
  with check ((select public.is_admin_staff()));

drop policy if exists "profiles_delete_admin" on public.profiles;
create policy "profiles_delete_admin" on public.profiles
  for delete to authenticated
  using ((select public.is_admin_staff()));

-- students
drop policy if exists "students_select_staff" on public.students;
create policy "students_select_staff" on public.students
  for select to authenticated
  using ((select public.is_active_staff()));

drop policy if exists "students_insert_staff" on public.students;
create policy "students_insert_staff" on public.students
  for insert to authenticated
  with check ((select public.is_active_staff()));

drop policy if exists "students_update_staff" on public.students;
create policy "students_update_staff" on public.students
  for update to authenticated
  using ((select public.is_active_staff()))
  with check ((select public.is_active_staff()));

drop policy if exists "students_delete_admin" on public.students;
create policy "students_delete_admin" on public.students
  for delete to authenticated
  using ((select public.is_admin_staff()));

-- student_academics
drop policy if exists "student_academics_select_staff" on public.student_academics;
create policy "student_academics_select_staff" on public.student_academics
  for select to authenticated
  using ((select public.is_active_staff()));

drop policy if exists "student_academics_write_staff" on public.student_academics;
create policy "student_academics_write_staff" on public.student_academics
  for insert to authenticated
  with check ((select public.is_active_staff()));

drop policy if exists "student_academics_update_staff" on public.student_academics;
create policy "student_academics_update_staff" on public.student_academics
  for update to authenticated
  using ((select public.is_active_staff()))
  with check ((select public.is_active_staff()));

drop policy if exists "student_academics_delete_admin" on public.student_academics;
create policy "student_academics_delete_admin" on public.student_academics
  for delete to authenticated
  using ((select public.is_admin_staff()));

-- student_status
drop policy if exists "student_status_select_staff" on public.student_status;
create policy "student_status_select_staff" on public.student_status
  for select to authenticated
  using ((select public.is_active_staff()));

drop policy if exists "student_status_write_staff" on public.student_status;
create policy "student_status_write_staff" on public.student_status
  for insert to authenticated
  with check ((select public.is_active_staff()));

drop policy if exists "student_status_update_staff" on public.student_status;
create policy "student_status_update_staff" on public.student_status
  for update to authenticated
  using ((select public.is_active_staff()))
  with check ((select public.is_active_staff()));

drop policy if exists "student_status_delete_admin" on public.student_status;
create policy "student_status_delete_admin" on public.student_status
  for delete to authenticated
  using ((select public.is_admin_staff()));

-- academic_records
drop policy if exists "academic_records_select_staff" on public.academic_records;
create policy "academic_records_select_staff" on public.academic_records
  for select to authenticated
  using ((select public.is_active_staff()));

drop policy if exists "academic_records_write_staff" on public.academic_records;
create policy "academic_records_write_staff" on public.academic_records
  for insert to authenticated
  with check ((select public.is_active_staff()));

drop policy if exists "academic_records_update_staff" on public.academic_records;
create policy "academic_records_update_staff" on public.academic_records
  for update to authenticated
  using ((select public.is_active_staff()))
  with check ((select public.is_active_staff()));

drop policy if exists "academic_records_delete_admin" on public.academic_records;
create policy "academic_records_delete_admin" on public.academic_records
  for delete to authenticated
  using ((select public.is_admin_staff()));

-- companies
drop policy if exists "companies_select_staff" on public.companies;
create policy "companies_select_staff" on public.companies
  for select to authenticated
  using ((select public.is_active_staff()));

drop policy if exists "companies_write_staff" on public.companies;
create policy "companies_write_staff" on public.companies
  for insert to authenticated
  with check ((select public.is_active_staff()));

drop policy if exists "companies_update_staff" on public.companies;
create policy "companies_update_staff" on public.companies
  for update to authenticated
  using ((select public.is_active_staff()))
  with check ((select public.is_active_staff()));

drop policy if exists "companies_delete_admin" on public.companies;
create policy "companies_delete_admin" on public.companies
  for delete to authenticated
  using ((select public.is_admin_staff()));

-- placement_offers
drop policy if exists "placement_offers_select_staff" on public.placement_offers;
create policy "placement_offers_select_staff" on public.placement_offers
  for select to authenticated
  using ((select public.is_active_staff()));

drop policy if exists "placement_offers_write_staff" on public.placement_offers;
create policy "placement_offers_write_staff" on public.placement_offers
  for insert to authenticated
  with check ((select public.is_active_staff()));

drop policy if exists "placement_offers_update_staff" on public.placement_offers;
create policy "placement_offers_update_staff" on public.placement_offers
  for update to authenticated
  using ((select public.is_active_staff()))
  with check ((select public.is_active_staff()));

drop policy if exists "placement_offers_delete_admin" on public.placement_offers;
create policy "placement_offers_delete_admin" on public.placement_offers
  for delete to authenticated
  using ((select public.is_admin_staff()));

-- internships
drop policy if exists "internships_select_staff" on public.internships;
create policy "internships_select_staff" on public.internships
  for select to authenticated
  using ((select public.is_active_staff()));

drop policy if exists "internships_write_staff" on public.internships;
create policy "internships_write_staff" on public.internships
  for insert to authenticated
  with check ((select public.is_active_staff()));

drop policy if exists "internships_update_staff" on public.internships;
create policy "internships_update_staff" on public.internships
  for update to authenticated
  using ((select public.is_active_staff()))
  with check ((select public.is_active_staff()));

drop policy if exists "internships_delete_admin" on public.internships;
create policy "internships_delete_admin" on public.internships
  for delete to authenticated
  using ((select public.is_admin_staff()));

-- status_history, import_batches, import_errors, audit_logs
drop policy if exists "status_history_select_staff" on public.status_history;
create policy "status_history_select_staff" on public.status_history
  for select to authenticated
  using ((select public.is_active_staff()));

drop policy if exists "status_history_insert_staff" on public.status_history;
create policy "status_history_insert_staff" on public.status_history
  for insert to authenticated
  with check ((select public.is_active_staff()));

drop policy if exists "import_batches_select_staff" on public.import_batches;
create policy "import_batches_select_staff" on public.import_batches
  for select to authenticated
  using ((select public.is_active_staff()));

drop policy if exists "import_batches_insert_staff" on public.import_batches;
create policy "import_batches_insert_staff" on public.import_batches
  for insert to authenticated
  with check ((select public.is_active_staff()));

drop policy if exists "import_errors_select_staff" on public.import_errors;
create policy "import_errors_select_staff" on public.import_errors
  for select to authenticated
  using ((select public.is_active_staff()));

drop policy if exists "import_errors_insert_staff" on public.import_errors;
create policy "import_errors_insert_staff" on public.import_errors
  for insert to authenticated
  with check ((select public.is_active_staff()));

drop policy if exists "audit_logs_select_admin" on public.audit_logs;
create policy "audit_logs_select_admin" on public.audit_logs
  for select to authenticated
  using ((select public.is_admin_staff()));

drop policy if exists "audit_logs_insert_staff" on public.audit_logs;
create policy "audit_logs_insert_staff" on public.audit_logs
  for insert to authenticated
  with check ((select public.is_active_staff()));

-- domains, student_domains, recruitment_* (from 005)
drop policy if exists "domains_select_staff" on public.domains;
create policy "domains_select_staff" on public.domains
  for select to authenticated
  using ((select public.is_active_staff()));

drop policy if exists "domains_insert_staff" on public.domains;
create policy "domains_insert_staff" on public.domains
  for insert to authenticated
  with check ((select public.is_active_staff()));

drop policy if exists "domains_update_staff" on public.domains;
create policy "domains_update_staff" on public.domains
  for update to authenticated
  using ((select public.is_active_staff()))
  with check ((select public.is_active_staff()));

drop policy if exists "domains_delete_admin" on public.domains;
create policy "domains_delete_admin" on public.domains
  for delete to authenticated
  using ((select public.is_admin_staff()));

drop policy if exists "student_domains_select_staff" on public.student_domains;
create policy "student_domains_select_staff" on public.student_domains
  for select to authenticated
  using ((select public.is_active_staff()));

drop policy if exists "student_domains_insert_staff" on public.student_domains;
create policy "student_domains_insert_staff" on public.student_domains
  for insert to authenticated
  with check ((select public.is_active_staff()));

drop policy if exists "student_domains_delete_staff" on public.student_domains;
create policy "student_domains_delete_staff" on public.student_domains
  for delete to authenticated
  using ((select public.is_active_staff()));

drop policy if exists "recruitment_drives_select_staff" on public.recruitment_drives;
create policy "recruitment_drives_select_staff" on public.recruitment_drives
  for select to authenticated
  using ((select public.is_active_staff()));

drop policy if exists "recruitment_drives_insert_staff" on public.recruitment_drives;
create policy "recruitment_drives_insert_staff" on public.recruitment_drives
  for insert to authenticated
  with check ((select public.is_active_staff()));

drop policy if exists "recruitment_drives_update_staff" on public.recruitment_drives;
create policy "recruitment_drives_update_staff" on public.recruitment_drives
  for update to authenticated
  using ((select public.is_active_staff()))
  with check ((select public.is_active_staff()));

drop policy if exists "recruitment_drives_delete_admin" on public.recruitment_drives;
create policy "recruitment_drives_delete_admin" on public.recruitment_drives
  for delete to authenticated
  using ((select public.is_admin_staff()));

drop policy if exists "drive_required_domains_select_staff" on public.drive_required_domains;
create policy "drive_required_domains_select_staff" on public.drive_required_domains
  for select to authenticated
  using ((select public.is_active_staff()));

drop policy if exists "drive_required_domains_insert_staff" on public.drive_required_domains;
create policy "drive_required_domains_insert_staff" on public.drive_required_domains
  for insert to authenticated
  with check ((select public.is_active_staff()));

drop policy if exists "drive_required_domains_delete_staff" on public.drive_required_domains;
create policy "drive_required_domains_delete_staff" on public.drive_required_domains
  for delete to authenticated
  using ((select public.is_active_staff()));

drop policy if exists "recruitment_rounds_select_staff" on public.recruitment_rounds;
create policy "recruitment_rounds_select_staff" on public.recruitment_rounds
  for select to authenticated
  using ((select public.is_active_staff()));

drop policy if exists "recruitment_rounds_insert_staff" on public.recruitment_rounds;
create policy "recruitment_rounds_insert_staff" on public.recruitment_rounds
  for insert to authenticated
  with check ((select public.is_active_staff()));

drop policy if exists "recruitment_rounds_update_staff" on public.recruitment_rounds;
create policy "recruitment_rounds_update_staff" on public.recruitment_rounds
  for update to authenticated
  using ((select public.is_active_staff()))
  with check ((select public.is_active_staff()));

drop policy if exists "recruitment_rounds_delete_staff" on public.recruitment_rounds;
create policy "recruitment_rounds_delete_staff" on public.recruitment_rounds
  for delete to authenticated
  using ((select public.is_active_staff()));

drop policy if exists "drive_applications_select_staff" on public.drive_applications;
create policy "drive_applications_select_staff" on public.drive_applications
  for select to authenticated
  using ((select public.is_active_staff()));

drop policy if exists "drive_applications_insert_staff" on public.drive_applications;
create policy "drive_applications_insert_staff" on public.drive_applications
  for insert to authenticated
  with check ((select public.is_active_staff()));

drop policy if exists "drive_applications_update_staff" on public.drive_applications;
create policy "drive_applications_update_staff" on public.drive_applications
  for update to authenticated
  using ((select public.is_active_staff()))
  with check ((select public.is_active_staff()));

drop policy if exists "drive_applications_delete_admin" on public.drive_applications;
create policy "drive_applications_delete_admin" on public.drive_applications
  for delete to authenticated
  using ((select public.is_admin_staff()));

drop policy if exists "round_results_history_select_staff" on public.round_results_history;
create policy "round_results_history_select_staff" on public.round_results_history
  for select to authenticated
  using ((select public.is_active_staff()));

drop policy if exists "round_results_history_insert_staff" on public.round_results_history;
create policy "round_results_history_insert_staff" on public.round_results_history
  for insert to authenticated
  with check ((select public.is_active_staff()));

-- ----------------------------------------------------------------------------
-- 4. Optimized Views (remove unnecessary COUNT(DISTINCT) & correlated scans)
-- ----------------------------------------------------------------------------
create or replace view public.placement_section_summary
with (security_invoker = true) as
select
  s.batch_id,
  s.section,
  count(*) filter (where ss.status = 'placed') as placed_count,
  count(*) filter (where ss.status = 'non_placed') as non_placed_count,
  count(*) filter (where ss.status = 'interested') as interested_count,
  count(*) filter (where ss.status = 'not_interested') as not_interested_count,
  count(*) as total_strength
from public.students s
left join public.student_status ss on ss.student_id = s.id
group by s.batch_id, s.section;

create or replace view public.placement_overview
with (security_invoker = true) as
with student_agg as (
  select
    s.batch_id,
    count(*) as total_students,
    count(*) filter (where ss.status = 'placed') as placed_count,
    count(*) filter (where ss.status = 'non_placed') as non_placed_count,
    count(*) filter (where ss.status = 'interested') as interested_count,
    count(*) filter (where ss.status = 'not_interested') as not_interested_count
  from public.students s
  left join public.student_status ss on ss.student_id = s.id
  group by s.batch_id
),
offer_agg as (
  select
    po.batch_id,
    count(*) as total_offers,
    count(distinct po.company_id) as total_companies
  from public.placement_offers po
  group by po.batch_id
)
select
  b.id as batch_id,
  b.batch_year,
  coalesce(sa.total_students, 0) as total_students,
  coalesce(sa.placed_count, 0) as placed_count,
  coalesce(sa.non_placed_count, 0) as non_placed_count,
  coalesce(sa.interested_count, 0) as interested_count,
  coalesce(sa.not_interested_count, 0) as not_interested_count,
  coalesce(oa.total_offers, 0) as total_offers,
  coalesce(oa.total_companies, 0) as total_companies
from public.batches b
left join student_agg sa on sa.batch_id = b.id
left join offer_agg oa on oa.batch_id = b.id;

-- ----------------------------------------------------------------------------
-- 5. Single-Roundtrip Aggregation & Mutation RPCs
-- ----------------------------------------------------------------------------

-- 5.1 Dashboard summary (section summary + overview + percentage in 1 call)
create or replace function public.get_dashboard_summary(p_batch_id uuid)
returns jsonb
language sql
stable
security invoker
set search_path = public
as $$
  with sec as (
    select
      s.section,
      count(*) filter (where ss.status = 'placed') as placed,
      count(*) filter (where ss.status = 'non_placed') as non_placed,
      count(*) filter (where ss.status = 'interested') as interested,
      count(*) filter (where ss.status = 'not_interested') as not_interested,
      count(*) as total_strength
    from public.students s
    left join public.student_status ss on ss.student_id = s.id
    where s.batch_id = p_batch_id
    group by s.section
  ),
  offers as (
    select
      count(*) as total_offers,
      count(distinct company_id) as total_companies
    from public.placement_offers
    where batch_id = p_batch_id
  ),
  totals as (
    select
      coalesce(sum(total_strength), 0) as total_students,
      coalesce(sum(placed), 0) as placed_count,
      coalesce(sum(non_placed), 0) as non_placed_count,
      coalesce(sum(interested), 0) as interested_count,
      coalesce(sum(not_interested), 0) as not_interested_count
    from sec
  )
  select jsonb_build_object(
    'sections',
    coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'section', sec.section,
            'placed', sec.placed,
            'nonPlaced', sec.non_placed,
            'interested', sec.interested,
            'notInterested', sec.not_interested,
            'totalStrength', sec.total_strength
          )
          order by sec.section asc
        )
        from sec
      ),
      '[]'::jsonb
    ),
    'overview',
    jsonb_build_object(
      'totalStudents', t.total_students,
      'placedCount', t.placed_count,
      'nonPlacedCount', t.non_placed_count,
      'interestedCount', t.interested_count,
      'notInterestedCount', t.not_interested_count,
      'totalOffers', o.total_offers,
      'totalCompanies', o.total_companies
    )
  )
  from totals t
  cross join offers o;
$$;

-- 5.2 Domain counts (SQL GROUP BY instead of fetching all student_domains)
create or replace function public.list_domain_counts(p_batch_id uuid default null)
returns jsonb
language sql
stable
security invoker
set search_path = public
as $$
  with counts as (
    select
      sd.domain_id,
      count(distinct sd.student_id) as student_count,
      count(distinct sd.student_id) filter (
        where coalesce(ss.status, 'non_placed') in ('non_placed', 'interested')
      ) as eligible_count
    from public.student_domains sd
    join public.students s on s.id = sd.student_id
    left join public.student_status ss on ss.student_id = s.id
    where p_batch_id is null or s.batch_id = p_batch_id
    group by sd.domain_id
  )
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', d.id,
        'name', d.name,
        'description', d.description,
        'isActive', d.is_active,
        'studentCount', coalesce(c.student_count, 0),
        'eligibleCount', coalesce(c.eligible_count, 0)
      )
      order by d.name asc
    ),
    '[]'::jsonb
  )
  from public.domains d
  left join counts c on c.domain_id = d.id
  where d.is_active = true;
$$;

-- 5.3 Recruitment drive summaries (SQL aggregates instead of shipping all apps)
create or replace function public.list_recruitment_drive_summaries(p_batch_id uuid)
returns jsonb
language sql
stable
security invoker
set search_path = public
as $$
  with req_domains as (
    select
      drd.drive_id,
      jsonb_agg(
        jsonb_build_object('id', dom.id, 'name', dom.name)
        order by dom.name asc
      ) as domains_json
    from public.drive_required_domains drd
    join public.domains dom on dom.id = drd.domain_id
    group by drd.drive_id
  ),
  round_counts as (
    select
      rr.drive_id,
      count(*) as rounds_count
    from public.recruitment_rounds rr
    group by rr.drive_id
  ),
  app_counts as (
    select
      da.drive_id,
      count(*) as applicants_count,
      count(*) filter (where da.current_result = 'FINALLY_SELECTED') as selected_count,
      count(*) filter (where da.current_result in ('ELIMINATED', 'WITHDRAWN')) as eliminated_count,
      count(*) filter (
        where da.current_result not in ('FINALLY_SELECTED', 'ELIMINATED', 'WITHDRAWN')
      ) as in_progress_count
    from public.drive_applications da
    group by da.drive_id
  )
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', rd.id,
        'companyId', rd.company_id,
        'companyName', coalesce(c.name, 'Unknown Company'),
        'title', rd.title,
        'jobRole', rd.job_role,
        'packageAmount', rd.package_amount,
        'packageUnit', rd.package_unit,
        'packageRaw', rd.package_raw,
        'driveDate', rd.drive_date,
        'status', rd.status,
        'domainMatchMode', rd.domain_match_mode,
        'minCgpa', rd.min_cgpa,
        'maxArrears', rd.max_arrears,
        'allowedSections', coalesce(to_jsonb(rd.allowed_sections), '["A","B","C","D"]'::jsonb),
        'requiredDomains', coalesce(rdom.domains_json, '[]'::jsonb),
        'roundsCount', coalesce(rc.rounds_count, 0),
        'applicantsCount', coalesce(ac.applicants_count, 0),
        'selectedCount', coalesce(ac.selected_count, 0),
        'eliminatedCount', coalesce(ac.eliminated_count, 0),
        'inProgressCount', coalesce(ac.in_progress_count, 0)
      )
      order by rd.created_at desc
    ),
    '[]'::jsonb
  )
  from public.recruitment_drives rd
  left join public.companies c on c.id = rd.company_id
  left join req_domains rdom on rdom.drive_id = rd.id
  left join round_counts rc on rc.drive_id = rd.id
  left join app_counts ac on ac.drive_id = rd.id
  where rd.batch_id = p_batch_id;
$$;

-- 5.4 Combined recruitment dashboard overview (stats + drives + domains in 1 call)
create or replace function public.get_recruitment_dashboard_overview(p_batch_id uuid)
returns jsonb
language sql
stable
security invoker
set search_path = public
as $$
  with batch_drives as (
    select rd.id, rd.status, coalesce(c.name, 'Unknown') as company_name
    from public.recruitment_drives rd
    left join public.companies c on c.id = rd.company_id
    where rd.batch_id = p_batch_id
  ),
  batch_apps as (
    select
      da.id,
      da.student_id,
      da.current_result,
      bd.company_name
    from public.drive_applications da
    join batch_drives bd on bd.id = da.drive_id
  ),
  app_stats as (
    select
      (select count(*) from batch_drives where status = 'active') as active_drives_count,
      count(*) as total_applications,
      count(distinct student_id) filter (
        where current_result not in ('ELIMINATED', 'FINALLY_SELECTED', 'WITHDRAWN')
      ) as unique_students_in_recruitment,
      count(*) filter (where current_result = 'ELIMINATED') as total_eliminations
    from batch_apps
  ),
  round_stats as (
    select
      coalesce(rr.name, 'Round') as round_name,
      count(*) filter (where h.result = 'CLEARED') as cleared_count,
      count(*) filter (where h.result = 'FINALLY_SELECTED') as selected_count
    from public.round_results_history h
    join batch_apps ba on ba.id = h.application_id
    left join public.recruitment_rounds rr on rr.id = h.round_id
    where h.result in ('CLEARED', 'FINALLY_SELECTED')
    group by coalesce(rr.name, 'Round')
  ),
  company_stats as (
    select
      company_name,
      count(*) as selected_count
    from batch_apps
    where current_result = 'FINALLY_SELECTED'
    group by company_name
  )
  select jsonb_build_object(
    'stats',
    jsonb_build_object(
      'activeDrivesCount', s.active_drives_count,
      'totalApplications', s.total_applications,
      'uniqueStudentsInRecruitment', s.unique_students_in_recruitment,
      'totalEliminations', s.total_eliminations,
      'roundWiseSelections',
      coalesce(
        (
          select jsonb_agg(
            jsonb_build_object(
              'roundName', rs.round_name,
              'clearedCount', rs.cleared_count,
              'selectedCount', rs.selected_count
            )
          )
          from round_stats rs
        ),
        '[]'::jsonb
      ),
      'companyWiseFinalSelections',
      coalesce(
        (
          select jsonb_agg(
            jsonb_build_object(
              'companyName', cs.company_name,
              'selectedCount', cs.selected_count
            )
          )
          from company_stats cs
        ),
        '[]'::jsonb
      )
    ),
    'drives', public.list_recruitment_drive_summaries(p_batch_id),
    'domains', public.list_domain_counts(p_batch_id)
  )
  from app_stats s;
$$;

-- 5.5 Company statistics (SQL aggregation instead of fetching all offers)
create or replace function public.get_company_statistics(p_batch_id uuid)
returns jsonb
language sql
stable
security invoker
set search_path = public
as $$
  with normalized_offers as (
    select
      po.company_id,
      c.name as company_name,
      po.student_id,
      case
        when po.package_amount is null then null
        when upper(coalesce(po.package_unit, 'LPA')) = 'INR' and po.package_amount > 1000
          then round(po.package_amount / 100000.0, 2)
        else round(po.package_amount, 2)
      end as lpa_amount
    from public.placement_offers po
    join public.companies c on c.id = po.company_id
    where po.batch_id = p_batch_id
  ),
  company_agg as (
    select
      company_id,
      company_name,
      count(*) as total_offers,
      count(distinct student_id) as unique_students,
      max(lpa_amount) as highest_package_lpa,
      case
        when count(lpa_amount) > 0 then round(avg(lpa_amount), 2)
        else null
      end as average_package_lpa
    from normalized_offers
    group by company_id, company_name
  ),
  student_offer_counts as (
    select student_id, count(*) as offer_count
    from normalized_offers
    group by student_id
  ),
  overview_agg as (
    select
      (select count(*) from normalized_offers) as total_offers,
      (select count(*) from student_offer_counts) as unique_students_placed,
      (select count(*) from company_agg) as companies_visited,
      (select max(lpa_amount) from normalized_offers) as highest_package_lpa,
      (
        select case when count(lpa_amount) > 0 then round(avg(lpa_amount), 2) else null end
        from normalized_offers
      ) as average_package_lpa,
      (select count(*) from student_offer_counts where offer_count >= 2) as multi_offer_students
  )
  select jsonb_build_object(
    'companies',
    coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'companyId', ca.company_id,
            'companyName', ca.company_name,
            'totalOffers', ca.total_offers,
            'uniqueStudents', ca.unique_students,
            'highestPackageLpa', ca.highest_package_lpa,
            'averagePackageLpa', ca.average_package_lpa
          )
          order by ca.total_offers desc, ca.company_name asc
        )
        from company_agg ca
      ),
      '[]'::jsonb
    ),
    'overview',
    jsonb_build_object(
      'totalOffers', oa.total_offers,
      'uniqueStudentsPlaced', oa.unique_students_placed,
      'companiesVisited', oa.companies_visited,
      'highestPackageLpa', oa.highest_package_lpa,
      'averagePackageLpa', oa.average_package_lpa,
      'multiOfferStudents', oa.multi_offer_students
    )
  )
  from overview_agg oa;
$$;

-- 5.6 Atomic semester CGPA upsert + student_academics snapshot + audit log
create or replace function public.upsert_semester_record(
  p_student_id uuid,
  p_semester smallint,
  p_cgpa numeric,
  p_arrear_status text,
  p_standing_arrears integer,
  p_actor_id uuid
)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_current_sem smallint;
begin
  if not (select public.is_active_staff()) then
    raise exception 'Unauthorized';
  end if;

  insert into public.academic_records (
    student_id, semester, cgpa, arrear_status, standing_arrears, recorded_by
  ) values (
    p_student_id, p_semester, p_cgpa, p_arrear_status, p_standing_arrears, p_actor_id
  )
  on conflict (student_id, semester) do update set
    cgpa = excluded.cgpa,
    arrear_status = excluded.arrear_status,
    standing_arrears = excluded.standing_arrears,
    recorded_by = excluded.recorded_by;

  select cgpa_semester into v_current_sem
  from public.student_academics
  where student_id = p_student_id;

  if p_semester >= coalesce(v_current_sem, 0) then
    insert into public.student_academics (
      student_id, cgpa, cgpa_semester, arrear_status, standing_arrears
    ) values (
      p_student_id, p_cgpa, p_semester, p_arrear_status, p_standing_arrears
    )
    on conflict (student_id) do update set
      cgpa = excluded.cgpa,
      cgpa_semester = excluded.cgpa_semester,
      arrear_status = excluded.arrear_status,
      standing_arrears = excluded.standing_arrears;
  end if;

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, details)
  values (
    p_actor_id,
    'academic.upsert_semester',
    'academic_records',
    p_student_id::text,
    jsonb_build_object(
      'semester', p_semester,
      'cgpa', p_cgpa,
      'standing_arrears', p_standing_arrears
    )
  );
end;
$$;

-- 5.7 Atomic active batch switcher
create or replace function public.set_active_batch(
  p_batch_id uuid,
  p_actor_id uuid
)
returns void
language plpgsql
security invoker
set search_path = public
as $$
begin
  if not (select public.is_admin_staff()) then
    raise exception 'Forbidden';
  end if;

  update public.batches
  set is_active = false
  where is_active = true
    and id <> p_batch_id;

  update public.batches
  set is_active = true
  where id = p_batch_id;

  if not found then
    raise exception 'Batch not found';
  end if;

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, details)
  values (
    p_actor_id,
    'batch.set_active',
    'batches',
    p_batch_id::text,
    jsonb_build_object('is_active', true)
  );
end;
$$;

-- ----------------------------------------------------------------------------
-- 6. Set-Based Bulk Excel Import RPCs (replace row-by-row PL/pgSQL loops)
-- ----------------------------------------------------------------------------

create or replace function public.import_student_rows(
  p_batch_id uuid,
  p_rows jsonb,
  p_actor_id uuid
)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_total_input integer := coalesce(jsonb_array_length(p_rows), 0);
begin
  if not (select public.is_active_staff()) then
    raise exception 'Unauthorized';
  end if;

  if v_total_input = 0 then
    return jsonb_build_object('upserted', 0);
  end if;

  with parsed_raw as (
    select
      ord,
      r.register_no,
      nullif(r.roll_no, '') as roll_no,
      r.name,
      r.section,
      nullif(r.gender, '') as gender,
      nullif(r.dob, '')::date as dob,
      nullif(r.category, '') as category,
      nullif(r.hosteller_dayscholar, '') as hosteller_dayscholar,
      nullif(r.mobile_no, '') as mobile_no,
      nullif(r.alt_mobile_no, '') as alt_mobile_no,
      nullif(r.official_email, '') as official_email,
      nullif(r.personal_email, '') as personal_email,
      nullif(r.address, '') as address,
      nullif(r.aspirations, '') as aspirations,
      nullif(r.tenth_percent, '')::numeric as tenth_percent,
      nullif(r.tenth_board, '') as tenth_board,
      nullif(r.twelfth_percent, '')::numeric as twelfth_percent,
      nullif(r.twelfth_board, '') as twelfth_board,
      nullif(r.diploma_percent, '')::numeric as diploma_percent,
      nullif(r.cgpa, '')::numeric as cgpa,
      nullif(r.cgpa_semester, '')::smallint as cgpa_semester,
      coalesce(nullif(r.history_of_arrear, '')::integer, 0) as history_of_arrear,
      r.status as new_status
    from jsonb_array_elements(p_rows) with ordinality as e(elem, ord)
    cross join lateral jsonb_to_record(e.elem) as r(
      register_no text,
      roll_no text,
      name text,
      section text,
      gender text,
      dob text,
      category text,
      hosteller_dayscholar text,
      mobile_no text,
      alt_mobile_no text,
      official_email text,
      personal_email text,
      address text,
      aspirations text,
      tenth_percent text,
      tenth_board text,
      twelfth_percent text,
      twelfth_board text,
      diploma_percent text,
      cgpa text,
      cgpa_semester text,
      history_of_arrear text,
      status text
    )
  ),
  deduped as (
    select distinct on (register_no) *
    from parsed_raw
    order by register_no, ord desc
  ),
  upserted_students as (
    insert into public.students (
      batch_id, register_no, roll_no, name, section, gender, dob, category,
      hosteller_dayscholar, mobile_no, alt_mobile_no, official_email,
      personal_email, address, aspirations
    )
    select
      p_batch_id, d.register_no, d.roll_no, d.name, d.section, d.gender, d.dob, d.category,
      d.hosteller_dayscholar, d.mobile_no, d.alt_mobile_no, d.official_email,
      d.personal_email, d.address, d.aspirations
    from deduped d
    on conflict (batch_id, register_no) do update set
      roll_no = coalesce(excluded.roll_no, public.students.roll_no),
      name = excluded.name,
      section = excluded.section,
      gender = coalesce(excluded.gender, public.students.gender),
      dob = coalesce(excluded.dob, public.students.dob),
      category = coalesce(excluded.category, public.students.category),
      hosteller_dayscholar = coalesce(excluded.hosteller_dayscholar, public.students.hosteller_dayscholar),
      mobile_no = coalesce(excluded.mobile_no, public.students.mobile_no),
      alt_mobile_no = coalesce(excluded.alt_mobile_no, public.students.alt_mobile_no),
      official_email = coalesce(excluded.official_email, public.students.official_email),
      personal_email = coalesce(excluded.personal_email, public.students.personal_email),
      address = coalesce(excluded.address, public.students.address),
      aspirations = coalesce(excluded.aspirations, public.students.aspirations)
    returning id, register_no
  ),
  joined as (
    select us.id as student_id, d.*
    from upserted_students us
    join deduped d on d.register_no = us.register_no
  ),
  upserted_academics as (
    insert into public.student_academics (
      student_id, tenth_percent, tenth_board, twelfth_percent, twelfth_board,
      diploma_percent, cgpa, cgpa_semester, history_of_arrear
    )
    select
      j.student_id, j.tenth_percent, j.tenth_board, j.twelfth_percent, j.twelfth_board,
      j.diploma_percent, j.cgpa, j.cgpa_semester, j.history_of_arrear
    from joined j
    on conflict (student_id) do update set
      tenth_percent = coalesce(excluded.tenth_percent, public.student_academics.tenth_percent),
      tenth_board = coalesce(excluded.tenth_board, public.student_academics.tenth_board),
      twelfth_percent = coalesce(excluded.twelfth_percent, public.student_academics.twelfth_percent),
      twelfth_board = coalesce(excluded.twelfth_board, public.student_academics.twelfth_board),
      diploma_percent = coalesce(excluded.diploma_percent, public.student_academics.diploma_percent),
      cgpa = coalesce(excluded.cgpa, public.student_academics.cgpa),
      cgpa_semester = coalesce(excluded.cgpa_semester, public.student_academics.cgpa_semester),
      history_of_arrear = coalesce(excluded.history_of_arrear, public.student_academics.history_of_arrear)
    returning student_id
  ),
  existing_statuses as (
    select ss.student_id, ss.status
    from public.student_status ss
    join joined j on j.student_id = ss.student_id
  ),
  upserted_status as (
    insert into public.student_status (student_id, status, updated_by)
    select j.student_id, j.new_status, p_actor_id
    from joined j
    on conflict (student_id) do update set
      status = excluded.status,
      updated_by = excluded.updated_by
    returning student_id
  )
  insert into public.status_history (student_id, previous_status, new_status, reason, changed_by)
  select j.student_id, null, j.new_status, 'Excel import', p_actor_id
  from joined j
  left join existing_statuses es on es.student_id = j.student_id
  where es.student_id is null;

  return jsonb_build_object('upserted', v_total_input);
end;
$$;

create or replace function public.import_placed_rows(
  p_batch_id uuid,
  p_rows jsonb,
  p_actor_id uuid
)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_total_input integer := coalesce(jsonb_array_length(p_rows), 0);
begin
  if not (select public.is_active_staff()) then
    raise exception 'Unauthorized';
  end if;

  if v_total_input = 0 then
    return jsonb_build_object('upserted', 0);
  end if;

  with parsed_raw as (
    select
      ord,
      r.register_no,
      nullif(r.roll_no, '') as roll_no,
      r.name,
      r.section,
      nullif(r.category, '') as category,
      nullif(r.mobile_no, '') as mobile_no,
      trim(r.company_name) as company_name,
      nullif(r.package_amount, '')::numeric as package_amount,
      coalesce(nullif(r.package_unit, ''), 'LPA') as package_unit,
      nullif(r.package_raw, '') as package_raw,
      nullif(r.internship_duration, '') as internship_duration,
      nullif(r.start_date, '')::date as start_date,
      nullif(r.end_date, '')::date as end_date
    from jsonb_array_elements(p_rows) with ordinality as e(elem, ord)
    cross join lateral jsonb_to_record(e.elem) as r(
      register_no text,
      roll_no text,
      name text,
      section text,
      category text,
      mobile_no text,
      company_name text,
      package_amount text,
      package_unit text,
      package_raw text,
      internship_duration text,
      start_date text,
      end_date text
    )
  ),
  deduped_students as (
    select distinct on (register_no) *
    from parsed_raw
    order by register_no, ord desc
  ),
  upserted_students as (
    insert into public.students (
      batch_id, register_no, roll_no, name, section, category, mobile_no
    )
    select
      p_batch_id, d.register_no, d.roll_no, d.name, d.section, d.category, d.mobile_no
    from deduped_students d
    on conflict (batch_id, register_no) do update set
      roll_no = coalesce(excluded.roll_no, public.students.roll_no),
      name = excluded.name,
      section = excluded.section,
      category = coalesce(excluded.category, public.students.category),
      mobile_no = coalesce(excluded.mobile_no, public.students.mobile_no)
    returning id, register_no
  ),
  distinct_companies as (
    select distinct company_name
    from parsed_raw
  ),
  upserted_companies as (
    insert into public.companies (name)
    select company_name
    from distinct_companies
    on conflict (name) do update set name = excluded.name
    returning id, name
  ),
  offers_deduped as (
    select distinct on (us.id, uc.id, coalesce(pr.package_raw, ''))
      us.id as student_id,
      uc.id as company_id,
      pr.package_amount,
      pr.package_unit,
      pr.package_raw,
      pr.internship_duration,
      pr.start_date,
      pr.end_date,
      pr.ord
    from parsed_raw pr
    join upserted_students us on us.register_no = pr.register_no
    join upserted_companies uc on uc.name = pr.company_name
    order by us.id, uc.id, coalesce(pr.package_raw, ''), pr.ord desc
  ),
  matched_existing_offers as (
    select distinct on (od.student_id, od.company_id, coalesce(od.package_raw, ''))
      od.*,
      po.id as existing_offer_id
    from offers_deduped od
    left join public.placement_offers po
      on po.batch_id = p_batch_id
      and po.student_id = od.student_id
      and po.company_id = od.company_id
      and coalesce(po.package_raw, '') = coalesce(od.package_raw, '')
    order by od.student_id, od.company_id, coalesce(od.package_raw, ''), po.created_at asc
  ),
  updated_offers as (
    update public.placement_offers po
    set
      package_amount = meo.package_amount,
      package_unit = meo.package_unit,
      package_raw = meo.package_raw
    from matched_existing_offers meo
    where meo.existing_offer_id is not null
      and po.id = meo.existing_offer_id
    returning po.id as offer_id, meo.student_id, meo.company_id, meo.internship_duration, meo.start_date, meo.end_date
  ),
  inserted_offers as (
    insert into public.placement_offers (
      student_id, company_id, batch_id, package_amount, package_unit, package_raw, created_by
    )
    select
      meo.student_id, meo.company_id, p_batch_id, meo.package_amount, meo.package_unit, meo.package_raw, p_actor_id
    from matched_existing_offers meo
    where meo.existing_offer_id is null
    returning id as offer_id, student_id, company_id, coalesce(package_raw, '') as package_raw_key
  ),
  all_offers as (
    select offer_id, student_id, company_id, internship_duration, start_date, end_date
    from updated_offers
    union all
    select
      io.offer_id, io.student_id, io.company_id,
      meo.internship_duration, meo.start_date, meo.end_date
    from inserted_offers io
    join matched_existing_offers meo
      on meo.existing_offer_id is null
      and meo.student_id = io.student_id
      and meo.company_id = io.company_id
      and coalesce(meo.package_raw, '') = io.package_raw_key
  ),
  internships_to_write as (
    select distinct on (offer_id) *
    from all_offers
    where internship_duration is not null
       or start_date is not null
       or end_date is not null
    order by offer_id
  ),
  updated_internships as (
    update public.internships i
    set
      duration = itw.internship_duration,
      start_date = itw.start_date,
      end_date = itw.end_date
    from internships_to_write itw
    where i.offer_id = itw.offer_id
    returning i.offer_id
  ),
  inserted_internships as (
    insert into public.internships (
      student_id, company_id, offer_id, duration, start_date, end_date
    )
    select
      itw.student_id, itw.company_id, itw.offer_id, itw.internship_duration, itw.start_date, itw.end_date
    from internships_to_write itw
    where not exists (
      select 1 from updated_internships ui where ui.offer_id = itw.offer_id
    )
    returning id
  ),
  existing_statuses as (
    select ss.student_id, ss.status
    from public.student_status ss
    join upserted_students us on us.id = ss.student_id
  ),
  upserted_status as (
    insert into public.student_status (student_id, status, updated_by)
    select us.id, 'placed', p_actor_id
    from upserted_students us
    on conflict (student_id) do update set
      status = 'placed',
      updated_by = excluded.updated_by
    returning student_id
  )
  insert into public.status_history (student_id, previous_status, new_status, reason, changed_by)
  select us.id, null, 'placed', 'Placed Excel import', p_actor_id
  from upserted_students us
  left join existing_statuses es on es.student_id = us.id
  where es.student_id is null;

  return jsonb_build_object('upserted', v_total_input);
end;
$$;

create or replace function public.import_cgpa_rows(
  p_batch_id uuid,
  p_semester smallint,
  p_rows jsonb,
  p_actor_id uuid
)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_updated integer := 0;
  v_not_found integer := 0;
begin
  if not (select public.is_active_staff()) then
    raise exception 'Unauthorized';
  end if;

  with parsed_raw as (
    select
      ord,
      upper(trim(r.roll_no)) as norm_roll_no,
      nullif(r.gender, '') as gender,
      nullif(r.tenth_percent, '')::numeric as tenth_percent,
      nullif(r.twelfth_percent, '')::numeric as twelfth_percent,
      nullif(r.diploma_percent, '')::numeric as diploma_percent,
      nullif(r.cgpa, '')::numeric as cgpa,
      nullif(r.arrear_status, '') as arrear_status,
      coalesce(nullif(r.standing_arrears, '')::integer, 0) as standing_arrears
    from jsonb_array_elements(p_rows) with ordinality as e(elem, ord)
    cross join lateral jsonb_to_record(e.elem) as r(
      roll_no text,
      gender text,
      tenth_percent text,
      twelfth_percent text,
      diploma_percent text,
      cgpa text,
      arrear_status text,
      standing_arrears text
    )
  ),
  matched_all as (
    select
      pr.*,
      s.id as student_id
    from parsed_raw pr
    left join public.students s
      on s.batch_id = p_batch_id
      and upper(trim(s.roll_no)) = pr.norm_roll_no
  ),
  counts as (
    select
      count(*) filter (where student_id is not null) as updated_cnt,
      count(*) filter (where student_id is null) as not_found_cnt
    from matched_all
  ),
  matched_deduped as (
    select distinct on (student_id) *
    from matched_all
    where student_id is not null
    order by student_id, ord desc
  ),
  updated_students as (
    update public.students s
    set gender = coalesce(md.gender, s.gender)
    from matched_deduped md
    where s.id = md.student_id
      and md.gender is not null
    returning s.id
  ),
  upserted_academics as (
    insert into public.student_academics (
      student_id, tenth_percent, twelfth_percent, diploma_percent,
      cgpa, cgpa_semester, arrear_status, standing_arrears
    )
    select
      md.student_id, md.tenth_percent, md.twelfth_percent, md.diploma_percent,
      md.cgpa, p_semester, md.arrear_status, md.standing_arrears
    from matched_deduped md
    on conflict (student_id) do update set
      tenth_percent = coalesce(excluded.tenth_percent, public.student_academics.tenth_percent),
      twelfth_percent = coalesce(excluded.twelfth_percent, public.student_academics.twelfth_percent),
      diploma_percent = coalesce(excluded.diploma_percent, public.student_academics.diploma_percent),
      cgpa = coalesce(excluded.cgpa, public.student_academics.cgpa),
      cgpa_semester = p_semester,
      arrear_status = coalesce(excluded.arrear_status, public.student_academics.arrear_status),
      standing_arrears = coalesce(excluded.standing_arrears, public.student_academics.standing_arrears)
    returning student_id
  ),
  upserted_records as (
    insert into public.academic_records (
      student_id, semester, cgpa, arrear_status, standing_arrears, recorded_by
    )
    select
      md.student_id, p_semester, md.cgpa, md.arrear_status, md.standing_arrears, p_actor_id
    from matched_deduped md
    on conflict (student_id, semester) do update set
      cgpa = excluded.cgpa,
      arrear_status = excluded.arrear_status,
      standing_arrears = excluded.standing_arrears,
      recorded_by = excluded.recorded_by
    returning student_id
  )
  select c.updated_cnt, c.not_found_cnt
  into v_updated, v_not_found
  from counts c;

  return jsonb_build_object('updated', v_updated, 'not_found', v_not_found);
end;
$$;
