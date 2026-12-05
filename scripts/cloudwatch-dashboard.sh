#!/usr/bin/env bash
set -euo pipefail
app=$(aws ec2 describe-instances --filters Name=tag:Name,Values=foodrush-app Name=instance-state-name,Values=running --query 'Reservations[].Instances[].InstanceId' --output text)
sonar=$(aws ec2 describe-instances --filters Name=tag:Name,Values=foodrush-sonar Name=instance-state-name,Values=running --query 'Reservations[].Instances[].InstanceId' --output text)
[[ "$app" =~ ^i-[0-9a-f]+$ && "$sonar" =~ ^i-[0-9a-f]+$ ]]
body=$(mktemp)
trap 'rm -f "$body"' EXIT
python3 - "$app" "$sonar" "$AWS_REGION" > "$body" <<'PY'
import json,sys
app,sonar,region=sys.argv[1:]
widgets=[]
def widget(title,metrics,stat="Average"):
    i=len(widgets)
    widgets.append(dict(type="metric",x=(i%2)*12,y=(i//2)*6,width=12,height=6,properties=dict(title=title,region=region,view="timeSeries",stacked=False,period=300,stat=stat,metrics=metrics)))
def ec2(metric):
    return [["AWS/EC2",metric,"InstanceId",id,{"label":name}] for id,name in [(app,"foodrush-app"),(sonar,"foodrush-sonar")]]
def rds(metric):
    return [["AWS/RDS",metric,"DBInstanceIdentifier","foodrush-mysql"]]
widget("EC2 CPU utilization",ec2("CPUUtilization"))
widget("EC2 network traffic",ec2("NetworkIn")+ec2("NetworkOut"),"Sum")
widget("EC2 status checks",ec2("StatusCheckFailed"),"Maximum")
widget("EC2 CPU credits",ec2("CPUCreditBalance"))
widget("RDS CPU utilization",rds("CPUUtilization"))
widget("RDS database connections",rds("DatabaseConnections"))
widget("RDS freeable memory",rds("FreeableMemory"))
widget("RDS free storage",rds("FreeStorageSpace"))
print(json.dumps(dict(widgets=widgets)))
PY
aws cloudwatch put-dashboard --dashboard-name FoodRush-Infrastructure-Monitoring --dashboard-body "file://$body"
