"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

/** Tablet (425–768px) and mobile (below 425px) share this layout. */
export const COMPACT_LAYOUT_QUERY = "(max-width: 768px)";

const CompactLayoutContext = createContext(false);

export function useCompactLayout() {
  return useContext(CompactLayoutContext);
}

/** Resolves the compact layout before the shell renders, so pages do not flash the desktop chrome. */
export function useCompactLayoutValue() {
  const [compact, setCompact] = useState<boolean | null>(null);

  useEffect(() => {
    const media = window.matchMedia(COMPACT_LAYOUT_QUERY);
    const update = () => setCompact(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  return compact;
}

export function CompactLayoutProvider({
  compact,
  children,
}: {
  compact: boolean;
  children: ReactNode;
}) {
  return <CompactLayoutContext.Provider value={compact}>{children}</CompactLayoutContext.Provider>;
}
