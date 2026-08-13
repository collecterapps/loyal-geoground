/** Browser-safe catalogue of every map layer used by the interactive map and the reports. */

export type BaseKey = "satellite" | "topo" | "relief" | "truecolor" | "thermal";

export type MapLayerDef = {
  key: BaseKey;
  ar: string;
  en: string;
  url: string;
  maxNative: number;
  attribution: string;
  provider: string;
  descAr: string;
  descEn: string;
  useAr: string;
  useEn: string;
};

export const gibsDate = () => new Date(Date.now() - 2 * 864e5).toISOString().slice(0, 10);

export const MAP_LAYERS: MapLayerDef[] = [
  {
    key: "satellite",
    ar: "مرئية فضائية عالية الدقة (Esri)",
    en: "High-resolution imagery (Esri)",
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    maxNative: 19,
    attribution: "&copy; Esri, Maxar, Earthstar Geographics",
    provider: "Esri / Maxar",
    descAr: "مرئية بصرية عالية الدقة تصل حتى ~0.3 م/بكسل في المناطق المغطاة.",
    descEn: "Optical imagery up to ~0.3 m/px in covered areas.",
    useAr: "التحقق البصري من التضاريس والمعالم السطحية ومواقع الحفر المقترحة.",
    useEn: "Visual verification of terrain, surface features and proposed drill sites.",
  },
  {
    key: "topo",
    ar: "طبقة التضاريس والكنتور",
    en: "Topographic / contour layer",
    url: "https://a.tile.opentopomap.org/{z}/{x}/{y}.png",
    maxNative: 17,
    attribution: "&copy; OpenTopoMap (CC-BY-SA)",
    provider: "OpenTopoMap",
    descAr: "خطوط كنتور وارتفاعات ومسارات المجاري المائية.",
    descEn: "Contour lines, elevations and drainage paths.",
    useAr: "تتبع شبكات التصريف السطحي وتحديد أحواض التجميع.",
    useEn: "Tracing surface drainage networks and catchment basins.",
  },
  {
    key: "relief",
    ar: "الظل التضاريسي (Hillshade)",
    en: "Terrain hillshade",
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/Elevation/World_Hillshade/MapServer/tile/{z}/{y}/{x}",
    maxNative: 16,
    attribution: "&copy; Esri Elevation",
    provider: "Esri Elevation",
    descAr: "إضاءة اصطناعية للتضاريس تُبرز الحواف البنيوية.",
    descEn: "Synthetic terrain illumination highlighting structural edges.",
    useAr: "استخراج الصدوع والكسور والخطوط البنيوية (Lineaments).",
    useEn: "Extracting faults, fractures and structural lineaments.",
  },
  {
    key: "truecolor",
    ar: "مرئية يومية (NASA GIBS — VIIRS)",
    en: "Daily imagery (NASA GIBS — VIIRS)",
    url: `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/VIIRS_SNPP_CorrectedReflectance_TrueColor/default/${gibsDate()}/GoogleMapsCompatible_Level9/{z}/{y}/{x}.jpg`,
    maxNative: 9,
    attribution: "NASA EOSDIS GIBS",
    provider: "NASA EOSDIS GIBS / VIIRS",
    descAr: "مرئية ألوان حقيقية محدّثة يومياً بدقة متوسطة.",
    descEn: "Daily-updated true-colour imagery at medium resolution.",
    useAr: "تقييم الغطاء السحابي والتغيرات الموسمية الحديثة قبل المسح.",
    useEn: "Assessing cloud cover and recent seasonal change before a survey.",
  },
  {
    key: "thermal",
    ar: "حرارة سطح الأرض LST (MODIS)",
    en: "Land surface temperature (MODIS)",
    url: `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/MODIS_Terra_Land_Surface_Temp_Day/default/${gibsDate()}/GoogleMapsCompatible_Level7/{z}/{y}/{x}.png`,
    maxNative: 7,
    attribution: "NASA EOSDIS GIBS — MODIS LST",
    provider: "NASA MODIS Terra",
    descAr: "درجة حرارة سطح الأرض نهاراً بدقة 1 كم.",
    descEn: "Daytime land surface temperature at 1 km resolution.",
    useAr: "رصد الشذوذ الحراري الدال على الفراغات أو الرطوبة أو المباني المدفونة.",
    useEn: "Detecting thermal anomalies indicating voids, moisture or buried structures.",
  },
];

export const LABELS_LAYER = {
  ar: "أسماء الأماكن والحدود الإدارية",
  en: "Place names & administrative boundaries",
  url: "https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}",
  provider: "Esri Reference",
  descAr: "طبقة مرجعية للأسماء والحدود تُعرض فوق الطبقة الأساسية.",
  descEn: "Reference overlay of names and boundaries drawn above the base layer.",
};

export const CONFIDENCE_THRESHOLDS = [
  { color: "#16a34a", ar: "إمكانية مرتفعة ≥ 70% — أولوية للحفر/التنقيب", en: "High potential ≥ 70% — drill/dig priority" },
  { color: "#f59e0b", ar: "إمكانية متوسطة 45–69% — يلزم مسح أرضي", en: "Moderate 45–69% — ground survey required" },
  { color: "#ef4444", ar: "إمكانية منخفضة < 45%", en: "Low potential < 45%" },
];
