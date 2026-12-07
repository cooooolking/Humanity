import type { DensityMode, EraCategory, GlobeSparkItem } from '../types/archive';

export interface TimelineStop {
  pos: number; // 0..1000 slider coordinate
  year: number;
  label: string;
  era: EraCategory;
}

// Non-linear timeline mapping so users can scrub smoothly from 30,000 BCE to 2026 CE (and future 2150)
export const TIMELINE_STOPS: TimelineStop[] = [
  { pos: 0, year: -30000, label: '公元前 30,000', era: 'ancient' },
  { pos: 180, year: -5000, label: '公元前 5,000', era: 'ancient' },
  { pos: 340, year: -500, label: '公元前 500', era: 'ancient' },
  { pos: 500, year: 1000, label: '1000 年', era: 'manuscript' },
  { pos: 680, year: 1850, label: '1850 年', era: 'manuscript' },
  { pos: 840, year: 1995, label: '1995 年', era: 'manuscript' },
  { pos: 950, year: 2026, label: '今日 2026', era: 'contemporary' },
  { pos: 1000, year: 2150, label: '未来 2150', era: 'future' },
];

export const DEFAULT_TAG_PALETTE: Record<string, string> = {
  原始涂鸦: '#E07A5F',
  灵魂独白: '#F3D8A8',
  诗与歌谣: '#7FC8A9',
  手稿器物: '#D8A47F',
  声音留痕: '#7DB2D6',
  致未来书: '#C6A6E8',
};

export function getTagColor(tag: string): string {
  if (DEFAULT_TAG_PALETTE[tag]) return DEFAULT_TAG_PALETTE[tag];
  // Deterministic warm archival hue for user-created tags
  let hash = 0;
  for (let i = 0; i < tag.length; i++) {
    hash = (hash * 31 + tag.charCodeAt(i)) >>> 0;
  }
  const palette = ['#E8B87D', '#99C7B6', '#DF8B73', '#A9BDD8', '#D9C289', '#C89F9C'];
  return palette[hash % palette.length];
}

export function timelinePosToYear(pos: number): number {
  const clamped = Math.max(0, Math.min(1000, pos));
  for (let i = 0; i < TIMELINE_STOPS.length - 1; i++) {
    const a = TIMELINE_STOPS[i];
    const b = TIMELINE_STOPS[i + 1];
    if (clamped >= a.pos && clamped <= b.pos) {
      const t = (clamped - a.pos) / (b.pos - a.pos);
      return Math.round(a.year + (b.year - a.year) * t);
    }
  }
  return TIMELINE_STOPS[TIMELINE_STOPS.length - 1].year;
}

export function yearToTimelinePos(year: number): number {
  const minYear = TIMELINE_STOPS[0].year;
  const maxYear = TIMELINE_STOPS[TIMELINE_STOPS.length - 1].year;
  const clamped = Math.max(minYear, Math.min(maxYear, year));
  for (let i = 0; i < TIMELINE_STOPS.length - 1; i++) {
    const a = TIMELINE_STOPS[i];
    const b = TIMELINE_STOPS[i + 1];
    if (clamped >= a.year && clamped <= b.year) {
      const t = (clamped - a.year) / (b.year - a.year);
      return Math.round(a.pos + (b.pos - a.pos) * t);
    }
  }
  return 950;
}

export function inferEraFromYear(year: number): EraCategory {
  if (year < 500) return 'ancient';
  if (year < 2000) return 'manuscript';
  if (year <= 2026) return 'contemporary';
  return 'future';
}

export function formatYearDisplay(year: number): {
  numeric: string;
  suffix: string;
  fullZh: string;
} {
  if (year < 0) {
    const abs = Math.abs(year).toLocaleString('en-US');
    return {
      numeric: abs,
      suffix: 'BCE',
      fullZh: `公元前 ${abs} 年`,
    };
  }
  if (year > 2026) {
    return {
      numeric: String(year),
      suffix: 'FUTURE',
      fullZh: `未来 ${year} 年`,
    };
  }
  return {
    numeric: String(year),
    suffix: 'CE',
    fullZh: `公元 ${year} 年`,
  };
}

/**
 * Convert geographic latitude/longitude (degrees) to right-handed Three.js 3D sphere coordinates.
 */
export function latLngToXYZ(
  lat: number,
  lng: number,
  radius: number
): [number, number, number] {
  const phi = ((90 - lat) * Math.PI) / 180;
  const theta = ((lng + 180) * Math.PI) / 180;
  const x = -radius * Math.sin(phi) * Math.cos(theta);
  const z = radius * Math.sin(phi) * Math.sin(theta);
  const y = radius * Math.cos(phi);
  return [x, y, z];
}

export function filterSparksByTimelineAndTag(
  sparks: GlobeSparkItem[],
  currentYear: number,
  selectedTag: string
): GlobeSparkItem[] {
  return sparks.filter((spark) => {
    if (spark.year > currentYear) return false;
    if (selectedTag !== 'all' && !spark.tags.includes(selectedTag)) return false;
    return true;
  });
}

export interface SparkClusterNode {
  id: string;
  lat: number;
  lng: number;
  count: number;
  primary: GlobeSparkItem;
  members: GlobeSparkItem[];
  isUserOrCurated: boolean;
  colorHex: string;
  weight: number; // 0..1 normalized brightness/size weight
}

/**
 * Spatial spherical grid clustering to balance rendering performance and visual density.
 * - Far camera distance -> larger angular grid buckets -> clean constellations without blobbing.
 * - Close camera distance -> tiny buckets -> every individual spark resolves clearly.
 * - Curated/user-created sparks are always prioritized as cluster representatives.
 */
export function clusterSparksForZoom(
  sparks: GlobeSparkItem[],
  cameraDistance: number,
  densityMode: DensityMode
): SparkClusterNode[] {
  if (sparks.length === 0) return [];

  // Normalize zoom level: distance ~ 2.0 (close) to 5.4 (far)
  const zoomRatio = Math.max(0, Math.min(1, (cameraDistance - 2.0) / 3.4));
  let cellDeg = 1.6 + zoomRatio * 7.5; // 1.6 deg when zoomed in, ~9.1 deg when zoomed out
  let maxNodes = 260;

  if (densityMode === 'focused') {
    cellDeg *= 1.65;
    maxNodes = 110;
  } else if (densityMode === 'dense') {
    cellDeg *= 0.55;
    maxNodes = 500;
  }

  const buckets = new Map<string, GlobeSparkItem[]>();

  for (const spark of sparks) {
    // User-created sparks ('local' | 'community') always shine as their own distinct point on Earth
    if (!spark.isAmbient && spark.source !== 'curated') {
      buckets.set(`user:${spark.id}`, [spark]);
      continue;
    }

    // Keep curated flagship sparks in tighter priority sub-cells
    const isPriority = !spark.isAmbient;
    const effectiveCell = isPriority ? Math.max(1.2, cellDeg * 0.45) : cellDeg;
    const latBucket = Math.floor((spark.lat + 90) / effectiveCell);
    const cosLat = Math.max(0.25, Math.cos((spark.lat * Math.PI) / 180));
    const lngCell = effectiveCell / cosLat;
    const lngBucket = Math.floor((spark.lng + 180) / lngCell);
    const key = `${isPriority ? 'p' : 'a'}:${latBucket}:${lngBucket}`;

    const list = buckets.get(key);
    if (list) list.push(spark);
    else buckets.set(key, [spark]);
  }

  const nodes: SparkClusterNode[] = [];
  for (const [, members] of buckets) {
    // Sort so user-created > curated > ambient, then newest
    members.sort((a, b) => {
      const aPri = a.isAmbient ? 0 : a.source !== 'curated' ? 2 : 1;
      const bPri = b.isAmbient ? 0 : b.source !== 'curated' ? 2 : 1;
      if (aPri !== bPri) return bPri - aPri;
      return b.year - a.year;
    });

    const primary = members[0];
    let avgLat = 0;
    let avgLng = 0;
    for (const m of members) {
      avgLat += m.lat;
      avgLng += m.lng;
    }
    avgLat /= members.length;
    avgLng /= members.length;

    // Anchor exact coordinates for priority/single sparks
    const lat = !primary.isAmbient || members.length === 1 ? primary.lat : avgLat;
    const lng = !primary.isAmbient || members.length === 1 ? primary.lng : avgLng;
    const primaryTag = primary.tags[0] ?? '灵魂独白';

    nodes.push({
      id: primary.id,
      lat,
      lng,
      count: members.length,
      primary,
      members,
      isUserOrCurated: !primary.isAmbient,
      colorHex: getTagColor(primaryTag),
      weight: Math.min(1, (!primary.isAmbient ? 0.85 : 0.35) + Math.log2(members.length) * 0.18),
    });
  }

  // Enforce strict upper bound for rendering cleanliness while keeping all user/curated sparks
  if (nodes.length > maxNodes) {
    nodes.sort((a, b) => {
      if (a.isUserOrCurated !== b.isUserOrCurated) return a.isUserOrCurated ? -1 : 1;
      return b.count - a.count;
    });
    return nodes.slice(0, maxNodes);
  }

  return nodes;
}

export interface TagCountSummary {
  tag: string;
  count: number;
  color: string;
}

export function buildTagCounts(
  sparks: GlobeSparkItem[],
  currentYear: number
): TagCountSummary[] {
  const counts = new Map<string, number>();
  for (const baseTag of Object.keys(DEFAULT_TAG_PALETTE)) {
    counts.set(baseTag, 0);
  }

  for (const spark of sparks) {
    if (spark.year > currentYear) continue;
    for (const tag of spark.tags) {
      counts.set(tag, (counts.get(tag) ?? 0) + 1);
    }
  }

  return Array.from(counts.entries())
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([tag, count]) => ({
      tag,
      count,
      color: getTagColor(tag),
    }));
}

export const WORLD_REGION_PRESETS: {
  label: string;
  lat: number;
  lng: number;
}[] = [
  { label: '东亚 · 长安 / 江南', lat: 32.1, lng: 118.8 },
  { label: '北欧 · 斯德哥尔摩', lat: 59.33, lng: 18.07 },
  { label: '欧洲 · 巴黎 / 岩洞走廊', lat: 46.2, lng: 3.1 },
  { label: '地中海 · 雅典 / 亚历山大', lat: 37.98, lng: 23.73 },
  { label: '北非与中东 · 开罗 / 美索不达米亚', lat: 30.04, lng: 31.23 },
  { label: '东南亚 · 苏拉威西群岛', lat: -4.9, lng: 119.6 },
  { label: '北美 · 纽约 / 阿巴拉契亚', lat: 40.71, lng: -74.0 },
  { label: '南美 · 安第斯高原', lat: -13.53, lng: -71.97 },
  { label: '大洋洲 · 乌鲁鲁红岩', lat: -25.34, lng: 131.03 },
];
