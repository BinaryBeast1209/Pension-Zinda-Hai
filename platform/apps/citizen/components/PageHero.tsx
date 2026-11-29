"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { useSite } from "@/lib/useSite";

/** Inner-page banner: breadcrumb, title and summary on a navy band. */
export function PageHero({ title, sub }: { title: string; sub?: string }) {
  const s = useSite();
  return (
    <section className="pattern-dots relative overflow-hidden bg-navy-800 text-white">
      <div className="mx-auto w-full max-w-7xl px-5 py-12 sm:px-8 sm:py-14">
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-sm text-white/65">
          <Link href="/" className="hover:text-white hover:underline">
            {s.pages.crumbHome}
          </Link>
          <ChevronRight className="h-4 w-4" aria-hidden />
          <span className="text-white" aria-current="page">
            {title}
          </span>
        </nav>
        <h1 className="mt-4 font-display text-4xl font-extrabold tracking-tight sm:text-5xl">{title}</h1>
        {sub && <p className="mt-3 max-w-3xl text-lg text-white/75">{sub}</p>}
      </div>
    </section>
  );
}

type Section = { h: string; p: string[]; list?: string[] };

/** Long-form content with a sticky "On this page" index. */
export function ContentPage({ title, sub, sections, ids }: { title: string; sub: string; sections: Section[]; ids?: string[] }) {
  const s = useSite();
  const anchor = (i: number) => ids?.[i] ?? `s${i + 1}`;
  return (
    <>
      <PageHero title={title} sub={sub} />
      <div className="mx-auto grid w-full max-w-7xl gap-10 px-5 py-12 sm:px-8 lg:grid-cols-[260px_1fr]">
        <aside className="h-fit lg:sticky lg:top-6">
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-ink-mute">{title}</p>
          <ul className="mt-3 border-l-2 border-line">
            {sections.map((x, i) => (
              <li key={x.h}>
                <a href={`#${anchor(i)}`} className="-ml-0.5 block border-l-2 border-transparent py-1.5 pl-4 text-[15px] font-medium text-ink-soft hover:border-navy-500 hover:text-navy-800">
                  {x.h}
                </a>
              </li>
            ))}
          </ul>
          <div className="mt-8 rounded-xl border border-line bg-white p-5">
            <p className="text-xs font-bold uppercase tracking-[0.12em] text-ink-mute">{s.helpBand.phoneLabel}</p>
            <p className="font-display text-xl font-extrabold text-navy-800">{s.helpBand.phone}</p>
            <p className="text-sm text-ink-mute">{s.helpBand.hours}</p>
          </div>
        </aside>
        <article className="prose-gov max-w-3xl rounded-xl border border-line bg-white p-7 shadow-card sm:p-10">
          {sections.map((x, i) => (
            <section key={x.h} id={anchor(i)} className="scroll-mt-6 first:[&>h2]:mt-0">
              <h2>{x.h}</h2>
              {x.p.map((p) => (
                <p key={p}>{p}</p>
              ))}
              {x.list && (
                <ul>
                  {x.list.map((l) => (
                    <li key={l}>{l}</li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </article>
      </div>
    </>
  );
}
