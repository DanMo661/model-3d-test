// 地理坐标 → 场景局部坐标（米）。被 tools/*.mjs 与 src/*.js 共用，不能依赖 three。
// 场景坐标：+X = 东，+Z = 南（-Z = 北），+Y = 上，单位米。
export const ORIGIN = { lat: 22.29, lon: 114.164 };
const phi = (ORIGIN.lat * Math.PI) / 180;
export const M_PER_DEG_LAT = 111132.92 - 559.82 * Math.cos(2 * phi) + 1.175 * Math.cos(4 * phi);
export const M_PER_DEG_LON = 111412.84 * Math.cos(phi) - 93.5 * Math.cos(3 * phi) + 0.118 * Math.cos(5 * phi);

// OSM 数据范围（tools/fetch-osm.mjs 必须保持一致）
export const OSM_BBOX = { lat0: 22.268, lat1: 22.358, lon0: +(114.138 - 2 / 60).toFixed(5), lon1: 114.258 };

export function toXZ(lon, lat) { return [(lon - ORIGIN.lon) * M_PER_DEG_LON, -(lat - ORIGIN.lat) * M_PER_DEG_LAT]; }
export function toLonLat(x, z) { return [ORIGIN.lon + x / M_PER_DEG_LON, ORIGIN.lat - z / M_PER_DEG_LAT]; }

export function hash32(n) {
  n = (n ^ 61) ^ (n >>> 16); n = n + (n << 3); n = n ^ (n >>> 4); n = Math.imul(n, 0x27d4eb2d); n = n ^ (n >>> 15);
  return (n >>> 0) / 4294967296;
}
