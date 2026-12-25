import { NextResponse } from "next/server";
import { requireStaffApi } from "@/lib/permissions";
import { verifyDriveFileToken } from "@/lib/security/drive-token";

export const maxDuration = 30;

const MAX_FILE_BYTES = 25 * 1024 * 1024; // 25 MB safety limit
const SAFE_INLINE_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/bmp",
  "text/plain",
]);

const ALLOWED_REDIRECT_HOSTS = new Set([
  "drive.google.com",
  "docs.google.com",
  "drive.usercontent.google.com",
]);

function isAllowedGoogleHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  return (
    ALLOWED_REDIRECT_HOSTS.has(lower) || lower.endsWith(".googleusercontent.com")
  );
}

function sanitizeFilename(name: string): string {
  const cleaned = name.replace(/[^\w.\- ()]/g, "_").trim();
  return cleaned || "document";
}

function extractUpstreamFilename(header: string | null): string | null {
  if (!header) return null;
  const utf8Match = header.match(/filename\*=UTF-8''([^;\r\n]+)/i);
  if (utf8Match?.[1]) {
    try {
      return decodeURIComponent(utf8Match[1].trim());
    } catch {
      return utf8Match[1].trim();
    }
  }
  const plainMatch = header.match(/filename="([^"]+)"/i) ?? header.match(/filename=([^;\r\n]+)/i);
  return plainMatch?.[1]?.trim() || null;
}

function sniffMagicBytesContentType(bytes: Uint8Array): string | null {
  if (bytes.length >= 5 && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46 && bytes[4] === 0x2d) {
    return "application/pdf"; // %PDF-
  }
  if (bytes.length >= 4 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return "image/png";
  }
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return "image/jpeg";
  }
  if (bytes.length >= 4 && bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x38) {
    return "image/gif";
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
    bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50
  ) {
    return "image/webp";
  }
  if (bytes.length >= 2 && bytes[0] === 0x42 && bytes[1] === 0x4d) {
    return "image/bmp";
  }
  return null;
}

function inferContentType(
  upstreamType: string | null,
  fileName: string,
  bytes: Uint8Array
): string {
  const sniffed = sniffMagicBytesContentType(bytes);
  if (sniffed) return sniffed;

  const base = (upstreamType ?? "").split(";")[0]?.trim().toLowerCase() ?? "";
  if (SAFE_INLINE_TYPES.has(base)) return base;

  const lower = fileName.toLowerCase();
  if (lower.endsWith(".pdf")) return "application/pdf";
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".webp")) return "image/webp";
  if (lower.endsWith(".gif")) return "image/gif";
  if (lower.endsWith(".txt")) return "text/plain";
  return "application/octet-stream";
}

async function fetchGoogleFileWithSafeRedirects(startUrl: string): Promise<Response> {
  let currentUrl = startUrl;
  for (let hop = 0; hop < 5; hop += 1) {
    const parsed = new URL(currentUrl);
    if (parsed.protocol !== "https:" || !isAllowedGoogleHost(parsed.hostname)) {
      throw new Error("Disallowed upstream host");
    }

    const res = await fetch(currentUrl, {
      method: "GET",
      redirect: "manual",
      cache: "no-store",
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      },
    });

    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get("location");
      if (!location) throw new Error("Redirect missing location");
      currentUrl = new URL(location, currentUrl).toString();
      continue;
    }

    return res;
  }

  throw new Error("Too many redirects");
}

export async function GET(request: Request) {
  const auth = await requireStaffApi();
  if (auth.errorResponse) return auth.errorResponse;

  const { searchParams } = new URL(request.url);
  const token = searchParams.get("token") ?? "";
  const payload = verifyDriveFileToken(token);

  if (!payload) {
    return NextResponse.json(
      { error: "Document link is invalid or expired. Refresh the modal and try again." },
      { status: 403, headers: { "Cache-Control": "private, no-store" } }
    );
  }

  if (payload.isFolder) {
    return NextResponse.json(
      { error: "Nested folders cannot be streamed directly." },
      { status: 400, headers: { "Cache-Control": "private, no-store" } }
    );
  }

  const upstreamUrl = `https://drive.google.com/uc?export=download&id=${encodeURIComponent(
    payload.id
  )}`;

  try {
    const upstreamRes = await fetchGoogleFileWithSafeRedirects(upstreamUrl);
    if (!upstreamRes.ok) {
      return NextResponse.json(
        { error: "Unable to load this document. Check sharing permissions." },
        { status: 502, headers: { "Cache-Control": "private, no-store" } }
      );
    }

    const contentLengthHeader = upstreamRes.headers.get("content-length");
    if (contentLengthHeader && Number(contentLengthHeader) > MAX_FILE_BYTES) {
      return NextResponse.json(
        { error: "Document exceeds the 25 MB preview limit." },
        { status: 413, headers: { "Cache-Control": "private, no-store" } }
      );
    }

    const arrayBuffer = await upstreamRes.arrayBuffer();
    if (arrayBuffer.byteLength > MAX_FILE_BYTES) {
      return NextResponse.json(
        { error: "Document exceeds the 25 MB preview limit." },
        { status: 413, headers: { "Cache-Control": "private, no-store" } }
      );
    }

    const bytes = new Uint8Array(arrayBuffer);
    const upstreamType = (upstreamRes.headers.get("content-type") ?? "").toLowerCase();
    const upstreamName = extractUpstreamFilename(
      upstreamRes.headers.get("content-disposition")
    );
    const safeName = sanitizeFilename(upstreamName || payload.name);
    const contentType = inferContentType(upstreamType, safeName, bytes);

    // If Google returned an HTML page (private/login/warning page) instead of the file,
    // fail gracefully instead of forcing an HTML download.
    if (contentType === "application/octet-stream" && upstreamType.includes("text/html")) {
      return NextResponse.json(
        { error: "Google Drive did not return a previewable file. Check sharing permissions." },
        { status: 502, headers: { "Cache-Control": "private, no-store" } }
      );
    }

    const disposition = SAFE_INLINE_TYPES.has(contentType) ? "inline" : "attachment";

    return new NextResponse(arrayBuffer, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Disposition": `${disposition}; filename="${safeName}"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
        "X-Frame-Options": "SAMEORIGIN",
        "Referrer-Policy": "no-referrer",
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Unable to fetch document at this time." },
      { status: 502, headers: { "Cache-Control": "private, no-store" } }
    );
  }
}
