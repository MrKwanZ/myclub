#!/usr/bin/env bash
# Runs prisma migrate deploy as a one-off Fargate task (DATABASE_URL from task secrets).
set -euo pipefail

: "${ECS_CLUSTER:?ECS_CLUSTER is required}"
: "${ECS_MIGRATE_TASK_DEFINITION:?ECS_MIGRATE_TASK_DEFINITION is required}"
: "${ECS_MIGRATE_SUBNETS:?ECS_MIGRATE_SUBNETS is required (comma-separated)}"
: "${ECS_MIGRATE_SECURITY_GROUPS:?ECS_MIGRATE_SECURITY_GROUPS is required (comma-separated)}"

CONTAINER_NAME="${ECS_MIGRATE_CONTAINER_NAME:-api}"
ASSIGN_PUBLIC_IP="${ECS_MIGRATE_ASSIGN_PUBLIC_IP:-ENABLED}"

SUBNET_CSV="${ECS_MIGRATE_SUBNETS// /}"
SG_CSV="${ECS_MIGRATE_SECURITY_GROUPS// /}"

TASK_ARN="$(aws ecs run-task \
  --cluster "${ECS_CLUSTER}" \
  --task-definition "${ECS_MIGRATE_TASK_DEFINITION}" \
  --launch-type FARGATE \
  --network-configuration "awsvpcConfiguration={subnets=[${SUBNET_CSV}],securityGroups=[${SG_CSV}],assignPublicIp=${ASSIGN_PUBLIC_IP}}" \
  --overrides "{\"containerOverrides\":[{\"name\":\"${CONTAINER_NAME}\",\"command\":[\"npx\",\"prisma\",\"migrate\",\"deploy\"]}]}" \
  --query 'tasks[0].taskArn' \
  --output text)"

if [[ -z "${TASK_ARN}" || "${TASK_ARN}" == "None" ]]; then
  echo "ECS run-task did not return a task ARN."
  exit 1
fi

echo "Migrate task: ${TASK_ARN}"
aws ecs wait tasks-stopped --cluster "${ECS_CLUSTER}" --tasks "${TASK_ARN}"

EXIT_CODE="$(aws ecs describe-tasks \
  --cluster "${ECS_CLUSTER}" \
  --tasks "${TASK_ARN}" \
  --query "tasks[0].containers[?name=='${CONTAINER_NAME}'] | [0].exitCode" \
  --output text)"

STOP_REASON="$(aws ecs describe-tasks \
  --cluster "${ECS_CLUSTER}" \
  --tasks "${TASK_ARN}" \
  --query 'tasks[0].stoppedReason' \
  --output text)"

echo "Stopped reason: ${STOP_REASON}"
echo "Container exit code: ${EXIT_CODE}"

if [[ "${EXIT_CODE}" != "0" ]]; then
  echo "Migrate task failed."
  exit 1
fi

echo "Migrate task succeeded."