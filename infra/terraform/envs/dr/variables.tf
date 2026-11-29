variable "environment" {
  type    = string
  default = "dr"
}

variable "region" {
  type    = string
  default = "ap-south-2"
}

variable "region_short" {
  type    = string
  default = "aps2"
}

variable "owner" {
  type    = string
  default = "pension-directorate-platform-team"
}

variable "vpc_cidr" {
  type    = string
  default = "10.41.0.0/16"
}

variable "kubernetes_version" {
  type    = string
  default = "1.31"
}

variable "eks_public_access_cidrs" {
  type    = list(string)
  default = []
}

variable "alb_controller_policy_path" {
  type    = string
  default = null
}

variable "media_bucket_name" {
  description = "Replica bucket, e.g. pzh-dr-media-aps2-<suffix>"
  type        = string
}

variable "primary_db_arn" {
  description = "primary env output rds_writer_arn"
  type        = string
}

variable "primary_db_secret_name" {
  description = "Replicated Mumbai db secret (exists here after the primary apply)"
  type        = string
  default     = "pzh/prod/db"
}

variable "primary_secret_prefix" {
  description = "The DR cluster also reads the replicated app secret pzh/prod/app"
  type        = string
  default     = "pzh/prod/"
}

variable "primary_secrets_replica_kms_key_arn" {
  description = "KMS key used for the secret replicas in this region (primary var dr_secrets_kms_key_arn). null = AWS-managed."
  type        = string
  default     = null
}

variable "db_instance_class" {
  type    = string
  default = "db.r6g.xlarge"
}

variable "redis_cluster_mode" {
  type    = bool
  default = true
}

variable "redis_shards" {
  type    = number
  default = 2
}

variable "enable_kafka" {
  type    = bool
  default = false
}

variable "origin_verify_header" {
  type      = string
  sensitive = true
  default   = null
}

variable "domain_name" {
  type    = string
  default = "pzh.example.gov.in"
}

variable "zone_id" {
  type    = string
  default = null
}
