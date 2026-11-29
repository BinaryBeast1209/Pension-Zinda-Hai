terraform {
  required_version = ">= 1.6.0"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = ">= 5.60.0, < 6.0.0"
    }
    random = {
      source  = "hashicorp/random"
      version = ">= 3.6.0"
    }
    tls = {
      source  = "hashicorp/tls"
      version = ">= 4.0.0"
    }
  }

  # Remote state: S3 (versioned, KMS-encrypted) + DynamoDB lock table.
  # Create these once by hand (or with a bootstrap stack) and replace the placeholders,
  # or pass them with: terraform init -backend-config=backend.hcl
  backend "s3" {
    bucket         = "CHANGE_ME-pzh-terraform-state"
    key            = "envs/primary/terraform.tfstate"
    region         = "ap-south-1"
    dynamodb_table = "CHANGE_ME-pzh-terraform-locks"
    encrypt        = true
  }
}
