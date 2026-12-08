-- ============================================================================
-- Migration 005: Company-wise Recruitment Drives, Rounds, Results & Domains
-- ============================================================================

-- 1. Add skills array to students for domain & skill filtering/reporting
alter table public.students
  add column if not exists skills text[] not null default '{}';

-- 2. domains (normalized technical domains)
create table if not exists public.domains (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  description text,
  is_active boolean not null default true,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_domains_updated_at
  before update on public.domains
  for each row execute function public.set_updated_at();

insert into public.domains (name, description) values
  ('Full Stack Development', 'End-to-end web application development across frontend and backend'),
  ('Cloud Computing', 'Cloud architecture, AWS/Azure/GCP services, and distributed deployment'),
  ('Artificial Intelligence', 'Intelligent systems, LLM applications, and AI reasoning'),
  ('Machine Learning', 'Supervised, unsupervised, and deep learning model engineering'),
  ('Data Science', 'Statistical modeling, experimentation, and predictive analytics'),
  ('Cybersecurity', 'Application security, network defense, and vulnerability assessment'),
  ('DevOps', 'CI/CD pipelines, containerization, orchestration, and observability'),
  ('Java Development', 'Core Java, Spring Boot, and enterprise backend services'),
  ('Python Development', 'Python backend services, scripting, and automation'),
  ('Mobile Application Development', 'Android, iOS, Flutter, and React Native mobile apps'),
  ('Software Testing', 'Manual, automated QA, and end-to-end test engineering'),
  ('Data Analytics', 'BI dashboards, SQL analytics, and data visualization'),
  ('UI/UX Design', 'User interface design, prototyping, and usability engineering')
on conflict (name) do nothing;

-- 3. student_domains (many-to-many student <-> domain)
create table if not exists public.student_domains (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students (id) on delete cascade,
  domain_id uuid not null references public.domains (id) on delete cascade,
  assigned_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (student_id, domain_id)
);

create index if not exists idx_student_domains_student
  on public.student_domains (student_id);

create index if not exists idx_student_domains_domain
  on public.student_domains (domain_id);

-- 4. recruitment_drives (company-wise recruitment drives)
create table if not exists public.recruitment_drives (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete restrict,
  batch_id uuid not null references public.batches (id) on delete restrict,
  title text not null,
  job_role text not null,
  package_amount numeric(12, 2),
  package_unit text not null default 'LPA',
  package_raw text,
  drive_date date,
  status text not null default 'active' check (status in ('upcoming', 'active', 'completed', 'cancelled')),
  domain_match_mode text not null default 'ANY' check (domain_match_mode in ('ANY', 'ALL')),
  min_cgpa numeric(4, 2) check (min_cgpa between 0 and 10),
  max_arrears integer check (max_arrears >= 0),
  allowed_sections text[] not null default array['A', 'B', 'C', 'D'],
  description text,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_recruitment_drives_batch
  on public.recruitment_drives (batch_id);

create index if not exists idx_recruitment_drives_company
  on public.recruitment_drives (company_id);

create trigger trg_recruitment_drives_updated_at
  before update on public.recruitment_drives
  for each row execute function public.set_updated_at();

-- 5. drive_required_domains (many-to-many drive <-> domain)
create table if not exists public.drive_required_domains (
  id uuid primary key default gen_random_uuid(),
  drive_id uuid not null references public.recruitment_drives (id) on delete cascade,
  domain_id uuid not null references public.domains (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (drive_id, domain_id)
);

create index if not exists idx_drive_required_domains_drive
  on public.drive_required_domains (drive_id);

-- 6. recruitment_rounds (configurable ordered rounds per drive)
create table if not exists public.recruitment_rounds (
  id uuid primary key default gen_random_uuid(),
  drive_id uuid not null references public.recruitment_drives (id) on delete cascade,
  name text not null,
  round_order integer not null check (round_order >= 1),
  description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (drive_id, round_order)
);

create index if not exists idx_recruitment_rounds_drive
  on public.recruitment_rounds (drive_id, round_order);

create trigger trg_recruitment_rounds_updated_at
  before update on public.recruitment_rounds
  for each row execute function public.set_updated_at();

-- 7. drive_applications (students participating in a drive)
create table if not exists public.drive_applications (
  id uuid primary key default gen_random_uuid(),
  drive_id uuid not null references public.recruitment_drives (id) on delete cascade,
  student_id uuid not null references public.students (id) on delete cascade,
  current_round_id uuid references public.recruitment_rounds (id) on delete set null,
  current_result text not null default 'PENDING' check (
    current_result in (
      'PENDING',
      'SHORTLISTED',
      'CLEARED',
      'ELIMINATED',
      'ON_HOLD',
      'WITHDRAWN',
      'FINALLY_SELECTED'
    )
  ),
  eliminated_round_id uuid references public.recruitment_rounds (id) on delete set null,
  eliminated_at timestamptz,
  selected_at timestamptz,
  remarks text,
  added_by uuid references public.profiles (id) on delete set null,
  updated_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (drive_id, student_id)
);

create index if not exists idx_drive_applications_drive
  on public.drive_applications (drive_id);

create index if not exists idx_drive_applications_student
  on public.drive_applications (student_id);

create index if not exists idx_drive_applications_result
  on public.drive_applications (current_result);

create trigger trg_drive_applications_updated_at
  before update on public.drive_applications
  for each row execute function public.set_updated_at();

-- 8. round_results_history (immutable per-round result log)
create table if not exists public.round_results_history (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.drive_applications (id) on delete cascade,
  round_id uuid not null references public.recruitment_rounds (id) on delete cascade,
  result text not null check (
    result in (
      'PENDING',
      'SHORTLISTED',
      'CLEARED',
      'ELIMINATED',
      'ON_HOLD',
      'WITHDRAWN',
      'FINALLY_SELECTED'
    )
  ),
  remarks text,
  recorded_by uuid references public.profiles (id) on delete set null,
  recorded_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists idx_round_results_history_app
  on public.round_results_history (application_id, recorded_at);

create index if not exists idx_round_results_history_round
  on public.round_results_history (round_id);

-- ============================================================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================================================
alter table public.domains enable row level security;
alter table public.student_domains enable row level security;
alter table public.recruitment_drives enable row level security;
alter table public.drive_required_domains enable row level security;
alter table public.recruitment_rounds enable row level security;
alter table public.drive_applications enable row level security;
alter table public.round_results_history enable row level security;

-- domains
create policy "domains_select_staff" on public.domains
  for select using (public.is_active_staff());
create policy "domains_insert_staff" on public.domains
  for insert with check (public.is_active_staff());
create policy "domains_update_staff" on public.domains
  for update using (public.is_active_staff()) with check (public.is_active_staff());
create policy "domains_delete_admin" on public.domains
  for delete using (public.is_admin_staff());

-- student_domains
create policy "student_domains_select_staff" on public.student_domains
  for select using (public.is_active_staff());
create policy "student_domains_insert_staff" on public.student_domains
  for insert with check (public.is_active_staff());
create policy "student_domains_delete_staff" on public.student_domains
  for delete using (public.is_active_staff());

-- recruitment_drives
create policy "recruitment_drives_select_staff" on public.recruitment_drives
  for select using (public.is_active_staff());
create policy "recruitment_drives_insert_staff" on public.recruitment_drives
  for insert with check (public.is_active_staff());
create policy "recruitment_drives_update_staff" on public.recruitment_drives
  for update using (public.is_active_staff()) with check (public.is_active_staff());
create policy "recruitment_drives_delete_admin" on public.recruitment_drives
  for delete using (public.is_admin_staff());

-- drive_required_domains
create policy "drive_required_domains_select_staff" on public.drive_required_domains
  for select using (public.is_active_staff());
create policy "drive_required_domains_insert_staff" on public.drive_required_domains
  for insert with check (public.is_active_staff());
create policy "drive_required_domains_delete_staff" on public.drive_required_domains
  for delete using (public.is_active_staff());

-- recruitment_rounds
create policy "recruitment_rounds_select_staff" on public.recruitment_rounds
  for select using (public.is_active_staff());
create policy "recruitment_rounds_insert_staff" on public.recruitment_rounds
  for insert with check (public.is_active_staff());
create policy "recruitment_rounds_update_staff" on public.recruitment_rounds
  for update using (public.is_active_staff()) with check (public.is_active_staff());
create policy "recruitment_rounds_delete_staff" on public.recruitment_rounds
  for delete using (public.is_active_staff());

-- drive_applications
create policy "drive_applications_select_staff" on public.drive_applications
  for select using (public.is_active_staff());
create policy "drive_applications_insert_staff" on public.drive_applications
  for insert with check (public.is_active_staff());
create policy "drive_applications_update_staff" on public.drive_applications
  for update using (public.is_active_staff()) with check (public.is_active_staff());
create policy "drive_applications_delete_admin" on public.drive_applications
  for delete using (public.is_admin_staff());

-- round_results_history (immutable log: select & insert for staff)
create policy "round_results_history_select_staff" on public.round_results_history
  for select using (public.is_active_staff());
create policy "round_results_history_insert_staff" on public.round_results_history
  for insert with check (public.is_active_staff());

-- ============================================================================
-- RPCs (Transaction-safe round updates, final selection, round deletion)
-- ============================================================================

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
begin
  if not public.is_active_staff() then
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
      v_app.id, p_round_id, p_result, v_clean_remarks, p_actor_id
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
      updated_by = p_actor_id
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
          p_actor_id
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
        p_actor_id
      )
      on conflict (student_id) do update set
        status = 'placed',
        remarks = coalesce(excluded.remarks, public.student_status.remarks),
        updated_by = excluded.updated_by;

      if v_prev_status is distinct from 'placed' then
        insert into public.status_history (
          student_id, previous_status, new_status, reason, changed_by
        ) values (
          v_app.student_id,
          v_prev_status,
          'placed',
          'Finally selected in recruitment drive: ' || v_drive.title,
          p_actor_id
        );
      end if;

      v_selected := v_selected + 1;
    end if;

    v_updated := v_updated + 1;
  end loop;

  insert into public.audit_logs (actor_id, action, entity_type, entity_id, details)
  values (
    p_actor_id,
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

create or replace function public.delete_recruitment_round(
  p_round_id uuid
)
returns void
language plpgsql
security invoker
as $$
declare
  v_drive_id uuid;
  v_has_deps boolean;
begin
  if not public.is_active_staff() then
    raise exception 'Unauthorized';
  end if;

  select drive_id into v_drive_id
  from public.recruitment_rounds
  where id = p_round_id;

  if v_drive_id is null then
    raise exception 'Recruitment round not found';
  end if;

  select (
    exists (select 1 from public.round_results_history where round_id = p_round_id)
    or exists (
      select 1 from public.drive_applications
      where current_round_id = p_round_id or eliminated_round_id = p_round_id
    )
  ) into v_has_deps;

  if v_has_deps then
    raise exception 'Cannot delete a round that already has student results or active applicants';
  end if;

  delete from public.recruitment_rounds where id = p_round_id;

  -- Compact remaining round_order sequentially
  with ordered as (
    select id, row_number() over (order by round_order asc) as new_order
    from public.recruitment_rounds
    where drive_id = v_drive_id
  )
  update public.recruitment_rounds r
  set round_order = o.new_order + 10000
  from ordered o
  where r.id = o.id;

  update public.recruitment_rounds
  set round_order = round_order - 10000
  where drive_id = v_drive_id and round_order > 10000;
end;
$$;

create or replace function public.reorder_recruitment_rounds(
  p_drive_id uuid,
  p_round_ids uuid[]
)
returns void
language plpgsql
security invoker
as $$
declare
  v_idx integer := 1;
  v_rid uuid;
begin
  if not public.is_active_staff() then
    raise exception 'Unauthorized';
  end if;

  -- Shift existing orders out of the way to avoid unique constraint collision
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
