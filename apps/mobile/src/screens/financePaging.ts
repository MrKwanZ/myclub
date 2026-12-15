export const FINANCE_PAGE_SIZE = 7;

/** How many rows to reveal on the first load. */
export function initialTransactionCount(total: number, pageSize = FINANCE_PAGE_SIZE) {
  return Math.min(pageSize, Math.max(0, total));
}

/** Append the next page, stopping at the end of the filtered list. */
export function loadMoreTransactions(loaded: number, total: number, pageSize = FINANCE_PAGE_SIZE) {
  if (loaded >= total) return loaded;
  return Math.min(total, loaded + pageSize);
}

/** True when the scroll position is within `threshold` of the bottom. */
export function shouldLoadMoreTransactions(
  offsetY: number,
  viewportHeight: number,
  contentHeight: number,
  threshold = 48,
) {
  if (viewportHeight <= 0 || contentHeight <= 0) return false;
  return contentHeight - viewportHeight - offsetY <= threshold;
}
