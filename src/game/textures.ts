import * as THREE from 'three';
import type { CatSkin } from '../types/game';

const furTextureCache = new Map<string, THREE.CanvasTexture>();
let meadowTextureCache: THREE.CanvasTexture | null = null;
let radialShadowCache: THREE.CanvasTexture | null = null;
let coinFaceCache: THREE.CanvasTexture | null = null;

export function createCatFurTexture(
  skin: CatSkin,
  maxAnisotropy = 4,
): THREE.CanvasTexture {
  const cached = furTextureCache.get(skin.id);
  if (cached) return cached;

  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = skin.furPrimary;
  ctx.fillRect(0, 0, size, size);

  if (skin.pattern === 'tabby') {
    ctx.fillStyle = skin.furSecondary;
    for (let y = 12; y < size; y += 34) {
      ctx.beginPath();
      ctx.ellipse(size * 0.5, y, size * 0.44, 7, 0.12, 0, Math.PI * 2);
      ctx.fill();
    }
    // Subtle fur grain
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    for (let i = 0; i < 180; i++) {
      ctx.fillRect((i * 53) % size, (i * 97) % size, 2, 6);
    }
  } else if (skin.pattern === 'solid') {
    const grad = ctx.createRadialGradient(
      size * 0.5,
      size * 0.45,
      size * 0.1,
      size * 0.5,
      size * 0.5,
      size * 0.72,
    );
    grad.addColorStop(0, skin.furPrimary);
    grad.addColorStop(1, skin.furSecondary);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = 'rgba(255,255,255,0.09)';
    for (let i = 0; i < 160; i++) {
      ctx.fillRect((i * 47) % size, (i * 83) % size, 2, 5);
    }
  } else if (skin.pattern === 'void') {
    const grad = ctx.createLinearGradient(0, 0, 0, size);
    grad.addColorStop(0, skin.furPrimary);
    grad.addColorStop(1, skin.furSecondary);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = 'rgba(168, 85, 247, 0.08)';
    for (let i = 0; i < 120; i++) {
      ctx.fillRect((i * 61) % size, (i * 107) % size, 2, 6);
    }
  } else if (skin.pattern === 'tuxedo') {
    // Sleek dark coat with subtle sheen
    const grad = ctx.createLinearGradient(0, 0, 0, size);
    grad.addColorStop(0, skin.furPrimary);
    grad.addColorStop(1, skin.furSecondary);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  } else if (skin.pattern === 'siamese') {
    const grad = ctx.createRadialGradient(
      size * 0.5,
      size * 0.5,
      size * 0.15,
      size * 0.5,
      size * 0.5,
      size * 0.65,
    );
    grad.addColorStop(0, skin.furPrimary);
    grad.addColorStop(1, skin.furSecondary);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  } else if (skin.pattern === 'calico_pink') {
    const spots = [
      { x: 52, y: 58, r: 42, c: '#fb7185' },
      { x: 186, y: 80, r: 48, c: '#f43f5e' },
      { x: 96, y: 175, r: 44, c: '#fda4af' },
      { x: 204, y: 196, r: 38, c: '#fb7185' },
    ];
    for (const s of spots) {
      ctx.fillStyle = s.c;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (skin.pattern === 'calico') {
    const patches = [
      { x: 48, y: 52, r: 46, c: '#ea580c' },
      { x: 190, y: 74, r: 54, c: '#1e293b' },
      { x: 96, y: 175, r: 48, c: '#ea580c' },
      { x: 210, y: 196, r: 42, c: '#1e293b' },
      { x: 30, y: 210, r: 34, c: '#fb923c' },
    ];
    for (const p of patches) {
      ctx.fillStyle = p.c;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (skin.pattern === 'cyber') {
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.42)';
    ctx.lineWidth = 2;
    const step = 32;
    for (let y = 0; y <= size; y += step) {
      for (let x = 0; x <= size; x += step) {
        ctx.strokeRect(x + 2, y + 2, step - 4, step - 4);
      }
    }
    ctx.fillStyle = '#06b6d4';
    for (let y = 16; y < size; y += 64) {
      for (let x = 16; x < size; x += 64) {
        ctx.beginPath();
        ctx.arc(x, y, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (skin.pattern === 'astro') {
    // EVA suit panels & orange seam stripes
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 3;
    ctx.strokeRect(10, 10, size - 20, size - 20);
    ctx.fillStyle = skin.furSecondary;
    ctx.fillRect(0, size * 0.45, size, 16);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(0, size * 0.53, size, 6);
  } else if (skin.pattern === 'lynx') {
    const grad = ctx.createLinearGradient(0, 0, size, size);
    grad.addColorStop(0, '#fde047');
    grad.addColorStop(0.5, skin.furPrimary);
    grad.addColorStop(1, skin.furSecondary);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = 'rgba(180, 83, 9, 0.35)';
    for (let i = 0; i < 24; i++) {
      const rx = ((i * 73) % (size - 32)) + 16;
      const ry = ((i * 131) % (size - 32)) + 16;
      ctx.beginPath();
      ctx.arc(rx, ry, 7 + (i % 4) * 2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (skin.pattern === 'sphynx') {
    const grad = ctx.createRadialGradient(
      size * 0.5,
      size * 0.45,
      size * 0.1,
      size * 0.5,
      size * 0.5,
      size * 0.72,
    );
    grad.addColorStop(0, skin.furPrimary);
    grad.addColorStop(1, skin.furSecondary);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Distinct Sphynx skin wrinkle folds across torso, shoulders, and brow
    ctx.lineCap = 'round';
    for (let row = 18; row < size - 14; row += 22) {
      const waveOffset = (row % 44 === 0 ? 1 : -1) * 8;
      ctx.strokeStyle = 'rgba(136, 68, 52, 0.34)';
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(14, row);
      ctx.bezierCurveTo(
        size * 0.32,
        row + 9 + waveOffset,
        size * 0.68,
        row - 7 + waveOffset,
        size - 14,
        row + 2,
      );
      ctx.stroke();

      ctx.strokeStyle = 'rgba(255, 240, 232, 0.38)';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(16, row - 3.5);
      ctx.bezierCurveTo(
        size * 0.32,
        row + 5.5 + waveOffset,
        size * 0.68,
        row - 10.5 + waveOffset,
        size - 16,
        row - 1.5,
      );
      ctx.stroke();
    }
  } else if (skin.pattern === 'alien') {
    const grad = ctx.createRadialGradient(
      size * 0.5,
      size * 0.42,
      size * 0.08,
      size * 0.5,
      size * 0.5,
      size * 0.72,
    );
    grad.addColorStop(0, '#86efac');
    grad.addColorStop(0.55, skin.furPrimary);
    grad.addColorStop(1, skin.furSecondary);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Subtle glowing extraterrestrial freckles/rings
    for (let i = 0; i < 22; i++) {
      const rx = ((i * 67 + 23) % (size - 28)) + 14;
      const ry = ((i * 113 + 19) % (size - 28)) + 14;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(22, 101, 52, 0.28)' : 'rgba(217, 249, 157, 0.32)';
      ctx.beginPath();
      ctx.arc(rx, ry, 5 + (i % 4) * 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (skin.pattern === 'nebula') {
    const grad = ctx.createLinearGradient(0, 0, size, size);
    grad.addColorStop(0, '#1e1b4b');
    grad.addColorStop(0.45, '#581c87');
    grad.addColorStop(0.8, '#0f172a');
    grad.addColorStop(1, '#312e81');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Nebula glow clouds
    const neb = ctx.createRadialGradient(110, 120, 8, 110, 120, 95);
    neb.addColorStop(0, 'rgba(232, 121, 249, 0.6)');
    neb.addColorStop(0.5, 'rgba(56, 189, 248, 0.35)');
    neb.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = neb;
    ctx.fillRect(0, 0, size, size);

    // Crisp stars
    for (let i = 0; i < 65; i++) {
      const sx = (i * 89 + 17) % size;
      const sy = (i * 137 + 29) % size;
      const r = i % 5 === 0 ? 2.2 : 1.1;
      ctx.fillStyle = i % 3 === 0 ? '#fde68a' : '#f8fafc';
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = maxAnisotropy;
  texture.needsUpdate = true;
  furTextureCache.set(skin.id, texture);
  return texture;
}

export function getMeadowGroundTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  if (meadowTextureCache) return meadowTextureCache;
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    40,
    size / 2,
    size / 2,
    size * 0.6,
  );
  grad.addColorStop(0, '#4ade80');
  grad.addColorStop(0.55, '#22c55e');
  grad.addColorStop(1, '#15803d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Organic grass blades & clover speckles
  for (let i = 0; i < 900; i++) {
    const x = (i * 97) % size;
    const y = (i * 193) % size;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(187, 247, 208, 0.35)' : 'rgba(20, 83, 45, 0.25)';
    ctx.fillRect(x, y, 2, 7);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  meadowTextureCache = tex;
  return tex;
}

export function getRadialShadowTexture(): THREE.CanvasTexture {
  if (radialShadowCache) return radialShadowCache;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    6,
    size / 2,
    size / 2,
    size / 2,
  );
  grad.addColorStop(0, 'rgba(15, 23, 42, 0.65)');
  grad.addColorStop(0.55, 'rgba(15, 23, 42, 0.25)');
  grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  radialShadowCache = tex;
  return tex;
}

export function getCoinFaceTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  if (coinFaceCache) return coinFaceCache;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#fbbf24';
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size * 0.4, 0, Math.PI * 2);
  ctx.stroke();

  // Cute paw print center emblem
  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.ellipse(size / 2, size * 0.57, 16, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  const toes = [
    [-16, -12],
    [-6, -20],
    [6, -20],
    [16, -12],
  ];
  for (const [dx, dy] of toes) {
    ctx.beginPath();
    ctx.arc(size / 2 + dx, size * 0.56 + dy, 5.5, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  tex.needsUpdate = true;
  coinFaceCache = tex;
  return tex;
}
