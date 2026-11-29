# Cluster add-ons

The chart assumes these are installed in each EKS cluster (Mumbai primary, Hyderabad DR). Terraform
(`infra/terraform`) creates the IAM roles they need (IRSA). Versions are minimums that were current when written.

| Add-on | Why | Install |
|---|---|---|
| **aws-load-balancer-controller** | ALB Ingress, WAFv2 and Shield annotations, target-type `ip` | `helm install aws-load-balancer-controller eks/aws-load-balancer-controller -n kube-system --set clusterName=<cluster> --set serviceAccount.annotations."eks\.amazonaws\.com/role-arn"=<lb_controller_role_arn>` |
| **metrics-server** | CPU metrics for every HPA | `helm install metrics-server metrics-server/metrics-server -n kube-system` |
| **external-secrets** | Secrets Manager / Vault → Kubernetes Secret | `helm install external-secrets external-secrets/external-secrets -n external-secrets --create-namespace`, then `kubectl apply -f deploy/k8s/cluster-secret-stores.yaml` |
| **kube-prometheus-stack** | Prometheus, AlertManager, Grafana, ServiceMonitor/PrometheusRule CRDs (diagram 07) | `helm install kube-prometheus-stack prometheus-community/kube-prometheus-stack -n monitoring --create-namespace` |
| **prometheus-adapter** | Exposes `pzh_calls_active` to the HPA (diagram 09: concurrent calls > 500/pod) | `helm install prometheus-adapter prometheus-community/prometheus-adapter -n monitoring -f deploy/k8s/prometheus-adapter-values.yaml` |
| **KEDA** | Dialer scaling on Kafka lag > 1000 / DB call-job queue | `helm install keda kedacore/keda -n keda --create-namespace`; optional `kubectl apply -f deploy/k8s/keda-kafka-auth.yaml` |
| **cert-manager** | In-cluster certificates (Linkerd trust anchors, internal TLS); public TLS is ACM on the ALB | `helm install cert-manager jetstack/cert-manager -n cert-manager --create-namespace --set crds.enabled=true` |
| **Linkerd** (staging, prod) | Service-to-service mTLS (diagram 05, layer 4). Toggle with `mtls.linkerd` | `linkerd install --crds \| kubectl apply -f - && linkerd install \| kubectl apply -f -`, then label the namespace `linkerd.io/inject=enabled` |
| **OpenTelemetry Collector** | Receives OTLP traces on :4317 and exports to Jaeger (diagram 07: traces pipeline) | `helm install otel open-telemetry/opentelemetry-collector -n observability --create-namespace` (mode: deployment, exporter: jaeger/otlp) |
| **Fluent Bit** | Ships container logs to Elasticsearch/OpenSearch (diagram 07: logs pipeline) | `helm install fluent-bit fluent/fluent-bit -n observability` |
| **ArgoCD** | GitOps CD (diagram 08) | `helm install argocd argo/argo-cd -n argocd --create-namespace`, then `kubectl apply -f deploy/argocd/` |
| **Karpenter** or Cluster Autoscaler | Adds nodes when HPAs scale toward 200 API pods at the 8 AM peak | per AWS docs; node IAM role from Terraform |

## Namespaces

`pzh-dev`, `pzh-staging`, `pzh-prod` (ArgoCD creates them). The NetworkPolicies select DNS by the
`kubernetes.io/metadata.name=kube-system` label, monitoring by `kubernetes.io/metadata.name=monitoring`, and
OpenTelemetry by `kubernetes.io/metadata.name=observability`. Kubernetes sets these labels automatically.

## Secrets layout (Secrets Manager, created by Terraform)

- `pzh/<env>/app`: JSON. Every key becomes an env var: `JWT_SECRET`, `MEDIA_SIGNING_SECRET`, `MEDIA_ENCRYPTION_KEY`,
  `CERTIFICATE_SIGNING_KEY`, `REDIS_URL`, `S3_KMS_KEY_ID`, `SENTRY_DSN`, `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`,
  `TWILIO_PHONE_NUMBER`, `GEMINI_API_KEY`, `WISPR_FLOW_API_KEY`.
- `pzh/<env>/db`: JSON `{"username","password","host","reader_host","dbname"}`. The chart builds `DATABASE_URL`
  (through PgBouncer), `DATABASE_DIRECT_URL` (primary, used by migrations) and `DATABASE_READ_URL` (reader endpoint).
