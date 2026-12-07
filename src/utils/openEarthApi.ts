import * as THREE from 'three';

export type EarthSurfaceMode = 'era_stylized' | 'satellite_true';
export type EarthApiLoadStatus = 'loading' | 'live' | 'fallback';

export interface OpenEarthApiUrls {
  /** NASA GIBS Blue Marble Shaded Relief + Bathymetry (public domain, no key, CORS *) */
  nasaBlueMarble: string;
  /** Esri ArcGIS World Imagery high-detail satellite fallback / blend (open REST export, CORS *) */
  esriSatellite: string;
  /** Esri ArcGIS World Physical Map (Natural Earth shaded physical biomes, zero labels, CORS *) */
  esriPhysical: string;
  /** Esri ArcGIS World Shaded Relief (planetary elevation hillshade for 3D bump normals, CORS *) */
  esriRelief: string;
  /** NASA GIBS OpenStreetMap Land/Water Mask (pixel-exact global coastlines, CORS *) */
  nasaLandWaterMask: string;
}

const NASA_GIBS_WMS_BASE =
  'https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi';
const ESRI_MAPSERVER_BASE =
  'https://server.arcgisonline.com/ArcGIS/rest/services';

/**
 * Constructs CORS-enabled equirectangular (EPSG:4326, -180..180, -90..90)
 * Open Earth API texture URLs that map 1:1 onto Three.js SphereGeometry UVs.
 */
export function buildOpenEarthApiUrls(
  width = 2048,
  height = 1024
): OpenEarthApiUrls {
  const safeW = Math.max(512, Math.min(4096, Math.round(width)));
  const safeH = Math.max(256, Math.min(2048, Math.round(height)));
  const maskW = Math.min(2048, safeW);
  const maskH = Math.min(1024, safeH);

  const buildGibsUrl = (layer: string, format: 'image/jpeg' | 'image/png', w: number, h: number) =>
    `${NASA_GIBS_WMS_BASE}?SERVICE=WMS&VERSION=1.1.1&REQUEST=GetMap&FORMAT=${encodeURIComponent(
      format
    )}&LAYERS=${encodeURIComponent(layer)}&SRS=EPSG:4326&BBOX=-180,-90,180,90&WIDTH=${w}&HEIGHT=${h}`;

  const buildEsriExportUrl = (service: string, w: number, h: number) =>
    `${ESRI_MAPSERVER_BASE}/${service}/MapServer/export?bbox=-180,-90,180,90&bboxSR=4326&imageSR=4326&size=${w},${h}&format=jpg&f=image`;

  return {
    nasaBlueMarble: buildGibsUrl('BlueMarble_ShadedRelief_Bathymetry', 'image/jpeg', safeW, safeH),
    esriSatellite: buildEsriExportUrl('World_Imagery', safeW, safeH),
    esriPhysical: buildEsriExportUrl('World_Physical_Map', safeW, safeH),
    esriRelief: buildEsriExportUrl('World_Shaded_Relief', maskW, maskH),
    nasaLandWaterMask: buildGibsUrl('OSM_Land_Water_Map', 'image/png', maskW, maskH),
  };
}

export interface LoadedOpenEarthTextures {
  satelliteTex: THREE.Texture;
  physicalTex: THREE.Texture;
  reliefTex: THREE.Texture | null;
  landWaterMaskTex: THREE.Texture | null;
  providerLabel: string;
}

function loadImageTexture(
  url: string,
  colorSpace: THREE.ColorSpace,
  anisotropy: number,
  timeoutMs = 14000
): Promise<THREE.Texture> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';

    let settled = false;
    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      img.src = '';
      reject(new Error(`Timeout loading Earth API texture: ${url}`));
    }, timeoutMs);

    img.onload = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);

      const tex = new THREE.Texture(img);
      tex.colorSpace = colorSpace;
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.anisotropy = anisotropy;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.generateMipmaps = true;
      tex.needsUpdate = true;
      resolve(tex);
    };

    img.onerror = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      reject(new Error(`Failed loading Earth API texture: ${url}`));
    };

    img.src = url;
  });
}

async function loadFirstAvailableTexture(
  urls: string[],
  colorSpace: THREE.ColorSpace,
  anisotropy: number
): Promise<{ tex: THREE.Texture; urlIndex: number }> {
  let lastError: unknown = null;
  for (let i = 0; i < urls.length; i++) {
    try {
      const tex = await loadImageTexture(urls[i], colorSpace, anisotropy);
      return { tex, urlIndex: i };
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError ?? new Error('All Earth API texture endpoints failed');
}

/**
 * Fetches real global equirectangular Earth imagery, physical biomes, topographic relief,
 * and exact land/water coastline mask from open NASA GIBS + Esri ArcGIS APIs in parallel.
 */
export async function loadOpenEarthTextures(options: {
  highRes: boolean;
  anisotropy: number;
}): Promise<LoadedOpenEarthTextures> {
  const width = options.highRes ? 4096 : 2048;
  const height = options.highRes ? 2048 : 1024;
  const urls = buildOpenEarthApiUrls(width, height);

  const [satResult, physResult, reliefResult, maskResult] = await Promise.allSettled([
    loadFirstAvailableTexture(
      [urls.esriSatellite, urls.nasaBlueMarble],
      THREE.SRGBColorSpace,
      options.anisotropy
    ),
    loadFirstAvailableTexture(
      [urls.esriPhysical, urls.nasaBlueMarble],
      THREE.SRGBColorSpace,
      options.anisotropy
    ),
    loadImageTexture(urls.esriRelief, THREE.NoColorSpace, options.anisotropy),
    loadImageTexture(urls.nasaLandWaterMask, THREE.NoColorSpace, options.anisotropy),
  ]);

  const satTex = satResult.status === 'fulfilled' ? satResult.value.tex : null;
  const physTex = physResult.status === 'fulfilled' ? physResult.value.tex : null;

  if (!satTex && !physTex) {
    throw new Error('Unable to load open Earth imagery APIs');
  }

  const satelliteTex = satTex ?? physTex!;
  const physicalTex = physTex ?? satTex!;
  const reliefTex = reliefResult.status === 'fulfilled' ? reliefResult.value : null;
  const landWaterMaskTex = maskResult.status === 'fulfilled' ? maskResult.value : null;

  const sources: string[] = [];
  if (satResult.status === 'fulfilled' && satResult.value.urlIndex === 0) {
    sources.push('Esri 卫星与物理地貌');
  } else {
    sources.push('NASA GIBS Blue Marble');
  }
  if (landWaterMaskTex) {
    sources.push('NASA GIBS 海岸掩膜');
  }

  return {
    satelliteTex,
    physicalTex,
    reliefTex,
    landWaterMaskTex,
    providerLabel: sources.join(' · '),
  };
}
