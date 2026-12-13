import { useCallback, useEffect, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { soundEngine } from './audio/soundEngine';
import { GameHUD } from './components/GameHUD';
import { GameOverModal } from './components/GameOverModal';
import { LeaderboardModal } from './components/LeaderboardModal';
import { PrivacyPolicyModal } from './components/PrivacyPolicyModal';
import { StartOverlay } from './components/StartOverlay';
import { WardrobeModal } from './components/WardrobeModal';
import { ATMOSPHERIC_ZONES } from './data/skins';
import { SkyCatEngine } from './game/SkyCatEngine';
import {
  initGoogleH5Ads,
  showPostRunInterstitial,
  updateGoogleAdsSound,
} from './services/googleAds';
import {
  loadOrCreateUserProfile,
  sanitizeAccessoryId,
  sanitizeDisplayName,
  sanitizeSkinId,
  sanitizeUnlockedAccessories,
  sanitizeUnlockedSkins,
  sanitizeUnlockedWorlds,
  sanitizeWorldId,
  saveUserProfile,
  signInWithGoogle,
  signOutUser,
  submitLeaderboardEntry,
  subscribeAuth,
} from './services/firebase';
import type {
  AccessoryId,
  GameHudSnapshot,
  GamePhase,
  RunSummary,
  SkinId,
  TiltSettings,
  UserProfile,
  WorldThemeId,
} from './types/game';

const LOCAL_PROFILE_KEY = 'stratocat_profile_v1';

const DEFAULT_PROFILE: UserProfile = {
  uid: 'local',
  displayName: 'Sky Jumper',
  coins: 0,
  bestAltitude: 0,
  selectedSkinId: 'ginger_tabby',
  unlockedSkins: ['ginger_tabby', 'orange_cat'],
  selectedAccessoryId: 'none',
  unlockedAccessories: ['none', 'party_cone'],
  selectedWorldId: 'classic',
  unlockedWorlds: ['classic', 'spooky', 'medieval'],
};

function loadLocalProfile(): UserProfile {
  try {
    const raw = localStorage.getItem(LOCAL_PROFILE_KEY);
    if (!raw) return DEFAULT_PROFILE;
    const parsed = JSON.parse(raw) as Partial<UserProfile>;
    const unlockedSkins = sanitizeUnlockedSkins(parsed.unlockedSkins);
    const rawSkin = sanitizeSkinId(String(parsed.selectedSkinId || 'ginger_tabby'));

    const unlockedAccessories = sanitizeUnlockedAccessories(
      parsed.unlockedAccessories,
    );
    const rawAcc = sanitizeAccessoryId(
      String(parsed.selectedAccessoryId || 'none'),
    );

    const unlockedWorlds = sanitizeUnlockedWorlds(parsed.unlockedWorlds);
    const rawWorld = sanitizeWorldId(String(parsed.selectedWorldId || 'classic'));

    return {
      uid: 'local',
      displayName: sanitizeDisplayName(parsed.displayName),
      coins: Math.max(0, Math.trunc(Number(parsed.coins || 0))),
      bestAltitude: Math.max(0, Math.trunc(Number(parsed.bestAltitude || 0))),
      selectedSkinId: unlockedSkins.includes(rawSkin) ? rawSkin : 'ginger_tabby',
      unlockedSkins,
      selectedAccessoryId: unlockedAccessories.includes(rawAcc)
        ? rawAcc
        : 'none',
      unlockedAccessories,
      selectedWorldId: unlockedWorlds.includes(rawWorld)
        ? rawWorld
        : 'classic',
      unlockedWorlds,
    };
  } catch {
    return DEFAULT_PROFILE;
  }
}

function saveLocalProfile(profile: UserProfile): void {
  try {
    localStorage.setItem(LOCAL_PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota issues
  }
}

const INITIAL_HUD: GameHudSnapshot = {
  altitude: 0,
  runCoins: 0,
  lives: 9,
  maxLives: 9,
  zone: ATMOSPHERIC_ZONES[0],
  powerUps: {
    rocketBootsRemaining: 0,
    rocketBootsMax: 3.5,
    magnetRemaining: 0,
    magnetMax: 8.0,
    hasShield: false,
    shieldRemaining: 0,
    shieldMax: 8.0,
  },
  wind: { active: false, strength: 0, direction: 0 },
  warnings: [],
  combo: 0,
  fishToast: null,
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<SkyCatEngine | null>(null);

  const [profile, setProfile] = useState<UserProfile>(() => loadLocalProfile());
  const profileRef = useRef<UserProfile>(profile);
  profileRef.current = profile;

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [phase, setPhase] = useState<GamePhase>('menu');
  const [hud, setHud] = useState<GameHudSnapshot>(INITIAL_HUD);
  const [runSummary, setRunSummary] = useState<RunSummary | null>(null);
  const [muted, setMuted] = useState(false);

  const [showWardrobe, setShowWardrobe] = useState(false);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [showPrivacy, setShowPrivacy] = useState(false);
  const [adContinuing, setAdContinuing] = useState(false);
  const [previewSkinId, setPreviewSkinId] = useState<SkinId>(
    profile.selectedSkinId,
  );
  const [previewAccessoryId, setPreviewAccessoryId] = useState<AccessoryId>(
    profile.selectedAccessoryId,
  );
  const [previewWorldId, setPreviewWorldId] = useState<WorldThemeId>(
    profile.selectedWorldId,
  );

  const [tiltSettings, setTiltSettings] = useState<TiltSettings>(() => {
    const needsIosPrompt =
      typeof DeviceOrientationEvent !== 'undefined' &&
      typeof (
        DeviceOrientationEvent as unknown as {
          requestPermission?: () => Promise<'granted' | 'denied'>;
        }
      ).requestPermission === 'function';
    return {
      tiltEnabled: true,
      sensitivity: 1.15,
      zeroOffsetDeg: 0,
      permissionState: needsIosPrompt ? 'unknown' : 'granted',
    };
  });

  // Subscribe to Firebase Auth
  useEffect(() => {
    const unsub = subscribeAuth((firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (firebaseUser) {
        void loadOrCreateUserProfile(firebaseUser, profileRef.current)
          .then((synced) => {
            setProfile(synced);
            saveLocalProfile(synced);
            setPreviewSkinId(synced.selectedSkinId);
            setPreviewAccessoryId(synced.selectedAccessoryId);
            setPreviewWorldId(synced.selectedWorldId);
            engineRef.current?.setSkin(synced.selectedSkinId);
            engineRef.current?.setAccessory(synced.selectedAccessoryId);
            engineRef.current?.setWorldTheme(synced.selectedWorldId);
            engineRef.current?.setBestAltitude(synced.bestAltitude);
          })
          .catch((err) => {
            console.error('Failed to load cloud profile:', err);
          });
      }
    });
    return unsub;
  }, []);

  const handleGameOver = useCallback((summary: RunSummary) => {
    setRunSummary(summary);
    setPhase('gameover');

    const prev = profileRef.current;
    const nextCoins = prev.coins + summary.coinsEarned;
    const nextBest = Math.max(prev.bestAltitude, summary.altitude);
    const nextUnlockedSkins =
      summary.unlockedSecretSkin &&
      !prev.unlockedSkins.includes(summary.unlockedSecretSkin)
        ? [...prev.unlockedSkins, summary.unlockedSecretSkin]
        : prev.unlockedSkins;
    const updated: UserProfile = {
      ...prev,
      coins: nextCoins,
      bestAltitude: nextBest,
      unlockedSkins: nextUnlockedSkins,
    };

    setProfile(updated);
    saveLocalProfile(updated);
    engineRef.current?.setBestAltitude(nextBest);

    if (updated.uid !== 'local') {
      void saveUserProfile(updated).catch((err) =>
        console.error('Profile sync error:', err),
      );
      if (summary.altitude > 0) {
        void submitLeaderboardEntry({
          playerName: updated.displayName,
          altitude: summary.altitude,
          coinsCollected: summary.coinsEarned,
          skinId: updated.selectedSkinId,
          zone: summary.zone.name,
        }).catch((err) => console.error('Leaderboard submit error:', err));
      }
    }
  }, []);

  // Mount Three.js WebGL Engine once & initialize Google H5 Ads
  useEffect(() => {
    initGoogleH5Ads(false);
    const container = mountRef.current;
    if (!container) return;

    const engine = new SkyCatEngine(
      container,
      profileRef.current.selectedSkinId,
      profileRef.current.selectedAccessoryId,
      profileRef.current.selectedWorldId,
      profileRef.current.bestAltitude,
      {
        onHudUpdate: (snapshot) => setHud(snapshot),
        onGameOver: handleGameOver,
      },
    );
    engineRef.current = engine;

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [handleGameOver]);

  const handleStartGame = () => {
    const activeProfile = profileRef.current;
    setShowWardrobe(false);
    setShowLeaderboard(false);
    setRunSummary(null);
    setPhase('playing');
    engineRef.current?.setSkin(activeProfile.selectedSkinId);
    engineRef.current?.setAccessory(activeProfile.selectedAccessoryId);
    engineRef.current?.setWorldTheme(activeProfile.selectedWorldId);
    engineRef.current?.startNewRun();
  };

  const handleTogglePause = () => {
    if (phase === 'playing') {
      setPhase('paused');
      engineRef.current?.setPhase('paused');
    } else if (phase === 'paused') {
      setPhase('playing');
      engineRef.current?.setPhase('playing');
    }
  };

  const handleQuitToMenu = () => {
    setRunSummary(null);
    setPhase('menu');
    engineRef.current?.resetWorldToMenu();
  };

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    soundEngine.setMuted(next);
    updateGoogleAdsSound(next);
  };

  const handleRetryAfterGameOver = async () => {
    if (adContinuing) return;
    setAdContinuing(true);
    const userMuted = muted;
    await showPostRunInterstitial('post_run_retry', (adActive) => {
      soundEngine.setMuted(adActive ? true : userMuted);
    });
    setAdContinuing(false);
    handleStartGame();
  };

  const handleHomeAfterGameOver = async () => {
    if (adContinuing) return;
    setAdContinuing(true);
    const userMuted = muted;
    await showPostRunInterstitial('post_run_home', (adActive) => {
      soundEngine.setMuted(adActive ? true : userMuted);
    });
    setAdContinuing(false);
    handleQuitToMenu();
  };

  const handleOpenWardrobe = () => {
    if (phase === 'gameover') {
      setRunSummary(null);
      setPhase('menu');
      engineRef.current?.resetWorldToMenu();
    }
    setPreviewSkinId(profile.selectedSkinId);
    setPreviewAccessoryId(profile.selectedAccessoryId);
    setPreviewWorldId(profile.selectedWorldId);
    engineRef.current?.setSkin(profile.selectedSkinId);
    engineRef.current?.setAccessory(profile.selectedAccessoryId);
    engineRef.current?.setWorldTheme(profile.selectedWorldId);
    setShowWardrobe(true);
  };

  const handleCloseWardrobe = () => {
    setShowWardrobe(false);
    setPreviewSkinId(profile.selectedSkinId);
    setPreviewAccessoryId(profile.selectedAccessoryId);
    setPreviewWorldId(profile.selectedWorldId);
    engineRef.current?.setSkin(profile.selectedSkinId);
    engineRef.current?.setAccessory(profile.selectedAccessoryId);
    engineRef.current?.setWorldTheme(profile.selectedWorldId);
  };

  const handlePreviewSkin = (skinId: SkinId) => {
    setPreviewSkinId(skinId);
    engineRef.current?.setSkin(skinId);
  };

  const handlePreviewAccessory = (accessoryId: AccessoryId) => {
    setPreviewAccessoryId(accessoryId);
    engineRef.current?.setAccessory(accessoryId);
  };

  const handlePreviewWorld = (worldId: WorldThemeId) => {
    setPreviewWorldId(worldId);
    engineRef.current?.setWorldTheme(worldId);
  };

  const persistProfileUpdate = (next: UserProfile) => {
    setProfile(next);
    saveLocalProfile(next);
    if (next.uid !== 'local') {
      void saveUserProfile(next).catch((err) =>
        console.error('Failed to save profile:', err),
      );
    }
  };

  const handleUnlockSkin = (skinId: SkinId, price: number) => {
    if (
      skinId === 'alien_cat' ||
      profile.coins < price ||
      profile.unlockedSkins.includes(skinId)
    ) {
      return;
    }
    soundEngine.playPowerUp();
    const updated: UserProfile = {
      ...profile,
      coins: profile.coins - price,
      unlockedSkins: [...profile.unlockedSkins, skinId],
      selectedSkinId: skinId,
    };
    setPreviewSkinId(skinId);
    engineRef.current?.setSkin(skinId);
    persistProfileUpdate(updated);
  };

  const handleEquipSkin = (skinId: SkinId) => {
    if (!profile.unlockedSkins.includes(skinId)) return;
    soundEngine.playCoin();
    const updated: UserProfile = {
      ...profile,
      selectedSkinId: skinId,
    };
    setPreviewSkinId(skinId);
    engineRef.current?.setSkin(skinId);
    persistProfileUpdate(updated);
  };

  const handleUnlockAccessory = (accessoryId: AccessoryId, price: number) => {
    if (
      profile.coins < price ||
      profile.unlockedAccessories.includes(accessoryId)
    ) {
      return;
    }
    soundEngine.playPowerUp();
    const updated: UserProfile = {
      ...profile,
      coins: profile.coins - price,
      unlockedAccessories: [...profile.unlockedAccessories, accessoryId],
      selectedAccessoryId: accessoryId,
    };
    setPreviewAccessoryId(accessoryId);
    engineRef.current?.setAccessory(accessoryId);
    persistProfileUpdate(updated);
  };

  const handleEquipAccessory = (accessoryId: AccessoryId) => {
    if (!profile.unlockedAccessories.includes(accessoryId)) return;
    soundEngine.playCoin();
    const updated: UserProfile = {
      ...profile,
      selectedAccessoryId: accessoryId,
    };
    setPreviewAccessoryId(accessoryId);
    engineRef.current?.setAccessory(accessoryId);
    persistProfileUpdate(updated);
  };

  const handleUnlockWorld = (worldId: WorldThemeId, price: number) => {
    if (profile.coins < price || profile.unlockedWorlds.includes(worldId)) {
      return;
    }
    soundEngine.playPowerUp();
    const updated: UserProfile = {
      ...profile,
      coins: profile.coins - price,
      unlockedWorlds: [...profile.unlockedWorlds, worldId],
      selectedWorldId: worldId,
    };
    setPreviewWorldId(worldId);
    engineRef.current?.setWorldTheme(worldId);
    persistProfileUpdate(updated);
  };

  const handleEquipWorld = (worldId: WorldThemeId) => {
    if (!profile.unlockedWorlds.includes(worldId)) return;
    soundEngine.playCoin();
    const updated: UserProfile = {
      ...profile,
      selectedWorldId: worldId,
    };
    setPreviewWorldId(worldId);
    engineRef.current?.setWorldTheme(worldId);
    persistProfileUpdate(updated);
  };

  const handleUpdateTiltSettings = (next: TiltSettings) => {
    setTiltSettings(next);
    engineRef.current?.updateTiltSettings(next);
  };

  const handleRequestTiltPermission = async () => {
    const DeviceOrient = DeviceOrientationEvent as unknown as {
      requestPermission?: () => Promise<'granted' | 'denied'>;
    };
    if (typeof DeviceOrient?.requestPermission === 'function') {
      try {
        const res = await DeviceOrient.requestPermission();
        const next: TiltSettings = {
          ...tiltSettings,
          permissionState: res,
          tiltEnabled: res === 'granted',
        };
        handleUpdateTiltSettings(next);
      } catch {
        handleUpdateTiltSettings({
          ...tiltSettings,
          permissionState: 'denied',
        });
      }
    }
  };

  const handleCalibrateTilt = () => {
    const offset = engineRef.current?.calibrateTiltZero() ?? 0;
    setTiltSettings((prev) => ({ ...prev, zeroOffsetDeg: offset }));
  };

  const handleSignIn = async () => {
    try {
      await signInWithGoogle();
    } catch (err) {
      console.error('Google Sign-In error:', err);
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
    setProfile((prev) => ({ ...prev, uid: 'local' }));
  };

  return (
    <main className="relative h-dvh w-screen overflow-hidden bg-[#0b1021]">
      {/* Dedicated WebGL 3D Viewport Container */}
      <div
        ref={mountRef}
        className="fixed inset-0 z-0 h-full w-full touch-none"
      />

      {/* Active Gameplay & Pause HUD */}
      {(phase === 'playing' || phase === 'paused') && (
        <GameHUD
          hud={hud}
          phase={phase}
          muted={muted}
          onToggleMute={handleToggleMute}
          onTogglePause={handleTogglePause}
          onQuitToMenu={handleQuitToMenu}
        />
      )}

      {/* Main Menu Overlay */}
      {phase === 'menu' && !showWardrobe && (
        <StartOverlay
          profile={profile}
          user={user}
          authReady={authReady}
          muted={muted}
          tiltSettings={tiltSettings}
          onStartGame={handleStartGame}
          onOpenWardrobe={handleOpenWardrobe}
          onOpenLeaderboard={() => setShowLeaderboard(true)}
          onToggleMute={handleToggleMute}
          onSignIn={handleSignIn}
          onSignOut={handleSignOut}
          onUpdateTiltSettings={handleUpdateTiltSettings}
          onRequestTiltPermission={handleRequestTiltPermission}
          onCalibrateTilt={handleCalibrateTilt}
          onOpenPrivacy={() => setShowPrivacy(true)}
        />
      )}

      {/* Live 3D Cat Skins, Accessories & Worlds Studio */}
      {showWardrobe && (
        <WardrobeModal
          profile={profile}
          previewSkinId={previewSkinId}
          previewAccessoryId={previewAccessoryId}
          previewWorldId={previewWorldId}
          onPreviewSkin={handlePreviewSkin}
          onUnlockSkin={handleUnlockSkin}
          onEquipSkin={handleEquipSkin}
          onPreviewAccessory={handlePreviewAccessory}
          onUnlockAccessory={handleUnlockAccessory}
          onEquipAccessory={handleEquipAccessory}
          onPreviewWorld={handlePreviewWorld}
          onUnlockWorld={handleUnlockWorld}
          onEquipWorld={handleEquipWorld}
          onClose={handleCloseWardrobe}
        />
      )}

      {/* Game Over Summary */}
      {phase === 'gameover' && runSummary && !showWardrobe && (
        <GameOverModal
          summary={runSummary}
          bestAltitude={profile.bestAltitude}
          totalCoins={profile.coins}
          continuing={adContinuing}
          onPlayAgain={() => void handleRetryAfterGameOver()}
          onOpenWardrobe={handleOpenWardrobe}
          onOpenLeaderboard={() => setShowLeaderboard(true)}
          onBackToMenu={() => void handleHomeAfterGameOver()}
          onOpenPrivacy={() => setShowPrivacy(true)}
        />
      )}

      {/* Global Online Leaderboard */}
      {showLeaderboard && (
        <LeaderboardModal
          user={user}
          bestAltitude={profile.bestAltitude}
          onSignIn={handleSignIn}
          onClose={() => setShowLeaderboard(false)}
        />
      )}

      {/* Privacy Policy (AdSense compliance) */}
      {showPrivacy && (
        <PrivacyPolicyModal onClose={() => setShowPrivacy(false)} />
      )}
    </main>
  );
}
