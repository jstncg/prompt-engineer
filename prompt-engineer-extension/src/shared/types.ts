// Core interfaces for the extension

export interface TextRange {
  start: number;
  end: number;
}

export interface RangeRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface LintMatch {
  start: number;
  end: number;
  message: string;
  suggestion?: string;
  confidence: number; // 0-1
}

export interface LintRule {
  id: string;
  name: string;
  description: string;
  severity: 'info' | 'warn' | 'error';
  category: 'structure' | 'clarity' | 'specificity' | 'format';
  weight: number; // 1-10, contribution to quality score
  detect: (text: string) => LintMatch[];
  fix?: (text: string, match: LintMatch) => string;
}

export interface LintResult {
  matches: Array<{
    ruleId: string;
    match: LintMatch;
    rule: LintRule;
  }>;
  qualityScore: number;
  suggestions: string[];
}

export interface EditorInstance {
  element: HTMLElement;
  type: 'textarea' | 'contenteditable' | 'input';
  cleanup: () => void;
}

export interface Suggestion {
  id: string;
  ruleId: string;
  category: 'structure' | 'clarity' | 'specificity' | 'format';
  message: string;
  before: string;
  after: string;
  fix: {
    type: 'replace' | 'insert' | 'delete';
    start: number;
    end: number;
    text?: string;
  };
  severity: 'info' | 'warn' | 'error';
  confidence: number;
  impact: number;
}

export interface RewriteRequest {
  text: string;
  targetModel: 'openai' | 'anthropic' | 'google' | 'local';
  stylePreset?: 'concise-analyst' | 'teacher' | 'json-only' | 'creative';
  maxTokens?: number;
  stream?: boolean;
  context?: {
    domain?: string;
    userLevel?: 'beginner' | 'intermediate' | 'expert';
    previousPrompts?: string[];
  };
  rules?: string[];
}

export interface RewriteResponse {
  rewritten: string;
  suggestions: Suggestion[];
  diffs: DiffOperation[];
  qualityScore: number;
  reasoning: string;
  metadata: {
    model: string;
    tokensUsed: number;
    processingTime: number;
    cached: boolean;
  };
}

export interface DiffOperation {
  type: 'insert' | 'delete' | 'replace';
  start: number;
  end: number;
  text?: string;
  originalText?: string;
}

export interface ApplyDiffResult {
  success: boolean;
  newText: string;
  newSelectionStart?: number;
  newSelectionEnd?: number;
  error?: string;
}

export interface ExtensionSettings {
  apiEndpoint: string;
  apiKey: string;
  enabledSites: string[];
  defaultModel: string;
  autoRewrite: boolean;
}

export interface TextNodeInfo {
  node: Text;
  startOffset: number;
  endOffset: number;
  length: number;
}

// Message types for content script ↔ background communication
export type MessageType = 
  | 'REWRITE_REQUEST'
  | 'GET_SETTINGS'
  | 'UPDATE_SETTINGS'
  | 'EDITOR_FOCUSED'
  | 'EDITOR_BLURRED'
  | 'EDITOR_CHANGED';

export interface ChromeMessage {
  type: MessageType;
  payload?: any;
}

export interface APIError {
  code: string;
  message: string;
  retryable: boolean;
  retryAfter?: number;
}
