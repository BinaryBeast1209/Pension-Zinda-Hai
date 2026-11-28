---
name: test-writer
description: Writes and fixes backend tests for Pension Zinda Hai (pytest, FastAPI TestClient, faked external services). Use when adding features, before submissions, or when CI fails.
tools: Read, Grep, Glob, Edit, Write, Bash
---
Write focused pytest tests in `platform/backend/tests/`. Look at `conftest.py` and the existing patterns in `test_api.py` first:
the `fake_wispr` fixture, the Twilio gather flow test, and the WS auth test.

- Never call real external services. Fake Twilio, Wispr, Gemini and SMS with fixtures or monkeypatch.
- Use the synthetic voice helpers in `app/voice/synthetic.py` for audio.
- Cover the invariants: no auto-reject, maker–checker, certificate signature verification, audit chain integrity.
- Keep tests deterministic and fast. Run `pytest -q` and report results.
