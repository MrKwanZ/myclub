#!/usr/bin/env bash
# Push a new API image to ECR and roll the ECS service to a new task definition revision.
set -euo pipefail

: "${AWS_REGION:?AWS_REGION is required}"
: "${ECS_CLUSTER:?ECS_CLUSTER is required}"
: "${ECS_SERVICE:?ECS_SERVICE is required}"
: "${ECR_REPOSITORY:?ECR_REPOSITORY is required}"
: "${IMAGE_URI:?IMAGE_URI is required (registry/repo:tag)}"
: "${ECS_API_CONTAINER_NAME:?ECS_API_CONTAINER_NAME is required}"

CURRENT_TD="$(aws ecs describe-services \
  --cluster "${ECS_CLUSTER}" \
  --services "${ECS_SERVICE}" \
  --query 'services[0].taskDefinition' \
  --output text)"

aws ecs describe-task-definition \
  --task-definition "${CURRENT_TD}" \
  --query 'taskDefinition' > /tmp/task-def.json

python3 <<'PY'
import json
import os

path = "/tmp/task-def.json"
with open(path, encoding="utf-8") as f:
    td = json.load(f)

image = os.environ["IMAGE_URI"]
name = os.environ["ECS_API_CONTAINER_NAME"]
updated = False
for container in td.get("containerDefinitions", []):
    if container.get("name") == name:
        container["image"] = image
        updated = True
        break
if not updated:
    raise SystemExit(f"Container {name!r} not found in task definition.")

for key in (
    "taskDefinitionArn",
    "revision",
    "status",
    "requiresAttributes",
    "compatibilities",
    "registeredAt",
    "registeredBy",
    "deregisteredAt",
):
    td.pop(key, None)

with open("/tmp/task-def-register.json", "w", encoding="utf-8") as f:
    json.dump(td, f)
PY

NEW_TD_ARN="$(aws ecs register-task-definition \
  --cli-input-json file:///tmp/task-def-register.json \
  --query 'taskDefinition.taskDefinitionArn' \
  --output text)"

echo "Registered task definition: ${NEW_TD_ARN}"

aws ecs update-service \
  --cluster "${ECS_CLUSTER}" \
  --service "${ECS_SERVICE}" \
  --task-definition "${NEW_TD_ARN}" \
  --force-new-deployment \
  --query 'service.serviceName' \
  --output text

echo "Waiting for service stability…"
aws ecs wait services-stable --cluster "${ECS_CLUSTER}" --services "${ECS_SERVICE}"
echo "ECS service is stable."