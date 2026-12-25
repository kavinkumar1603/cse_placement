export type DriveEmbedMode = "grid" | "list";
export type DriveResourceKind = "folder" | "file";

export interface ParsedGoogleDriveResource {
  kind: DriveResourceKind;
  id: string;
  openUrl: string;
}

const FOLDER_PATTERNS: RegExp[] = [/\/folders\/([a-zA-Z0-9_-]{10,})/];
const FILE_PATTERNS: RegExp[] = [/\/file\/d\/([a-zA-Z0-9_-]{10,})/];
const QUERY_ID_PATTERN = /[?&]id=([a-zA-Z0-9_-]{10,})/;

/**
 * Parses a Google Drive folder OR single file sharing URL.
 * Rejects non-Google-Drive hosts to avoid embedding arbitrary external sites.
 */
export function parseGoogleDriveResource(
  rawUrl: string
): ParsedGoogleDriveResource | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return null;
  }

  const host = parsed.hostname.toLowerCase();
  if (host !== "drive.google.com" && host !== "docs.google.com") {
    return null;
  }

  for (const pattern of FOLDER_PATTERNS) {
    const match = trimmed.match(pattern);
    if (match?.[1]) {
      const id = match[1];
      return {
        kind: "folder",
        id,
        openUrl: `https://drive.google.com/drive/folders/${encodeURIComponent(id)}`,
      };
    }
  }

  for (const pattern of FILE_PATTERNS) {
    const match = trimmed.match(pattern);
    if (match?.[1]) {
      const id = match[1];
      return {
        kind: "file",
        id,
        openUrl: `https://drive.google.com/file/d/${encodeURIComponent(id)}/view`,
      };
    }
  }

  // Fallback for ?id=... URLs (e.g., open?id=, folderview?id=, embeddedfolderview?id=)
  const queryMatch = trimmed.match(QUERY_ID_PATTERN);
  if (queryMatch?.[1]) {
    const id = queryMatch[1];
    return {
      kind: "folder",
      id,
      openUrl: `https://drive.google.com/drive/folders/${encodeURIComponent(id)}`,
    };
  }

  return null;
}

/**
 * Extracts a Google Drive Folder or File ID from common Drive sharing URLs.
 */
export function extractGoogleDriveFolderId(rawUrl: string): string | null {
  return parseGoogleDriveResource(rawUrl)?.id ?? null;
}

/**
 * Returns a clean embeddable Google Drive URL for a folder (grid/list) or a single file (/preview).
 */
export function getGoogleDriveEmbedUrl(
  rawUrl: string,
  mode: DriveEmbedMode = "grid"
): string | null {
  const resource = parseGoogleDriveResource(rawUrl);
  if (!resource) return null;
  if (resource.kind === "file") {
    return `https://drive.google.com/file/d/${encodeURIComponent(resource.id)}/preview`;
  }
  return `https://drive.google.com/embeddedfolderview?id=${encodeURIComponent(
    resource.id
  )}#${mode}`;
}

/**
 * Returns a canonical Google Drive URL suitable for opening in a new tab.
 */
export function getGoogleDriveFolderOpenUrl(rawUrl: string): string | null {
  return parseGoogleDriveResource(rawUrl)?.openUrl ?? null;
}

/**
 * Validates an optional Google Drive folder or file URL (empty string clears it).
 */
export function isValidOptionalGoogleDriveUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed) return true;
  return parseGoogleDriveResource(trimmed) !== null;
}

export interface StudentDocumentItem {
  id: string;
  label: string;
  url: string;
}

const DOC_PRESET_LABELS = [
  "Resume",
  "Image",
  "Offer Letter",
  "ID Proof",
  "Certificate",
  "Documents Folder",
] as const;

export const DOCUMENT_LABEL_PRESETS = DOC_PRESET_LABELS;

/**
 * Parses `students.drive_folder_url` into a list of named documents.
 * Supports both:
 * - JSON array: `[{"id":"...","label":"Resume","url":"https://..."}]`
 * - Legacy single URL string: `"https://drive.google.com/..."`
 */
export function parseStoredStudentDocuments(
  raw: string | null | undefined
): StudentDocumentItem[] {
  const trimmed = (raw ?? "").trim();
  if (!trimmed) return [];

  if (trimmed.startsWith("[")) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        return parsed
          .filter(
            (item): item is StudentDocumentItem =>
              Boolean(
                item &&
                  typeof item === "object" &&
                  typeof item.label === "string" &&
                  typeof item.url === "string" &&
                  item.label.trim() &&
                  item.url.trim()
              )
          )
          .map((item, idx) => ({
            id:
              typeof item.id === "string" && item.id.trim()
                ? item.id.trim()
                : `doc-${idx}`,
            label: item.label.trim(),
            url: item.url.trim(),
          }));
      }
    } catch {
      return [];
    }
  }

  // Legacy single URL fallback
  const resource = parseGoogleDriveResource(trimmed);
  if (resource) {
    return [
      {
        id: "legacy-doc",
        label: resource.kind === "folder" ? "Documents Folder" : "Offer Letter",
        url: resource.openUrl,
      },
    ];
  }

  return [];
}

/**
 * Serializes named documents for storage in `students.drive_folder_url`.
 * Returns `null` when empty so the DB column stays clean.
 */
export function serializeStudentDocuments(
  docs: StudentDocumentItem[]
): string | null {
  if (docs.length === 0) return null;
  return JSON.stringify(docs);
}

export type DriveFileCategory =
  | "resume"
  | "image"
  | "offer_letter"
  | "certificate"
  | "other";

export interface DriveFolderFileItem {
  id: string;
  name: string;
  category: DriveFileCategory;
  openUrl: string;
  previewUrl: string;
  isFolder: boolean;
}

export const DRIVE_CATEGORY_META: Record<
  DriveFileCategory,
  { label: string; order: number }
> = {
  resume: { label: "Resume / CV", order: 1 },
  offer_letter: { label: "Offer Letter", order: 2 },
  image: { label: "Images & Photos", order: 3 },
  certificate: { label: "Certificates & ID", order: 4 },
  other: { label: "Other Documents", order: 5 },
};

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)));
}

/**
 * Automatically categorizes a Drive file from its filename and extension.
 */
export function classifyDriveFile(
  fileName: string,
  isFolder = false
): DriveFileCategory {
  if (isFolder) return "other";
  const lower = fileName.toLowerCase();
  const normalized = lower.replace(/[_.-]+/g, " ");

  if (/\b(resume|cv|curriculum|biodata|bio data)\b/.test(normalized)) {
    return "resume";
  }
  if (/\b(offer|appointment|loi|joining|acceptance|confirmation)\b/.test(normalized)) {
    return "offer_letter";
  }
  if (
    /\.(png|jpe?g|webp|gif|bmp|svg|heic)$/.test(lower) ||
    /\b(image|img|photo|pic|picture|passport|selfie|signature|sign|headshot)\b/.test(normalized)
  ) {
    return "image";
  }
  if (
    /\b(cert|certificate|marksheet|mark|degree|diploma|transcript|aadhar|aadhaar|pan|id\s*card|id\s*proof|10th|12th|hsc|sslc|semester|sem)\b/.test(
      normalized
    )
  ) {
    return "certificate";
  }
  return "other";
}

/**
 * Parses public Google Drive `embeddedfolderview` HTML into individual file items
 * and automatically segregates them by category.
 */
export function parseEmbeddedFolderHtml(html: string): DriveFolderFileItem[] {
  const items: DriveFolderFileItem[] = [];
  const seen = new Set<string>();

  // Match each entry block rendered by drive.google.com/embeddedfolderview
  const entryRegex =
    /id="entry-([a-zA-Z0-9_-]{10,})"[\s\S]*?<a\s+[^>]*href="([^"]+)"[^>]*>[\s\S]*?class="flip-entry-title"[^>]*>([^<]+)</gi;

  let match: RegExpExecArray | null;
  while ((match = entryRegex.exec(html)) !== null) {
    const id = match[1];
    if (!id || seen.has(id)) continue;
    seen.add(id);

    const rawHref = decodeHtmlEntities(match[2] ?? "");
    const name = decodeHtmlEntities((match[3] ?? "").trim());
    if (!name) continue;

    const isFolder = /\/folders\//.test(rawHref);
    const openUrl = isFolder
      ? `https://drive.google.com/drive/folders/${encodeURIComponent(id)}`
      : `https://drive.google.com/file/d/${encodeURIComponent(id)}/view`;
    const previewUrl = isFolder
      ? `https://drive.google.com/embeddedfolderview?id=${encodeURIComponent(id)}#grid`
      : `https://drive.google.com/file/d/${encodeURIComponent(id)}/preview`;

    items.push({
      id,
      name,
      category: classifyDriveFile(name, isFolder),
      openUrl,
      previewUrl,
      isFolder,
    });
  }

  return items;
}
