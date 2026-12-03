"use client";

import { useCompactLayout } from "@/lib/useCompactLayout";
import { Modal } from "@heroui/react";
import type { ComponentProps } from "react";

type ContainerProps = ComponentProps<typeof Modal.Container>;

/** On tablet and mobile the dialog fills the screen and scrolls inside itself. */
export function ResponsiveModalContainer({ scroll, size, ...props }: ContainerProps) {
  const compact = useCompactLayout();
  return <Modal.Container scroll={compact ? "inside" : scroll} size={compact ? "full" : size} {...props} />;
}
