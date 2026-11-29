# Secrets Manager (diagram 05 "Secrets Manager" with Vault as an optional backend via External Secrets).
# Layout consumed by the Helm chart's ExternalSecret resources:
#   <prefix>app       JSON: JWT_SECRET, MEDIA_SIGNING_SECRET, MEDIA_ENCRYPTION_KEY, CERTIFICATE_SIGNING_KEY,
#                           TWILIO_*, GEMINI_API_KEY, WISPR_FLOW_API_KEY, SENTRY_DSN
#                           + REDIS_URL, REDIS_CLUSTER, KAFKA_BOOTSTRAP_SERVERS (infra endpoints, initial values)
#   <prefix>db        JSON: username, password, host, reader_host, port, dbname, DATABASE_URL, DATABASE_READ_URL
#   <prefix>redis     JSON: REDIS_URL, REDIS_CLUSTER
# If an infra endpoint changes later, re-create the app secret version after saving the third-party keys
# (terraform apply -replace=module.secrets.aws_secretsmanager_secret_version.app[0]).
# Third-party keys start empty (the app treats blank as "not configured") and are filled in by an operator;
# Terraform ignores later edits to the app secret so it never overwrites them.
resource "random_password" "jwt" {
  length  = 64
  special = false
}

resource "random_password" "media_signing" {
  length  = 64
  special = false
}

resource "random_id" "media_key" {
  byte_length = 32 # app expects base64 of exactly 32 bytes (AES-256-GCM)
}

resource "tls_private_key" "certificate_signing" {
  count     = var.generate_certificate_key ? 1 : 0
  algorithm = "ED25519" # Ed25519 certificate signatures (PEM, PKCS#8)
}

resource "aws_secretsmanager_secret" "app" {
  count                   = var.create_app_secret ? 1 : 0
  name                    = "${var.prefix}app"
  description             = "Pension Zinda Hai application secrets"
  kms_key_id              = var.kms_key_arn
  recovery_window_in_days = 30
  tags                    = var.tags

  dynamic "replica" {
    for_each = var.replica_regions
    content {
      region     = replica.value.region
      kms_key_id = replica.value.kms_key_arn
    }
  }
}

resource "aws_secretsmanager_secret_version" "app" {
  count     = var.create_app_secret ? 1 : 0
  secret_id = aws_secretsmanager_secret.app[0].id
  secret_string = jsonencode({
    JWT_SECRET              = random_password.jwt.result
    MEDIA_SIGNING_SECRET    = random_password.media_signing.result
    MEDIA_ENCRYPTION_KEY    = random_id.media_key.b64_std
    CERTIFICATE_SIGNING_KEY = var.generate_certificate_key ? tls_private_key.certificate_signing[0].private_key_pem : ""
    TWILIO_ACCOUNT_SID      = ""
    TWILIO_AUTH_TOKEN       = ""
    TWILIO_PHONE_NUMBER     = ""
    GEMINI_API_KEY          = ""
    WISPR_FLOW_API_KEY      = ""
    SENTRY_DSN              = ""
    REDIS_URL               = var.redis_url == null ? "" : var.redis_url
    REDIS_CLUSTER           = tostring(var.redis_cluster)
    KAFKA_BOOTSTRAP_SERVERS = var.kafka_bootstrap_servers == null ? "" : var.kafka_bootstrap_servers
    APP_ENV                 = "prod"
  })

  lifecycle {
    ignore_changes = [secret_string]
  }
}

resource "aws_secretsmanager_secret" "database" {
  count                   = var.create_database_secret ? 1 : 0
  name                    = "${var.prefix}db"
  description             = "PostgreSQL connection for Pension Zinda Hai"
  kms_key_id              = var.kms_key_arn
  recovery_window_in_days = 30
  tags                    = var.tags

  dynamic "replica" {
    for_each = var.replica_regions
    content {
      region     = replica.value.region
      kms_key_id = replica.value.kms_key_arn
    }
  }
}

resource "aws_secretsmanager_secret_version" "database" {
  count         = var.create_database_secret ? 1 : 0
  secret_id     = aws_secretsmanager_secret.database[0].id
  secret_string = jsonencode(var.database)
}

resource "aws_secretsmanager_secret" "redis" {
  count                   = var.create_redis_secret ? 1 : 0
  name                    = "${var.prefix}redis"
  description             = "Redis connection for Pension Zinda Hai"
  kms_key_id              = var.kms_key_arn
  recovery_window_in_days = 30
  tags                    = var.tags
}

resource "aws_secretsmanager_secret_version" "redis" {
  count     = var.create_redis_secret ? 1 : 0
  secret_id = aws_secretsmanager_secret.redis[0].id
  secret_string = jsonencode({
    REDIS_URL     = var.redis_url
    REDIS_CLUSTER = tostring(var.redis_cluster)
  })
}
