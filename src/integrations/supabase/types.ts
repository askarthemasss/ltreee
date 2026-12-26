export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5";
  };
  public: {
    Tables: {
      embed_clicks: {
        Row: {
          created_at: string;
          id: string;
          layout: string;
          link_id: string;
          nonce: string | null;
          profile_id: string;
          theme: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          layout: string;
          link_id: string;
          nonce?: string | null;
          profile_id: string;
          theme: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          layout?: string;
          link_id?: string;
          nonce?: string | null;
          profile_id?: string;
          theme?: string;
        };
        Relationships: [
          {
            foreignKeyName: "embed_clicks_link_id_fkey";
            columns: ["link_id"];
            isOneToOne: false;
            referencedRelation: "links";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "embed_clicks_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "embed_clicks_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "public_profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      embed_views: {
        Row: {
          created_at: string;
          id: string;
          layout: string;
          nonce: string | null;
          profile_id: string;
          theme: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          layout: string;
          nonce?: string | null;
          profile_id: string;
          theme: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          layout?: string;
          nonce?: string | null;
          profile_id?: string;
          theme?: string;
        };
        Relationships: [
          {
            foreignKeyName: "embed_views_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "embed_views_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "public_profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      leaderboard_views: {
        Row: {
          created_at: string;
          id: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
        };
        Update: {
          created_at?: string;
          id?: string;
        };
        Relationships: [];
      };
      links: {
        Row: {
          created_at: string;
          display_order: number;
          id: string;
          is_active: boolean;
          is_private: boolean;
          platform: string;
          profile_id: string;
          title: string;
          updated_at: string;
          url: string;
        };
        Insert: {
          created_at?: string;
          display_order?: number;
          id?: string;
          is_active?: boolean;
          is_private?: boolean;
          platform?: string;
          profile_id: string;
          title: string;
          updated_at?: string;
          url: string;
        };
        Update: {
          created_at?: string;
          display_order?: number;
          id?: string;
          is_active?: boolean;
          is_private?: boolean;
          platform?: string;
          profile_id?: string;
          title?: string;
          updated_at?: string;
          url?: string;
        };
        Relationships: [
          {
            foreignKeyName: "links_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "links_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "public_profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          avatar_url: string | null;
          bio: string;
          created_at: string;
          display_name: string;
          email: string | null;
          id: string;
          is_published: boolean;
          location: string | null;
          phone: string | null;
          seo_description: string | null;
          seo_title: string | null;
          show_email: boolean;
          show_phone: boolean;
          updated_at: string;
          user_id: string;
          username: string;
          website_url: string | null;
        };
        Insert: {
          avatar_url?: string | null;
          bio?: string;
          created_at?: string;
          display_name?: string;
          email?: string | null;
          id?: string;
          is_published?: boolean;
          location?: string | null;
          phone?: string | null;
          seo_description?: string | null;
          seo_title?: string | null;
          show_email?: boolean;
          show_phone?: boolean;
          updated_at?: string;
          user_id: string;
          username: string;
          website_url?: string | null;
        };
        Update: {
          avatar_url?: string | null;
          bio?: string;
          created_at?: string;
          display_name?: string;
          email?: string | null;
          id?: string;
          is_published?: boolean;
          location?: string | null;
          phone?: string | null;
          seo_description?: string | null;
          seo_title?: string | null;
          show_email?: boolean;
          show_phone?: boolean;
          updated_at?: string;
          user_id?: string;
          username?: string;
          website_url?: string | null;
        };
        Relationships: [];
      };
      project_events: {
        Row: {
          created_at: string;
          id: string;
          kind: string;
          profile_id: string;
          project_id: string | null;
          project_title: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          kind: string;
          profile_id: string;
          project_id?: string | null;
          project_title?: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          kind?: string;
          profile_id?: string;
          project_id?: string | null;
          project_title?: string;
        };
        Relationships: [
          {
            foreignKeyName: "project_events_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "project_events_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "public_profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "project_events_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      project_vote_totals: {
        Row: {
          downvotes: number;
          project_id: string;
          score: number;
          updated_at: string;
          upvotes: number;
        };
        Insert: {
          downvotes?: number;
          project_id: string;
          score?: number;
          updated_at?: string;
          upvotes?: number;
        };
        Update: {
          downvotes?: number;
          project_id?: string;
          score?: number;
          updated_at?: string;
          upvotes?: number;
        };
        Relationships: [
          {
            foreignKeyName: "project_vote_totals_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: true;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      project_votes: {
        Row: {
          created_at: string;
          id: string;
          project_id: string;
          updated_at: string;
          value: number;
          voter_id: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          project_id: string;
          updated_at?: string;
          value: number;
          voter_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          project_id?: string;
          updated_at?: string;
          value?: number;
          voter_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "project_votes_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      projects: {
        Row: {
          cover_path: string | null;
          created_at: string;
          demo_url: string | null;
          description: string;
          display_order: number;
          id: string;
          is_visible: boolean;
          on_leaderboard: boolean;
          profile_id: string;
          repo_url: string | null;
          tags: string[];
          title: string;
          updated_at: string;
        };
        Insert: {
          cover_path?: string | null;
          created_at?: string;
          demo_url?: string | null;
          description?: string;
          display_order?: number;
          id?: string;
          is_visible?: boolean;
          on_leaderboard?: boolean;
          profile_id: string;
          repo_url?: string | null;
          tags?: string[];
          title: string;
          updated_at?: string;
        };
        Update: {
          cover_path?: string | null;
          created_at?: string;
          demo_url?: string | null;
          description?: string;
          display_order?: number;
          id?: string;
          is_visible?: boolean;
          on_leaderboard?: boolean;
          profile_id?: string;
          repo_url?: string | null;
          tags?: string[];
          title?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "projects_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "projects_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: false;
            referencedRelation: "public_profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      public_contacts: {
        Row: {
          email: string | null;
          phone: string | null;
          profile_id: string;
          updated_at: string;
        };
        Insert: {
          email?: string | null;
          phone?: string | null;
          profile_id: string;
          updated_at?: string;
        };
        Update: {
          email?: string | null;
          phone?: string | null;
          profile_id?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "public_contacts_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "public_contacts_profile_id_fkey";
            columns: ["profile_id"];
            isOneToOne: true;
            referencedRelation: "public_profiles";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      public_profiles: {
        Row: {
          avatar_url: string | null;
          bio: string | null;
          display_name: string | null;
          email: string | null;
          id: string | null;
          is_published: boolean | null;
          location: string | null;
          phone: string | null;
          seo_description: string | null;
          seo_title: string | null;
          user_id: string | null;
          username: string | null;
          website_url: string | null;
        };
        Relationships: [];
      };
    };
    Functions: {
      reserve_seo_generation: {
        Args: {
          p_user_id: string;
          p_user_limit: number;
          p_global_limit: number;
          p_global_concurrent: number;
        };
        Returns: Json;
      };
      finish_seo_generation: {
        Args: { p_id: string; p_user_id: string };
        Returns: boolean;
      };
      reorder_links: {
        Args: { p_profile_id: string; p_expected_ids: string[]; p_ordered_ids: string[] };
        Returns: undefined;
      };
      reorder_projects: {
        Args: { p_profile_id: string; p_expected_ids: string[]; p_ordered_ids: string[] };
        Returns: undefined;
      };
    };
    Enums: {
      [_ in never]: never;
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
  public: {
    Enums: {},
  },
} as const;
