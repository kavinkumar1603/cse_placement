-- ============================================================================
-- Migration 003: Transactional student creation RPC & status_history trigger
-- ============================================================================

-- 1. Trigger: automatically log status_history when student_status changes
create or replace function public.log_student_status_change()
returns trigger
language plpgsql
security invoker
as $$
begin
  if tg_op = 'UPDATE' and old.status is distinct from new.status then
    insert into public.status_history (
      student_id,
      previous_status,
      new_status,
      reason,
      changed_by
    ) values (
      new.student_id,
      old.status,
      new.status,
      new.remarks,
      new.updated_by
    );
  end if;
  return new;
end;
$$;

drop trigger if exists trg_student_status_history on public.student_status;
create trigger trg_student_status_history
  after update of status on public.student_status
  for each row execute function public.log_student_status_change();

-- 2. RPC: create_student_with_details (transactional student + academics + status)
create or replace function public.create_student_with_details(
  p_batch_id uuid,
  p_student jsonb,
  p_academics jsonb,
  p_status text,
  p_remarks text,
  p_actor_id uuid
)
returns uuid
language plpgsql
security invoker
as $$
declare
  v_student_id uuid;
begin
  if not public.is_active_staff() then
    raise exception 'Unauthorized';
  end if;

  insert into public.students (
    batch_id,
    register_no,
    roll_no,
    name,
    section,
    gender,
    dob,
    category,
    hosteller_dayscholar,
    mobile_no,
    alt_mobile_no,
    official_email,
    personal_email,
    address,
    aspirations
  ) values (
    p_batch_id,
    trim(p_student ->> 'register_no'),
    nullif(trim(p_student ->> 'roll_no'), ''),
    trim(p_student ->> 'name'),
    p_student ->> 'section',
    nullif(trim(p_student ->> 'gender'), ''),
    nullif(p_student ->> 'dob', '')::date,
    nullif(trim(p_student ->> 'category'), ''),
    nullif(trim(p_student ->> 'hosteller_dayscholar'), ''),
    nullif(trim(p_student ->> 'mobile_no'), ''),
    nullif(trim(p_student ->> 'alt_mobile_no'), ''),
    nullif(trim(p_student ->> 'official_email'), ''),
    nullif(trim(p_student ->> 'personal_email'), ''),
    nullif(trim(p_student ->> 'address'), ''),
    nullif(trim(p_student ->> 'aspirations'), '')
  )
  returning id into v_student_id;

  insert into public.student_academics (
    student_id,
    tenth_percent,
    tenth_board,
    twelfth_percent,
    twelfth_board,
    diploma_percent,
    cgpa,
    cgpa_semester,
    arrear_status,
    standing_arrears,
    history_of_arrear
  ) values (
    v_student_id,
    nullif(p_academics ->> 'tenth_percent', '')::numeric,
    nullif(trim(p_academics ->> 'tenth_board'), ''),
    nullif(p_academics ->> 'twelfth_percent', '')::numeric,
    nullif(trim(p_academics ->> 'twelfth_board'), ''),
    nullif(p_academics ->> 'diploma_percent', '')::numeric,
    nullif(p_academics ->> 'cgpa', '')::numeric,
    nullif(p_academics ->> 'cgpa_semester', '')::smallint,
    nullif(trim(p_academics ->> 'arrear_status'), ''),
    coalesce(nullif(p_academics ->> 'standing_arrears', '')::integer, 0),
    coalesce(nullif(p_academics ->> 'history_of_arrear', '')::integer, 0)
  );

  insert into public.student_status (
    student_id,
    status,
    remarks,
    updated_by
  ) values (
    v_student_id,
    p_status,
    nullif(trim(p_remarks), ''),
    p_actor_id
  );

  insert into public.status_history (
    student_id,
    previous_status,
    new_status,
    reason,
    changed_by
  ) values (
    v_student_id,
    null,
    p_status,
    coalesce(nullif(trim(p_remarks), ''), 'Initial student record'),
    p_actor_id
  );

  return v_student_id;
end;
$$;
