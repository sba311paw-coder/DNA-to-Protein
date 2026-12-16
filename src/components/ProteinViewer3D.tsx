import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { AminoAcidGroup, TranslatedCodon } from '../biology.ts';
import { AMINO_GROUP_VISUALS } from '../theme.ts';

export interface ProteinViewer3DProps {
  aminoAcids: TranslatedCodon[];
  reachedStopCodon: boolean;
  stopCodon: TranslatedCodon | null;
  selectedIndex: number | null;
  onSelectBead: (index: number | null) => void;
  changedIndices?: ReadonlySet<number>;
  highlightedIndices?: ReadonlySet<number>;
  highlightStop?: boolean;
  filterActive?: boolean;
  compact?: boolean;
  autoRotate: boolean;
  isFolded: boolean;
  isDark?: boolean;
  resetSignal: number;
  isSoftwareGl: boolean;
  onWebglUnavailable: () => void;
}

const _raycaster = new THREE.Raycaster();
const _pointer = new THREE.Vector2();

function createLabelSprite(
  primaryText: string,
  subText: string,
  accentHex: string,
  isHighlighted: boolean,
  isDark: boolean,
  maxAnisotropy: number,
): THREE.Sprite {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 112;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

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

    ctx.fillStyle = isHighlighted
      ? '#0F172A'
      : isDark
        ? '#1E293B'
        : '#FFFFFF';
    ctx.fill();
    ctx.lineWidth = isHighlighted ? 6 : 4;
    ctx.strokeStyle = isHighlighted ? '#38BDF8' : accentHex;
    ctx.stroke();

    ctx.fillStyle = isHighlighted || isDark ? '#F8FAFC' : '#0F172A';
    ctx.font = '700 34px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(primaryText, canvas.width / 2, 44);

    ctx.fillStyle = isHighlighted
      ? '#BAE6FD'
      : isDark
        ? '#94A3B8'
        : '#475569';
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
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(0, 0, size, size);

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
    darkMode?: boolean,
  ) => void;
  setAutoRotate: (enabled: boolean) => void;
  setFolded: (folded: boolean) => void;
  setDarkMode: (dark: boolean) => void;
  resetCamera: () => void;
  dispose: () => void;
}

export default function ProteinViewer3D({
  aminoAcids,
  reachedStopCodon,
  stopCodon,
  selectedIndex,
  onSelectBead,
  changedIndices,
  highlightedIndices,
  highlightStop = false,
  filterActive = false,
  compact = false,
  autoRotate,
  isFolded,
  isDark = false,
  resetSignal,
  isSoftwareGl,
  onWebglUnavailable,
}: ProteinViewer3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<ThreeSceneController | null>(null);
  const onSelectRef = useRef(onSelectBead);
  onSelectRef.current = onSelectBead;
  const onUnavailableRef = useRef(onWebglUnavailable);
  onUnavailableRef.current = onWebglUnavailable;
  const autoRotateRef = useRef(autoRotate);
  autoRotateRef.current = autoRotate;
  const isFoldedRef = useRef(isFolded);
  isFoldedRef.current = isFolded;
  const isDarkRef = useRef(isDark);
  isDarkRef.current = isDark;

  // Mount Three.js scene once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      onUnavailableRef.current();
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

    const initialDark = isDarkRef.current;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(initialDark ? 0x0f172a : 0xf1f5f9);
    scene.fog = new THREE.Fog(initialDark ? 0x0f172a : 0xf1f5f9, 22, 54);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envRT = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envRT.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    const initialW = Math.max(container.clientWidth, 280);
    const initialH = Math.max(container.clientHeight, 260);
    renderer.setSize(initialW, initialH, false);

    const camera = new THREE.PerspectiveCamera(42, initialW / initialH, 0.1, 100);
    camera.position.set(0, 2.2, 10.5);

    const hemiLight = new THREE.HemisphereLight(
      initialDark ? 0x38bdf8 : 0xe0f2fe,
      initialDark ? 0x1e293b : 0xcbd5e1,
      initialDark ? 0.75 : 0.9,
    );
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

    const floorGeo = new THREE.PlaneGeometry(60, 60);
    const floorMat = new THREE.MeshStandardMaterial({
      color: initialDark ? 0x1e293b : 0xe2e8f0,
      roughness: 0.92,
      metalness: 0.0,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -1.65;
    floor.receiveShadow = !isSoftwareGl;
    scene.add(floor);

    const stageRingsGroup = new THREE.Group();
    const ringMaterials: THREE.MeshBasicMaterial[] = [];
    const ringRadii = [3.6, 6.8, 10.2];
    for (const r of ringRadii) {
      const dialGeo = new THREE.RingGeometry(r - 0.03, r + 0.03, 72);
      const dialMat = new THREE.MeshBasicMaterial({
        color: initialDark ? 0x334155 : 0xcbd5e1,
        side: THREE.DoubleSide,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      ringMaterials.push(dialMat);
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
      darkMode = isDarkRef.current,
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

        const labelSprite = createLabelSprite(
          `${item.entry.three} (${item.entry.one})`,
          isStartBead ? `START · ${item.codon}` : `#${item.codonIndex} · ${item.codon}`,
          isFilterMatch ? '#0284C7' : isStartBead ? '#059669' : visual.hex,
          isSelected || isChanged || isFilterMatch,
          darkMode,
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

        const outlineGeo = new THREE.SphereGeometry(0.6, 28, 22);
        const outlineMat = new THREE.MeshBasicMaterial({
          color: 0xef4444,
          side: THREE.BackSide,
          transparent: true,
          opacity: stopDimmed ? 0.2 : 0.88,
        });
        const outlineShell = new THREE.Mesh(outlineGeo, outlineMat);
        stopGroup.add(outlineShell);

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
          darkMode,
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

    const setDarkMode = (dark: boolean) => {
      const bgHex = dark ? 0x0f172a : 0xf1f5f9;
      scene.background = new THREE.Color(bgHex);
      scene.fog = new THREE.Fog(bgHex, 22, 54);
      floorMat.color.setHex(dark ? 0x1e293b : 0xe2e8f0);
      for (const mat of ringMaterials) {
        mat.color.setHex(dark ? 0x334155 : 0xcbd5e1);
      }
      hemiLight.color.setHex(dark ? 0x38bdf8 : 0xe0f2fe);
      hemiLight.groundColor.setHex(dark ? 0x1e293b : 0xcbd5e1);
      hemiLight.intensity = dark ? 0.75 : 0.9;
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
      setDarkMode,
      resetCamera,
      dispose,
    };

    rebuild(
      aminoAcids,
      reachedStopCodon,
      stopCodon,
      selectedIndex,
      changedIndices,
      highlightedIndices,
      highlightStop,
      filterActive,
      isDarkRef.current,
    );

    return () => {
      controllerRef.current?.dispose();
      controllerRef.current = null;
    };
    // Intentionally mount once for the lifetime of this 3D canvas component
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSoftwareGl]);

  useEffect(() => {
    controllerRef.current?.rebuild(
      aminoAcids,
      reachedStopCodon,
      stopCodon,
      selectedIndex,
      changedIndices,
      highlightedIndices,
      highlightStop,
      filterActive,
      isDark,
    );
  }, [
    aminoAcids,
    reachedStopCodon,
    stopCodon,
    selectedIndex,
    changedIndices,
    highlightedIndices,
    highlightStop,
    filterActive,
    isDark,
  ]);

  useEffect(() => {
    controllerRef.current?.setDarkMode(isDark);
  }, [isDark]);

  useEffect(() => {
    controllerRef.current?.setAutoRotate(autoRotate);
  }, [autoRotate]);

  useEffect(() => {
    controllerRef.current?.setFolded(isFolded);
  }, [isFolded]);

  useEffect(() => {
    if (resetSignal > 0) {
      controllerRef.current?.resetCamera();
    }
  }, [resetSignal]);

  const chainAriaLabel =
    aminoAcids.length > 0
      ? `Protein chain with ${aminoAcids.length} ${aminoAcids.length === 1 ? 'amino acid' : 'amino acids'}: ${aminoAcids.map((item) => item.entry.three).join(', ')}`
      : 'Protein chain with 0 amino acids';

  return (
    <div
      ref={mountRef}
      role="img"
      className={`w-full ${compact ? 'h-[260px] sm:h-[300px]' : 'h-[300px] sm:h-[360px]'}`}
      aria-label={chainAriaLabel}
    />
  );
}
