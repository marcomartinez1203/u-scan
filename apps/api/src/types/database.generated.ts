// Generado desde el catálogo PostgreSQL por scripts/generate-db-types.mjs.
export type Database = {
  uscan: {
    Tables: {
      academic_periods: {
        Row: { id: string; code: string; starts_on: string; ends_on: string };
        Insert: { id?: string; code: string; starts_on: string; ends_on: string };
        Update: { id?: string; code?: string; starts_on?: string; ends_on?: string };
        Relationships: [];
      };
      activities: {
        Row: {
          id: string;
          station_id: string;
          code: string;
          version: number;
          spec_ref: string;
          stimulus_count: number | null;
        };
        Insert: {
          id?: string;
          station_id: string;
          code: string;
          version: number;
          spec_ref: string;
          stimulus_count?: number | null;
        };
        Update: {
          id?: string;
          station_id?: string;
          code?: string;
          version?: number;
          spec_ref?: string;
          stimulus_count?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: 'activities_station_id_fkey';
            columns: ['station_id'];
            isOneToOne: false;
            referencedRelation: 'stations';
            referencedColumns: ['id'];
          },
        ];
      };
      activity_runs: {
        Row: {
          id: string;
          run_id: string;
          activity_id: string;
          state: string;
          created_at: string;
          started_at: string | null;
          ended_at: string | null;
        };
        Insert: {
          id?: string;
          run_id: string;
          activity_id: string;
          state?: string;
          created_at?: string;
          started_at?: string | null;
          ended_at?: string | null;
        };
        Update: {
          id?: string;
          run_id?: string;
          activity_id?: string;
          state?: string;
          created_at?: string;
          started_at?: string | null;
          ended_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'activity_runs_activity_id_fkey';
            columns: ['activity_id'];
            isOneToOne: false;
            referencedRelation: 'activities';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'activity_runs_run_id_fkey';
            columns: ['run_id'];
            isOneToOne: false;
            referencedRelation: 'station_runs';
            referencedColumns: ['id'];
          },
        ];
      };
      consent_versions: {
        Row: { id: string; purpose: string; version: number; body: string; effective_at: string };
        Insert: {
          id?: string;
          purpose: string;
          version: number;
          body: string;
          effective_at: string;
        };
        Update: {
          id?: string;
          purpose?: string;
          version?: number;
          body?: string;
          effective_at?: string;
        };
        Relationships: [];
      };
      consents: {
        Row: {
          id: string;
          student_id: string;
          version_id: string;
          decision: string;
          decided_at: string;
          withdrawn_at: string | null;
        };
        Insert: {
          id?: string;
          student_id: string;
          version_id: string;
          decision: string;
          decided_at?: string;
          withdrawn_at?: string | null;
        };
        Update: {
          id?: string;
          student_id?: string;
          version_id?: string;
          decision?: string;
          decided_at?: string;
          withdrawn_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'consents_student_id_fkey';
            columns: ['student_id'];
            isOneToOne: false;
            referencedRelation: 'students';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'consents_version_id_fkey';
            columns: ['version_id'];
            isOneToOne: false;
            referencedRelation: 'consent_versions';
            referencedColumns: ['id'];
          },
        ];
      };
      findings: {
        Row: {
          id: string;
          run_id: string;
          indicator_id: string;
          outcome_code: string;
          generated_at: string;
        };
        Insert: {
          id?: string;
          run_id: string;
          indicator_id: string;
          outcome_code: string;
          generated_at?: string;
        };
        Update: {
          id?: string;
          run_id?: string;
          indicator_id?: string;
          outcome_code?: string;
          generated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'findings_indicator_id_fkey';
            columns: ['indicator_id'];
            isOneToOne: false;
            referencedRelation: 'indicators';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'findings_run_id_fkey';
            columns: ['run_id'];
            isOneToOne: false;
            referencedRelation: 'station_runs';
            referencedColumns: ['id'];
          },
        ];
      };
      indicator_calculations: {
        Row: {
          id: string;
          run_id: string;
          indicator_id: string;
          engine_version: string;
          manifest_sha256: string;
          source_sha256: string;
          validation_state: string;
          sufficiency: string;
          items: unknown;
          provenance: unknown;
          processed_at: string;
          processed_by: string;
          reason: string;
        };
        Insert: {
          id?: string;
          run_id: string;
          indicator_id: string;
          engine_version: string;
          manifest_sha256: string;
          source_sha256: string;
          validation_state?: string;
          sufficiency: string;
          items: unknown;
          provenance: unknown;
          processed_at?: string;
          processed_by?: string;
          reason: string;
        };
        Update: {
          id?: string;
          run_id?: string;
          indicator_id?: string;
          engine_version?: string;
          manifest_sha256?: string;
          source_sha256?: string;
          validation_state?: string;
          sufficiency?: string;
          items?: unknown;
          provenance?: unknown;
          processed_at?: string;
          processed_by?: string;
          reason?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'indicator_calculations_indicator_id_fkey';
            columns: ['indicator_id'];
            isOneToOne: false;
            referencedRelation: 'indicators';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'indicator_calculations_run_id_fkey';
            columns: ['run_id'];
            isOneToOne: false;
            referencedRelation: 'station_runs';
            referencedColumns: ['id'];
          },
        ];
      };
      indicators: {
        Row: {
          id: string;
          station_id: string;
          code: string;
          version: number;
          definition_ref: string;
        };
        Insert: {
          id?: string;
          station_id: string;
          code: string;
          version: number;
          definition_ref: string;
        };
        Update: {
          id?: string;
          station_id?: string;
          code?: string;
          version?: number;
          definition_ref?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'indicators_station_id_fkey';
            columns: ['station_id'];
            isOneToOne: false;
            referencedRelation: 'stations';
            referencedColumns: ['id'];
          },
        ];
      };
      institutional_audit: {
        Row: {
          id: string;
          occurred_at: string;
          actor_id: string;
          actor_role: string;
          operation: string;
          purpose: string;
          referral_id: string | null;
          event_revision: number | null;
          request_id: string;
        };
        Insert: {
          id?: string;
          occurred_at?: string;
          actor_id: string;
          actor_role: string;
          operation: string;
          purpose: string;
          referral_id?: string | null;
          event_revision?: number | null;
          request_id?: string;
        };
        Update: {
          id?: string;
          occurred_at?: string;
          actor_id?: string;
          actor_role?: string;
          operation?: string;
          purpose?: string;
          referral_id?: string | null;
          event_revision?: number | null;
          request_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'institutional_audit_actor_id_fkey';
            columns: ['actor_id'];
            isOneToOne: false;
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'institutional_audit_referral_id_event_revision_fkey';
            columns: ['referral_id', 'event_revision'];
            isOneToOne: false;
            referencedRelation: 'referral_events';
            referencedColumns: ['referral_id', 'revision'];
          },
          {
            foreignKeyName: 'institutional_audit_referral_id_fkey';
            columns: ['referral_id'];
            isOneToOne: false;
            referencedRelation: 'referrals';
            referencedColumns: ['id'];
          },
        ];
      };
      interaction_events: {
        Row: {
          id: string;
          activity_run_id: string;
          event_no: number;
          kind: string;
          stimulus_no: number | null;
          detail: string | null;
          recorded_at: string;
        };
        Insert: {
          id: string;
          activity_run_id: string;
          event_no: number;
          kind: string;
          stimulus_no?: number | null;
          detail?: string | null;
          recorded_at?: string;
        };
        Update: {
          id?: string;
          activity_run_id?: string;
          event_no?: number;
          kind?: string;
          stimulus_no?: number | null;
          detail?: string | null;
          recorded_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'interaction_events_activity_run_id_fkey';
            columns: ['activity_run_id'];
            isOneToOne: false;
            referencedRelation: 'activity_runs';
            referencedColumns: ['id'];
          },
        ];
      };
      participation_shares: {
        Row: {
          referral_id: string;
          assignment: number;
          screening_id: string;
          generation: number;
          granted_at: string;
          withdrawn_at: string | null;
        };
        Insert: {
          referral_id: string;
          assignment: number;
          screening_id: string;
          generation: number;
          granted_at?: string;
          withdrawn_at?: string | null;
        };
        Update: {
          referral_id?: string;
          assignment?: number;
          screening_id?: string;
          generation?: number;
          granted_at?: string;
          withdrawn_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'participation_shares_referral_id_assignment_fkey';
            columns: ['referral_id', 'assignment'];
            isOneToOne: false;
            referencedRelation: 'referral_events';
            referencedColumns: ['referral_id', 'revision'];
          },
          {
            foreignKeyName: 'participation_shares_screening_id_fkey';
            columns: ['screening_id'];
            isOneToOne: false;
            referencedRelation: 'screenings';
            referencedColumns: ['id'];
          },
        ];
      };
      programs: {
        Row: { id: string; code: string; name: string };
        Insert: { id?: string; code: string; name: string };
        Update: { id?: string; code?: string; name?: string };
        Relationships: [];
      };
      referral_events: {
        Row: {
          referral_id: string;
          revision: number;
          action: string;
          from_state: string | null;
          to_state: string;
          occurred_at: string;
          actor_id: string | null;
          actor_role: string;
          assigned_advisor_id: string | null;
          operation_id: string | null;
          request_hash: string | null;
          action_code: string | null;
        };
        Insert: {
          referral_id: string;
          revision: number;
          action: string;
          from_state?: string | null;
          to_state: string;
          occurred_at?: string;
          actor_id?: string | null;
          actor_role: string;
          assigned_advisor_id?: string | null;
          operation_id?: string | null;
          request_hash?: string | null;
          action_code?: string | null;
        };
        Update: {
          referral_id?: string;
          revision?: number;
          action?: string;
          from_state?: string | null;
          to_state?: string;
          occurred_at?: string;
          actor_id?: string | null;
          actor_role?: string;
          assigned_advisor_id?: string | null;
          operation_id?: string | null;
          request_hash?: string | null;
          action_code?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'referral_events_actor_id_fkey';
            columns: ['actor_id'];
            isOneToOne: false;
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'referral_events_assigned_advisor_id_fkey';
            columns: ['assigned_advisor_id'];
            isOneToOne: false;
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'referral_events_referral_id_fkey';
            columns: ['referral_id'];
            isOneToOne: false;
            referencedRelation: 'referrals';
            referencedColumns: ['id'];
          },
        ];
      };
      referrals: {
        Row: {
          id: string;
          consent_id: string;
          support_type_id: string;
          finding_id: string | null;
          advisor_id: string | null;
          opened_at: string;
          closed_at: string | null;
        };
        Insert: {
          id?: string;
          consent_id: string;
          support_type_id: string;
          finding_id?: string | null;
          advisor_id?: string | null;
          opened_at?: string;
          closed_at?: string | null;
        };
        Update: {
          id?: string;
          consent_id?: string;
          support_type_id?: string;
          finding_id?: string | null;
          advisor_id?: string | null;
          opened_at?: string;
          closed_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'referrals_advisor_id_fkey';
            columns: ['advisor_id'];
            isOneToOne: false;
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'referrals_consent_id_fkey';
            columns: ['consent_id'];
            isOneToOne: false;
            referencedRelation: 'consents';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'referrals_finding_id_fkey';
            columns: ['finding_id'];
            isOneToOne: false;
            referencedRelation: 'findings';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'referrals_support_type_id_fkey';
            columns: ['support_type_id'];
            isOneToOne: false;
            referencedRelation: 'support_types';
            referencedColumns: ['id'];
          },
        ];
      };
      responses: {
        Row: {
          id: string;
          run_id: string;
          activity_id: string;
          sequence_no: number;
          answer_code: string | null;
          duration_ms: number | null;
          recorded_at: string;
          stimulus_no: number;
          last_event_no: number;
        };
        Insert: {
          id?: string;
          run_id: string;
          activity_id: string;
          sequence_no: number;
          answer_code?: string | null;
          duration_ms?: number | null;
          recorded_at?: string;
          stimulus_no: number;
          last_event_no: number;
        };
        Update: {
          id?: string;
          run_id?: string;
          activity_id?: string;
          sequence_no?: number;
          answer_code?: string | null;
          duration_ms?: number | null;
          recorded_at?: string;
          stimulus_no?: number;
          last_event_no?: number;
        };
        Relationships: [
          {
            foreignKeyName: 'response_activity_run';
            columns: ['run_id', 'activity_id'];
            isOneToOne: false;
            referencedRelation: 'activity_runs';
            referencedColumns: ['run_id', 'activity_id'];
          },
          {
            foreignKeyName: 'responses_activity_id_fkey';
            columns: ['activity_id'];
            isOneToOne: false;
            referencedRelation: 'activities';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'responses_run_id_fkey';
            columns: ['run_id'];
            isOneToOne: false;
            referencedRelation: 'station_runs';
            referencedColumns: ['id'];
          },
        ];
      };
      screenings: {
        Row: {
          id: string;
          consent_id: string;
          started_at: string;
          ended_at: string | null;
          state: string;
        };
        Insert: {
          id?: string;
          consent_id: string;
          started_at?: string;
          ended_at?: string | null;
          state?: string;
        };
        Update: {
          id?: string;
          consent_id?: string;
          started_at?: string;
          ended_at?: string | null;
          state?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'screenings_consent_id_fkey';
            columns: ['consent_id'];
            isOneToOne: false;
            referencedRelation: 'consents';
            referencedColumns: ['id'];
          },
        ];
      };
      staff_roles: {
        Row: { user_id: string; role: string; work_label: string | null };
        Insert: { user_id: string; role: string; work_label?: string | null };
        Update: { user_id?: string; role?: string; work_label?: string | null };
        Relationships: [
          {
            foreignKeyName: 'staff_roles_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: false;
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
        ];
      };
      station_runs: {
        Row: {
          id: string;
          screening_id: string;
          station_id: string;
          started_at: string;
          completed_at: string | null;
        };
        Insert: {
          id?: string;
          screening_id: string;
          station_id: string;
          started_at?: string;
          completed_at?: string | null;
        };
        Update: {
          id?: string;
          screening_id?: string;
          station_id?: string;
          started_at?: string;
          completed_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: 'station_runs_screening_id_fkey';
            columns: ['screening_id'];
            isOneToOne: false;
            referencedRelation: 'screenings';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'station_runs_station_id_fkey';
            columns: ['station_id'];
            isOneToOne: false;
            referencedRelation: 'stations';
            referencedColumns: ['id'];
          },
        ];
      };
      stations: {
        Row: { id: string; code: string; name: string };
        Insert: { id?: string; code: string; name: string };
        Update: { id?: string; code?: string; name?: string };
        Relationships: [];
      };
      student_declarations: {
        Row: { user_id: string; program_id: string; entry_period_id: string };
        Insert: { user_id?: string; program_id: string; entry_period_id: string };
        Update: { user_id?: string; program_id?: string; entry_period_id?: string };
        Relationships: [
          {
            foreignKeyName: 'student_declarations_entry_period_id_fkey';
            columns: ['entry_period_id'];
            isOneToOne: false;
            referencedRelation: 'academic_periods';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'student_declarations_program_id_fkey';
            columns: ['program_id'];
            isOneToOne: false;
            referencedRelation: 'programs';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'student_declarations_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: true;
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
        ];
      };
      students: {
        Row: { id: string; user_id: string; program_id: string; entry_period_id: string };
        Insert: { id?: string; user_id: string; program_id: string; entry_period_id: string };
        Update: { id?: string; user_id?: string; program_id?: string; entry_period_id?: string };
        Relationships: [
          {
            foreignKeyName: 'students_entry_period_id_fkey';
            columns: ['entry_period_id'];
            isOneToOne: false;
            referencedRelation: 'academic_periods';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'students_program_id_fkey';
            columns: ['program_id'];
            isOneToOne: false;
            referencedRelation: 'programs';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'students_user_id_fkey';
            columns: ['user_id'];
            isOneToOne: true;
            referencedRelation: 'users';
            referencedColumns: ['id'];
          },
        ];
      };
      support_types: {
        Row: { id: string; code: string; name: string; purpose: string | null; enabled: boolean };
        Insert: {
          id?: string;
          code: string;
          name: string;
          purpose?: string | null;
          enabled?: boolean;
        };
        Update: {
          id?: string;
          code?: string;
          name?: string;
          purpose?: string | null;
          enabled?: boolean;
        };
        Relationships: [];
      };
    };
    Functions: Record<never, never>;
    Views: Record<never, never>;
    Enums: Record<never, never>;
    CompositeTypes: Record<never, never>;
  };
  public: {
    Tables: Record<never, never>;
    Functions: {
      uscan_assign: { Args: { p_case: string; p_advisor: string }; Returns: undefined };
      uscan_attempt: {
        Args: {
          p_id: string;
          p_run: string;
          p_activity: string;
          p_sequence: number;
          p_answer: string | null;
          p_ms: number | null;
        };
        Returns: string;
      };
      uscan_auditory_v1: { Args: { p_session: string; p_command: unknown }; Returns: unknown };
      uscan_case_contact: { Args: { p_case: string }; Returns: string | null };
      uscan_case_queue: {
        Args: Record<never, never>;
        Returns: {
          case_id: string;
          support_type_id: string;
          advisor_id: string | null;
          opened_at: string;
        }[];
      };
      uscan_close_case: { Args: { p_case: string }; Returns: undefined };
      uscan_cognitive_v1: { Args: { p_session: string; p_command: unknown }; Returns: unknown };
      uscan_consents: {
        Args: Record<never, never>;
        Returns: {
          id: string;
          student_id: string;
          version_id: string;
          decision: string;
          decided_at: string;
          withdrawn_at: string | null;
        }[];
      };
      uscan_decide: { Args: { p_version: string; p_decision: string }; Returns: string };
      uscan_end: { Args: { p_session: string; p_state: string }; Returns: undefined };
      uscan_entry_periods: { Args: Record<never, never>; Returns: { id: string; code: string }[] };
      uscan_findings: {
        Args: Record<never, never>;
        Returns: {
          id: string;
          run_id: string;
          indicator_id: string;
          outcome_code: string;
          generated_at: string;
        }[];
      };
      uscan_institutional_action_v1: {
        Args: {
          p_action: string;
          p_case: string;
          p_revision: number;
          p_operation: string;
          p_label?: string;
          p_code?: string;
        };
        Returns: unknown;
      };
      uscan_institutional_read_v1: {
        Args: {
          p_role: string;
          p_view: string;
          p_case?: string;
          p_state?: string;
          p_type?: string;
          p_unassigned?: boolean;
          p_offset?: number;
          p_from?: string;
          p_until?: string;
        };
        Returns: unknown;
      };
      uscan_my_access: {
        Args: Record<never, never>;
        Returns: { student: boolean; advisor: boolean; coordinator: boolean }[];
      };
      uscan_participation_v1: {
        Args: { p_session: string };
        Returns: {
          station_code: string;
          activity_code: string | null;
          activity_version: number | null;
          participation_state: string;
          total: number | null;
          answered: number | null;
          skipped_items: number | null;
          skipped_remainder: number | null;
        }[];
      };
      uscan_profile: {
        Args: Record<never, never>;
        Returns: { id: string; user_id: string; program_id: string; entry_period_id: string }[];
      };
      uscan_programs: {
        Args: Record<never, never>;
        Returns: { id: string; code: string; name: string }[];
      };
      uscan_refer: {
        Args: { p_consent: string; p_support: string; p_finding?: string | null };
        Returns: string;
      };
      uscan_referrals: {
        Args: Record<never, never>;
        Returns: {
          id: string;
          consent_id: string;
          support_type_id: string;
          finding_id: string | null;
          advisor_id: string | null;
          opened_at: string;
          closed_at: string | null;
        }[];
      };
      uscan_responses: {
        Args: Record<never, never>;
        Returns: {
          id: string;
          run_id: string;
          activity_id: string;
          sequence_no: number;
          answer_code: string | null;
          duration_ms: number | null;
          recorded_at: string;
        }[];
      };
      uscan_runs: {
        Args: Record<never, never>;
        Returns: {
          id: string;
          screening_id: string;
          station_id: string;
          started_at: string;
          completed_at: string | null;
        }[];
      };
      uscan_save_declaration: {
        Args: { p_program: string; p_period: string; p_create: boolean };
        Returns: undefined;
      };
      uscan_sessions: {
        Args: Record<never, never>;
        Returns: {
          id: string;
          consent_id: string;
          started_at: string;
          ended_at: string | null;
          state: string;
        }[];
      };
      uscan_sharing_v1: {
        Args: {
          p_action: string;
          p_session?: string;
          p_case?: string;
          p_assignment?: number;
          p_generation?: number;
        };
        Returns: unknown;
      };
      uscan_start: { Args: { p_consent: string }; Returns: string };
      uscan_station: {
        Args: { p_session: string; p_station: string; p_finish: boolean };
        Returns: string;
      };
      uscan_station_catalog: {
        Args: Record<never, never>;
        Returns: { id: string; code: string; name: string }[];
      };
      uscan_student_identification: {
        Args: Record<never, never>;
        Returns: {
          linked: boolean;
          program_id: string;
          program_name: string;
          entry_period_id: string;
          period_code: string;
        }[];
      };
      uscan_support_action_v1: {
        Args: {
          p_action: string;
          p_operation: string;
          p_case?: string;
          p_revision?: number;
          p_support?: string;
          p_consent?: string;
          p_advisor?: string;
        };
        Returns: unknown;
      };
      uscan_support_read_v1: {
        Args: { p_scope: string; p_offset?: number; p_case?: string };
        Returns: unknown;
      };
      uscan_support_types_v1: { Args: Record<never, never>; Returns: unknown };
      uscan_supports: {
        Args: Record<never, never>;
        Returns: { id: string; code: string; name: string }[];
      };
      uscan_technological_v1: { Args: { p_session: string; p_command: unknown }; Returns: unknown };
      uscan_versions: {
        Args: Record<never, never>;
        Returns: {
          id: string;
          purpose: string;
          version: number;
          body: string;
          effective_at: string;
        }[];
      };
      uscan_visual_v1: { Args: { p_session: string; p_command: unknown }; Returns: unknown };
      uscan_withdraw: { Args: { p_consent: string }; Returns: undefined };
    };
    Views: Record<never, never>;
    Enums: Record<never, never>;
    CompositeTypes: Record<never, never>;
  };
};
