-- ============================================================================
-- CSE Placement Portal - Schema v2
-- Sri Eshwar College of Engineering, Coimbatore (Department of CSE)
-- Initial Batch: 2028
-- ============================================================================

create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- Helper: updated_at trigger function
-- ----------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- 1. batches
-- ----------------------------------------------------------------------------
create table if not exists public.batches (
  id uuid primary key default gen_random_uuid(),
  batch_year integer not null unique check (batch_year between 2020 and 2100),
  department text not null default 'CSE',
  is_active boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists idx_batches_single_active
  on public.batches (is_active)
  where is_active = true;

create trigger trg_batches_updated_at
  before update on public.batches
  for each row execute function public.set_updated_at();

insert into public.batches (batch_year, department, is_active)
values (2028, 'CSE', true)
on conflict (batch_year) do nothing;

-- ----------------------------------------------------------------------------
-- 2. profiles (department staff: admin | coordinator)
-- ----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null,
  email text not null unique,
  role text not null check (role in ('admin', 'coordinator')),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- RLS Helper Functions (must run after profiles exists)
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
    where id = auth.uid()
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
    where id = auth.uid()
      and is_active = true
      and role = 'admin'
  );
$$;

-- ----------------------------------------------------------------------------
-- 3. students
-- ----------------------------------------------------------------------------
create table if not exists public.students (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null references public.batches (id) on delete restrict,
  register_no text not null,
  roll_no text,
  name text not null,
  section text not null check (section in ('A', 'B', 'C', 'D')),
  gender text,
  dob date,
  category text,
  hosteller_dayscholar text,
  mobile_no text,
  alt_mobile_no text,
  official_email text,
  personal_email text,
  address text,
  aspirations text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (batch_id, register_no)
);

create unique index if not exists idx_students_batch_roll_no
  on public.students (batch_id, roll_no)
  where roll_no is not null;

create index if not exists idx_students_batch_section
  on public.students (batch_id, section);

create trigger trg_students_updated_at
  before update on public.students
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 4. student_academics
-- ----------------------------------------------------------------------------
create table if not exists public.student_academics (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null unique references public.students (id) on delete cascade,
  tenth_percent numeric(5, 2) check (tenth_percent between 0 and 100),
  tenth_board text,
  twelfth_percent numeric(5, 2) check (twelfth_percent between 0 and 100),
  twelfth_board text,
  diploma_percent numeric(5, 2) check (diploma_percent between 0 and 100),
  cgpa numeric(4, 2) check (cgpa between 0 and 10),
  cgpa_semester smallint check (cgpa_semester between 1 and 8),
  arrear_status text,
  standing_arrears integer not null default 0 check (standing_arrears >= 0),
  history_of_arrear integer not null default 0 check (history_of_arrear >= 0),
  updated_at timestamptz not null default now()
);

create trigger trg_student_academics_updated_at
  before update on public.student_academics
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 5. student_status (mutually exclusive current placement status)
-- ----------------------------------------------------------------------------
create table if not exists public.student_status (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null unique references public.students (id) on delete cascade,
  status text not null check (status in ('placed', 'non_placed', 'interested', 'not_interested')),
  remarks text,
  updated_by uuid references public.profiles (id) on delete set null,
  updated_at timestamptz not null default now()
);

create index if not exists idx_student_status_status
  on public.student_status (status);

create trigger trg_student_status_updated_at
  before update on public.student_status
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 6. academic_records (semester-wise CGPA history)
-- ----------------------------------------------------------------------------
create table if not exists public.academic_records (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students (id) on delete cascade,
  semester smallint not null check (semester between 1 and 8),
  cgpa numeric(4, 2) check (cgpa between 0 and 10),
  arrear_status text,
  standing_arrears integer not null default 0 check (standing_arrears >= 0),
  recorded_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (student_id, semester)
);

create trigger trg_academic_records_updated_at
  before update on public.academic_records
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 7. companies
-- ----------------------------------------------------------------------------
create table if not exists public.companies (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  industry text,
  website text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_companies_updated_at
  before update on public.companies
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 8. placement_offers (multiple offers per student allowed)
-- ----------------------------------------------------------------------------
create table if not exists public.placement_offers (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students (id) on delete cascade,
  company_id uuid not null references public.companies (id) on delete restrict,
  batch_id uuid not null references public.batches (id) on delete restrict,
  package_amount numeric(12, 2),
  package_unit text not null default 'LPA',
  package_raw text,
  offer_date date,
  role_title text,
  is_primary boolean not null default false,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_placement_offers_student
  on public.placement_offers (student_id);

create index if not exists idx_placement_offers_company
  on public.placement_offers (company_id);

create trigger trg_placement_offers_updated_at
  before update on public.placement_offers
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 9. internships
-- ----------------------------------------------------------------------------
create table if not exists public.internships (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students (id) on delete cascade,
  company_id uuid not null references public.companies (id) on delete restrict,
  offer_id uuid references public.placement_offers (id) on delete set null,
  duration text,
  start_date date,
  end_date date,
  stipend text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger trg_internships_updated_at
  before update on public.internships
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 10. status_history
-- ----------------------------------------------------------------------------
create table if not exists public.status_history (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students (id) on delete cascade,
  previous_status text,
  new_status text not null check (new_status in ('placed', 'non_placed', 'interested', 'not_interested')),
  reason text,
  changed_by uuid references public.profiles (id) on delete set null,
  changed_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 11. import_batches
-- ----------------------------------------------------------------------------
create table if not exists public.import_batches (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null references public.batches (id) on delete restrict,
  file_name text not null,
  sheets_processed text[] not null default '{}',
  total_rows integer not null default 0,
  success_rows integer not null default 0,
  error_rows integer not null default 0,
  status text not null default 'completed' check (status in ('completed', 'partial', 'failed')),
  imported_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 12. import_errors
-- ----------------------------------------------------------------------------
create table if not exists public.import_errors (
  id uuid primary key default gen_random_uuid(),
  import_batch_id uuid not null references public.import_batches (id) on delete cascade,
  sheet_name text not null,
  row_number integer not null,
  identifier text,
  error_message text not null,
  raw_data jsonb,
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 13. audit_logs
-- ----------------------------------------------------------------------------
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles (id) on delete set null,
  action text not null,
  entity_type text not null,
  entity_id text,
  details jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_audit_logs_created_at
  on public.audit_logs (created_at desc);

-- ============================================================================
-- VIEWS (Calculated outputs)
-- ============================================================================

-- STATUS sheet view
create or replace view public.placement_section_summary
with (security_invoker = true) as
select
  s.batch_id,
  s.section,
  count(distinct s.id) filter (where ss.status = 'placed') as placed_count,
  count(distinct s.id) filter (where ss.status = 'non_placed') as non_placed_count,
  count(distinct s.id) filter (where ss.status = 'interested') as interested_count,
  count(distinct s.id) filter (where ss.status = 'not_interested') as not_interested_count,
  count(distinct s.id) as total_strength
from public.students s
left join public.student_status ss on ss.student_id = s.id
group by s.batch_id, s.section;

-- STATISTICS sheet view
create or replace view public.company_offer_summary
with (security_invoker = true) as
select
  po.batch_id,
  c.id as company_id,
  c.name as company_name,
  count(po.id) as total_offers,
  count(distinct po.student_id) as distinct_students
from public.placement_offers po
join public.companies c on c.id = po.company_id
group by po.batch_id, c.id, c.name;

-- Dashboard overview view
create or replace view public.placement_overview
with (security_invoker = true) as
select
  b.id as batch_id,
  b.batch_year,
  count(distinct s.id) as total_students,
  count(distinct s.id) filter (where ss.status = 'placed') as placed_count,
  count(distinct s.id) filter (where ss.status = 'non_placed') as non_placed_count,
  count(distinct s.id) filter (where ss.status = 'interested') as interested_count,
  count(distinct s.id) filter (where ss.status = 'not_interested') as not_interested_count,
  (select count(*) from public.placement_offers po where po.batch_id = b.id) as total_offers,
  (select count(distinct po.company_id) from public.placement_offers po where po.batch_id = b.id) as total_companies
from public.batches b
left join public.students s on s.batch_id = b.id
left join public.student_status ss on ss.student_id = s.id
group by b.id, b.batch_year;

-- Placement percentage view
create or replace view public.placement_percentage
with (security_invoker = true) as
select
  batch_id,
  batch_year,
  placed_count,
  total_students as total_strength,
  case
    when total_students = 0 then 0::numeric(5, 2)
    else round((placed_count::numeric / total_students::numeric) * 100, 2)
  end as placement_percentage
from public.placement_overview;

-- ============================================================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================================================
alter table public.batches enable row level security;
alter table public.profiles enable row level security;
alter table public.students enable row level security;
alter table public.student_academics enable row level security;
alter table public.student_status enable row level security;
alter table public.academic_records enable row level security;
alter table public.companies enable row level security;
alter table public.placement_offers enable row level security;
alter table public.internships enable row level security;
alter table public.status_history enable row level security;
alter table public.import_batches enable row level security;
alter table public.import_errors enable row level security;
alter table public.audit_logs enable row level security;

-- batches
create policy "batches_select_staff" on public.batches
  for select using (public.is_active_staff());
create policy "batches_manage_admin" on public.batches
  for all using (public.is_admin_staff()) with check (public.is_admin_staff());

-- profiles
create policy "profiles_select_self_or_admin" on public.profiles
  for select using (id = auth.uid() or public.is_admin_staff());
create policy "profiles_manage_admin" on public.profiles
  for all using (public.is_admin_staff()) with check (public.is_admin_staff());

-- students
create policy "students_select_staff" on public.students
  for select using (public.is_active_staff());
create policy "students_insert_staff" on public.students
  for insert with check (public.is_active_staff());
create policy "students_update_staff" on public.students
  for update using (public.is_active_staff()) with check (public.is_active_staff());
create policy "students_delete_admin" on public.students
  for delete using (public.is_admin_staff());

-- student_academics
create policy "student_academics_select_staff" on public.student_academics
  for select using (public.is_active_staff());
create policy "student_academics_write_staff" on public.student_academics
  for insert with check (public.is_active_staff());
create policy "student_academics_update_staff" on public.student_academics
  for update using (public.is_active_staff()) with check (public.is_active_staff());
create policy "student_academics_delete_admin" on public.student_academics
  for delete using (public.is_admin_staff());

-- student_status
create policy "student_status_select_staff" on public.student_status
  for select using (public.is_active_staff());
create policy "student_status_write_staff" on public.student_status
  for insert with check (public.is_active_staff());
create policy "student_status_update_staff" on public.student_status
  for update using (public.is_active_staff()) with check (public.is_active_staff());
create policy "student_status_delete_admin" on public.student_status
  for delete using (public.is_admin_staff());

-- academic_records
create policy "academic_records_select_staff" on public.academic_records
  for select using (public.is_active_staff());
create policy "academic_records_write_staff" on public.academic_records
  for insert with check (public.is_active_staff());
create policy "academic_records_update_staff" on public.academic_records
  for update using (public.is_active_staff()) with check (public.is_active_staff());
create policy "academic_records_delete_admin" on public.academic_records
  for delete using (public.is_admin_staff());

-- companies
create policy "companies_select_staff" on public.companies
  for select using (public.is_active_staff());
create policy "companies_write_staff" on public.companies
  for insert with check (public.is_active_staff());
create policy "companies_update_staff" on public.companies
  for update using (public.is_active_staff()) with check (public.is_active_staff());
create policy "companies_delete_admin" on public.companies
  for delete using (public.is_admin_staff());

-- placement_offers
create policy "placement_offers_select_staff" on public.placement_offers
  for select using (public.is_active_staff());
create policy "placement_offers_write_staff" on public.placement_offers
  for insert with check (public.is_active_staff());
create policy "placement_offers_update_staff" on public.placement_offers
  for update using (public.is_active_staff()) with check (public.is_active_staff());
create policy "placement_offers_delete_admin" on public.placement_offers
  for delete using (public.is_admin_staff());

-- internships
create policy "internships_select_staff" on public.internships
  for select using (public.is_active_staff());
create policy "internships_write_staff" on public.internships
  for insert with check (public.is_active_staff());
create policy "internships_update_staff" on public.internships
  for update using (public.is_active_staff()) with check (public.is_active_staff());
create policy "internships_delete_admin" on public.internships
  for delete using (public.is_admin_staff());

-- status_history
create policy "status_history_select_staff" on public.status_history
  for select using (public.is_active_staff());
create policy "status_history_insert_staff" on public.status_history
  for insert with check (public.is_active_staff());

-- import_batches & import_errors
create policy "import_batches_select_staff" on public.import_batches
  for select using (public.is_active_staff());
create policy "import_batches_insert_staff" on public.import_batches
  for insert with check (public.is_active_staff());

create policy "import_errors_select_staff" on public.import_errors
  for select using (public.is_active_staff());
create policy "import_errors_insert_staff" on public.import_errors
  for insert with check (public.is_active_staff());

-- audit_logs (admin read, active staff insert for server-side audit recording)
create policy "audit_logs_select_admin" on public.audit_logs
  for select using (public.is_admin_staff());
create policy "audit_logs_insert_staff" on public.audit_logs
  for insert with check (public.is_active_staff());

-- ============================================================================
-- RPCs for transactional Excel imports
-- ============================================================================

-- 1. import_student_rows (NON_PLACED / NOT_INTERESTED)
create or replace function public.import_student_rows(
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
  v_prev_status text;
  v_new_status text;
  v_upserted integer := 0;
begin
  if not public.is_active_staff() then
    raise exception 'Unauthorized';
  end if;

  for v_row in select * from jsonb_array_elements(p_rows)
  loop
    v_new_status := v_row ->> 'status';

    insert into public.students (
      batch_id, register_no, roll_no, name, section, gender, dob, category,
      hosteller_dayscholar, mobile_no, alt_mobile_no, official_email,
      personal_email, address, aspirations
    ) values (
      p_batch_id,
      v_row ->> 'register_no',
      nullif(v_row ->> 'roll_no', ''),
      v_row ->> 'name',
      v_row ->> 'section',
      nullif(v_row ->> 'gender', ''),
      nullif(v_row ->> 'dob', '')::date,
      nullif(v_row ->> 'category', ''),
      nullif(v_row ->> 'hosteller_dayscholar', ''),
      nullif(v_row ->> 'mobile_no', ''),
      nullif(v_row ->> 'alt_mobile_no', ''),
      nullif(v_row ->> 'official_email', ''),
      nullif(v_row ->> 'personal_email', ''),
      nullif(v_row ->> 'address', ''),
      nullif(v_row ->> 'aspirations', '')
    )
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
    returning id into v_student_id;

    insert into public.student_academics (
      student_id, tenth_percent, tenth_board, twelfth_percent, twelfth_board,
      diploma_percent, cgpa, cgpa_semester, history_of_arrear
    ) values (
      v_student_id,
      nullif(v_row ->> 'tenth_percent', '')::numeric,
      nullif(v_row ->> 'tenth_board', ''),
      nullif(v_row ->> 'twelfth_percent', '')::numeric,
      nullif(v_row ->> 'twelfth_board', ''),
      nullif(v_row ->> 'diploma_percent', '')::numeric,
      nullif(v_row ->> 'cgpa', '')::numeric,
      nullif(v_row ->> 'cgpa_semester', '')::smallint,
      coalesce(nullif(v_row ->> 'history_of_arrear', '')::integer, 0)
    )
    on conflict (student_id) do update set
      tenth_percent = coalesce(excluded.tenth_percent, public.student_academics.tenth_percent),
      tenth_board = coalesce(excluded.tenth_board, public.student_academics.tenth_board),
      twelfth_percent = coalesce(excluded.twelfth_percent, public.student_academics.twelfth_percent),
      twelfth_board = coalesce(excluded.twelfth_board, public.student_academics.twelfth_board),
      diploma_percent = coalesce(excluded.diploma_percent, public.student_academics.diploma_percent),
      cgpa = coalesce(excluded.cgpa, public.student_academics.cgpa),
      cgpa_semester = coalesce(excluded.cgpa_semester, public.student_academics.cgpa_semester),
      history_of_arrear = coalesce(excluded.history_of_arrear, public.student_academics.history_of_arrear);

    select status into v_prev_status
    from public.student_status
    where student_id = v_student_id;

    insert into public.student_status (student_id, status, updated_by)
    values (v_student_id, v_new_status, p_actor_id)
    on conflict (student_id) do update set
      status = excluded.status,
      updated_by = excluded.updated_by;

    if v_prev_status is distinct from v_new_status then
      insert into public.status_history (student_id, previous_status, new_status, reason, changed_by)
      values (v_student_id, v_prev_status, v_new_status, 'Excel import', p_actor_id);
    end if;

    v_upserted := v_upserted + 1;
  end loop;

  return jsonb_build_object('upserted', v_upserted);
end;
$$;

-- 2. import_placed_rows (PLACED)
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

    insert into public.placement_offers (
      student_id, company_id, batch_id, package_amount, package_unit, package_raw, created_by
    ) values (
      v_student_id,
      v_company_id,
      p_batch_id,
      nullif(v_row ->> 'package_amount', '')::numeric,
      coalesce(nullif(v_row ->> 'package_unit', ''), 'LPA'),
      nullif(v_row ->> 'package_raw', ''),
      p_actor_id
    )
    returning id into v_offer_id;

    if coalesce(v_row ->> 'internship_duration', '') <> ''
       or coalesce(v_row ->> 'start_date', '') <> ''
       or coalesce(v_row ->> 'end_date', '') <> '' then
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

-- 3. import_cgpa_rows (CGPA - updates existing students matched by roll_no)
create or replace function public.import_cgpa_rows(
  p_batch_id uuid,
  p_semester smallint,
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
  v_updated integer := 0;
  v_not_found integer := 0;
begin
  if not public.is_active_staff() then
    raise exception 'Unauthorized';
  end if;

  for v_row in select * from jsonb_array_elements(p_rows)
  loop
    select id into v_student_id
    from public.students
    where batch_id = p_batch_id
      and upper(trim(roll_no)) = upper(trim(v_row ->> 'roll_no'))
    limit 1;

    if v_student_id is null then
      v_not_found := v_not_found + 1;
      continue;
    end if;

    update public.students
    set gender = coalesce(nullif(v_row ->> 'gender', ''), gender)
    where id = v_student_id;

    insert into public.student_academics (
      student_id, tenth_percent, twelfth_percent, diploma_percent,
      cgpa, cgpa_semester, arrear_status, standing_arrears
    ) values (
      v_student_id,
      nullif(v_row ->> 'tenth_percent', '')::numeric,
      nullif(v_row ->> 'twelfth_percent', '')::numeric,
      nullif(v_row ->> 'diploma_percent', '')::numeric,
      nullif(v_row ->> 'cgpa', '')::numeric,
      p_semester,
      nullif(v_row ->> 'arrear_status', ''),
      coalesce(nullif(v_row ->> 'standing_arrears', '')::integer, 0)
    )
    on conflict (student_id) do update set
      tenth_percent = coalesce(excluded.tenth_percent, public.student_academics.tenth_percent),
      twelfth_percent = coalesce(excluded.twelfth_percent, public.student_academics.twelfth_percent),
      diploma_percent = coalesce(excluded.diploma_percent, public.student_academics.diploma_percent),
      cgpa = coalesce(excluded.cgpa, public.student_academics.cgpa),
      cgpa_semester = p_semester,
      arrear_status = coalesce(excluded.arrear_status, public.student_academics.arrear_status),
      standing_arrears = coalesce(excluded.standing_arrears, public.student_academics.standing_arrears);

    insert into public.academic_records (
      student_id, semester, cgpa, arrear_status, standing_arrears, recorded_by
    ) values (
      v_student_id,
      p_semester,
      nullif(v_row ->> 'cgpa', '')::numeric,
      nullif(v_row ->> 'arrear_status', ''),
      coalesce(nullif(v_row ->> 'standing_arrears', '')::integer, 0),
      p_actor_id
    )
    on conflict (student_id, semester) do update set
      cgpa = excluded.cgpa,
      arrear_status = excluded.arrear_status,
      standing_arrears = excluded.standing_arrears,
      recorded_by = excluded.recorded_by;

    v_updated := v_updated + 1;
  end loop;

  return jsonb_build_object('updated', v_updated, 'not_found', v_not_found);
end;
$$;
