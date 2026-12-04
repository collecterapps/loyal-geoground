export type ToolType = "groundwater" | "minerals" | "energy" | "archaeology" | "caves" | "leaks";

export type Indicator = {
  key: string;
  labelAr: string;
  labelEn: string;
  value: number;
  unit?: string | undefined;
  weight: number;
  /** 0..1 normalized favourability contribution */
  score: number;
};

export type TargetZone = {
  latitude: number;
  longitude: number;
  score: number;
  rank: number;
  depthMinM?: number | undefined;
  depthMaxM?: number | undefined;
};

export type RawBundle = {
  terrain: Record<string, number | number[]>;
  climate: Record<string, number>;
  spectral: Record<string, string | number | boolean | undefined>;
  dem: { n: number; spacingM: number; z?: number[]; lats?: number[]; lons?: number[]; source?: string; radiusKm?: number };
};

export type NearbyCategory = "water" | "mining" | "energy" | "heritage" | "caves";

export type NearbyFeature = {
  category: NearbyCategory;
  name: string;
  kindAr: string;
  kindEn: string;
  latitude: number;
  longitude: number;
  distanceKm: number;
  inArea: boolean;
  tags: string;
};

export type AnalysisResult = {
  tool: ToolType;
  latitude: number;
  longitude: number;
  radiusKm: number;
  potential: number; // 0..100
  confidence: number; // 0..100 data completeness, never calibrated discovery probability
  quality?: { version: string; calibration: "unvalidated"; confidenceMeaning: "data-completeness"; measuredRadiusKm: number; demSpacingM: number; validPixelFraction?: number | undefined };
  summaryAr: string;
  summaryEn: string;
  indicators: Indicator[];
  targets: TargetZone[];
  overlay: { nameAr: string; nameEn: string; value: string }[];
  recommendationsAr: string[];
  recommendationsEn: string[];
  sources: { name: string; status: "ok" | "unavailable"; detail?: string | undefined }[];
  nearby?: NearbyFeature[] | undefined;
  nearbyError?: string | undefined;
  events?:
    | {
        step: string;
        status: "queued" | "running" | "done" | "fallback" | "skipped" | "failed";
        messageAr: string;
        messageEn: string;
        at: string;
        ms: number;
      }[]
    | undefined;
  raw: RawBundle;
  generatedAt: string;
};
