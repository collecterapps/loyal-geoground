import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { DirectionProvider } from "@radix-ui/react-direction";

export type Lang = "ar" | "en";

type Dict = Record<string, { ar: string; en: string }>;

export const dict: Dict = {
  appName: { ar: "Loyal GeoGround", en: "Loyal GeoGround" },
  tagline: {
    ar: "منصة المسح عبر الأقمار الصناعية واستكشاف الموارد تحت السطحية",
    en: "Satellite survey & subsurface resource exploration platform",
  },
  heroLead: {
    ar: "استكشاف حقيقي للمياه الجوفية والمعادن ومصادر الطاقة والمواقع الأثرية المدفونة، بالاعتماد على بيانات Sentinel و Landsat ونماذج الارتفاع الرقمية والتحليل الجيومكاني.",
    en: "Real exploration of groundwater, minerals, energy resources and buried archaeological sites using Sentinel, Landsat, digital elevation models and geospatial analysis.",
  },
  startExploring: { ar: "ابدأ الاستكشاف", en: "Start exploring" },
  signIn: { ar: "تسجيل الدخول", en: "Sign in" },
  signUp: { ar: "إنشاء حساب", en: "Sign up" },
  signOut: { ar: "تسجيل الخروج", en: "Sign out" },
  email: { ar: "البريد الإلكتروني", en: "Email" },
  password: { ar: "كلمة المرور", en: "Password" },
  fullName: { ar: "الاسم الكامل", en: "Full name" },
  forgotPassword: { ar: "نسيت كلمة المرور؟", en: "Forgot password?" },
  resetPassword: { ar: "إعادة تعيين كلمة المرور", en: "Reset password" },
  newPassword: { ar: "كلمة المرور الجديدة", en: "New password" },
  confirmPassword: { ar: "تأكيد كلمة المرور", en: "Confirm password" },
  sendResetLink: { ar: "إرسال رابط الاستعادة", en: "Send reset link" },
  backToSignIn: { ar: "العودة لتسجيل الدخول", en: "Back to sign in" },
  continueWithGoogle: { ar: "المتابعة عبر Google", en: "Continue with Google" },

  home: { ar: "الرئيسية", en: "Home" },
  reports: { ar: "التقارير", en: "Reports" },
  stats: { ar: "الإحصائيات", en: "Statistics" },
  account: { ar: "حسابي", en: "Account" },
  dashboard: { ar: "لوحة التحكم", en: "Dashboard" },
  tools: { ar: "أدوات الاستكشاف", en: "Exploration tools" },
  search: { ar: "بحث", en: "Search" },
  menu: { ar: "القائمة", en: "Menu" },
  share: { ar: "مشاركة", en: "Share" },
  notifications: { ar: "الإشعارات", en: "Notifications" },
  noNotifications: { ar: "لا توجد إشعارات", en: "No notifications" },
  language: { ar: "اللغة", en: "Language" },
  install: { ar: "تثبيت التطبيق", en: "Install app" },
  update: { ar: "تحديث", en: "Update" },

  groundwater: { ar: "استكشاف المياه الجوفية", en: "Groundwater exploration" },
  minerals: { ar: "استكشاف المعادن", en: "Mineral exploration" },
  energy: { ar: "استكشاف موارد الطاقة", en: "Energy resources exploration" },
  archaeology: { ar: "المدن والمباني المدفونة", en: "Buried cities & structures" },
  caves: { ar: "استكشاف الكهوف والأنفاق", en: "Caves & tunnels exploration" },
  leaks: { ar: "كشف التسريبات تحت الأرض", en: "Underground leak detection" },
  groundwaterDesc: {
    ar: "الصدوع والكسور، شبكات التصريف، مؤشر الرطوبة الطبوغرافي والتباين الحراري.",
    en: "Faults & fractures, drainage networks, topographic wetness and thermal contrast.",
  },
  mineralsDesc: {
    ar: "نسب النطاقات الطيفية، أكاسيد الحديد، معادن الطين والتغيرات الكيميائية للصخور.",
    en: "Band ratios, iron oxides, clay minerals and rock alteration signatures.",
  },
  energyDesc: {
    ar: "الأحواض الرسوبية، البنى المحدّبة، التصدعات العميقة ومؤشرات التسرب السطحي.",
    en: "Sedimentary basins, anticlines, deep structures and surface seepage indicators.",
  },
  archaeologyDesc: {
    ar: "الشذوذات الحرارية، الأنماط الهندسية المنتظمة والتضاريس الدقيقة تحت الرمال.",
    en: "Thermal anomalies, regular geometric patterns and micro-relief beneath the sand.",
  },
  cavesDesc: {
    ar: "الانهيارات الكارستية، التجاويف الصخرية، الشذوذ الحراري لفتحات التهوية ومسارات الأنفاق.",
    en: "Karst collapses, rock cavities, thermal anomalies of vents and tunnel alignments.",
  },
  leaksDesc: {
    ar: "رطوبة سطحية شاذة، تبريد حراري موضعي واخضرار غير طبيعي فوق خطوط الأنابيب.",
    en: "Anomalous surface moisture, local thermal cooling and abnormal greening over pipelines.",
  },

  newExploration: { ar: "عملية استكشاف جديدة", en: "New exploration" },
  locationName: { ar: "اسم المنطقة / العنوان", en: "Area name / address" },
  searchPlaceholder: { ar: "مثال: الصوالحة، لحج، اليمن", en: "e.g. Al Sawalha, Lahj, Yemen" },
  latitude: { ar: "خط العرض", en: "Latitude" },
  longitude: { ar: "خط الطول", en: "Longitude" },
  radius: { ar: "نطاق المسح (كم)", en: "Survey radius (km)" },
  runAnalysis: { ar: "تشغيل المسح والتحليل", en: "Run survey & analysis" },
  running: { ar: "جارٍ المسح...", en: "Surveying..." },
  saveToDb: { ar: "حفظ النتائج في قاعدة البيانات", en: "Save results to database" },
  saved: { ar: "تم الحفظ", en: "Saved" },
  explorationCode: { ar: "رقم عملية الاستكشاف", en: "Exploration ID" },
  potential: { ar: "درجة الإمكانية", en: "Potential score" },
  confidence: { ar: "مستوى الثقة", en: "Confidence" },
  summary: { ar: "الخلاصة", en: "Summary" },
  indicators: { ar: "المؤشرات المستخرجة", en: "Extracted indicators" },
  layers: { ar: "تقاطع الطبقات", en: "Overlay analysis" },
  targets: { ar: "النطاقات المرشحة", en: "Candidate targets" },
  dataSources: { ar: "مصادر البيانات", en: "Data sources" },
  recommendations: { ar: "التوصيات الفنية", en: "Technical recommendations" },
  aiInsight: { ar: "التحليل الذكي", en: "Smart analysis" },
  depth: { ar: "العمق التقديري", en: "Estimated depth" },
  noResults: { ar: "لا توجد نتائج محفوظة بعد", en: "No saved results yet" },
  view: { ar: "عرض", en: "View" },
  delete: { ar: "حذف", en: "Delete" },
  totalExplorations: { ar: "إجمالي عمليات الاستكشاف", en: "Total explorations" },
  savedResults: { ar: "النتائج المحفوظة", en: "Saved results" },
  avgPotential: { ar: "متوسط الإمكانية", en: "Average potential" },
  byTool: { ar: "حسب الأداة", en: "By tool" },
  admins: { ar: "المشرفون والصلاحيات", en: "Admins & permissions" },
  seo: { ar: "إعدادات SEO", en: "SEO settings" },
  users: { ar: "المستخدمون", en: "Users" },
  save: { ar: "حفظ", en: "Save" },
  adminOnly: { ar: "هذه الصفحة للمشرفين فقط", en: "Admins only" },
  developer: { ar: "Developed by: Eng. Kanaan Al-Salehy", en: "Developed by: Eng. Kanaan Al-Salehy" },

  taskList: { ar: "قائمة مهام التحليل", en: "Analysis task list" },
  taskDem: { ar: "جلب نموذج الارتفاع الرقمي (DEM)", en: "Fetch digital elevation model (DEM)" },
  taskClimate: { ar: "تحليل إعادة التحليل المناخي والهيدرولوجي", en: "Climate & hydrology reanalysis" },
  taskSpectral: { ar: "معالجة مرئيات Sentinel-2 والنسب الطيفية", en: "Sentinel-2 imagery & band ratios" },
  taskIndices: { ar: "استخراج المؤشرات وتقاطع الطبقات", en: "Index extraction & overlay analysis" },
  taskTargets: { ar: "ترتيب النطاقات المرشحة وتقدير الأعماق", en: "Target ranking & depth estimation" },
  taskPending: { ar: "بالانتظار", en: "Pending" },
  taskRunning: { ar: "جارٍ التنفيذ", en: "Running" },
  taskDone: { ar: "مكتملة", en: "Completed" },
  taskFailed: { ar: "تعذّر التنفيذ", en: "Failed" },
  taskFallback: { ar: "تم استخدام مصدر بديل", en: "Fallback source used" },
  searchResults: { ar: "نتائج البحث عن المنطقة", en: "Location search results" },
  noPlaces: { ar: "لم يتم العثور على نتائج مطابقة", en: "No matching locations found" },
  downloadReport: { ar: "تنزيل التقرير (DOCX)", en: "Download report (DOCX)" },
  preparingReport: { ar: "جارٍ تجهيز التقرير...", en: "Preparing report..." },
  downloadLogo: { ar: "تنزيل شعار المنصة", en: "Download platform logo" },
  savedLayers: { ar: "الطبقات المحفوظة", en: "Saved layers" },
  verifying: { ar: "جارٍ التحقق من البيانات...", en: "Validating your details..." },
  authenticating: { ar: "جارٍ المصادقة مع الخادم...", en: "Authenticating with the server..." },
  loadingProfile: { ar: "جارٍ تحميل ملف الحساب...", en: "Loading your profile..." },
  sendingLink: { ar: "جارٍ إرسال رابط الاستعادة...", en: "Sending the reset link..." },
  done: { ar: "اكتمل", en: "Done" },

  about: { ar: "حول منصة التطبيق", en: "About the platform" },
  learnMore: { ar: "تعرف أكثر..", en: "Learn more.." },
  contact: { ar: "تواصل معنا", en: "Contact us" },
  privacy: { ar: "سياسة الخصوصية", en: "Privacy policy" },
  terms: { ar: "الشروط والأحكام", en: "Terms & conditions" },
  support: { ar: "الدعم والمساعدة", en: "Support & help" },
  name: { ar: "الاسم", en: "Name" },
  subject: { ar: "الموضوع", en: "Subject" },
  message: { ar: "الرسالة", en: "Message" },
  sendMessage: { ar: "إرسال الرسالة", en: "Send message" },
  sending: { ar: "جارٍ الإرسال...", en: "Sending..." },
  messageSent: { ar: "تم إرسال رسالتك بنجاح، سنعود إليك قريباً.", en: "Your message was sent successfully — we'll get back to you soon." },
  messageFailed: { ar: "تعذّر إرسال الرسالة", en: "Could not send your message" },
  beforeSendNote: {
    ar: "تأكد من صحة بريدك الإلكتروني قبل الإرسال حتى نتمكن من الرد عليك.",
    en: "Please double-check your email before sending so we can reply to you.",
  },
  viewMap: { ar: "عرض الخريطة التفاعلية", en: "Interactive map view" },
  mapView: { ar: "الخريطة التفاعلية", en: "Interactive map" },
  refreshSurvey: { ar: "تحديث المسح والتحليل", en: "Refresh survey & analysis" },
  refreshing: { ar: "جارٍ تحديث المسح...", en: "Refreshing survey..." },
  refreshed: { ar: "تم تحديث نتائج الاستكشاف وحفظها", en: "Exploration results refreshed and saved" },
  sentinelKeys: { ar: "مفاتيح Sentinel Hub", en: "Sentinel Hub keys" },
  clientId: { ar: "معرّف العميل (Client ID)", en: "Client ID" },
  clientSecret: { ar: "المفتاح السري (Client Secret)", en: "Client secret" },
  testKeys: { ar: "اختبار المفاتيح", en: "Test keys" },
  keysValid: { ar: "المفاتيح صالحة وتعمل بنجاح", en: "Keys are valid and working" },
  keysInvalid: { ar: "المفاتيح غير صالحة أو منتهية الصلاحية", en: "Keys are invalid or expired" },
  close: { ar: "إغلاق", en: "Close" },
  mapLayers: { ar: "طبقات الخريطة", en: "Map layers" },
  legend: { ar: "الأسطورة", en: "Legend" },

  backToHome: { ar: "العودة إلى الرئيسية", en: "Back to home" },
  socialLinks: { ar: "روابط وسائل التواصل", en: "Social links" },
  addLink: { ar: "إضافة رابط", en: "Add link" },
  platform: { ar: "المنصة", en: "Platform" },
  label: { ar: "التسمية", en: "Label" },
  url: { ar: "الرابط", en: "URL" },
  order: { ar: "الترتيب", en: "Order" },
  enabled: { ar: "مُفعّل", en: "Enabled" },
  noLinks: { ar: "لم تتم إضافة أي روابط بعد", en: "No links added yet" },
  followUs: { ar: "تابعنا", en: "Follow us" },
  mapType: { ar: "نوع الخريطة", en: "Map type" },
  placeLabels: { ar: "أسماء الأماكن والحدود", en: "Place names & boundaries" },
  dragMarker: { ar: "اسحب المؤشر أو انقر على الخريطة لتغيير الموقع", en: "Drag the marker or click the map to move the location" },
  openFullMap: { ar: "فتح صفحة الخريطة", en: "Open map page" },
  layerCatalog: { ar: "كتالوج طبقات الخريطة", en: "Map layer catalogue" },
  features: { ar: "الميزات والوظائف", en: "Features & capabilities" },
  featuresLead: {
    ar: "مجموعة متكاملة من أدوات المسح الفضائي والتحليل الجيومكاني داخل منصة واحدة.",
    en: "A complete suite of satellite survey and geospatial analysis tools in one platform.",
  },
  badgeLive: { ar: "مباشر", en: "Live" },
  badgeNew: { ar: "جديد", en: "New" },
  badgePro: { ar: "احترافي", en: "Pro" },
  badgeFree: { ar: "مجاني", en: "Free" },

  profileInfo: { ar: "بيانات الملف الشخصي", en: "Profile details" },
  username: { ar: "اسم المستخدم", en: "Username" },
  phone: { ar: "رقم الموبايل", en: "Mobile number" },
  organization: { ar: "جهة العمل", en: "Organization" },
  profilePhoto: { ar: "صورة الحساب", en: "Profile photo" },
  uploadPhoto: { ar: "رفع من الجهاز", en: "Upload from device" },
  takePhoto: { ar: "التقاط بالكاميرا", en: "Take a photo" },
  removePhoto: { ar: "إزالة الصورة", en: "Remove photo" },
  changePassword: { ar: "تغيير كلمة المرور", en: "Change password" },
  updatePassword: { ar: "تحديث كلمة المرور", en: "Update password" },
  passwordUpdated: { ar: "تم تحديث كلمة المرور بنجاح", en: "Password updated successfully" },
  passwordMismatch: { ar: "كلمتا المرور غير متطابقتين", en: "Passwords do not match" },
  passwordTooShort: { ar: "كلمة المرور يجب ألا تقل عن 8 أحرف", en: "Password must be at least 8 characters" },
  profileSaved: { ar: "تم حفظ بيانات الحساب", en: "Profile saved" },
  photoUpdated: { ar: "تم تحديث صورة الحساب", en: "Profile photo updated" },
  saving: { ar: "جارٍ الحفظ...", en: "Saving..." },
  roles: { ar: "الصلاحيات", en: "Roles" },
};




export function useT() {
  const { lang } = useI18n();
  return useCallback((key: keyof typeof dict) => dict[key]?.[lang] ?? String(key), [lang]);
}

type I18nCtx = { lang: Lang; dir: "rtl" | "ltr"; setLang: (l: Lang) => void; toggle: () => void };

const Ctx = createContext<I18nCtx>({ lang: "ar", dir: "rtl", setLang: () => {}, toggle: () => {} });

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>("ar");

  useEffect(() => {
    const stored = window.localStorage.getItem("lgg-lang");
    if (stored === "en" || stored === "ar") setLangState(stored);
  }, []);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    window.localStorage.setItem("lgg-lang", l);
  }, []);

  const dir = lang === "ar" ? "rtl" : "ltr";

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = dir;
  }, [lang, dir]);

  const value = useMemo(
    () => ({ lang, dir: dir as "rtl" | "ltr", setLang, toggle: () => setLang(lang === "ar" ? "en" : "ar") }),
    [lang, dir, setLang],
  );

  return (
    <Ctx.Provider value={value}>
      <DirectionProvider dir={dir}>{children}</DirectionProvider>
    </Ctx.Provider>
  );
}

export function useI18n() {
  return useContext(Ctx);
}
