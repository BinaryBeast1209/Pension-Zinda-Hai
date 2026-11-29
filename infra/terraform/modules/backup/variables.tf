variable "name" {
  type = string
}

variable "kms_key_arn" {
  type = string
}

variable "create_plan" {
  description = "false = vault only (a copy destination, e.g. the Singapore backup region)"
  type        = bool
  default     = true
}

variable "resource_arns" {
  description = "Explicit resources to back up (in addition to anything tagged Backup=true)"
  type        = list(string)
  default     = []
}

variable "copy_destination_vault_arn" {
  type    = string
  default = null
}

variable "daily_retention_days" {
  type    = number
  default = 35
}

variable "monthly_retention_days" {
  description = "7 years"
  type        = number
  default     = 2555
}

variable "cold_storage_after_days" {
  type    = number
  default = 90
}

variable "vault_lock" {
  type    = bool
  default = false
}

variable "tags" {
  type    = map(string)
  default = {}
}
