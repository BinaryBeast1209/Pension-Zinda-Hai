# Customer-managed KMS keys (diagram 05: "KMS - encryption keys, key rotation").
# One key per data domain so access can be granted (and audited) per service.
resource "aws_kms_key" "this" {
  for_each = toset(var.keys)

  description             = "${var.name} ${each.key} encryption key"
  enable_key_rotation     = true
  rotation_period_in_days = 365
  deletion_window_in_days = 30
  multi_region            = var.multi_region
  tags                    = merge(var.tags, { Name = "${var.name}-${each.key}" })
}

resource "aws_kms_alias" "this" {
  for_each = aws_kms_key.this

  name          = "alias/${var.name}-${each.key}"
  target_key_id = each.value.key_id
}
