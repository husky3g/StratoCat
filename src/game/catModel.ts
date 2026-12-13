import * as THREE from 'three';
import type { AccessoryId, CatSkin } from '../types/game';
import { createCatFurTexture } from './textures';

export interface CatRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  headGroup: THREE.Group;
  tailGroup: THREE.Group;
  frontLeftLeg: THREE.Group;
  frontRightLeg: THREE.Group;
  backLeftLeg: THREE.Group;
  backRightLeg: THREE.Group;
  rocketBootsGroup: THREE.Group;
  flameLeft: THREE.Mesh;
  flameRight: THREE.Mesh;
  shieldBubble: THREE.Mesh;
  accessoryGroup: THREE.Group;
  cosmeticHeadGroup: THREE.Group;
  cosmeticBackGroup: THREE.Group;
  furMaterial: THREE.MeshStandardMaterial;
  secondaryMaterial: THREE.MeshStandardMaterial;
  bellyMaterial: THREE.MeshStandardMaterial;
  earInnerMaterial: THREE.MeshStandardMaterial;
  eyeMaterial: THREE.MeshPhysicalMaterial;
  collarMaterial: THREE.MeshStandardMaterial;
  updateSkin: (skin: CatSkin, maxAnisotropy?: number) => void;
  updateAccessory: (accessoryId: AccessoryId) => void;
  dispose: () => void;
}

export function createCatRig(
  initialSkin: CatSkin,
  maxAnisotropy = 4,
  initialAccessory: AccessoryId = 'none',
): CatRig {
  const root = new THREE.Group();
  // Bottom-center pivot: paws rest at y = 0 inside root
  const bodyPivot = new THREE.Group();
  bodyPivot.position.y = 0.56;
  root.add(bodyPivot);

  const furTexture = createCatFurTexture(initialSkin, maxAnisotropy);
  const furMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: furTexture,
    roughness: initialSkin.roughness,
    metalness: initialSkin.metalness,
  });

  const secondaryMaterial = new THREE.MeshStandardMaterial({
    color: initialSkin.furSecondary,
    roughness: Math.min(1, initialSkin.roughness + 0.05),
    metalness: initialSkin.metalness,
  });

  const bellyMaterial = new THREE.MeshStandardMaterial({
    color: initialSkin.bellyColor,
    roughness: 0.85,
    metalness: 0.02,
  });

  const earInnerMaterial = new THREE.MeshStandardMaterial({
    color: initialSkin.earInnerColor,
    roughness: 0.55,
    metalness: 0.05,
  });

  const eyeMaterial = new THREE.MeshPhysicalMaterial({
    color: initialSkin.eyeColor,
    roughness: 0.08,
    metalness: 0.1,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    emissive: new THREE.Color(initialSkin.eyeColor),
    emissiveIntensity: 0.25,
  });

  const pupilMat = new THREE.MeshStandardMaterial({
    color: 0x09090b,
    roughness: 0.12,
    metalness: 0.0,
  });

  const catchlightMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const noseMat = new THREE.MeshStandardMaterial({
    color: 0xfb7185,
    roughness: 0.35,
    metalness: 0.05,
  });

  const collarMaterial = new THREE.MeshStandardMaterial({
    color: initialSkin.collarColor,
    roughness: 0.35,
    metalness: 0.25,
  });

  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfbbf24,
    roughness: 0.2,
    metalness: 0.9,
  });

  // 1. Primary Silhouette: Sculpted Torso
  const torsoGeo = new THREE.CapsuleGeometry(0.32, 0.36, 10, 20);
  const torsoMesh = new THREE.Mesh(torsoGeo, furMaterial);
  torsoMesh.castShadow = true;
  torsoMesh.receiveShadow = true;
  bodyPivot.add(torsoMesh);

  // Chest / Belly Patch
  const bellyGeo = new THREE.SphereGeometry(0.27, 18, 16);
  bellyGeo.scale(0.88, 1.15, 0.65);
  const bellyMesh = new THREE.Mesh(bellyGeo, bellyMaterial);
  bellyMesh.position.set(0, -0.02, 0.16);
  bellyMesh.castShadow = false;
  bodyPivot.add(bellyMesh);

  // 3D Sphynx Skin Wrinkles (torso/neck folds)
  const bodyWrinklesGroup = new THREE.Group();
  bodyWrinklesGroup.visible = false;
  for (let i = 0; i < 3; i++) {
    const fold = new THREE.Mesh(
      new THREE.TorusGeometry(0.245 - i * 0.01, 0.017, 6, 20),
      secondaryMaterial,
    );
    fold.rotation.x = Math.PI * 0.5;
    fold.scale.set(0.95, 1.0, 0.88);
    fold.position.set(0, 0.17 - i * 0.085, 0.01);
    bodyWrinklesGroup.add(fold);
  }
  bodyPivot.add(bodyWrinklesGroup);

  // 2. Head Group
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.48, 0.05);
  bodyPivot.add(headGroup);

  const headGeo = new THREE.SphereGeometry(0.34, 24, 20);
  headGeo.scale(1.08, 0.95, 0.98);
  const headMesh = new THREE.Mesh(headGeo, furMaterial);
  headMesh.castShadow = true;
  headMesh.receiveShadow = true;
  headGroup.add(headMesh);

  // 3D Sphynx Forehead & Cheek Wrinkle Folds
  const headWrinklesGroup = new THREE.Group();
  headWrinklesGroup.visible = false;
  for (let i = 0; i < 3; i++) {
    const browFold = new THREE.Mesh(
      new THREE.TorusGeometry(0.11 - i * 0.018, 0.014, 6, 14, Math.PI * 0.8),
      secondaryMaterial,
    );
    browFold.position.set(0, 0.14 + i * 0.045, 0.25 - i * 0.035);
    browFold.rotation.set(0.45, 0, Math.PI * 0.1);
    headWrinklesGroup.add(browFold);
  }
  headGroup.add(headWrinklesGroup);

  // Muzzle / Cheeks
  const muzzleGeo = new THREE.SphereGeometry(0.13, 14, 12);
  muzzleGeo.scale(1.25, 0.85, 0.85);
  const muzzleMesh = new THREE.Mesh(muzzleGeo, bellyMaterial);
  muzzleMesh.position.set(0, -0.08, 0.27);
  headGroup.add(muzzleMesh);

  // Nose
  const noseGeo = new THREE.ConeGeometry(0.045, 0.055, 3);
  noseGeo.rotateX(Math.PI * 0.5);
  noseGeo.rotateZ(Math.PI);
  const noseMesh = new THREE.Mesh(noseGeo, noseMat);
  noseMesh.position.set(0, -0.04, 0.37);
  headGroup.add(noseMesh);

  // Ears (Left & Right) — retained on all skins including Alien Cat!
  const earOuterGeo = new THREE.ConeGeometry(0.13, 0.25, 4);
  const earInnerGeo = new THREE.ConeGeometry(0.075, 0.17, 4);
  const buildEar = (side: -1 | 1) => {
    const ear = new THREE.Group();
    ear.position.set(side * 0.21, 0.26, -0.02);
    ear.rotation.set(0.12, side * 0.22, -side * 0.32);

    const outer = new THREE.Mesh(earOuterGeo, secondaryMaterial);
    outer.rotation.y = Math.PI * 0.25;
    outer.castShadow = true;
    ear.add(outer);

    const inner = new THREE.Mesh(earInnerGeo, earInnerMaterial);
    inner.rotation.y = Math.PI * 0.25;
    inner.position.set(0, -0.02, 0.042);
    ear.add(inner);
    return ear;
  };
  const leftEar = buildEar(-1);
  const rightEar = buildEar(1);
  headGroup.add(leftEar, rightEar);

  // Eyes (Left & Right)
  const eyeGeo = new THREE.SphereGeometry(0.072, 16, 14);
  const pupilGeo = new THREE.SphereGeometry(0.042, 12, 12);
  pupilGeo.scale(0.85, 1.2, 0.7);
  const catchGeo = new THREE.SphereGeometry(0.018, 8, 8);
  const pupils: THREE.Mesh[] = [];
  const normalEyesGroup = new THREE.Group();
  headGroup.add(normalEyesGroup);

  const buildEye = (side: -1 | 1) => {
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(side * 0.145, 0.035, 0.275);
    eyeGroup.rotation.y = side * 0.22;

    const iris = new THREE.Mesh(eyeGeo, eyeMaterial);
    iris.scale.set(1, 1.05, 0.65);
    eyeGroup.add(iris);

    const pupil = new THREE.Mesh(pupilGeo, pupilMat);
    pupil.position.set(0, 0, 0.036);
    pupils.push(pupil);
    eyeGroup.add(pupil);

    const catchlight = new THREE.Mesh(catchGeo, catchlightMat);
    catchlight.position.set(0.02, 0.024, 0.055);
    eyeGroup.add(catchlight);
    return eyeGroup;
  };
  normalEyesGroup.add(buildEye(-1), buildEye(1));

  // Whiskers (3 per side)
  const whiskersGroup = new THREE.Group();
  const whiskerMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
  const whiskerGeo = new THREE.CylinderGeometry(0.005, 0.003, 0.26, 5);
  whiskerGeo.rotateZ(Math.PI * 0.5);
  for (const side of [-1, 1] as const) {
    [-0.08, 0, 0.08].forEach((angle, idx) => {
      const w = new THREE.Mesh(whiskerGeo, whiskerMat);
      w.position.set(side * 0.22, -0.08 + idx * 0.02, 0.28);
      w.rotation.z = side * (angle - 0.05);
      w.rotation.y = -side * 0.25;
      whiskersGroup.add(w);
    });
  }
  headGroup.add(whiskersGroup);

  // Alien Cat Sculpted Head (bulbous green alien cranium + huge glossy black almond eyes + cat ears)
  const alienFaceGroup = new THREE.Group();
  alienFaceGroup.visible = false;
  const alienDomeGeo = new THREE.SphereGeometry(0.35, 24, 20);
  alienDomeGeo.scale(1.12, 0.96, 1.04);
  const alienDome = new THREE.Mesh(alienDomeGeo, furMaterial);
  alienDome.position.set(0, 0.07, -0.01);
  alienDome.castShadow = true;
  alienFaceGroup.add(alienDome);

  const alienJawGeo = new THREE.SphereGeometry(0.24, 20, 16);
  alienJawGeo.scale(0.84, 1.05, 0.96);
  const alienJaw = new THREE.Mesh(alienJawGeo, furMaterial);
  alienJaw.position.set(0, -0.11, 0.07);
  alienJaw.castShadow = true;
  alienFaceGroup.add(alienJaw);

  const alienEyeMat = new THREE.MeshPhysicalMaterial({
    color: 0x050507,
    roughness: 0.04,
    metalness: 0.15,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
  });
  for (const side of [-1, 1] as const) {
    const alienEyeWrap = new THREE.Group();
    alienEyeWrap.position.set(side * 0.155, 0.015, 0.285);
    alienEyeWrap.rotation.set(-0.08, side * 0.34, -side * 0.42);

    const almond = new THREE.Mesh(
      new THREE.SphereGeometry(0.115, 16, 14),
      alienEyeMat,
    );
    almond.scale.set(0.78, 1.28, 0.52);
    alienEyeWrap.add(almond);

    const glint = new THREE.Mesh(
      new THREE.SphereGeometry(0.025, 8, 8),
      catchlightMat,
    );
    glint.position.set(-side * 0.022, 0.052, 0.056);
    alienEyeWrap.add(glint);
    alienFaceGroup.add(alienEyeWrap);

    const nostril = new THREE.Mesh(
      new THREE.SphereGeometry(0.014, 6, 6),
      secondaryMaterial,
    );
    nostril.position.set(side * 0.025, -0.09, 0.3);
    alienFaceGroup.add(nostril);
  }
  const alienSmile = new THREE.Mesh(
    new THREE.TorusGeometry(0.05, 0.009, 6, 12, Math.PI * 0.7),
    new THREE.MeshBasicMaterial({ color: 0x052e16 }),
  );
  alienSmile.rotation.z = Math.PI * 1.15;
  alienSmile.position.set(0, -0.15, 0.275);
  alienFaceGroup.add(alienSmile);
  headGroup.add(alienFaceGroup);

  // Evil Jerry Deadpan Stare (half-lidded heavy brows, wide nose bridge, parted mouth with pink tongue peek & twin corner fangs)
  const evilFaceGroup = new THREE.Group();
  const lidMat = new THREE.MeshStandardMaterial({
    color: 0x141416,
    roughness: 0.72,
  });
  for (const side of [-1, 1] as const) {
    const eyelid = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.052, 0.06),
      lidMat,
    );
    eyelid.position.set(side * 0.145, 0.095, 0.305);
    eyelid.rotation.z = -side * 0.08;
    eyelid.rotation.y = side * 0.2;
    evilFaceGroup.add(eyelid);
  }

  // Prominent feline nose bridge
  const bridgeGeo = new THREE.SphereGeometry(0.085, 12, 10);
  bridgeGeo.scale(0.82, 1.25, 0.7);
  const noseBridge = new THREE.Mesh(bridgeGeo, lidMat);
  noseBridge.position.set(0, 0.005, 0.325);
  evilFaceGroup.add(noseBridge);

  // Parted flat mouth + tiny pink tongue/lip center
  const mouthGap = new THREE.Mesh(
    new THREE.BoxGeometry(0.19, 0.028, 0.035),
    new THREE.MeshBasicMaterial({ color: 0x050507 }),
  );
  mouthGap.position.set(0, -0.118, 0.352);
  evilFaceGroup.add(mouthGap);

  const tonguePeek = new THREE.Mesh(
    new THREE.SphereGeometry(0.03, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0xa86478, roughness: 0.45 }),
  );
  tonguePeek.scale.set(1.25, 0.6, 0.7);
  tonguePeek.position.set(0, -0.118, 0.365);
  evilFaceGroup.add(tonguePeek);

  const fangMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  for (const side of [-1, 1] as const) {
    const fang = new THREE.Mesh(
      new THREE.ConeGeometry(0.02, 0.05, 4),
      fangMat,
    );
    fang.position.set(side * 0.084, -0.144, 0.362);
    fang.rotation.x = Math.PI;
    evilFaceGroup.add(fang);
  }
  headGroup.add(evilFaceGroup);

  // Collar Ring
  const collarGeo = new THREE.TorusGeometry(0.25, 0.038, 10, 24);
  collarGeo.rotateX(Math.PI * 0.5);
  const collarMesh = new THREE.Mesh(collarGeo, collarMaterial);
  collarMesh.position.set(0, 0.23, 0.02);
  bodyPivot.add(collarMesh);

  // Accessory Group (swapped dynamically based on skin.accessory)
  const accessoryGroup = new THREE.Group();
  bodyPivot.add(accessoryGroup);

  const rebuildAccessory = (skin: CatSkin) => {
    while (accessoryGroup.children.length > 0) {
      const child = accessoryGroup.children[0];
      accessoryGroup.remove(child);
    }

    if (skin.accessory === 'bell_collar') {
      const bell = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 10), goldMat);
      bell.position.set(0, 0.2, 0.27);
      accessoryGroup.add(bell);
    } else if (skin.accessory === 'bow_tie') {
      const wingGeo = new THREE.ConeGeometry(0.07, 0.11, 4);
      const left = new THREE.Mesh(wingGeo, collarMaterial);
      left.rotation.z = -Math.PI * 0.5;
      left.position.set(-0.075, 0.21, 0.27);
      const right = new THREE.Mesh(wingGeo, collarMaterial);
      right.rotation.z = Math.PI * 0.5;
      right.position.set(0.075, 0.21, 0.27);
      const knot = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 10), collarMaterial);
      knot.position.set(0, 0.21, 0.28);
      accessoryGroup.add(left, right, knot);
    } else if (skin.accessory === 'scarf') {
      const tailGeo = new THREE.BoxGeometry(0.11, 0.28, 0.05);
      const scarfTail = new THREE.Mesh(tailGeo, collarMaterial);
      scarfTail.position.set(0.18, 0.12, 0.2);
      scarfTail.rotation.set(-0.2, 0, 0.3);
      accessoryGroup.add(scarfTail);
    }
  };
  rebuildAccessory(initialSkin);

  // Independent Funny Cosmetic Accessories (wings, hats, helmets, eyewear, crowns)
  const cosmeticHeadGroup = new THREE.Group();
  headGroup.add(cosmeticHeadGroup);
  const cosmeticBackGroup = new THREE.Group();
  bodyPivot.add(cosmeticBackGroup);

  const rebuildCosmetic = (accessoryId: AccessoryId) => {
    while (cosmeticHeadGroup.children.length > 0) {
      cosmeticHeadGroup.remove(cosmeticHeadGroup.children[0]);
    }
    while (cosmeticBackGroup.children.length > 0) {
      cosmeticBackGroup.remove(cosmeticBackGroup.children[0]);
    }
    cosmeticBackGroup.userData.isWings = false;

    if (accessoryId === 'angel_wings') {
      cosmeticBackGroup.userData.isWings = true;
      const featherMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.45,
        metalness: 0.05,
        emissive: 0xfef3c7,
        emissiveIntensity: 0.15,
      });
      const buildWing = (side: -1 | 1) => {
        const pivot = new THREE.Group();
        pivot.position.set(side * 0.22, 0.14, -0.26);
        for (let i = 0; i < 3; i++) {
          const feather = new THREE.Mesh(
            new THREE.BoxGeometry(0.42 - i * 0.07, 0.14, 0.045),
            featherMat,
          );
          feather.position.set(side * (0.24 - i * 0.04), 0.12 - i * 0.11, -0.02);
          feather.rotation.z = side * (0.35 - i * 0.18);
          feather.castShadow = true;
          pivot.add(feather);
        }
        return pivot;
      };
      const leftWingPivot = buildWing(-1);
      const rightWingPivot = buildWing(1);
      cosmeticBackGroup.add(leftWingPivot, rightWingPivot);
    } else if (accessoryId === 'bat_wings') {
      cosmeticBackGroup.userData.isWings = true;
      const wingMembraneMat = new THREE.MeshStandardMaterial({
        color: 0x4c1d95,
        roughness: 0.5,
        metalness: 0.2,
      });
      const boneMat = new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        roughness: 0.6,
      });
      const buildBatWing = (side: -1 | 1) => {
        const pivot = new THREE.Group();
        pivot.position.set(side * 0.2, 0.14, -0.25);
        const spar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.018, 0.56, 8), boneMat);
        spar.rotation.z = side * -1.1;
        spar.position.set(side * 0.25, 0.14, 0);
        pivot.add(spar);

        const shape = new THREE.Shape();
        shape.moveTo(0, 0);
        shape.lineTo(side * 0.52, 0.26);
        shape.lineTo(side * 0.42, -0.1);
        shape.lineTo(side * 0.25, -0.04);
        shape.lineTo(side * 0.14, -0.16);
        shape.lineTo(0, -0.08);
        const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.025, bevelEnabled: false });
        const membrane = new THREE.Mesh(geo, wingMembraneMat);
        membrane.position.set(0, 0.02, -0.01);
        pivot.add(membrane);
        return pivot;
      };
      const leftWingPivot = buildBatWing(-1);
      const rightWingPivot = buildBatWing(1);
      cosmeticBackGroup.add(leftWingPivot, rightWingPivot);
    } else if (accessoryId === 'banana_suit') {
      // Full-body peeled yellow banana costume around torso
      const peelYellow = new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        roughness: 0.42,
        metalness: 0.06,
      });
      const peelInner = new THREE.MeshStandardMaterial({
        color: 0xfef9c3,
        roughness: 0.65,
      });
      const stemBrown = new THREE.MeshStandardMaterial({
        color: 0x713f12,
        roughness: 0.85,
      });

      const bodyShell = new THREE.Mesh(
        new THREE.CylinderGeometry(0.35, 0.37, 0.66, 18, 1, true),
        peelYellow,
      );
      bodyShell.position.set(0, -0.02, 0);
      cosmeticBackGroup.add(bodyShell);

      // Curved tapered banana tip sticking up behind head & down underneath
      const topTip = new THREE.Mesh(
        new THREE.ConeGeometry(0.16, 0.34, 12),
        peelYellow,
      );
      topTip.position.set(0, 0.96, -0.24);
      topTip.rotation.x = -0.35;
      const topStem = new THREE.Mesh(
        new THREE.CylinderGeometry(0.04, 0.06, 0.11, 8),
        stemBrown,
      );
      topStem.position.set(0, 1.13, -0.3);
      topStem.rotation.x = -0.35;

      const bottomTip = new THREE.Mesh(
        new THREE.ConeGeometry(0.32, 0.34, 14),
        peelYellow,
      );
      bottomTip.rotation.x = Math.PI;
      bottomTip.position.set(0, -0.46, 0);

      // Four folded peeled banana flaps around the collar/neck
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.PI * 0.25;
        const flapGroup = new THREE.Group();
        flapGroup.position.set(Math.cos(a) * 0.28, 0.28, Math.sin(a) * 0.28);
        flapGroup.rotation.y = -a + Math.PI * 0.5;
        flapGroup.rotation.x = 0.72;

        const outerFlap = new THREE.Mesh(
          new THREE.ConeGeometry(0.12, 0.3, 6),
          peelYellow,
        );
        outerFlap.scale.set(1.1, 1, 0.35);
        outerFlap.position.y = 0.12;
        const innerFlap = new THREE.Mesh(
          new THREE.ConeGeometry(0.09, 0.26, 6),
          peelInner,
        );
        innerFlap.scale.set(1.0, 1, 0.25);
        innerFlap.position.set(0, 0.11, -0.018);
        flapGroup.add(outerFlap, innerFlap);
        cosmeticBackGroup.add(flapGroup);
      }
      cosmeticBackGroup.add(topTip, topStem, bottomTip);
    } else if (accessoryId === 'propeller_cap') {
      const capColors = [0xef4444, 0x3b82f6, 0xfacc15, 0x22c55e];
      capColors.forEach((col, i) => {
        const slice = new THREE.Mesh(
          new THREE.SphereGeometry(0.26, 12, 8, (i * Math.PI) / 2, Math.PI / 2, 0, Math.PI * 0.5),
          new THREE.MeshStandardMaterial({ color: col, roughness: 0.55 }),
        );
        slice.position.set(0, 0.23, 0);
        cosmeticHeadGroup.add(slice);
      });
      const brim = new THREE.Mesh(
        new THREE.CylinderGeometry(0.22, 0.25, 0.04, 14, 1, false, -0.9, 1.8),
        new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.5 }),
      );
      brim.position.set(0, 0.22, 0.15);
      cosmeticHeadGroup.add(brim);

      const stem = new THREE.Mesh(
        new THREE.CylinderGeometry(0.022, 0.022, 0.11, 8),
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.7, roughness: 0.2 }),
      );
      stem.position.set(0, 0.52, 0);
      cosmeticHeadGroup.add(stem);

      const bladeGroup = new THREE.Group();
      bladeGroup.name = 'propeller_blade';
      bladeGroup.position.set(0, 0.57, 0);
      const blade = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.022, 0.075),
        new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.3 }),
      );
      const hub = new THREE.Mesh(
        new THREE.SphereGeometry(0.042, 10, 8),
        new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.3 }),
      );
      bladeGroup.add(blade, hub);
      cosmeticHeadGroup.add(bladeGroup);
    } else if (accessoryId === 'pilot_goggles') {
      const strap = new THREE.Mesh(
        new THREE.TorusGeometry(0.305, 0.022, 10, 28),
        new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.7 }),
      );
      strap.scale.set(1.02, 0.92, 1.0);
      strap.rotation.x = Math.PI * 0.48;
      strap.position.set(0, 0.19, -0.01);
      cosmeticHeadGroup.add(strap);

      const cushionMat = new THREE.MeshStandardMaterial({
        color: 0x451a03,
        roughness: 0.78,
      });
      const rimMat = new THREE.MeshStandardMaterial({
        color: 0xd97706,
        metalness: 0.78,
        roughness: 0.24,
      });
      const lensMat = new THREE.MeshPhysicalMaterial({
        color: 0x38bdf8,
        emissive: 0x0284c7,
        emissiveIntensity: 0.25,
        roughness: 0.08,
        metalness: 0.18,
        clearcoat: 1.0,
      });

      const bridge = new THREE.Mesh(
        new THREE.BoxGeometry(0.11, 0.032, 0.04),
        cushionMat,
      );
      bridge.position.set(0, 0.205, 0.335);
      cosmeticHeadGroup.add(bridge);

      for (const side of [-1, 1] as const) {
        const goggleCup = new THREE.Group();
        goggleCup.position.set(side * 0.125, 0.205, 0.315);
        goggleCup.rotation.set(-0.32, side * 0.22, 0);

        const cushion = new THREE.Mesh(
          new THREE.CylinderGeometry(0.088, 0.092, 0.052, 18),
          cushionMat,
        );
        cushion.rotation.x = Math.PI * 0.5;
        cushion.position.z = -0.016;

        const rim = new THREE.Mesh(
          new THREE.TorusGeometry(0.088, 0.02, 10, 20),
          rimMat,
        );
        rim.position.z = 0.014;

        const lens = new THREE.Mesh(
          new THREE.SphereGeometry(0.078, 16, 12),
          lensMat,
        );
        lens.scale.set(1, 1, 0.38);
        lens.position.z = 0.016;

        goggleCup.add(cushion, rim, lens);
        cosmeticHeadGroup.add(goggleCup);
      }
    } else if (accessoryId === 'cyber_visor') {
      const visor = new THREE.Mesh(
        new THREE.CylinderGeometry(0.37, 0.37, 0.15, 20, 1, true, -0.95, 1.9),
        new THREE.MeshPhysicalMaterial({
          color: 0x06b6d4,
          emissive: 0x0891b2,
          emissiveIntensity: 0.7,
          roughness: 0.1,
          metalness: 0.4,
          transparent: true,
          opacity: 0.78,
          side: THREE.DoubleSide,
        }),
      );
      visor.position.set(0, 0.04, 0.0);
      cosmeticHeadGroup.add(visor);
    } else if (accessoryId === 'top_hat') {
      const hatMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.15 });
      const bandMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.4 });
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.04, 22), hatMat);
      brim.position.set(0, 0.31, 0);
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.21, 0.36, 20), hatMat);
      crown.position.set(0, 0.5, 0);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.222, 0.218, 0.07, 20), bandMat);
      band.position.set(0, 0.36, 0);
      const monocleRim = new THREE.Mesh(
        new THREE.TorusGeometry(0.088, 0.014, 8, 18),
        goldMat,
      );
      monocleRim.position.set(0.145, 0.035, 0.34);
      monocleRim.rotation.y = 0.22;
      cosmeticHeadGroup.add(brim, crown, band, monocleRim);
    } else if (accessoryId === 'knight_helmet') {
      const steelMat = new THREE.MeshStandardMaterial({
        color: 0xdbeafe,
        metalness: 0.88,
        roughness: 0.2,
      });
      const darkSteel = new THREE.MeshStandardMaterial({
        color: 0x334155,
        metalness: 0.82,
        roughness: 0.34,
        side: THREE.DoubleSide,
      });
      const plumeMat = new THREE.MeshStandardMaterial({
        color: 0xef4444,
        roughness: 0.65,
      });

      // Rounded steel skull dome covering crown and ears
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(0.415, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.56),
        steelMat,
      );
      dome.scale.set(1.06, 1.04, 1.04);
      dome.position.set(0, 0.08, -0.01);
      cosmeticHeadGroup.add(dome);

      // Back & side neck/cheek skirt (open in front for the visor face)
      const skirt = new THREE.Mesh(
        new THREE.CylinderGeometry(
          0.42,
          0.455,
          0.32,
          22,
          1,
          true,
          Math.PI * 0.34,
          Math.PI * 1.32,
        ),
        new THREE.MeshStandardMaterial({
          color: 0xcbd5e1,
          metalness: 0.86,
          roughness: 0.24,
          side: THREE.DoubleSide,
        }),
      );
      skirt.position.set(0, -0.06, -0.01);
      cosmeticHeadGroup.add(skirt);

      // Dark inner visor frame behind the eye slit
      const eyeSlitBacking = new THREE.Mesh(
        new THREE.CylinderGeometry(0.395, 0.395, 0.045, 18, 1, true, -0.82, 1.64),
        darkSteel,
      );
      eyeSlitBacking.position.set(0, 0.1, 0.01);
      cosmeticHeadGroup.add(eyeSlitBacking);

      // Angled pointed visor brow & lower chin bevor leaving a crisp eye slit
      for (const side of [-1, 1] as const) {
        const browPlate = new THREE.Mesh(
          new THREE.BoxGeometry(0.26, 0.13, 0.2),
          steelMat,
        );
        browPlate.position.set(side * 0.115, 0.165, 0.32);
        browPlate.rotation.set(-0.18, side * 0.38, 0);

        const bevorPlate = new THREE.Mesh(
          new THREE.BoxGeometry(0.26, 0.145, 0.23),
          steelMat,
        );
        bevorPlate.position.set(side * 0.115, -0.105, 0.31);
        bevorPlate.rotation.set(0.14, side * 0.38, 0);

        // Temple hinge rivets
        const rivet = new THREE.Mesh(
          new THREE.CylinderGeometry(0.05, 0.05, 0.045, 12),
          goldMat,
        );
        rivet.rotation.z = Math.PI * 0.5;
        rivet.position.set(side * 0.42, 0.06, 0.05);

        // Breathing vents on the lower bevor
        for (let v = 0; v < 3; v++) {
          const vent = new THREE.Mesh(
            new THREE.BoxGeometry(0.018, 0.068, 0.03),
            darkSteel,
          );
          vent.position.set(
            side * (0.075 + v * 0.048),
            -0.105,
            0.425 - v * 0.024,
          );
          vent.rotation.y = side * 0.38;
          cosmeticHeadGroup.add(vent);
        }

        cosmeticHeadGroup.add(browPlate, bevorPlate, rivet);
      }

      // Central brass visor keel ridge
      const centerRidge = new THREE.Mesh(
        new THREE.BoxGeometry(0.036, 0.15, 0.08),
        goldMat,
      );
      centerRidge.position.set(0, 0.165, 0.405);
      centerRidge.rotation.x = -0.18;
      cosmeticHeadGroup.add(centerRidge);

      // Golden crest spine along the top of the helm
      const spineCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0.24, 0.36),
        new THREE.Vector3(0, 0.52, 0.08),
        new THREE.Vector3(0, 0.5, -0.22),
        new THREE.Vector3(0, 0.24, -0.44),
      ]);
      const spine = new THREE.Mesh(
        new THREE.TubeGeometry(spineCurve, 16, 0.03, 8, false),
        goldMat,
      );
      cosmeticHeadGroup.add(spine);

      // Sweeping crimson knight plume arching over the crest
      const plumePoints: [number, number, number, number][] = [
        [0, 0.55, 0.06, 0.07],
        [0, 0.64, -0.04, 0.095],
        [0, 0.67, -0.17, 0.105],
        [0, 0.62, -0.31, 0.098],
        [0, 0.5, -0.42, 0.088],
        [0, 0.35, -0.49, 0.076],
        [0, 0.2, -0.53, 0.06],
      ];
      for (const [px, py, pz, r] of plumePoints) {
        const tuft = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), plumeMat);
        tuft.scale.set(0.75, 1.0, 1.25);
        tuft.position.set(px, py, pz);
        cosmeticHeadGroup.add(tuft);
      }
    } else if (accessoryId === 'witch_hat') {
      const hatMat = new THREE.MeshStandardMaterial({ color: 0x4c1d95, roughness: 0.65 });
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.44, 0.035, 24), hatMat);
      brim.position.set(0, 0.29, 0);
      brim.rotation.x = -0.08;
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.52, 18), hatMat);
      cone.position.set(0, 0.54, -0.03);
      cone.rotation.x = -0.18;
      cone.rotation.z = 0.12;
      const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.08, 0.04), goldMat);
      buckle.position.set(0, 0.35, 0.22);
      cosmeticHeadGroup.add(brim, cone, buckle);
    } else if (accessoryId === 'chef_hat') {
      const clothMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.85 });
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.14, 18), clothMat);
      band.position.set(0, 0.34, 0);
      cosmeticHeadGroup.add(band);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const puff = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10), clothMat);
        puff.position.set(Math.cos(a) * 0.1, 0.48, Math.sin(a) * 0.1);
        cosmeticHeadGroup.add(puff);
      }
      const topPuff = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 10), clothMat);
      topPuff.position.set(0, 0.52, 0);
      cosmeticHeadGroup.add(topPuff);
    } else if (accessoryId === 'astro_dome') {
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(0.46, 22, 18),
        new THREE.MeshPhysicalMaterial({
          color: 0xe0f2fe,
          roughness: 0.06,
          metalness: 0.1,
          transparent: true,
          opacity: 0.34,
          clearcoat: 1.0,
          depthWrite: false,
        }),
      );
      dome.position.set(0, 0.02, 0.01);
      dome.renderOrder = 3;
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.32, 0.045, 10, 24),
        new THREE.MeshStandardMaterial({ color: 0xf97316, metalness: 0.5, roughness: 0.3 }),
      );
      ring.rotation.x = Math.PI * 0.5;
      ring.position.set(0, -0.23, 0);
      cosmeticHeadGroup.add(dome, ring);
    } else if (accessoryId === 'party_cone') {
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(0.18, 0.42, 16),
        new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.5 }),
      );
      cone.position.set(0.05, 0.47, 0);
      cone.rotation.z = -0.15;
      const pom = new THREE.Mesh(
        new THREE.SphereGeometry(0.065, 10, 10),
        new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.8 }),
      );
      pom.position.set(0.08, 0.68, 0);
      // Cool party shades
      const shadeMat = new THREE.MeshPhysicalMaterial({
        color: 0x0f172a,
        roughness: 0.1,
        metalness: 0.3,
        clearcoat: 1.0,
      });
      const frameMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.3 });
      for (const side of [-1, 1]) {
        const lens = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.085, 0.03), shadeMat);
        lens.position.set(side * 0.135, 0.035, 0.34);
        lens.rotation.y = side * 0.18;
        cosmeticHeadGroup.add(lens);
      }
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.02, 0.025), frameMat);
      bridge.position.set(0, 0.06, 0.34);
      cosmeticHeadGroup.add(cone, pom, bridge);
    } else if (accessoryId === 'solar_crown') {
      const crownRing = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.025, 8, 20), goldMat);
      crownRing.rotation.x = Math.PI * 0.5;
      crownRing.position.set(0, 0.34, -0.01);
      cosmeticHeadGroup.add(crownRing);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.12, 4), goldMat);
        spike.position.set(Math.cos(a) * 0.2, 0.4, -0.01 + Math.sin(a) * 0.2);
        cosmeticHeadGroup.add(spike);
      }
    } else if (accessoryId === 'royal_crown') {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.19, 0.13, 18), goldMat);
      base.position.set(0, 0.36, 0);
      cosmeticHeadGroup.add(base);
      const gemMat = new THREE.MeshPhysicalMaterial({
        color: 0xf43f5e,
        emissive: 0xbe123c,
        emissiveIntensity: 0.4,
        roughness: 0.1,
        clearcoat: 1.0,
      });
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const point = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.13, 4), goldMat);
        point.position.set(Math.cos(a) * 0.18, 0.46, Math.sin(a) * 0.18);
        cosmeticHeadGroup.add(point);
        if (i % 2 === 0) {
          const gem = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), gemMat);
          gem.position.set(Math.cos(a) * 0.21, 0.36, Math.sin(a) * 0.21);
          cosmeticHeadGroup.add(gem);
        }
      }
    } else if (accessoryId === 'cosmic_halo') {
      const haloGroup = new THREE.Group();
      haloGroup.name = 'cosmic_halo';
      haloGroup.position.set(0, 0.46, -0.02);
      const haloMat = new THREE.MeshStandardMaterial({
        color: 0xfde047,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.9,
        roughness: 0.2,
        metalness: 0.7,
      });
      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.026, 10, 28), haloMat);
      halo.rotation.x = Math.PI * 0.45;
      haloGroup.add(halo);
      cosmeticHeadGroup.add(haloGroup);
    } else if (accessoryId === 'poop_hat') {
      const poopMat = new THREE.MeshStandardMaterial({
        color: 0x78350f,
        roughness: 0.35,
        metalness: 0.08,
      });
      const baseCoil = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.085, 10, 22), poopMat);
      baseCoil.rotation.x = Math.PI * 0.5;
      baseCoil.position.set(0, 0.33, 0);

      const midCoil = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.075, 10, 20), poopMat);
      midCoil.rotation.x = Math.PI * 0.5;
      midCoil.position.set(0, 0.43, 0);

      const topCoil = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.058, 10, 18), poopMat);
      topCoil.rotation.x = Math.PI * 0.5;
      topCoil.position.set(0, 0.52, 0);

      const swirlTip = new THREE.Mesh(new THREE.ConeGeometry(0.068, 0.14, 12), poopMat);
      swirlTip.position.set(0.02, 0.6, -0.01);
      swirlTip.rotation.z = -0.22;

      const whiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
      const darkMat = new THREE.MeshBasicMaterial({ color: 0x09090b });
      for (const side of [-1, 1] as const) {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), whiteMat);
        eye.position.set(side * 0.062, 0.42, 0.19);
        const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 8), darkMat);
        pupil.position.set(side * 0.062, 0.42, 0.222);
        cosmeticHeadGroup.add(eye, pupil);
      }
      cosmeticHeadGroup.add(baseCoil, midCoil, topCoil, swirlTip);
    } else if (accessoryId === 'ice_cream_hat') {
      const scoopMat = new THREE.MeshStandardMaterial({
        color: 0xf472b6,
        roughness: 0.55,
      });
      const coneMat = new THREE.MeshStandardMaterial({
        color: 0xd97706,
        roughness: 0.72,
      });
      const scoop = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 14), scoopMat);
      scoop.position.set(0.03, 0.34, 0.02);

      // Melting ice cream drip puffs around the base
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const drip = new THREE.Mesh(new THREE.SphereGeometry(0.068, 8, 8), scoopMat);
        drip.position.set(0.03 + Math.cos(a) * 0.18, 0.28, 0.02 + Math.sin(a) * 0.18);
        cosmeticHeadGroup.add(drip);
      }

      // Upside-down waffle cone perched jauntily on top of the scoop
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.175, 0.42, 16), coneMat);
      cone.position.set(0.06, 0.57, 0);
      cone.rotation.z = -0.2;

      const cherry = new THREE.Mesh(
        new THREE.SphereGeometry(0.05, 10, 8),
        new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.2 }),
      );
      cherry.position.set(-0.08, 0.48, 0.18);
      cosmeticHeadGroup.add(scoop, cone, cherry);
    } else if (accessoryId === 'plunger_hat') {
      const cupMat = new THREE.MeshStandardMaterial({
        color: 0xdc2626,
        roughness: 0.4,
      });
      const woodMat = new THREE.MeshStandardMaterial({
        color: 0xd97706,
        roughness: 0.65,
      });
      const suctionRim = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.2, 0.16, 18),
        cupMat,
      );
      suctionRim.position.set(0, 0.36, 0);
      const handle = new THREE.Mesh(
        new THREE.CylinderGeometry(0.032, 0.038, 0.44, 10),
        woodMat,
      );
      handle.position.set(0, 0.62, 0);
      cosmeticHeadGroup.add(suctionRim, handle);
    } else if (accessoryId === 'traffic_cone') {
      const orangeMat = new THREE.MeshStandardMaterial({
        color: 0xf97316,
        roughness: 0.4,
      });
      const stripeMat = new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        emissive: 0xe2e8f0,
        emissiveIntensity: 0.2,
        roughness: 0.35,
      });
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.045, 0.42), orangeMat);
      base.position.set(0.02, 0.3, 0);
      base.rotation.z = -0.1;
      const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.18, 0.46, 16), orangeMat);
      cone.position.set(0.04, 0.53, 0);
      cone.rotation.z = -0.1;
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.132, 0.13, 16), stripeMat);
      band.position.set(0.04, 0.53, 0);
      band.rotation.z = -0.1;
      cosmeticHeadGroup.add(base, cone, band);
    } else if (accessoryId === 'duck_hat') {
      const duckMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.32 });
      const billMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.4 });
      const eyeMat = new THREE.MeshBasicMaterial({ color: 0x09090b });
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.18, 14, 12), duckMat);
      body.scale.set(1.0, 0.85, 1.25);
      body.position.set(0, 0.38, -0.02);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 12), duckMat);
      head.position.set(0, 0.54, 0.1);
      const bill = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.12, 8), billMat);
      bill.rotation.x = Math.PI * 0.5;
      bill.scale.set(1.2, 1, 0.55);
      bill.position.set(0, 0.52, 0.24);
      for (const s of [-1, 1] as const) {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 8), eyeMat);
        eye.position.set(s * 0.075, 0.57, 0.2);
        cosmeticHeadGroup.add(eye);
      }
      cosmeticHeadGroup.add(body, head, bill);
    } else if (accessoryId === 'tinfoil_hat') {
      const foilMat = new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        metalness: 0.92,
        roughness: 0.22,
        flatShading: true,
      });
      const cone = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.4, 9), foilMat);
      cone.position.set(0, 0.45, 0);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.036, 6, 12), foilMat);
      rim.rotation.x = Math.PI * 0.5;
      rim.position.set(0, 0.28, 0);
      const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.18, 6), foilMat);
      antenna.position.set(0.03, 0.71, 0);
      antenna.rotation.z = -0.2;
      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), foilMat);
      tip.position.set(0.05, 0.8, 0);
      cosmeticHeadGroup.add(cone, rim, antenna, tip);
    }
  };
  rebuildCosmetic(initialAccessory);

  // 3. Legs & Paws (4 articulated limb groups)
  const legGeo = new THREE.CapsuleGeometry(0.085, 0.16, 6, 12);
  const pawGeo = new THREE.SphereGeometry(0.105, 12, 10);
  pawGeo.scale(1.0, 0.75, 1.15);

  const buildLeg = (x: number, y: number, z: number, useSecondary: boolean) => {
    const legGroup = new THREE.Group();
    legGroup.position.set(x, y, z);
    const limb = new THREE.Mesh(legGeo, useSecondary ? secondaryMaterial : furMaterial);
    limb.position.y = -0.14;
    limb.castShadow = true;
    legGroup.add(limb);

    const paw = new THREE.Mesh(pawGeo, bellyMaterial);
    paw.position.set(0, -0.26, 0.04);
    paw.castShadow = true;
    legGroup.add(paw);
    return legGroup;
  };

  const frontLeftLeg = buildLeg(-0.22, 0.06, 0.18, false);
  const frontRightLeg = buildLeg(0.22, 0.06, 0.18, false);
  const backLeftLeg = buildLeg(-0.22, -0.24, -0.05, true);
  const backRightLeg = buildLeg(0.22, -0.24, -0.05, true);
  bodyPivot.add(frontLeftLeg, frontRightLeg, backLeftLeg, backRightLeg);

  const applyBodyAndFaceStyle = (skin: CatSkin) => {
    const isEvil = skin.faceStyle === 'evil';
    const isAlien = skin.faceStyle === 'alien';
    const isSlender = skin.bodyShape === 'slender';
    const isSphynx = skin.pattern === 'sphynx';

    evilFaceGroup.visible = isEvil;
    alienFaceGroup.visible = isAlien;
    headMesh.visible = !isAlien;
    muzzleMesh.visible = !isAlien;
    noseMesh.visible = !isAlien;
    normalEyesGroup.visible = !isAlien;
    whiskersGroup.visible = !isAlien && !isSphynx;
    bodyWrinklesGroup.visible = isSphynx;
    headWrinklesGroup.visible = isSphynx;

    noseMat.color.setHex(isEvil ? 0x18181b : 0xfb7185);
    eyeMaterial.emissiveIntensity = isEvil ? 0.22 : 0.25;

    if (isSlender) {
      torsoMesh.scale.set(0.75, 1.07, 0.77);
      bellyMesh.scale.set(0.76, 1.04, 0.76);
      bellyMesh.position.set(0, -0.02, 0.12);
      collarMesh.scale.set(0.84, 1, 0.84);
      headMesh.scale.set(0.9, 1.03, 0.94);
      frontLeftLeg.position.set(-0.17, 0.06, 0.14);
      frontRightLeg.position.set(0.17, 0.06, 0.14);
      backLeftLeg.position.set(-0.17, -0.24, -0.04);
      backRightLeg.position.set(0.17, -0.24, -0.04);
      frontLeftLeg.scale.set(0.76, 1.04, 0.76);
      frontRightLeg.scale.set(0.76, 1.04, 0.76);
      backLeftLeg.scale.set(0.76, 1.04, 0.76);
      backRightLeg.scale.set(0.76, 1.04, 0.76);
    } else {
      torsoMesh.scale.set(1, 1, 1);
      bellyMesh.scale.set(1, 1, 1);
      bellyMesh.position.set(0, -0.02, 0.16);
      collarMesh.scale.set(1, 1, 1);
      headMesh.scale.set(1, 1, 1);
      frontLeftLeg.position.set(-0.22, 0.06, 0.18);
      frontRightLeg.position.set(0.22, 0.06, 0.18);
      backLeftLeg.position.set(-0.22, -0.24, -0.05);
      backRightLeg.position.set(0.22, -0.24, -0.05);
      frontLeftLeg.scale.set(1, 1, 1);
      frontRightLeg.scale.set(1, 1, 1);
      backLeftLeg.scale.set(1, 1, 1);
      backRightLeg.scale.set(1, 1, 1);
    }

    if (isEvil) {
      // Airplane ears flattened outward like the meme photo
      leftEar.position.set(-0.25, 0.2, -0.02);
      leftEar.rotation.set(0.16, -0.25, 0.88);
      leftEar.scale.set(1, 1, 1);
      rightEar.position.set(0.25, 0.2, -0.02);
      rightEar.rotation.set(0.16, 0.25, -0.88);
      rightEar.scale.set(1, 1, 1);
      for (const p of pupils) {
        p.scale.set(0.5, 1.38, 0.72);
      }
    } else if (isAlien) {
      // Prominent cat ears perched above the sculpted alien head
      leftEar.position.set(-0.23, 0.34, -0.02);
      leftEar.rotation.set(0.1, -0.22, 0.36);
      leftEar.scale.set(1.06, 1.18, 1.06);
      rightEar.position.set(0.23, 0.34, -0.02);
      rightEar.rotation.set(0.1, 0.22, -0.36);
      rightEar.scale.set(1.06, 1.18, 1.06);
    } else if (isSphynx) {
      leftEar.position.set(-0.2, 0.29, -0.02);
      leftEar.rotation.set(0.12, -0.22, 0.36);
      leftEar.scale.set(1.12, 1.24, 1.12);
      rightEar.position.set(0.2, 0.29, -0.02);
      rightEar.rotation.set(0.12, 0.22, -0.36);
      rightEar.scale.set(1.12, 1.24, 1.12);
      for (const p of pupils) {
        p.scale.set(1, 1, 1);
      }
    } else {
      leftEar.position.set(-0.21, 0.26, -0.02);
      leftEar.rotation.set(0.12, -0.22, 0.32);
      leftEar.scale.set(1, 1, 1);
      rightEar.position.set(0.21, 0.26, -0.02);
      rightEar.rotation.set(0.12, 0.22, -0.32);
      rightEar.scale.set(1, 1, 1);
      for (const p of pupils) {
        p.scale.set(1, 1, 1);
      }
    }
  };
  applyBodyAndFaceStyle(initialSkin);

  // 4. Articulated Curved Tail
  const tailGroup = new THREE.Group();
  tailGroup.position.set(0, -0.24, -0.26);
  bodyPivot.add(tailGroup);

  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, 0.12, -0.22),
    new THREE.Vector3(0, 0.36, -0.34),
    new THREE.Vector3(0, 0.56, -0.26),
  ]);
  const tailGeo = new THREE.TubeGeometry(tailCurve, 16, 0.06, 10, false);
  const tailMesh = new THREE.Mesh(tailGeo, secondaryMaterial);
  tailMesh.castShadow = true;
  tailGroup.add(tailMesh);

  const tailTip = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 10), bellyMaterial);
  tailTip.position.set(0, 0.56, -0.26);
  tailGroup.add(tailTip);

  // 5. Attachable Rocket Boots Group (hidden unless Rocket Boots power-up active)
  const rocketBootsGroup = new THREE.Group();
  rocketBootsGroup.visible = false;
  bodyPivot.add(rocketBootsGroup);

  const bootShellMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    roughness: 0.25,
    metalness: 0.65,
  });
  const bootTrimMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.2,
    metalness: 0.85,
  });
  const flameMat = new THREE.MeshBasicMaterial({
    color: 0xfacc15,
    transparent: true,
    opacity: 0.92,
  });

  const buildBoot = (side: -1 | 1) => {
    const boot = new THREE.Group();
    boot.position.set(side * 0.25, -0.42, -0.06);

    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.24, 14), bootShellMat);
    boot.add(nozzle);

    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.025, 8, 16), bootTrimMat);
    ring.rotation.x = Math.PI * 0.5;
    ring.position.y = 0.09;
    boot.add(ring);

    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.55, 12), flameMat);
    flame.rotation.x = Math.PI;
    flame.position.y = -0.38;
    boot.add(flame);

    rocketBootsGroup.add(boot);
    return flame;
  };
  const flameLeft = buildBoot(-1);
  const flameRight = buildBoot(1);

  // 6. Translucent Storm Shield Bubble
  const shieldGeo = new THREE.SphereGeometry(0.92, 24, 20);
  const shieldMat = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.35,
    roughness: 0.1,
    metalness: 0.1,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });
  const shieldBubble = new THREE.Mesh(shieldGeo, shieldMat);
  shieldBubble.position.y = 0.12;
  shieldBubble.visible = false;
  shieldBubble.renderOrder = 4;
  bodyPivot.add(shieldBubble);

  const updateSkin = (skin: CatSkin, aniso = maxAnisotropy) => {
    furMaterial.map = createCatFurTexture(skin, aniso);
    furMaterial.roughness = skin.roughness;
    furMaterial.metalness = skin.metalness;
    furMaterial.needsUpdate = true;

    secondaryMaterial.color.set(skin.furSecondary);
    secondaryMaterial.roughness = Math.min(1, skin.roughness + 0.05);
    secondaryMaterial.metalness = skin.metalness;

    bellyMaterial.color.set(skin.bellyColor);
    earInnerMaterial.color.set(skin.earInnerColor);

    eyeMaterial.color.set(skin.eyeColor);
    eyeMaterial.emissive.set(skin.eyeColor);
    applyBodyAndFaceStyle(skin);

    collarMaterial.color.set(skin.collarColor);
    rebuildAccessory(skin);
  };

  const updateAccessory = (accessoryId: AccessoryId) => {
    rebuildCosmetic(accessoryId);
  };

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

  return {
    root,
    bodyPivot,
    headGroup,
    tailGroup,
    frontLeftLeg,
    frontRightLeg,
    backLeftLeg,
    backRightLeg,
    rocketBootsGroup,
    flameLeft,
    flameRight,
    shieldBubble,
    accessoryGroup,
    cosmeticHeadGroup,
    cosmeticBackGroup,
    furMaterial,
    secondaryMaterial,
    bellyMaterial,
    earInnerMaterial,
    eyeMaterial,
    collarMaterial,
    updateSkin,
    updateAccessory,
    dispose,
  };
}

export function animateCatRig(
  rig: CatRig,
  params: {
    elapsed: number;
    delta: number;
    vy: number;
    vx: number;
    squash: number;
    rocketActive: boolean;
    shieldActive: boolean;
    isMenuIdle: boolean;
    isDying?: boolean;
  },
): void {
  const {
    elapsed,
    delta,
    vy,
    vx,
    squash,
    rocketActive,
    shieldActive,
    isMenuIdle,
    isDying = false,
  } = params;

  // Animate propeller, cosmic halo & wings if equipped
  rig.cosmeticHeadGroup.traverse((child) => {
    if (child.name === 'propeller_blade') {
      child.rotation.y += delta * (rocketActive ? 30 : 14);
    } else if (child.name === 'cosmic_halo') {
      child.position.y = 0.46 + Math.sin(elapsed * 4) * 0.035;
      child.rotation.y += delta * 1.5;
    }
  });
  if (rig.cosmeticBackGroup.userData.isWings && rig.cosmeticBackGroup.children.length === 2) {
    const flapSpeed = isDying ? 28 : isMenuIdle ? 5 : 13;
    const flap = Math.sin(elapsed * flapSpeed) * 0.32;
    rig.cosmeticBackGroup.children[0].rotation.y = -flap;
    rig.cosmeticBackGroup.children[1].rotation.y = flap;
  }

  if (isDying) {
    // Tumbling panic pose: spin in mid-air, flail all 4 paws, stiffen tail
    rig.bodyPivot.scale.set(
      THREE.MathUtils.damp(rig.bodyPivot.scale.x, 1.08, 12, delta),
      THREE.MathUtils.damp(rig.bodyPivot.scale.y, 0.94, 12, delta),
      THREE.MathUtils.damp(rig.bodyPivot.scale.z, 1.08, 12, delta),
    );
    rig.bodyPivot.rotation.x += delta * 7.5;
    rig.bodyPivot.rotation.z += delta * 9.5;
    rig.bodyPivot.rotation.y += delta * 5.0;

    // Frantic alternating paw flail
    const flailA = Math.sin(elapsed * 32) * 1.1;
    const flailB = Math.cos(elapsed * 32) * 1.1;
    rig.frontLeftLeg.rotation.x = flailA;
    rig.frontRightLeg.rotation.x = flailB;
    rig.backLeftLeg.rotation.x = -flailA * 0.9;
    rig.backRightLeg.rotation.x = -flailB * 0.9;

    // Shocked head tilt & bristled tail
    rig.headGroup.rotation.x = -0.35 + Math.sin(elapsed * 24) * 0.14;
    rig.tailGroup.rotation.z = Math.sin(elapsed * 38) * 0.55;
    rig.tailGroup.rotation.x = -0.45;
    rig.rocketBootsGroup.visible = false;
    rig.shieldBubble.visible = false;
    return;
  }

  // Ensure pitch returns to upright when not dying
  rig.bodyPivot.rotation.x = THREE.MathUtils.damp(
    rig.bodyPivot.rotation.x,
    0,
    14,
    delta,
  );

  // Squash & Stretch on bounce
  const stretchY = THREE.MathUtils.clamp(1 + vy * 0.012 - squash * 0.25, 0.72, 1.28);
  const stretchXZ = 1 / Math.sqrt(stretchY);
  rig.bodyPivot.scale.set(
    THREE.MathUtils.damp(rig.bodyPivot.scale.x, stretchXZ, 14, delta),
    THREE.MathUtils.damp(rig.bodyPivot.scale.y, stretchY, 14, delta),
    THREE.MathUtils.damp(rig.bodyPivot.scale.z, stretchXZ, 14, delta),
  );

  // Smooth banking into horizontal velocity
  const targetBank = THREE.MathUtils.clamp(-vx * 0.045, -0.35, 0.35);
  rig.bodyPivot.rotation.z = THREE.MathUtils.damp(
    rig.bodyPivot.rotation.z,
    targetBank,
    12,
    delta,
  );

  // Gentle turn toward movement direction
  const targetYaw = THREE.MathUtils.clamp(vx * 0.055, -0.45, 0.45);
  rig.bodyPivot.rotation.y = THREE.MathUtils.damp(
    rig.bodyPivot.rotation.y,
    targetYaw,
    10,
    delta,
  );

  // Wagging tail
  rig.tailGroup.rotation.z = Math.sin(elapsed * (rocketActive ? 16 : 6.5)) * 0.35;
  rig.tailGroup.rotation.x = Math.cos(elapsed * 4.2) * 0.12;

  // Limb poses: tucked when rising, reaching down when falling
  const legPitch = isMenuIdle
    ? Math.sin(elapsed * 3) * 0.08
    : vy > 0
      ? -0.42
      : 0.38;
  rig.frontLeftLeg.rotation.x = THREE.MathUtils.damp(
    rig.frontLeftLeg.rotation.x,
    legPitch,
    10,
    delta,
  );
  rig.frontRightLeg.rotation.x = THREE.MathUtils.damp(
    rig.frontRightLeg.rotation.x,
    legPitch * 0.9,
    10,
    delta,
  );
  rig.backLeftLeg.rotation.x = THREE.MathUtils.damp(
    rig.backLeftLeg.rotation.x,
    -legPitch * 0.7,
    10,
    delta,
  );
  rig.backRightLeg.rotation.x = THREE.MathUtils.damp(
    rig.backRightLeg.rotation.x,
    -legPitch * 0.7,
    10,
    delta,
  );

  // Head subtle tilt up when rising
  rig.headGroup.rotation.x = THREE.MathUtils.damp(
    rig.headGroup.rotation.x,
    isMenuIdle ? Math.sin(elapsed * 2) * 0.06 : vy > 2 ? -0.18 : 0.12,
    8,
    delta,
  );

  // Rocket Boots & flames
  rig.rocketBootsGroup.visible = rocketActive;
  if (rocketActive) {
    const flicker = 0.8 + Math.sin(elapsed * 48) * 0.35;
    rig.flameLeft.scale.set(1, flicker, 1);
    rig.flameRight.scale.set(1, flicker * 0.95, 1);
  }

  // Shield Bubble
  rig.shieldBubble.visible = shieldActive;
  if (shieldActive) {
    rig.shieldBubble.rotation.y += delta * 1.2;
    const pulse = 1 + Math.sin(elapsed * 5) * 0.03;
    rig.shieldBubble.scale.setScalar(pulse);
  }
}
