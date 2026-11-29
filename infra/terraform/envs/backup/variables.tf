variable "region" {
  type    = string
  default = "ap-southeast-1"
}

variable "owner" {
  type    = string
  default = "pension-directorate-platform-team"
}

variable "archive_bucket_name" {
  description = "e.g. pzh-archive-apse1-<suffix>"
  type        = string
}

variable "object_lock_mode" {
  description = "GOVERNANCE (admins with special permission can override) or COMPLIANCE (nobody can, for 7 years)"
  type        = string
  default     = "GOVERNANCE"
}
