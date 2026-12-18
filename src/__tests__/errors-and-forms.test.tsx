import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Label } from "@/components/ui/label";
import {
  dbFailure,
  isSchemaOutdatedError,
  SCHEMA_OUTDATED_MESSAGE,
  toPublicDbError,
  UserFacingError,
} from "@/lib/errors";

describe("database errors reach users with their real cause", () => {
  it("recognises a database that is missing a migration", () => {
    for (const code of ["42P01", "42703", "42883", "PGRST202", "PGRST204", "PGRST205"]) {
      expect(isSchemaOutdatedError({ code })).toBe(true);
    }
    expect(
      isSchemaOutdatedError({
        code: "23514",
        message: 'new row for relation "student_status" violates check constraint "student_status_status_check"',
      })
    ).toBe(true);
    expect(isSchemaOutdatedError({ code: "23514", message: "violates check constraint \"cgpa_range\"" })).toBe(false);
    expect(isSchemaOutdatedError({ code: "23505" })).toBe(false);
    expect(isSchemaOutdatedError(null)).toBe(false);
  });

  it("tells the user to apply migrations instead of a vague failure", () => {
    expect(toPublicDbError({ code: "PGRST205", message: "Could not find the table" }, "Unable to save.")).toBe(
      SCHEMA_OUTDATED_MESSAGE
    );
    const err = dbFailure({ code: "42883", message: "function does not exist" }, "Unable to import.");
    expect(err).toBeInstanceOf(UserFacingError);
    expect(err.message).toBe(SCHEMA_OUTDATED_MESSAGE);
  });

  it("keeps specific messages and never leaks internals", () => {
    expect(dbFailure({ code: "23505", message: "duplicate key idx_x" }, "Unable to save.").message).toBe(
      "A record with these details already exists."
    );
    expect(dbFailure({ code: "XX000", message: "internal table students" }, "Unable to save.").message).toBe(
      "Unable to save."
    );
    expect(dbFailure(null, "Unable to save.").message).toBe("Unable to save.");
  });
});

describe("form labels", () => {
  it("shows a red required marker and a muted optional marker", () => {
    const required = renderToStaticMarkup(<Label htmlFor="x">Company Name *</Label>);
    expect(required).toContain("Company Name");
    expect(required).toContain('<span class="text-destructive" aria-hidden="true">*</span>');
    const optional = renderToStaticMarkup(<Label>Remarks (optional)</Label>);
    expect(optional).toContain('<span class="font-normal text-muted-foreground">(optional)</span>');
    expect(renderToStaticMarkup(<Label>Section</Label>)).toContain(">Section</label>");
  });
});
