# Pension Zinda Hai — Finale Playbook
Scaler × Wispr Flow · Finale 13 Dec 2026 · Team: Muzammil Sait, Bhuvanesh B S

The finale is won in the room, not in the repo. The plan: make judges *experience*
the product working, show depth told simply, and leave no hole to poke.

---

## 1. The 3-minute pitch (who says what)

**[0:00–0:25 — Muzammil — the human problem]**
"Every year, crores of Indian pensioners have to prove they are still alive to keep
their pension. Today that means a bank visit, a queue, and a fingerprint scanner that
often fails the oldest, most rural, bedridden people — exactly the ones who need the
money most. We replace all of it with one phone call, in the language they think in.
We call it Pension Zinda Hai."

**[0:25–0:45 — Muzammil — what it is]**
"The pensioner picks up a normal phone — no smartphone, no app, no internet. They hear
a prompt in their language, speak naturally, repeat a few random digits, and get a
digitally signed life certificate. The bank sees it instantly. If anything is uncertain,
a human officer decides — the machine never rejects anyone."

**[0:45–2:10 — Bhuvanesh — the live demo (see section 2). THE phone rings on stage.]**

**[2:10–2:40 — Bhuvanesh — the depth, one line each]**
"Under the hood: real speaker verification with ECAPA-TDNN voice biometrics; a live
liveness challenge — fresh random digits every call, so a recording can't pass; Gemini
voice prompts; eight Indian languages; Ed25519-signed certificates; AES-256 encrypted
recordings; and a tamper-evident audit log with maker-checker review."

**[2:40–3:00 — Muzammil — why it wins / the ask]**
"Our officers even register pensioners hands-free, dictating by voice with Wispr Flow.
It costs a few rupees per verification versus a lost day and a bus fare today. The
adapters for Aadhaar and the death registry are built — what's left is a government
partnership, not more engineering. This can ship."

---

## 2. The demo — and let a JUDGE try it (highest-impact move)

Watching is good; doing is unforgettable. If the format allows, offer:
"Would one of you like to get verified yourself?"

Flow (rehearse until it's muscle memory):
1. In the gov console, register the judge as a pensioner — **dictate their details by
   voice with Wispr Flow** (shows the sponsor's product doing real work).
2. Record a short voice sample (their enrollment).
3. Place the call to the judge's phone. It rings in the room.
4. Judge speaks, repeats the random digits.
5. Screen shows: Verified → signed certificate → bank console flips to "In next pay run".

A judge hearing their own phone ring and getting verified is the moment that wins.

### Reliability — never let the network kill the moment
- Pre-register a known-good test pensioner before you present (fallback if live reg is slow).
- Charged phone on loud speaker + a second backup phone.
- **Pre-recorded screen capture of one perfect end-to-end run** — if campus wifi or
  Twilio stumbles, you narrate over the recording without missing a beat.
- Check Twilio balance and the live site the morning of.
- Have the gov console, bank console, and citizen portal open in separate tabs, logged in.

---

## 3. Judge Q&A cheat sheet (answer in 2-3 sentences, then stop)

**"What if someone just plays a recording of the pensioner?"**
Every call issues a fresh random digit challenge. A recording can't answer digits it has
never heard, so it fails the liveness factor, which has a hard pass bar. That's our
primary anti-replay defense, and it's live. A deep anti-spoofing model (AASIST) is wired
in as defense-in-depth on top.

**"What if the voice changes with age or illness?"**
Borderline matches never get auto-rejected — they go to a human officer with maker-checker
review. And the enrolled voiceprint adapts after each successful verification, so it tracks
natural change over time.

**"Is this real or a mock?"**
The phone calls, voice biometrics, liveness, voice prompts, SMS, and encryption are all
live — you just saw a real call. The only mock is the Aadhaar/death-registry lookup, which
needs a government data-sharing agreement; the adapter is built and tested against a
simulator. Our System page shows the live/mock status of every component, honestly.

**"How does this scale / what does it cost?"**
A few rupees per call versus the status quo of travel, lost wages, and a bank queue. It
runs on ordinary phones, so reach isn't limited by smartphones. The production design
(AWS, Terraform + Helm) is written; today it runs live on one server for the pilot.

**"How is this different from Jeevan Pramaan (the existing digital life certificate)?"**
That needs a smartphone, internet, and a working fingerprint/face scan — which fails the
oldest and most rural pensioners. We need only a voice on any phone, in their language.

**"Where does Wispr Flow fit?"**
Two places: officers register pensioners and write case notes hands-free by voice, and
our speech stack is voice-first end to end. The System page probes Wispr live and shows
its latency.

**"What's the biggest risk / what would you build next?"**
Calibrating the voice-match thresholds on real elderly, phone-channel, multi-language
data before go-live, and landing the government integration. Both are known and planned.

---

## 4. Make the System page work for you
Before the finale, open the gov **System & integrations** page and confirm the badges:
- Wispr Flow STT → **live** (needs WISPR_FLOW_API_KEY on the server)
- Phone calls → live · Call voice (Gemini) → live · SMS → live
- Voice biometrics → **ecapa-tdnn / live** (if it says the demo engine, requirements-ml
  didn't take — redeploy with WITH_ML=1)
- Liveness (spoken challenge) → live  *(new row)*
- Encrypted recordings → live
- Anti-spoofing (deep model) → mock/heuristic, AASIST slot ready (fine — liveness covers replay)
- Aadhaar / death registry → mock (honest; "adapters ready, needs a partner")

If a judge opens this page, it should be a wall of green with two honest mocks you can explain.

---

## 5. Demo-day checklist
- [ ] Repo public again (flip the morning of, at latest)
- [ ] Live site loads: citizen, gov, bank
- [ ] Twilio balance topped up; number active
- [ ] Both phones charged, on loud, SIMs working, backup phone ready
- [ ] Test pensioner pre-registered; one full rehearsal done this morning
- [ ] Pre-recorded perfect-run video on the laptop, ready to play
- [ ] All three portals open and logged in, in separate tabs
- [ ] Pitch rehearsed with timer under 3:00; handoffs clean
- [ ] Laptop charged + charger; HDMI/adapter for the projector

---

## 6. UPDATE — the call now has TWO challenges (deployed)

The verification call now asks a second, independent question after the digits:
**"Please say the last four digits of your bank account number."** (all 8 languages).
It is scored as the **Knowledge answer** factor and shown on the officer review screen.

- **Factor 1 — Liveness:** repeat 4 fresh random digits (proves a live person, defeats recordings).
- **Factor 2 — Knowledge:** last 4 of the registered bank account (an independent identity check).
- Plus **voice biometrics** on the whole call. All three must clear their bar to auto-verify.

**Demo rehearsal — important:**
- The demo pensioner must say the **correct** last 4 digits. Look them up in the gov console
  (pensioner record → bank account) before you present, and say exactly those digits.
- If the digits are wrong or misheard, the call goes to **human review, not rejection** — safe,
  but on stage you want a clean "Verified", so rehearse saying the right number clearly.
- For a judge who registers themselves live: enter their real bank last-4 at registration, and
  they say it on the call. Or skip KBA for the judge demo and use the pre-registered pensioner.

**Q&A add:** "Isn't the bank number something family also knows?" — Yes, which is why it's a
*second* factor, not the main one. The anchor is the living voice answering a fresh challenge;
the bank digits are an extra independent check and a familiar, low-friction question for elderly
callers. Real deployments would let the department choose the knowledge question.
