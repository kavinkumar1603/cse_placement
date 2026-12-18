-- ============================================================================
-- Migration 010: Full placement-workbook support
--
-- Brings the portal in line with every sheet of the department's placement
-- workbook (STATUS, STATISTICS, PLACED, NON_PLACED, NOT_INTERESTED,
-- Japanese training, CGPA, Company round Sheet):
--
--   1. New placement status 'japanese_training' (the "Japanese training"
--      sheet / STATUS column).
--   2. Section views and get_dashboard_summary report Japanese training and a
--      category (A/B/C) breakdown, as in the STATUS sheet.
--   3. placement_percentage follows the STATUS sheet formula:
--      Placed / (Strength - Not Interested).
--   4. Removes the department_initiatives table of an earlier draft of this
--      migration (the portal does not track department initiatives).
--   5. import_company_round_sheet RPC: loads the student x company matrix of
--      the "Company round Sheet" into recruitment drives / applications.
--   6. import_placed_rows matches companies case-insensitively, so "AMAZON"
--      and "Amazon" are one company.
--
-- Idempotent: safe to run more than once.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Japanese training status
-- ----------------------------------------------------------------------------
do $$
declare
  r record;
begin
  for r in
    select c.conname, c.conrelid::regclass::text as tbl
    from pg_constraint c
    where c.contype = 'c'
      and c.conrelid in ('public.student_status'::regclass, 'public.status_history'::regclass)
      and pg_get_constraintdef(c.oid) ilike '%not_interested%'
  loop
    execute format('alter table %s drop constraint %I', r.tbl, r.conname);
  end loop;
end $$;

alter table public.student_status
  add constraint student_status_status_check
  check (status in ('placed', 'non_placed', 'interested', 'not_interested', 'japanese_training'));

alter table public.status_history
  add constraint status_history_new_status_check
  check (new_status in ('placed', 'non_placed', 'interested', 'not_interested', 'japanese_training'));

-- ----------------------------------------------------------------------------
-- 2. Views (new columns are appended so existing readers keep working)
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
  count(*) as total_strength,
  count(*) filter (where ss.status = 'japanese_training') as japanese_training_count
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
    count(*) filter (where ss.status = 'not_interested') as not_interested_count,
    count(*) filter (where ss.status = 'japanese_training') as japanese_training_count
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
  coalesce(oa.total_companies, 0) as total_companies,
  coalesce(sa.japanese_training_count, 0) as japanese_training_count
from public.batches b
left join student_agg sa on sa.batch_id = b.id
left join offer_agg oa on oa.batch_id = b.id;

-- STATUS sheet: Percentage = Placed / Interested, where
-- Interested = Strength - Not Interested.
create or replace view public.placement_percentage
with (security_invoker = true) as
select
  batch_id,
  batch_year,
  placed_count,
  total_students as total_strength,
  case
    when total_students - not_interested_count <= 0 then 0::numeric(5, 2)
    else round(
      (placed_count::numeric / (total_students - not_interested_count)::numeric) * 100,
      2
    )
  end as placement_percentage
from public.placement_overview;

-- ----------------------------------------------------------------------------
-- 3. Dashboard summary with Japanese training + category breakdown
-- ----------------------------------------------------------------------------
create or replace function public.get_dashboard_summary(p_batch_id uuid)
returns jsonb
language sql
stable
security invoker
set search_path = public
as $$
  with base as (
    select
      s.section,
      nullif(upper(btrim(coalesce(s.category, ''))), '') as category,
      ss.status
    from public.students s
    left join public.student_status ss on ss.student_id = s.id
    where s.batch_id = p_batch_id
  ),
  sec as (
    select
      section,
      count(*) filter (where status = 'placed') as placed,
      count(*) filter (where status = 'non_placed') as non_placed,
      count(*) filter (where status = 'interested') as interested,
      count(*) filter (where status = 'not_interested') as not_interested,
      count(*) filter (where status = 'japanese_training') as japanese_training,
      count(*) as total_strength
    from base
    group by section
  ),
  cat as (
    select
      coalesce(category, 'Unspecified') as category,
      count(*) filter (where status = 'placed') as placed,
      count(*) filter (where status in ('non_placed', 'interested')) as non_placed,
      count(*) filter (where status = 'japanese_training') as japanese_training,
      count(*) filter (where status = 'not_interested') as not_interested,
      count(*) as total
    from base
    group by coalesce(category, 'Unspecified')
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
      coalesce(sum(not_interested), 0) as not_interested_count,
      coalesce(sum(japanese_training), 0) as japanese_training_count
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
            'japaneseTraining', sec.japanese_training,
            'totalStrength', sec.total_strength
          )
          order by sec.section asc
        )
        from sec
      ),
      '[]'::jsonb
    ),
    'categories',
    coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'category', cat.category,
            'placed', cat.placed,
            'nonPlaced', cat.non_placed,
            'japaneseTraining', cat.japanese_training,
            'notInterested', cat.not_interested,
            'total', cat.total
          )
          order by (cat.category = 'Unspecified'), cat.category asc
        )
        from cat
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
      'japaneseTrainingCount', t.japanese_training_count,
      'totalOffers', o.total_offers,
      'totalCompanies', o.total_companies
    )
  )
  from totals t
  cross join offers o;
$$;

-- ----------------------------------------------------------------------------
-- 4. No Department Initiatives table (removed from an earlier draft)
-- ----------------------------------------------------------------------------
drop table if exists public.department_initiatives;

-- ----------------------------------------------------------------------------
-- 5. Company round Sheet import
--
-- p_drives: [{ "title": "Microsoft",
--              "results": [{ "roll_no": "23CS001",
--                            "outcome": "ELIMINATED" | "FINALLY_SELECTED" |
--                                       "ATTENDED" | "ABSENT" | "NOT_ATTENDED",
--                            "round": 1 }] }]
-- "Not Eligible" cells are simply not sent. Each column becomes (or updates)
-- the drive with that title in the batch; rounds 1..N are created as needed.
-- Offers are NOT created here: they come from the PLACED sheet.
-- ----------------------------------------------------------------------------
create or replace function public.import_company_round_sheet(
  p_batch_id uuid,
  p_drives jsonb
)
returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_actor uuid := auth.uid();
  v_drive jsonb;
  v_title text;
  v_company_id uuid;
  v_drive_id uuid;
  v_max_round integer;
  v_existing_rounds integer;
  v_drives_created integer := 0;
  v_drives_updated integer := 0;
  v_applications integer := 0;
  v_rows integer;
  v_unmatched text[] := array[]::text[];
begin
  if not (select public.is_active_staff()) then
    raise exception 'Unauthorized';
  end if;

  if not exists (select 1 from public.batches where id = p_batch_id) then
    raise exception 'Batch not found';
  end if;

  if jsonb_typeof(p_drives) is distinct from 'array' then
    raise exception 'Invalid company round sheet payload';
  end if;

  for v_drive in select value from jsonb_array_elements(p_drives)
  loop
    v_title := btrim(coalesce(v_drive ->> 'title', ''));
    if v_title = '' then
      continue;
    end if;

    -- Company: reuse a case-insensitive match, else create one.
    select c.id into v_company_id
    from public.companies c
    where lower(btrim(c.name)) = lower(v_title)
    order by c.created_at
    limit 1;

    if v_company_id is null then
      insert into public.companies (name)
      values (v_title)
      on conflict (name) do update set name = excluded.name
      returning id into v_company_id;
    end if;

    -- Drive: one per column title in this batch.
    select d.id into v_drive_id
    from public.recruitment_drives d
    where d.batch_id = p_batch_id
      and lower(btrim(d.title)) = lower(v_title)
    order by d.created_at
    limit 1;

    if v_drive_id is null then
      -- clock_timestamp() keeps the sheet's column order (now() is fixed per transaction).
      insert into public.recruitment_drives (
        company_id, batch_id, title, job_role, status, description, created_by, created_at
      )
      values (
        v_company_id, p_batch_id, v_title, v_title, 'completed',
        'Imported from the Company round Sheet', v_actor, clock_timestamp()
      )
      returning id into v_drive_id;
      v_drives_created := v_drives_created + 1;
    else
      v_drives_updated := v_drives_updated + 1;
    end if;

    -- Rounds 1..N (N = highest elimination round in this column, at least 1).
    select greatest(1, coalesce(max(nullif(r.round, 0)), 1)) into v_max_round
    from jsonb_to_recordset(coalesce(v_drive -> 'results', '[]'::jsonb)) as r(round integer);
    v_max_round := least(v_max_round, 20);

    select coalesce(max(round_order), 0) into v_existing_rounds
    from public.recruitment_rounds
    where drive_id = v_drive_id;

    if v_existing_rounds < v_max_round then
      insert into public.recruitment_rounds (drive_id, name, round_order)
      select v_drive_id, 'Round ' || g, g
      from generate_series(v_existing_rounds + 1, v_max_round) as g;
      v_existing_rounds := v_max_round;
    end if;

    -- Roll numbers that do not exist in this batch are reported back.
    select v_unmatched || coalesce(array_agg(distinct btrim(r.roll_no)), array[]::text[])
    into v_unmatched
    from jsonb_to_recordset(coalesce(v_drive -> 'results', '[]'::jsonb)) as r(roll_no text)
    where not exists (
      select 1 from public.students s
      where s.batch_id = p_batch_id
        and upper(btrim(s.roll_no)) = upper(btrim(r.roll_no))
    );

    with incoming as (
      -- If a roll number appears twice in a column, the last cell wins.
      select distinct on (s.id)
        s.id as student_id,
        upper(btrim(r.outcome)) as outcome,
        greatest(1, least(coalesce(r.round, 1), v_existing_rounds)) as round_no
      from jsonb_array_elements(coalesce(v_drive -> 'results', '[]'::jsonb))
        with ordinality as e(elem, ord)
      cross join lateral jsonb_to_record(e.elem) as r(roll_no text, outcome text, round integer)
      join public.students s
        on s.batch_id = p_batch_id
        and upper(btrim(s.roll_no)) = upper(btrim(r.roll_no))
      where upper(btrim(r.outcome)) in
        ('ELIMINATED', 'FINALLY_SELECTED', 'ATTENDED', 'ABSENT', 'NOT_ATTENDED')
      order by s.id, e.ord desc
    ),
    mapped as (
      select
        i.student_id,
        case i.outcome
          when 'ELIMINATED' then 'ELIMINATED'
          when 'FINALLY_SELECTED' then 'FINALLY_SELECTED'
          when 'ATTENDED' then 'PENDING'
          else 'WITHDRAWN'
        end as result,
        case
          when i.outcome = 'ELIMINATED' then rr.id
          when i.outcome = 'FINALLY_SELECTED' then last_round.id
          else first_round.id
        end as round_id,
        case when i.outcome = 'ELIMINATED' then rr.id end as eliminated_round_id,
        case i.outcome
          when 'ABSENT' then 'Absent'
          when 'NOT_ATTENDED' then 'Not Attended'
        end as remarks
      from incoming i
      left join public.recruitment_rounds rr
        on rr.drive_id = v_drive_id and rr.round_order = i.round_no
      cross join lateral (
        select id from public.recruitment_rounds
        where drive_id = v_drive_id order by round_order asc limit 1
      ) as first_round
      cross join lateral (
        select id from public.recruitment_rounds
        where drive_id = v_drive_id order by round_order desc limit 1
      ) as last_round
    ),
    previous as (
      select da.student_id, da.current_result, da.current_round_id, da.remarks
      from public.drive_applications da
      where da.drive_id = v_drive_id
    ),
    upserted as (
      insert into public.drive_applications (
        drive_id, student_id, current_round_id, current_result,
        eliminated_round_id, eliminated_at, selected_at, remarks, added_by, updated_by
      )
      select
        v_drive_id, m.student_id, m.round_id, m.result,
        m.eliminated_round_id,
        case when m.result = 'ELIMINATED' then now() end,
        case when m.result = 'FINALLY_SELECTED' then now() end,
        m.remarks, v_actor, v_actor
      from mapped m
      on conflict (drive_id, student_id) do update set
        current_round_id = excluded.current_round_id,
        current_result = excluded.current_result,
        eliminated_round_id = excluded.eliminated_round_id,
        eliminated_at = case
          when excluded.current_result = 'ELIMINATED'
            then coalesce(public.drive_applications.eliminated_at, excluded.eliminated_at)
        end,
        selected_at = case
          when excluded.current_result = 'FINALLY_SELECTED'
            then coalesce(public.drive_applications.selected_at, excluded.selected_at)
        end,
        remarks = excluded.remarks,
        updated_by = excluded.updated_by
      returning id, student_id, current_round_id, current_result, remarks
    )
    insert into public.round_results_history (application_id, round_id, result, remarks, recorded_by)
    select
      u.id, u.current_round_id, u.current_result,
      coalesce(u.remarks, 'Imported from the Company round Sheet'), v_actor
    from upserted u
    left join previous p on p.student_id = u.student_id
    where p.student_id is null
       or p.current_result is distinct from u.current_result
       or p.current_round_id is distinct from u.current_round_id
       or p.remarks is distinct from u.remarks;

    select count(*) into v_rows
    from public.drive_applications
    where drive_id = v_drive_id;
    v_applications := v_applications + v_rows;

    v_company_id := null;
    v_drive_id := null;
  end loop;

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, details)
  values (
    v_actor, 'recruitment.import_company_round_sheet', 'batches', p_batch_id,
    jsonb_build_object(
      'drives_created', v_drives_created,
      'drives_updated', v_drives_updated,
      'applications', v_applications
    )
  );

  return jsonb_build_object(
    'drivesCreated', v_drives_created,
    'drivesUpdated', v_drives_updated,
    'applications', v_applications,
    'unmatchedRollNos', (
      select coalesce(jsonb_agg(distinct u), '[]'::jsonb)
      from unnest(v_unmatched) as u
      where u is not null and u <> ''
    )
  );
end;
$$;

grant execute on function public.import_company_round_sheet(uuid, jsonb) to authenticated;

-- ----------------------------------------------------------------------------
-- 6. PLACED import: case-insensitive company matching
--    (identical to migration 009 apart from the company CTEs)
-- ----------------------------------------------------------------------------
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
    -- One company per case-insensitive name; first spelling in the sheet wins.
    select distinct on (lower(btrim(company_name)))
      lower(btrim(company_name)) as company_key,
      btrim(company_name) as company_name
    from parsed_raw
    order by lower(btrim(company_name)), ord
  ),
  existing_companies as (
    select distinct on (lower(btrim(c.name)))
      c.id, lower(btrim(c.name)) as company_key
    from public.companies c
    join distinct_companies dc on dc.company_key = lower(btrim(c.name))
    order by lower(btrim(c.name)), c.created_at
  ),
  inserted_companies as (
    insert into public.companies (name)
    select dc.company_name
    from distinct_companies dc
    where not exists (
      select 1 from existing_companies ec where ec.company_key = dc.company_key
    )
    on conflict (name) do update set name = excluded.name
    returning id, lower(btrim(name)) as company_key
  ),
  upserted_companies as (
    select id, company_key from existing_companies
    union all
    select id, company_key from inserted_companies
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
    join upserted_companies uc on uc.company_key = lower(btrim(pr.company_name))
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
