export interface ParsedLookup {
  kind: "certificate" | "qr";
  certificateNumber: string | null;
  sig: string | null;
  raw: string;
}

const CERT_RE = /PZH-[A-Z]{2}-\d{4}-\d{3,}/i;

/**
 * Accepts either a bare certificate number ("PZH-TN-2026-000123") or a QR payload /
 * verify URL ("https://.../verify/PZH-TN-2026-000123?sig=XYZ").
 */
export function parseLookup(input: string): ParsedLookup {
  const raw = input.trim();
  const looksLikeUrl = /^https?:\/\//i.test(raw) || raw.includes("/verify") || raw.includes("sig=");
  let sig: string | null = null;
  let certificateNumber: string | null = null;

  if (looksLikeUrl) {
    try {
      const url = new URL(raw.startsWith("http") ? raw : `https://local/${raw.replace(/^\/+/, "")}`);
      sig = url.searchParams.get("sig");
      const parts = url.pathname.split("/").filter(Boolean);
      const idx = parts.findIndex((p) => p.toLowerCase() === "verify");
      const candidate = idx >= 0 ? parts[idx + 1] : parts[parts.length - 1];
      certificateNumber = candidate ? decodeURIComponent(candidate).toUpperCase() : null;
    } catch {
      /* fall through to regex */
    }
    if (!certificateNumber || !CERT_RE.test(certificateNumber)) {
      const m = raw.match(CERT_RE);
      certificateNumber = m ? m[0].toUpperCase() : certificateNumber;
    }
    return { kind: "qr", certificateNumber, sig, raw };
  }

  const m = raw.match(CERT_RE);
  certificateNumber = (m ? m[0] : raw).toUpperCase();
  return { kind: "certificate", certificateNumber, sig: null, raw };
}

export function isLikelyCertificate(input: string): boolean {
  return CERT_RE.test(input.trim());
}
