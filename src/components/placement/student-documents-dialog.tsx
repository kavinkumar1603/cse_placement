"use client";

import { useCallback, useEffect, useMemo, useState, useTransition } from "react";
import {
  Award,
  ExternalLink,
  Eye,
  FileText,
  FolderOpen,
  Image as ImageIcon,
  Link2,
  Loader2,
  Pencil,
  RefreshCw,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { updateStudentDriveFolderUrlAction } from "@/app/(dashboard)/placed/actions";
import type { SafeDriveFileItem } from "@/app/api/placed/drive-folder/route";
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
  DRIVE_CATEGORY_META,
  parseGoogleDriveResource,
  type DriveFileCategory,
} from "@/lib/google-drive";

export interface DocumentViewerStudent {
  studentId: string;
  name: string;
  registerNo: string;
  companyName?: string;
  hasDocuments: boolean;
}

interface StudentDocumentsDialogProps {
  student: DocumentViewerStudent | null;
  onOpenChange: (open: boolean) => void;
  onSaved: (studentId: string, hasDocuments: boolean) => void;
}

function getCategoryIcon(category: DriveFileCategory, isFolder: boolean) {
  if (isFolder) return FolderOpen;
  switch (category) {
    case "resume":
      return FileText;
    case "offer_letter":
      return Award;
    case "image":
      return ImageIcon;
    case "certificate":
      return ShieldCheck;
    default:
      return FileText;
  }
}

export function StudentDocumentsDialog({
  student,
  onOpenChange,
  onSaved,
}: StudentDocumentsDialogProps) {
  const [urlInput, setUrlInput] = useState("");
  const [isEditingLink, setIsEditingLink] = useState(false);
  const [files, setFiles] = useState<SafeDriveFileItem[]>([]);
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [previewItem, setPreviewItem] = useState<SafeDriveFileItem | null>(null);
  const [isPending, startTransition] = useTransition();

  const hasDocuments = Boolean(student?.hasDocuments);

  const loadDocuments = useCallback(async (studentId: string) => {
    setLoadingFiles(true);
    setFetchError(null);
    try {
      const res = await fetch(
        `/api/placed/drive-folder?studentId=${encodeURIComponent(studentId)}`,
        { cache: "no-store" }
      );
      const data = (await res.json()) as {
        hasDocuments?: boolean;
        files?: SafeDriveFileItem[];
        error?: string;
      };
      if (!res.ok) {
        setFiles([]);
        setFetchError(
          data.error ?? "Unable to load documents right now. Please try again."
        );
        return;
      }
      setFiles(Array.isArray(data.files) ? data.files : []);
    } catch {
      setFiles([]);
      setFetchError("Network error while loading documents.");
    } finally {
      setLoadingFiles(false);
    }
  }, []);

  useEffect(() => {
    if (!student) return;
    setUrlInput("");
    setIsEditingLink(!student.hasDocuments);
    setPreviewItem(null);
    setFiles([]);
    setFetchError(null);
    if (student.hasDocuments) {
      void loadDocuments(student.studentId);
    }
  }, [student, loadDocuments]);

  const groupedSections = useMemo(() => {
    const groups = new Map<DriveFileCategory, SafeDriveFileItem[]>();
    for (const file of files) {
      const list = groups.get(file.category) ?? [];
      list.push(file);
      groups.set(file.category, list);
    }
    return [...groups.entries()]
      .sort(
        (a, b) =>
          DRIVE_CATEGORY_META[a[0]].order - DRIVE_CATEGORY_META[b[0]].order
      )
      .map(([category, items]) => ({
        category,
        label: DRIVE_CATEGORY_META[category].label,
        items,
      }));
  }, [files]);

  const isValidInput = Boolean(parseGoogleDriveResource(urlInput));

  const handleSave = () => {
    if (!student) return;
    const trimmed = urlInput.trim();
    if (!trimmed) {
      toast.error("Paste a valid document folder link first.");
      return;
    }
    if (!isValidInput) {
      toast.error(
        "Paste a valid Google Drive folder or file link."
      );
      return;
    }

    startTransition(async () => {
      const result = await updateStudentDriveFolderUrlAction(
        student.studentId,
        trimmed
      );
      if (!result.success) {
        toast.error(result.error ?? "Failed to save document link.");
        return;
      }
      const saved = Boolean(result.data?.hasDocuments);
      onSaved(student.studentId, saved);
      // Immediately clear the raw link from client state so it is never retained in memory/DOM.
      setUrlInput("");
      setIsEditingLink(!saved);
      setPreviewItem(null);
      if (saved) {
        toast.success("Document folder linked securely.");
        void loadDocuments(student.studentId);
      } else {
        setFiles([]);
        toast.success("Document link removed.");
      }
    });
  };

  const handleRemove = () => {
    if (!student) return;
    startTransition(async () => {
      const result = await updateStudentDriveFolderUrlAction(
        student.studentId,
        ""
      );
      if (!result.success) {
        toast.error(result.error ?? "Failed to remove document link.");
        return;
      }
      onSaved(student.studentId, false);
      setUrlInput("");
      setFiles([]);
      setPreviewItem(null);
      setIsEditingLink(true);
      toast.success("Document link removed.");
    });
  };

  return (
    <Dialog open={Boolean(student)} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90vh] w-full flex-col gap-4 overflow-y-auto sm:max-w-4xl">
        <DialogHeader>
          <div className="flex flex-wrap items-start justify-between gap-3 pr-6">
            <div>
              <DialogTitle className="flex items-center gap-2 text-base font-bold">
                <FolderOpen
                  className="h-4 w-4 text-[#7367f0]"
                  aria-hidden="true"
                />
                {student?.name} — Placement Documents
              </DialogTitle>
              <DialogDescription className="mt-0.5 text-xs">
                {student?.registerNo}
                {student?.companyName ? ` • ${student.companyName}` : ""}
                {" • Served securely through the portal proxy"}
              </DialogDescription>
            </div>

            {hasDocuments && (
              <div className="flex items-center gap-1.5">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-8 gap-1.5 text-xs"
                  disabled={loadingFiles}
                  onClick={() => student && void loadDocuments(student.studentId)}
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${loadingFiles ? "animate-spin" : ""}`}
                    aria-hidden="true"
                  />
                  Refresh
                </Button>

                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="h-8 gap-1.5 text-xs"
                  onClick={() => setIsEditingLink((prev) => !prev)}
                >
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  {isEditingLink ? "Hide" : "Update Link"}
                </Button>
              </div>
            )}
          </div>
        </DialogHeader>

        {isEditingLink && (
          <div className="rounded-xl border border-border bg-muted/30 p-3.5">
            <label
              htmlFor="student-drive-folder-url"
              className="flex items-center gap-1.5 text-xs font-semibold text-foreground"
            >
              <Link2 className="h-3.5 w-3.5 text-[#7367f0]" aria-hidden="true" />
              {hasDocuments
                ? "Replace Document Folder Link"
                : "Attach Document Folder Link (view-only)"}
            </label>
            <div className="mt-2 flex flex-col gap-2 sm:flex-row">
              <Input
                id="student-drive-folder-url"
                type="password"
                autoComplete="off"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="Paste shared Drive folder or file link"
                className="flex-1 bg-background text-xs"
                disabled={isPending}
              />
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  onClick={handleSave}
                  disabled={isPending}
                  className="gap-1.5"
                >
                  {isPending && (
                    <Loader2
                      className="h-3.5 w-3.5 animate-spin"
                      aria-hidden="true"
                    />
                  )}
                  Save Link
                </Button>
                {hasDocuments && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={handleRemove}
                    disabled={isPending}
                    className="gap-1 text-destructive hover:text-destructive"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Remove
                  </Button>
                )}
              </div>
            </div>
            <p className="mt-1.5 text-[11px] text-muted-foreground">
              {urlInput.trim() && !isValidInput ? (
                <span className="text-destructive">
                  Please paste a valid Google Drive folder or file link.
                </span>
              ) : (
                "The link is saved securely on the server and cleared from the browser immediately. Documents are auto-sorted and streamed through the portal."
              )}
            </p>
          </div>
        )}

        {!hasDocuments ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-muted/20 px-6 py-10 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[#7367f0]/10 text-[#7367f0]">
              <FolderOpen className="h-6 w-6" aria-hidden="true" />
            </span>
            <p className="mt-3 text-sm font-semibold text-foreground">
              No documents linked yet
            </p>
            <p className="mt-1 max-w-md text-xs text-muted-foreground">
              Paste the student&apos;s shared folder link above. The portal will
              automatically categorize and proxy their Resume, Offer Letter,
              Images, and Certificates without exposing the source URL.
            </p>
          </div>
        ) : loadingFiles ? (
          <div className="flex flex-col items-center justify-center rounded-xl border border-border bg-muted/20 py-12 text-center">
            <Loader2
              className="h-6 w-6 animate-spin text-[#7367f0]"
              aria-hidden="true"
            />
            <p className="mt-2.5 text-xs font-medium text-muted-foreground">
              Loading and categorizing documents...
            </p>
          </div>
        ) : groupedSections.length > 0 ? (
          <div className="space-y-4">
            {groupedSections.map((section) => (
              <div key={section.category} className="space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                  {section.label} ({section.items.length})
                </p>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {section.items.map((item) => {
                    const Icon = getCategoryIcon(item.category, item.isFolder);
                    const isPreviewing = previewItem?.token === item.token;
                    return (
                      <div
                        key={item.token}
                        className={`flex items-center justify-between gap-2 rounded-xl border p-3 transition-colors ${
                          isPreviewing
                            ? "border-[#7367f0]/50 bg-[#7367f0]/5"
                            : "border-border bg-card hover:bg-muted/30"
                        }`}
                      >
                        {item.isFolder ? (
                          <div className="flex min-w-0 flex-1 items-center gap-2.5">
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#7367f0]/10 text-[#7367f0]">
                              <Icon className="h-4 w-4" aria-hidden="true" />
                            </span>
                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-foreground">
                                {item.name}
                              </p>
                              <p className="truncate text-[11px] text-muted-foreground">
                                Nested subfolder
                              </p>
                            </div>
                          </div>
                        ) : (
                          <a
                            href={item.viewPath}
                            target="_blank"
                            rel="noopener noreferrer"
                            title={`Open ${item.name} in a new tab`}
                            className="group flex min-w-0 flex-1 items-center gap-2.5"
                          >
                            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#7367f0]/10 text-[#7367f0] transition-colors group-hover:bg-[#7367f0] group-hover:text-white">
                              <Icon className="h-4 w-4" aria-hidden="true" />
                            </span>
                            <div className="min-w-0">
                              <p className="flex items-center gap-1 truncate text-sm font-semibold text-foreground group-hover:text-[#5e50ee]">
                                <span className="truncate">{item.name}</span>
                                <ExternalLink
                                  className="h-3 w-3 shrink-0 text-muted-foreground group-hover:text-[#5e50ee]"
                                  aria-hidden="true"
                                />
                              </p>
                              <p className="truncate text-[11px] text-muted-foreground">
                                {DRIVE_CATEGORY_META[item.category].label} • Opens
                                in portal tab
                              </p>
                            </div>
                          </a>
                        )}

                        {!item.isFolder && (
                          <Button
                            type="button"
                            variant={isPreviewing ? "secondary" : "ghost"}
                            size="icon"
                            className="h-8 w-8 shrink-0"
                            onClick={() =>
                              setPreviewItem(isPreviewing ? null : item)
                            }
                            aria-label={`Preview ${item.name} inline`}
                            title="Preview inside portal"
                          >
                            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          </Button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="space-y-2 rounded-xl border border-amber-200 bg-amber-50/60 p-4 text-xs text-amber-900">
            <p className="font-semibold">
              {fetchError ?? "No files found in this folder yet."}
            </p>
            <p className="text-amber-800">
              Confirm that files are uploaded and sharing permission is enabled
              for viewing, then click <span className="font-semibold">Refresh</span>.
            </p>
          </div>
        )}

        {previewItem && !previewItem.isFolder && (
          <div className="space-y-2 rounded-xl border border-border bg-muted/20 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="truncate text-xs font-semibold text-foreground">
                Preview: {previewItem.name}
              </p>
              <div className="flex items-center gap-1.5">
                <a
                  href={previewItem.viewPath}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-7 items-center gap-1 rounded-md border border-border bg-background px-2 text-[11px] font-medium hover:bg-muted"
                >
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  Open in new tab
                </a>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-7 w-7"
                  onClick={() => setPreviewItem(null)}
                  aria-label="Close preview"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
              </div>
            </div>
            <div className="h-[48vh] min-h-[300px] w-full overflow-hidden rounded-lg border border-border bg-white">
              <iframe
                key={previewItem.viewPath}
                src={previewItem.viewPath}
                title={`Preview of ${previewItem.name}`}
                className="h-full w-full border-0"
                referrerPolicy="no-referrer"
              />
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
