-- Database functional tests. Run via supabase/tests/run-db-tests.sh (Docker).
-- Each check raises on failure, so the run stops at the first broken behaviour.
\set ON_ERROR_STOP 1
-- ---------- fixtures (as superuser) ----------
insert into auth.users (id, email) values
 ('00000000-0000-0000-0000-00000000000a','admin@t.edu'),
 ('00000000-0000-0000-0000-00000000000c','coord@t.edu'),
 ('00000000-0000-0000-0000-00000000000d','inactive@t.edu'),
 ('00000000-0000-0000-0000-00000000000e','outsider@t.edu');
insert into public.profiles (id, full_name, email, role, is_active) values
 ('00000000-0000-0000-0000-00000000000a','Admin','admin@t.edu','admin',true),
 ('00000000-0000-0000-0000-00000000000c','Coord','coord@t.edu','coordinator',true),
 ('00000000-0000-0000-0000-00000000000d','Inactive','inactive@t.edu','coordinator',false);
update public.batches set is_active=false;
insert into public.batches (id, batch_year, department, is_active) values
 ('10000000-0000-0000-0000-000000000001', 2030, 'CSE', true),
 ('10000000-0000-0000-0000-000000000002', 2031, 'CSE', false);

create or replace function pg_temp.act_as(p uuid) returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub', coalesce(p::text,''), false); end $$;
create or replace function pg_temp.check(ok boolean, label text) returns void language plpgsql as $$
begin if not coalesce(ok,false) then raise exception 'FAIL: %', label; end if; raise notice 'PASS: %', label; end $$;

-- ================= Coordinator flows =================
set role authenticated;
select pg_temp.act_as('00000000-0000-0000-0000-00000000000c');

select public.import_student_rows('10000000-0000-0000-0000-000000000001', '[
 {"rowNumber":6,"register_no":"REG001","roll_no":"R001","name":"Asha","section":"A","gender":null,"dob":"2004-05-01","category":null,"hosteller_dayscholar":null,"mobile_no":"9876543210","alt_mobile_no":null,"official_email":"asha@t.edu","personal_email":null,"address":null,"aspirations":null,"tenth_percent":91,"tenth_board":null,"twelfth_percent":88,"twelfth_board":null,"diploma_percent":null,"cgpa":8.2,"cgpa_semester":5,"history_of_arrear":0,"status":"non_placed"},
 {"rowNumber":7,"register_no":"REG002","roll_no":"R002","name":"Bala","section":"B","gender":null,"dob":null,"category":null,"hosteller_dayscholar":null,"mobile_no":null,"alt_mobile_no":null,"official_email":null,"personal_email":null,"address":null,"aspirations":null,"tenth_percent":null,"tenth_board":null,"twelfth_percent":null,"twelfth_board":null,"diploma_percent":null,"cgpa":7.1,"cgpa_semester":5,"history_of_arrear":1,"status":"interested"},
 {"rowNumber":8,"register_no":"REG003","roll_no":"R003","name":"Chitra","section":"C","gender":null,"dob":null,"category":null,"hosteller_dayscholar":null,"mobile_no":null,"alt_mobile_no":null,"official_email":null,"personal_email":null,"address":null,"aspirations":null,"tenth_percent":null,"tenth_board":null,"twelfth_percent":null,"twelfth_board":null,"diploma_percent":null,"cgpa":9.0,"cgpa_semester":5,"history_of_arrear":0,"status":"non_placed"}
]'::jsonb, '00000000-0000-0000-0000-00000000000c');
select pg_temp.check((select count(*) from public.students) = 3, 'coordinator imports 3 students');

select public.import_placed_rows('10000000-0000-0000-0000-000000000001', '[
 {"rowNumber":6,"register_no":"REG004","roll_no":"R004","name":"Deepa","category":null,"section":"A","mobile_no":null,"company_name":"Acme","internship_duration":"6 months","start_date":"2026-01-05","end_date":"2026-06-30","package_amount":6.5,"package_unit":"LPA","package_raw":"6.5 LPA"}
]'::jsonb, '00000000-0000-0000-0000-00000000000c');
select pg_temp.check((select count(*) from public.placement_offers) = 1, 'placed import creates offer');
select pg_temp.check((select status from public.student_status ss join public.students s on s.id=ss.student_id where s.register_no='REG004')='placed', 'placed import marks student placed');
-- idempotency
select public.import_placed_rows('10000000-0000-0000-0000-000000000001', '[
 {"rowNumber":6,"register_no":"REG004","roll_no":"R004","name":"Deepa","category":null,"section":"A","mobile_no":null,"company_name":"Acme","internship_duration":"6 months","start_date":"2026-01-05","end_date":"2026-06-30","package_amount":6.5,"package_unit":"LPA","package_raw":"6.5 LPA"}
]'::jsonb, '00000000-0000-0000-0000-00000000000c');
select pg_temp.check((select count(*) from public.placement_offers) = 1, 'placed import is idempotent');

select public.import_cgpa_rows('10000000-0000-0000-0000-000000000001', 6::smallint, '[
 {"rowNumber":2,"roll_no":"r001","name":"Asha","gender":"F","tenth_percent":null,"twelfth_percent":null,"diploma_percent":null,"cgpa":8.5,"arrear_status":"No Arrear","standing_arrears":0}
]'::jsonb, '00000000-0000-0000-0000-00000000000c');
select pg_temp.check((select sa.cgpa from public.student_academics sa join public.students s on s.id=sa.student_id where s.register_no='REG001') = 8.5, 'CGPA import matches roll no case-insensitively');

select public.upsert_semester_record((select id from public.students where register_no='REG002'), 6::smallint, 7.4, 'With Arrear', 1, '00000000-0000-0000-0000-00000000000c');
select pg_temp.check((select cgpa from public.student_academics sa join public.students s on s.id=sa.student_id where s.register_no='REG002') = 7.4, 'semester upsert updates snapshot');

-- recruitment
insert into public.companies (id, name) values ('20000000-0000-0000-0000-000000000001','Zeta Systems');
insert into public.recruitment_drives (id, company_id, batch_id, title, job_role, package_amount, package_unit, created_by)
 values ('30000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','Zeta 2026','SDE',12,'LPA','00000000-0000-0000-0000-00000000000c');
insert into public.recruitment_rounds (id, drive_id, name, round_order) values
 ('40000000-0000-0000-0000-000000000001','30000000-0000-0000-0000-000000000001','OA',1),
 ('40000000-0000-0000-0000-000000000002','30000000-0000-0000-0000-000000000001','Tech',2),
 ('40000000-0000-0000-0000-000000000003','30000000-0000-0000-0000-000000000001','HR',3);
insert into public.drive_applications (id, drive_id, student_id, current_round_id, current_result, added_by, updated_by)
 select ('50000000-0000-0000-0000-00000000000' || row_number() over (order by register_no))::uuid,
        '30000000-0000-0000-0000-000000000001', id, '40000000-0000-0000-0000-000000000001', 'PENDING',
        '00000000-0000-0000-0000-00000000000c','00000000-0000-0000-0000-00000000000c'
 from public.students where register_no in ('REG001','REG002','REG003');

select public.update_drive_round_results('30000000-0000-0000-0000-000000000001',
  array['50000000-0000-0000-0000-000000000001','50000000-0000-0000-0000-000000000003']::uuid[],
  '40000000-0000-0000-0000-000000000001','CLEARED','good',true,'00000000-0000-0000-0000-00000000000c');
select pg_temp.check((select current_round_id from public.drive_applications where id='50000000-0000-0000-0000-000000000001')='40000000-0000-0000-0000-000000000002', 'CLEARED + advance moves to next round');

select public.update_drive_round_results('30000000-0000-0000-0000-000000000001',
  array['50000000-0000-0000-0000-000000000002']::uuid[],
  '40000000-0000-0000-0000-000000000001','ELIMINATED',null,false,null);
select pg_temp.check((select eliminated_round_id from public.drive_applications where id='50000000-0000-0000-0000-000000000002')='40000000-0000-0000-0000-000000000001', 'ELIMINATED records eliminated round');

-- delete round with dependents must fail
do $$ begin
  perform public.delete_recruitment_round('40000000-0000-0000-0000-000000000001');
  raise exception 'FAIL: deleting a round with results should be blocked';
exception when raise_exception then
  if sqlerrm like 'FAIL:%' then raise; end if;
  raise notice 'PASS: round with results cannot be deleted (%)', sqlerrm;
end $$;

select public.update_drive_round_results('30000000-0000-0000-0000-000000000001',
  array['50000000-0000-0000-0000-000000000001']::uuid[],
  '40000000-0000-0000-0000-000000000002','FINALLY_SELECTED',null,false,'00000000-0000-0000-0000-00000000000a');
select pg_temp.check((select status from public.student_status ss join public.students s on s.id=ss.student_id where s.register_no='REG001')='placed', 'final selection marks student placed');
select pg_temp.check((select count(*) from public.placement_offers po join public.students s on s.id=po.student_id where s.register_no='REG001' and po.is_primary)=1, 'final selection creates one primary offer');
select pg_temp.check((select count(*) from public.status_history sh join public.students s on s.id=sh.student_id where s.register_no='REG001' and sh.new_status='placed')=1, 'final selection writes exactly ONE status_history row (dup fix)');
select pg_temp.check((select changed_by from public.status_history sh join public.students s on s.id=sh.student_id where s.register_no='REG001' and sh.new_status='placed')='00000000-0000-0000-0000-00000000000c', 'status_history actor = real caller, not spoofed p_actor_id');
select pg_temp.check((select updated_by from public.drive_applications where id='50000000-0000-0000-0000-000000000001')='00000000-0000-0000-0000-00000000000c', 'RPC uses auth.uid() as actor, ignoring spoofed p_actor_id');

-- audit spoofing
insert into public.audit_logs (actor_id, action, entity_type) values ('00000000-0000-0000-0000-00000000000a','spoof.test','test');
reset role;
select pg_temp.check((select actor_id from public.audit_logs where action='spoof.test')='00000000-0000-0000-0000-00000000000c', 'audit actor cannot be spoofed');
set role authenticated;
do $$ begin
  update public.audit_logs set action='tampered' where action='spoof.test';
  raise exception 'FAIL: audit log update should be denied';
exception when insufficient_privilege then raise notice 'PASS: audit logs are append-only';
end $$;
do $$ begin
  delete from public.status_history;
  raise exception 'FAIL: status_history delete should be denied';
exception when insufficient_privilege then raise notice 'PASS: status_history is append-only';
end $$;

-- reorder validation
do $$ begin
  perform public.reorder_recruitment_rounds('30000000-0000-0000-0000-000000000001', array['40000000-0000-0000-0000-000000000002']::uuid[]);
  raise exception 'FAIL: partial reorder should be rejected';
exception when raise_exception then
  if sqlerrm like 'FAIL:%' then raise; end if;
  raise notice 'PASS: partial round reorder rejected';
end $$;
select public.reorder_recruitment_rounds('30000000-0000-0000-0000-000000000001',
  array['40000000-0000-0000-0000-000000000003','40000000-0000-0000-0000-000000000001','40000000-0000-0000-0000-000000000002']::uuid[]);
select pg_temp.check((select string_agg(name, ',' order by round_order) from public.recruitment_rounds where drive_id='30000000-0000-0000-0000-000000000001')='HR,OA,Tech', 'full round reorder works');

-- stipend excluded from package stats
insert into public.placement_offers (student_id, company_id, batch_id, package_amount, package_unit, is_primary)
 select id, '20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 25000, 'Stipend/mo', false from public.students where register_no='REG003';
select pg_temp.check(((public.get_company_statistics('10000000-0000-0000-0000-000000000001'))->'overview'->>'highestPackageLpa')::numeric = 12, 'stipend excluded: highest package = 12 LPA');
select pg_temp.check(((public.get_company_statistics('10000000-0000-0000-0000-000000000001'))->'overview'->>'lowestPackageLpa')::numeric = 6.5, 'lowestPackageLpa returned by RPC');

-- aggregation RPCs run
select pg_temp.check(public.get_dashboard_summary('10000000-0000-0000-0000-000000000001') is not null, 'get_dashboard_summary runs');
select pg_temp.check((select count(*) from public.list_recruitment_drive_summaries('10000000-0000-0000-0000-000000000001') x) >= 0, 'list_recruitment_drive_summaries runs');
select pg_temp.check(public.get_recruitment_dashboard_overview('10000000-0000-0000-0000-000000000001') is not null, 'get_recruitment_dashboard_overview runs');
select pg_temp.check((select count(*) from public.list_domain_counts('10000000-0000-0000-0000-000000000001') x) >= 0, 'list_domain_counts runs');
select pg_temp.check((select count(*) from public.placement_section_summary) >= 0, 'placement_section_summary view runs');

-- coordinator restrictions
delete from public.students where register_no='REG003';
select pg_temp.check((select count(*) from public.students where register_no='REG003')=1, 'coordinator cannot delete students');
select pg_temp.check((select count(*) from public.audit_logs)=0, 'coordinator cannot read audit logs');
do $$ begin
  perform public.set_active_batch('10000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-00000000000c');
  raise exception 'FAIL: coordinator switched batch';
exception when raise_exception then
  if sqlerrm like 'FAIL:%' then raise; end if;
  raise notice 'PASS: coordinator cannot switch active batch';
end $$;
update public.profiles set role='admin' where id='00000000-0000-0000-0000-00000000000c';
select pg_temp.check((select role from public.profiles where id='00000000-0000-0000-0000-00000000000c')='coordinator', 'coordinator cannot promote self to admin');

-- ================= Inactive staff & outsiders =================
select pg_temp.act_as('00000000-0000-0000-0000-00000000000d');
select pg_temp.check((select count(*) from public.students)=0, 'deactivated staff sees no students');
select pg_temp.act_as('00000000-0000-0000-0000-00000000000e');
select pg_temp.check((select count(*) from public.students)=0, 'signed-in non-staff sees no students');
do $$ begin
  perform public.import_student_rows('10000000-0000-0000-0000-000000000001','[]'::jsonb,null);
  raise exception 'FAIL: outsider ran import RPC';
exception when raise_exception then
  if sqlerrm like 'FAIL:%' then raise; end if;
  raise notice 'PASS: non-staff cannot call import RPCs';
end $$;
do $$ begin
  insert into public.students (batch_id, register_no, name, section) values ('10000000-0000-0000-0000-000000000001','HACK1','x','A');
  raise exception 'FAIL: outsider inserted student';
exception when insufficient_privilege then raise notice 'PASS: non-staff cannot insert students';
end $$;
reset role;
set role anon;
select pg_temp.act_as(null);
select pg_temp.check((select count(*) from public.students)=0, 'anonymous sees no students');

-- ================= Workbook support (migration 010) =================
reset role; set role authenticated;
select pg_temp.act_as('00000000-0000-0000-0000-00000000000c');

select public.import_student_rows('10000000-0000-0000-0000-000000000001', '[
 {"rowNumber":2,"register_no":"REG005","roll_no":"R005","name":"Eshwar","section":"A","gender":null,"dob":null,"category":"B","hosteller_dayscholar":null,"mobile_no":null,"alt_mobile_no":null,"official_email":null,"personal_email":null,"address":null,"aspirations":null,"tenth_percent":null,"tenth_board":null,"twelfth_percent":null,"twelfth_board":null,"diploma_percent":null,"cgpa":7.07,"cgpa_semester":6,"history_of_arrear":0,"status":"japanese_training"}
]'::jsonb, '00000000-0000-0000-0000-00000000000c');
select pg_temp.check((select ss.status from public.student_status ss join public.students s on s.id=ss.student_id where s.register_no='REG005')='japanese_training', 'Japanese training status can be imported');

select pg_temp.check(
  (public.get_dashboard_summary('10000000-0000-0000-0000-000000000001')->'overview'->>'japaneseTrainingCount')::int = 1,
  'dashboard counts Japanese training');
select pg_temp.check(
  (select sum((x->>'totalStrength')::int) from jsonb_array_elements(public.get_dashboard_summary('10000000-0000-0000-0000-000000000001')->'sections') x)
   = (public.get_dashboard_summary('10000000-0000-0000-0000-000000000001')->'overview'->>'totalStudents')::int,
  'section strengths add up to total students');
select pg_temp.check(
  exists (select 1 from jsonb_array_elements(public.get_dashboard_summary('10000000-0000-0000-0000-000000000001')->'categories') x
          where x->>'category'='B' and (x->>'japaneseTraining')::int = 1),
  'category breakdown includes category B');
select pg_temp.check(
  (select placement_percentage from public.placement_percentage where batch_id='10000000-0000-0000-0000-000000000001')
   = (select round(placed_count::numeric / (total_students - not_interested_count) * 100, 2)
      from public.placement_overview where batch_id='10000000-0000-0000-0000-000000000001'),
  'placement % = placed / (strength - not interested)');

select public.import_placed_rows('10000000-0000-0000-0000-000000000001', '[
 {"rowNumber":7,"register_no":"REG006","roll_no":"R006","name":"Farah","category":"A","section":"B","mobile_no":null,"company_name":"ACME","internship_duration":null,"start_date":null,"end_date":null,"package_amount":60,"package_unit":"LPA","package_raw":"1.25L per Month / 60 CTC"}
]'::jsonb, '00000000-0000-0000-0000-00000000000c');
select pg_temp.check((select count(*) from public.companies where lower(name)='acme')=1, 'PLACED import matches company names case-insensitively');

select public.import_company_round_sheet('10000000-0000-0000-0000-000000000001', '[
 {"title":"Microsoft","results":[
   {"roll_no":"R001","outcome":"ELIMINATED","round":2},
   {"roll_no":"r002","outcome":"FINALLY_SELECTED","round":0},
   {"roll_no":"R003","outcome":"ABSENT","round":0},
   {"roll_no":"R005","outcome":"ATTENDED","round":0},
   {"roll_no":"NOPE99","outcome":"ATTENDED","round":0}]},
 {"title":"Danfoss","results":[]},
 {"title":"Danfoss (2)","results":[{"roll_no":"R001","outcome":"NOT_ATTENDED","round":0}]}
]'::jsonb);
select pg_temp.check((select count(*) from public.recruitment_drives where batch_id='10000000-0000-0000-0000-000000000001' and title in ('Microsoft','Danfoss','Danfoss (2)') and status='completed')=3, 'round sheet import creates one completed drive per column');
select pg_temp.check((select count(*) from public.recruitment_rounds r join public.recruitment_drives d on d.id=r.drive_id where d.title='Microsoft')=2, 'round sheet import creates rounds up to the highest elimination');
select pg_temp.check((select count(*) from public.drive_applications a join public.recruitment_drives d on d.id=a.drive_id where d.title='Microsoft')=4, 'round sheet import skips unknown roll numbers');
select pg_temp.check((select r.round_order from public.drive_applications a join public.recruitment_drives d on d.id=a.drive_id join public.recruitment_rounds r on r.id=a.eliminated_round_id join public.students s on s.id=a.student_id where d.title='Microsoft' and s.roll_no='R001')=2, 'Eliminated R2 recorded at round 2');
select pg_temp.check((select a.current_result from public.drive_applications a join public.recruitment_drives d on d.id=a.drive_id join public.students s on s.id=a.student_id where d.title='Microsoft' and s.roll_no='R002')='FINALLY_SELECTED', 'Placed cell recorded as finally selected');
select pg_temp.check((select a.current_result||'/'||a.remarks from public.drive_applications a join public.recruitment_drives d on d.id=a.drive_id join public.students s on s.id=a.student_id where d.title='Microsoft' and s.roll_no='R003')='WITHDRAWN/Absent', 'Absent cell recorded as withdrawn (Absent)');
select pg_temp.check((select a.current_result from public.drive_applications a join public.recruitment_drives d on d.id=a.drive_id join public.students s on s.id=a.student_id where d.title='Microsoft' and s.roll_no='R005')='PENDING', 'Attended cell recorded as in progress');
select pg_temp.check((select count(*) from public.round_results_history h join public.drive_applications a on a.id=h.application_id join public.recruitment_drives d on d.id=a.drive_id where d.title='Microsoft')=4, 'round sheet import writes one history row per result');

select pg_temp.check(
  (public.import_company_round_sheet('10000000-0000-0000-0000-000000000001', '[{"title":"microsoft ","results":[
     {"roll_no":"R001","outcome":"ELIMINATED","round":2},{"roll_no":"R002","outcome":"FINALLY_SELECTED","round":0},
     {"roll_no":"R003","outcome":"ABSENT","round":0},{"roll_no":"R005","outcome":"ATTENDED","round":0}]}]'::jsonb)->>'drivesCreated')::int = 0,
  're-importing the round sheet reuses the drive');
select pg_temp.check((select count(*) from public.round_results_history h join public.drive_applications a on a.id=h.application_id join public.recruitment_drives d on d.id=a.drive_id where d.title='Microsoft')=4, 're-import with no changes adds no history');
select public.import_company_round_sheet('10000000-0000-0000-0000-000000000001', '[{"title":"Microsoft","results":[{"roll_no":"R005","outcome":"ELIMINATED","round":1}]}]'::jsonb);
select pg_temp.check((select a.current_result from public.drive_applications a join public.recruitment_drives d on d.id=a.drive_id join public.students s on s.id=a.student_id where d.title='Microsoft' and s.roll_no='R005')='ELIMINATED', 'round sheet re-import updates a changed result');
select pg_temp.check((select count(*) from public.drive_applications a join public.recruitment_drives d on d.id=a.drive_id where d.title='Microsoft')=4, 'round sheet re-import never deletes other applications');

-- Migration 011: monthly stipends never count as packages
do $$
declare v_student uuid; v_company uuid; v_stats jsonb;
begin
  select s.id into v_student from public.students s where s.batch_id='10000000-0000-0000-0000-000000000001' limit 1;
  insert into public.companies (name) values ('Stipend Co') returning id into v_company;
  insert into public.placement_offers (student_id, company_id, batch_id, package_amount, package_unit, package_raw)
  values (v_student, v_company, '10000000-0000-0000-0000-000000000001', 110000, 'Stipend/mo', '1,10,000 per month'),
         (v_student, v_company, '10000000-0000-0000-0000-000000000001', 45000, 'INR', '45k');
  v_stats := public.get_company_statistics('10000000-0000-0000-0000-000000000001');
  if (v_stats->'overview'->>'highestPackageLpa')::numeric >= 1000 then
    raise exception 'FAIL: stipend counted as a package (%)', v_stats->'overview';
  end if;
  if (v_stats->'overview'->>'lowestPackageLpa')::numeric < 1 then
    raise exception 'FAIL: 45k counted as a 0.45 LPA package (%)', v_stats->'overview';
  end if;
  if (v_stats->'overview'->>'packageRuleVersion')::int <> 2 then
    raise exception 'FAIL: packageRuleVersion missing';
  end if;
  raise notice 'PASS: stipends and amounts below one lakh are excluded from package statistics';
  delete from public.placement_offers where company_id = v_company;
  delete from public.companies where id = v_company;
end $$;

select pg_temp.act_as('00000000-0000-0000-0000-00000000000e');
do $$ begin
  perform public.import_company_round_sheet('10000000-0000-0000-0000-000000000001','[]'::jsonb);
  raise exception 'FAIL: outsider ran round sheet import';
exception when raise_exception then
  if sqlerrm like 'FAIL:%' then raise; end if;
  raise notice 'PASS: non-staff cannot import the round sheet';
end $$;
reset role;

-- ================= Admin flows =================
reset role; set role authenticated;
select pg_temp.act_as('00000000-0000-0000-0000-00000000000a');
select pg_temp.check((select count(*) from public.audit_logs) > 0, 'admin reads audit logs');
select public.set_active_batch('10000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-00000000000a');
select pg_temp.check((select count(*) from public.batches where is_active)=1 and (select batch_year from public.batches where is_active)=2031, 'admin switches active batch atomically');
delete from public.students where register_no='REG003';
select pg_temp.check((select count(*) from public.students where register_no='REG003')=0, 'admin can delete student (cascades history)');
reset role;
\echo ALL DATABASE TESTS PASSED
