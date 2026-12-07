import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  Bookmark,
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Layers,
  Pause,
  Play,
  Plus,
  Sparkles,
} from 'lucide-react';
import type {
  DensityMode,
  GlobeSparkItem,
  HumanCreation,
} from '../types/archive';
import {
  TIMELINE_STOPS,
  buildTagCounts,
  clusterSparksForZoom,
  filterSparksByTimelineAndTag,
  formatYearDisplay,
  latLngToXYZ,
  timelinePosToYear,
  type SparkClusterNode,
} from '../utils/globeSpatial';
import {
  createEpochEarthCanvas,
  createLandMaskCanvas,
  createStylizedCloudCanvas,
} from '../utils/worldLandMask';
import {
  loadOpenEarthTextures,
  type EarthApiLoadStatus,
} from '../utils/openEarthApi';

export interface StudioPrefillContext {
  year: number;
  lat: number;
  lng: number;
  location?: string;
  tag?: string;
}

interface EarthGlobeViewProps {
  creations: HumanCreation[];
  ambientSparks: GlobeSparkItem[];
  bookmarkedIds: Set<string>;
  timelinePos: number;
  onTimelinePosChange: (pos: number) => void;
  selectedTag: string;
  onSelectTag: (tag: string) => void;
  densityMode: DensityMode;
  onDensityModeChange: (mode: DensityMode) => void;
  focusSparkId: string | null;
  onFocusHandled: () => void;
  onSelectCreation: (creation: HumanCreation) => void;
  onToggleBookmark: (id: string) => void;
  onOpenStudioWithContext: (ctx: StudioPrefillContext) => void;
}

interface FloatingLabel {
  id: string;
  title: string;
  x: number;
  y: number;
  isLocked: boolean;
  count: number;
}

const GLOBE_RADIUS = 1.0;
const INITIAL_CAMERA_LAT = 32;
const INITIAL_CAMERA_LNG = 104;
const INITIAL_CAMERA_DIST = 2.94;

const DENSITY_OPTIONS: { id: DensityMode; label: string; hint: string }[] = [
  { id: 'balanced', label: '均衡', hint: '随缩放动态聚散，兼顾流畅与密度' },
  { id: 'dense', label: '星海', hint: '展开更多独立光点，呈现密集星群' },
  { id: 'focused', label: '聚焦', hint: '高聚合星簇，极致轻盈与克制' },
];

const EARTH_SURFACE_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;

  void main() {
    vUv = uv;
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPos.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

// Pure real-satellite Earth shader: zero timeline color tinting or masking.
// Time progression is expressed strictly by chronological user-contributed sparks.
const EARTH_SURFACE_FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uFallbackTex;
  uniform sampler2D uLandMask;

  uniform sampler2D uApiSatellite;
  uniform sampler2D uApiPhysical;
  uniform sampler2D uApiRelief;
  uniform sampler2D uApiMask;

  uniform float uApiBlend;
  uniform float uHasRelief;
  uniform float uHasApiMask;

  uniform vec3 uSunDir;

  varying vec2 vUv;
  varying vec3 vWorldNormal;
  varying vec3 vWorldPos;

  void main() {
    // 1. Instant 0ms fallback while real Open Earth API textures load
    vec3 fallbackAlbedo = texture2D(uFallbackTex, vUv).rgb;
    float fbLandMask = texture2D(uLandMask, vUv).r;

    // 2. Authentic Open Earth API rasters (Esri World Imagery / NASA GIBS Blue Marble)
    vec3 satRgb = texture2D(uApiSatellite, vUv).rgb;
    vec3 physRgb = texture2D(uApiPhysical, vUv).rgb;
    vec3 maskRgb = texture2D(uApiMask, vUv).rgb;
    float reliefVal = texture2D(uApiRelief, vUv).r;

    // NASA GIBS OSM_Land_Water_Map encodes land ~0.294 and ocean ~0.502 in grayscale
    float maskIsWater = smoothstep(0.36, 0.44, maskRgb.r);
    float physIsWater = smoothstep(0.08, 0.20, physRgb.b - physRgb.r);
    float apiLandMask = mix(1.0 - physIsWater, 1.0 - maskIsWater, uHasApiMask);
    float landMask = mix(fbLandMask, apiLandMask, uApiBlend);

    // Subtle shaded-relief micro-contrast on real continental topography
    float reliefShade = mix(1.0, mix(0.92, 1.06, reliefVal), uHasRelief * uApiBlend * landMask);

    // Preserve authentic satellite ocean depth & true natural continental colors
    vec3 oceanNatural = mix(satRgb * vec3(1.03, 1.12, 1.24), physRgb * vec3(0.62, 0.86, 1.08), 0.14);
    vec3 landNatural = mix(satRgb * 1.10, physRgb * 0.98, 0.08) * reliefShade;
    vec3 apiAlbedo = mix(oceanNatural, landNatural, landMask);

    vec3 albedo = mix(fallbackAlbedo, apiAlbedo, uApiBlend);

    // 3. Real 3D mountain normal perturbation from Esri World_Shaded_Relief
    vec3 N = normalize(vWorldNormal);
    if (uHasRelief > 0.5 && uApiBlend > 0.02 && landMask > 0.05) {
      vec2 duv = vec2(1.0 / 2048.0, 1.0 / 1024.0);
      float hL = texture2D(uApiRelief, vUv - vec2(duv.x, 0.0)).r;
      float hR = texture2D(uApiRelief, vUv + vec2(duv.x, 0.0)).r;
      float hD = texture2D(uApiRelief, vUv - vec2(0.0, duv.y)).r;
      float hU = texture2D(uApiRelief, vUv + vec2(0.0, duv.y)).r;

      vec3 upAxis = abs(N.y) < 0.98 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
      vec3 T = normalize(cross(upAxis, N));
      vec3 B = normalize(cross(N, T));
      float bumpStrength = 0.85 * uApiBlend * landMask;
      N = normalize(N + (T * (hL - hR) + B * (hD - hU)) * bumpStrength);
    }

    vec3 L = normalize(uSunDir);
    vec3 V = normalize(cameraPosition - vWorldPos);

    // Balanced orbital daylight illumination so all continents stay clear and legible
    float ndotl = dot(N, L);
    float halfLambert = clamp(ndotl * 0.5 + 0.5, 0.0, 1.0);
    float dayLight = smoothstep(0.04, 0.92, halfLambert);

    vec3 sunColor = vec3(1.0, 0.99, 0.97);
    vec3 hemiFill = mix(vec3(0.14, 0.22, 0.34), vec3(0.56, 0.72, 0.92), clamp(N.y * 0.5 + 0.5, 0.0, 1.0));
    vec3 litColor = albedo * (hemiFill * 0.32 + sunColor * (0.46 + dayLight * 0.56));

    // Subtle sunlight specular reflection strictly over real water bodies
    vec3 H = normalize(L + V);
    float oceanSpec = pow(max(dot(N, H), 0.0), 42.0) * (1.0 - landMask) * smoothstep(0.0, 0.35, ndotl);
    litColor += vec3(0.92, 0.97, 1.0) * oceanSpec * 0.30;

    // Crisp orbital blue Fresnel atmospheric scattering along the horizon limb
    float ndotv = clamp(dot(normalize(vWorldNormal), V), 0.0, 1.0);
    float rim = pow(1.0 - ndotv, 3.1);
    litColor = mix(litColor, vec3(0.45, 0.76, 1.0), rim * 0.44);

    gl_FragColor = vec4(litColor, 1.0);
  }
`;

const ATMOSPHERE_HALO_VERTEX_SHADER = /* glsl */ `
  varying vec3 vNormalWorld;
  varying vec3 vViewDir;

  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vNormalWorld = normalize(mat3(modelMatrix) * normal);
    vViewDir = normalize(cameraPosition - worldPos.xyz);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const ATMOSPHERE_HALO_FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vNormalWorld;
  varying vec3 vViewDir;

  void main() {
    float ndotv = abs(dot(normalize(vNormalWorld), normalize(vViewDir)));
    // Fade smoothly to zero at outer sphere limb (ndotv -> 0) and decay inward
    float outerFade = smoothstep(0.02, 0.34, ndotv);
    float innerFade = pow(clamp(0.66 - ndotv, 0.0, 1.0), 2.8);
    gl_FragColor = vec4(0.36, 0.68, 1.0, outerFade * innerFade * 0.78);
  }
`;

const SPARK_VERTEX_SHADER = /* glsl */ `
  attribute vec3 aColor;
  attribute float aSize;
  attribute float aSelected;

  uniform float uPixelRatio;
  uniform float uTime;

  varying vec3 vColor;
  varying float vSelected;
  varying float vFrontness;

  void main() {
    vColor = aColor;
    vSelected = aSelected;

    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vec3 worldNormal = normalize(mat3(modelMatrix) * normalize(position));
    vec3 viewDir = normalize(cameraPosition - worldPos.xyz);
    vFrontness = smoothstep(-0.04, 0.22, dot(worldNormal, viewDir));

    vec4 mvPosition = viewMatrix * worldPos;
    gl_Position = projectionMatrix * mvPosition;

    float pulse = 1.0 + aSelected * 0.14 * sin(uTime * 2.8);
    float distScale = 2.85 / max(1.15, -mvPosition.z);
    gl_PointSize = clamp(aSize * pulse * distScale * uPixelRatio, 6.0, 44.0);
  }
`;

// Luminous glass-beacon spark shader: bright pearl-gold core + soft radial glow
const SPARK_FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vColor;
  varying float vSelected;
  varying float vFrontness;

  void main() {
    if (vFrontness <= 0.02) discard;
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;

    float outerGlow = exp(-d * d * 12.0) * (0.58 + vSelected * 0.34);
    float innerCore = smoothstep(0.24, 0.04, d);
    float hotPin = smoothstep(0.11, 0.0, d);

    vec3 col = mix(vColor, vec3(1.0, 0.99, 0.95), innerCore * 0.72 + hotPin * 0.28);
    float alpha = clamp(outerGlow + innerCore * 0.85, 0.0, 1.0) * vFrontness;

    gl_FragColor = vec4(col, alpha);
  }
`;

function buildOrbitCameraVec(lat: number, lng: number, dist: number): THREE.Vector3 {
  const [x, y, z] = latLngToXYZ(lat, lng, dist);
  return new THREE.Vector3(x, y, z);
}

export function EarthGlobeView({
  creations,
  ambientSparks,
  bookmarkedIds,
  timelinePos,
  onTimelinePosChange,
  selectedTag,
  onSelectTag,
  densityMode,
  onDensityModeChange,
  focusSparkId,
  onFocusHandled,
  onSelectCreation,
  onToggleBookmark,
  onOpenStudioWithContext,
}: EarthGlobeViewProps) {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const [cameraDistanceBucket, setCameraDistanceBucket] = useState<number>(
    Number(INITIAL_CAMERA_DIST.toFixed(1))
  );
  const [lockedClusterId, setLockedClusterId] = useState<string | null>(null);
  const [floatingLabels, setFloatingLabels] = useState<FloatingLabel[]>([]);
  const [isPlayingTimeline, setIsPlayingTimeline] = useState(false);
  const [isDockCollapsed, setIsDockCollapsed] = useState(false);
  const [earthApiStatus, setEarthApiStatus] = useState<EarthApiLoadStatus>('loading');
  const [earthApiCredit, setEarthApiCredit] = useState<string>('Esri / NASA Open Earth');
  const [webglFallbackError, setWebglFallbackError] = useState<string | null>(null);

  const currentYear = useMemo(() => timelinePosToYear(timelinePos), [timelinePos]);
  const formattedYear = useMemo(() => formatYearDisplay(currentYear), [currentYear]);

  const allSparks = useMemo<GlobeSparkItem[]>(
    () => [...creations, ...ambientSparks],
    [creations, ambientSparks]
  );

  const filteredSparks = useMemo(
    () => filterSparksByTimelineAndTag(allSparks, currentYear, selectedTag),
    [allSparks, currentYear, selectedTag]
  );

  const tagCounts = useMemo(
    () => buildTagCounts(allSparks, currentYear),
    [allSparks, currentYear]
  );

  const clusterNodes = useMemo(
    () => clusterSparksForZoom(filteredSparks, cameraDistanceBucket, densityMode),
    [filteredSparks, cameraDistanceBucket, densityMode]
  );

  const lockedCluster = useMemo<SparkClusterNode | null>(() => {
    if (clusterNodes.length === 0) return null;
    if (lockedClusterId) {
      const exact = clusterNodes.find((c) => c.id === lockedClusterId);
      if (exact) return exact;
      const byMember = clusterNodes.find((c) =>
        c.members.some((m) => m.id === lockedClusterId)
      );
      if (byMember) return byMember;
    }
    return clusterNodes.find((c) => c.isUserOrCurated) ?? clusterNodes[0];
  }, [clusterNodes, lockedClusterId]);

  const clusterNodesRef = useRef<SparkClusterNode[]>(clusterNodes);
  clusterNodesRef.current = clusterNodes;
  const lockedClusterIdRef = useRef<string | null>(lockedCluster?.id ?? null);
  lockedClusterIdRef.current = lockedCluster?.id ?? null;

  const sceneApiRef = useRef<{
    syncPoints: (nodes: SparkClusterNode[], lockedId: string | null) => void;
    flyToLatLng: (lat: number, lng: number, targetDist?: number) => void;
    triggerIgnitionAt: (lat: number, lng: number) => void;
    requestRender: () => void;
  } | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'h' || e.key === 'H') {
        setIsDockCollapsed((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (!isPlayingTimeline) return;
    const timer = window.setInterval(() => {
      onTimelinePosChange(
        timelinePos >= 950 ? 0 : Math.min(950, timelinePos + 14)
      );
    }, 110);
    return () => window.clearInterval(timer);
  }, [isPlayingTimeline, timelinePos, onTimelinePosChange]);

  // Initialize Three.js Scene ONCE on mount
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    let renderer: THREE.WebGLRenderer;
    try {
      const probeCanvas = document.createElement('canvas');
      const probeGl =
        probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
      let isSoftwareGl = false;
      if (probeGl) {
        const dbg = probeGl.getExtension('WEBGL_debug_renderer_info');
        const rendererStr = dbg
          ? String(probeGl.getParameter(dbg.UNMASKED_RENDERER_WEBGL))
          : '';
        isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rendererStr);
        probeGl.getExtension('WEBGL_lose_context')?.loseContext();
      }

      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        alpha: true,
      });
      renderer.setPixelRatio(
        isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2)
      );
      renderer.setSize(
        mount.clientWidth || window.innerWidth,
        mount.clientHeight || window.innerHeight
      );
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.04;
      renderer.setClearColor(0x000000, 0);
      mount.innerHTML = '';
      mount.appendChild(renderer.domElement);

      const scene = new THREE.Scene();

      const camera = new THREE.PerspectiveCamera(
        38,
        (mount.clientWidth || window.innerWidth) /
          Math.max(1, mount.clientHeight || window.innerHeight),
        0.1,
        80
      );
      camera.position.copy(
        buildOrbitCameraVec(INITIAL_CAMERA_LAT, INITIAL_CAMERA_LNG, INITIAL_CAMERA_DIST)
      );
      camera.lookAt(0, 0, 0);

      const globeGroup = new THREE.Group();
      scene.add(globeGroup);

      // 1. Instant 0ms fallback texture (modern Earth) before real Open Earth API rasters arrive
      const texFallback = new THREE.CanvasTexture(createEpochEarthCanvas('modern', 1024, 512));
      const texLandMask = new THREE.CanvasTexture(createLandMaskCanvas(512, 256));

      const maxAniso = isSoftwareGl ? 1 : Math.min(8, renderer.capabilities.getMaxAnisotropy());
      texFallback.colorSpace = THREE.SRGBColorSpace;
      texFallback.anisotropy = maxAniso;
      texFallback.needsUpdate = true;
      texLandMask.needsUpdate = true;

      const loadedApiTextures: THREE.Texture[] = [];
      let disposed = false;

      const earthGeo = new THREE.SphereGeometry(GLOBE_RADIUS, 96, 96);
      const earthMat = new THREE.ShaderMaterial({
        vertexShader: EARTH_SURFACE_VERTEX_SHADER,
        fragmentShader: EARTH_SURFACE_FRAGMENT_SHADER,
        uniforms: {
          uFallbackTex: { value: texFallback },
          uLandMask: { value: texLandMask },
          uApiSatellite: { value: texFallback },
          uApiPhysical: { value: texFallback },
          uApiRelief: { value: texLandMask },
          uApiMask: { value: texLandMask },
          uApiBlend: { value: 0.0 },
          uHasRelief: { value: 0.0 },
          uHasApiMask: { value: 0.0 },
          uSunDir: { value: new THREE.Vector3(0.62, 0.42, 0.66).normalize() },
        },
      });
      const earthMesh = new THREE.Mesh(earthGeo, earthMat);
      globeGroup.add(earthMesh);

      // 2. Whisper-subtle drifting cloud veil over real satellite Earth
      const cloudTex = new THREE.CanvasTexture(createStylizedCloudCanvas(1536, 768));
      cloudTex.colorSpace = THREE.SRGBColorSpace;
      const cloudGeo = new THREE.SphereGeometry(GLOBE_RADIUS + 0.014, 48, 48);
      const cloudMat = new THREE.MeshBasicMaterial({
        map: cloudTex,
        color: new THREE.Color('#F0F7FF'),
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
      });
      const cloudMesh = new THREE.Mesh(cloudGeo, cloudMat);
      globeGroup.add(cloudMesh);

      // 3. Soft orbital blue atmospheric corona halo
      const haloGeo = new THREE.SphereGeometry(GLOBE_RADIUS * 1.11, 48, 48);
      const haloMat = new THREE.ShaderMaterial({
        vertexShader: ATMOSPHERE_HALO_VERTEX_SHADER,
        fragmentShader: ATMOSPHERE_HALO_FRAGMENT_SHADER,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.BackSide,
      });
      globeGroup.add(new THREE.Mesh(haloGeo, haloMat));

      // 4. Interactive Human Creation Spark Beacons (luminous celestial points)
      const MAX_SPARK_POINTS = 640;
      const sparkPositions = new Float32Array(MAX_SPARK_POINTS * 3);
      const sparkColors = new Float32Array(MAX_SPARK_POINTS * 3);
      const sparkSizes = new Float32Array(MAX_SPARK_POINTS);
      const sparkSelected = new Float32Array(MAX_SPARK_POINTS);

      const sparkGeo = new THREE.BufferGeometry();
      const posAttr = new THREE.BufferAttribute(sparkPositions, 3);
      const colAttr = new THREE.BufferAttribute(sparkColors, 3);
      const sizeAttr = new THREE.BufferAttribute(sparkSizes, 1);
      const selAttr = new THREE.BufferAttribute(sparkSelected, 1);
      posAttr.setUsage(THREE.DynamicDrawUsage);
      colAttr.setUsage(THREE.DynamicDrawUsage);
      sizeAttr.setUsage(THREE.DynamicDrawUsage);
      selAttr.setUsage(THREE.DynamicDrawUsage);

      sparkGeo.setAttribute('position', posAttr);
      sparkGeo.setAttribute('aColor', colAttr);
      sparkGeo.setAttribute('aSize', sizeAttr);
      sparkGeo.setAttribute('aSelected', selAttr);
      sparkGeo.setDrawRange(0, 0);

      const sparkMat = new THREE.ShaderMaterial({
        vertexShader: SPARK_VERTEX_SHADER,
        fragmentShader: SPARK_FRAGMENT_SHADER,
        uniforms: {
          uPixelRatio: { value: renderer.getPixelRatio() },
          uTime: { value: 0 },
        },
        transparent: true,
        depthWrite: false,
        depthTest: true,
        blending: THREE.AdditiveBlending,
      });
      const sparkPoints = new THREE.Points(sparkGeo, sparkMat);
      sparkPoints.renderOrder = 3;
      globeGroup.add(sparkPoints);

      // 5. Locked Spark Hairline Glass Beacon Ring & Ignition Ripple
      const beaconGeo = new THREE.RingGeometry(0.017, 0.022, 36);
      const beaconMat = new THREE.MeshBasicMaterial({
        color: '#E0F2FE',
        transparent: true,
        opacity: 0.92,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const beaconMesh = new THREE.Mesh(beaconGeo, beaconMat);
      beaconMesh.visible = false;
      beaconMesh.renderOrder = 4;
      globeGroup.add(beaconMesh);

      const rippleGeo = new THREE.RingGeometry(0.022, 0.0245, 48);
      const rippleMat = new THREE.MeshBasicMaterial({
        color: '#BAE6FD',
        transparent: true,
        opacity: 0.0,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const rippleMesh = new THREE.Mesh(rippleGeo, rippleMat);
      rippleMesh.visible = false;
      rippleMesh.renderOrder = 4;
      globeGroup.add(rippleMesh);

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enablePan = false;
      controls.enableDamping = !isSoftwareGl;
      controls.dampingFactor = 0.07;
      controls.rotateSpeed = 0.58;
      controls.zoomSpeed = 0.8;
      controls.minDistance = 2.02;
      controls.maxDistance = 5.0;

      let flyTargetPos: THREE.Vector3 | null = null;
      let rippleStartTime = -1;
      let apiBlendTarget = 0.0;
      let isUserInteracting = false;
      let lastHudUpdate = 0;
      let lastDistBucket = Number(camera.position.length().toFixed(1));
      let rafId = 0;
      let renderRequested = false;

      const tmpColor = new THREE.Color();
      const pearlGold = new THREE.Color('#FDE68A');
      const icePearl = new THREE.Color('#E0F2FE');
      const tmpVec = new THREE.Vector3();
      const camDir = new THREE.Vector3();
      const upVec = new THREE.Vector3(0, 0, 1);

      const placeSurfaceRing = (mesh: THREE.Mesh, lat: number, lng: number, radiusOffset = 0.021) => {
        const [x, y, z] = latLngToXYZ(lat, lng, GLOBE_RADIUS + radiusOffset);
        mesh.position.set(x, y, z);
        const normal = new THREE.Vector3(x, y, z).normalize();
        mesh.quaternion.setFromUnitVectors(upVec, normal);
      };

      const syncPoints = (nodes: SparkClusterNode[], lockedId: string | null) => {
        const count = Math.min(nodes.length, MAX_SPARK_POINTS);
        let lockedNode: SparkClusterNode | null = null;

        for (let i = 0; i < count; i++) {
          const node = nodes[i];
          const [x, y, z] = latLngToXYZ(node.lat, node.lng, GLOBE_RADIUS + 0.02);
          sparkPositions[i * 3] = x;
          sparkPositions[i * 3 + 1] = y;
          sparkPositions[i * 3 + 2] = z;

          tmpColor.set(node.colorHex);
          tmpColor.lerp(node.isUserOrCurated ? pearlGold : icePearl, node.isUserOrCurated ? 0.55 : 0.45);
          sparkColors[i * 3] = tmpColor.r;
          sparkColors[i * 3 + 1] = tmpColor.g;
          sparkColors[i * 3 + 2] = tmpColor.b;

          const isLocked = node.id === lockedId;
          if (isLocked) lockedNode = node;

          const baseSize = node.isUserOrCurated ? 22 : 11 + node.weight * 11;
          sparkSizes[i] = isLocked ? baseSize * 1.45 : baseSize;
          sparkSelected[i] = isLocked ? 1.0 : 0.0;
        }

        posAttr.needsUpdate = true;
        colAttr.needsUpdate = true;
        sizeAttr.needsUpdate = true;
        selAttr.needsUpdate = true;
        sparkGeo.setDrawRange(0, count);

        if (lockedNode) {
          placeSurfaceRing(beaconMesh, lockedNode.lat, lockedNode.lng, 0.021);
          beaconMesh.visible = true;
        } else {
          beaconMesh.visible = false;
        }
      };

      const updateProjectedLabelsAndReticle = (allowAutoLock: boolean) => {
        const nodes = clusterNodesRef.current;
        if (nodes.length === 0) {
          setFloatingLabels([]);
          return;
        }

        const width = renderer.domElement.clientWidth || window.innerWidth;
        const height = renderer.domElement.clientHeight || window.innerHeight;
        camDir.copy(camera.position).normalize();

        type Candidate = {
          node: SparkClusterNode;
          sx: number;
          sy: number;
          centerDistSq: number;
          dot: number;
        };

        const candidates: Candidate[] = [];
        for (let i = 0; i < nodes.length; i++) {
          const node = nodes[i];
          const [x, y, z] = latLngToXYZ(node.lat, node.lng, GLOBE_RADIUS + 0.021);
          tmpVec.set(x, y, z);
          const dot = tmpVec.clone().normalize().dot(camDir);
          if (dot < 0.24) continue;

          tmpVec.project(camera);
          if (tmpVec.z > 1) continue;
          const sx = (tmpVec.x * 0.5 + 0.5) * width;
          const sy = (-tmpVec.y * 0.5 + 0.5) * height;
          const rightPad = width < 640 ? 156 : 120;
          if (sx < 36 || sx > width - rightPad || sy < 86 || sy > height - 185) continue;

          const dx = tmpVec.x;
          const dy = tmpVec.y;
          candidates.push({
            node,
            sx,
            sy,
            centerDistSq: dx * dx + dy * dy,
            dot,
          });
        }

        candidates.sort((a, b) => {
          const aScore = a.centerDistSq * (a.node.isUserOrCurated ? 0.72 : 1.0);
          const bScore = b.centerDistSq * (b.node.isUserOrCurated ? 0.72 : 1.0);
          return aScore - bScore;
        });

        let activeLockedId = lockedClusterIdRef.current;
        if (allowAutoLock && candidates.length > 0 && candidates[0].centerDistSq < 0.032) {
          if (candidates[0].node.id !== activeLockedId) {
            activeLockedId = candidates[0].node.id;
            lockedClusterIdRef.current = activeLockedId;
            setLockedClusterId(activeLockedId);
            syncPoints(nodes, activeLockedId);
          }
        }

        const picked: FloatingLabel[] = [];
        for (let i = 0; i < candidates.length && picked.length < 4; i++) {
          const c = candidates[i];
          const isLocked = c.node.id === activeLockedId;
          const collides = picked.some(
            (p) => Math.abs(p.x - c.sx) < 168 && Math.abs(p.y - c.sy) < 38
          );
          const dupTitle = picked.some((p) => p.title === c.node.primary.title);
          if ((collides || dupTitle) && !isLocked) continue;

          picked.push({
            id: c.node.id,
            title: c.node.primary.title,
            x: Math.round(c.sx),
            y: Math.round(c.sy),
            isLocked,
            count: c.node.count,
          });
        }

        setFloatingLabels(picked);
      };

      const renderFrame = (nowMs: number) => {
        renderRequested = false;
        const dt = 0.016;
        sparkMat.uniforms.uTime.value = nowMs * 0.001;

        if (!isSoftwareGl) {
          cloudMesh.rotation.y += 0.00028;
        }

        if (flyTargetPos) {
          const factor = isSoftwareGl ? 1.0 : 1 - Math.exp(-5.5 * dt);
          camera.position.lerp(flyTargetPos, factor);
          if (camera.position.distanceTo(flyTargetPos) < 0.015) {
            camera.position.copy(flyTargetPos);
            flyTargetPos = null;
          }
          camera.lookAt(0, 0, 0);
        }

        if (rippleStartTime > 0) {
          const elapsed = (nowMs - rippleStartTime) / 1000;
          if (elapsed < 1.6) {
            const scale = 1.0 + elapsed * 3.6;
            rippleMesh.scale.set(scale, scale, 1);
            rippleMat.opacity = Math.max(0, (1 - elapsed / 1.6) * 0.9);
            rippleMesh.visible = true;
          } else {
            rippleMesh.visible = false;
            rippleStartTime = -1;
          }
        }

        controls.update();

        const dist = camera.position.length();
        const roundedDist = Number((Math.round(dist * 5) / 5).toFixed(1));
        if (Math.abs(roundedDist - lastDistBucket) >= 0.2) {
          lastDistBucket = roundedDist;
          setCameraDistanceBucket(roundedDist);
        }

        if (apiBlendTarget > earthMat.uniforms.uApiBlend.value) {
          const nextBlend = isSoftwareGl
            ? apiBlendTarget
            : Math.min(apiBlendTarget, earthMat.uniforms.uApiBlend.value + dt * 2.4);
          earthMat.uniforms.uApiBlend.value = nextBlend;
        }

        renderer.render(scene, camera);

        if (nowMs - lastHudUpdate > 140) {
          lastHudUpdate = nowMs;
          updateProjectedLabelsAndReticle(isUserInteracting);
        }

        if (!isSoftwareGl) {
          rafId = window.requestAnimationFrame(renderFrame);
        } else if (
          flyTargetPos ||
          rippleStartTime > 0 ||
          apiBlendTarget > earthMat.uniforms.uApiBlend.value
        ) {
          rafId = window.requestAnimationFrame(renderFrame);
        }
      };

      const requestRender = () => {
        if (!isSoftwareGl) return;
        if (!renderRequested) {
          renderRequested = true;
          rafId = window.requestAnimationFrame(renderFrame);
        }
      };

      controls.addEventListener('start', () => {
        flyTargetPos = null;
        isUserInteracting = true;
        requestRender();
      });
      controls.addEventListener('change', () => {
        requestRender();
      });
      controls.addEventListener('end', () => {
        isUserInteracting = false;
        updateProjectedLabelsAndReticle(true);
        requestRender();
      });

      let downX = 0;
      let downY = 0;
      const onPointerDown = (e: PointerEvent) => {
        downX = e.clientX;
        downY = e.clientY;
      };
      const onPointerUp = (e: PointerEvent) => {
        const moveDist = Math.hypot(e.clientX - downX, e.clientY - downY);
        if (moveDist > 6) return;

        const rect = renderer.domElement.getBoundingClientRect();
        const px = e.clientX - rect.left;
        const py = e.clientY - rect.top;
        const nodes = clusterNodesRef.current;
        camDir.copy(camera.position).normalize();

        let closest: SparkClusterNode | null = null;
        let bestDist = 34;

        for (let i = 0; i < nodes.length; i++) {
          const node = nodes[i];
          const [x, y, z] = latLngToXYZ(node.lat, node.lng, GLOBE_RADIUS + 0.021);
          tmpVec.set(x, y, z);
          if (tmpVec.clone().normalize().dot(camDir) < 0.15) continue;
          tmpVec.project(camera);
          const sx = (tmpVec.x * 0.5 + 0.5) * rect.width;
          const sy = (-tmpVec.y * 0.5 + 0.5) * rect.height;
          const d = Math.hypot(sx - px, sy - py);
          if (d < bestDist) {
            bestDist = d;
            closest = node;
          }
        }

        if (closest) {
          lockedClusterIdRef.current = closest.id;
          setLockedClusterId(closest.id);
          syncPoints(nodes, closest.id);
          const dist = Math.min(camera.position.length(), 2.42);
          flyTargetPos = buildOrbitCameraVec(closest.lat, closest.lng, dist);
          updateProjectedLabelsAndReticle(false);
          requestRender();
        }
      };

      renderer.domElement.addEventListener('pointerdown', onPointerDown);
      renderer.domElement.addEventListener('pointerup', onPointerUp);

      const handleResize = () => {
        const w = mount.clientWidth || window.innerWidth;
        const h = mount.clientHeight || window.innerHeight;
        camera.aspect = w / Math.max(1, h);
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        sparkMat.uniforms.uPixelRatio.value = renderer.getPixelRatio();
        updateProjectedLabelsAndReticle(false);
        requestRender();
      };
      const resizeObserver = new ResizeObserver(handleResize);
      resizeObserver.observe(mount);

      sceneApiRef.current = {
        syncPoints: (nodes, lockedId) => {
          syncPoints(nodes, lockedId);
          updateProjectedLabelsAndReticle(false);
          requestRender();
        },
        flyToLatLng: (lat, lng, targetDist) => {
          const dist = targetDist ?? Math.min(camera.position.length(), 2.38);
          flyTargetPos = buildOrbitCameraVec(lat, lng, dist);
          requestRender();
        },
        triggerIgnitionAt: (lat, lng) => {
          placeSurfaceRing(rippleMesh, lat, lng, 0.023);
          rippleStartTime = performance.now();
          requestRender();
        },
        requestRender,
      };

      // Load live high-resolution Open Earth API textures (Esri World Imagery + NASA GIBS)
      const isCompactViewport = window.innerWidth < 768;
      loadOpenEarthTextures({
        highRes: !isSoftwareGl && !isCompactViewport,
        anisotropy: maxAniso,
      })
        .then((loaded) => {
          if (disposed) {
            loaded.satelliteTex.dispose();
            if (loaded.physicalTex !== loaded.satelliteTex) loaded.physicalTex.dispose();
            loaded.reliefTex?.dispose();
            loaded.landWaterMaskTex?.dispose();
            return;
          }
          loadedApiTextures.push(loaded.satelliteTex);
          if (loaded.physicalTex !== loaded.satelliteTex) {
            loadedApiTextures.push(loaded.physicalTex);
          }
          if (loaded.reliefTex) loadedApiTextures.push(loaded.reliefTex);
          if (loaded.landWaterMaskTex) loadedApiTextures.push(loaded.landWaterMaskTex);

          earthMat.uniforms.uApiSatellite.value = loaded.satelliteTex;
          earthMat.uniforms.uApiPhysical.value = loaded.physicalTex;
          if (loaded.reliefTex) {
            earthMat.uniforms.uApiRelief.value = loaded.reliefTex;
            earthMat.uniforms.uHasRelief.value = 1.0;
          }
          if (loaded.landWaterMaskTex) {
            earthMat.uniforms.uApiMask.value = loaded.landWaterMaskTex;
            earthMat.uniforms.uHasApiMask.value = 1.0;
          }

          apiBlendTarget = 1.0;
          if (isSoftwareGl) {
            earthMat.uniforms.uApiBlend.value = 1.0;
          }
          setEarthApiStatus('live');
          setEarthApiCredit(loaded.providerLabel);
          renderer.render(scene, camera);
          requestRender();
        })
        .catch(() => {
          if (disposed) return;
          setEarthApiStatus('fallback');
          setEarthApiCredit('离线地理缓存');
        });

      syncPoints(clusterNodesRef.current, lockedClusterIdRef.current);
      renderer.render(scene, camera);
      updateProjectedLabelsAndReticle(false);
      if (!isSoftwareGl) {
        rafId = window.requestAnimationFrame(renderFrame);
      }

      return () => {
        disposed = true;
        window.cancelAnimationFrame(rafId);
        resizeObserver.disconnect();
        renderer.domElement.removeEventListener('pointerdown', onPointerDown);
        renderer.domElement.removeEventListener('pointerup', onPointerUp);
        controls.dispose();
        earthGeo.dispose();
        earthMat.dispose();
        texFallback.dispose();
        texLandMask.dispose();
        loadedApiTextures.forEach((t) => t.dispose());
        cloudGeo.dispose();
        cloudMat.dispose();
        cloudTex.dispose();
        haloGeo.dispose();
        haloMat.dispose();
        sparkGeo.dispose();
        sparkMat.dispose();
        beaconGeo.dispose();
        beaconMat.dispose();
        rippleGeo.dispose();
        rippleMat.dispose();
        renderer.dispose();
        sceneApiRef.current = null;
      };
    } catch {
      setWebglFallbackError('当前设备未能启动 WebGL 3D 地球，你仍可切换至「纸页馆藏」浏览人类档案。');
    }
  }, []);

  useEffect(() => {
    sceneApiRef.current?.syncPoints(clusterNodes, lockedCluster?.id ?? null);
  }, [clusterNodes, lockedCluster?.id]);

  useEffect(() => {
    if (!focusSparkId) return;
    const found =
      clusterNodes.find((c) => c.id === focusSparkId) ??
      clusterNodes.find((c) => c.members.some((m) => m.id === focusSparkId));
    if (found) {
      setLockedClusterId(found.id);
      sceneApiRef.current?.flyToLatLng(found.lat, found.lng, 2.25);
      sceneApiRef.current?.triggerIgnitionAt(found.lat, found.lng);
      onFocusHandled();
    }
  }, [focusSparkId, clusterNodes, onFocusHandled]);

  const stepLockedCluster = useCallback(
    (delta: number) => {
      if (clusterNodes.length === 0) return;
      const idx = lockedCluster
        ? clusterNodes.findIndex((c) => c.id === lockedCluster.id)
        : 0;
      const nextIdx = (idx + delta + clusterNodes.length) % clusterNodes.length;
      const target = clusterNodes[nextIdx];
      setLockedClusterId(target.id);
      sceneApiRef.current?.flyToLatLng(target.lat, target.lng);
    },
    [clusterNodes, lockedCluster]
  );

  const lockedPrimary = lockedCluster?.primary ?? null;
  const lockedIsFullCreation = lockedPrimary ? !lockedPrimary.isAmbient : false;
  const lockedBookmarked = lockedPrimary ? bookmarkedIds.has(lockedPrimary.id) : false;

  const handleOpenLockedCreation = () => {
    if (!lockedPrimary) return;
    if (!lockedPrimary.isAmbient) {
      onSelectCreation(lockedPrimary);
    } else {
      onOpenStudioWithContext({
        year: lockedPrimary.year,
        lat: lockedPrimary.lat,
        lng: lockedPrimary.lng,
        location: lockedPrimary.location,
        tag: lockedPrimary.tags[0],
      });
    }
  };

  return (
    <section
      data-testid="earth-globe-view"
      data-visible-sparks={filteredSparks.length}
      data-cluster-count={clusterNodes.length}
      data-current-year={currentYear}
      data-earth-api-status={earthApiStatus}
      data-locked-title={lockedPrimary?.title ?? ''}
      aria-label="Humanity 地球文明星图"
      style={{
        background:
          'radial-gradient(circle at 50% 45%, #0D1B30 0%, #050914 68%, #02050B 100%)',
      }}
      className="relative w-full h-[100dvh] min-h-[640px] overflow-hidden text-slate-100 select-none"
    >
      {/* Isolated WebGL mount — zero React children inside */}
      <div
        ref={canvasMountRef}
        className="absolute inset-0 cursor-grab active:cursor-grabbing"
        aria-hidden="true"
      />

      {webglFallbackError && (
        <div className="absolute inset-0 flex items-center justify-center p-6 bg-[#050914]">
          <div className="max-w-md glass-hud p-6 text-center space-y-3">
            <p className="font-hand text-3xl text-white">星图地球暂未启用</p>
            <p className="text-sm text-slate-300 leading-relaxed">{webglFallbackError}</p>
          </div>
        </div>
      )}

      {/* Whisper-Thin Orbital Sighting Reticle */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-10 flex items-center justify-center"
      >
        <div className="w-8 h-8 rounded-full border border-white/35 flex items-center justify-center">
          <div className="w-1 h-1 rounded-full bg-white/80" />
        </div>
      </div>

      {/* Projected Hairline Glass Micro-Labels (max 4, non-overlapping) */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
        {floatingLabels.map((lbl) => (
          <div
            key={lbl.id}
            style={{
              transform: `translate3d(${lbl.x + 14}px, ${lbl.y - 16}px, 0)`,
            }}
            className="absolute top-0 left-0 will-change-transform"
          >
            {lbl.isLocked ? (
              <div className="px-2.5 py-1 bg-[#08101E]/72 border border-white/22 rounded-[8px] shadow-[0_6px_18px_rgba(0,0,0,0.45)]">
                <div className="font-archive-mono text-[10px] tracking-[0.06em] text-sky-300/95">
                  LOCKED{lbl.count > 1 ? ` · ${lbl.count}` : ''}
                </div>
                <div className="text-xs font-medium text-white whitespace-nowrap">
                  {lbl.title}
                </div>
              </div>
            ) : (
              <div className="px-2 py-0.5 bg-[#08101E]/52 border border-white/12 rounded-[6px] text-[11px] text-slate-200/90 whitespace-nowrap">
                {lbl.title}
                {lbl.count > 1 ? ` (+${lbl.count - 1})` : ''}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Top-Right Unboxed Weak-GUI Temporal Readout (recedes cleanly into orbital space) */}
      <div className="pointer-events-none absolute top-[112px] md:top-20 right-4 md:right-8 z-20 text-right">
        <div className="flex items-baseline justify-end gap-1.5">
          <span
            data-testid="epoch-year-display"
            className="font-archive-mono text-3xl sm:text-5xl font-light tracking-tight text-white/90 leading-none drop-shadow-[0_2px_12px_rgba(0,0,0,0.55)]"
          >
            {formattedYear.numeric}
          </span>
          <span className="font-archive-mono text-xs tracking-[0.14em] text-sky-300/85">
            {formattedYear.suffix}
          </span>
        </div>
        <p className="mt-1.5 font-archive-mono text-[11px] text-slate-300/80 whitespace-nowrap drop-shadow-[0_1px_6px_rgba(0,0,0,0.65)]">
          {formattedYear.fullZh} · {filteredSparks.length} 印记
          <span className="hidden sm:inline"> · {clusterNodes.length} 簇</span>
        </p>
      </div>

      {/* Bottom-Left Translucent Smoked-Glass Discovery Card */}
      {lockedPrimary && (
        <div
          className={`absolute left-3 right-3 sm:right-auto sm:left-6 md:left-8 z-20 max-w-[388px] transition-all duration-200 ${
            isDockCollapsed ? 'bottom-16' : 'bottom-[214px] sm:bottom-[142px]'
          }`}
        >
          <div className="glass-hud px-4 py-3.5 sm:px-5 sm:py-4 space-y-2">
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span className="font-archive-mono tracking-[0.06em] text-sky-300/90">
                {lockedPrimary.eraLabel}
              </span>
              <span className="font-archive-mono text-slate-400">
                {lockedPrimary.lat.toFixed(1)}°, {lockedPrimary.lng.toFixed(1)}°
              </span>
            </div>

            <h1 className="font-hand text-2xl sm:text-[1.75rem] leading-[1.2] text-white">
              {lockedPrimary.title}
            </h1>

            <p className="text-xs text-slate-300/90 flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span className="text-slate-100 font-medium">{lockedPrimary.authorName}</span>
              {lockedPrimary.location && (
                <>
                  <span aria-hidden="true" className="text-slate-500">·</span>
                  <span>{lockedPrimary.location}</span>
                </>
              )}
              <span aria-hidden="true" className="text-slate-500">·</span>
              <span className="text-sky-200/85">
                {lockedPrimary.tags.join(' / ')}
              </span>
            </p>

            <p className="hidden sm:block text-xs text-slate-300/80 leading-relaxed line-clamp-2">
              {lockedPrimary.excerpt}
            </p>

            <div className="pt-1.5 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleOpenLockedCreation}
                className="glass-btn-primary inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap"
              >
                {lockedIsFullCreation ? (
                  <>
                    <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>展开阅读</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>以此灵感落笔</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => stepLockedCluster(-1)}
                aria-label="上一个光点"
                className="glass-btn p-1.5 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => stepLockedCluster(1)}
                className="glass-btn inline-flex items-center gap-1 px-2.5 py-1.5 text-xs cursor-pointer whitespace-nowrap"
              >
                <span>下一个</span>
                <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>

              {lockedIsFullCreation && (
                <button
                  type="button"
                  onClick={() => onToggleBookmark(lockedPrimary.id)}
                  aria-label={lockedBookmarked ? '取消珍藏' : '珍藏此作'}
                  aria-pressed={lockedBookmarked}
                  className={`p-1.5 cursor-pointer ${
                    lockedBookmarked ? 'glass-btn-primary' : 'glass-btn'
                  }`}
                >
                  <Bookmark
                    className={`w-3.5 h-3.5 ${lockedBookmarked ? 'fill-slate-900' : ''}`}
                    aria-hidden="true"
                  />
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Subtle Bottom-Right Whisper Attribution */}
      <div
        aria-hidden="true"
        className={`hidden xl:block pointer-events-none absolute right-8 z-10 text-right font-archive-mono text-[10.5px] leading-relaxed text-slate-400/75 ${
          isDockCollapsed ? 'bottom-16' : 'bottom-[142px]'
        }`}
      >
        <div>拖拽旋转 · 滚轮缩放 · 按 H 收起</div>
        <div className="opacity-80">{earthApiCredit}</div>
      </div>

      {/* Unified Collapsible Translucent Glass Bottom Timeline Dock */}
      <div className="absolute left-3 right-3 md:left-6 md:right-6 bottom-3 md:bottom-4 z-20">
        {isDockCollapsed ? (
          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => setIsDockCollapsed(false)}
              className="glass-hud inline-flex items-center gap-2 px-4 py-2 text-xs text-slate-100 hover:border-white/30 cursor-pointer"
            >
              <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
              <span>展开时间轴（{formattedYear.fullZh}）</span>
            </button>
          </div>
        ) : (
          <div className="glass-dock px-3.5 sm:px-5 py-2.5 sm:py-3 space-y-2.5 text-slate-100">
            {/* Row 1: Hairline Glass Timeline Scrubber (30,000 BCE -> 2026 -> 2150) */}
            <div className="flex flex-col sm:flex-row sm:items-center gap-3">
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    if (!isPlayingTimeline && timelinePos >= 950) {
                      onTimelinePosChange(0);
                    }
                    setIsPlayingTimeline((prev) => !prev);
                  }}
                  aria-label={isPlayingTimeline ? '暂停时间轴演进' : '播放历史演进'}
                  className="glass-btn inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium cursor-pointer whitespace-nowrap"
                >
                  {isPlayingTimeline ? (
                    <>
                      <Pause className="w-3.5 h-3.5 text-sky-300" aria-hidden="true" />
                      <span>暂停</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5 text-sky-300" aria-hidden="true" />
                      <span>演进</span>
                    </>
                  )}
                </button>
                <span className="font-archive-mono text-xs text-slate-200/90 whitespace-nowrap">
                  {formattedYear.fullZh}
                </span>
              </div>

              {/* Scrubber track + minimal clickable era stops */}
              <div className="flex-1 min-w-0 pt-0.5">
                <div className="relative flex items-center">
                  <label htmlFor="earth-timeline-scrubber" className="sr-only">
                    拖动时间轴，从公元前 30,000 年到今天与未来
                  </label>
                  <input
                    id="earth-timeline-scrubber"
                    data-testid="timeline-scrubber"
                    type="range"
                    min={0}
                    max={1000}
                    step={2}
                    value={timelinePos}
                    onChange={(e) => {
                      setIsPlayingTimeline(false);
                      onTimelinePosChange(Number(e.target.value));
                    }}
                    style={{
                      background: `linear-gradient(to right, rgba(125,211,252,0.88) 0%, rgba(248,250,252,0.95) ${
                        timelinePos / 10
                      }%, rgba(255,255,255,0.16) ${timelinePos / 10}%, rgba(255,255,255,0.16) 100%)`,
                    }}
                    className="earth-timeline-range w-full cursor-pointer"
                  />
                </div>
                <div className="mt-1.5 flex items-center justify-between gap-1 font-archive-mono text-[10px] overflow-x-auto no-scrollbar">
                  {TIMELINE_STOPS.map((stop) => {
                    const isNear = Math.abs(timelinePos - stop.pos) <= 35;
                    return (
                      <button
                        key={stop.pos}
                        type="button"
                        onClick={() => {
                          setIsPlayingTimeline(false);
                          onTimelinePosChange(stop.pos);
                        }}
                        className={`whitespace-nowrap cursor-pointer px-1.5 py-0.5 rounded-[5px] transition-colors ${
                          isNear
                            ? 'text-white bg-white/15 font-medium'
                            : 'text-slate-400 hover:text-slate-100'
                        }`}
                      >
                        {stop.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Quick create at current timeline year */}
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    onOpenStudioWithContext({
                      year: currentYear,
                      lat: lockedPrimary?.lat ?? 32.1,
                      lng: lockedPrimary?.lng ?? 118.8,
                      location: lockedPrimary?.location,
                      tag: selectedTag !== 'all' ? selectedTag : undefined,
                    })
                  }
                  className="glass-btn-primary inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>在此年代落笔</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsDockCollapsed(true)}
                  aria-label="收起时间轴与标签栏"
                  title="收起面板 (快捷键 H)"
                  className="glass-btn p-1.5 cursor-pointer"
                >
                  <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Row 2: Hairline Glass Tag Filter & Density Mode */}
            <div className="pt-2 border-t border-white/10 flex items-center justify-between gap-3">
              <div
                role="group"
                aria-label="按内容标签筛选地球光点"
                className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5 flex-1 min-w-0"
              >
                <button
                  type="button"
                  onClick={() => onSelectTag('all')}
                  aria-pressed={selectedTag === 'all'}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs whitespace-nowrap shrink-0 rounded-[7px] border transition-colors cursor-pointer ${
                    selectedTag === 'all'
                      ? 'bg-white/18 text-white border-white/30 font-medium'
                      : 'bg-transparent text-slate-300/85 border-white/10 hover:bg-white/8 hover:text-white'
                  }`}
                >
                  <span>全部</span>
                  <span className="font-archive-mono text-[10.5px] opacity-75">
                    {tagCounts.reduce((acc, item) => acc + item.count, 0) > 0
                      ? allSparks.filter((s) => s.year <= currentYear).length
                      : 0}
                  </span>
                </button>

                {tagCounts.map((item) => {
                  const active = selectedTag === item.tag;
                  return (
                    <button
                      key={item.tag}
                      type="button"
                      onClick={() => onSelectTag(active ? 'all' : item.tag)}
                      aria-pressed={active}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs whitespace-nowrap shrink-0 rounded-[7px] border transition-colors cursor-pointer ${
                        active
                          ? 'bg-white/18 text-white border-sky-300/50 font-medium'
                          : 'bg-transparent text-slate-300/80 border-white/10 hover:bg-white/8 hover:text-white'
                      }`}
                    >
                      <span>{item.tag}</span>
                      <span className="font-archive-mono text-[10px] opacity-70">
                        {item.count}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div
                role="group"
                aria-label="光点性能与密度模式"
                className="hidden md:flex items-center gap-1 shrink-0 border-l border-white/10 pl-3"
              >
                <Layers className="w-3.5 h-3.5 text-slate-400 mr-1" aria-hidden="true" />
                {DENSITY_OPTIONS.map((opt) => {
                  const active = densityMode === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      title={opt.hint}
                      onClick={() => onDensityModeChange(opt.id)}
                      aria-pressed={active}
                      className={`px-2 py-1 text-[11px] rounded-[6px] whitespace-nowrap transition-colors cursor-pointer ${
                        active
                          ? 'bg-white/16 text-white font-medium'
                          : 'text-slate-400 hover:text-slate-100'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
