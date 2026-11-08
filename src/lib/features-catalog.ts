import {
  Droplets, Gem, Flame, Landmark, Mountain, Waves, Map, Satellite, FileDown, Users,
  Brain, ShieldCheck, Layers, Database, Languages, Smartphone, type LucideIcon,
} from "lucide-react";

export type Feature = {
  icon: LucideIcon;
  ar: string; en: string;
  problemAr: string; problemEn: string;
  solutionAr: string; solutionEn: string;
  edgeAr: string; edgeEn: string;
  tool?: string;
};
export type FeatureGroup = { id: string; ar: string; en: string; items: Feature[] };

export const FEATURE_GROUPS: FeatureGroup[] = [
  {
    id: "exploration", ar: "أدوات الاستكشاف", en: "Exploration tools",
    items: [
      { icon: Droplets, tool: "groundwater", ar: "استكشاف المياه الجوفية", en: "Groundwater exploration",
        problemAr: "حفر آبار جافة مكلف ويستنزف الوقت.", problemEn: "Dry wells are costly and waste time.",
        solutionAr: "دمج مؤشرات الرطوبة والنبات والصدوع والتضاريس لترتيب مواقع الحفر المرشحة.", solutionEn: "Combines moisture, vegetation, faults and terrain to rank drilling sites.",
        edgeAr: "ترتيب مواقع مع تقدير العمق قبل أي مسح ميداني.", edgeEn: "Ranked sites with depth estimates before any field visit." },
      { icon: Gem, tool: "minerals", ar: "استكشاف المعادن", en: "Mineral exploration",
        problemAr: "المسوحات الميدانية الأولية واسعة وبطيئة.", problemEn: "Early field surveys are broad and slow.",
        solutionAr: "نسب نطاقات طيفية لرصد التحولات الحرارية المائية وأكاسيد الحديد.", solutionEn: "Spectral band ratios highlight alteration and iron oxides.",
        edgeAr: "تضييق منطقة البحث من مئات الكيلومترات إلى أهداف محددة.", edgeEn: "Narrows hundreds of km² down to specific targets." },
      { icon: Flame, tool: "energy", ar: "مصادر الطاقة", en: "Energy resources",
        problemAr: "صعوبة تحديد الشواذ الحرارية والتراكيب الجيولوجية.", problemEn: "Thermal anomalies and structures are hard to spot.",
        solutionAr: "تحليل حرارة السطح والتراكيب الخطية ونماذج الارتفاع.", solutionEn: "Analyses surface temperature, lineaments and elevation.",
        edgeAr: "فرز أولي سريع قبل الاستثمار في المسح الزلزالي.", edgeEn: "Fast screening before investing in seismic surveys." },
      { icon: Landmark, tool: "archaeology", ar: "المدن والمنشآت المدفونة", en: "Buried cities & structures",
        problemAr: "المواقع الأثرية مخفية تحت الرمال والتربة.", problemEn: "Sites hide beneath sand and soil.",
        solutionAr: "رصد علامات المحاصيل والتربة والأنماط الهندسية والرادار.", solutionEn: "Detects crop/soil marks, geometric patterns and radar returns.",
        edgeAr: "كشف غير جائر يحمي الموقع قبل التنقيب.", edgeEn: "Non-invasive detection that protects the site." },
      { icon: Mountain, tool: "caves", ar: "الكهوف والفراغات", en: "Caves & voids",
        problemAr: "الفراغات تحت السطحية خطر على البناء والطرق.", problemEn: "Subsurface voids threaten buildings and roads.",
        solutionAr: "تحليل الهبوط والتضاريس الكارستية والشواذ الحرارية.", solutionEn: "Analyses subsidence, karst terrain and thermal anomalies.",
        edgeAr: "إنذار مبكر للمخاطر الجيوتقنية.", edgeEn: "Early warning for geotechnical risk." },
      { icon: Waves, tool: "leaks", ar: "تسربات المياه", en: "Water leaks",
        problemAr: "فقد المياه من الشبكات دون أن يُرى.", problemEn: "Network water loss goes unseen.",
        solutionAr: "رصد الرطوبة الشاذة على امتداد مسارات الشبكات.", solutionEn: "Flags abnormal moisture along pipeline routes.",
        edgeAr: "توجيه فرق الصيانة لمواقع محددة بدل البحث العشوائي.", edgeEn: "Sends crews to precise spots instead of guessing." },
    ],
  },
  {
    id: "maps", ar: "الخرائط والمرئيات", en: "Maps & imagery",
    items: [
      { icon: Map, ar: "خريطة متعددة الطبقات", en: "Multi-layer map",
        problemAr: "تشتت البيانات بين برامج متعددة.", problemEn: "Data is scattered across many tools.",
        solutionAr: "مرئيات عالية الدقة وكنتور وظل تضاريسي وحرارة سطح في مكان واحد.", solutionEn: "High-res imagery, contours, hillshade and LST in one place.",
        edgeAr: "شريط أدوات للتدوير وتضخيم التضاريس والتصدير PNG/KML/GeoJSON.", edgeEn: "Toolbar for rotation, terrain exaggeration and PNG/KML/GeoJSON export." },
      { icon: Satellite, ar: "أرشيف مرئيات Sentinel-2", en: "Sentinel-2 imagery archive",
        problemAr: "صعوبة الحصول على مرئيات مؤرخة وحفظها.", problemEn: "Dated imagery is hard to obtain and keep.",
        solutionAr: "بحث وتنزيل وحفظ المرئيات بتواريخها وعرضها فوق نموذج الارتفاع.", solutionEn: "Search, download and archive dated scenes and view them over terrain.",
        edgeAr: "يحافظ على الدقة الأصلية للمصدر دون تزييف.", edgeEn: "Keeps the source's true resolution, never faked." },
      { icon: Layers, ar: "عرض ثلاثي الأبعاد", en: "3D terrain view",
        problemAr: "الخرائط المسطحة تخفي شكل الأرض.", problemEn: "Flat maps hide landform shape.",
        solutionAr: "تضاريس حقيقية من نموذج ارتفاع رقمي مع تحكم بالميل والدوران.", solutionEn: "Real DEM terrain with pitch and rotation control.",
        edgeAr: "قراءة بصرية فورية للأودية والصدوع.", edgeEn: "Instant visual read of valleys and faults." },
    ],
  },
  {
    id: "analysis", ar: "التحليل والتقارير", en: "Analysis & reports",
    items: [
      { icon: Brain, ar: "تحليل ذكي وتوصيات", en: "Smart analysis & advice",
        problemAr: "تفسير المؤشرات يحتاج خبرة متخصصة.", problemEn: "Reading indicators needs expertise.",
        solutionAr: "قراءة مدمجة للمؤشرات مع ملخص وتوصيات فنية.", solutionEn: "Combined reading with a summary and technical advice.",
        edgeAr: "يوضح مصدر كل مؤشر ولا يختلق ملاحظات.", edgeEn: "Shows each indicator's source and never invents data." },
      { icon: FileDown, ar: "تقارير DOCX و XLSX", en: "DOCX & XLSX reports",
        problemAr: "إعداد التقارير يدوياً يستهلك ساعات.", problemEn: "Manual reports take hours.",
        solutionAr: "تقارير منسقة بالخرائط والمؤشرات وسجل المعالجة.", solutionEn: "Formatted reports with maps, indicators and the processing log.",
        edgeAr: "جاهزة للتسليم للعميل مباشرة.", edgeEn: "Client-ready on download." },
      { icon: Database, ar: "حفظ وإعادة تشغيل الاستكشاف", en: "Save & re-run explorations",
        problemAr: "فقدان النتائج وصعوبة متابعة التغير.", problemEn: "Results get lost; change is hard to track.",
        solutionAr: "كل استكشاف برقم تعريفي يمكن تحديثه بأحدث المرئيات.", solutionEn: "Each exploration has an ID and can be refreshed with new imagery.",
        edgeAr: "متابعة زمنية للموقع نفسه.", edgeEn: "Time-series tracking of the same site." },
    ],
  },
  {
    id: "platform", ar: "التعاون والمنصة", en: "Collaboration & platform",
    items: [
      { icon: Users, ar: "فرق العمل والرسائل", en: "Teams & chat",
        problemAr: "تبادل الملفات عبر قنوات متفرقة.", problemEn: "Files shared across scattered channels.",
        solutionAr: "فرق برسائل فورية ومشاركة ملفات ودعوات.", solutionEn: "Teams with live chat, file sharing and invites.",
        edgeAr: "كل نقاش مرتبط بالمشروع ذاته.", edgeEn: "Every discussion lives with the project." },
      { icon: ShieldCheck, ar: "صلاحيات وإدارة", en: "Permissions & admin",
        problemAr: "صعوبة ضبط من يرى ماذا.", problemEn: "Hard to control who sees what.",
        solutionAr: "لوحة تحكم للمشرفين وسجل عمليات قابل للتصدير.", solutionEn: "Admin dashboard with an exportable activity log.",
        edgeAr: "حماية البيانات على مستوى كل سجل.", edgeEn: "Record-level data protection." },
      { icon: Languages, ar: "عربي وإنجليزي", en: "Arabic & English",
        problemAr: "أدوات الاستشعار غالباً بالإنجليزية فقط.", problemEn: "Remote-sensing tools are usually English-only.",
        solutionAr: "واجهة كاملة بالاتجاهين مع تبديل فوري.", solutionEn: "Full RTL/LTR interface with instant switching.",
        edgeAr: "مصممة أصلاً للمستخدم العربي.", edgeEn: "Built for Arabic users from day one." },
      { icon: Smartphone, ar: "تطبيق قابل للتثبيت", en: "Installable app",
        problemAr: "العمل الميداني يحتاج وصولاً سريعاً من الجوال.", problemEn: "Fieldwork needs fast mobile access.",
        solutionAr: "ثبّت المنصة على الجوال أو الحاسوب.", solutionEn: "Install on phone or desktop.",
        edgeAr: "تجربة أصلية دون متجر تطبيقات.", edgeEn: "Native feel without an app store." },
    ],
  },
];
