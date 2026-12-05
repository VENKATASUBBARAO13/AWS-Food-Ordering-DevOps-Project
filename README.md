# FoodRush | AWS Three-Tier DevOps Project

A hands-on AWS deployment of a three-tier food ordering demo using Docker Compose, Terraform, GitHub Actions, SonarQube, Amazon ECR, Amazon RDS and infrastructure monitoring.

**Status:** Deployed and tested in a Pluralsight AWS sandbox (us-east-1), including infrastructure recreation and successful automated deployment recovery. A clean, uninterrupted FRESH run with the final fixes remains to be validated. This is an educational demo, not a production ordering or payment service. Sandbox endpoints are temporary.

## Architecture

```mermaid
flowchart TD
    Dev[Developer] --> Repo[GitHub repository]
    Repo --> Setup[Full Environment Setup: FRESH or RESUME]
    Setup -->|FRESH| TF[GitHub Actions: Terraform]
    TF --> Prep[SSM server bootstrap and ECR setup]
    Prep --> CI[GitHub Actions: CI]
    Repo --> CD[GitHub Actions: CD]
    Setup -->|RESUME| Init[SSM application and monitoring bootstrap]
    Build --> Init
    Init --> App
    Init --> CW
    TF --> State[(Private S3 Terraform state)]
    TF --> App
    TF --> Sonar
    TF --> RDS
    TF --> IAM[IAM roles and instance profiles]
    CI --> Tests[Unit and React tests]
    Tests --> Scan[SonarScanner on GitHub runner]
    Scan -->|SSM private tunnel| Sonar
    Scan --> Gate{Quality Gate}
    Gate -->|Pass| Build[Docker multi-stage builds]
    Gate -->|Fail| Stop[Stop pipeline]
    Build --> ECR[(Amazon ECR)]
    CD -->|SSM Run Command| App
    ECR -->|Pull version-tagged images| App
    subgraph VPC[Existing default AWS VPC]
        subgraph App[Application EC2]
            Front[React and Nginx :80] -->|/api| Back[Node.js and Express :5000]
            Node[Node Exporter :9100] -->|Metrics| Prom[Prometheus :9090]
            Graf[Grafana :3000] -->|Queries| Prom
        end
        Sonar[SonarQube EC2 :9000]
        RDS[(Non-public RDS MySQL :3306)]
        Back -->|Verified TLS| RDS
    end
    User[Browser] --> Front
    App -. AWS metrics .-> CW[Amazon CloudWatch]
    Sonar -. AWS metrics .-> CW
    RDS -. AWS metrics .-> CW
```

The application and SonarQube use separate Amazon Linux 2023 EC2 instances. Terraform reuses the default VPC and provisions EC2, RDS, IAM and supporting security groups/subnet group. ECR repositories and the CloudWatch dashboard are now created by the full setup workflow. Browser access rules are configured manually. SSM Run Command handles software installation and initial deployment; temporary SSM SecureString parameters carry bootstrap credentials. Application and monitoring containers are managed by separate Compose projects.

## Technology stack

| Layer | Technologies |
| --- | --- |
| Infrastructure | Terraform, EC2, IAM, default VPC, security groups, S3 state |
| CI/CD and bootstrap | GitHub Actions, AWS Systems Manager Run Command, Parameter Store, Bash |
| Quality | SonarQube Community Build, SonarScanner, Vitest, React Testing Library, LCOV |
| Containers | Docker multi-stage builds, Docker Compose, Amazon ECR |
| Application | React, Vite, Nginx, Node.js, Express |
| Database | Amazon RDS MySQL, mysql2, SQL |
| Monitoring | Node Exporter, Prometheus, Grafana, Amazon CloudWatch |

## Application features

- Restaurant and menu browsing, search and vegetarian filters.
- Shopping cart, quantity updates and demo checkout.
- REST APIs backed by MySQL; server-side order pricing and transactional order persistence.
- Nginx reverse proxy to an internal backend container.
- Database-aware health endpoint.

## Repository layout

### Application & infrastructure

| Directory / File | Purpose |
| :--- | :--- |
| 📁 [`frontend/`](frontend/) | React, Vite, Nginx, Dockerfile and frontend tests |
| 📁 [`backend/`](backend/) | Node.js, Express API, Dockerfile and backend tests |
| 📁 [`database/`](database/) | MySQL schema and seed data |
| 📁 [`terraform/`](terraform/) | EC2, RDS, IAM, networking and remote state |
| 📁 [`monitoring/`](monitoring/) | Prometheus, Node Exporter and Grafana configuration |
| 📄 [`compose.database.yml`](compose.database.yml) | Local MySQL development service |
| 📄 [`compose.prod.yml`](compose.prod.yml) | AWS application deployment |
| 📄 [`sonar-project.properties`](sonar-project.properties) | SonarQube analysis configuration |

### GitHub Actions workflows

| Workflow | Purpose |
| :--- | :--- |
| [`full-environment-setup.yml`](.github/workflows/full-environment-setup.yml) | Fresh environment setup and deployment recovery |
| [`terraform.yml`](.github/workflows/terraform.yml) | Infrastructure plan, apply and destroy |
| [`sonarqube.yml`](.github/workflows/sonarqube.yml) | Code quality and coverage analysis via SSM |
| [`build-push.yml`](.github/workflows/build-push.yml) | Test, scan, build and publish Docker images |
| [`deploy.yml`](.github/workflows/deploy.yml) | Deploy existing ECR images to EC2 via SSM |

### Automation scripts

| Script | Purpose |
| :--- | :--- |
| [`ssm-run.sh`](scripts/ssm-run.sh) | Remote script execution and completion verification |
| [`bootstrap-host.sh`](scripts/bootstrap-host.sh) | Docker, Compose and SonarQube installation |
| [`bootstrap-app.sh`](scripts/bootstrap-app.sh) | RDS initialization, application deployment and monitoring |
| [`cloudwatch-dashboard.sh`](scripts/cloudwatch-dashboard.sh) | Automated CloudWatch dashboard creation |

## Automated deployment (recommended)

### 1. Configure GitHub Actions secrets

In the repository, open Settings → Secrets and variables → Actions → Repository secrets.

| Secret | Purpose |
| --- | --- |
| AWS_ACCESS_KEY_ID | Current sandbox access key |
| AWS_SECRET_ACCESS_KEY | Current sandbox secret key |
| AWS_SESSION_TOKEN | Only if issued by the sandbox |
| DB_PASSWORD | RDS administrator password |
| APP_DB_PASSWORD | Dedicated MySQL application user password |
| GRAFANA_ADMIN_PASSWORD | Grafana administrator password |
| SONAR_ADMIN_PASSWORD | SonarQube administrator password |

Use unique, randomly generated passwords for all four password secrets. The RDS, application and Grafana passwords must contain 16–41 characters from letters, digits and the symbols `! # % + = _ . , : -` (no spaces). The SonarQube password must have at least 16 characters and satisfy SonarQube's password requirements. Update expired AWS credentials each time the sandbox changes.

No ADMIN_CIDR repository variable or manually generated SONAR_TOKEN is required. AWS_REGION is optional (defaults to us-east-1). Do not commit secrets or .env files.

### 2. Run a fresh setup

Open Actions → [FoodRush - Full Environment Setup](https://github.com/VENKATASUBBARAO13/AWS-Food-Ordering-DevOps-Project/actions/workflows/full-environment-setup.yml) → Run workflow. Select main, enter `FRESH` in confirm, and leave image_tag empty.

The workflow:

1. Validates credentials and password requirements; rejects existing FoodRush EC2 instances.
2. Applies Terraform using private S3 remote state to provision EC2, RDS and supporting IAM/networking.
3. Creates both private ECR repositories and prepares the EC2 hosts via SSM.
4. Runs tests, configures SonarQube, creates a temporary analysis token, checks the Quality Gate, and publishes commit-SHA-tagged images.
5. Initializes RDS using verified TLS, loads schema and seed data, and creates a restricted application database user.
6. Deploys both application containers and three monitoring containers using Docker Compose.
7. Provisions the Grafana dashboard and checks Prometheus/Node Exporter health.
8. Removes temporary encrypted bootstrap parameters and creates the CloudWatch dashboard.

No manual package installation, MySQL initialization or SonarQube token generation is required in this workflow.

### 3. Recover an incomplete initial deployment

If infrastructure, host preparation and CI have succeeded but initial deployment fails **before application containers are created**, run the same workflow with confirm = `RESUME` and image_tag = the full 40-character commit SHA published successfully to both ECR repositories.

RESUME validates the existing images and database, skips Terraform, host preparation and CI, and retries initial deployment. It uses the same sandbox and existing AWS resources. Do not run FRESH again over an existing deployment or use RESUME for normal application updates. If application containers already exist, the bootstrap guard prevents reinitialization; investigate the remaining failure without deleting data.

For regular code updates, use the CI workflow to publish new images, then CD with the new image SHA.

### 4. Access and verify services

The deployment summary provides the application public IP. In the foodrush-app security group, manually allow TCP port 80 and, if needed, port 3000 from My IP. Use the EC2 public IP for the application and port 3000 for Grafana (admin login). Use SSM port forwarding for SonarQube on port 9000. Keep ports 3306, 5000, 9090 and 9100 closed to public internet access.

Connect to foodrush-app using Session Manager and run:

```bash
sudo docker ps
curl -fsS http://localhost/api/health; echo
curl -fsS http://localhost:3000/api/health; echo
curl -fsS http://localhost:9090/-/ready; echo
```

Expect five running application/monitoring containers, a healthy backend with database connected, Grafana database status ok and Prometheus ready. Check FoodRush-Infrastructure-Monitoring in the CloudWatch console.

### 5. Verified automation and recovery

- [Fresh infrastructure and CI run](https://github.com/VENKATASUBBARAO13/AWS-Food-Ordering-DevOps-Project/actions/runs/47518596695): infrastructure, host preparation, tests, Quality Gate and ECR publication passed; initial database deployment failed.
- [Successful RESUME run](https://github.com/VENKATASUBBARAO13/AWS-Food-Ordering-DevOps-Project/actions/runs/47522395729): verified RDS connectivity and TLS, schema and seed data initialization, application health, Grafana provisioning, Node Exporter scrape and SSM completion marker. The CloudWatch creation step passed and the user verified the running services.
- The recovery reused existing infrastructure and ECR images without reinstalling the hosts or rebuilding the images.
- An earlier SSM execution produced a misleading success when the remote script ended prematurely. The helper now executes a temporary script with isolated stdin and requires a completion marker before reporting success.
- A clean uninterrupted FRESH execution with all final fixes is still to be validated.

## Manual deployment walkthrough (reference only)

### 1. Prepare AWS and GitHub

Start a supported Pluralsight AWS sandbox in us-east-1. In GitHub Settings > Secrets and variables > Actions configure the following secrets:

| Secret | Purpose |
| --- | --- |
| AWS_ACCESS_KEY_ID | Sandbox AWS credentials |
| AWS_SECRET_ACCESS_KEY | Sandbox AWS credentials |
| AWS_SESSION_TOKEN | Required if the issued credentials include a session token |
| DB_PASSWORD | RDS administrator password (16–41 characters; see Terraform validation) |
| SONAR_TOKEN | SonarQube project analysis token, created after SonarQube setup |

Optional repository variables for the standalone Terraform workflow: AWS_REGION (defaults to us-east-1), EC2_KEY_NAME (only if SSH is needed). Browser ingress can be configured manually in the console; no IP variable is required. Do not commit credentials or .env files. Sandbox credentials expire.

### 2. Provision infrastructure

Run **Terraform infrastructure** with operation **plan**, review the result, then run **apply**. The workflow creates a private encrypted, versioned S3 state bucket and uses state locking. It provisions:

- foodrush-app and foodrush-sonar (t3.medium by default).
- foodrush-mysql (db.t3.micro by default, encrypted gp3 storage, non-public).
- EC2 instance profiles, SSM access, ECR pull permissions and security groups.
- RDS ingress on 3306 from the application security group only.

EC2 uses a subnet in an availability zone supported by the lab configuration. Connect using Session Manager. No SSH key is needed for the demonstrated workflow.

### 3. Prepare EC2 and SonarQube

On both EC2 hosts, install and start Docker; on the application host also install the Docker Compose v2 plugin and Git if missing. On Amazon Linux 2023:

```bash
sudo dnf install -y docker git
sudo systemctl enable --now docker
sudo docker --version
sudo docker compose version
```

If Compose is missing, install the official Linux x86_64 Compose plugin under /usr/local/lib/docker/cli-plugins. On the SonarQube host configure kernel limits and persistent volumes, then launch the Community image:

```bash
printf 'vm.max_map_count=524288\nfs.file-max=131072\n' | sudo tee /etc/sysctl.d/99-sonarqube.conf
sudo sysctl -p /etc/sysctl.d/99-sonarqube.conf
sudo docker volume create sonarqube_data
sudo docker volume create sonarqube_extensions
sudo docker volume create sonarqube_logs
sudo docker run -d --name sonarqube --restart unless-stopped \
  -p 127.0.0.1:9000:9000 \
  --ulimit nofile=131072:131072 --ulimit nproc=8192:8192 \
  -v sonarqube_data:/opt/sonarqube/data \
  -v sonarqube_extensions:/opt/sonarqube/extensions \
  -v sonarqube_logs:/opt/sonarqube/logs sonarqube:community
curl http://127.0.0.1:9000/api/system/status
```

Use a secure tunnel for dashboard access where possible. In the temporary lab, browser access was enabled by publishing port 9000 and restricting the security group to My IP. Change the initial admin password, create project FoodRush with key foodrush, and generate a project analysis token. Save it in GitHub as SONAR_TOKEN. The scanner uses a private SSM port-forwarding session, not the public dashboard address.

### 4. Create ECR repositories and run CI

Create two private ECR repositories in us-east-1: foodrush-frontend and foodrush-backend. Run **FoodRush CI - Build and push to ECR** on main.

The workflow runs frontend/backend unit tests, React coverage tests, SonarQube analysis and waits for the Quality Gate. Only after success does it build both Docker images and push them to ECR with the same full Git commit SHA tag.

### 5. Initialize Amazon RDS

On the application EC2 clone this repository. Set DB_HOST to the actual RDS endpoint and use a temporary MySQL client container:

```bash
git clone https://github.com/VENKATASUBBARAO13/AWS-Food-Ordering-DevOps-Project.git
cd AWS-Food-Ordering-DevOps-Project
read -rp "RDS endpoint: " DB_HOST
sudo docker run --rm -it -e MYSQL_HISTFILE=/dev/null \
  -v "$(pwd)/database:/sql:ro" mysql:8.4 mysql \
  -h "$DB_HOST" -P 3306 -u foodrushadmin --ssl-mode=REQUIRED -p foodrush
```

In MySQL, run SOURCE /sql/01-schema.sql; and SOURCE /sql/02-seed.sql;. Verify four tables, five restaurants and ten menu items. Create a dedicated application user with a unique password and grant SELECT and INSERT on foodrush.*. Do not use the administrator account in the application.

### 6. Deploy with Docker Compose

Create the root .env with permissions 600, using the actual ECR registry, successful CI commit SHA, RDS endpoint, dedicated database username and password. These values are placeholders, not literal credentials:

```dotenv
ECR_REGISTRY=ACCOUNT_ID.dkr.ecr.us-east-1.amazonaws.com
IMAGE_TAG=SUCCESSFUL_CI_COMMIT_SHA
DB_HOST=RDS_ENDPOINT
DB_USER=foodrush_app
DB_PASSWORD='REPLACE_WITH_UNIQUE_PASSWORD'
```

Authenticate to ECR using the EC2 instance role, pull images and start the application:

```bash
aws ecr get-login-password --region us-east-1 | sudo docker login --username AWS --password-stdin ACCOUNT_ID.dkr.ecr.us-east-1.amazonaws.com
sudo docker compose -f compose.prod.yml pull
sudo docker compose -f compose.prod.yml up -d
sudo docker compose -f compose.prod.yml ps
curl -fsS http://127.0.0.1/api/health
```

Expected health response: `{"status":"ok","database":"connected"}`. Allow HTTP port 80 from your own public IP for the lab demo. The backend port 5000 remains internal. RDS connections use a trusted Amazon RDS CA bundle and TLS verification.

### 7. Verify CD

Run **FoodRush CD - Deploy to EC2** and supply the full SHA of a successful CI image publish. The workflow locates the existing application Compose deployment using container labels, sends a command via SSM, pulls both images, updates the image tag and checks application/database health. It attempts to restore the previous image tag on failure.

CI and CD are separately manually triggered workflows. CD assumes the existing checkout, Compose configuration and private .env file on EC2. It does not synchronize new Compose files. A rollback path is implemented but was not exercised in the successful demo.

### 8. Configure monitoring

On the application EC2:

```bash
umask 022
git pull origin main
cd monitoring
chmod 644 prometheus.yml datasource.yml
read -rsp "Grafana admin password: " GRAFANA_ADMIN_PASSWORD
echo
(umask 077; printf "GRAFANA_ADMIN_PASSWORD='%s'\n" "$GRAFANA_ADMIN_PASSWORD" > .env)
chmod 600 .env
unset GRAFANA_ADMIN_PASSWORD
sudo docker compose up -d
sudo docker compose ps
curl -fsS http://127.0.0.1:9090/-/ready
curl -fsS http://127.0.0.1:3000/api/health
```

Use a strong Grafana password without single quotes for this example. Import [Node Exporter Full (1860)](https://grafana.com/grafana/dashboards/1860-node-exporter-full/) and select the provisioned Prometheus data source. Prometheus and Node Exporter bind to localhost. For temporary browser testing, allow Grafana port 3000 only from My IP.

In CloudWatch, create FoodRush-Infrastructure-Monitoring and add standard EC2 CPU, network, status checks and CPU credits, plus RDS CPU, connections, memory and storage widgets. No CloudWatch agent is required for these native metrics.

## Validation and troubleshooting

| Observation | Resolution |
| --- | --- |
| EC2 instance type unsupported in selected AZ | Select a supported EC2 subnet without changing the existing RDS subnet group |
| Scanner cache/working-directory permission errors and EC2 resource pressure | Move scanner execution to GitHub-hosted runner and use writable temporary directories |
| Quality Gate failure: new issues and 0% coverage | Fix Promise and cart accessibility issues; add React tests and import LCOV |
| MySQL PUBLIC_KEY_RETRIEVAL_NOT_ALLOWED | Enable verified TLS using Amazon RDS CA bundle |
| Backend certificate EACCES | Correct certificate and directory modes; validate certificate as non-root at image build |
| Prometheus config permission denied | Set non-secret YAML files to 644; keep secret .env at 600 |
| Dashboard inaccessible externally | Restrict the required browser port to My IP; localhost metrics need no inbound rule |

Verified historical results:

- [Successful CI run](https://github.com/VENKATASUBBARAO13/AWS-Food-Ordering-DevOps-Project/actions/runs/47313131635): 11 React tests passed, 96.55% frontend line coverage (Vitest), Quality Gate passed, both images pushed.
- [TLS-fix CI run](https://github.com/VENKATASUBBARAO13/AWS-Food-Ordering-DevOps-Project/actions/runs/47320084466): tests, Quality Gate, certificate build validation and ECR publish passed.
- [Successful CD run](https://github.com/VENKATASUBBARAO13/AWS-Food-Ordering-DevOps-Project/actions/runs/47322698166): deployment and database-aware health verification passed for the already deployed image tag.
- Application website and ordering functionality tested in the sandbox; Grafana displayed EC2 metrics. CloudWatch CPU chart was verified and remaining widgets were configured during the lab.

## Screenshots

Add sanitized screenshots of Terraform apply, ECR images, SonarQube Quality Gate, successful CI/CD runs, FoodRush website and checkout, Grafana dashboard and CloudWatch dashboard. Do not include passwords, access tokens, session IDs or other sensitive values.

## Lab limitations and cleanup

- Single application instance and Single-AZ RDS; no high availability claim.
- SonarQube embedded database is for evaluation. Browser access used HTTP; prefer HTTPS or secure tunnels outside the sandbox.
- Monitoring covers infrastructure metrics, not per-request application telemetry; alarms were not demonstrated.
- Some menu images and special-character encoding need polish.
- Use unique credentials and rotate any exposed lab credentials. Keep state and .env files private.
- Images and monitoring tools use some floating tags; pin tested versions for reproducible production deployments.
- Sandbox resources expire. Before ending a session, preserve sanitized evidence. If manually cleaning up, review Terraform destroy carefully: it removes the lab RDS database without a final snapshot. ECR repositories, state bucket and CloudWatch dashboard are managed separately.

## Reference and credits

Learning reference: [CloudTechDevOps/swiggy-nodejs-devops-project](https://github.com/CloudTechDevOps/swiggy-nodejs-devops-project). Original reference code and assets belong to their respective owners; reuse is subject to permission. FoodRush is an independent educational demo.
