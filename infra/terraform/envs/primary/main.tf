# PRIMARY REGION — Mumbai (ap-south-1). Everything active (diagram 06 "Primary Region").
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

  # S3 cross-region replication targets (set after the dr/backup envs exist, then re-apply).
  replication_destinations = concat(
    var.dr_media_bucket_arn == null ? [] : [{
      id                = "dr-hyderabad"
      bucket_arn        = var.dr_media_bucket_arn
      kms_key_arn       = var.dr_media_kms_key_arn
      storage_class     = "STANDARD"
      rtc               = true
      replicate_deletes = true
    }],
    (var.india_only || var.archive_bucket_arn == null) ? [] : [{
      id                = "archive-singapore"
      bucket_arn        = var.archive_bucket_arn
      kms_key_arn       = var.archive_kms_key_arn
      storage_class     = "DEEP_ARCHIVE"
      rtc               = false
      replicate_deletes = false # archive keeps everything for 7 years
    }],
  )

  backup_copy_vault_arn = var.india_only ? var.dr_backup_vault_arn : (
    var.offshore_backup_vault_arn != null ? var.offshore_backup_vault_arn : var.dr_backup_vault_arn
  )
}

module "kms" {
  source = "../../modules/kms"
  name   = local.name
}

module "network" {
  source       = "../../modules/network"
  name         = local.name
  cidr         = var.vpc_cidr
  cluster_name = local.cluster_name
}

module "media" {
  source                   = "../../modules/s3"
  bucket_name              = var.media_bucket_name
  kms_key_arn              = module.kms.key_arns["s3"]
  object_lock_enabled      = var.media_object_lock
  replication_destinations = local.replication_destinations
}

module "eks" {
  source               = "../../modules/eks"
  cluster_name         = local.cluster_name
  kubernetes_version   = var.kubernetes_version
  subnet_ids           = module.network.private_subnet_ids
  public_access_cidrs  = var.eks_public_access_cidrs
  kms_key_arn          = module.kms.key_arns["eks"]
  secret_name_prefixes = [local.secret_prefix]
  secrets_kms_key_arns = [module.kms.key_arns["secrets"]]
  media_bucket_arns    = [module.media.bucket_arn]
  media_kms_key_arns   = [module.kms.key_arns["s3"]]
  on_demand            = var.node_group_on_demand
  spot                 = var.node_group_spot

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
  read_replica_count         = var.read_replica_count
}

module "redis" {
  source                     = "../../modules/elasticache"
  name                       = local.name
  vpc_id                     = module.network.vpc_id
  subnet_ids                 = module.network.db_subnet_ids
  allowed_security_group_ids = [module.eks.cluster_security_group_id]
  kms_key_arn                = module.kms.key_arns["elasticache"]
  cluster_mode               = var.redis_cluster_mode
  num_node_groups            = var.redis_shards
}

module "secrets" {
  source                  = "../../modules/secrets"
  prefix                  = local.secret_prefix
  kms_key_arn             = module.kms.key_arns["secrets"]
  database                = module.rds.connection
  redis_url               = module.redis.redis_url
  redis_cluster           = var.redis_cluster_mode
  kafka_bootstrap_servers = var.enable_kafka ? module.msk[0].bootstrap_brokers_tls : null

  # DR (Hyderabad) gets live replicas of the app + database secrets.
  replica_regions = [{ region = var.dr_region, kms_key_arn = var.dr_secrets_kms_key_arn }]
}

module "ecr" {
  source              = "../../modules/ecr"
  kms_key_arn         = module.kms.key_arns["ecr"]
  replication_regions = [var.dr_region]
}

module "backup" {
  source                     = "../../modules/backup"
  name                       = local.name
  kms_key_arn                = module.kms.key_arns["backup"]
  resource_arns              = [module.rds.writer_arn]
  copy_destination_vault_arn = local.backup_copy_vault_arn
  vault_lock                 = var.backup_vault_lock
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

# Diagram 04 MongoDB / Elasticsearch — off by default, see docs/adr.
module "documentdb" {
  count                      = var.enable_documentdb ? 1 : 0
  source                     = "../../modules/documentdb"
  name                       = local.name
  vpc_id                     = module.network.vpc_id
  subnet_ids                 = module.network.db_subnet_ids
  allowed_security_group_ids = [module.eks.cluster_security_group_id]
  kms_key_arn                = module.kms.key_arns["docdb"]
}

module "opensearch" {
  count                      = var.enable_opensearch ? 1 : 0
  source                     = "../../modules/opensearch"
  name                       = local.name
  vpc_id                     = module.network.vpc_id
  subnet_ids                 = module.network.private_subnet_ids
  allowed_security_group_ids = [module.eks.cluster_security_group_id]
  kms_key_arn                = module.kms.key_arns["opensearch"]
}

# Regional WAF for the ALB ingress (alb.ingress.kubernetes.io/wafv2-acl-arn).
module "waf_regional" {
  source                = "../../modules/waf"
  name                  = local.name
  enforce_origin_verify = var.origin_verify_header != null
  origin_verify_header  = var.origin_verify_header
}

# Regional certificate for the ALB created by the Helm ingress (CloudFront -> ALB is HTTPS).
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
