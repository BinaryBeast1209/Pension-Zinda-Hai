variable "bucket_name" {
  description = "Globally unique bucket name"
  type        = string
}

variable "kms_key_arn" {
  type = string
}

variable "transitions" {
  description = "Lifecycle tiers. Default = diagram 04: Standard 0-30d, Standard-IA 30-90d, Glacier 90d+, Deep Archive after 1y"
  type = list(object({
    days          = number
    storage_class = string
  }))
  default = [
    { days = 30, storage_class = "STANDARD_IA" },
    { days = 90, storage_class = "GLACIER" },
    { days = 365, storage_class = "DEEP_ARCHIVE" },
  ]
}

variable "expiration_days" {
  description = "Delete current versions after N days (2555 = 7 years). null = never."
  type        = number
  default     = 2555
}

variable "noncurrent_expiration_days" {
  type    = number
  default = 365
}

variable "object_lock_enabled" {
  description = "WORM retention. Can only be enabled at bucket creation."
  type        = bool
  default     = false
}

variable "object_lock_mode" {
  type    = string
  default = "GOVERNANCE"
}

variable "object_lock_days" {
  type    = number
  default = 2555
}

variable "replication_destinations" {
  description = "Cross-region replication targets. The destination buckets must exist first (apply dr/backup envs, then re-apply primary)."
  type = list(object({
    id                = string
    bucket_arn        = string
    kms_key_arn       = string
    storage_class     = string
    rtc               = bool
    replicate_deletes = bool
  }))
  default = []
}

variable "tags" {
  type    = map(string)
  default = {}
}
