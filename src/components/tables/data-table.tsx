"use client";

import { useMemo, useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, Search } from "lucide-react";
import { EmptyState } from "@/components/layout/empty-state";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";

export interface DataTableColumn<TData> {
  id: string;
  header: string;
  cell: (row: TData) => ReactNode;
  sortValue?: (row: TData) => string | number | null | undefined;
  align?: "left" | "right";
  className?: string;
}

interface DataTableProps<TData> {
  data: TData[];
  columns: DataTableColumn<TData>[];
  getRowKey: (row: TData) => string;
  isLoading?: boolean;
  pageSize?: number;
  searchPlaceholder?: string;
  searchableText?: (row: TData) => string;
  searchValue?: string;
  onSearchChange?: (value: string) => void;
  filterSlot?: ReactNode;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: ReactNode;
}

type SortDirection = "asc" | "desc";

export function DataTable<TData>({
  data,
  columns,
  getRowKey,
  isLoading = false,
  pageSize = 15,
  searchPlaceholder = "Search...",
  searchableText,
  searchValue,
  onSearchChange,
  filterSlot,
  emptyTitle = "No records found",
  emptyDescription = "Try adjusting your search or filter criteria.",
  emptyAction,
}: DataTableProps<TData>) {
  const [internalSearch, setInternalSearch] = useState("");
  const [sortColumnId, setSortColumnId] = useState<string | null>(null);
  const [sortDirection, setSortDirection] = useState<SortDirection>("asc");
  const [page, setPage] = useState(1);

  const activeSearch = searchValue !== undefined ? searchValue : internalSearch;

  const handleSearch = (value: string) => {
    setPage(1);
    if (onSearchChange) {
      onSearchChange(value);
    } else {
      setInternalSearch(value);
    }
  };

  const filteredData = useMemo(() => {
    const query = activeSearch.trim().toLowerCase();
    if (!query || !searchableText) {
      return data;
    }
    return data.filter((row) => searchableText(row).toLowerCase().includes(query));
  }, [data, activeSearch, searchableText]);

  const sortedData = useMemo(() => {
    if (!sortColumnId) {
      return filteredData;
    }
    const column = columns.find((col) => col.id === sortColumnId);
    if (!column?.sortValue) {
      return filteredData;
    }
    const getValue = column.sortValue;
    return [...filteredData].sort((a, b) => {
      const aVal = getValue(a);
      const bVal = getValue(b);
      if (aVal == null && bVal == null) return 0;
      if (aVal == null) return 1;
      if (bVal == null) return -1;

      if (typeof aVal === "number" && typeof bVal === "number") {
        return sortDirection === "asc" ? aVal - bVal : bVal - aVal;
      }

      const comparison = String(aVal).localeCompare(String(bVal), undefined, {
        numeric: true,
        sensitivity: "base",
      });
      return sortDirection === "asc" ? comparison : -comparison;
    });
  }, [filteredData, columns, sortColumnId, sortDirection]);

  const totalItems = sortedData.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const currentPage = Math.min(page, totalPages);
  const startIndex = (currentPage - 1) * pageSize;
  const paginatedData = sortedData.slice(startIndex, startIndex + pageSize);

  const toggleSort = (columnId: string) => {
    setPage(1);
    if (sortColumnId === columnId) {
      setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortColumnId(columnId);
      setSortDirection("asc");
    }
  };

  return (
    <div className="space-y-4">
      {(searchableText || onSearchChange || filterSlot) && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          {(searchableText || onSearchChange) && (
            <div className="relative w-full sm:max-w-xs">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                type="search"
                value={activeSearch}
                onChange={(e) => handleSearch(e.target.value)}
                placeholder={searchPlaceholder}
                aria-label={searchPlaceholder}
                className="pl-9"
              />
            </div>
          )}
          {filterSlot && (
            <div className="flex flex-wrap items-center gap-2">{filterSlot}</div>
          )}
        </div>
      )}

      {isLoading ? (
        <div className="rounded-xl border bg-card p-4 space-y-3">
          <Skeleton className="h-9 w-full" />
          {Array.from({ length: 6 }).map((_, idx) => (
            <Skeleton key={idx} className="h-11 w-full" />
          ))}
        </div>
      ) : totalItems === 0 ? (
        <EmptyState
          title={emptyTitle}
          description={emptyDescription}
          action={emptyAction}
        />
      ) : (
        <div className="rounded-xl border bg-card shadow-xs">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader className="sticky top-0 z-10 bg-muted/60 backdrop-blur-xs">
                <TableRow className="hover:bg-transparent">
                  {columns.map((col) => {
                    const isSorted = sortColumnId === col.id;
                    const isRight = col.align === "right";
                    return (
                      <TableHead
                        key={col.id}
                        className={cn(
                          "whitespace-nowrap text-xs font-semibold uppercase tracking-wide text-muted-foreground",
                          isRight && "text-right",
                          col.className
                        )}
                      >
                        {col.sortValue ? (
                          <button
                            type="button"
                            onClick={() => toggleSort(col.id)}
                            className={cn(
                              "inline-flex items-center gap-1.5 hover:text-foreground focus-visible:outline-none focus-visible:underline",
                              isRight && "flex-row-reverse"
                            )}
                          >
                            <span>{col.header}</span>
                            {isSorted ? (
                              sortDirection === "asc" ? (
                                <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                              ) : (
                                <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                              )
                            ) : (
                              <ArrowUpDown
                                className="h-3.5 w-3.5 opacity-50"
                                aria-hidden="true"
                              />
                            )}
                          </button>
                        ) : (
                          col.header
                        )}
                      </TableHead>
                    );
                  })}
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginatedData.map((row) => (
                  <TableRow key={getRowKey(row)} className="hover:bg-muted/40">
                    {columns.map((col) => (
                      <TableCell
                        key={col.id}
                        className={cn(
                          col.align === "right" && "text-right tabular-nums",
                          col.className
                        )}
                      >
                        {col.cell(row)}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <div className="flex flex-col items-center justify-between gap-2 border-t px-4 py-3 text-xs text-muted-foreground sm:flex-row">
            <span>
              Showing {startIndex + 1}–{Math.min(startIndex + pageSize, totalItems)} of{" "}
              {totalItems}
            </span>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={currentPage <= 1}
              >
                <ChevronLeft className="mr-1 h-4 w-4" aria-hidden="true" />
                Previous
              </Button>
              <span className="tabular-nums">
                Page {currentPage} of {totalPages}
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={currentPage >= totalPages}
              >
                Next
                <ChevronRight className="ml-1 h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
