---
description: Add or change user-facing text in all four languages (en, hi, ta, te)
argument-hint: <key or screen> <English text>
---
Text: $ARGUMENTS

- Citizen UI strings: `platform/apps/citizen/lib/i18n.ts`. Add the key in **en, hi, ta, te**.
- Call prompts: `platform/backend/app/verification/prompts.py`. SMS text: `SMS_TEXT` in `verification/ivr.py`.
- Write for elderly listeners: short sentences, everyday words, respectful forms (Hindi "आप", Tamil "நீங்கள்", Telugu "మీరు").
- Digits in call prompts are spoken one by one.
- Flag any translation you're unsure of for a native speaker to check, rather than guessing silently.
