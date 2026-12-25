-- ============================================================================
-- Migration 013: Add Google Drive document folder URL to students
-- Enables zero-cost in-portal document viewing for placed students' offer
-- letters and verification certificates via embedded Drive folder views.
-- ============================================================================

alter table public.students
  add column if not exists drive_folder_url text;

comment on column public.students.drive_folder_url is
  'Public view-only Google Drive folder URL submitted by the student for offer letters and verification documents.';
