"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface PaginationBarProps {
  currentPage: number;
  totalPages: number;
  totalItems: number;
  startIndex: number;
  pageSize: number;
  onPageChange: (nextPage: number) => void;
  onPageSizeChange?: (nextPageSize: number) => void;
  pageSizeOptions?: number[];
}

const DEFAULT_PAGE_SIZE_OPTIONS = [10, 20, 50, 100, 200];

export function PaginationBar({
  currentPage,
  totalPages,
  totalItems,
  startIndex,
  pageSize,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = DEFAULT_PAGE_SIZE_OPTIONS,
}: PaginationBarProps) {
  const isAllSelected = pageSize >= totalItems && totalItems > 0;
  const selectValue = isAllSelected ? "ALL" : String(pageSize);

  return (
    <div className="flex flex-col items-center justify-between gap-2 border-t px-4 py-3 text-xs text-muted-foreground sm:flex-row">
      <div className="flex flex-wrap items-center gap-3">
        <span>
          Showing {totalItems === 0 ? 0 : startIndex + 1}–
          {Math.min(startIndex + pageSize, totalItems)} of {totalItems}
        </span>
        {onPageSizeChange && (
          <div className="flex items-center gap-1.5">
            <span>Rows:</span>
            <Select
              value={selectValue}
              onValueChange={(val) => {
                if (!val) return;
                if (val === "ALL") {
                  onPageSizeChange(Math.max(totalItems, 1));
                } else {
                  const parsed = Number.parseInt(val, 10);
                  if (!Number.isNaN(parsed) && parsed > 0) {
                    onPageSizeChange(parsed);
                  }
                }
              }}
            >
              <SelectTrigger className="h-7 w-20 bg-white text-xs" aria-label="Rows per page">
                <SelectValue>{isAllSelected ? "All" : pageSize}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                {pageSizeOptions.map((opt) => (
                  <SelectItem key={opt} value={String(opt)}>
                    {opt}
                  </SelectItem>
                ))}
                {totalItems > 0 && <SelectItem value="ALL">All ({totalItems})</SelectItem>}
              </SelectContent>
            </Select>
          </div>
        )}
      </div>

      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => onPageChange(Math.max(1, currentPage - 1))}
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
          onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
          disabled={currentPage >= totalPages}
        >
          Next
          <ChevronRight className="ml-1 h-4 w-4" aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}
