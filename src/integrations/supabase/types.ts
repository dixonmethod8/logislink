export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.17"
  }
  public: {
    Tables: {
      companies: {
        Row: {
          business_license_url: string | null
          city: string | null
          created_at: string
          id: string
          name: string
          owner_id: string
          phone: string | null
          status: Database["public"]["Enums"]["verification_status"]
          tin: string | null
          updated_at: string
        }
        Insert: {
          business_license_url?: string | null
          city?: string | null
          created_at?: string
          id?: string
          name: string
          owner_id: string
          phone?: string | null
          status?: Database["public"]["Enums"]["verification_status"]
          tin?: string | null
          updated_at?: string
        }
        Update: {
          business_license_url?: string | null
          city?: string | null
          created_at?: string
          id?: string
          name?: string
          owner_id?: string
          phone?: string | null
          status?: Database["public"]["Enums"]["verification_status"]
          tin?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      driver_profiles: {
        Row: {
          active_vehicle_id: string | null
          company_id: string | null
          created_at: string
          current_lat: number | null
          current_lng: number | null
          is_online: boolean
          last_ping: string | null
          license_number: string | null
          license_url: string | null
          rating: number
          status: Database["public"]["Enums"]["verification_status"]
          total_jobs: number
          updated_at: string
          user_id: string
          wallet_balance_tzs: number
        }
        Insert: {
          active_vehicle_id?: string | null
          company_id?: string | null
          created_at?: string
          current_lat?: number | null
          current_lng?: number | null
          is_online?: boolean
          last_ping?: string | null
          license_number?: string | null
          license_url?: string | null
          rating?: number
          status?: Database["public"]["Enums"]["verification_status"]
          total_jobs?: number
          updated_at?: string
          user_id: string
          wallet_balance_tzs?: number
        }
        Update: {
          active_vehicle_id?: string | null
          company_id?: string | null
          created_at?: string
          current_lat?: number | null
          current_lng?: number | null
          is_online?: boolean
          last_ping?: string | null
          license_number?: string | null
          license_url?: string | null
          rating?: number
          status?: Database["public"]["Enums"]["verification_status"]
          total_jobs?: number
          updated_at?: string
          user_id?: string
          wallet_balance_tzs?: number
        }
        Relationships: [
          {
            foreignKeyName: "driver_profiles_active_vehicle_id_fkey"
            columns: ["active_vehicle_id"]
            isOneToOne: false
            referencedRelation: "vehicles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "driver_profiles_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      handover_scans: {
        Row: {
          code: string | null
          created_at: string
          device_label: string | null
          id: string
          lat: number | null
          leg_id: string | null
          lng: number | null
          note: string | null
          scan_type: string
          scanned_by: string | null
          shipment_id: string
        }
        Insert: {
          code?: string | null
          created_at?: string
          device_label?: string | null
          id?: string
          lat?: number | null
          leg_id?: string | null
          lng?: number | null
          note?: string | null
          scan_type: string
          scanned_by?: string | null
          shipment_id: string
        }
        Update: {
          code?: string | null
          created_at?: string
          device_label?: string | null
          id?: string
          lat?: number | null
          leg_id?: string | null
          lng?: number | null
          note?: string | null
          scan_type?: string
          scanned_by?: string | null
          shipment_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "handover_scans_leg_id_fkey"
            columns: ["leg_id"]
            isOneToOne: false
            referencedRelation: "shipment_legs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "handover_scans_shipment_id_fkey"
            columns: ["shipment_id"]
            isOneToOne: false
            referencedRelation: "shipments"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          body: string | null
          created_at: string
          id: string
          kind: string
          link: string | null
          read: boolean
          sent_at: string | null
          sms_error: string | null
          sms_status: string
          sms_to: string | null
          title: string
          user_id: string
        }
        Insert: {
          body?: string | null
          created_at?: string
          id?: string
          kind?: string
          link?: string | null
          read?: boolean
          sent_at?: string | null
          sms_error?: string | null
          sms_status?: string
          sms_to?: string | null
          title: string
          user_id: string
        }
        Update: {
          body?: string | null
          created_at?: string
          id?: string
          kind?: string
          link?: string | null
          read?: boolean
          sent_at?: string | null
          sms_error?: string | null
          sms_status?: string
          sms_to?: string | null
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      payments: {
        Row: {
          amount_tzs: number
          checkout_url: string | null
          created_at: string
          customer_id: string
          id: string
          metadata: Json
          method: string
          provider: string | null
          provider_ref: string | null
          shipment_id: string | null
          status: Database["public"]["Enums"]["payment_status"]
          updated_at: string
        }
        Insert: {
          amount_tzs: number
          checkout_url?: string | null
          created_at?: string
          customer_id: string
          id?: string
          metadata?: Json
          method: string
          provider?: string | null
          provider_ref?: string | null
          shipment_id?: string | null
          status?: Database["public"]["Enums"]["payment_status"]
          updated_at?: string
        }
        Update: {
          amount_tzs?: number
          checkout_url?: string | null
          created_at?: string
          customer_id?: string
          id?: string
          metadata?: Json
          method?: string
          provider?: string | null
          provider_ref?: string | null
          shipment_id?: string | null
          status?: Database["public"]["Enums"]["payment_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payments_shipment_id_fkey"
            columns: ["shipment_id"]
            isOneToOne: false
            referencedRelation: "shipments"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          city: string | null
          created_at: string
          email: string | null
          full_name: string | null
          id: string
          national_id_number: string | null
          national_id_url: string | null
          phone: string | null
          signature_path: string | null
          updated_at: string
          verification: Database["public"]["Enums"]["verification_status"]
        }
        Insert: {
          avatar_url?: string | null
          city?: string | null
          created_at?: string
          email?: string | null
          full_name?: string | null
          id: string
          national_id_number?: string | null
          national_id_url?: string | null
          phone?: string | null
          signature_path?: string | null
          updated_at?: string
          verification?: Database["public"]["Enums"]["verification_status"]
        }
        Update: {
          avatar_url?: string | null
          city?: string | null
          created_at?: string
          email?: string | null
          full_name?: string | null
          id?: string
          national_id_number?: string | null
          national_id_url?: string | null
          phone?: string | null
          signature_path?: string | null
          updated_at?: string
          verification?: Database["public"]["Enums"]["verification_status"]
        }
        Relationships: []
      }
      quotes: {
        Row: {
          company_id: string | null
          created_at: string
          driver_id: string
          eta_minutes: number | null
          id: string
          message: string | null
          price_tzs: number
          shipment_id: string
          status: Database["public"]["Enums"]["quote_status"]
          updated_at: string
          vehicle_id: string | null
        }
        Insert: {
          company_id?: string | null
          created_at?: string
          driver_id: string
          eta_minutes?: number | null
          id?: string
          message?: string | null
          price_tzs: number
          shipment_id: string
          status?: Database["public"]["Enums"]["quote_status"]
          updated_at?: string
          vehicle_id?: string | null
        }
        Update: {
          company_id?: string | null
          created_at?: string
          driver_id?: string
          eta_minutes?: number | null
          id?: string
          message?: string | null
          price_tzs?: number
          shipment_id?: string
          status?: Database["public"]["Enums"]["quote_status"]
          updated_at?: string
          vehicle_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "quotes_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotes_shipment_id_fkey"
            columns: ["shipment_id"]
            isOneToOne: false
            referencedRelation: "shipments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quotes_vehicle_id_fkey"
            columns: ["vehicle_id"]
            isOneToOne: false
            referencedRelation: "vehicles"
            referencedColumns: ["id"]
          },
        ]
      }
      reviews: {
        Row: {
          comment: string | null
          communication: number | null
          created_at: string
          driver_id: string
          id: string
          punctuality: number | null
          rating: number
          reviewer_id: string
          safety: number | null
          shipment_id: string
        }
        Insert: {
          comment?: string | null
          communication?: number | null
          created_at?: string
          driver_id: string
          id?: string
          punctuality?: number | null
          rating: number
          reviewer_id: string
          safety?: number | null
          shipment_id: string
        }
        Update: {
          comment?: string | null
          communication?: number | null
          created_at?: string
          driver_id?: string
          id?: string
          punctuality?: number | null
          rating?: number
          reviewer_id?: string
          safety?: number | null
          shipment_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reviews_shipment_id_fkey"
            columns: ["shipment_id"]
            isOneToOne: false
            referencedRelation: "shipments"
            referencedColumns: ["id"]
          },
        ]
      }
      shipment_contracts: {
        Row: {
          cargo_description: string | null
          company_id: string | null
          created_at: string
          customer_id: string
          customer_name: string | null
          customer_signature: string | null
          customer_signed_at: string | null
          distance_km: number | null
          id: string
          price_tzs: number
          reference: string
          shipment_id: string
          status: string
          terms: string
          transporter_id: string | null
          transporter_name: string | null
          transporter_signature: string | null
          transporter_signed_at: string | null
          updated_at: string
        }
        Insert: {
          cargo_description?: string | null
          company_id?: string | null
          created_at?: string
          customer_id: string
          customer_name?: string | null
          customer_signature?: string | null
          customer_signed_at?: string | null
          distance_km?: number | null
          id?: string
          price_tzs: number
          reference: string
          shipment_id: string
          status?: string
          terms: string
          transporter_id?: string | null
          transporter_name?: string | null
          transporter_signature?: string | null
          transporter_signed_at?: string | null
          updated_at?: string
        }
        Update: {
          cargo_description?: string | null
          company_id?: string | null
          created_at?: string
          customer_id?: string
          customer_name?: string | null
          customer_signature?: string | null
          customer_signed_at?: string | null
          distance_km?: number | null
          id?: string
          price_tzs?: number
          reference?: string
          shipment_id?: string
          status?: string
          terms?: string
          transporter_id?: string | null
          transporter_name?: string | null
          transporter_signature?: string | null
          transporter_signed_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "shipment_contracts_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shipment_contracts_shipment_id_fkey"
            columns: ["shipment_id"]
            isOneToOne: true
            referencedRelation: "shipments"
            referencedColumns: ["id"]
          },
        ]
      }
      shipment_documents: {
        Row: {
          created_at: string
          document_type: string
          external_reference: string | null
          file_path: string | null
          id: string
          official_source: boolean
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          shipment_id: string
          status: string
          title: string
          updated_at: string
          uploaded_by: string
        }
        Insert: {
          created_at?: string
          document_type: string
          external_reference?: string | null
          file_path?: string | null
          id?: string
          official_source?: boolean
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          shipment_id: string
          status?: string
          title: string
          updated_at?: string
          uploaded_by: string
        }
        Update: {
          created_at?: string
          document_type?: string
          external_reference?: string | null
          file_path?: string | null
          id?: string
          official_source?: boolean
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          shipment_id?: string
          status?: string
          title?: string
          updated_at?: string
          uploaded_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "shipment_documents_shipment_id_fkey"
            columns: ["shipment_id"]
            isOneToOne: false
            referencedRelation: "shipments"
            referencedColumns: ["id"]
          },
        ]
      }
      shipment_legs: {
        Row: {
          company_id: string | null
          completed_at: string | null
          created_at: string
          distance_km: number | null
          from_label: string
          from_lat: number | null
          from_lng: number | null
          handover_code: string
          id: string
          mode: string
          price_tzs: number | null
          sequence: number
          shipment_id: string
          started_at: string | null
          status: string
          title: string | null
          to_label: string
          to_lat: number | null
          to_lng: number | null
          transporter_id: string | null
          updated_at: string
          vehicle_id: string | null
        }
        Insert: {
          company_id?: string | null
          completed_at?: string | null
          created_at?: string
          distance_km?: number | null
          from_label: string
          from_lat?: number | null
          from_lng?: number | null
          handover_code?: string
          id?: string
          mode?: string
          price_tzs?: number | null
          sequence: number
          shipment_id: string
          started_at?: string | null
          status?: string
          title?: string | null
          to_label: string
          to_lat?: number | null
          to_lng?: number | null
          transporter_id?: string | null
          updated_at?: string
          vehicle_id?: string | null
        }
        Update: {
          company_id?: string | null
          completed_at?: string | null
          created_at?: string
          distance_km?: number | null
          from_label?: string
          from_lat?: number | null
          from_lng?: number | null
          handover_code?: string
          id?: string
          mode?: string
          price_tzs?: number | null
          sequence?: number
          shipment_id?: string
          started_at?: string | null
          status?: string
          title?: string | null
          to_label?: string
          to_lat?: number | null
          to_lng?: number | null
          transporter_id?: string | null
          updated_at?: string
          vehicle_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "shipment_legs_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shipment_legs_shipment_id_fkey"
            columns: ["shipment_id"]
            isOneToOne: false
            referencedRelation: "shipments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shipment_legs_vehicle_id_fkey"
            columns: ["vehicle_id"]
            isOneToOne: false
            referencedRelation: "vehicles"
            referencedColumns: ["id"]
          },
        ]
      }
      shipment_requirements: {
        Row: {
          category: string
          created_at: string
          guidance: string | null
          id: string
          reviewed_at: string | null
          reviewed_by: string | null
          shipment_id: string
          source_label: string
          status: string
          title: string
          updated_at: string
        }
        Insert: {
          category?: string
          created_at?: string
          guidance?: string | null
          id?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          shipment_id: string
          source_label?: string
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          category?: string
          created_at?: string
          guidance?: string | null
          id?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          shipment_id?: string
          source_label?: string
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "shipment_requirements_shipment_id_fkey"
            columns: ["shipment_id"]
            isOneToOne: false
            referencedRelation: "shipments"
            referencedColumns: ["id"]
          },
        ]
      }
      shipments: {
        Row: {
          accepted_quote_id: string | null
          budget_tzs: number | null
          cargo_description: string
          created_at: string
          customer_id: string
          delivery_state: string
          dimensions: string | null
          distance_km: number | null
          documents_state: string
          driver_id: string | null
          dropoff_address: string
          dropoff_lat: number
          dropoff_lng: number
          duration_minutes: number | null
          id: string
          journey_type: string
          multi_leg: boolean
          payment_state: string
          photos: string[]
          pickup_address: string
          pickup_lat: number
          pickup_lng: number
          preferred_vehicle:
            | Database["public"]["Enums"]["vehicle_category"]
            | null
          price_tzs: number | null
          reference: string
          scheduled_for: string | null
          special_instructions: string | null
          status: Database["public"]["Enums"]["shipment_status"]
          tracking_code: string
          transport_state: string
          updated_at: string
          urgency: Database["public"]["Enums"]["urgency_level"]
          vehicle_id: string | null
          weight_kg: number | null
        }
        Insert: {
          accepted_quote_id?: string | null
          budget_tzs?: number | null
          cargo_description: string
          created_at?: string
          customer_id: string
          delivery_state?: string
          dimensions?: string | null
          distance_km?: number | null
          documents_state?: string
          driver_id?: string | null
          dropoff_address: string
          dropoff_lat: number
          dropoff_lng: number
          duration_minutes?: number | null
          id?: string
          journey_type?: string
          multi_leg?: boolean
          payment_state?: string
          photos?: string[]
          pickup_address: string
          pickup_lat: number
          pickup_lng: number
          preferred_vehicle?:
            | Database["public"]["Enums"]["vehicle_category"]
            | null
          price_tzs?: number | null
          reference?: string
          scheduled_for?: string | null
          special_instructions?: string | null
          status?: Database["public"]["Enums"]["shipment_status"]
          tracking_code?: string
          transport_state?: string
          updated_at?: string
          urgency?: Database["public"]["Enums"]["urgency_level"]
          vehicle_id?: string | null
          weight_kg?: number | null
        }
        Update: {
          accepted_quote_id?: string | null
          budget_tzs?: number | null
          cargo_description?: string
          created_at?: string
          customer_id?: string
          delivery_state?: string
          dimensions?: string | null
          distance_km?: number | null
          documents_state?: string
          driver_id?: string | null
          dropoff_address?: string
          dropoff_lat?: number
          dropoff_lng?: number
          duration_minutes?: number | null
          id?: string
          journey_type?: string
          multi_leg?: boolean
          payment_state?: string
          photos?: string[]
          pickup_address?: string
          pickup_lat?: number
          pickup_lng?: number
          preferred_vehicle?:
            | Database["public"]["Enums"]["vehicle_category"]
            | null
          price_tzs?: number | null
          reference?: string
          scheduled_for?: string | null
          special_instructions?: string | null
          status?: Database["public"]["Enums"]["shipment_status"]
          tracking_code?: string
          transport_state?: string
          updated_at?: string
          urgency?: Database["public"]["Enums"]["urgency_level"]
          vehicle_id?: string | null
          weight_kg?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "shipments_vehicle_id_fkey"
            columns: ["vehicle_id"]
            isOneToOne: false
            referencedRelation: "vehicles"
            referencedColumns: ["id"]
          },
        ]
      }
      tracking_events: {
        Row: {
          created_at: string
          driver_id: string | null
          id: string
          lat: number | null
          lng: number | null
          note: string | null
          shipment_id: string
          status: Database["public"]["Enums"]["shipment_status"] | null
        }
        Insert: {
          created_at?: string
          driver_id?: string | null
          id?: string
          lat?: number | null
          lng?: number | null
          note?: string | null
          shipment_id: string
          status?: Database["public"]["Enums"]["shipment_status"] | null
        }
        Update: {
          created_at?: string
          driver_id?: string | null
          id?: string
          lat?: number | null
          lng?: number | null
          note?: string | null
          shipment_id?: string
          status?: Database["public"]["Enums"]["shipment_status"] | null
        }
        Relationships: [
          {
            foreignKeyName: "tracking_events_shipment_id_fkey"
            columns: ["shipment_id"]
            isOneToOne: false
            referencedRelation: "shipments"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      vehicles: {
        Row: {
          capacity_kg: number | null
          category: Database["public"]["Enums"]["vehicle_category"]
          company_id: string | null
          created_at: string
          id: string
          insurance_url: string | null
          make: string | null
          model: string | null
          owner_id: string
          plate_number: string
          registration_url: string | null
          status: Database["public"]["Enums"]["verification_status"]
          updated_at: string
          year: number | null
        }
        Insert: {
          capacity_kg?: number | null
          category: Database["public"]["Enums"]["vehicle_category"]
          company_id?: string | null
          created_at?: string
          id?: string
          insurance_url?: string | null
          make?: string | null
          model?: string | null
          owner_id: string
          plate_number: string
          registration_url?: string | null
          status?: Database["public"]["Enums"]["verification_status"]
          updated_at?: string
          year?: number | null
        }
        Update: {
          capacity_kg?: number | null
          category?: Database["public"]["Enums"]["vehicle_category"]
          company_id?: string | null
          created_at?: string
          id?: string
          insurance_url?: string | null
          make?: string | null
          model?: string | null
          owner_id?: string
          plate_number?: string
          registration_url?: string | null
          status?: Database["public"]["Enums"]["verification_status"]
          updated_at?: string
          year?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "vehicles_company_id_fkey"
            columns: ["company_id"]
            isOneToOne: false
            referencedRelation: "companies"
            referencedColumns: ["id"]
          },
        ]
      }
      wallet_transactions: {
        Row: {
          amount_tzs: number
          balance_after: number | null
          created_at: string
          description: string | null
          id: string
          shipment_id: string | null
          type: string
          user_id: string
        }
        Insert: {
          amount_tzs: number
          balance_after?: number | null
          created_at?: string
          description?: string | null
          id?: string
          shipment_id?: string | null
          type: string
          user_id: string
        }
        Update: {
          amount_tzs?: number
          balance_after?: number | null
          created_at?: string
          description?: string | null
          id?: string
          shipment_id?: string | null
          type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wallet_transactions_shipment_id_fkey"
            columns: ["shipment_id"]
            isOneToOne: false
            referencedRelation: "shipments"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_shipment_party: {
        Args: { _shipment_id: string; _user_id: string }
        Returns: boolean
      }
      purge_stale_data: { Args: never; Returns: Json }
      push_notification: {
        Args: {
          _body: string
          _kind: string
          _link: string
          _title: string
          _user_id: string
        }
        Returns: undefined
      }
      review_shipment_document: {
        Args: { _decision: string; _document_id: string; _note: string }
        Returns: undefined
      }
    }
    Enums: {
      app_role: "customer" | "driver" | "company" | "admin"
      payment_status: "pending" | "processing" | "paid" | "failed" | "refunded"
      quote_status: "pending" | "accepted" | "rejected" | "withdrawn"
      shipment_status:
        | "draft"
        | "requested"
        | "quoted"
        | "assigned"
        | "picked_up"
        | "in_transit"
        | "delivered"
        | "cancelled"
      urgency_level: "standard" | "express" | "scheduled"
      vehicle_category:
        | "motorcycle"
        | "bajaji"
        | "mini_van"
        | "pickup"
        | "small_truck"
        | "medium_truck"
        | "heavy_truck"
        | "trailer"
        | "tipper_truck"
        | "fuel_tanker"
        | "refrigerated_truck"
        | "container_truck"
        | "low_bed_trailer"
        | "crane_truck"
        | "car_carrier"
        | "livestock_truck"
      verification_status: "unverified" | "pending" | "verified" | "rejected"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["customer", "driver", "company", "admin"],
      payment_status: ["pending", "processing", "paid", "failed", "refunded"],
      quote_status: ["pending", "accepted", "rejected", "withdrawn"],
      shipment_status: [
        "draft",
        "requested",
        "quoted",
        "assigned",
        "picked_up",
        "in_transit",
        "delivered",
        "cancelled",
      ],
      urgency_level: ["standard", "express", "scheduled"],
      vehicle_category: [
        "motorcycle",
        "bajaji",
        "mini_van",
        "pickup",
        "small_truck",
        "medium_truck",
        "heavy_truck",
        "trailer",
        "tipper_truck",
        "fuel_tanker",
        "refrigerated_truck",
        "container_truck",
        "low_bed_trailer",
        "crane_truck",
        "car_carrier",
        "livestock_truck",
      ],
      verification_status: ["unverified", "pending", "verified", "rejected"],
    },
  },
} as const
