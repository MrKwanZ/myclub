export const TABLE_PAGE_SIZE = 10;

export type TablePage<T> = {
  page: number;
  totalPages: number;
  total: number;
  start: number;
  end: number;
  rows: T[];
};

/** Slice a list into one page of table rows and the matching start/end counts. */
export function tablePageSlice<T>(items: T[], page: number, pageSize = TABLE_PAGE_SIZE): TablePage<T> {
  const total = items.length;
  const size = Math.max(1, pageSize);
  const totalPages = Math.max(1, Math.ceil(total / size) || 1);
  const current = Math.min(Math.max(1, page), totalPages);
  const startIndex = total === 0 ? 0 : (current - 1) * size;
  const endIndex = Math.min(startIndex + size, total);
  return {
    page: current,
    totalPages,
    total,
    start: total === 0 ? 0 : startIndex + 1,
    end: endIndex,
    rows: items.slice(startIndex, endIndex),
  };
}

/** Lower-left table summary, for example "1 to 10 of 24 players". */
export function tablePageSummary(start: number, end: number, total: number, noun: string) {
  return `${start} to ${end} of ${total} ${noun}`;
}

/** Page numbers for the pager, with ellipsis when there are many pages. */
export function tablePageNumbers(page: number, totalPages: number): Array<number | "ellipsis"> {
  if (totalPages <= 7) return Array.from({ length: totalPages }, (_, index) => index + 1);
  const pages = new Set([1, totalPages, page, page - 1, page + 1]);
  const ordered = Array.from(pages)
    .filter((value) => value >= 1 && value <= totalPages)
    .sort((a, b) => a - b);
  const result: Array<number | "ellipsis"> = [];
  for (const value of ordered) {
    const previous = result[result.length - 1];
    if (typeof previous === "number" && value - previous > 1) result.push("ellipsis");
    result.push(value);
  }
  return result;
}
