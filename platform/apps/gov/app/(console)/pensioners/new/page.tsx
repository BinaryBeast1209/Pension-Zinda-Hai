"use client";

import Link from "next/link";
import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, ArrowRight, Banknote, Check, Contact, Languages, Mic2, PartyPopper, Phone, ShieldCheck } from "lucide-react";
import type { Language, Pensioner } from "@pzh/api-client";
import { api, errorMessage } from "@/lib/api";
import { CALL_LANGUAGES, cn, DISTRICTS, fmtINR, LANGUAGE_LABEL, LANGUAGE_NATIVE, STATE_DISTRICTS } from "@/lib/utils";
import { Button, Card, Field, Input, PageHeader, Select, Textarea } from "@/components/ui";
import { useToast } from "@/components/toast";
import { DictateButton } from "@/components/dictate";
import { VoiceFill } from "@/components/voice-fill";
import type { VoiceFillResult } from "@pzh/api-client";

type PensionType = Pensioner["pension_type"];

interface Form {
  ppo_number: string;
  full_name: string;
  full_name_native: string;
  dob: string;
  gender: "M" | "F" | "O" | "";
  aadhaar_last4: string;
  phone: string;
  alt_phone: string;
  language: Language;
  address: string;
  district: string;
  state: string;
  pension_type: PensionType;
  monthly_amount: string;
  bank_name: string;
  bank_branch: string;
  bank_account_last4: string;
}

const INITIAL: Form = {
  ppo_number: "",
  full_name: "",
  full_name_native: "",
  dob: "",
  gender: "",
  aadhaar_last4: "",
  phone: "",
  alt_phone: "",
  language: "hi",
  address: "",
  district: "",
  state: "",
  pension_type: "service",
  monthly_amount: "",
  bank_name: "",
  bank_branch: "",
  bank_account_last4: "",
};

const STEPS = [
  { key: "identity", label: "Identity", icon: Contact },
  { key: "contact", label: "Contact & language", icon: Languages },
  { key: "pension", label: "Pension & bank", icon: Banknote },
  { key: "review", label: "Review", icon: ShieldCheck },
] as const;

const BANKS = ["State Bank of India", "Punjab National Bank", "Bank of Baroda", "Canara Bank", "Indian Bank", "Union Bank of India", "India Post Payments Bank"];

type Errors = Partial<Record<keyof Form, string>>;

function normalizePhone(p: string) {
  const digits = p.replace(/\D/g, "");
  if (digits.length === 10) return `+91${digits}`;
  if (digits.length === 12 && digits.startsWith("91")) return `+${digits}`;
  return p.trim();
}

function validate(step: number, f: Form): Errors {
  const e: Errors = {};
  if (step === 0) {
    if (!/^[A-Z0-9/-]{6,20}$/i.test(f.ppo_number.trim())) e.ppo_number = "Enter a valid PPO number (6–20 letters/digits)";
    if (f.full_name.trim().length < 3) e.full_name = "Full name is required";
    if (!f.dob) e.dob = "Date of birth is required";
    else {
      const age = (Date.now() - new Date(f.dob).getTime()) / (365.25 * 864e5);
      if (age < 18 || age > 120) e.dob = "Age must be between 18 and 120";
    }
    if (!f.gender) e.gender = "Select gender";
    if (f.aadhaar_last4 && !/^\d{4}$/.test(f.aadhaar_last4)) e.aadhaar_last4 = "Exactly 4 digits";
  }
  if (step === 1) {
    if (!/^\+91[6-9]\d{9}$/.test(normalizePhone(f.phone))) e.phone = "Enter a valid Indian mobile number";
    if (f.alt_phone && !/^\+91\d{10}$/.test(normalizePhone(f.alt_phone))) e.alt_phone = "Enter a valid number or leave blank";
    if (f.address.trim().length < 8) e.address = "Address is required";
    if (!f.district) e.district = "Select district";
  }
  if (step === 2) {
    const amt = Number(f.monthly_amount);
    if (!amt || amt < 100 || amt > 500000) e.monthly_amount = "Enter monthly pension in ₹";
    if (!f.bank_name) e.bank_name = "Select bank";
    if (f.bank_branch.trim().length < 2) e.bank_branch = "Branch is required";
    if (!/^\d{4}$/.test(f.bank_account_last4)) e.bank_account_last4 = "Last 4 digits of account";
  }
  return e;
}

export default function NewPensionerPage() {
  const toast = useToast();
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<Form>(INITIAL);
  const [errors, setErrors] = useState<Errors>({});
  const [submitting, setSubmitting] = useState(false);
  const [created, setCreated] = useState<Pensioner | null>(null);
  const [dir, setDir] = useState(1);

  /** Merge fields extracted from the officer's spoken description (Wispr Flow + Gemini). */
  const applyVoice = (f: VoiceFillResult["fields"]) => {
    setForm((prev) => {
      const next: Form = { ...prev };
      const str = (v: unknown) => (v === undefined || v === null ? undefined : String(v));
      (Object.keys(f) as (keyof VoiceFillResult["fields"])[]).forEach((k) => {
        const v = str(f[k]);
        if (v === undefined || !(k in next)) return;
        if (k === "gender") next.gender = (v as Form["gender"]) || prev.gender;
        else if (k === "language") next.language = v as Language;
        else if (k === "pension_type") next.pension_type = v as PensionType;
        else (next as unknown as Record<string, string>)[k] = v;
      });
      return next;
    });
  };

  const set = <K extends keyof Form>(k: K, v: Form[K]) => {
    setForm((f) => ({ ...f, [k]: v }));
    if (errors[k]) setErrors((e) => ({ ...e, [k]: undefined }));
  };

  const next = () => {
    const e = validate(step, form);
    setErrors(e);
    if (Object.keys(e).length) return;
    setDir(1);
    setStep((s) => Math.min(STEPS.length - 1, s + 1));
  };
  const back = () => {
    setDir(-1);
    setStep((s) => Math.max(0, s - 1));
  };

  const submit = async () => {
    for (let s = 0; s < 3; s++) {
      const e = validate(s, form);
      if (Object.keys(e).length) {
        setErrors(e);
        setStep(s);
        return;
      }
    }
    setSubmitting(true);
    try {
      const p = await api.gov.createPensioner({
        ppo_number: form.ppo_number.trim().toUpperCase(),
        full_name: form.full_name.trim(),
        full_name_native: form.full_name_native.trim() || undefined,
        dob: form.dob,
        gender: form.gender as "M" | "F" | "O",
        phone: normalizePhone(form.phone),
        alt_phone: form.alt_phone ? normalizePhone(form.alt_phone) : undefined,
        language: form.language,
        address: form.address.trim(),
        district: form.district,
        state: form.state,
        pension_type: form.pension_type,
        monthly_amount: Number(form.monthly_amount),
        bank_name: form.bank_name,
        bank_branch: form.bank_branch.trim(),
        bank_account_last4: form.bank_account_last4,
        aadhaar_last4: form.aadhaar_last4 || undefined,
      });
      setCreated(p);
      toast({ tone: "success", title: "Pensioner registered", description: `${p.full_name} · ${p.ppo_number}` });
    } catch (e) {
      toast({ tone: "error", title: "Registration failed", description: errorMessage(e) });
    } finally {
      setSubmitting(false);
    }
  };

  if (created) {
    return (
      <div className="mx-auto max-w-2xl pt-10">
        <motion.div initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} className="glass relative overflow-hidden p-10 text-center">
          <div className="pointer-events-none absolute inset-x-0 -top-24 mx-auto h-48 w-48 rounded-full bg-emerald-500/30 blur-3xl" />
          <motion.div
            initial={{ scale: 0, rotate: -20 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ type: "spring", stiffness: 260, damping: 16, delay: 0.1 }}
            className="relative mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-gradient-to-br from-emerald-400 to-cyan-400 text-ink-950"
          >
            <PartyPopper className="h-8 w-8" />
          </motion.div>
          <h2 className="relative mt-6 font-display text-2xl font-semibold text-white">{created.full_name} is registered</h2>
          <p className="relative mt-2 font-mono text-sm text-slate-400">{created.ppo_number}</p>
          <p className="relative mx-auto mt-4 max-w-md text-sm text-slate-400">
            Next, record the pensioner’s consent and capture their voiceprint. Enrolment takes about three minutes with the pensioner present.
          </p>
          <div className="relative mt-8 flex flex-wrap justify-center gap-3">
            <Link href={`/pensioners/${created.id}/enroll`}>
              <Button variant="primary" size="lg" icon={<Mic2 className="h-4 w-4" />}>
                Enroll voice now
              </Button>
            </Link>
            <Link href={`/pensioners/${created.id}`}>
              <Button size="lg">View profile</Button>
            </Link>
            <Button
              size="lg"
              variant="ghost"
              onClick={() => {
                setCreated(null);
                setForm(INITIAL);
                setStep(0);
              }}
            >
              Register another
            </Button>
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        eyebrow="Registry"
        title="Register a pensioner"
        description="Verify the pensioner’s identity against their PPO and Aadhaar card before registering. Only the last four Aadhaar digits are stored."
        actions={
          <Link href="/pensioners">
            <Button variant="ghost" icon={<ArrowLeft className="h-4 w-4" />}>
              Back to registry
            </Button>
          </Link>
        }
      />

      <VoiceFill onFill={applyVoice} />

      <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
        {/* Stepper */}
        <div className="glass h-fit p-3">
          {STEPS.map((s, i) => {
            const Icon = s.icon;
            const done = i < step;
            const active = i === step;
            return (
              <button
                key={s.key}
                onClick={() => i < step && (setDir(-1), setStep(i))}
                className={cn(
                  "relative flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left transition",
                  active ? "bg-white/[0.06]" : i < step ? "hover:bg-white/[0.03]" : "cursor-default"
                )}
              >
                <span
                  className={cn(
                    "grid h-9 w-9 shrink-0 place-items-center rounded-xl border text-sm transition",
                    done && "border-emerald-400/30 bg-emerald-500/15 text-emerald-300",
                    active && "border-indigo-400/40 bg-indigo-500/20 text-indigo-200 shadow-glow",
                    !done && !active && "border-white/10 text-slate-500"
                  )}
                >
                  {done ? <Check className="h-4 w-4" /> : <Icon className="h-4 w-4" />}
                </span>
                <div>
                  <p className="text-[11px] text-slate-500">Step {i + 1}</p>
                  <p className={cn("text-sm font-medium", active ? "text-white" : "text-slate-400")}>{s.label}</p>
                </div>
              </button>
            );
          })}
        </div>

        <Card bodyClassName="p-0" className="min-h-[520px]">
          <div className="h-1 w-full bg-white/[0.04]">
            <motion.div className="h-full bg-brand-gradient" animate={{ width: `${((step + 1) / STEPS.length) * 100}%` }} />
          </div>
          <div className="overflow-hidden p-7">
            <AnimatePresence mode="wait" custom={dir}>
              <motion.div
                key={step}
                custom={dir}
                initial={{ opacity: 0, x: dir * 30 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: dir * -30 }}
                transition={{ duration: 0.25 }}
              >
                {step === 0 && (
                  <div className="grid gap-5 md:grid-cols-2">
                    <StepTitle title="Identity" text="Match these against the pensioner’s PPO book and original Aadhaar card." />
                    <Field label="PPO number" required error={errors.ppo_number} hint="As printed on the Pension Payment Order">
                      <Input value={form.ppo_number} onChange={(e) => set("ppo_number", e.target.value.toUpperCase())} invalid={!!errors.ppo_number} placeholder="TN/2011/048213" className="font-mono" />
                    </Field>
                    <Field label="Aadhaar (last 4 digits)" error={errors.aadhaar_last4} hint="Optional · full number is never stored">
                      <Input value={form.aadhaar_last4} maxLength={4} inputMode="numeric" onChange={(e) => set("aadhaar_last4", e.target.value.replace(/\D/g, ""))} invalid={!!errors.aadhaar_last4} placeholder="••••" className="font-mono tracking-[0.3em]" />
                    </Field>
                    <Field label="Full name (English)" required error={errors.full_name}>
                      <Input value={form.full_name} onChange={(e) => set("full_name", e.target.value)} invalid={!!errors.full_name} placeholder="Kamala Subramanian" />
                    </Field>
                    <Field label="Full name (native script)" hint="Shown on certificate and used in voice prompts">
                      <Input value={form.full_name_native} onChange={(e) => set("full_name_native", e.target.value)} placeholder="கமலா சுப்பிரமணியன்" />
                    </Field>
                    <Field label="Date of birth" required error={errors.dob}>
                      <Input type="date" value={form.dob} onChange={(e) => set("dob", e.target.value)} invalid={!!errors.dob} />
                    </Field>
                    <Field label="Gender" required error={errors.gender}>
                      <div className="grid grid-cols-3 gap-2">
                        {(
                          [
                            ["F", "Female"],
                            ["M", "Male"],
                            ["O", "Other"],
                          ] as const
                        ).map(([v, l]) => (
                          <button
                            type="button"
                            key={v}
                            onClick={() => set("gender", v)}
                            className={cn(
                              "h-10 rounded-xl border text-sm transition",
                              form.gender === v ? "border-indigo-400/50 bg-indigo-500/15 text-white" : "border-white/10 bg-white/[0.02] text-slate-400 hover:border-white/20"
                            )}
                          >
                            {l}
                          </button>
                        ))}
                      </div>
                    </Field>
                  </div>
                )}

                {step === 1 && (
                  <div className="grid gap-5 md:grid-cols-2">
                    <StepTitle title="Contact & language" text="Verification calls go to this number in the chosen language. Prefer the pensioner’s own phone over a relative’s." />
                    <Field label="Mobile number" required error={errors.phone}>
                      <Input value={form.phone} onChange={(e) => set("phone", e.target.value)} invalid={!!errors.phone} placeholder="98765 43210" leading={<Phone className="h-4 w-4" />} inputMode="tel" />
                    </Field>
                    <Field label="Alternate number" error={errors.alt_phone} hint="Optional · family member or landline">
                      <Input value={form.alt_phone} onChange={(e) => set("alt_phone", e.target.value)} invalid={!!errors.alt_phone} placeholder="044 2345 6789" leading={<Phone className="h-4 w-4" />} inputMode="tel" />
                    </Field>
                    <div className="md:col-span-2">
                      <p className="mb-2 text-[13px] font-medium text-slate-300">Call language</p>
                      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                        {CALL_LANGUAGES.map((l) => (
                          <button
                            type="button"
                            key={l}
                            onClick={() => set("language", l)}
                            className={cn(
                              "rounded-2xl border p-4 text-left transition",
                              form.language === l ? "border-indigo-400/50 bg-gradient-to-br from-indigo-500/20 to-cyan-500/5 shadow-glow" : "border-white/10 bg-white/[0.02] hover:border-white/20"
                            )}
                          >
                            <p className="font-display text-xl text-white">{LANGUAGE_NATIVE[l]}</p>
                            <p className="mt-1 text-xs text-slate-400">{LANGUAGE_LABEL[l]}</p>
                          </button>
                        ))}
                      </div>
                    </div>
                    <Field label="Residential address" required error={errors.address} className="md:col-span-2">
                      <Textarea value={form.address} onChange={(e) => set("address", e.target.value)} invalid={!!errors.address} placeholder="Door no., street, area, PIN" />
                      <DictateButton className="mt-2" onText={(t) => set("address", form.address.trim() ? `${form.address.trim()} ${t}` : t)} dictionary={[form.full_name, form.district].filter(Boolean)} />
                    </Field>
                    <Field label="District" required error={errors.district}>
                      <Select
                        value={form.district}
                        onChange={(e) => {
                          const d = e.target.value;
                          set("district", d);
                          const st = Object.keys(STATE_DISTRICTS).find((k) => STATE_DISTRICTS[k].includes(d));
                          if (st) set("state", st);
                        }}
                        invalid={!!errors.district}
                      >
                        <option value="">Select district</option>
                        {DISTRICTS.map((d) => (
                          <option key={d}>{d}</option>
                        ))}
                      </Select>
                    </Field>
                    <Field label="State">
                      <Input value={form.state} onChange={(e) => set("state", e.target.value)} />
                    </Field>
                  </div>
                )}

                {step === 2 && (
                  <div className="grid gap-5 md:grid-cols-2">
                    <StepTitle title="Pension & bank" text="Used by the disbursing agency to match the life certificate to the right account." />
                    <Field label="Pension type" required>
                      <Select value={form.pension_type} onChange={(e) => set("pension_type", e.target.value as PensionType)}>
                        <option value="service">Service pension</option>
                        <option value="family">Family pension</option>
                        <option value="old_age">Old-age pension</option>
                        <option value="disability">Disability pension</option>
                      </Select>
                    </Field>
                    <Field label="Monthly amount (₹)" required error={errors.monthly_amount}>
                      <Input value={form.monthly_amount} inputMode="numeric" onChange={(e) => set("monthly_amount", e.target.value.replace(/[^\d]/g, ""))} invalid={!!errors.monthly_amount} placeholder="24500" className="num" />
                    </Field>
                    <Field label="Disbursing bank" required error={errors.bank_name}>
                      <Select value={form.bank_name} onChange={(e) => set("bank_name", e.target.value)} invalid={!!errors.bank_name}>
                        <option value="">Select bank</option>
                        {BANKS.map((b) => (
                          <option key={b}>{b}</option>
                        ))}
                      </Select>
                    </Field>
                    <Field label="Branch" required error={errors.bank_branch}>
                      <Input value={form.bank_branch} onChange={(e) => set("bank_branch", e.target.value)} invalid={!!errors.bank_branch} placeholder="Mylapore" />
                    </Field>
                    <Field label="Account number (last 4)" required error={errors.bank_account_last4}>
                      <Input value={form.bank_account_last4} maxLength={4} inputMode="numeric" onChange={(e) => set("bank_account_last4", e.target.value.replace(/\D/g, ""))} invalid={!!errors.bank_account_last4} placeholder="••••" className="font-mono tracking-[0.3em]" />
                    </Field>
                  </div>
                )}

                {step === 3 && (
                  <div>
                    <StepTitle title="Review & register" text="Confirm every detail with the pensioner before saving. This action is recorded in the audit trail." />
                    <div className="mt-6 grid gap-4 md:grid-cols-3">
                      <ReviewBlock
                        title="Identity"
                        rows={[
                          ["PPO", form.ppo_number],
                          ["Name", form.full_name],
                          ["Native", form.full_name_native || "—"],
                          ["DOB", form.dob],
                          ["Gender", form.gender],
                          ["Aadhaar", form.aadhaar_last4 ? `•••• ${form.aadhaar_last4}` : "—"],
                        ]}
                        onEdit={() => (setDir(-1), setStep(0))}
                      />
                      <ReviewBlock
                        title="Contact"
                        rows={[
                          ["Mobile", normalizePhone(form.phone)],
                          ["Alternate", form.alt_phone ? normalizePhone(form.alt_phone) : "—"],
                          ["Language", `${LANGUAGE_NATIVE[form.language]} (${LANGUAGE_LABEL[form.language]})`],
                          ["District", form.district],
                          ["State", form.state],
                        ]}
                        onEdit={() => (setDir(-1), setStep(1))}
                      />
                      <ReviewBlock
                        title="Pension"
                        rows={[
                          ["Type", form.pension_type.replace("_", " ")],
                          ["Monthly", fmtINR(Number(form.monthly_amount))],
                          ["Bank", form.bank_name],
                          ["Branch", form.bank_branch],
                          ["Account", `•••• ${form.bank_account_last4}`],
                        ]}
                        onEdit={() => (setDir(-1), setStep(2))}
                      />
                    </div>
                  </div>
                )}
              </motion.div>
            </AnimatePresence>
          </div>
          <div className="flex items-center justify-between border-t border-white/[0.06] px-7 py-4">
            <Button variant="ghost" onClick={back} disabled={step === 0} icon={<ArrowLeft className="h-4 w-4" />}>
              Back
            </Button>
            {step < STEPS.length - 1 ? (
              <Button variant="primary" onClick={next}>
                Continue <ArrowRight className="h-4 w-4" />
              </Button>
            ) : (
              <Button variant="primary" onClick={submit} loading={submitting} icon={<Check className="h-4 w-4" />}>
                Register pensioner
              </Button>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}

function StepTitle({ title, text }: { title: string; text: string }) {
  return (
    <div className="md:col-span-2">
      <h2 className="font-display text-xl font-semibold text-white">{title}</h2>
      <p className="mt-1 text-sm text-slate-400">{text}</p>
    </div>
  );
}

function ReviewBlock({ title, rows, onEdit }: { title: string; rows: [string, string][]; onEdit: () => void }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-4">
      <div className="mb-3 flex items-center justify-between">
        <p className="label">{title}</p>
        <button onClick={onEdit} className="text-xs text-indigo-300 hover:text-indigo-200">
          Edit
        </button>
      </div>
      <dl className="space-y-2">
        {rows.map(([k, v]) => (
          <div key={k} className="flex justify-between gap-3 text-[13px]">
            <dt className="text-slate-500">{k}</dt>
            <dd className="truncate text-right text-slate-200">{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
