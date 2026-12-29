import * as THREE from 'three';
import {
  BfsEdgeSnapshot,
  BfsStep,
  BfsVertexSnapshot,
  CameraPreset,
  GraphLayout,
  GraphPreset,
} from '../bfs/types';
import { MaterialLibrary } from './materials';
import {
  createBoardDialTexture,
  createPlateTexture,
  createQueueTokenTexture,
  createVertexCapTexture,
  updateVertexCapCanvas,
} from './textures';

export interface ProjectedLabel {
  id: string;
  x: number;
  y: number;
  visible: boolean;
}

export interface LabelSpec {
  id: string;
  kind: 'vertex' | 'topic';
  title: string;
  subtitle?: string;
  tone: 'neutral' | 'source' | 'queued' | 'visiting' | 'visited' | 'tree' | 'cross' | 'queue' | 'level';
  vertexId?: string;
  worldPos: THREE.Vector3;
}

interface VertexRig {
  id: string;
  group: THREE.Group;
  bodyMesh: THREE.Mesh;
  jewelMesh: THREE.Mesh;
  bezelMesh: THREE.Mesh;
  capMesh: THREE.Mesh;
  capCanvas: HTMLCanvasElement;
  capCtx: CanvasRenderingContext2D;
  capTexture: THREE.CanvasTexture;
  crownGroup: THREE.Group;
  hitMesh: THREE.Mesh;
  basePos: THREE.Vector3;
  targetLift: number;
  currentLift: number;
  lastSignature: string;
  lastOrder: number | null;
  lastStatus: BfsVertexSnapshot['status'];
  lastLevel: number | null;
}

interface EdgeRig {
  key: string;
  from: string;
  to: string;
  curve: THREE.QuadraticBezierCurve3;
  tubeMesh: THREE.Mesh;
  arrowMesh: THREE.Mesh;
  baseY: number;
  lastStatus: BfsEdgeSnapshot['status'];
  lastDirFrom: string | null;
  lastDirTo: string | null;
}

interface QueueTokenRig {
  vertexId: string;
  group: THREE.Group;
  capTexture: THREE.CanvasTexture;
  targetX: number;
  currentX: number;
  targetY: number;
  currentY: number;
  active: boolean;
}

export interface CameraTargetSpec {
  position: THREE.Vector3;
  target: THREE.Vector3;
}

export function getCameraPresetSpec(
  preset: CameraPreset,
  boardRadius: number,
): CameraTargetSpec {
  const s = boardRadius / 9.8;
  switch (preset) {
    case 'top':
      return {
        position: new THREE.Vector3(0, 27.5 * s, 6.2 * s),
        target: new THREE.Vector3(0, 0, 2.2 * s),
      };
    case 'queue':
      return {
        position: new THREE.Vector3(0.2 * s, 5.4 * s, 18.2 * s),
        target: new THREE.Vector3(0, 0.2, 6.8 * s),
      };
    case 'side':
      return {
        position: new THREE.Vector3(22.0 * s, 9.6 * s, 11.4 * s),
        target: new THREE.Vector3(0, 0.1, 1.8 * s),
      };
    case 'hero':
    default:
      return {
        position: new THREE.Vector3(3.2 * s, 19.6 * s, 28.2 * s),
        target: new THREE.Vector3(0, -0.95, 3.85 * s),
      };
  }
}

export interface BfsApparatusHandle {
  root: THREE.Group;
  hitMeshes: THREE.Mesh[];
  labelSpecs: LabelSpec[];
  applyStep: (step: BfsStep, treeOnly: boolean) => void;
  updateAnimation: (dt: number, elapsed: number, reducedMotion: boolean) => boolean;
  setHoveredVertex: (vertexId: string | null) => void;
  projectLabels: (
    camera: THREE.Camera,
    width: number,
    height: number,
  ) => ProjectedLabel[];
  dispose: () => void;
}

const _projVec = new THREE.Vector3();
const _dirVec = new THREE.Vector3();
const _upVec = new THREE.Vector3(0, 1, 0);
const _midVec = new THREE.Vector3();
const _tanVec = new THREE.Vector3();

export function buildBfsApparatus(
  preset: GraphPreset,
  startId: string,
  layout: GraphLayout,
  materials: MaterialLibrary,
  maxAnisotropy: number,
): BfsApparatusHandle {
  const root = new THREE.Group();
  root.name = 'bfs-apparatus';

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

  const R = layout.boardRadius;

  // ---------------------------------------------------------------------------
  // 1. Studio Ground & Stepped Architectural Plinth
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
  studioFloor.position.y = -0.92;
  studioFloor.receiveShadow = true;
  root.add(studioFloor);

  // Soft contact shadow directly under the drafting plinth
  const plinthShadowGeo = trackGeo(new THREE.CircleGeometry(R * 1.24, 48));
  plinthShadowGeo.rotateX(-Math.PI / 2);
  const plinthShadow = new THREE.Mesh(plinthShadowGeo, materials.contactShadow);
  plinthShadow.position.y = -0.9;
  root.add(plinthShadow);

  // Lower dark slate stepped foot
  const baseFootGeo = trackGeo(new THREE.CylinderGeometry(R * 0.96, R * 1.02, 0.42, 64));
  const baseFoot = new THREE.Mesh(baseFootGeo, materials.matteCharcoal);
  baseFoot.position.y = -0.69;
  baseFoot.castShadow = true;
  baseFoot.receiveShadow = true;
  root.add(baseFoot);

  // Brushed brass chamfered outer collar
  const outerRimGeo = trackGeo(new THREE.CylinderGeometry(R * 1.015, R * 1.03, 0.34, 64));
  const outerRim = new THREE.Mesh(outerRimGeo, materials.brushedBrass);
  outerRim.position.y = -0.19;
  outerRim.castShadow = true;
  outerRim.receiveShadow = true;
  root.add(outerRim);

  // Inner slate bezel lip framing the drafting dial
  const innerLipGeo = trackGeo(new THREE.TorusGeometry(R * 1.002, 0.075, 16, 72));
  innerLipGeo.rotateX(Math.PI / 2);
  const innerLip = new THREE.Mesh(innerLipGeo, materials.anodizedSlate);
  innerLip.position.y = 0.02;
  root.add(innerLip);

  // High-resolution engraved concentric BFS drafting dial surface
  const dialTex = trackTex(createBoardDialTexture(R, layout.levelRadii, maxAnisotropy));
  const dialGeo = trackGeo(new THREE.CircleGeometry(R * 0.996, 64));
  dialGeo.rotateX(-Math.PI / 2);
  const dialMat = trackMat(
    materials.draftingStone.clone(),
  );
  dialMat.map = dialTex;
  dialMat.color.setHex(0xffffff);
  dialMat.polygonOffset = true;
  dialMat.polygonOffsetFactor = -1;
  dialMat.polygonOffsetUnits = -1;
  const dialMesh = new THREE.Mesh(dialGeo, dialMat);
  dialMesh.position.y = 0.0;
  dialMesh.receiveShadow = true;
  root.add(dialMesh);

  // Physical raised brass concentric level rings
  for (let lvl = 1; lvl < layout.levelRadii.length; lvl++) {
    const r = layout.levelRadii[lvl];
    const ringGeo = trackGeo(new THREE.TorusGeometry(r, 0.032, 12, 72));
    ringGeo.rotateX(Math.PI / 2);
    const ringMesh = new THREE.Mesh(ringGeo, lvl % 2 === 1 ? materials.brushedBrass : materials.brushedSteel);
    ringMesh.position.y = 0.024;
    ringMesh.receiveShadow = true;
    root.add(ringMesh);
  }

  // Animated translucent wavefront ring sweeping outward per BFS depth level
  const waveRingGeo = trackGeo(new THREE.RingGeometry(0.86, 1.0, 64));
  waveRingGeo.rotateX(-Math.PI / 2);
  const waveRingMesh = new THREE.Mesh(waveRingGeo, materials.wavefrontRing);
  waveRingMesh.position.y = 0.055;
  waveRingMesh.scale.setScalar(0.5);
  waveRingMesh.renderOrder = 2;
  root.add(waveRingMesh);

  let targetWaveRadius = 0.95;
  let currentWaveRadius = 0.95;

  // ---------------------------------------------------------------------------
  // 2. Composite Multi-Part Vertex Pedestals
  // ---------------------------------------------------------------------------
  const pedestalBaseGeo = trackGeo(new THREE.CylinderGeometry(0.68, 0.8, 0.16, 8));
  const brassCollarGeo = trackGeo(new THREE.CylinderGeometry(0.58, 0.62, 0.09, 24));
  const bodyGeo = trackGeo(new THREE.CylinderGeometry(0.49, 0.54, 0.56, 28));
  const jewelBandGeo = trackGeo(new THREE.TorusGeometry(0.5, 0.055, 14, 32));
  jewelBandGeo.rotateX(Math.PI / 2);
  const topBezelGeo = trackGeo(new THREE.TorusGeometry(0.515, 0.048, 14, 32));
  topBezelGeo.rotateX(Math.PI / 2);
  const capDiscGeo = trackGeo(new THREE.CircleGeometry(0.5, 32));
  capDiscGeo.rotateX(-Math.PI / 2);
  const nodeShadowGeo = trackGeo(new THREE.CircleGeometry(0.95, 24));
  nodeShadowGeo.rotateX(-Math.PI / 2);
  const hitProxyGeo = trackGeo(new THREE.CylinderGeometry(0.82, 0.82, 1.4, 16));
  const crownTorusGeo = trackGeo(new THREE.TorusGeometry(0.88, 0.042, 12, 48));
  crownTorusGeo.rotateX(Math.PI / 2);

  const vertexRigs = new Map<string, VertexRig>();
  const hitMeshes: THREE.Mesh[] = [];

  for (const vDef of preset.vertices) {
    const pos = layout.positions[vDef.id];
    const group = new THREE.Group();
    group.position.set(pos.x, 0, pos.z);
    group.name = `vertex-${vDef.id}`;

    // Contact shadow disc
    const shadow = new THREE.Mesh(nodeShadowGeo, materials.contactShadow);
    shadow.position.y = 0.016;
    group.add(shadow);

    // 1) Stepped octagonal slate base flange
    const base = new THREE.Mesh(pedestalBaseGeo, materials.anodizedSlate);
    base.position.y = 0.08;
    base.castShadow = true;
    base.receiveShadow = true;
    group.add(base);

    // 2) Brushed brass collar
    const collar = new THREE.Mesh(brassCollarGeo, materials.brushedBrass);
    collar.position.y = 0.2;
    collar.castShadow = true;
    group.add(collar);

    // 3) Main ceramic/enamel column body (moves vertically slightly as state activates)
    const bodyMesh = new THREE.Mesh(bodyGeo, materials.vertexBody.unvisited);
    bodyMesh.position.y = 0.52;
    bodyMesh.castShadow = true;
    bodyMesh.receiveShadow = true;
    group.add(bodyMesh);

    // 4) Clearcoat jewel ring band wrapping the top shoulder
    const jewelMesh = new THREE.Mesh(jewelBandGeo, materials.vertexJewel.unvisited);
    jewelMesh.position.y = 0.78;
    group.add(jewelMesh);

    // 5) Brass top bezel ring
    const bezel = new THREE.Mesh(topBezelGeo, materials.brushedBrass);
    bezel.position.y = 0.82;
    group.add(bezel);

    // 6) Crisp enamel ID & Visit Order cap medallion
    const capTexture = trackTex(
      createVertexCapTexture(vDef.id, null, 'unvisited', null, maxAnisotropy),
    );
    const capCanvas = capTexture.image as HTMLCanvasElement;
    const capCtx = capCanvas.getContext('2d')!;
    const capMat = trackMat(
      new THREE.MeshStandardMaterial({
        map: capTexture,
        color: 0xffffff,
        roughness: 0.56,
        metalness: 0.02,
      }),
    );
    const capMesh = new THREE.Mesh(capDiscGeo, capMat);
    capMesh.position.y = 0.835;
    capMesh.rotation.y = 0;
    group.add(capMesh);

    // 7) Source Vertex crown ring (only shown on the chosen start vertex)
    const crownGroup = new THREE.Group();
    const crownRing = new THREE.Mesh(crownTorusGeo, materials.brushedBrass);
    crownRing.position.y = 0.14;
    crownGroup.add(crownRing);
    for (let k = 0; k < 4; k++) {
      const finAngle = (k * Math.PI) / 2 + Math.PI / 4;
      const finGeo = trackGeo(new THREE.CylinderGeometry(0.03, 0.045, 0.38, 8));
      const fin = new THREE.Mesh(finGeo, materials.brushedBrass);
      fin.position.set(Math.cos(finAngle) * 0.88, 0.24, Math.sin(finAngle) * 0.88);
      crownGroup.add(fin);
    }
    crownGroup.visible = vDef.id === startId;
    group.add(crownGroup);

    // Invisible simplified raycast hit proxy
    const hitMesh = new THREE.Mesh(
      hitProxyGeo,
      trackMat(new THREE.MeshBasicMaterial({ visible: false })),
    );
    hitMesh.position.y = 0.68;
    hitMesh.userData.vertexId = vDef.id;
    group.add(hitMesh);
    hitMeshes.push(hitMesh);

    root.add(group);

    vertexRigs.set(vDef.id, {
      id: vDef.id,
      group,
      bodyMesh,
      jewelMesh,
      bezelMesh: bezel,
      capMesh,
      capCanvas,
      capCtx,
      capTexture,
      crownGroup,
      hitMesh,
      basePos: new THREE.Vector3(pos.x, 0, pos.z),
      targetLift: 0,
      currentLift: 0,
      lastSignature: '',
      lastOrder: null,
      lastStatus: 'unvisited',
      lastLevel: null,
    });
  }

  // ---------------------------------------------------------------------------
  // 3. Curved Conduit Edges + Socket Collars + Tree Edge Chevrons
  // ---------------------------------------------------------------------------
  const socketCollarGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.13, 0.08, 14));
  const arrowGeo = trackGeo(new THREE.ConeGeometry(0.17, 0.42, 12));
  const pulseGeo = trackGeo(new THREE.SphereGeometry(0.14, 16, 16));
  const pulseMesh = new THREE.Mesh(pulseGeo, materials.pulseBead);
  pulseMesh.visible = false;
  root.add(pulseMesh);

  const edgeRigs = new Map<string, EdgeRig>();
  for (const eDef of preset.edges) {
    const key = eDef.from < eDef.to ? `${eDef.from}--${eDef.to}` : `${eDef.to}--${eDef.from}`;
    const pa = layout.positions[eDef.from];
    const pb = layout.positions[eDef.to];
    const startVec = new THREE.Vector3(pa.x, 0.24, pa.z);
    const endVec = new THREE.Vector3(pb.x, 0.24, pb.z);
    const dist = startVec.distanceTo(endVec);

    // Slight arch upward so conduits clear concentric brass rings cleanly
    const sameLevel = layout.levels[eDef.from] === layout.levels[eDef.to];
    const midY = sameLevel ? 0.42 + dist * 0.04 : 0.28 + Math.min(0.26, dist * 0.03);
    const midVec = new THREE.Vector3(
      (pa.x + pb.x) / 2,
      midY,
      (pa.z + pb.z) / 2,
    );

    const curve = new THREE.QuadraticBezierCurve3(startVec, midVec, endVec);
    const tubeGeo = trackGeo(new THREE.TubeGeometry(curve, 24, 0.058, 12, false));
    const tubeMesh = new THREE.Mesh(tubeGeo, materials.edgeUnexplored);
    tubeMesh.castShadow = true;
    tubeMesh.receiveShadow = true;
    root.add(tubeMesh);

    // Brass socket collars near endpoints
    for (const [pFrom, pTo] of [
      [startVec, endVec],
      [endVec, startVec],
    ] as const) {
      _dirVec.subVectors(pTo, pFrom).setY(0).normalize();
      const socket = new THREE.Mesh(socketCollarGeo, materials.brushedBrass);
      socket.position.set(pFrom.x + _dirVec.x * 0.68, 0.22, pFrom.z + _dirVec.z * 0.68);
      socket.rotation.z = Math.PI / 2;
      socket.rotation.y = Math.atan2(-_dirVec.z, _dirVec.x);
      root.add(socket);
    }

    // Directional chevron cone placed at midpoint (shown when edge becomes tree or active)
    const arrowMesh = new THREE.Mesh(arrowGeo, materials.edgeArrowTree);
    arrowMesh.visible = false;
    root.add(arrowMesh);

    edgeRigs.set(key, {
      key,
      from: eDef.from,
      to: eDef.to,
      curve,
      tubeMesh,
      arrowMesh,
      baseY: midY,
      lastStatus: 'unexplored',
      lastDirFrom: null,
      lastDirTo: null,
    });
  }

  // ---------------------------------------------------------------------------
  // 4. Physical 3D FIFO Queue Rail (Mounted at Front of Plinth)
  // ---------------------------------------------------------------------------
  const queueRailZ = R * 0.90 + 1.1;
  const queueRailLen = Math.min(10.8, R * 1.1);
  const slotCount = 7;
  const slotSpacing = (queueRailLen - 2.0) / (slotCount - 1);
  const railLeftX = -queueRailLen / 2;

  const queueGroup = new THREE.Group();
  queueGroup.name = 'fifo-queue-rail';
  queueGroup.position.set(0, -0.02, queueRailZ);
  root.add(queueGroup);

  // Two brass stanchion feet grounding the rail onto the studio floor
  const stanchionGeo = trackGeo(new THREE.CylinderGeometry(0.16, 0.24, 0.92, 16));
  for (const sx of [railLeftX + 0.9, -railLeftX - 0.9]) {
    const stanchion = new THREE.Mesh(stanchionGeo, materials.brushedBrass);
    stanchion.position.set(sx, -0.45, 0);
    stanchion.castShadow = true;
    queueGroup.add(stanchion);

    const footDiscGeo = trackGeo(new THREE.CylinderGeometry(0.36, 0.42, 0.08, 16));
    const footDisc = new THREE.Mesh(footDiscGeo, materials.anodizedSlate);
    footDisc.position.set(sx, -0.88, 0);
    queueGroup.add(footDisc);
  }

  // Connecting bridge struts tying the queue rail into the main plinth
  const strutGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.14, 1.45));
  for (const sx of [-2.4, 2.4]) {
    const strut = new THREE.Mesh(strutGeo, materials.anodizedSlate);
    strut.position.set(sx, -0.1, -0.82);
    queueGroup.add(strut);
  }

  // Base slate track deck
  const trackDeckGeo = trackGeo(new THREE.BoxGeometry(queueRailLen, 0.16, 1.56));
  const trackDeck = new THREE.Mesh(trackDeckGeo, materials.anodizedSlate);
  trackDeck.position.y = 0.0;
  trackDeck.castShadow = true;
  trackDeck.receiveShadow = true;
  queueGroup.add(trackDeck);

  // Brass slot dividers inside the rail
  const slotPadGeo = trackGeo(new THREE.CylinderGeometry(0.46, 0.48, 0.04, 6));
  for (let i = 0; i < slotCount; i++) {
    const x = railLeftX + 1.0 + i * slotSpacing;
    const pad = new THREE.Mesh(slotPadGeo, materials.matteCharcoal);
    pad.position.set(x, 0.095, 0);
    queueGroup.add(pad);
  }

  // Acrylic front & back containment rails
  const wallGeo = trackGeo(new THREE.BoxGeometry(queueRailLen - 0.5, 0.34, 0.06));
  const backWall = new THREE.Mesh(wallGeo, materials.acrylicRail);
  backWall.position.set(0, 0.25, -0.68);
  backWall.renderOrder = 3;
  queueGroup.add(backWall);

  const frontWall = new THREE.Mesh(wallGeo, materials.acrylicRail);
  frontWall.position.set(0, 0.25, 0.68);
  frontWall.renderOrder = 3;
  queueGroup.add(frontWall);

  // Brass end caps marking FRONT (Dequeue) and REAR (Enqueue)
  const gatePillarGeo = trackGeo(new THREE.BoxGeometry(0.18, 0.56, 1.62));
  const frontGate = new THREE.Mesh(gatePillarGeo, materials.edgeArrowTree);
  frontGate.position.set(railLeftX - 0.08, 0.24, 0);
  queueGroup.add(frontGate);

  const rearGate = new THREE.Mesh(gatePillarGeo, materials.vertexBody.queued);
  rearGate.position.set(-railLeftX + 0.08, 0.24, 0);
  queueGroup.add(rearGate);

  // Angled engraved front nameplate on the rail
  const centerPlateTex = trackTex(
    createPlateTexture('FIFO QUEUE', 'FIRST-IN  ·  FIRST-OUT', '#38bdf8', maxAnisotropy),
  );
  const centerPlateMat = trackMat(
    new THREE.MeshStandardMaterial({ map: centerPlateTex, color: 0xffffff, roughness: 0.52, metalness: 0.14 }),
  );
  const centerPlateGeo = trackGeo(new THREE.PlaneGeometry(4.1, 0.78));
  const centerPlate = new THREE.Mesh(centerPlateGeo, centerPlateMat);
  centerPlate.position.set(0, 0.02, 0.82);
  centerPlate.rotation.x = -0.14;
  queueGroup.add(centerPlate);

  // Pre-create one physical hexagonal enamel token puck per vertex
  const tokenBodyGeo = trackGeo(new THREE.CylinderGeometry(0.42, 0.45, 0.28, 6));
  const tokenCapGeo = trackGeo(new THREE.CircleGeometry(0.38, 24));
  tokenCapGeo.rotateX(-Math.PI / 2);

  const tokenRigs = new Map<string, QueueTokenRig>();
  for (const vDef of preset.vertices) {
    const tGroup = new THREE.Group();
    tGroup.visible = false;

    const body = new THREE.Mesh(tokenBodyGeo, materials.vertexBody.queued);
    body.position.y = 0.24;
    body.castShadow = true;
    tGroup.add(body);

    const capTex = trackTex(
      createQueueTokenTexture(vDef.id, layout.levels[vDef.id] ?? 0, maxAnisotropy),
    );
    const capMat = trackMat(
      new THREE.MeshStandardMaterial({ map: capTex, color: 0xffffff, roughness: 0.35, metalness: 0.06 }),
    );
    const cap = new THREE.Mesh(tokenCapGeo, capMat);
    cap.position.y = 0.39;
    tGroup.add(cap);

    queueGroup.add(tGroup);
    tokenRigs.set(vDef.id, {
      vertexId: vDef.id,
      group: tGroup,
      capTexture: capTex,
      targetX: -railLeftX,
      currentX: -railLeftX,
      targetY: 0,
      currentY: 0,
      active: false,
    });
  }

  // ---------------------------------------------------------------------------
  // 5. Semantic 3D-Projected Topic Labels
  // ---------------------------------------------------------------------------
  const labelSpecs: LabelSpec[] = [];

  // Label every vertex pedestal (Source vertex carries the "Source" role directly so no stacked label covers B)
  for (const vDef of preset.vertices) {
    const pos = layout.positions[vDef.id];
    const isStart = vDef.id === startId;
    labelSpecs.push({
      id: `v-${vDef.id}`,
      kind: 'vertex',
      title: isStart ? `Source ${vDef.id}` : vDef.id,
      subtitle: isStart ? 'L0' : `L${layout.levels[vDef.id] ?? 0}`,
      tone: isStart ? 'source' : 'neutral',
      vertexId: vDef.id,
      worldPos: new THREE.Vector3(pos.x, 1.32, pos.z),
    });
  }

  // Topic element callouts placed in open breathing zones around the apparatus
  if (layout.levelRadii.length > 1) {
    labelSpecs.push({
      id: 'topic-level-ring',
      kind: 'topic',
      title: 'Depth Level Rings',
      subtitle: `Level 1 – ${layout.maxLevel} (distance)`,
      tone: 'level',
      worldPos: new THREE.Vector3(
        R * 0.78,
        0.2,
        R * 0.38,
      ),
    });
  }

  labelSpecs.push({
    id: 'topic-wavefront',
    kind: 'topic',
    title: 'BFS Wavefront',
    subtitle: 'Active frontier ring',
    tone: 'level',
    worldPos: new THREE.Vector3(-R * 0.44, 0.22, -R * 0.92),
  });

  // Dynamic callouts for Tree Edge and Cross Edge anchored neatly on open edge sides
  const treeEdgeLabel: LabelSpec = {
    id: 'topic-tree-edge',
    kind: 'topic',
    title: 'Tree Edge',
    subtitle: 'Discovery path',
    tone: 'tree',
    worldPos: new THREE.Vector3(0, -100, 0),
  };
  labelSpecs.push(treeEdgeLabel);

  const crossEdgeLabel: LabelSpec = {
    id: 'topic-cross-edge',
    kind: 'topic',
    title: 'Cross Edge',
    subtitle: 'Skipped (cycle)',
    tone: 'cross',
    worldPos: new THREE.Vector3(0, -100, 0),
  };
  labelSpecs.push(crossEdgeLabel);

  // Queue structure labels positioned cleanly above the left/right gates
  labelSpecs.push({
    id: 'topic-queue-front',
    kind: 'topic',
    title: 'Front · Dequeue',
    subtitle: 'Pop next vertex',
    tone: 'tree',
    worldPos: new THREE.Vector3(railLeftX - 0.15, 0.92, queueRailZ),
  });

  labelSpecs.push({
    id: 'topic-queue-rear',
    kind: 'topic',
    title: 'Rear · Enqueue',
    subtitle: 'Push neighbors',
    tone: 'queued',
    worldPos: new THREE.Vector3(-railLeftX + 0.15, 0.92, queueRailZ),
  });

  let activeEdgeForPulse: EdgeRig | null = null;
  let activePulseDir = 1;
  let pulsePhase = 0;
  let hoveredVertexId: string | null = null;
  let currentStepRef: BfsStep | null = null;
  let currentTreeOnly = false;
  let hasActivePulse = false;

  const updateVertexLabelVisual = (id: string, snap: BfsVertexSnapshot) => {
    const spec = labelSpecs.find((s) => s.id === `v-${id}`);
    if (!spec) return;
    spec.tone =
      snap.status === 'unvisited'
        ? id === startId
          ? 'source'
          : 'neutral'
        : snap.status;
    if (snap.visitOrder !== null) {
      spec.subtitle = `#${snap.visitOrder} · L${snap.level ?? 0}`;
    } else if (snap.level !== null) {
      spec.subtitle = `Queued · L${snap.level}`;
    } else {
      spec.subtitle = id === startId ? 'Start · L0' : `Unvisited`;
    }
  };

  function applyStep(step: BfsStep, treeOnly: boolean): void {
    currentStepRef = step;
    currentTreeOnly = treeOnly;

    // Update wavefront target radius to active BFS level ring
    const waveLvl = Math.min(step.currentLevel, layout.levelRadii.length - 1);
    targetWaveRadius = waveLvl === 0 ? 1.15 : layout.levelRadii[waveLvl] + 0.12;
    if (step.kind === 'complete') {
      targetWaveRadius = layout.levelRadii[layout.levelRadii.length - 1] + 0.45;
    }

    // Update vertex pedestals
    for (const [id, rig] of vertexRigs.entries()) {
      const snap = step.vertices[id];
      if (!snap) continue;

      rig.bodyMesh.material = materials.vertexBody[snap.status];
      rig.jewelMesh.material = materials.vertexJewel[snap.status];

      // Subtle vertical elevation encoding state & BFS depth separation in Tree mode
      const lvlOffset = treeOnly && snap.level !== null ? (layout.maxLevel - snap.level) * 0.28 : 0;
      const stateLift =
        snap.status === 'visiting'
          ? 0.26
          : snap.status === 'queued'
          ? 0.12
          : snap.status === 'visited'
          ? 0.06
          : 0;
      rig.targetLift = stateLift + lvlOffset + (hoveredVertexId === id ? 0.08 : 0);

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
        rig.lastOrder = snap.visitOrder;
        rig.lastStatus = snap.status;
        rig.lastLevel = snap.level;
      }

      updateVertexLabelVisual(id, snap);
    }

    // Update edges & directional chevron arrows
    activeEdgeForPulse = null;
    hasActivePulse = false;
    let firstTreeEdge: EdgeRig | null = null;
    let firstCrossEdge: EdgeRig | null = null;

    for (const [key, eRig] of edgeRigs.entries()) {
      const eSnap = step.edges[key];
      if (!eSnap) continue;
      const isCurrentActive = step.activeEdgeKey === key;

      if (isCurrentActive) {
        eRig.tubeMesh.material = materials.edgeActive;
        eRig.arrowMesh.material = materials.edgeArrowActive;
        eRig.tubeMesh.visible = true;
        activeEdgeForPulse = eRig;
        activePulseDir = eSnap.directedFrom === eRig.from ? 1 : -1;
        hasActivePulse = true;
        pulsePhase = 0;
      } else if (eSnap.status === 'tree') {
        eRig.tubeMesh.material = materials.edgeTree;
        eRig.arrowMesh.material = materials.edgeArrowTree;
        eRig.tubeMesh.visible = true;
        if (!firstTreeEdge) firstTreeEdge = eRig;
      } else if (eSnap.status === 'cross') {
        eRig.tubeMesh.material = materials.edgeCross;
        eRig.tubeMesh.visible = !treeOnly;
        if (!firstCrossEdge) firstCrossEdge = eRig;
      } else {
        eRig.tubeMesh.material = materials.edgeUnexplored;
        eRig.tubeMesh.visible = !treeOnly;
      }

      // Position & orient directional arrowhead along tree/active edges
      if (
        (eSnap.status === 'tree' || isCurrentActive) &&
        eSnap.directedFrom &&
        eSnap.directedTo &&
        eRig.tubeMesh.visible
      ) {
        const forward = eSnap.directedFrom === eRig.from;
        const t = 0.56;
        eRig.curve.getPoint(forward ? t : 1 - t, _midVec);
        eRig.curve.getTangent(forward ? t : 1 - t, _tanVec);
        if (!forward) _tanVec.negate();
        _tanVec.normalize();
        eRig.arrowMesh.position.copy(_midVec);
        eRig.arrowMesh.quaternion.setFromUnitVectors(_upVec, _tanVec);
        eRig.arrowMesh.visible = true;
      } else {
        eRig.arrowMesh.visible = false;
      }

      eRig.lastStatus = eSnap.status;
      eRig.lastDirFrom = eSnap.directedFrom;
      eRig.lastDirTo = eSnap.directedTo;
    }

    // Update dynamic topic callout positions — offset slightly outward so they sit cleanly over empty board space
    if (firstTreeEdge) {
      firstTreeEdge.curve.getPoint(0.5, treeEdgeLabel.worldPos);
      treeEdgeLabel.worldPos.set(-R * 0.78, 0.38, R * 0.36);
    } else {
      treeEdgeLabel.worldPos.set(0, -100, 0);
    }

    if (firstCrossEdge && !treeOnly) {
      crossEdgeLabel.worldPos.set(R * 0.76, 0.38, -R * 0.38);
    } else {
      crossEdgeLabel.worldPos.set(0, -100, 0);
    }

    // Update physical FIFO Queue Rail tokens
    const queueSet = new Set(step.queue);
    for (const [vid, tRig] of tokenRigs.entries()) {
      if (queueSet.has(vid)) {
        const idx = step.queue.indexOf(vid);
        const clampedIdx = Math.min(idx, slotCount - 1);
        const slotX = railLeftX + 1.0 + clampedIdx * slotSpacing;
        if (!tRig.active) {
          // Enter from REAR gate smoothly
          tRig.currentX = -railLeftX + 0.5;
          tRig.currentY = 0.25;
        }
        tRig.targetX = slotX;
        tRig.targetY = 0.0;
        tRig.active = true;
        tRig.group.visible = true;
      } else {
        tRig.active = false;
        tRig.group.visible = false;
      }
    }

    pulseMesh.visible = hasActivePulse;
  }

  function setHoveredVertex(vertexId: string | null): void {
    if (hoveredVertexId === vertexId) return;
    hoveredVertexId = vertexId;
    if (currentStepRef) {
      applyStep(currentStepRef, currentTreeOnly);
    }
  }

  function updateAnimation(dt: number, elapsed: number, reducedMotion: boolean): boolean {
    let stillMoving = false;
    const dampLambda = reducedMotion ? 40 : 10;

    // Smoothly lift/settle vertex pedestals
    for (const rig of vertexRigs.values()) {
      if (Math.abs(rig.currentLift - rig.targetLift) > 0.002) {
        rig.currentLift = THREE.MathUtils.damp(rig.currentLift, rig.targetLift, dampLambda, dt);
        stillMoving = true;
      } else {
        rig.currentLift = rig.targetLift;
      }
      rig.bodyMesh.position.y = 0.52 + rig.currentLift;
      rig.jewelMesh.position.y = 0.78 + rig.currentLift;
      rig.bezelMesh.position.y = 0.82 + rig.currentLift;
      rig.capMesh.position.y = 0.835 + rig.currentLift;

      // Update vertex label height anchor
      const lSpec = labelSpecs.find((s) => s.id === `v-${rig.id}`);
      if (lSpec) {
        lSpec.worldPos.y = 1.38 + rig.currentLift;
      }
    }

    // Smoothly expand/contract wavefront ring
    if (Math.abs(currentWaveRadius - targetWaveRadius) > 0.005) {
      currentWaveRadius = THREE.MathUtils.damp(currentWaveRadius, targetWaveRadius, reducedMotion ? 40 : 6, dt);
      stillMoving = true;
    } else {
      currentWaveRadius = targetWaveRadius;
    }
    waveRingMesh.scale.setScalar(Math.max(0.2, currentWaveRadius));

    // Subtle slow spin on the Source Vertex crown ring for clarity
    const sourceRig = vertexRigs.get(startId);
    if (sourceRig && !reducedMotion) {
      sourceRig.crownGroup.rotation.y = elapsed * 0.25;
    }

    // Smoothly slide FIFO Queue enamel tokens along the rail
    for (const tRig of tokenRigs.values()) {
      if (!tRig.active) continue;
      if (Math.abs(tRig.currentX - tRig.targetX) > 0.005) {
        tRig.currentX = THREE.MathUtils.damp(tRig.currentX, tRig.targetX, dampLambda, dt);
        stillMoving = true;
      } else {
        tRig.currentX = tRig.targetX;
      }
      if (Math.abs(tRig.currentY - tRig.targetY) > 0.005) {
        tRig.currentY = THREE.MathUtils.damp(tRig.currentY, tRig.targetY, dampLambda, dt);
        stillMoving = true;
      } else {
        tRig.currentY = tRig.targetY;
      }
      tRig.group.position.set(tRig.currentX, tRig.currentY, 0);
    }

    // Advance pulse bead along currently inspected edge
    if (activeEdgeForPulse && hasActivePulse) {
      pulsePhase = (pulsePhase + dt * (reducedMotion ? 0 : 0.95)) % 1;
      const t = activePulseDir > 0 ? pulsePhase : 1 - pulsePhase;
      activeEdgeForPulse.curve.getPoint(t, _midVec);
      pulseMesh.position.copy(_midVec);
      stillMoving = true;
    }

    return stillMoving;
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
      const x = (_projVec.x * 0.5 + 0.5) * width;
      const y = (-_projVec.y * 0.5 + 0.5) * height;
      out.push({ id: spec.id, x, y, visible });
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
