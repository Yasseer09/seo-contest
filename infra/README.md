# Infrastructure

Terraform for the Miembros y roles app on AWS, in `eu-north-1` (Stockholm) by default. The
hackathon account sits in an AWS Organization whose service control policy denies EC2 and RDS
in every other region we tried, and `eu-south-2` (Spain) is an opt-in region it has not enabled.

```text
internet ─HTTPS─▶ CloudFront ─HTTP :80─▶ ALB ─:3000─▶ ECS Fargate task ─TLS :5432─▶ RDS PostgreSQL 17
                                                            └─HTTPS─▶ ECR, Secrets Manager, CloudWatch Logs
```

Everything runs in the account's default VPC, with no NAT gateway. Visitors use the
`*.cloudfront.net` URL (`app_url` output) over HTTPS; the load balancer only accepts CloudFront's
origin-facing addresses. The task gets a public IP to reach AWS APIs, but its security group
only accepts port 3000 from the load balancer. The database is private and only accepts port
5432 from the task.

## Prerequisites

- Terraform >= 1.5.7, AWS CLI v2, Docker with Buildx, and `gh` signed in with admin access to
  `lacatu5/seo-contest`.
- AWS credentials with admin rights on the target account: `aws sts get-caller-identity` works.
- A default VPC in the region. If the account has none:
  `aws ec2 create-default-vpc --region eu-north-1`.
- If `aws iam list-open-id-connect-providers` already lists `token.actions.githubusercontent.com`,
  set `create_github_oidc_provider = false` in `infra/terraform.tfvars`.

## 1. Create the infrastructure

From the repository root:

```sh
cp infra/terraform.tfvars.example infra/terraform.tfvars   # only to override defaults
terraform -chdir=infra init
terraform -chdir=infra apply
```

It takes about 10 minutes, mostly RDS. State stays local in `infra/terraform.tfstate` and holds
`BETTER_AUTH_SECRET` in plain text: git ignores it, and it should only be shared privately.

If RDS rejects the instance class in your region, set `db_instance_class = "db.t3.micro"`.

## 2. Push the first image

The first task definition points at the tag `bootstrap`, which does not exist yet, so the
service cannot start a task until you push it:

```sh
REGION=$(terraform -chdir=infra output -raw aws_region)
REPO_URL=$(terraform -chdir=infra output -raw ecr_repository_url)
CLUSTER=$(terraform -chdir=infra output -raw ecs_cluster_name)
SERVICE=$(terraform -chdir=infra output -raw ecs_service_name)

aws ecr get-login-password --region "$REGION" \
  | docker login --username AWS --password-stdin "${REPO_URL%%/*}"
docker build --platform linux/amd64 -t "$REPO_URL:bootstrap" .
docker push "$REPO_URL:bootstrap"
aws ecs update-service --region "$REGION" --cluster "$CLUSTER" --service "$SERVICE" \
  --force-new-deployment > /dev/null
aws ecs wait services-stable --region "$REGION" --cluster "$CLUSTER" --services "$SERVICE"
curl -i "$(terraform -chdir=infra output -raw app_url)/api/health"
```

Image tags are immutable, so `bootstrap` can be pushed only once; after that, CD pushes one tag
per commit. On an Apple Silicon laptop the amd64 build runs under emulation and takes a few
minutes. If `main` is already on GitHub you can skip this step: do step 3, then run
`gh workflow run cd.yml --ref main`.

When something fails:

```sh
aws logs tail /ecs/sea-miembros --region "$REGION" --follow
aws ecs describe-services --region "$REGION" --cluster "$CLUSTER" --services "$SERVICE" \
  --query 'services[0].events[:5].message'
```

## 3. Connect GitHub Actions

```sh
REPO=lacatu5/seo-contest
out() { terraform -chdir=infra output -raw "$1"; }
gh variable set AWS_REGION          --repo "$REPO" --body "$(out aws_region)"
gh variable set AWS_DEPLOY_ROLE_ARN --repo "$REPO" --body "$(out github_deploy_role_arn)"
gh variable set ECR_REPOSITORY      --repo "$REPO" --body "$(out ecr_repository_name)"
gh variable set ECS_CLUSTER         --repo "$REPO" --body "$(out ecs_cluster_name)"
gh variable set ECS_SERVICE         --repo "$REPO" --body "$(out ecs_service_name)"
gh variable set ECS_TASK_FAMILY     --repo "$REPO" --body "$(out task_definition_family)"
gh variable set ECS_CONTAINER_NAME  --repo "$REPO" --body "$(out container_name)"
```

These are variables, not secrets: none of them grants access. The deploy role trusts only
workflow runs on `main` of this repository, through GitHub's OIDC token.

Every push to `main`, or a manual run of CD on `main`, builds the image, tags it with the
commit SHA, registers a new task definition revision from the latest one and waits until the
service is stable. If the new task fails its `/api/health` check, ECS rolls back to the
previous revision.

Changes to the task definition in Terraform (environment, CPU, memory) reach the service on
the next CD run, not on `terraform apply`. To roll them out at once:
`gh workflow run cd.yml --ref main`.

## Teardown

```sh
terraform -chdir=infra destroy
```

This deletes everything, including the database (no final snapshot) and every image.

## Cost

About 2 USD a day (around 60 USD a month) while it runs: load balancer ~20, RDS db.t4g.micro
with 20 GB ~16, public IPv4 addresses ~15, Fargate 0.25 vCPU / 0.5 GB ~10, Secrets Manager and
logs ~1. Destroy it after the demo.

## Known limitations

- **CloudFront to ALB is plain HTTP** inside AWS's network. Visitors always get HTTPS. With a
  domain, add an ACM certificate and a 443 listener and switch the origin to `https-only`.
- **CloudFront takes 5 to 10 minutes** to deploy on the first `apply`.
- **Single-AZ RDS** with 1-day backups, no deletion protection and no final snapshot.
- **One task**, no autoscaling.
- **The app connects as the RDS master user.** RDS rotates that password every 7 days and
  running tasks keep the old one until they restart: after a rotation, run the
  `update-service --force-new-deployment` command from step 2.
- **`DEMO_MODE=true`** loads demo data. Set `demo_mode = false`, apply and run CD before real
  data goes in.
- **CD does not wait for CI:** every push to `main` deploys, so keep `main` green.
