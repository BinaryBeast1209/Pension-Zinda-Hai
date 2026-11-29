variable "name" {
  type = string
}

variable "vpc_id" {
  type = string
}

variable "subnet_ids" {
  description = "One private subnet per AZ (broker_count must be a multiple of the subnet count)"
  type        = list(string)
}

variable "allowed_security_group_ids" {
  type    = list(string)
  default = []
}

variable "kms_key_arn" {
  type = string
}

variable "kafka_version" {
  type    = string
  default = "3.6.0"
}

variable "broker_count" {
  type    = number
  default = 3
}

variable "instance_type" {
  type    = string
  default = "kafka.m7g.large"
}

variable "volume_size" {
  type    = number
  default = 500
}

variable "allow_tls_unauthenticated" {
  description = "Enable the TLS listener without client auth (SG-restricted). Required for bootstrap_brokers_tls."
  type        = bool
  default     = true
}

variable "tags" {
  type    = map(string)
  default = {}
}
