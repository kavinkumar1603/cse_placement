"use client";

import { useCallback, useMemo, useState } from "react";
import { Eye } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { DataTable, type DataTableColumn } from "@/components/tables/data-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { AuditLogItem } from "@/services/audit.service";

interface AuditLogsViewProps {
  logs: AuditLogItem[];
}

const AUDIT_TIME_FORMATTER = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false,
});

function formatAuditTime(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : AUDIT_TIME_FORMATTER.format(date);
}

export function AuditLogsView({ logs }: AuditLogsViewProps) {
  const [tableFilter, setTableFilter] = useState("ALL");
  const [actionFilter, setActionFilter] = useState("ALL");
  const [userFilter, setUserFilter] = useState("ALL");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [selectedLog, setSelectedLog] = useState<AuditLogItem | null>(null);

  const distinctTables = useMemo(
    () => Array.from(new Set(logs.map((l) => l.entityType))).sort(),
    [logs]
  );
  const distinctActions = useMemo(
    () => Array.from(new Set(logs.map((l) => l.action))).sort(),
    [logs]
  );
  const distinctUsers = useMemo(
    () => Array.from(new Set(logs.map((l) => l.actorName))).sort(),
    [logs]
  );

  const filteredLogs = useMemo(() => {
    return logs.filter((log) => {
      if (tableFilter !== "ALL" && log.entityType !== tableFilter) return false;
      if (actionFilter !== "ALL" && log.action !== actionFilter) return false;
      if (userFilter !== "ALL" && log.actorName !== userFilter) return false;
      const logDate = log.createdAt.slice(0, 10);
      if (fromDate && logDate < fromDate) return false;
      if (toDate && logDate > toDate) return false;
      return true;
    });
  }, [logs, tableFilter, actionFilter, userFilter, fromDate, toDate]);

  const searchableText = useCallback(
    (row: AuditLogItem) =>
      `${row.actorName} ${row.actorEmail ?? ""} ${row.action} ${row.entityType} ${row.entityId ?? ""}`,
    []
  );

  const columns = useMemo<DataTableColumn<AuditLogItem>[]>(() => [
    {
      id: "createdAt",
      header: "Time",
      cell: (row) => (
        <span className="whitespace-nowrap text-xs text-muted-foreground">
          {formatAuditTime(row.createdAt)}
        </span>
      ),
      sortValue: (row) => row.createdAt,
    },
    {
      id: "actor",
      header: "User",
      cell: (row) => (
        <div>
          <div className="font-medium">{row.actorName}</div>
          {row.actorEmail && (
            <div className="text-xs text-muted-foreground">{row.actorEmail}</div>
          )}
        </div>
      ),
      sortValue: (row) => row.actorName,
    },
    {
      id: "action",
      header: "Action",
      cell: (row) => <Badge variant="secondary">{row.action}</Badge>,
      sortValue: (row) => row.action,
    },
    {
      id: "entityType",
      header: "Table",
      cell: (row) => <span className="font-mono text-xs">{row.entityType}</span>,
      sortValue: (row) => row.entityType,
    },
    {
      id: "entityId",
      header: "Record ID",
      cell: (row) => (
        <span className="font-mono text-xs text-muted-foreground">
          {row.entityId ?? "—"}
        </span>
      ),
    },
    {
      id: "details",
      header: "Details",
      align: "right",
      cell: (row) => (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => setSelectedLog(row)}
          aria-label="View JSON details"
        >
          <Eye className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
          JSON
        </Button>
      ),
    },
  ], []);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Master Log"
        description="Complete trail of all staff actions, student edits, status changes, recruitment drives, and Excel imports."
      />

      <DataTable
        data={filteredLogs}
        columns={columns}
        getRowKey={(row) => row.id}
        pageSize={20}
        searchPlaceholder="Search action, user, or record ID..."
        searchableText={searchableText}
        filterSlot={
          <>
            <Select value={tableFilter} onValueChange={(v) => setTableFilter(v ?? "ALL")}>
              <SelectTrigger className="w-40" aria-label="Filter by table">
                <SelectValue placeholder="All Tables" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Tables</SelectItem>
                {distinctTables.map((t) => (
                  <SelectItem key={t} value={t}>
                    {t}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={actionFilter} onValueChange={(v) => setActionFilter(v ?? "ALL")}>
              <SelectTrigger className="w-44" aria-label="Filter by action">
                <SelectValue placeholder="All Actions" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Actions</SelectItem>
                {distinctActions.map((a) => (
                  <SelectItem key={a} value={a}>
                    {a}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={userFilter} onValueChange={(v) => setUserFilter(v ?? "ALL")}>
              <SelectTrigger className="w-40" aria-label="Filter by user">
                <SelectValue placeholder="All Users" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">All Users</SelectItem>
                {distinctUsers.map((u) => (
                  <SelectItem key={u} value={u}>
                    {u}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              aria-label="From date"
              className="w-36"
            />
            <Input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              aria-label="To date"
              className="w-36"
            />
          </>
        }
        emptyTitle="No audit logs found"
        emptyDescription="Staff actions will be recorded here automatically."
      />

      <Dialog
        open={Boolean(selectedLog)}
        onOpenChange={(open) => {
          if (!open) setSelectedLog(null);
        }}
      >
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Audit Event Details</DialogTitle>
            <DialogDescription>
              {selectedLog
                ? `${selectedLog.action} on ${selectedLog.entityType} by ${selectedLog.actorName}`
                : ""}
            </DialogDescription>
          </DialogHeader>
          <pre className="max-h-96 overflow-auto rounded-lg border bg-muted/50 p-4 text-xs font-mono">
            {JSON.stringify(selectedLog?.details ?? {}, null, 2)}
          </pre>
        </DialogContent>
      </Dialog>
    </div>
  );
}
