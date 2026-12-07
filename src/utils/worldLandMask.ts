/**
 * Pure procedural continent polygon mask, high-resolution hand-illustrated multi-era
 * daylight Earth atlases, and drifting stylized cloud canvas generator.
 * Zero external image/GeoJSON network requests -> instant load, zero 404s.
 */

type LonLatRing = [number, number][]; // [lng, lat] in degrees

export type EarthAtlasEra = 'ancient' | 'classical' | 'modern';

// Recognizable simplified world landmass polygons (longitude, latitude)
const CONTINENT_POLYGONS: LonLatRing[] = [
  // North America
  [
    [-168, 66], [-156, 71], [-136, 69], [-115, 68], [-94, 69], [-80, 63],
    [-64, 60], [-55, 52], [-64, 44], [-71, 41], [-76, 35], [-81, 25],
    [-83, 30], [-90, 29], [-97, 26], [-96, 19], [-88, 16], [-83, 9],
    [-78, 8], [-85, 11], [-93, 15], [-105, 20], [-112, 24], [-117, 32],
    [-124, 41], [-125, 49], [-135, 57], [-150, 60], [-162, 56], [-166, 61],
  ],
  // Greenland
  [
    [-52, 60], [-42, 60], [-32, 68], [-20, 74], [-22, 81], [-44, 83],
    [-60, 78], [-55, 70],
  ],
  // South America
  [
    [-79, 9], [-72, 11], [-62, 10], [-51, 2], [-44, -2], [-35, -6],
    [-38, -14], [-41, -22], [-48, -26], [-53, -34], [-62, -39], [-66, -46],
    [-68, -54], [-73, -53], [-75, -44], [-72, -32], [-71, -18], [-81, -5],
    [-80, 2],
  ],
  // Europe (Western, Central, Northern, Southern)
  [
    [-9, 37], [-9, 43], [-2, 43], [-4, 48], [2, 51], [8, 54],
    [10, 58], [5, 61], [12, 66], [22, 70], [31, 70], [38, 66],
    [48, 66], [56, 62], [58, 52], [48, 46], [38, 45], [30, 46],
    [28, 41], [23, 37], [19, 40], [16, 38], [13, 44], [8, 44],
    [3, 42], [-2, 37], [-6, 36],
  ],
  // Great Britain & Ireland
  [
    [-10, 52], [-6, 55], [-5, 58], [-2, 58], [1, 53], [1, 51],
    [-5, 50], [-8, 51],
  ],
  // Africa
  [
    [-17, 15], [-16, 21], [-10, 31], [-5, 36], [10, 37], [15, 32],
    [25, 31], [32, 31], [39, 21], [43, 12], [51, 11], [49, 4],
    [41, -2], [40, -11], [35, -20], [31, -29], [25, -34], [18, -34],
    [15, -26], [12, -16], [12, -6], [9, 4], [2, 6], [-8, 5],
    [-15, 11],
  ],
  // Madagascar
  [
    [44, -25], [47, -25], [50, -15], [49, -12], [45, -16], [43, -21],
  ],
  // Asia (Middle East, Russia, India, China, Korea, SE Asia)
  [
    [27, 41], [36, 42], [42, 42], [50, 46], [58, 52], [60, 63],
    [72, 70], [92, 74], [116, 73], [140, 72], [168, 67], [176, 63],
    [164, 56], [156, 51], [142, 54], [138, 46], [130, 42], [129, 35],
    [125, 38], [122, 40], [118, 39], [122, 31], [120, 23], [110, 20],
    [108, 12], [103, 2], [100, 7], [98, 16], [91, 22], [85, 19],
    [80, 9], [76, 8], [72, 20], [67, 25], [60, 25], [56, 26],
    [51, 29], [56, 22], [53, 16], [44, 13], [39, 21], [34, 29],
    [35, 36], [28, 37],
  ],
  // Japan
  [
    [130, 31], [133, 33], [137, 35], [141, 38], [145, 44], [141, 45],
    [139, 40], [135, 36], [130, 33],
  ],
  // Sumatra / Java / Borneo / Sulawesi / Philippines
  [
    [95, 5], [100, 1], [106, -6], [115, -8], [114, -6], [105, -2], [98, 4],
  ],
  [
    [109, 1], [116, 6], [119, 1], [117, -3], [111, -3],
  ],
  [
    [119, -5], [123, -4], [125, 1], [121, 1], [118, -2],
  ],
  [
    [120, 14], [123, 18], [126, 10], [123, 7], [119, 10],
  ],
  // Papua / New Guinea
  [
    [132, -2], [141, -3], [150, -9], [147, -10], [138, -7], [132, -4],
  ],
  // Australia
  [
    [114, -22], [122, -17], [130, -12], [136, -12], [142, -11], [146, -18],
    [153, -27], [150, -37], [141, -38], [135, -34], [126, -33], [115, -34],
    [113, -27],
  ],
  // New Zealand
  [
    [167, -46], [171, -44], [178, -37], [174, -35], [172, -41], [166, -45],
  ],
  // Antarctica rim
  [
    [-180, -72], [-140, -73], [-90, -70], [-55, -65], [-20, -71], [30, -70],
    [80, -68], [135, -67], [180, -72], [180, -89], [-180, -89],
  ],
];

// Deterministic pseudo-random helper for organic coastline variation & brushwork
function hash2(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

/**
 * Chaikin corner-cutting subdivision + subtle deterministic coastal micro-undulation
 * turns angular polygon rings into smooth, organic storybook coastlines.
 */
function smoothCoastlineRing(
  ring: LonLatRing,
  ringIndex: number,
  iterations = 2,
  addMicroBays = true
): LonLatRing {
  let pts: LonLatRing = ring.map(([lng, lat]) => [lng, lat]);
  for (let iter = 0; iter < iterations; iter++) {
    const next: LonLatRing = [];
    const n = pts.length;
    for (let i = 0; i < n; i++) {
      const p0 = pts[i];
      const p1 = pts[(i + 1) % n];
      const q: [number, number] = [
        p0[0] * 0.75 + p1[0] * 0.25,
        p0[1] * 0.75 + p1[1] * 0.25,
      ];
      const r: [number, number] = [
        p0[0] * 0.25 + p1[0] * 0.75,
        p0[1] * 0.25 + p1[1] * 0.75,
      ];
      if (addMicroBays && iter === iterations - 1) {
        const edgeLen = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
        if (edgeLen > 1.2 && edgeLen < 22) {
          const nx = -(p1[1] - p0[1]) / edgeLen;
          const ny = (p1[0] - p0[0]) / edgeLen;
          const amp = Math.min(0.65, edgeLen * 0.085);
          const j1 = (hash2(ringIndex * 97 + i * 13.7 + 1) - 0.5) * 2 * amp;
          const j2 = (hash2(ringIndex * 97 + i * 13.7 + 5) - 0.5) * 2 * amp;
          q[0] = Math.max(-180, Math.min(180, q[0] + nx * j1));
          q[1] = Math.max(-88, Math.min(88, q[1] + ny * j1));
          r[0] = Math.max(-180, Math.min(180, r[0] + nx * j2));
          r[1] = Math.max(-88, Math.min(88, r[1] + ny * j2));
        }
      }
      next.push(q, r);
    }
    pts = next;
  }
  return pts;
}

const SMOOTHED_CONTINENT_POLYGONS: LonLatRing[] = CONTINENT_POLYGONS.map((ring, idx) =>
  idx === CONTINENT_POLYGONS.length - 1
    ? ring // Keep Antarctica polar wrap exact
    : smoothCoastlineRing(ring, idx, 2, true)
);

// Major historical rivers for illustrated cartography (Nile, Tigris-Euphrates, Yellow, Yangtze, Amazon, Mississippi, Danube)
const WORLD_RIVERS: LonLatRing[] = [
  // Nile
  [[31, 31], [32.5, 26], [31, 20], [32.5, 15], [31.5, 7]],
  // Tigris / Euphrates
  [[48, 30], [45, 32], [43, 35], [40, 38]],
  // Yellow River
  [[118, 37.5], [113, 35], [108, 38], [103, 36], [98, 34]],
  // Yangtze River
  [[121.5, 31.2], [116, 30.2], [111, 30.6], [105, 29], [100, 27]],
  // Indus
  [[67.5, 24], [70, 28], [72, 32], [75, 35]],
  // Amazon
  [[-50, -0.5], [-57, -2.5], [-64, -3.5], [-71, -4.5], [-75, -7]],
  // Mississippi
  [[-90, 29.5], [-91, 33], [-90, 37], [-92, 42], [-94, 46]],
  // Danube
  [[29, 45], [24, 44], [19, 46.5], [16, 48.2], [10, 48.3]],
];

// Soft painted highland / mountain range ellipses (sun-kissed relief + soft shadow, zero zigzags)
const HIGHLAND_RANGES: { lng: number; lat: number; rx: number; ry: number; rot: number }[] = [
  // Himalayas & Tibetan Plateau
  { lng: 86, lat: 32, rx: 16, ry: 6.5, rot: -0.18 },
  // Rockies
  { lng: -112, lat: 46, rx: 6, ry: 14, rot: -0.22 },
  // Andes
  { lng: -70, lat: -22, rx: 4.5, ry: 22, rot: 0.08 },
  // Alps & Carpathians
  { lng: 13, lat: 46.5, rx: 9, ry: 3.5, rot: 0.1 },
  // Zagros & Iranian Plateau
  { lng: 52, lat: 32, rx: 9, ry: 5, rot: -0.35 },
  // Ethiopian Highlands
  { lng: 39, lat: 9, rx: 5.5, ry: 6.5, rot: 0.12 },
];

function pointInPolygon(lng: number, lat: number, ring: LonLatRing): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];

    const intersect =
      yi > lat !== yj > lat &&
      lng < ((xj - xi) * (lat - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function isLandCoordinate(lat: number, lng: number): boolean {
  for (let i = 0; i < CONTINENT_POLYGONS.length; i++) {
    if (pointInPolygon(lng, lat, CONTINENT_POLYGONS[i])) {
      return true;
    }
  }
  return false;
}

function lonLatToXY(lng: number, lat: number, width: number, height: number): [number, number] {
  return [((lng + 180) / 360) * width, ((90 - lat) / 180) * height];
}

function traceContinentsPath(ctx: CanvasRenderingContext2D, width: number, height: number): void {
  ctx.beginPath();
  for (const ring of SMOOTHED_CONTINENT_POLYGONS) {
    ring.forEach(([lng, lat], idx) => {
      const [x, y] = lonLatToXY(lng, lat, width, height);
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
  }
}

interface EraPaletteSpec {
  oceanPole: string;
  oceanMid: string;
  oceanEquator: string;
  shallowOuter: string;
  shallowInner: string;
  shallowFoam: string;
  landPole: string;
  landTemperate: string;
  landSubtropic: string;
  landEquator: string;
  biomeSpots: { lng: number; lat: number; rx: number; ry: number; color: string; alpha: number }[];
  highlandHighlight: string;
  highlandShadow: string;
  riverColor: string;
  coastStroke: string;
  gridColor: string;
  washTints: string[];
}

const ERA_PALETTES: Record<EarthAtlasEra, EraPaletteSpec> = {
  // Ref 1: Ancient River & Ochre Civilization (sun-baked terracotta, golden sand, fertile river-valley greens, turquoise sea)
  ancient: {
    oceanPole: '#2B697A',
    oceanMid: '#3B8A9B',
    oceanEquator: '#4CA2AF',
    shallowOuter: '#61B7C0',
    shallowInner: '#82CFD2',
    shallowFoam: '#E4F0DF',
    landPole: '#E3CBA5',
    landTemperate: '#D89A55',
    landSubtropic: '#E6AA63',
    landEquator: '#B88943',
    biomeSpots: [
      // Fertile river-valley oasis greens (Nile, Mesopotamia, Yellow River, Indus, Mesoamerica, Amazon)
      { lng: 31, lat: 26, rx: 14, ry: 22, color: '#6E9B3F', alpha: 0.78 },
      { lng: 45, lat: 33, rx: 19, ry: 13, color: '#78A444', alpha: 0.76 },
      { lng: 112, lat: 34, rx: 26, ry: 15, color: '#6F9C3E', alpha: 0.8 },
      { lng: 76, lat: 24, rx: 19, ry: 15, color: '#77A142', alpha: 0.74 },
      { lng: 12, lat: 48, rx: 24, ry: 13, color: '#82A449', alpha: 0.68 },
      { lng: -62, lat: -6, rx: 26, ry: 19, color: '#63913C', alpha: 0.76 },
      { lng: -95, lat: 20, rx: 17, ry: 13, color: '#759D3F', alpha: 0.68 },
      { lng: 22, lat: -2, rx: 20, ry: 15, color: '#6B963D', alpha: 0.7 },
      // Golden sunlit sandstone & wheat plains
      { lng: 16, lat: 22, rx: 34, ry: 15, color: '#F0C57B', alpha: 0.78 },
      { lng: 55, lat: 25, rx: 24, ry: 14, color: '#EBB96B', alpha: 0.74 },
      { lng: 132, lat: -24, rx: 24, ry: 14, color: '#DB8E4B', alpha: 0.8 },
      // Terracotta mountain belts
      { lng: 88, lat: 33, rx: 22, ry: 11, color: '#B86936', alpha: 0.74 },
      { lng: -108, lat: 40, rx: 16, ry: 19, color: '#BF713B', alpha: 0.68 },
      { lng: -70, lat: -22, rx: 9, ry: 26, color: '#B76735', alpha: 0.7 },
    ],
    highlandHighlight: '#F3C784',
    highlandShadow: '#9B5128',
    riverColor: 'rgba(84, 173, 184, 0.72)',
    coastStroke: 'rgba(247, 228, 184, 0.68)',
    gridColor: 'rgba(250, 236, 200, 0.11)',
    washTints: ['#F2C882', '#C5783E', '#7AA244', '#E6B658'],
  },

  // Ref 2: Classical & Medieval Pastoral Earth (emerald-olive meadows, rolling golden wheat, warm limestone hills, slate-blue seas)
  classical: {
    oceanPole: '#225073',
    oceanMid: '#316E96',
    oceanEquator: '#4486AC',
    shallowOuter: '#5FA2C2',
    shallowInner: '#82BED6',
    shallowFoam: '#E8F2F0',
    landPole: '#EBE6D8',
    landTemperate: '#6E9342',
    landSubtropic: '#B9AA62',
    landEquator: '#507B38',
    biomeSpots: [
      // Lush rolling meadows & golden wheat fields across Eurasia & Americas
      { lng: 14, lat: 47, rx: 30, ry: 15, color: '#7FA449', alpha: 0.78 },
      { lng: 28, lat: 43, rx: 21, ry: 11, color: '#E8BA4F', alpha: 0.72 },
      { lng: 112, lat: 34, rx: 28, ry: 15, color: '#E6B94D', alpha: 0.74 },
      { lng: 105, lat: 24, rx: 23, ry: 15, color: '#588639', alpha: 0.78 },
      { lng: -92, lat: 41, rx: 28, ry: 15, color: '#E1B750', alpha: 0.7 },
      { lng: -62, lat: -5, rx: 28, ry: 19, color: '#477734', alpha: 0.84 },
      { lng: 22, lat: -3, rx: 23, ry: 17, color: '#4F7E37', alpha: 0.78 },
      // Warm limestone & desert steppe
      { lng: 14, lat: 23, rx: 34, ry: 14, color: '#DAC28E', alpha: 0.82 },
      { lng: 48, lat: 24, rx: 21, ry: 12, color: '#D8BE86', alpha: 0.76 },
      { lng: 134, lat: -25, rx: 22, ry: 13, color: '#CEAB6E', alpha: 0.76 },
      // Alpine limestone & snow peaks
      { lng: 86, lat: 33, rx: 22, ry: 10, color: '#DDD6C6', alpha: 0.74 },
    ],
    highlandHighlight: '#EDE5D0',
    highlandShadow: '#5D6644',
    riverColor: 'rgba(78, 146, 178, 0.68)',
    coastStroke: 'rgba(235, 223, 190, 0.62)',
    gridColor: 'rgba(244, 236, 214, 0.10)',
    washTints: ['#84A64A', '#E6BA4E', '#588038', '#D8C6A2'],
  },

  // Ref 3: Modern Vivid Eco-Blue & Emerald Earth (cobalt-azure oceans, bright emerald chlorophyll, crisp snow peaks)
  modern: {
    oceanPole: '#0E55A6',
    oceanMid: '#1A7BD4',
    oceanEquator: '#2897EA',
    shallowOuter: '#3EB5F0',
    shallowInner: '#68D0F8',
    shallowFoam: '#E4F8FF',
    landPole: '#F5FBFF',
    landTemperate: '#3FA739',
    landSubtropic: '#62C242',
    landEquator: '#298837',
    biomeSpots: [
      // Lush vibrant emerald forests & eco-green continents
      { lng: 112, lat: 32, rx: 28, ry: 17, color: '#47B23D', alpha: 0.84 },
      { lng: 16, lat: 50, rx: 30, ry: 15, color: '#52BC42', alpha: 0.82 },
      { lng: -92, lat: 40, rx: 30, ry: 16, color: '#4BB43E', alpha: 0.82 },
      { lng: -62, lat: -6, rx: 30, ry: 20, color: '#248335', alpha: 0.88 },
      { lng: 22, lat: -2, rx: 24, ry: 17, color: '#2C8E3A', alpha: 0.84 },
      { lng: 80, lat: 20, rx: 19, ry: 15, color: '#46B03D', alpha: 0.78 },
      // Sunlit natural desert bands (Sahara, Arabia, Outback)
      { lng: 14, lat: 23, rx: 34, ry: 13, color: '#E5CA86', alpha: 0.85 },
      { lng: 47, lat: 24, rx: 19, ry: 11, color: '#E2C57E', alpha: 0.8 },
      { lng: 134, lat: -25, rx: 22, ry: 12, color: '#DFA96B', alpha: 0.78 },
      // Crisp snow-capped mountain ranges (Himalayas, Rockies, Andes)
      { lng: 86, lat: 33, rx: 21, ry: 9, color: '#F6FBFF', alpha: 0.88 },
      { lng: -112, lat: 46, rx: 11, ry: 15, color: '#F0F8FF', alpha: 0.68 },
      // Subtle sunlit modern coastal city glints
      { lng: 121, lat: 31, rx: 5, ry: 4.5, color: '#EBF7FF', alpha: 0.5 },
      { lng: 139, lat: 36, rx: 4.5, ry: 4.5, color: '#EBF7FF', alpha: 0.5 },
      { lng: -74, lat: 41, rx: 5, ry: 4.5, color: '#EBF7FF', alpha: 0.5 },
      { lng: 2, lat: 49, rx: 5, ry: 4.5, color: '#EBF7FF', alpha: 0.46 },
    ],
    highlandHighlight: '#F7FCFF',
    highlandShadow: '#2A7840',
    riverColor: 'rgba(56, 174, 240, 0.72)',
    coastStroke: 'rgba(236, 250, 224, 0.62)',
    gridColor: 'rgba(220, 246, 255, 0.09)',
    washTints: ['#5CC544', '#339736', '#72D150', '#E4C882'],
  },
};

/**
 * Generates a high-resolution (2048x1024) equirectangular hand-illustrated
 * daylight Earth atlas for a specific historical era.
 */
export function createEpochEarthCanvas(
  era: EarthAtlasEra,
  width = 2048,
  height = 1024
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const pal = ERA_PALETTES[era];
  const scale = width / 1024;

  // 1. Rich daylight ocean latitude gradient
  const oceanGrad = ctx.createLinearGradient(0, 0, 0, height);
  oceanGrad.addColorStop(0.0, pal.oceanPole);
  oceanGrad.addColorStop(0.22, pal.oceanMid);
  oceanGrad.addColorStop(0.5, pal.oceanEquator);
  oceanGrad.addColorStop(0.78, pal.oceanMid);
  oceanGrad.addColorStop(1.0, pal.oceanPole);
  ctx.fillStyle = oceanGrad;
  ctx.fillRect(0, 0, width, height);

  // 2. Soft feathered ocean bathymetry & gentle illustrated sea swells
  for (let i = 0; i < 40; i++) {
    const wx = hash2(i * 4.3 + 2) * width;
    const wy = (0.1 + hash2(i * 8.1 + 3) * 0.8) * height;
    const r = (55 + hash2(i * 6.7) * 85) * scale;
    const g = ctx.createRadialGradient(wx, wy, 0, wx, wy, r);
    g.addColorStop(0, i % 2 === 0 ? 'rgba(255, 255, 255, 0.045)' : 'rgba(12, 38, 64, 0.055)');
    g.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(wx, wy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.075)';
  ctx.lineWidth = 1.1 * scale;
  for (let i = 0; i < 80; i++) {
    const cx = hash2(i * 3.1) * width;
    const cy = (0.14 + hash2(i * 7.3) * 0.72) * height;
    const len = (18 + hash2(i * 11.7) * 30) * scale;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.quadraticCurveTo(cx + len * 0.5, cy - 3.2 * scale, cx + len, cy);
    ctx.stroke();
  }

  // 3. Multi-layered soft coastal shelf halo (smooth ocean-to-shallows feathering, no hard band)
  ctx.save();
  traceContinentsPath(ctx, width, height);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const shelfLayers: [string, number, number][] = [
    [pal.shallowOuter, 26 * scale, 0.16],
    [pal.shallowOuter, 16 * scale, 0.28],
    [pal.shallowInner, 9 * scale, 0.44],
    [pal.shallowFoam, 3.4 * scale, 0.52],
  ];
  for (const [color, lw, alpha] of shelfLayers) {
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = lw;
    ctx.stroke();
  }
  ctx.restore();

  // 4. Clipped hand-painted continent interior with biomes, soft terrain relief, and rivers
  ctx.save();
  traceContinentsPath(ctx, width, height);
  ctx.clip();

  const landGrad = ctx.createLinearGradient(0, 0, 0, height);
  landGrad.addColorStop(0.0, pal.landPole);
  landGrad.addColorStop(0.15, pal.landPole);
  landGrad.addColorStop(0.25, pal.landTemperate);
  landGrad.addColorStop(0.42, pal.landSubtropic);
  landGrad.addColorStop(0.52, pal.landEquator);
  landGrad.addColorStop(0.68, pal.landSubtropic);
  landGrad.addColorStop(0.84, pal.landTemperate);
  landGrad.addColorStop(0.92, pal.landPole);
  landGrad.addColorStop(1.0, pal.landPole);
  ctx.fillStyle = landGrad;
  ctx.fillRect(0, 0, width, height);

  // Soft feathered regional biome washes (oases, wheat valleys, forests, deserts, alpine caps)
  for (const spot of pal.biomeSpots) {
    const [sx, sy] = lonLatToXY(spot.lng, spot.lat, width, height);
    const rx = (spot.rx / 360) * width;
    const ry = (spot.ry / 180) * height;
    const rMax = Math.max(rx, ry);
    ctx.save();
    ctx.translate(sx, sy);
    ctx.scale(rx / rMax, ry / rMax);
    const rad = ctx.createRadialGradient(0, 0, rMax * 0.08, 0, 0, rMax);
    rad.addColorStop(0, spot.color);
    rad.addColorStop(0.58, spot.color);
    rad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.globalAlpha = spot.alpha;
    ctx.fillStyle = rad;
    ctx.beginPath();
    ctx.arc(0, 0, rMax, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Broad, ultra-soft watercolor tonal washes for organic painted variation (zero polka-dot artifacts)
  for (let i = 0; i < 95; i++) {
    const bx = hash2(i * 5.7 + 1) * width;
    const by = (0.12 + hash2(i * 9.3 + 2) * 0.76) * height;
    const r = (24 + hash2(i * 13.1) * 44) * scale;
    const wash = ctx.createRadialGradient(bx, by, 0, bx, by, r);
    wash.addColorStop(0, pal.washTints[i % pal.washTints.length]);
    wash.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.globalAlpha = 0.085;
    ctx.fillStyle = wash;
    ctx.beginPath();
    ctx.arc(bx, by, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft painted mountain-range hillshading (sunlit northwest face + soft warm shadow southeast)
  for (const range of HIGHLAND_RANGES) {
    const [mx, my] = lonLatToXY(range.lng, range.lat, width, height);
    const rx = (range.rx / 360) * width;
    const ry = (range.ry / 180) * height;
    const rMax = Math.max(rx, ry);

    // Subtle southeast shadow
    ctx.save();
    ctx.translate(mx + 4 * scale, my + 4.5 * scale);
    ctx.rotate(range.rot);
    ctx.scale(rx / rMax, ry / rMax);
    const sh = ctx.createRadialGradient(0, 0, rMax * 0.05, 0, 0, rMax);
    sh.addColorStop(0, pal.highlandShadow);
    sh.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 0.34;
    ctx.fillStyle = sh;
    ctx.beginPath();
    ctx.arc(0, 0, rMax, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Sunlit ridge crest
    ctx.save();
    ctx.translate(mx - 2.5 * scale, my - 2.5 * scale);
    ctx.rotate(range.rot);
    ctx.scale((rx * 0.78) / rMax, (ry * 0.72) / rMax);
    const hi = ctx.createRadialGradient(0, 0, 0, 0, 0, rMax);
    hi.addColorStop(0, pal.highlandHighlight);
    hi.addColorStop(0.55, pal.highlandHighlight);
    hi.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.globalAlpha = 0.42;
    ctx.fillStyle = hi;
    ctx.beginPath();
    ctx.arc(0, 0, rMax, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Delicate winding historical rivers inside continents
  ctx.globalAlpha = 1;
  ctx.strokeStyle = pal.riverColor;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 1.65 * scale;
  for (const river of WORLD_RIVERS) {
    ctx.beginPath();
    river.forEach(([lng, lat], idx) => {
      const [x, y] = lonLatToXY(lng, lat, width, height);
      if (idx === 0) {
        ctx.moveTo(x, y);
      } else {
        const [px, py] = lonLatToXY(river[idx - 1][0], river[idx - 1][1], width, height);
        const mx = (px + x) * 0.5;
        const my = (py + y) * 0.5;
        ctx.quadraticCurveTo(px, py, mx, my);
        if (idx === river.length - 1) ctx.lineTo(x, y);
      }
    });
    ctx.stroke();
  }

  ctx.restore();

  // 5. Crisp warm hand-drawn coastline rim
  ctx.save();
  traceContinentsPath(ctx, width, height);
  ctx.lineJoin = 'round';
  ctx.strokeStyle = pal.coastStroke;
  ctx.lineWidth = 1.45 * scale;
  ctx.stroke();
  ctx.restore();

  // 6. Delicate archaic cartographic lat/lng compass grid
  ctx.strokeStyle = pal.gridColor;
  ctx.lineWidth = 0.8 * scale;
  for (let lat = -60; lat <= 60; lat += 30) {
    const y = ((90 - lat) / 180) * height;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }
  for (let lng = -150; lng <= 180; lng += 30) {
    const x = ((lng + 180) / 360) * width;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }

  return canvas;
}

/**
 * Generates a clean grayscale landmask canvas (white = land, black = ocean)
 * matching the smoothed continent outlines so ocean sun-glint lands strictly on water.
 */
export function createLandMaskCanvas(width = 1024, height = 512): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, width, height);

  traceContinentsPath(ctx, width, height);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  return canvas;
}

/**
 * Generates a stylized fluffy white painterly cloud canvas (alpha channel clouds)
 * matching the soft illustrated cumulus clouds in all three reference artworks.
 */
export function createStylizedCloudCanvas(width = 1536, height = 768): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const scale = width / 1024;
  ctx.clearRect(0, 0, width, height);

  // Gentle painterly cumulus banks (kept airy so continents & sparks stay crystal clear)
  for (let i = 0; i < 38; i++) {
    const cx = hash2(i * 11.3 + 4) * width;
    const cy = (0.14 + hash2(i * 17.7 + 9) * 0.72) * height;
    const puffs = 3 + (i % 4);
    for (let p = 0; p < puffs; p++) {
      const ox = (p - puffs * 0.5) * (15 + hash2(i + p) * 13) * scale;
      const oy = (hash2(i * 5 + p * 3) - 0.5) * 11 * scale;
      const r = (13 + hash2(i * 7 + p * 11) * 19) * scale;

      const drawPuff = (xPos: number) => {
        const grad = ctx.createRadialGradient(xPos, cy + oy, r * 0.14, xPos, cy + oy, r);
        grad.addColorStop(0, 'rgba(255, 255, 255, 0.68)');
        grad.addColorStop(0.55, 'rgba(255, 255, 255, 0.28)');
        grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(xPos, cy + oy, r, 0, Math.PI * 2);
        ctx.fill();
      };

      // Wrap smoothly across equirectangular seam
      drawPuff(cx + ox);
      if (cx + ox < r * 2) drawPuff(cx + ox + width);
      if (cx + ox > width - r * 2) drawPuff(cx + ox - width);
    }
  }

  return canvas;
}

/**
 * Preserved legacy alias for backward compatibility if referenced externally.
 */
export function createProceduralEarthCanvas(width = 2048, height = 1024): HTMLCanvasElement {
  return createEpochEarthCanvas('modern', width, height);
}

/**
 * Generates evenly distributed Fibonacci-sphere 3D points strictly on world continents.
 */
export function buildContinentalDotPositions(
  totalSamples = 15000,
  radius = 1.0025
): Float32Array {
  const coords: number[] = [];
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));

  for (let i = 0; i < totalSamples; i++) {
    const yNorm = 1 - (i / (totalSamples - 1)) * 2;
    const r = Math.sqrt(Math.max(0, 1 - yNorm * yNorm));
    const theta = goldenAngle * i;

    const xUnit = Math.cos(theta) * r;
    const zUnit = Math.sin(theta) * r;

    const lat = (Math.asin(yNorm) * 180) / Math.PI;
    const lngRad = Math.atan2(zUnit, -xUnit);
    let lng = (lngRad * 180) / Math.PI - 180;
    if (lng < -180) lng += 360;
    if (lng > 180) lng -= 360;

    if (isLandCoordinate(lat, lng)) {
      coords.push(xUnit * radius, yNorm * radius, zUnit * radius);
    }
  }

  return new Float32Array(coords);
}
