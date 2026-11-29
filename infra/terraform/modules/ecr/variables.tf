variable "repositories" {
  type    = list(string)
  default = ["pzh-api", "pzh-citizen", "pzh-gov", "pzh-pda"]
}

variable "kms_key_arn" {
  type = string
}

variable "keep_images" {
  type    = number
  default = 200
}

variable "replication_regions" {
  type    = list(string)
  default = []
}

variable "replication_prefix" {
  type    = string
  default = "pzh-"
}

variable "tags" {
  type    = map(string)
  default = {}
}
