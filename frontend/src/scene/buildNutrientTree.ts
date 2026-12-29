import * as THREE from 'three';
import { getBotanicalRoles, makeEdgeKey } from '../bfs/engine';
import {
  BfsStep,
  BotanicalRole,
  CameraPreset,
  GraphLayout,
  GraphPreset,
} from '../bfs/types';
import { BfsApparatusHandle, CameraTargetSpec, LabelSpec, ProjectedLabel } from './buildBfsScene';
import { MaterialLibrary } from './materials';
import {
  createBarkBumpTexture,
  createMossSoilTexture,
  createPlateTexture,
  createQueueTokenTexture,
  createVertexCapTexture,
  updateVertexCapCanvas,
} from './textures';

export function getTreeCameraPresetSpec(
  preset: CameraPreset,
  maxLevel: number,
): CameraTargetSpec {
  const heightCenter = Math.max(3.1, maxLevel * 1.28);
  switch (preset) {
    case 'top':
      return {
        position: new THREE.Vector3(0, 23.5, 4.6),
        target: new THREE.Vector3(0, heightCenter * 0.4, 0.5),
      };
    case 'queue':
      return {
        position: new THREE.Vector3(0.4, 4.2, 16.5),
        target: new THREE.Vector3(0, 0.3, 5.2),
      };
    case 'side':
      return {
        position: new THREE.Vector3(19.5, heightCenter + 3.0, 8.0),
        target: new THREE.Vector3(0, heightCenter * 0.78, 0.4),
      };
    case 'hero':
    default:
      return {
        position: new THREE.Vector3(0.4, heightCenter + 4.9, 27.6),
        target: new THREE.Vector3(0, heightCenter * 0.44, 1.5),
      };
  }
}

interface TreeNodeRig {
  id: string;
  role: BotanicalRole;
  group: THREE.Group;
  capCanvas: HTMLCanvasElement;
  capCtx: CanvasRenderingContext2D;
  capTexture: THREE.CanvasTexture;
  hubMesh: THREE.Mesh;
  leafMeshes: THREE.Mesh[];
  lastSignature: string;
  currentScale: number;
  targetScale: number;
}

interface BranchRig {
  key: string;
  from: string;
  to: string;
  isCanonicalTree: boolean;
  curve: THREE.CatmullRomCurve3;
  tubeMesh: THREE.Mesh;
  sapRingMesh: THREE.Mesh | null;
  arrowMesh: THREE.Mesh;
}

interface QueueTokenRig {
  vertexId: string;
  group: THREE.Group;
  targetX: number;
  currentX: number;
  active: boolean;
}

const _projVec = new THREE.Vector3();
const _midVec = new THREE.Vector3();
const _tanVec = new THREE.Vector3();
const _upVec = new THREE.Vector3(0, 1, 0);

function createLeafBladeGeometry(): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.quadraticCurveTo(0.42, 0.24, 0.34, 0.74);
  shape.quadraticCurveTo(0.16, 1.02, 0, 1.18);
  shape.quadraticCurveTo(-0.16, 1.02, -0.34, 0.74);
  shape.quadraticCurveTo(-0.42, 0.24, 0, 0);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.045,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.018,
    bevelSegments: 2,
    curveSegments: 10,
  });
  geo.rotateX(Math.PI * 0.42);
  geo.center();
  // Shift pivot toward stem base
  geo.translate(0, 0, 0.48);
  return geo;
}

/**
 * Builds the sculptural 3D Botanical BFS Nutrient Tree:
 * - Rooted Base / Trunk (Level 0) rising from a moss & stone planter basin
 * - Organic tapering wooden Branches (internal BFS vertices)
 * - Sculpted multi-blade Leaves (terminal leaf vertices & branch sprouts)
 * - Animated amber Nutrient Flow & Backtrack droplets moving along exact LCA paths
 * - Integrated physical FIFO Queue rail along the front plinth edge
 */
export function buildNutrientTreeApparatus(
  preset: GraphPreset,
  startId: string,
  layout: GraphLayout,
  materials: MaterialLibrary,
  maxAnisotropy: number,
): BfsApparatusHandle {
  const root = new THREE.Group();
  root.name = 'bfs-nutrient-tree';

  const ownedGeometries: THREE.BufferGeometry[] = [];
  const ownedTextures: THREE.Texture[] = [];
  const ownedMaterials: THREE.Material[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    ownedGeometries.push(g);
    return g;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    ownedTextures.push(t);
    return t;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    ownedMaterials.push(m);
    return m;
  };

  const roles = getBotanicalRoles(preset, startId);
  const barkBump = trackTex(createBarkBumpTexture(maxAnisotropy));
  const mossTex = trackTex(createMossSoilTexture(maxAnisotropy));

  // Botanical PBR materials with clear roughness/metalness separation
  const barkDormantMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x6f5540,
      roughness: 0.9,
      metalness: 0.02,
      bumpMap: barkBump,
      bumpScale: 0.045,
    }),
  );
  const barkLivingMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x513a26,
      roughness: 0.82,
      metalness: 0.03,
      bumpMap: barkBump,
      bumpScale: 0.048,
    }),
  );
  const branchActiveSapMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xea9d22,
      emissive: 0xd97706,
      emissiveIntensity: 0.58,
      roughness: 0.28,
      metalness: 0.14,
    }),
  );
  const branchBacktrackMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xb45309,
      emissiveIntensity: 0.65,
      roughness: 0.24,
      metalness: 0.18,
    }),
  );
  const branchCrossMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x6366f1,
      roughness: 0.6,
      metalness: 0.1,
      transparent: true,
      opacity: 0.36,
    }),
  );
  const sapArrowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x34d399,
      emissive: 0x059669,
      emissiveIntensity: 0.48,
      roughness: 0.22,
      metalness: 0.25,
    }),
  );
  const backtrackArrowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfcd34d,
      emissive: 0xd97706,
      emissiveIntensity: 0.7,
      roughness: 0.18,
      metalness: 0.22,
    }),
  );

  const leafMaterials: Record<'unvisited' | 'queued' | 'visiting' | 'visited', THREE.MeshStandardMaterial> = {
    unvisited: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x768a6d,
        roughness: 0.68,
        metalness: 0.01,
      }),
    ),
    queued: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf59e0b,
        emissive: 0xb45309,
        emissiveIntensity: 0.16,
        roughness: 0.44,
        metalness: 0.03,
      }),
    ),
    visiting: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x0284c7,
        emissive: 0x0369a1,
        emissiveIntensity: 0.3,
        roughness: 0.36,
        metalness: 0.06,
      }),
    ),
    visited: trackMat(
      new THREE.MeshStandardMaterial({
        color: 0x059669,
        emissive: 0x065f46,
        emissiveIntensity: 0.18,
        roughness: 0.4,
        metalness: 0.04,
      }),
    ),
  };

  const R = layout.boardRadius;

  // ---------------------------------------------------------------------------
  // 1. Botanical Studio Ground & Moss Planter Plinth
  // ---------------------------------------------------------------------------
  const studioFloorGeo = trackGeo(new THREE.CircleGeometry(72, 48));
  studioFloorGeo.rotateX(-Math.PI / 2);
  const studioFloorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe6ecf2,
      roughness: 0.94,
      metalness: 0.0,
    }),
  );
  const studioFloor = new THREE.Mesh(studioFloorGeo, studioFloorMat);
  studioFloor.position.y = -0.88;
  studioFloor.receiveShadow = true;
  root.add(studioFloor);

  // Contact shadow disc
  const plinthShadowGeo = trackGeo(new THREE.CircleGeometry(R * 1.15, 48));
  plinthShadowGeo.rotateX(-Math.PI / 2);
  const plinthShadow = new THREE.Mesh(plinthShadowGeo, materials.contactShadow);
  plinthShadow.position.y = -0.86;
  root.add(plinthShadow);

  // Stepped dark slate planter base
  const planterGeo = trackGeo(new THREE.CylinderGeometry(R * 0.80, R * 0.86, 0.52, 64));
  const planter = new THREE.Mesh(planterGeo, materials.matteCharcoal);
  planter.position.y = -0.62;
  planter.castShadow = true;
  planter.receiveShadow = true;
  root.add(planter);

  // Brushed brass planter rim collar
  const rimGeo = trackGeo(new THREE.TorusGeometry(R * 0.80, 0.14, 16, 64));
  rimGeo.rotateX(Math.PI / 2);
  const rim = new THREE.Mesh(rimGeo, materials.brushedBrass);
  rim.position.y = -0.32;
  root.add(rim);

  // Organic moss & earth ground disc inside planter
  const mossGeo = trackGeo(new THREE.CircleGeometry(R * 0.78, 64));
  mossGeo.rotateX(-Math.PI / 2);
  const mossMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: mossTex,
      color: 0xffffff,
      roughness: 0.92,
      metalness: 0.0,
    }),
  );
  const moss = new THREE.Mesh(mossGeo, mossMat);
  moss.position.y = -0.3;
  moss.receiveShadow = true;
  root.add(moss);

  // ---------------------------------------------------------------------------
  // 2. Root Buttresses & Sculpted Base Trunk (Level 0)
  // ---------------------------------------------------------------------------
  const startPos = layout.positions[startId] ?? { x: 0, y: 0.72, z: 0 };
  const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.46, 0.78, startPos.y + 0.52, 18));
  const trunkMesh = new THREE.Mesh(trunkGeo, barkLivingMat);
  trunkMesh.position.set(startPos.x, (startPos.y - 0.3) / 2, startPos.z);
  trunkMesh.castShadow = true;
  trunkMesh.receiveShadow = true;
  root.add(trunkMesh);

  // 5 organic radiating root buttresses anchored cleanly into the moss soil
  for (let i = 0; i < 5; i++) {
    const a = (i * Math.PI * 2) / 5 + 0.28;
    const rootCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, startPos.y * 0.58, 0),
      new THREE.Vector3(Math.cos(a) * 1.1, 0.12, Math.sin(a) * 1.1),
      new THREE.Vector3(Math.cos(a) * 2.15, -0.32, Math.sin(a) * 2.15),
    ]);
    const rootGeo = trackGeo(new THREE.TubeGeometry(rootCurve, 14, 0.17, 10, false));
    const rootMesh = new THREE.Mesh(rootGeo, barkLivingMat);
    rootMesh.castShadow = true;
    root.add(rootMesh);
  }

  // ---------------------------------------------------------------------------
  // 3. Organic Tapering Tree Branches & Delicate Cross Tendrils
  // ---------------------------------------------------------------------------
  const arrowGeo = trackGeo(new THREE.ConeGeometry(0.18, 0.44, 12));
  const pulseGeo = trackGeo(new THREE.SphereGeometry(0.22, 18, 18));
  const nutrientBead = new THREE.Mesh(pulseGeo, materials.pulseBead);
  nutrientBead.visible = false;
  root.add(nutrientBead);

  const branchRigs = new Map<string, BranchRig>();
  const branchPairs = new Map<string, { from: string; to: string }>();
  for (const e of preset.edges) {
    const key = makeEdgeKey(e.from, e.to);
    branchPairs.set(key, e);
  }

  for (const [key, e] of branchPairs.entries()) {
    const pa = layout.positions[e.from];
    const pb = layout.positions[e.to];
    if (!pa || !pb) continue;

    // Orient branch from lower-level parent toward higher-level child
    const isParentAB = layout.parents[e.to] === e.from;
    const isParentBA = layout.parents[e.from] === e.to;
    const isCanonicalTree = isParentAB || isParentBA;

    const fromId = isParentBA ? e.to : e.from;
    const toId = isParentBA ? e.from : e.to;
    const pFrom = layout.positions[fromId];
    const pTo = layout.positions[toId];
    const lvlFrom = layout.levels[fromId] ?? 0;

    let curve: THREE.CatmullRomCurve3;
    let radius: number;

    if (isCanonicalTree) {
      // Natural graceful upward botanical curve sweeping outward first then curving up
      const mid1 = new THREE.Vector3(
        THREE.MathUtils.lerp(pFrom.x, pTo.x, 0.32),
        THREE.MathUtils.lerp(pFrom.y, pTo.y, 0.56),
        THREE.MathUtils.lerp(pFrom.z, pTo.z, 0.32),
      );
      const mid2 = new THREE.Vector3(
        THREE.MathUtils.lerp(pFrom.x, pTo.x, 0.72),
        THREE.MathUtils.lerp(pFrom.y, pTo.y, 0.76),
        THREE.MathUtils.lerp(pFrom.z, pTo.z, 0.72),
      );
      curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(pFrom.x, pFrom.y, pFrom.z),
        mid1,
        mid2,
        new THREE.Vector3(pTo.x, pTo.y, pTo.z),
      ]);
      radius = lvlFrom === 0 ? 0.28 : lvlFrom === 1 ? 0.18 : 0.125;
    } else {
      // Subtle arching vine tendril for cross/cycle edges
      const mid = new THREE.Vector3(
        (pFrom.x + pTo.x) / 2,
        Math.max(pFrom.y, pTo.y) + 0.55,
        (pFrom.z + pTo.z) / 2,
      );
      curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(pFrom.x, pFrom.y, pFrom.z),
        mid,
        new THREE.Vector3(pTo.x, pTo.y, pTo.z),
      ]);
      radius = 0.048;
    }

    const tubeGeo = trackGeo(new THREE.TubeGeometry(curve, isCanonicalTree ? 22 : 16, radius, 10, false));
    const tubeMesh = new THREE.Mesh(
      tubeGeo,
      isCanonicalTree ? barkDormantMat : branchCrossMat,
    );
    tubeMesh.castShadow = isCanonicalTree;
    tubeMesh.receiveShadow = isCanonicalTree;
    root.add(tubeMesh);

    const arrowMesh = new THREE.Mesh(arrowGeo, sapArrowMat);
    arrowMesh.visible = false;
    root.add(arrowMesh);

    branchRigs.set(key, {
      key,
      from: fromId,
      to: toId,
      isCanonicalTree,
      curve,
      tubeMesh,
      sapRingMesh: null,
      arrowMesh,
    });
  }

  // ---------------------------------------------------------------------------
  // 4. Botanical Vertex Hubs (Base, Branch Knots, Multi-Blade Leaf Clusters)
  // ---------------------------------------------------------------------------
  const leafBladeGeo = trackGeo(createLeafBladeGeometry());
  const hubGeo = trackGeo(new THREE.SphereGeometry(0.46, 20, 16));
  const bezelRingGeo = trackGeo(new THREE.TorusGeometry(0.47, 0.045, 12, 32));
  const capGeo = trackGeo(new THREE.CircleGeometry(0.45, 28));
  const hitGeo = trackGeo(new THREE.SphereGeometry(0.82, 12, 12));

  const nodeRigs = new Map<string, TreeNodeRig>();
  const hitMeshes: THREE.Mesh[] = [];

  for (const vDef of preset.vertices) {
    const pos = layout.positions[vDef.id];
    const role = roles[vDef.id] ?? 'branch';
    const group = new THREE.Group();
    group.position.set(pos.x, pos.y, pos.z);
    group.name = `tree-node-${vDef.id}`;

    // Central knot / bud hub
    const hubScale = role === 'base' ? 1.24 : role === 'branch' ? 0.94 : 0.78;
    const hubMesh = new THREE.Mesh(hubGeo, barkLivingMat);
    hubMesh.scale.setScalar(hubScale);
    hubMesh.castShadow = true;
    group.add(hubMesh);

    // Sculpted botanical leaves crowning every Leaf node (and delicate sprout clusters on Branch nodes)
    const leafMeshes: THREE.Mesh[] = [];
    const leafCount = role === 'leaf' ? 6 : role === 'branch' ? 3 : 0;
    for (let k = 0; k < leafCount; k++) {
      const leaf = new THREE.Mesh(leafBladeGeo, leafMaterials.unvisited);
      const angle = (k * Math.PI * 2) / leafCount + (role === 'branch' ? 0.45 : 0.15);
      const tilt = role === 'leaf' ? -0.42 : -0.58;
      leaf.scale.setScalar(role === 'leaf' ? 1.08 : 0.66);
      leaf.rotation.order = 'YXZ';
      leaf.rotation.y = angle;
      leaf.rotation.x = tilt;
      leaf.position.set(
        Math.cos(angle) * (role === 'leaf' ? 0.2 : 0.28),
        role === 'leaf' ? 0.2 : 0.14,
        Math.sin(angle) * (role === 'leaf' ? 0.2 : 0.28),
      );
      leaf.castShadow = true;
      group.add(leaf);
      leafMeshes.push(leaf);
    }

    // Front-facing crisp matte-enamel ID medallion (no specular glare)
    const capTexture = trackTex(
      createVertexCapTexture(vDef.id, null, 'unvisited', null, maxAnisotropy),
    );
    const capCanvas = capTexture.image as HTMLCanvasElement;
    const capCtx = capCanvas.getContext('2d')!;
    const capMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: capTexture,
        color: 0xffffff,
        roughness: 0.88,
        metalness: 0.0,
        envMapIntensity: 0.22,
      }),
    );

    const medalGroup = new THREE.Group();
    medalGroup.position.set(0, 0.02, role === 'base' ? 0.56 : 0.42);
    const bezel = new THREE.Mesh(bezelRingGeo, materials.brushedBrass);
    bezel.scale.setScalar(role === 'base' ? 0.92 : 0.74);
    medalGroup.add(bezel);
    const capDisc = new THREE.Mesh(capGeo, capMat);
    capDisc.position.z = 0.02;
    capDisc.scale.setScalar(role === 'base' ? 0.9 : 0.72);
    medalGroup.add(capDisc);
    group.add(medalGroup);

    // Simplified invisible click proxy
    const hitMesh = new THREE.Mesh(
      hitGeo,
      trackMat(new THREE.MeshBasicMaterial({ visible: false })),
    );
    hitMesh.userData.vertexId = vDef.id;
    group.add(hitMesh);
    hitMeshes.push(hitMesh);

    root.add(group);
    nodeRigs.set(vDef.id, {
      id: vDef.id,
      role,
      group,
      capCanvas,
      capCtx,
      capTexture,
      hubMesh,
      leafMeshes,
      lastSignature: '',
      currentScale: 1,
      targetScale: 1,
    });
  }

  // ---------------------------------------------------------------------------
  // 5. Integrated Physical FIFO Queue Rail at Front of Planter
  // ---------------------------------------------------------------------------
  const queueRailZ = R * 0.80 + 0.72;
  const queueRailLen = Math.min(9.8, R * 1.32);
  const slotCount = 7;
  const slotSpacing = (queueRailLen - 2.0) / (slotCount - 1);
  const railLeftX = -queueRailLen / 2;

  const queueGroup = new THREE.Group();
  queueGroup.name = 'fifo-queue-rail';
  queueGroup.position.set(0, -0.06, queueRailZ);
  root.add(queueGroup);

  const stanchionGeo = trackGeo(new THREE.CylinderGeometry(0.16, 0.24, 0.86, 16));
  for (const sx of [railLeftX + 0.9, -railLeftX - 0.9]) {
    const stanchion = new THREE.Mesh(stanchionGeo, materials.brushedBrass);
    stanchion.position.set(sx, -0.42, 0);
    queueGroup.add(stanchion);
  }

  const deckGeo = trackGeo(new THREE.BoxGeometry(queueRailLen, 0.16, 1.48));
  const deck = new THREE.Mesh(deckGeo, materials.anodizedSlate);
  deck.castShadow = true;
  deck.receiveShadow = true;
  queueGroup.add(deck);

  const slotPadGeo = trackGeo(new THREE.CylinderGeometry(0.44, 0.46, 0.04, 6));
  for (let i = 0; i < slotCount; i++) {
    const pad = new THREE.Mesh(slotPadGeo, materials.matteCharcoal);
    pad.position.set(railLeftX + 1.0 + i * slotSpacing, 0.095, 0);
    queueGroup.add(pad);
  }

  const gateGeo = trackGeo(new THREE.BoxGeometry(0.18, 0.52, 1.54));
  const frontGate = new THREE.Mesh(gateGeo, sapArrowMat);
  frontGate.position.set(railLeftX - 0.08, 0.22, 0);
  queueGroup.add(frontGate);
  const rearGate = new THREE.Mesh(gateGeo, leafMaterials.queued);
  rearGate.position.set(-railLeftX + 0.08, 0.22, 0);
  queueGroup.add(rearGate);

  const plateTex = trackTex(
    createPlateTexture('FIFO QUEUE', 'FIRST-IN  ·  FIRST-OUT', '#38bdf8', maxAnisotropy),
  );
  const plateMat = trackMat(
    new THREE.MeshStandardMaterial({ map: plateTex, color: 0xffffff, roughness: 0.5, metalness: 0.12 }),
  );
  const plateGeo = trackGeo(new THREE.PlaneGeometry(4.0, 0.76));
  const plate = new THREE.Mesh(plateGeo, plateMat);
  plate.position.set(0, 0.02, 0.78);
  plate.rotation.x = -0.14;
  queueGroup.add(plate);

  const tokenBodyGeo = trackGeo(new THREE.CylinderGeometry(0.4, 0.43, 0.26, 6));
  const tokenCapGeo = trackGeo(new THREE.CircleGeometry(0.36, 24));
  tokenCapGeo.rotateX(-Math.PI / 2);
  const tokenRigs = new Map<string, QueueTokenRig>();
  for (const vDef of preset.vertices) {
    const tg = new THREE.Group();
    tg.visible = false;
    const tb = new THREE.Mesh(tokenBodyGeo, leafMaterials.queued);
    tb.position.y = 0.22;
    tg.add(tb);
    const tcTex = trackTex(createQueueTokenTexture(vDef.id, layout.levels[vDef.id] ?? 0, maxAnisotropy));
    const tcMat = trackMat(new THREE.MeshStandardMaterial({ map: tcTex, color: 0xffffff, roughness: 0.4 }));
    const tc = new THREE.Mesh(tokenCapGeo, tcMat);
    tc.position.y = 0.36;
    tg.add(tc);
    queueGroup.add(tg);
    tokenRigs.set(vDef.id, {
      vertexId: vDef.id,
      group: tg,
      targetX: -railLeftX,
      currentX: -railLeftX,
      active: false,
    });
  }

  // ---------------------------------------------------------------------------
  // 6. Semantic 3D Labels for Every Botanical & BFS Element
  // ---------------------------------------------------------------------------
  const labelSpecs: LabelSpec[] = [];
  for (const vDef of preset.vertices) {
    const pos = layout.positions[vDef.id];
    const role = roles[vDef.id] ?? 'branch';
    const prefix = role === 'base' ? 'Base' : role === 'leaf' ? 'Leaf' : 'Branch';
    labelSpecs.push({
      id: `v-${vDef.id}`,
      kind: 'vertex',
      title: `${prefix} ${vDef.id}`,
      subtitle: role === 'base' ? 'L0' : `L${layout.levels[vDef.id] ?? 0}`,
      tone: role === 'base' ? 'source' : 'neutral',
      vertexId: vDef.id,
      worldPos: new THREE.Vector3(pos.x, pos.y + (role === 'leaf' ? 1.04 : role === 'base' ? 0.86 : 0.78), pos.z),
    });
  }

  const backtrackLabel: LabelSpec = {
    id: 'topic-backtrack',
    kind: 'topic',
    title: 'Backtracking',
    subtitle: '',
    tone: 'queued',
    worldPos: new THREE.Vector3(0, -100, 0),
  };
  labelSpecs.push(backtrackLabel);

  labelSpecs.push({
    id: 'topic-queue-front',
    kind: 'topic',
    title: 'Front · Dequeue',
    subtitle: 'Next to feed',
    tone: 'tree',
    worldPos: new THREE.Vector3(railLeftX - 0.15, 0.85, queueRailZ),
  });

  labelSpecs.push({
    id: 'topic-queue-rear',
    kind: 'topic',
    title: 'Rear · Enqueue',
    subtitle: 'New branches',
    tone: 'queued',
    worldPos: new THREE.Vector3(-railLeftX + 0.15, 0.85, queueRailZ),
  });

  let activePathCurves: { curve: THREE.CatmullRomCurve3; forward: boolean }[] = [];
  let beadPhase = 0;

  function applyStep(step: BfsStep, treeOnly: boolean): void {
    const backtrackSet = new Set(step.backtrackEdgeKeys);

    // Update vertex nodes, leaf blooms, and enamel caps
    for (const [id, rig] of nodeRigs.entries()) {
      const snap = step.vertices[id];
      if (!snap) continue;

      const mat = leafMaterials[snap.status];
      for (const leaf of rig.leafMeshes) {
        leaf.material = mat;
      }

      if (snap.status === 'visiting') {
        rig.hubMesh.material = branchActiveSapMat;
        rig.targetScale = 1.16;
      } else if (snap.status === 'visited') {
        rig.hubMesh.material = rig.role === 'base' ? barkLivingMat : leafMaterials.visited;
        rig.targetScale = 1.06;
      } else if (snap.status === 'queued') {
        rig.hubMesh.material = leafMaterials.queued;
        rig.targetScale = 1.08;
      } else {
        rig.hubMesh.material = barkDormantMat;
        rig.targetScale = 0.96;
      }

      const sig = `${snap.status}:${snap.visitOrder}:${snap.level}`;
      if (sig !== rig.lastSignature) {
        updateVertexCapCanvas(
          rig.capCtx,
          rig.capCanvas.width,
          id,
          snap.visitOrder,
          snap.status,
          snap.level,
        );
        rig.capTexture.needsUpdate = true;
        rig.lastSignature = sig;
      }

      const spec = labelSpecs.find((s) => s.id === `v-${id}`);
      if (spec) {
        spec.tone =
          snap.status === 'unvisited'
            ? rig.role === 'base'
              ? 'source'
              : 'neutral'
            : snap.status;
        if (snap.visitOrder !== null) {
          spec.subtitle = `#${snap.visitOrder} · L${snap.level ?? 0}`;
        } else if (snap.level !== null) {
          spec.subtitle = `Queued · L${snap.level}`;
        } else {
          spec.subtitle = `L${layout.levels[id] ?? 0}`;
        }
      }
    }

    // Update branches, cross tendrils, directional arrows, and nutrient backtrack trail
    activePathCurves = [];
    beadPhase = 0;

    for (const [key, bRig] of branchRigs.entries()) {
      const eSnap = step.edges[key];
      const isActiveEdge = step.activeEdgeKey === key;
      const isBacktrack = backtrackSet.has(key);

      if (!bRig.isCanonicalTree) {
        bRig.tubeMesh.visible = !treeOnly;
        bRig.tubeMesh.material = isActiveEdge ? branchActiveSapMat : branchCrossMat;
        bRig.arrowMesh.visible = false;
        continue;
      }

      bRig.tubeMesh.visible = true;
      if (isBacktrack) {
        bRig.tubeMesh.material = branchBacktrackMat;
        bRig.arrowMesh.material = backtrackArrowMat;
      } else if (isActiveEdge) {
        bRig.tubeMesh.material = branchActiveSapMat;
        bRig.arrowMesh.material = backtrackArrowMat;
      } else if (eSnap && eSnap.status === 'tree') {
        bRig.tubeMesh.material = barkLivingMat;
        bRig.arrowMesh.material = sapArrowMat;
      } else {
        bRig.tubeMesh.material = barkDormantMat;
        bRig.arrowMesh.material = sapArrowMat;
      }

      // Show directional nutrient chevron arrow on discovered, active, or backtrack branches
      if (isBacktrack && step.backtrackPath) {
        const idxA = step.backtrackPath.indexOf(bRig.from);
        const idxB = step.backtrackPath.indexOf(bRig.to);
        const forward = idxA !== -1 && idxB !== -1 ? idxA < idxB : true;
        const t = 0.52;
        bRig.curve.getPoint(t, _midVec);
        bRig.curve.getTangent(t, _tanVec);
        if (!forward) _tanVec.negate();
        _tanVec.normalize();
        bRig.arrowMesh.position.copy(_midVec);
        bRig.arrowMesh.quaternion.setFromUnitVectors(_upVec, _tanVec);
        bRig.arrowMesh.visible = true;
      } else if (eSnap && eSnap.status === 'tree') {
        bRig.curve.getPoint(0.55, _midVec);
        bRig.curve.getTangent(0.55, _tanVec).normalize();
        bRig.arrowMesh.position.copy(_midVec);
        bRig.arrowMesh.quaternion.setFromUnitVectors(_upVec, _tanVec);
        bRig.arrowMesh.visible = true;
      } else {
        bRig.arrowMesh.visible = false;
      }

      if (isActiveEdge && eSnap) {
        activePathCurves.push({
          curve: bRig.curve,
          forward: eSnap.directedFrom === bRig.from,
        });
      }
    }

    // Build ordered backtrack animation path across segments when nutrients return
    if (step.backtrackPath && step.backtrackPath.length > 1) {
      activePathCurves = [];
      for (let i = 0; i < step.backtrackPath.length - 1; i++) {
        const a = step.backtrackPath[i];
        const b = step.backtrackPath[i + 1];
        const key = makeEdgeKey(a, b);
        const bRig = branchRigs.get(key);
        if (bRig) {
          activePathCurves.push({
            curve: bRig.curve,
            forward: bRig.from === a,
          });
        }
      }
      backtrackLabel.subtitle = step.backtrackPath.join(' → ');
      // Anchor the Backtracking label directly beneath the lowest junction vertex on the active backtrack path
      let pivotId = step.backtrackPath[0];
      let pivotY = Infinity;
      for (const pid of step.backtrackPath) {
        const pp = layout.positions[pid];
        if (pp && pp.y < pivotY) {
          pivotY = pp.y;
          pivotId = pid;
        }
      }
      const pivotPos = layout.positions[pivotId];
      if (pivotPos) {
        backtrackLabel.worldPos.set(
          pivotPos.x - 1.55,
          Math.max(0.45, pivotPos.y + 0.05),
          pivotPos.z + 0.85,
        );
      }
    } else {
      backtrackLabel.worldPos.set(0, -100, 0);
    }

    nutrientBead.visible = activePathCurves.length > 0;

    // Update FIFO Queue enamel tokens
    const queueSet = new Set(step.queue);
    for (const [vid, tRig] of tokenRigs.entries()) {
      if (queueSet.has(vid)) {
        const idx = Math.min(step.queue.indexOf(vid), slotCount - 1);
        const slotX = railLeftX + 1.0 + idx * slotSpacing;
        if (!tRig.active) tRig.currentX = -railLeftX + 0.5;
        tRig.targetX = slotX;
        tRig.active = true;
        tRig.group.visible = true;
      } else {
        tRig.active = false;
        tRig.group.visible = false;
      }
    }
  }

  function setHoveredVertex(_vertexId: string | null): void {
    // Subtle hover handled smoothly via cursor state in viewport
  }

  function updateAnimation(dt: number, _elapsed: number, reducedMotion: boolean): boolean {
    let moving = false;
    const damp = reducedMotion ? 40 : 10;

    for (const rig of nodeRigs.values()) {
      if (Math.abs(rig.currentScale - rig.targetScale) > 0.004) {
        rig.currentScale = THREE.MathUtils.damp(rig.currentScale, rig.targetScale, damp, dt);
        rig.leafMeshes.forEach((l, idx) => {
          const base = rig.role === 'leaf' ? 1.08 : 0.66;
          l.scale.setScalar(base * rig.currentScale * (1 + idx * 0.01));
        });
        moving = true;
      }
    }

    for (const tRig of tokenRigs.values()) {
      if (!tRig.active) continue;
      if (Math.abs(tRig.currentX - tRig.targetX) > 0.005) {
        tRig.currentX = THREE.MathUtils.damp(tRig.currentX, tRig.targetX, damp, dt);
        moving = true;
      } else {
        tRig.currentX = tRig.targetX;
      }
      tRig.group.position.set(tRig.currentX, 0, 0);
    }

    if (activePathCurves.length > 0) {
      const segCount = activePathCurves.length;
      beadPhase = (beadPhase + dt * (reducedMotion ? 0 : 0.72)) % segCount;
      const segIdx = Math.min(segCount - 1, Math.floor(beadPhase));
      const localT = beadPhase - segIdx;
      const seg = activePathCurves[segIdx];
      seg.curve.getPoint(seg.forward ? localT : 1 - localT, _midVec);
      nutrientBead.position.copy(_midVec);
      moving = true;
    }

    return moving;
  }

  function projectLabels(
    camera: THREE.Camera,
    width: number,
    height: number,
  ): ProjectedLabel[] {
    const out: ProjectedLabel[] = [];
    for (const spec of labelSpecs) {
      if (spec.worldPos.y < -20) {
        out.push({ id: spec.id, x: -999, y: -999, visible: false });
        continue;
      }
      _projVec.copy(spec.worldPos).project(camera);
      const visible =
        _projVec.z >= -1 &&
        _projVec.z <= 1 &&
        _projVec.x >= -1.04 &&
        _projVec.x <= 1.04 &&
        _projVec.y >= -1.04 &&
        _projVec.y <= 1.04;
      out.push({
        id: spec.id,
        x: (_projVec.x * 0.5 + 0.5) * width,
        y: (-_projVec.y * 0.5 + 0.5) * height,
        visible,
      });
    }
    return out;
  }

  function dispose(): void {
    for (const g of ownedGeometries) g.dispose();
    for (const t of ownedTextures) t.dispose();
    for (const m of ownedMaterials) m.dispose();
  }

  return {
    root,
    hitMeshes,
    labelSpecs,
    applyStep,
    updateAnimation,
    setHoveredVertex,
    projectLabels,
    dispose,
  };
}
