"use client";

import { useCompactLayout } from "@/lib/useCompactLayout";
import { Plus, type LucideIcon } from "lucide-react";
import { Button, Tooltip } from "@heroui/react";

/** Desktop keeps the labeled button. Compact screens use a fixed icon button with a tooltip. */
export function CreateAction({
  label,
  tooltip,
  icon,
  onPress,
  isDisabled,
}: {
  label: string;
  tooltip: string;
  icon: LucideIcon;
  onPress?: () => void;
  isDisabled?: boolean;
}) {
  const compact = useCompactLayout();
  const ActionIcon = icon;

  if (compact) {
    return (
      <Tooltip delay={0}>
        <Button
          aria-label={tooltip}
          className="create-fab operational-action"
          isDisabled={isDisabled}
          isIconOnly
          variant="primary"
          onPress={onPress}
        >
          <ActionIcon size={20} />
        </Button>
        <Tooltip.Content>{tooltip}</Tooltip.Content>
      </Tooltip>
    );
  }

  return (
    <Button className="operational-action" isDisabled={isDisabled} variant="primary" onPress={onPress}>
      <Plus size={16} />
      {label}
    </Button>
  );
}
