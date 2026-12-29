import * as THREE from 'three';

export interface MaterialLibrary {
  anodizedSlate: THREE.MeshStandardMaterial;
  matteCharcoal: THREE.MeshStandardMaterial;
  brushedBrass: THREE.MeshStandardMaterial;
  brushedSteel: THREE.MeshStandardMaterial;
  draftingStone: THREE.MeshStandardMaterial;
  acrylicRail: THREE.MeshPhysicalMaterial;
  wavefrontRing: THREE.MeshStandardMaterial;
  pulseBead: THREE.MeshStandardMaterial;
  contactShadow: THREE.MeshBasicMaterial;
  edgeUnexplored: THREE.MeshStandardMaterial;
  edgeTree: THREE.MeshStandardMaterial;
  edgeActive: THREE.MeshStandardMaterial;
  edgeCross: THREE.MeshStandardMaterial;
  edgeArrowTree: THREE.MeshStandardMaterial;
  edgeArrowActive: THREE.MeshStandardMaterial;
  vertexBody: Record<'unvisited' | 'queued' | 'visiting' | 'visited', THREE.MeshStandardMaterial>;
  vertexJewel: Record<'unvisited' | 'queued' | 'visiting' | 'visited', THREE.MeshPhysicalMaterial>;
  dispose: () => void;
}

export function createMaterialLibrary(
  brushedBump: THREE.CanvasTexture,
  stoneBump: THREE.CanvasTexture,
  shadowTex: THREE.CanvasTexture,
  isSoftwareGl: boolean,
): MaterialLibrary {
  const anodizedSlate = new THREE.MeshStandardMaterial({
    color: 0x334155,
    metalness: 0.72,
    roughness: 0.36,
    bumpMap: brushedBump,
    bumpScale: 0.008,
  });

  const matteCharcoal = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.25,
    roughness: 0.76,
  });

  const brushedBrass = new THREE.MeshStandardMaterial({
    color: 0xc99c52,
    metalness: 0.88,
    roughness: 0.26,
    bumpMap: brushedBump,
    bumpScale: 0.006,
  });

  const brushedSteel = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    metalness: 0.82,
    roughness: 0.28,
    bumpMap: brushedBump,
    bumpScale: 0.005,
  });

  const draftingStone = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    metalness: 0.04,
    roughness: 0.82,
    bumpMap: stoneBump,
    bumpScale: 0.007,
  });

  const acrylicRail = new THREE.MeshPhysicalMaterial({
    color: 0xdbeafe,
    metalness: 0.0,
    roughness: 0.08,
    transmission: isSoftwareGl ? 0 : 0.72,
    transparent: true,
    opacity: isSoftwareGl ? 0.32 : 0.88,
    thickness: 0.35,
    ior: 1.49,
    clearcoat: 0.85,
    clearcoatRoughness: 0.12,
    depthWrite: false,
  });

  const wavefrontRing = new THREE.MeshStandardMaterial({
    color: 0x0284c7,
    emissive: 0x0284c7,
    emissiveIntensity: 0.45,
    metalness: 0.1,
    roughness: 0.25,
    transparent: true,
    opacity: 0.34,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const pulseBead = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.4,
    metalness: 0.1,
    roughness: 0.15,
  });

  const contactShadow = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity: 0.46,
    depthWrite: false,
  });

  const edgeUnexplored = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    metalness: 0.45,
    roughness: 0.55,
  });

  const edgeTree = new THREE.MeshStandardMaterial({
    color: 0x059669,
    emissive: 0x047857,
    emissiveIntensity: 0.32,
    metalness: 0.35,
    roughness: 0.28,
  });

  const edgeActive = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xd97706,
    emissiveIntensity: 0.55,
    metalness: 0.3,
    roughness: 0.22,
  });

  const edgeCross = new THREE.MeshStandardMaterial({
    color: 0x6366f1,
    metalness: 0.25,
    roughness: 0.68,
    transparent: true,
    opacity: 0.65,
  });

  const edgeArrowTree = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    emissive: 0x059669,
    emissiveIntensity: 0.35,
    metalness: 0.4,
    roughness: 0.24,
  });

  const edgeArrowActive = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    emissive: 0xd97706,
    emissiveIntensity: 0.6,
    metalness: 0.35,
    roughness: 0.2,
  });

  const vertexBody = {
    unvisited: new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      metalness: 0.08,
      roughness: 0.62,
    }),
    queued: new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xb45309,
      emissiveIntensity: 0.16,
      metalness: 0.15,
      roughness: 0.42,
    }),
    visiting: new THREE.MeshStandardMaterial({
      color: 0x0284c7,
      emissive: 0x0369a1,
      emissiveIntensity: 0.32,
      metalness: 0.18,
      roughness: 0.34,
    }),
    visited: new THREE.MeshStandardMaterial({
      color: 0x059669,
      emissive: 0x047857,
      emissiveIntensity: 0.2,
      metalness: 0.14,
      roughness: 0.4,
    }),
  };

  const vertexJewel = {
    unvisited: new THREE.MeshPhysicalMaterial({
      color: 0x94a3b8,
      metalness: 0.1,
      roughness: 0.22,
      clearcoat: 0.8,
      clearcoatRoughness: 0.18,
    }),
    queued: new THREE.MeshPhysicalMaterial({
      color: 0xfbbf24,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.38,
      metalness: 0.1,
      roughness: 0.14,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
    }),
    visiting: new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.62,
      metalness: 0.12,
      roughness: 0.1,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
    }),
    visited: new THREE.MeshPhysicalMaterial({
      color: 0x34d399,
      emissive: 0x059669,
      emissiveIntensity: 0.4,
      metalness: 0.1,
      roughness: 0.14,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
    }),
  };

  const allMaterials: THREE.Material[] = [
    anodizedSlate,
    matteCharcoal,
    brushedBrass,
    brushedSteel,
    draftingStone,
    acrylicRail,
    wavefrontRing,
    pulseBead,
    contactShadow,
    edgeUnexplored,
    edgeTree,
    edgeActive,
    edgeCross,
    edgeArrowTree,
    edgeArrowActive,
    ...Object.values(vertexBody),
    ...Object.values(vertexJewel),
  ];

  return {
    anodizedSlate,
    matteCharcoal,
    brushedBrass,
    brushedSteel,
    draftingStone,
    acrylicRail,
    wavefrontRing,
    pulseBead,
    contactShadow,
    edgeUnexplored,
    edgeTree,
    edgeActive,
    edgeCross,
    edgeArrowTree,
    edgeArrowActive,
    vertexBody,
    vertexJewel,
    dispose() {
      for (const m of allMaterials) m.dispose();
    },
  };
}
