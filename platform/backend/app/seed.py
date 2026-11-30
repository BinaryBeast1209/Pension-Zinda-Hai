"""Realistic demo data for a national, multi-state pilot. Runs once, on an empty database.

Demo logins (password for all officers: Demo@1234)
  manager@pzh.gov.in   L3 manager      | officer@pzh.gov.in  L2 officer (maker)
  checker@pzh.gov.in   L2 officer      | operator@pzh.gov.in L1 operator
  bank@sbi.pzh.in      SBI pension cell (PDA)
Pensioner portal: +91 98765 43210 (random OTP, shown on screen in dev) — "Lakshmi Ammal", registered but not yet
enrolled, so you can run the full journey live: consent → voice enrollment → verification call.
+91 98765 43211 — "Suresh Patil" (Pune), already enrolled and verified this cycle, with a live certificate.
"""
from __future__ import annotations

import logging
import os
import random
from datetime import date, datetime, timedelta, timezone

import numpy as np
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from . import audit
from .models import (Campaign, CallJob, Certificate, DisbursementRun, Officer, PassiveSignal, Pensioner, ReviewCase,
                     VerificationSession, Voiceprint)
from .security import hash_password
from .services import certificates
from .services.cycle import IST, cycle_for, cycle_start, today_ist
from .voice.audio import phone_channel
from .voice.engines import get_engine
from .voice.synthetic import random_speaker, utterance

log = logging.getLogger("pzh.seed")
PASSWORD = "Demo@1234"

# (state, PPO prefix, main language, weight, districts)
STATES = [
    ("Tamil Nadu", "TN", "ta", 0.17, ["Chennai", "Madurai", "Coimbatore", "Tiruchirappalli", "Salem"]),
    ("Karnataka", "KA", "kn", 0.13, ["Bengaluru Urban", "Mysuru", "Belagavi", "Dharwad", "Kalaburagi"]),
    ("Kerala", "KL", "ml", 0.11, ["Thiruvananthapuram", "Ernakulam", "Kozhikode", "Thrissur"]),
    ("Maharashtra", "MH", "mr", 0.15, ["Pune", "Mumbai Suburban", "Nagpur", "Nashik", "Aurangabad"]),
    ("West Bengal", "WB", "bn", 0.12, ["Kolkata", "Howrah", "Murshidabad", "Darjeeling"]),
    ("Uttar Pradesh", "UP", "hi", 0.14, ["Lucknow", "Varanasi", "Prayagraj", "Agra"]),
    ("Telangana", "TS", "te", 0.08, ["Hyderabad", "Warangal", "Karimnagar"]),
    ("Andhra Pradesh", "AP", "te", 0.06, ["Visakhapatnam", "Guntur", "Tirupati"]),
    ("Delhi", "DL", "hi", 0.04, ["New Delhi", "South Delhi"]),
]
STREETS = ["Gandhi Road", "Station Road", "Nehru Nagar", "Main Bazaar", "Temple Street", "MG Road", "Subhash Marg"]
TA_M = [("Murugan", "முருகன்"), ("Subramanian", "சுப்பிரமணியன்"), ("Rajendran", "ராஜேந்திரன்"), ("Ganesan", "கணேசன்"),
        ("Palanisamy", "பழனிசாமி"), ("Arumugam", "ஆறுமுகம்"), ("Krishnan", "கிருஷ்ணன்"), ("Natarajan", "நடராஜன்"),
        ("Selvaraj", "செல்வராஜ்"), ("Venkatesan", "வெங்கடேசன்"), ("Shanmugam", "சண்முகம்"), ("Ramasamy", "ராமசாமி")]
TA_F = [("Lakshmi", "லட்சுமி"), ("Meenakshi", "மீனாட்சி"), ("Saraswathi", "சரஸ்வதி"), ("Kamala", "கமலா"), ("Valli", "வள்ளி"),
        ("Pushpa", "புஷ்பா"), ("Rajeswari", "ராஜேஸ்வரி"), ("Parvathi", "பார்வதி"), ("Chellammal", "செல்லம்மாள்"), ("Janaki", "ஜானகி")]
TA_SUR = [("Pillai", "பிள்ளை"), ("Nadar", "நாடார்"), ("Mudaliar", "முதலியார்"), ("Gounder", "கவுண்டர்"), ("Iyer", "ஐயர்"), ("Thevar", "தேவர்")]
TE_M = [("Venkata Rao", "వెంకట రావు"), ("Srinivasulu", "శ్రీనివాసులు"), ("Ramaiah", "రామయ్య"), ("Narasimha", "నరసింహ"), ("Subba Reddy", "సుబ్బా రెడ్డి")]
TE_F = [("Lakshmamma", "లక్ష్మమ్మ"), ("Padmavathi", "పద్మావతి"), ("Sarojini", "సరోజిని"), ("Annapurna", "అన్నపూర్ణ")]
HI_M = [("Ramesh Kumar", "रमेश कुमार"), ("Suresh Prasad", "सुरेश प्रसाद"), ("Mahesh Sharma", "महेश शर्मा"), ("Om Prakash", "ओम प्रकाश"), ("Rajendra Singh", "राजेन्द्र सिंह")]
HI_F = [("Sushila Devi", "सुशीला देवी"), ("Kamla Devi", "कमला देवी"), ("Savitri Bai", "सावित्री बाई"), ("Shanti Devi", "शांति देवी")]
KN_M = [("Basavaraj Patil", "ಬಸವರಾಜ ಪಾಟೀಲ"), ("Manjunath Gowda", "ಮಂಜುನಾಥ ಗೌಡ"), ("Shivakumar Hegde", "ಶಿವಕುಮಾರ ಹೆಗಡೆ"), ("Nagaraj Rao", "ನಾಗರಾಜ ರಾವ್")]
KN_F = [("Shantamma", "ಶಾಂತಮ್ಮ"), ("Gowramma", "ಗೌರಮ್ಮ"), ("Sharada Bai", "ಶಾರದಾ ಬಾಯಿ"), ("Leelavathi", "ಲೀಲಾವತಿ")]
ML_M = [("Gopalan Nair", "ഗോപാലൻ നായർ"), ("Joseph Varghese", "ജോസഫ് വർഗീസ്"), ("Abdul Rahman", "അബ്ദുൽ റഹ്മാൻ"), ("Krishnan Kutty", "കൃഷ്ണൻ കുട്ടി")]
ML_F = [("Saraswathi Amma", "സരസ്വതി അമ്മ"), ("Mary Thomas", "മേരി തോമസ്"), ("Kamalakshi", "കമലാക്ഷി"), ("Fathima Beevi", "ഫാത്തിമ ബീവി")]
MR_M = [("Suresh Patil", "सुरेश पाटील"), ("Vasant Deshmukh", "वसंत देशमुख"), ("Dattatray Kulkarni", "दत्तात्रय कुलकर्णी"), ("Ramchandra Pawar", "रामचंद्र पवार")]
MR_F = [("Sindhutai Jadhav", "सिंधुताई जाधव"), ("Kusum Shinde", "कुसुम शिंदे"), ("Sulochana Joshi", "सुलोचना जोशी"), ("Mangala Gaikwad", "मंगला गायकवाड")]
BN_M = [("Subrata Banerjee", "সুব্রত বন্দ্যোপাধ্যায়"), ("Asit Kumar Das", "অসিত কুমার দাস"), ("Gopal Chandra Ghosh", "গোপাল চন্দ্র ঘোষ"), ("Ratan Mondal", "রতন মণ্ডল")]
BN_F = [("Anima Sen", "অণিমা সেন"), ("Kalyani Mukherjee", "কল্যাণী মুখোপাধ্যায়"), ("Bela Roy", "বেলা রায়"), ("Pratima Dutta", "প্রতিমা দত্ত")]
NAMES = {"te": (TE_M, TE_F), "hi": (HI_M, HI_F), "kn": (KN_M, KN_F), "ml": (ML_M, ML_F), "mr": (MR_M, MR_F), "bn": (BN_M, BN_F)}
BANKS = [("State Bank of India", 0.55), ("Indian Bank", 0.15), ("Canara Bank", 0.15), ("Punjab National Bank", 0.15)]
SIGNALS = [("bank_atm", "ATM withdrawal with card + PIN"), ("aadhaar_auth", "Aadhaar authentication at ration shop"),
           ("hospital", "Out-patient visit, government hospital"), ("bank_branch", "Branch visit, passbook update")]


def _pick(rng: random.Random, weighted):
    r, acc = rng.random(), 0.0
    for item, w in weighted:
        acc += w
        if r <= acc:
            return item
    return weighted[-1][0]


def _name(rng: random.Random, lang: str, gender: str) -> tuple[str, str]:
    if lang == "ta":
        first = rng.choice(TA_M if gender == "M" else TA_F)
        if gender == "F" and rng.random() < 0.5:
            return first[0] + " Ammal", first[1] + " அம்மாள்"
        sur = rng.choice(TA_SUR)
        return f"{first[0]} {sur[0]}", f"{first[1]} {sur[1]}"
    m, f = NAMES.get(lang, NAMES["hi"])
    return rng.choice(m if gender == "M" else f)


def _at(d: date, rng: random.Random) -> datetime:
    local = datetime(d.year, d.month, d.day, rng.randint(9, 17), rng.randint(0, 59), rng.randint(0, 59), tzinfo=IST)
    return local.astimezone(timezone.utc)


def seed_if_empty(db: Session) -> None:
    if db.execute(select(func.count()).select_from(Officer)).scalar_one():
        return
    log.info("Seeding demo data…")
    rng = random.Random(42)
    nrng = np.random.default_rng(42)
    eng = get_engine()
    pw = hash_password(PASSWORD)
    org = "Pension Department · National pilot (Demonstration)"
    officers = {
        "manager": Officer(name="Dr. Kavitha Raman", email="manager@pzh.gov.in", password_hash=pw, role="L3_MANAGER", org=org),
        "officer": Officer(name="Arun Prakash", email="officer@pzh.gov.in", password_hash=pw, role="L2_OFFICER", org=org),
        "checker": Officer(name="Fathima Begum", email="checker@pzh.gov.in", password_hash=pw, role="L2_OFFICER", org=org),
        "operator": Officer(name="Senthil Kumar", email="operator@pzh.gov.in", password_hash=pw, role="L1_OPERATOR", org=org),
        "bank": Officer(name="Priya Venkatesh", email="bank@sbi.pzh.in", password_hash=pw, role="PDA_OFFICER",
                        org="State Bank of India – Centralised Pension Processing Centre"),
        "bank2": Officer(name="Joseph Daniel", email="bank@indianbank.pzh.in", password_hash=pw, role="PDA_OFFICER",
                         org="Indian Bank – Pension Cell"),
    }
    db.add_all(officers.values())
    db.flush()
    o = officers
    cycle = cycle_for()
    c_start = cycle_start(cycle)
    today = today_ist()
    days_in = max(1, (today - c_start).days)

    # ------------------------------------------------------------------ demo pensioner
    demo = Pensioner(ppo_number="TN/PEN/2009/004213", full_name="Lakshmi Ammal", full_name_native="லட்சுமி அம்மாள்",
                     dob=date(1946, 3, 14), gender="F", phone=os.getenv("DEMO_PHONE", "+919876543210"), language="ta",
                     address="12, Kamarajar Street, Mylapore, Chennai 600004", district="Chennai", state="Tamil Nadu",
                     pension_type="family", monthly_amount=18450, bank_name="State Bank of India", bank_branch="Mylapore",
                     bank_account_last4="4821", aadhaar_last4="7731", status="registered",
                     created_at=datetime.now(timezone.utc) - timedelta(days=3))
    db.add(demo)
    db.flush()
    audit.log(db, actor_type="officer", actor_id=o["officer"].id, actor_name=o["officer"].name, action="pensioner.registered",
              resource_type="pensioner", resource_id=demo.id, detail={"ppo": demo.ppo_number})

    # ------------------------------------------------------------------ population
    pensioners: list[Pensioner] = []
    for i in range(240):
        st_name, st_code, base_lang, _w, dists = _pick(rng, [(x, x[3]) for x in STATES])
        lang = "en" if rng.random() < 0.07 else base_lang
        district = rng.choice(dists)
        gender = "M" if rng.random() < 0.55 else "F"
        name, native = _name(rng, base_lang, gender)
        if lang == "en":
            native = None
        age = int(np.clip(nrng.normal(74, 7), 60, 98))
        dob = date(today.year - age, rng.randint(1, 12), rng.randint(1, 28))
        bank = _pick(rng, BANKS)
        p = Pensioner(
            ppo_number=f"{st_code}/PEN/{rng.randint(1992, 2018)}/{100000 + i * 37:06d}", full_name=name, full_name_native=native,
            dob=dob, gender=gender, phone=f"+91{rng.choice('6789')}{rng.randint(100000000, 999999999)}", language=lang,
            address=f"{rng.randint(1, 220)}, {rng.choice(STREETS)}, {district}",
            district=district, state=st_name, pension_type=rng.choice(["service"] * 6 + ["family"] * 3 + ["disability"]),
            monthly_amount=int(rng.choice([9000, 11500, 14200, 18450, 22800, 27500, 34100, 41800, 52600, 64900]) * rng.uniform(0.95, 1.05)),
            bank_name=bank, bank_branch=rng.choice(["Main", "Town", "Bazaar", "Collectorate", "Railway Colony"]),
            bank_account_last4=f"{rng.randint(0, 9999):04d}", aadhaar_last4=f"{rng.randint(0, 9999):04d}",
            status="registered", created_at=datetime.now(timezone.utc) - timedelta(days=rng.randint(40, 400)),
        )
        pensioners.append(p)
    db.add_all(pensioners)
    db.flush()

    # ------------------------------------------------------------------ enrollment (synthetic voiceprints)
    enrolled = [p for p in pensioners if rng.random() < 0.9]
    for k, p in enumerate(enrolled):
        spk = random_speaker(nrng)
        embs = [eng.embed(phone_channel(utterance(spk, k * 10 + j))) for j in range(3)]
        ref = np.mean(np.asarray(embs, dtype=np.float64), axis=0)
        if not hasattr(eng, "project"):
            ref = ref / (np.linalg.norm(ref) + 1e-9)
        when = p.created_at + timedelta(days=rng.randint(1, 20))
        db.add(Voiceprint(pensioner_id=p.id, kind="enrollment", engine=eng.name, embedding=[float(x) for x in ref],
                          quality_score=round(rng.uniform(0.72, 0.97), 3), samples=3, channel="browser", active=True,
                          created_at=when))
        p.consent_recorded_at = when - timedelta(minutes=12)
        p.consent_method = "verbal_recorded"
        p.consent_officer_id = rng.choice([o["officer"].id, o["operator"].id, o["checker"].id])
        p.enrolled_at = when
        p.enrolled_by = p.consent_officer_id
        p.status = "enrolled"
    db.flush()

    # ------------------------------------------------------------------ demo pensioner #2 (already verified)
    demo2 = Pensioner(ppo_number="MH/PEN/2011/007735", full_name="Suresh Patil", full_name_native="सुरेश पाटील",
                      dob=date(1948, 8, 2), gender="M", phone=os.getenv("DEMO_PHONE_2", "+919876543211"), language="mr",
                      address="7, Shaniwar Peth, Pune 411030", district="Pune", state="Maharashtra",
                      pension_type="service", monthly_amount=27500, bank_name="State Bank of India", bank_branch="Shaniwar Peth",
                      bank_account_last4="3306", aadhaar_last4="5149", status="enrolled",
                      created_at=datetime.now(timezone.utc) - timedelta(days=210))
    db.add(demo2)
    db.flush()
    spk = random_speaker(nrng)
    ref = np.mean(np.asarray([eng.embed(phone_channel(utterance(spk, 9000 + j))) for j in range(3)], dtype=np.float64), axis=0)
    if not hasattr(eng, "project"):
        ref = ref / (np.linalg.norm(ref) + 1e-9)
    d2_enrolled = demo2.created_at + timedelta(days=2)
    db.add(Voiceprint(pensioner_id=demo2.id, kind="enrollment", engine=eng.name, embedding=[float(x) for x in ref],
                      quality_score=0.93, samples=3, channel="browser", active=True, created_at=d2_enrolled))
    demo2.consent_recorded_at = d2_enrolled - timedelta(minutes=10)
    demo2.consent_method = "verbal_recorded"
    demo2.consent_officer_id = o["officer"].id
    demo2.enrolled_at = d2_enrolled
    demo2.enrolled_by = o["officer"].id
    d2_at = _at(max(c_start, today - timedelta(days=2)), rng)
    d2_sc = {"voice": 0.94, "antispoof": 0.91, "liveness": 1.0, "combined": 0.9465, "knowledge": None, "passive": None, "engine": eng.name}
    d2_sess = VerificationSession(pensioner_id=demo2.id, cycle=cycle, channel="outbound_call", direction="outbound", language="mr",
                                  status="completed", step="done", attempt=1, decision="verified", reason_codes=[], scores=d2_sc,
                                  turns=[], speech_audio_keys=[], started_at=d2_at, completed_at=d2_at + timedelta(seconds=52))
    db.add(d2_sess)
    db.flush()
    d2_cert = certificates.issue(db, demo2, method="voice_auto", session=d2_sess, issued_at=d2_sess.completed_at, cycle=cycle)
    audit.log(db, actor_type="system", action="certificate.issued", resource_type="certificate", resource_id=d2_cert.id,
              detail={"number": d2_cert.certificate_number}, at=d2_sess.completed_at)

    # ------------------------------------------------------------------ passive signals
    for p in pensioners:
        if rng.random() < 0.45:
            src, det = rng.choice(SIGNALS)
            db.add(PassiveSignal(pensioner_id=p.id, source=src, detail=det,
                                 observed_at=datetime.now(timezone.utc) - timedelta(days=rng.randint(2, 160))))

    # ------------------------------------------------------------------ verification history this cycle
    def scores_for(decision: str) -> tuple[dict, list[str]]:
        if decision == "verified":
            s = {"voice": rng.uniform(0.84, 0.99), "antispoof": rng.uniform(0.8, 0.97), "liveness": rng.choice([1.0, 1.0, 1.0, 0.75])}
            return s, []
        if decision == "review":
            kind = rng.choice(["border", "border", "border", "spoof", "low", "liveness"])
            s = {"voice": rng.uniform(0.55, 0.79), "antispoof": rng.uniform(0.7, 0.95), "liveness": 1.0}
            reasons = ["VOICE_BORDERLINE"]
            if kind == "spoof":
                s["antispoof"] = rng.uniform(0.15, 0.45)
                reasons = ["SPOOF_SUSPECTED"] + (["VOICE_BORDERLINE"] if s["voice"] < 0.8 else [])
            elif kind == "low":
                s["voice"] = rng.uniform(0.2, 0.39)
                reasons = ["VOICE_LOW", "REPEATED_ATTEMPTS"]
            elif kind == "liveness":
                s["liveness"] = 0.5
                reasons = ["VOICE_BORDERLINE", "LIVENESS_FAILED"]
            return s, reasons
        s = {"voice": rng.uniform(0.2, 0.45), "antispoof": rng.uniform(0.6, 0.9), "liveness": rng.choice([0.5, 0.25, None])}
        return s, rng.choice([["NO_SPEECH"], ["AUDIO_POOR"], ["LIVENESS_FAILED"], ["VOICE_LOW"]])

    review_cases: list[ReviewCase] = []
    progress = min(1.0, 0.25 + days_in / 30 * 0.6)
    callable_ = [p for p in enrolled]
    rng.shuffle(callable_)
    for p in callable_[: int(len(callable_) * progress)]:
        attempts = 1 if rng.random() < 0.8 else rng.choice([2, 3])
        for a in range(1, attempts + 1):
            last = a == attempts
            decision = ("verified" if rng.random() < 0.86 else "review") if last else "retry"
            if last and attempts == 3 and decision == "verified" and rng.random() < 0.5:
                decision = "review"
            day = c_start + timedelta(days=min(days_in - 1, max(0, int(rng.random() ** 0.8 * days_in) - (attempts - a))))
            started = _at(day, rng)
            sc, reasons = scores_for(decision)
            dur = rng.uniform(38, 95)
            sc = {k: (round(v, 4) if isinstance(v, float) else v) for k, v in sc.items()}
            w = {"voice": 0.6, "liveness": 0.2, "antispoof": 0.15}
            avail = {k: v for k, v in sc.items() if v is not None}
            sc["combined"] = round(sum(w[k] * v for k, v in avail.items()) / sum(w[k] for k in avail), 4)
            sc.update({"knowledge": None, "passive": None, "engine": eng.name})
            s = VerificationSession(pensioner_id=p.id, cycle=cycle, channel=rng.choice(["outbound_call"] * 5 + ["assisted"]),
                                    direction="outbound", language=p.language, status="completed", step="done",
                                    attempt=a, decision=decision, reason_codes=reasons, scores=sc, turns=[],
                                    speech_audio_keys=[], started_at=started, completed_at=started + timedelta(seconds=dur))
            db.add(s)
            db.flush()
            audit.log(db, actor_type="system", action=f"verification.{decision}", resource_type="session", resource_id=s.id,
                      detail={"pensioner": p.id, "reasons": reasons}, at=s.completed_at)
            if decision == "verified":
                cert = certificates.issue(db, p, method="voice_auto" if s.channel != "assisted" else "assisted", session=s,
                                          issued_at=s.completed_at, cycle=cycle)
                audit.log(db, actor_type="system", action="certificate.issued", resource_type="certificate",
                          resource_id=cert.id, detail={"number": cert.certificate_number}, at=s.completed_at)
            elif decision == "review":
                hi = "SPOOF_SUSPECTED" in reasons or "VOICE_LOW" in reasons
                rc = ReviewCase(pensioner_id=p.id, session_id=s.id, reason_codes=reasons, priority="high" if hi else "normal",
                                status="open", sla_due_at=s.completed_at + timedelta(hours=8 if hi else 24), decisions=[],
                                created_at=s.completed_at)
                db.add(rc)
                review_cases.append(rc)
                p.status = "review"
            else:
                p.status = "attention" if a >= 2 else p.status
    db.flush()

    # Resolve older cases with a maker-checker trail; keep recent ones open for the demo.
    review_cases.sort(key=lambda c: c.created_at)
    for rc in review_cases[: max(0, len(review_cases) - 14)]:
        p = db.get(Pensioner, rc.pensioner_id)
        sess = db.get(VerificationSession, rc.session_id)
        at = rc.created_at + timedelta(hours=rng.randint(2, 20))
        if "SPOOF_SUSPECTED" in rc.reason_codes and rng.random() < 0.6:
            rc.status, rc.resolution = "resolved", "field_visit"
            rc.decisions = [{"officer_id": o["officer"].id, "officer_name": o["officer"].name, "stage": "maker", "decision": "field_visit",
                             "notes": "Audio sounds like a playback. Requested field verification by the district office.", "at": at.isoformat()}]
            p.status = "attention"
            continue
        rc.status, rc.resolution, rc.maker_id, rc.assigned_to = "resolved", "approved", o["officer"].id, o["officer"].id
        rc.decisions = [
            {"officer_id": o["officer"].id, "officer_name": o["officer"].name, "stage": "maker", "decision": "approved",
             "notes": "Voice matches the enrollment recording on listening; pensioner had a cold.", "at": at.isoformat()},
            {"officer_id": o["checker"].id, "officer_name": o["checker"].name, "stage": "checker", "decision": "confirm",
             "notes": "Agree. Confirmed.", "at": (at + timedelta(hours=3)).isoformat()},
        ]
        sess.decision = "verified"
        certificates.issue(db, p, method="voice_reviewed", session=sess, approved_by=[o["officer"].id, o["checker"].id],
                           issued_at=at + timedelta(hours=3), cycle=cycle)
    # one case awaiting the checker, to demo maker-checker
    open_cases = [c for c in review_cases if c.status == "open"]
    if open_cases:
        rc = open_cases[0]
        rc.status, rc.resolution, rc.maker_id, rc.assigned_to = "awaiting_checker", "approved", o["officer"].id, o["officer"].id
        rc.decisions = [{"officer_id": o["officer"].id, "officer_name": o["officer"].name, "stage": "maker", "decision": "approved",
                         "notes": "Borderline score but natural speech, correct digits, same phone number as always.",
                         "at": (rc.created_at + timedelta(hours=1)).isoformat()}]
    db.flush()

    # ------------------------------------------------------------------ campaigns, call jobs, deaths, holds, runs
    camp = Campaign(name=f"Life Certificate Drive {cycle} — National pilot", cycle=cycle, window_start=c_start,
                    window_end=date(c_start.year, 11, 30), status="running", created_by=o["manager"].id,
                    stats={"targeted": len(enrolled), "skipped_passive": int(len(enrolled) * 0.4), "called": int(len(enrolled) * progress), "verified": 0},
                    created_at=datetime.combine(c_start - timedelta(days=5), datetime.min.time(), tzinfo=timezone.utc))
    early = Campaign(name="Super-senior early window (80+)", cycle=cycle, window_start=date(c_start.year, 10, 1),
                     window_end=date(c_start.year, 10, 31), status="completed", created_by=o["manager"].id,
                     stats={"targeted": 41, "skipped_passive": 12, "called": 41, "verified": 37},
                     created_at=datetime.combine(date(c_start.year, 9, 25), datetime.min.time(), tzinfo=timezone.utc))
    db.add_all([camp, early])
    db.flush()
    verified_ids = set(db.execute(select(Certificate.pensioner_id).where(Certificate.cycle == cycle)).scalars())
    for p in enrolled:
        if p.id not in verified_ids and p.status != "review":
            db.add(CallJob(pensioner_id=p.id, campaign_id=camp.id, reason="campaign",
                           scheduled_for=_at(today + timedelta(days=rng.randint(0, 3)), rng)))
    # last cycle's certificates for some, so the PDA sees "expired → missing" correctly
    for p in [x for x in enrolled if x.id not in verified_ids and x.status == "enrolled"][:20]:
        prev_cycle = f"{c_start.year - 1}-{c_start.year % 100:02d}"
        certificates.issue(db, p, method="manual", issued_at=datetime(c_start.year - 1, 11, 15, 6, tzinfo=timezone.utc), cycle=prev_cycle)
        p.status = "enrolled"
        p.certificate_valid_until = date(c_start.year, 11, 30)  # still in grace month → "expiring"
    deceased = rng.sample([p for p in pensioners if p.id not in verified_ids], 3)
    for p in deceased:
        p.status = "deceased"
        p.deceased_reported_at = datetime.now(timezone.utc) - timedelta(days=rng.randint(3, 20))
        audit.log(db, actor_type="officer", actor_id=o["checker"].id, actor_name=o["checker"].name,
                  action="pensioner.reported_deceased", resource_type="pensioner", resource_id=p.id,
                  detail={"source": "Death certificate produced by family"})
        # same side effects as POST /gov/pensioners/{id}/report-death (audit.log above flushed pending rows)
        for c in db.execute(select(Certificate).where(Certificate.pensioner_id == p.id, Certificate.status == "valid")).scalars():
            c.status, c.revoked_reason = "revoked", "Reported deceased (Death certificate produced by family)"
        for j in db.execute(select(CallJob).where(CallJob.pensioner_id == p.id, CallJob.status == "scheduled")).scalars():
            j.status = "cancelled"
    sbi_missing = [p for p in pensioners if p.bank_name == "State Bank of India" and p.id not in verified_ids and p.status != "deceased"]
    from .models import PdaHold

    for p in sbi_missing[:2]:
        db.add(PdaHold(pensioner_id=p.id, officer_id=o["bank"].id, reason="Family reported pensioner hospitalised; awaiting life certificate"))
    db.flush()

    prev_month = (today.replace(day=1) - timedelta(days=1)).strftime("%Y-%m")
    sbi = [p for p in pensioners if p.bank_name == "State Bank of India" and p.status != "deceased"]
    db.add(DisbursementRun(bank="State Bank of India", month=prev_month, status="approved", eligible_count=len(sbi) - 4,
                           held_count=4, total_amount=sum(p.monthly_amount for p in sbi[4:]), items=[],
                           created_by=o["bank"].id, approved_by=o["bank"].id,
                           created_at=datetime.combine(today.replace(day=1) - timedelta(days=3), datetime.min.time(), tzinfo=timezone.utc)))
    audit.log(db, actor_type="system", action="seed.completed", resource_type="system",
              detail={"pensioners": len(pensioners) + 1, "enrolled": len(enrolled), "cases": len(review_cases)})
    db.commit()
    log.info("Seeded %d pensioners, %d enrolled, %d review cases", len(pensioners) + 1, len(enrolled), len(review_cases))
