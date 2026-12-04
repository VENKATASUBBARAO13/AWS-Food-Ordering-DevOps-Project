# Amazon Linux 2023 x86_64. Docker and SonarQube are installed manually later.
data "aws_ami" "al2023" {
  most_recent = true
  owners      = ["amazon"]
  filter {
    name   = "name"
    values = ["al2023-ami-2023.*-kernel-6.1-x86_64"]
  }
  filter {
    name   = "architecture"
    values = ["x86_64"]
  }
  filter {
    name   = "virtualization-type"
    values = ["hvm"]
  }
}
# Select an EC2 subnet in a zone that supports the lab's t3.medium instances.
# Keep the RDS subnet group unchanged so the existing database is preserved.
data "aws_subnets" "ec2" {
  filter {
    name   = "vpc-id"
    values = [data.aws_vpc.default.id]
  }
  filter {
    name   = "default-for-az"
    values = ["true"]
  }
  filter {
    name   = "availability-zone"
    values = var.aws_region == "us-east-1" ? ["us-east-1a", "us-east-1b", "us-east-1c", "us-east-1d", "us-east-1f"] : ["us-west-2a", "us-west-2b", "us-west-2c", "us-west-2d"]
  }
}

resource "aws_instance" "server" {
  for_each = {
    app   = { instance_type = var.app_instance_type, sg = aws_security_group.app.id, disk = 20 }
    sonar = { instance_type = var.sonar_instance_type, sg = aws_security_group.sonar.id, disk = 30 }
  }
  ami                         = data.aws_ami.al2023.id
  instance_type               = each.value.instance_type
  subnet_id                   = sort(tolist(data.aws_subnets.ec2.ids))[0]
  associate_public_ip_address = true
  vpc_security_group_ids      = [each.value.sg]
  key_name                    = var.key_name == "" ? null : var.key_name
  iam_instance_profile        = aws_iam_instance_profile.ec2[each.key].name
  metadata_options {
    http_endpoint = "enabled"
    http_tokens   = "required"
  }
  root_block_device {
    volume_type           = "gp3"
    volume_size           = each.value.disk
    encrypted             = true
    delete_on_termination = true
  }
  tags = { Name = "foodrush-${each.key}" }
  # Avoid replacing running lab servers just because a newer AMI is published.
  lifecycle {
    ignore_changes = [ami]
  }
  depends_on = [aws_iam_role_policy_attachment.ssm, aws_iam_role_policy_attachment.cloudwatch, aws_iam_role_policy.ecr_pull]
}
