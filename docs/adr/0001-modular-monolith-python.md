# 0001: Modular monolith in Python; Go IVR service later

**Context.** Diagram 01 shows separate services: IVR (Go), Voice Processing, Biometric Matching, Verification
Orchestrator, Notification, Certificate, Admin. The voice and biometric stack (numpy/scipy, SpeechBrain ECAPA-TDNN,
AASIST ONNX, faster-whisper) is Python-native.

**Decision.** One FastAPI codebase with strict module boundaries that map 1:1 to the diagram's services:
`routers/telephony.py` + `routers/twilio_voice.py` (IVR), `voice/` (voice processing), `voice/engines.py`
(biometric matching), `verification/` (orchestrator), `services/certificates.py`, `adapters/providers.py`
(notification), `routers/gov.py` (admin). The dialer is already a separate process (`app.worker`) that scales
independently. Each module is deployed with the same image but can be given its own Deployment in Helm.

**Why.** A pilot (one state, ≤10 lakh pensioners) needs correctness and auditability more than service count.
One deployable means one migration path, one security review, atomic transactions across verification and
certification (no distributed sagas), and less operational surface for a government team.

**Trigger to split.** Sustained >2,000 concurrent calls, or a telephony vendor requiring sub-50 ms media handling.
**Path.** Extract the IVR media edge (Media Streams / Exotel stream WebSockets) into a Go service that speaks to
the orchestrator over the existing internal HTTP contract (`/ivr/sessions/{id}/turn`) or the `pzh.events` topic.
The contract is already isolated in `verification/ivr.py`, so the extraction is mechanical.
