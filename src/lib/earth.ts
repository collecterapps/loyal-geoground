/** Google Earth / Maps deep links that open both in browsers and in the Google Earth app. */
export function earthWebUrl(lat: number, lon: number) {
  const la = lat.toFixed(6);
  const lo = lon.toFixed(6);
  return `https://earth.google.com/web/search/${la},${lo}/@${la},${lo},600a,1500d,35y,0h,0t,0r`;
}

export function mapsSatelliteUrl(lat: number, lon: number) {
  return `https://www.google.com/maps/@?api=1&map_action=map&center=${lat.toFixed(6)},${lon.toFixed(6)}&zoom=19&basemap=satellite`;
}
