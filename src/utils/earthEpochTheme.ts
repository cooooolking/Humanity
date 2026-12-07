export type EarthEpochId =
  | 'stone_bronze'
  | 'classical_pastoral'
  | 'modern_eco'
  | 'future_horizon';

export interface EpochBlendWeights {
  ancient: number;
  classical: number;
  modern: number;
}

export interface EarthEpochTheme {
  epochId: EarthEpochId;
  epochNameZh: string;
  epochTagline: string;
  weights: EpochBlendWeights;
  skyTopHex: string;
  skyBottomHex: string;
  rimColorHex: string;
  haloColorHex: string;
  sunColorHex: string;
  hemiSkyHex: string;
  hemiGroundHex: string;
  cloudTintHex: string;
  accentHex: string;
}

interface RgbTuple {
  r: number;
  g: number;
  b: number;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function hexToRgb(hex: string): RgbTuple {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

function rgbToHex({ r, g, b }: RgbTuple): string {
  const toByte = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    '#' +
    [toByte(r), toByte(g), toByte(b)]
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
  );
}

export function blendHexTriple(
  hexA: string,
  hexB: string,
  hexC: string,
  weights: EpochBlendWeights
): string {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  const c = hexToRgb(hexC);
  return rgbToHex({
    r: a.r * weights.ancient + b.r * weights.classical + c.r * weights.modern,
    g: a.g * weights.ancient + b.g * weights.classical + c.g * weights.modern,
    b: a.b * weights.ancient + b.b * weights.classical + c.b * weights.modern,
  });
}

/**
 * Computes smooth crossfade weights across the 3 historical Earth surface palettes:
 *  - ancient  (Ref 1): sun-baked desert ochre, terracotta hills, oasis greens, turquoise rivers
 *  - classical (Ref 2): pastoral meadows, golden wheat fields, limestone ridges, slate-blue seas
 *  - modern   (Ref 3): vivid emerald continents, snowy high latitudes, bright cobalt-azure oceans
 */
export function computeEpochBlendWeights(year: number): EpochBlendWeights {
  // Transition 1: Ancient -> Classical (-1200 BCE to +200 CE)
  const toClassical = smoothstep(-1200, 200, year);
  // Transition 2: Classical -> Modern (1680 CE to 1960 CE)
  const toModern = smoothstep(1680, 1960, year);

  const ancient = 1 - toClassical;
  const classical = toClassical * (1 - toModern);
  const modern = toClassical * toModern;
  const sum = ancient + classical + modern || 1;

  return {
    ancient: ancient / sum,
    classical: classical / sum,
    modern: modern / sum,
  };
}

export function getEarthEpochId(year: number): EarthEpochId {
  if (year < -500) return 'stone_bronze';
  if (year < 1850) return 'classical_pastoral';
  if (year <= 2040) return 'modern_eco';
  return 'future_horizon';
}

const EPOCH_COPY: Record<
  EarthEpochId,
  { name: string; tagline: string; accent: string }
> = {
  stone_bronze: {
    name: '石器与大河纪',
    tagline: '赭石赤土与碧河绿洲，人类用火种与岩画留下最初印记',
    accent: '#C95A27',
  },
  classical_pastoral: {
    name: '农耕与城邦纪',
    tagline: '麦浪金黄、石城临水，纸草与羊皮卷载起远行歌谣',
    accent: '#9A6522',
  },
  modern_eco: {
    name: '现代蓝绿都会纪',
    tagline: '湛蓝洋流与翠绿大陆交织，无数微小火花正彼此照亮',
    accent: '#1D74B8',
  },
  future_horizon: {
    name: '未来共生星纪',
    tagline: '致百年之后的地球同行者，所有粗糙真挚都已刻入时间',
    accent: '#23826B',
  },
};

export function resolveEarthEpochTheme(year: number): EarthEpochTheme {
  const epochId = getEarthEpochId(year);
  const weights = computeEpochBlendWeights(year);
  const meta = EPOCH_COPY[epochId];

  // Derived directly from the 3 reference illustrations:
  // Ref 1 (Ancient): warm turquoise-sand dawn sky, golden ochre rim
  // Ref 2 (Classical): painted Mediterranean blue sky, warm ivory cloud rim
  // Ref 3 (Modern): crisp vivid daylight azure sky, bright sky-white rim
  const skyTopHex = blendHexTriple('#3A6073', '#2F6296', '#1663B8', weights);
  const skyBottomHex = blendHexTriple('#C9A474', '#8AB4DA', '#67C0F5', weights);
  const rimColorHex = blendHexTriple('#F5C87E', '#C9E1F5', '#87D3FF', weights);
  const haloColorHex = blendHexTriple('#F0B86A', '#9AC6EB', '#5AB8FA', weights);
  const sunColorHex = blendHexTriple('#FFE5B8', '#FFF2D6', '#FFFFFF', weights);
  const hemiSkyHex = blendHexTriple('#F7DFB5', '#D6EBFF', '#C2E8FF', weights);
  const hemiGroundHex = blendHexTriple('#8F5A34', '#566E3E', '#2A6345', weights);
  const cloudTintHex = blendHexTriple('#FCEBD1', '#FBF5E8', '#FFFFFF', weights);

  return {
    epochId,
    epochNameZh: meta.name,
    epochTagline: meta.tagline,
    weights,
    skyTopHex,
    skyBottomHex,
    rimColorHex,
    haloColorHex,
    sunColorHex,
    hemiSkyHex,
    hemiGroundHex,
    cloudTintHex,
    accentHex: meta.accent,
  };
}
