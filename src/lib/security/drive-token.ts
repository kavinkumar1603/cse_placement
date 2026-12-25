import "server-only";
import crypto from "node:crypto";

export interface DriveFileTokenPayload {
  id: string;
  name: string;
  isFolder: boolean;
  /** Expiry unix timestamp in seconds */
  exp: number;
}

const TOKEN_TTL_SECONDS = 15 * 60; // 15 minutes
const EPHEMERAL_FALLBACK_KEY = crypto.randomBytes(32).toString("hex");

function getSigningSecret(): string {
  // Reuse server-only secret so tokens never expose Drive IDs to clients.
  // Falls back to an ephemeral per-process key in local dev if unset.
  return (
    process.env.DRIVE_PROXY_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    EPHEMERAL_FALLBACK_KEY
  );
}

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input)
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function base64UrlDecode(input: string): string {
  const padded = input.replace(/-/g, "+").replace(/_/g, "/");
  const padLen = (4 - (padded.length % 4)) % 4;
  return Buffer.from(padded + "=".repeat(padLen), "base64").toString("utf8");
}

/**
 * Signs a Drive file reference into an opaque, expiring HMAC token.
 * The client only ever sees the opaque token — never the Drive ID or URL.
 */
export function signDriveFileToken(input: {
  id: string;
  name: string;
  isFolder: boolean;
}): string {
  const payload: DriveFileTokenPayload = {
    id: input.id,
    name: input.name,
    isFolder: input.isFolder,
    exp: Math.floor(Date.now() / 1000) + TOKEN_TTL_SECONDS,
  };
  const encodedPayload = base64UrlEncode(JSON.stringify(payload));
  const sig = crypto
    .createHmac("sha256", getSigningSecret())
    .update(encodedPayload)
    .digest();
  return `${encodedPayload}.${base64UrlEncode(sig)}`;
}

/**
 * Verifies an opaque Drive file token and returns its payload if valid and unexpired.
 */
export function verifyDriveFileToken(
  token: string
): DriveFileTokenPayload | null {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;

  const [encodedPayload, encodedSig] = parts;
  if (!encodedPayload || !encodedSig) return null;

  const expectedSig = base64UrlEncode(
    crypto
      .createHmac("sha256", getSigningSecret())
      .update(encodedPayload)
      .digest()
  );

  const a = Buffer.from(encodedSig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      base64UrlDecode(encodedPayload)
    ) as Partial<DriveFileTokenPayload>;
    if (
      !parsed ||
      typeof parsed.id !== "string" ||
      !/^[a-zA-Z0-9_-]{10,}$/.test(parsed.id) ||
      typeof parsed.name !== "string" ||
      typeof parsed.isFolder !== "boolean" ||
      typeof parsed.exp !== "number"
    ) {
      return null;
    }
    if (parsed.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return parsed as DriveFileTokenPayload;
  } catch {
    return null;
  }
}
