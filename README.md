# AWS Food Ordering DevOps Project

A hands-on three-tier food ordering application (working name: FoodRush) with Docker Compose and automated CI/CD on AWS.

**Status:** In development. The architecture below is planned, not yet deployed.

## Planned stack

- React frontend served by Nginx; Node.js / Express backend
- MySQL container for local development; private Amazon RDS MySQL for AWS
- Docker, Docker Compose, networks and volumes
- Terraform limited to EC2, RDS and IAM roles/instance profiles; supporting networking configured separately
- GitHub Actions, SonarQube and Amazon ECR
- Prometheus, Grafana, cAdvisor and CloudWatch

## Implementation

- [ ] Frontend and backend application
- [ ] MySQL schema and sample data
- [ ] Local Docker Compose deployment
- [ ] AWS infrastructure and manual deployment
- [ ] SonarQube and automated CI/CD
- [ ] Monitoring, testing and documentation

## Reference

Frontend reference: [CloudTechDevOps/swiggy-nodejs-devops-project](https://github.com/CloudTechDevOps/swiggy-nodejs-devops-project). Original code and assets belong to their respective owners; reuse is subject to permission.
