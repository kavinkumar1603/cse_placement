import ExcelJS from "exceljs";
import { NextResponse } from "next/server";
import { z } from "zod";
import { requireStaffApi } from "@/lib/permissions";
import { getImportErrorsForBatch } from "@/services/import.service";

const idSchema = z.string().uuid("Invalid import batch ID");

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireStaffApi();
  if (auth.errorResponse) return auth.errorResponse;

  const { id } = await context.params;
  const parsedId = idSchema.safeParse(id);
  if (!parsedId.success) {
    return NextResponse.json({ error: "Invalid import batch ID." }, { status: 400 });
  }

  const errors = await getImportErrorsForBatch(parsedId.data);

  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Import Errors");
  sheet.columns = [
    { header: "Sheet Name", key: "sheetName", width: 20 },
    { header: "Row Number", key: "rowNumber", width: 14 },
    { header: "Identifier", key: "identifier", width: 24 },
    { header: "Error Message", key: "errorMessage", width: 48 },
    { header: "Raw Data", key: "rawData", width: 60 },
  ];

  sheet.getRow(1).font = { bold: true };

  for (const row of errors) {
    sheet.addRow({
      sheetName: row.sheet_name,
      rowNumber: row.row_number,
      identifier: row.identifier ?? "",
      errorMessage: row.error_message,
      rawData: row.raw_data ? JSON.stringify(row.raw_data) : "",
    });
  }

  const buffer = await workbook.xlsx.writeBuffer();

  return new NextResponse(buffer, {
    status: 200,
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="import-errors-${parsedId.data}.xlsx"`,
    },
  });
}
