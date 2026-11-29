# 0005: Edge: CloudFront + WAF + ALB; Kong optional

**Context.** Diagram 01 shows Kong as the API gateway behind CloudFront.

**Decision.** CloudFront → WAFv2 (managed SQLi/XSS/bad-input rules + rate-based rule) → ALB (TLS termination)
→ Kubernetes Ingress. Application-level controls stay in the API: JWT auth with roles, Redis-backed rate
limits shared by all pods, request IDs, security headers.

**Why.** Every gateway feature we need (auth, rate limiting, routing, TLS, request IDs) is covered by managed AWS
services plus the app, without another stateful component to operate and patch.

**Trigger for Kong.** Third-party API consumers (banks, CPAO, state treasuries) needing API keys, quotas,
developer portal. **Path.** Add Kong Ingress Controller as the Ingress class; routes are already namespaced
under `/api/v1/{gov,pda,public,ivr,me}`.
