export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.2";
  };
  graphql_public: {
    Tables: {
      [_ in never]: never;
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      graphql: {
        Args: {
          extensions?: Json;
          operationName?: string;
          query?: string;
          variables?: Json;
        };
        Returns: Json;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
  public: {
    Tables: {
      admin_invites: {
        Row: {
          email: string;
        };
        ComputedFields: never;
        Insert: {
          email: string;
        };
        Update: {
          email?: string;
        };
        Relationships: [];
      };
      age_groups: {
        Row: {
          description: string;
          id: string;
          name: string;
          sort_order: number;
        };
        ComputedFields: never;
        Insert: {
          description?: string;
          id?: string;
          name: string;
          sort_order?: number;
        };
        Update: {
          description?: string;
          id?: string;
          name?: string;
          sort_order?: number;
        };
        Relationships: [];
      };
      training_groups: {
        Row: {
          age_group_id: string;
          created_at: string;
          description: string;
          id: string;
          name: string;
        };
        Insert: {
          age_group_id: string;
          created_at?: string;
          description?: string;
          id?: string;
          name: string;
        };
        Update: {
          age_group_id?: string;
          created_at?: string;
          description?: string;
          id?: string;
          name?: string;
        };
        Relationships: [
          {
            foreignKeyName: "training_groups_age_group_id_fkey";
            columns: ["age_group_id"];
            isOneToOne: false;
            referencedRelation: "age_groups";
            referencedColumns: ["id"];
          },
        ];
      };
      assessments: {
        Row: {
          coach_id: string | null;
          created_at: string;
          fisik: number;
          id: string;
          note: string;
          period: string;
          player_id: string;
          sikap: number;
          taktik: number;
          teknik: number;
        };
        ComputedFields: never;
        Insert: {
          coach_id?: string | null;
          created_at?: string;
          fisik: number;
          id?: string;
          note?: string;
          period: string;
          player_id: string;
          sikap: number;
          taktik: number;
          teknik: number;
        };
        Update: {
          coach_id?: string | null;
          created_at?: string;
          fisik?: number;
          id?: string;
          note?: string;
          period?: string;
          player_id?: string;
          sikap?: number;
          taktik?: number;
          teknik?: number;
        };
        Relationships: [
          {
            foreignKeyName: "assessments_player_id_fkey";
            columns: ["player_id"];
            isOneToOne: false;
            referencedRelation: "players";
            referencedColumns: ["id"];
          },
        ];
      };
      attendance: {
        Row: {
          id: string;
          note: string;
          player_id: string;
          recorded_at: string | null;
          recorded_by: string | null;
          session_id: string;
          status: string;
        };
        ComputedFields: never;
        Insert: {
          id?: string;
          note?: string;
          player_id: string;
          recorded_at?: string | null;
          recorded_by?: string | null;
          session_id: string;
          status: string;
        };
        Update: {
          id?: string;
          note?: string;
          player_id?: string;
          recorded_at?: string | null;
          recorded_by?: string | null;
          session_id?: string;
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: "attendance_player_id_fkey";
            columns: ["player_id"];
            isOneToOne: false;
            referencedRelation: "players";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "attendance_session_id_fkey";
            columns: ["session_id"];
            isOneToOne: false;
            referencedRelation: "training_sessions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "attendance_recorded_by_fkey";
            columns: ["recorded_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      coach_groups: {
        Row: {
          age_group_id: string;
          coach_id: string;
          id: string;
        };
        ComputedFields: never;
        Insert: {
          age_group_id: string;
          coach_id: string;
          id?: string;
        };
        Update: {
          age_group_id?: string;
          coach_id?: string;
          id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "coach_groups_age_group_id_fkey";
            columns: ["age_group_id"];
            isOneToOne: false;
            referencedRelation: "age_groups";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "coach_groups_coach_id_fkey";
            columns: ["coach_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      coach_training_groups: {
        Row: {
          coach_id: string;
          created_at: string;
          training_group_id: string;
        };
        Insert: {
          coach_id: string;
          created_at?: string;
          training_group_id: string;
        };
        Update: {
          coach_id?: string;
          created_at?: string;
          training_group_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "coach_training_groups_coach_id_fkey";
            columns: ["coach_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "coach_training_groups_training_group_id_fkey";
            columns: ["training_group_id"];
            isOneToOne: false;
            referencedRelation: "training_groups";
            referencedColumns: ["id"];
          },
        ];
      };
      fee_invoices: {
        Row: {
          amount: number;
          created_at: string;
          id: string;
          note: string;
          paid_at: string | null;
          period: string;
          player_id: string;
          proof_path: string | null;
          status: string;
        };
        ComputedFields: never;
        Insert: {
          amount: number;
          created_at?: string;
          id?: string;
          note?: string;
          paid_at?: string | null;
          period: string;
          player_id: string;
          proof_path?: string | null;
          status?: string;
        };
        Update: {
          amount?: number;
          created_at?: string;
          id?: string;
          note?: string;
          paid_at?: string | null;
          period?: string;
          player_id?: string;
          proof_path?: string | null;
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: "fee_invoices_player_id_fkey";
            columns: ["player_id"];
            isOneToOne: false;
            referencedRelation: "players";
            referencedColumns: ["id"];
          },
        ];
      };
      gallery_albums: {
        Row: {
          cover_url: string | null;
          created_at: string;
          description: string;
          event_date: string;
          id: string;
          title: string;
        };
        ComputedFields: never;
        Insert: {
          cover_url?: string | null;
          created_at?: string;
          description?: string;
          event_date?: string;
          id?: string;
          title: string;
        };
        Update: {
          cover_url?: string | null;
          created_at?: string;
          description?: string;
          event_date?: string;
          id?: string;
          title?: string;
        };
        Relationships: [];
      };
      gallery_photos: {
        Row: {
          album_id: string;
          caption: string;
          created_at: string;
          id: string;
          path: string | null;
          url: string;
        };
        ComputedFields: never;
        Insert: {
          album_id: string;
          caption?: string;
          created_at?: string;
          id?: string;
          path?: string | null;
          url: string;
        };
        Update: {
          album_id?: string;
          caption?: string;
          created_at?: string;
          id?: string;
          path?: string | null;
          url?: string;
        };
        Relationships: [
          {
            foreignKeyName: "gallery_photos_album_id_fkey";
            columns: ["album_id"];
            isOneToOne: false;
            referencedRelation: "gallery_albums";
            referencedColumns: ["id"];
          },
        ];
      };
      match_coaches: {
        Row: {
          coach_id: string;
          created_at: string;
          id: string;
          match_id: string;
          role: string;
        };
        ComputedFields: never;
        Insert: {
          coach_id: string;
          created_at?: string;
          id?: string;
          match_id: string;
          role: string;
        };
        Update: {
          coach_id?: string;
          created_at?: string;
          id?: string;
          match_id?: string;
          role?: string;
        };
        Relationships: [
          {
            foreignKeyName: "match_coaches_coach_id_fkey";
            columns: ["coach_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "match_coaches_match_id_fkey";
            columns: ["match_id"];
            isOneToOne: false;
            referencedRelation: "matches";
            referencedColumns: ["id"];
          },
        ];
      };
      match_lineups: {
        Row: {
          assists: number;
          created_at: string;
          goals: number;
          id: string;
          is_captain: boolean;
          match_id: string;
          player_id: string;
          position: string;
          role: string;
        };
        ComputedFields: never;
        Insert: {
          assists?: number;
          created_at?: string;
          goals?: number;
          id?: string;
          is_captain?: boolean;
          match_id: string;
          player_id: string;
          position?: string;
          role: string;
        };
        Update: {
          assists?: number;
          created_at?: string;
          goals?: number;
          id?: string;
          is_captain?: boolean;
          match_id?: string;
          player_id?: string;
          position?: string;
          role?: string;
        };
        Relationships: [
          {
            foreignKeyName: "match_lineups_match_id_fkey";
            columns: ["match_id"];
            isOneToOne: false;
            referencedRelation: "matches";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "match_lineups_player_id_fkey";
            columns: ["player_id"];
            isOneToOne: false;
            referencedRelation: "players";
            referencedColumns: ["id"];
          },
        ];
      };
      matches: {
        Row: {
          age_group_id: string;
          competition: string;
          created_at: string;
          created_by: string | null;
          home_away: string;
          id: string;
          kickoff_time: string;
          match_date: string;
          note: string;
          opponent: string;
          opponent_score: number | null;
          our_score: number | null;
          published: boolean;
          status: string;
          type: string;
          updated_at: string;
          venue: string;
        };
        ComputedFields: never;
        Insert: {
          age_group_id: string;
          competition?: string;
          created_at?: string;
          created_by?: string | null;
          home_away?: string;
          id?: string;
          kickoff_time: string;
          match_date: string;
          note?: string;
          opponent: string;
          opponent_score?: number | null;
          our_score?: number | null;
          published?: boolean;
          status?: string;
          type: string;
          updated_at?: string;
          venue?: string;
        };
        Update: {
          age_group_id?: string;
          competition?: string;
          created_at?: string;
          created_by?: string | null;
          home_away?: string;
          id?: string;
          kickoff_time?: string;
          match_date?: string;
          note?: string;
          opponent?: string;
          opponent_score?: number | null;
          our_score?: number | null;
          published?: boolean;
          status?: string;
          type?: string;
          updated_at?: string;
          venue?: string;
        };
        Relationships: [
          {
            foreignKeyName: "matches_age_group_id_fkey";
            columns: ["age_group_id"];
            isOneToOne: false;
            referencedRelation: "age_groups";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "matches_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      parent_players: {
        Row: {
          id: string;
          parent_id: string;
          player_id: string;
        };
        ComputedFields: never;
        Insert: {
          id?: string;
          parent_id: string;
          player_id: string;
        };
        Update: {
          id?: string;
          parent_id?: string;
          player_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "parent_players_parent_id_fkey";
            columns: ["parent_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "parent_players_player_id_fkey";
            columns: ["player_id"];
            isOneToOne: false;
            referencedRelation: "players";
            referencedColumns: ["id"];
          },
        ];
      };
      payment_status_events: {
        Row: {
          actor_id: string | null;
          created_at: string;
          entity_id: string;
          entity_type: string;
          id: string;
          status_after: string;
          status_before: string | null;
        };
        Insert: {
          actor_id?: string | null;
          created_at?: string;
          entity_id: string;
          entity_type: string;
          id?: string;
          status_after: string;
          status_before?: string | null;
        };
        Update: {
          actor_id?: string | null;
          created_at?: string;
          entity_id?: string;
          entity_type?: string;
          id?: string;
          status_after?: string;
          status_before?: string | null;
        };
        Relationships: [];
      };
      players: {
        Row: {
          address: string;
          age_group_id: string | null;
          birth_date: string;
          birth_place: string;
          created_at: string;
          full_name: string;
          gender: string;
          id: string;
          jersey_number: number | null;
          joined_at: string;
          photo_path: string | null;
          position: string;
          public_photo_path: string | null;
          school: string;
          status: string;
          training_group_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          address?: string;
          age_group_id?: string | null;
          birth_date: string;
          birth_place?: string;
          created_at?: string;
          full_name: string;
          gender?: string;
          id?: string;
          jersey_number?: number | null;
          joined_at?: string;
          photo_path?: string | null;
          position?: string;
          public_photo_path?: string | null;
          school?: string;
          status?: string;
          training_group_id?: string | null;
        };
        Update: {
          address?: string;
          age_group_id?: string | null;
          birth_date?: string;
          birth_place?: string;
          created_at?: string;
          full_name?: string;
          gender?: string;
          id?: string;
          jersey_number?: number | null;
          joined_at?: string;
          photo_path?: string | null;
          position?: string;
          public_photo_path?: string | null;
          school?: string;
          status?: string;
          training_group_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "players_age_group_id_fkey";
            columns: ["age_group_id"];
            isOneToOne: false;
            referencedRelation: "age_groups";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "players_training_group_age_group_fkey";
            columns: ["training_group_id", "age_group_id"];
            isOneToOne: false;
            referencedRelation: "training_groups";
            referencedColumns: ["id", "age_group_id"];
          },
        ];
      };
      posts: {
        Row: {
          content: string;
          cover_url: string | null;
          created_at: string;
          excerpt: string;
          id: string;
          published: boolean;
          published_at: string | null;
          slug: string;
          title: string;
        };
        ComputedFields: never;
        Insert: {
          content?: string;
          cover_url?: string | null;
          created_at?: string;
          excerpt?: string;
          id?: string;
          published?: boolean;
          published_at?: string | null;
          slug: string;
          title: string;
        };
        Update: {
          content?: string;
          cover_url?: string | null;
          created_at?: string;
          excerpt?: string;
          id?: string;
          published?: boolean;
          published_at?: string | null;
          slug?: string;
          title?: string;
        };
        Relationships: [];
      };
      ppdb_applications: {
        Row: {
          address: string;
          nickname: string;
          school_address: string;
          school_grade: string;
          height_cm: number | null;
          weight_kg: number | null;
          blood_type: string;
          medical_history: string;
          parent_occupation: string;
          admin_note: string;
          birth_date: string;
          birth_place: string;
          child_name: string;
          created_at: string;
          document_path: string | null;
          gender: string;
          id: string;
          parent_email: string;
          parent_name: string;
          parent_phone: string;
          payment_method: string;
          payment_proof_path: string | null;
          payment_status: string;
          registration_fee: number | null;
          photo_path: string | null;
          player_id: string | null;
          position: string;
          reg_code: string;
          school: string;
          status: string;
        };
        ComputedFields: never;
        Insert: {
          address?: string;
          nickname?: string;
          school_address?: string;
          school_grade?: string;
          height_cm?: number | null;
          weight_kg?: number | null;
          blood_type?: string;
          medical_history?: string;
          parent_occupation?: string;
          admin_note?: string;
          birth_date: string;
          birth_place?: string;
          child_name: string;
          created_at?: string;
          document_path?: string | null;
          gender?: string;
          id?: string;
          parent_email: string;
          parent_name: string;
          parent_phone: string;
          payment_method?: string;
          payment_proof_path?: string | null;
          payment_status?: string;
          registration_fee?: number | null;
          photo_path?: string | null;
          player_id?: string | null;
          position?: string;
          reg_code: string;
          school?: string;
          status?: string;
        };
        Update: {
          address?: string;
          nickname?: string;
          school_address?: string;
          school_grade?: string;
          height_cm?: number | null;
          weight_kg?: number | null;
          blood_type?: string;
          medical_history?: string;
          parent_occupation?: string;
          admin_note?: string;
          birth_date?: string;
          birth_place?: string;
          child_name?: string;
          created_at?: string;
          document_path?: string | null;
          gender?: string;
          id?: string;
          parent_email?: string;
          parent_name?: string;
          parent_phone?: string;
          payment_method?: string;
          payment_proof_path?: string | null;
          payment_status?: string;
          registration_fee?: number | null;
          photo_path?: string | null;
          player_id?: string | null;
          position?: string;
          reg_code?: string;
          school?: string;
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: "ppdb_applications_player_id_fkey";
            columns: ["player_id"];
            isOneToOne: false;
            referencedRelation: "players";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          created_at: string;
          email: string;
          full_name: string;
          id: string;
          phone: string;
          status: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          email?: string;
          full_name?: string;
          id: string;
          phone?: string;
          status?: string;
        };
        Update: {
          created_at?: string;
          email?: string;
          full_name?: string;
          id?: string;
          phone?: string;
          status?: string;
        };
        Relationships: [];
      };
      site_settings: {
        Row: {
          about: string;
          address: string;
          bank_info: string;
          email: string;
          id: boolean;
          mission: string;
          monthly_fee: number;
          name: string;
          phone: string;
          ppdb_open: boolean;
          registration_fee: number;
          tagline: string;
          vision: string;
        };
        ComputedFields: never;
        Insert: {
          about?: string;
          address?: string;
          bank_info?: string;
          email?: string;
          id?: boolean;
          mission?: string;
          monthly_fee?: number;
          name?: string;
          phone?: string;
          ppdb_open?: boolean;
          registration_fee?: number;
          tagline?: string;
          vision?: string;
        };
        Update: {
          about?: string;
          address?: string;
          bank_info?: string;
          email?: string;
          id?: boolean;
          mission?: string;
          monthly_fee?: number;
          name?: string;
          phone?: string;
          ppdb_open?: boolean;
          registration_fee?: number;
          tagline?: string;
          vision?: string;
        };
        Relationships: [];
      };
      training_sessions: {
        Row: {
          age_group_id: string;
          created_at: string;
          created_by: string | null;
          end_time: string;
          id: string;
          location: string;
          session_date: string;
          start_time: string;
          topic: string;
          training_group_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          age_group_id: string;
          created_at?: string;
          created_by?: string | null;
          end_time?: string;
          id?: string;
          location?: string;
          session_date: string;
          start_time?: string;
          topic?: string;
          training_group_id?: string | null;
        };
        Update: {
          age_group_id?: string;
          created_at?: string;
          created_by?: string | null;
          end_time?: string;
          id?: string;
          location?: string;
          session_date?: string;
          start_time?: string;
          topic?: string;
          training_group_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "training_sessions_age_group_id_fkey";
            columns: ["age_group_id"];
            isOneToOne: false;
            referencedRelation: "age_groups";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "training_sessions_training_group_age_group_fkey";
            columns: ["training_group_id", "age_group_id"];
            isOneToOne: false;
            referencedRelation: "training_groups";
            referencedColumns: ["id", "age_group_id"];
          },
        ];
      };
      user_roles: {
        Row: {
          id: string;
          role: Database["public"]["Enums"]["app_role"];
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          id?: string;
          role: Database["public"]["Enums"]["app_role"];
          user_id: string;
        };
        Update: {
          id?: string;
          role?: Database["public"]["Enums"]["app_role"];
          user_id?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      replace_match_lineup: {
        Args: {
          _coaches: Json;
          _match_id: string;
          _players: Json;
        };
        Returns: undefined;
      };
      coach_player_ids: { Args: Record<PropertyKey, never>; Returns: string[] };
      group_coaches: {
        Args: { _age_group_id: string };
        Returns: {
          coach_id: string;
          full_name: string;
        }[];
      };
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"];
          _user_id: string;
        };
        Returns: boolean;
      };
      my_child_group_ids: {
        Args: Record<PropertyKey, never>;
        Returns: string[];
      };
      my_group_ids: { Args: Record<PropertyKey, never>; Returns: string[] };
      my_match_age_group_ids: {
        Args: Record<PropertyKey, never>;
        Returns: string[];
      };
      my_player_ids: { Args: Record<PropertyKey, never>; Returns: string[] };
      my_training_group_ids: {
        Args: Record<PropertyKey, never>;
        Returns: string[];
      };
      ppdb_app_id: {
        Args: { _birth_date: string; _code: string };
        Returns: string;
      };
      ppdb_attach_proof: {
        Args: { _birth_date: string; _code: string; _path: string };
        Returns: boolean;
      };
      ppdb_status: {
        Args: { _birth_date: string; _code: string };
        Returns: {
          child_name: string;
          created_at: string;
          payment_method: string;
          payment_status: string;
          reg_code: string;
          registration_fee: number | null;
          status: string;
          nickname: string;
          school_address: string;
          school_grade: string;
          height_cm: number | null;
          weight_kg: number | null;
          blood_type: string;
          medical_history: string;
          parent_occupation: string;
        }[];
      };
      public_coaches: {
        Args: Record<PropertyKey, never>;
        Returns: {
          id: string;
          full_name: string;
          age_group_names: string[];
          training_group_names: string[];
        }[];
      };
      public_match: {
        Args: { _id: string };
        Returns: {
          age_group_id: string;
          age_group_name: string;
          coaches: Json;
          competition: string;
          home_away: string;
          id: string;
          kickoff_time: string;
          match_date: string;
          note: string;
          opponent: string;
          opponent_score: number;
          our_score: number;
          starting_lineup: Json;
          status: string;
          substitutes: Json;
          type: string;
          venue: string;
        }[];
      };
      public_matches: {
        Args: Record<PropertyKey, never>;
        Returns: {
          age_group_id: string;
          age_group_name: string;
          competition: string;
          home_away: string;
          id: string;
          kickoff_time: string;
          match_date: string;
          note: string;
          opponent: string;
          opponent_score: number;
          our_score: number;
          status: string;
          type: string;
          venue: string;
        }[];
      };
      public_player_stats: {
        Args: Record<PropertyKey, never>;
        Returns: {
          age_group_id: string;
          age_group_name: string;
          appearances: number;
          assists: number;
          full_name: string;
          goals: number;
          id: string;
          jersey_number: number;
          position: string;
          public_photo_path: string;
          starts: number;
        }[];
      };
      public_roster: {
        Args: Record<PropertyKey, never>;
        Returns: {
          age_group_id: string;
          age_group_name: string;
          full_name: string;
          id: string;
          jersey_number: number;
          position: string;
          public_photo_path: string;
        }[];
      };
      public_standings: {
        Args: Record<PropertyKey, never>;
        Returns: {
          age_group_id: string;
          age_group_name: string;
          drawn: number;
          goals_against: number;
          goals_for: number;
          lost: number;
          played: number;
          points: number;
          won: number;
        }[];
      };
      submit_fee_proof: {
        Args: { _invoice_id: string; _path: string };
        Returns: boolean;
      };
    };
    Enums: {
      app_role: "admin" | "pelatih" | "orang_tua";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      app_role: ["admin", "pelatih", "orang_tua"],
    },
  },
} as const;
