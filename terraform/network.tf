# Reuse the sandbox default VPC; do not create a new VPC, NAT gateway or route tables.
data "aws_vpc" "default" {
  default = true
}
data "aws_subnets" "default" {
  filter {
    name   = "vpc-id"
    values = [data.aws_vpc.default.id]
  }
  filter {
    name   = "default-for-az"
    values = ["true"]
  }
}
locals {
  subnet_ids = sort(tolist(data.aws_subnets.default.ids))
}
resource "aws_security_group" "app" {
  name        = "foodrush-app-sg"
  description = "Application EC2 access"
  vpc_id      = data.aws_vpc.default.id
}
resource "aws_security_group" "sonar" {
  name        = "foodrush-sonar-sg"
  description = "SonarQube EC2 access via SSH or SSM tunnel"
  vpc_id      = data.aws_vpc.default.id
}
resource "aws_security_group" "db" {
  name        = "foodrush-db-sg"
  description = "MySQL access from application server only"
  vpc_id      = data.aws_vpc.default.id
}
resource "aws_vpc_security_group_ingress_rule" "http" {
  count             = var.admin_cidr == "" ? 0 : 1
  security_group_id = aws_security_group.app.id
  cidr_ipv4         = var.admin_cidr
  from_port         = 80
  to_port           = 80
  ip_protocol       = "tcp"
}
resource "aws_vpc_security_group_ingress_rule" "ssh" {
  for_each          = var.key_name == "" || var.admin_cidr == "" ? {} : { app = aws_security_group.app.id, sonar = aws_security_group.sonar.id }
  security_group_id = each.value
  cidr_ipv4         = var.admin_cidr
  from_port         = 22
  to_port           = 22
  ip_protocol       = "tcp"
}
resource "aws_vpc_security_group_ingress_rule" "mysql" {
  security_group_id            = aws_security_group.db.id
  referenced_security_group_id = aws_security_group.app.id
  from_port                    = 3306
  to_port                      = 3306
  ip_protocol                  = "tcp"
}
resource "aws_vpc_security_group_egress_rule" "ec2" {
  for_each          = { app = aws_security_group.app.id, sonar = aws_security_group.sonar.id }
  security_group_id = each.value
  cidr_ipv4         = "0.0.0.0/0"
  ip_protocol       = "-1"
}
resource "aws_db_subnet_group" "db" {
  name       = "foodrush-db-subnets"
  subnet_ids = local.subnet_ids
  lifecycle {
    precondition {
      condition     = length(local.subnet_ids) >= 2
      error_message = "The default VPC must have subnets in at least two availability zones."
    }
  }
}
