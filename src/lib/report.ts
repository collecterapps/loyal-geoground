import {
  AlignmentType,
  Document,
  HeadingLevel,
  ImageRun,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from "docx";
import type { AnalysisResult } from "@/lib/geo/types";
import { mapImageFn } from "@/lib/geo.functions";

const toolAr: Record<string, string> = {
  groundwater: "استكشاف المياه الجوفية",
  minerals: "استكشاف المعادن",
  energy: "استكشاف موارد الطاقة",
  archaeology: "المدن والمباني المدفونة",
};

function b64ToBytes(b64: string) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function h(text: string) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_2,
    bidirectional: true,
    alignment: AlignmentType.START,
    children: [new TextRun({ text, bold: true, rightToLeft: true })],
  });
}

function p(text: string, bold = false) {
  return new Paragraph({
    bidirectional: true,
    alignment: AlignmentType.START,
    children: [new TextRun({ text, bold, rightToLeft: true })],
  });
}

function cell(text: string, bold = false) {
  return new TableCell({
    children: [p(text, bold)],
    width: { size: 25, type: WidthType.PERCENTAGE },
  });
}

export async function buildExplorationDocx(opts: {
  result: AnalysisResult;
  code: string;
  title: string;
}): Promise<Blob> {
  const { result, code, title } = opts;

  let mapImage: Paragraph | null = null;
  try {
    const img = await mapImageFn({
      data: {
        latitude: result.latitude,
        longitude: result.longitude,
        radiusKm: result.radiusKm,
        width: 900,
        height: 620,
      },
    });
    if (img.base64) {
      mapImage = new Paragraph({
        alignment: AlignmentType.CENTER,
        children: [
          new ImageRun({ type: "png", data: b64ToBytes(img.base64), transformation: { width: 540, height: 372 } }),
        ],
      });
    }
  } catch {
    /* report is still generated without the map image */
  }

  const indicatorRows = [
    new TableRow({
      children: [cell("المؤشر", true), cell("القيمة", true), cell("الوزن", true), cell("الدرجة %", true)],
    }),
    ...result.indicators.map(
      (i) =>
        new TableRow({
          children: [
            cell(i.labelAr),
            cell(`${i.value}${i.unit ? " " + i.unit : ""}`),
            cell(`${Math.round(i.weight * 100)}%`),
            cell(`${Math.round(i.score * 100)}%`),
          ],
        }),
    ),
  ];

  const targetRows = [
    new TableRow({ children: [cell("الترتيب", true), cell("خط العرض", true), cell("خط الطول", true), cell("الدرجة / العمق", true)] }),
    ...result.targets.map(
      (t) =>
        new TableRow({
          children: [
            cell(`#${t.rank}`),
            cell(String(t.latitude)),
            cell(String(t.longitude)),
            cell(`${t.score}% · ${t.depthMinM ?? "-"}–${t.depthMaxM ?? "-"} م`),
          ],
        }),
    ),
  ];

  const doc = new Document({
    sections: [
      {
        properties: {},
        children: [
          new Paragraph({
            heading: HeadingLevel.TITLE,
            alignment: AlignmentType.CENTER,
            children: [new TextRun({ text: "Loyal GeoGround", bold: true })],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [new TextRun({ text: "تقرير عملية استكشاف عبر الأقمار الصناعية", rightToLeft: true })],
          }),
          p(""),
          h("بيانات عملية الاستكشاف"),
          p(`رقم العملية: ${code}`),
          p(`الموقع: ${title}`),
          p(`الأداة: ${toolAr[result.tool] ?? result.tool}`),
          p(`الإحداثيات: ${result.latitude}, ${result.longitude} — نطاق ${result.radiusKm} كم`),
          p(`تاريخ التحليل: ${new Date(result.generatedAt).toLocaleString("ar")}`),
          p(`درجة الإمكانية: ${result.potential}/100 — مستوى الثقة: ${result.confidence}%`),
          p(""),
          h("الخريطة الرئيسية للموقع"),
          mapImage ?? p("تعذّر إدراج صورة الخريطة في هذه النسخة."),
          p(""),
          h("ملخص النتائج"),
          p(result.summaryAr),
          p(""),
          p(result.summaryEn),
          p(""),
          h("المؤشرات المستخرجة"),
          new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: indicatorRows }),
          p(""),
          h("تقاطع الطبقات"),
          ...result.overlay.map((o) => p(`• ${o.nameAr}: ${o.value}`)),
          p(""),
          h("النطاقات المرشحة"),
          new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, rows: targetRows }),
          p(""),
          h("التوصيات الفنية"),
          ...result.recommendationsAr.map((r) => p(`• ${r}`)),
          p(""),
          h("مصادر البيانات"),
          ...result.sources.map((s) => p(`• ${s.name} — ${s.status === "ok" ? "متاح" : "غير متاح"}${s.detail ? ` (${s.detail})` : ""}`)),
          p(""),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            children: [new TextRun({ text: "© 2026 المهندس. كنعان الصالحي — Loyal GeoGround", rightToLeft: true })],
          }),
        ],
      },
    ],
  });

  return Packer.toBlob(doc);
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
