"use client";

import { tablePageNumbers, tablePageSummary } from "@myclub/shared";
import { Pagination, Table } from "@heroui/react";

export function TablePagination({
  page,
  totalPages,
  start,
  end,
  total,
  noun,
  onPageChange,
}: {
  page: number;
  totalPages: number;
  start: number;
  end: number;
  total: number;
  noun: string;
  onPageChange: (page: number) => void;
}) {
  return (
    <Table.Footer>
      <Pagination size="sm" className="table-pagination">
        <Pagination.Summary>{tablePageSummary(start, end, total, noun)}</Pagination.Summary>
        <Pagination.Content>
          <Pagination.Item>
            <Pagination.Previous
              isDisabled={page <= 1}
              onPress={() => onPageChange(Math.max(1, page - 1))}
            >
              <Pagination.PreviousIcon />
              Prev
            </Pagination.Previous>
          </Pagination.Item>
          {tablePageNumbers(page, totalPages).map((entry, index) =>
            entry === "ellipsis" ? (
              <Pagination.Item key={`ellipsis-${index}`}>
                <Pagination.Ellipsis />
              </Pagination.Item>
            ) : (
              <Pagination.Item key={entry}>
                <Pagination.Link isActive={entry === page} onPress={() => onPageChange(entry)}>
                  {entry}
                </Pagination.Link>
              </Pagination.Item>
            ),
          )}
          <Pagination.Item>
            <Pagination.Next
              isDisabled={page >= totalPages}
              onPress={() => onPageChange(Math.min(totalPages, page + 1))}
            >
              Next
              <Pagination.NextIcon />
            </Pagination.Next>
          </Pagination.Item>
        </Pagination.Content>
      </Pagination>
    </Table.Footer>
  );
}
