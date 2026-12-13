import * as THREE from 'three';
import { getZoneForAltitude } from '../data/skins';
import type { PowerUpType, WorldTheme, WorldThemeId } from '../types/game';

export interface WorldLightingPalette {
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  keyColor: number;
  keyIntensity: number;
  rimColor: number;
  rimIntensity: number;
  coinColor: number;
  coinEmissive: number;
  coinEmissiveIntensity: number;
  windColor: number;
}

export function getWorldLighting(themeId: WorldThemeId): WorldLightingPalette {
  switch (themeId) {
    case 'spooky':
      return {
        hemiSky: 0xc084fc,
        hemiGround: 0x3b0764,
        hemiIntensity: 0.78,
        keyColor: 0xfde68a,
        keyIntensity: 1.25,
        rimColor: 0xf97316,
        rimIntensity: 0.85,
        coinColor: 0xfbbf24,
        coinEmissive: 0xea580c,
        coinEmissiveIntensity: 0.35,
        windColor: 0xd8b4fe,
      };
    case 'medieval':
      return {
        hemiSky: 0xdbeafe,
        hemiGround: 0x4d7c0f,
        hemiIntensity: 0.88,
        keyColor: 0xfef3c7,
        keyIntensity: 1.5,
        rimColor: 0xf87171,
        rimIntensity: 0.58,
        coinColor: 0xfacc15,
        coinEmissive: 0xb45309,
        coinEmissiveIntensity: 0.22,
        windColor: 0xfef3c7,
      };
    case 'candy':
      return {
        hemiSky: 0xfce7f3,
        hemiGround: 0xf472b6,
        hemiIntensity: 0.96,
        keyColor: 0xfff1f2,
        keyIntensity: 1.45,
        rimColor: 0x67e8f9,
        rimIntensity: 0.72,
        coinColor: 0xfde047,
        coinEmissive: 0xdb2777,
        coinEmissiveIntensity: 0.22,
        windColor: 0xfbcfe8,
      };
    case 'frosty':
      return {
        hemiSky: 0xe0f2fe,
        hemiGround: 0x0284c7,
        hemiIntensity: 0.96,
        keyColor: 0xffffff,
        keyIntensity: 1.55,
        rimColor: 0x67e8f9,
        rimIntensity: 0.88,
        coinColor: 0xfef08a,
        coinEmissive: 0x0284c7,
        coinEmissiveIntensity: 0.2,
        windColor: 0xe0f2fe,
      };
    case 'classic':
    default:
      return {
        hemiSky: 0xe0f2fe,
        hemiGround: 0x15803d,
        hemiIntensity: 0.85,
        keyColor: 0xfffbeb,
        keyIntensity: 1.45,
        rimColor: 0x93c5fd,
        rimIntensity: 0.6,
        coinColor: 0xfbbf24,
        coinEmissive: 0x78350f,
        coinEmissiveIntensity: 0.15,
        windColor: 0xe0f2fe,
      };
  }
}

export function disposeObjectChildren(container: THREE.Object3D): void {
  while (container.children.length > 0) {
    const child = container.children[0];
    container.remove(child);
    child.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        if (!m.userData?.sharedGeometry) {
          m.geometry.dispose();
        }
        if (!m.userData?.sharedMaterial) {
          if (Array.isArray(m.material)) {
            m.material.forEach((mat) => mat.dispose());
          } else {
            m.material.dispose();
          }
        }
      }
    });
  }
}

export function populateThemedClouds(
  cloudsGroup: THREE.Group,
  theme: WorldTheme,
): void {
  disposeObjectChildren(cloudsGroup);

  const cloudColor =
    theme.id === 'spooky'
      ? 0x4c1d95
      : theme.id === 'candy'
        ? 0xfce7f3
        : theme.id === 'frosty'
          ? 0xe0f2fe
          : theme.id === 'medieval'
            ? 0xfef3c7
            : 0xffffff;

  const cloudMat = new THREE.MeshStandardMaterial({
    color: cloudColor,
    roughness: 0.92,
    metalness: 0.0,
    transparent: true,
    opacity: theme.id === 'spooky' ? 0.78 : 0.88,
  });

  const accentMat = new THREE.MeshStandardMaterial({
    color: theme.accentColor,
    emissive: theme.accentColor,
    emissiveIntensity: theme.id === 'spooky' ? 0.45 : 0.2,
    roughness: 0.35,
  });

  for (let i = 0; i < 12; i++) {
    const cloud = new THREE.Group();
    const puffs = 3 + (i % 3);
    for (let p = 0; p < puffs; p++) {
      const sphere = new THREE.Mesh(
        new THREE.SphereGeometry(0.75 + (p % 2) * 0.3, 12, 10),
        cloudMat,
      );
      sphere.position.set((p - puffs * 0.5) * 0.85, (p % 2) * 0.2, 0);
      sphere.scale.set(1.2, 0.72, 0.85);
      cloud.add(sphere);
    }

    // Distinct floating world props tucked onto every 3rd cloud
    if (i % 3 === 0) {
      if (theme.id === 'spooky') {
        const wisp = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), accentMat);
        wisp.position.set(0, 0.85, 0.2);
        cloud.add(wisp);
      } else if (theme.id === 'medieval') {
        const banner = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.9, 5), accentMat);
        banner.rotation.z = Math.PI;
        banner.position.set(0, -0.7, 0);
        cloud.add(banner);
      } else if (theme.id === 'candy') {
        const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.34, 0), accentMat);
        star.position.set(0, 0.82, 0.2);
        cloud.add(star);
      } else if (theme.id === 'frosty') {
        const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), accentMat);
        shard.scale.y = 1.8;
        shard.position.set(0, -0.75, 0.15);
        cloud.add(shard);
      }
    }

    cloud.position.set(
      (Math.random() - 0.5) * 26,
      10 + i * 11,
      -8 - Math.random() * 14,
    );
    cloud.userData = { speed: 0.35 + Math.random() * 0.5 };
    cloudsGroup.add(cloud);
  }
}

export function buildThemedPlatformGroup(
  kind: 'solid' | 'moving' | 'fragile' | 'spring',
  width: number,
  altitude: number,
  theme: WorldTheme,
): { group: THREE.Group; springPad?: THREE.Mesh } {
  const group = new THREE.Group();
  const zone = getZoneForAltitude(altitude, theme);

  const worldTop = new THREE.Color(theme.platformTop);
  const worldBody = new THREE.Color(theme.platformBody);
  let topCol = worldTop.clone();
  let bodyCol = worldBody.clone();
  let emissiveHex = 0x000000;
  let roughness = theme.id === 'frosty' ? 0.3 : theme.id === 'candy' ? 0.38 : 0.78;
  let metalness = theme.id === 'frosty' ? 0.28 : theme.id === 'medieval' ? 0.15 : 0.05;

  // Gently blend upper atmospheric zone tint while keeping the chosen world's identity
  if (zone.id === 'clouds') {
    topCol.lerp(new THREE.Color(0xf8fafc), 0.35);
    bodyCol.lerp(new THREE.Color(0xcbd5e1), 0.3);
  } else if (zone.id === 'storm') {
    topCol.lerp(new THREE.Color(0x94a3b8), 0.4);
    bodyCol.lerp(new THREE.Color(0x334155), 0.45);
  } else if (zone.id === 'aurora') {
    topCol.lerp(new THREE.Color(0x67e8f9), 0.45);
    bodyCol.lerp(new THREE.Color(0x312e81), 0.45);
    emissiveHex = 0x0891b2;
  } else if (zone.id === 'moon' || zone.id === 'mercury') {
    topCol.lerp(new THREE.Color(0xe2e8f0), 0.45);
    bodyCol.lerp(new THREE.Color(0x334155), 0.55);
    emissiveHex = 0x475569;
    metalness = 0.45;
  } else if (zone.id === 'venus' || zone.id === 'jupiter') {
    topCol.lerp(new THREE.Color(0xfdba74), 0.48);
    bodyCol.lerp(new THREE.Color(0x7c2d12), 0.55);
    emissiveHex = 0xc2410c;
    metalness = 0.4;
  } else if (zone.id === 'mars') {
    topCol.lerp(new THREE.Color(0xf87171), 0.48);
    bodyCol.lerp(new THREE.Color(0x7f1d1d), 0.55);
    emissiveHex = 0xb91c1c;
    metalness = 0.42;
  } else if (zone.id === 'saturn') {
    topCol.lerp(new THREE.Color(0xfde68a), 0.5);
    bodyCol.lerp(new THREE.Color(0x78350f), 0.5);
    emissiveHex = 0xd97706;
    metalness = 0.52;
  } else if (zone.id === 'uranus' || zone.id === 'neptune') {
    topCol.lerp(new THREE.Color(0x38bdf8), 0.5);
    bodyCol.lerp(new THREE.Color(0x1e3a8a), 0.55);
    emissiveHex = 0x0284c7;
    metalness = 0.55;
  } else if (zone.id === 'pluto') {
    topCol.lerp(new THREE.Color(0xe879f9), 0.52);
    bodyCol.lerp(new THREE.Color(0x3b0764), 0.58);
    emissiveHex = 0x9333ea;
    metalness = 0.58;
  }

  if (kind === 'moving') {
    topCol.lerp(new THREE.Color(0xfbbf24), 0.55);
    emissiveHex = 0xb45309;
  } else if (kind === 'fragile') {
    topCol.lerp(new THREE.Color(0xfda4af), 0.55);
    bodyCol.lerp(new THREE.Color(0x881337), 0.55);
  }

  const baseMat = new THREE.MeshStandardMaterial({
    color: bodyCol,
    roughness: Math.min(1, roughness + 0.1),
    metalness,
  });

  const capMat = new THREE.MeshStandardMaterial({
    color: topCol,
    emissive: emissiveHex,
    emissiveIntensity: emissiveHex ? 0.32 : 0,
    roughness,
    metalness,
    transparent: kind === 'fragile',
    opacity: kind === 'fragile' ? 0.78 : 1,
  });

  // Base platform block (beveled or sculpted per theme)
  const baseMesh = new THREE.Mesh(
    new THREE.BoxGeometry(width, 0.25, 1.04),
    baseMat,
  );
  baseMesh.position.y = -0.14;
  baseMesh.receiveShadow = true;
  baseMesh.castShadow = true;
  group.add(baseMesh);

  const capMesh = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.08, 0.14, 1.12),
    capMat,
  );
  capMesh.position.y = -0.02;
  capMesh.receiveShadow = true;
  group.add(capMesh);

  // World-specific 3D silhouette details on every platform
  if (theme.id === 'spooky') {
    // Iron brackets & eerie mini jack-o'-lantern / candle accents
    const ironMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      metalness: 0.75,
      roughness: 0.35,
    });
    const glowOrbMat = new THREE.MeshStandardMaterial({
      color: 0xf97316,
      emissive: 0xf97316,
      emissiveIntensity: 0.75,
      roughness: 0.3,
    });
    for (const side of [-1, 1]) {
      const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.3, 1.14), ironMat);
      bracket.position.set(side * (width * 0.44), -0.13, 0);
      group.add(bracket);
      if (kind !== 'fragile') {
        const orb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), glowOrbMat);
        orb.position.set(side * (width * 0.44), 0.09, 0.42);
        group.add(orb);
      }
    }
  } else if (theme.id === 'medieval') {
    // Stone castle crenellations (battlement merlons) + crimson shield trim
    const stoneMat = new THREE.MeshStandardMaterial({
      color: topCol,
      roughness: 0.85,
      metalness: 0.1,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      roughness: 0.5,
    });
    const merlonCount = width > 2 ? 3 : 2;
    for (let m = 0; m < merlonCount; m++) {
      const mx = -width * 0.38 + (m / (merlonCount - 1)) * (width * 0.76);
      const merlon = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.14), stoneMat);
      merlon.position.set(mx, 0.08, -0.46);
      group.add(merlon);
    }
    const plaque = new THREE.Mesh(new THREE.BoxGeometry(width * 0.45, 0.09, 0.06), trimMat);
    plaque.position.set(0, -0.14, 0.53);
    group.add(plaque);
  } else if (theme.id === 'candy') {
    // Wafer grid lines + bright candy sprinkles on top!
    const sprinkleColors = [0xf43f5e, 0x38bdf8, 0xfacc15, 0x34d399, 0xa855f7];
    const count = 5;
    for (let s = 0; s < count; s++) {
      const sx = ((s + 0.5) / count - 0.5) * (width * 0.78);
      const sz = (s % 2 === 0 ? 1 : -1) * 0.24;
      const sprinkle = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.035, 0.09, 4, 6),
        new THREE.MeshStandardMaterial({
          color: sprinkleColors[s % sprinkleColors.length],
          roughness: 0.2,
        }),
      );
      sprinkle.position.set(sx, 0.065, sz);
      sprinkle.rotation.set(Math.PI * 0.5, 0, s * 0.9);
      group.add(sprinkle);
    }
  } else if (theme.id === 'frosty') {
    // Hanging translucent crystal icicles underneath
    const icicleMat = new THREE.MeshPhysicalMaterial({
      color: 0x67e8f9,
      emissive: 0x0891b2,
      emissiveIntensity: 0.22,
      roughness: 0.12,
      clearcoat: 1.0,
    });
    const icicleCount = width > 2 ? 4 : 3;
    for (let ic = 0; ic < icicleCount; ic++) {
      const ix = -width * 0.34 + (ic / (icicleCount - 1)) * (width * 0.68);
      const len = 0.22 + (ic % 2) * 0.16;
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.09, len, 6), icicleMat);
      cone.rotation.x = Math.PI;
      cone.position.set(ix, -0.26 - len * 0.45, (ic % 2 === 0 ? 1 : -1) * 0.16);
      group.add(cone);
    }
  } else {
    // Classic Meadow: cute flowers / mossy stone pebbles on ends
    const petalColors = [0xf472b6, 0xfacc15, 0xffffff];
    for (const side of [-1, 1]) {
      const tuft = new THREE.Mesh(
        new THREE.SphereGeometry(0.09, 8, 6),
        new THREE.MeshStandardMaterial({
          color: petalColors[side === -1 ? 0 : 1],
          roughness: 0.5,
        }),
      );
      tuft.scale.y = 0.65;
      tuft.position.set(side * (width * 0.4), 0.07, 0.34);
      group.add(tuft);
    }
  }

  // Moving platform glowing thrusters
  if (kind === 'moving') {
    const thrusterMat = new THREE.MeshStandardMaterial({
      color: theme.id === 'spooky' ? 0xf97316 : 0x38bdf8,
      emissive: theme.id === 'spooky' ? 0xea580c : 0x0ea5e9,
      emissiveIntensity: 0.75,
      roughness: 0.2,
      metalness: 0.8,
    });
    for (const side of [-1, 1]) {
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), thrusterMat);
      cap.position.set(side * (width * 0.5 + 0.05), -0.08, 0);
      group.add(cap);
    }
  }

  // Fragile crack gap accent
  if (kind === 'fragile') {
    const crackMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
    const crack = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.16, 1.14), crackMat);
    crack.position.set(0, -0.02, 0);
    crack.rotation.y = 0.35;
    group.add(crack);
  }

  let springPad: THREE.Mesh | undefined;
  if (kind === 'spring') {
    const coil = new THREE.Mesh(
      new THREE.CylinderGeometry(0.24, 0.24, 0.14, 12),
      new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        metalness: 0.85,
        roughness: 0.2,
      }),
    );
    coil.position.y = 0.11;
    group.add(coil);

    const springColor =
      theme.id === 'spooky'
        ? 0xa855f7
        : theme.id === 'frosty'
          ? 0x06b6d4
          : theme.id === 'candy'
            ? 0xec4899
            : 0xef4444;
    springPad = new THREE.Mesh(
      new THREE.CylinderGeometry(0.36, 0.36, 0.1, 16),
      new THREE.MeshStandardMaterial({
        color: springColor,
        emissive: springColor,
        emissiveIntensity: 0.32,
        roughness: 0.3,
      }),
    );
    springPad.position.y = 0.2;
    group.add(springPad);
  }

  return { group, springPad };
}

export function buildThemedHazardGroup(
  kind: 'mine' | 'meteor' | 'vortex' | 'cucumber',
  theme: WorldTheme,
): THREE.Group {
  const group = new THREE.Group();

  // Every item that hurts the cat features a prominent glowing RED danger ring
  const redRingMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 0.85,
    roughness: 0.2,
    metalness: 0.45,
  });

  if (kind === 'cucumber') {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.54, 0.052, 10, 26),
      redRingMat,
    );
    group.add(ring);

    const cucumberGroup = new THREE.Group();
    cucumberGroup.rotation.z = 0.22;

    const skinMat = new THREE.MeshStandardMaterial({
      color: 0x22c55e,
      emissive: 0x15803d,
      emissiveIntensity: 0.24,
      roughness: 0.42,
      metalness: 0.05,
    });
    const bumpMat = new THREE.MeshStandardMaterial({
      color: 0x14532d,
      emissive: 0x14532d,
      emissiveIntensity: 0.15,
      roughness: 0.5,
    });
    const stemMat = new THREE.MeshStandardMaterial({
      color: 0x84cc16,
      roughness: 0.6,
    });

    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.05, -0.28, 0),
      new THREE.Vector3(0.04, -0.09, 0),
      new THREE.Vector3(0.04, 0.1, 0),
      new THREE.Vector3(-0.04, 0.29, 0),
    ]);
    const body = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 16, 0.135, 12, false),
      skinMat,
    );
    const capTop = new THREE.Mesh(new THREE.SphereGeometry(0.135, 12, 10), skinMat);
    capTop.position.set(-0.04, 0.29, 0);
    const capBottom = new THREE.Mesh(new THREE.SphereGeometry(0.135, 12, 10), skinMat);
    capBottom.position.set(-0.05, -0.28, 0);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.032, 0.09, 6), stemMat);
    stem.position.set(-0.05, 0.44, 0);
    stem.rotation.z = 0.15;
    cucumberGroup.add(body, capTop, capBottom, stem);

    const bumpOffsets: [number, number, number][] = [
      [0.14, 0.16, 0.06],
      [-0.1, 0.04, 0.1],
      [0.13, -0.1, -0.05],
      [-0.08, -0.18, 0.08],
      [0.05, 0.21, -0.11],
      [0.08, -0.02, 0.13],
    ];
    for (const [bx, by, bz] of bumpOffsets) {
      const bump = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), bumpMat);
      bump.position.set(bx, by, bz);
      cucumberGroup.add(bump);
    }

    group.add(cucumberGroup);
  } else if (kind === 'mine') {
    const coreColor =
      theme.id === 'spooky'
        ? 0x4c1d95
        : theme.id === 'medieval'
          ? 0x1e293b
          : theme.id === 'candy'
            ? 0xec4899
            : theme.id === 'frosty'
              ? 0x0284c7
              : 0x334155;
    const spikeColor =
      theme.id === 'spooky'
        ? 0xf97316
        : theme.id === 'medieval'
          ? 0xfacc15
          : theme.id === 'candy'
            ? 0xa3e635
            : theme.id === 'frosty'
              ? 0x67e8f9
              : 0xef4444;

    const core = new THREE.Mesh(
      theme.id === 'frosty'
        ? new THREE.OctahedronGeometry(0.32, 0)
        : new THREE.IcosahedronGeometry(0.3, 0),
      new THREE.MeshStandardMaterial({
        color: coreColor,
        roughness: theme.id === 'frosty' ? 0.18 : 0.35,
        metalness: theme.id === 'medieval' ? 0.85 : 0.6,
      }),
    );
    group.add(core);

    const spikeMat = new THREE.MeshStandardMaterial({
      color: spikeColor,
      emissive: spikeColor,
      emissiveIntensity: 0.55,
      roughness: 0.25,
    });
    const dirs = [
      [1, 0, 0],
      [-1, 0, 0],
      [0, 1, 0],
      [0, -1, 0],
      [0, 0, 1],
      [0, 0, -1],
    ];
    for (const [dx, dy, dz] of dirs) {
      const spike = new THREE.Mesh(
        new THREE.ConeGeometry(0.085, 0.26, theme.id === 'frosty' ? 4 : 6),
        spikeMat,
      );
      spike.position.set(dx * 0.32, dy * 0.32, dz * 0.32);
      spike.quaternion.setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        new THREE.Vector3(dx, dy, dz),
      );
      group.add(spike);
    }
  } else if (kind === 'meteor') {
    // Flaming meteor rock + glowing orange/yellow fire plume trailing along +Y
    const rock = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.36, 0),
      new THREE.MeshStandardMaterial({
        color: 0x7c2d12,
        emissive: 0xea580c,
        emissiveIntensity: 0.6,
        roughness: 0.65,
      }),
    );
    rock.name = 'meteor_rock';

    const outerFlame = new THREE.Mesh(
      new THREE.ConeGeometry(0.36, 1.15, 10),
      new THREE.MeshBasicMaterial({
        color: 0xf97316,
        transparent: true,
        opacity: 0.82,
      }),
    );
    outerFlame.position.y = 0.64;

    const innerFlame = new THREE.Mesh(
      new THREE.ConeGeometry(0.21, 0.78, 10),
      new THREE.MeshBasicMaterial({
        color: 0xfef08a,
        transparent: true,
        opacity: 0.92,
      }),
    );
    innerFlame.position.y = 0.5;

    const flareHalo = new THREE.Mesh(
      new THREE.SphereGeometry(0.4, 10, 8),
      new THREE.MeshBasicMaterial({
        color: 0xfb923c,
        transparent: true,
        opacity: 0.28,
      }),
    );
    group.add(rock, outerFlame, innerFlame, flareHalo);
  } else {
    // Unmistakable Swirling Black Hole / Gravity Vortex
    const eventHorizon = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 16, 12),
      new THREE.MeshBasicMaterial({ color: 0x020617 }),
    );
    const horizonRim = new THREE.Mesh(
      new THREE.TorusGeometry(0.26, 0.036, 10, 28),
      new THREE.MeshStandardMaterial({
        color: 0xf43f5e,
        emissive: 0xe11d48,
        emissiveIntensity: 0.95,
        roughness: 0.2,
      }),
    );
    group.add(eventHorizon, horizonRim);

    const spiralMat = new THREE.MeshStandardMaterial({
      color: 0xc084fc,
      emissive: 0x9333ea,
      emissiveIntensity: 0.85,
      roughness: 0.25,
    });
    const armCount = 3;
    for (let a = 0; a < armCount; a++) {
      const baseAngle = (a / armCount) * Math.PI * 2;
      const pts: THREE.Vector3[] = [];
      for (let step = 0; step <= 8; step++) {
        const u = step / 8;
        const r = THREE.MathUtils.lerp(0.64, 0.23, u);
        const theta = baseAngle + u * Math.PI * 1.15;
        pts.push(
          new THREE.Vector3(Math.cos(theta) * r, Math.sin(theta) * r, (u - 0.5) * 0.06),
        );
      }
      const spiralCurve = new THREE.CatmullRomCurve3(pts);
      const arm = new THREE.Mesh(
        new THREE.TubeGeometry(spiralCurve, 14, 0.034, 6, false),
        spiralMat,
      );
      group.add(arm);
    }

    const outerWarp = new THREE.Mesh(
      new THREE.TorusGeometry(0.58, 0.028, 8, 28),
      new THREE.MeshBasicMaterial({
        color: 0xfb7185,
        transparent: true,
        opacity: 0.72,
      }),
    );
    outerWarp.rotation.x = 0.45;
    group.add(outerWarp);
  }

  return group;
}

export function buildThemedPowerUpGroup(
  type: PowerUpType,
  theme: WorldTheme,
): THREE.Group {
  const group = new THREE.Group();

  // Every item that benefits the cat has a glowing GREEN ring
  const ringColor = 0x22c55e;

  const halo = new THREE.Mesh(
    new THREE.TorusGeometry(0.47, 0.048, 8, 24),
    new THREE.MeshStandardMaterial({
      color: ringColor,
      emissive: 0x16a34a,
      emissiveIntensity: 0.82,
      roughness: 0.2,
      metalness: 0.6,
    }),
  );
  group.add(halo);

  if (type === 'rocket_boots') {
    const bootColor =
      theme.id === 'spooky'
        ? 0x9333ea
        : theme.id === 'frosty'
          ? 0x0284c7
          : theme.id === 'candy'
            ? 0xec4899
            : 0xef4444;
    const bootMat = new THREE.MeshStandardMaterial({
      color: bootColor,
      roughness: 0.25,
      metalness: 0.7,
    });
    const flameMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    for (const s of [-1, 1]) {
      const b = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.11, 0.28, 10),
        bootMat,
      );
      b.position.set(s * 0.13, 0.04, 0);
      const f = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.2, 8), flameMat);
      f.rotation.x = Math.PI;
      f.position.set(s * 0.13, -0.18, 0);
      group.add(b, f);
    }
  } else if (type === 'shield') {
    // Sculpted 3D Heater Shield Icon inside the green beneficial ring
    const shieldGroup = new THREE.Group();

    const outerShape = new THREE.Shape();
    outerShape.moveTo(0, 0.27);
    outerShape.quadraticCurveTo(0.14, 0.27, 0.23, 0.22);
    outerShape.lineTo(0.22, -0.02);
    outerShape.quadraticCurveTo(0.18, -0.18, 0, -0.29);
    outerShape.quadraticCurveTo(-0.18, -0.18, -0.22, -0.02);
    outerShape.lineTo(-0.23, 0.22);
    outerShape.quadraticCurveTo(-0.14, 0.27, 0, 0.27);

    const rimGeo = new THREE.ExtrudeGeometry(outerShape, {
      depth: 0.05,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.018,
      bevelSegments: 2,
    });
    rimGeo.center();

    const rimMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.18,
      metalness: 0.85,
    });
    const rimMesh = new THREE.Mesh(rimGeo, rimMat);

    const innerShape = new THREE.Shape();
    innerShape.moveTo(0, 0.21);
    innerShape.quadraticCurveTo(0.11, 0.21, 0.175, 0.17);
    innerShape.lineTo(0.165, -0.02);
    innerShape.quadraticCurveTo(0.135, -0.14, 0, -0.22);
    innerShape.quadraticCurveTo(-0.135, -0.14, -0.165, -0.02);
    innerShape.lineTo(-0.175, 0.17);
    innerShape.quadraticCurveTo(-0.11, 0.21, 0, 0.21);

    const faceGeo = new THREE.ExtrudeGeometry(innerShape, {
      depth: 0.095,
      bevelEnabled: false,
    });
    faceGeo.center();

    const faceMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.58,
      roughness: 0.16,
      metalness: 0.28,
    });
    const faceMesh = new THREE.Mesh(faceGeo, faceMat);

    const emblemMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      emissive: 0xbae6fd,
      emissiveIntensity: 0.45,
      roughness: 0.2,
    });
    const emblemV = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.22, 0.115), emblemMat);
    emblemV.position.y = 0.02;
    const emblemH = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.055, 0.115), emblemMat);
    emblemH.position.y = 0.05;

    shieldGroup.add(rimMesh, faceMesh, emblemV, emblemH);
    group.add(shieldGroup);
  } else if (type === 'fish') {
    const fishColor =
      theme.id === 'spooky'
        ? 0xf97316
        : theme.id === 'frosty'
          ? 0x38bdf8
          : theme.id === 'candy'
            ? 0xf472b6
            : 0xfb7185;
    const fishMat = new THREE.MeshStandardMaterial({
      color: fishColor,
      emissive: fishColor,
      emissiveIntensity: 0.22,
      roughness: 0.25,
      metalness: 0.1,
    });
    const finMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      roughness: 0.35,
    });
    const fishBody = new THREE.Mesh(
      new THREE.SphereGeometry(0.21, 14, 10),
      fishMat,
    );
    fishBody.scale.set(1.38, 0.86, 0.55);

    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.22, 4), finMat);
    tail.rotation.z = -Math.PI * 0.5;
    tail.position.set(-0.3, 0, 0);

    const dorsal = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.14, 4), finMat);
    dorsal.position.set(-0.02, 0.19, 0);

    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
    for (const sz of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), eyeMat);
      eye.position.set(0.17, 0.04, sz * 0.09);
      group.add(eye);
    }

    group.add(fishBody, tail, dorsal);
  } else {
    const magMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      roughness: 0.3,
      metalness: 0.6,
    });
    const tipMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.2,
      metalness: 0.85,
    });
    const arc = new THREE.Mesh(
      new THREE.TorusGeometry(0.18, 0.06, 8, 16, Math.PI),
      magMat,
    );
    arc.rotation.z = Math.PI;
    group.add(arc);
    for (const s of [-1, 1]) {
      const tip = new THREE.Mesh(
        new THREE.BoxGeometry(0.1, 0.14, 0.1),
        tipMat,
      );
      tip.position.set(s * 0.18, 0.07, 0);
      group.add(tip);
    }
  }

  return group;
}
