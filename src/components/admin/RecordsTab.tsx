import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { adminRecordsFn } from "@/lib/admin.functions";
import { toast } from "sonner";
import { Download, Loader2, Search } from "lucide-react";

type Row = Record<string, string | number | null>;

export function RecordsTab({ kind, ar }: { kind: "explorations" | "activity"; ar: boolean }) {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [email, setEmail] = useState("");
  const [rows, setRows] = useState<Row[] | null>(null);
  const [busy, setBusy] = useState(false);

  const cols: [string, string][] = [
    ["name", ar ? "اسم الحساب" : "Account name"],
    ["email", ar ? "البريد" : "Email"],
    ["action", kind === "explorations" ? (ar ? "الأداة" : "Tool") : ar ? "نوع العملية" : "Operation"],
    ["title", kind === "explorations" ? (ar ? "العنوان" : "Title") : ar ? "العنصر" : "Entity"],
    ["site", ar ? "منطقة المسح" : "Survey area"],
    ["latitude", ar ? "خط العرض" : "Latitude"],
    ["longitude", ar ? "خط الطول" : "Longitude"],
    ["created_at", ar ? "التاريخ والوقت" : "Date & time"],
    ["notes", ar ? "الملاحظات" : "Notes"],
  ];

  const load = async () => {
    setBusy(true);
    try {
      const r = await adminRecordsFn({ data: { kind, ...(from ? { from } : {}), ...(to ? { to } : {}), ...(email ? { email } : {}) } });
      setRows(r.rows);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const fmt = (k: string, v: string | number | null | undefined) =>
    v == null ? "" : k === "created_at" ? new Date(String(v)).toLocaleString(ar ? "ar" : "en") : String(v);

  const exportXlsx = async () => {
    if (!rows?.length) return;
    const ExcelJS = (await import("exceljs")).default;
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet(kind === "explorations" ? "Explorations" : "Activity", { views: [{ rightToLeft: ar, state: "frozen", ySplit: 1 }] });
    ws.columns = cols.map(([k, h]) => ({ header: h, key: k, width: Math.min(50, Math.max(h.length + 4, ...rows.map((r) => fmt(k, r[k]).length + 2))) }));
    rows.forEach((r) => ws.addRow(Object.fromEntries(cols.map(([k]) => [k, k === "latitude" || k === "longitude" ? r[k] : fmt(k, r[k])]))));
    ws.getRow(1).font = { bold: true, color: { argb: "FFFFFFFF" } };
    ws.getRow(1).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1F4E3D" } };
    ws.autoFilter = { from: "A1", to: { row: 1, column: cols.length } };
    const buf = await wb.xlsx.writeBuffer();
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([buf]));
    a.download = `${kind}-${from || "all"}-${to || "now"}${email ? "-" + email : ""}.xlsx`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <Card className="mt-3">
      <CardContent className="space-y-3 p-4">
        <div className="grid gap-2 sm:grid-cols-4">
          <div><Label className="text-xs">{ar ? "من تاريخ" : "From"}</Label><Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></div>
          <div><Label className="text-xs">{ar ? "إلى تاريخ" : "To"}</Label><Input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></div>
          <div><Label className="text-xs">{ar ? "بريد المستخدم (اختياري)" : "User email (optional)"}</Label><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
          <div className="flex items-end gap-2">
            <Button size="sm" onClick={load} disabled={busy}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}{ar ? "عرض" : "Show"}</Button>
            <Button size="sm" variant="outline" onClick={exportXlsx} disabled={!rows?.length}><Download className="h-4 w-4" />Excel</Button>
          </div>
        </div>
        {rows && <p className="text-xs text-muted-foreground">{ar ? `عدد السجلات: ${rows.length}` : `${rows.length} records`}</p>}
        {rows && rows.length > 0 && (
          <div className="max-h-[60vh] overflow-auto rounded border border-border">
            <table className="w-full text-xs">
              <thead className="sticky top-0 bg-muted"><tr>{cols.map(([k, h]) => <th key={k} className="whitespace-nowrap p-2 text-start">{h}</th>)}</tr></thead>
              <tbody>{rows.map((r, i) => (
                <tr key={i} className="border-t border-border">{cols.map(([k]) => <td key={k} className="max-w-[16rem] break-words p-2">{fmt(k, r[k])}</td>)}</tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
