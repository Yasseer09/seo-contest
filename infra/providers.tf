provider "aws" {
  region = var.aws_region

  default_tags {
    tags = {
      ManagedBy  = "terraform"
      Project    = var.project
      Repository = var.github_repo
    }
  }
}
