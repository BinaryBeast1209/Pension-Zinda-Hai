"""Voice-first forms for officers: Wispr Flow (speech → text) + Gemini (text → structured fields).

An officer can register a pensioner by simply speaking:
  "Lakshmi Ammal, born fourteenth March nineteen forty six, female, PPO TN slash PEN slash 2009 slash 004213,
   mobile 98765 43210, speaks Tamil, Mylapore Chennai, family pension eighteen thousand four fifty,
   State Bank of India Mylapore branch, account ending 4821"
Wispr Flow transcribes it; Gemini extracts the fields; the form fills itself and the officer reviews.
If Gemini isn't configured, a rule-based extractor fills what it can (phone, dates, PPO, amounts, language).
"""
from __future__ import annotations

import json
import logging
import re

from ..config import get_settings

log = logging.getLogger("pzh.voice_forms")

FIELDS = {
    "full_name": "Pensioner's full name in English letters",
    "full_name_native": "Name in the native script (Hindi, Tamil, Telugu, Kannada, Malayalam, Marathi or Bengali) if spoken or obvious, else null",
    "dob": "Date of birth as YYYY-MM-DD",
    "gender": "M, F or O",
    "ppo_number": "Pension Payment Order number, e.g. TN/PEN/2009/004213 (spoken 'slash' becomes /)",
    "phone": "10-digit Indian mobile number, digits only",
    "language": "Preferred language code: hi, ta, te, kn, ml, mr, bn or en",
    "address": "Street address",
    "district": "District name",
    "state": "State name",
    "pension_type": "service, family, old_age or disability",
    "monthly_amount": "Monthly pension in rupees as an integer",
    "bank_name": "Bank name, e.g. State Bank of India",
    "bank_branch": "Bank branch",
    "bank_account_last4": "Last 4 digits of the bank account",
    "aadhaar_last4": "Last 4 digits of Aadhaar if mentioned",
}

GEMINI_TEXT_MODELS = ("gemini-flash-latest", "gemini-3.1-flash", "gemini-3-flash-preview", "gemini-2.5-flash")


def extract_fields(transcript: str) -> tuple[dict, str]:
    """Returns (fields, extractor) where extractor is 'gemini' or 'rules'."""
    s = get_settings()
    if s.gemini_api_key and transcript.strip():
        fields = _gemini(transcript, s.gemini_api_key)
        if fields is not None:
            return _clean(fields), "gemini"
    return _clean(_rules(transcript)), "rules"


def _gemini(transcript: str, key: str) -> dict | None:  # pragma: no cover - network
    import httpx

    schema = "\n".join(f'- "{k}": {v}' for k, v in FIELDS.items())
    prompt = (
        "An Indian government pension officer dictated a new pensioner's details. Extract them as JSON with exactly "
        f"these keys (use null when not mentioned; never invent values):\n{schema}\n\nDictation:\n\"\"\"{transcript}\"\"\""
    )
    body = {"contents": [{"parts": [{"text": prompt}]}],
            "generationConfig": {"responseMimeType": "application/json", "temperature": 0}}
    import os

    models = ([os.getenv("GEMINI_TEXT_MODEL")] if os.getenv("GEMINI_TEXT_MODEL") else []) + list(GEMINI_TEXT_MODELS)
    for model in models:
        try:
            r = httpx.post(f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent",
                           headers={"x-goog-api-key": key}, json=body, timeout=20)
            if r.status_code == 404:
                continue
            r.raise_for_status()
            text = r.json()["candidates"][0]["content"]["parts"][0]["text"]
            data = json.loads(text)
            return data if isinstance(data, dict) else None
        except Exception as exc:
            log.warning("Gemini field extraction (%s) failed: %s", model, exc)
            return None
    return None


_LANG = {"tamil": "ta", "hindi": "hi", "telugu": "te", "english": "en", "தமிழ்": "ta", "हिन्दी": "hi", "हिंदी": "hi", "తెలుగు": "te",
         "kannada": "kn", "malayalam": "ml", "marathi": "mr", "bengali": "bn", "bangla": "bn",
         "ಕನ್ನಡ": "kn", "മലയാളം": "ml", "मराठी": "mr", "বাংলা": "bn"}
_MONTHS = {m: i for i, m in enumerate(["january", "february", "march", "april", "may", "june", "july", "august",
                                       "september", "october", "november", "december"], 1)}


def _rules(t: str) -> dict:
    low = t.lower()
    out: dict = {}
    m = re.search(r"(?:\+?91[\s-]*)?([6-9](?:[\s-]*\d){9})", t)
    if m:
        out["phone"] = re.sub(r"\D", "", m.group(1))
    m = re.search(r"\b([A-Z]{2}\s*/\s*[A-Z]{2,5}\s*/\s*\d{4}\s*/\s*\d{3,8})", t.upper().replace(" SLASH ", "/"))
    if m:
        out["ppo_number"] = re.sub(r"\s+", "", m.group(1))
    m = re.search(r"\b(\d{1,2})(?:st|nd|rd|th)?\s+(" + "|".join(_MONTHS) + r")\s+(\d{4})", low)
    if m:
        out["dob"] = f"{int(m.group(3)):04d}-{_MONTHS[m.group(2)]:02d}-{int(m.group(1)):02d}"
    else:
        m = re.search(r"\b(\d{1,2})[/-](\d{1,2})[/-](\d{4})\b", t)
        if m:
            out["dob"] = f"{m.group(3)}-{int(m.group(2)):02d}-{int(m.group(1)):02d}"
    for word, code in _LANG.items():
        if word in low:
            out["language"] = code
            break
    if re.search(r"\b(female|woman|lady|wife|widow)\b", low):
        out["gender"] = "F"
    elif re.search(r"\b(male|man|gentleman)\b", low):
        out["gender"] = "M"
    for pt in ("family", "service", "disability"):
        if f"{pt} pension" in low:
            out["pension_type"] = pt
    if "old age" in low:
        out["pension_type"] = "old_age"
    m = re.search(r"(?:pension|amount|rupees|rs\.?|₹)\D{0,12}(\d[\d,]{3,})", low)
    if m:
        out["monthly_amount"] = int(m.group(1).replace(",", ""))
    m = re.search(r"account\D{0,20}(\d{4})\b", low)
    if m:
        out["bank_account_last4"] = m.group(1)
    m = re.search(r"aadhaar\D{0,20}(\d{4})\b", low)
    if m:
        out["aadhaar_last4"] = m.group(1)
    for bank in ("State Bank of India", "Indian Bank", "Canara Bank", "Indian Overseas Bank", "Bank of Baroda", "Punjab National Bank"):
        if bank.lower() in low:
            out["bank_name"] = bank
    return out


def _clean(d: dict) -> dict:
    out = {k: v for k, v in d.items() if k in FIELDS and v not in (None, "", "null")}
    if "phone" in out:
        digits = re.sub(r"\D", "", str(out["phone"]))[-10:]
        out["phone"] = digits if len(digits) == 10 else None
    if "gender" in out:
        g = str(out["gender"]).upper()[:1]
        out["gender"] = g if g in {"M", "F", "O"} else None
    if "language" in out and out["language"] not in {"hi", "ta", "te", "en", "kn", "ml", "mr", "bn"}:
        out["language"] = _LANG.get(str(out["language"]).lower())
    if "monthly_amount" in out:
        try:
            out["monthly_amount"] = int(re.sub(r"[^\d]", "", str(out["monthly_amount"])) or 0) or None
        except ValueError:
            out["monthly_amount"] = None
    for k in ("bank_account_last4", "aadhaar_last4"):
        if k in out:
            dd = re.sub(r"\D", "", str(out[k]))[-4:]
            out[k] = dd if len(dd) == 4 else None
    if "ppo_number" in out:
        out["ppo_number"] = str(out["ppo_number"]).upper().replace(" ", "")
    return {k: v for k, v in out.items() if v is not None}
