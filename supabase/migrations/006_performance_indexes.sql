-- 006_performance_indexes.sql
-- Targeted composite indexes for frequently queried placement portal paths.

CREATE INDEX IF NOT EXISTS idx_students_batch_section_reg
  ON public.students (batch_id, section, register_no);

CREATE INDEX IF NOT EXISTS idx_student_status_status_student
  ON public.student_status (status, student_id);

CREATE INDEX IF NOT EXISTS idx_student_academics_student_id
  ON public.student_academics (student_id);

CREATE INDEX IF NOT EXISTS idx_placement_offers_batch_student
  ON public.placement_offers (batch_id, student_id, is_primary DESC, created_at ASC);

CREATE INDEX IF NOT EXISTS idx_internships_offer_id
  ON public.internships (offer_id);

CREATE INDEX IF NOT EXISTS idx_recruitment_drives_batch_created
  ON public.recruitment_drives (batch_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_drive_applications_drive_result
  ON public.drive_applications (drive_id, current_result);

CREATE INDEX IF NOT EXISTS idx_drive_applications_student_id
  ON public.drive_applications (student_id);

CREATE INDEX IF NOT EXISTS idx_round_results_history_app_recorded
  ON public.round_results_history (application_id, recorded_at DESC);

CREATE INDEX IF NOT EXISTS idx_student_domains_domain_student
  ON public.student_domains (domain_id, student_id);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at_desc
  ON public.audit_logs (created_at DESC);
