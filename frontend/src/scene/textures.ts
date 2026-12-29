import * as THREE from 'three';

/**
 * Generates a tileable subtle brushed-metal bump/roughness CanvasTexture
 * in linear color space for anodized aluminum and brass hardware.
 */
export function createBrushedMetalTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  let seed = 4219;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let y = 0; y < size; y++) {
    const shade = 112 + Math.floor(rand() * 34);
    ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    ctx.fillRect(0, y, size, 1);
  }

  for (let i = 0; i < 180; i++) {
    const y = Math.floor(rand() * size);
    const x = Math.floor(rand() * size);
    const len = 30 + Math.floor(rand() * 90);
    const v = 90 + Math.floor(rand() * 70);
    ctx.fillStyle = `rgba(${v},${v},${v},0.35)`;
    ctx.fillRect(x, y, len, 1);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.NoColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Generates a soft radial stone/architectural plaster bump map for the drafting board.
 */
export function createDraftingSurfaceBumpTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  let seed = 1337;
  const rand = () => {
    seed = (seed * 48271) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 6500; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 0.6 + rand() * 1.4;
    const v = 114 + Math.floor(rand() * 28);
    ctx.fillStyle = `rgba(${v},${v},${v},0.45)`;
    ctx.fillRect(x, y, r, r);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(3, 3);
  texture.colorSpace = THREE.NoColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Generates the high-resolution concentric drafting table dial texture showing
 * engraved radial crosshairs, degree ticks, and concentric BFS Depth Level rings.
 */
export function createBoardDialTexture(
  boardRadius: number,
  levelRadii: number[],
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;
  const pxPerUnit = (size * 0.485) / boardRadius;

  // Base warm mineral alabaster/slate drafting surface
  const bg = ctx.createRadialGradient(cx, cy, 12, cx, cy, size * 0.52);
  bg.addColorStop(0, '#f8fafc');
  bg.addColorStop(0.55, '#eef2f6');
  bg.addColorStop(1, '#dde5ee');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  // Fine architectural polar spokes
  ctx.strokeStyle = 'rgba(71, 85, 105, 0.14)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 12; i++) {
    const angle = (i * Math.PI * 2) / 12;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(angle) * 28, cy + Math.sin(angle) * 28);
    ctx.lineTo(cx + Math.cos(angle) * (boardRadius * pxPerUnit * 0.96), cy + Math.sin(angle) * (boardRadius * pxPerUnit * 0.96));
    ctx.stroke();
  }

  // Outer compass degree ticks
  const tickOuter = boardRadius * pxPerUnit * 0.965;
  for (let deg = 0; deg < 360; deg += 5) {
    const rad = (deg * Math.PI) / 180;
    const isMajor = deg % 30 === 0;
    const inner = tickOuter - (isMajor ? 18 : 9);
    ctx.strokeStyle = isMajor ? 'rgba(30, 41, 59, 0.42)' : 'rgba(71, 85, 105, 0.2)';
    ctx.lineWidth = isMajor ? 2 : 1.2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(rad) * inner, cy + Math.sin(rad) * inner);
    ctx.lineTo(cx + Math.cos(rad) * tickOuter, cy + Math.sin(rad) * tickOuter);
    ctx.stroke();
  }

  // Concentric BFS Level rings
  for (let lvl = 1; lvl < levelRadii.length; lvl++) {
    const rPx = levelRadii[lvl] * pxPerUnit;

    // Subtle shaded band alternating per depth level
    ctx.beginPath();
    ctx.arc(cx, cy, rPx, 0, Math.PI * 2);
    ctx.strokeStyle = lvl % 2 === 1 ? 'rgba(15, 76, 92, 0.28)' : 'rgba(15, 76, 92, 0.19)';
    ctx.lineWidth = 2.5;
    ctx.setLineDash([12, 8]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Small engraved level stamp on the +X / front-right diagonal
    const stampAngle = Math.PI * 0.22;
    const sx = cx + Math.cos(stampAngle) * (rPx + 22);
    const sy = cy + Math.sin(stampAngle) * (rPx + 22);
    ctx.save();
    ctx.translate(sx, sy);
    ctx.fillStyle = 'rgba(241, 245, 249, 0.92)';
    ctx.fillRect(-30, -12, 60, 24);
    ctx.fillStyle = '#0f4c5c';
    ctx.font = '600 15px "IBM Plex Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`L${lvl}`, 0, 1);
    ctx.restore();
  }

  // Center Level 0 medallion ring
  ctx.beginPath();
  ctx.arc(cx, cy, 42, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(15, 76, 92, 0.42)';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Outer brass frame hairline
  ctx.beginPath();
  ctx.arc(cx, cy, boardRadius * pxPerUnit * 0.978, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.22)';
  ctx.lineWidth = 4;
  ctx.stroke();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Generates a crisp high-DPI enamel disc texture for the top cap of a vertex pedestal,
 * displaying the vertex letter ID and its BFS visit order badge (#1, #2, ...).
 */
export function createVertexCapTexture(
  id: string,
  visitOrder: number | null,
  status: 'unvisited' | 'queued' | 'visiting' | 'visited',
  level: number | null,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  updateVertexCapCanvas(ctx, size, id, visitOrder, status, level);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

export function updateVertexCapCanvas(
  ctx: CanvasRenderingContext2D,
  size: number,
  id: string,
  visitOrder: number | null,
  status: 'unvisited' | 'queued' | 'visiting' | 'visited',
  level: number | null,
): void {
  const cx = size / 2;
  const cy = size / 2;

  const palette: Record<typeof status, { bg: string; ring: string; fg: string; sub: string }> = {
    unvisited: { bg: '#dfe7ef', ring: '#64748b', fg: '#0f172a', sub: '#334155' },
    queued: { bg: '#fde68a', ring: '#b45309', fg: '#451a03', sub: '#78350f' },
    visiting: { bg: '#bae6fd', ring: '#0369a1', fg: '#082f49', sub: '#0c4a6e' },
    visited: { bg: '#a7f3d0', ring: '#047857', fg: '#022c22', sub: '#064e3b' },
  };
  const colors = palette[status];

  ctx.clearRect(0, 0, size, size);

  // Outer enamel disc fill
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.49, 0, Math.PI * 2);
  ctx.fillStyle = colors.bg;
  ctx.fill();

  // Inset colored ring
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.425, 0, Math.PI * 2);
  ctx.strokeStyle = colors.ring;
  ctx.lineWidth = 14;
  ctx.stroke();

  // Vertex letter ID
  ctx.fillStyle = colors.fg;
  ctx.font = '700 108px "Outfit", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(id, cx, visitOrder !== null || level !== null ? cy - 12 : cy + 4);

  // Bottom order / level stamp
  if (visitOrder !== null) {
    ctx.fillStyle = colors.fg;
    ctx.font = '700 38px "IBM Plex Mono", monospace';
    ctx.fillText(`#${visitOrder}`, cx, cy + 64);
  } else if (level !== null) {
    ctx.fillStyle = colors.sub;
    ctx.font = '700 30px "IBM Plex Mono", monospace';
    ctx.fillText(`L${level}·Q`, cx, cy + 64);
  } else {
    ctx.fillStyle = '#475569';
    ctx.font = '600 24px "IBM Plex Mono", monospace';
    ctx.fillText('—', cx, cy + 62);
  }
}

/**
 * Generates crisp engraved label plates for the physical FIFO Queue track.
 */
export function createPlateTexture(
  title: string,
  subtitle: string,
  accentColor: string,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const width = 512;
  const height = 160;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, width, height);

  // Subtle brass inner border
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, width - 20, height - 20);

  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 46px "Outfit", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, width / 2, subtitle ? 62 : height / 2);

  if (subtitle) {
    ctx.fillStyle = accentColor;
    ctx.font = '600 22px "IBM Plex Mono", monospace';
    ctx.fillText(subtitle, width / 2, 114);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Generates a soft radial contact shadow disc texture to ground the plinth and pedestals.
 */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = size / 2;
  const grad = ctx.createRadialGradient(half, half, 4, half, half, half);
  grad.addColorStop(0, 'rgba(15, 23, 42, 0.52)');
  grad.addColorStop(0.5, 'rgba(15, 23, 42, 0.22)');
  grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Generates a crisp token disc decal for physical FIFO queue pucks.
 */
export function createQueueTokenTexture(
  id: string,
  level: number,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  ctx.fillStyle = '#fde68a';
  ctx.beginPath();
  ctx.arc(cx, cy, 60, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#b45309';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(cx, cy, 52, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#451a03';
  ctx.font = '700 58px "Outfit", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(id, cx, cy - 8);

  ctx.fillStyle = '#78350f';
  ctx.font = '700 22px "IBM Plex Mono", monospace';
  ctx.fillText(`L${level}`, cx, cy + 32);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Generates a tileable organic vertical bark bump map (linear space)
 * for sculpted tree trunks, roots, and branches.
 */
export function createBarkBumpTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#787878';
  ctx.fillRect(0, 0, size, size);

  let seed = 8231;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let x = 0; x < size; x += 2) {
    const shade = 88 + Math.floor(rand() * 72);
    ctx.fillStyle = `rgba(${shade},${shade},${shade},0.65)`;
    ctx.fillRect(x, 0, 2, size);
  }
  for (let i = 0; i < 240; i++) {
    const x = Math.floor(rand() * size);
    const y = Math.floor(rand() * size);
    const h = 24 + Math.floor(rand() * 96);
    const v = 50 + Math.floor(rand() * 140);
    ctx.fillStyle = `rgba(${v},${v},${v},0.48)`;
    ctx.fillRect(x, y, 1 + Math.floor(rand() * 3), h);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2, 4);
  texture.colorSpace = THREE.NoColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Generates a warm botanical moss & garden soil radial ground texture (sRGB)
 * for the circular planter basin beneath the BFS tree trunk.
 */
export function createMossSoilTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;

  const grad = ctx.createRadialGradient(cx, cy, 10, cx, cy, size * 0.5);
  grad.addColorStop(0, '#4f4033');
  grad.addColorStop(0.28, '#5f523e');
  grad.addColorStop(0.55, '#6d7c58');
  grad.addColorStop(0.85, '#869771');
  grad.addColorStop(1, '#c8d1bc');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  let seed = 3197;
  const rand = () => {
    seed = (seed * 48271) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 4200; i++) {
    const a = rand() * Math.PI * 2;
    const rad = Math.sqrt(rand()) * (size * 0.49);
    const x = cx + Math.cos(a) * rad;
    const y = cy + Math.sin(a) * rad;
    const isMoss = rad > size * 0.16 && rand() > 0.35;
    ctx.fillStyle = isMoss
      ? `rgba(${90 + Math.floor(rand() * 45)}, ${124 + Math.floor(rand() * 42)}, ${74 + Math.floor(rand() * 35)}, 0.32)`
      : `rgba(${68 + Math.floor(rand() * 30)}, ${54 + Math.floor(rand() * 24)}, ${40 + Math.floor(rand() * 18)}, 0.28)`;
    const r = 1.2 + rand() * 2.8;
    ctx.fillRect(x, y, r, r);
  }

  // Subtle concentric root-zone rings
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = 2;
  for (const frac of [0.22, 0.36, 0.46]) {
    ctx.beginPath();
    ctx.arc(cx, cy, size * frac, 0, Math.PI * 2);
    ctx.stroke();
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  return texture;
}

