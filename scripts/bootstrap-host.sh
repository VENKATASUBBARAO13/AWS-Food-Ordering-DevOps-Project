#!/usr/bin/env bash
set -euo pipefail
mode="$1"
dnf install -y docker git
systemctl enable --now docker
if [[ "$mode" == app ]]; then
  if ! docker compose version >/dev/null 2>&1; then
    install -d -m 755 /usr/local/lib/docker/cli-plugins
    curl -fsSL --retry 3 https://github.com/docker/compose/releases/download/v2.39.4/docker-compose-linux-x86_64 -o /usr/local/lib/docker/cli-plugins/docker-compose
    chmod 755 /usr/local/lib/docker/cli-plugins/docker-compose
  fi
  docker compose version
elif [[ "$mode" == sonar ]]; then
  printf 'vm.max_map_count=524288\nfs.file-max=131072\n' > /etc/sysctl.d/99-sonarqube.conf
  sysctl -p /etc/sysctl.d/99-sonarqube.conf
  if ! docker container inspect sonarqube >/dev/null 2>&1; then
    docker run -d --name sonarqube --restart unless-stopped -p 127.0.0.1:9000:9000 --ulimit nofile=131072:131072 --ulimit nproc=8192:8192 -v sonarqube_data:/opt/sonarqube/data -v sonarqube_extensions:/opt/sonarqube/extensions -v sonarqube_logs:/opt/sonarqube/logs sonarqube:community
  else
    docker start sonarqube >/dev/null
  fi
  for attempt in {1..90}; do
    if curl -fsS --max-time 3 http://127.0.0.1:9000/api/system/status 2>/dev/null | grep -Eq '"status"[[:space:]]*:[[:space:]]*"UP"'; then
      echo "SonarQube is ready"
      exit 0
    fi
    sleep 5
  done
  echo "SonarQube startup timed out"
  exit 1
else
  exit 1
fi
