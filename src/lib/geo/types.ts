export type ToolType = "groundwater" | "minerals" | "energy" | "archaeology";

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

export type AnalysisResult = {
  tool: ToolType;
  latitude: number;
  longitude: number;
  radiusKm: number;
  potential: number; // 0..100
  confidence: number; // 0..100
  summaryAr: string;
  summaryEn: string;
  indicators: Indicator[];
  targets: TargetZone[];
  overlay: { nameAr: string; nameEn: string; value: string }[];
  recommendationsAr: string[];
  recommendationsEn: string[];
  sources: { name: string; status: "ok" | "unavailable"; detail?: string | undefined }[];
  raw: Record<string, string | number | boolean | null | Record<string, string | number | boolean | null | undefined> | undefined>;
  generatedAt: string;
};
