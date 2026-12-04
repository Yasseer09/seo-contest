output "app_url" {
  description = "Public URL of the app (HTTPS through CloudFront)."
  value       = "https://${aws_cloudfront_distribution.app.domain_name}"
}

output "alb_dns_name" {
  description = "Load balancer DNS name. Only CloudFront may reach it."
  value       = aws_lb.app.dns_name
}

output "aws_region" {
  description = "Region of every resource. GitHub variable AWS_REGION."
  value       = var.aws_region
}

output "container_name" {
  description = "Container name in the task definition. GitHub variable ECS_CONTAINER_NAME."
  value       = local.container_name
}

output "ecr_repository_name" {
  description = "ECR repository name. GitHub variable ECR_REPOSITORY."
  value       = aws_ecr_repository.app.name
}

output "ecr_repository_url" {
  description = "ECR repository URL to tag and push images."
  value       = aws_ecr_repository.app.repository_url
}

output "ecs_cluster_name" {
  description = "ECS cluster name. GitHub variable ECS_CLUSTER."
  value       = aws_ecs_cluster.main.name
}

output "ecs_service_name" {
  description = "ECS service name. GitHub variable ECS_SERVICE."
  value       = aws_ecs_service.app.name
}

output "github_deploy_role_arn" {
  description = "IAM role GitHub Actions assumes through OIDC. GitHub variable AWS_DEPLOY_ROLE_ARN."
  value       = aws_iam_role.github_deploy.arn
}

output "rds_endpoint" {
  description = "RDS endpoint (host:port), reachable only from the app tasks."
  value       = aws_db_instance.main.endpoint
}

output "task_definition_family" {
  description = "Task definition family. GitHub variable ECS_TASK_FAMILY."
  value       = aws_ecs_task_definition.app.family
}
