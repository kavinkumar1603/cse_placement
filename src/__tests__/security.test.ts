import { describe, expect, it } from "vitest";
import { checkRateLimit, resetRateLimit } from "@/lib/security/rate-limit";
import {
  hasZipMagicBytes,
  sanitizeExcelCell,
  sanitizePostgrestSearch,
  verifySameOrigin,
} from "@/lib/security/sanitize";

describe("Security helpers", () => {
  it("strips PostgREST filter injection characters from search terms", () => {
    expect(sanitizePostgrestSearch("a),id.neq.00000000-0000-0000-0000-000000000000")).toBe(
      "a id.neq.00000000-0000-0000-0000-000000000000"
    );
    expect(sanitizePostgrestSearch("  Nandhini  (CSE)  ")).toBe("Nandhini CSE");
  });

  it("neutralizes Excel formula injection payloads (CWE-1236)", () => {
    expect(sanitizeExcelCell("=CMD|'/C calc'!A0")).toBe("'=CMD|'/C calc'!A0");
    expect(sanitizeExcelCell("+1+1")).toBe("'+1+1");
    expect(sanitizeExcelCell("-2+3")).toBe("'-2+3");
    expect(sanitizeExcelCell("@SUM(1,2)")).toBe("'@SUM(1,2)");
    expect(sanitizeExcelCell("Normal Text")).toBe("Normal Text");
  });

  it("validates OOXML ZIP magic bytes for uploaded .xlsx files", () => {
    const validZip = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x14]).buffer;
    const fakeHtml = new TextEncoder().encode("<html><script>alert(1)</script></html>").buffer;
    expect(hasZipMagicBytes(validZip)).toBe(true);
    expect(hasZipMagicBytes(fakeHtml)).toBe(false);
  });

  it("enforces sliding/fixed window login rate limiting and resets on success", () => {
    const key = "test:127.0.0.1:staff@sece.ac.in";
    resetRateLimit(key);
    expect(checkRateLimit(key, { maxAttempts: 2, windowMs: 60_000 }).allowed).toBe(true);
    expect(checkRateLimit(key, { maxAttempts: 2, windowMs: 60_000 }).allowed).toBe(true);
    expect(checkRateLimit(key, { maxAttempts: 2, windowMs: 60_000 }).allowed).toBe(false);
    resetRateLimit(key);
    expect(checkRateLimit(key, { maxAttempts: 2, windowMs: 60_000 }).allowed).toBe(true);
  });

  it("blocks cross-origin requests in verifySameOrigin", () => {
    const sameOriginReq = new Request("https://portal.sece.ac.in/api/imports/preview", {
      method: "POST",
      headers: {
        host: "portal.sece.ac.in",
        origin: "https://portal.sece.ac.in",
      },
    });
    const crossOriginReq = new Request("https://portal.sece.ac.in/api/imports/preview", {
      method: "POST",
      headers: {
        host: "portal.sece.ac.in",
        origin: "https://evil.example.com",
      },
    });
    expect(verifySameOrigin(sameOriginReq)).toBe(true);
    expect(verifySameOrigin(crossOriginReq)).toBe(false);
  });
});
