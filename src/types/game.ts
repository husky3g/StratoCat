export type SkinId =
  | 'ginger_tabby'
  | 'orange_cat'
  | 'black_cat'
  | 'white_cat'
  | 'tuxedo'
  | 'evil_jerry'
  | 'sphynx_cat'
  | 'siamese_cloud'
  | 'strawberry_milk'
  | 'mint_matcha'
  | 'calico_comet'
  | 'cyber_meow'
  | 'astro_kitty'
  | 'solar_lynx'
  | 'cosmic_nebula'
  | 'alien_cat';

export type SkinAccessory =
  | 'collar_only'
  | 'bell_collar'
  | 'bow_tie'
  | 'scarf';

export type AccessoryId =
  | 'none'
  | 'party_cone'
  | 'propeller_cap'
  | 'pilot_goggles'
  | 'plunger_hat'
  | 'poop_hat'
  | 'traffic_cone'
  | 'ice_cream_hat'
  | 'duck_hat'
  | 'tinfoil_hat'
  | 'banana_suit'
  | 'angel_wings'
  | 'bat_wings'
  | 'witch_hat'
  | 'chef_hat'
  | 'cyber_visor'
  | 'knight_helmet'
  | 'top_hat'
  | 'astro_dome'
  | 'solar_crown'
  | 'royal_crown'
  | 'cosmic_halo';

export type WorldThemeId =
  | 'classic'
  | 'spooky'
  | 'medieval'
  | 'candy'
  | 'frosty';

export interface CatSkin {
  id: SkinId;
  name: string;
  tagline: string;
  price: number;
  furPrimary: string;
  furSecondary: string;
  bellyColor: string;
  earInnerColor: string;
  eyeColor: string;
  collarColor: string;
  pattern:
    | 'tabby'
    | 'solid'
    | 'void'
    | 'tuxedo'
    | 'sphynx'
    | 'siamese'
    | 'calico'
    | 'calico_pink'
    | 'cyber'
    | 'astro'
    | 'lynx'
    | 'nebula'
    | 'alien';
  accessory: SkinAccessory;
  faceStyle?: 'cute' | 'evil' | 'alien';
  bodyShape?: 'normal' | 'slender';
  secretUnlockOnly?: boolean;
  secretUnlockHint?: string;
  roughness: number;
  metalness: number;
}

export interface CatAccessoryItem {
  id: AccessoryId;
  name: string;
  tagline: string;
  price: number;
  swatchColor: string;
  category: 'wings' | 'hat' | 'helmet' | 'eyewear' | 'suit' | 'none';
}

export interface WorldTheme {
  id: WorldThemeId;
  name: string;
  tagline: string;
  price: number;
  skyTop: string;
  skyBottom: string;
  fogColor: string;
  groundColor: string;
  platformTop: string;
  platformBody: string;
  accentColor: string;
  weatherColor: string;
}

export type ZoneId =
  | 'meadow'
  | 'clouds'
  | 'storm'
  | 'aurora'
  | 'moon'
  | 'mercury'
  | 'venus'
  | 'mars'
  | 'jupiter'
  | 'saturn'
  | 'uranus'
  | 'neptune'
  | 'pluto';

export interface AtmosphericZone {
  id: ZoneId;
  name: string;
  minAltitude: number;
  skyTop: string;
  skyBottom: string;
  fogColor: string;
  fogDensity: number;
  accentColor: string;
  gravityScale: number;
  weatherType: 'pollen' | 'cloud_mist' | 'rain' | 'hail' | 'stars' | 'nebula';
}

export type PowerUpType = 'rocket_boots' | 'shield' | 'magnet' | 'fish';

export type GamePhase = 'menu' | 'playing' | 'paused' | 'gameover';

export interface ActivePowerUps {
  rocketBootsRemaining: number;
  rocketBootsMax: number;
  magnetRemaining: number;
  magnetMax: number;
  hasShield: boolean;
  shieldRemaining: number;
  shieldMax: number;
}

export interface WindState {
  active: boolean;
  strength: number; // negative = pushing left, positive = pushing right
  direction: -1 | 0 | 1;
}

export interface IncomingWarning {
  id: string;
  type: 'lightning' | 'meteor' | 'ufo';
  normalizedX: number; // -1..1 across playfield
}

export interface GameHudSnapshot {
  altitude: number;
  runCoins: number;
  lives: number;
  maxLives: number;
  zone: AtmosphericZone;
  powerUps: ActivePowerUps;
  wind: WindState;
  warnings: IncomingWarning[];
  combo: number;
  fishToast?: string | null;
}

export interface RunSummary {
  altitude: number;
  coinsEarned: number;
  zone: AtmosphericZone;
  isNewBest: boolean;
  endedBy: 'fall' | 'lightning' | 'hazard' | 'abducted';
  unlockedSecretSkin?: SkinId;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  coins: number;
  bestAltitude: number;
  selectedSkinId: SkinId;
  unlockedSkins: SkinId[];
  selectedAccessoryId: AccessoryId;
  unlockedAccessories: AccessoryId[];
  selectedWorldId: WorldThemeId;
  unlockedWorlds: WorldThemeId[];
}

export interface LeaderboardEntry {
  uid: string;
  playerName: string;
  altitude: number;
  coinsCollected: number;
  skinId: SkinId;
  zone: string;
  updatedAt?: unknown;
}

export interface TiltSettings {
  tiltEnabled: boolean;
  sensitivity: number; // 0.6 to 2.0
  zeroOffsetDeg: number;
  permissionState: 'unknown' | 'granted' | 'denied' | 'unsupported';
}
