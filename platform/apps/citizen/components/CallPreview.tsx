"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { BadgeCheck, Pause, Play, ShieldCheck, Volume2 } from "lucide-react";
import type { Language } from "@pzh/api-client";

type Line = { who: "sys" | "you"; text: string; sub?: string; badge?: boolean };

/** A real verification call, scripted from the same prompts the IVR uses. */
const SCRIPT: Record<Language, Line[]> = {
  en: [
    { who: "sys", text: "Namaste Lakshmi ji. This is your pension life certificate call. Please tell us your full name and your village." },
    { who: "you", text: "My name is Lakshmi Ammal, from Mylapore." },
    { who: "sys", text: "Thank you. Now please repeat these numbers after me: 4, 7, 2, 9." },
    { who: "you", text: "Four… seven… two… nine." },
    { who: "sys", text: "Thank you Lakshmi ji. Your life certificate has been issued. Your pension will continue.", badge: true },
  ],
  hi: [
    { who: "sys", text: "नमस्ते लक्ष्मी जी। यह आपके जीवन प्रमाण पत्र के लिए कॉल है। कृपया अपना पूरा नाम और गाँव बताइए।", sub: "Please tell us your name and village." },
    { who: "you", text: "मेरा नाम लक्ष्मी अम्माल है, मायलापुर से।", sub: "My name is Lakshmi Ammal, from Mylapore." },
    { who: "sys", text: "धन्यवाद। अब ये अंक दोहराइए: चार, सात, दो, नौ।", sub: "Now repeat: 4, 7, 2, 9." },
    { who: "you", text: "चार… सात… दो… नौ।", sub: "Four… seven… two… nine." },
    { who: "sys", text: "धन्यवाद। आपका जीवन प्रमाण पत्र जारी हो गया है। आपकी पेंशन जारी रहेगी।", sub: "Your certificate is issued.", badge: true },
  ],
  ta: [
    { who: "sys", text: "வணக்கம் லட்சுமி அம்மா. இது உங்கள் உயிர்வாழ் சான்றிதழுக்கான அழைப்பு. உங்கள் முழுப் பெயரையும் ஊரையும் சொல்லுங்கள்.", sub: "Please tell us your name and village." },
    { who: "you", text: "என் பெயர் லட்சுமி அம்மாள், மயிலாப்பூர்.", sub: "My name is Lakshmi Ammal, Mylapore." },
    { who: "sys", text: "நன்றி. இந்த எண்களைச் சொல்லுங்கள்: நான்கு, ஏழு, இரண்டு, ஒன்பது.", sub: "Now repeat: 4, 7, 2, 9." },
    { who: "you", text: "நான்கு… ஏழு… இரண்டு… ஒன்பது.", sub: "Four… seven… two… nine." },
    { who: "sys", text: "நன்றி. உங்கள் உயிர்வாழ் சான்றிதழ் வழங்கப்பட்டது. உங்கள் ஓய்வூதியம் தொடரும்.", sub: "Your certificate is issued.", badge: true },
  ],
  te: [
    { who: "sys", text: "నమస్కారం లక్ష్మి గారు. ఇది మీ జీవన ధృవీకరణ పత్రం కోసం కాల్. మీ పూర్తి పేరు, ఊరు చెప్పండి.", sub: "Please tell us your name and village." },
    { who: "you", text: "నా పేరు లక్ష్మి అమ్మాళ్, మైలాపూర్.", sub: "My name is Lakshmi Ammal, Mylapore." },
    { who: "sys", text: "ధన్యవాదాలు. ఈ అంకెలు చెప్పండి: నాలుగు, ఏడు, రెండు, తొమ్మిది.", sub: "Now repeat: 4, 7, 2, 9." },
    { who: "you", text: "నాలుగు… ఏడు… రెండు… తొమ్మిది.", sub: "Four… seven… two… nine." },
    { who: "sys", text: "ధన్యవాదాలు. మీ జీవన ధృవీకరణ పత్రం జారీ చేయబడింది. మీ పెన్షన్ కొనసాగుతుంది.", sub: "Your certificate is issued.", badge: true },
  ],
  kn: [
    { who: "sys", text: "ನಮಸ್ಕಾರ ಬಸವರಾಜ ಅವರೇ. ಇದು ನಿಮ್ಮ ಜೀವನ ಪ್ರಮಾಣಪತ್ರಕ್ಕಾಗಿ ಕರೆ. ದಯವಿಟ್ಟು ನಿಮ್ಮ ಪೂರ್ಣ ಹೆಸರು ಮತ್ತು ಊರು ಹೇಳಿ.", sub: "Please tell us your name and village." },
    { who: "you", text: "ನನ್ನ ಹೆಸರು ಬಸವರಾಜ ಪಾಟೀಲ, ಧಾರವಾಡ.", sub: "My name is Basavaraj Patil, Dharwad." },
    { who: "sys", text: "ಧನ್ಯವಾದಗಳು. ಈ ಸಂಖ್ಯೆಗಳನ್ನು ಹೇಳಿ: ನಾಲ್ಕು, ಏಳು, ಎರಡು, ಒಂಬತ್ತು.", sub: "Now repeat: 4, 7, 2, 9." },
    { who: "you", text: "ನಾಲ್ಕು… ಏಳು… ಎರಡು… ಒಂಬತ್ತು.", sub: "Four… seven… two… nine." },
    { who: "sys", text: "ಧನ್ಯವಾದಗಳು. ನಿಮ್ಮ ಜೀವನ ಪ್ರಮಾಣಪತ್ರ ನೀಡಲಾಗಿದೆ. ನಿಮ್ಮ ಪಿಂಚಣಿ ಮುಂದುವರಿಯುತ್ತದೆ.", sub: "Your certificate is issued.", badge: true },
  ],
  ml: [
    { who: "sys", text: "നമസ്കാരം ഗോപാലൻ ചേട്ടാ. ഇത് നിങ്ങളുടെ ലൈഫ് സർട്ടിഫിക്കറ്റിനായുള്ള വിളിയാണ്. ദയവായി മുഴുവൻ പേരും നാടും പറയൂ.", sub: "Please tell us your name and village." },
    { who: "you", text: "എന്റെ പേര് ഗോപാലൻ നായർ, തൃശ്ശൂർ.", sub: "My name is Gopalan Nair, Thrissur." },
    { who: "sys", text: "നന്ദി. ഈ അക്കങ്ങൾ പറയൂ: നാല്, ഏഴ്, രണ്ട്, ഒൻപത്.", sub: "Now repeat: 4, 7, 2, 9." },
    { who: "you", text: "നാല്… ഏഴ്… രണ്ട്… ഒൻപത്.", sub: "Four… seven… two… nine." },
    { who: "sys", text: "നന്ദി. നിങ്ങളുടെ ലൈഫ് സർട്ടിഫിക്കറ്റ് നൽകി. പെൻഷൻ തുടരും.", sub: "Your certificate is issued.", badge: true },
  ],
  mr: [
    { who: "sys", text: "नमस्कार सुरेशराव. ही तुमच्या हयात प्रमाणपत्रासाठीची कॉल आहे. कृपया तुमचे पूर्ण नाव आणि गाव सांगा.", sub: "Please tell us your name and village." },
    { who: "you", text: "माझे नाव सुरेश पाटील, पुणे.", sub: "My name is Suresh Patil, Pune." },
    { who: "sys", text: "धन्यवाद. आता हे अंक म्हणा: चार, सात, दोन, नऊ.", sub: "Now repeat: 4, 7, 2, 9." },
    { who: "you", text: "चार… सात… दोन… नऊ.", sub: "Four… seven… two… nine." },
    { who: "sys", text: "धन्यवाद. तुमचे हयात प्रमाणपत्र जारी झाले आहे. तुमची पेन्शन सुरू राहील.", sub: "Your certificate is issued.", badge: true },
  ],
  bn: [
    { who: "sys", text: "নমস্কার অণিমা দেবী। এটি আপনার জীবন শংসাপত্রের জন্য ফোন। অনুগ্রহ করে আপনার পুরো নাম আর গ্রামের নাম বলুন।", sub: "Please tell us your name and village." },
    { who: "you", text: "আমার নাম অণিমা সেন, হাওড়া।", sub: "My name is Anima Sen, Howrah." },
    { who: "sys", text: "ধন্যবাদ। এবার এই সংখ্যাগুলি বলুন: চার, সাত, দুই, নয়।", sub: "Now repeat: 4, 7, 2, 9." },
    { who: "you", text: "চার… সাত… দুই… নয়।", sub: "Four… seven… two… nine." },
    { who: "sys", text: "ধন্যবাদ। আপনার জীবন শংসাপত্র জারি হয়েছে। আপনার পেনশন চালু থাকবে।", sub: "Your certificate is issued.", badge: true },
  ],
};

const TTS: Record<Language, string> = { en: "en-IN", hi: "hi-IN", ta: "ta-IN", te: "te-IN", kn: "kn-IN", ml: "ml-IN", mr: "mr-IN", bn: "bn-IN" };

function speak(text: string, lang: Language): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return setTimeout(resolve, 1600);
    const u = new SpeechSynthesisUtterance(text);
    u.lang = TTS[lang];
    u.rate = 0.95;
    const voice = window.speechSynthesis.getVoices().find((v) => v.lang?.toLowerCase().startsWith(TTS[lang].slice(0, 2)));
    if (voice) u.voice = voice;
    u.onend = () => resolve();
    u.onerror = () => resolve();
    window.speechSynthesis.speak(u);
  });
}

export function CallPreview({ lang, title, subtitle }: { lang: Language; title: string; subtitle: string }) {
  const lines = SCRIPT[lang] ?? SCRIPT.en;
  const [shown, setShown] = useState(1);
  const [playing, setPlaying] = useState(false);
  const stop = useRef(false);

  // Silent auto-play loop when not narrating
  useEffect(() => {
    setShown(1);
  }, [lang]);
  useEffect(() => {
    if (playing) return;
    const id = setInterval(() => setShown((n) => (n >= lines.length ? 1 : n + 1)), 2600);
    return () => clearInterval(id);
  }, [playing, lines.length]);

  const play = async () => {
    if (playing) {
      stop.current = true;
      window.speechSynthesis?.cancel();
      setPlaying(false);
      return;
    }
    stop.current = false;
    setPlaying(true);
    for (let i = 0; i < lines.length; i++) {
      if (stop.current) break;
      setShown(i + 1);
      const l = lines[i];
      if (l.who === "sys") await speak(l.text, lang);
      else await new Promise((r) => setTimeout(r, 1900));
    }
    setPlaying(false);
  };

  return (
    <section className="relative py-20" aria-labelledby="call-preview">
      <div className="mx-auto grid max-w-6xl items-center gap-14 px-5 sm:px-8 lg:grid-cols-[0.95fr_1.05fr]">
        <div>
          <p className="text-sm font-bold uppercase tracking-[0.2em] text-marigold-600">Hear it for yourself</p>
          <h2 id="call-preview" className="mt-3 text-4xl font-extrabold tracking-tight text-ink sm:text-5xl">
            {title}
          </h2>
          <p className="mt-5 text-xl leading-relaxed text-ink-soft">{subtitle}</p>
          <button
            onClick={play}
            className="mt-8 inline-flex items-center gap-3 rounded-full bg-ink px-7 py-4 text-lg font-bold text-white shadow-lg shadow-ink/20 transition hover:scale-[1.02] active:scale-[0.99]"
          >
            {playing ? <Pause className="h-6 w-6" aria-hidden /> : <Play className="h-6 w-6" aria-hidden />}
            {playing ? "Stop" : "Play a sample call"}
            <Volume2 className="h-5 w-5 opacity-60" aria-hidden />
          </button>
          <ul className="mt-8 space-y-3 text-lg text-ink-soft">
            {["About 60 seconds, start to finish", "Random numbers stop recordings being replayed", "Every unsure case is checked by a person"].map((x) => (
              <li key={x} className="flex items-center gap-3">
                <ShieldCheck className="h-6 w-6 shrink-0 text-leaf-600" aria-hidden />
                {x}
              </li>
            ))}
          </ul>
        </div>

        {/* Phone */}
        <div className="relative mx-auto w-full max-w-[380px]">
          <div className="pointer-events-none absolute -inset-10 rounded-full bg-marigold-300/30 blur-3xl" aria-hidden />
          <div className="relative rounded-[3rem] bg-ink p-3 shadow-2xl shadow-ink/40 ring-1 ring-white/10">
            <div className="relative overflow-hidden rounded-[2.4rem] bg-gradient-to-b from-[#1f1a17] to-[#0f0d0c]">
              <div className="mx-auto mt-3 h-6 w-28 rounded-full bg-black" aria-hidden />
              <div className="px-6 pb-4 pt-5 text-center text-white">
                <p className="text-xs uppercase tracking-[0.25em] text-white/50">Pension Department · National pilot</p>
                <p className="mt-1 text-2xl font-bold">Life Certificate Call</p>
                <div className="mt-3 flex h-8 items-end justify-center gap-1" aria-hidden>
                  {Array.from({ length: 24 }).map((_, i) => (
                    <motion.span
                      key={i}
                      className="w-1 rounded-full bg-gradient-to-t from-marigold-500 to-sky-300"
                      animate={{ height: [6, 8 + ((i * 7) % 22), 6] }}
                      transition={{ duration: 0.9 + (i % 5) * 0.15, repeat: Infinity, ease: "easeInOut", delay: i * 0.03 }}
                    />
                  ))}
                </div>
              </div>
              <div className="flex h-[360px] flex-col justify-end gap-3 overflow-hidden px-4 pb-6">
                <AnimatePresence initial={false}>
                  {lines.slice(Math.max(0, shown - 4), shown).map((l, idx) => (
                    <motion.div
                      key={`${lang}-${Math.max(0, shown - 4) + idx}`}
                      layout
                      initial={{ opacity: 0, y: 16, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -10 }}
                      transition={{ type: "spring", stiffness: 320, damping: 28 }}
                      className={`max-w-[85%] rounded-3xl px-4 py-3 text-[15px] leading-snug ${
                        l.who === "sys"
                          ? "self-start rounded-bl-md bg-white/10 text-white"
                          : "self-end rounded-br-md bg-gradient-to-br from-marigold-400 to-navy-600 text-white"
                      }`}
                    >
                      <p>{l.text}</p>
                      {l.sub && <p className="mt-1 text-xs opacity-60">{l.sub}</p>}
                      {l.badge && (
                        <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-2.5 py-1 text-xs font-bold text-emerald-300">
                          <BadgeCheck className="h-4 w-4" aria-hidden /> Certificate PZH-TN-2026-000124 issued
                        </p>
                      )}
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

const POWERED = [
  { name: "Wispr Flow", what: "Hears every answer, in every language", star: true },
  { name: "Twilio", what: "Real phone calls & SMS" },
  { name: "Gemini", what: "Natural Indian-language voice" },
  { name: "ECAPA-TDNN", what: "Voice biometrics" },
  { name: "Ed25519", what: "Tamper-proof certificates" },
];

export function PoweredBy() {
  return (
    <section className="py-8" aria-label="Technology">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <p className="text-center text-sm font-bold uppercase tracking-[0.2em] text-ink-mute">Built on</p>
        <div className="mt-5 flex flex-wrap items-stretch justify-center gap-3">
          {POWERED.map((p, i) => (
            <motion.div
              key={p.name}
              initial={{ opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.06 }}
              className={
                "star" in p
                  ? "rounded-2xl bg-gradient-to-br from-indigo-600 via-fuchsia-600 to-marigold-600 px-6 py-3 text-center text-white shadow-lg shadow-fuchsia-500/25"
                  : "rounded-2xl border border-marigold-100 bg-white/70 px-5 py-3 text-center shadow-soft backdrop-blur"
              }
            >
              <p className={"star" in p ? "text-lg font-extrabold tracking-tight" : "text-lg font-extrabold tracking-tight text-ink"}>
                {"star" in p ? "✦ " : ""}
                {p.name}
              </p>
              <p className={"star" in p ? "text-sm text-white/80" : "text-sm text-ink-mute"}>{p.what}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
