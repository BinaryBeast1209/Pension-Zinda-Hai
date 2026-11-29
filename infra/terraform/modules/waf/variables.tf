variable "name" {
  type = string
}

variable "enforce_origin_verify" {
  description = "Block requests without the CloudFront X-Origin-Verify header (set after the global env is applied)"
  type        = bool
  default     = false
}

variable "origin_verify_header" {
  description = "X-Origin-Verify value from the global env (edge module). null = don't enforce."
  type        = string
  sensitive   = true
  default     = null
}

variable "rate_limit_per_5min" {
  type    = number
  default = 2000
}

variable "tags" {
  type    = map(string)
  default = {}
}
