"use client";

import { useState, type FormEvent } from "react";
import { CalendarDays, CheckCircle2, Clock, Headphones, Mail, MapPin, MessageSquareWarning, Phone } from "lucide-react";
import { PageHero } from "@/components/PageHero";
import { FaqItem } from "@/components/FaqItem";
import { useSite } from "@/lib/useSite";

const field =
  "mt-1.5 min-h-[52px] w-full rounded-lg border-2 border-line bg-white px-4 text-base text-ink outline-none transition placeholder:text-ink-mute/70 focus:border-navy-500";

export default function HelpPage() {
  const s = useSite();
  const h = s.pages.help;
  const [ref, setRef] = useState<string | null>(null);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    // Demo: grievances are acknowledged locally with a reference number.
    const n = Math.floor(100000 + Math.random() * 900000);
    setRef(`PZH-GRV-2026-${n}`);
    (e.target as HTMLFormElement).reset();
  };

  return (
    <>
      <PageHero title={h.title} sub={h.sub} />
      <div className="mx-auto grid w-full max-w-7xl gap-10 px-5 py-12 sm:px-8 lg:grid-cols-[1.5fr_1fr]">
        {/* FAQ */}
        <section id="faq" aria-labelledby="faq-h" className="scroll-mt-6">
          <h2 id="faq-h" className="font-display text-3xl font-extrabold tracking-tight">
            {s.faq.title}
          </h2>
          <div className="mt-6 divide-y divide-line overflow-hidden rounded-xl border border-line bg-white shadow-card">
            {s.faq.items.map((f) => (
              <FaqItem key={f.q} q={f.q} a={f.a} />
            ))}
          </div>
          <div className="mt-6 rounded-xl border border-accent-100 bg-accent-50 p-5">
            <p className="font-bold text-accent-700">{s.safety.title}</p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-[15px] text-ink">
              {s.safety.items.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          </div>
        </section>

        {/* Contact */}
        <aside id="contact" aria-labelledby="contact-h" className="h-fit scroll-mt-6 overflow-hidden rounded-xl border border-line bg-white shadow-card">
          <div className="bg-navy-700 px-6 py-4 text-white">
            <h2 id="contact-h" className="flex items-center gap-2 font-display text-lg font-bold">
              <Headphones className="h-5 w-5" aria-hidden />
              {h.contactTitle}
            </h2>
          </div>
          <dl className="divide-y divide-line">
            <div className="flex gap-4 px-6 py-5">
              <Phone className="mt-1 h-5 w-5 text-navy-700" aria-hidden />
              <div>
                <dt className="text-xs font-bold uppercase tracking-[0.12em] text-ink-mute">{s.helpBand.phoneLabel}</dt>
                <dd className="font-display text-2xl font-extrabold text-navy-800">{s.helpBand.phone}</dd>
              </div>
            </div>
            <div className="flex gap-4 px-6 py-5">
              <Clock className="mt-1 h-5 w-5 text-navy-700" aria-hidden />
              <p className="font-semibold text-ink">{s.helpBand.hours}</p>
            </div>
            <div className="flex gap-4 px-6 py-5">
              <Mail className="mt-1 h-5 w-5 text-navy-700" aria-hidden />
              <div>
                <dt className="text-xs font-bold uppercase tracking-[0.12em] text-ink-mute">{s.helpBand.emailLabel}</dt>
                <dd className="font-semibold text-ink">{s.helpBand.email}</dd>
              </div>
            </div>
          </dl>
          <p className="border-t border-line bg-ivory px-6 py-4 text-sm text-ink-soft">{s.helpBand.sub}</p>
        </aside>

        {/* Grievance */}
        <section id="grievance" aria-labelledby="grv-h" className="scroll-mt-6 rounded-xl border border-line bg-white p-7 shadow-card lg:col-span-2 sm:p-9">
          <h2 id="grv-h" className="flex items-center gap-2 font-display text-3xl font-extrabold tracking-tight">
            <MessageSquareWarning className="h-7 w-7 text-navy-700" aria-hidden />
            {h.grievanceTitle}
          </h2>
          <p className="mt-2 text-lg text-ink-soft">{h.grievanceSub}</p>
          {ref && (
            <div role="status" className="mt-6 flex items-start gap-3 rounded-xl border border-leaf-100 bg-leaf-50 p-5">
              <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-leaf-600" aria-hidden />
              <div>
                <p className="font-bold text-leaf-700">{h.fDone}</p>
                <p className="mt-1 text-ink">
                  {h.fRef}: <span className="font-mono text-lg font-bold">{ref}</span>
                </p>
              </div>
            </div>
          )}
          <form onSubmit={submit} className="mt-7 grid gap-5 sm:grid-cols-2">
            <label className="font-semibold text-ink">
              {h.fName}
              <input required name="name" autoComplete="name" className={field} />
            </label>
            <label className="font-semibold text-ink">
              {h.fPhone}
              <input required name="phone" type="tel" inputMode="numeric" pattern="[0-9+ ]{10,14}" autoComplete="tel" className={field} />
            </label>
            <label className="font-semibold text-ink">
              {h.fPpo}
              <input name="ppo" className={field} />
            </label>
            <label className="font-semibold text-ink">
              {h.fType}
              <select required name="type" className={field} defaultValue="">
                <option value="" disabled>
                  —
                </option>
                {h.fTypes.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
            <label className="font-semibold text-ink sm:col-span-2">
              {h.fMsg}
              <textarea required name="msg" rows={4} className={`${field} py-3`} />
            </label>
            <div className="sm:col-span-2">
              <button type="submit" className="min-h-[56px] rounded-lg bg-navy-700 px-8 text-lg font-bold text-white shadow-glow transition hover:bg-navy-800">
                {h.fSubmit}
              </button>
            </div>
          </form>
        </section>

        {/* Camps */}
        <section id="camps" aria-labelledby="camps-h" className="scroll-mt-6 lg:col-span-2">
          <h2 id="camps-h" className="flex items-center gap-2 font-display text-3xl font-extrabold tracking-tight">
            <CalendarDays className="h-7 w-7 text-navy-700" aria-hidden />
            {h.campsTitle}
          </h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {h.camps.map((c) => (
              <div key={c.name} className="rounded-xl border border-line bg-white p-5 shadow-card">
                <p className="font-display text-lg font-bold text-ink">{c.name}</p>
                <p className="mt-2 flex items-center gap-2 text-[15px] text-ink-soft">
                  <MapPin className="h-4 w-4 shrink-0 text-navy-700" aria-hidden />
                  {c.place}
                </p>
                <p className="mt-1 flex items-center gap-2 text-[15px] text-ink-soft">
                  <Clock className="h-4 w-4 shrink-0 text-navy-700" aria-hidden />
                  {c.when}
                </p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}
