-- ============================================================================
-- Demo Seed Script (100% FICTIONAL DATA for Batch 2028)
-- Never use real student personal data in seed files.
-- ============================================================================

do $$
declare
  v_batch_id uuid;
  v_comp_acme uuid;
  v_comp_vertex uuid;
  v_comp_nova uuid;
  v_s1 uuid;
  v_s2 uuid;
  v_s3 uuid;
  v_s4 uuid;
  v_s5 uuid;
  v_s6 uuid;
  v_s7 uuid;
  v_s8 uuid;
  v_o1 uuid;
begin
  select id into v_batch_id from public.batches where batch_year = 2028 limit 1;
  if v_batch_id is null then
    insert into public.batches (batch_year, department, is_active)
    values (2028, 'CSE', true)
    returning id into v_batch_id;
  end if;

  insert into public.companies (name, industry) values ('Acme Cloud Systems', 'Cloud SaaS')
  on conflict (name) do update set industry = excluded.industry returning id into v_comp_acme;

  insert into public.companies (name, industry) values ('Vertex Analytics', 'Data Engineering')
  on conflict (name) do update set industry = excluded.industry returning id into v_comp_vertex;

  insert into public.companies (name, industry) values ('NovaTech Solutions', 'Enterprise IT')
  on conflict (name) do update set industry = excluded.industry returning id into v_comp_nova;

  -- Placed students (including 1 student with 3 offers)
  insert into public.students (batch_id, register_no, roll_no, name, section, gender, dob, category, mobile_no, official_email)
  values (v_batch_id, 'DEMO28CS001', '28CS001', 'Aarav Demo', 'A', 'Male', '2006-03-14', 'OC', '9000000001', 'aarav.demo@example.edu')
  on conflict (batch_id, register_no) do update set name = excluded.name returning id into v_s1;

  insert into public.students (batch_id, register_no, roll_no, name, section, gender, dob, category, mobile_no, official_email)
  values (v_batch_id, 'DEMO28CS002', '28CS002', 'Diya Demo', 'B', 'Female', '2006-07-22', 'BC', '9000000002', 'diya.demo@example.edu')
  on conflict (batch_id, register_no) do update set name = excluded.name returning id into v_s2;

  -- Interested & Non-Placed students
  insert into public.students (batch_id, register_no, roll_no, name, section, gender, dob, category, mobile_no, official_email)
  values (v_batch_id, 'DEMO28CS003', '28CS003', 'Karthik Demo', 'A', 'Male', '2006-01-10', 'BC', '9000000003', 'karthik.demo@example.edu')
  on conflict (batch_id, register_no) do update set name = excluded.name returning id into v_s3;

  insert into public.students (batch_id, register_no, roll_no, name, section, gender, dob, category, mobile_no, official_email)
  values (v_batch_id, 'DEMO28CS004', '28CS004', 'Meera Demo', 'C', 'Female', '2006-09-05', 'MBC', '9000000004', 'meera.demo@example.edu')
  on conflict (batch_id, register_no) do update set name = excluded.name returning id into v_s4;

  insert into public.students (batch_id, register_no, roll_no, name, section, gender, dob, category, mobile_no, official_email)
  values (v_batch_id, 'DEMO28CS005', '28CS005', 'Rohan Demo', 'D', 'Male', '2006-11-18', 'OC', '9000000005', 'rohan.demo@example.edu')
  on conflict (batch_id, register_no) do update set name = excluded.name returning id into v_s5;

  insert into public.students (batch_id, register_no, roll_no, name, section, gender, dob, category, mobile_no, official_email)
  values (v_batch_id, 'DEMO28CS006', '28CS006', 'Sneha Demo', 'B', 'Female', '2006-05-30', 'BC', '9000000006', 'sneha.demo@example.edu')
  on conflict (batch_id, register_no) do update set name = excluded.name returning id into v_s6;

  -- Not Interested students
  insert into public.students (batch_id, register_no, roll_no, name, section, gender, dob, category, aspirations, mobile_no, official_email, address)
  values (v_batch_id, 'DEMO28CS007', '28CS007', 'Vikram Demo', 'C', 'Male', '2006-02-11', 'OC', 'Higher Studies (MS in AI)', '9000000007', 'vikram.demo@example.edu', 'Coimbatore')
  on conflict (batch_id, register_no) do update set name = excluded.name returning id into v_s7;

  insert into public.students (batch_id, register_no, roll_no, name, section, gender, dob, category, aspirations, mobile_no, official_email, address)
  values (v_batch_id, 'DEMO28CS008', '28CS008', 'Ananya Demo', 'D', 'Female', '2006-08-25', 'BC', 'GATE / M.Tech', '9000000008', 'ananya.demo@example.edu', 'Erode')
  on conflict (batch_id, register_no) do update set name = excluded.name returning id into v_s8;

  -- Academics snapshot + semester 4 & 5 records
  insert into public.student_academics (student_id, tenth_percent, tenth_board, twelfth_percent, twelfth_board, cgpa, cgpa_semester, arrear_status, standing_arrears, history_of_arrear) values
    (v_s1, 94.0, 'CBSE', 92.5, 'CBSE', 8.95, 5, 'No Arrear', 0, 0),
    (v_s2, 91.5, 'State', 89.0, 'State', 8.60, 5, 'No Arrear', 0, 0),
    (v_s3, 88.0, 'State', 85.5, 'State', 8.15, 5, 'No Arrear', 0, 0),
    (v_s4, 84.5, 'CBSE', 81.0, 'CBSE', 7.45, 5, 'Standing Arrear', 1, 2),
    (v_s5, 86.0, 'State', 82.0, 'State', 7.80, 5, 'No Arrear', 0, 0),
    (v_s6, 90.0, 'CBSE', 87.5, 'CBSE', 8.35, 5, 'No Arrear', 0, 0),
    (v_s7, 92.0, 'CBSE', 90.0, 'CBSE', 8.70, 4, 'No Arrear', 0, 0),
    (v_s8, 89.5, 'State', 86.5, 'State', 8.20, 4, 'No Arrear', 0, 0)
  on conflict (student_id) do nothing;

  insert into public.academic_records (student_id, semester, cgpa, arrear_status, standing_arrears) values
    (v_s1, 4, 8.80, 'No Arrear', 0),
    (v_s1, 5, 8.95, 'No Arrear', 0),
    (v_s2, 4, 8.45, 'No Arrear', 0),
    (v_s2, 5, 8.60, 'No Arrear', 0),
    (v_s3, 5, 8.15, 'No Arrear', 0),
    (v_s4, 5, 7.45, 'Standing Arrear', 1)
  on conflict (student_id, semester) do nothing;

  -- Statuses
  insert into public.student_status (student_id, status, remarks) values
    (v_s1, 'placed', 'Multiple offers'),
    (v_s2, 'placed', 'Offer accepted'),
    (v_s3, 'interested', 'Preparing for product drives'),
    (v_s4, 'non_placed', 'Clearing 1 standing arrear'),
    (v_s5, 'non_placed', null),
    (v_s6, 'interested', 'Interested in core SDE'),
    (v_s7, 'not_interested', 'Preparing for GRE'),
    (v_s8, 'not_interested', 'Preparing for GATE')
  on conflict (student_id) do nothing;

  -- Offers (v_s1 has 3 offers, v_s2 has 1 offer)
  if not exists (select 1 from public.placement_offers where student_id = v_s1) then
    insert into public.placement_offers (student_id, company_id, batch_id, package_amount, package_unit, package_raw, role_title, is_primary)
    values (v_s1, v_comp_acme, v_batch_id, 12.0, 'LPA', '12 LPA', 'Full Time', true)
    returning id into v_o1;

    insert into public.internships (student_id, company_id, offer_id, duration, start_date, end_date, stipend)
    values (v_s1, v_comp_acme, v_o1, '6 Months', '2028-01-05', '2028-06-30', '35,000 / month');

    insert into public.placement_offers (student_id, company_id, batch_id, package_amount, package_unit, package_raw, role_title, is_primary)
    values
      (v_s1, v_comp_vertex, v_batch_id, 8.5, 'LPA', '8.5 LPA', 'Internship + PPO', false),
      (v_s1, v_comp_nova, v_batch_id, 6.0, 'LPA', '6 LPA', 'Full Time', false);
  end if;

  if not exists (select 1 from public.placement_offers where student_id = v_s2) then
    insert into public.placement_offers (student_id, company_id, batch_id, package_amount, package_unit, package_raw, role_title, is_primary)
    values (v_s2, v_comp_vertex, v_batch_id, 7.5, 'LPA', '7.5 LPA', 'Full Time', true);
  end if;
end $$;
