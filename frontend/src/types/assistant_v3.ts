/**
 * frontend/src/types/assistant_v3.ts
 * =================================
 * TypeScript type definitions for FoodVision AI Phase 6E:
 * Multimodal Food Intelligence Assistant.
 */

export type AssistantMessageRole = 'user' | 'assistant' | 'system';

export interface ChatMessage {
  role: AssistantMessageRole;
  content: string;
  timestamp?: number;
}

export interface GroundedReferenceItem {
  entity_type: string;
  entity_name: string;
  value?: string | null;
  provenance?: string | null;
}

export interface AssistantProviderMetadata {
  provider_name: string;
  provider_type: 'local' | 'external';
  model?: string | null;
  is_external: boolean;
  privacy_disclosure: string;
  latency_ms: number;
  grounded_data_points: number;
}

export interface AssistantContextInput {
  dish_name?: string | null;
  raw_class?: string | null;
  dish_confidence?: number | null;
  is_low_confidence?: boolean | null;
  top_predictions?: Array<{ class_name: string; confidence: number }> | null;
  portion_mass_g?: number | null;
  portion_is_user_confirmed?: boolean | null;
  portion_reference_object?: string | null;
  portion_uncertainty_range?: [number, number] | null;
  calories_kcal?: number | null;
  protein_g?: number | null;
  carbs_g?: number | null;
  fat_g?: number | null;
  fiber_g?: number | null;
  sodium_mg?: number | null;
  incomplete_nutrients?: string[] | null;
  visually_detected_ingredients?: string[] | null;
  recipe_inferred_ingredients?: string[] | null;
  potential_allergens?: string[] | null;
  dietary_profile?: Record<string, boolean | null> | null;
  multi_food_items?: Array<{ label?: string; class_name?: string; confidence?: number }> | null;
  user_daily_target_calories?: number | null;
}

export interface AssistantChatRequest {
  message: string;
  conversation_id?: string | null;
  context?: AssistantContextInput | null;
  include_user_context?: boolean;
}

export interface AssistantChatResponse {
  success: boolean;
  conversation_id: string;
  reply: string;
  grounded_references: GroundedReferenceItem[];
  uncertainty_notes: string[];
  disclaimers: string[];
  provider_metadata: AssistantProviderMetadata;
}

export interface AssistantResetRequest {
  conversation_id: string;
}

export interface AssistantResetResponse {
  success: boolean;
  conversation_id: string;
  message: string;
}

export interface AssistantStatusResponse {
  provider_name: string;
  provider_type: 'local' | 'external';
  is_external: boolean;
  model?: string | null;
  privacy_disclosure: string;
  capabilities: string[];
  external_configured: boolean;
}

