import { createFileRoute, Link } from "@tanstack/react-router";
import { AppShell } from "@/components/layout/AppShell";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { useI18n, useT } from "@/lib/i18n";

const faq = [
  {
    qAr: "كيف أبدأ أول عملية استكشاف؟",
    qEn: "How do I start my first exploration?",
    aAr: "اختر أداة الاستكشاف المناسبة، ابحث عن اسم المنطقة أو انقر على الخريطة لتحديد الإحداثيات، حدّد نطاق المسح بالكيلومتر، ثم اضغط «تشغيل المسح والتحليل».",
    aEn: "Pick the exploration tool, search the area name or click the map to set coordinates, choose the survey radius in km, then press ‘Run survey & analysis’.",
  },
  {
    qAr: "لماذا تظهر رسالة تعذّر جلب نموذج الارتفاع الرقمي؟",
    qEn: "Why do I see a digital elevation model error?",
    aAr: "بعض مزوّدي بيانات الارتفاع يفرضون حداً يومياً للطلبات. تقوم المنصة تلقائياً بإعادة المحاولة مع تأجيل تدريجي ثم التحوّل إلى مصدر بديل (SRTM/ASTER/Open-Elevation) ويظهر ذلك في سجل الأحداث.",
    aEn: "Some elevation providers enforce a daily request limit. The platform retries with backoff then switches to a fallback source (SRTM/ASTER/Open-Elevation), shown in the event log.",
  },
  {
    qAr: "ما معنى 401 invalid_client في معالجة Sentinel؟",
    qEn: "What does 401 invalid_client mean for Sentinel?",
    aAr: "يعني أن مفاتيح Sentinel Hub غير صحيحة أو منتهية الصلاحية. يمكن للمشرف تحديثها من لوحة التحكم » تبويب مفاتيح Sentinel Hub مع زر الاختبار.",
    aEn: "Your Sentinel Hub keys are wrong or expired. An admin can update them in Dashboard » Sentinel Hub keys, with a built-in test button.",
  },
  {
    qAr: "أين تُحفظ نتائج الاستكشاف؟",
    qEn: "Where are exploration results stored?",
    aAr: "تُحفظ في قاعدة بيانات PostgreSQL برقم تعريف فريد لكل عملية، مع الطبقات والمؤشرات والنطاقات المرشحة، ويمكن استرجاعها من صفحة التقارير.",
    aEn: "In a PostgreSQL database under a unique exploration ID, together with layers, indicators and candidate targets — retrievable from the Reports page.",
  },
  {
    qAr: "كيف أنزّل التقرير؟",
    qEn: "How do I download the report?",
    aAr: "افتح عملية الاستكشاف من التقارير ثم اختر DOCX أو XLSX؛ يتضمن التقرير الخرائط والطبقات والمؤشرات والتوصيات.",
    aEn: "Open the exploration from Reports and choose DOCX or XLSX; the report includes maps, layers, indicators and recommendations.",
  },
  {
    qAr: "نسيت كلمة المرور، ماذا أفعل؟",
    qEn: "I forgot my password — what now?",
    aAr: "من واجهة تسجيل الدخول اضغط «نسيت كلمة المرور؟» وأدخل بريدك؛ سيصلك رابط إعادة التعيين مع رسالة تأكيد واضحة.",
    aEn: "On the sign-in screen press ‘Forgot password?’ and enter your email; a reset link is sent with a clear confirmation message.",
  },
];

const LD = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: faq.map((f) => ({
    "@type": "Question",
    name: f.qAr,
    acceptedAnswer: { "@type": "Answer", text: f.aAr },
  })),
};

export const Route = createFileRoute("/support")({
  head: () => ({
    meta: [
      { title: "الدعم والمساعدة — Loyal GeoGround" },
      {
        name: "description",
        content: "أسئلة شائعة ودليل استخدام منصة Loyal GeoGround: تشغيل المسح، مصادر البيانات البديلة، حفظ النتائج وتنزيل التقارير.",
      },
      { property: "og:title", content: "Support & help — Loyal GeoGround" },
      { property: "og:description", content: "FAQ and usage guide for the Loyal GeoGround platform." },
    ],
    scripts: [{ type: "application/ld+json", children: JSON.stringify(LD) }],
  }),
  component: SupportPage,
});

function SupportPage() {
  const t = useT();
  const { lang } = useI18n();
  const ar = lang === "ar";
  return (
    <AppShell>
      <h1 className="text-2xl font-extrabold">{t("support")}</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        {ar ? "إجابات سريعة لأكثر الأسئلة تكراراً حول استخدام المنصة." : "Quick answers to the most common questions."}
      </p>

      <Card className="mt-4">
        <CardContent className="p-3 sm:p-5">
          <Accordion type="single" collapsible>
            {faq.map((f, i) => (
              <AccordionItem key={i} value={`q${i}`}>
                <AccordionTrigger className="text-start text-sm font-semibold">{ar ? f.qAr : f.qEn}</AccordionTrigger>
                <AccordionContent className="text-sm leading-7 text-muted-foreground">{ar ? f.aAr : f.aEn}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </CardContent>
      </Card>

      <Card className="mt-4">
        <CardContent className="flex flex-wrap items-center justify-between gap-3 p-5">
          <p className="text-sm font-medium">{ar ? "لم تجد إجابتك؟" : "Didn't find your answer?"}</p>
          <Link to="/contact">
            <Button className="rounded-full px-6">{t("contact")}</Button>
          </Link>
        </CardContent>
      </Card>
    </AppShell>
  );
}
