-- ============================================================================
-- Migration 012: Add CTC text field to recruitment_drives
-- Supports internship + PPO drives (e.g., 20000 Stipend/mo with CTC "8-11 LPA")
-- ============================================================================

alter table public.recruitment_drives
  add column if not exists ctc text;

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
        'ctc', rd.ctc,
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
