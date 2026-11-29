# Deploying Pension Zinda Hai to Kubernetes

`docker compose up` is for laptops and demos. This folder is the production path: EKS in Mumbai (active) and
Hyderabad (warm standby), deployed by ArgoCD from this repository. The cloud resources (VPC, EKS, RDS, ElastiCache,
MSK, S3, KMS, WAF, CloudFront, Route53) come from `infra/terraform`.

```
deploy/
  helm/pension-zinda-hai/     Helm chart: API, dialer, PgBouncer, 3 portals, autoscaling, security, monitoring
    values.yaml               defaults (production-shaped)
    values-dev.yaml           dev cluster: 1 replica each, demo seed data, Redis event bus
    values-staging.yaml       staging: KEDA + Linkerd mTLS, smaller limits
    values-prod.yaml          production: 10→200 API pods, PgBouncer x6, Shield Advanced
    values-prod-dr.yaml       Hyderabad DR overlay (on top of values-prod.yaml)
  argocd/                     AppProject, dev/staging/prod Applications, notifications
  k8s/                        cluster add-ons, secret stores, prometheus-adapter rules, KEDA auth
```

## How it maps to the architecture diagrams

| Diagram | Where |
|---|---|
| 01 High level: EKS core and support services | `api.yaml` (IVR, voice processing, verification, certificates, notifications, admin run in one modular API), `dialer.yaml`, `portals.yaml` |
| 05 Security: WAF → ALB → private subnets, RBAC, secrets, mTLS | `ingress.yaml` (WAFv2, Shield, TLS 1.3 policy, IP filtering), `networkpolicy.yaml` (default deny), `externalsecret.yaml` (Secrets Manager / Vault), `serviceaccount.yaml` (IRSA), Linkerd toggle, restricted pod security contexts |
| 07 Observability | `servicemonitor.yaml`, `prometheusrule.yaml` (5xx rate, latency, review backlog, no calls placed, restarts, HPA at max), OTLP endpoint in `config` |
| 08 CI/CD (GitOps) | `argocd/`: dev auto-sync from `main`, staging on release tag, prod manual approval + deploy freeze during the calling window |
| 09 Autoscaling | `hpa.yaml` (CPU > 70% or `pzh_calls_active` > 500/pod), `keda.yaml` (Kafka lag > 1000, call-job queue), `pgbouncer.yaml` (3 → 6), PDBs, zone spreading |
| 06 Multi-region DR | `values-prod-dr.yaml` + the `pzh-prod-dr` ArgoCD Application targeting the Hyderabad cluster |

## Install by hand

```bash
# once per cluster: add-ons from deploy/k8s/cluster-addons.md, then
helm upgrade --install pzh deploy/helm/pension-zinda-hai \
  -n pzh-prod --create-namespace \
  -f deploy/helm/pension-zinda-hai/values.yaml \
  -f deploy/helm/pension-zinda-hai/values-prod.yaml \
  --set image.tag=<git-sha> \
  --set ingress.certificateArn=<acm-arn> --set ingress.wafAclArn=<waf-arn> \
  --set serviceAccount.irsaRoleArn=<app-role-arn> \
  --set config.KAFKA_BOOTSTRAP_SERVERS=<msk-brokers>
```

Order on every install/upgrade (Helm hooks, which ArgoCD runs as PreSync):
1. `ExternalSecret` syncs `pzh/<env>/app` and `pzh/<env>/db` into the `pzh-...-secrets` Secret.
2. The `migrate` Job runs `alembic upgrade head` against the primary (not PgBouncer).
3. Deployments roll with `maxUnavailable: 0`. Pods stop receiving traffic 10 s before shutdown so calls are not cut off.

## Via ArgoCD (normal path)

```bash
kubectl apply -f deploy/argocd/project.yaml
kubectl apply -f deploy/argocd/app-dev.yaml -f deploy/argocd/app-staging.yaml -f deploy/argocd/app-prod.yaml
```

- **dev:** every merge to `main`. CI pushes images tagged with the commit SHA and updates `image.tag` in `values-dev.yaml`.
- **staging:** the release workflow moves the `staging` git tag to a `vX.Y.Z-rc*` tag.
- **prod:** the release workflow moves the `production` tag. A member of `pzh-release-approvers` presses **Sync**.
  Rollback: `argocd app rollback pzh-prod <history-id>`.
- A deny sync window blocks production changes during the calling hours (IST 09:00–18:00); approvers can still sync manually in an emergency.

## Things to know

- **Portal images are built per environment.** Next.js bakes `NEXT_PUBLIC_API_URL` in at build time
  (`--build-arg PUBLIC_API_URL=https://api.<env-domain>`).
- **PgBouncer runs in transaction mode**, so the app sets `DB_POOLER=pgbouncer` and must not use server-side
  prepared statements. Migrations bypass PgBouncer through `DATABASE_DIRECT_URL`.
- **The DR cluster is warm.** The API runs at a small floor; outbound calling (dialer, `keda.minReplicas: 0`)
  stays off until failover is declared and the RDS cross-region replica is promoted (runbook in `infra/`).
- **Images run as UID 1001** with a read-only root filesystem. Writable paths are `emptyDir` volumes (`/tmp`, `/app/data`, `.next/cache`).
