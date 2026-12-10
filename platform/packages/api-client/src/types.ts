// Shared API contract for Pension Zinda Hai.
// This file is the single source of truth for the shapes the backend returns.
// Keep in sync with backend/app/schemas.py.

export type Role = "L1_OPERATOR" | "L2_OFFICER" | "L3_MANAGER" | "PDA_OFFICER";
export type Language = "hi" | "ta" | "te" | "en" | "kn" | "ml" | "mr" | "bn";
export const LANGUAGES: Language[] = ["hi", "ta", "te", "kn", "ml", "mr", "bn", "en"];

export type PensionerStatus =
  | "registered" // record created, no voiceprint yet
  | "enrolled" // voiceprint active, not yet verified this cycle
  | "verified" // valid certificate for current cycle
  | "review" // a verification is awaiting human review
  | "attention" // repeated failures / callback / field visit needed
  | "suspended" // reported deceased or held
  | "deceased";

export type Decision = "verified" | "review" | "retry" | "failed";

export interface Officer {
  id: string;
  name: string;
  email: string;
  role: Role;
  org: string; // e.g. "Directorate of Pensions, Tamil Nadu" or "State Bank of India – Chennai Main"
  district?: string | null;
  active: boolean;
  created_at: string;
}

export interface TokenResponse<TUser> {
  access_token: string;
  token_type: "bearer";
  expires_in: number;
  user: TUser;
}

export interface Pensioner {
  id: string;
  ppo_number: string;
  full_name: string;
  full_name_native?: string | null;
  dob: string; // YYYY-MM-DD
  age: number;
  gender: "M" | "F" | "O";
  phone: string; // E.164, masked for PDA ("+91•••••43210")
  language: Language;
  district: string;
  state: string;
  pension_type: "service" | "family" | "old_age" | "disability";
  monthly_amount: number; // INR
  bank_name: string;
  bank_branch: string;
  bank_account_last4: string;
  status: PensionerStatus;
  consent_recorded: boolean;
  voiceprint_active: boolean;
  last_verified_at?: string | null;
  certificate_valid_until?: string | null;
  enrolled_at?: string | null;
  created_at: string;
}

export interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  size: number;
}

export interface Voiceprint {
  id: string;
  kind: "enrollment" | "adapted";
  engine: string; // "ecapa-tdnn" | "spectral-lite"
  quality_score: number; // 0..1
  samples: number;
  channel: "phone" | "browser";
  active: boolean;
  created_at: string;
}

export interface CallTurn {
  idx: number;
  role: "system" | "pensioner";
  kind: "prompt" | "free_speech" | "challenge_digits" | "kba_answer" | "confirm";
  text: string; // prompt text or transcript
  audio_url?: string | null;
  duration_s?: number | null;
  scores?: Record<string, number | string | null> | null;
  at: string;
}

export interface FactorScores {
  voice: number | null; // calibrated 0..1
  antispoof: number | null; // probability of bona fide speech 0..1
  liveness: number | null; // challenge digits matched 0..1
  knowledge: number | null; // 0..1 (optional factor)
  passive: number | null; // passive life signals 0..1
  combined: number | null;
}

export interface VerificationSession {
  id: string;
  pensioner_id: string;
  pensioner_name: string;
  channel: "simulator" | "outbound_call" | "inbound_call" | "assisted";
  direction: "outbound" | "inbound";
  language: Language;
  status: "in_progress" | "completed" | "abandoned" | "error";
  decision?: Decision | null;
  reason_codes: string[];
  scores: FactorScores;
  attempt: number;
  started_at: string;
  completed_at?: string | null;
  duration_s?: number | null;
  turns?: CallTurn[];
}

export interface Certificate {
  id: string;
  certificate_number: string; // "PZH-TN-2026-000123"
  pensioner_id: string;
  pensioner_name: string;
  ppo_number: string;
  cycle: string; // "2026-27"
  issued_at: string;
  valid_until: string;
  method: "voice_auto" | "voice_reviewed" | "assisted" | "manual";
  status: "valid" | "revoked" | "expired";
  signature: string; // base64url Ed25519 signature
  verify_url: string;
  pdf_url: string;
}

export type CaseStatus = "open" | "in_review" | "awaiting_checker" | "resolved";
export type CaseResolution = "approved" | "rejected" | "callback" | "field_visit";

export interface CaseDecisionEntry {
  officer_id: string;
  officer_name: string;
  stage: "maker" | "checker";
  decision: CaseResolution | "confirm" | "overturn";
  notes: string;
  at: string;
}

export interface ReviewCase {
  id: string;
  pensioner: Pick<Pensioner, "id" | "full_name" | "ppo_number" | "age" | "gender" | "district" | "language">;
  session_id: string;
  reason_codes: string[];
  scores: FactorScores;
  priority: "low" | "normal" | "high";
  status: CaseStatus;
  resolution?: CaseResolution | null;
  assigned_to?: { id: string; name: string } | null;
  sla_due_at: string;
  created_at: string;
  decisions: CaseDecisionEntry[];
}

export interface CaseDetail extends ReviewCase {
  session: VerificationSession; // includes turns
  enrollment_audio_url?: string | null;
  history: VerificationSession[];
}

export interface AudioQuality {
  duration_s: number;
  speech_ratio: number;
  snr_db: number;
  clipping: number;
  ok: boolean;
  issues: string[];
}

export interface EnrollmentPrompt {
  id: string;
  text: string;
  text_en: string;
  min_seconds: number;
}

export interface EnrollmentStart {
  enrollment_id: string;
  channel: "browser" | "phone";
  prompts: EnrollmentPrompt[];
  required_samples: number;
}

export interface EnrollmentSample {
  sample_id: string;
  prompt_id: string;
  quality: AudioQuality;
}

export interface EnrollmentComplete {
  voiceprint: Voiceprint;
  pensioner: Pensioner;
}

export interface PensionerDetail extends Pensioner {
  address: string;
  aadhaar_last4?: string | null;
  alt_phone?: string | null;
  voiceprints: Voiceprint[];
  sessions: VerificationSession[];
  certificates: Certificate[];
  passive_signals: { source: string; observed_at: string; detail: string }[];
}

export interface IvrStep {
  session_id: string;
  step_id: string;
  kind: "record" | "done";
  expect: "free_speech" | "challenge_digits" | "kba_answer" | "confirm" | "none";
  prompt_text: string; // in pensioner's language
  prompt_text_en: string;
  prompt_lang: Language;
  tts_lang: string; // BCP-47 for browser speechSynthesis: "hi-IN" etc.
  challenge?: string | null; // digits the pensioner must say, e.g. "4 7 2 9"
  max_seconds: number;
  progress: number; // 0..1
  /** What the system heard on the previous turn, and which engine transcribed it (e.g. "wispr-flow"). */
  last_heard?: { text: string; engine: string } | null;
  outcome?: {
    decision: Decision;
    message: string;
    message_en: string;
    certificate_number?: string | null;
  } | null;
}

export interface DashboardStats {
  total_pensioners: number;
  enrolled: number;
  verified_this_cycle: number;
  pending_review: number;
  attention: number;
  auto_verify_rate: number; // 0..1
  avg_call_seconds: number;
  cycle: string;
  by_language: { language: Language; count: number; verified: number }[];
  by_district: { district: string; total: number; verified: number }[];
  daily: { date: string; verified: number; review: number; failed: number }[];
  reason_breakdown: { code: string; count: number }[];
  recent: VerificationSession[];
}

export interface Campaign {
  id: string;
  name: string;
  cycle: string;
  window_start: string;
  window_end: string;
  district?: string | null;
  language?: Language | null;
  status: "draft" | "running" | "completed";
  targeted: number;
  skipped_passive: number;
  called: number;
  verified: number;
  created_at: string;
}

export interface AuditEntry {
  id: number;
  at: string;
  actor_type: "officer" | "pensioner" | "system" | "pda";
  actor_id?: string | null;
  actor_name?: string | null;
  action: string;
  resource_type: string;
  resource_id?: string | null;
  detail: Record<string, unknown>;
  ip?: string | null;
  hash: string;
  prev_hash: string;
}

export interface AuditVerifyResult {
  valid: boolean;
  entries_checked: number;
  broken_at?: number | null;
}

export interface PublicCertificateCheck {
  valid: boolean;
  reason?: string | null;
  certificate_number: string;
  name_masked?: string | null;
  ppo_masked?: string | null;
  issued_at?: string | null;
  valid_until?: string | null;
  status?: Certificate["status"] | null;
  issuer?: string | null;
  signature_valid?: boolean;
}

export interface PdaDashboard {
  bank: string;
  pensioners: number;
  valid: number;
  expiring_30d: number;
  missing: number;
  on_hold: number;
  monthly_outflow: number;
  last_run?: DisbursementRun | null;
}

export interface PdaPensionerRow {
  id: string;
  ppo_number: string;
  full_name: string;
  age: number;
  district: string;
  monthly_amount: number;
  bank_account_last4: string;
  certificate_number?: string | null;
  certificate_valid_until?: string | null;
  life_status: "valid" | "expiring" | "missing" | "hold" | "deceased";
  hold_reason?: string | null;
}

export interface DisbursementRun {
  id: string;
  month: string; // "2026-12"
  status: "draft" | "approved";
  eligible_count: number;
  held_count: number;
  total_amount: number;
  created_by: string;
  created_at: string;
}

export interface MePensioner {
  pensioner: Pensioner;
  current_cycle: string;
  verified_this_cycle: boolean;
  next_call_window?: string | null;
  latest_certificate?: Certificate | null;
  recent_sessions: VerificationSession[];
}

export interface PublicStats {
  pensioners_served: number;
  certificates_issued: number;
  avg_call_seconds: number;
  languages: Language[];
  districts: number;
}

export const REASON_LABELS: Record<string, string> = {
  VOICE_LOW: "Voice match below threshold",
  VOICE_BORDERLINE: "Voice match borderline",
  SPOOF_SUSPECTED: "Possible recorded or synthetic voice",
  LIVENESS_FAILED: "Challenge digits not repeated correctly",
  LIVENESS_UNAVAILABLE: "Challenge digits could not be transcribed",
  KBA_MISMATCH: "Answer did not match records",
  AUDIO_POOR: "Poor audio quality",
  NO_SPEECH: "No speech detected",
  CHANNEL_CHANGE: "Call came from a different number",
  REPEATED_ATTEMPTS: "Multiple attempts this cycle",
  DEATH_REGISTRY_HIT: "Possible match in death registry",
  AGE_GENDER_MISMATCH: "Voice characteristics differ from records",
  SPEAKER_CHANGED: "Voice changed during the call (possible hand-off)",
};


export interface DictationResult {
  text: string;
  engine: string; // "wispr-flow" | "faster-whisper" | "none"
}

export interface VoiceFillResult {
  transcript: string;
  engine: string;
  extractor: "gemini" | "rules";
  fields: Partial<{
    full_name: string;
    full_name_native: string;
    dob: string;
    gender: "M" | "F" | "O";
    ppo_number: string;
    phone: string;
    language: Language;
    address: string;
    district: string;
    state: string;
    pension_type: Pensioner["pension_type"];
    monthly_amount: number;
    bank_name: string;
    bank_branch: string;
    bank_account_last4: string;
    aadhaar_last4: string;
  }>;
}

export interface IntegrationStatus {
  key: string;
  name: string;
  status: "live" | "mock" | "error";
  detail: string;
}

export interface SystemStatus {
  version: string;
  environment: string;
  integrations: IntegrationStatus[];
}

export interface PdaRecentVerification {
  certificate_number: string;
  issued_at: string;
  valid_until: string;
  method: string;
  pensioner_id: string;
  full_name: string;
  ppo_number: string;
  district: string;
  monthly_amount: number;
  bank_account_last4: string | null;
  /** A valid certificate puts the pensioner into the next run automatically, unless the bank holds them. */
  next_run: "pay" | "withhold";
  hold_reason: string | null;
}

export interface FraudRiskItem {
  session_id: string;
  pensioner_id: string | null;
  pensioner_name: string;
  district: string;
  decision: Decision | null;
  risk: number; // 0..1
  flags: string[];
  voice: number | null;
  deepfake_risk: number | null; // 0..1, higher = more likely a clone
  started_at: string | null;
}

export interface FraudRiskResult {
  items: FraudRiskItem[];
  summary: { flagged: number; high: number; by_flag: Record<string, number> };
}
