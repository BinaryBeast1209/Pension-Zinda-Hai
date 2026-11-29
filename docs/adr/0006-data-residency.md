# 0006: Data residency: India regions; offshore archive is opt-in

**Context.** Diagram 06 puts long-term backup archives in Singapore. Pension and voice-biometric data are
personal data under India's DPDP Act, 2023, and government deployments commonly require in-country storage.

**Decision.** Primary in Mumbai (ap-south-1), warm-standby DR in Hyderabad (ap-south-2). The Singapore
archive in `infra/terraform/envs/backup` holds only KMS-encrypted backups and is disabled unless the deploying
department explicitly approves it. The India-only variant keeps the 7-year archive in S3 Glacier Deep Archive
in ap-south-2.

**Targets.** RPO ≤ 5 minutes (async cross-region replication), RTO ≤ 30 minutes (promote replica, scale DR node
group, Route53 health-check failover).
