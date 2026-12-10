export * from "./types";
import type * as T from "./types";

export class ApiError extends Error {
  constructor(public status: number, message: string, public body?: unknown) {
    super(message);
  }
}

export interface ApiOptions {
  baseUrl?: string;
  getToken?: () => string | null | undefined;
  onUnauthorized?: () => void;
}

type Query = Record<string, string | number | boolean | null | undefined>;

function qs(q?: Query) {
  if (!q) return "";
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(q)) if (v !== undefined && v !== null && v !== "") p.set(k, String(v));
  const s = p.toString();
  return s ? `?${s}` : "";
}

/** Where the three portals live — used for one-click hand-offs between them. */
export const PORTALS = {
  citizen: (typeof process !== "undefined" && process.env.NEXT_PUBLIC_CITIZEN_URL) || "http://localhost:3000",
  gov: (typeof process !== "undefined" && process.env.NEXT_PUBLIC_GOV_URL) || "http://localhost:3001",
  bank: (typeof process !== "undefined" && process.env.NEXT_PUBLIC_BANK_URL) || "http://localhost:3002",
  api: (typeof process !== "undefined" && process.env.NEXT_PUBLIC_API_URL) || "http://localhost:8000",
};

export function createApi(opts: ApiOptions = {}) {
  const base = (opts.baseUrl ?? process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000").replace(/\/$/, "") + "/api/v1";

  async function req<R>(method: string, path: string, body?: unknown, query?: Query): Promise<R> {
    const headers: Record<string, string> = {};
    const token = opts.getToken?.();
    if (token) headers.Authorization = `Bearer ${token}`;
    let payload: BodyInit | undefined;
    if (body instanceof FormData) payload = body;
    else if (body !== undefined) {
      headers["Content-Type"] = "application/json";
      payload = JSON.stringify(body);
    }
    let res: Response;
    try {
      res = await fetch(base + path + qs(query), { method, headers, body: payload });
    } catch {
      // Network failure (server down, offline, CORS): give people a sentence, not "Failed to fetch".
      if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("pzh:connection", { detail: false }));
      throw new ApiError(0, "We can't reach the Pension Zinda Hai server right now. Please check your connection and try again.");
    }
    if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("pzh:connection", { detail: true }));
    if (res.status === 401) opts.onUnauthorized?.();
    if (!res.ok) {
      let data: unknown;
      try {
        data = await res.json();
      } catch {
        /* ignore */
      }
      const msg = (data as { detail?: string })?.detail ?? res.statusText;
      throw new ApiError(res.status, typeof msg === "string" ? msg : JSON.stringify(msg), data);
    }
    if (res.status === 204) return undefined as R;
    const ct = res.headers.get("content-type") ?? "";
    return (ct.includes("application/json") ? res.json() : res.text()) as Promise<R>;
  }

  const get = <R>(p: string, q?: Query) => req<R>("GET", p, undefined, q);
  const post = <R>(p: string, b?: unknown) => req<R>("POST", p, b);

  return {
    /** Absolute URL for files served by the API (audio, PDFs). */
    fileUrl: (path: string) => (path.startsWith("http") ? path : base.replace(/\/api\/v1$/, "") + path),

    auth: {
      officerLogin: (email: string, password: string) =>
        post<T.TokenResponse<T.Officer>>("/auth/officer/login", { email, password }),
      me: () => get<T.Officer>("/auth/me"),
      pensionerOtp: (phone: string) => post<{ sent: boolean; dev_code?: string | null }>("/auth/pensioner/otp", { phone }),
      pensionerVerify: (phone: string, code: string) =>
        post<T.TokenResponse<T.Pensioner>>("/auth/pensioner/verify", { phone, code }),
    },

    publicApi: {
      stats: () => get<T.PublicStats>("/public/stats"),
      verifyCertificate: (certificateNumber: string, sig?: string) =>
        get<T.PublicCertificateCheck>(`/public/certificates/${encodeURIComponent(certificateNumber)}/verify`, { sig }),
    },

    gov: {
      dashboard: () => get<T.DashboardStats>("/gov/dashboard"),
      pensioners: (q?: { q?: string; status?: string; district?: string; page?: number; size?: number }) =>
        get<T.Paged<T.Pensioner>>("/gov/pensioners", q),
      createPensioner: (body: {
        ppo_number: string;
        full_name: string;
        full_name_native?: string;
        dob: string;
        gender: "M" | "F" | "O";
        phone: string;
        alt_phone?: string;
        language: T.Language;
        address: string;
        district: string;
        state: string;
        pension_type: T.Pensioner["pension_type"];
        monthly_amount: number;
        bank_name: string;
        bank_branch: string;
        bank_account_last4: string;
        aadhaar_last4?: string;
      }) => post<T.Pensioner>("/gov/pensioners", body),
      pensioner: (id: string) => get<T.PensionerDetail>(`/gov/pensioners/${id}`),
      recordConsent: (id: string, body: { method: "verbal_recorded" | "signed"; notes?: string }) =>
        post<T.Pensioner>(`/gov/pensioners/${id}/consent`, body),
      reportDeath: (id: string, body: { source: string; notes?: string }) =>
        post<T.Pensioner>(`/gov/pensioners/${id}/report-death`, body),
      startEnrollment: (id: string, channel: "browser" | "phone" = "browser") =>
        post<T.EnrollmentStart>(`/gov/pensioners/${id}/enrollment`, { channel }),
      uploadSample: (enrollmentId: string, promptId: string, audio: Blob) => {
        const fd = new FormData();
        fd.append("prompt_id", promptId);
        fd.append("audio", audio, "sample.webm");
        return post<T.EnrollmentSample>(`/gov/enrollments/${enrollmentId}/samples`, fd);
      },
      completeEnrollment: (enrollmentId: string) => post<T.EnrollmentComplete>(`/gov/enrollments/${enrollmentId}/complete`),
      startAssistedCall: (id: string) => post<T.IvrStep>(`/gov/pensioners/${id}/call`),
      /** Officer dictation — transcribed by Wispr Flow. */
      dictate: (audio: Blob, dictionary: string[] = [], language?: string) => {
        const fd = new FormData();
        fd.append("audio", audio, "dictation.webm");
        fd.append("dictionary", JSON.stringify(dictionary));
        if (language) fd.append("language", language);
        return post<T.DictationResult>("/gov/dictate", fd);
      },
      /** Voice-first registration: Wispr Flow transcribes, Gemini extracts the form fields. */
      dictatePensioner: (audio: Blob) => {
        const fd = new FormData();
        fd.append("audio", audio, "registration.webm");
        return post<T.VoiceFillResult>("/gov/dictate/pensioner", fd);
      },
      /** Live integration status (Wispr Flow is probed for real). */
      system: (refresh = false) => get<T.SystemStatus>("/gov/system", { refresh: refresh || undefined }),
      /** Ring the pensioner's REAL phone now (Twilio). In simulator mode returns mode "simulated" + a message. */
      phoneCall: (id: string) =>
        post<{ mode: "real" | "simulated"; call_sid?: string | null; message: string }>(`/gov/pensioners/${id}/phone-call`),

      cases: (q?: { status?: T.CaseStatus; page?: number; size?: number; mine?: boolean }) =>
        get<T.Paged<T.ReviewCase>>("/gov/cases", q),
      caseDetail: (id: string) => get<T.CaseDetail>(`/gov/cases/${id}`),
      claimCase: (id: string) => post<T.ReviewCase>(`/gov/cases/${id}/claim`),
      decideCase: (id: string, decision: T.CaseResolution, notes: string) =>
        post<T.ReviewCase>(`/gov/cases/${id}/decision`, { decision, notes }),
      checkCase: (id: string, confirm: boolean, notes: string) =>
        post<T.ReviewCase>(`/gov/cases/${id}/checker`, { confirm, notes }),

      sessions: (q?: { page?: number; size?: number; decision?: T.Decision }) =>
        get<T.Paged<T.VerificationSession>>("/gov/sessions", q),
      session: (id: string) => get<T.VerificationSession>(`/gov/sessions/${id}`),

      certificates: (q?: { q?: string; page?: number; size?: number }) => get<T.Paged<T.Certificate>>("/gov/certificates", q),
      revokeCertificate: (id: string, reason: string) => post<T.Certificate>(`/gov/certificates/${id}/revoke`, { reason }),

      campaigns: () => get<T.Campaign[]>("/gov/campaigns"),
      createCampaign: (body: { name: string; window_start: string; window_end: string; district?: string; language?: T.Language }) =>
        post<T.Campaign>("/gov/campaigns", body),
      launchCampaign: (id: string) => post<T.Campaign>(`/gov/campaigns/${id}/launch`),

      audit: (q?: { page?: number; size?: number; action?: string }) => get<T.Paged<T.AuditEntry>>("/gov/audit", q),
      verifyAudit: () => get<T.AuditVerifyResult>("/gov/audit/verify"),
      fraudRisk: () => get<T.FraudRiskResult>("/gov/fraud-risk"),

      officers: () => get<T.Officer[]>("/gov/officers"),
      createOfficer: (body: { name: string; email: string; password: string; role: T.Role; org: string; district?: string }) =>
        post<T.Officer>("/gov/officers", body),
    },

    ivr: {
      /** Start a simulated call. Officers pass pensioner_id; pensioners omit it (uses their token). */
      start: (body: { pensioner_id?: string; channel?: "simulator" | "assisted"; language?: T.Language } = {}) =>
        post<T.IvrStep>("/ivr/sessions", body),
      turn: (sessionId: string, audio: Blob, transcriptHint?: string) => {
        const fd = new FormData();
        fd.append("audio", audio, "turn.webm");
        if (transcriptHint) fd.append("transcript_hint", transcriptHint);
        return post<T.IvrStep>(`/ivr/sessions/${sessionId}/turn`, fd);
      },
      get: (sessionId: string) => get<T.VerificationSession>(`/ivr/sessions/${sessionId}`),
    },

    me: {
      overview: () => get<T.MePensioner>("/me"),
      certificates: () => get<T.Certificate[]>("/me/certificates"),
      sessions: () => get<T.VerificationSession[]>("/me/sessions"),
      requestCall: () => post<{ scheduled_for: string; mode?: "calling_now" | "scheduled" }>("/me/request-call"),
      updateLanguage: (language: T.Language) => post<T.Pensioner>("/me/language", { language }),
    },

    pda: {
      dashboard: () => get<T.PdaDashboard>("/pda/dashboard"),
      recentVerifications: (limit = 12) =>
        get<{ bank: string; items: T.PdaRecentVerification[] }>(`/pda/recent-verifications?limit=${limit}`),
      pensioners: (q?: { status?: T.PdaPensionerRow["life_status"]; q?: string; page?: number; size?: number }) =>
        get<T.Paged<T.PdaPensionerRow>>("/pda/pensioners", q),
      verify: (input: { certificate_number?: string; qr_payload?: string }) =>
        post<T.PublicCertificateCheck>("/pda/verify", input),
      hold: (pensionerId: string, reason: string) => post<T.PdaPensionerRow>(`/pda/pensioners/${pensionerId}/hold`, { reason }),
      release: (pensionerId: string, notes: string) =>
        post<T.PdaPensionerRow>(`/pda/pensioners/${pensionerId}/release`, { notes }),
      runs: () => get<T.DisbursementRun[]>("/pda/runs"),
      createRun: (month: string) => post<T.DisbursementRun>("/pda/runs", { month }),
      approveRun: (id: string) => post<T.DisbursementRun>(`/pda/runs/${id}/approve`),
      runExportUrl: (id: string) => `${base}/pda/runs/${id}/export.csv`,
    },
  };
}

export type Api = ReturnType<typeof createApi>;
