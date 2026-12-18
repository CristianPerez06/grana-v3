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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      account_currencies: {
        Row: {
          account_id: string
          created_at: string
          currency_code: string
          id: string
          initial_balance: number
          initial_balance_date: string
          is_active: boolean
        }
        Insert: {
          account_id: string
          created_at?: string
          currency_code: string
          id?: string
          initial_balance?: number
          initial_balance_date?: string
          is_active?: boolean
        }
        Update: {
          account_id?: string
          created_at?: string
          currency_code?: string
          id?: string
          initial_balance?: number
          initial_balance_date?: string
          is_active?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "account_currencies_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "account_currencies_currency_code_fkey"
            columns: ["currency_code"]
            isOneToOne: false
            referencedRelation: "currencies"
            referencedColumns: ["code"]
          },
        ]
      }
      availability_reserve: {
        Row: {
          amount: number
          created_at: string
          currency_code: string
          date: string
          id: string
          user_id: string
        }
        Insert: {
          amount: number
          created_at?: string
          currency_code: string
          date: string
          id?: string
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          currency_code?: string
          date?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "availability_reserve_currency_code_fkey"
            columns: ["currency_code"]
            isOneToOne: false
            referencedRelation: "currencies"
            referencedColumns: ["code"]
          },
        ]
      }
      savings_purpose_allocation: {
        Row: {
          amount: number
          created_at: string
          currency_code: string
          date: string
          id: string
          purpose_id: string
          user_id: string
        }
        Insert: {
          amount: number
          created_at?: string
          currency_code: string
          date: string
          id?: string
          purpose_id: string
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          currency_code?: string
          date?: string
          id?: string
          purpose_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "savings_purpose_allocation_currency_code_fkey"
            columns: ["currency_code"]
            isOneToOne: false
            referencedRelation: "currencies"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "savings_purpose_allocation_purpose_id_fkey"
            columns: ["purpose_id"]
            isOneToOne: false
            referencedRelation: "savings_purpose"
            referencedColumns: ["id"]
          },
        ]
      }
      savings_purpose: {
        Row: {
          created_at: string
          icon: string | null
          id: string
          name: string
          user_id: string
        }
        Insert: {
          created_at?: string
          icon?: string | null
          id?: string
          name: string
          user_id: string
        }
        Update: {
          created_at?: string
          icon?: string | null
          id?: string
          name?: string
          user_id?: string
        }
        Relationships: []
      }
      accounts: {
        Row: {
          color_key: string | null
          created_at: string
          credit_limit: number | null
          digital_services_vat_rate: number | null
          gross_income_perception_rate: number | null
          icon_key: string | null
          id: string
          income_tax_perception_rate: number | null
          institution_id: string | null
          is_active: boolean
          name: string
          network_id: string | null
          other_network_name: string | null
          stamp_tax_rate: number | null
          type: Database["public"]["Enums"]["account_type"]
          usd_stamp_tax_rate: number | null
          user_id: string
        }
        Insert: {
          color_key?: string | null
          created_at?: string
          credit_limit?: number | null
          digital_services_vat_rate?: number | null
          gross_income_perception_rate?: number | null
          icon_key?: string | null
          id?: string
          income_tax_perception_rate?: number | null
          institution_id?: string | null
          is_active?: boolean
          name: string
          network_id?: string | null
          other_network_name?: string | null
          stamp_tax_rate?: number | null
          type: Database["public"]["Enums"]["account_type"]
          usd_stamp_tax_rate?: number | null
          user_id: string
        }
        Update: {
          color_key?: string | null
          created_at?: string
          credit_limit?: number | null
          digital_services_vat_rate?: number | null
          gross_income_perception_rate?: number | null
          icon_key?: string | null
          id?: string
          income_tax_perception_rate?: number | null
          institution_id?: string | null
          is_active?: boolean
          name?: string
          network_id?: string | null
          other_network_name?: string | null
          stamp_tax_rate?: number | null
          type?: Database["public"]["Enums"]["account_type"]
          usd_stamp_tax_rate?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "accounts_institution_id_fkey"
            columns: ["institution_id"]
            isOneToOne: false
            referencedRelation: "institutions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "accounts_network_id_fkey"
            columns: ["network_id"]
            isOneToOne: false
            referencedRelation: "card_networks"
            referencedColumns: ["id"]
          },
        ]
      }
      card_networks: {
        Row: {
          brand_color: string | null
          display_order: number
          id: string
          is_active: boolean
          name: string
          slug: string
        }
        Insert: {
          brand_color?: string | null
          display_order?: number
          id?: string
          is_active?: boolean
          name: string
          slug: string
        }
        Update: {
          brand_color?: string | null
          display_order?: number
          id?: string
          is_active?: boolean
          name?: string
          slug?: string
        }
        Relationships: []
      }
      card_periods: {
        Row: {
          account_id: string
          created_at: string
          due_date: string
          end_date: string
          id: string
          is_estimated: boolean
          start_date: string
        }
        Insert: {
          account_id: string
          created_at?: string
          due_date: string
          end_date: string
          id?: string
          is_estimated?: boolean
          start_date: string
        }
        Update: {
          account_id?: string
          created_at?: string
          due_date?: string
          end_date?: string
          id?: string
          is_estimated?: boolean
          start_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "card_periods_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      categories: {
        Row: {
          canonical_name: string
          color: string | null
          created_at: string
          household_id: string | null
          icon: string | null
          id: string
          is_active: boolean
          name: string
          type: string
          user_id: string | null
        }
        Insert: {
          canonical_name: string
          color?: string | null
          created_at?: string
          household_id?: string | null
          icon?: string | null
          id?: string
          is_active?: boolean
          name: string
          type: string
          user_id?: string | null
        }
        Update: {
          canonical_name?: string
          color?: string | null
          created_at?: string
          household_id?: string | null
          icon?: string | null
          id?: string
          is_active?: boolean
          name?: string
          type?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "categories_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "household"
            referencedColumns: ["id"]
          },
        ]
      }
      currencies: {
        Row: {
          code: string
          is_active: boolean
          name: string
          symbol: string
        }
        Insert: {
          code: string
          is_active?: boolean
          name: string
          symbol: string
        }
        Update: {
          code?: string
          is_active?: boolean
          name?: string
          symbol?: string
        }
        Relationships: []
      }
      household: {
        Row: {
          created_at: string
          created_by: string
          default_split: Json
          id: string
          is_active: boolean
          name: string
        }
        Insert: {
          created_at?: string
          created_by: string
          default_split?: Json
          id?: string
          is_active?: boolean
          name: string
        }
        Update: {
          created_at?: string
          created_by?: string
          default_split?: Json
          id?: string
          is_active?: boolean
          name?: string
        }
        Relationships: []
      }
      household_invite: {
        Row: {
          code: string
          created_at: string
          expires_at: string
          household_id: string
          id: string
          invited_by: string
          used_at: string | null
          used_by: string | null
        }
        Insert: {
          code: string
          created_at?: string
          expires_at: string
          household_id: string
          id?: string
          invited_by: string
          used_at?: string | null
          used_by?: string | null
        }
        Update: {
          code?: string
          created_at?: string
          expires_at?: string
          household_id?: string
          id?: string
          invited_by?: string
          used_at?: string | null
          used_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "household_invite_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "household"
            referencedColumns: ["id"]
          },
        ]
      }
      household_member: {
        Row: {
          household_id: string
          id: string
          joined_at: string
          user_id: string
        }
        Insert: {
          household_id: string
          id?: string
          joined_at?: string
          user_id: string
        }
        Update: {
          household_id?: string
          id?: string
          joined_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "household_member_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "household"
            referencedColumns: ["id"]
          },
        ]
      }
      institutions: {
        Row: {
          brand_color: string | null
          country: string
          icon_type: string | null
          id: string
          is_active: boolean
          name: string
          slug: string
          user_id: string | null
        }
        Insert: {
          brand_color?: string | null
          country?: string
          icon_type?: string | null
          id?: string
          is_active?: boolean
          name: string
          slug: string
          user_id?: string | null
        }
        Update: {
          brand_color?: string | null
          country?: string
          icon_type?: string | null
          id?: string
          is_active?: boolean
          name?: string
          slug?: string
          user_id?: string | null
        }
        Relationships: []
      }
      period_payment_charges: {
        Row: {
          created_at: string
          id: string
          kind: string
          payment_group_id: string
          period_id: string
          transaction_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          kind: string
          payment_group_id: string
          period_id: string
          transaction_id: string
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          payment_group_id?: string
          period_id?: string
          transaction_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "period_payment_charges_period_id_fkey"
            columns: ["period_id"]
            isOneToOne: false
            referencedRelation: "card_periods"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "period_payment_charges_transaction_id_fkey"
            columns: ["transaction_id"]
            isOneToOne: true
            referencedRelation: "transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      period_payments: {
        Row: {
          created_at: string
          fx_rate_to_ars: number | null
          id: string
          payment_group_id: string
          period_id: string
          settlement_known: boolean
          settles_amount: number | null
          settles_currency: string | null
          stamp_tax_link_known: boolean
          stamp_tax_transaction_id: string | null
          transaction_id: string
        }
        Insert: {
          created_at?: string
          fx_rate_to_ars?: number | null
          id?: string
          payment_group_id?: string
          period_id: string
          settlement_known?: boolean
          settles_amount?: number | null
          settles_currency?: string | null
          stamp_tax_link_known?: boolean
          stamp_tax_transaction_id?: string | null
          transaction_id: string
        }
        Update: {
          created_at?: string
          fx_rate_to_ars?: number | null
          id?: string
          payment_group_id?: string
          period_id?: string
          settlement_known?: boolean
          settles_amount?: number | null
          settles_currency?: string | null
          stamp_tax_link_known?: boolean
          stamp_tax_transaction_id?: string | null
          transaction_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "period_payments_period_id_fkey"
            columns: ["period_id"]
            isOneToOne: false
            referencedRelation: "card_periods"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "period_payments_settles_currency_fkey"
            columns: ["settles_currency"]
            isOneToOne: false
            referencedRelation: "currencies"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "period_payments_stamp_tax_transaction_id_fkey"
            columns: ["stamp_tax_transaction_id"]
            isOneToOne: false
            referencedRelation: "transactions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "period_payments_transaction_id_fkey"
            columns: ["transaction_id"]
            isOneToOne: false
            referencedRelation: "transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          email: string
          financial_timezone: string
          full_name: string
          id: string
          onboarding_completed_at: string | null
        }
        Insert: {
          created_at?: string
          email: string
          financial_timezone?: string
          full_name: string
          id: string
          onboarding_completed_at?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          financial_timezone?: string
          full_name?: string
          id?: string
          onboarding_completed_at?: string | null
        }
        Relationships: []
      }
      recurrence_instances: {
        Row: {
          account_id: string
          amount: number
          category_id: string | null
          confirmed_transaction_id: string | null
          created_at: string
          currency_code: string
          description: string | null
          due_date: string | null
          due_date_is_unknown: boolean
          household_id: string | null
          id: string
          linked_conversion: boolean
          recurrence_id: string
          resolution_kind: string | null
          resolved_at: string | null
          scheduled_date: string
          split: Json | null
          status: string
          subcategory_id: string | null
          transfer_destination_account_id: string | null
          user_id: string
        }
        Insert: {
          account_id: string
          amount: number
          category_id?: string | null
          confirmed_transaction_id?: string | null
          created_at?: string
          currency_code: string
          description?: string | null
          due_date?: string | null
          due_date_is_unknown?: boolean
          household_id?: string | null
          id?: string
          linked_conversion?: boolean
          recurrence_id: string
          resolution_kind?: string | null
          resolved_at?: string | null
          scheduled_date: string
          split?: Json | null
          status?: string
          subcategory_id?: string | null
          transfer_destination_account_id?: string | null
          user_id: string
        }
        Update: {
          account_id?: string
          amount?: number
          category_id?: string | null
          confirmed_transaction_id?: string | null
          created_at?: string
          currency_code?: string
          description?: string | null
          due_date?: string | null
          due_date_is_unknown?: boolean
          household_id?: string | null
          id?: string
          linked_conversion?: boolean
          recurrence_id?: string
          resolution_kind?: string | null
          resolved_at?: string | null
          scheduled_date?: string
          split?: Json | null
          status?: string
          subcategory_id?: string | null
          transfer_destination_account_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "recurrence_instances_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recurrence_instances_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recurrence_instances_confirmed_transaction_id_fkey"
            columns: ["confirmed_transaction_id"]
            isOneToOne: false
            referencedRelation: "transactions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recurrence_instances_currency_code_fkey"
            columns: ["currency_code"]
            isOneToOne: false
            referencedRelation: "currencies"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "recurrence_instances_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "household"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recurrence_instances_recurrence_id_fkey"
            columns: ["recurrence_id"]
            isOneToOne: false
            referencedRelation: "recurrences"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recurrence_instances_subcategory_id_fkey"
            columns: ["subcategory_id"]
            isOneToOne: false
            referencedRelation: "subcategories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recurrence_instances_transfer_destination_account_id_fkey"
            columns: ["transfer_destination_account_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      recurrence_pauses: {
        Row: {
          created_at: string
          id: string
          paused_from: string
          recurrence_id: string
          resumed_at: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          paused_from: string
          recurrence_id: string
          resumed_at?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          paused_from?: string
          recurrence_id?: string
          resumed_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "recurrence_pauses_recurrence_fk"
            columns: ["recurrence_id", "user_id"]
            isOneToOne: false
            referencedRelation: "recurrences"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      recurrence_schedule_versions: {
        Row: {
          anchor_date: string
          created_at: string
          effective_from: string
          effective_until: string | null
          id: string
          interval_count: number
          interval_unit: string
          is_assumed: boolean
          recurrence_id: string
          user_id: string
        }
        Insert: {
          anchor_date: string
          created_at?: string
          effective_from: string
          effective_until: string | null
          id?: string
          interval_count: number
          interval_unit: string
          is_assumed?: boolean
          recurrence_id: string
          user_id: string
        }
        Update: {
          anchor_date?: string
          created_at?: string
          effective_from?: string
          effective_until?: string | null
          id?: string
          interval_count?: number
          interval_unit?: string
          is_assumed?: boolean
          recurrence_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "recurrence_schedule_versions_recurrence_fk"
            columns: ["recurrence_id", "user_id"]
            isOneToOne: false
            referencedRelation: "recurrences"
            referencedColumns: ["id", "user_id"]
          },
        ]
      }
      recurrence_suggestion_dismissals: {
        Row: {
          created_at: string
          fingerprint: string
          id: string
          reason: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          fingerprint: string
          id?: string
          reason?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          fingerprint?: string
          id?: string
          reason?: string | null
          user_id?: string
        }
        Relationships: []
      }
      recurrences: {
        Row: {
          account_id: string
          amount: number
          category_id: string | null
          created_at: string
          created_from_transaction_id: string | null
          currency_code: string
          default_split: Json | null
          description: string | null
          end_date: string | null
          frequency: string
          household_id: string | null
          id: string
          interval_count: number
          interval_unit: string
          last_generated_date: string | null
          max_occurrences: number | null
          movement_type: string
          reconstruct_from: string
          schedule_effective_from: string
          schedule_positions_before: number
          seed_occurrence_date: string | null
          start_date: string
          status: string
          subcategory_id: string | null
          transfer_destination_account_id: string | null
          user_id: string
        }
        Insert: {
          account_id: string
          amount: number
          category_id?: string | null
          created_at?: string
          created_from_transaction_id?: string | null
          currency_code: string
          default_split?: Json | null
          description?: string | null
          end_date?: string | null
          frequency: string
          household_id?: string | null
          id?: string
          interval_count?: number
          interval_unit?: string
          last_generated_date?: string | null
          max_occurrences?: number | null
          movement_type: string
          reconstruct_from?: string
          schedule_effective_from?: string
          schedule_positions_before?: number
          seed_occurrence_date?: string | null
          start_date: string
          status?: string
          subcategory_id?: string | null
          transfer_destination_account_id?: string | null
          user_id: string
        }
        Update: {
          account_id?: string
          amount?: number
          category_id?: string | null
          created_at?: string
          created_from_transaction_id?: string | null
          currency_code?: string
          default_split?: Json | null
          description?: string | null
          end_date?: string | null
          frequency?: string
          household_id?: string | null
          id?: string
          interval_count?: number
          interval_unit?: string
          last_generated_date?: string | null
          max_occurrences?: number | null
          movement_type?: string
          reconstruct_from?: string
          schedule_effective_from?: string
          schedule_positions_before?: number
          seed_occurrence_date?: string | null
          start_date?: string
          status?: string
          subcategory_id?: string | null
          transfer_destination_account_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "recurrences_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recurrences_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recurrences_created_from_transaction_id_fkey"
            columns: ["created_from_transaction_id"]
            isOneToOne: false
            referencedRelation: "transactions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recurrences_currency_code_fkey"
            columns: ["currency_code"]
            isOneToOne: false
            referencedRelation: "currencies"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "recurrences_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "household"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recurrences_subcategory_id_fkey"
            columns: ["subcategory_id"]
            isOneToOne: false
            referencedRelation: "subcategories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recurrences_transfer_destination_account_id_fkey"
            columns: ["transfer_destination_account_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      settlement: {
        Row: {
          amount: number
          created_at: string
          currency_code: string
          household_id: string
          id: string
          payer_id: string
          payer_movement_id: string
          receiver_id: string
          receiver_movement_id: string | null
          resolved_at: string | null
          reversed_at: string | null
          reverses_settlement_id: string | null
          status: string
        }
        Insert: {
          amount: number
          created_at?: string
          currency_code: string
          household_id: string
          id?: string
          payer_id: string
          payer_movement_id: string
          receiver_id: string
          receiver_movement_id?: string | null
          resolved_at?: string | null
          reversed_at?: string | null
          reverses_settlement_id?: string | null
          status?: string
        }
        Update: {
          amount?: number
          created_at?: string
          currency_code?: string
          household_id?: string
          id?: string
          payer_id?: string
          payer_movement_id?: string
          receiver_id?: string
          receiver_movement_id?: string | null
          resolved_at?: string | null
          reversed_at?: string | null
          reverses_settlement_id?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "settlement_currency_code_fkey"
            columns: ["currency_code"]
            isOneToOne: false
            referencedRelation: "currencies"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "settlement_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "household"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "settlement_payer_movement_id_fkey"
            columns: ["payer_movement_id"]
            isOneToOne: false
            referencedRelation: "transactions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "settlement_receiver_movement_id_fkey"
            columns: ["receiver_movement_id"]
            isOneToOne: false
            referencedRelation: "transactions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "settlement_reverses_settlement_id_fkey"
            columns: ["reverses_settlement_id"]
            isOneToOne: false
            referencedRelation: "settlement"
            referencedColumns: ["id"]
          },
        ]
      }
      shared_expense_split: {
        Row: {
          amount_assigned: number
          created_at: string
          household_id: string
          id: string
          percentage: number
          transaction_id: string
          user_id: string
        }
        Insert: {
          amount_assigned: number
          created_at?: string
          household_id: string
          id?: string
          percentage: number
          transaction_id: string
          user_id: string
        }
        Update: {
          amount_assigned?: number
          created_at?: string
          household_id?: string
          id?: string
          percentage?: number
          transaction_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "shared_expense_split_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "household"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "shared_expense_split_transaction_id_fkey"
            columns: ["transaction_id"]
            isOneToOne: false
            referencedRelation: "transactions"
            referencedColumns: ["id"]
          },
        ]
      }
      subcategories: {
        Row: {
          canonical_name: string
          category_id: string
          created_at: string
          household_id: string | null
          id: string
          is_active: boolean
          name: string
          user_id: string | null
        }
        Insert: {
          canonical_name: string
          category_id: string
          created_at?: string
          household_id?: string | null
          id?: string
          is_active?: boolean
          name: string
          user_id?: string | null
        }
        Update: {
          canonical_name?: string
          category_id?: string
          created_at?: string
          household_id?: string | null
          id?: string
          is_active?: boolean
          name?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "subcategories_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subcategories_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "household"
            referencedColumns: ["id"]
          },
        ]
      }
      transactions: {
        Row: {
          account_id: string | null
          amount: number
          cancelled_at: string | null
          card_period_id: string | null
          category_id: string | null
          created_at: string
          currency_code: string
          date: string
          description: string | null
          destination_amount: number | null
          destination_currency: string | null
          due_date: string | null
          estimated_amount: number | null
          fx_rate_to_ars: number | null
          household_id: string | null
          id: string
          installment_n: number | null
          installments_total: number | null
          is_parent: boolean
          is_shared: boolean
          linked_transaction_id: string | null
          parent_id: string | null
          received_at: string | null
          reimbursement_target: string | null
          settlement_direction: string | null
          status: string | null
          subcategory_id: string | null
          transfer_destination_account_id: string | null
          type: Database["public"]["Enums"]["transaction_type"]
          user_id: string
        }
        Insert: {
          account_id?: string | null
          amount: number
          cancelled_at?: string | null
          card_period_id?: string | null
          category_id?: string | null
          created_at?: string
          currency_code: string
          date: string
          description?: string | null
          destination_amount?: number | null
          destination_currency?: string | null
          due_date?: string | null
          estimated_amount?: number | null
          fx_rate_to_ars?: number | null
          household_id?: string | null
          id?: string
          installment_n?: number | null
          installments_total?: number | null
          is_parent?: boolean
          is_shared?: boolean
          linked_transaction_id?: string | null
          parent_id?: string | null
          received_at?: string | null
          reimbursement_target?: string | null
          settlement_direction?: string | null
          status?: string | null
          subcategory_id?: string | null
          transfer_destination_account_id?: string | null
          type: Database["public"]["Enums"]["transaction_type"]
          user_id: string
        }
        Update: {
          account_id?: string | null
          amount?: number
          cancelled_at?: string | null
          card_period_id?: string | null
          category_id?: string | null
          created_at?: string
          currency_code?: string
          date?: string
          description?: string | null
          destination_amount?: number | null
          destination_currency?: string | null
          due_date?: string | null
          estimated_amount?: number | null
          fx_rate_to_ars?: number | null
          household_id?: string | null
          id?: string
          installment_n?: number | null
          installments_total?: number | null
          is_parent?: boolean
          is_shared?: boolean
          linked_transaction_id?: string | null
          parent_id?: string | null
          received_at?: string | null
          reimbursement_target?: string | null
          settlement_direction?: string | null
          status?: string | null
          subcategory_id?: string | null
          transfer_destination_account_id?: string | null
          type?: Database["public"]["Enums"]["transaction_type"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "transactions_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_card_period_id_fkey"
            columns: ["card_period_id"]
            isOneToOne: false
            referencedRelation: "card_periods"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_currency_code_fkey"
            columns: ["currency_code"]
            isOneToOne: false
            referencedRelation: "currencies"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "transactions_destination_currency_fkey"
            columns: ["destination_currency"]
            isOneToOne: false
            referencedRelation: "currencies"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "transactions_household_id_fkey"
            columns: ["household_id"]
            isOneToOne: false
            referencedRelation: "household"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_linked_transaction_id_fkey"
            columns: ["linked_transaction_id"]
            isOneToOne: false
            referencedRelation: "transactions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "transactions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_subcategory_id_fkey"
            columns: ["subcategory_id"]
            isOneToOne: false
            referencedRelation: "subcategories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_transfer_destination_account_id_fkey"
            columns: ["transfer_destination_account_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      // 0007_receipt_scan_daily_cap: the receipt reader's daily count. The app
      // may read its own rows; writes only through claim_receipt_scan().
      receipt_scan_usage: {
        Row: {
          day: string
          reads: number
          user_id: string
        }
        Insert: {
          day: string
          reads: number
          user_id: string
        }
        Update: {
          day?: string
          reads?: number
          user_id?: string
        }
        Relationships: []
      }
      user_guidance_events: {
        Row: {
          completed_at: string | null
          created_at: string | null
          dismissed_at: string | null
          guidance_id: string
          id: string
          metadata: Json | null
          seen_at: string | null
          updated_at: string | null
          user_id: string
        }
        Insert: {
          completed_at?: string | null
          created_at?: string | null
          dismissed_at?: string | null
          guidance_id: string
          id?: string
          metadata?: Json | null
          seen_at?: string | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string | null
          dismissed_at?: string | null
          guidance_id?: string
          id?: string
          metadata?: Json | null
          seen_at?: string | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_guidance_events_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      // 0001_baseline (Neon): who the database sees, and the first-sign-in bootstrap.
      current_user_id: { Args: never; Returns: string | null }
      ensure_user_bootstrap: { Args: never; Returns: undefined }
      // 0007_receipt_scan_daily_cap: spends one of today's 5 reads; false when none are left.
      claim_receipt_scan: { Args: never; Returns: boolean }
      confirm_settlement: {
        Args: { p_account_id: string; p_date: string; p_settlement_id: string }
        Returns: undefined
      }
      recurrence_positions_spent: {
        Args: {
          p_id: string
          p_today: string
        }
        Returns: number
      }
      recurrence_calendar_around: {
        Args: {
          p_id: string
          p_date: string
          p_before?: number
          p_after?: number
        }
        Returns: {
          is_occurrence: boolean
          lo: string
          hi: string
        }[]
      }
      recurrence_admits_occurrence: {
        Args: {
          p_id: string
          p_date: string
        }
        Returns: string | null
      }
      recurrence_link_candidates: {
        Args: {
          p_recurrence_id: string
          p_due_date: string
          p_widen?: boolean
        }
        Returns: {
          id: string
          date: string
          amount: number
          currency_code: string
          account_id: string | null
          description: string | null
          category_id: string | null
          is_shared: boolean
          needs_conversion: boolean
        }[]
      }
      recurrence_link_movement: {
        Args: {
          p_recurrence_id: string
          p_due_date: string
          p_transaction_id: string
          p_confirm_conversion?: boolean
        }
        Returns: string
      }
      recurrence_unlink_movement: {
        Args: {
          p_instance_id: string
        }
        Returns: undefined
      }
      recurrence_positions_spent_batch: {
        Args: {
          p_ids: string[]
          p_today: string
        }
        Returns: {
          recurrence_id: string
          positions_spent: number
        }[]
      }
      recurrence_candidate_effective_dates: {
        Args: {
          p_anchor: string
          p_interval_count: number
          p_interval_unit: string
          p_from: string
          p_end_date?: string | null
          p_remaining?: number | null
        }
        Returns: { effective_from: string }[]
      }
      update_recurrence_schedule: {
        Args: {
          p_id: string
          p_patch: Json
          p_schedule_effective_from?: string | null
        }
        Returns: undefined
      }
      delete_movement_unlinking_seed: {
        Args: { p_transaction_id: string }
        Returns: undefined
      }
      get_account_balance_sums: {
        Args: { p_account_ids?: string[]; p_today?: string }
        Returns: {
          account_id: string
          currency_code: string
          net: number
        }[]
      }
      get_available_sums: {
        Args: { p_today?: string }
        Returns: {
          accounts_net: number
          available: number
          currency_code: string
          reserved: number
        }[]
      }
      get_household_member_profiles: {
        Args: never
        Returns: {
          full_name: string
          id: string
        }[]
      }
      get_movements_page: {
        Args: { p_filters?: Json; p_limit?: number; p_offset?: number }
        Returns: Json[]
      }
      // 0005: counts what get_movements_page lists for the same filters.
      count_movements: { Args: { p_filters?: Json }; Returns: number }
      get_owned_account_ids: { Args: never; Returns: string[] }
      get_purpose_sums: {
        Args: { p_today?: string }
        Returns: {
          currency_code: string
          purpose_icon: string | null
          purpose_id: string | null
          purpose_name: string | null
          reserved: number
        }[]
      }
      get_reserve_flow_sums: {
        Args: { p_from: string; p_to: string; p_today?: string }
        Returns: {
          currency_code: string
          reserved_net: number
        }[]
      }
      is_household_member: {
        Args: { p_household_id: string }
        Returns: boolean
      }
      join_household_by_code: { Args: { p_code: string }; Returns: string }
      register_settlement: {
        Args: {
          p_account_id: string
          p_amount: number
          p_currency: string
          p_date: string
        }
        Returns: string
      }
      write_reserve: {
        Args: {
          p_amount: number
          p_currency: string
          p_date: string
          p_purpose_id?: string | null
        }
        Returns: string
      }
      reverse_settlement: {
        Args: { p_settlement_id: string }
        Returns: undefined
      }
      /** 0073 — las liquidaciones vigentes que cubren a un movimiento, con permisos elevados. */
      settlements_blocking_movement: {
        Args: { p_transaction_id: string }
        Returns: {
          id: string
          status: string
          payer_id: string
        }[]
      }
      card_period_pending: {
        Args: { p_period_id: string }
        Returns: {
          currency_code: string
          total: number
          paid: number
          pending: number
        }[]
      }
      confirm_running_cycle: {
        Args: {
          p_period_id: string
          p_next_end_date: string
          p_next_due_date: string
          p_plan: Json
          p_projected_end: string
          p_projected_due: string
          p_expected: Json
        }
        Returns: Json
      }
      pay_card_period_legs: {
        Args:
          | {
              p_period_id: string
              p_payments: Json
              p_today: string
              p_charges: Json
            }
          | {
              p_period_id: string
              p_payments: Json
              p_today: string
              p_stamp_tax_amount?: number
            }
        Returns: Json
      }
      revert_card_period_payment: {
        Args: { p_period_id: string; p_group_id?: string }
        Returns: Json
      }
      detach_household_classifications: { Args: { p_household_id: string }; Returns: number }
      unshare_movement: { Args: { p_root_id: string }; Returns: undefined }
    }
    Enums: {
      account_type: "cash" | "bank" | "credit"
      transaction_type:
        | "income"
        | "expense"
        | "transfer"
        | "adjustment"
        | "exchange"
        | "reimbursement"
        | "settlement"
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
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
      account_type: ["cash", "bank", "credit"],
      transaction_type: [
        "income",
        "expense",
        "transfer",
        "adjustment",
        "exchange",
        "reimbursement",
        "settlement",
      ],
    },
  },
} as const
