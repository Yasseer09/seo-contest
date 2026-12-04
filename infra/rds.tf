resource "aws_db_subnet_group" "main" {
  name       = var.project
  subnet_ids = data.aws_subnets.default.ids
}

# PostgreSQL 15+ defaults to rds.force_ssl = 1, so every connection must use TLS.
resource "aws_db_instance" "main" {
  identifier     = var.project
  engine         = "postgres"
  engine_version = "17"
  instance_class = var.db_instance_class

  allocated_storage = 20
  storage_type      = "gp3"
  storage_encrypted = true

  db_name                     = var.db_name
  username                    = var.db_username
  manage_master_user_password = true

  db_subnet_group_name   = aws_db_subnet_group.main.name
  vpc_security_group_ids = [aws_security_group.db.id]
  publicly_accessible    = false
  multi_az               = false

  # Hackathon settings: cheap and fully removable by `terraform destroy`.
  backup_retention_period = 1
  apply_immediately       = true
  deletion_protection     = false
  skip_final_snapshot     = true
}
