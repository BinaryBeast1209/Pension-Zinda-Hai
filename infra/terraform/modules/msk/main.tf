# Amazon MSK (Kafka) — event streaming backbone from diagrams 01/06/09 (optional: enable_kafka).
# The app publishes domain events through its event-bus adapter: Redis Streams by default,
# Kafka when KAFKA_BOOTSTRAP_SERVERS is set. Topics (create with a k8s Job or the kafka provider;
# auto-create is disabled on purpose):
#   pzh.events         realtime dashboard events           12 partitions, RF 3  (consumer group: pzh-dialer)
#   pzh.calls          call lifecycle (queued/answered/…)  12 partitions, RF 3
#   pzh.verifications  decisions for downstream consumers  12 partitions, RF 3
# Diagram 09 scales the dialer on consumer lag > 1000 (KEDA kafka scaler).
resource "aws_security_group" "this" {
  name        = "${var.name}-msk"
  description = "Kafka (IAM auth over TLS) from application nodes"
  vpc_id      = var.vpc_id
  tags        = var.tags
}

# 9094 = TLS listener (bootstrap_brokers_tls), 9098 = SASL/IAM over TLS.
resource "aws_vpc_security_group_ingress_rule" "from_sg" {
  for_each = toset(var.allowed_security_group_ids)

  security_group_id            = aws_security_group.this.id
  referenced_security_group_id = each.value
  from_port                    = 9094
  to_port                      = 9098
  ip_protocol                  = "tcp"
  description                  = "Kafka TLS (9094) and SASL/IAM (9098)"
}

resource "aws_msk_configuration" "this" {
  name           = "${var.name}-kafka"
  kafka_versions = [var.kafka_version]

  server_properties = <<-PROPS
    auto.create.topics.enable=false
    default.replication.factor=3
    min.insync.replicas=2
    num.partitions=12
    log.retention.hours=168
    unclean.leader.election.enable=false
  PROPS
}

resource "aws_cloudwatch_log_group" "this" {
  name              = "/msk/${var.name}"
  retention_in_days = 30
  tags              = var.tags
}

resource "aws_msk_cluster" "this" {
  cluster_name           = "${var.name}-kafka"
  kafka_version          = var.kafka_version
  number_of_broker_nodes = var.broker_count
  enhanced_monitoring    = "PER_TOPIC_PER_BROKER"

  broker_node_group_info {
    instance_type   = var.instance_type
    client_subnets  = var.subnet_ids
    security_groups = [aws_security_group.this.id]

    storage_info {
      ebs_storage_info {
        volume_size = var.volume_size
      }
    }
  }

  encryption_info {
    encryption_at_rest_kms_key_arn = var.kms_key_arn
    encryption_in_transit {
      client_broker = "TLS"
      in_cluster    = true
    }
  }

  # TLS-only access (no client identity) is allowed for in-VPC clients restricted by the security
  # group, so the app can use a plain TLS client; IAM auth is also on for tooling/consumers that support it.
  client_authentication {
    unauthenticated = var.allow_tls_unauthenticated
    sasl {
      iam = true
    }
  }

  configuration_info {
    arn      = aws_msk_configuration.this.arn
    revision = aws_msk_configuration.this.latest_revision
  }

  open_monitoring {
    prometheus {
      jmx_exporter {
        enabled_in_broker = true
      }
      node_exporter {
        enabled_in_broker = true
      }
    }
  }

  logging_info {
    broker_logs {
      cloudwatch_logs {
        enabled   = true
        log_group = aws_cloudwatch_log_group.this.name
      }
    }
  }

  tags = var.tags
}
