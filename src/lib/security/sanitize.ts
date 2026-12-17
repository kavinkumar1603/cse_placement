/**
 * Strips PostgREST filter metacharacters from user search terms before
 * interpolating into `.or(...)` filter expressions.
 */
export function sanitizePostgrestSearch(term: string): string {
  return term
    .replace(/[,()*\\;"']/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 100);
}

/**
 * Neutralizes spreadsheet formula injection (CWE-1236) by prefixing cells
 * beginning with `=`, `+`, `-`, `@`, `\t`, or `\r` with a leading apostrophe.
 */
export function sanitizeExcelCell(value: string): string {
  if (!value) return value;
  const first = value.charAt(0);
  if (first === "=" || first === "+" || first === "-" || first === "@" || first === "\t" || first === "\r") {
    return `'${value}`;
  }
  return value;
}

export function sanitizeExcelRow(values: unknown[]): unknown[] {
  return values.map((v) => (typeof v === "string" ? sanitizeExcelCell(v) : v));
}

/**
 * Verifies OOXML (.xlsx) ZIP magic bytes (`PK\x03\x04` or `PK\x05\x06`).
 */
export function hasZipMagicBytes(buffer: ArrayBuffer): boolean {
  if (buffer.byteLength < 4) return false;
  const bytes = new Uint8Array(buffer, 0, 4);
  return (
    bytes[0] === 0x50 &&
    bytes[1] === 0x4b &&
    ((bytes[2] === 0x03 && bytes[3] === 0x04) || (bytes[2] === 0x05 && bytes[3] === 0x06))
  );
}

/**
 * Verifies same-origin for mutating API requests as CSRF defense-in-depth.
 */
export function verifySameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (!host) return false;
  try {
    const parsedOrigin = new URL(origin);
    return parsedOrigin.host === host;
  } catch {
    return false;
  }
}
