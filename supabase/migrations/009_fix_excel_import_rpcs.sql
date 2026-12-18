-- ============================================================================
-- Migration 009: Fix the bulk Excel import RPCs
--
-- import_student_rows, import_placed_rows and import_cgpa_rows (migration 007)
-- used `jsonb_to_recordset(...) WITH ORDINALITY AS r(<column list>)`, which
-- Postgres rejects at call time with
--   "WITH ORDINALITY cannot be used with a column definition list".
-- PL/pgSQL only checks function bodies when they first run, so 007 applied
-- cleanly but every workbook import failed. Rows are now numbered with
-- `jsonb_array_elements(...) WITH ORDINALITY` and expanded via
-- `jsonb_to_record(...)`. Behaviour is otherwise unchanged.
--
-- Migration 007 has been corrected for fresh installs; this migration repairs
-- databases where the broken 007 version is already applied. Idempotent.
-- ============================================================================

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
