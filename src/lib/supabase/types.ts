
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "bot_flags": {
                  Row: {
                    "created_at": string,"id": string,"internship_id": string,"is_demo": boolean,"type": Database["public"]['Enums']["identifier_type"],"value": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"internship_id": string,"is_demo"?: boolean,"type": Database["public"]['Enums']["identifier_type"],"value": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"internship_id"?: string,"is_demo"?: boolean,"type"?: Database["public"]['Enums']["identifier_type"],"value"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "bot_flags_internship_id_fkey"
      columns: ["internship_id"]
isOneToOne: false
      referencedRelation: "internships"
      referencedColumns: ["id"]
    }
                  ]
                },"checks": {
                  Row: {
                    "created_at": string,"id": string,"internship_id": string | null,"is_demo": boolean,"missing": NonNullable<Json>,"model_version": string,"reasons": NonNullable<Json>,"result": Database["public"]['Enums']["check_result"],"risk_score": number | null,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"internship_id"?: string | null,"is_demo"?: boolean,"missing"?: NonNullable<Json>,"model_version": string,"reasons"?: NonNullable<Json>,"result": Database["public"]['Enums']["check_result"],"risk_score"?: number | null,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"internship_id"?: string | null,"is_demo"?: boolean,"missing"?: NonNullable<Json>,"model_version"?: string,"reasons"?: NonNullable<Json>,"result"?: Database["public"]['Enums']["check_result"],"risk_score"?: number | null,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "checks_internship_id_fkey"
      columns: ["internship_id"]
isOneToOne: false
      referencedRelation: "internships"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "checks_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"identifier_reports": {
                  Row: {
                    "created_at": string,"id": string,"is_demo": boolean,"reporter_id": string,"scam_type": Database["public"]['Enums']["scam_type"],"type": Database["public"]['Enums']["identifier_type"],"value": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"is_demo"?: boolean,"reporter_id": string,"scam_type"?: Database["public"]['Enums']["scam_type"],"type": Database["public"]['Enums']["identifier_type"],"value": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"is_demo"?: boolean,"reporter_id"?: string,"scam_type"?: Database["public"]['Enums']["scam_type"],"type"?: Database["public"]['Enums']["identifier_type"],"value"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "identifier_reports_reporter_id_fkey"
      columns: ["reporter_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"internships": {
                  Row: {
                    "application_link": string,"charges_fee": Database["public"]['Enums']["charges_fee"],"company": string,"contact": string,"created_at": string,"deadline": string | null,"description": string,"fee_amount": number | null,"fee_reason": string | null,"field": string,"hidden_revision": number | null,"id": string,"is_demo": boolean,"is_paid": boolean | null,"last_check_id": string | null,"location": string,"mode": Database["public"]['Enums']["work_mode"] | null,"money_report_count": number,"poster_id": string,"revision": number,"role": string,"status": Database["public"]['Enums']["post_status"],"stipend": string,"times_hidden": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "application_link"?: string,"charges_fee": Database["public"]['Enums']["charges_fee"],"company"?: string,"contact"?: string,"created_at"?: string,"deadline"?: string | null,"description"?: string,"fee_amount"?: number | null,"fee_reason"?: string | null,"field"?: string,"hidden_revision"?: number | null,"id"?: string,"is_demo"?: boolean,"is_paid"?: boolean | null,"last_check_id"?: string | null,"location"?: string,"mode"?: Database["public"]['Enums']["work_mode"] | null,"money_report_count"?: number,"poster_id": string,"revision"?: number,"role"?: string,"status"?: Database["public"]['Enums']["post_status"],"stipend"?: string,"times_hidden"?: number,"updated_at"?: string
                  }
                  Update: {
                    "application_link"?: string,"charges_fee"?: Database["public"]['Enums']["charges_fee"],"company"?: string,"contact"?: string,"created_at"?: string,"deadline"?: string | null,"description"?: string,"fee_amount"?: number | null,"fee_reason"?: string | null,"field"?: string,"hidden_revision"?: number | null,"id"?: string,"is_demo"?: boolean,"is_paid"?: boolean | null,"last_check_id"?: string | null,"location"?: string,"mode"?: Database["public"]['Enums']["work_mode"] | null,"money_report_count"?: number,"poster_id"?: string,"revision"?: number,"role"?: string,"status"?: Database["public"]['Enums']["post_status"],"stipend"?: string,"times_hidden"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "internships_last_check_id_fkey"
      columns: ["last_check_id"]
isOneToOne: false
      referencedRelation: "checks"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "internships_poster_id_fkey"
      columns: ["poster_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"post_reports": {
                  Row: {
                    "amount": number | null,"created_at": string,"id": string,"internship_id": string,"is_demo": boolean,"reason": string,"reporter_id": string,"round": number,"stage": Database["public"]['Enums']["payment_stage"] | null,"type": Database["public"]['Enums']["report_type"],"upi_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "amount"?: number | null,"created_at"?: string,"id"?: string,"internship_id": string,"is_demo"?: boolean,"reason"?: string,"reporter_id": string,"round"?: number,"stage"?: Database["public"]['Enums']["payment_stage"] | null,"type": Database["public"]['Enums']["report_type"],"upi_id"?: string | null
                  }
                  Update: {
                    "amount"?: number | null,"created_at"?: string,"id"?: string,"internship_id"?: string,"is_demo"?: boolean,"reason"?: string,"reporter_id"?: string,"round"?: number,"stage"?: Database["public"]['Enums']["payment_stage"] | null,"type"?: Database["public"]['Enums']["report_type"],"upi_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "post_reports_internship_id_fkey"
      columns: ["internship_id"]
isOneToOne: false
      referencedRelation: "internships"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "post_reports_reporter_id_fkey"
      columns: ["reporter_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "branch": string,"created_at": string,"id": string,"is_demo": boolean,"name": string,"year": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "branch"?: string,"created_at"?: string,"id": string,"is_demo"?: boolean,"name": string,"year"?: number | null
                  }
                  Update: {
                    "branch"?: string,"created_at"?: string,"id"?: string,"is_demo"?: boolean,"name"?: string,"year"?: number | null
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "apply_check":
{ Args: { "p_identifiers": Json,"p_internship_id": string,"p_missing": Json,"p_model_version": string,"p_reasons": Json,"p_result": Database["public"]['Enums']["check_result"],"p_revision": number,"p_risk_score": number }; Returns: Database["public"]['Enums']["post_status"]
                           },
"match_identifiers":
{ Args: { "p_exclude_internship"?: string,"p_identifiers": Json }; Returns: {
              "in_blocked_post": boolean,"students": number,"type": Database["public"]['Enums']["identifier_type"],"value": string
            }[]
                           },
"set_allowed_email_domains":
{ Args: { "p_domains": (string)[] }; Returns: undefined
                           },
"use_check":
{ Args: { "p_user_id": string }; Returns: boolean
                           }
          }
          Enums: {
            "charges_fee": "no"|"yes"|"not_sure","check_result": "SCAM"|"CANT_SAY"|"MIGHT_BE_SCAM"|"GOOD_TO_GO","identifier_type": "upi"|"phone"|"url"|"email","payment_stage": "before_interview"|"after_interview"|"after_offer"|"after_joining","post_status": "draft"|"live"|"needs_info"|"blocked"|"hidden","report_type": "asked_for_money"|"fake_company"|"wrong_details"|"asked_for_otp"|"other","scam_type": "fake_internship"|"payment_request"|"otp_or_bank_details"|"phishing_link"|"other","work_mode": "remote"|"onsite"|"hybrid"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            "charges_fee": ["no", "yes", "not_sure"],"check_result": ["SCAM", "CANT_SAY", "MIGHT_BE_SCAM", "GOOD_TO_GO"],"identifier_type": ["upi", "phone", "url", "email"],"payment_stage": ["before_interview", "after_interview", "after_offer", "after_joining"],"post_status": ["draft", "live", "needs_info", "blocked", "hidden"],"report_type": ["asked_for_money", "fake_company", "wrong_details", "asked_for_otp", "other"],"scam_type": ["fake_internship", "payment_request", "otp_or_bank_details", "phishing_link", "other"],"work_mode": ["remote", "onsite", "hybrid"]
          }
        }
} as const
