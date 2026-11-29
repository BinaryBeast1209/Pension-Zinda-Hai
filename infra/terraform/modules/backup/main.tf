# AWS Backup: daily + monthly snapshots of tagged resources (Backup=true, e.g. RDS),
# copied to a vault in another region (Hyderabad if india_only, else Singapore — diagram 06 "Backups").
resource "aws_backup_vault" "this" {
  name        = "${var.name}-vault"
  kms_key_arn = var.kms_key_arn
  tags        = var.tags
}

# Optional compliance lock: recovery points cannot be deleted before min retention, even by admins.
resource "aws_backup_vault_lock_configuration" "this" {
  count              = var.vault_lock ? 1 : 0
  backup_vault_name  = aws_backup_vault.this.name
  min_retention_days = var.daily_retention_days
  max_retention_days = var.monthly_retention_days
}

data "aws_iam_policy_document" "assume" {
  statement {
    actions = ["sts:AssumeRole"]
    principals {
      type        = "Service"
      identifiers = ["backup.amazonaws.com"]
    }
  }
}

resource "aws_iam_role" "this" {
  count              = var.create_plan ? 1 : 0
  name               = "${var.name}-backup"
  assume_role_policy = data.aws_iam_policy_document.assume.json
  tags               = var.tags
}

resource "aws_iam_role_policy_attachment" "this" {
  for_each = var.create_plan ? toset([
    "service-role/AWSBackupServiceRolePolicyForBackup",
    "service-role/AWSBackupServiceRolePolicyForRestores",
  ]) : toset([])
  role       = aws_iam_role.this[0].name
  policy_arn = "arn:aws:iam::aws:policy/${each.key}"
}

resource "aws_backup_plan" "this" {
  count = var.create_plan ? 1 : 0
  name  = "${var.name}-plan"

  rule {
    rule_name         = "daily"
    target_vault_name = aws_backup_vault.this.name
    schedule          = "cron(0 20 * * ? *)" # 01:30 IST
    start_window      = 60
    completion_window = 360

    lifecycle {
      delete_after = var.daily_retention_days
    }

    dynamic "copy_action" {
      for_each = var.copy_destination_vault_arn == null ? [] : [var.copy_destination_vault_arn]
      content {
        destination_vault_arn = copy_action.value
        lifecycle {
          delete_after = var.daily_retention_days
        }
      }
    }
  }

  rule {
    rule_name         = "monthly-7y"
    target_vault_name = aws_backup_vault.this.name
    schedule          = "cron(0 21 1 * ? *)"
    start_window      = 60
    completion_window = 720

    lifecycle {
      cold_storage_after                        = var.cold_storage_after_days
      delete_after                              = var.monthly_retention_days
      opt_in_to_archive_for_supported_resources = true
    }

    dynamic "copy_action" {
      for_each = var.copy_destination_vault_arn == null ? [] : [var.copy_destination_vault_arn]
      content {
        destination_vault_arn = copy_action.value
        lifecycle {
          cold_storage_after = var.cold_storage_after_days
          delete_after       = var.monthly_retention_days
        }
      }
    }
  }

  tags = var.tags
}

resource "aws_backup_selection" "tagged" {
  count        = var.create_plan ? 1 : 0
  name         = "${var.name}-tagged"
  plan_id      = aws_backup_plan.this[0].id
  iam_role_arn = aws_iam_role.this[0].arn
  resources    = var.resource_arns

  selection_tag {
    type  = "STRINGEQUALS"
    key   = "Backup"
    value = "true"
  }
}
