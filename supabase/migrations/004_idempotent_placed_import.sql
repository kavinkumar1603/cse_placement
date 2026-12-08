-- ============================================================================
-- Migration 004: Make import_placed_rows idempotent on re-import
-- ============================================================================

create or replace function public.import_placed_rows(
  p_batch_id uuid,
  p_rows jsonb,
  p_actor_id uuid
)
returns jsonb
language plpgsql
security invoker
as $$
declare
  v_row jsonb;
  v_student_id uuid;
  v_company_id uuid;
  v_offer_id uuid;
  v_prev_status text;
  v_upserted integer := 0;
  v_pkg_amount numeric;
  v_pkg_unit text;
  v_pkg_raw text;
begin
  if not public.is_active_staff() then
    raise exception 'Unauthorized';
  end if;

  for v_row in select * from jsonb_array_elements(p_rows)
  loop
    insert into public.students (
      batch_id, register_no, roll_no, name, section, category, mobile_no
    ) values (
      p_batch_id,
      v_row ->> 'register_no',
      nullif(v_row ->> 'roll_no', ''),
      v_row ->> 'name',
      v_row ->> 'section',
      nullif(v_row ->> 'category', ''),
      nullif(v_row ->> 'mobile_no', '')
    )
    on conflict (batch_id, register_no) do update set
      roll_no = coalesce(excluded.roll_no, public.students.roll_no),
      name = excluded.name,
      section = excluded.section,
      category = coalesce(excluded.category, public.students.category),
      mobile_no = coalesce(excluded.mobile_no, public.students.mobile_no)
    returning id into v_student_id;

    insert into public.companies (name)
    values (trim(v_row ->> 'company_name'))
    on conflict (name) do update set name = excluded.name
    returning id into v_company_id;

    v_pkg_amount := nullif(v_row ->> 'package_amount', '')::numeric;
    v_pkg_unit := coalesce(nullif(v_row ->> 'package_unit', ''), 'LPA');
    v_pkg_raw := nullif(v_row ->> 'package_raw', '');

    -- Check for existing offer for same student + company + batch to keep re-imports idempotent
    select id into v_offer_id
    from public.placement_offers
    where batch_id = p_batch_id
      and student_id = v_student_id
      and company_id = v_company_id
      and coalesce(package_raw, '') = coalesce(v_pkg_raw, '')
    limit 1;

    if v_offer_id is null then
      insert into public.placement_offers (
        student_id, company_id, batch_id, package_amount, package_unit, package_raw, created_by
      ) values (
        v_student_id,
        v_company_id,
        p_batch_id,
        v_pkg_amount,
        v_pkg_unit,
        v_pkg_raw,
        p_actor_id
      )
      returning id into v_offer_id;
    else
      update public.placement_offers
      set package_amount = v_pkg_amount,
          package_unit = v_pkg_unit,
          package_raw = v_pkg_raw
      where id = v_offer_id;
    end if;

    if coalesce(v_row ->> 'internship_duration', '') <> ''
       or coalesce(v_row ->> 'start_date', '') <> ''
       or coalesce(v_row ->> 'end_date', '') <> '' then
      if exists (select 1 from public.internships where offer_id = v_offer_id) then
        update public.internships
        set duration = nullif(v_row ->> 'internship_duration', ''),
            start_date = nullif(v_row ->> 'start_date', '')::date,
            end_date = nullif(v_row ->> 'end_date', '')::date
        where offer_id = v_offer_id;
      else
        insert into public.internships (
          student_id, company_id, offer_id, duration, start_date, end_date
        ) values (
          v_student_id,
          v_company_id,
          v_offer_id,
          nullif(v_row ->> 'internship_duration', ''),
          nullif(v_row ->> 'start_date', '')::date,
          nullif(v_row ->> 'end_date', '')::date
        );
      end if;   a
    end if;

    select status into v_prev_status
    from public.student_status
    where student_id = v_student_id;

    insert into public.student_status (student_id, status, updated_by)
    values (v_student_id, 'placed', p_actor_id)
    on conflict (student_id) do update set
      status = 'placed',
      updated_by = excluded.updated_by;

    if v_prev_status is distinct from 'placed' then
      insert into public.status_history (student_id, previous_status, new_status, reason, changed_by)
      values (v_student_id, v_prev_status, 'placed', 'Placed Excel import', p_actor_id);
    end if;

    v_upserted := v_upserted + 1;
  end loop;

  return jsonb_build_object('upserted', v_upserted);
end;
$$;
