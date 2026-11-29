# DR REGION — Hyderabad (ap-south-2). Warm standby (diagram 06 "DR Region").
# - EKS with a small always-on node group (images replicated from Mumbai ECR)
# - PostgreSQL cross-region read replica (async; promote on failover)
# - Redis (cache warms from the database after failover)
# - S3 replica bucket (target of Mumbai's replication with RTC)
# - Secrets: app + db secrets are replicas of Mumbai's; this env writes pzh/dr/db with the local host.
# Kafka: if enable_kafka, run MirrorMaker 2 as a Deployment in this cluster (pzh.* topics, Mumbai -> Hyderabad).
locals {
  name          = "pzh-${var.environment}"
  cluster_name  = "pzh-${var.environment}-${var.region_short}"
  secret_prefix = "pzh/${var.environment}/"

  tags = {
    Project            = "pension-zinda-hai"
    Environment        = var.environment
    Region             = var.region
    DataClassification = "restricted-pii"
    ManagedBy          = "terraform"
    Owner              = var.owner
  }

  primary_db = jsondecode(data.aws_secretsmanager_secret_version.primary_db.secret_string)
}

# Replica of the Mumbai db secret (same name in this region).
data "aws_secretsmanager_secret_version" "primary_db" {
  secret_id = var.primary_db_secret_name
}

module "kms" {
  source = "../../modules/kms"
  name   = local.name
  keys   = ["rds", "s3", "eks", "secrets", "elasticache", "backup", "msk"]
}

module "network" {
  source             = "../../modules/network"
  name               = local.name
  cidr               = var.vpc_cidr
  cluster_name       = local.cluster_name
  single_nat_gateway = true
}

module "media" {
  source      = "../../modules/s3"
  bucket_name = var.media_bucket_name
  kms_key_arn = module.kms.key_arns["s3"]
}

module "eks" {
  source               = "../../modules/eks"
  cluster_name         = local.cluster_name
  kubernetes_version   = var.kubernetes_version
  subnet_ids           = module.network.private_subnet_ids
  public_access_cidrs  = var.eks_public_access_cidrs
  kms_key_arn          = module.kms.key_arns["eks"]
  secret_name_prefixes = [var.primary_secret_prefix, local.secret_prefix]
  secrets_kms_key_arns = [for k in [module.kms.key_arns["secrets"], var.primary_secrets_replica_kms_key_arn] : k if k != null]
  media_bucket_arns    = [module.media.bucket_arn]
  media_kms_key_arns   = [module.kms.key_arns["s3"]]

  # Warm standby: keep it small; cluster-autoscaler grows it after failover.
  on_demand = {
    instance_types = ["m6i.xlarge"]
    min_size       = 2
    max_size       = 30
    desired_size   = 2
  }
  spot = {
    enabled        = true
    instance_types = ["m6i.xlarge", "m6a.xlarge", "m5.xlarge"]
    min_size       = 0
    max_size       = 100
    desired_size   = 0
  }

  alb_controller_policy_json = var.alb_controller_policy_path == null ? null : file(var.alb_controller_policy_path)
}

module "rds" {
  source                     = "../../modules/rds"
  name                       = local.name
  vpc_id                     = module.network.vpc_id
  subnet_ids                 = module.network.db_subnet_ids
  allowed_security_group_ids = [module.eks.cluster_security_group_id]
  kms_key_arn                = module.kms.key_arns["rds"]
  instance_class             = var.db_instance_class
  multi_az                   = true
  replicate_source_db_arn    = var.primary_db_arn
}

module "redis" {
  source                     = "../../modules/elasticache"
  name                       = local.name
  vpc_id                     = module.network.vpc_id
  subnet_ids                 = module.network.db_subnet_ids
  allowed_security_group_ids = [module.eks.cluster_security_group_id]
  kms_key_arn                = module.kms.key_arns["elasticache"]
  node_type                  = "cache.r7g.large"
  cluster_mode               = var.redis_cluster_mode
  num_node_groups            = var.redis_shards
}

# pzh/dr/db: Mumbai credentials (replicated) + Hyderabad host. Valid after promotion.
module "secrets" {
  source                 = "../../modules/secrets"
  prefix                 = local.secret_prefix
  kms_key_arn            = module.kms.key_arns["secrets"]
  create_app_secret      = false
  create_database_secret = true
  create_redis_secret    = true
  redis_url              = module.redis.redis_url
  redis_cluster          = var.redis_cluster_mode
  database = {
    username          = local.primary_db.username
    password          = local.primary_db.password
    host              = module.rds.writer_address
    reader_host       = module.rds.writer_address
    port              = "5432"
    dbname            = local.primary_db.dbname
    DATABASE_URL      = "postgresql+psycopg://${local.primary_db.username}:${urlencode(local.primary_db.password)}@${module.rds.writer_address}:5432/${local.primary_db.dbname}?sslmode=require"
    DATABASE_READ_URL = "postgresql+psycopg://${local.primary_db.username}:${urlencode(local.primary_db.password)}@${module.rds.writer_address}:5432/${local.primary_db.dbname}?sslmode=require"
  }
}

# Destination for backup copies when india_only = true.
module "backup" {
  source      = "../../modules/backup"
  name        = local.name
  kms_key_arn = module.kms.key_arns["backup"]
  create_plan = false
}

module "waf_regional" {
  source                = "../../modules/waf"
  name                  = local.name
  enforce_origin_verify = var.origin_verify_header != null
  origin_verify_header  = var.origin_verify_header
}

module "msk" {
  count                      = var.enable_kafka ? 1 : 0
  source                     = "../../modules/msk"
  name                       = local.name
  vpc_id                     = module.network.vpc_id
  subnet_ids                 = module.network.private_subnet_ids
  allowed_security_group_ids = [module.eks.cluster_security_group_id]
  kms_key_arn                = module.kms.key_arns["msk"]
}

resource "aws_acm_certificate" "alb" {
  count                     = var.zone_id == null ? 0 : 1
  domain_name               = var.domain_name
  subject_alternative_names = ["*.${var.domain_name}"]
  validation_method         = "DNS"

  lifecycle {
    create_before_destroy = true
  }
}

resource "aws_route53_record" "alb_cert_validation" {
  for_each = var.zone_id == null ? {} : {
    for dvo in aws_acm_certificate.alb[0].domain_validation_options : dvo.resource_record_name => {
      type   = dvo.resource_record_type
      record = dvo.resource_record_value
    }...
  }

  zone_id         = var.zone_id
  name            = each.key
  type            = each.value[0].type
  records         = [each.value[0].record]
  ttl             = 60
  allow_overwrite = true
}

resource "aws_acm_certificate_validation" "alb" {
  count                   = var.zone_id == null ? 0 : 1
  certificate_arn         = aws_acm_certificate.alb[0].arn
  validation_record_fqdns = [for r in aws_route53_record.alb_cert_validation : r.fqdn]
}
