"use client";

import { TABLE_PAGE_SIZE, tablePageSlice } from "@myclub/shared";
import { useEffect, useState } from "react";

/** Client-side table paging: 10 rows per page, reset when the filtered list changes. */
export function useTablePage<T>(items: T[], pageSize = TABLE_PAGE_SIZE) {
  const [page, setPage] = useState(1);

  useEffect(() => {
    setPage(1);
  }, [items]);

  const slice = tablePageSlice(items, page, pageSize);
  return { ...slice, setPage };
}
