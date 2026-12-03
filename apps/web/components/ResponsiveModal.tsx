"use client";

import { Modal } from "@heroui/react";
import type { ComponentProps } from "react";

type ContainerProps = ComponentProps<typeof Modal.Container>;

/** Dialog stays the size of its form on every screen. */
export function ResponsiveModalContainer({ size, ...props }: ContainerProps) {
  return <Modal.Container size={size === "cover" || size === "full" ? "md" : size} {...props} />;
}
