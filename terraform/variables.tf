variable "aws_region" {
  type    = string
  default = "us-east-1"
  validation {
    condition     = contains(["us-east-1", "us-west-2"], var.aws_region)
    error_message = "Pluralsight sandbox supports us-east-1 and us-west-2."
  }
}
variable "admin_cidr" {
  description = "Optional public IPv4 /32 for HTTP testing and SSH; empty disables inbound internet access."
  type        = string
  default     = ""
  validation {
    condition     = var.admin_cidr == "" || (can(cidrnetmask(var.admin_cidr)) && endswith(var.admin_cidr, "/32"))
    error_message = "Leave empty or use a single public IPv4 address in CIDR form, for example 203.0.113.10/32."
  }
}
variable "key_name" {
  description = "Optional existing EC2 key pair in the selected region. Leave empty for Systems Manager Session Manager."
  type        = string
  default     = ""
}
variable "db_password" {
  description = "RDS master password supplied through GitHub Actions secrets, not a tfvars file."
  type        = string
  sensitive   = true
  validation {
    condition     = can(regex("^[A-Za-z0-9!#%+=_.,:-]{16,41}$", var.db_password))
    error_message = "Use 16 to 41 characters from letters, digits and !#%+=_.,:-."
  }
}
variable "app_instance_type" {
  type    = string
  default = "t3.medium"
}
variable "sonar_instance_type" {
  type    = string
  default = "t3.medium"
}
variable "db_instance_class" {
  type    = string
  default = "db.t3.micro"
}
