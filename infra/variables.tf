variable "aws_region" {
  description = "AWS region for every resource. The hackathon account's organization policy only allows eu-north-1."
  type        = string
  default     = "eu-north-1"
}

variable "create_github_oidc_provider" {
  description = "Create the GitHub Actions OIDC provider. Set to false when the account already has one; Terraform then looks it up."
  type        = bool
  default     = true
}

variable "db_instance_class" {
  description = "RDS instance class."
  type        = string
  default     = "db.t4g.micro"
}

variable "db_name" {
  description = "Name of the PostgreSQL database the app uses."
  type        = string
  default     = "miembros"

  validation {
    condition     = can(regex("^[a-z][a-z0-9_]{0,62}$", var.db_name))
    error_message = "db_name must start with a lowercase letter and contain only lowercase letters, digits and underscores."
  }
}

variable "db_username" {
  description = "Master user of the RDS instance. RDS generates its password and keeps it in Secrets Manager."
  type        = string
  default     = "sea_admin"

  validation {
    condition     = can(regex("^[a-z][a-z0-9_]{0,62}$", var.db_username))
    error_message = "db_username must start with a lowercase letter and contain only lowercase letters, digits and underscores."
  }
}

variable "demo_mode" {
  description = "Load demo clubs and members (DEMO_MODE). Turn off before real members' data goes in."
  type        = bool
  default     = true
}

variable "github_repo" {
  description = "GitHub repository (owner/name) whose main branch may deploy."
  type        = string
  default     = "lacatu5/seo-contest"

  validation {
    condition     = can(regex("^[A-Za-z0-9-]+/[A-Za-z0-9._-]+$", var.github_repo))
    error_message = "github_repo must look like owner/name."
  }
}

variable "image_tag" {
  description = "Image tag of the first task definition revision. CD registers later revisions with commit SHAs."
  type        = string
  default     = "bootstrap"
}

variable "project" {
  description = "Name of the project; prefixes every resource name."
  type        = string
  default     = "sea-miembros"

  validation {
    condition     = can(regex("^[a-z][a-z0-9-]{1,22}[a-z0-9]$", var.project))
    error_message = "project must be 3-24 lowercase letters, digits or hyphens, start with a letter and not end with a hyphen."
  }
}

variable "github_oidc_subject_prefix" {
  description = "Subject prefix in GitHub's OIDC tokens for this repository. With immutable subjects it embeds the owner and repository ids. Read it with: gh api repos/<owner>/<repo>/actions/oidc/customization/sub --jq .sub_claim_prefix"
  type        = string
  default     = "repo:lacatu5@116158391/seo-contest@1483804545"
}
