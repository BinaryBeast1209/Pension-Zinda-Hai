"use client";

import { useState, type ReactNode } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Check, Download, Eye, EyeOff, ExternalLink, Landmark, Printer } from "lucide-react";
import { PORTALS } from "@pzh/api-client";
import type { Certificate, Language, Pensioner } from "@pzh/api-client";
import { api } from "@/lib/api";
import { useLang } from "@/lib/providers";
import { cn } from "@/lib/utils";

const UI: Record<Language, { hint: string; show: string; hide: string; download: string; verify: string; bank: string; print: string }> = {
  en: { hint: "Personal details are hidden. Hover over, tap or tab to a field to reveal it.", show: "Show all details", hide: "Hide details", download: "Download PDF", verify: "Verify online", bank: "See what your bank sees", print: "Print" },
  hi: { hint: "व्यक्तिगत विवरण छिपे हैं। देखने के लिए किसी खाने पर माउस ले जाएँ या टैप करें।", show: "सभी विवरण दिखाएँ", hide: "विवरण छिपाएँ", download: "PDF डाउनलोड करें", verify: "ऑनलाइन जाँचें", bank: "बैंक को क्या दिखता है", print: "प्रिंट करें" },
  ta: { hint: "தனிப்பட்ட விவரங்கள் மறைக்கப்பட்டுள்ளன. பார்க்க ஒரு பகுதியின் மேல் சுட்டியை வையுங்கள் அல்லது தொடுங்கள்.", show: "அனைத்து விவரங்களையும் காட்டு", hide: "விவரங்களை மறை", download: "PDF பதிவிறக்கம்", verify: "இணையத்தில் சரிபார்", bank: "வங்கி பார்ப்பது", print: "அச்சிடு" },
  te: { hint: "వ్యక్తిగత వివరాలు దాచబడ్డాయి. చూడటానికి ఒక ఫీల్డ్‌పై మౌస్ ఉంచండి లేదా తాకండి.", show: "అన్ని వివరాలు చూపించు", hide: "వివరాలు దాచు", download: "PDF డౌన్‌లోడ్", verify: "ఆన్‌లైన్‌లో తనిఖీ", bank: "బ్యాంకు ఏమి చూస్తుంది", print: "ప్రింట్" },
  kn: { hint: "ವೈಯಕ್ತಿಕ ವಿವರಗಳನ್ನು ಮರೆಮಾಡಲಾಗಿದೆ. ನೋಡಲು ಒಂದು ಕ್ಷೇತ್ರದ ಮೇಲೆ ಮೌಸ್ ಇಡಿ ಅಥವಾ ಒತ್ತಿ.", show: "ಎಲ್ಲಾ ವಿವರ ತೋರಿಸಿ", hide: "ವಿವರ ಮರೆಮಾಡಿ", download: "PDF ಡೌನ್‌ಲೋಡ್", verify: "ಆನ್‌ಲೈನ್‌ನಲ್ಲಿ ಪರಿಶೀಲಿಸಿ", bank: "ಬ್ಯಾಂಕ್ ಏನು ನೋಡುತ್ತದೆ", print: "ಮುದ್ರಿಸಿ" },
  ml: { hint: "വ്യക്തിഗത വിവരങ്ങൾ മറച്ചിരിക്കുന്നു. കാണാൻ ഒരു ഫീൽഡിൽ മൗസ് വയ്ക്കുകയോ തൊടുകയോ ചെയ്യുക.", show: "എല്ലാ വിവരങ്ങളും കാണിക്കുക", hide: "വിവരങ്ങൾ മറയ്ക്കുക", download: "PDF ഡൗൺലോഡ്", verify: "ഓൺലൈനിൽ പരിശോധിക്കുക", bank: "ബാങ്ക് കാണുന്നത്", print: "പ്രിന്റ്" },
  mr: { hint: "वैयक्तिक तपशील लपवले आहेत. पाहण्यासाठी एखाद्या रकान्यावर माउस न्या किंवा टॅप करा.", show: "सर्व तपशील दाखवा", hide: "तपशील लपवा", download: "PDF डाउनलोड करा", verify: "ऑनलाइन तपासा", bank: "बँकेला काय दिसते", print: "प्रिंट करा" },
  bn: { hint: "ব্যক্তিগত তথ্য লুকানো আছে। দেখতে কোনো ঘরের উপর মাউস রাখুন বা চাপ দিন।", show: "সব তথ্য দেখান", hide: "তথ্য লুকান", download: "PDF ডাউনলোড", verify: "অনলাইনে যাচাই", bank: "ব্যাংক যা দেখে", print: "প্রিন্ট" },
};

const METHOD: Record<Certificate["method"], string> = {
  voice_auto: "Voice biometric + liveness (automatic)",
  voice_reviewed: "Voice biometric, reviewed by two officers",
  assisted: "Officer-assisted voice verification",
  manual: "In-person verification",
};
const PTYPE: Record<Pensioner["pension_type"], string> = {
  service: "Service pension",
  family: "Family pension",
  old_age: "Old-age pension",
  disability: "Disability pension",
};

const fmt = (iso: string, o: Intl.DateTimeFormatOptions) => new Date(iso).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", ...o });
const maskName = (n: string) => n.split(" ").map((p) => p[0] + "•".repeat(Math.max(1, p.length - 1))).join(" ");
const maskPpo = (p: string) => (p.length > 7 ? p.slice(0, 3) + "•".repeat(p.length - 7) + p.slice(-4) : "•".repeat(p.length));

/** A field that is masked until hovered, focused or tapped (or everything is revealed). */
function Reveal({ value, masked, all, mono }: { value: string; masked: string; all: boolean; mono?: boolean }) {
  const [on, setOn] = useState(false);
  const show = all || on;
  return (
    <button
      type="button"
      onMouseEnter={() => setOn(true)}
      onMouseLeave={() => setOn(false)}
      onFocus={() => setOn(true)}
      onBlur={() => setOn(false)}
      onClick={() => setOn((v) => !v)}
      className={cn(
        "group/rv relative -mx-1 inline-flex max-w-full items-center gap-1.5 rounded px-1 text-left transition",
        !show && "cursor-help bg-navy-50/70 hover:bg-navy-100",
        mono && "font-mono",
      )}
      aria-label={show ? value : "Hidden — activate to reveal"}
    >
      <span className={cn("truncate transition duration-300", !show && "tracking-wider text-navy-700")}>{show ? value : masked}</span>
      {!show && <Eye className="h-3.5 w-3.5 shrink-0 text-navy-400 opacity-70 group-hover/rv:opacity-100" aria-hidden />}
    </button>
  );
}

function Seal({ size = 96 }: { size?: number }) {
  return (
    <svg viewBox="0 0 120 120" width={size} height={size} aria-hidden className="shrink-0">
      <defs>
        <path id="ring" d="M60,60 m-44,0 a44,44 0 1,1 88,0 a44,44 0 1,1 -88,0" />
      </defs>
      <circle cx="60" cy="60" r="58" fill="#fff" stroke="#0F2F57" strokeWidth="3" />
      <circle cx="60" cy="60" r="53" fill="none" stroke="#0F2F57" strokeWidth="1" />
      <text fontSize="9.2" fontWeight="700" fill="#0F2F57" letterSpacing="1.6" fontFamily="Helvetica, Arial, sans-serif">
        <textPath href="#ring">PENSION ZINDA HAI • VOICE LIFE CERTIFICATE •</textPath>
      </text>
      <circle cx="60" cy="60" r="34" fill="none" stroke="#0F2F57" strokeWidth="1" />
      <circle cx="60" cy="60" r="29" fill="#0F2F57" />
      {[0.32, 0.6, 0.85, 0.6, 0.32].map((h, i) => (
        <rect key={i} x={60 + (i - 2) * 9.5 - 2.3} y={60 - h * 20} width="4.6" height={h * 40} rx="2.3" fill="#fff" />
      ))}
    </svg>
  );
}

function Row({ a, b }: { a: [string, ReactNode]; b: [string, ReactNode] }) {
  return (
    <div className="grid grid-cols-1 border-t border-[#C9D3E0] first:border-t-0 even:bg-[#F4F7FB] sm:grid-cols-2">
      {[a, b].map(([k, v], i) => (
        <div key={k} className={cn("min-w-0 px-4 py-2.5", i === 1 && "border-t border-[#C9D3E0] sm:border-l sm:border-t-0")}>
          <p className="text-[10.5px] font-semibold uppercase tracking-[0.1em] text-[#5B6474]">{k}</p>
          <div className="mt-0.5 truncate text-[15px] font-bold text-[#14181F]">{v}</div>
        </div>
      ))}
    </div>
  );
}

export function CertificateDocument({ cert, pensioner }: { cert: Certificate; pensioner: Pensioner | null }) {
  const { lang } = useLang();
  const ui = UI[lang];
  const [all, setAll] = useState(false);
  const p = pensioner;
  const name = cert.pensioner_name || p?.full_name || "—";
  const verified = fmt(cert.issued_at, { day: "2-digit", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: false }) + " IST";
  const validUntil = new Date(cert.valid_until + "T00:00:00").toLocaleDateString("en-IN", { day: "2-digit", month: "long", year: "numeric" });
  const dob = p ? new Date(p.dob + "T00:00:00").toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "—";
  const phone = (p?.phone || "").replace(/\D/g, "");
  const mobile = phone.length >= 10 ? `+91 ${phone.slice(-10, -5)} ${phone.slice(-5)}` : "—";
  const sal = p?.gender === "F" ? "Smt." : p?.gender === "M" ? "Shri" : "Shri/Smt.";
  const bank = p ? [p.bank_name, p.bank_branch].filter(Boolean).join(", ") : "—";
  const statusTone = cert.status === "valid" ? "text-[#138808]" : "text-red-700";
  const pdfHref = api.fileUrl(cert.pdf_url);

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <p className="flex items-center gap-2 text-[15px] text-ink-mute">
          <Eye className="h-4 w-4 text-navy-600" aria-hidden />
          {ui.hint}
        </p>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setAll((v) => !v)} className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-line bg-white px-4 font-semibold text-navy-800 transition hover:border-navy-300">
            {all ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            {all ? ui.hide : ui.show}
          </button>
          <button type="button" onClick={() => window.print()} className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-line bg-white px-4 font-semibold text-navy-800 transition hover:border-navy-300">
            <Printer className="h-4 w-4" />
            {ui.print}
          </button>
          <a href={pdfHref} target="_blank" rel="noreferrer" className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-navy-700 px-5 font-bold text-white shadow-glow transition hover:bg-navy-800">
            <Download className="h-4 w-4" />
            {ui.download}
          </a>
        </div>
      </div>

      {/* The certificate */}
      <article className="relative overflow-hidden bg-[#FFFDF6] p-2.5 text-[#14181F] shadow-lift ring-1 ring-black/5 sm:p-3.5" aria-label={`Life certificate ${cert.certificate_number}`}>
        {/* guilloche border */}
        <div className="pointer-events-none absolute inset-2.5 border-2 border-[#0F2F57] sm:inset-3.5" aria-hidden />
        <svg className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden>
          <defs>
            <pattern id={`g-${cert.id}`} width="28" height="10" patternUnits="userSpaceOnUse">
              <path d="M0 5 Q7 0 14 5 T28 5" fill="none" stroke="#9DB5D3" strokeWidth="0.6" />
              <path d="M0 5 Q7 10 14 5 T28 5" fill="none" stroke="#B9D6C2" strokeWidth="0.6" />
            </pattern>
          </defs>
        </svg>
        <div className="relative border border-[#0F2F57]/60 p-[9px]" style={{ backgroundImage: "repeating-linear-gradient(90deg, rgba(157,181,211,.35) 0 1px, transparent 1px 7px)" }}>
          <div className="relative overflow-hidden border border-[#0F2F57] bg-[#FFFDF6] px-5 pb-0 pt-5 sm:px-10 sm:pt-7">
            {/* watermark rosette */}
            <svg className="pointer-events-none absolute left-1/2 top-[46%] h-[520px] w-[520px] -translate-x-1/2 -translate-y-1/2 opacity-[0.5]" viewBox="-130 -130 260 260" aria-hidden>
              {Array.from({ length: 36 }, (_, i) => (
                <ellipse key={i} cx="0" cy="0" rx="120" ry="38" fill="none" stroke={i % 2 ? "#DCE6F1" : "#E3EFE6"} strokeWidth="0.6" transform={`rotate(${i * 5})`} />
              ))}
            </svg>

            <div className="relative">
              <div className="flex h-1.5 overflow-hidden ring-1 ring-[#C9D3E0]">
                <span className="flex-1 bg-[#FF9933]" />
                <span className="flex-1 bg-white" />
                <span className="flex-1 bg-[#138808]" />
              </div>

              {/* header */}
              <div className="mt-5 flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-4">
                  <Seal size={84} />
                  <div>
                    <p className="text-xl font-extrabold tracking-wide text-[#0F2F57]">PENSION ZINDA HAI</p>
                    <p className="text-[14px]">Voice Life Certificate Service for Pensioners</p>
                    <p className="text-[12px] text-[#5B6474]">Pilot issuing authority • Demonstration</p>
                  </div>
                </div>
                <div className="w-full overflow-hidden rounded-md border-[1.5px] border-[#0F2F57] bg-white text-center sm:w-[230px]">
                  <p className="bg-[#0F2F57] py-1 text-[10px] font-bold tracking-[0.14em] text-white">CERTIFICATE NO. / PRAMAAN ID</p>
                  <p className="px-2 pt-2 font-mono text-[15px] font-bold">{cert.certificate_number}</p>
                  <p className="pb-2 text-[11px] text-[#5B6474]">Issued {fmt(cert.issued_at, { day: "2-digit", month: "short", year: "numeric" })}</p>
                </div>
              </div>

              {/* title */}
              <div className="mt-7 text-center">
                <h2 className="font-serif text-[2.1rem] font-bold tracking-wide text-[#0F2F57] sm:text-[2.6rem]">LIFE CERTIFICATE</h2>
                <p className="mt-1 text-[10.5px] font-bold tracking-[0.32em] text-[#1B4F8C]">JEEVAN PRAMAAN PATRA • DIGITAL LIFE CERTIFICATE</p>
                <div className="mx-auto mt-3 flex max-w-sm items-center gap-2" aria-hidden>
                  <span className="h-px flex-1 bg-[#0F2F57]" />
                  <span className="h-2.5 w-2.5 rotate-45 bg-[#FF9933]" />
                  <span className="h-px flex-1 bg-[#0F2F57]" />
                </div>
              </div>

              {/* certification text */}
              <p className="mt-6 text-justify font-serif text-[17px] leading-[1.75]">
                This is to certify that <b>{sal}</b>{" "}
                <b className="uppercase">
                  <Reveal value={name} masked={maskName(name)} all={all} />
                </b>
                , holder of Pension Payment Order (PPO) No.{" "}
                <b>
                  <Reveal value={cert.ppo_number} masked={maskPpo(cert.ppo_number)} all={all} mono />
                </b>
                , drawing <b>{p ? PTYPE[p.pension_type].toLowerCase() : "pension"}</b> through <b>{bank}</b>, was verified to be <b>alive</b> on <b>{verified}</b> by
                voice-biometric authentication with a live random-digit challenge, for the life-certificate cycle <b>{cert.cycle}</b>. This certificate is valid until{" "}
                <b>{validUntil}</b> and has been shared digitally with the Pension Disbursing Agency.
              </p>

              {/* particulars */}
              <section className="mt-6 overflow-hidden border border-[#C9D3E0] bg-white/80">
                <p className="bg-[#0F2F57] px-4 py-1.5 text-[11px] font-bold tracking-[0.12em] text-white">PARTICULARS OF THE PENSIONER</p>
                <Row a={["Name of pensioner", <Reveal key="n" value={name} masked={maskName(name)} all={all} />]} b={["Date of birth (age)", <Reveal key="d" value={p ? `${dob} (${p.age} years)` : "—"} masked={p ? `••/•••/${p.dob.slice(0, 4)}` : "—"} all={all} />]} />
                <Row a={["Gender", p ? { M: "Male", F: "Female", O: "Other" }[p.gender] : "—"]} b={["Type of pension", p ? PTYPE[p.pension_type] : "—"]} />
                <Row a={["PPO number", <Reveal key="p" value={cert.ppo_number} masked={maskPpo(cert.ppo_number)} all={all} mono />]} b={["Sanctioning authority", p ? `Pension Department, ${p.district}, ${p.state}` : "—"]} />
                <Row a={["Pension disbursing agency", bank]} b={["Pension account no.", <span key="a" className="font-mono">XXXXXXXX{p?.bank_account_last4 ?? "••••"}</span>]} />
                <Row a={["Registered mobile", <Reveal key="m" value={mobile} masked={phone ? `+91 ••••• •${phone.slice(-4)}` : "—"} all={all} mono />]} b={["Address (district)", p ? `${p.district}, ${p.state}` : "—"]} />
              </section>

              <section className="mt-4 overflow-hidden border border-[#C9D3E0] bg-white/80">
                <p className="bg-[#0F2F57] px-4 py-1.5 text-[11px] font-bold tracking-[0.12em] text-white">VERIFICATION DETAILS</p>
                <Row a={["Method of verification", METHOD[cert.method]]} b={["Verified on", verified]} />
                <Row a={["Life-certificate cycle", cert.cycle]} b={["Valid until", validUntil]} />
                <Row a={["Shared with disbursing agency", p ? `${p.bank_name} • ${fmt(cert.issued_at, { day: "2-digit", month: "short", year: "numeric" })}` : "—"]} b={["Current status", <span key="s" className={statusTone}>{cert.status.toUpperCase()}</span>]} />
              </section>

              {/* QR + signature */}
              <div className="mt-6 grid gap-5 sm:grid-cols-[auto_1fr_auto] sm:items-center">
                <a href={`/verify/${encodeURIComponent(cert.certificate_number)}`} className="w-fit rounded-md border border-[#C9D3E0] bg-white p-2" aria-label="Verify this certificate">
                  <QRCodeSVG value={cert.verify_url} size={112} fgColor="#0F2F57" level="M" />
                </a>
                <div>
                  <p className="font-bold text-[#0F2F57]">Verify this certificate</p>
                  <p className="text-[13px] leading-relaxed text-[#3B4250]">Scan the QR code or open the link. Banks and auditors can also check the signature offline with the published public key.</p>
                  <p className="mt-1 break-all font-mono text-[10.5px] text-[#5B6474]">{cert.verify_url.slice(0, 96)}…</p>
                </div>
                <div className="relative w-full rounded-md border-[1.5px] border-dashed border-[#138808] bg-[#F2FAF4] px-4 py-3 sm:w-[240px]">
                  <Check className="absolute right-3 top-1/2 h-14 w-14 -translate-y-1/2 text-[#7BC98F]" strokeWidth={3} aria-hidden />
                  <p className="font-bold text-[#138808]">Signature valid</p>
                  <p className="text-[11.5px] leading-[1.55]">
                    Digitally signed by
                    <br />
                    <b>PZH Signing Authority (Pilot)</b>
                    <br />
                    Date: {fmt(cert.issued_at, { year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false })} IST
                    <br />
                    Algorithm: Ed25519
                  </p>
                </div>
              </div>

              <ol className="mt-5 list-decimal space-y-0.5 pl-4 text-[11.5px] text-[#5B6474]">
                <li>Generated electronically after successful voice-biometric and liveness verification; no physical signature is required.</li>
                <li>Validity is subject to the rules of the Pension Sanctioning Authority.</li>
                <li>Any alteration invalidates the digital signature. Always confirm authenticity by scanning the QR code.</li>
              </ol>
            </div>

            <div className="relative -mx-5 mt-5 flex flex-wrap items-center justify-between gap-2 bg-[#0F2F57] px-5 py-2 text-[11px] text-white sm:-mx-10 sm:px-10">
              <b>DEMONSTRATION DOCUMENT • Not issued by any Government authority</b>
              <span className="font-mono">{cert.certificate_number}</span>
            </div>
          </div>
        </div>
      </article>

      <div className="flex flex-wrap gap-3 print:hidden">
        <a href={`/verify/${encodeURIComponent(cert.certificate_number)}`} className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-line bg-white px-4 font-semibold text-navy-800 hover:border-navy-300">
          <ExternalLink className="h-4 w-4" />
          {ui.verify}
        </a>
        <a href={`${PORTALS.bank}/verify?c=${encodeURIComponent(cert.verify_url)}`} target="_blank" rel="noreferrer" className="inline-flex min-h-[44px] items-center gap-2 rounded-lg px-3 font-semibold text-leaf-700 hover:underline">
          <Landmark className="h-4 w-4" />
          {ui.bank}
        </a>
      </div>
    </div>
  );
}
