variable "name" {
  type = string
}

variable "vpc_id" {
  type = string
}

variable "subnet_ids" {
  description = "At least 3 private subnets (one per AZ)"
  type        = list(string)
}

variable "allowed_security_group_ids" {
  type    = list(string)
  default = []
}

variable "kms_key_arn" {
  type = string
}

variable "engine_version" {
  type    = string
  default = "OpenSearch_2.13"
}

variable "instance_type" {
  type    = string
  default = "r6g.large.search"
}

variable "instance_count" {
  description = "Data nodes (diagram 04: 6-node cluster). Must be a multiple of 3 with 3-AZ awareness."
  type        = number
  default     = 6
}

variable "master_instance_type" {
  type    = string
  default = "m6g.large.search"
}

variable "volume_size" {
  type    = number
  default = 200
}

variable "tags" {
  type    = map(string)
  default = {}
}
