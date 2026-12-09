import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Maximize2, Minimize2, RefreshCw, RotateCcw } from 'lucide-react';
import type { AminoAcidGroup, TranslatedCodon } from '../biology.ts';
import { AMINO_GROUP_VISUALS } from '../theme.ts';

export interface ProteinViewerProps {
  aminoAcids: TranslatedCodon[];
  reachedStopCodon: boolean;
  stopCodon: TranslatedCodon | null;
  hasStartCodon: boolean;
  statusMessage: string;
  leftoverBases: string;
  viewMode: '3d' | '2d';
  onViewModeChange: (mode: '3d' | '2d') => void;
  selectedIndex: number | null;
  onSelectBead: (index: number | null) => void;
  changedIndices?: ReadonlySet<number>;
  highlightedIndices?: ReadonlySet<number>;
  highlightStop?: boolean;
  filterActive?: boolean;
  compact?: boolean;
  title?: string;
}

const _raycaster = new THREE.Raycaster();
const _pointer = new THREE.Vector2();

function detectWebGLSupport(): { supported: boolean; isSoftwareGl: boolean } {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) {
      return { supported: false, isSoftwareGl: true };
    }
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    const isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    return { supported: true, isSoftwareGl };
  } catch {
    return { supported: false, isSoftwareGl: true };
  }
}

function createLabelSprite(
  primaryText: string,
  subText: string,
  accentHex: string,
  isHighlighted: boolean,
  maxAnisotropy: number,
): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 112;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Clean rounded card background
    const x = 10;
    const y = 10;
    const w = 236;
    const h = 92;
    const r = 18;
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();

    ctx.fillStyle = isHighlighted ? '#0F172A' : '#FFFFFF';
    ctx.fill();
    ctx.lineWidth = isHighlighted ? 6 : 4;
    ctx.strokeStyle = isHighlighted ? '#0284C7' : accentHex;
    ctx.stroke();

    // Primary label: 3-letter & 1-letter name e.g. "Met (M)"
    ctx.fillStyle = isHighlighted ? '#FFFFFF' : '#0F172A';
    ctx.font = '700 34px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(primaryText, canvas.width / 2, 44);

    // Sub label: codon number and RNA triplet e.g. "#1 · AUG"
    ctx.fillStyle = isHighlighted ? '#BAE6FD' : '#475569';
    ctx.font = '600 22px "IBM Plex Mono", monospace';
    ctx.fillText(subText, canvas.width / 2, 78);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.min(maxAnisotropy, 8);
  texture.needsUpdate = true;

  const material = new THREE.SpriteMaterial({
    map: texture,
    transparent: true,
    depthTest: true,
  });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(1.55, 0.68, 1);
  return sprite;
}

function createStopStripeTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Deep slate base
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(0, 0, size, size);

    // Seamlessly tiling 45-degree diagonal crimson hazard stripes
    const pitch = 64;
    const stripeWidth = 28;
    ctx.fillStyle = '#DC2626';
    for (let offset = -size; offset <= size * 2; offset += pitch) {
      ctx.beginPath();
      ctx.moveTo(offset, 0);
      ctx.lineTo(offset + stripeWidth, 0);
      ctx.lineTo(offset + stripeWidth - size, size);
      ctx.lineTo(offset - size, size);
      ctx.closePath();
      ctx.fill();

      // Subtle bright crimson rim highlight along each stripe edge
      ctx.strokeStyle = '#FCA5A5';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(offset, 0);
      ctx.lineTo(offset - size, size);
      ctx.stroke();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(3, 2);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.min(maxAnisotropy, 8);
  texture.needsUpdate = true;
  return texture;
}

function disposeObject3D(root: THREE.Object3D): void {
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.Sprite) {
      if (obj instanceof THREE.Mesh && obj.geometry) {
        obj.geometry.dispose();
      }
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mat of mats) {
        if (!mat) continue;
        if ('map' in mat && mat.map instanceof THREE.Texture) {
          mat.map.dispose();
        }
        mat.dispose();
      }
    }
  });
}

function getBeadPosition(index: number, total: number): THREE.Vector3 {
  const spacing = 1.95;
  const x = (index - (total - 1) / 2) * spacing;
  const y = Math.sin(index * 0.72) * 0.42;
  const z = Math.cos(index * 0.62) * 0.48;
  return new THREE.Vector3(x, y, z);
}

/**
 * Compact 3D alpha-helix / hydrophobic-core fold along the X axis:
 * Nonpolar (hydrophobic) residues tuck closer to the central core while
 * polar and charged (hydrophilic) residues project outward toward water.
 * Stays cleanly above the y = -1.65 stage floor for any chain length.
 */
function getFoldedBeadPosition(
  index: number,
  total: number,
  group: AminoAcidGroup,
): THREE.Vector3 {
  if (total <= 1) return new THREE.Vector3(0, 0.35, 0);
  const x = (index - (total - 1) / 2) * 0.94;
  const angle = index * 1.48;
  const radius =
    group === 'nonpolar' ? 1.15 : group === 'stop' ? 1.42 : 1.72;
  const y = 0.48 + Math.sin(angle) * (radius * 0.68);
  const z = Math.cos(angle) * radius;
  return new THREE.Vector3(x, y, z);
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

interface ThreeSceneController {
  rebuild: (
    aminoAcids: TranslatedCodon[],
    reachedStopCodon: boolean,
    stopCodon: TranslatedCodon | null,
    selectedIndex: number | null,
    changedIndices?: ReadonlySet<number>,
    highlightedIndices?: ReadonlySet<number>,
    highlightStop?: boolean,
    filterActive?: boolean,
  ) => void;
  setAutoRotate: (enabled: boolean) => void;
  setFolded: (folded: boolean) => void;
  resetCamera: () => void;
  dispose: () => void;
}

export function ProteinViewer({
  aminoAcids,
  reachedStopCodon,
  stopCodon,
  hasStartCodon,
  statusMessage,
  leftoverBases,
  viewMode,
  onViewModeChange,
  selectedIndex,
  onSelectBead,
  changedIndices,
  highlightedIndices,
  highlightStop = false,
  filterActive = false,
  compact = false,
  title = 'Protein chain',
}: ProteinViewerProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<ThreeSceneController | null>(null);
  const onSelectRef = useRef(onSelectBead);
  onSelectRef.current = onSelectBead;

  const [webglUnavailable, setWebglUnavailable] = useState(false);
  const [autoRotate, setAutoRotate] = useState(false);
  const autoRotateRef = useRef(autoRotate);
  autoRotateRef.current = autoRotate;
  const [isFolded, setIsFolded] = useState(false);
  const isFoldedRef = useRef(isFolded);
  isFoldedRef.current = isFolded;

  const effectiveMode: '3d' | '2d' = webglUnavailable ? '2d' : viewMode;

  // Mount Three.js scene once while in 3D mode
  useEffect(() => {
    if (effectiveMode !== '3d') return;
    const container = mountRef.current;
    if (!container) return;

    const { supported, isSoftwareGl } = detectWebGLSupport();
    if (!supported) {
      setWebglUnavailable(true);
      return;
    }

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglUnavailable(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf1f5f9);
    scene.fog = new THREE.Fog(0xf1f5f9, 22, 54);

    // Studio environment reflections
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envRT = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envRT.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    const initialW = Math.max(container.clientWidth, 320);
    const initialH = Math.max(container.clientHeight, 260);
    renderer.setSize(initialW, initialH, false);

    const camera = new THREE.PerspectiveCamera(42, initialW / initialH, 0.1, 100);
    camera.position.set(0, 2.2, 10.5);

    // 3-point warm/cool studio lighting rig
    const hemiLight = new THREE.HemisphereLight(0xe0f2fe, 0xcbd5e1, 0.9);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfffbeb, 1.45);
    keyLight.position.set(6, 10, 8);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 30;
      keyLight.shadow.camera.left = -14;
      keyLight.shadow.camera.right = 14;
      keyLight.shadow.camera.top = 8;
      keyLight.shadow.camera.bottom = -8;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xdbeafe, 0.65);
    rimLight.position.set(-7, 5, -6);
    scene.add(rimLight);

    // Grounded lab bench plane with subtle concentric instrument dial rings
    const floorGeo = new THREE.PlaneGeometry(60, 60);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.92,
      metalness: 0.0,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -1.65;
    floor.receiveShadow = !isSoftwareGl;
    scene.add(floor);

    const stageRingsGroup = new THREE.Group();
    const ringRadii = [3.6, 6.8, 10.2];
    for (const r of ringRadii) {
      const dialGeo = new THREE.RingGeometry(r - 0.03, r + 0.03, 72);
      const dialMat = new THREE.MeshBasicMaterial({
        color: 0xcbd5e1,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      const dialMesh = new THREE.Mesh(dialGeo, dialMat);
      dialMesh.rotation.x = -Math.PI / 2;
      dialMesh.position.y = -1.62;
      stageRingsGroup.add(dialMesh);
    }
    scene.add(stageRingsGroup);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.08;
    controls.enablePan = true;
    controls.minDistance = 4;
    controls.maxDistance = 32;
    controls.maxPolarAngle = Math.PI * 0.48;
    controls.target.set(0, 0.1, 0);

    const chainGroup = new THREE.Group();
    scene.add(chainGroup);

    let clickTargets: THREE.Object3D[] = [];
    let defaultCameraPos = new THREE.Vector3(0, 2.2, 10.5);
    let defaultTarget = new THREE.Vector3(0, 0.1, 0);

    // Animated folding state (interpolates smoothly between linear and folded 3D positions)
    let nodeGroups: THREE.Group[] = [];
    let linearPositions: THREE.Vector3[] = [];
    let foldedPositions: THREE.Vector3[] = [];
    let backboneMesh: THREE.Mesh | null = null;
    let foldProgress = isFoldedRef.current ? 1 : 0;
    let targetFoldProgress = isFoldedRef.current ? 1 : 0;
    let lastFoldTime = performance.now();

    function applyFoldInterpolation(rawProgress: number) {
      if (nodeGroups.length === 0) return;
      const eased = easeInOutCubic(THREE.MathUtils.clamp(rawProgress, 0, 1));
      const currentPositions: THREE.Vector3[] = [];
      for (let i = 0; i < nodeGroups.length; i++) {
        const pos = new THREE.Vector3().lerpVectors(
          linearPositions[i],
          foldedPositions[i],
          eased,
        );
        nodeGroups[i].position.copy(pos);
        currentPositions.push(pos);
      }
      if (backboneMesh && currentPositions.length >= 2) {
        const curve = new THREE.CatmullRomCurve3(currentPositions);
        const newGeo = new THREE.TubeGeometry(
          curve,
          Math.max(currentPositions.length * 14, 24),
          0.14,
          12,
          false,
        );
        backboneMesh.geometry.dispose();
        backboneMesh.geometry = newGeo;
      }
    }

    // Coalesced on-demand render loop (zero idle CPU burn, software-GL safe)
    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let disposed = false;
    let autoRotateEnabled = autoRotateRef.current;
    let userDragging = false;
    let lastSpinTime = performance.now();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext();
      if ('fenceSync' in gl) {
        const gl2 = gl as WebGL2RenderingContext;
        const sync = gl2.fenceSync(gl2.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl2.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl2.deleteSync(sync);
            return;
          }
          const state = sync && gl2.getSyncParameter(sync, gl2.SYNC_STATUS);
          if (state === gl2.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl2.deleteSync(sync);
            frameId = window.setTimeout(cb, 60);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } else {
        frameId = window.setTimeout(cb, 60);
      }
    }

    function requestRender() {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = window.requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;
        const now = performance.now();

        // Advance folding animation smoothly (~0.85s transition)
        let isFoldingNow = false;
        if (Math.abs(foldProgress - targetFoldProgress) > 0.001) {
          const dtFold = Math.min((now - lastFoldTime) / 1000, 0.08);
          const step = dtFold / 0.85;
          if (foldProgress < targetFoldProgress) {
            foldProgress = Math.min(targetFoldProgress, foldProgress + step);
          } else {
            foldProgress = Math.max(targetFoldProgress, foldProgress - step);
          }
          applyFoldInterpolation(foldProgress);
          isFoldingNow = Math.abs(foldProgress - targetFoldProgress) > 0.001;
        }
        lastFoldTime = now;

        if (autoRotateEnabled && !userDragging && chainGroup.children.length > 0) {
          const dt = Math.min((now - lastSpinTime) / 1000, 0.1);
          chainGroup.rotation.y += dt * 0.45;
        }
        lastSpinTime = now;
        const needsMoreDamping = controls.update();
        renderer.render(scene, camera);
        const done = () => {
          if (disposed) return;
          renderBusy = false;
          if (
            renderDirty ||
            isFoldingNow ||
            (controls.enableDamping && needsMoreDamping) ||
            (autoRotateEnabled && !userDragging && chainGroup.children.length > 0)
          ) {
            requestRender();
          }
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    }

    const onControlsChange = () => requestRender();
    const onControlsStart = () => {
      userDragging = true;
    };
    const onControlsEnd = () => {
      userDragging = false;
      lastSpinTime = performance.now();
      if (autoRotateEnabled) requestRender();
    };
    controls.addEventListener('change', onControlsChange);
    controls.addEventListener('start', onControlsStart);
    controls.addEventListener('end', onControlsEnd);

    // Tap / click raycasting (ignores drags > 8px)
    let downX = 0;
    let downY = 0;
    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };
    const onPointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - downX, e.clientY - downY);
      if (dist > 8) return;
      const rect = renderer.domElement.getBoundingClientRect();
      _pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      _raycaster.setFromCamera(_pointer, camera);
      const hits = _raycaster.intersectObjects(clickTargets, false);
      if (hits.length > 0) {
        const idx = hits[0].object.userData.aminoIndex;
        if (typeof idx === 'number') {
          onSelectRef.current(idx);
        }
      } else {
        onSelectRef.current(null);
      }
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(Math.floor(entry.contentRect.width), 200);
        const h = Math.max(Math.floor(entry.contentRect.height), 220);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
        requestRender();
      }
    });
    resizeObserver.observe(container);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();

    const rebuild: ThreeSceneController['rebuild'] = (
      aas,
      hasStop,
      stopItem,
      selIdx,
      changedSet,
      highlightSet,
      hlStop = false,
      isFilterOn = false,
    ) => {
      disposeObject3D(chainGroup);
      chainGroup.clear();
      clickTargets = [];
      nodeGroups = [];
      linearPositions = [];
      foldedPositions = [];
      backboneMesh = null;

      const totalNodes = aas.length + (hasStop && stopItem ? 1 : 0);
      if (totalNodes === 0) {
        requestRender();
        return;
      }

      const currentFoldEased = easeInOutCubic(
        THREE.MathUtils.clamp(foldProgress, 0, 1),
      );
      const positions: THREE.Vector3[] = [];
      for (let i = 0; i < totalNodes; i++) {
        const group: AminoAcidGroup =
          i < aas.length ? aas[i].entry.group : 'stop';
        const lin = getBeadPosition(i, totalNodes);
        const fld = getFoldedBeadPosition(i, totalNodes, group);
        linearPositions.push(lin);
        foldedPositions.push(fld);
        positions.push(new THREE.Vector3().lerpVectors(lin, fld, currentFoldEased));
      }

      // Peptide backbone connecting tube
      if (positions.length >= 2) {
        const curve = new THREE.CatmullRomCurve3(positions);
        const tubeGeo = new THREE.TubeGeometry(
          curve,
          Math.max(positions.length * 14, 24),
          0.14,
          12,
          false,
        );
        const tubeMat = new THREE.MeshStandardMaterial({
          color: 0x64748b,
          roughness: 0.32,
          metalness: 0.65,
        });
        const tubeMesh = new THREE.Mesh(tubeGeo, tubeMat);
        tubeMesh.castShadow = !isSoftwareGl;
        backboneMesh = tubeMesh;
        chainGroup.add(tubeMesh);
      }

      // Composite 3-part amino-acid bead assemblies
      aas.forEach((item, idx) => {
        const pos = positions[idx];
        const visual = AMINO_GROUP_VISUALS[item.entry.group];
        const isSelected = selIdx === idx;
        const isChanged = changedSet?.has(idx) ?? false;
        const isFilterMatch = isFilterOn && (highlightSet?.has(idx) ?? false);
        const isDimmed = isFilterOn && !isFilterMatch && !isSelected;

        const beadGroup = new THREE.Group();
        beadGroup.position.copy(pos);
        if (isFilterMatch) {
          beadGroup.scale.setScalar(1.09);
        } else if (isDimmed) {
          beadGroup.scale.setScalar(0.92);
        }

        // 1. Primary silhouette: main amino-acid bead sphere
        const sphereGeo = new THREE.SphereGeometry(0.62, 28, 22);
        const sphereMat = new THREE.MeshPhysicalMaterial({
          color: visual.hexNum,
          roughness: isDimmed ? 0.65 : 0.28,
          metalness: 0.06,
          clearcoat: isDimmed ? 0.05 : 0.35,
          clearcoatRoughness: 0.2,
          transparent: isDimmed,
          opacity: isDimmed ? 0.3 : 1,
          emissive:
            isSelected || isChanged || isFilterMatch ? visual.hexNum : 0x000000,
          emissiveIntensity: isFilterMatch
            ? 0.34
            : isSelected
              ? 0.28
              : isChanged
                ? 0.18
                : 0,
        });
        const sphere = new THREE.Mesh(sphereGeo, sphereMat);
        sphere.castShadow = !isSoftwareGl && !isDimmed;
        sphere.receiveShadow = !isSoftwareGl;
        sphere.userData.aminoIndex = idx;
        beadGroup.add(sphere);
        clickTargets.push(sphere);

        // 2. Secondary read: brushed metallic collar ring (emerald-gold Start beacon on Bead #1)
        const isStartBead = idx === 0;
        const collarGeo = new THREE.TorusGeometry(0.64, 0.055, 12, 32);
        const collarMat = new THREE.MeshStandardMaterial({
          color: isFilterMatch
            ? 0x0284c7
            : isSelected
              ? 0x0284c7
              : isChanged
                ? 0xf59e0b
                : isStartBead
                  ? 0x10b981
                  : 0xcbd5e1,
          roughness: 0.22,
          metalness: 0.85,
          transparent: isDimmed,
          opacity: isDimmed ? 0.3 : 1,
        });
        const collar = new THREE.Mesh(collarGeo, collarMat);
        collar.rotation.x = Math.PI / 2;
        beadGroup.add(collar);

        if (isFilterMatch) {
          const matchHaloGeo = new THREE.TorusGeometry(0.84, 0.045, 12, 40);
          const matchHaloMat = new THREE.MeshStandardMaterial({
            color: 0x38bdf8,
            emissive: 0x0284c7,
            emissiveIntensity: 0.65,
            roughness: 0.2,
            metalness: 0.45,
          });
          const matchHalo = new THREE.Mesh(matchHaloGeo, matchHaloMat);
          matchHalo.rotation.x = Math.PI / 3;
          matchHalo.rotation.y = -Math.PI / 6;
          beadGroup.add(matchHalo);
        }

        if (isStartBead) {
          const startHaloGeo = new THREE.TorusGeometry(0.84, 0.035, 10, 40);
          const startHaloMat = new THREE.MeshStandardMaterial({
            color: 0x059669,
            emissive: 0x059669,
            emissiveIntensity: isDimmed ? 0.05 : 0.25,
            roughness: 0.25,
            metalness: 0.65,
            transparent: isDimmed,
            opacity: isDimmed ? 0.3 : 1,
          });
          const startHalo = new THREE.Mesh(startHaloGeo, startHaloMat);
          startHalo.rotation.x = Math.PI / 2.6;
          startHalo.rotation.y = Math.PI / 8;
          beadGroup.add(startHalo);
        }

        // 3. Accent detail: molecular side-chain stem + cap nodule
        const dirY = idx % 2 === 0 ? -1 : 1;
        const stemGeo = new THREE.CylinderGeometry(0.08, 0.1, 0.42, 10);
        const stemMat = new THREE.MeshStandardMaterial({
          color: 0x94a3b8,
          roughness: 0.42,
          metalness: 0.55,
          transparent: isDimmed,
          opacity: isDimmed ? 0.25 : 1,
        });
        const stem = new THREE.Mesh(stemGeo, stemMat);
        stem.position.set(0, dirY * 0.72, 0.15);
        beadGroup.add(stem);

        const capGeo = new THREE.SphereGeometry(0.18, 16, 12);
        const capMat = new THREE.MeshStandardMaterial({
          color: visual.hexNum,
          roughness: 0.58,
          metalness: 0.1,
          transparent: isDimmed,
          opacity: isDimmed ? 0.25 : 1,
        });
        const cap = new THREE.Mesh(capGeo, capMat);
        cap.position.set(0, dirY * 0.94, 0.15);
        beadGroup.add(cap);

        // Crisp 3-letter & 1-letter label plaque above bead
        const labelSprite = createLabelSprite(
          `${item.entry.three} (${item.entry.one})`,
          isStartBead ? `START · ${item.codon}` : `#${item.codonIndex} · ${item.codon}`,
          isFilterMatch ? '#0284C7' : isStartBead ? '#059669' : visual.hex,
          isSelected || isChanged || isFilterMatch,
          maxAniso,
        );
        if (isDimmed && labelSprite.material instanceof THREE.SpriteMaterial) {
          labelSprite.material.opacity = 0.35;
        }
        labelSprite.position.set(0, 1.24, 0);
        beadGroup.add(labelSprite);

        nodeGroups.push(beadGroup);
        chainGroup.add(beadGroup);
      });

      // Stop codon end-cap marker (diagonal striped bead + glowing crimson outline)
      if (hasStop && stopItem) {
        const stopPos = positions[positions.length - 1];
        const stopDimmed = isFilterOn && !hlStop;
        const stopGroup = new THREE.Group();
        stopGroup.position.copy(stopPos);
        if (isFilterOn && hlStop) {
          stopGroup.scale.setScalar(1.08);
        } else if (stopDimmed) {
          stopGroup.scale.setScalar(0.92);
        }

        const stopStripeTex = createStopStripeTexture(maxAniso);
        const stopBeadGeo = new THREE.SphereGeometry(0.54, 28, 22);
        const stopBeadMat = new THREE.MeshPhysicalMaterial({
          map: stopStripeTex,
          roughness: 0.3,
          metalness: 0.12,
          clearcoat: 0.4,
          clearcoatRoughness: 0.18,
          emissive: 0x7f1d1d,
          emissiveIntensity: stopDimmed ? 0.04 : 0.18,
          transparent: stopDimmed,
          opacity: stopDimmed ? 0.3 : 1,
        });
        const stopBead = new THREE.Mesh(stopBeadGeo, stopBeadMat);
        stopBead.castShadow = !isSoftwareGl && !stopDimmed;
        stopBead.receiveShadow = !isSoftwareGl;
        stopGroup.add(stopBead);

        // Crisp silhouette glowing outline shell (visible from every camera angle)
        const outlineGeo = new THREE.SphereGeometry(0.6, 28, 22);
        const outlineMat = new THREE.MeshBasicMaterial({
          color: 0xef4444,
          side: THREE.BackSide,
          transparent: true,
          opacity: stopDimmed ? 0.2 : 0.88,
        });
        const outlineShell = new THREE.Mesh(outlineGeo, outlineMat);
        stopGroup.add(outlineShell);

        // Soft outer radiant crimson glow halo
        const glowAuraGeo = new THREE.SphereGeometry(0.7, 24, 18);
        const glowAuraMat = new THREE.MeshBasicMaterial({
          color: 0xf87171,
          side: THREE.BackSide,
          transparent: true,
          opacity: stopDimmed ? 0.06 : 0.26,
          depthWrite: false,
        });
        const glowAura = new THREE.Mesh(glowAuraGeo, glowAuraMat);
        stopGroup.add(glowAura);

        // Glowing crimson terminator rings
        const ringGeo = new THREE.TorusGeometry(0.66, 0.045, 12, 36);
        const ringMat = new THREE.MeshStandardMaterial({
          color: 0xef4444,
          emissive: 0xdc2626,
          emissiveIntensity: stopDimmed ? 0.1 : 0.65,
          roughness: 0.25,
          metalness: 0.5,
          transparent: stopDimmed,
          opacity: stopDimmed ? 0.28 : 1,
        });
        const ring = new THREE.Mesh(ringGeo, ringMat);
        ring.rotation.x = Math.PI / 2.2;
        ring.rotation.y = Math.PI / 5;
        stopGroup.add(ring);

        const outerRingGeo = new THREE.TorusGeometry(0.77, 0.028, 10, 40);
        const outerRingMat = new THREE.MeshStandardMaterial({
          color: 0xfca5a5,
          emissive: 0xef4444,
          emissiveIntensity: stopDimmed ? 0.08 : 0.55,
          roughness: 0.25,
          metalness: 0.4,
          transparent: stopDimmed,
          opacity: stopDimmed ? 0.22 : 1,
        });
        const outerRing = new THREE.Mesh(outerRingGeo, outerRingMat);
        outerRing.rotation.x = -Math.PI / 3;
        outerRing.rotation.y = -Math.PI / 6;
        stopGroup.add(outerRing);

        const stopSprite = createLabelSprite(
          'Stop (*)',
          `STOP · ${stopItem.codon}`,
          '#DC2626',
          isFilterOn && hlStop,
          maxAniso,
        );
        if (stopDimmed && stopSprite.material instanceof THREE.SpriteMaterial) {
          stopSprite.material.opacity = 0.35;
        }
        stopSprite.position.set(0, 1.24, 0);
        stopGroup.add(stopSprite);

        nodeGroups.push(stopGroup);
        chainGroup.add(stopGroup);
      }

      // Frame camera cleanly so the full chain fits comfortably
      const spanX = Math.max((totalNodes - 1) * 1.95 + 3.2, 6);
      const fovRad = THREE.MathUtils.degToRad(camera.fov);
      const aspect = Math.max(camera.aspect, 0.8);
      const distX = (spanX / 2) / (Math.tan(fovRad / 2) * aspect);
      const zDist = THREE.MathUtils.clamp(distX * 1.18, 6.8, 25);

      defaultCameraPos = new THREE.Vector3(0, Math.min(1.6 + totalNodes * 0.14, 3.6), zDist);
      defaultTarget = new THREE.Vector3(0, 0.25, 0);
      camera.position.copy(defaultCameraPos);
      controls.target.copy(defaultTarget);
      controls.update();

      requestRender();
    };

    const setAutoRotateMode = (enabled: boolean) => {
      autoRotateEnabled = enabled;
      lastSpinTime = performance.now();
      if (enabled) {
        requestRender();
      }
    };

    const setFoldedMode = (folded: boolean) => {
      targetFoldProgress = folded ? 1 : 0;
      lastFoldTime = performance.now();
      requestRender();
    };

    const resetCamera = () => {
      chainGroup.rotation.y = 0;
      camera.position.copy(defaultCameraPos);
      controls.target.copy(defaultTarget);
      controls.update();
      requestRender();
    };

    const dispose = () => {
      disposed = true;
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.removeEventListener('change', onControlsChange);
      controls.removeEventListener('start', onControlsStart);
      controls.removeEventListener('end', onControlsEnd);
      controls.dispose();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      disposeObject3D(chainGroup);
      disposeObject3D(stageRingsGroup);
      floorGeo.dispose();
      floorMat.dispose();
      envRT.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };

    controllerRef.current = {
      rebuild,
      setAutoRotate: setAutoRotateMode,
      setFolded: setFoldedMode,
      resetCamera,
      dispose,
    };

    // Initial build
    rebuild(
      aminoAcids,
      reachedStopCodon,
      stopCodon,
      selectedIndex,
      changedIndices,
      highlightedIndices,
      highlightStop,
      filterActive,
    );

    return () => {
      controllerRef.current?.dispose();
      controllerRef.current = null;
    };
    // Intentionally mount/unmount only when switching into/out of 3D mode
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [effectiveMode]);

  // Update beads in-place whenever sequence, selection, or filter changes (never recreates WebGL context)
  useEffect(() => {
    if (effectiveMode === '3d' && controllerRef.current) {
      controllerRef.current.rebuild(
        aminoAcids,
        reachedStopCodon,
        stopCodon,
        selectedIndex,
        changedIndices,
        highlightedIndices,
        highlightStop,
        filterActive,
      );
    }
  }, [
    effectiveMode,
    aminoAcids,
    reachedStopCodon,
    stopCodon,
    selectedIndex,
    changedIndices,
    highlightedIndices,
    highlightStop,
    filterActive,
  ]);

  // Sync auto-rotate flag cleanly without rebuilding geometry
  useEffect(() => {
    if (effectiveMode === '3d' && controllerRef.current) {
      controllerRef.current.setAutoRotate(autoRotate);
    }
  }, [effectiveMode, autoRotate]);

  // Animate protein folding smoothly without rebuilding geometry
  useEffect(() => {
    if (effectiveMode === '3d' && controllerRef.current) {
      controllerRef.current.setFolded(isFolded);
    }
  }, [effectiveMode, isFolded]);

  const selectedAmino =
    selectedIndex !== null && aminoAcids[selectedIndex]
      ? aminoAcids[selectedIndex]
      : null;

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-slate-200 bg-slate-50/70">
        <div className="min-w-0">
          <h3 className="text-base font-semibold text-slate-900">{title}</h3>
          <p className="text-xs text-slate-600 mt-0.5">
            {hasStartCodon
              ? `${aminoAcids.length} amino ${aminoAcids.length === 1 ? 'acid' : 'acids'} · ${statusMessage}`
              : statusMessage}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {aminoAcids.length >= 2 && (
            <button
              type="button"
              onClick={() => setIsFolded((prev) => !prev)}
              aria-pressed={isFolded}
              className={`inline-flex items-center gap-1.5 min-h-[44px] px-3 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-600 ${
                isFolded
                  ? 'bg-emerald-50 text-emerald-950 border-emerald-500'
                  : 'bg-white text-slate-800 border-slate-300 hover:bg-slate-100'
              }`}
            >
              {isFolded ? (
                <Maximize2 className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
              ) : (
                <Minimize2 className="w-3.5 h-3.5 text-slate-600" aria-hidden="true" />
              )}
              <span>{isFolded ? 'Unfold chain' : 'Fold chain'}</span>
            </button>
          )}

          {effectiveMode === '3d' && aminoAcids.length > 0 && (
            <>
              <button
                type="button"
                onClick={() => setAutoRotate((prev) => !prev)}
                aria-pressed={autoRotate}
                className={`inline-flex items-center gap-1.5 min-h-[44px] px-3 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-600 ${
                  autoRotate
                    ? 'bg-sky-50 text-sky-900 border-sky-400 font-semibold'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                }`}
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{autoRotate ? 'Auto-rotate: On' : 'Auto-rotate'}</span>
              </button>

              <button
                type="button"
                onClick={() => controllerRef.current?.resetCamera()}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-3 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-600"
                aria-label="Reset 3D camera view"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Reset view</span>
              </button>
            </>
          )}

          <div
            className="inline-flex items-center p-1 bg-slate-200/80 rounded-lg"
            role="group"
            aria-label="Protein view mode"
          >
            <button
              type="button"
              onClick={() => {
                if (!webglUnavailable) onViewModeChange('3d');
              }}
              disabled={webglUnavailable}
              className={`min-h-[36px] min-w-[68px] px-3 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-600 ${
                effectiveMode === '3d'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              } ${webglUnavailable ? 'opacity-45 cursor-not-allowed' : ''}`}
            >
              3D View
            </button>
            <button
              type="button"
              onClick={() => onViewModeChange('2d')}
              className={`min-h-[36px] min-w-[68px] px-3 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-sky-600 ${
                effectiveMode === '2d'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              2D View
            </button>
          </div>
        </div>
      </div>

      {/* Stage */}
      {!hasStartCodon ? (
        <div className="px-6 py-12 text-center bg-slate-50/50">
          <p className="text-base font-semibold text-slate-900">
            No start codon (ATG) found.
          </p>
          <p className="text-sm text-slate-600 mt-1 max-w-md mx-auto">
            Translation starts at the first AUG codon in mRNA (ATG in the DNA coding
            strand). Add ATG to build a protein chain.
          </p>
        </div>
      ) : effectiveMode === '3d' ? (
        <div className="relative bg-slate-100">
          <div
            ref={mountRef}
            className={`w-full ${compact ? 'h-[260px] sm:h-[300px]' : 'h-[300px] sm:h-[360px]'}`}
            aria-label="Interactive 3D amino-acid bead chain"
          />
          <p className="px-4 py-2 text-xs text-slate-600 bg-white border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <span>
              {isFolded
                ? 'Simplified 3D fold: hydrophobic (nonpolar) beads tuck inward while polar & charged beads face outward toward water.'
                : 'Drag to rotate · Pinch or scroll to zoom · Tap any bead to inspect'}
            </span>
            <span>Switch to 2D View anytime if 3D feels slow</span>
          </p>
        </div>
      ) : (
        <div className="p-5 sm:p-6 bg-slate-50/60 space-y-3">
          {webglUnavailable && (
            <p className="text-xs text-slate-600">
              Showing fast 2D view because WebGL 3D is unavailable on this browser.
            </p>
          )}
          {isFolded && (
            <p className="text-xs text-emerald-950 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
              <strong className="font-semibold">Simplified 2D fold:</strong> hydrophobic
              (nonpolar) beads pull inward while polar and charged beads project outward
              to interact with water.
            </p>
          )}
          <div
            className={`flex flex-wrap items-center transition-all duration-500 ${
              isFolded
                ? 'justify-center max-w-lg mx-auto gap-y-2 gap-x-1 py-4 px-4 rounded-3xl bg-sky-50/60 border border-dashed border-sky-300'
                : 'gap-y-5 gap-x-2'
            }`}
            role="list"
            aria-label="2D amino-acid bead chain"
          >
            {aminoAcids.map((item, idx) => {
              const visual = AMINO_GROUP_VISUALS[item.entry.group];
              const isSelected = selectedIndex === idx;
              const isChanged = changedIndices?.has(idx) ?? false;
              const isStartBead = idx === 0;
              const isFilterMatch =
                filterActive && (highlightedIndices?.has(idx) ?? false);
              const isDimmed = filterActive && !isFilterMatch && !isSelected;

              return (
                <div
                  key={`${item.codonIndex}-${item.codon}-${idx}`}
                  className="flex items-center"
                  role="listitem"
                >
                  <div
                    className={`flex flex-col items-center transition-all duration-200 ${
                      isDimmed ? 'opacity-35 scale-95' : 'opacity-100'
                    }`}
                  >
                    <span
                      className={`text-[10px] font-bold tracking-tight mb-1 h-3.5 leading-none ${
                        isFilterMatch
                          ? 'text-sky-700'
                          : isStartBead
                            ? 'text-emerald-800'
                            : 'text-transparent select-none'
                      }`}
                    >
                      {isFilterMatch
                        ? isStartBead
                          ? 'START · MATCH'
                          : 'MATCH'
                        : isStartBead
                          ? 'START'
                          : '·'}
                    </span>
                    <button
                      type="button"
                      onClick={() => onSelectBead(isSelected ? null : idx)}
                      className={`group flex flex-col items-center justify-center min-w-[74px] min-h-[74px] px-2.5 py-2 rounded-full border-2 transition-all active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 ${
                        visual.bgClass
                      } ${visual.textClass} ${
                        isFilterMatch
                          ? 'ring-4 ring-sky-500/75 border-slate-950 scale-105 shadow-md'
                          : isSelected
                            ? 'ring-4 ring-sky-500/40 border-slate-900 scale-105'
                            : isChanged
                              ? 'ring-4 ring-amber-400/60 border-slate-900'
                              : isStartBead
                                ? 'ring-4 ring-emerald-400/60 border-emerald-900'
                                : visual.borderClass
                      }`}
                      aria-pressed={isSelected}
                      aria-label={`${isStartBead ? 'Start codon, ' : ''}${isFilterMatch ? 'Filter match, ' : ''}Position ${item.codonIndex}: ${item.entry.name} (${item.entry.three}, ${item.entry.one}), codon ${item.codon}`}
                    >
                      <span className="text-sm font-bold leading-tight">
                        {item.entry.three} ({item.entry.one})
                      </span>
                      <span className="font-mono text-[11px] opacity-90 mt-0.5 tabular-nums">
                        {item.codon}
                      </span>
                    </button>
                  </div>
                  {(idx < aminoAcids.length - 1 || (reachedStopCodon && stopCodon)) && (
                    <span
                      className={`w-4 h-1 bg-slate-400 mx-0.5 mt-4 rounded-full shrink-0 transition-opacity ${
                        filterActive ? 'opacity-40' : 'opacity-100'
                      }`}
                      aria-hidden="true"
                    />
                  )}
                </div>
              );
            })}

            {reachedStopCodon && stopCodon && (
              <div
                className={`flex flex-col items-center transition-all duration-200 ${
                  filterActive && !highlightStop
                    ? 'opacity-35 scale-95'
                    : filterActive && highlightStop
                      ? 'scale-105'
                      : ''
                }`}
                role="listitem"
                aria-label={`Stop codon ${stopCodon.codon}`}
              >
                <span className="text-[10px] font-bold tracking-tight mb-1 h-3.5 leading-none text-red-700">
                  {filterActive && highlightStop ? 'STOP · MATCH' : 'STOP'}
                </span>
                <div className="flex flex-col items-center justify-center min-w-[78px] min-h-[74px] px-2 py-1.5 rounded-2xl border-2 border-red-400 ring-4 ring-red-500/45 shadow-[0_0_16px_rgba(239,68,68,0.55)] bg-[repeating-linear-gradient(-45deg,#1e293b_0px,#1e293b_7px,#b91c1c_7px,#b91c1c_14px)] text-white">
                  <div className="flex flex-col items-center rounded-lg bg-slate-950/85 border border-red-400/50 px-2 py-1">
                    <span className="text-xs font-bold leading-tight">Stop (*)</span>
                    <span className="font-mono text-[11px] text-red-200 mt-0.5 tabular-nums">
                      {stopCodon.codon}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {!reachedStopCodon && (
              <div className="ml-2 px-3 py-2 rounded-lg border border-amber-300 bg-amber-50 text-amber-900 text-xs font-medium">
                No stop codon reached
                {leftoverBases ? ` (+ ${leftoverBases} leftover)` : ''}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Selected bead details + Chemical Group Legend */}
      <div className="px-4 py-3 border-t border-slate-200 bg-white space-y-3">
        {selectedAmino ? (
          <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-lg bg-slate-50 border border-slate-200 text-sm">
            <div>
              <span className="font-semibold text-slate-900">
                #{selectedAmino.codonIndex} {selectedAmino.entry.name} ({selectedAmino.entry.three} / {selectedAmino.entry.one})
              </span>
              <span className="text-slate-400 mx-2" aria-hidden="true">·</span>
              <span className="font-mono text-slate-700">
                mRNA {selectedAmino.codon} (DNA {selectedAmino.dnaCodon})
              </span>
              <span className="text-slate-400 mx-2" aria-hidden="true">·</span>
              <span className="text-slate-700">
                {AMINO_GROUP_VISUALS[selectedAmino.entry.group].label}:{' '}
                {AMINO_GROUP_VISUALS[selectedAmino.entry.group].shortDesc}
              </span>
            </div>
            <button
              type="button"
              onClick={() => onSelectBead(null)}
              className="min-h-[36px] px-2.5 text-xs font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap"
            >
              Clear
            </button>
          </div>
        ) : (
          hasStartCodon && (
            <p className="text-xs text-slate-600">
              {reachedStopCodon
                ? `Stopped at ${stopCodon?.codon}. Tap any bead to see its full name, codon, and chemical group.`
                : `No stop codon reached${leftoverBases ? ` (leftover mRNA: ${leftoverBases})` : ''}. Tap any bead to inspect it.`}
            </p>
          )
        )}

        <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-slate-600">
          <span className="font-medium text-slate-700">Bead colors:</span>
          {(['nonpolar', 'polar', 'acidic', 'basic'] as const).map((group) => (
            <span key={group} className="inline-flex items-center gap-1.5">
              <span
                className={`w-3 h-3 rounded-full ${AMINO_GROUP_VISUALS[group].swatchClass}`}
                aria-hidden="true"
              />
              <span>{AMINO_GROUP_VISUALS[group].label}</span>
            </span>
          ))}
          <span className="inline-flex items-center gap-1.5">
            <span
              className="w-3.5 h-3.5 rounded-xs border border-red-500 ring-2 ring-red-400/45 bg-[repeating-linear-gradient(-45deg,#1e293b_0px,#1e293b_3px,#b91c1c_3px,#b91c1c_6px)]"
              aria-hidden="true"
            />
            <span>Stop codon</span>
          </span>
        </div>
      </div>
    </div>
  );
}
