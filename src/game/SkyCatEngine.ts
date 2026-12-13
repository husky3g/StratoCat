import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { soundEngine } from '../audio/soundEngine';
import {
  ATMOSPHERIC_ZONES,
  CLOUD_CEILING_ALTITUDE,
  PLUTO_ABDUCTION_ALTITUDE,
  SKIN_MAP,
  WORLD_MAP,
  getZoneForAltitude,
} from '../data/skins';
import type {
  AccessoryId,
  CatSkin,
  GameHudSnapshot,
  GamePhase,
  IncomingWarning,
  PowerUpType,
  RunSummary,
  SkinId,
  TiltSettings,
  WindState,
  WorldTheme,
  WorldThemeId,
} from '../types/game';
import { animateCatRig, createCatRig, type CatRig } from './catModel';
import {
  buildAlienUfoRig,
  buildSolarSystemBackdrop,
  type PlanetEntry,
  type UfoRig,
} from './solarSystem3D';
import {
  getCoinFaceTexture,
  getMeadowGroundTexture,
  getRadialShadowTexture,
} from './textures';
import {
  buildThemedHazardGroup,
  buildThemedPlatformGroup,
  buildThemedPowerUpGroup,
  disposeObjectChildren,
  getWorldLighting,
  populateThemedClouds,
} from './worldThemes3D';

const PLAYFIELD_HALF_WIDTH = 4.9;
const GRAVITY = 27.5;
const JUMP_VY = 16.4;
const SPRING_VY = 26.2;
const ROCKET_VY = 25.0;
const ALTITUDE_SCALE = 2.5; // meters per world Y unit

type PlatformKind = 'solid' | 'moving' | 'fragile' | 'spring';

interface PlatformObj {
  id: number;
  kind: PlatformKind;
  group: THREE.Group;
  x: number;
  y: number;
  z: number;
  width: number;
  baseX: number;
  moveAmp: number;
  moveSpeed: number;
  movePhase: number;
  broken: boolean;
  fallVy: number;
  altitude: number;
  springPad?: THREE.Mesh;
  springBounce: number;
}

interface CoinObj {
  mesh: THREE.Mesh;
  x: number;
  y: number;
  collected: boolean;
  spinPhase: number;
}

interface PowerUpObj {
  type: PowerUpType;
  group: THREE.Group;
  x: number;
  y: number;
  collected: boolean;
  bobPhase: number;
}

interface HazardObj {
  kind: 'mine' | 'meteor' | 'vortex' | 'cucumber';
  group: THREE.Group;
  x: number;
  y: number;
  baseX: number;
  vx: number;
  vy: number;
  moveAmp: number;
  moveSpeed: number;
  phase: number;
  radius: number;
  warningTime: number;
  active: boolean;
  warningBeam?: THREE.Mesh;
}

interface LightningEvent {
  id: string;
  x: number;
  yBase: number;
  timer: number; // > 0 warning, <= 0 striking
  strikeDuration: number;
  warningBeam: THREE.Mesh;
  boltGroup: THREE.Group;
  struck: boolean;
}

interface ParticleBurst {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

// Pre-allocated math helpers for zero GC in tick
const _bgTop = new THREE.Color();
const _bgBot = new THREE.Color();
const _fogCol = new THREE.Color();
const _targetCol = new THREE.Color();
const _dummyObj = new THREE.Object3D();

export interface SkyCatEngineCallbacks {
  onHudUpdate: (snapshot: GameHudSnapshot) => void;
  onGameOver: (summary: RunSummary) => void;
}

export class SkyCatEngine {
  private container: HTMLElement;
  private callbacks: SkyCatEngineCallbacks;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private clock = new THREE.Clock();
  private frameId = 0;
  private disposed = false;

  // Lighting & Sky
  private hemiLight: THREE.HemisphereLight;
  private keyLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private skyMat: THREE.ShaderMaterial;
  private skyDome: THREE.Mesh;
  private starField: THREE.Points;
  private starMat: THREE.PointsMaterial;
  private weatherPoints: THREE.Points;
  private weatherMat: THREE.PointsMaterial;
  private weatherPositions: Float32Array;
  private windStreaks: THREE.Mesh[] = [];
  private cloudsGroup: THREE.Group;
  private meadowGroup: THREE.Group;
  private contactShadow: THREE.Mesh;
  private auroraGroup: THREE.Group;
  private solarSystemGroup: THREE.Group;
  private solarPlanets: PlanetEntry[] = [];
  private ufoRig: UfoRig;

  // Cat & Physics
  private catRig: CatRig;
  private currentSkin: CatSkin;
  private currentWorld: WorldTheme;
  private phase: GamePhase = 'menu';
  private catX = 0;
  private catY = 0;
  private catVx = 0;
  private catVy = 0;
  private catSquash = 0;
  private maxWorldY = 0;
  private runCoins = 0;
  private combo = 0;
  private highestSpawnedY = 0;
  private nextPlatformId = 1;
  private isDying = false;
  private dyingTimer = 0;
  private dyingCause: 'fall' | 'lightning' | 'hazard' = 'fall';
  private isAbducting = false;
  private abductionTimer = 0;
  private abductionStartY = 0;
  private announcedPlanetIds = new Set<string>();
  private readonly maxLives = 9;
  private lives = 9;
  private fishToast: string | null = null;
  private fishToastTimer = 0;

  // Power-ups & Wind & Hazards
  private rocketBootsRemaining = 0;
  private readonly rocketBootsMax = 3.5;
  private magnetRemaining = 0;
  private readonly magnetMax = 8.0;
  private shieldRemaining = 0;
  private readonly shieldMax = 8.0;
  private invulnTimer = 0;

  private windState: WindState = { active: false, strength: 0, direction: 0 };
  private windCooldown = 8;
  private windTimer = 0;

  private lightningCooldown = 9;
  private lightningEvents: LightningEvent[] = [];

  private platforms: PlatformObj[] = [];
  private coins: CoinObj[] = [];
  private powerUps: PowerUpObj[] = [];
  private hazards: HazardObj[] = [];
  private bursts: ParticleBurst[] = [];

  // Shared Geometries & Materials
  private coinGeo: THREE.CylinderGeometry;
  private coinMat: THREE.MeshStandardMaterial;
  private burstGeo: THREE.SphereGeometry;
  private windStreakGeo: THREE.BoxGeometry;
  private windStreakMat: THREE.MeshBasicMaterial;

  // Input State
  private keys = { left: false, right: false };
  private pointerActive = false;
  private pointerSteer = 0; // -1..1
  private pointerLastX = 0;
  private tiltSteer = 0; // -1..1 from DeviceOrientation
  private tiltSettings: TiltSettings = {
    tiltEnabled: true,
    sensitivity: 1.15,
    zeroOffsetDeg: 0,
    permissionState: 'unknown',
  };
  private lastRawGamma = 0;
  private bestAltitudeRef = 0;
  private hudEmitAccum = 0;
  private cameraOrbitAngle = 0;
  private flashIntensity = 0;

  constructor(
    container: HTMLElement,
    initialSkinId: SkinId,
    initialAccessoryId: AccessoryId,
    initialWorldId: WorldThemeId,
    bestAltitude: number,
    callbacks: SkyCatEngineCallbacks,
  ) {
    this.container = container;
    this.callbacks = callbacks;
    this.bestAltitudeRef = bestAltitude;
    this.currentSkin = SKIN_MAP[initialSkinId] ?? SKIN_MAP.ginger_tabby;
    this.currentWorld = WORLD_MAP[initialWorldId] ?? WORLD_MAP.classic;

    this.isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2),
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 480);
    this.renderer.setSize(width, height);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#bae6fd');
    this.scene.fog = new THREE.FogExp2('#bae6fd', 0.011);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(
      new RoomEnvironment(),
      0.04,
    ).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(56, width / height, 0.1, 220);
    this.camera.position.set(0, 3.6, 11.2);

    // 3-Point Studio + Outdoor Lighting
    this.hemiLight = new THREE.HemisphereLight(0xe0f2fe, 0x15803d, 0.85);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfffbeb, 1.45);
    this.keyLight.position.set(7, 14, 9);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.near = 1;
    this.keyLight.shadow.camera.far = 40;
    const d = 10;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);
    this.scene.add(this.keyLight.target);

    this.rimLight = new THREE.DirectionalLight(0x93c5fd, 0.6);
    this.rimLight.position.set(-8, 6, -10);
    this.scene.add(this.rimLight);

    // Gradient Sky Dome that follows camera
    this.skyMat = new THREE.ShaderMaterial({
      depthWrite: false,
      side: THREE.BackSide,
      uniforms: {
        topColor: { value: new THREE.Color('#38bdf8') },
        bottomColor: { value: new THREE.Color('#bae6fd') },
        flash: { value: 0.0 },
      },
      vertexShader: `
        varying vec3 vLocalPos;
        void main() {
          vLocalPos = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 bottomColor;
        uniform float flash;
        varying vec3 vLocalPos;
        void main() {
          float h = normalize(vLocalPos).y * 0.5 + 0.5;
          vec3 col = mix(bottomColor, topColor, smoothstep(0.25, 0.85, h));
          col = mix(col, vec3(0.95, 0.98, 1.0), flash);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(120, 24, 16),
      this.skyMat,
    );
    this.scene.add(this.skyDome);

    // Starfield for upper atmosphere & space
    const starCount = 420;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      starPos[i * 3] = (Math.random() - 0.5) * 90;
      starPos[i * 3 + 1] = (Math.random() - 0.5) * 70;
      starPos[i * 3 + 2] = -15 - Math.random() * 55;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    this.starMat = new THREE.PointsMaterial({
      color: 0xf8fafc,
      size: 0.24,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.starField = new THREE.Points(starGeo, this.starMat);
    this.scene.add(this.starField);

    // Dynamic Weather Particles (pollen, rain, hail, cosmic dust)
    const weatherCount = 160;
    this.weatherPositions = new Float32Array(weatherCount * 3);
    for (let i = 0; i < weatherCount; i++) {
      this.weatherPositions[i * 3] = (Math.random() - 0.5) * 18;
      this.weatherPositions[i * 3 + 1] = (Math.random() - 0.5) * 20;
      this.weatherPositions[i * 3 + 2] = (Math.random() - 0.5) * 10;
    }
    const weatherGeo = new THREE.BufferGeometry();
    weatherGeo.setAttribute(
      'position',
      new THREE.BufferAttribute(this.weatherPositions, 3),
    );
    this.weatherMat = new THREE.PointsMaterial({
      color: 0xfef9c3,
      size: 0.11,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    });
    this.weatherPoints = new THREE.Points(weatherGeo, this.weatherMat);
    this.scene.add(this.weatherPoints);

    // Wind Streak Ribbons
    this.windStreakGeo = new THREE.BoxGeometry(1.8, 0.045, 0.045);
    this.windStreakMat = new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0,
    });
    for (let i = 0; i < 14; i++) {
      const s = new THREE.Mesh(this.windStreakGeo, this.windStreakMat);
      s.position.set(
        (Math.random() - 0.5) * 14,
        (Math.random() - 0.5) * 12,
        (Math.random() - 0.5) * 4,
      );
      s.visible = false;
      this.scene.add(s);
      this.windStreaks.push(s);
    }

    // Background Clouds & Aurora Ribbons
    this.cloudsGroup = new THREE.Group();
    this.scene.add(this.cloudsGroup);
    this.rebuildAmbientClouds();

    this.auroraGroup = new THREE.Group();
    this.scene.add(this.auroraGroup);
    this.buildAuroraRibbons();

    const solar = buildSolarSystemBackdrop(ALTITUDE_SCALE);
    this.solarSystemGroup = solar.group;
    this.solarPlanets = solar.planets;
    this.scene.add(this.solarSystemGroup);

    this.ufoRig = buildAlienUfoRig();
    this.scene.add(this.ufoRig.root);

    // Starting Ground Scenery (Theme-aware)
    this.meadowGroup = new THREE.Group();
    this.scene.add(this.meadowGroup);
    this.buildThemedGround();

    // Shared Geometries & Materials
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.coinGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.08, 18);
    this.coinGeo.rotateX(Math.PI * 0.5);
    this.coinMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      map: getCoinFaceTexture(maxAniso),
      roughness: 0.2,
      metalness: 0.85,
      emissive: 0x78350f,
      emissiveIntensity: 0.15,
    });
    this.burstGeo = new THREE.SphereGeometry(0.09, 8, 8);
    this.updateThemeLighting();
    this.updateThemeCoinStyle();

    // Cat Rig + Ground Contact Shadow
    this.catRig = createCatRig(this.currentSkin, maxAniso, initialAccessoryId);
    this.scene.add(this.catRig.root);

    this.contactShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.25, 1.25),
      new THREE.MeshBasicMaterial({
        map: getRadialShadowTexture(),
        transparent: true,
        depthWrite: false,
        opacity: 0.5,
      }),
    );
    this.contactShadow.rotation.x = -Math.PI * 0.5;
    this.contactShadow.position.y = 0.025;
    this.scene.add(this.contactShadow);

    // Populate initial platforms
    this.resetWorldToMenu();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.startLoop();
  }

  private buildThemedGround(): void {
    disposeObjectChildren(this.meadowGroup);

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    const theme = this.currentWorld;
    const useMeadowTexture = theme.id === 'classic' || theme.id === 'medieval';
    const groundMat = new THREE.MeshStandardMaterial({
      color: theme.id === 'classic' ? 0xffffff : theme.groundColor,
      map: useMeadowTexture ? getMeadowGroundTexture(maxAniso) : null,
      roughness: theme.id === 'frosty' ? 0.45 : 0.9,
      metalness: theme.id === 'frosty' ? 0.12 : 0.02,
    });
    const ground = new THREE.Mesh(
      new THREE.CylinderGeometry(28, 32, 2, 36),
      groundMat,
    );
    ground.position.y = -1.0;
    ground.receiveShadow = true;
    this.meadowGroup.add(ground);

    // Launchpad spring disc in center
    const padBase = new THREE.Mesh(
      new THREE.CylinderGeometry(1.35, 1.5, 0.16, 24),
      new THREE.MeshStandardMaterial({
        color: theme.platformBody,
        roughness: 0.55,
        metalness: 0.2,
      }),
    );
    padBase.position.y = 0.08;
    padBase.receiveShadow = true;
    this.meadowGroup.add(padBase);

    const padRing = new THREE.Mesh(
      new THREE.TorusGeometry(1.15, 0.06, 8, 28),
      new THREE.MeshStandardMaterial({
        color: theme.accentColor,
        emissive: theme.accentColor,
        emissiveIntensity: 0.25,
        roughness: 0.25,
        metalness: 0.75,
      }),
    );
    padRing.rotation.x = Math.PI * 0.5;
    padRing.position.y = 0.16;
    this.meadowGroup.add(padRing);

    const perimeterSpots: [number, number][] = [
      [-6.8, -5.5],
      [7.2, -6.2],
      [-8.8, -1.5],
      [8.4, 1.2],
      [-5.6, 4.2],
      [6.4, -2.8],
    ];

    if (theme.id === 'spooky') {
      // Twisted dark trees, glowing jack-o'-lanterns & crooked tombstones
      const deadWoodMat = new THREE.MeshStandardMaterial({
        color: 0x3b0764,
        roughness: 0.92,
      });
      const pumpkinMat = new THREE.MeshStandardMaterial({
        color: 0xf97316,
        emissive: 0xea580c,
        emissiveIntensity: 0.35,
        roughness: 0.5,
      });
      const glowEyeMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
      const stoneMat = new THREE.MeshStandardMaterial({
        color: 0x64748b,
        roughness: 0.85,
      });

      for (const [tx, tz] of perimeterSpots) {
        const tree = new THREE.Group();
        tree.position.set(tx, 0, tz);
        const trunk = new THREE.Mesh(
          new THREE.CylinderGeometry(0.14, 0.34, 2.5, 7),
          deadWoodMat,
        );
        trunk.position.y = 1.25;
        trunk.rotation.z = tx > 0 ? 0.12 : -0.12;
        trunk.castShadow = true;
        tree.add(trunk);

        for (const side of [-1, 1]) {
          const branch = new THREE.Mesh(
            new THREE.CylinderGeometry(0.05, 0.12, 1.2, 6),
            deadWoodMat,
          );
          branch.position.set(side * 0.45, 2.0 + side * 0.2, 0);
          branch.rotation.z = side * -0.75;
          tree.add(branch);
        }
        this.meadowGroup.add(tree);
      }

      // Jack-o'-lanterns & tombstones
      for (let i = 0; i < 10; i++) {
        const angle = (i / 10) * Math.PI * 2 + 0.2;
        const dist = 3.1 + (i % 3) * 1.4;
        const px = Math.cos(angle) * dist;
        const pz = Math.sin(angle) * dist;
        if (i % 2 === 0) {
          const pumpkin = new THREE.Group();
          pumpkin.position.set(px, 0.28, pz);
          const orb = new THREE.Mesh(
            new THREE.SphereGeometry(0.32, 12, 10),
            pumpkinMat,
          );
          orb.scale.set(1.1, 0.85, 1.1);
          const stem = new THREE.Mesh(
            new THREE.CylinderGeometry(0.04, 0.06, 0.18, 6),
            new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.8 }),
          );
          stem.position.y = 0.28;
          const eyeL = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.05), glowEyeMat);
          eyeL.position.set(-0.1, 0.05, 0.31);
          const eyeR = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.05), glowEyeMat);
          eyeR.position.set(0.1, 0.05, 0.31);
          pumpkin.lookAt(0, 0.28, 0);
          pumpkin.add(orb, stem, eyeL, eyeR);
          this.meadowGroup.add(pumpkin);
        } else {
          const tomb = new THREE.Mesh(
            new THREE.BoxGeometry(0.46, 0.72, 0.16),
            stoneMat,
          );
          tomb.position.set(px, 0.34, pz);
          tomb.rotation.y = -angle;
          tomb.rotation.z = (i % 3 - 1) * 0.1;
          this.meadowGroup.add(tomb);
        }
      }
    } else if (theme.id === 'medieval') {
      // Castle stone towers, banners & glowing warm torches
      const stoneMat = new THREE.MeshStandardMaterial({
        color: 0x94a3b8,
        roughness: 0.85,
      });
      const roofMat = new THREE.MeshStandardMaterial({
        color: 0xdc2626,
        roughness: 0.5,
      });
      const bannerMat = new THREE.MeshStandardMaterial({
        color: 0xef4444,
        roughness: 0.65,
      });
      const goldMat = new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        metalness: 0.75,
        roughness: 0.25,
      });

      for (const [tx, tz] of perimeterSpots) {
        const tower = new THREE.Group();
        tower.position.set(tx, 0, tz);
        const keep = new THREE.Mesh(
          new THREE.CylinderGeometry(0.85, 0.95, 3.1, 10),
          stoneMat,
        );
        keep.position.y = 1.55;
        keep.castShadow = true;
        tower.add(keep);

        const spire = new THREE.Mesh(
          new THREE.ConeGeometry(1.05, 1.35, 10),
          roofMat,
        );
        spire.position.y = 3.75;
        spire.castShadow = true;
        tower.add(spire);

        const pole = new THREE.Mesh(
          new THREE.CylinderGeometry(0.03, 0.03, 0.75, 6),
          goldMat,
        );
        pole.position.y = 4.65;
        const flag = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.24, 0.03), bannerMat);
        flag.position.set(0.22, 4.85, 0);
        tower.add(pole, flag);
        this.meadowGroup.add(tower);
      }

      // Courtyard torches around launchpad
      const torchWood = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 });
      const flameMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
      for (let i = 0; i < 8; i++) {
        const angle = (i / 8) * Math.PI * 2;
        const dist = 3.2;
        const torch = new THREE.Group();
        torch.position.set(Math.cos(angle) * dist, 0, Math.sin(angle) * dist);
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.95, 8), torchWood);
        post.position.y = 0.47;
        const fire = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.3, 8), flameMat);
        fire.position.y = 1.08;
        torch.add(post, fire);
        this.meadowGroup.add(torch);
      }
    } else if (theme.id === 'candy') {
      // Giant lollipops, pastel frosting mounds & sweet sprinkles
      const stickMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 });
      const candyColors = [0xf43f5e, 0x38bdf8, 0xfacc15, 0xa855f7, 0x34d399];
      for (let idx = 0; idx < perimeterSpots.length; idx++) {
        const [tx, tz] = perimeterSpots[idx];
        const pop = new THREE.Group();
        pop.position.set(tx, 0, tz);
        const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.4, 8), stickMat);
        stick.position.y = 1.2;
        const candy = new THREE.Mesh(
          new THREE.CylinderGeometry(0.85, 0.85, 0.34, 20),
          new THREE.MeshStandardMaterial({
            color: candyColors[idx % candyColors.length],
            roughness: 0.22,
          }),
        );
        candy.rotation.x = Math.PI * 0.5;
        candy.position.y = 2.6;
        candy.castShadow = true;
        const swirl = new THREE.Mesh(
          new THREE.TorusGeometry(0.45, 0.07, 8, 20),
          stickMat,
        );
        swirl.position.set(0, 2.6, 0.16);
        pop.add(stick, candy, swirl);
        this.meadowGroup.add(pop);
      }

      for (let i = 0; i < 18; i++) {
        const angle = (i / 18) * Math.PI * 2;
        const dist = 2.5 + (i % 3) * 1.3;
        const gumdrop = new THREE.Mesh(
          new THREE.SphereGeometry(0.22, 10, 8),
          new THREE.MeshStandardMaterial({
            color: candyColors[i % candyColors.length],
            roughness: 0.25,
          }),
        );
        gumdrop.position.set(Math.cos(angle) * dist, 0.14, Math.sin(angle) * dist);
        gumdrop.scale.y = 0.8;
        this.meadowGroup.add(gumdrop);
      }
    } else if (theme.id === 'frosty') {
      // Snow-capped pines, cheerful snowmen & glowing ice crystals
      const snowMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.7 });
      const pineMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.85 });
      const iceMat = new THREE.MeshPhysicalMaterial({
        color: 0x67e8f9,
        emissive: 0x0891b2,
        emissiveIntensity: 0.25,
        roughness: 0.12,
        clearcoat: 1.0,
      });

      for (const [tx, tz] of perimeterSpots) {
        const pine = new THREE.Group();
        pine.position.set(tx, 0, tz);
        const tier1 = new THREE.Mesh(new THREE.ConeGeometry(1.1, 1.5, 10), pineMat);
        tier1.position.y = 1.0;
        const tier2 = new THREE.Mesh(new THREE.ConeGeometry(0.85, 1.3, 10), snowMat);
        tier2.position.y = 1.9;
        const tier3 = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.0, 10), snowMat);
        tier3.position.y = 2.65;
        pine.add(tier1, tier2, tier3);
        this.meadowGroup.add(pine);
      }

      for (let i = 0; i < 12; i++) {
        const angle = (i / 12) * Math.PI * 2;
        const dist = 2.8 + (i % 3) * 1.4;
        const crystal = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.28 + (i % 2) * 0.12, 0),
          iceMat,
        );
        crystal.position.set(Math.cos(angle) * dist, 0.35, Math.sin(angle) * dist);
        crystal.scale.y = 1.8;
        this.meadowGroup.add(crystal);
      }
    } else {
      // Classic Sunlit Meadow trees & flowers
      const trunkMat = new THREE.MeshStandardMaterial({
        color: 0x78350f,
        roughness: 0.9,
      });
      const leafMat = new THREE.MeshStandardMaterial({
        color: 0x16a34a,
        roughness: 0.85,
      });
      for (const [tx, tz] of perimeterSpots) {
        const tree = new THREE.Group();
        tree.position.set(tx, 0, tz);
        const scale = 0.85 + Math.abs(tx * 0.05);
        tree.scale.setScalar(scale);

        const trunk = new THREE.Mesh(
          new THREE.CylinderGeometry(0.22, 0.34, 1.6, 8),
          trunkMat,
        );
        trunk.position.y = 0.8;
        trunk.castShadow = true;
        tree.add(trunk);

        const canopy1 = new THREE.Mesh(
          new THREE.SphereGeometry(1.05, 12, 10),
          leafMat,
        );
        canopy1.position.y = 2.05;
        canopy1.castShadow = true;
        tree.add(canopy1);

        const canopy2 = new THREE.Mesh(
          new THREE.SphereGeometry(0.75, 10, 8),
          leafMat,
        );
        canopy2.position.set(0.45, 2.55, 0.2);
        tree.add(canopy2);

        this.meadowGroup.add(tree);
      }

      const flowerColors = [0xf472b6, 0xfacc15, 0xf8fafc, 0x60a5fa];
      for (let i = 0; i < 24; i++) {
        const angle = (i / 24) * Math.PI * 2;
        const dist = 2.4 + (i % 4) * 1.4;
        const flower = new THREE.Mesh(
          new THREE.SphereGeometry(0.11, 8, 6),
          new THREE.MeshStandardMaterial({
            color: flowerColors[i % flowerColors.length],
            roughness: 0.6,
          }),
        );
        flower.position.set(Math.cos(angle) * dist, 0.08, Math.sin(angle) * dist);
        flower.scale.y = 0.55;
        this.meadowGroup.add(flower);
      }
    }
  }

  private rebuildAmbientClouds(): void {
    populateThemedClouds(this.cloudsGroup, this.currentWorld);
  }

  private updateThemeLighting(): void {
    const pal = getWorldLighting(this.currentWorld.id);
    this.hemiLight.color.setHex(pal.hemiSky);
    this.hemiLight.groundColor.setHex(pal.hemiGround);
    this.hemiLight.intensity = pal.hemiIntensity;
    this.keyLight.color.setHex(pal.keyColor);
    this.keyLight.intensity = pal.keyIntensity;
    this.rimLight.color.setHex(pal.rimColor);
    this.rimLight.intensity = pal.rimIntensity;
    this.windStreakMat.color.setHex(pal.windColor);
  }

  private updateThemeCoinStyle(): void {
    const pal = getWorldLighting(this.currentWorld.id);
    this.coinMat.color.setHex(pal.coinColor);
    this.coinMat.emissive.setHex(pal.coinEmissive);
    this.coinMat.emissiveIntensity = pal.coinEmissiveIntensity;
  }

  private rebuildActiveWorldObjects(): void {
    for (const p of this.platforms) {
      const oldRotZ = p.group.rotation.z;
      this.scene.remove(p.group);
      disposeObjectChildren(p.group);
      const rebuilt = buildThemedPlatformGroup(
        p.kind,
        p.width,
        p.altitude,
        this.currentWorld,
      );
      rebuilt.group.position.set(p.x, p.y, p.z);
      rebuilt.group.rotation.z = oldRotZ;
      this.scene.add(rebuilt.group);
      p.group = rebuilt.group;
      p.springPad = rebuilt.springPad;
    }

    for (const pu of this.powerUps) {
      this.scene.remove(pu.group);
      disposeObjectChildren(pu.group);
      const group = buildThemedPowerUpGroup(pu.type, this.currentWorld);
      group.position.set(pu.x, pu.y, 0);
      this.scene.add(group);
      pu.group = group;
    }

    for (const h of this.hazards) {
      const oldRotZ = h.group.rotation.z;
      this.scene.remove(h.group);
      disposeObjectChildren(h.group);
      const group = buildThemedHazardGroup(h.kind, this.currentWorld);
      group.position.set(h.x, h.y, 0);
      group.rotation.z = oldRotZ;
      this.scene.add(group);
      h.group = group;
    }
  }

  private buildAuroraRibbons(): void {
    const colors = [0x34d399, 0x38bdf8, 0xc084fc];
    for (let i = 0; i < 3; i++) {
      const geo = new THREE.PlaneGeometry(34, 4.5, 24, 2);
      const mat = new THREE.MeshBasicMaterial({
        color: colors[i],
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const ribbon = new THREE.Mesh(geo, mat);
      ribbon.position.set((i - 1) * 4, 6 + i * 2.5, -24 - i * 4);
      ribbon.rotation.z = (i - 1) * 0.14;
      this.auroraGroup.add(ribbon);
    }
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('deviceorientation', this.handleDeviceOrientation);

    const canvas = this.renderer.domElement;
    canvas.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    window.addEventListener('pointercancel', this.handlePointerUp);
    canvas.addEventListener('webglcontextlost', this.handleContextLost);
  }

  private handleResize = (): void => {
    if (this.disposed) return;
    const w = Math.max(this.container.clientWidth, 320);
    const h = Math.max(this.container.clientHeight, 480);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
      this.keys.left = true;
    } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
      this.keys.right = true;
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
      this.keys.left = false;
    } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
      this.keys.right = false;
    }
  };

  private handleDeviceOrientation = (e: DeviceOrientationEvent): void => {
    if (typeof e.gamma !== 'number' || Number.isNaN(e.gamma)) return;
    this.lastRawGamma = e.gamma;
    if (!this.tiltSettings.tiltEnabled) {
      this.tiltSteer = 0;
      return;
    }
    const adjusted = e.gamma - this.tiltSettings.zeroOffsetDeg;
    // Map +/- 28 degrees to -1..1 with deadzone of 2 degrees
    const dead = Math.abs(adjusted) < 2.2 ? 0 : adjusted;
    this.tiltSteer = THREE.MathUtils.clamp(
      (dead / 26) * this.tiltSettings.sensitivity,
      -1.2,
      1.2,
    );
  };

  private handlePointerDown = (e: PointerEvent): void => {
    soundEngine.unlock();
    if (this.phase !== 'playing') return;
    this.pointerActive = true;
    this.pointerLastX = e.clientX;
    // Also support tapping left/right side gently
    const rect = this.renderer.domElement.getBoundingClientRect();
    const rel = (e.clientX - rect.left) / Math.max(rect.width, 1);
    if (rel < 0.38) this.pointerSteer = -0.65;
    else if (rel > 0.62) this.pointerSteer = 0.65;
    else this.pointerSteer = 0;
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (!this.pointerActive || this.phase !== 'playing') return;
    const dx = e.clientX - this.pointerLastX;
    this.pointerLastX = e.clientX;
    // Smooth horizontal swipe steering
    this.pointerSteer = THREE.MathUtils.clamp(
      this.pointerSteer + dx * 0.022 * this.tiltSettings.sensitivity,
      -1.15,
      1.15,
    );
  };

  private handlePointerUp = (): void => {
    this.pointerActive = false;
    this.pointerSteer = 0;
  };

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
  };

  public setSkin(skinId: SkinId): void {
    const next = SKIN_MAP[skinId];
    if (!next) return;
    this.currentSkin = next;
    this.catRig.updateSkin(
      next,
      this.renderer.capabilities.getMaxAnisotropy(),
    );
  }

  public setAccessory(accessoryId: AccessoryId): void {
    this.catRig.updateAccessory(accessoryId);
  }

  public setWorldTheme(worldId: WorldThemeId): void {
    const next = WORLD_MAP[worldId];
    if (!next) return;
    this.currentWorld = next;
    this.buildThemedGround();
    this.rebuildAmbientClouds();
    this.updateThemeLighting();
    this.updateThemeCoinStyle();
    if (this.phase === 'menu') {
      this.resetWorldToMenu();
    } else {
      this.rebuildActiveWorldObjects();
      this.updateAtmosphere(
        Math.max(0, Math.floor(this.maxWorldY * ALTITUDE_SCALE)),
        0.016,
      );
    }
  }

  public updateTiltSettings(next: TiltSettings): void {
    this.tiltSettings = { ...next };
  }

  public calibrateTiltZero(): number {
    this.tiltSettings.zeroOffsetDeg = this.lastRawGamma;
    return this.lastRawGamma;
  }

  public setBestAltitude(best: number): void {
    this.bestAltitudeRef = Math.max(this.bestAltitudeRef, best);
  }

  public setPhase(phase: GamePhase): void {
    this.phase = phase;
    if (phase === 'paused' || phase === 'menu' || phase === 'gameover') {
      soundEngine.stopThruster();
    }
  }

  public startNewRun(): void {
    soundEngine.unlock();
    this.clearDynamicObjects();
    this.catX = 0;
    this.catY = 0.16;
    this.catVx = 0;
    this.catVy = JUMP_VY * 1.06;
    this.catSquash = 0.6;
    this.maxWorldY = 0;
    this.runCoins = 0;
    this.combo = 1;
    this.highestSpawnedY = 1.5;
    this.rocketBootsRemaining = 0;
    this.magnetRemaining = 0;
    this.shieldRemaining = 0;
    this.invulnTimer = 0;
    this.windState = { active: false, strength: 0, direction: 0 };
    this.windCooldown = 7;
    this.windTimer = 0;
    this.lightningCooldown = 8;
    this.flashIntensity = 0;
    this.isDying = false;
    this.dyingTimer = 0;
    this.isAbducting = false;
    this.abductionTimer = 0;
    this.announcedPlanetIds.clear();
    this.ufoRig.root.visible = false;
    this.ufoRig.beam.visible = false;
    this.lives = this.maxLives;
    this.fishToast = null;
    this.fishToastTimer = 0;
    this.phase = 'playing';

    this.catRig.root.visible = true;
    this.catRig.root.scale.setScalar(1);
    this.catRig.root.position.set(0, this.catY, 0);
    this.catRig.root.rotation.set(0, 0, 0);
    this.catRig.bodyPivot.rotation.set(0, 0, 0);
    this.camera.position.set(0, 0.75, 11.4);
    this.camera.lookAt(0, 0.75, 0);
    this.camera.fov = 56;
    this.camera.updateProjectionMatrix();

    // Generate initial climb path up to y = 42
    this.generatePlatformsUpTo(42);
    soundEngine.playJump(1);
    this.emitHud();
  }

  public resetWorldToMenu(): void {
    this.clearDynamicObjects();
    this.phase = 'menu';
    this.isDying = false;
    this.dyingTimer = 0;
    this.isAbducting = false;
    this.abductionTimer = 0;
    this.announcedPlanetIds.clear();
    this.ufoRig.root.visible = false;
    this.ufoRig.beam.visible = false;
    this.lives = this.maxLives;
    this.fishToast = null;
    this.fishToastTimer = 0;
    this.catX = 0;
    this.catY = 0.16;
    this.catVx = 0;
    this.catVy = 0;
    this.maxWorldY = 0;
    this.runCoins = 0;
    this.rocketBootsRemaining = 0;
    this.magnetRemaining = 0;
    this.catRig.root.visible = true;
    this.catRig.root.scale.setScalar(1);
    this.catRig.bodyPivot.rotation.set(0, 0, 0);
    this.shieldRemaining = 0;
    this.windState = { active: false, strength: 0, direction: 0 };
    this.highestSpawnedY = 1.5;

    this.catRig.root.position.set(0, 0.16, 0);
    this.catRig.root.rotation.set(0, 0, 0);
    this.contactShadow.visible = true;
    this.generatePlatformsUpTo(26);
    this.updateAtmosphere(0, 0.016);
    this.emitHud();
  }

  private clearDynamicObjects(): void {
    for (const p of this.platforms) this.scene.remove(p.group);
    this.platforms = [];
    for (const c of this.coins) this.scene.remove(c.mesh);
    this.coins = [];
    for (const pu of this.powerUps) this.scene.remove(pu.group);
    this.powerUps = [];
    for (const h of this.hazards) {
      this.scene.remove(h.group);
      if (h.warningBeam) {
        this.scene.remove(h.warningBeam);
        h.warningBeam.geometry.dispose();
        (h.warningBeam.material as THREE.Material).dispose();
      }
    }
    this.hazards = [];
    for (const l of this.lightningEvents) {
      this.scene.remove(l.warningBeam);
      this.scene.remove(l.boltGroup);
    }
    this.lightningEvents = [];
    for (const b of this.bursts) this.scene.remove(b.mesh);
    this.bursts = [];
  }

  private generatePlatformsUpTo(targetY: number): void {
    let y = this.highestSpawnedY;
    let prevX = this.platforms.length > 0 ? this.platforms[this.platforms.length - 1].x : 0;

    while (y < targetY) {
      const altitude = Math.max(0, y * ALTITUDE_SCALE);
      const difficulty = THREE.MathUtils.clamp(altitude / 3200, 0, 1);

      // Vertical gap increases gradually with altitude, strictly capped below jump apex (4.86)
      const minDy = 1.65 + difficulty * 0.65;
      const maxDy = 2.6 + difficulty * 1.15;
      const dy = THREE.MathUtils.lerp(minDy, Math.min(maxDy, 3.85), Math.random());
      y += dy;

      // Ensure horizontal reachability from previous platform
      const maxReachDx = 4.6;
      const nextX = THREE.MathUtils.clamp(
        prevX + (Math.random() - 0.5) * 2 * maxReachDx,
        -PLAYFIELD_HALF_WIDTH + 0.9,
        PLAYFIELD_HALF_WIDTH - 0.9,
      );
      prevX = nextX;

      const width = THREE.MathUtils.lerp(2.45, 1.55, difficulty);
      const roll = Math.random();
      let kind: PlatformKind = 'solid';
      if (altitude > 35 && roll < 0.14 + difficulty * 0.24) {
        kind = 'moving';
      } else if (roll > 0.88) {
        kind = 'spring';
      }

      const plat = this.createPlatform(kind, nextX, y, width, altitude);
      this.platforms.push(plat);

      // Occasionally add a fragile decoy/bonus platform nearby on the opposite side
      if (altitude > 110 && Math.random() < 0.26 + difficulty * 0.14) {
        const altX = THREE.MathUtils.clamp(
          nextX > 0 ? nextX - 3.6 : nextX + 3.6,
          -PLAYFIELD_HALF_WIDTH + 0.9,
          PLAYFIELD_HALF_WIDTH - 0.9,
        );
        const fragilePlat = this.createPlatform(
          'fragile',
          altX,
          y + (Math.random() - 0.5) * 0.7,
          width * 0.92,
          altitude,
        );
        this.platforms.push(fragilePlat);
      }

      // Spawn coins along path
      if (Math.random() < 0.68) {
        const coinCount = Math.random() < 0.3 ? 3 : 1;
        for (let i = 0; i < coinCount; i++) {
          this.spawnCoin(
            nextX + (i - (coinCount - 1) * 0.5) * 0.65,
            y + 0.75 + (i === 1 && coinCount === 3 ? 0.35 : 0),
          );
        }
      }

      // Spawn power-ups (Rocket Boots, Shield, Magnet) or +1 Life Fish
      if (altitude > 35 && Math.random() < 0.085) {
        const pRoll = Math.random();
        const type: PowerUpType =
          pRoll < 0.34
            ? 'rocket_boots'
            : pRoll < 0.62
              ? 'shield'
              : pRoll < 0.84
                ? 'magnet'
                : 'fish';
        this.spawnPowerUp(type, nextX, y + 0.95);
      } else if (
        altitude > 16 &&
        Math.random() < (this.lives < this.maxLives ? 0.095 : 0.045)
      ) {
        this.spawnPowerUp('fish', nextX, y + 0.95);
      }

      // Spawn physical hazards (Cucumbers / Mines / Vortexes) scaled with altitude
      if (altitude > 110 && Math.random() < 0.13 + difficulty * 0.22) {
        const hzX = THREE.MathUtils.clamp(
          nextX + (nextX > 0 ? -2.9 : 2.9),
          -PLAYFIELD_HALF_WIDTH + 0.7,
          PLAYFIELD_HALF_WIDTH - 0.7,
        );
        const hRoll = Math.random();
        const hazardKind: 'mine' | 'vortex' | 'cucumber' =
          altitude > 1400 && hRoll < 0.25
            ? 'vortex'
            : altitude < 240 || hRoll < 0.65
              ? 'cucumber'
              : 'mine';
        this.spawnHazard(hazardKind, hzX, y + dy * 0.5, difficulty);
      }
    }

    this.highestSpawnedY = y;
  }

  private createPlatform(
    kind: PlatformKind,
    x: number,
    y: number,
    width: number,
    altitude: number,
  ): PlatformObj {
    const { group, springPad } = buildThemedPlatformGroup(
      kind,
      width,
      altitude,
      this.currentWorld,
    );
    group.position.set(x, y, 0);
    this.scene.add(group);
    const difficulty = THREE.MathUtils.clamp(altitude / 3200, 0, 1);

    return {
      id: this.nextPlatformId++,
      kind,
      group,
      x,
      y,
      z: 0,
      width,
      baseX: x,
      moveAmp: kind === 'moving' ? 1.4 + Math.random() * 1.4 : 0,
      moveSpeed:
        kind === 'moving' ? 1.3 + difficulty * 1.6 + Math.random() * 0.6 : 0,
      movePhase: Math.random() * Math.PI * 2,
      broken: false,
      fallVy: 0,
      altitude,
      springPad,
      springBounce: 0,
    };
  }

  private spawnCoin(x: number, y: number): void {
    const mesh = new THREE.Mesh(this.coinGeo, this.coinMat);
    mesh.position.set(x, y, 0);
    mesh.castShadow = true;
    this.scene.add(mesh);
    this.coins.push({
      mesh,
      x,
      y,
      collected: false,
      spinPhase: Math.random() * Math.PI * 2,
    });
  }

  private spawnPowerUp(type: PowerUpType, x: number, y: number): void {
    const group = buildThemedPowerUpGroup(type, this.currentWorld);
    group.position.set(x, y, 0);
    this.scene.add(group);
    this.powerUps.push({
      type,
      group,
      x,
      y,
      collected: false,
      bobPhase: Math.random() * Math.PI * 2,
    });
  }

  private spawnHazard(
    kind: 'mine' | 'meteor' | 'vortex' | 'cucumber',
    x: number,
    y: number,
    difficulty: number,
  ): void {
    const group = buildThemedHazardGroup(kind, this.currentWorld);
    group.position.set(x, y, 0);

    let vx = 0;
    let vy = 0;
    let warningBeam: THREE.Mesh | undefined;

    if (kind === 'meteor') {
      const dirX = x >= 0 ? -1 : 1;
      vx = dirX * (1.7 + Math.random() * 1.4);
      vy = -(5.4 + difficulty * 2.8);
      const angle = Math.atan2(-vy, -vx) - Math.PI * 0.5;
      group.rotation.z = angle;

      const speed = Math.hypot(vx, vy);
      const ux = vx / speed;
      const uy = vy / speed;
      const beamLen = 24;
      const beamGeo = new THREE.CylinderGeometry(0.14, 0.24, beamLen, 8);
      const beamMat = new THREE.MeshBasicMaterial({
        color: 0xf97316,
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
      });
      warningBeam = new THREE.Mesh(beamGeo, beamMat);
      warningBeam.rotation.z = angle;
      warningBeam.position.set(
        x + ux * (beamLen * 0.5),
        y + uy * (beamLen * 0.5),
        -0.18,
      );
      this.scene.add(warningBeam);
    }

    this.scene.add(group);
    this.hazards.push({
      kind,
      group,
      x,
      y,
      baseX: x,
      vx,
      vy,
      moveAmp:
        kind === 'mine'
          ? 1.1 + difficulty * 1.4
          : kind === 'cucumber'
            ? 0.65 + difficulty * 0.75
            : 0,
      moveSpeed:
        kind === 'mine'
          ? 1.4 + difficulty * 1.5
          : kind === 'cucumber'
            ? 1.15 + difficulty * 1.1
            : 0,
      phase: Math.random() * Math.PI * 2,
      radius: kind === 'vortex' ? 0.62 : kind === 'cucumber' ? 0.5 : 0.45,
      warningTime: kind === 'meteor' ? 1.45 : 0,
      active: kind !== 'meteor',
      warningBeam,
    });
  }

  private triggerLightningStrike(): void {
    const targetX = THREE.MathUtils.clamp(
      this.catX + (Math.random() - 0.5) * 4.5,
      -PLAYFIELD_HALF_WIDTH + 0.6,
      PLAYFIELD_HALF_WIDTH - 0.6,
    );
    const yBase = this.camera.position.y;

    const beamGeo = new THREE.CylinderGeometry(0.42, 0.42, 26, 12);
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.22,
      depthWrite: false,
    });
    const warningBeam = new THREE.Mesh(beamGeo, beamMat);
    warningBeam.position.set(targetX, yBase, 0);
    this.scene.add(warningBeam);

    // Build jagged procedural lightning bolt
    const boltGroup = new THREE.Group();
    boltGroup.visible = false;
    const pts: THREE.Vector3[] = [];
    const segments = 12;
    for (let i = 0; i <= segments; i++) {
      const py = 12 - (i / segments) * 24;
      const px = i === 0 || i === segments ? 0 : (Math.random() - 0.5) * 0.65;
      pts.push(new THREE.Vector3(px, py, 0));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const boltGeo = new THREE.TubeGeometry(curve, 24, 0.11, 6, false);
    const boltMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });
    const boltMesh = new THREE.Mesh(boltGeo, boltMat);
    boltGroup.add(boltMesh);
    boltGroup.position.set(targetX, yBase, 0);
    this.scene.add(boltGroup);

    soundEngine.playLightningWarning();

    this.lightningEvents.push({
      id: `bolt_${Date.now()}_${Math.random()}`,
      x: targetX,
      yBase,
      timer: 1.2,
      strikeDuration: 0.32,
      warningBeam,
      boltGroup,
      struck: false,
    });
  }

  private spawnBurst(x: number, y: number, colorHex: number, count = 10): void {
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 1,
    });
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(this.burstGeo, mat);
      m.position.set(x, y, 0);
      this.scene.add(m);
      const angle = (i / count) * Math.PI * 2 + Math.random() * 0.4;
      const speed = 2.5 + Math.random() * 4.0;
      this.bursts.push({
        mesh: m,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed + 1.5,
        vz: (Math.random() - 0.5) * 2.5,
        life: 0.45,
        maxLife: 0.45,
      });
    }
  }

  private updateAtmosphere(altitude: number, delta: number): void {
    // Interpolate sky colors smoothly across atmospheric zones, respecting selected WorldTheme in Lower Sky
    const zones = ATMOSPHERIC_ZONES.map((z, idx) =>
      idx === 0 ? getZoneForAltitude(0, this.currentWorld) : z,
    );
    let low = zones[0];
    let high = zones[zones.length - 1];
    for (let i = 0; i < zones.length - 1; i++) {
      if (
        altitude >= zones[i].minAltitude &&
        altitude < zones[i + 1].minAltitude
      ) {
        low = zones[i];
        high = zones[i + 1];
        break;
      }
    }
    if (altitude >= high.minAltitude) {
      low = high;
    }
    const span = Math.max(1, high.minAltitude - low.minAltitude);
    const t =
      low === high
        ? 1
        : THREE.MathUtils.clamp((altitude - low.minAltitude) / span, 0, 1);

    _bgTop.set(low.skyTop).lerp(_targetCol.set(high.skyTop), t);
    _bgBot.set(low.skyBottom).lerp(_targetCol.set(high.skyBottom), t);
    _fogCol.set(low.fogColor).lerp(_targetCol.set(high.fogColor), t);

    this.skyMat.uniforms.topColor.value.copy(_bgTop);
    this.skyMat.uniforms.bottomColor.value.copy(_bgBot);
    this.skyMat.uniforms.flash.value = this.flashIntensity;
    this.flashIntensity = Math.max(0, this.flashIntensity - delta * 3.8);

    (this.scene.background as THREE.Color).copy(_fogCol);
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(_fogCol);
      this.scene.fog.density = THREE.MathUtils.lerp(
        low.fogDensity,
        high.fogDensity,
        t,
      );
    }

    // Starfield fades in above 750m
    const starAlpha = THREE.MathUtils.clamp((altitude - 700) / 550, 0, 0.95);
    this.starMat.opacity = starAlpha;
    this.starField.position.y = this.camera.position.y;

    // Aurora ribbons visible between 800m and 1750m
    const auroraVis =
      altitude > 750 && altitude < 1850
        ? Math.sin(
            THREE.MathUtils.clamp((altitude - 750) / 1100, 0, 1) * Math.PI,
          ) * 0.28
        : 0;
    this.auroraGroup.position.y = this.camera.position.y;
    this.auroraGroup.children.forEach((child, idx) => {
      const mesh = child as THREE.Mesh;
      (mesh.material as THREE.MeshBasicMaterial).opacity = auroraVis;
      mesh.position.x =
        Math.sin(this.clock.elapsedTime * 0.4 + idx) * 2.5 + (idx - 1) * 4;
    });

    // Weather particles
    const zone = getZoneForAltitude(altitude, this.currentWorld);
    if (zone.weatherType === 'rain') {
      this.weatherMat.color.setHex(0x93c5fd);
      this.weatherMat.size = 0.14;
      this.weatherMat.opacity = 0.72;
    } else if (zone.weatherType === 'hail') {
      this.weatherMat.color.setHex(0xe0f2fe);
      this.weatherMat.size = 0.16;
      this.weatherMat.opacity = 0.8;
    } else if (zone.weatherType === 'nebula') {
      this.weatherMat.color.setHex(0xf0abfc);
      this.weatherMat.size = 0.15;
      this.weatherMat.opacity = 0.85;
    } else if (zone.weatherType === 'stars') {
      this.weatherMat.color.setHex(0xbae6fd);
      this.weatherMat.size = 0.1;
      this.weatherMat.opacity = 0.65;
    } else {
      this.weatherMat.color.set(this.currentWorld.weatherColor);
      this.weatherMat.size = this.currentWorld.id === 'frosty' ? 0.14 : 0.11;
      this.weatherMat.opacity = 0.62;
    }

    const fallSpeed =
      zone.weatherType === 'rain'
        ? 18
        : zone.weatherType === 'hail'
          ? 14
          : 2.8;
    const camY = this.camera.position.y;
    const pos = this.weatherPositions;
    for (let i = 0; i < pos.length; i += 3) {
      pos[i] += this.windState.strength * 2.4 * delta;
      pos[i + 1] -= fallSpeed * delta;
      if (pos[i + 1] < camY - 10) pos[i + 1] = camY + 10;
      if (pos[i + 1] > camY + 10) pos[i + 1] = camY - 10;
      if (pos[i] > 9) pos[i] = -9;
      if (pos[i] < -9) pos[i] = 9;
    }
    this.weatherPoints.geometry.attributes.position.needsUpdate = true;

    // Recycle drifting ambient clouds up with camera (clouds vanish above Cloud Ceiling)
    this.cloudsGroup.children.forEach((c) => {
      const speed = (c.userData.speed as number) || 0.4;
      c.position.x += (speed + this.windState.strength * 0.8) * delta;
      if (c.position.x > 16) c.position.x = -16;
      if (c.position.x < -16) c.position.x = 16;
      if (c.position.y < camY - 16 && altitude < CLOUD_CEILING_ALTITUDE + 120) {
        c.position.y = camY + 24 + Math.random() * 14;
      }
      c.visible = altitude < CLOUD_CEILING_ALTITUDE + 160;
    });

    // Solar System planets floating smoothly in space backdrop
    for (const p of this.solarPlanets) {
      const distY = Math.abs(p.mesh.position.y - camY);
      p.mesh.visible = distY < 95;
      if (p.mesh.visible) {
        p.mesh.rotation.y += p.spinSpeed * delta;
      }
      if (
        this.phase === 'playing' &&
        !this.isAbducting &&
        !this.isDying &&
        altitude >= p.altitude - 15 &&
        !this.announcedPlanetIds.has(p.id)
      ) {
        this.announcedPlanetIds.add(p.id);
        this.fishToast = `Passing ${p.name}!`;
        this.fishToastTimer = 2.4;
        this.emitHud();
      }
    }
  }

  private startLoop(): void {
    const tick = () => {
      if (this.disposed) return;
      const rawDelta = this.clock.getDelta();
      const delta = Math.min(rawDelta, 0.05);
      const elapsed = this.clock.elapsedTime;

      if (this.phase === 'menu') {
        this.stepMenuIdle(elapsed, delta);
      } else if (this.phase === 'playing') {
        if (this.isAbducting) {
          this.stepAbduction(elapsed, delta);
        } else if (this.isDying) {
          this.stepDying(elapsed, delta);
        } else {
          this.stepGameplay(elapsed, delta);
        }
      }

      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.afterDraw(tick);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private stepMenuIdle(elapsed: number, delta: number): void {
    this.cameraOrbitAngle += delta * 0.35;
    const camX = Math.sin(this.cameraOrbitAngle) * 2.2;
    const camZ = 5.4 + Math.cos(this.cameraOrbitAngle) * 0.8;
    this.camera.position.set(
      THREE.MathUtils.damp(this.camera.position.x, camX, 4, delta),
      THREE.MathUtils.damp(this.camera.position.y, 1.85, 4, delta),
      THREE.MathUtils.damp(this.camera.position.z, camZ, 4, delta),
    );
    this.camera.lookAt(0, 0.85, 0);

    // Cheerful idle bounce on launchpad
    const hop = Math.abs(Math.sin(elapsed * 2.8)) * 0.22;
    this.catRig.root.position.set(0, 0.16 + hop, 0);
    this.catRig.root.rotation.y = Math.sin(elapsed * 0.7) * 0.35;
    this.contactShadow.visible = true;
    const shadowScale = 1 - hop * 0.6;
    this.contactShadow.scale.setScalar(shadowScale);

    animateCatRig(this.catRig, {
      elapsed,
      delta,
      vy: 0,
      vx: 0,
      squash: 0,
      rocketActive: false,
      shieldActive: false,
      isMenuIdle: true,
    });
    this.updateAtmosphere(0, delta);
  }

  private stepGameplay(elapsed: number, delta: number): void {
    const altitude = Math.max(0, Math.floor(this.maxWorldY * ALTITUDE_SCALE));
    const zone = getZoneForAltitude(altitude, this.currentWorld);
    const difficulty = THREE.MathUtils.clamp(altitude / 3200, 0, 1);

    if (this.fishToastTimer > 0) {
      this.fishToastTimer -= delta;
      if (this.fishToastTimer <= 0) {
        this.fishToast = null;
      }
    }

    // 1. Horizontal Input (Tilt + Touch Drag + Keyboard)
    let inputX = 0;
    if (this.keys.left) inputX -= 1;
    if (this.keys.right) inputX += 1;
    if (this.pointerActive && Math.abs(this.pointerSteer) > 0.02) {
      inputX = this.pointerSteer;
    } else if (Math.abs(this.tiltSteer) > 0.02) {
      inputX = this.tiltSteer;
    }
    inputX = THREE.MathUtils.clamp(inputX, -1.25, 1.25);

    const targetVx = inputX * 8.6;
    this.catVx = THREE.MathUtils.damp(this.catVx, targetVx, 11, delta);

    // Apply active Wind Gust force (unless Rocket Boots blast through!)
    if (this.windState.active && this.rocketBootsRemaining <= 0) {
      this.catVx += this.windState.strength * 4.8 * delta;
    }

    this.catX += this.catVx * delta;
    if (this.catX < -PLAYFIELD_HALF_WIDTH) {
      this.catX = -PLAYFIELD_HALF_WIDTH;
      this.catVx = Math.max(0, this.catVx * -0.25);
    } else if (this.catX > PLAYFIELD_HALF_WIDTH) {
      this.catX = PLAYFIELD_HALF_WIDTH;
      this.catVx = Math.min(0, this.catVx * -0.25);
    }

    // 2. Vertical Physics & Power-Up Timers
    if (this.invulnTimer > 0) this.invulnTimer -= delta;
    if (this.magnetRemaining > 0) {
      this.magnetRemaining = Math.max(0, this.magnetRemaining - delta);
    }
    if (this.shieldRemaining > 0) {
      this.shieldRemaining = Math.max(0, this.shieldRemaining - delta);
    }

    if (this.rocketBootsRemaining > 0) {
      this.rocketBootsRemaining = Math.max(0, this.rocketBootsRemaining - delta);
      this.catVy = THREE.MathUtils.damp(this.catVy, ROCKET_VY, 10, delta);
      if (this.rocketBootsRemaining <= 0) {
        soundEngine.stopThruster();
      }
    } else {
      this.catVy -= GRAVITY * zone.gravityScale * delta;
    }

    const prevY = this.catY;
    this.catY += this.catVy * delta;
    this.catSquash = Math.max(0, this.catSquash - delta * 4.2);

    // Ground floor bounce while still near ground
    if (this.maxWorldY < 10 && this.catY <= 0.16 && this.catVy < 0) {
      this.catY = 0.16;
      this.catVy = JUMP_VY * 1.05;
      this.catSquash = 0.7;
      soundEngine.playJump(1);
    }

    // 3. Platform Updates & Landing Collisions (only when falling!)
    for (let i = this.platforms.length - 1; i >= 0; i--) {
      const p = this.platforms[i];

      if (p.kind === 'moving' && !p.broken) {
        p.x = p.baseX + Math.sin(elapsed * p.moveSpeed + p.movePhase) * p.moveAmp;
        p.x = THREE.MathUtils.clamp(
          p.x,
          -PLAYFIELD_HALF_WIDTH + p.width * 0.5,
          PLAYFIELD_HALF_WIDTH - p.width * 0.5,
        );
        p.group.position.x = p.x;
      }

      if (p.broken) {
        p.fallVy -= 22 * delta;
        p.y += p.fallVy * delta;
        p.group.position.y = p.y;
        p.group.rotation.z += delta * 1.8;
      }

      if (p.springPad && p.springBounce > 0) {
        p.springBounce = Math.max(0, p.springBounce - delta * 4);
        p.springPad.position.y = 0.2 + p.springBounce * 0.22;
      }

      // Check one-way landing
      if (
        !p.broken &&
        this.catVy <= 0 &&
        prevY >= p.y - 0.18 &&
        this.catY <= p.y + 0.18 &&
        Math.abs(this.catX - p.x) <= p.width * 0.5 + 0.34
      ) {
        this.catY = p.y;
        if (p.kind === 'spring') {
          this.catVy = SPRING_VY;
          this.catSquash = 0.9;
          p.springBounce = 1;
          this.combo += 2;
          soundEngine.playSpring();
          this.spawnBurst(this.catX, this.catY, 0xef4444, 10);
        } else {
          this.catVy = JUMP_VY;
          this.catSquash = 0.65;
          this.combo = Math.min(this.combo + 1, 15);
          soundEngine.playJump(this.combo);
          this.spawnBurst(this.catX, this.catY, 0xf8fafc, 6);
        }

        if (p.kind === 'fragile') {
          p.broken = true;
          this.spawnBurst(p.x, p.y, 0xfda4af, 8);
        }
      }

      // Cull platforms well below climb floor
      if (p.y < this.maxWorldY - 18) {
        this.scene.remove(p.group);
        this.platforms.splice(i, 1);
      }
    }

    // Track highest altitude & generate new sky segments ahead
    if (this.catY > this.maxWorldY) {
      this.maxWorldY = this.catY;
    }
    if (this.maxWorldY + 34 > this.highestSpawnedY) {
      this.generatePlatformsUpTo(this.maxWorldY + 46);
    }

    // 4. Coins Collection (with Magnet Pull)
    for (let i = this.coins.length - 1; i >= 0; i--) {
      const c = this.coins[i];
      if (!c.collected) {
        c.mesh.rotation.y = elapsed * 3.2 + c.spinPhase;
        c.mesh.position.y = c.y + Math.sin(elapsed * 3.5 + c.spinPhase) * 0.1;

        const dx = this.catX - c.x;
        const dy = this.catY + 0.5 - c.y;
        const dist = Math.hypot(dx, dy);

        if (this.magnetRemaining > 0 && dist < 5.5 && dist > 0.05) {
          const pull = 12 * delta;
          c.x += (dx / dist) * pull;
          c.y += (dy / dist) * pull;
          c.mesh.position.set(c.x, c.y, 0);
        }

        if (dist < 0.85) {
          c.collected = true;
          this.runCoins += 1;
          soundEngine.playCoin();
          this.spawnBurst(c.x, c.y, 0xfbbf24, 8);
          this.scene.remove(c.mesh);
          this.coins.splice(i, 1);
          continue;
        }
      }
      if (c.y < this.maxWorldY - 18) {
        this.scene.remove(c.mesh);
        this.coins.splice(i, 1);
      }
    }

    // 5. Power-Ups Collection
    for (let i = this.powerUps.length - 1; i >= 0; i--) {
      const pu = this.powerUps[i];
      pu.group.rotation.y = elapsed * 2.2 + pu.bobPhase;
      pu.group.position.y = pu.y + Math.sin(elapsed * 2.8 + pu.bobPhase) * 0.14;

      const dist = Math.hypot(this.catX - pu.x, this.catY + 0.5 - pu.y);
      if (dist < 0.98) {
        if (pu.type === 'rocket_boots') {
          this.rocketBootsRemaining = this.rocketBootsMax;
          soundEngine.playPowerUp();
          soundEngine.startThruster();
          this.spawnBurst(pu.x, pu.y, 0xef4444, 14);
        } else if (pu.type === 'shield') {
          this.shieldRemaining = this.shieldMax;
          soundEngine.playPowerUp();
          this.spawnBurst(pu.x, pu.y, 0x38bdf8, 12);
          this.emitHud();
        } else if (pu.type === 'fish') {
          if (this.lives < this.maxLives) {
            this.lives = Math.min(this.maxLives, this.lives + 1);
            this.fishToast = '+1 Life! Yummy Fish';
          } else {
            this.runCoins += 5;
            this.fishToast = 'Full 9 Lives! +5 Coins';
          }
          this.fishToastTimer = 2.0;
          soundEngine.playFishPickup();
          this.spawnBurst(pu.x, pu.y, 0xfb7185, 14);
          this.emitHud();
        } else if (pu.type === 'magnet') {
          this.magnetRemaining = this.magnetMax;
          soundEngine.playPowerUp();
          this.spawnBurst(pu.x, pu.y, 0xfacc15, 12);
        }
        this.scene.remove(pu.group);
        this.powerUps.splice(i, 1);
        continue;
      }

      if (pu.y < this.maxWorldY - 18) {
        this.scene.remove(pu.group);
        this.powerUps.splice(i, 1);
      }
    }

    // 6. Wind Gusts (Zone 2+ / altitude >= 140m)
    if (altitude >= 140) {
      if (this.windState.active) {
        this.windTimer -= delta;
        if (this.windTimer <= 0) {
          this.windState = { active: false, strength: 0, direction: 0 };
          this.windCooldown = Math.max(4.5, 10 - difficulty * 4.5);
        }
      } else {
        this.windCooldown -= delta;
        if (this.windCooldown <= 0) {
          const dir: -1 | 1 = Math.random() < 0.5 ? -1 : 1;
          const mag = 0.75 + difficulty * 0.95;
          this.windState = {
            active: true,
            strength: dir * mag,
            direction: dir,
          };
          this.windTimer = 4.2 + Math.random() * 1.5;
        }
      }
    }

    // Animate 3D Wind Streaks
    this.windStreakMat.opacity = this.windState.active ? 0.55 : 0;
    for (const s of this.windStreaks) {
      s.visible = this.windState.active;
      if (this.windState.active) {
        s.position.x += this.windState.strength * 22 * delta;
        if (s.position.x > 8) s.position.x = -8;
        if (s.position.x < -8) s.position.x = 8;
        if (Math.abs(s.position.y - this.camera.position.y) > 8) {
          s.position.y = this.camera.position.y + (Math.random() - 0.5) * 12;
        }
      }
    }

    // 7. Lightning Strikes (ONLY inside the clouds/storm; stops above CLOUD_CEILING_ALTITUDE)
    if (altitude >= 260 && altitude < CLOUD_CEILING_ALTITUDE) {
      this.lightningCooldown -= delta;
      if (this.lightningCooldown <= 0) {
        this.triggerLightningStrike();
        this.lightningCooldown = Math.max(3.2, 7.5 - difficulty * 4.0);
      }
    }

    for (let i = this.lightningEvents.length - 1; i >= 0; i--) {
      const l = this.lightningEvents[i];
      const camY = this.camera.position.y;
      l.warningBeam.position.y = camY;
      l.boltGroup.position.y = camY;

      if (l.timer > 0) {
        if (altitude >= CLOUD_CEILING_ALTITUDE) {
          // Above the clouds: abort pending lightning cleanly
          this.scene.remove(l.warningBeam);
          this.scene.remove(l.boltGroup);
          this.lightningEvents.splice(i, 1);
          continue;
        }
        l.timer -= delta;
        const beamMat = l.warningBeam.material as THREE.MeshBasicMaterial;
        beamMat.opacity = 0.16 + Math.abs(Math.sin(elapsed * 22)) * 0.28;
        if (l.timer <= 0) {
          l.warningBeam.visible = false;
          l.boltGroup.visible = true;
          l.struck = true;
          this.flashIntensity = 0.55;
          soundEngine.playThunderStrike();
        }
      } else {
        l.strikeDuration -= delta;
        // Check hit against cat
        if (
          l.struck &&
          this.rocketBootsRemaining <= 0 &&
          this.invulnTimer <= 0 &&
          Math.abs(this.catX - l.x) < 0.72
        ) {
          if (this.consumeShieldOrEnd('lightning')) return;
        }

        if (l.strikeDuration <= 0) {
          this.scene.remove(l.warningBeam);
          this.scene.remove(l.boltGroup);
          this.lightningEvents.splice(i, 1);
        }
      }
    }

    // 8. Falling Flaming Meteors (begin falling right above the clouds >= CLOUD_CEILING_ALTITUDE)
    if (
      altitude >= CLOUD_CEILING_ALTITUDE &&
      this.hazards.filter((hz) => hz.kind === 'meteor').length < 3 &&
      Math.random() < (0.15 + difficulty * 0.24) * delta
    ) {
      const mx = (Math.random() - 0.5) * (PLAYFIELD_HALF_WIDTH * 1.75);
      this.spawnHazard('meteor', mx, this.camera.position.y + 10.6, difficulty);
    }

    // Update Physical Hazards & Collisions
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const h = this.hazards[i];
      if (h.kind === 'mine') {
        h.x = h.baseX + Math.sin(elapsed * h.moveSpeed + h.phase) * h.moveAmp;
        h.group.position.x = h.x;
        h.group.rotation.y += delta * 1.8;
        h.group.rotation.x += delta * 1.1;
      } else if (h.kind === 'cucumber') {
        h.x = h.baseX + Math.sin(elapsed * h.moveSpeed + h.phase) * h.moveAmp;
        h.group.position.x = h.x;
        h.group.rotation.y += delta * 2.1;
        h.group.rotation.z = Math.sin(elapsed * 3.2 + h.phase) * 0.14;
      } else if (h.kind === 'meteor') {
        const angle = Math.atan2(-h.vy, -h.vx) - Math.PI * 0.5;
        h.group.rotation.z = angle;

        if (h.warningTime > 0) {
          h.warningTime -= delta;
          h.x = h.baseX;
          h.y = this.camera.position.y + 10.2;
          h.group.position.set(h.x, h.y, 0);

          if (h.warningBeam) {
            const speed = Math.hypot(h.vx, h.vy) || 1;
            const ux = h.vx / speed;
            const uy = h.vy / speed;
            h.warningBeam.position.set(h.x + ux * 12, h.y + uy * 12, -0.18);
            const beamMat = h.warningBeam.material as THREE.MeshBasicMaterial;
            beamMat.opacity = 0.14 + Math.abs(Math.sin(elapsed * 18)) * 0.24;
          }

          if (h.warningTime <= 0) {
            h.active = true;
            if (h.warningBeam) {
              this.scene.remove(h.warningBeam);
              h.warningBeam.geometry.dispose();
              (h.warningBeam.material as THREE.Material).dispose();
              h.warningBeam = undefined;
            }
          }
        } else {
          h.x += h.vx * delta;
          h.y += h.vy * delta;
          h.group.position.set(h.x, h.y, 0);
          const rock = h.group.getObjectByName('meteor_rock');
          if (rock) {
            rock.rotation.y += delta * 3.5;
            rock.rotation.x += delta * 2.2;
          }
        }
      } else if (h.kind === 'vortex') {
        h.group.rotation.z += delta * 4.6;
        const dx = h.x - this.catX;
        const dy = h.y - (this.catY + 0.5);
        const pullDist = Math.hypot(dx, dy);
        if (pullDist < 4.2 && pullDist > 0.3 && this.rocketBootsRemaining <= 0) {
          this.catVx += (dx / pullDist) * 7.5 * delta;
        }
      }

      if (
        h.active &&
        this.rocketBootsRemaining <= 0 &&
        this.invulnTimer <= 0
      ) {
        const dist = Math.hypot(this.catX - h.x, this.catY + 0.5 - h.y);
        if (dist < h.radius + 0.38) {
          if (this.consumeShieldOrEnd('hazard')) return;
        }
      }

      if (h.y < this.maxWorldY - 18) {
        this.scene.remove(h.group);
        if (h.warningBeam) {
          this.scene.remove(h.warningBeam);
          h.warningBeam.geometry.dispose();
          (h.warningBeam.material as THREE.Material).dispose();
        }
        this.hazards.splice(i, 1);
      }
    }

    // 9. Particle Bursts
    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const b = this.bursts[i];
      b.life -= delta;
      b.mesh.position.x += b.vx * delta;
      b.mesh.position.y += b.vy * delta;
      b.mesh.position.z += b.vz * delta;
      b.vy -= 12 * delta;
      const s = Math.max(0.01, b.life / b.maxLife);
      b.mesh.scale.setScalar(s);
      if (b.life <= 0) {
        this.scene.remove(b.mesh);
        this.bursts.splice(i, 1);
      }
    }

    // 10. Cat Transform, Ground Shadow, Camera Follow & Fall Check
    this.catRig.root.position.set(this.catX, this.catY, 0);
    this.contactShadow.visible = this.catY < 6.5;
    if (this.contactShadow.visible) {
      this.contactShadow.position.x = this.catX;
      const sc = THREE.MathUtils.clamp(1.1 - this.catY * 0.14, 0.25, 1.1);
      this.contactShadow.scale.setScalar(sc);
      (this.contactShadow.material as THREE.MeshBasicMaterial).opacity =
        0.48 * sc;
    }

    this.catRig.root.visible =
      this.invulnTimer > 0 && this.shieldRemaining <= 0
        ? Math.floor(elapsed * 18) % 2 === 0
        : true;

    animateCatRig(this.catRig, {
      elapsed,
      delta,
      vy: this.catVy,
      vx: this.catVx,
      squash: this.catSquash,
      rocketActive: this.rocketBootsRemaining > 0,
      shieldActive: this.shieldRemaining > 0,
      isMenuIdle: false,
    });

    // Keep camera centered directly on the cat in both X and Y
    const targetCamY = Math.max(1.2, this.catY + 0.55);
    const targetCamX = this.catX;
    this.camera.position.y = THREE.MathUtils.damp(
      this.camera.position.y,
      targetCamY,
      14,
      delta,
    );
    this.camera.position.x = THREE.MathUtils.damp(
      this.camera.position.x,
      targetCamX,
      14,
      delta,
    );
    const targetCamZ = this.rocketBootsRemaining > 0 ? 12.6 : 11.4;
    this.camera.position.z = THREE.MathUtils.damp(
      this.camera.position.z,
      targetCamZ,
      4.5,
      delta,
    );
    this.camera.lookAt(
      this.camera.position.x,
      this.camera.position.y,
      0,
    );

    const targetFov = this.rocketBootsRemaining > 0 ? 64 : 56;
    if (Math.abs(this.camera.fov - targetFov) > 0.1) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 5, delta);
      this.camera.updateProjectionMatrix();
    }

    // Keep keyLight & skyDome centered around camera Y
    this.keyLight.position.set(7, this.camera.position.y + 12, 9);
    this.keyLight.target.position.set(0, this.camera.position.y, 0);
    this.skyDome.position.copy(this.camera.position);

    this.updateAtmosphere(altitude, delta);

    // Check Past-Pluto Alien Spaceship Pickup!
    const currentAlt = Math.max(0, Math.floor(this.maxWorldY * ALTITUDE_SCALE));
    if (currentAlt >= PLUTO_ABDUCTION_ALTITUDE) {
      this.beginAbductionSequence();
      return;
    }

    // Check Fall well below highest climbed platforms
    if (this.maxWorldY > 10 && this.catY < this.maxWorldY - 12.5) {
      this.beginDeathSequence('fall');
      return;
    }

    // Emit HUD snapshot ~15x/sec so React never bottlenecks WebGL
    this.hudEmitAccum += delta;
    if (this.hudEmitAccum >= 0.065) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  private consumeShieldOrEnd(cause: 'lightning' | 'hazard'): boolean {
    if (this.shieldRemaining > 0) {
      // Timed shield deflects hits for its remaining duration!
      this.invulnTimer = 0.75;
      soundEngine.playShieldPop();
      this.spawnBurst(this.catX, this.catY + 0.5, 0x38bdf8, 14);
      this.emitHud();
      return false;
    }

    if (this.lives > 1) {
      this.lives -= 1;
      this.invulnTimer = 1.8;
      this.catVy = Math.max(this.catVy, 12.5);
      soundEngine.playLifeLost();
      this.spawnBurst(
        this.catX,
        this.catY + 0.5,
        cause === 'lightning' ? 0xfef08a : 0xf43f5e,
        14,
      );
      if (cause === 'lightning') {
        this.flashIntensity = 0.45;
      }
      this.emitHud();
      return false;
    }

    this.lives = 0;
    this.catRig.root.visible = true;
    this.emitHud();
    this.beginDeathSequence(cause);
    return true;
  }

  private beginDeathSequence(cause: 'fall' | 'lightning' | 'hazard'): void {
    if (this.isDying) return;
    this.isDying = true;
    this.dyingCause = cause;
    this.dyingTimer = 1.0;
    this.lives = 0;
    this.catRig.root.visible = true;
    this.rocketBootsRemaining = 0;
    this.magnetRemaining = 0;
    this.shieldRemaining = 0;

    soundEngine.playCatScream(cause);

    if (cause === 'lightning') {
      this.flashIntensity = 0.7;
      this.catVy = 7.5;
      this.catVx = (this.catX >= 0 ? -1 : 1) * 4.2;
      this.spawnBurst(this.catX, this.catY + 0.5, 0xfef08a, 18);
    } else if (cause === 'hazard') {
      this.catVy = 7.2;
      this.catVx = (this.catX >= 0 ? -1 : 1) * 4.5;
      this.spawnBurst(this.catX, this.catY + 0.5, 0xef4444, 16);
    } else {
      this.catVy = Math.min(this.catVy, -5.5);
      this.spawnBurst(this.catX, this.catY + 0.4, 0xf8fafc, 12);
    }
  }

  private stepDying(elapsed: number, delta: number): void {
    this.dyingTimer -= delta;
    this.catVy -= GRAVITY * 0.9 * delta;
    this.catX = THREE.MathUtils.clamp(
      this.catX + this.catVx * delta,
      -PLAYFIELD_HALF_WIDTH,
      PLAYFIELD_HALF_WIDTH,
    );
    this.catY += this.catVy * delta;

    this.catRig.root.position.set(this.catX, this.catY, 0);
    animateCatRig(this.catRig, {
      elapsed,
      delta,
      vy: this.catVy,
      vx: this.catVx,
      squash: 0,
      rocketActive: false,
      shieldActive: false,
      isMenuIdle: false,
      isDying: true,
    });

    // Update particle bursts during fall
    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const b = this.bursts[i];
      b.life -= delta;
      b.mesh.position.x += b.vx * delta;
      b.mesh.position.y += b.vy * delta;
      b.mesh.position.z += b.vz * delta;
      b.vy -= 12 * delta;
      b.mesh.scale.setScalar(Math.max(0.01, b.life / b.maxLife));
      if (b.life <= 0) {
        this.scene.remove(b.mesh);
        this.bursts.splice(i, 1);
      }
    }

    // Gently track downward so player sees the cat tumble
    const targetCamY = Math.max(2.0, this.catY + 2.8);
    this.camera.position.y = THREE.MathUtils.damp(
      this.camera.position.y,
      targetCamY,
      5.5,
      delta,
    );
    this.camera.lookAt(
      this.camera.position.x * 0.75,
      this.camera.position.y - 0.5,
      0,
    );
    this.skyDome.position.copy(this.camera.position);

    const altitude = Math.max(0, Math.floor(this.maxWorldY * ALTITUDE_SCALE));
    this.updateAtmosphere(altitude, delta);

    if (this.dyingTimer <= 0) {
      this.isDying = false;
      this.finishRun(this.dyingCause);
    }
  }

  private beginAbductionSequence(): void {
    if (this.isAbducting || this.isDying) return;
    this.isAbducting = true;
    this.abductionTimer = 2.6;
    this.abductionStartY = this.catY;
    this.rocketBootsRemaining = 0;
    this.magnetRemaining = 0;
    this.shieldRemaining = 0;
    this.windState = { active: false, strength: 0, direction: 0 };
    this.catRig.root.visible = true;
    this.fishToast = 'UFO Tractor Beam Locked!';
    this.fishToastTimer = 2.6;

    this.ufoRig.root.visible = true;
    this.ufoRig.beam.visible = true;
    this.ufoRig.root.position.set(this.catX, this.catY + 9.0, 0);
    soundEngine.playUfoAbduction();
    this.spawnBurst(this.catX, this.catY + 0.5, 0x4ade80, 18);
    this.emitHud();
  }

  private stepAbduction(elapsed: number, delta: number): void {
    this.abductionTimer -= delta;
    const progress = THREE.MathUtils.clamp(1 - this.abductionTimer / 2.6, 0, 1);

    // UFO swoops cleanly above the cat and hovers with glowing tractor beam
    const targetUfoY = this.abductionStartY + 4.4;
    this.ufoRig.root.position.x = THREE.MathUtils.damp(
      this.ufoRig.root.position.x,
      this.catX,
      6,
      delta,
    );
    this.ufoRig.root.position.y = THREE.MathUtils.damp(
      this.ufoRig.root.position.y,
      targetUfoY,
      5,
      delta,
    );
    this.ufoRig.saucer.rotation.y += delta * 2.6;
    this.ufoRig.lights.forEach((bulb, idx) => {
      const active = Math.floor(elapsed * 8 + idx) % 2 === 0;
      (bulb.material as THREE.MeshBasicMaterial).color.setHex(
        active ? 0x4ade80 : 0xfacc15,
      );
    });
    const beamMat = this.ufoRig.beam.material as THREE.MeshBasicMaterial;
    beamMat.opacity = 0.28 + Math.sin(elapsed * 12) * 0.1;

    // Levitate the cat smoothly up into the UFO belly!
    const liftT = THREE.MathUtils.smoothstep(progress, 0.12, 0.95);
    this.catY = THREE.MathUtils.lerp(
      this.abductionStartY,
      targetUfoY - 0.35,
      liftT,
    );
    this.catRig.root.position.set(this.catX, this.catY, 0);
    this.catRig.root.rotation.y += delta * 4.5;
    const shrink =
      progress > 0.72
        ? THREE.MathUtils.lerp(1, 0.08, (progress - 0.72) / 0.28)
        : 1;
    this.catRig.root.scale.setScalar(shrink);

    animateCatRig(this.catRig, {
      elapsed,
      delta,
      vy: 4,
      vx: 0,
      squash: 0,
      rocketActive: false,
      shieldActive: false,
      isMenuIdle: true,
    });

    const targetCamY = this.abductionStartY + 2.2;
    this.camera.position.y = THREE.MathUtils.damp(
      this.camera.position.y,
      targetCamY,
      5,
      delta,
    );
    this.camera.position.x = THREE.MathUtils.damp(
      this.camera.position.x,
      this.catX,
      6,
      delta,
    );
    this.camera.lookAt(
      this.camera.position.x,
      this.camera.position.y,
      0,
    );
    this.skyDome.position.copy(this.camera.position);

    const altitude = Math.max(0, Math.floor(this.maxWorldY * ALTITUDE_SCALE));
    this.updateAtmosphere(altitude, delta);

    if (this.abductionTimer <= 0) {
      this.isAbducting = false;
      this.ufoRig.root.visible = false;
      this.ufoRig.beam.visible = false;
      this.catRig.root.scale.setScalar(1);
      this.finishRun('abducted', 'alien_cat');
    }
  }

  private finishRun(
    endedBy: 'fall' | 'lightning' | 'hazard' | 'abducted',
    unlockedSecretSkin?: SkinId,
  ): void {
    this.phase = 'gameover';
    if (endedBy !== 'abducted') {
      soundEngine.playGameOver();
    } else {
      soundEngine.playPowerUp();
    }
    const altitude = Math.max(0, Math.floor(this.maxWorldY * ALTITUDE_SCALE));
    const zone = getZoneForAltitude(altitude, this.currentWorld);
    const isNewBest = altitude > this.bestAltitudeRef;
    if (isNewBest) this.bestAltitudeRef = altitude;

    this.emitHud();
    this.callbacks.onGameOver({
      altitude,
      coinsEarned: this.runCoins,
      zone,
      isNewBest,
      endedBy,
      unlockedSecretSkin,
    });
  }

  private emitHud(): void {
    const altitude = Math.max(0, Math.floor(this.maxWorldY * ALTITUDE_SCALE));
    const zone = getZoneForAltitude(altitude, this.currentWorld);

    const warnings: IncomingWarning[] = [];
    for (const l of this.lightningEvents) {
      if (l.timer > 0) {
        warnings.push({
          id: l.id,
          type: 'lightning',
          normalizedX: THREE.MathUtils.clamp(l.x / PLAYFIELD_HALF_WIDTH, -1, 1),
        });
      }
    }
    for (const h of this.hazards) {
      if (h.kind === 'meteor' && h.warningTime > 0) {
        warnings.push({
          id: `m_${h.x.toFixed(1)}_${h.y.toFixed(1)}`,
          type: 'meteor',
          normalizedX: THREE.MathUtils.clamp(h.x / PLAYFIELD_HALF_WIDTH, -1, 1),
        });
      }
    }

    this.callbacks.onHudUpdate({
      altitude,
      runCoins: this.runCoins,
      lives: this.lives,
      maxLives: this.maxLives,
      zone,
      powerUps: {
        rocketBootsRemaining: this.rocketBootsRemaining,
        rocketBootsMax: this.rocketBootsMax,
        magnetRemaining: this.magnetRemaining,
        magnetMax: this.magnetMax,
        hasShield: this.shieldRemaining > 0,
        shieldRemaining: this.shieldRemaining,
        shieldMax: this.shieldMax,
      },
      wind: { ...this.windState },
      warnings,
      combo: this.combo,
      fishToast: this.fishToast,
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);

    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('deviceorientation', this.handleDeviceOrientation);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    window.removeEventListener('pointercancel', this.handlePointerUp);

    const canvas = this.renderer.domElement;
    canvas.removeEventListener('pointerdown', this.handlePointerDown);
    canvas.removeEventListener('webglcontextlost', this.handleContextLost);

    this.clearDynamicObjects();
    disposeObjectChildren(this.solarSystemGroup);
    this.ufoRig.dispose();
    this.catRig.dispose();
    this.coinGeo.dispose();
    this.coinMat.dispose();
    this.burstGeo.dispose();
    this.windStreakGeo.dispose();
    this.windStreakMat.dispose();
    this.renderer.dispose();
    if (canvas.parentElement === this.container) {
      this.container.removeChild(canvas);
    }
  }
}
