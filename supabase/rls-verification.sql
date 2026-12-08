-- ============================================================================
-- RLS Verification Script (Run inside a transaction that rolls back)
-- Replace <ADMIN_UUID>, <COORDINATOR_UUID>, <INACTIVE_UUID> with real auth UUIDs
-- ============================================================================

begin;

-- 1. Anonymous user check (should return 0 rows and fail writes)
reset role;
set local role anon;
select count(*) as anon_students_visible from public.students; -- Expected: 0
select count(*) as anon_audit_logs_visible from public.audit_logs; -- Expected: 0

-- 2. Inactive staff check (should behave like unauthenticated: 0 rows)
set local role authenticated;
select set_config('request.jwt.claim.sub', '<INACTIVE_UUID>', true);
select public.is_active_staff() as inactive_is_active_staff; -- Expected: false
select count(*) as inactive_students_visible from public.students; -- Expected: 0

-- 3. Coordinator check (can read/insert/update students & offers, CANNOT delete students or read audit_logs/manage profiles)
select set_config('request.jwt.claim.sub', '<COORDINATOR_UUID>', true);
select public.is_active_staff() as coord_is_active_staff; -- Expected: true
select public.is_admin_staff() as coord_is_admin_staff; -- Expected: false
select count(*) as coord_students_visible from public.students; -- Expected: > 0 (if seeded)
select count(*) as coord_audit_logs_visible from public.audit_logs; -- Expected: 0

-- Coordinator delete should affect 0 rows under RLS
delete from public.students where register_no = 'DEMO28CS001';

-- 4. Admin check (full access including audit_logs, profiles, batches, delete)
select set_config('request.jwt.claim.sub', '<ADMIN_UUID>', true);
select public.is_admin_staff() as admin_is_admin_staff; -- Expected: true
select count(*) as admin_audit_logs_visible from public.audit_logs; -- Expected: >= 0
select count(*) as admin_profiles_visible from public.profiles; -- Expected: >= 1

rollback;
