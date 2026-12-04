resource "aws_db_instance" "mysql" {
  identifier                  = "foodrush-mysql"
  engine                      = "mysql"
  instance_class              = var.db_instance_class
  allocated_storage           = 20
  storage_type                = "gp3"
  storage_encrypted           = true
  db_name                     = "foodrush"
  username                    = "foodrushadmin"
  password                    = var.db_password
  port                        = 3306
  db_subnet_group_name        = aws_db_subnet_group.db.name
  vpc_security_group_ids      = [aws_security_group.db.id]
  publicly_accessible         = false
  multi_az                    = false
  backup_retention_period     = 1
  auto_minor_version_upgrade  = true
  allow_major_version_upgrade = false
  # Disposable lab database: destroy deliberately removes data.
  deletion_protection = false
  skip_final_snapshot = true
  delete_automated_backups = true
}
