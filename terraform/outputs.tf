output "app_instance_id" {
  value = aws_instance.server["app"].id
}
output "app_public_ip" {
  value = aws_instance.server["app"].public_ip
}
output "sonar_instance_id" {
  value = aws_instance.server["sonar"].id
}
output "sonar_public_ip" {
  value = aws_instance.server["sonar"].public_ip
}
output "rds_endpoint" {
  value = aws_db_instance.mysql.address
}
output "rds_port" {
  value = aws_db_instance.mysql.port
}
output "rds_database" {
  value = aws_db_instance.mysql.db_name
}
output "rds_engine_version" {
  value = aws_db_instance.mysql.engine_version_actual
}
