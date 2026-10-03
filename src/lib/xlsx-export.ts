import { downloadBlob } from "@/lib/report";

export type XCol = { header: string; key: string; width?: number };

/** Builds a styled single-sheet workbook (RTL aware, frozen header, auto widths, filters). */
export async function exportRowsXlsx(opts: {
  filename: string;
  sheet: string;
  title: string;
  subtitle?: string;
  columns: XCol[];
  rows: Record<string, string | number | null | undefined>[];
  rtl?: boolean;
}) {
  const ExcelJS = (await import("exceljs")).default;
  const wb = new ExcelJS.Workbook();
  wb.creator = "Loyal GeoGround";
  const ws = wb.addWorksheet(opts.sheet.slice(0, 30), { views: [{ rightToLeft: !!opts.rtl, state: "frozen", ySplit: 3 }] });
  const n = opts.columns.length;
  ws.mergeCells(1, 1, 1, n);
  ws.getCell(1, 1).value = opts.title;
  ws.getCell(1, 1).font = { bold: true, size: 14, color: { argb: "FF0B4F6C" } };
  ws.mergeCells(2, 1, 2, n);
  ws.getCell(2, 1).value = opts.subtitle ?? `${new Date().toLocaleString()} · ${opts.rows.length}`;
  ws.getCell(2, 1).font = { italic: true, size: 10, color: { argb: "FF555555" } };
  const header = ws.getRow(3);
  opts.columns.forEach((c, i) => {
    const cell = header.getCell(i + 1);
    cell.value = c.header;
    cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0B4F6C" } };
    cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
  });
  header.height = 22;
  opts.rows.forEach((r, idx) => {
    const row = ws.addRow(opts.columns.map((c) => r[c.key] ?? ""));
    row.alignment = { vertical: "top", wrapText: true };
    if (idx % 2 === 1) row.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF1F7FA" } };
  });
  opts.columns.forEach((c, i) => {
    const longest = Math.max(c.header.length, ...opts.rows.map((r) => String(r[c.key] ?? "").length));
    ws.getColumn(i + 1).width = c.width ?? Math.min(60, Math.max(10, longest + 2));
  });
  ws.autoFilter = { from: { row: 3, column: 1 }, to: { row: 3, column: n } };
  const buf = await wb.xlsx.writeBuffer();
  downloadBlob(
    new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }),
    opts.filename,
  );
}

export const ACTION_LABELS: Record<string, { ar: string; en: string }> = {
  exploration_created: { ar: "إنشاء عملية استكشاف", en: "Exploration created" },
  linked_survey_created: { ar: "مسح مرتبط لنطاق مرشح", en: "Linked target survey" },
  exploration_updated: { ar: "تحديث عملية استكشاف", en: "Exploration updated" },
  exploration_deleted: { ar: "حذف عملية استكشاف", en: "Exploration deleted" },
  notes_updated: { ar: "تحديث الملاحظات الميدانية", en: "Field notes updated" },
  analysis_run: { ar: "تشغيل تحليل/مسح", en: "Analysis run" },
  ai_summary: { ar: "ملخص ذكاء اصطناعي", en: "AI summary" },
  report_downloaded: { ar: "تنزيل تقرير", en: "Report downloaded" },
  team_created: { ar: "إنشاء فريق", en: "Team created" },
  team_joined: { ar: "انضمام إلى فريق", en: "Joined team" },
};

export function actionLabel(a: string, ar: boolean) {
  const l = ACTION_LABELS[a];
  return l ? (ar ? l.ar : l.en) : a;
}

export function dayStart(d: string) {
  return d ? new Date(`${d}T00:00:00`).toISOString() : undefined;
}
export function dayEnd(d: string) {
  return d ? new Date(`${d}T23:59:59.999`).toISOString() : undefined;
}
