import {
  AlignmentType,
  BorderStyle,
  Document,
  ExternalHyperlink,
  Footer,
  HeadingLevel,
  ImageRun,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  VerticalAlign,
  WidthType,
} from "docx";
import type { AnalysisResult } from "@/lib/geo/types";
import { mapImageFn } from "@/lib/geo.functions";
import { MAP_LAYERS, LABELS_LAYER, CONFIDENCE_THRESHOLDS } from "@/lib/map-layers";
import logoUrl from "@/assets/logo.png";
import { supabase } from "@/integrations/supabase/client";

/** Google Earth web view centred on a coordinate. */
export function earthUrl(lat: number, lon: number) {
  return `https://earth.google.com/web/@${lat},${lon},600a,2500d,35y,0h,0t,0r`;
}

function kmBetween(aLat: number, aLon: number, bLat: number, bLon: number) {
  const r = Math.PI / 180;
  const s = Math.sin(((bLat - aLat) * r) / 2) ** 2 + Math.cos(aLat * r) * Math.cos(bLat * r) * Math.sin(((bLon - aLon) * r) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(s)));
}

/** Current user's uploaded avatar (camera/gallery) as bytes, or null. */
async function fetchAvatar(): Promise<{ bytes: Uint8Array; ext: "png" | "jpg" } | null> {
  try {
    const { data: u } = await supabase.auth.getUser();
    if (!u.user) return null;
    const { data } = await supabase.from("profiles").select("avatar_url").eq("id", u.user.id).maybeSingle();
    const path = data?.avatar_url;
    if (!path) return null;
    let url = path;
    if (!path.startsWith("http")) {
      const { data: s } = await supabase.storage.from("avatars").createSignedUrl(path, 600);
      if (!s?.signedUrl) return null;
      url = s.signedUrl;
    }
    const res = await fetch(url);
    if (!res.ok) return null;
    const bytes = new Uint8Array(await res.arrayBuffer());
    const ext = bytes[0] === 0x89 && bytes[1] === 0x50 ? "png" : bytes[0] === 0xff && bytes[1] === 0xd8 ? "jpg" : null;
    return ext ? { bytes, ext } : null;
  } catch {
    return null;
  }
}

function linkCell(text: string, url: string) {
  return new TableCell({
    verticalAlign: VerticalAlign.CENTER,
    shading: { type: ShadingType.CLEAR, fill: SNOW, color: "auto" },
    margins: { top: 60, bottom: 60, left: 80, right: 80 },
    borders: {
      top: { style: BorderStyle.SINGLE, size: 4, color: SKY },
      bottom: { style: BorderStyle.SINGLE, size: 4, color: SKY },
      left: { style: BorderStyle.SINGLE, size: 4, color: SKY },
      right: { style: BorderStyle.SINGLE, size: 4, color: SKY },
    },
    width: { size: 25, type: WidthType.PERCENTAGE },
    children: [
      new Paragraph({
        alignment: AlignmentType.CENTER,
        children: [new ExternalHyperlink({ link: url, children: [new TextRun({ text, style: "Hyperlink", color: SKY_DEEP, underline: {} })] })],
      }),
    ],
  });
}


export const APP_URL = "https://loyal-geoground.lovable.app";
export const APP_NAME = "Loyal GeoGround";

/* Sky Blue / Snow White palette used across both export formats */
const SKY = "0EA5E9";
const SKY_DEEP = "0369A1";
const SKY_SOFT = "E0F2FE";
const SNOW = "F8FBFF";
const INK = "0F2942";

const toolAr: Record<string, string> = {
  groundwater: "استكشاف المياه الجوفية",
  minerals: "استكشاف المعادن",
  energy: "استكشاف موارد الطاقة",
  archaeology: "المدن والمباني المدفونة",
  caves: "استكشاف الكهوف والأنفاق",
  leaks: "كشف التسريبات تحت الأرض",
};

const NEARBY_GROUPS_AR: { key: string; ar: string }[] = [
  { key: "water", ar: "الآبار والسدود ومصادر المياه" },
  { key: "mining", ar: "المحاجر والمناجم" },
  { key: "energy", ar: "منشآت وشركات استغلال موارد الطاقة" },
  { key: "heritage", ar: "المواقع والمدن الأثرية" },
  { key: "caves", ar: "الكهوف والأنفاق" },
];


function b64ToBytes(b64: string) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function fetchLogoBytes(): Promise<Uint8Array | null> {
  try {
    const res = await fetch(logoUrl);
    if (!res.ok) return null;
    return new Uint8Array(await res.arrayBuffer());
  } catch {
    return null;
  }
}

/* ----------------------------- DOCX ------------------------------ */

function h(text: string) {
  return new Paragraph({
    heading: HeadingLevel.HEADING_2,
    bidirectional: true,
    alignment: AlignmentType.CENTER,
    spacing: { before: 240, after: 120 },
    shading: { type: ShadingType.CLEAR, fill: SKY_SOFT, color: "auto" },
    children: [new TextRun({ text, bold: true, rightToLeft: true, color: SKY_DEEP, size: 26 })],
  });
}

function p(text: string, bold = false, align: (typeof AlignmentType)[keyof typeof AlignmentType] = AlignmentType.CENTER) {
  return new Paragraph({
    bidirectional: true,
    alignment: align,
    spacing: { after: 80 },
    children: [new TextRun({ text, bold, rightToLeft: true, color: INK })],
  });
}

function cell(text: string, bold = false, header = false) {
  return new TableCell({
    verticalAlign: VerticalAlign.CENTER,
    shading: { type: ShadingType.CLEAR, fill: header ? SKY : SNOW, color: "auto" },
    margins: { top: 60, bottom: 60, left: 80, right: 80 },
    borders: {
      top: { style: BorderStyle.SINGLE, size: 4, color: SKY },
      bottom: { style: BorderStyle.SINGLE, size: 4, color: SKY },
      left: { style: BorderStyle.SINGLE, size: 4, color: SKY },
      right: { style: BorderStyle.SINGLE, size: 4, color: SKY },
    },
    children: [
      new Paragraph({
        bidirectional: true,
        alignment: AlignmentType.CENTER,
        children: [new TextRun({ text, bold: bold || header, rightToLeft: true, color: header ? "FFFFFF" : INK })],
      }),
    ],
    width: { size: 25, type: WidthType.PERCENTAGE },
  });
}

export async function buildExplorationDocx(opts: { result: AnalysisResult; code: string; title: string }): Promise<Blob> {
  const { result, code, title } = opts;

  const [mapImg, logoBytes, avatar] = await Promise.all([
    mapImageFn({
      data: { latitude: result.latitude, longitude: result.longitude, radiusKm: result.radiusKm, width: 900, height: 620 },
    }).catch(() => ({ base64: null as string | null })),
    fetchLogoBytes(),
    fetchAvatar(),
  ]);

  const avatarPara = avatar
    ? new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { before: 120, after: 60 },
        children: [new ImageRun({ type: avatar.ext, data: avatar.bytes, transformation: { width: 72, height: 72 } })],
      })
    : null;

  const mapImage = mapImg.base64
    ? new Paragraph({
        alignment: AlignmentType.CENTER,
        children: [new ImageRun({ type: "png", data: b64ToBytes(mapImg.base64), transformation: { width: 540, height: 372 } })],
      })
    : null;

  const logoPara = logoBytes
    ? new Paragraph({
        alignment: AlignmentType.CENTER,
        children: [new ImageRun({ type: "png", data: logoBytes, transformation: { width: 92, height: 92 } })],
      })
    : null;

  const indicatorRows = [
    new TableRow({
      tableHeader: true,
      children: [cell("المؤشر", true, true), cell("القيمة", true, true), cell("الوزن", true, true), cell("الدرجة %", true, true)],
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
    new TableRow({
      tableHeader: true,
      children: [cell("الترتيب / الدرجة", true, true), cell("الإحداثيات", true, true), cell("البعد عن المركز / العمق", true, true), cell("خريطة Google Earth", true, true)],
    }),
    ...result.targets.map(
      (t) =>
        new TableRow({
          children: [
            cell(`#${t.rank} · ${t.score}%`),
            cell(`${t.latitude}, ${t.longitude}`),
            cell(`${kmBetween(result.latitude, result.longitude, t.latitude, t.longitude).toFixed(2)} كم · ${t.depthMinM ?? "-"}–${t.depthMaxM ?? "-"} م`),
            linkCell("فتح في Google Earth", earthUrl(t.latitude, t.longitude)),
          ],
        }),
    ),
    new TableRow({
      children: [
        cell("مركز الاستكشاف", true),
        cell(`${result.latitude}, ${result.longitude}`),
        cell(`نصف القطر ${result.radiusKm} كم`),
        linkCell("فتح في Google Earth", earthUrl(result.latitude, result.longitude)),
      ],
    }),
  ];

  const eventRows = (result.events ?? []).length
    ? [
        new TableRow({
          tableHeader: true,
          children: [cell("الخطوة", true, true), cell("الحالة", true, true), cell("الرسالة", true, true), cell("الزمن (ث)", true, true)],
        }),
        ...(result.events ?? []).map(
          (e) =>
            new TableRow({
              children: [cell(e.step), cell(e.status), cell(e.messageAr.slice(0, 140)), cell((e.ms / 1000).toFixed(1))],
            }),
        ),
      ]
    : [];

  const layerRows = [
    new TableRow({
      tableHeader: true,
      children: [cell("الطبقة", true, true), cell("المزوّد", true, true), cell("الوصف", true, true), cell("الاستخدام في التحليل", true, true)],
    }),
    ...MAP_LAYERS.map(
      (l) =>
        new TableRow({
          children: [cell(l.ar), cell(l.provider), cell(l.descAr), cell(l.useAr)],
        }),
    ),
    new TableRow({
      children: [cell(LABELS_LAYER.ar), cell(LABELS_LAYER.provider), cell(LABELS_LAYER.descAr), cell("طبقة مرجعية فوق الطبقة الأساسية")],
    }),
  ];


  const nearbyRows = (result.nearby ?? []).length
    ? [
        new TableRow({
          tableHeader: true,
          children: [cell("الفئة", true, true), cell("الاسم", true, true), cell("النوع / الإحداثيات", true, true), cell("المسافة / الموقع", true, true)],
        }),
        ...NEARBY_GROUPS_AR.flatMap((g) =>
          (result.nearby ?? [])
            .filter((f) => f.category === g.key)
            .slice(0, 20)
            .map(
              (f) =>
                new TableRow({
                  children: [
                    cell(g.ar),
                    cell(f.name),
                    cell(`${f.kindAr} — ${f.latitude}, ${f.longitude}`),
                    cell(`${f.distanceKm} كم · ${f.inArea ? "داخل نطاق الاستكشاف" : "قريب من الموقع"}`),
                  ],
                }),
            ),
        ),
      ]
    : [];

  const layerLegendRows = [
    new TableRow({
      tableHeader: true,
      children: [cell("الرمز اللوني", true, true), cell("الدلالة", true, true), cell("Meaning", true, true), cell("—", true, true)],
    }),
    ...CONFIDENCE_THRESHOLDS.map(
      (c) => new TableRow({ children: [cell(c.color), cell(c.ar), cell(c.en), cell("—")] }),
    ),
  ];

  const doc = new Document({

    sections: [
      {
        properties: {},
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [new TextRun({ text: `${APP_NAME} — ${APP_URL}`, color: SKY_DEEP, size: 18 })],
              }),
            ],
          }),
        },
        children: [
          ...(logoPara ? [logoPara] : []),
          new Paragraph({
            heading: HeadingLevel.TITLE,
            alignment: AlignmentType.CENTER,
            children: [new TextRun({ text: APP_NAME, bold: true, color: SKY_DEEP, size: 44 })],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 200 },
            children: [new TextRun({ text: "تقرير عملية استكشاف عبر الأقمار الصناعية", rightToLeft: true, color: INK })],
          }),
          ...(avatarPara ? [avatarPara, p("صاحب الحساب المُعِدّ للتقرير")] : []),
          h("بيانات عملية الاستكشاف"),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            alignment: AlignmentType.CENTER,
            rows: [
              new TableRow({ children: [cell("رقم العملية", true, true), cell(code), cell("الأداة", true, true), cell(toolAr[result.tool] ?? result.tool)] }),
              new TableRow({ children: [cell("الموقع", true, true), cell(title), cell("النطاق", true, true), cell(`${result.radiusKm} كم`)] }),
              new TableRow({
                children: [
                  cell("الإحداثيات", true, true),
                  cell(`${result.latitude}, ${result.longitude}`),
                  cell("تاريخ التحليل", true, true),
                  cell(new Date(result.generatedAt).toLocaleString("ar")),
                ],
              }),
              new TableRow({
                children: [cell("درجة الإمكانية", true, true), cell(`${result.potential}/100`), cell("مستوى الثقة", true, true), cell(`${result.confidence}%`)],
              }),
            ],
          }),
          h("الخريطة الرئيسية للموقع"),
          mapImage ?? p("تعذّر إدراج صورة الخريطة في هذه النسخة."),
          h("ملخص النتائج"),
          p(result.summaryAr),
          p(result.summaryEn),
          h("المؤشرات المستخرجة"),
          new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, alignment: AlignmentType.CENTER, rows: indicatorRows }),
          h("تقاطع الطبقات"),
          ...result.overlay.map((o) => p(`${o.nameAr}: ${o.value}`)),
          h("النطاقات المرشحة والنتائج المكانية"),
          new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, alignment: AlignmentType.CENTER, rows: targetRows }),
          ...(nearbyRows.length
            ? [
                h("المنشآت والمواقع داخل نطاق الاستكشاف والقريبة منه"),
                p("يشمل الجدول الآبار والسدود، المحاجر والمناجم، منشآت وشركات الطاقة، المواقع والمدن الأثرية، والكهوف والأنفاق."),
                new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, alignment: AlignmentType.CENTER, rows: nearbyRows }),
              ]
            : [h("المنشآت والمواقع المحيطة"), p(result.nearbyError ? `تعذّر جلب البيانات: ${result.nearbyError}` : "لم تُرصد منشآت أو مواقع مسجّلة ضمن نطاق البحث.")]),
          h("التوصيات الفنية"),
          ...result.recommendationsAr.map((r) => p(`• ${r}`)),
          h("كتالوج طبقات الخريطة المستخدمة"),
          new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, alignment: AlignmentType.CENTER, rows: layerRows }),
          h("مفتاح ألوان درجات الإمكانية على الخريطة"),
          new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, alignment: AlignmentType.CENTER, rows: layerLegendRows }),
          h("مصادر البيانات"),


          ...result.sources.map((s) => p(`• ${s.name} — ${s.status === "ok" ? "متاح" : "غير متاح"}${s.detail ? ` (${s.detail})` : ""}`)),
          ...(eventRows.length
            ? [h("سجل أحداث المعالجة"), new Table({ width: { size: 100, type: WidthType.PERCENTAGE }, alignment: AlignmentType.CENTER, rows: eventRows })]
            : []),
          h("عن المنصة"),
          p(`${APP_NAME} — ${APP_URL}`, true),
          p("© 2026 المهندس. كنعان الصالحي"),
        ],
      },
    ],
  });

  return Packer.toBlob(doc);
}

/* ----------------------------- XLSX ------------------------------ */

export async function buildExplorationXlsx(opts: { result: AnalysisResult; code: string; title: string }): Promise<Blob> {
  const { result, code, title } = opts;
  const ExcelJS = (await import("exceljs")).default;
  const wb = new ExcelJS.Workbook();
  wb.creator = APP_NAME;
  wb.created = new Date();

  const ws = wb.addWorksheet("تقرير الاستكشاف", {
    views: [{ rightToLeft: true, showGridLines: false }],
    properties: { defaultRowHeight: 20 },
  });
  ws.columns = [{ width: 26 }, { width: 26 }, { width: 24 }, { width: 24 }];

  const [logo, avatar] = await Promise.all([fetchLogoBytes(), fetchAvatar()]);
  if (logo) {
    const imgId = wb.addImage({ buffer: logo.buffer as ArrayBuffer, extension: "png" });
    ws.addImage(imgId, { tl: { col: 0.2, row: 0.2 }, ext: { width: 74, height: 74 } });
  }
  if (avatar) {
    const avId = wb.addImage({ buffer: avatar.bytes.buffer as ArrayBuffer, extension: avatar.ext === "jpg" ? "jpeg" : "png" });
    ws.addImage(avId, { tl: { col: 3.55, row: 0.2 }, ext: { width: 66, height: 66 } });
  }

  const fill = (row: number, from: number, to: number, color: string) => {
    for (let c = from; c <= to; c++) {
      ws.getCell(row, c).fill = { type: "pattern", pattern: "solid", fgColor: { argb: `FF${color}` } };
    }
  };
  const center = (row: number) => {
    ws.getRow(row).eachCell((c) => {
      c.alignment = { horizontal: "center", vertical: "middle", wrapText: true, readingOrder: "rtl" };
    });
  };
  const bordered = (row: number, cols = 4) => {
    for (let c = 1; c <= cols; c++) {
      ws.getCell(row, c).border = {
        top: { style: "thin", color: { argb: `FF${SKY}` } },
        bottom: { style: "thin", color: { argb: `FF${SKY}` } },
        left: { style: "thin", color: { argb: `FF${SKY}` } },
        right: { style: "thin", color: { argb: `FF${SKY}` } },
      };
    }
  };

  const titleRow = ws.addRow([APP_NAME]);
  ws.mergeCells(titleRow.number, 1, titleRow.number, 4);
  ws.getRow(titleRow.number).height = 58;
  ws.getCell(titleRow.number, 1).font = { bold: true, size: 22, color: { argb: `FF${SKY_DEEP}` } };
  fill(titleRow.number, 1, 4, SKY_SOFT);
  center(titleRow.number);

  const subRow = ws.addRow(["تقرير المسح والتحليل عبر الأقمار الصناعية"]);
  ws.mergeCells(subRow.number, 1, subRow.number, 4);
  ws.getCell(subRow.number, 1).font = { bold: true, size: 12, color: { argb: `FF${INK}` } };
  fill(subRow.number, 1, 4, SNOW);
  center(subRow.number);

  const linkRow = ws.addRow([APP_URL]);
  ws.mergeCells(linkRow.number, 1, linkRow.number, 4);
  ws.getCell(linkRow.number, 1).value = { text: APP_URL, hyperlink: APP_URL };
  ws.getCell(linkRow.number, 1).font = { color: { argb: `FF${SKY_DEEP}` }, underline: true, size: 11 };
  center(linkRow.number);
  ws.addRow([]);

  const section = (label: string) => {
    const r = ws.addRow([label]);
    ws.mergeCells(r.number, 1, r.number, 4);
    ws.getCell(r.number, 1).font = { bold: true, size: 13, color: { argb: "FFFFFFFF" } };
    fill(r.number, 1, 4, SKY);
    center(r.number);
    ws.getRow(r.number).height = 26;
  };
  const dataRow = (values: (string | number)[], header = false) => {
    const r = ws.addRow(values);
    fill(r.number, 1, 4, header ? SKY_SOFT : SNOW);
    if (header) ws.getRow(r.number).font = { bold: true, color: { argb: `FF${SKY_DEEP}` } };
    center(r.number);
    bordered(r.number);
    return r;
  };

  section("بيانات عملية الاستكشاف");
  dataRow(["رقم العملية", code, "الأداة", toolAr[result.tool] ?? result.tool]);
  dataRow(["الموقع", title, "النطاق (كم)", result.radiusKm]);
  dataRow(["خط العرض", result.latitude, "خط الطول", result.longitude]);
  dataRow(["درجة الإمكانية", `${result.potential}/100`, "مستوى الثقة", `${result.confidence}%`]);
  dataRow(["تاريخ التحليل", new Date(result.generatedAt).toLocaleString("ar"), "الرابط", APP_URL]);
  ws.addRow([]);

  section("ملخص النتائج");
  const sumRow = ws.addRow([result.summaryAr]);
  ws.mergeCells(sumRow.number, 1, sumRow.number, 4);
  ws.getRow(sumRow.number).height = 90;
  fill(sumRow.number, 1, 4, SNOW);
  center(sumRow.number);
  bordered(sumRow.number);
  ws.addRow([]);

  section("المؤشرات المستخرجة");
  dataRow(["المؤشر", "القيمة", "الوزن", "الدرجة %"], true);
  for (const i of result.indicators) {
    dataRow([i.labelAr, `${i.value}${i.unit ? " " + i.unit : ""}`, `${Math.round(i.weight * 100)}%`, `${Math.round(i.score * 100)}%`]);
  }
  ws.addRow([]);

  section("تقاطع الطبقات");
  dataRow(["الطبقة", "القيمة", "الطبقة (EN)", "—"], true);
  for (const o of result.overlay) dataRow([o.nameAr, o.value, o.nameEn, "—"]);
  ws.addRow([]);

  section("النطاقات المرشحة والنتائج المكانية");
  dataRow(["الترتيب / الدرجة", "الإحداثيات", "البعد عن المركز / العمق", "خريطة Google Earth"], true);
  const linkRowX = (vals: string[], lat: number, lon: number) => {
    const r = dataRow([...vals, "فتح في Google Earth"]);
    const c = ws.getCell(r.number, 4);
    c.value = { text: "فتح في Google Earth", hyperlink: earthUrl(lat, lon) };
    c.font = { color: { argb: `FF${SKY_DEEP}` }, underline: true };
  };
  for (const t of result.targets) {
    linkRowX(
      [`#${t.rank} · ${t.score}%`, `${t.latitude}, ${t.longitude}`, `${kmBetween(result.latitude, result.longitude, t.latitude, t.longitude).toFixed(2)} كم · ${t.depthMinM ?? "-"}–${t.depthMaxM ?? "-"} م`],
      t.latitude,
      t.longitude,
    );
  }
  linkRowX(["مركز الاستكشاف", `${result.latitude}, ${result.longitude}`, `نصف القطر ${result.radiusKm} كم`], result.latitude, result.longitude);
  ws.addRow([]);

  section("المنشآت والمواقع داخل نطاق الاستكشاف والقريبة منه");
  dataRow(["الفئة", "الاسم", "النوع / الإحداثيات", "المسافة / الموقع"], true);
  if ((result.nearby ?? []).length) {
    for (const g of NEARBY_GROUPS_AR) {
      for (const f of (result.nearby ?? []).filter((x) => x.category === g.key).slice(0, 30)) {
        dataRow([g.ar, f.name, `${f.kindAr} — ${f.latitude}, ${f.longitude}`, `${f.distanceKm} كم · ${f.inArea ? "داخل النطاق" : "قريب من الموقع"}`]);
      }
    }
  } else {
    dataRow(["—", result.nearbyError ? `تعذّر جلب البيانات: ${result.nearbyError}` : "لا توجد منشآت مسجّلة ضمن نطاق البحث", "—", "—"]);
  }
  ws.addRow([]);

  section("التوصيات الفنية");
  for (const r of result.recommendationsAr) {
    const row = ws.addRow([r]);
    ws.mergeCells(row.number, 1, row.number, 4);
    fill(row.number, 1, 4, SNOW);
    center(row.number);
    bordered(row.number);
  }
  ws.addRow([]);

  section("كتالوج طبقات الخريطة المستخدمة");
  dataRow(["الطبقة", "المزوّد", "الوصف", "الاستخدام في التحليل"], true);
  for (const l of MAP_LAYERS) dataRow([l.ar, l.provider, l.descAr, l.useAr]);
  dataRow([LABELS_LAYER.ar, LABELS_LAYER.provider, LABELS_LAYER.descAr, "طبقة مرجعية فوق الطبقة الأساسية"]);
  ws.addRow([]);

  section("مفتاح ألوان درجات الإمكانية على الخريطة");
  dataRow(["الرمز اللوني", "الدلالة", "Meaning", "—"], true);
  for (const c of CONFIDENCE_THRESHOLDS) dataRow([c.color, c.ar, c.en, "—"]);
  ws.addRow([]);




  section("مصادر البيانات وسجل الأحداث");
  dataRow(["المصدر", "الحالة", "التفاصيل", "—"], true);
  for (const s of result.sources) dataRow([s.name, s.status === "ok" ? "متاح" : "غير متاح", (s.detail ?? "—").slice(0, 180), "—"]);
  for (const e of result.events ?? []) dataRow([e.step, e.status, e.messageAr.slice(0, 180), `${(e.ms / 1000).toFixed(1)} ث`]);

  ws.addRow([]);
  const foot = ws.addRow([`© 2026 المهندس. كنعان الصالحي — ${APP_NAME}`]);
  ws.mergeCells(foot.number, 1, foot.number, 4);
  fill(foot.number, 1, 4, SKY_SOFT);
  ws.getCell(foot.number, 1).font = { bold: true, color: { argb: `FF${SKY_DEEP}` } };
  center(foot.number);

  /* Auto-fit column widths from the longest unmerged cell in each column, then auto-size row heights. */
  for (let c = 1; c <= 4; c++) {
    let widest = 14;
    ws.eachRow((row) => {
      const value = row.getCell(c).value;
      const text =
        value == null ? "" : typeof value === "object" && "text" in value ? String(value.text) : String(value);
      if (text.length && text.length < 220) widest = Math.max(widest, Math.min(46, text.length + 4));
    });
    ws.getColumn(c).width = widest;
  }
  ws.eachRow((row) => {
    const longest = Math.max(
      ...[1, 2, 3, 4].map((c) => {
        const v = row.getCell(c).value;
        return v == null ? 0 : String(typeof v === "object" && "text" in v ? v.text : v).length;
      }),
    );
    const width = ws.getColumn(1).width ?? 26;
    const lines = Math.max(1, Math.ceil(longest / width));
    if (!row.height || row.height < lines * 18) row.height = Math.min(140, Math.max(20, lines * 18));
  });


  const buf = await wb.xlsx.writeBuffer();
  return new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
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
