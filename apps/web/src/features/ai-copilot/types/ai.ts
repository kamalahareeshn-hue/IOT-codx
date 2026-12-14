export type AiCapability =
  | 'generate_circuit'
  | 'auto_wire'
  | 'debug_circuit'
  | 'generate_code'
  | 'debug_code';

export interface AiEndpoint {
  componentId: string;
  pin: string;
}

export interface AddComponentAction {
  type: 'add_component';
  componentId: string;
  componentType: string;
  name?: string;
  position: { x: number; y: number };
  properties?: Record<string, string | number | boolean>;
}

export interface RemoveComponentAction {
  type: 'remove_component';
  componentId: string;
}

export interface CreateWireAction {
  type: 'create_wire';
  wireId?: string;
  from: AiEndpoint;
  to: AiEndpoint;
  color?: string;
}

export interface RemoveWireAction {
  type: 'remove_wire';
  wireId: string;
}

export interface UpdateCodeAction {
  type: 'update_code';
  filePath: string;
  content: string;
  summary?: string;
}

export interface ExplainErrorAction {
  type: 'explain_error';
  severity: 'error' | 'warning' | 'info';
  code?: string;
  title: string;
  explanation: string;
  suggestedFix?: string;
}

export interface RequestClarificationAction {
  type: 'request_clarification';
  question: string;
  options?: string[];
}

export type AiAction =
  | AddComponentAction
  | RemoveComponentAction
  | CreateWireAction
  | RemoveWireAction
  | UpdateCodeAction
  | ExplainErrorAction
  | RequestClarificationAction;

export interface RejectedAiAction {
  action_type: string;
  reason: string;
}

export interface AiValidationIssue {
  code: string;
  severity: 'error' | 'warning';
  message: string;
  path?: string;
}

export interface AiCopilotResponse {
  success: boolean;
  capability: string;
  summary: string;
  actions: AiAction[];
  rejected_actions: RejectedAiAction[];
  verified_errors: AiValidationIssue[];
  verified_warnings: AiValidationIssue[];
  requires_confirmation: boolean;
  ai_provider_used?: string | null;
  error_code?: string | null;
}
