variable "name" {
  description = "Name prefix, e.g. pzh-prod"
  type        = string
}

variable "keys" {
  description = "Key purposes to create"
  type        = list(string)
  default     = ["rds", "s3", "eks", "secrets", "elasticache", "backup", "msk", "ecr", "docdb", "opensearch"]
}

variable "multi_region" {
  description = "Create multi-region primary keys (lets DR decrypt replicated data with a replica key)"
  type        = bool
  default     = false
}

variable "tags" {
  type    = map(string)
  default = {}
}
