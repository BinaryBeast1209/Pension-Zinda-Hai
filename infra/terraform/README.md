# Pension Zinda Hai — AWS infrastructure (Terraform)

Implements the production architecture in `architecture/01, 04, 05, 06`: edge security, an EKS
application tier, polyglot data layer and multi-region disaster recovery. Nothing here is needed to
run the app locally (`docker compose up` stays keyless); this is the path to a state-level rollout.

```
infra/terraform/
├── modules/
│   ├── network      VPC, 3 AZs, public / private (app) / isolated db subnets, NAT, VPC endpoints, flow logs
│   ├── eks          EKS (private API, KMS-encrypted secrets), on-demand + spot node groups, IRSA, add-ons
│   ├── rds          PostgreSQL 16 Multi-AZ, forced TLS, 35-day PITR, Performance Insights, read replicas,
│   │                cross-region replica mode for DR
│   ├── elasticache  Redis 7 (cluster mode, 2 shards x 1 replica), TLS + AUTH, KMS at rest
│   ├── s3           Media bucket: versioned, SSE-KMS, TLS-only, hot/warm/cold tiers, 7-year retention,
│   │                optional Object Lock (WORM), cross-region replication with RTC
│   ├── kms          Customer-managed keys per domain, yearly rotation
│   ├── secrets      Secrets Manager (pzh/<env>/app, pzh/<env>/db, pzh/<env>/redis), replicated to DR
│   ├── ecr          pzh-api / pzh-citizen / pzh-gov / pzh-pda — immutable tags, scan on push, KMS,
│   │                registry replication to ap-south-2
│   ├── waf          Regional WAFv2 ACL for the ALB (+ "must come through CloudFront" rule)
│   ├── edge         CloudFront + CLOUDFRONT-scope WAF + Shield Advanced + ACM + Route53 failover
│   ├── msk          Amazon MSK (Kafka)            — optional, enable_kafka
│   ├── backup       AWS Backup daily (35 d) + monthly (7 y) with cross-region copy
│   ├── documentdb   MongoDB-compatible voice metadata store — optional, enable_documentdb (off)
│   └── opensearch   6-node search/analytics cluster          — optional, enable_opensearch (off)
└── envs/
    ├── global   Route53 zone, CloudFront, edge WAF, Shield, failover records        (us-east-1 alias)
    ├── primary  Mumbai  ap-south-1  — active                                        (diagram 06)
    ├── dr       Hyderabad ap-south-2 — warm standby
    └── backup   Singapore ap-southeast-1 — encrypted 7-year archive + backup vault
```

Every resource is tagged `Project=pension-zinda-hai`, `Environment`, `DataClassification=restricted-pii`.

## Apply order

Remote state: create an S3 bucket (versioned, KMS) and a DynamoDB lock table once, then replace the
`CHANGE_ME` placeholders in each `versions.tf` (or `terraform init -backend-config=backend.hcl`).

1. **global (phase 1)** — hosted zone only. Delegate the domain to `name_servers`.
2. **primary** — `zone_id` from global. Creates the VPC, EKS, RDS + 3 replicas, Redis, S3, secrets (replicated
   to ap-south-2), ECR (replicated to ap-south-2), backup plan.
3. **dr** — `primary_db_arn` from primary. Builds the warm standby and the cross-region DB replica.
4. **backup** — Singapore archive bucket (Object Lock, Deep Archive) and a locked backup vault.
   Skip it if `india_only = true`.
5. **primary (again)** — set `dr_media_bucket_arn`, `dr_media_kms_key_arn`, `dr_backup_vault_arn`,
   `archive_*`, `offshore_backup_vault_arn` from the dr/backup outputs to switch on S3 replication and backup copies.
6. Deploy the Helm chart to both clusters (CI/CD via ArgoCD). The AWS Load Balancer Controller creates the ALBs.
7. **global (phase 2)** — set `primary_alb_dns` / `dr_alb_dns` (`kubectl get ingress -n pzh`) → CloudFront, WAF,
   Shield and Route53 failover go live. Then feed `origin_verify_header` to primary/dr so the regional WAF
   rejects traffic that bypasses CloudFront.

The AWS Load Balancer Controller IAM policy is not vendored: download the official `iam_policy.json` for your
controller version to `infra/terraform/policies/aws-load-balancer-controller.json` and set
`alb_controller_policy_path`.

## Feeding the Helm chart

| Helm value / resource | Terraform source |
|---|---|
| ExternalSecret `pzh/<env>/app` — flat JSON of app env vars (JWT_SECRET, MEDIA_SIGNING_SECRET, MEDIA_ENCRYPTION_KEY, CERTIFICATE_SIGNING_KEY, TWILIO_*, GEMINI_API_KEY, WISPR_FLOW_API_KEY, SENTRY_DSN, REDIS_URL, REDIS_CLUSTER, KAFKA_BOOTSTRAP_SERVERS, APP_ENV) | `modules/secrets` (third-party keys start empty; fill them in the console — Terraform ignores later edits) |
| ExternalSecret `pzh/<env>/db` — keys `username`, `password`, `host`, `reader_host`, `dbname` (+ `port`, `DATABASE_URL`, `DATABASE_READ_URL`) | `modules/rds` → `modules/secrets` |
| `pzh/<env>/redis` — `REDIS_URL`, `REDIS_CLUSTER` (also copied into the app secret) | `modules/elasticache` |
| `serviceAccount.annotations."eks.amazonaws.com/role-arn"` (pzh-api) | output `app_irsa_role_arn` |
| External Secrets / cluster-autoscaler / EBS CSI / ALB controller roles | output `irsa_role_arns` |
| `alb.ingress.kubernetes.io/certificate-arn` | output `alb_certificate_arn` |
| `alb.ingress.kubernetes.io/wafv2-acl-arn` (REGIONAL) | output `waf_regional_acl_arn` |
| CloudFront-scope WAF (edge, not for the ALB) | global output `cloudfront_waf_acl_arn` |
| `KAFKA_BOOTSTRAP_SERVERS` (TLS, port 9094) | output `kafka_bootstrap_brokers_tls` (SASL/IAM on 9098: `kafka_bootstrap_brokers_sasl_iam`) |
| Kafka topic / consumer group | `pzh.events`, consumer group `pzh-dialer` (KEDA lag trigger > 1000). Also `pzh.calls`, `pzh.verifications`. Auto-create is off: create topics with a Job (12 partitions, RF 3). |
| Image repositories | output `ecr_repository_urls` → `pzh-api`, `pzh-citizen`, `pzh-gov`, `pzh-pda` in ap-south-1, replicated to ap-south-2 |
| Media bucket (`STORAGE_BACKEND=s3`, `S3_BUCKET`, `S3_KMS_KEY_ID`) | outputs `media_bucket_name`, `kms_key_arns.s3` |
| NetworkPolicy egress CIDRs | primary VPC `10.40.0.0/16`: db subnets `10.40.96.0/20`, `10.40.112.0/20`, `10.40.128.0/20`; private (pods) `10.40.16.0/20`, `.32.0/20`, `.48.0/20`. DR VPC `10.41.0.0/16`, same layout. Override with `vpc_cidr`. |
| Cluster names | `pzh-prod-aps1` (Mumbai), `pzh-dr-aps2` (Hyderabad) |

The ingress default backend must be the API so the Route53 health check (`https://<alb>/healthz`) returns 200.
In the DR cluster the app reads `pzh/prod/app` (replica) and `pzh/dr/db`, `pzh/dr/redis`.

Redis runs in **cluster mode** (diagram 04: two masters). The app's Redis client must use cluster mode when
`REDIS_CLUSTER=true`; set `redis_cluster_mode = false` for a single-shard replication group otherwise.

## Disaster recovery runbook (diagram 06)

| Target | Value | How |
|---|---|---|
| RPO | ≤ 5 min (DB), ≤ 15 min (media) | async RDS cross-region replica (typically seconds of lag); S3 Replication Time Control |
| RTO | ≤ 30 min | warm standby EKS + images already in ap-south-2 ECR + secrets already replicated |

1. Route53 marks the Mumbai origin unhealthy after 3 failed checks (30 s) and CloudFront traffic follows
   `origin.<domain>` to the Hyderabad ALB automatically. Read-only pages work immediately.
2. Promote the database: `aws rds promote-read-replica --region ap-south-2 --db-instance-identifier pzh-dr-pg`
   (output `db_replica_identifier`). `pzh/dr/db` already points at it.
3. Scale up: cluster-autoscaler and HPAs take the DR node groups from 2 nodes to the peak size; or raise
   `on_demand.min_size`.
4. Pause outbound call campaigns until step 2 completes (the dialer needs a writable DB).
5. Failback: rebuild Mumbai as a replica of Hyderabad, switch during a maintenance window, re-apply primary.

Practise this every quarter (game day), and restore-test a monthly AWS Backup recovery point.

## Data residency (DPDP Act 2023)

Primary and DR are both in India. The Singapore region (diagram 06) only receives **encrypted** archive copies
(S3 Deep Archive replication and AWS Backup copies, each with region-specific KMS keys). Cross-border transfer of
pensioners' personal and biometric (voice) data may still need explicit approval from the department. Set
`india_only = true` in `envs/primary` to keep every copy in Mumbai + Hyderabad: backup copies then go to the
Hyderabad vault, and the `backup` env is not needed.

## MongoDB, Elasticsearch, Kafka (diagrams 01 / 04)

- **Kafka (MSK)** is ready behind `enable_kafka`. The app's event bus uses Redis Streams by default and Kafka
  when `KAFKA_BOOTSTRAP_SERVERS` is set; turn it on when you need durable fan-out to other departments' systems.
- **DocumentDB** (`enable_documentdb`) and **OpenSearch** (`enable_opensearch`) are written but **off**.
  Voice metadata currently lives in PostgreSQL JSONB and search runs on indexed SQL — see `docs/adr` for the
  reasoning and the thresholds at which to switch.

## Cost (rough, ap-south-1, on-demand, before savings plans)

| Component | ~USD / month |
|---|---|
| EKS control plane x2 + 3-5 m6i.xlarge baseline (Mumbai) + 2 (Hyderabad) | 1,000 – 1,400 |
| RDS r6g.xlarge Multi-AZ + 3 replicas + DR replica | 2,200 – 2,800 |
| ElastiCache r7g.large x4 (Mumbai) + x4 (Hyderabad) | 1,200 |
| NAT gateways, VPC endpoints, CloudFront, WAF, Route53 | 400 – 700 |
| S3 + replication + Deep Archive (grows with recordings) | 50 – 300 |
| MSK / DocumentDB / OpenSearch (only if enabled) | +900 / +1,000 / +2,000 |

A pilot district can run on a fraction of this: one region, no replicas, `spot` only for workers,
`db.t4g.large`, `cache.t4g.medium`.

## Validating

```bash
cd infra/terraform/envs/primary
terraform init -backend=false && terraform validate
terraform fmt -check -recursive ../..
```
