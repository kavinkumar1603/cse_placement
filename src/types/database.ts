export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export interface Database {
  public: {
    Tables: {
      batches: {
        Row: {
          id: string;
          batch_year: number;
          department: string;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          batch_year: number;
          department?: string;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          batch_year?: number;
          department?: string;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          id: string;
          full_name: string;
          email: string;
          role: "admin" | "coordinator";
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          full_name: string;
          email: string;
          role: "admin" | "coordinator";
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          full_name?: string;
          email?: string;
          role?: "admin" | "coordinator";
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      students: {
        Row: {
          id: string;
          batch_id: string;
          register_no: string;
          roll_no: string | null;
          name: string;
          section: "A" | "B" | "C" | "D";
          gender: string | null;
          dob: string | null;
          category: string | null;
          hosteller_dayscholar: string | null;
          mobile_no: string | null;
          alt_mobile_no: string | null;
          official_email: string | null;
          personal_email: string | null;
          address: string | null;
          aspirations: string | null;
          skills: string[];
          drive_folder_url: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          batch_id: string;
          register_no: string;
          roll_no?: string | null;
          name: string;
          section: "A" | "B" | "C" | "D";
          gender?: string | null;
          dob?: string | null;
          category?: string | null;
          hosteller_dayscholar?: string | null;
          mobile_no?: string | null;
          alt_mobile_no?: string | null;
          official_email?: string | null;
          personal_email?: string | null;
          address?: string | null;
          aspirations?: string | null;
          skills?: string[];
          drive_folder_url?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          batch_id?: string;
          register_no?: string;
          roll_no?: string | null;
          name?: string;
          section?: "A" | "B" | "C" | "D";
          gender?: string | null;
          dob?: string | null;
          category?: string | null;
          hosteller_dayscholar?: string | null;
          mobile_no?: string | null;
          alt_mobile_no?: string | null;
          official_email?: string | null;
          personal_email?: string | null;
          address?: string | null;
          aspirations?: string | null;
          skills?: string[];
          drive_folder_url?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "students_batch_id_fkey";
            columns: ["batch_id"];
            isOneToOne: false;
            referencedRelation: "batches";
            referencedColumns: ["id"];
          },
        ];
      };
      student_academics: {
        Row: {
          id: string;
          student_id: string;
          tenth_percent: number | null;
          tenth_board: string | null;
          twelfth_percent: number | null;
          twelfth_board: string | null;
          diploma_percent: number | null;
          cgpa: number | null;
          cgpa_semester: number | null;
          arrear_status: string | null;
          standing_arrears: number;
          history_of_arrear: number;
          updated_at: string;
        };
        Insert: {
          id?: string;
          student_id: string;
          tenth_percent?: number | null;
          tenth_board?: string | null;
          twelfth_percent?: number | null;
          twelfth_board?: string | null;
          diploma_percent?: number | null;
          cgpa?: number | null;
          cgpa_semester?: number | null;
          arrear_status?: string | null;
          standing_arrears?: number;
          history_of_arrear?: number;
          updated_at?: string;
        };
        Update: {
          id?: string;
          student_id?: string;
          tenth_percent?: number | null;
          tenth_board?: string | null;
          twelfth_percent?: number | null;
          twelfth_board?: string | null;
          diploma_percent?: number | null;
          cgpa?: number | null;
          cgpa_semester?: number | null;
          arrear_status?: string | null;
          standing_arrears?: number;
          history_of_arrear?: number;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "student_academics_student_id_fkey";
            columns: ["student_id"];
            isOneToOne: true;
            referencedRelation: "students";
            referencedColumns: ["id"];
          },
        ];
      };
      student_status: {
        Row: {
          id: string;
          student_id: string;
          status: "placed" | "non_placed" | "interested" | "not_interested" | "japanese_training";
          remarks: string | null;
          updated_by: string | null;
          updated_at: string;
        };
        Insert: {
          id?: string;
          student_id: string;
          status: "placed" | "non_placed" | "interested" | "not_interested" | "japanese_training";
          remarks?: string | null;
          updated_by?: string | null;
          updated_at?: string;
        };
        Update: {
          id?: string;
          student_id?: string;
          status?: "placed" | "non_placed" | "interested" | "not_interested" | "japanese_training";
          remarks?: string | null;
          updated_by?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "student_status_student_id_fkey";
            columns: ["student_id"];
            isOneToOne: true;
            referencedRelation: "students";
            referencedColumns: ["id"];
          },
        ];
      };
      academic_records: {
        Row: {
          id: string;
          student_id: string;
          semester: number;
          cgpa: number | null;
          arrear_status: string | null;
          standing_arrears: number;
          recorded_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          student_id: string;
          semester: number;
          cgpa?: number | null;
          arrear_status?: string | null;
          standing_arrears?: number;
          recorded_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          student_id?: string;
          semester?: number;
          cgpa?: number | null;
          arrear_status?: string | null;
          standing_arrears?: number;
          recorded_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      companies: {
        Row: {
          id: string;
          name: string;
          industry: string | null;
          website: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          industry?: string | null;
          website?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          industry?: string | null;
          website?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      placement_offers: {
        Row: {
          id: string;
          student_id: string;
          company_id: string;
          batch_id: string;
          package_amount: number | null;
          package_unit: string;
          package_raw: string | null;
          offer_date: string | null;
          role_title: string | null;
          is_primary: boolean;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          student_id: string;
          company_id: string;
          batch_id: string;
          package_amount?: number | null;
          package_unit?: string;
          package_raw?: string | null;
          offer_date?: string | null;
          role_title?: string | null;
          is_primary?: boolean;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          student_id?: string;
          company_id?: string;
          batch_id?: string;
          package_amount?: number | null;
          package_unit?: string;
          package_raw?: string | null;
          offer_date?: string | null;
          role_title?: string | null;
          is_primary?: boolean;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      internships: {
        Row: {
          id: string;
          student_id: string;
          company_id: string;
          offer_id: string | null;
          duration: string | null;
          start_date: string | null;
          end_date: string | null;
          stipend: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          student_id: string;
          company_id: string;
          offer_id?: string | null;
          duration?: string | null;
          start_date?: string | null;
          end_date?: string | null;
          stipend?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          student_id?: string;
          company_id?: string;
          offer_id?: string | null;
          duration?: string | null;
          start_date?: string | null;
          end_date?: string | null;
          stipend?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      status_history: {
        Row: {
          id: string;
          student_id: string;
          previous_status: string | null;
          new_status: "placed" | "non_placed" | "interested" | "not_interested" | "japanese_training";
          reason: string | null;
          changed_by: string | null;
          changed_at: string;
        };
        Insert: {
          id?: string;
          student_id: string;
          previous_status?: string | null;
          new_status: "placed" | "non_placed" | "interested" | "not_interested" | "japanese_training";
          reason?: string | null;
          changed_by?: string | null;
          changed_at?: string;
        };
        Update: {
          id?: string;
          student_id?: string;
          previous_status?: string | null;
          new_status?: "placed" | "non_placed" | "interested" | "not_interested" | "japanese_training";
          reason?: string | null;
          changed_by?: string | null;
          changed_at?: string;
        };
        Relationships: [];
      };
      import_batches: {
        Row: {
          id: string;
          batch_id: string;
          file_name: string;
          sheets_processed: string[];
          total_rows: number;
          success_rows: number;
          error_rows: number;
          status: "completed" | "partial" | "failed";
          imported_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          batch_id: string;
          file_name: string;
          sheets_processed?: string[];
          total_rows?: number;
          success_rows?: number;
          error_rows?: number;
          status?: "completed" | "partial" | "failed";
          imported_by?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          batch_id?: string;
          file_name?: string;
          sheets_processed?: string[];
          total_rows?: number;
          success_rows?: number;
          error_rows?: number;
          status?: "completed" | "partial" | "failed";
          imported_by?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      import_errors: {
        Row: {
          id: string;
          import_batch_id: string;
          sheet_name: string;
          row_number: number;
          identifier: string | null;
          error_message: string;
          raw_data: Json | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          import_batch_id: string;
          sheet_name: string;
          row_number: number;
          identifier?: string | null;
          error_message: string;
          raw_data?: Json | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          import_batch_id?: string;
          sheet_name?: string;
          row_number?: number;
          identifier?: string | null;
          error_message?: string;
          raw_data?: Json | null;
          created_at?: string;
        };
        Relationships: [];
      };
      audit_logs: {
        Row: {
          id: string;
          actor_id: string | null;
          action: string;
          entity_type: string;
          entity_id: string | null;
          details: Json | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          actor_id?: string | null;
          action: string;
          entity_type: string;
          entity_id?: string | null;
          details?: Json | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          actor_id?: string | null;
          action?: string;
          entity_type?: string;
          entity_id?: string | null;
          details?: Json | null;
          created_at?: string;
        };
        Relationships: [];
      };
      domains: {
        Row: {
          id: string;
          name: string;
          description: string | null;
          is_active: boolean;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          description?: string | null;
          is_active?: boolean;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          description?: string | null;
          is_active?: boolean;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      student_domains: {
        Row: {
          id: string;
          student_id: string;
          domain_id: string;
          assigned_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          student_id: string;
          domain_id: string;
          assigned_by?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          student_id?: string;
          domain_id?: string;
          assigned_by?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      recruitment_drives: {
        Row: {
          id: string;
          company_id: string;
          batch_id: string;
          title: string;
          job_role: string;
          package_amount: number | null;
          package_unit: string;
          package_raw: string | null;
          ctc: string | null;
          drive_date: string | null;
          status: "upcoming" | "active" | "completed" | "cancelled";
          domain_match_mode: "ANY" | "ALL";
          min_cgpa: number | null;
          max_arrears: number | null;
          allowed_sections: string[];
          description: string | null;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          company_id: string;
          batch_id: string;
          title: string;
          job_role: string;
          package_amount?: number | null;
          package_unit?: string;
          package_raw?: string | null;
          ctc?: string | null;
          drive_date?: string | null;
          status?: "upcoming" | "active" | "completed" | "cancelled";
          domain_match_mode?: "ANY" | "ALL";
          min_cgpa?: number | null;
          max_arrears?: number | null;
          allowed_sections?: string[];
          description?: string | null;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          company_id?: string;
          batch_id?: string;
          title?: string;
          job_role?: string;
          package_amount?: number | null;
          package_unit?: string;
          package_raw?: string | null;
          ctc?: string | null;
          drive_date?: string | null;
          status?: "upcoming" | "active" | "completed" | "cancelled";
          domain_match_mode?: "ANY" | "ALL";
          min_cgpa?: number | null;
          max_arrears?: number | null;
          allowed_sections?: string[];
          description?: string | null;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      drive_required_domains: {
        Row: {
          id: string;
          drive_id: string;
          domain_id: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          drive_id: string;
          domain_id: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          drive_id?: string;
          domain_id?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      recruitment_rounds: {
        Row: {
          id: string;
          drive_id: string;
          name: string;
          round_order: number;
          description: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          drive_id: string;
          name: string;
          round_order: number;
          description?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          drive_id?: string;
          name?: string;
          round_order?: number;
          description?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      drive_applications: {
        Row: {
          id: string;
          drive_id: string;
          student_id: string;
          current_round_id: string | null;
          current_result:
            | "PENDING"
            | "SHORTLISTED"
            | "CLEARED"
            | "ELIMINATED"
            | "ON_HOLD"
            | "WITHDRAWN"
            | "FINALLY_SELECTED";
          eliminated_round_id: string | null;
          eliminated_at: string | null;
          selected_at: string | null;
          remarks: string | null;
          added_by: string | null;
          updated_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          drive_id: string;
          student_id: string;
          current_round_id?: string | null;
          current_result?:
            | "PENDING"
            | "SHORTLISTED"
            | "CLEARED"
            | "ELIMINATED"
            | "ON_HOLD"
            | "WITHDRAWN"
            | "FINALLY_SELECTED";
          eliminated_round_id?: string | null;
          eliminated_at?: string | null;
          selected_at?: string | null;
          remarks?: string | null;
          added_by?: string | null;
          updated_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          drive_id?: string;
          student_id?: string;
          current_round_id?: string | null;
          current_result?:
            | "PENDING"
            | "SHORTLISTED"
            | "CLEARED"
            | "ELIMINATED"
            | "ON_HOLD"
            | "WITHDRAWN"
            | "FINALLY_SELECTED";
          eliminated_round_id?: string | null;
          eliminated_at?: string | null;
          selected_at?: string | null;
          remarks?: string | null;
          added_by?: string | null;
          updated_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      round_results_history: {
        Row: {
          id: string;
          application_id: string;
          round_id: string;
          result:
            | "PENDING"
            | "SHORTLISTED"
            | "CLEARED"
            | "ELIMINATED"
            | "ON_HOLD"
            | "WITHDRAWN"
            | "FINALLY_SELECTED";
          remarks: string | null;
          recorded_by: string | null;
          recorded_at: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          application_id: string;
          round_id: string;
          result:
            | "PENDING"
            | "SHORTLISTED"
            | "CLEARED"
            | "ELIMINATED"
            | "ON_HOLD"
            | "WITHDRAWN"
            | "FINALLY_SELECTED";
          remarks?: string | null;
          recorded_by?: string | null;
          recorded_at?: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          application_id?: string;
          round_id?: string;
          result?:
            | "PENDING"
            | "SHORTLISTED"
            | "CLEARED"
            | "ELIMINATED"
            | "ON_HOLD"
            | "WITHDRAWN"
            | "FINALLY_SELECTED";
          remarks?: string | null;
          recorded_by?: string | null;
          recorded_at?: string;
          created_at?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      placement_section_summary: {
        Row: {
          batch_id: string | null;
          section: "A" | "B" | "C" | "D" | null;
          placed_count: number | null;
          non_placed_count: number | null;
          interested_count: number | null;
          not_interested_count: number | null;
          total_strength: number | null;
          japanese_training_count: number | null;
        };
        Relationships: [];
      };
      company_offer_summary: {
        Row: {
          batch_id: string | null;
          company_id: string | null;
          company_name: string | null;
          total_offers: number | null;
          distinct_students: number | null;
        };
        Relationships: [];
      };
      placement_overview: {
        Row: {
          batch_id: string | null;
          batch_year: number | null;
          total_students: number | null;
          placed_count: number | null;
          non_placed_count: number | null;
          interested_count: number | null;
          not_interested_count: number | null;
          total_offers: number | null;
          total_companies: number | null;
          japanese_training_count: number | null;
        };
        Relationships: [];
      };
      placement_percentage: {
        Row: {
          batch_id: string | null;
          batch_year: number | null;
          placed_count: number | null;
          total_strength: number | null;
          placement_percentage: number | null;
        };
        Relationships: [];
      };
    };
    Functions: {
      is_active_staff: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
      is_admin_staff: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
      import_company_round_sheet: {
        Args: {
          p_batch_id: string;
          p_drives: Json;
        };
        Returns: Json;
      };
      import_student_rows: {
        Args: {
          p_batch_id: string;
          p_rows: Json;
          p_actor_id: string;
        };
        Returns: Json;
      };
      import_placed_rows: {
        Args: {
          p_batch_id: string;
          p_rows: Json;
          p_actor_id: string;
        };
        Returns: Json;
      };
      import_cgpa_rows: {
        Args: {
          p_batch_id: string;
          p_semester: number;
          p_rows: Json;
          p_actor_id: string;
        };
        Returns: Json;
      };
      create_student_with_details: {
        Args: {
          p_batch_id: string;
          p_student: Json;
          p_academics: Json;
          p_status: string;
          p_remarks: string;
          p_actor_id: string;
        };
        Returns: string;
      };
      update_drive_round_results: {
        Args: {
          p_drive_id: string;
          p_application_ids: string[];
          p_round_id: string;
          p_result: string;
          p_remarks?: string | null;
          p_advance_to_next?: boolean;
          p_actor_id?: string | null;
        };
        Returns: Json;
      };
      delete_recruitment_round: {
        Args: {
          p_round_id: string;
        };
        Returns: undefined;
      };
      reorder_recruitment_rounds: {
        Args: {
          p_drive_id: string;
          p_round_ids: string[];
        };
        Returns: undefined;
      };
      get_dashboard_summary: {
        Args: {
          p_batch_id: string;
        };
        Returns: Json;
      };
      list_domain_counts: {
        Args: {
          p_batch_id?: string | null;
        };
        Returns: Json;
      };
      list_recruitment_drive_summaries: {
        Args: {
          p_batch_id: string;
        };
        Returns: Json;
      };
      get_recruitment_dashboard_overview: {
        Args: {
          p_batch_id: string;
        };
        Returns: Json;
      };
      get_company_statistics: {
        Args: {
          p_batch_id: string;
        };
        Returns: Json;
      };
      upsert_semester_record: {
        Args: {
          p_student_id: string;
          p_semester: number;
          p_cgpa: number | null;
          p_arrear_status: string;
          p_standing_arrears: number;
          p_actor_id: string;
        };
        Returns: undefined;
      };
      set_active_batch: {
        Args: {
          p_batch_id: string;
          p_actor_id: string;
        };
        Returns: undefined;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
