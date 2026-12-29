import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  BfsStep,
  CameraPreset,
  GraphLayout,
  GraphPreset,
  LabelMode,
  VisualMode,
} from '../bfs/types';
import {
  BfsApparatusHandle,
  buildBfsApparatus,
  getCameraPresetSpec,
  LabelSpec,
} from '../scene/buildBfsScene';
import {
  buildNutrientTreeApparatus,
  getTreeCameraPresetSpec,
} from '../scene/buildNutrientTree';
import { createMaterialLibrary, MaterialLibrary } from '../scene/materials';
import {
  createBrushedMetalTexture,
  createContactShadowTexture,
  createDraftingSurfaceBumpTexture,
} from '../scene/textures';

interface BfsViewportProps {
  preset: GraphPreset;
  startId: string;
  layout: GraphLayout;
  step: BfsStep;
  visualMode: VisualMode;
  labelMode: LabelMode;
  treeOnly: boolean;
  cameraPreset: CameraPreset;
  cameraTrigger: number;
  onSelectStartVertex: (vertexId: string) => void;
}

const _camTargetPos = new THREE.Vector3();
const _camTargetLook = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function BfsViewport({
  preset,
  startId,
  layout,
  step,
  visualMode,
  labelMode,
  treeOnly,
  cameraPreset,
  cameraTrigger,
  onSelectStartVertex,
}: BfsViewportProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const labelElsRef = useRef<Map<string, HTMLButtonElement | HTMLDivElement>>(new Map());

  const [labelSpecs, setLabelSpecs] = useState<LabelSpec[]>([]);
  const [contextLost, setContextLost] = useState(false);

  // Store latest callbacks/props in refs so WebGL scene never tears down on HUD updates
  const stepRef = useRef(step);
  const treeOnlyRef = useRef(treeOnly);
  const labelModeRef = useRef(labelMode);
  const visualModeRef = useRef(visualMode);
  const onSelectRef = useRef(onSelectStartVertex);
  const layoutRef = useRef(layout);
  const presetRef = useRef(preset);
  const startIdRef = useRef(startId);

  stepRef.current = step;
  treeOnlyRef.current = treeOnly;
  labelModeRef.current = labelMode;
  visualModeRef.current = visualMode;
  onSelectRef.current = onSelectStartVertex;
  layoutRef.current = layout;
  presetRef.current = preset;
  startIdRef.current = startId;

  const sceneControllerRef = useRef<{
    rebuildApparatus: () => void;
    applyCurrentStep: () => void;
    moveCameraTo: (preset: CameraPreset) => void;
    syncLabels: () => void;
    requestRender: () => void;
  } | null>(null);

  // Initialize Three.js WebGLRenderer, studio lighting, environment map, and controls ONCE
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xe6ecf2);
    scene.fog = new THREE.Fog(0xe6ecf2, 34, 72);

    const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 160);
    const initialCam =
      visualModeRef.current === 'tree'
        ? getTreeCameraPresetSpec('hero', layoutRef.current.maxLevel)
        : getCameraPresetSpec('hero', layoutRef.current.boardRadius);
    camera.position.copy(initialCam.position);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.98;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.domElement.setAttribute('data-testid', 'bfs-webgl-canvas');
    renderer.domElement.setAttribute('aria-label', 'Interactive 3D BFS graph traversal model');
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const handleContextRestored = () => {
      setContextLost(false);
      requestRender();
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    // Zero-dependency procedural studio environment reflections
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTarget = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmremGenerator.dispose();

    // Balanced warm/cool 3-point studio lighting rig
    const hemiLight = new THREE.HemisphereLight(0xdce8f7, 0xd4cfc7, 0.95);
    hemiLight.position.set(0, 28, 0);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff4e4, 1.72);
    keyLight.position.set(14, 22, 16);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 55;
    keyLight.shadow.camera.left = -16;
    keyLight.shadow.camera.right = 16;
    keyLight.shadow.camera.top = 16;
    keyLight.shadow.camera.bottom = -16;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.025;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xbfdbfe, 0.85);
    rimLight.position.set(-16, 12, -14);
    scene.add(rimLight);

    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
    const brushedTex = createBrushedMetalTexture(maxAnisotropy);
    const stoneBumpTex = createDraftingSurfaceBumpTexture(maxAnisotropy);
    const shadowTex = createContactShadowTexture();
    const materials: MaterialLibrary = createMaterialLibrary(
      brushedTex,
      stoneBumpTex,
      shadowTex,
      isSoftwareGl,
    );

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 7;
    controls.maxDistance = 42;
    controls.maxPolarAngle = Math.PI * 0.465;
    controls.target.copy(initialCam.target);
    controls.update();

    let apparatus: BfsApparatusHandle | null = null;
    let camTransitionActive = false;
    let frameId = 0;
    let renderBusy = false;
    let renderDirty = false;
    let lastTime = performance.now();
    let elapsed = 0;
    let disposed = false;

    const updateDomLabels = () => {
      if (!apparatus) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      const projected = apparatus.projectLabels(camera, w, h);
      const mode = labelModeRef.current;

      for (const p of projected) {
        const el = labelElsRef.current.get(p.id);
        if (!el) continue;
        const spec = apparatus.labelSpecs.find((s) => s.id === p.id);
        const showByMode =
          mode === 'all' || (mode === 'vertices' && spec?.kind === 'vertex');
        if (!p.visible || !showByMode) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          continue;
        }
        el.style.opacity = '1';
        el.style.pointerEvents = spec?.kind === 'vertex' ? 'auto' : 'none';
        el.style.transform = `translate3d(${Math.round(p.x)}px, ${Math.round(p.y)}px, 0) translate(-50%, -100%)`;
      }
    };

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (gl && typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) return;
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } else {
        frameId = window.setTimeout(cb, 80);
      }
    };

    const requestRender = () => {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;
        const now = performance.now();
        const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;
        elapsed += dt;

        let needsMore = false;

        if (camTransitionActive) {
          const damp = isSoftwareGl || reducedMotion ? 30 : 6.5;
          camera.position.x = THREE.MathUtils.damp(camera.position.x, _camTargetPos.x, damp, dt);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, _camTargetPos.y, damp, dt);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, _camTargetPos.z, damp, dt);
          controls.target.x = THREE.MathUtils.damp(controls.target.x, _camTargetLook.x, damp, dt);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, _camTargetLook.y, damp, dt);
          controls.target.z = THREE.MathUtils.damp(controls.target.z, _camTargetLook.z, damp, dt);

          const distPos = camera.position.distanceTo(_camTargetPos);
          const distLook = controls.target.distanceTo(_camTargetLook);
          if (distPos < 0.04 && distLook < 0.04) {
            camera.position.copy(_camTargetPos);
            controls.target.copy(_camTargetLook);
            camTransitionActive = false;
          } else {
            needsMore = true;
          }
        }

        if (controls.update()) {
          needsMore = true;
        }

        if (apparatus && apparatus.updateAnimation(dt, elapsed, reducedMotion)) {
          // On software WebGL, only animate pulse gently without starving CPU
          if (!isSoftwareGl) {
            needsMore = true;
          }
        }

        renderer.render(scene, camera);
        updateDomLabels();

        const done = () => {
          renderBusy = false;
          if (renderDirty || needsMore) {
            requestRender();
          }
        };
        if (isSoftwareGl) {
          afterDraw(done);
        } else {
          done();
        }
      });
    };

    const rebuildApparatus = () => {
      if (apparatus) {
        scene.remove(apparatus.root);
        apparatus.dispose();
        apparatus = null;
      }
      apparatus =
        visualModeRef.current === 'tree'
          ? buildNutrientTreeApparatus(
              presetRef.current,
              startIdRef.current,
              layoutRef.current,
              materials,
              maxAnisotropy,
            )
          : buildBfsApparatus(
              presetRef.current,
              startIdRef.current,
              layoutRef.current,
              materials,
              maxAnisotropy,
            );
      scene.add(apparatus.root);
      apparatus.applyStep(stepRef.current, treeOnlyRef.current);
      // Settle initial animation immediately so first paint is crisp
      apparatus.updateAnimation(1.0, 0, true);
      setLabelSpecs([...apparatus.labelSpecs]);
      if (!isSoftwareGl) {
        renderer.compile(scene, camera);
      }
      requestRender();
    };

    const applyCurrentStep = () => {
      if (!apparatus) return;
      apparatus.applyStep(stepRef.current, treeOnlyRef.current);
      if (isSoftwareGl) {
        apparatus.updateAnimation(1.0, 0, true);
      }
      // Force label text sync in React DOM overlay
      setLabelSpecs([...apparatus.labelSpecs]);
      requestRender();
    };

    const moveCameraTo = (nextPreset: CameraPreset) => {
      const spec =
        visualModeRef.current === 'tree'
          ? getTreeCameraPresetSpec(nextPreset, layoutRef.current.maxLevel)
          : getCameraPresetSpec(nextPreset, layoutRef.current.boardRadius);
      if (isSoftwareGl || reducedMotion) {
        camera.position.copy(spec.position);
        controls.target.copy(spec.target);
        controls.update();
        camTransitionActive = false;
      } else {
        _camTargetPos.copy(spec.position);
        _camTargetLook.copy(spec.target);
        camTransitionActive = true;
      }
      requestRender();
    };

    sceneControllerRef.current = {
      rebuildApparatus,
      applyCurrentStep,
      moveCameraTo,
      syncLabels: updateDomLabels,
      requestRender,
    };

    // Cancel camera preset damping immediately when user drags
    controls.addEventListener('start', () => {
      camTransitionActive = false;
    });
    controls.addEventListener('change', () => {
      requestRender();
    });

    // Raycasting for clicking/hovering vertex pedestals in 3D
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };
    let lastHoverCheck = 0;

    const updatePointer = (ev: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const onPointerDown = (ev: PointerEvent) => {
      pointerDownPos = { x: ev.clientX, y: ev.clientY };
    };

    const onPointerUp = (ev: PointerEvent) => {
      if (!apparatus) return;
      const moved = Math.hypot(ev.clientX - pointerDownPos.x, ev.clientY - pointerDownPos.y);
      if (moved > 6) return;
      updatePointer(ev);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(apparatus.hitMeshes, false);
      if (hits.length > 0) {
        const vid = hits[0].object.userData.vertexId as string | undefined;
        if (vid) {
          onSelectRef.current(vid);
        }
      }
    };

    const onPointerMove = (ev: PointerEvent) => {
      if (!apparatus || isSoftwareGl) return;
      const now = performance.now();
      if (now - lastHoverCheck < 50) return;
      lastHoverCheck = now;
      updatePointer(ev);
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(apparatus.hitMeshes, false);
      if (hits.length > 0) {
        const vid = (hits[0].object.userData.vertexId as string | undefined) ?? null;
        renderer.domElement.style.cursor = 'pointer';
        apparatus.setHoveredVertex(vid);
      } else {
        renderer.domElement.style.cursor = 'grab';
        apparatus.setHoveredVertex(null);
      }
      requestRender();
    };

    renderer.domElement.style.cursor = 'grab';
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointermove', onPointerMove);

    const handleResize = () => {
      if (disposed || !container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
      requestRender();
    };
    window.addEventListener('resize', handleResize);

    // Build initial apparatus and render first frame
    rebuildApparatus();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
      controls.dispose();
      if (apparatus) apparatus.dispose();
      materials.dispose();
      brushedTex.dispose();
      stoneBumpTex.dispose();
      shadowTex.dispose();
      envTarget.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      sceneControllerRef.current = null;
    };
  }, []);

  // Rebuild 3D apparatus when graph preset, start vertex, or visual mode changes
  useEffect(() => {
    sceneControllerRef.current?.rebuildApparatus();
    sceneControllerRef.current?.moveCameraTo(cameraPreset);
  }, [preset.id, startId, visualMode]);

  // Update visual state when step or treeOnly mode changes
  useEffect(() => {
    sceneControllerRef.current?.applyCurrentStep();
  }, [step, treeOnly]);

  // Re-project labels synchronously right after DOM refs commit
  useEffect(() => {
    sceneControllerRef.current?.syncLabels();
    sceneControllerRef.current?.requestRender();
  }, [labelMode, labelSpecs]);

  // Move camera smoothly on preset button click
  useEffect(() => {
    if (cameraTrigger === 0) return;
    sceneControllerRef.current?.moveCameraTo(cameraPreset);
  }, [cameraPreset, cameraTrigger]);

  const toneStyles: Record<LabelSpec['tone'], string> = {
    neutral: 'bg-white/95 text-slate-800 border-slate-300',
    source: 'bg-[#0f4c5c] text-white border-[#0a3642]',
    queued: 'bg-amber-50/95 text-amber-950 border-amber-500/80',
    visiting: 'bg-sky-50/95 text-sky-950 border-sky-600/80',
    visited: 'bg-emerald-50/95 text-emerald-950 border-emerald-600/80',
    tree: 'bg-emerald-700 text-white border-emerald-800',
    cross: 'bg-indigo-700 text-white border-indigo-800',
    queue: 'bg-slate-800 text-white border-slate-900',
    level: 'bg-slate-100/95 text-[#0f4c5c] border-slate-400',
  };

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#e6ecf2]">
      {/* Dedicated empty mount container for WebGL canvas */}
      <div ref={mountRef} className="w-full h-full" />

      {/* Semantic HTML 3D-projected label layer (no backdrop-filter over WebGL) */}
      <div
        className="pointer-events-none absolute inset-0 overflow-hidden z-10"
        aria-label="3D model labels"
      >
        {labelSpecs.map((spec) => {
          const isVertex = spec.kind === 'vertex';
          const setRef = (el: HTMLButtonElement | HTMLDivElement | null) => {
            if (el) labelElsRef.current.set(spec.id, el);
            else labelElsRef.current.delete(spec.id);
          };

          if (isVertex && spec.vertexId) {
            return (
              <button
                key={spec.id}
                ref={setRef}
                type="button"
                onClick={() => onSelectStartVertex(spec.vertexId!)}
                title={`Set ${spec.vertexId} as start vertex`}
                className={`absolute left-0 top-0 border px-1.5 py-0.5 rounded-md shadow-sm cursor-pointer hover:ring-2 hover:ring-[#0f4c5c]/40 whitespace-nowrap leading-none ${toneStyles[spec.tone]}`}
                style={{ opacity: 0, willChange: 'transform, opacity' }}
              >
                <span className="font-[var(--font-display)] font-semibold text-[11px] leading-tight mr-1">
                  {spec.title}
                </span>
                {spec.subtitle && (
                  <span className="font-mono text-[9.5px] opacity-90 tabular-nums">
                    {spec.subtitle}
                  </span>
                )}
              </button>
            );
          }

          return (
            <div
              key={spec.id}
              ref={setRef}
              className={`absolute left-0 top-0 border px-2 py-0.5 rounded shadow-sm whitespace-nowrap ${toneStyles[spec.tone]}`}
              style={{ opacity: 0, willChange: 'transform, opacity' }}
            >
              <div className="font-[var(--font-display)] text-[10.5px] font-semibold leading-tight">
                {spec.title}
              </div>
              {spec.subtitle && (
                <div className="font-mono text-[9px] opacity-90 leading-tight">
                  {spec.subtitle}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {contextLost && (
        <div
          role="alert"
          className="absolute inset-0 z-30 flex items-center justify-center bg-[#e6ecf2]/95"
        >
          <div className="max-w-sm rounded-xl border border-slate-300 bg-white px-6 py-5 text-center shadow-sm">
            <h2 className="font-[var(--font-display)] text-lg font-semibold text-slate-900">
              3D context paused
            </h2>
            <p className="mt-1.5 text-sm text-slate-600">
              The WebGL graphics context was lost. Refresh the page to restore the 3D BFS model.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
