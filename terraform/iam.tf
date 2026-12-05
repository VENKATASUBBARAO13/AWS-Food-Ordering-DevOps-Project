data "aws_caller_identity" "current" {}
data "aws_partition" "current" {}

data "aws_iam_policy_document" "ec2_trust" {
  statement {
    actions = ["sts:AssumeRole"]
    principals {
      type        = "Service"
      identifiers = ["ec2.amazonaws.com"]
    }
  }
}
resource "aws_iam_role" "ec2" {
  for_each           = toset(["app", "sonar"])
  name               = "foodrush-${each.key}-ec2-role"
  assume_role_policy = data.aws_iam_policy_document.ec2_trust.json
}
resource "aws_iam_instance_profile" "ec2" {
  for_each = aws_iam_role.ec2
  name     = "foodrush-${each.key}-profile"
  role     = each.value.name
}
resource "aws_iam_role_policy_attachment" "ssm" {
  for_each   = aws_iam_role.ec2
  role       = each.value.name
  policy_arn = "arn:${data.aws_partition.current.partition}:iam::aws:policy/AmazonSSMManagedInstanceCore"
}
resource "aws_iam_role_policy_attachment" "cloudwatch" {
  role       = aws_iam_role.ec2["app"].name
  policy_arn = "arn:${data.aws_partition.current.partition}:iam::aws:policy/CloudWatchAgentServerPolicy"
}
data "aws_iam_policy_document" "ecr_pull" {
  statement {
    actions   = ["ecr:GetAuthorizationToken"]
    resources = ["*"]
  }
  statement {
    actions = ["ecr:BatchCheckLayerAvailability", "ecr:GetDownloadUrlForLayer", "ecr:BatchGetImage"]
    resources = [
      for name in ["foodrush-frontend", "foodrush-backend"] :
      "arn:${data.aws_partition.current.partition}:ecr:${var.aws_region}:${data.aws_caller_identity.current.account_id}:repository/${name}"
    ]
  }
}
resource "aws_iam_role_policy" "ecr_pull" {
  name   = "foodrush-ecr-pull"
  role   = aws_iam_role.ec2["app"].name
  policy = data.aws_iam_policy_document.ecr_pull.json
}

# Temporary bootstrap credentials are retrieved by the application host only.
resource "aws_iam_role_policy" "bootstrap" {
  name = "foodrush-bootstrap-parameters"
  role = aws_iam_role.ec2["app"].name
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect = "Allow"
      Action = ["ssm:GetParameter"]
      Resource = "arn:${data.aws_partition.current.partition}:ssm:${var.aws_region}:${data.aws_caller_identity.current.account_id}:parameter/foodrush/bootstrap/app/*"
    }]
  })
}
