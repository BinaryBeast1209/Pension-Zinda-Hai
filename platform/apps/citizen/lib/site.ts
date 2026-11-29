/**
 * Public-site content for the citizen portal (landing, About, Help, Accessibility, Policies).
 * Kept separate from lib/i18n.ts (UI strings) because it is structured, long-form content.
 * en/hi/ta/te provide every field (the `Site` type enforces it). kn/ml/mr/bn translate the landing page
 * and fall back to English for the long-form pages — see site-extra.ts.
 */
import type { Language } from "@pzh/api-client";
import { bn, kn, ml, mr, type DeepPartial } from "./site-extra";

type Item = { t: string; d: string };
type Notice = { date: string; t: string; tag?: string };
type QA = { q: string; a: string };
type Section = { h: string; p: string[]; list?: string[] };

export interface Site {
  util: { skip: string; text: string; contrast: string; sitemap: string; demo: string };
  header: { title: string; sub: string; dept: string };
  nav: { home: string; about: string; how: string; services: string; help: string; contact: string; dashboard: string; certificates: string; verifyVoice: string; login: string; menu: string };
  ticker: { label: string; items: string[] };
  hero: {
    kicker: string; title: string; accent: string; sub: string; cta1: string; cta2: string; anyPhone: string;
    panelTitle: string; panelSub: string; verifyLabel: string; verifyPh: string; verifyBtn: string; or: string; statusBtn: string; statusSub: string;
  };
  facts: Item[];
  services: { title: string; sub: string; items: Item[]; open: string };
  dates: { title: string; sub: string; items: { d: string; t: string; s: string }[] };
  who: { title: string; items: string[] };
  need: { title: string; items: string[]; note: string };
  how: { title: string; sub: string; steps: Item[]; listen: string };
  notices: { title: string; all: string; items: Notice[] };
  safety: { title: string; items: string[] };
  stats: { title: string; pensioners: string; certificates: string; seconds: string; languages: string; note: string };
  trust: { title: string; items: Item[] };
  faq: { title: string; more: string; items: QA[] };
  helpBand: { title: string; sub: string; phoneLabel: string; phone: string; hours: string; emailLabel: string; email: string; cta: string };
  footer: {
    about: string; cols: { h: string; links: { l: string; href: string }[] }[]; updated: string; disclaimer: string; rights: string; visitors: string;
  };
  extra: {
    daysLeft: string; lastDay: string; closed: string; closedSub: string; openSub: string; verifyNow: string;
    units: [string, string, string, string];
    langTitle: string; langSub: string; selected: string;
    callLive: string; prompt: string; reply: string; digits: string; issued: string; bankOk: string; verifiedCycle: string; certOf: string;
  };
  pages: {
    crumbHome: string;
    about: { title: string; sub: string; sections: Section[] };
    help: { title: string; sub: string; contactTitle: string; grievanceTitle: string; grievanceSub: string; fName: string; fPhone: string; fPpo: string; fType: string; fTypes: string[]; fMsg: string; fSubmit: string; fDone: string; fRef: string; campsTitle: string; camps: { name: string; place: string; when: string }[] };
    access: { title: string; sub: string; sections: Section[] };
    policies: { title: string; sub: string; sections: Section[] };
  };
}

/* ------------------------------------------------------------------ EN */
const en: Site = {
  util: { skip: "Skip to main content", text: "Text size", contrast: "High contrast", sitemap: "Sitemap", demo: "Demonstration service · not an official Government website" },
  header: { title: "Pension Zinda Hai", sub: "Voice Life Certificate Service for Pensioners", dept: "A citizen service for pension departments and banks" },
  nav: { home: "Home", about: "About the service", how: "How it works", services: "Services", help: "Help & FAQs", contact: "Contact", dashboard: "My dashboard", certificates: "My certificates", verifyVoice: "Verify by voice", login: "Pensioner login", menu: "Menu" },
  ticker: {
    label: "What's new",
    items: [
      "Last date to submit your 2026 life certificate is 30 November 2026",
      "Verification calls are now being made to all enrolled pensioners",
      "Pensioners aged 80 and above could submit from 1 October 2026",
      "Calls are available in 8 languages: Hindi, Bengali, Marathi, Telugu, Tamil, Kannada, Malayalam and English",
      "We will never ask for your OTP, PIN or bank details on a call",
    ],
  },
  hero: {
    kicker: "Annual life certificate · Jeevan Pramaan by voice",
    title: "Submit your life certificate",
    accent: "with one phone call.",
    sub: "No queues, no fingerprints, no smartphone. We call you, you speak for a minute in your own language, and your certificate goes to your bank.",
    cta1: "Verify by voice now",
    cta2: "How it works",
    anyPhone: "Works on any phone — keypad phones and landlines too",
    panelTitle: "Quick services",
    panelSub: "For pensioners, families and banks",
    verifyLabel: "Verify a life certificate",
    verifyPh: "Certificate number, e.g. PZH-IN-2026-000123",
    verifyBtn: "Verify",
    or: "or",
    statusBtn: "Check my status",
    statusSub: "Log in with your registered mobile number and OTP",
  },
  facts: [
    { t: "1 call", d: "about a minute, once a year" },
    { t: "8 languages", d: "Hindi · Bengali · Marathi · Tamil and more" },
    { t: "Any phone", d: "keypad, smartphone or landline" },
    { t: "₹0", d: "free for every pensioner" },
  ],
  services: {
    title: "Online services",
    sub: "Everything a pensioner or family member needs, in one place.",
    open: "Open",
    items: [
      { t: "Submit life certificate", d: "Take the verification call now, from this website." },
      { t: "Check certificate status", d: "See whether this year's certificate is issued." },
      { t: "Download certificate", d: "Get your signed certificate as a PDF with QR code." },
      { t: "Verify a certificate", d: "Banks and families can check any certificate is genuine." },
      { t: "Find an enrolment camp", d: "Enrol your voice once at a nearby camp or branch." },
      { t: "Report a problem", d: "Raise a grievance and track it with a reference number." },
    ],
  },
  dates: {
    title: "Important dates · 2026 cycle",
    sub: "Your pension continues only if the certificate reaches your bank in time.",
    items: [
      { d: "1 Oct", t: "Window opens for 80+", s: "Pensioners aged 80 and above" },
      { d: "1 Nov", t: "Window opens for all", s: "Verification calls begin" },
      { d: "30 Nov", t: "Last date", s: "Certificate must be issued" },
      { d: "1 Dec", t: "Pension held if missing", s: "Released as soon as you verify" },
    ],
  },
  who: {
    title: "Who needs to submit",
    items: [
      "Central and State Government pensioners",
      "EPS-95 pensioners (EPFO)",
      "Defence and family pensioners",
      "Anyone whose bank asks for an annual life certificate",
    ],
  },
  need: {
    title: "What you need",
    items: ["Your registered mobile or landline", "Your voice — a minute of your time"],
    note: "No Aadhaar card, no fingerprint, no smartphone, no travel.",
  },
  how: {
    title: "How it works",
    sub: "Enrol once. After that, one short call every year.",
    listen: "Listen to a sample call",
    steps: [
      { t: "Enrol once", d: "At a camp, pension office or bank branch, an officer records your consent and three short voice samples." },
      { t: "We call you", d: "In November, a call comes from our official number during your call window." },
      { t: "You speak", d: "Say your name, then repeat four numbers you hear. It takes about a minute." },
      { t: "Certificate issued", d: "A digitally signed certificate is sent to your bank, and you get an SMS." },
    ],
  },
  notices: {
    title: "Notices & announcements",
    all: "View all",
    items: [
      { date: "29 Nov 2026", t: "Reminder: last date for the 2026 life certificate is 30 November", tag: "Important" },
      { date: "05 Nov 2026", t: "Missed your call? Use “Verify by voice” on this website at any time", tag: "New" },
      { date: "01 Nov 2026", t: "Verification calls started for all enrolled pensioners" },
      { date: "01 Oct 2026", t: "Early window opened for pensioners aged 80 and above" },
      { date: "15 Sep 2026", t: "Kannada, Malayalam, Marathi and Bengali added — the call now speaks 8 languages" },
    ],
  },
  safety: {
    title: "Stay safe from fraud",
    items: [
      "We never ask for your OTP, PIN, password or bank details on a call.",
      "We only ask you to say your name and repeat numbers.",
      "If someone asks for money or an OTP, hang up and call the helpline.",
    ],
  },
  stats: { title: "The service so far", pensioners: "Pensioners served", certificates: "Certificates issued", seconds: "Average call, seconds", languages: "Languages", note: "Live figures from this demonstration system" },
  trust: {
    title: "Built for trust",
    items: [
      { t: "Data stays in India", d: "Recordings and records are stored only on servers in India." },
      { t: "Encrypted always", d: "Your voice and details are encrypted in transit and at rest." },
      { t: "A person always reviews", d: "If the system is unsure, an officer decides. A machine never rejects you." },
      { t: "Only with consent", d: "Your voiceprint is created only after you agree, before an officer." },
    ],
  },
  faq: {
    title: "Frequently asked questions",
    more: "See all FAQs",
    items: [
      { q: "Do I need a smartphone?", a: "No. Any phone works — mobile, keypad phone or landline. We call you." },
      { q: "What if I have a cold or my voice sounds different?", a: "That is fine. If the system is unsure, an officer listens and decides. Your pension is not stopped." },
      { q: "How do I know the call is genuine?", a: "We never ask for your bank PIN, OTP or Aadhaar number. We only ask you to speak and repeat numbers." },
      { q: "Can my family help me?", a: "Family can help you take the call, but you must speak yourself. Your voice is your certificate." },
      { q: "What if I miss the call?", a: "We call again. You can also verify any time from this website using “Verify by voice”." },
      { q: "Where does my certificate go?", a: "It is sent to your pension-disbursing bank automatically. You can also download it here." },
    ],
  },
  helpBand: {
    title: "Need help?",
    sub: "Our helpline staff speak 8 Indian languages.",
    phoneLabel: "Toll-free helpline (demo)",
    phone: "1800-XXX-XXXX",
    hours: "Mon–Sat, 9:00 am – 6:00 pm",
    emailLabel: "Email (demo)",
    email: "help@pensionzindahai.example",
    cta: "Report a problem",
  },
  footer: {
    about: "A voice-based life certificate service for pensioners who cannot travel, use a smartphone or pass fingerprint and face checks.",
    cols: [
      { h: "Service", links: [{ l: "About the service", href: "/about" }, { l: "How it works", href: "/#how" }, { l: "Online services", href: "/#services" }, { l: "Verify a certificate", href: "/#verify" }] },
      { h: "Help", links: [{ l: "FAQs", href: "/help#faq" }, { l: "Contact us", href: "/help#contact" }, { l: "Report a problem", href: "/help#grievance" }, { l: "Enrolment camps", href: "/help#camps" }] },
      { h: "Policies", links: [{ l: "Privacy policy", href: "/policies#privacy" }, { l: "Terms of use", href: "/policies#terms" }, { l: "Hyperlinking policy", href: "/policies#links" }, { l: "Accessibility statement", href: "/accessibility" }] },
    ],
    updated: "Last updated: 29 November 2026",
    disclaimer: "This is a demonstration prototype built for the Scaler × Wispr Flow hackathon. It is not an official website of the Government of India or of any pension authority.",
    rights: "Content owned by the Pension Zinda Hai project.",
    visitors: "Best viewed in any modern browser · WCAG 2.1 AA",
  },
  extra: {
    daysLeft: "left to submit your 2026 life certificate",
    lastDay: "Today is the last day to submit your 2026 life certificate",
    closed: "The 2026 deadline has passed",
    closedSub: "Verify now — a held pension is released as soon as you verify.",
    openSub: "Deadline: 30 November 2026, 11:59 pm IST",
    verifyNow: "Verify now",
    units: ["days", "hours", "minutes", "seconds"],
    langTitle: "Speak in the language you think in",
    langSub: "Every call, every screen and every SMS is in your own language. Tap one to switch this website.",
    selected: "Selected",
    callLive: "Live call · Pension Office",
    prompt: "Please say your full name",
    reply: "Lakshmi Ammal",
    digits: "Now repeat: 4 · 7 · 1 · 9",
    issued: "Life certificate issued",
    bankOk: "Bank verified · pension continues",
    verifiedCycle: "verified this cycle",
    certOf: "Digitally signed · valid till 30 Nov 2027",
  },
  pages: {
    crumbHome: "Home",
    about: {
      title: "About the service",
      sub: "Why Pension Zinda Hai exists and how it keeps your pension safe.",
      sections: [
        { h: "The problem", p: ["Every year, pensioners must prove they are alive to keep receiving their pension. For many elderly people — bedridden, living far from a bank, with worn fingerprints or without a smartphone — this one visit is the hardest thing they do all year. When the certificate is late, the pension stops."] },
        { h: "What we do", p: ["Pension Zinda Hai turns the life certificate into a short phone call. We call the pensioner on any phone, in their own language. Their voice is matched with the voiceprint recorded at enrolment, and they repeat four random numbers to prove the call is live. A digitally signed certificate is then sent to their bank."] },
        { h: "Who can use it", p: ["The service is designed for pension departments and pension-disbursing banks to offer to their pensioners."], list: ["Central and State Government pensioners", "EPS-95 pensioners", "Defence and family pensioners", "Families who help an elderly parent"] },
        { h: "Enrolment", p: ["Enrolment is done once, in person, at a pension office, bank branch or enrolment camp. An officer records your consent and three short voice samples. After that, you never need to travel for your life certificate again."] },
        { h: "Your safety", p: ["No pension is ever stopped by a machine. If the system is not sure, a trained officer listens and decides, and a second officer confirms. Every action is recorded in a tamper-evident audit log."] },
      ],
    },
    help: {
      title: "Help & FAQs",
      sub: "Answers to common questions, contact details, and a form to report a problem.",
      contactTitle: "Contact us",
      grievanceTitle: "Report a problem",
      grievanceSub: "Tell us what went wrong. You will get a reference number to quote when you call.",
      fName: "Full name",
      fPhone: "Mobile number",
      fPpo: "PPO number (if known)",
      fType: "Type of problem",
      fTypes: ["I did not receive a call", "My verification failed", "My pension is on hold", "Suspicious call or fraud", "Other"],
      fMsg: "Describe the problem",
      fSubmit: "Submit",
      fDone: "Thank you. Your problem has been recorded.",
      fRef: "Reference number",
      campsTitle: "Upcoming enrolment camps (demo)",
      camps: [
        { name: "District Treasury Office", place: "Madurai, Tamil Nadu", when: "2–4 Dec 2026 · 10 am – 4 pm" },
        { name: "State Bank of India, Main Branch", place: "Lucknow, Uttar Pradesh", when: "6 Dec 2026 · 10 am – 2 pm" },
        { name: "Common Service Centre", place: "Guntur, Andhra Pradesh", when: "9 Dec 2026 · 11 am – 5 pm" },
        { name: "Pension Office, Ward 12", place: "Bengaluru, Karnataka", when: "12 Dec 2026 · 10 am – 4 pm" },
      ],
    },
    access: {
      title: "Accessibility statement",
      sub: "This website is built for elderly users and people with disabilities.",
      sections: [
        { h: "Our commitment", p: ["We aim to meet the Web Content Accessibility Guidelines (WCAG) 2.1 at level AA and the Guidelines for Indian Government Websites (GIGW)."] },
        { h: "Features", p: ["This website includes:"], list: ["Large text and buttons, and controls to make text bigger", "A high-contrast mode", "Full keyboard navigation with a visible focus outline", "Content in 8 languages: Hindi, Bengali, Marathi, Telugu, Tamil, Kannada, Malayalam and English", "A voice-first service that does not need reading or typing", "Support for screen readers"] },
        { h: "Feedback", p: ["If you find any part of this website hard to use, please tell us through the Help page."] },
      ],
    },
    policies: {
      title: "Website policies",
      sub: "Privacy, terms of use, hyperlinking and copyright.",
      sections: [
        { h: "Privacy policy", p: ["We collect only what is needed to issue your life certificate: your name, pension details, phone number and voice samples, with your consent. Voice recordings are encrypted and stored in India. We never sell or share your data for advertising.", "You may ask for your voiceprint to be deleted at any time through your pension office."] },
        { h: "Terms of use", p: ["This website is provided to help pensioners submit their life certificate. Do not attempt to verify on behalf of another person. Misuse may be reported to the authorities."] },
        { h: "Hyperlinking policy", p: ["You may link to this website without permission. Please do not load our pages inside frames on your website."] },
        { h: "Copyright", p: ["Material on this website may be reproduced free of charge, accurately and not in a misleading context, with the source acknowledged."] },
      ],
    },
  },
};

/* ------------------------------------------------------------------ HI */
const hi: Site = {
  util: { skip: "मुख्य सामग्री पर जाएँ", text: "अक्षर का आकार", contrast: "उच्च कंट्रास्ट", sitemap: "साइटमैप", demo: "प्रदर्शन सेवा · आधिकारिक सरकारी वेबसाइट नहीं" },
  header: { title: "पेंशन ज़िंदा है", sub: "पेंशनभोगियों के लिए आवाज़ से जीवन प्रमाण पत्र सेवा", dept: "पेंशन विभागों और बैंकों के लिए एक नागरिक सेवा" },
  nav: { home: "होम", about: "सेवा के बारे में", how: "यह कैसे काम करता है", services: "सेवाएँ", help: "सहायता व प्रश्न", contact: "संपर्क", dashboard: "मेरा डैशबोर्ड", certificates: "मेरे प्रमाण पत्र", verifyVoice: "आवाज़ से सत्यापन", login: "पेंशनभोगी लॉगिन", menu: "मेनू" },
  ticker: {
    label: "नया क्या है",
    items: [
      "2026 का जीवन प्रमाण पत्र जमा करने की अंतिम तिथि 30 नवंबर 2026 है",
      "सभी पंजीकृत पेंशनभोगियों को सत्यापन कॉल की जा रही हैं",
      "80 वर्ष और उससे अधिक आयु के पेंशनभोगी 1 अक्टूबर 2026 से जमा कर सकते थे",
      "कॉल 8 भारतीय भाषाओं में उपलब्ध हैं — हिंदी, बांग्ला, मराठी, तेलुगु, तमिल, कन्नड़, मलयालम और अंग्रेज़ी",
      "हम कॉल पर कभी भी आपका OTP, PIN या बैंक विवरण नहीं माँगते",
    ],
  },
  hero: {
    kicker: "वार्षिक जीवन प्रमाण पत्र · आवाज़ से जीवन प्रमाण",
    title: "अपना जीवन प्रमाण पत्र जमा करें",
    accent: "बस एक फ़ोन कॉल से।",
    sub: "न लाइन, न अंगूठा, न स्मार्टफ़ोन। हम आपको फ़ोन करते हैं, आप अपनी भाषा में एक मिनट बोलते हैं, और आपका प्रमाण पत्र आपके बैंक पहुँच जाता है।",
    cta1: "अभी आवाज़ से सत्यापन करें",
    cta2: "यह कैसे काम करता है",
    anyPhone: "हर फ़ोन पर — बटन वाले फ़ोन और लैंडलाइन पर भी",
    panelTitle: "त्वरित सेवाएँ",
    panelSub: "पेंशनभोगियों, परिवारों और बैंकों के लिए",
    verifyLabel: "जीवन प्रमाण पत्र जाँचें",
    verifyPh: "प्रमाण पत्र संख्या, जैसे PZH-IN-2026-000123",
    verifyBtn: "जाँचें",
    or: "या",
    statusBtn: "मेरी स्थिति देखें",
    statusSub: "अपने पंजीकृत मोबाइल नंबर और OTP से लॉगिन करें",
  },
  facts: [
    { t: "1 कॉल", d: "लगभग एक मिनट, साल में एक बार" },
    { t: "8 भाषाएँ", d: "हिंदी · बांग्ला · मराठी · तमिल और अन्य" },
    { t: "कोई भी फ़ोन", d: "बटन वाला, स्मार्टफ़ोन या लैंडलाइन" },
    { t: "₹0", d: "हर पेंशनभोगी के लिए निःशुल्क" },
  ],
  services: {
    title: "ऑनलाइन सेवाएँ",
    sub: "पेंशनभोगी या परिवार को जो चाहिए, सब एक जगह।",
    open: "खोलें",
    items: [
      { t: "जीवन प्रमाण पत्र जमा करें", d: "इसी वेबसाइट से अभी सत्यापन कॉल करें।" },
      { t: "प्रमाण पत्र की स्थिति", d: "देखें कि इस साल का प्रमाण पत्र जारी हुआ या नहीं।" },
      { t: "प्रमाण पत्र डाउनलोड करें", d: "QR कोड वाला हस्ताक्षरित प्रमाण पत्र PDF में पाएँ।" },
      { t: "प्रमाण पत्र जाँचें", d: "बैंक और परिवार किसी भी प्रमाण पत्र की असलियत जाँच सकते हैं।" },
      { t: "पंजीकरण शिविर खोजें", d: "पास के शिविर या शाखा में एक बार अपनी आवाज़ दर्ज कराएँ।" },
      { t: "शिकायत दर्ज करें", d: "शिकायत दर्ज करें और संदर्भ संख्या से उसकी स्थिति जानें।" },
    ],
  },
  dates: {
    title: "महत्वपूर्ण तिथियाँ · 2026",
    sub: "पेंशन तभी जारी रहती है जब प्रमाण पत्र समय पर बैंक पहुँचे।",
    items: [
      { d: "1 अक्टू", t: "80+ के लिए शुरू", s: "80 वर्ष और अधिक आयु वाले" },
      { d: "1 नवं", t: "सभी के लिए शुरू", s: "सत्यापन कॉल शुरू" },
      { d: "30 नवं", t: "अंतिम तिथि", s: "प्रमाण पत्र जारी होना ज़रूरी" },
      { d: "1 दिसं", t: "न होने पर पेंशन रुकेगी", s: "सत्यापन होते ही फिर जारी" },
    ],
  },
  who: { title: "किसे जमा करना है", items: ["केंद्र और राज्य सरकार के पेंशनभोगी", "EPS-95 पेंशनभोगी (EPFO)", "रक्षा और पारिवारिक पेंशनभोगी", "जिनसे बैंक वार्षिक जीवन प्रमाण पत्र माँगता है"] },
  need: { title: "आपको क्या चाहिए", items: ["आपका पंजीकृत मोबाइल या लैंडलाइन", "आपकी आवाज़ — बस एक मिनट"], note: "न आधार कार्ड, न अंगूठा, न स्मार्टफ़ोन, न कहीं जाना।" },
  how: {
    title: "यह कैसे काम करता है",
    sub: "एक बार पंजीकरण। उसके बाद हर साल बस एक छोटी कॉल।",
    listen: "नमूना कॉल सुनें",
    steps: [
      { t: "एक बार पंजीकरण", d: "शिविर, पेंशन कार्यालय या बैंक शाखा में अधिकारी आपकी सहमति और तीन छोटे आवाज़ नमूने दर्ज करते हैं।" },
      { t: "हम फ़ोन करते हैं", d: "नवंबर में आपकी कॉल अवधि में हमारे आधिकारिक नंबर से कॉल आती है।" },
      { t: "आप बोलते हैं", d: "अपना नाम बोलें, फिर सुने हुए चार अंक दोहराएँ। लगभग एक मिनट लगता है।" },
      { t: "प्रमाण पत्र जारी", d: "डिजिटल हस्ताक्षर वाला प्रमाण पत्र आपके बैंक को भेजा जाता है और आपको SMS मिलता है।" },
    ],
  },
  notices: {
    title: "सूचनाएँ और घोषणाएँ",
    all: "सभी देखें",
    items: [
      { date: "29 नवं 2026", t: "याद दिलाना: 2026 के जीवन प्रमाण पत्र की अंतिम तिथि 30 नवंबर है", tag: "महत्वपूर्ण" },
      { date: "05 नवं 2026", t: "कॉल छूट गई? इस वेबसाइट पर कभी भी “आवाज़ से सत्यापन” करें", tag: "नया" },
      { date: "01 नवं 2026", t: "सभी पंजीकृत पेंशनभोगियों को सत्यापन कॉल शुरू" },
      { date: "01 अक्टू 2026", t: "80 वर्ष और अधिक आयु वालों के लिए जल्दी अवधि शुरू" },
      { date: "15 सितं 2026", t: "कन्नड़, मलयालम, मराठी और बांग्ला जोड़ी गईं — कॉल अब 8 भाषाओं में" },
    ],
  },
  safety: { title: "धोखाधड़ी से बचें", items: ["हम कॉल पर कभी OTP, PIN, पासवर्ड या बैंक विवरण नहीं माँगते।", "हम बस आपका नाम बोलने और अंक दोहराने को कहते हैं।", "अगर कोई पैसे या OTP माँगे, तो फ़ोन काटें और हेल्पलाइन पर कॉल करें।"] },
  stats: { title: "अब तक की सेवा", pensioners: "सेवा पाए पेंशनभोगी", certificates: "जारी प्रमाण पत्र", seconds: "औसत कॉल, सेकंड", languages: "भाषाएँ", note: "इस प्रदर्शन प्रणाली के लाइव आँकड़े" },
  trust: {
    title: "भरोसे के लिए बना",
    items: [
      { t: "डेटा भारत में ही", d: "रिकॉर्डिंग और रिकॉर्ड केवल भारत के सर्वरों पर रखे जाते हैं।" },
      { t: "हमेशा एन्क्रिप्टेड", d: "आपकी आवाज़ और विवरण भेजते और रखते समय एन्क्रिप्टेड रहते हैं।" },
      { t: "हमेशा इंसान जाँचता है", d: "सिस्टम निश्चित न हो तो अधिकारी तय करते हैं। मशीन कभी अस्वीकार नहीं करती।" },
      { t: "केवल सहमति से", d: "आपकी सहमति के बाद ही, अधिकारी के सामने, आवाज़ की पहचान बनती है।" },
    ],
  },
  faq: {
    title: "अक्सर पूछे जाने वाले प्रश्न",
    more: "सभी प्रश्न देखें",
    items: [
      { q: "क्या मुझे स्मार्टफ़ोन चाहिए?", a: "नहीं। कोई भी फ़ोन चलेगा — मोबाइल, बटन वाला फ़ोन या लैंडलाइन। हम आपको फ़ोन करते हैं।" },
      { q: "सर्दी-ज़ुकाम हो या आवाज़ बदली लगे तो?", a: "कोई बात नहीं। सिस्टम निश्चित न हो तो अधिकारी सुनकर तय करते हैं। आपकी पेंशन नहीं रुकती।" },
      { q: "मुझे कैसे पता चले कि कॉल असली है?", a: "हम कभी बैंक PIN, OTP या आधार नंबर नहीं माँगते। हम बस बोलने और अंक दोहराने को कहते हैं।" },
      { q: "क्या परिवार मदद कर सकता है?", a: "परिवार कॉल उठाने में मदद कर सकता है, पर बोलना आपको ही है। आपकी आवाज़ ही आपका प्रमाण पत्र है।" },
      { q: "कॉल छूट जाए तो?", a: "हम फिर कॉल करेंगे। आप इस वेबसाइट से “आवाज़ से सत्यापन” द्वारा कभी भी सत्यापन कर सकते हैं।" },
      { q: "मेरा प्रमाण पत्र कहाँ जाता है?", a: "यह अपने आप आपके पेंशन देने वाले बैंक को भेजा जाता है। आप इसे यहाँ से डाउनलोड भी कर सकते हैं।" },
    ],
  },
  helpBand: { title: "सहायता चाहिए?", sub: "हमारी हेल्पलाइन पर 8 भारतीय भाषाओं में बात होती है।", phoneLabel: "टोल-फ़्री हेल्पलाइन (डेमो)", phone: "1800-XXX-XXXX", hours: "सोम–शनि, सुबह 9 – शाम 6", emailLabel: "ईमेल (डेमो)", email: "help@pensionzindahai.example", cta: "शिकायत दर्ज करें" },
  footer: {
    about: "उन पेंशनभोगियों के लिए आवाज़ से जीवन प्रमाण पत्र सेवा जो यात्रा नहीं कर सकते, स्मार्टफ़ोन नहीं चला सकते, या जिनका अंगूठा और चेहरा मिलान नहीं होता।",
    cols: [
      { h: "सेवा", links: [{ l: "सेवा के बारे में", href: "/about" }, { l: "यह कैसे काम करता है", href: "/#how" }, { l: "ऑनलाइन सेवाएँ", href: "/#services" }, { l: "प्रमाण पत्र जाँचें", href: "/#verify" }] },
      { h: "सहायता", links: [{ l: "प्रश्न", href: "/help#faq" }, { l: "संपर्क करें", href: "/help#contact" }, { l: "शिकायत दर्ज करें", href: "/help#grievance" }, { l: "पंजीकरण शिविर", href: "/help#camps" }] },
      { h: "नीतियाँ", links: [{ l: "गोपनीयता नीति", href: "/policies#privacy" }, { l: "उपयोग की शर्तें", href: "/policies#terms" }, { l: "हाइपरलिंक नीति", href: "/policies#links" }, { l: "सुगम्यता विवरण", href: "/accessibility" }] },
    ],
    updated: "अंतिम अद्यतन: 29 नवंबर 2026",
    disclaimer: "यह Scaler × Wispr Flow हैकाथॉन के लिए बना एक प्रदर्शन प्रोटोटाइप है। यह भारत सरकार या किसी पेंशन प्राधिकरण की आधिकारिक वेबसाइट नहीं है।",
    rights: "सामग्री पेंशन ज़िंदा है परियोजना की है।",
    visitors: "किसी भी आधुनिक ब्राउज़र में देखें · WCAG 2.1 AA",
  },
  extra: {
    daysLeft: "शेष — 2026 का जीवन प्रमाण पत्र जमा करने के लिए",
    lastDay: "आज 2026 का जीवन प्रमाण पत्र जमा करने का अंतिम दिन है",
    closed: "2026 की अंतिम तिथि बीत चुकी है",
    closedSub: "अभी सत्यापन करें — सत्यापन होते ही रुकी पेंशन जारी हो जाती है।",
    openSub: "अंतिम तिथि: 30 नवंबर 2026, रात 11:59",
    verifyNow: "अभी सत्यापन करें",
    units: ["दिन", "घंटे", "मिनट", "सेकंड"],
    langTitle: "उसी भाषा में बोलें जिसमें आप सोचते हैं",
    langSub: "हर कॉल, हर स्क्रीन और हर SMS आपकी अपनी भाषा में। वेबसाइट की भाषा बदलने के लिए किसी एक को चुनें।",
    selected: "चुनी गई",
    callLive: "लाइव कॉल · पेंशन कार्यालय",
    prompt: "कृपया अपना पूरा नाम बोलें",
    reply: "लक्ष्मी अम्माल",
    digits: "अब दोहराएँ: 4 · 7 · 1 · 9",
    issued: "जीवन प्रमाण पत्र जारी",
    bankOk: "बैंक सत्यापित · पेंशन जारी",
    verifiedCycle: "इस चक्र में सत्यापित",
    certOf: "डिजिटल हस्ताक्षरित · 30 नवं 2027 तक मान्य",
  },
  pages: {
    crumbHome: "होम",
    about: {
      title: "सेवा के बारे में",
      sub: "पेंशन ज़िंदा है क्यों है और यह आपकी पेंशन को कैसे सुरक्षित रखता है।",
      sections: [
        { h: "समस्या", p: ["हर साल पेंशनभोगियों को पेंशन पाते रहने के लिए साबित करना होता है कि वे जीवित हैं। बिस्तर पर रहने वाले, बैंक से दूर रहने वाले, घिसे अंगूठे वाले या बिना स्मार्टफ़ोन वाले बुज़ुर्गों के लिए यह एक यात्रा साल का सबसे कठिन काम होता है। प्रमाण पत्र देर से पहुँचे तो पेंशन रुक जाती है।"] },
        { h: "हम क्या करते हैं", p: ["पेंशन ज़िंदा है जीवन प्रमाण पत्र को एक छोटी फ़ोन कॉल में बदल देता है। हम किसी भी फ़ोन पर, उनकी अपनी भाषा में कॉल करते हैं। उनकी आवाज़ का मिलान पंजीकरण के समय की आवाज़ से होता है, और वे चार यादृच्छिक अंक दोहराते हैं ताकि पता चले कि कॉल असली समय में है। फिर डिजिटल हस्ताक्षर वाला प्रमाण पत्र उनके बैंक को भेजा जाता है।"] },
        { h: "कौन उपयोग कर सकता है", p: ["यह सेवा पेंशन विभागों और पेंशन देने वाले बैंकों के लिए बनी है ताकि वे इसे अपने पेंशनभोगियों को दे सकें।"], list: ["केंद्र और राज्य सरकार के पेंशनभोगी", "EPS-95 पेंशनभोगी", "रक्षा और पारिवारिक पेंशनभोगी", "बुज़ुर्ग माता-पिता की मदद करने वाले परिवार"] },
        { h: "पंजीकरण", p: ["पंजीकरण एक बार, व्यक्तिगत रूप से, पेंशन कार्यालय, बैंक शाखा या शिविर में होता है। अधिकारी आपकी सहमति और तीन छोटे आवाज़ नमूने दर्ज करते हैं। उसके बाद जीवन प्रमाण पत्र के लिए आपको कभी कहीं नहीं जाना पड़ता।"] },
        { h: "आपकी सुरक्षा", p: ["कोई भी पेंशन मशीन से नहीं रुकती। सिस्टम निश्चित न हो तो प्रशिक्षित अधिकारी सुनकर तय करते हैं, और दूसरा अधिकारी पुष्टि करता है। हर कार्रवाई छेड़छाड़-रोधी ऑडिट लॉग में दर्ज होती है।"] },
      ],
    },
    help: {
      title: "सहायता व प्रश्न",
      sub: "आम प्रश्नों के उत्तर, संपर्क विवरण और शिकायत दर्ज करने का फ़ॉर्म।",
      contactTitle: "संपर्क करें",
      grievanceTitle: "शिकायत दर्ज करें",
      grievanceSub: "बताइए क्या गड़बड़ हुई। कॉल करते समय बताने के लिए आपको संदर्भ संख्या मिलेगी।",
      fName: "पूरा नाम",
      fPhone: "मोबाइल नंबर",
      fPpo: "PPO संख्या (यदि पता हो)",
      fType: "समस्या का प्रकार",
      fTypes: ["मुझे कॉल नहीं आई", "मेरा सत्यापन विफल हुआ", "मेरी पेंशन रुकी है", "संदिग्ध कॉल या धोखाधड़ी", "अन्य"],
      fMsg: "समस्या बताएँ",
      fSubmit: "जमा करें",
      fDone: "धन्यवाद। आपकी शिकायत दर्ज हो गई है।",
      fRef: "संदर्भ संख्या",
      campsTitle: "आगामी पंजीकरण शिविर (डेमो)",
      camps: [
        { name: "ज़िला कोषागार कार्यालय", place: "मदुरै, तमिलनाडु", when: "2–4 दिसं 2026 · सुबह 10 – शाम 4" },
        { name: "भारतीय स्टेट बैंक, मुख्य शाखा", place: "लखनऊ, उत्तर प्रदेश", when: "6 दिसं 2026 · सुबह 10 – दोपहर 2" },
        { name: "कॉमन सर्विस सेंटर", place: "गुंटूर, आंध्र प्रदेश", when: "9 दिसं 2026 · सुबह 11 – शाम 5" },
        { name: "पेंशन कार्यालय, वार्ड 12", place: "बेंगलुरु, कर्नाटक", when: "12 दिसं 2026 · सुबह 10 – शाम 4" },
      ],
    },
    access: {
      title: "सुगम्यता विवरण",
      sub: "यह वेबसाइट बुज़ुर्गों और दिव्यांगजनों के लिए बनी है।",
      sections: [
        { h: "हमारी प्रतिबद्धता", p: ["हमारा लक्ष्य WCAG 2.1 स्तर AA और भारत सरकार की वेबसाइटों के दिशानिर्देश (GIGW) का पालन करना है।"] },
        { h: "सुविधाएँ", p: ["इस वेबसाइट में:"], list: ["बड़े अक्षर और बटन, और अक्षर बड़ा करने के नियंत्रण", "उच्च कंट्रास्ट मोड", "पूरी तरह कीबोर्ड से चलाने की सुविधा", "8 भाषाओं में सामग्री", "आवाज़-आधारित सेवा जिसमें पढ़ना या लिखना ज़रूरी नहीं", "स्क्रीन रीडर का समर्थन"] },
        { h: "प्रतिक्रिया", p: ["अगर इस वेबसाइट का कोई हिस्सा उपयोग में कठिन लगे, तो सहायता पेज से हमें बताएँ।"] },
      ],
    },
    policies: {
      title: "वेबसाइट नीतियाँ",
      sub: "गोपनीयता, उपयोग की शर्तें, हाइपरलिंक और कॉपीराइट।",
      sections: [
        { h: "गोपनीयता नीति", p: ["हम केवल वही लेते हैं जो प्रमाण पत्र जारी करने के लिए ज़रूरी है: आपका नाम, पेंशन विवरण, फ़ोन नंबर और आवाज़ नमूने, आपकी सहमति से। आवाज़ रिकॉर्डिंग एन्क्रिप्टेड होकर भारत में रखी जाती हैं। हम आपका डेटा कभी विज्ञापन के लिए न बेचते हैं, न साझा करते हैं।", "आप कभी भी अपने पेंशन कार्यालय से अपनी आवाज़ पहचान हटवा सकते हैं।"] },
        { h: "उपयोग की शर्तें", p: ["यह वेबसाइट पेंशनभोगियों को जीवन प्रमाण पत्र जमा करने में मदद के लिए है। किसी दूसरे व्यक्ति की ओर से सत्यापन की कोशिश न करें। दुरुपयोग की सूचना अधिकारियों को दी जा सकती है।"] },
        { h: "हाइपरलिंक नीति", p: ["आप बिना अनुमति इस वेबसाइट से लिंक कर सकते हैं। कृपया हमारे पेजों को अपनी वेबसाइट के फ़्रेम में न खोलें।"] },
        { h: "कॉपीराइट", p: ["इस वेबसाइट की सामग्री स्रोत बताकर, सही रूप में और भ्रामक संदर्भ के बिना निःशुल्क दोबारा उपयोग की जा सकती है।"] },
      ],
    },
  },
};

/* ------------------------------------------------------------------ TA */
const ta: Site = {
  util: { skip: "முதன்மை உள்ளடக்கத்திற்குச் செல்", text: "எழுத்து அளவு", contrast: "அதிக மாறுபாடு", sitemap: "தள வரைபடம்", demo: "செயல்விளக்க சேவை · அதிகாரப்பூர்வ அரசு இணையதளம் அல்ல" },
  header: { title: "பென்ஷன் ஜிந்தா ஹை", sub: "ஓய்வூதியர்களுக்கான குரல் வழி வாழ்நாள் சான்றிதழ் சேவை", dept: "ஓய்வூதியத் துறைகள் மற்றும் வங்கிகளுக்கான குடிமக்கள் சேவை" },
  nav: { home: "முகப்பு", about: "சேவை பற்றி", how: "இது எப்படி செயல்படுகிறது", services: "சேவைகள்", help: "உதவி & கேள்விகள்", contact: "தொடர்பு", dashboard: "என் முகப்பு", certificates: "என் சான்றிதழ்கள்", verifyVoice: "குரல் மூலம் சரிபார்", login: "ஓய்வூதியர் உள்நுழைவு", menu: "பட்டியல்" },
  ticker: {
    label: "புதியவை",
    items: [
      "2026 வாழ்நாள் சான்றிதழ் சமர்ப்பிக்க கடைசி நாள் 30 நவம்பர் 2026",
      "பதிவு செய்த அனைத்து ஓய்வூதியர்களுக்கும் சரிபார்ப்பு அழைப்புகள் செய்யப்படுகின்றன",
      "80 வயது மற்றும் அதற்கு மேற்பட்டவர்கள் 1 அக்டோபர் 2026 முதல் சமர்ப்பிக்கலாம்",
      "அழைப்புகள் 8 இந்திய மொழிகளில் கிடைக்கின்றன",
      "அழைப்பில் உங்கள் OTP, PIN அல்லது வங்கி விவரங்களை நாங்கள் ஒருபோதும் கேட்பதில்லை",
    ],
  },
  hero: {
    kicker: "ஆண்டு வாழ்நாள் சான்றிதழ் · குரல் வழி ஜீவன் பிரமாண்",
    title: "உங்கள் வாழ்நாள் சான்றிதழை",
    accent: "ஒரு தொலைபேசி அழைப்பில் சமர்ப்பியுங்கள்.",
    sub: "வரிசை இல்லை, கைரேகை இல்லை, ஸ்மார்ட்போன் இல்லை. நாங்கள் அழைக்கிறோம், நீங்கள் உங்கள் மொழியில் ஒரு நிமிடம் பேசுகிறீர்கள், உங்கள் சான்றிதழ் வங்கிக்குச் செல்கிறது.",
    cta1: "இப்போதே குரல் மூலம் சரிபார்",
    cta2: "இது எப்படி செயல்படுகிறது",
    anyPhone: "எந்த தொலைபேசியிலும் — பட்டன் போன் மற்றும் லேண்ட்லைனிலும்",
    panelTitle: "விரைவு சேவைகள்",
    panelSub: "ஓய்வூதியர்கள், குடும்பங்கள் மற்றும் வங்கிகளுக்கு",
    verifyLabel: "வாழ்நாள் சான்றிதழைச் சரிபார்",
    verifyPh: "சான்றிதழ் எண், எ.கா. PZH-IN-2026-000123",
    verifyBtn: "சரிபார்",
    or: "அல்லது",
    statusBtn: "என் நிலையைப் பார்",
    statusSub: "பதிவு செய்த மொபைல் எண் மற்றும் OTP மூலம் உள்நுழையவும்",
  },
  facts: [
    { t: "1 அழைப்பு", d: "சுமார் ஒரு நிமிடம், ஆண்டுக்கு ஒருமுறை" },
    { t: "8 மொழிகள்", d: "தமிழ் · இந்தி · வங்காளம் · மராத்தி மற்றும் பல" },
    { t: "எந்த போனும்", d: "பட்டன், ஸ்மார்ட்போன் அல்லது லேண்ட்லைன்" },
    { t: "₹0", d: "ஒவ்வொரு ஓய்வூதியருக்கும் இலவசம்" },
  ],
  services: {
    title: "இணைய சேவைகள்",
    sub: "ஓய்வூதியர் அல்லது குடும்பத்தினருக்குத் தேவையான அனைத்தும் ஒரே இடத்தில்.",
    open: "திற",
    items: [
      { t: "வாழ்நாள் சான்றிதழ் சமர்ப்பி", d: "இந்த இணையதளத்திலிருந்தே இப்போது சரிபார்ப்பு அழைப்பை மேற்கொள்ளுங்கள்." },
      { t: "சான்றிதழ் நிலை", d: "இந்த ஆண்டு சான்றிதழ் வழங்கப்பட்டதா என்று பாருங்கள்." },
      { t: "சான்றிதழ் பதிவிறக்கம்", d: "QR குறியீட்டுடன் கையொப்பமிட்ட சான்றிதழை PDF ஆகப் பெறுங்கள்." },
      { t: "சான்றிதழைச் சரிபார்", d: "வங்கிகளும் குடும்பத்தினரும் எந்தச் சான்றிதழும் உண்மையானதா என்று சரிபார்க்கலாம்." },
      { t: "பதிவு முகாம் தேடு", d: "அருகிலுள்ள முகாம் அல்லது கிளையில் ஒருமுறை உங்கள் குரலைப் பதிவு செய்யுங்கள்." },
      { t: "புகார் அளி", d: "புகார் அளித்து, குறிப்பு எண் மூலம் அதன் நிலையை அறியுங்கள்." },
    ],
  },
  dates: {
    title: "முக்கிய தேதிகள் · 2026",
    sub: "சான்றிதழ் நேரத்தில் வங்கியை அடைந்தால் மட்டுமே ஓய்வூதியம் தொடரும்.",
    items: [
      { d: "1 அக்", t: "80+ க்குத் தொடக்கம்", s: "80 வயது மற்றும் அதற்கு மேல்" },
      { d: "1 நவ", t: "அனைவருக்கும் தொடக்கம்", s: "சரிபார்ப்பு அழைப்புகள் தொடங்கும்" },
      { d: "30 நவ", t: "கடைசி நாள்", s: "சான்றிதழ் வழங்கப்பட வேண்டும்" },
      { d: "1 டிச", t: "இல்லையெனில் ஓய்வூதியம் நிறுத்தம்", s: "சரிபார்த்தவுடன் மீண்டும் வழங்கப்படும்" },
    ],
  },
  who: { title: "யார் சமர்ப்பிக்க வேண்டும்", items: ["மத்திய மற்றும் மாநில அரசு ஓய்வூதியர்கள்", "EPS-95 ஓய்வூதியர்கள் (EPFO)", "பாதுகாப்புப் படை மற்றும் குடும்ப ஓய்வூதியர்கள்", "ஆண்டுதோறும் வங்கி வாழ்நாள் சான்றிதழ் கேட்கும் அனைவரும்"] },
  need: { title: "உங்களுக்குத் தேவையானது", items: ["பதிவு செய்த மொபைல் அல்லது லேண்ட்லைன்", "உங்கள் குரல் — ஒரு நிமிடம் மட்டும்"], note: "ஆதார் அட்டை இல்லை, கைரேகை இல்லை, ஸ்மார்ட்போன் இல்லை, பயணம் இல்லை." },
  how: {
    title: "இது எப்படி செயல்படுகிறது",
    sub: "ஒருமுறை பதிவு. பிறகு ஆண்டுக்கு ஒரு சிறிய அழைப்பு.",
    listen: "மாதிரி அழைப்பைக் கேளுங்கள்",
    steps: [
      { t: "ஒருமுறை பதிவு", d: "முகாம், ஓய்வூதிய அலுவலகம் அல்லது வங்கிக் கிளையில் அலுவலர் உங்கள் ஒப்புதலையும் மூன்று சிறிய குரல் மாதிரிகளையும் பதிவு செய்வார்." },
      { t: "நாங்கள் அழைக்கிறோம்", d: "நவம்பரில், உங்கள் அழைப்பு நேரத்தில் எங்கள் அதிகாரப்பூர்வ எண்ணிலிருந்து அழைப்பு வரும்." },
      { t: "நீங்கள் பேசுகிறீர்கள்", d: "உங்கள் பெயரைச் சொல்லுங்கள், பிறகு கேட்கும் நான்கு எண்களைத் திரும்பச் சொல்லுங்கள். சுமார் ஒரு நிமிடம்." },
      { t: "சான்றிதழ் வழங்கல்", d: "டிஜிட்டல் கையொப்பமிட்ட சான்றிதழ் உங்கள் வங்கிக்கு அனுப்பப்படும், உங்களுக்கு SMS வரும்." },
    ],
  },
  notices: {
    title: "அறிவிப்புகள்",
    all: "அனைத்தும்",
    items: [
      { date: "29 நவ 2026", t: "நினைவூட்டல்: 2026 வாழ்நாள் சான்றிதழுக்கு கடைசி நாள் 30 நவம்பர்", tag: "முக்கியம்" },
      { date: "05 நவ 2026", t: "அழைப்பைத் தவறவிட்டீர்களா? இந்த இணையதளத்தில் எப்போது வேண்டுமானாலும் “குரல் மூலம் சரிபார்”", tag: "புதியது" },
      { date: "01 நவ 2026", t: "பதிவு செய்த அனைத்து ஓய்வூதியர்களுக்கும் சரிபார்ப்பு அழைப்புகள் தொடங்கின" },
      { date: "01 அக் 2026", t: "80 வயதுக்கு மேற்பட்டவர்களுக்கான முன்கூட்டிய காலம் தொடங்கியது" },
      { date: "15 செப் 2026", t: "கன்னடம், மலையாளம், மராத்தி, வங்காளம் சேர்க்கப்பட்டன — அழைப்பு இப்போது 8 மொழிகளில்" },
    ],
  },
  safety: { title: "மோசடியிலிருந்து பாதுகாப்பாக இருங்கள்", items: ["அழைப்பில் OTP, PIN, கடவுச்சொல் அல்லது வங்கி விவரங்களை நாங்கள் ஒருபோதும் கேட்பதில்லை.", "உங்கள் பெயரைச் சொல்லவும் எண்களைத் திரும்பச் சொல்லவும் மட்டுமே கேட்போம்.", "யாராவது பணம் அல்லது OTP கேட்டால், அழைப்பைத் துண்டித்து உதவி எண்ணை அழையுங்கள்."] },
  stats: { title: "இதுவரை சேவை", pensioners: "சேவை பெற்ற ஓய்வூதியர்கள்", certificates: "வழங்கப்பட்ட சான்றிதழ்கள்", seconds: "சராசரி அழைப்பு, விநாடிகள்", languages: "மொழிகள்", note: "இந்த செயல்விளக்க அமைப்பின் நேரடி எண்ணிக்கைகள்" },
  trust: {
    title: "நம்பிக்கைக்காக உருவாக்கப்பட்டது",
    items: [
      { t: "தரவு இந்தியாவிலேயே", d: "பதிவுகள் இந்தியாவில் உள்ள சேவையகங்களில் மட்டுமே சேமிக்கப்படுகின்றன." },
      { t: "எப்போதும் மறைகுறியாக்கம்", d: "உங்கள் குரலும் விவரங்களும் அனுப்பும்போதும் சேமிக்கும்போதும் மறைகுறியாக்கப்படும்." },
      { t: "எப்போதும் ஒரு நபர் பார்க்கிறார்", d: "அமைப்புக்கு உறுதியில்லை என்றால் அலுவலர் முடிவு செய்வார். இயந்திரம் நிராகரிக்காது." },
      { t: "ஒப்புதலுடன் மட்டுமே", d: "நீங்கள் ஒப்புக்கொண்ட பிறகே, அலுவலர் முன்னிலையில், குரல் அடையாளம் உருவாக்கப்படும்." },
    ],
  },
  faq: {
    title: "அடிக்கடி கேட்கப்படும் கேள்விகள்",
    more: "அனைத்துக் கேள்விகளும்",
    items: [
      { q: "எனக்கு ஸ்மார்ட்போன் தேவையா?", a: "இல்லை. எந்த போனும் போதும் — மொபைல், பட்டன் போன் அல்லது லேண்ட்லைன். நாங்கள் அழைக்கிறோம்." },
      { q: "சளி பிடித்திருந்தால் அல்லது குரல் மாறியிருந்தால்?", a: "பரவாயில்லை. அமைப்புக்கு உறுதியில்லை என்றால் அலுவலர் கேட்டு முடிவு செய்வார். ஓய்வூதியம் நிறுத்தப்படாது." },
      { q: "அழைப்பு உண்மையானது என்று எப்படித் தெரியும்?", a: "வங்கி PIN, OTP அல்லது ஆதார் எண்ணை நாங்கள் ஒருபோதும் கேட்பதில்லை. பேசவும் எண்களைத் திரும்பச் சொல்லவும் மட்டுமே கேட்போம்." },
      { q: "குடும்பத்தினர் உதவலாமா?", a: "அழைப்பை எடுக்க உதவலாம், ஆனால் நீங்களே பேச வேண்டும். உங்கள் குரலே உங்கள் சான்றிதழ்." },
      { q: "அழைப்பைத் தவறவிட்டால்?", a: "மீண்டும் அழைப்போம். இந்த இணையதளத்தில் “குரல் மூலம் சரிபார்” மூலம் எப்போது வேண்டுமானாலும் சரிபார்க்கலாம்." },
      { q: "என் சான்றிதழ் எங்கே செல்கிறது?", a: "உங்கள் ஓய்வூதியம் வழங்கும் வங்கிக்குத் தானாக அனுப்பப்படும். இங்கிருந்து பதிவிறக்கவும் முடியும்." },
    ],
  },
  helpBand: { title: "உதவி வேண்டுமா?", sub: "எங்கள் உதவி மையம் 8 இந்திய மொழிகளில் பேசும்.", phoneLabel: "கட்டணமில்லா உதவி எண் (டெமோ)", phone: "1800-XXX-XXXX", hours: "திங்கள்–சனி, காலை 9 – மாலை 6", emailLabel: "மின்னஞ்சல் (டெமோ)", email: "help@pensionzindahai.example", cta: "புகார் அளி" },
  footer: {
    about: "பயணம் செய்ய முடியாத, ஸ்மார்ட்போன் பயன்படுத்த முடியாத அல்லது கைரேகை, முக சரிபார்ப்பில் தேறாத ஓய்வூதியர்களுக்கான குரல் வழி வாழ்நாள் சான்றிதழ் சேவை.",
    cols: [
      { h: "சேவை", links: [{ l: "சேவை பற்றி", href: "/about" }, { l: "இது எப்படி செயல்படுகிறது", href: "/#how" }, { l: "இணைய சேவைகள்", href: "/#services" }, { l: "சான்றிதழைச் சரிபார்", href: "/#verify" }] },
      { h: "உதவி", links: [{ l: "கேள்விகள்", href: "/help#faq" }, { l: "தொடர்பு கொள்ள", href: "/help#contact" }, { l: "புகார் அளி", href: "/help#grievance" }, { l: "பதிவு முகாம்கள்", href: "/help#camps" }] },
      { h: "கொள்கைகள்", links: [{ l: "தனியுரிமைக் கொள்கை", href: "/policies#privacy" }, { l: "பயன்பாட்டு விதிமுறைகள்", href: "/policies#terms" }, { l: "இணைப்புக் கொள்கை", href: "/policies#links" }, { l: "அணுகல்தன்மை அறிக்கை", href: "/accessibility" }] },
    ],
    updated: "கடைசியாகப் புதுப்பிக்கப்பட்டது: 29 நவம்பர் 2026",
    disclaimer: "இது Scaler × Wispr Flow ஹேக்கத்தானுக்காக உருவாக்கப்பட்ட செயல்விளக்க முன்மாதிரி. இது இந்திய அரசு அல்லது எந்த ஓய்வூதிய அமைப்பின் அதிகாரப்பூர்வ இணையதளமும் அல்ல.",
    rights: "உள்ளடக்கம் பென்ஷன் ஜிந்தா ஹை திட்டத்திற்குச் சொந்தமானது.",
    visitors: "எந்த நவீன உலாவியிலும் பார்க்கலாம் · WCAG 2.1 AA",
  },
  extra: {
    daysLeft: "மீதம் — 2026 வாழ்நாள் சான்றிதழ் சமர்ப்பிக்க",
    lastDay: "2026 வாழ்நாள் சான்றிதழ் சமர்ப்பிக்க இன்றே கடைசி நாள்",
    closed: "2026 கடைசி தேதி முடிந்துவிட்டது",
    closedSub: "இப்போதே சரிபாருங்கள் — சரிபார்த்தவுடன் நிறுத்தப்பட்ட ஓய்வூதியம் வழங்கப்படும்.",
    openSub: "கடைசி தேதி: 30 நவம்பர் 2026, இரவு 11:59",
    verifyNow: "இப்போதே சரிபார்",
    units: ["நாட்கள்", "மணி", "நிமிடம்", "விநாடி"],
    langTitle: "நீங்கள் சிந்திக்கும் மொழியில் பேசுங்கள்",
    langSub: "ஒவ்வொரு அழைப்பும், திரையும், SMS-உம் உங்கள் மொழியில். இணையதள மொழியை மாற்ற ஒன்றைத் தொடுங்கள்.",
    selected: "தேர்ந்தெடுக்கப்பட்டது",
    callLive: "நேரடி அழைப்பு · ஓய்வூதிய அலுவலகம்",
    prompt: "உங்கள் முழுப் பெயரைச் சொல்லுங்கள்",
    reply: "லட்சுமி அம்மாள்",
    digits: "இப்போது சொல்லுங்கள்: 4 · 7 · 1 · 9",
    issued: "வாழ்நாள் சான்றிதழ் வழங்கப்பட்டது",
    bankOk: "வங்கி சரிபார்த்தது · ஓய்வூதியம் தொடரும்",
    verifiedCycle: "இந்தச் சுழற்சியில் சரிபார்க்கப்பட்டது",
    certOf: "டிஜிட்டல் கையொப்பம் · 30 நவ 2027 வரை செல்லும்",
  },
  pages: {
    crumbHome: "முகப்பு",
    about: {
      title: "சேவை பற்றி",
      sub: "பென்ஷன் ஜிந்தா ஹை ஏன் உள்ளது, உங்கள் ஓய்வூதியத்தை எப்படிப் பாதுகாக்கிறது.",
      sections: [
        { h: "பிரச்சனை", p: ["ஒவ்வொரு ஆண்டும் ஓய்வூதியம் தொடர, ஓய்வூதியர்கள் தாங்கள் உயிருடன் இருப்பதை நிரூபிக்க வேண்டும். படுக்கையில் இருப்பவர்கள், வங்கியிலிருந்து தொலைவில் வசிப்பவர்கள், தேய்ந்த கைரேகை உள்ளவர்கள் அல்லது ஸ்மார்ட்போன் இல்லாத முதியோர்களுக்கு இந்த ஒரு பயணமே ஆண்டின் கடினமான வேலை. சான்றிதழ் தாமதமானால் ஓய்வூதியம் நிற்கும்."] },
        { h: "நாங்கள் செய்வது", p: ["பென்ஷன் ஜிந்தா ஹை வாழ்நாள் சான்றிதழை ஒரு சிறிய தொலைபேசி அழைப்பாக மாற்றுகிறது. எந்த போனிலும், அவர்களின் மொழியிலேயே அழைக்கிறோம். அவர்களின் குரல் பதிவின்போது எடுத்த குரல் அடையாளத்துடன் ஒப்பிடப்படுகிறது; அழைப்பு நேரடியானது என்பதை நிரூபிக்க நான்கு சீரற்ற எண்களைத் திரும்பச் சொல்கிறார்கள். பிறகு டிஜிட்டல் கையொப்பமிட்ட சான்றிதழ் வங்கிக்கு அனுப்பப்படுகிறது."] },
        { h: "யார் பயன்படுத்தலாம்", p: ["ஓய்வூதியத் துறைகளும் ஓய்வூதியம் வழங்கும் வங்கிகளும் தங்கள் ஓய்வூதியர்களுக்கு வழங்குவதற்காக இந்தச் சேவை வடிவமைக்கப்பட்டுள்ளது."], list: ["மத்திய மற்றும் மாநில அரசு ஓய்வூதியர்கள்", "EPS-95 ஓய்வூதியர்கள்", "பாதுகாப்புப் படை மற்றும் குடும்ப ஓய்வூதியர்கள்", "வயதான பெற்றோருக்கு உதவும் குடும்பங்கள்"] },
        { h: "பதிவு", p: ["பதிவு ஒருமுறை, நேரில், ஓய்வூதிய அலுவலகம், வங்கிக் கிளை அல்லது முகாமில் நடக்கும். அலுவலர் உங்கள் ஒப்புதலையும் மூன்று சிறிய குரல் மாதிரிகளையும் பதிவு செய்வார். அதன் பிறகு வாழ்நாள் சான்றிதழுக்காக நீங்கள் எங்கும் செல்ல வேண்டியதில்லை."] },
        { h: "உங்கள் பாதுகாப்பு", p: ["எந்த ஓய்வூதியமும் இயந்திரத்தால் நிறுத்தப்படுவதில்லை. அமைப்புக்கு உறுதியில்லை என்றால் பயிற்சி பெற்ற அலுவலர் கேட்டு முடிவு செய்வார், இரண்டாவது அலுவலர் உறுதி செய்வார். ஒவ்வொரு செயலும் மாற்ற முடியாத தணிக்கைப் பதிவில் சேமிக்கப்படும்."] },
      ],
    },
    help: {
      title: "உதவி & கேள்விகள்",
      sub: "பொதுவான கேள்விகளுக்கான பதில்கள், தொடர்பு விவரங்கள் மற்றும் புகார் படிவம்.",
      contactTitle: "தொடர்பு கொள்ள",
      grievanceTitle: "புகார் அளி",
      grievanceSub: "என்ன தவறு நடந்தது என்று சொல்லுங்கள். அழைக்கும்போது சொல்ல ஒரு குறிப்பு எண் கிடைக்கும்.",
      fName: "முழுப் பெயர்",
      fPhone: "மொபைல் எண்",
      fPpo: "PPO எண் (தெரிந்தால்)",
      fType: "பிரச்சனையின் வகை",
      fTypes: ["எனக்கு அழைப்பு வரவில்லை", "என் சரிபார்ப்பு தோல்வியடைந்தது", "என் ஓய்வூதியம் நிறுத்தப்பட்டுள்ளது", "சந்தேகமான அழைப்பு அல்லது மோசடி", "மற்றவை"],
      fMsg: "பிரச்சனையை விவரியுங்கள்",
      fSubmit: "சமர்ப்பி",
      fDone: "நன்றி. உங்கள் புகார் பதிவு செய்யப்பட்டது.",
      fRef: "குறிப்பு எண்",
      campsTitle: "வரவிருக்கும் பதிவு முகாம்கள் (டெமோ)",
      camps: [
        { name: "மாவட்டக் கருவூல அலுவலகம்", place: "மதுரை, தமிழ்நாடு", when: "2–4 டிச 2026 · காலை 10 – மாலை 4" },
        { name: "ஸ்டேட் பேங்க் ஆஃப் இந்தியா, முதன்மைக் கிளை", place: "லக்னோ, உத்தரப் பிரதேசம்", when: "6 டிச 2026 · காலை 10 – மதியம் 2" },
        { name: "பொது சேவை மையம்", place: "குண்டூர், ஆந்திரப் பிரதேசம்", when: "9 டிச 2026 · காலை 11 – மாலை 5" },
        { name: "ஓய்வூதிய அலுவலகம், வார்டு 12", place: "பெங்களூரு, கர்நாடகா", when: "12 டிச 2026 · காலை 10 – மாலை 4" },
      ],
    },
    access: {
      title: "அணுகல்தன்மை அறிக்கை",
      sub: "இந்த இணையதளம் முதியோர் மற்றும் மாற்றுத்திறனாளிகளுக்காக உருவாக்கப்பட்டது.",
      sections: [
        { h: "எங்கள் உறுதிமொழி", p: ["WCAG 2.1 நிலை AA மற்றும் இந்திய அரசு இணையதள வழிகாட்டுதல்களை (GIGW) பின்பற்றுவதே எங்கள் நோக்கம்."] },
        { h: "வசதிகள்", p: ["இந்த இணையதளத்தில்:"], list: ["பெரிய எழுத்துகள் மற்றும் பொத்தான்கள், எழுத்தைப் பெரிதாக்கும் கட்டுப்பாடுகள்", "அதிக மாறுபாடு பயன்முறை", "முழுமையான விசைப்பலகை வழிசெலுத்தல்", "8 மொழிகளில் உள்ளடக்கம்", "படிக்கவோ தட்டச்சு செய்யவோ தேவையில்லாத குரல் சேவை", "திரை வாசிப்பான் ஆதரவு"] },
        { h: "கருத்து", p: ["இந்த இணையதளத்தின் ஏதேனும் பகுதி பயன்படுத்தக் கடினமாக இருந்தால், உதவிப் பக்கத்தின் மூலம் தெரிவியுங்கள்."] },
      ],
    },
    policies: {
      title: "இணையதளக் கொள்கைகள்",
      sub: "தனியுரிமை, பயன்பாட்டு விதிமுறைகள், இணைப்பு மற்றும் பதிப்புரிமை.",
      sections: [
        { h: "தனியுரிமைக் கொள்கை", p: ["சான்றிதழ் வழங்கத் தேவையானதை மட்டுமே, உங்கள் ஒப்புதலுடன் சேகரிக்கிறோம்: பெயர், ஓய்வூதிய விவரங்கள், தொலைபேசி எண் மற்றும் குரல் மாதிரிகள். குரல் பதிவுகள் மறைகுறியாக்கப்பட்டு இந்தியாவில் சேமிக்கப்படும். உங்கள் தரவை விளம்பரத்திற்காக விற்பதோ பகிர்வதோ இல்லை.", "உங்கள் ஓய்வூதிய அலுவலகம் மூலம் எப்போது வேண்டுமானாலும் உங்கள் குரல் அடையாளத்தை நீக்கக் கோரலாம்."] },
        { h: "பயன்பாட்டு விதிமுறைகள்", p: ["ஓய்வூதியர்கள் வாழ்நாள் சான்றிதழ் சமர்ப்பிக்க உதவவே இந்த இணையதளம். வேறொருவர் சார்பாகச் சரிபார்க்க முயல வேண்டாம். தவறான பயன்பாடு அதிகாரிகளுக்குத் தெரிவிக்கப்படலாம்."] },
        { h: "இணைப்புக் கொள்கை", p: ["அனுமதியின்றி இந்த இணையதளத்திற்கு இணைப்பு தரலாம். எங்கள் பக்கங்களை உங்கள் இணையதளத்தின் சட்டகத்திற்குள் ஏற்ற வேண்டாம்."] },
        { h: "பதிப்புரிமை", p: ["மூலத்தைக் குறிப்பிட்டு, துல்லியமாக, தவறான சூழலில் இல்லாமல் இந்த இணையதள உள்ளடக்கத்தை இலவசமாக மீண்டும் பயன்படுத்தலாம்."] },
      ],
    },
  },
};

/* ------------------------------------------------------------------ TE */
const te: Site = {
  util: { skip: "ప్రధాన విషయానికి వెళ్ళండి", text: "అక్షరాల పరిమాణం", contrast: "అధిక కాంట్రాస్ట్", sitemap: "సైట్‌మ్యాప్", demo: "ప్రదర్శన సేవ · అధికారిక ప్రభుత్వ వెబ్‌సైట్ కాదు" },
  header: { title: "పెన్షన్ జిందా హై", sub: "పెన్షనర్ల కోసం వాయిస్ జీవన ధ్రువీకరణ పత్రం సేవ", dept: "పెన్షన్ విభాగాలు మరియు బ్యాంకుల కోసం పౌర సేవ" },
  nav: { home: "హోమ్", about: "సేవ గురించి", how: "ఇది ఎలా పనిచేస్తుంది", services: "సేవలు", help: "సహాయం & ప్రశ్నలు", contact: "సంప్రదించండి", dashboard: "నా డాష్‌బోర్డ్", certificates: "నా ధ్రువపత్రాలు", verifyVoice: "వాయిస్‌తో ధృవీకరించండి", login: "పెన్షనర్ లాగిన్", menu: "మెనూ" },
  ticker: {
    label: "కొత్తవి",
    items: [
      "2026 జీవన ధ్రువపత్రం సమర్పించడానికి చివరి తేదీ 30 నవంబర్ 2026",
      "నమోదైన పెన్షనర్లందరికీ ధృవీకరణ కాల్స్ చేస్తున్నాం",
      "80 ఏళ్లు పైబడిన పెన్షనర్లు 1 అక్టోబర్ 2026 నుండి సమర్పించవచ్చు",
      "కాల్స్ 8 భారతీయ భాషల్లో అందుబాటులో ఉన్నాయి",
      "కాల్‌లో మీ OTP, PIN లేదా బ్యాంక్ వివరాలు మేము ఎప్పుడూ అడగము",
    ],
  },
  hero: {
    kicker: "వార్షిక జీవన ధ్రువపత్రం · వాయిస్‌తో జీవన్ ప్రమాణ్",
    title: "మీ జీవన ధ్రువపత్రాన్ని",
    accent: "ఒక్క ఫోన్ కాల్‌తో సమర్పించండి.",
    sub: "క్యూలు లేవు, వేలిముద్రలు లేవు, స్మార్ట్‌ఫోన్ అవసరం లేదు. మేము కాల్ చేస్తాం, మీరు మీ భాషలో ఒక నిమిషం మాట్లాడతారు, మీ ధ్రువపత్రం మీ బ్యాంకుకు చేరుతుంది.",
    cta1: "ఇప్పుడే వాయిస్‌తో ధృవీకరించండి",
    cta2: "ఇది ఎలా పనిచేస్తుంది",
    anyPhone: "ఏ ఫోన్‌లోనైనా — బటన్ ఫోన్లు, ల్యాండ్‌లైన్‌లలో కూడా",
    panelTitle: "త్వరిత సేవలు",
    panelSub: "పెన్షనర్లు, కుటుంబాలు, బ్యాంకుల కోసం",
    verifyLabel: "జీవన ధ్రువపత్రాన్ని తనిఖీ చేయండి",
    verifyPh: "ధ్రువపత్రం సంఖ్య, ఉదా. PZH-IN-2026-000123",
    verifyBtn: "తనిఖీ",
    or: "లేదా",
    statusBtn: "నా స్థితి చూడండి",
    statusSub: "నమోదిత మొబైల్ నంబర్ మరియు OTPతో లాగిన్ అవ్వండి",
  },
  facts: [
    { t: "1 కాల్", d: "సుమారు ఒక నిమిషం, ఏడాదికి ఒకసారి" },
    { t: "8 భాషలు", d: "తెలుగు · హిందీ · బెంగాలీ · మరాఠీ మరియు మరిన్ని" },
    { t: "ఏ ఫోన్ అయినా", d: "బటన్, స్మార్ట్‌ఫోన్ లేదా ల్యాండ్‌లైన్" },
    { t: "₹0", d: "ప్రతి పెన్షనర్‌కు ఉచితం" },
  ],
  services: {
    title: "ఆన్‌లైన్ సేవలు",
    sub: "పెన్షనర్ లేదా కుటుంబ సభ్యులకు కావలసినవన్నీ ఒకే చోట.",
    open: "తెరవండి",
    items: [
      { t: "జీవన ధ్రువపత్రం సమర్పించండి", d: "ఈ వెబ్‌సైట్ నుండే ఇప్పుడు ధృవీకరణ కాల్ చేయండి." },
      { t: "ధ్రువపత్రం స్థితి", d: "ఈ ఏడాది ధ్రువపత్రం జారీ అయిందో లేదో చూడండి." },
      { t: "ధ్రువపత్రం డౌన్‌లోడ్", d: "QR కోడ్‌తో సంతకం చేసిన ధ్రువపత్రాన్ని PDFగా పొందండి." },
      { t: "ధ్రువపత్రాన్ని తనిఖీ చేయండి", d: "బ్యాంకులు, కుటుంబాలు ఏ ధ్రువపత్రమైనా నిజమైనదో తనిఖీ చేయవచ్చు." },
      { t: "నమోదు శిబిరం కనుగొనండి", d: "దగ్గరలోని శిబిరం లేదా శాఖలో ఒకసారి మీ వాయిస్ నమోదు చేయించుకోండి." },
      { t: "ఫిర్యాదు చేయండి", d: "ఫిర్యాదు చేసి, రిఫరెన్స్ నంబర్‌తో దాని స్థితి తెలుసుకోండి." },
    ],
  },
  dates: {
    title: "ముఖ్యమైన తేదీలు · 2026",
    sub: "ధ్రువపత్రం సమయానికి బ్యాంకుకు చేరితేనే పెన్షన్ కొనసాగుతుంది.",
    items: [
      { d: "1 అక్టో", t: "80+ వారికి ప్రారంభం", s: "80 ఏళ్లు పైబడినవారు" },
      { d: "1 నవం", t: "అందరికీ ప్రారంభం", s: "ధృవీకరణ కాల్స్ మొదలు" },
      { d: "30 నవం", t: "చివరి తేదీ", s: "ధ్రువపత్రం జారీ కావాలి" },
      { d: "1 డిసెం", t: "లేకుంటే పెన్షన్ నిలిపివేత", s: "ధృవీకరించగానే మళ్ళీ విడుదల" },
    ],
  },
  who: { title: "ఎవరు సమర్పించాలి", items: ["కేంద్ర మరియు రాష్ట్ర ప్రభుత్వ పెన్షనర్లు", "EPS-95 పెన్షనర్లు (EPFO)", "రక్షణ మరియు కుటుంబ పెన్షనర్లు", "బ్యాంకు వార్షిక జీవన ధ్రువపత్రం అడిగే ఎవరైనా"] },
  need: { title: "మీకు కావలసింది", items: ["మీ నమోదిత మొబైల్ లేదా ల్యాండ్‌లైన్", "మీ వాయిస్ — ఒక్క నిమిషం"], note: "ఆధార్ కార్డు లేదు, వేలిముద్ర లేదు, స్మార్ట్‌ఫోన్ లేదు, ప్రయాణం లేదు." },
  how: {
    title: "ఇది ఎలా పనిచేస్తుంది",
    sub: "ఒకసారి నమోదు. తర్వాత ఏటా ఒక చిన్న కాల్.",
    listen: "నమూనా కాల్ వినండి",
    steps: [
      { t: "ఒకసారి నమోదు", d: "శిబిరం, పెన్షన్ కార్యాలయం లేదా బ్యాంకు శాఖలో అధికారి మీ సమ్మతి, మూడు చిన్న వాయిస్ నమూనాలు నమోదు చేస్తారు." },
      { t: "మేము కాల్ చేస్తాం", d: "నవంబర్‌లో మీ కాల్ సమయంలో మా అధికారిక నంబర్ నుండి కాల్ వస్తుంది." },
      { t: "మీరు మాట్లాడతారు", d: "మీ పేరు చెప్పండి, తర్వాత వినిపించే నాలుగు అంకెలు తిరిగి చెప్పండి. సుమారు ఒక నిమిషం." },
      { t: "ధ్రువపత్రం జారీ", d: "డిజిటల్ సంతకం చేసిన ధ్రువపత్రం మీ బ్యాంకుకు వెళ్తుంది, మీకు SMS వస్తుంది." },
    ],
  },
  notices: {
    title: "ప్రకటనలు",
    all: "అన్నీ చూడండి",
    items: [
      { date: "29 నవం 2026", t: "గుర్తు: 2026 జీవన ధ్రువపత్రానికి చివరి తేదీ 30 నవంబర్", tag: "ముఖ్యం" },
      { date: "05 నవం 2026", t: "కాల్ మిస్ అయ్యారా? ఈ వెబ్‌సైట్‌లో ఎప్పుడైనా “వాయిస్‌తో ధృవీకరించండి”", tag: "కొత్తది" },
      { date: "01 నవం 2026", t: "నమోదైన పెన్షనర్లందరికీ ధృవీకరణ కాల్స్ మొదలయ్యాయి" },
      { date: "01 అక్టో 2026", t: "80 ఏళ్లు పైబడినవారికి ముందస్తు సమయం ప్రారంభమైంది" },
      { date: "15 సెప్టె 2026", t: "కన్నడ, మలయాళం, మరాఠీ, బెంగాలీ జోడించాం — కాల్ ఇప్పుడు 8 భాషల్లో" },
    ],
  },
  safety: { title: "మోసాల నుండి జాగ్రత్త", items: ["కాల్‌లో OTP, PIN, పాస్‌వర్డ్ లేదా బ్యాంక్ వివరాలు మేము ఎప్పుడూ అడగము.", "మీ పేరు చెప్పమని, అంకెలు తిరిగి చెప్పమని మాత్రమే అడుగుతాం.", "ఎవరైనా డబ్బు లేదా OTP అడిగితే, కాల్ కట్ చేసి హెల్ప్‌లైన్‌కు కాల్ చేయండి."] },
  stats: { title: "ఇప్పటివరకు సేవ", pensioners: "సేవ పొందిన పెన్షనర్లు", certificates: "జారీ అయిన ధ్రువపత్రాలు", seconds: "సగటు కాల్, సెకన్లు", languages: "భాషలు", note: "ఈ ప్రదర్శన వ్యవస్థ నుండి ప్రత్యక్ష గణాంకాలు" },
  trust: {
    title: "నమ్మకం కోసం నిర్మించబడింది",
    items: [
      { t: "డేటా భారతదేశంలోనే", d: "రికార్డింగ్‌లు, రికార్డులు భారతదేశంలోని సర్వర్లలో మాత్రమే ఉంటాయి." },
      { t: "ఎల్లప్పుడూ ఎన్‌క్రిప్ట్", d: "మీ వాయిస్, వివరాలు పంపేటప్పుడు, నిల్వ చేసేటప్పుడు ఎన్‌క్రిప్ట్ అవుతాయి." },
      { t: "ఎప్పుడూ ఒక వ్యక్తి చూస్తారు", d: "వ్యవస్థకు ఖచ్చితత లేకపోతే అధికారి నిర్ణయిస్తారు. యంత్రం తిరస్కరించదు." },
      { t: "సమ్మతితో మాత్రమే", d: "మీరు అంగీకరించిన తర్వాతే, అధికారి సమక్షంలో, వాయిస్ గుర్తింపు తయారవుతుంది." },
    ],
  },
  faq: {
    title: "తరచుగా అడిగే ప్రశ్నలు",
    more: "అన్ని ప్రశ్నలు",
    items: [
      { q: "నాకు స్మార్ట్‌ఫోన్ కావాలా?", a: "అవసరం లేదు. ఏ ఫోన్ అయినా సరిపోతుంది — మొబైల్, బటన్ ఫోన్ లేదా ల్యాండ్‌లైన్. మేము కాల్ చేస్తాం." },
      { q: "జలుబు ఉంటే లేదా గొంతు మారితే?", a: "పర్వాలేదు. వ్యవస్థకు ఖచ్చితత లేకపోతే అధికారి విని నిర్ణయిస్తారు. మీ పెన్షన్ ఆగదు." },
      { q: "కాల్ నిజమైనదని ఎలా తెలుస్తుంది?", a: "బ్యాంక్ PIN, OTP లేదా ఆధార్ నంబర్ మేము ఎప్పుడూ అడగము. మాట్లాడమని, అంకెలు తిరిగి చెప్పమని మాత్రమే అడుగుతాం." },
      { q: "కుటుంబ సభ్యులు సహాయం చేయవచ్చా?", a: "కాల్ తీసుకోవడంలో సహాయం చేయవచ్చు, కానీ మీరే మాట్లాడాలి. మీ వాయిస్సే మీ ధ్రువపత్రం." },
      { q: "కాల్ మిస్ అయితే?", a: "మళ్ళీ కాల్ చేస్తాం. ఈ వెబ్‌సైట్‌లో “వాయిస్‌తో ధృవీకరించండి” ద్వారా ఎప్పుడైనా ధృవీకరించవచ్చు." },
      { q: "నా ధ్రువపత్రం ఎక్కడికి వెళ్తుంది?", a: "మీ పెన్షన్ ఇచ్చే బ్యాంకుకు ఆటోమేటిక్‌గా వెళ్తుంది. ఇక్కడి నుండి డౌన్‌లోడ్ కూడా చేసుకోవచ్చు." },
    ],
  },
  helpBand: { title: "సహాయం కావాలా?", sub: "మా హెల్ప్‌లైన్ 8 భారతీయ భాషల్లో మాట్లాడుతుంది.", phoneLabel: "టోల్-ఫ్రీ హెల్ప్‌లైన్ (డెమో)", phone: "1800-XXX-XXXX", hours: "సోమ–శని, ఉదయం 9 – సాయంత్రం 6", emailLabel: "ఈమెయిల్ (డెమో)", email: "help@pensionzindahai.example", cta: "ఫిర్యాదు చేయండి" },
  footer: {
    about: "ప్రయాణించలేని, స్మార్ట్‌ఫోన్ ఉపయోగించలేని లేదా వేలిముద్ర, ముఖ తనిఖీలో విఫలమయ్యే పెన్షనర్ల కోసం వాయిస్ జీవన ధ్రువపత్రం సేవ.",
    cols: [
      { h: "సేవ", links: [{ l: "సేవ గురించి", href: "/about" }, { l: "ఇది ఎలా పనిచేస్తుంది", href: "/#how" }, { l: "ఆన్‌లైన్ సేవలు", href: "/#services" }, { l: "ధ్రువపత్రం తనిఖీ", href: "/#verify" }] },
      { h: "సహాయం", links: [{ l: "ప్రశ్నలు", href: "/help#faq" }, { l: "సంప్రదించండి", href: "/help#contact" }, { l: "ఫిర్యాదు చేయండి", href: "/help#grievance" }, { l: "నమోదు శిబిరాలు", href: "/help#camps" }] },
      { h: "విధానాలు", links: [{ l: "గోప్యతా విధానం", href: "/policies#privacy" }, { l: "వినియోగ నిబంధనలు", href: "/policies#terms" }, { l: "హైపర్‌లింక్ విధానం", href: "/policies#links" }, { l: "యాక్సెసిబిలిటీ ప్రకటన", href: "/accessibility" }] },
    ],
    updated: "చివరి నవీకరణ: 29 నవంబర్ 2026",
    disclaimer: "ఇది Scaler × Wispr Flow హ్యాకథాన్ కోసం నిర్మించిన ప్రదర్శన నమూనా. ఇది భారత ప్రభుత్వం లేదా ఏ పెన్షన్ సంస్థ యొక్క అధికారిక వెబ్‌సైట్ కాదు.",
    rights: "కంటెంట్ పెన్షన్ జిందా హై ప్రాజెక్ట్‌కు చెందినది.",
    visitors: "ఏ ఆధునిక బ్రౌజర్‌లోనైనా చూడవచ్చు · WCAG 2.1 AA",
  },
  extra: {
    daysLeft: "మిగిలి ఉంది — 2026 జీవన ధ్రువపత్రం సమర్పించడానికి",
    lastDay: "2026 జీవన ధ్రువపత్రం సమర్పించడానికి ఈరోజే చివరి రోజు",
    closed: "2026 చివరి తేదీ ముగిసింది",
    closedSub: "ఇప్పుడే ధృవీకరించండి — ధృవీకరించగానే నిలిచిన పెన్షన్ విడుదలవుతుంది.",
    openSub: "చివరి తేదీ: 30 నవంబర్ 2026, రాత్రి 11:59",
    verifyNow: "ఇప్పుడే ధృవీకరించండి",
    units: ["రోజులు", "గంటలు", "నిమిషాలు", "సెకన్లు"],
    langTitle: "మీరు ఆలోచించే భాషలోనే మాట్లాడండి",
    langSub: "ప్రతి కాల్, ప్రతి స్క్రీన్, ప్రతి SMS మీ భాషలోనే. వెబ్‌సైట్ భాష మార్చడానికి ఒకటి నొక్కండి.",
    selected: "ఎంచుకున్నది",
    callLive: "ప్రత్యక్ష కాల్ · పెన్షన్ కార్యాలయం",
    prompt: "దయచేసి మీ పూర్తి పేరు చెప్పండి",
    reply: "లక్ష్మి అమ్మాళ్",
    digits: "ఇప్పుడు చెప్పండి: 4 · 7 · 1 · 9",
    issued: "జీవన ధ్రువపత్రం జారీ అయింది",
    bankOk: "బ్యాంకు ధృవీకరించింది · పెన్షన్ కొనసాగుతుంది",
    verifiedCycle: "ఈ చక్రంలో ధృవీకరించబడ్డారు",
    certOf: "డిజిటల్ సంతకం · 30 నవం 2027 వరకు చెల్లుతుంది",
  },
  pages: {
    crumbHome: "హోమ్",
    about: {
      title: "సేవ గురించి",
      sub: "పెన్షన్ జిందా హై ఎందుకు ఉంది, మీ పెన్షన్‌ను ఎలా సురక్షితంగా ఉంచుతుంది.",
      sections: [
        { h: "సమస్య", p: ["ప్రతి ఏడాది పెన్షన్ కొనసాగాలంటే పెన్షనర్లు తాము జీవించి ఉన్నామని నిరూపించాలి. మంచం పట్టినవారు, బ్యాంకుకు దూరంగా ఉన్నవారు, అరిగిన వేలిముద్రలు ఉన్నవారు లేదా స్మార్ట్‌ఫోన్ లేని వృద్ధులకు ఈ ఒక్క ప్రయాణమే ఏడాదిలో అత్యంత కష్టమైన పని. ధ్రువపత్రం ఆలస్యమైతే పెన్షన్ ఆగిపోతుంది."] },
        { h: "మేము ఏమి చేస్తాం", p: ["పెన్షన్ జిందా హై జీవన ధ్రువపత్రాన్ని ఒక చిన్న ఫోన్ కాల్‌గా మారుస్తుంది. ఏ ఫోన్‌కైనా, వారి భాషలోనే కాల్ చేస్తాం. వారి వాయిస్‌ను నమోదు సమయంలో తీసుకున్న వాయిస్ గుర్తింపుతో పోలుస్తాం; కాల్ ప్రత్యక్షమని నిరూపించడానికి నాలుగు యాదృచ్ఛిక అంకెలు తిరిగి చెబుతారు. తర్వాత డిజిటల్ సంతకం చేసిన ధ్రువపత్రం బ్యాంకుకు వెళ్తుంది."] },
        { h: "ఎవరు ఉపయోగించవచ్చు", p: ["పెన్షన్ విభాగాలు, పెన్షన్ చెల్లించే బ్యాంకులు తమ పెన్షనర్లకు అందించడానికి ఈ సేవ రూపొందించబడింది."], list: ["కేంద్ర మరియు రాష్ట్ర ప్రభుత్వ పెన్షనర్లు", "EPS-95 పెన్షనర్లు", "రక్షణ మరియు కుటుంబ పెన్షనర్లు", "వృద్ధ తల్లిదండ్రులకు సహాయం చేసే కుటుంబాలు"] },
        { h: "నమోదు", p: ["నమోదు ఒకసారి, స్వయంగా, పెన్షన్ కార్యాలయం, బ్యాంకు శాఖ లేదా శిబిరంలో జరుగుతుంది. అధికారి మీ సమ్మతి, మూడు చిన్న వాయిస్ నమూనాలు నమోదు చేస్తారు. ఆ తర్వాత జీవన ధ్రువపత్రం కోసం మీరు ఎక్కడికీ వెళ్ళనవసరం లేదు."] },
        { h: "మీ భద్రత", p: ["ఏ పెన్షన్‌నూ యంత్రం ఆపదు. వ్యవస్థకు ఖచ్చితత లేకపోతే శిక్షణ పొందిన అధికారి విని నిర్ణయిస్తారు, రెండో అధికారి నిర్ధారిస్తారు. ప్రతి చర్య మార్చలేని ఆడిట్ లాగ్‌లో నమోదవుతుంది."] },
      ],
    },
    help: {
      title: "సహాయం & ప్రశ్నలు",
      sub: "సాధారణ ప్రశ్నలకు సమాధానాలు, సంప్రదింపు వివరాలు, ఫిర్యాదు ఫారం.",
      contactTitle: "సంప్రదించండి",
      grievanceTitle: "ఫిర్యాదు చేయండి",
      grievanceSub: "ఏమి తప్పు జరిగిందో చెప్పండి. కాల్ చేసినప్పుడు చెప్పడానికి రిఫరెన్స్ నంబర్ వస్తుంది.",
      fName: "పూర్తి పేరు",
      fPhone: "మొబైల్ నంబర్",
      fPpo: "PPO నంబర్ (తెలిస్తే)",
      fType: "సమస్య రకం",
      fTypes: ["నాకు కాల్ రాలేదు", "నా ధృవీకరణ విఫలమైంది", "నా పెన్షన్ నిలిపివేయబడింది", "అనుమానాస్పద కాల్ లేదా మోసం", "ఇతరాలు"],
      fMsg: "సమస్యను వివరించండి",
      fSubmit: "సమర్పించండి",
      fDone: "ధన్యవాదాలు. మీ ఫిర్యాదు నమోదైంది.",
      fRef: "రిఫరెన్స్ నంబర్",
      campsTitle: "రాబోయే నమోదు శిబిరాలు (డెమో)",
      camps: [
        { name: "జిల్లా ఖజానా కార్యాలయం", place: "మదురై, తమిళనాడు", when: "2–4 డిసెం 2026 · ఉదయం 10 – సాయంత్రం 4" },
        { name: "స్టేట్ బ్యాంక్ ఆఫ్ ఇండియా, ప్రధాన శాఖ", place: "లక్నో, ఉత్తరప్రదేశ్", when: "6 డిసెం 2026 · ఉదయం 10 – మధ్యాహ్నం 2" },
        { name: "కామన్ సర్వీస్ సెంటర్", place: "గుంటూరు, ఆంధ్రప్రదేశ్", when: "9 డిసెం 2026 · ఉదయం 11 – సాయంత్రం 5" },
        { name: "పెన్షన్ కార్యాలయం, వార్డు 12", place: "బెంగళూరు, కర్ణాటక", when: "12 డిసెం 2026 · ఉదయం 10 – సాయంత్రం 4" },
      ],
    },
    access: {
      title: "యాక్సెసిబిలిటీ ప్రకటన",
      sub: "ఈ వెబ్‌సైట్ వృద్ధులు, దివ్యాంగుల కోసం నిర్మించబడింది.",
      sections: [
        { h: "మా నిబద్ధత", p: ["WCAG 2.1 స్థాయి AA మరియు భారత ప్రభుత్వ వెబ్‌సైట్ మార్గదర్శకాలు (GIGW) పాటించడమే మా లక్ష్యం."] },
        { h: "సౌకర్యాలు", p: ["ఈ వెబ్‌సైట్‌లో:"], list: ["పెద్ద అక్షరాలు, బటన్లు, అక్షరాలను పెద్దవి చేసే నియంత్రణలు", "అధిక కాంట్రాస్ట్ మోడ్", "పూర్తి కీబోర్డ్ నావిగేషన్", "8 భాషల్లో కంటెంట్", "చదవడం లేదా టైప్ చేయడం అవసరం లేని వాయిస్ సేవ", "స్క్రీన్ రీడర్ మద్దతు"] },
        { h: "అభిప్రాయం", p: ["ఈ వెబ్‌సైట్‌లో ఏ భాగమైనా ఉపయోగించడం కష్టంగా ఉంటే, సహాయం పేజీ ద్వారా తెలియజేయండి."] },
      ],
    },
    policies: {
      title: "వెబ్‌సైట్ విధానాలు",
      sub: "గోప్యత, వినియోగ నిబంధనలు, హైపర్‌లింక్, కాపీరైట్.",
      sections: [
        { h: "గోప్యతా విధానం", p: ["ధ్రువపత్రం జారీకి అవసరమైనవి మాత్రమే, మీ సమ్మతితో సేకరిస్తాం: పేరు, పెన్షన్ వివరాలు, ఫోన్ నంబర్, వాయిస్ నమూనాలు. వాయిస్ రికార్డింగ్‌లు ఎన్‌క్రిప్ట్ చేసి భారతదేశంలో నిల్వ చేస్తాం. మీ డేటాను ప్రకటనల కోసం అమ్మము, పంచుకోము.", "మీ పెన్షన్ కార్యాలయం ద్వారా ఎప్పుడైనా మీ వాయిస్ గుర్తింపును తొలగించమని అడగవచ్చు."] },
        { h: "వినియోగ నిబంధనలు", p: ["పెన్షనర్లు జీవన ధ్రువపత్రం సమర్పించడానికి సహాయం చేయడానికే ఈ వెబ్‌సైట్. వేరొకరి తరఫున ధృవీకరించడానికి ప్రయత్నించవద్దు. దుర్వినియోగాన్ని అధికారులకు తెలియజేయవచ్చు."] },
        { h: "హైపర్‌లింక్ విధానం", p: ["అనుమతి లేకుండా ఈ వెబ్‌సైట్‌కు లింక్ ఇవ్వవచ్చు. మా పేజీలను మీ వెబ్‌సైట్ ఫ్రేమ్‌లలో తెరవవద్దు."] },
        { h: "కాపీరైట్", p: ["మూలాన్ని పేర్కొంటూ, ఖచ్చితంగా, తప్పుదారి పట్టించని సందర్భంలో ఈ వెబ్‌సైట్ కంటెంట్‌ను ఉచితంగా తిరిగి ఉపయోగించవచ్చు."] },
      ],
    },
  },
};

/** Deep-merge a partial translation over English (arrays are replaced whole). */
function withFallback(base: Site, over: DeepPartial<Site>): Site {
  const m = (b: unknown, o: unknown): unknown => {
    if (o === undefined) return b;
    if (Array.isArray(o) || typeof o !== "object" || o === null) return o;
    const out: Record<string, unknown> = { ...(b as Record<string, unknown>) };
    for (const [k, v] of Object.entries(o)) out[k] = m((b as Record<string, unknown>)[k], v);
    return out;
  };
  return m(base, over) as Site;
}

export const SITE: Record<Language, Site> = {
  en,
  hi,
  ta,
  te,
  kn: withFallback(en, kn),
  ml: withFallback(en, ml),
  mr: withFallback(en, mr),
  bn: withFallback(en, bn),
};
