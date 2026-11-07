import { Camera, FileDown, Globe2, Minus, Mountain, Plus, RotateCcw, RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";

export function MapToolbar({ ar, ready, busy, terrain, exaggeration, onTerrain, onExaggeration, onZoom, onRotate, onReset, onExport }: {
  ar: boolean; ready: boolean; busy: boolean; terrain: boolean; exaggeration: number;
  onTerrain: () => void; onExaggeration: (n: number) => void; onZoom: (n: number) => void;
  onRotate: () => void; onReset: () => void; onExport: (kind: "png" | "kml" | "geojson") => void;
}) {
  return <div role="toolbar" aria-label={ar ? "أدوات الخريطة" : "Map tools"} className="map-toolbar flex flex-wrap items-center justify-center gap-1.5 border-t bg-background px-2 py-2">
    <Button size="icon" variant="ghost" title={ar ? "تكبير" : "Zoom in"} aria-label={ar ? "تكبير" : "Zoom in"} disabled={!ready} onClick={() => onZoom(1)}><Plus /></Button>
    <Button size="icon" variant="ghost" title={ar ? "تصغير" : "Zoom out"} aria-label={ar ? "تصغير" : "Zoom out"} disabled={!ready} onClick={() => onZoom(-1)}><Minus /></Button>
    <Button size="icon" variant={terrain ? "secondary" : "ghost"} title={ar ? "تضاريس ثلاثية الأبعاد" : "3D terrain"} aria-label={ar ? "تضاريس ثلاثية الأبعاد" : "3D terrain"} aria-pressed={terrain} disabled={!ready} onClick={onTerrain}><Mountain /></Button>
    <label className="flex items-center gap-1 whitespace-nowrap text-xs" title={ar ? "تضخيم التضاريس" : "Terrain exaggeration"}>
      <span>×</span><select aria-label={ar ? "تضخيم التضاريس" : "Terrain exaggeration"} className="h-8 rounded border bg-background px-1 text-foreground" value={exaggeration} disabled={!ready || !terrain} onChange={e => onExaggeration(Number(e.target.value))}>{[1, 1.5, 2, 3, 4].map(n => <option key={n} value={n}>{n}</option>)}</select>
    </label>
    <Button size="icon" variant="ghost" title={ar ? "تدوير الخريطة" : "Rotate map"} aria-label={ar ? "تدوير الخريطة" : "Rotate map"} disabled={!ready} onClick={onRotate}><RotateCw /></Button>
    <Button size="icon" variant="ghost" title={ar ? "إعادة اتجاه الشمال" : "Reset north"} aria-label={ar ? "إعادة اتجاه الشمال" : "Reset north"} disabled={!ready} onClick={onReset}><RotateCcw /></Button>
    <span className="mx-1 h-5 border-s" />
    <Button size="sm" variant="outline" title={ar ? "تنزيل الخريطة المعروضة PNG" : "Download displayed map PNG"} disabled={!ready || busy} onClick={() => onExport("png")}><Camera />PNG</Button>
    <Button size="sm" variant="outline" title={ar ? "تنزيل النطاق والنقاط KML" : "Download area and points KML"} onClick={() => onExport("kml")}><Globe2 />KML</Button>
    <Button size="sm" variant="outline" title={ar ? "تنزيل النطاق والنقاط GeoJSON" : "Download area and points GeoJSON"} onClick={() => onExport("geojson")}><FileDown />GeoJSON</Button>
  </div>;
}