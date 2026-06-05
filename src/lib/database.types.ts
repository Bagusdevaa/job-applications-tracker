export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type ApplicationStatus =
  | "applied"
  | "screening"
  | "interview"
  | "offer"
  | "rejected"
  | "ghosted"
  | "withdrawn";

export type ApplicationSource = "email" | "manual";

export type EventType = "status_change" | "email_received" | "note";

export interface Database {
  public: {
    Tables: {
      users: {
        Row: {
          id: string;
          email: string;
          name: string | null;
          google_token: string | null;
          last_synced_at: string | null;
          created_at: string;
        };
        Insert: {
          id: string;
          email: string;
          name?: string | null;
          google_token?: string | null;
          last_synced_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          email?: string;
          name?: string | null;
          google_token?: string | null;
          last_synced_at?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      applications: {
        Row: {
          id: string;
          user_id: string;
          company_name: string;
          role_title: string | null;
          status: ApplicationStatus;
          source: ApplicationSource;
          job_url: string | null;
          applied_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          company_name: string;
          role_title?: string | null;
          status?: ApplicationStatus;
          source?: ApplicationSource;
          job_url?: string | null;
          applied_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          company_name?: string;
          role_title?: string | null;
          status?: ApplicationStatus;
          source?: ApplicationSource;
          job_url?: string | null;
          applied_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "applications_user_id_fkey";
            columns: ["user_id"];
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
        ];
      };
      application_events: {
        Row: {
          id: string;
          application_id: string;
          event_type: EventType;
          status: string | null;
          occurred_at: string;
        };
        Insert: {
          id?: string;
          application_id: string;
          event_type?: EventType;
          status?: string | null;
          occurred_at?: string;
        };
        Update: {
          id?: string;
          application_id?: string;
          event_type?: EventType;
          status?: string | null;
          occurred_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "application_events_application_id_fkey";
            columns: ["application_id"];
            referencedRelation: "applications";
            referencedColumns: ["id"];
          },
        ];
      };
      emails: {
        Row: {
          id: string;
          user_id: string;
          application_id: string | null;
          gmail_message_id: string;
          from_address: string | null;
          subject: string | null;
          parsed: boolean;
          received_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          application_id?: string | null;
          gmail_message_id: string;
          from_address?: string | null;
          subject?: string | null;
          parsed?: boolean;
          received_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          application_id?: string | null;
          gmail_message_id?: string;
          from_address?: string | null;
          subject?: string | null;
          parsed?: boolean;
          received_at?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "emails_user_id_fkey";
            columns: ["user_id"];
            referencedRelation: "users";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "emails_application_id_fkey";
            columns: ["application_id"];
            referencedRelation: "applications";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
