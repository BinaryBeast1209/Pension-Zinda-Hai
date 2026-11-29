"use client";

import { Check } from "lucide-react";
import type { Language } from "@pzh/api-client";
import { useLang } from "@/lib/providers";
import { useSite } from "@/lib/useSite";
import { cn } from "@/lib/utils";

const TILES: { code: Language; greet: string; name: string; en: string; tone: string }[] = [
  { code: "hi", greet: "नमस्ते", name: "हिन्दी", en: "Hindi", tone: "from-[#FFF3E6] to-white" },
  { code: "ta", greet: "வணக்கம்", name: "தமிழ்", en: "Tamil", tone: "from-[#EAF6EF] to-white" },
  { code: "te", greet: "నమస్కారం", name: "తెలుగు", en: "Telugu", tone: "from-[#EEF3FA] to-white" },
  { code: "kn", greet: "ನಮಸ್ಕಾರ", name: "ಕನ್ನಡ", en: "Kannada", tone: "from-[#FDF0EC] to-white" },
  { code: "ml", greet: "നമസ്കാരം", name: "മലയാളം", en: "Malayalam", tone: "from-[#EAF5F3] to-white" },
  { code: "mr", greet: "नमस्कार", name: "मराठी", en: "Marathi", tone: "from-[#FFF6E0] to-white" },
  { code: "bn", greet: "নমস্কার", name: "বাংলা", en: "Bengali", tone: "from-[#EEF1FB] to-white" },
  { code: "en", greet: "Hello", name: "English", en: "English", tone: "from-[#F3EFFA] to-white" },
];

/** Big script tiles that switch the site language — the voice service speaks the same eight. */
export function LanguageShowcase() {
  const { lang, setLang } = useLang();
  const x = useSite().extra;
  return (
    <div className="grid gap-10 lg:grid-cols-[0.9fr_1.6fr] lg:items-center">
      <div>
        <div className="flex items-center gap-3">
          <span className="h-7 w-1.5 rounded-full bg-gradient-to-b from-accent via-navy-500 to-leaf-500" aria-hidden />
          <h2 className="font-display text-3xl font-extrabold tracking-tight text-ink sm:text-[2.1rem]">{x.langTitle}</h2>
        </div>
        <p className="mt-3 pl-[18px] text-lg text-ink-soft">{x.langSub}</p>
      </div>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4" role="radiogroup">
        {TILES.map((t) => {
          const on = lang === t.code;
          return (
            <button
              key={t.code}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => setLang(t.code)}
              className={cn(
                "group relative flex flex-col items-start rounded-2xl border-2 bg-gradient-to-b p-5 text-left transition hover:-translate-y-1 hover:shadow-lift",
                t.tone,
                on ? "border-navy-600 shadow-lift" : "border-line",
              )}
            >
              {on && (
                <span className="absolute right-3 top-3 grid h-6 w-6 place-items-center rounded-full bg-navy-700 text-white">
                  <Check className="h-4 w-4" aria-hidden />
                </span>
              )}
              <span className="max-w-full font-display text-[1.3rem] font-extrabold leading-tight text-navy-800 [overflow-wrap:anywhere] xl:text-[1.45rem]">{t.greet}</span>
              <span className="mt-6 text-lg font-bold text-ink">{t.name}</span>
              <span className="text-sm text-ink-mute">{on ? x.selected : t.en}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
