{{/* Chart name */}}
{{- define "pzh.name" -}}
{{- default .Chart.Name .Values.nameOverride | trunc 63 | trimSuffix "-" -}}
{{- end -}}

{{/* Fully qualified release name, used as the prefix of every resource */}}
{{- define "pzh.fullname" -}}
{{- if .Values.fullnameOverride -}}
{{- .Values.fullnameOverride | trunc 40 | trimSuffix "-" -}}
{{- else -}}
{{- $name := default .Chart.Name .Values.nameOverride -}}
{{- if contains $name .Release.Name -}}
{{- .Release.Name | trunc 40 | trimSuffix "-" -}}
{{- else -}}
{{- printf "%s-%s" .Release.Name $name | trunc 40 | trimSuffix "-" -}}
{{- end -}}
{{- end -}}
{{- end -}}

{{/* Common labels. Usage: include "pzh.labels" (dict "root" $ "component" "api") */}}
{{- define "pzh.labels" -}}
helm.sh/chart: {{ printf "%s-%s" .root.Chart.Name .root.Chart.Version | replace "+" "_" }}
app.kubernetes.io/managed-by: {{ .root.Release.Service }}
app.kubernetes.io/part-of: pension-zinda-hai
app.kubernetes.io/version: {{ .root.Chart.AppVersion | quote }}
{{ include "pzh.selectorLabels" . }}
{{- end -}}

{{/* Selector labels. Usage: include "pzh.selectorLabels" (dict "root" $ "component" "api") */}}
{{- define "pzh.selectorLabels" -}}
app.kubernetes.io/name: {{ include "pzh.name" .root }}
app.kubernetes.io/instance: {{ .root.Release.Name }}
app.kubernetes.io/component: {{ .component }}
{{- end -}}

{{/* Image reference. Usage: include "pzh.image" (dict "root" $ "name" "pzh-api") */}}
{{- define "pzh.image" -}}
{{- printf "%s/%s:%s" .root.Values.image.registry .name (.root.Values.image.tag | default .root.Chart.AppVersion | toString) -}}
{{- end -}}

{{- define "pzh.serviceAccountName" -}}
{{- if .Values.serviceAccount.create -}}
{{- default (include "pzh.fullname" .) .Values.serviceAccount.name -}}
{{- else -}}
{{- default "default" .Values.serviceAccount.name -}}
{{- end -}}
{{- end -}}

{{/* Secret holding DATABASE_URL, DATABASE_READ_URL and app keys */}}
{{- define "pzh.secretName" -}}
{{- default (printf "%s-secrets" (include "pzh.fullname" .)) .Values.existingSecret -}}
{{- end -}}

{{- define "pzh.configName" -}}
{{- printf "%s-config" (include "pzh.fullname" .) -}}
{{- end -}}

{{/* Pod annotations shared by all workloads (service mesh mTLS toggle) */}}
{{- define "pzh.podAnnotations" -}}
{{- if .Values.mtls.linkerd }}
linkerd.io/inject: enabled
config.linkerd.io/default-inbound-policy: all-authenticated
{{- end }}
{{- end -}}

{{/* Spread replicas across availability zones and nodes. Usage: include "pzh.topologySpread" (dict "root" $ "component" "api") */}}
{{- define "pzh.topologySpread" -}}
{{- if .root.Values.topologySpread.enabled }}
topologySpreadConstraints:
  - maxSkew: {{ .root.Values.topologySpread.maxSkew }}
    topologyKey: topology.kubernetes.io/zone
    whenUnsatisfiable: {{ .root.Values.topologySpread.whenUnsatisfiable }}
    labelSelector:
      matchLabels:
        {{- include "pzh.selectorLabels" . | nindent 8 }}
  - maxSkew: {{ .root.Values.topologySpread.maxSkew }}
    topologyKey: kubernetes.io/hostname
    whenUnsatisfiable: ScheduleAnyway
    labelSelector:
      matchLabels:
        {{- include "pzh.selectorLabels" . | nindent 8 }}
{{- end }}
{{- end -}}

{{/* envFrom block for API-image workloads */}}
{{- define "pzh.appEnvFrom" -}}
envFrom:
  - configMapRef:
      name: {{ include "pzh.configName" . }}
  - secretRef:
      name: {{ include "pzh.secretName" . }}
{{- end -}}

{{/* Egress rules shared by API and dialer: PgBouncer, data subnets (RDS / ElastiCache / MSK), HTTPS providers */}}
{{- define "pzh.dataEgress" -}}
{{- $np := .Values.networkPolicy -}}
{{- if .Values.pgbouncer.enabled }}
- to:
    - podSelector:
        matchLabels:
          {{- include "pzh.selectorLabels" (dict "root" . "component" "pgbouncer") | nindent 10 }}
  ports:
    - { protocol: TCP, port: {{ .Values.pgbouncer.port }} }
{{- end }}
- to:
    {{- range $np.dataSubnetCidrs }}
    - ipBlock:
        cidr: {{ . }}
    {{- end }}
  ports:
    - { protocol: TCP, port: 5432 }   # PostgreSQL (read replicas / direct)
    - { protocol: TCP, port: 6379 }   # ElastiCache Redis (TLS)
    - { protocol: TCP, port: 9094 }   # MSK TLS
    - { protocol: TCP, port: 9096 }   # MSK SASL/SCRAM
    - { protocol: TCP, port: 9098 }   # MSK IAM
- to:
    - namespaceSelector:
        matchLabels:
          kubernetes.io/metadata.name: observability
  ports:
    - { protocol: TCP, port: 4317 }   # OpenTelemetry collector (traces -> Jaeger)
{{- if $np.allowInternetEgressHttps }}
- ports:
    - { protocol: TCP, port: 443 }    # Twilio, Gemini, Wispr Flow, Sentry, S3, Secrets Manager, STS
{{- end }}
{{- end -}}
