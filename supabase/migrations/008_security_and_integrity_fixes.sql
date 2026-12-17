-- ============================================================================
-- Migration 008: Security hardening & data-integrity fixes
--
--   1. Audit-trail integrity: actor columns can no longer be spoofed by a
--      signed-in user calling PostgREST / RPCs directly with someone else's id.
--   2. Pin `search_path` on functions created without it (Supabase linter
--      0011 "function_search_path_mutable").
--   3. reorder_recruitment_rounds: reject partial / foreign round lists, which
--      previously left rounds stranded at round_order + 10000.
--   4. update_drive_round_results: stop writing a duplicate status_history row
--      on final selection (the trg_student_status_history trigger already
--      records the change).
--   5. get_company_statistics: exclude monthly stipends from LPA package
--      statistics and return lowestPackageLpa directly.
--
-- Idempotent: safe to re-run.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Audit-trail integrity
-- ----------------------------------------------------------------------------
-- For requests made with a user JWT, auth.uid() is authoritative. Requests made
-- with the service role (auth.uid() is null) keep the value they supplied.
create or replace function public.enforce_audit_actor()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is not null then
    new.actor_id := v_uid;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_audit_logs_enforce_actor on public.audit_logs;
create trigger trg_audit_logs_enforce_actor
  before insert on public.audit_logs
  for each row execute function public.enforce_audit_actor();

create or replace function public.enforce_status_history_actor()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is not null then
    new.changed_by := v_uid;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_status_history_enforce_actor on public.status_history;
create trigger trg_status_history_enforce_actor
  before insert on public.status_history
  for each row execute function public.enforce_status_history_actor();

-- Audit and history tables are append-only for application users.
revoke update, delete on public.audit_logs from anon, authenticated;
revoke update, delete on public.status_history from anon, authenticated;
revoke update, delete on public.round_results_history from anon, authenticated;

-- ----------------------------------------------------------------------------
-- 2. Pin search_path on functions defined without it
-- ----------------------------------------------------------------------------
alter function public.set_updated_at() set search_path = public;
alter function public.log_student_status_change() set search_path = public;
alter function public.create_student_with_details(uuid, jsonb, jsonb, text, text, uuid)
  set search_path = public;
alter function public.delete_recruitment_round(uuid) set search_path = public;

-- ----------------------------------------------------------------------------
-- 3. reorder_recruitment_rounds: require an exact permutation
-- ----------------------------------------------------------------------------
create or replace function public.reorder_recruitment_rounds(
  p_drive_id uuid,
  p_round_ids uuid[]
)
returns void
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_idx integer := 1;
  v_rid uuid;
  v_existing integer;
  v_matching integer;
  v_distinct integer;
begin
  if not (select public.is_active_staff()) then
    raise exception 'Unauthorized';
  end if;

  select count(*) into v_existing
  from public.recruitment_rounds
  where drive_id = p_drive_id;

  select count(distinct rid) into v_distinct
  from unnest(coalesce(p_round_ids, '{}'::uuid[])) as rid;

  select count(*) into v_matching
  from public.recruitment_rounds
  where drive_id = p_drive_id
    and id = any(coalesce(p_round_ids, '{}'::uuid[]));

  if v_existing = 0
     or cardinality(coalesce(p_round_ids, '{}'::uuid[])) <> v_existing
     or v_distinct <> v_existing
     or v_matching <> v_existing then
    raise exception 'Round order is out of date. Please refresh and try again.';
  end if;

  -- Shift existing orders out of the way to avoid unique constraint collisions
  update public.recruitment_rounds
  set round_order = round_order + 10000
  where drive_id = p_drive_id;

  foreach v_rid in array p_round_ids
  loop
    update public.recruitment_rounds
    set round_order = v_idx
    where id = v_rid and drive_id = p_drive_id;
    v_idx := v_idx + 1;
  end loop;
end;
$$;

-- ----------------------------------------------------------------------------
-- 4. update_drive_round_results without duplicate status_history rows
-- ----------------------------------------------------------------------------
create or replace function public.update_drive_round_results(
  p_drive_id uuid,
  p_application_ids uuid[],
  p_round_id uuid,
  p_result text,
  p_remarks text default null,
  p_advance_to_next boolean default false,
  p_actor_id uuid default null
)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_drive record;
  v_round record;
  v_next_round_id uuid;
  v_app record;
  v_prev_status text;
  v_has_primary boolean;
  v_updated integer := 0;
  v_selected integer := 0;
  v_target_round_id uuid;
  v_target_result text;
  v_clean_remarks text := nullif(trim(coalesce(p_remarks, '')), '');
  v_actor uuid := coalesce((select auth.uid()), p_actor_id);
begin
  if not (select public.is_active_staff()) then
    raise exception 'Unauthorized';
  end if;

  if p_result not in (
    'PENDING', 'SHORTLISTED', 'CLEARED', 'ELIMINATED',
    'ON_HOLD', 'WITHDRAWN', 'FINALLY_SELECTED'
  ) then
    raise exception 'Invalid round result: %', p_result;
  end if;

  select * into v_drive
  from public.recruitment_drives
  where id = p_drive_id;

  if not found then
    raise exception 'Recruitment drive not found';
  end if;

  select * into v_round
  from public.recruitment_rounds
  where id = p_round_id
    and drive_id = p_drive_id;

  if not found then
    raise exception 'Recruitment round does not belong to this drive';
  end if;

  if p_result = 'CLEARED' and p_advance_to_next then
    select id into v_next_round_id
    from public.recruitment_rounds
    where drive_id = p_drive_id
      and round_order > v_round.round_order
    order by round_order asc
    limit 1;
  end if;

  for v_app in
    select *
    from public.drive_applications
    where drive_id = p_drive_id
      and id = any(p_application_ids)
    for update
  loop
    -- Always append to immutable round_results_history
    insert into public.round_results_history (
      application_id, round_id, result, remarks, recorded_by
    ) values (
      v_app.id, p_round_id, p_result, v_clean_remarks, v_actor
    );

    v_target_round_id := p_round_id;
    v_target_result := p_result;

    if p_result = 'CLEARED' and v_next_round_id is not null then
      v_target_round_id := v_next_round_id;
      v_target_result := 'PENDING';
    end if;

    update public.drive_applications
    set
      current_round_id = v_target_round_id,
      current_result = v_target_result,
      eliminated_round_id = case
        when p_result = 'ELIMINATED' then p_round_id
        when p_result = 'FINALLY_SELECTED' then null
        else eliminated_round_id
      end,
      eliminated_at = case
        when p_result = 'ELIMINATED' then now()
        when p_result = 'FINALLY_SELECTED' then null
        else eliminated_at
      end,
      selected_at = case
        when p_result = 'FINALLY_SELECTED' then now()
        else selected_at
      end,
      remarks = coalesce(v_clean_remarks, remarks),
      updated_by = v_actor
    where id = v_app.id;

    -- Final selection transaction: create offer + mark student PLACED
    if p_result = 'FINALLY_SELECTED' then
      select exists (
        select 1 from public.placement_offers
        where student_id = v_app.student_id
          and batch_id = v_drive.batch_id
          and is_primary = true
      ) into v_has_primary;

      if not exists (
        select 1 from public.placement_offers
        where student_id = v_app.student_id
          and company_id = v_drive.company_id
          and batch_id = v_drive.batch_id
          and coalesce(role_title, '') = coalesce(v_drive.job_role, '')
      ) then
        insert into public.placement_offers (
          student_id, company_id, batch_id, package_amount, package_unit,
          package_raw, offer_date, role_title, is_primary, created_by
        ) values (
          v_app.student_id,
          v_drive.company_id,
          v_drive.batch_id,
          v_drive.package_amount,
          v_drive.package_unit,
          v_drive.package_raw,
          current_date,
          v_drive.job_role,
          not v_has_primary,
          v_actor
        );
      end if;

      select status into v_prev_status
      from public.student_status
      where student_id = v_app.student_id;

      insert into public.student_status (student_id, status, remarks, updated_by)
      values (
        v_app.student_id,
        'placed',
        coalesce(v_clean_remarks, 'Finally selected in ' || v_drive.title),
        v_actor
      )
      on conflict (student_id) do update set
        status = 'placed',
        remarks = coalesce(excluded.remarks, public.student_status.remarks),
        updated_by = excluded.updated_by;

      -- An existing status row is UPDATEd above and trg_student_status_history
      -- already logs that change; only a brand-new row needs a manual entry.
      if v_prev_status is null then
        insert into public.status_history (
          student_id, previous_status, new_status, reason, changed_by
        ) values (
          v_app.student_id,
          null,
          'placed',
          'Finally selected in recruitment drive: ' || v_drive.title,
          v_actor
        );
      end if;

      v_selected := v_selected + 1;
    end if;

    v_updated := v_updated + 1;
  end loop;

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, details)
  values (
    v_actor,
    'ROUND_RESULT_UPDATED',
    'recruitment_drive',
    p_drive_id::text,
    jsonb_build_object(
      'round_id', p_round_id,
      'result', p_result,
      'updated_count', v_updated,
      'finally_selected_count', v_selected
    )
  );

  return jsonb_build_object(
    'updated', v_updated,
    'finally_selected', v_selected
  );
end;
$$;

-- ----------------------------------------------------------------------------
-- 5. Company statistics: annual packages only (no monthly stipends)
-- ----------------------------------------------------------------------------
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
        when upper(trim(coalesce(po.package_unit, 'LPA'))) = 'INR' and po.package_amount > 1000
          then round(po.package_amount / 100000.0, 2)
        when upper(trim(coalesce(po.package_unit, 'LPA'))) in ('INR', 'LPA', '')
          then round(po.package_amount, 2)
        else null -- e.g. 'Stipend/mo': not an annual package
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
      (select min(lpa_amount) from normalized_offers) as lowest_package_lpa,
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
      'lowestPackageLpa', oa.lowest_package_lpa,
      'averagePackageLpa', oa.average_package_lpa,
      'multiOfferStudents', oa.multi_offer_students
    )
  )
  from overview_agg oa;
$$;
