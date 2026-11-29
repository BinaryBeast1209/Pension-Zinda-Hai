"use client";

import { useState } from "react";
import { FileSignature, Mic, ShieldCheck } from "lucide-react";
import type { Language, Pensioner } from "@pzh/api-client";
import { api, errorMessage } from "@/lib/api";
import { cn, LANGUAGE_LABEL } from "@/lib/utils";
import { Button, Field, Modal, Textarea } from "./ui";
import { useToast } from "./toast";

/** Consent script read aloud to the pensioner (DPDP Act 2023: free, specific, informed consent for biometric processing). */
export const CONSENT_SCRIPT: Record<Language, string> = {
  en: "We will record your voice to create a voiceprint. It will be used only to confirm that you are alive and to continue your pension. Your voice is stored securely in India and is never shared or sold. You can withdraw this consent at any time by calling the helpline or visiting the pension office, and you can always prove life in person instead. Do you agree?",
  hi: "हम आपकी आवाज़ रिकॉर्ड करके एक वॉइसप्रिंट बनाएंगे। इसका उपयोग केवल यह पुष्टि करने के लिए होगा कि आप जीवित हैं, ताकि आपकी पेंशन जारी रहे। आपकी आवाज़ भारत में सुरक्षित रखी जाती है और किसी के साथ साझा या बेची नहीं जाती। आप किसी भी समय हेल्पलाइन पर कॉल करके या पेंशन कार्यालय जाकर यह सहमति वापस ले सकते हैं, और आप हमेशा व्यक्तिगत रूप से भी जीवन प्रमाण दे सकते हैं। क्या आप सहमत हैं?",
  ta: "உங்கள் குரலைப் பதிவு செய்து ஒரு குரல் அடையாளம் உருவாக்குவோம். நீங்கள் உயிருடன் இருப்பதை உறுதி செய்து உங்கள் ஓய்வூதியத்தைத் தொடர மட்டுமே இது பயன்படுத்தப்படும். உங்கள் குரல் இந்தியாவில் பாதுகாப்பாக வைக்கப்படும்; யாருடனும் பகிரப்படாது, விற்கப்படாது. உதவி எண்ணை அழைத்தோ ஓய்வூதிய அலுவலகத்திற்குச் சென்றோ எப்போது வேண்டுமானாலும் இந்த ஒப்புதலைத் திரும்பப் பெறலாம்; நேரில் சென்றும் உயிர்ச் சான்று அளிக்கலாம். நீங்கள் ஒப்புக்கொள்கிறீர்களா?",
  te: "మీ గొంతును రికార్డ్ చేసి ఒక వాయిస్‌ప్రింట్ తయారు చేస్తాము. మీరు జీవించి ఉన్నారని నిర్ధారించి మీ పెన్షన్ కొనసాగించడానికి మాత్రమే దీనిని ఉపయోగిస్తాము. మీ గొంతు భారతదేశంలో సురక్షితంగా ఉంచబడుతుంది; ఎవరితోనూ పంచుకోబడదు, అమ్మబడదు. హెల్ప్‌లైన్‌కు కాల్ చేసి లేదా పెన్షన్ కార్యాలయానికి వెళ్లి ఎప్పుడైనా ఈ సమ్మతిని ఉపసంహరించుకోవచ్చు; ఎప్పుడైనా స్వయంగా వెళ్లి జీవన ధ్రువీకరణ ఇవ్వవచ్చు. మీరు అంగీకరిస్తారా?",
  kn: "ನಿಮ್ಮ ಧ್ವನಿಯನ್ನು ರೆಕಾರ್ಡ್ ಮಾಡಿ ಒಂದು ಧ್ವನಿ ಗುರುತು ತಯಾರಿಸುತ್ತೇವೆ. ನೀವು ಜೀವಂತವಾಗಿದ್ದೀರಿ ಎಂದು ಖಚಿತಪಡಿಸಿ ನಿಮ್ಮ ಪಿಂಚಣಿ ಮುಂದುವರಿಸಲು ಮಾತ್ರ ಇದನ್ನು ಬಳಸಲಾಗುತ್ತದೆ. ನಿಮ್ಮ ಧ್ವನಿಯನ್ನು ಭಾರತದಲ್ಲಿ ಸುರಕ್ಷಿತವಾಗಿ ಇಡಲಾಗುತ್ತದೆ; ಯಾರೊಂದಿಗೂ ಹಂಚಿಕೊಳ್ಳುವುದಿಲ್ಲ, ಮಾರಾಟ ಮಾಡುವುದಿಲ್ಲ. ಸಹಾಯವಾಣಿಗೆ ಕರೆ ಮಾಡಿ ಅಥವಾ ಪಿಂಚಣಿ ಕಚೇರಿಗೆ ಭೇಟಿ ನೀಡಿ ಯಾವಾಗ ಬೇಕಾದರೂ ಈ ಒಪ್ಪಿಗೆಯನ್ನು ಹಿಂಪಡೆಯಬಹುದು; ಸ್ವತಃ ಹೋಗಿ ಜೀವನ ಪ್ರಮಾಣವನ್ನೂ ನೀಡಬಹುದು. ನೀವು ಒಪ್ಪುತ್ತೀರಾ?",
  ml: "നിങ്ങളുടെ ശബ്ദം റെക്കോർഡ് ചെയ്ത് ഒരു ശബ്ദ മുദ്ര ഉണ്ടാക്കും. നിങ്ങൾ ജീവിച്ചിരിക്കുന്നുവെന്ന് ഉറപ്പാക്കി പെൻഷൻ തുടരാൻ മാത്രമാണ് ഇത് ഉപയോഗിക്കുക. നിങ്ങളുടെ ശബ്ദം ഇന്ത്യയിൽ സുരക്ഷിതമായി സൂക്ഷിക്കും; ആരുമായും പങ്കിടുകയോ വിൽക്കുകയോ ഇല്ല. ഹെൽപ്‌ലൈനിൽ വിളിച്ചോ പെൻഷൻ ഓഫീസിൽ ചെന്നോ എപ്പോൾ വേണമെങ്കിലും ഈ സമ്മതം പിൻവലിക്കാം; നേരിട്ട് ചെന്ന് ലൈഫ് സർട്ടിഫിക്കറ്റ് നൽകാനും കഴിയും. നിങ്ങൾ സമ്മതിക്കുന്നുണ്ടോ?",
  mr: "आम्ही तुमचा आवाज रेकॉर्ड करून एक आवाज-ठसा तयार करू. तुम्ही हयात आहात याची खात्री करून तुमची पेन्शन सुरू ठेवण्यासाठीच त्याचा वापर होईल. तुमचा आवाज भारतात सुरक्षित ठेवला जातो; तो कोणालाही दिला किंवा विकला जात नाही. हेल्पलाइनवर कॉल करून किंवा पेन्शन कार्यालयात जाऊन तुम्ही कधीही ही संमती मागे घेऊ शकता, आणि नेहमी प्रत्यक्ष जाऊनही हयातीचा दाखला देऊ शकता. तुम्ही सहमत आहात का?",
  bn: "আমরা আপনার কণ্ঠস্বর রেকর্ড করে একটি ভয়েসপ্রিন্ট তৈরি করব। আপনি জীবিত আছেন তা নিশ্চিত করে আপনার পেনশন চালু রাখতে শুধু এটি ব্যবহার করা হবে। আপনার কণ্ঠস্বর ভারতে সুরক্ষিত রাখা হয়; কারও সঙ্গে ভাগ করা বা বিক্রি করা হয় না। হেল্পলাইনে ফোন করে বা পেনশন অফিসে গিয়ে যেকোনো সময় এই সম্মতি প্রত্যাহার করতে পারেন, এবং সবসময় সশরীরে গিয়েও জীবন শংসাপত্র দিতে পারেন। আপনি কি রাজি?",
};

export function ConsentPanel({ pensioner, onDone, compact }: { pensioner: Pensioner; onDone: (p: Pensioner) => void; compact?: boolean }) {
  const toast = useToast();
  const [method, setMethod] = useState<"verbal_recorded" | "signed">("verbal_recorded");
  const [notes, setNotes] = useState("");
  const [showEn, setShowEn] = useState(pensioner.language === "en");
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    try {
      const p = await api.gov.recordConsent(pensioner.id, { method, notes: notes.trim() || undefined });
      toast({ tone: "success", title: "Consent recorded", description: "Biometric processing is now permitted for this pensioner." });
      onDone(p);
    } catch (e) {
      toast({ tone: "error", title: "Could not record consent", description: errorMessage(e) });
    } finally {
      setSaving(false);
    }
  };

  const lang = showEn ? "en" : pensioner.language;

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-indigo-400/20 bg-gradient-to-br from-indigo-500/10 to-transparent p-5">
        <div className="mb-3 flex items-center justify-between">
          <p className="label text-indigo-200/80">Read aloud to the pensioner · {LANGUAGE_LABEL[lang]}</p>
          {pensioner.language !== "en" && (
            <button onClick={() => setShowEn((s) => !s)} className="text-xs text-indigo-300 hover:text-indigo-200">
              {showEn ? `Show ${LANGUAGE_LABEL[pensioner.language]}` : "Show English"}
            </button>
          )}
        </div>
        <p className={cn("leading-relaxed text-slate-100", compact ? "text-[15px]" : "text-[17px]")}>{CONSENT_SCRIPT[lang]}</p>
      </div>

      <div>
        <p className="mb-2 text-[13px] font-medium text-slate-300">How was consent given?</p>
        <div className="grid gap-3 sm:grid-cols-2">
          {(
            [
              { v: "verbal_recorded", icon: Mic, t: "Verbal, recorded", d: "Pensioner said yes; it is captured in the first enrolment sample." },
              { v: "signed", icon: FileSignature, t: "Signed form", d: "Pensioner signed or thumb-printed the paper consent form." },
            ] as const
          ).map((o) => (
            <button
              key={o.v}
              type="button"
              onClick={() => setMethod(o.v)}
              className={cn(
                "flex gap-3 rounded-2xl border p-4 text-left transition",
                method === o.v ? "border-indigo-400/50 bg-indigo-500/10" : "border-white/10 bg-white/[0.02] hover:border-white/20"
              )}
            >
              <o.icon className={cn("mt-0.5 h-5 w-5 shrink-0", method === o.v ? "text-indigo-300" : "text-slate-500")} />
              <div>
                <p className="text-sm font-medium text-white">{o.t}</p>
                <p className="mt-0.5 text-xs text-slate-400">{o.d}</p>
              </div>
            </button>
          ))}
        </div>
      </div>

      <Field label="Notes (optional)" hint="e.g. witnessed by son, read in Marathi twice">
        <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} className="min-h-[72px]" />
      </Field>

      <div className="flex items-center justify-between gap-3">
        <p className="flex items-center gap-2 text-xs text-slate-500">
          <ShieldCheck className="h-4 w-4 text-cyan-300" /> Recorded under DPDP Act 2023 with your officer ID.
        </p>
        <Button variant="primary" onClick={save} loading={saving}>
          Pensioner agrees — record consent
        </Button>
      </div>
    </div>
  );
}

export function ConsentModal({ open, onClose, pensioner, onDone }: { open: boolean; onClose: () => void; pensioner: Pensioner; onDone: (p: Pensioner) => void }) {
  return (
    <Modal open={open} onClose={onClose} title="Record informed consent" subtitle="Required before any voice can be recorded or processed." size="lg">
      <ConsentPanel
        pensioner={pensioner}
        onDone={(p) => {
          onDone(p);
          onClose();
        }}
      />
    </Modal>
  );
}
