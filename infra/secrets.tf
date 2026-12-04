resource "random_password" "better_auth_secret" {
  length  = 48
  special = false
}

# Terraform 1.5 has no write-only attributes, so this value is also stored in the
# state file. Keep the state private.
resource "aws_secretsmanager_secret" "better_auth" {
  name        = "${var.project}/better-auth-secret"
  description = "BETTER_AUTH_SECRET: signs Better Auth sessions and tokens"

  # Delete at once on destroy so a fresh apply can reuse the name.
  recovery_window_in_days = 0
}

resource "aws_secretsmanager_secret_version" "better_auth" {
  secret_id     = aws_secretsmanager_secret.better_auth.id
  secret_string = random_password.better_auth_secret.result
}
