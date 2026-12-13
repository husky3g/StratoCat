import * as THREE from 'three';

export interface PlanetEntry {
  id: string;
  name: string;
  altitude: number;
  mesh: THREE.Group;
  spinSpeed: number;
}

export interface UfoRig {
  root: THREE.Group;
  saucer: THREE.Group;
  beam: THREE.Mesh;
  lights: THREE.Mesh[];
  dispose: () => void;
}

function createPlanetTexture(
  baseColor: string,
  bandColorA: string,
  bandColorB: string,
  style: 'craters' | 'bands' | 'ice' | 'pluto' | 'venus' | 'mars',
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, size, size);

  if (style === 'bands') {
    const bandColors = [bandColorA, bandColorB, baseColor, bandColorA];
    for (let y = 0; y < size; y += 18) {
      ctx.fillStyle = bandColors[(y / 18) % bandColors.length];
      ctx.globalAlpha = 0.65;
      ctx.fillRect(0, y, size, 12 + (y % 7));
    }
    ctx.globalAlpha = 1;
    // Great Red Spot on Jupiter-like bands
    if (baseColor === '#eab308' || bandColorA === '#c2410c') {
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.ellipse(size * 0.56, size * 0.62, 26, 15, 0.1, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (style === 'venus') {
    const grad = ctx.createLinearGradient(0, 0, 0, size);
    grad.addColorStop(0, bandColorA);
    grad.addColorStop(0.5, baseColor);
    grad.addColorStop(1, bandColorB);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = 'rgba(255, 251, 235, 0.24)';
    for (let y = 16; y < size; y += 28) {
      ctx.beginPath();
      ctx.ellipse(size * 0.5, y, size * 0.48, 8, 0.1, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (style === 'craters' || style === 'mars') {
    for (let i = 0; i < 18; i++) {
      const cx = ((i * 67 + 29) % (size - 40)) + 20;
      const cy = ((i * 97 + 31) % (size - 40)) + 20;
      const r = 7 + (i % 4) * 5;
      ctx.fillStyle = bandColorA;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = bandColorB;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    if (style === 'mars') {
      // Polar ice cap
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(0, 0, size, 24);
      ctx.fillRect(0, size - 18, size, 18);
    }
  } else if (style === 'ice') {
    const grad = ctx.createLinearGradient(0, 0, 0, size);
    grad.addColorStop(0, bandColorA);
    grad.addColorStop(0.5, baseColor);
    grad.addColorStop(1, bandColorB);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    for (let y = 24; y < size; y += 36) {
      ctx.fillRect(0, y, size, 8);
    }
  } else if (style === 'pluto') {
    ctx.fillStyle = bandColorA;
    ctx.fillRect(0, size * 0.55, size, size * 0.45);
    // Iconic pale Tombaugh Regio heart patch
    ctx.fillStyle = '#fef3c7';
    ctx.beginPath();
    ctx.arc(size * 0.46, size * 0.46, 22, 0, Math.PI * 2);
    ctx.arc(size * 0.56, size * 0.46, 22, 0, Math.PI * 2);
    ctx.moveTo(size * 0.36, size * 0.52);
    ctx.lineTo(size * 0.51, size * 0.72);
    ctx.lineTo(size * 0.66, size * 0.52);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function buildSolarSystemBackdrop(altitudeScale: number): {
  group: THREE.Group;
  planets: PlanetEntry[];
} {
  const group = new THREE.Group();
  const planets: PlanetEntry[] = [];

  const specs: {
    id: string;
    name: string;
    altitude: number;
    x: number;
    z: number;
    radius: number;
    base: string;
    bandA: string;
    bandB: string;
    style: 'craters' | 'bands' | 'ice' | 'pluto' | 'venus' | 'mars';
    ringColor?: number;
    ringTilt?: number;
    spin: number;
  }[] = [
    {
      id: 'moon',
      name: 'The Moon',
      altitude: 850,
      x: -7.2,
      z: -15,
      radius: 2.3,
      base: '#cbd5e1',
      bandA: '#94a3b8',
      bandB: '#e2e8f0',
      style: 'craters',
      spin: 0.16,
    },
    {
      id: 'mercury',
      name: 'Mercury',
      altitude: 1150,
      x: 7.4,
      z: -16,
      radius: 2.1,
      base: '#a8a29e',
      bandA: '#57534e',
      bandB: '#d6d3d1',
      style: 'craters',
      spin: 0.18,
    },
    {
      id: 'venus',
      name: 'Venus',
      altitude: 1450,
      x: -7.6,
      z: -16.5,
      radius: 2.6,
      base: '#f59e0b',
      bandA: '#fef08a',
      bandB: '#b45309',
      style: 'venus',
      spin: 0.14,
    },
    {
      id: 'mars',
      name: 'Mars',
      altitude: 1750,
      x: 7.2,
      z: -15.5,
      radius: 2.45,
      base: '#dc2626',
      bandA: '#991b1b',
      bandB: '#f87171',
      style: 'mars',
      spin: 0.2,
    },
    {
      id: 'jupiter',
      name: 'Jupiter',
      altitude: 2050,
      x: -8.4,
      z: -19,
      radius: 4.1,
      base: '#fed7aa',
      bandA: '#c2410c',
      bandB: '#f59e0b',
      style: 'bands',
      spin: 0.24,
    },
    {
      id: 'saturn',
      name: 'Saturn',
      altitude: 2350,
      x: 8.2,
      z: -19,
      radius: 3.3,
      base: '#fde68a',
      bandA: '#d97706',
      bandB: '#fef3c7',
      style: 'bands',
      ringColor: 0xfef08a,
      ringTilt: 0.42,
      spin: 0.22,
    },
    {
      id: 'uranus',
      name: 'Uranus',
      altitude: 2650,
      x: -7.5,
      z: -17,
      radius: 2.75,
      base: '#22d3ee',
      bandA: '#a5f3fc',
      bandB: '#0891b2',
      style: 'ice',
      ringColor: 0xbae6fd,
      ringTilt: 1.35,
      spin: 0.2,
    },
    {
      id: 'neptune',
      name: 'Neptune',
      altitude: 2950,
      x: 7.4,
      z: -17,
      radius: 2.8,
      base: '#2563eb',
      bandA: '#60a5fa',
      bandB: '#1e3a8a',
      style: 'ice',
      spin: 0.24,
    },
    {
      id: 'pluto',
      name: 'Pluto',
      altitude: 3250,
      x: -6.4,
      z: -14.5,
      radius: 1.95,
      base: '#d6c7b2',
      bandA: '#785a46',
      bandB: '#f5ebe0',
      style: 'pluto',
      spin: 0.16,
    },
  ];

  for (const s of specs) {
    const planetGroup = new THREE.Group();
    planetGroup.position.set(s.x, (s.altitude + 90) / altitudeScale, s.z);

    const tex = createPlanetTexture(s.base, s.bandA, s.bandB, s.style);
    const sphere = new THREE.Mesh(
      new THREE.SphereGeometry(s.radius, 28, 22),
      new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.72,
        metalness: 0.05,
        emissive: new THREE.Color(s.base),
        emissiveIntensity: 0.18,
        fog: false,
      }),
    );
    planetGroup.add(sphere);

    if (s.ringColor !== undefined) {
      const ringGeo = new THREE.RingGeometry(s.radius * 1.35, s.radius * 2.15, 42);
      const ringMat = new THREE.MeshBasicMaterial({
        color: s.ringColor,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.65,
        fog: false,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = Math.PI * 0.36;
      ring.rotation.y = s.ringTilt ?? 0.3;
      planetGroup.add(ring);
    }

    group.add(planetGroup);
    planets.push({
      id: s.id,
      name: s.name,
      altitude: s.altitude,
      mesh: planetGroup,
      spinSpeed: s.spin,
    });
  }

  return { group, planets };
}

export function buildAlienUfoRig(): UfoRig {
  const root = new THREE.Group();
  root.visible = false;

  const saucer = new THREE.Group();
  root.add(saucer);

  const hullMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    metalness: 0.88,
    roughness: 0.18,
    fog: false,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0x4c1d95,
    metalness: 0.7,
    roughness: 0.25,
    fog: false,
  });
  const domeMat = new THREE.MeshPhysicalMaterial({
    color: 0x4ade80,
    emissive: 0x16a34a,
    emissiveIntensity: 0.45,
    roughness: 0.08,
    metalness: 0.15,
    transparent: true,
    opacity: 0.85,
    clearcoat: 1.0,
    fog: false,
  });

  // Main disc hull
  const discGeo = new THREE.SphereGeometry(2.3, 28, 16);
  discGeo.scale(1.0, 0.24, 1.0);
  const disc = new THREE.Mesh(discGeo, hullMat);
  saucer.add(disc);

  // Dark metallic collar ring
  const collar = new THREE.Mesh(
    new THREE.TorusGeometry(1.75, 0.18, 10, 32),
    rimMat,
  );
  collar.rotation.x = Math.PI * 0.5;
  collar.position.y = -0.06;
  saucer.add(collar);

  // Glowing green glass cockpit dome
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(1.05, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.55),
    domeMat,
  );
  dome.position.y = 0.26;
  saucer.add(dome);

  // Ring of glowing UFO rim lights
  const lights: THREE.Mesh[] = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 10, 8),
      new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0x4ade80 : 0xfacc15,
        fog: false,
      }),
    );
    bulb.position.set(Math.cos(a) * 1.95, -0.05, Math.sin(a) * 1.95);
    saucer.add(bulb);
    lights.push(bulb);
  }

  // Translucent neon-green tractor beam cone beneath saucer
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.75, 2.2, 6.2, 24, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0x4ade80,
      transparent: true,
      opacity: 0.34,
      side: THREE.DoubleSide,
      depthWrite: false,
      fog: false,
    }),
  );
  beam.position.y = -3.15;
  beam.visible = false;
  root.add(beam);

  const dispose = () => {
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry.dispose();
        if (Array.isArray(m.material)) {
          m.material.forEach((mat) => mat.dispose());
        } else {
          m.material.dispose();
        }
      }
    });
  };

  return { root, saucer, beam, lights, dispose };
}
