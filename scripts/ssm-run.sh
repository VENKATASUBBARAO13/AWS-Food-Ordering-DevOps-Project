#!/usr/bin/env bash
# Runs on the GitHub runner. Send only non-secret scripts and arguments via SSM.
set -euo pipefail
target="$1"
script="$2"
shift 2
[[ "$target" =~ ^i-[0-9a-f]+$ ]]
for arg in "$@"; do
  [[ "$arg" =~ ^[a-zA-Z0-9_./:@-]+$ ]] || { echo "Invalid remote argument"; exit 1; }
done
for attempt in {1..60}; do
  status=$(aws ssm describe-instance-information --filters "Key=InstanceIds,Values=$target" --query 'InstanceInformationList[0].PingStatus' --output text)
  [[ "$status" == Online ]] && break
  sleep 10
done
[[ "$status" == Online ]] || { echo "SSM agent is not online"; exit 1; }
params=$(mktemp)
trap 'rm -f "$params"' EXIT
jq -n --rawfile body "$script" --arg args "$*" '{commands:["bash -s -- " + $args + " <<\u0027FOODRUSH_REMOTE\u0027\n" + $body + "\nFOODRUSH_REMOTE"],executionTimeout:["1200"]}' > "$params"
id=$(aws ssm send-command --instance-ids "$target" --document-name AWS-RunShellScript --parameters "file://$params" --query Command.CommandId --output text)
echo "SSM command: $id"
for attempt in {1..250}; do
  result=$(aws ssm get-command-invocation --command-id "$id" --instance-id "$target" --output json 2>/dev/null) || { sleep 5; continue; }
  case "$(jq -r .Status <<<"$result")" in
    Success) jq -r .StandardOutputContent <<<"$result"; exit 0 ;;
    Pending|InProgress|Delayed) sleep 5 ;;
    *) jq -r '.StandardOutputContent,.StandardErrorContent' <<<"$result"; exit 1 ;;
  esac
done
echo "SSM command did not finish within polling window"
exit 1
