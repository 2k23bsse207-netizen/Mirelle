'use client';

import { ChevronDown, ChevronUp, Grid3X3, RotateCcw, ScanLine } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { ModelFittingConfig, ModelMaterialConfig } from '@/lib/storage/types';
import {
  applyFittingToGroup,
  applyMaterialOverrides,
  captureOriginalMaterials,
  disposeObjectTree,
  HEAD_OCCLUDER_CONFIG,
  normalizeEyewearRoot,
  type OriginalMaterialProps,
} from '@/lib/three/eyewearModelUtils';

export interface LiveMeshStats {
  meshCount: number;
  triangleCount: number;
  materialNames: string[];
  rawDimensions: { x: number; y: number; z: number };
  frontDimensions: { x: number; y: number; z: number };
  widthScaleSource: 'front-slice' | 'full-box';
  orientationWarning: string | null;
}

interface Model3DViewportProps {
  modelUrl: string | null;
  productName: string;
  versionLabel?: string;
  fittingConfig: ModelFittingConfig;
  materialConfig: ModelMaterialConfig;
  onStatsLoaded?: (stats: LiveMeshStats) => void;
}

type CameraPreset = 'front' | 'three-quarter' | 'side' | 'top';

const CAMERA_PRESETS: Record<CameraPreset, { pos: [number, number, number]; target: [number, number, number] }> = {
  front: { pos: [0, 0.25, 3.6], target: [0, 0, 0] },
  'three-quarter': { pos: [2.4, 1.0, 2.7], target: [0, 0, 0] },
  side: { pos: [3.6, 0.25, 0], target: [0, 0, 0] },
  top: { pos: [0, 3.8, 0.4], target: [0, 0, 0] },
};

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(size / 2, size / 2, size * 0.06, size / 2, size / 2, size * 0.48);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0.62)');
    grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.22)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildFittingGuideGroup(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'mirelle_fitting_guide';

  const lineMat = new THREE.LineBasicMaterial({
    color: 0xc6a783,
    transparent: true,
    opacity: 0.45,
  });

  // Subtle bridge / brow reference oval
  const browPts: THREE.Vector3[] = [];
  for (let i = 0; i <= 40; i += 1) {
    const angle = (i / 40) * Math.PI * 2;
    browPts.push(new THREE.Vector3(Math.cos(angle) * 0.72, Math.sin(angle) * 0.24 + 0.08, 0));
  }
  const browGeo = new THREE.BufferGeometry().setFromPoints(browPts);
  group.add(new THREE.Line(browGeo, lineMat));

  // Center bridge vertical crosshair
  const centerGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, -0.45, 0),
    new THREE.Vector3(0, 0.45, 0),
  ]);
  group.add(new THREE.Line(centerGeo, lineMat));

  // Pupil height horizontal guide
  const horizonGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(-1.05, 0, 0),
    new THREE.Vector3(1.05, 0, 0),
  ]);
  group.add(new THREE.Line(horizonGeo, lineMat));

  // Temple depth side rails
  const leftTempleGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(-0.72, 0.05, 0),
    new THREE.Vector3(-0.72, 0.02, -1.25),
  ]);
  const rightTempleGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0.72, 0.05, 0),
    new THREE.Vector3(0.72, 0.02, -1.25),
  ]);
  group.add(new THREE.Line(leftTempleGeo, lineMat));
  group.add(new THREE.Line(rightTempleGeo, lineMat));

  return group;
}

function buildHeadReferenceMesh(): THREE.Mesh {
  const geo = new THREE.SphereGeometry(
    HEAD_OCCLUDER_CONFIG.radius,
    HEAD_OCCLUDER_CONFIG.widthSegments,
    HEAD_OCCLUDER_CONFIG.heightSegments
  );
  const mat = new THREE.MeshBasicMaterial({
    color: 0xc6a783,
    wireframe: true,
    transparent: true,
    opacity: 0.14,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'mirelle_head_reference';
  mesh.scale.set(...HEAD_OCCLUDER_CONFIG.scale);
  mesh.position.set(...HEAD_OCCLUDER_CONFIG.position);
  mesh.visible = false;
  return mesh;
}

// Module-level reusable math objects to avoid per-frame allocations.
const _camGoalPos = new THREE.Vector3();
const _camGoalTarget = new THREE.Vector3();

export function Model3DViewport({
  modelUrl,
  productName,
  versionLabel,
  fittingConfig,
  materialConfig,
  onStatsLoaded,
}: Model3DViewportProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [showGuide, setShowGuide] = useState(true);
  const [showHeadRef, setShowHeadRef] = useState(false);
  const [showGrid, setShowGrid] = useState(true);
  const [hudCollapsed, setHudCollapsed] = useState(false);

  const fittingRef = useRef(fittingConfig);
  const materialRef = useRef(materialConfig);
  const onStatsRef = useRef(onStatsLoaded);
  fittingRef.current = fittingConfig;
  materialRef.current = materialConfig;
  onStatsRef.current = onStatsLoaded;

  const sceneApiRef = useRef<{
    loadModel: (url: string | null) => Promise<void>;
    applyTransform: (cfg: ModelFittingConfig) => void;
    applyMaterials: (cfg: ModelMaterialConfig) => void;
    setGuideVisible: (visible: boolean) => void;
    setHeadRefVisible: (visible: boolean) => void;
    setGridVisible: (visible: boolean) => void;
    moveCameraTo: (preset: CameraPreset) => void;
  } | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas');
        const gl = probe.getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    const width = container.clientWidth || 640;
    const height = container.clientHeight || 420;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b0b0b);
    scene.fog = new THREE.Fog(0x0b0b0b, 7, 18);

    const camera = new THREE.PerspectiveCamera(34, width / height, 0.05, 40);
    camera.position.set(...CAMERA_PRESETS['three-quarter'].pos);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.12;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    // Warm/cool studio 3-point lighting rig
    const hemi = new THREE.HemisphereLight(0xdce6f5, 0x26201a, 0.72);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff1dc, 2.2);
    keyLight.position.set(3.2, 4.5, 3.8);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.camera.left = -3;
    keyLight.shadow.camera.right = 3;
    keyLight.shadow.camera.top = 3;
    keyLight.shadow.camera.bottom = -3;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xc6d8f0, 0.9);
    rimLight.position.set(-3.0, 2.2, -3.5);
    scene.add(rimLight);

    // Subtle grounded contact shadow & studio grid
    const shadowTex = createContactShadowTexture();
    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(3.8, 3.8),
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.55,
      })
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = -0.78;
    scene.add(shadowPlane);

    const grid = new THREE.GridHelper(6, 16, 0x332d25, 0x1d1d1d);
    grid.position.y = -0.8;
    scene.add(grid);

    const fittingGuide = buildFittingGuideGroup();
    scene.add(fittingGuide);

    const headRefMesh = buildHeadReferenceMesh();
    scene.add(headRefMesh);

    // Root container for loaded GLB model
    const transformGroup = new THREE.Group();
    scene.add(transformGroup);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 0.9;
    controls.maxDistance = 9.0;
    controls.target.set(...CAMERA_PRESETS['three-quarter'].target);
    controls.update();

    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let disposed = false;
    let activeTransition: { pos: [number, number, number]; target: [number, number, number] } | null = null;
    let lastTickMs = performance.now();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      if (!sync) {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      gl.flush();
      const poll = () => {
        if (disposed) {
          gl.deleteSync(sync);
          return;
        }
        const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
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
        const dt = Math.min(0.05, Math.max(0.001, (now - lastTickMs) / 1000));
        lastTickMs = now;

        let needsMore = false;
        if (activeTransition) {
          _camGoalPos.set(...activeTransition.pos);
          _camGoalTarget.set(...activeTransition.target);
          const alpha = isSoftwareGl ? 1 : 1 - Math.exp(-9 * dt);
          camera.position.lerp(_camGoalPos, alpha);
          controls.target.lerp(_camGoalTarget, alpha);
          if (
            camera.position.distanceTo(_camGoalPos) < 0.015 &&
            controls.target.distanceTo(_camGoalTarget) < 0.015
          ) {
            camera.position.copy(_camGoalPos);
            controls.target.copy(_camGoalTarget);
            activeTransition = null;
          } else {
            needsMore = true;
          }
        }

        const moved = controls.update();
        renderer.render(scene, camera);

        const done = () => {
          renderBusy = false;
          if (renderDirty || needsMore || moved) {
            requestRender();
          }
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    }

    controls.addEventListener('change', requestRender);
    controls.addEventListener('start', () => {
      activeTransition = null;
    });

    const originalMaterials = new WeakMap<THREE.Material, OriginalMaterialProps>();
    let currentLoadedRoot: THREE.Object3D | null = null;
    let loadSeq = 0;

    const loader = new GLTFLoader();

    const clearLoadedModel = () => {
      if (currentLoadedRoot) {
        transformGroup.remove(currentLoadedRoot);
        disposeObjectTree(currentLoadedRoot);
        currentLoadedRoot = null;
      }
    };

    const loadModel = async (url: string | null) => {
      const seq = ++loadSeq;
      if (!url) {
        clearLoadedModel();
        setLoadError(null);
        setLoading(false);
        requestRender();
        return;
      }

      setLoading(true);
      setLoadError(null);
      try {
        const res = await fetch(url, { credentials: 'same-origin' });
        if (!res.ok) {
          throw new Error(`Unable to fetch model file (${res.status}).`);
        }
        const buffer = await res.arrayBuffer();
        if (disposed || seq !== loadSeq) return;

        const gltf = await new Promise<{ scene: THREE.Group }>((resolve, reject) => {
          loader.parse(buffer, '', resolve, reject);
        });
        if (disposed || seq !== loadSeq) {
          disposeObjectTree(gltf.scene);
          return;
        }

        clearLoadedModel();
        const root = gltf.scene;

        // Normalize by front-frame width & anchor nose bridge at z=0 (1:1 with Public Live Try-On).
        const norm = normalizeEyewearRoot(root);
        const { meshCount, triangleCount, materialNames } = captureOriginalMaterials(
          root,
          originalMaterials,
          {
            castShadow: !isSoftwareGl,
            receiveShadow: !isSoftwareGl,
          }
        );

        currentLoadedRoot = root;
        transformGroup.add(root);
        applyFittingToGroup(transformGroup, fittingRef.current);
        applyMaterialOverrides(root, originalMaterials, materialRef.current);

        onStatsRef.current?.({
          meshCount,
          triangleCount,
          materialNames,
          rawDimensions: {
            x: Number(norm.rawSize.x.toFixed(3)),
            y: Number(norm.rawSize.y.toFixed(3)),
            z: Number(norm.rawSize.z.toFixed(3)),
          },
          frontDimensions: {
            x: Number(norm.frontSize.x.toFixed(3)),
            y: Number(norm.frontSize.y.toFixed(3)),
            z: Number(norm.frontSize.z.toFixed(3)),
          },
          widthScaleSource: norm.widthScaleSource,
          orientationWarning: norm.orientationWarning,
        });

        requestRender();
      } catch (err) {
        if (!disposed && seq === loadSeq) {
          setLoadError(
            err instanceof Error ? err.message : 'Could not parse this GLB file in Three.js.'
          );
        }
      } finally {
        if (!disposed && seq === loadSeq) {
          setLoading(false);
        }
      }
    };

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(100, entry.contentRect.width);
        const h = Math.max(100, entry.contentRect.height);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        requestRender();
      }
    });
    resizeObserver.observe(container);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    sceneApiRef.current = {
      loadModel,
      applyTransform: (cfg) => {
        applyFittingToGroup(transformGroup, cfg);
        requestRender();
      },
      applyMaterials: (cfg) => {
        if (currentLoadedRoot) {
          applyMaterialOverrides(currentLoadedRoot, originalMaterials, cfg);
          requestRender();
        }
      },
      setGuideVisible: (visible) => {
        fittingGuide.visible = visible;
        requestRender();
      },
      setHeadRefVisible: (visible) => {
        headRefMesh.visible = visible;
        requestRender();
      },
      setGridVisible: (visible) => {
        grid.visible = visible;
        requestRender();
      },
      moveCameraTo: (preset) => {
        activeTransition = CAMERA_PRESETS[preset];
        requestRender();
      },
    };

    requestRender();

    return () => {
      disposed = true;
      sceneApiRef.current = null;
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      resizeObserver.disconnect();
      controls.dispose();
      clearLoadedModel();
      disposeObjectTree(fittingGuide);
      headRefMesh.geometry.dispose();
      (headRefMesh.material as THREE.Material).dispose();
      grid.geometry.dispose();
      if (Array.isArray(grid.material)) {
        grid.material.forEach((m) => m.dispose());
      } else {
        grid.material.dispose();
      }
      shadowPlane.geometry.dispose();
      (shadowPlane.material as THREE.Material).dispose();
      shadowTex.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  useEffect(() => {
    void sceneApiRef.current?.loadModel(modelUrl);
  }, [modelUrl]);

  useEffect(() => {
    sceneApiRef.current?.applyTransform(fittingConfig);
  }, [fittingConfig]);

  useEffect(() => {
    sceneApiRef.current?.applyMaterials(materialConfig);
  }, [materialConfig]);

  useEffect(() => {
    sceneApiRef.current?.setGuideVisible(showGuide);
  }, [showGuide]);

  useEffect(() => {
    sceneApiRef.current?.setHeadRefVisible(showHeadRef);
  }, [showHeadRef]);

  useEffect(() => {
    sceneApiRef.current?.setGridVisible(showGrid);
  }, [showGrid]);

  return (
    <div className="relative h-[430px] sm:h-[480px] w-full overflow-hidden rounded-[20px] border border-[#282828] bg-[#0B0B0B]">
      {/* Isolated WebGL mount container */}
      <div ref={mountRef} className="h-full w-full" />

      {/* Minimal top-left title badge (solid rgba surface, no backdrop blur over WebGL) */}
      <div className="pointer-events-none absolute left-4 top-4 rounded-full border border-[#2A2A2A] bg-[#0D0D0D]/90 px-3.5 py-1.5 text-[11.5px] text-[#E6E3DD]">
        <span className="font-medium">{productName}</span>
        {versionLabel && <span className="ml-2 text-[#C6A783]">{versionLabel}</span>}
      </div>

      {/* Empty / loading / error overlay */}
      {!modelUrl && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-6 text-center">
          <div className="rounded-2xl border border-[#2A2A2A] bg-[#111111]/92 px-6 py-5 max-w-sm space-y-1.5">
            <p className="font-serif text-[21px] text-[#F2F0EC]">Not uploaded</p>
            <p className="text-[12.5px] leading-relaxed text-[#8C8882]">
              Upload a validated binary <code className="text-[#C6A783]">.glb</code> model to inspect angles, lighting, and fitting transforms here.
            </p>
          </div>
        </div>
      )}

      {loading && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[#0B0B0B]/60">
          <p className="rounded-full border border-[#2A2A2A] bg-[#111111] px-4 py-2 text-[12.5px] text-[#E6E3DD]">
            Loading GLB geometry...
          </p>
        </div>
      )}

      {loadError && (
        <div className="absolute inset-x-4 top-14 rounded-xl border border-rose-500/40 bg-[#1B0E10] px-4 py-2.5 text-[12.5px] text-rose-200">
          {loadError}
        </div>
      )}

      {/* Collapsible bottom control dock */}
      <div className="absolute bottom-3.5 left-1/2 -translate-x-1/2 flex flex-col items-center max-w-[94%]">
        <button
          type="button"
          onClick={() => setHudCollapsed((v) => !v)}
          className="mb-1 inline-flex items-center gap-1 rounded-t-lg border border-b-0 border-[#2A2A2A] bg-[#111111]/92 px-3 py-1 text-[10.5px] font-medium text-[#A5A19B] hover:text-[#F2F0EC] cursor-pointer"
        >
          {hudCollapsed ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
          <span>{hudCollapsed ? 'Show Controls' : 'Hide Controls'}</span>
        </button>

        {!hudCollapsed && (
          <div className="flex flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-[#2C2C2C] bg-[#111111]/94 px-3 py-2 shadow-xl">
            {(['front', 'three-quarter', 'side', 'top'] as const).map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => sceneApiRef.current?.moveCameraTo(preset)}
                className="rounded-full px-3 py-1 text-[11.5px] font-medium text-[#D8D4CE] hover:bg-[#222222] hover:text-[#F2F0EC] cursor-pointer whitespace-nowrap"
              >
                {preset === 'three-quarter' ? '3/4' : preset.charAt(0).toUpperCase() + preset.slice(1)}
              </button>
            ))}
            <span aria-hidden="true" className="mx-1 h-4 w-px bg-[#2C2C2C]" />
            <button
              type="button"
              onClick={() => setShowGuide((v) => !v)}
              title="Toggle bridge fitting guide"
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11.5px] font-medium cursor-pointer ${
                showGuide ? 'bg-[#C6A783]/20 text-[#C6A783]' : 'text-[#8C8882] hover:text-[#F2F0EC]'
              }`}
            >
              <ScanLine className="h-3.5 w-3.5" />
              Guide
            </button>
            <button
              type="button"
              onClick={() => setShowHeadRef((v) => !v)}
              title="Toggle head occluder reference volume matching live try-on"
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11.5px] font-medium cursor-pointer ${
                showHeadRef ? 'bg-[#C6A783]/20 text-[#C6A783]' : 'text-[#8C8882] hover:text-[#F2F0EC]'
              }`}
            >
              Head Ref
            </button>
            <button
              type="button"
              onClick={() => setShowGrid((v) => !v)}
              title="Toggle floor grid"
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11.5px] font-medium cursor-pointer ${
                showGrid ? 'bg-[#C6A783]/20 text-[#C6A783]' : 'text-[#8C8882] hover:text-[#F2F0EC]'
              }`}
            >
              <Grid3X3 className="h-3.5 w-3.5" />
              Grid
            </button>
            <button
              type="button"
              onClick={() => sceneApiRef.current?.moveCameraTo('three-quarter')}
              title="Reset view"
              className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11.5px] text-[#A5A19B] hover:text-[#F2F0EC] cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
