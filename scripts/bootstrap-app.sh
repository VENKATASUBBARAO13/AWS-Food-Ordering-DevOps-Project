#!/usr/bin/env bash
# Executed as root by SSM on foodrush-app. Never enable shell tracing.
set -euo pipefail
umask 077
region="$1"
registry="$2"
tag="$3"
endpoint="$4"
prefix="$5"
repo="$6"
dir=/opt/aws-food-ordering-devops-project
get_secret() {
  local name="$1"
  aws ssm get-parameter --region "$region" --name "$prefix/$name" --with-decryption --query Parameter.Value --output text
}
master=$(get_secret master)
app_pass=$(get_secret database)
grafana=$(get_secret grafana)
# Restrict passwords to characters safe in SQL, MySQL option files and Compose dotenv.
for secret in "$master" "$app_pass" "$grafana"; do
  [[ "$secret" =~ ^[A-Za-z0-9_!#%+=.,:-]{16,41}$ ]] || { echo "Invalid bootstrap password format"; exit 1; }
done
# Do not overwrite an existing deployment; rerun CI/CD for upgrades.
if docker ps -aq --filter label=com.docker.compose.project=aws-food-ordering-devops-project | grep -q .; then
  echo "Existing application containers detected; use normal CD or a fresh sandbox."
  exit 1
fi
install -d -m 700 "$dir"
if [[ ! -d "$dir/.git" ]]; then
  git clone "https://github.com/$repo.git" "$dir"
fi
cd "$dir"
git fetch origin "$tag"
git checkout --detach "$tag"
tmp=$(mktemp -d)
cleanup() { rm -rf "$tmp"; docker logout "$registry" >/dev/null 2>&1 || true; }
trap cleanup EXIT
curl -fsSL --retry 3 https://truststore.pki.rds.amazonaws.com/global/global-bundle.pem -o "$tmp/rds.pem"
printf '[client]\nuser=foodrushadmin\npassword="%s"\nhost=%s\nport=3306\nssl-mode=VERIFY_IDENTITY\nssl-ca=/work/rds.pem\ndefault-character-set=utf8mb4\nconnect-timeout=10\n' "$master" "$endpoint" > "$tmp/client.cnf"
{
  cat database/01-schema.sql database/02-seed.sql
  printf "CREATE USER IF NOT EXISTS 'foodrush_app'@'%%' IDENTIFIED BY '%s';\n" "$app_pass"
  printf "ALTER USER 'foodrush_app'@'%%' IDENTIFIED BY '%s';\n" "$app_pass"
  printf "GRANT SELECT, INSERT ON foodrush.* TO 'foodrush_app'@'%%';\n"
} > "$tmp/init.sql"
# Keep raw MySQL output private; report only numeric error codes, never SQL text.
mysql_error() {
  local codes
  codes=$(grep -oE 'ERROR [0-9]{3,5}( \([A-Z0-9]{5}\))?' "$tmp/mysql.log" | sort -u | tr '\n' ' ' || true)
  echo "MySQL $1 failed. Error codes: ${codes:-none (check Docker/client configuration)}"
}
docker pull mysql:8.4
mysql_client() {
  docker run --rm -i --network host --user 0:0 -v "$tmp:/work:ro" mysql:8.4 mysql --defaults-file=/work/client.cnf "$@"
}
connected=false
for attempt in {1..6}; do
  if mysql_client foodrush -e 'SELECT 1' > "$tmp/mysql.log" 2>&1; then
    connected=true
    break
  fi
  mysql_error connection
  sleep 5
done
[[ "$connected" == true ]] || exit 1
echo "Verified RDS connectivity, administrator authentication and TLS"
if ! mysql_client foodrush < "$tmp/init.sql" > "$tmp/mysql.log" 2>&1; then
  mysql_error initialization
  exit 1
fi
echo "Database schema, seed data and application user initialized"
printf 'ECR_REGISTRY=%s\nIMAGE_TAG=%s\nDB_HOST=%s\nDB_USER=foodrush_app\nDB_PASSWORD=\x27%s\x27\n' "$registry" "$tag" "$endpoint" "$app_pass" > .env
chmod 600 .env
aws ecr get-login-password --region "$region" | docker login --username AWS --password-stdin "$registry"
docker compose -p aws-food-ordering-devops-project -f compose.prod.yml pull
docker compose -p aws-food-ordering-devops-project -f compose.prod.yml up -d --wait --wait-timeout 180
curl -fsS http://127.0.0.1/api/health | grep -q '"database":"connected"'
echo "Application and RDS health verified"
cd monitoring
chmod 644 prometheus.yml datasource.yml
printf "GRAFANA_ADMIN_PASSWORD='%s'\n" "$grafana" > .env
chmod 600 .env
docker compose up -d
for attempt in {1..60}; do
  if curl -fsS --max-time 3 http://127.0.0.1:9090/-/ready >/dev/null 2>&1 && curl -fsS --max-time 3 http://127.0.0.1:3000/api/health >/dev/null 2>&1; then break; fi
  sleep 3
done
curl -fsS http://127.0.0.1:9090/-/ready >/dev/null
curl -fsS http://127.0.0.1:3000/api/health >/dev/null
# Import a small self-contained dashboard; no dependency on a third-party dashboard revision.
python3 - <<'PY' > "$tmp/dashboard.json"
import json
panels=[]
metrics=[
("CPU usage (%)",'100 - 100 * avg(rate(node_cpu_seconds_total{mode="idle"}[5m]))',"percent"),
("Memory usage (%)",'100 * (1 - node_memory_MemAvailable_bytes / node_memory_MemTotal_bytes)',"percent"),
("Root filesystem usage (%)",'100 * (1 - node_filesystem_avail_bytes{mountpoint="/"} / node_filesystem_size_bytes{mountpoint="/"})',"percent"),
("Exporter availability",'up{job="node-exporter"}',"none")]
for i,(title,expr,unit) in enumerate(metrics):
    panels.append(dict(id=i+1,title=title,type="timeseries",gridPos=dict(x=(i%2)*12,y=(i//2)*8,w=12,h=8),datasource=dict(type="prometheus",uid="foodrush-prometheus"),targets=[dict(refId="A",expr=expr)],fieldConfig=dict(defaults=dict(unit=unit),overrides=[])))
print(json.dumps(dict(dashboard=dict(uid="foodrush-infrastructure",title="FoodRush Infrastructure",schemaVersion=39,refresh="10s",time=dict(from_="now-15m",to="now"),panels=panels),overwrite=True)).replace('"from_"','"from"'))
PY
curl -fsS -u "admin:$grafana" -H 'Content-Type: application/json' --data-binary @"$tmp/dashboard.json" http://127.0.0.1:3000/api/dashboards/db >/dev/null
echo "Grafana dashboard provisioned"
for attempt in {1..20}; do
  if curl -fsSG --data-urlencode 'query=up{job="node-exporter"}' http://127.0.0.1:9090/api/v1/query | python3 -c 'import json,sys; r=json.load(sys.stdin)["data"]["result"]; sys.exit(not(r and all(x["value"][1]=="1" for x in r)))'; then
    echo "Node Exporter scrape verified"
    exit 0
  fi
  sleep 5
done
exit 1
