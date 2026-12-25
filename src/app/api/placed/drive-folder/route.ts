import { NextResponse } from "next/server";
import {
  classifyDriveFile,
  parseEmbeddedFolderHtml,
  parseGoogleDriveResource,
  parseStoredStudentDocuments,
  type DriveFileCategory,
} from "@/lib/google-drive";
import { requireStaffApi } from "@/lib/permissions";
import { signDriveFileToken } from "@/lib/security/drive-token";
import { isUuid } from "@/lib/validations/recruitment";
import { getActiveBatch } from "@/services/batch.service";
import { getStudentDriveFolderUrl } from "@/services/placement.service";

export const maxDuration = 20;

export interface SafeDriveFileItem {
  token: string;
  name: string;
  category: DriveFileCategory;
  isFolder: boolean;
  viewPath: string;
}

export async function GET(request: Request) {
  const auth = await requireStaffApi();
  if (auth.errorResponse) return auth.errorResponse;

  const { searchParams } = new URL(request.url);
  const studentId = searchParams.get("studentId") ?? "";
  if (!isUuid(studentId)) {
    return NextResponse.json(
      { error: "Valid studentId is required." },
      { status: 400 }
    );
  }

  const activeBatch = await getActiveBatch();
  if (!activeBatch) {
    return NextResponse.json(
      { error: "No active batch configured." },
      { status: 400 }
    );
  }

  const storedRaw = await getStudentDriveFolderUrl(activeBatch.id, studentId);
  if (!storedRaw) {
    return NextResponse.json({
      hasDocuments: false,
      files: [],
    });
  }

  // Handle legacy JSON array or single URL strictly on the server.
  const rawUrl = storedRaw.startsWith("[")
    ? (parseStoredStudentDocuments(storedRaw)[0]?.url ?? "")
    : storedRaw;

  const resource = parseGoogleDriveResource(rawUrl);
  if (!resource) {
    return NextResponse.json(
      { error: "Stored document link is invalid.", hasDocuments: true, files: [] },
      { status: 400 }
    );
  }

  // Single file link -> return a single signed opaque token (no Drive URL or ID exposed).
  if (resource.kind === "file") {
    const token = signDriveFileToken({
      id: resource.id,
      name: "Shared_Document",
      isFolder: false,
    });
    const item: SafeDriveFileItem = {
      token,
      name: "Shared Document",
      category: classifyDriveFile("Shared Document", false),
      isFolder: false,
      viewPath: `/api/placed/drive-file?token=${encodeURIComponent(token)}`,
    };
    return NextResponse.json(
      { hasDocuments: true, files: [item] },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  }

  const embedListUrl = `https://drive.google.com/embeddedfolderview?id=${encodeURIComponent(
    resource.id
  )}#list`;

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10_000);
    const response = await fetch(embedListUrl, {
      method: "GET",
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        Accept: "text/html",
      },
      cache: "no-store",
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (!response.ok) {
      return NextResponse.json(
        {
          hasDocuments: true,
          error:
            "Unable to read documents. Verify that the shared folder allows viewing.",
          files: [],
        },
        { status: 502, headers: { "Cache-Control": "private, no-store" } }
      );
    }

    const html = await response.text();
    const parsedFiles = parseEmbeddedFolderHtml(html);

    // Strip all Drive URLs and IDs; emit only opaque signed tokens + same-origin paths.
    const safeFiles: SafeDriveFileItem[] = parsedFiles.map((f) => {
      const token = signDriveFileToken({
        id: f.id,
        name: f.name,
        isFolder: f.isFolder,
      });
      return {
        token,
        name: f.name,
        category: f.category,
        isFolder: f.isFolder,
        viewPath: `/api/placed/drive-file?token=${encodeURIComponent(token)}`,
      };
    });

    return NextResponse.json(
      {
        hasDocuments: true,
        files: safeFiles,
      },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch {
    return NextResponse.json(
      {
        hasDocuments: true,
        error: "Timed out while fetching documents. Please try Refresh.",
        files: [],
      },
      { status: 504, headers: { "Cache-Control": "private, no-store" } }
    );
  }
}
